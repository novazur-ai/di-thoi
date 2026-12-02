// « Vietnam Wrapped » : le voyage en stories plein écran (façon Spotify Wrapped).
// Touchez à droite pour avancer, à gauche pour revenir, gardez le doigt appuyé pour mettre en pause.
// Animations : uniquement transform / opacity, chaque slide a une durée finie.
import { TRAVELERS } from "./config.js";
import { esc, daysOfTrip, fmtDayLong, sortStops, routeKm, eur, haversineKm, stopForDate } from "./utils.js";
import { I, toast } from "./ui.js";
import { overlay } from "./countdown.js";
import { CATS } from "./views-money.js";

const EARTH_KM = 40075; // circonférence de la Terre à l'équateur
const DUR = 6500;

export function wrappedData(ctx) {
  const { d, s } = ctx;
  const days = daysOfTrip(s);
  const stops = sortStops(d.stops).filter((x) => x.lat != null && x.lng != null);
  const km = routeKm(d.stops);
  const nights = (x) => (x.arrive && x.depart ? Math.round((new Date(x.depart) - new Date(x.arrive)) / 86400000) : 0);
  const photosBy = TRAVELERS.map((t) => ({ t, n: d.photos.filter((p) => p.by === t.id).length }));
  const byStop = sortStops(d.stops).map((x) => ({ x, n: d.photos.filter((p) => p.stopId === x.id).length })).sort((a, b) => b.n - a.n);
  const itemsByDay = {};
  d.items.forEach((i) => i.date && (itemsByDay[i.date] ||= []).push(i));
  const busiest = Object.entries(itemsByDay).sort((a, b) => b[1].length - a[1].length)[0];
  const exp = d.expenses.filter((e) => e.category !== "remboursement");
  const spent = exp.reduce((a, e) => a + (+e.eur || 0), 0);
  const cats = CATS.map((c) => ({ ...c, v: exp.filter((e) => e.category === c.value).reduce((a, e) => a + (+e.eur || 0), 0) })).filter((c) => c.v > 0).sort((a, b) => b.v - a.v);
  const biggest = [...exp].sort((a, b) => (b.eur || 0) - (a.eur || 0))[0];
  let walked = 0;
  for (const t of TRAVELERS) {
    const pts = d.checkins.filter((c) => (c.by || TRAVELERS[0].id) === t.id && c.lat != null).sort((a, b) => a.at - b.at);
    let sum = 0;
    for (let i = 1; i < pts.length; i++) if (pts[i].date === pts[i - 1].date) sum += haversineKm(pts[i - 1], pts[i]);
    walked = Math.max(walked, sum);
  }
  return {
    title: s.title || "Vietnam 2027", days: days.length, stops, allStops: sortStops(d.stops), nights, km, walked: Math.round(walked),
    flights: d.transports.filter((t) => t.kind === "vol").length, rides: d.transports.length,
    photos: d.photos.length, photosBy, topStop: byStop[0]?.n ? byStop[0] : null,
    favs: d.photos.filter((p) => p.favBy?.length),
    busiest: busiest ? { date: busiest[0], items: busiest[1], stop: stopForDate(d.stops, busiest[0]) } : null,
    items: d.items.length, spent, perDay: days.length ? spent / days.length : 0, cats, biggest,
  };
}

