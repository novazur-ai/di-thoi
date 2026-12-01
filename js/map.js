// Carte interactive (Leaflet), replay animé et image du trajet
import { sortStops, hasGeo, esc, stopStatus, fmtShort, loadScript } from "./utils.js";
import { MAPTILER_KEY, SATELLITE_FROM_ZOOM, TRAVELERS } from "./config.js";

const JADE = "#0B6E5F", ORANGE = "#EA580C";
const TOPO_JS = "https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js";
const ATLAS = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json";
const VN_VIEW = [[8.2, 102.1], [23.4, 109.5]];

// ---------- Fonds de carte ----------
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const STADIA = '&copy; <a href="https://stadiamaps.com/" target="_blank" rel="noopener">Stadia Maps</a>';
const BASEMAPS = {
  aquarelle: {
    label: "Aquarelle",
    url: "https://tiles.stadiamaps.com/tiles/stamen_watercolor/{z}/{x}/{y}.jpg",
    // Les tuiles aquarelle manquent au-delà du zoom 16 : on agrandit celles du 16
    opts: { maxNativeZoom: 16, attribution: `${STADIA} &copy; <a href="https://stamen.com/" target="_blank" rel="noopener">Stamen Design</a> ${OSM}` },
  },
  plan: {
    label: "Plan",
    url: "https://tiles.stadiamaps.com/tiles/alidade_smooth/{z}/{x}/{y}{r}.png",
    opts: { maxNativeZoom: 20, attribution: `${STADIA} &copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> ${OSM}` },
  },
  satellite: {
    label: "Satellite",
    url: `https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}{r}.jpg?key=${MAPTILER_KEY}`,
    opts: { maxNativeZoom: 20, attribution: `<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noopener">&copy; MapTiler</a> ${OSM}` },
  },
};
export const BASEMAP_MODES = [
  { id: "auto", label: "Auto", hint: "Aquarelle de loin, satellite de près" },
  { id: "aquarelle", label: "Aquarelle" },
  { id: "plan", label: "Plan" },
  { id: "satellite", label: "Satellite" },
];
const LS_BASEMAP = "dithoi-basemap";
export const getBasemapMode = () => { try { return localStorage.getItem(LS_BASEMAP) || "auto"; } catch { return "auto"; } };

function applyBasemap(map) {
  const mode = map._bmMode;
  const want = mode === "auto" ? (map.getZoom() >= SATELLITE_FROM_ZOOM ? "satellite" : "aquarelle") : mode;
  if (map._bmCurrent === want) return;
  const def = BASEMAPS[want];
  const layer = (map._bmLayers[want] ||= L.tileLayer(def.url, { maxZoom: 19, ...def.opts }));
  layer.addTo(map);
  if (map._bmCurrent && map._bmLayers[map._bmCurrent]) {
    const old = map._bmLayers[map._bmCurrent];
    // petit fondu : on retire l'ancien fond une fois le nouveau chargé
    const drop = () => map.removeLayer(old);
    layer.once("load", drop);
    setTimeout(drop, 1500);
  }
  map._bmCurrent = want;
  map.getContainer().dataset.basemap = want;
  map._bmCtl?.update();
}

export function setBasemapMode(map, mode) {
  map._bmMode = mode;
  try { localStorage.setItem(LS_BASEMAP, mode); } catch {}
  applyBasemap(map);
  map._bmCtl?.update();
}

// Petit bouton « couches » sur la carte
const BasemapControl = L.Control.extend({
  options: { position: "topright" },
  onAdd(map) {
    const box = L.DomUtil.create("div", "bm-ctl");
    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.disableScrollPropagation(box);
    box.innerHTML = `<button type="button" class="bm-btn" aria-label="Changer le fond de carte" aria-expanded="false">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>
      <span class="bm-cur"></span></button>
      <div class="bm-menu" hidden>${BASEMAP_MODES.map((m) => `<button type="button" data-bm="${m.id}"><strong>${m.label}</strong>${m.hint ? `<small>${m.hint}</small>` : ""}</button>`).join("")}</div>`;
    const btn = box.querySelector(".bm-btn"), menu = box.querySelector(".bm-menu");
    btn.onclick = () => { menu.hidden = !menu.hidden; btn.setAttribute("aria-expanded", String(!menu.hidden)); };
    menu.querySelectorAll("[data-bm]").forEach((b) => (b.onclick = () => { setBasemapMode(map, b.dataset.bm); menu.hidden = true; btn.setAttribute("aria-expanded", "false"); }));
    map.on("click", () => { menu.hidden = true; });
    this._box = box;
    return box;
  },
  update() {
    if (!this._box || !this._map) return;
    const m = this._map;
    this._box.querySelector(".bm-cur").textContent = m._bmMode === "auto" ? `Auto · ${BASEMAPS[m._bmCurrent]?.label || ""}` : BASEMAPS[m._bmMode].label;
    this._box.querySelectorAll("[data-bm]").forEach((b) => b.classList.toggle("on", b.dataset.bm === m._bmMode));
  },
});

