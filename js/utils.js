// Petites fonctions utilitaires partagées

export const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// N'accepte que les liens http(s) (et les blob:/data: créés par l'app en mode démo)
export const safeUrl = (u) => {
  const s = String(u || "").trim();
  return /^(https?:|blob:|data:image\/)/i.test(s) ? s : "";
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- Dates (format AAAA-MM-JJ, sans fuseau) ----------
const pad = (n) => String(n).padStart(2, "0");
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromISO = (s) => {
  const [y, m, d] = String(s).split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
};
// ?today=AAAA-MM-JJ dans l'adresse permet de simuler une date (pratique pour tester)
const forcedToday = typeof location !== "undefined" ? new URLSearchParams(location.search).get("today") : null;
export const todayISO = () => (/^\d{4}-\d{2}-\d{2}$/.test(forcedToday || "") ? forcedToday : toISO(new Date()));
export const addDays = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const diffDays = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);
export const isISO = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));

export function daysOfTrip(settings) {
  const { startDate, endDate } = settings || {};
  if (!isISO(startDate) || !isISO(endDate) || endDate < startDate) return [];
  const out = [];
  for (let d = startDate; d <= endDate; d = addDays(d, 1)) out.push(d);
  return out;
}

const fmt = (opts) => new Intl.DateTimeFormat("fr-FR", opts);
export const fmtDay = (iso) => (isISO(iso) ? fmt({ weekday: "short", day: "numeric", month: "short" }).format(fromISO(iso)) : "");
export const fmtDayLong = (iso) => (isISO(iso) ? fmt({ weekday: "long", day: "numeric", month: "long" }).format(fromISO(iso)) : "");
export const fmtShort = (iso) => (isISO(iso) ? fmt({ day: "numeric", month: "short" }).format(fromISO(iso)) : "");
export const fmtFull = (iso) => (isISO(iso) ? fmt({ day: "numeric", month: "long", year: "numeric" }).format(fromISO(iso)) : "");
export const fmtClock = (tz) => fmt({ hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date());

// ---------- Argent ----------
export const eur = (n) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: n % 1 ? 2 : 0 }).format(n || 0);
export const vnd = (n) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n || 0) + " ₫";

// ---------- Géographie ----------
export function haversineKm(a, b) {
  const R = 6371, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const hasGeo = (o) =>
  !!o && o.lat != null && o.lng != null && o.lat !== "" && o.lng !== "" && Number.isFinite(+o.lat) && Number.isFinite(+o.lng);

// Extrait les coordonnées d'un lien Google Maps (formats longs uniquement)
export function parseMapsUrl(url) {
  const s = decodeURIComponent(String(url || ""));
  const pats = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/, /[?&](?:q|query|ll|destination|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/];
  for (const p of pats) {
    const m = s.match(p);
    if (m) return { lat: +m[1], lng: +m[2] };
  }
  return null;
}

// Lien Google Maps pour un lieu (lien enregistré > coordonnées > nom)
export function mapsLink(o) {
  if (!o) return "";
  if (safeUrl(o.mapsUrl)) return o.mapsUrl;
  if (hasGeo(o)) return `https://www.google.com/maps/search/?api=1&query=${o.lat},${o.lng}`;
  const q = o.place || o.name || o.title;
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : "";
}
export const directionsLink = (o) =>
  hasGeo(o)
    ? `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(o.hotelName || o.name || "")}`;

// ---------- Voyage ----------
export const sortStops = (stops) =>
  [...stops].sort((a, b) => (a.arrive || "9999").localeCompare(b.arrive || "9999") || (a.order || 0) - (b.order || 0));

// Étape qui couvre une date (la nuit du jour J)
export function stopForDate(stops, iso) {
  const s = sortStops(stops);
  return s.find((x) => x.arrive && x.depart && iso >= x.arrive && iso < x.depart) ||
    s.find((x) => x.arrive && x.depart && iso === x.depart) || null;
}

export function stopStatus(stop, today = todayISO()) {
  if (!stop.arrive || !stop.depart) return "";
  if (today >= stop.depart) return "fait";
  if (today >= stop.arrive) return "encours";
  return "avenir";
}

export const SLOTS = [
  { id: "matin", label: "Matin", t: "08:00" },
  { id: "dejeuner", label: "Déjeuner", t: "12:00" },
  { id: "aprem", label: "Après-midi", t: "14:30" },
  { id: "diner", label: "Dîner", t: "19:30" },
  { id: "soir", label: "Soir", t: "21:30" },
];
export const slotTime = (it) => (it.slot === "heure" ? it.time || "00:00" : (SLOTS.find((s) => s.id === it.slot) || SLOTS[0]).t);

export const routeKm = (stops) => {
  const s = sortStops(stops).filter(hasGeo);
  let km = 0;
  for (let i = 1; i < s.length; i++) km += haversineKm(s[i - 1], s[i]);
  return Math.round(km);
};

export function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const el = document.createElement("script");
    el.src = src;
    el.onload = res;
    el.onerror = () => rej(new Error("Chargement impossible : " + src));
    document.head.appendChild(el);
  });
}