// Petite carte du parcours en SVG (projection simple, proportions respectées)
function routeSvg(stops, w = 300, h = 520, cls = "") {
  if (stops.length < 2) return "";
  const lats = stops.map((x) => +x.lat), lngs = stops.map((x) => +x.lng);
  const [a, b, c, e] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const k = Math.cos(((a + b) / 2) * Math.PI / 180);
  const sx = (e - c) * k || 1, sy = b - a || 1, sc = Math.min((w - 60) / sx, (h - 60) / sy);
  const ox = (w - sx * sc) / 2, oy = (h - sy * sc) / 2;
  const pts = stops.map((x) => [ox + (x.lng - c) * k * sc, oy + (b - x.lat) * sc]);
  const dpath = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  return `<svg class="wr-route ${cls}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
    <path d="${dpath}" pathLength="1" class="wr-path"/>
    ${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === 0 || i === pts.length - 1 ? 9 : 6}" class="wr-dot" style="--i:${i}"/>`).join("")}
  </svg>`;
}

const count = (v, fmt = "int") => `<span class="wr-count" data-to="${v}" data-fmt="${fmt}">0</span>`;

function slides(w) {
  const out = [];
  const names = TRAVELERS.map((t) => esc(t.name)).join(" & ");
  out.push({ bg: "g-sunset", html: `
    <div class="wr-blob b1"></div><div class="wr-blob b2"></div>
    <p class="wr-k">Đi Thôi ! présente</p>
    <h2 class="wr-huge">Vietnam<br>Wrapped</h2>
    <p class="wr-sub">${esc(w.title)} · ${names}</p>
    <p class="wr-hint">Touchez pour continuer →</p>` });
  if (w.km) out.push({ bg: "g-night bottom", html: `
    ${routeSvg(w.stops)}
    <p class="wr-k">Sur la route</p>
    <p class="wr-num">${count(w.km)}<small>km</small></p>
    <p class="wr-sub">entre vos ${w.stops.length} étapes, soit ${Math.max(1, Math.round((w.km / EARTH_KM) * 100))} % du tour de la Terre 🌏</p>
    ${w.walked ? `<p class="wr-pill">+ ${w.walked.toLocaleString("fr-FR")} km sur place, d'après vos positions</p>` : ""}` });
  if (w.allStops.length) out.push({ bg: "g-jade", html: `
    <p class="wr-k">${w.allStops.length} étapes</p>
    <ol class="wr-stops">${w.allStops.map((x, i) => `<li style="--i:${i}"><b>${String(i + 1).padStart(2, "0")}</b><span>${esc(x.name)}</span>${w.nights(x) ? `<small>${w.nights(x)} nuit${w.nights(x) > 1 ? "s" : ""}</small>` : ""}</li>`).join("")}</ol>` });
  out.push({ bg: "g-indigo", html: `
    <p class="wr-k">Le voyage en 3 chiffres</p>
    <div class="wr-trio">
      <p style="--i:0"><span>${count(w.days)}</span>jours</p>
      <p style="--i:1"><span>${count(w.flights)}</span>vol${w.flights > 1 ? "s" : ""} ✈️</p>
      <p style="--i:2"><span>${count(w.items)}</span>activités prévues</p>
    </div>` });
  if (w.photos) {
    const max = Math.max(...w.photosBy.map((p) => p.n), 1);
    const lead = [...w.photosBy].sort((a, b) => b.n - a.n)[0];
    out.push({ bg: "g-pink", html: `
      <p class="wr-k">Clic-clac</p>
      <p class="wr-num">${count(w.photos)}<small>photos</small></p>
      <div class="wr-bars">${w.photosBy.map((p, i) => `<div class="wr-bar" style="--i:${i}"><span>${esc(p.t.name)}</span><i style="--w:${p.n / max};background:${p.t.color}"></i><b>${p.n}</b></div>`).join("")}</div>
      ${lead.n ? `<p class="wr-sub">${esc(lead.t.name)} a dégainé le plus souvent (${Math.round((lead.n / w.photos) * 100)} %) 📸</p>` : ""}
      ${w.topStop ? `<p class="wr-pill">Lieu le plus photographié : ${esc(w.topStop.x.name)} (${w.topStop.n})</p>` : ""}` });
  }
  if (w.favs.length) out.push({ bg: "g-night", html: `
    <p class="wr-k">★ Vos photos du jour</p>
    <div class="wr-mosaic n${Math.min(w.favs.length, 9)}">${w.favs.slice(0, 9).map((p, i) => `<img src="${esc(p.thumbUrl || p.url)}" alt="" style="--i:${i}" decoding="async">`).join("")}</div>` });
  if (w.busiest && w.busiest.items.length > 1) out.push({ bg: "g-orange", html: `
    <p class="wr-k">Le jour le plus rempli</p>
    <h3 class="wr-big">${esc(fmtDayLong(w.busiest.date))}</h3>
    <p class="wr-sub">${w.busiest.stop ? esc(w.busiest.stop.name) + " · " : ""}${w.busiest.items.length} activités</p>
    <ul class="wr-list">${w.busiest.items.slice(0, 5).map((it, i) => `<li style="--i:${i}">${esc(it.title)}</li>`).join("")}</ul>` });
  if (w.spent) {
    const max = w.cats[0]?.v || 1;
    out.push({ bg: "g-jade", html: `
      <p class="wr-k">Le budget</p>
      <p class="wr-num">${count(Math.round(w.spent), "eur")}</p>
      <p class="wr-sub">soit ${eur(w.perDay)} par jour, à deux</p>
      <div class="wr-bars">${w.cats.slice(0, 4).map((c, i) => `<div class="wr-bar" style="--i:${i}"><span>${esc(c.label)}</span><i style="--w:${c.v / max};background:${c.color}"></i><b>${eur(c.v)}</b></div>`).join("")}</div>
      ${w.biggest ? `<p class="wr-pill">Plus grosse dépense : ${esc(w.biggest.label)} (${eur(w.biggest.eur)})</p>` : ""}` });
  }
  out.push({ bg: "g-sunset", html: `
    <div class="wr-blob b1"></div><div class="wr-blob b2"></div>
    <p class="wr-k">C'était</p>
    <h2 class="wr-huge">${esc(w.title)}</h2>
    <div class="wr-recap">
      <p><b>${w.km.toLocaleString("fr-FR")}</b>km</p><p><b>${w.allStops.length}</b>étapes</p>
      <p><b>${w.days}</b>jours</p><p><b>${w.photos}</b>photos</p>
    </div>
    <div class="wr-actions">
      <button type="button" class="btn btn-white" data-wr="share">${I.link} Partager</button>
      <button type="button" class="btn btn-ghost on-dark" data-wr="again">Revoir</button>
    </div>` });
  return out;
}

// Compteurs animés (seulement pendant 1,2 s à l'arrivée de la slide)
function animateCounts(el) {
  const els = [...el.querySelectorAll(".wr-count")];
  if (!els.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const t0 = performance.now(), D = 1200;
  const show = (c, v) => (c.textContent = c.dataset.fmt === "eur" ? eur(v) : Math.round(v).toLocaleString("fr-FR"));
  if (reduce) return els.forEach((c) => show(c, +c.dataset.to));
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - k, 3);
    els.forEach((c) => show(c, +c.dataset.to * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Image « story » 1080 × 1920 à partager
async function shareImage(w) {
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
  const g = cv.getContext("2d");
  try { await document.fonts.load('800 60px "Plus Jakarta Sans"'); } catch {}
  const F = (wt, px) => `${wt} ${px}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const bg = g.createLinearGradient(0, 0, 1080, 1920); bg.addColorStop(0, "#EA580C"); bg.addColorStop(0.55, "#DB2777"); bg.addColorStop(1, "#4C1D95");
  g.fillStyle = bg; g.fillRect(0, 0, 1080, 1920);
  g.fillStyle = "rgba(255,255,255,.85)"; g.font = F(800, 40); g.fillText("ĐI THÔI ! · WRAPPED", 90, 170);
  g.fillStyle = "#fff"; g.font = F(800, 120); g.fillText(w.title, 90, 320);
  // Parcours
  if (w.stops.length > 1) {
    const lats = w.stops.map((x) => +x.lat), lngs = w.stops.map((x) => +x.lng);
    const [a, b, c, e] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
    const k = Math.cos(((a + b) / 2) * Math.PI / 180), bw = 520, bh = 760;
    const sc = Math.min(bw / ((e - c) * k || 1), bh / (b - a || 1));
    const ox = 1080 - 90 - ((e - c) * k * sc), oy = 420;
    g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 8; g.setLineDash([22, 16]); g.lineCap = "round"; g.beginPath();
    w.stops.forEach((x, i) => { const px = ox + (x.lng - c) * k * sc, py = oy + (b - x.lat) * sc; i ? g.lineTo(px, py) : g.moveTo(px, py); });
    g.stroke(); g.setLineDash([]);
    w.stops.forEach((x) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(ox + (x.lng - c) * k * sc, oy + (b - x.lat) * sc, 14, 0, 7); g.fill(); });
  }
  const stats = [[w.km.toLocaleString("fr-FR"), "km"], [w.allStops.length, "étapes"], [w.days, "jours"], [w.photos, "photos"], [w.flights, "vols"]];
  stats.forEach(([v, l], i) => {
    const y = 520 + i * 230;
    g.fillStyle = "#fff"; g.font = F(800, 130); g.fillText(String(v), 90, y);
    g.fillStyle = "rgba(255,255,255,.75)"; g.font = F(700, 40); g.fillText(l.toUpperCase(), 94, y + 60);
  });
  g.fillStyle = "#fff"; g.font = F(700, 44); g.fillText(TRAVELERS.map((t) => t.name).join(" & "), 90, 1820);
  const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
  const file = new File([blob], "vietnam-wrapped.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: "Vietnam Wrapped" }); return; } catch { return; } }
  const lnk = document.createElement("a"); lnk.href = URL.createObjectURL(blob); lnk.download = file.name;
  document.body.appendChild(lnk); lnk.click(); lnk.remove(); setTimeout(() => URL.revokeObjectURL(lnk.href), 5000);
}

