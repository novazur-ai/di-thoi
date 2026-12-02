// Météo par étape avec Open-Meteo (gratuit sans clé pour un usage non commercial, données CC-BY 4.0).
// - prévisions jusqu'à 16 jours à l'avance ;
// - plus loin : moyennes des 3 dernières années aux mêmes dates (« normales »), utiles pour la valise.
// Tout est mis en cache dans le téléphone pour éviter les appels inutiles.
import { TZ_TRIP } from "./config.js";
import { esc, todayISO, addDays } from "./utils.js";

const FC_TTL = 3 * 3600 * 1000, NORM_TTL = 30 * 86400 * 1000;
const KEY = "dithoi-wx-v1";
let cache = null;
const load = () => (cache ??= (() => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } })());
let saveTimer = null;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch {} }, 400); };

// Codes météo OMM → icône + libellé
const WMO = [
  [[0], "☀️", "Ensoleillé"], [[1], "🌤️", "Plutôt dégagé"], [[2], "⛅", "Partiellement nuageux"], [[3], "☁️", "Couvert"],
  [[45, 48], "🌫️", "Brouillard"], [[51, 53, 55, 56, 57], "🌦️", "Bruine"], [[61, 63, 66, 80, 81], "🌧️", "Pluie"],
  [[65, 67, 82], "🌧️", "Forte pluie"], [[71, 73, 75, 77, 85, 86], "🌨️", "Neige"], [[95, 96, 99], "⛈️", "Orage"],
];
const wmo = (c) => WMO.find(([codes]) => codes.includes(c)) || [[], "🌡️", "—"];

const k = (lat, lng) => `${(+lat).toFixed(2)},${(+lng).toFixed(2)}`;
const pending = new Map();

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("Open-Meteo " + r.status);
  return r.json();
}

async function forecast(lat, lng) {
  const c = load(), id = "f" + k(lat, lng), hit = c[id];
  if (hit && Date.now() - hit.at < FC_TTL) return hit;
  const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=${encodeURIComponent(TZ_TRIP)}&forecast_days=16`);
  const d = j.daily, days = {};
  d.time.forEach((t, i) => (days[t] = { code: d.weather_code[i], max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), rain: d.precipitation_probability_max?.[i] ?? null }));
  c[id] = { at: Date.now(), days }; save();
  return c[id];
}

// Normales : moyenne des 3 dernières années, jour par jour (MM-JJ)
async function normals(lat, lng) {
  const c = load(), id = "n" + k(lat, lng), hit = c[id];
  if (hit && Date.now() - hit.at < NORM_TTL) return hit;
  const end = addDays(todayISO(), -7), start = String(+end.slice(0, 4) - 3) + end.slice(4);
  const j = await getJSON(`https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=${start}&end_date=${end}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=${encodeURIComponent(TZ_TRIP)}`);
  const d = j.daily, acc = {};
  d.time.forEach((t, i) => {
    if (d.temperature_2m_max[i] == null) return;
    const md = t.slice(5), a = (acc[md] ??= { max: 0, min: 0, wet: 0, n: 0 });
    a.max += d.temperature_2m_max[i]; a.min += d.temperature_2m_min[i]; a.wet += (d.precipitation_sum[i] || 0) >= 1 ? 1 : 0; a.n++;
  });
  const days = {};
  for (const [md, a] of Object.entries(acc)) days[md] = { max: Math.round(a.max / a.n), min: Math.round(a.min / a.n), wet: Math.round((a.wet / a.n) * 100) };
  c[id] = { at: Date.now(), days }; save();
  return c[id];
}

const inForecastRange = (date) => date >= todayISO() && date <= addDays(todayISO(), 15);

// Donnée d'un jour pour un lieu (prévision si possible, sinon normale)
function once(id, fn) {
  if (!pending.has(id)) pending.set(id, fn().finally(() => setTimeout(() => pending.delete(id), 0)));
  return pending.get(id);
}
async function dayWeather(lat, lng, date) {
  if (inForecastRange(date)) {
    const f = (await once(k(lat, lng) + "F", () => forecast(lat, lng))).days[date];
    if (f) return { kind: "f", ...f };
  }
  const n = (await once(k(lat, lng) + "N", () => normals(lat, lng))).days[date.slice(5)];
  return n ? { kind: "n", ...n } : null;
}

function cell(w, size) {
  if (!w) return "";
  if (w.kind === "f") {
    const [, ic, label] = wmo(w.code);
    return size === "big"
      ? `<span class="wx-ic" aria-hidden="true">${ic}</span><span><b>${w.max}°</b> / ${w.min}°<small>${esc(label)}${w.rain != null ? ` · pluie ${w.rain} %` : ""}</small></span>`
      : `<span aria-hidden="true">${ic}</span> <b>${w.max}°</b><span class="wx-min">${w.min}°</span>`;
  }
  const ic = w.wet >= 50 ? "🌦️" : w.wet >= 25 ? "⛅" : "☀️";
  return size === "big"
    ? `<span class="wx-ic" aria-hidden="true">${ic}</span><span><b>${w.max}°</b> / ${w.min}°<small>Moyenne des 3 dernières années · pluie ${w.wet} % des jours</small></span>`
    : `<span aria-hidden="true">${ic}</span> <b>${w.max}°</b><span class="wx-min">${w.min}°</span><span class="wx-n">moy.</span>`;
}

// Emplacement à remplir après l'affichage : <span data-wx="lat|lng|date|taille">
export function wxSlot(place, date, size = "small") {
  if (!place || place.lat == null || place.lng == null || !date) return "";
  return `<span class="wx wx-${size}" data-wx="${place.lat}|${place.lng}|${date}|${size}"></span>`;
}

// Remplit tous les emplacements visibles (appelé après chaque affichage, sans bloquer)
export function fillWeather(root = document) {
  const slots = root.querySelectorAll("[data-wx]:not([data-wx-done])");
  if (!slots.length || !navigator.onLine && !Object.keys(load()).length) return;
  slots.forEach((el) => {
    el.dataset.wxDone = "1";
    const [lat, lng, date, size] = el.dataset.wx.split("|");
    dayWeather(+lat, +lng, date).then((w) => { if (w) { el.innerHTML = cell(w, size); el.classList.add("on"); } }).catch(() => {});
  });
}

// Pour la valise : résumé des normales de chaque étape
export function stopSummaryHtml(stops) {
  const list = stops.filter((s) => s.lat != null && s.arrive);
  if (!list.length) return "";
  return `<div class="wx-stops">${list.map((s) => `<div class="wx-stop"><span class="grow"><strong>${esc(s.name)}</strong></span>${wxSlot(s, s.arrive, "small")}</div>`).join("")}</div>
    <p class="muted small">Météo : <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC-BY 4.0). Avant J-16, ce sont des moyennes, pas des prévisions.</p>`;
}

// Lecture immédiate depuis le cache (sans réseau), pour le résumé du soir
export function cachedDay(lat, lng, date) {
  const c = load(), f = c["f" + k(lat, lng)]?.days?.[date];
  if (f) return { ic: wmo(f.code)[1], max: f.max, min: f.min };
  const n = c["n" + k(lat, lng)]?.days?.[date.slice(5)];
  return n ? { ic: n.wet >= 50 ? "🌦️" : "☀️", max: n.max, min: n.min } : null;
}