export function createMap(el, { zoomPos = "topright", control = true } = {}) {
  const map = L.map(el, { zoomControl: false, attributionControl: true, tap: true }).fitBounds(VN_VIEW);
  map.attributionControl.setPrefix(false);
  L.control.zoom({ position: zoomPos }).addTo(map);
  map._bmLayers = {};
  map._bmMode = getBasemapMode();
  if (control) map._bmCtl = new BasemapControl().addTo(map);
  map.getContainer().dataset.basemap = "";
  applyBasemap(map);
  map.on("zoomend", () => applyBasemap(map));
  return map;
}

// Dessine étapes, tracé, check-ins, lieux du programme et photos
export function drawTrip(map, data, opts = {}) {
  if (!map._trip) map._trip = L.layerGroup().addTo(map);
  const g = map._trip;
  g.clearLayers();
  const stops = sortStops(data.stops || []).filter(hasGeo);
  if (stops.length > 1)
    L.polyline(stops.map((s) => [s.lat, s.lng]), { color: ORANGE, weight: 3, dashArray: "6 7", opacity: 0.95 }).addTo(g);

  // Vrai trajet de chacun (positions prises automatiquement)
  const byWho = {};
  (data.checkins || []).filter(hasGeo).forEach((c) => (byWho[c.by || "?"] ||= []).push(c));
  Object.entries(byWho).forEach(([who, list]) => {
    const color = (TRAVELERS.find((t) => t.id === who) || {}).color || JADE;
    list.sort((a, b) => a.at - b.at);
    if (list.length > 1) L.polyline(list.map((c) => [c.lat, c.lng]), { color, weight: 2.5, opacity: 0.55 }).addTo(g);
    list.forEach((c) =>
      L.circleMarker([c.lat, c.lng], { radius: 3.5, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: 1 })
        .bindTooltip(new Date(c.at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }))
        .addTo(g)
    );
  });

  if (opts.items)
    opts.items.filter(hasGeo).forEach((it) =>
      L.marker([it.lat, it.lng], { icon: L.divIcon({ className: "", html: '<div class="pin-dot"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }) })
        .bindTooltip(esc(it.title))
        .addTo(g)
    );

  // Photos : à leur position GPS, sinon autour de leur étape
  const stopPos = Object.fromEntries((data.stops || []).filter(hasGeo).map((s) => [s.id, s]));
  if (opts.photos)
    (data.photos || []).map((p, i) => {
      if (hasGeo(p)) return p;
      const s = stopPos[p.stopId];
      if (!s) return null;
      const a = i * 2.4, r = 0.004 + (i % 5) * 0.0015;
      return { ...p, lat: s.lat + Math.sin(a) * r, lng: s.lng + Math.cos(a) * r };
    }).filter((p) => p && p.thumbUrl).forEach((p) =>
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: "", html: `<img class="pin-photo" src="${esc(p.thumbUrl)}" alt="">`, iconSize: [38, 38], iconAnchor: [19, 19] }),
      }).on("click", () => opts.onPhoto?.(p)).addTo(g)
    );

  stops.forEach((s, i) => {
    const st = stopStatus(s, opts.today);
    L.marker([s.lat, s.lng], {
      title: s.name,
      icon: L.divIcon({ className: "", html: `<div class="pin ${st}">${i + 1}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
      zIndexOffset: 1000,
    }).on("click", () => opts.onStop?.(s)).addTo(g);
  });
}

// pad : { tl: [gauche, haut], br: [droite, bas] } pour laisser la place au panneau
export function fitTrip(map, data, pad = {}) {
  const pts = sortStops(data.stops || []).filter(hasGeo).map((s) => [s.lat, s.lng]);
  const o = { paddingTopLeft: pad.tl || [40, 40], paddingBottomRight: pad.br || [40, 40], maxZoom: 9 };
  map.fitBounds(pts.length > 1 ? pts : pts.length ? [pts[0], pts[0]] : VN_VIEW, o);
}

// Replay : le tracé se dessine étape par étape
export function replay(map, stopsIn, { onEnd, pad = {} } = {}) {
  const s = sortStops(stopsIn).filter(hasGeo);
  if (s.length < 2) return null;
  map.closePopup();
  const layer = L.layerGroup().addTo(map);
  if (map._trip) map._trip.eachLayer((l) => l.setStyle && l.setStyle({ opacity: 0.25 }));
  const line = L.polyline([[s[0].lat, s[0].lng]], { color: ORANGE, weight: 5 }).addTo(layer);
  const dot = L.circleMarker([s[0].lat, s[0].lng], { radius: 9, color: "#fff", weight: 3, fillColor: ORANGE, fillOpacity: 1 }).addTo(layer);
  map.fitBounds(s.map((x) => [x.lat, x.lng]), { paddingTopLeft: pad.tl || [50, 50], paddingBottomRight: pad.br || [50, 50], maxZoom: 8 });
  const tip = (x, i) => dot.bindTooltip(`<b>${i + 1}. ${esc(x.name)}</b><br>${fmtShort(x.arrive)}${x.depart ? " → " + fmtShort(x.depart) : ""}`, { permanent: true, direction: "top", offset: [0, -10] }).openTooltip();
  tip(s[0], 0);
  let seg = 0, t0 = null, stopped = false;
  const DUR = 1600, PAUSE = 900;
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  const step = (ts) => {
    if (stopped) return;
    if (t0 === null) t0 = ts;
    const a = s[seg], b = s[seg + 1];
    const k = Math.min(1, (ts - t0) / DUR), e = ease(k);
    const p = [a.lat + (b.lat - a.lat) * e, a.lng + (b.lng - a.lng) * e];
    const pts = line.getLatLngs();
    pts.push(p);
    line.setLatLngs(pts);
    dot.setLatLng(p);
    if (k >= 1) {
      tip(b, seg + 1);
      seg++;
      if (seg >= s.length - 1) return setTimeout(() => !stopped && finish(), 2500);
      t0 = null;
      return setTimeout(() => requestAnimationFrame(step), PAUSE);
    }
    requestAnimationFrame(step);
  };
  setTimeout(() => requestAnimationFrame(step), 700);
  const finish = () => {
    stopped = true;
    map.removeLayer(layer);
    if (map._trip) map._trip.eachLayer((l) => l.setStyle && l.setStyle({ opacity: 0.95 }));
    onEnd?.();
  };
  return finish;
}

// ---------- Image du trajet (PNG) ----------
let atlasCache = null;
export async function tripImage({ stops: stopsIn, title, subtitle, footer }) {
  await loadScript(TOPO_JS);
  if (!atlasCache) atlasCache = await (await fetch(ATLAS)).json();
  try { await document.fonts.load("800 60px 'Plus Jakarta Sans'"); } catch {}
  const feats = window.topojson.feature(atlasCache, atlasCache.objects.countries).features;
  const stops = sortStops(stopsIn).filter(hasGeo);

  const W = 1600, H = 2200;
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d");
  const font = (w, px) => `${w} ${px}px 'Plus Jakarta Sans', system-ui, sans-serif`;

  // Emprise : le Vietnam + toutes les étapes
  let [[la0, lo0], [la1, lo1]] = VN_VIEW;
  stops.forEach((s) => { la0 = Math.min(la0, s.lat - 1); la1 = Math.max(la1, s.lat + 1); lo0 = Math.min(lo0, s.lng - 1); lo1 = Math.max(lo1, s.lng + 1); });
  const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  const box = { x: 70, y: 300, w: W - 140, h: H - 300 - 230 };
  const sx = box.w / (lo1 - lo0), sy = box.h / (merc(la1) - merc(la0));
  const k = Math.min(sx, (sy * Math.PI) / 180);
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  const mlon = (lo0 + lo1) / 2, mlat = (merc(la0) + merc(la1)) / 2;
  const P = (lon, lat) => [cx + (lon - mlon) * k, cy - ((merc(lat) - mlat) * 180 / Math.PI) * k];

  c.fillStyle = "#FFFFFF"; c.fillRect(0, 0, W, H);
  c.save();
  roundRect(c, box.x, box.y, box.w, box.h, 40); c.clip();
  c.fillStyle = "#DCEBE7"; c.fillRect(box.x, box.y, box.w, box.h);
  const drawPoly = (rings) => rings.forEach((ring) => ring.forEach(([lon, lat], i) => { const [x, y] = P(lon, lat); i ? c.lineTo(x, y) : c.moveTo(x, y); }));
  feats.forEach((f) => {
    if (!f.geometry) return;
    c.beginPath();
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    polys.forEach(drawPoly);
    const vn = String(f.id) === "704";
    c.fillStyle = vn ? "#FFFFFF" : "#F2F5F4";
    c.strokeStyle = vn ? "#8DB8AD" : "#CFDDD9";
    c.lineWidth = vn ? 3 : 1.5;
    c.fill("evenodd"); c.stroke();
  });

  const pts = stops.map((s) => P(s.lng, s.lat));
  if (pts.length > 1) {
    c.setLineDash([18, 14]); c.lineWidth = 7; c.strokeStyle = ORANGE; c.lineCap = "round";
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]);
  }
  pts.forEach(([x, y], i) => {
    c.beginPath(); c.arc(x, y, 26, 0, Math.PI * 2); c.fillStyle = JADE; c.fill();
    c.lineWidth = 6; c.strokeStyle = "#fff"; c.stroke();
    c.fillStyle = "#fff"; c.font = font(800, 26); c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(i + 1), x, y + 1);
  });
  // Étiquettes : on évite qu'elles se chevauchent en les décalant
  const placed = pts.map(([x, y]) => ({ x: x - 30, y: y - 30, w: 60, h: 60 }));
  const hit = (r) => placed.some((q) => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y);
  pts.forEach(([x, y], i) => {
    const s = stops[i];
    const d = s.arrive ? `${fmtShort(s.arrive)}${s.depart ? " → " + fmtShort(s.depart) : ""}` : "";
    c.font = font(800, 38);
    const w = Math.max(c.measureText(s.name).width, d ? c.measureText(d).width * 0.7 : 0) + 10;
    let best = null;
    for (const dy of [0, 64, -64, 128, -128, 192, -192]) {
      for (const right of [x < box.x + box.w * 0.62, x >= box.x + box.w * 0.62]) {
        const lx = right ? x + 42 : x - 42;
        const r = { x: right ? lx : lx - w, y: y + dy - 34, w, h: d ? 84 : 48 };
        if (!hit(r)) { best = { r, lx, right, dy }; break; }
      }
      if (best) break;
    }
    best ||= { lx: x + 42, right: true, dy: 0, r: { x: x + 42, y: y - 34, w, h: 84 } };
    placed.push(best.r);
    const ly = y + best.dy;
    if (best.dy) { c.strokeStyle = "#94A3B8"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(best.lx, ly - 8); c.stroke(); }
    c.textAlign = best.right ? "left" : "right"; c.textBaseline = "alphabetic";
    c.font = font(800, 38); c.lineWidth = 10; c.strokeStyle = "rgba(255,255,255,.9)"; c.strokeText(s.name, best.lx, ly + 4); c.fillStyle = "#0F172A"; c.fillText(s.name, best.lx, ly + 4);
    if (d) { c.font = font(600, 26); c.strokeText(d, best.lx, ly + 40); c.fillStyle = "#475569"; c.fillText(d, best.lx, ly + 40); }
  });
  c.restore();

  c.textAlign = "left"; c.textBaseline = "alphabetic";
  c.fillStyle = JADE; c.font = font(800, 30); c.fillText("ĐI THÔI !", 70, 110);
  c.fillStyle = "#0F172A"; c.font = font(800, 84); c.fillText(title || "Notre voyage", 70, 200);
  c.fillStyle = "#475569"; c.font = font(600, 36); c.fillText(subtitle || "", 70, 255);
  c.fillStyle = "#0F172A"; c.font = font(700, 40); c.fillText(footer || "", 70, H - 140);
  c.fillStyle = "#64748B"; c.font = font(500, 24); c.fillText("Fond de carte : Natural Earth / world-atlas", 70, H - 80);
  return cv;
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