export function openWrapped(ctx) {
  const w = wrappedData(ctx);
  const list = slides(w);
  const { el, close } = overlay(`<div class="wr">
      <div class="wr-prog">${list.map(() => `<span><i></i></span>`).join("")}</div>
      ${list.map((x, i) => `<section class="wr-s ${x.bg}" data-i="${i}" aria-hidden="true">${x.html}</section>`).join("")}
      <button type="button" class="wr-tap prev" aria-label="Précédent"></button><button type="button" class="wr-tap next" aria-label="Suivant"></button>
    </div>`, "ovl-wrap");
  const secs = [...el.querySelectorAll(".wr-s")], bars = [...el.querySelectorAll(".wr-prog i")];
  let cur = -1;
  const go = (i) => {
    if (i < 0) i = 0;
    if (i >= secs.length) return;
    cur = i;
    secs.forEach((s, k) => { s.classList.toggle("on", k === i); s.setAttribute("aria-hidden", k === i ? "false" : "true"); });
    bars.forEach((b, k) => {
      b.getAnimations().forEach((a) => a.cancel());
      b.style.transform = k < i ? "scaleX(1)" : "scaleX(0)";
    });
    // Barre de progression : sa fin fait avancer (s'arrête toute seule à la dernière slide)
    const an = bars[i].animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: DUR, easing: "linear", fill: "forwards" });
    if (i < secs.length - 1) an.onfinish = () => cur === i && go(i + 1);
    animateCounts(secs[i]);
  };
  const anim = () => bars[cur]?.getAnimations()[0];
  // Appui long = pause ; relâcher = reprise
  let downAt = 0;
  el.addEventListener("pointerdown", (e) => { if (e.target.closest(".wr-tap")) { downAt = Date.now(); anim()?.pause(); el.classList.add("paused"); } });
  el.addEventListener("pointerup", () => { anim()?.play(); el.classList.remove("paused"); });
  el.querySelector(".wr-tap.next").addEventListener("click", () => { if (Date.now() - downAt < 350) cur === secs.length - 1 ? close() : go(cur + 1); });
  el.querySelector(".wr-tap.prev").addEventListener("click", () => { if (Date.now() - downAt < 350) go(cur - 1); });
  el.addEventListener("click", (e) => {
    const b = e.target.closest("[data-wr]");
    if (!b) return;
    if (b.dataset.wr === "again") go(0);
    if (b.dataset.wr === "share") shareImage(w).catch(() => toast("Partage impossible."));
  });
  const onVis = () => (document.hidden ? anim()?.pause() : anim()?.play());
  document.addEventListener("visibilitychange", onVis);
  new MutationObserver((_, mo) => { if (!el.isConnected) { document.removeEventListener("visibilitychange", onVis); mo.disconnect(); } }).observe(document.body, { childList: true });
  go(0);
}

export const wrappedActions = { wrapped: (ctx) => openWrapped(ctx) };