export const download = (blob, name) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
};

// Bouton Grab : sur Android, ouvre l'appli Grab avec la destination pré-remplie
// (lien non documenté officiellement par Grab, à tester ; sinon site de Grab).
export function grabLink(o) {
  const android = /Android/i.test(navigator.userAgent);
  if (!android || !hasGeo(o)) return "https://www.grab.com/vn/";
  const fallback = encodeURIComponent("https://play.google.com/store/apps/details?id=com.grabtaxi.passenger");
  return `intent://open?screenType=BOOKING&dropOffLatitude=${o.lat}&dropOffLongitude=${o.lng}#Intent;scheme=grab;package=com.grabtaxi.passenger;S.browser_fallback_url=${fallback};end`;
}

// ---------- Plusieurs hôtels sur une même étape ----------
// Une étape garde ses champs hotel* tant qu'il n'y a qu'un hôtel. Dès qu'on la découpe, `stays`
// liste les séjours dans l'ordre : [{ id, n (nuits), hotelName, hotelPlaceId, … }]. Les dates de
// chaque séjour sont déduites des nuits, pour suivre un changement de dates de l'étape.
export const HOTEL_KEYS = ["hotelName", "hotelMapsUrl", "hotelLat", "hotelLng", "hotelPlaceId", "hotelAddress", "hotelBooked", "hotelBreakfast", "hotelNameVi", "hotelAddrVi"];
const pickHotel = (src) => Object.fromEntries(HOTEL_KEYS.filter((k) => src[k] !== undefined).map((k) => [k, src[k]]));
export const rawStays = (s) => {
  const raw = Array.isArray(s?.stays) ? s.stays.filter((y) => y && y.id) : [];
  const total = isISO(s?.arrive) && isISO(s?.depart) ? Math.max(0, diffDays(s.arrive, s.depart)) : 0;
  return raw.length >= 2 && total >= 2 ? raw.slice(0, total) : [];
};
// Séjours d'une étape, toujours au moins un. Chaque séjour se lit comme une étape (id, name, hotel*)
// avec en plus : sid (identifiant du séjour, "" s'il est seul), in, out, n, idx, count.
export function staysOf(s) {
  const raw = rawStays(s), base = { id: s.id, name: s.name, lat: s.lat, lng: s.lng };
  if (!raw.length) {
    const n = isISO(s.arrive) && isISO(s.depart) ? Math.max(0, diffDays(s.arrive, s.depart)) : 0;
    return [{ ...base, ...pickHotel(s), sid: "", in: s.arrive, out: s.depart, n, idx: 0, count: 1 }];
  }
  let d = s.arrive, left = diffDays(s.arrive, s.depart);
  return raw.map((y, i) => {
    const rest = raw.length - 1 - i;
    const n = rest ? Math.max(1, Math.min(Math.round(+y.n) || 1, left - rest)) : left;
    const o = { ...base, ...pickHotel(y), sid: y.id, in: d, out: addDays(d, n), n, idx: i, count: raw.length };
    d = o.out; left -= n;
    return o;
  });
}
// Séjour de la nuit d'une date (le dernier jour de l'étape renvoie au dernier hôtel)
export function stayForDate(s, iso) {
  const l = staysOf(s);
  return l.find((y) => y.in <= iso && iso < y.out) || (iso >= l[l.length - 1].out ? l[l.length - 1] : l[0]);
}
// Modification à envoyer à l'étape pour changer l'hôtel d'un séjour
export function stayPatch(s, sid, patch) {
  const raw = rawStays(s);
  if (!raw.length || !sid) return patch;
  const stays = raw.map((y) => (y.id === sid ? { ...y, ...patch } : y));
  return { stays, ...(stays[0].id === sid ? patch : {}) }; // le premier hôtel reste recopié sur l'étape
}
