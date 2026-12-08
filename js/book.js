// Livre de voyage PDF : couverture, carte, un chapitre par étape, une page photos par jour, page de fin.
// Chaque page est dessinée en image (A4 à 180 ppp), puis assemblée en PDF sans bibliothèque externe.
import { TRAVELERS } from "./config.js";
import { daysOfTrip, fmtFull, fmtDayLong, fmtShort, stopForDate, sortStops, slotTime, eur } from "./utils.js";
import { toast } from "./ui.js";
import { cachedDay } from "./weather.js";

const W = 1488, H = 2105;               // A4 portrait à 180 ppp
const PT_W = 595.28, PT_H = 841.89;     // A4 en points PDF
const INK = "#0F172A", JADE = "#0B6E5F", ORANGE = "#EA580C", CREAM = "#FBF7F0", MUTED = "#64748B";
const F = (w, px) => `${w} ${px}px "Bricolage Grotesque", "Plus Jakarta Sans", system-ui, sans-serif`;

// Police du livre : Bricolage Grotesque (licence OFL), hébergée avec l'app et chargée seulement à la création du PDF
const RANGES = {
  latin: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  "latin-ext": "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF",
  vietnamese: "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB",
};
let fontsReady = null;
function loadBookFont() {
  if (!("FontFace" in window)) return Promise.resolve();
  return (fontsReady ??= Promise.all([600, 700, 800].flatMap((w) => Object.entries(RANGES).map(([sub, range]) => {
    const f = new FontFace("Bricolage Grotesque", `url(${new URL(`../fonts/bricolage-grotesque-${sub}-${w}-normal.woff2`, import.meta.url).href}) format("woff2")`, { weight: String(w), unicodeRange: range, display: "swap" });
    document.fonts.add(f);
    return f.load().catch(() => null);
  }))));
}

// ---------- PDF minimal : une image JPEG pleine page par page ----------
function makePdf(pages) {
  const enc = new TextEncoder();
  const parts = [], offsets = [];
  let len = 0;
  const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); body(); push("\nendobj\n"); };
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const n = pages.length, kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${n} >>`));
  pages.forEach((p, i) => {
    const pg = 3 + i * 3, ct = pg + 1, im = pg + 2;
    obj(pg, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PT_W} ${PT_H}] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${ct} 0 R >>`));
    const cs = `q ${PT_W} 0 0 ${PT_H} 0 0 cm /Im${i} Do Q`;
    obj(ct, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(im, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); push(p.jpeg); push("\nendstream"); });
  });
  const xref = len, total = 3 + n * 3;
  push(`xref\n0 ${total}\n0000000000 65535 f \n`);
  for (let i = 1; i < total; i++) push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

// ---------- Outils de dessin ----------
const imgCache = new Map();
function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => {
    const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
    im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
  }));
  return imgCache.get(src);
}
function cover(g, im, x, y, w, h, r = 0, ay = 0.5) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  if (im) { const sc = Math.max(w / im.width, h / im.height); g.drawImage(im, x + (w - im.width * sc) / 2, y + (h - im.height * sc) * ay, im.width * sc, im.height * sc); }
  else { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, "#134E4A"); gr.addColorStop(1, ORANGE); g.fillStyle = gr; g.fillRect(x, y, w, h); }
  g.restore();
}
function wrap(g, text, x, y, maxW, lh, maxLines = 99) {
  const words = String(text).split(/\s+/); let line = "", n = 0;
  for (let i = 0; i < words.length; i++) {
    const t = line ? line + " " + words[i] : words[i];
    if (g.measureText(t).width > maxW && line) {
      if (++n >= maxLines) { g.fillText(line + "…", x, y); return y + lh; }
      g.fillText(line, x, y); y += lh; line = words[i];
    } else line = t;
  }
  if (line) { g.fillText(line, x, y); y += lh; }
  return y;
}
const pick = (list, n) => list.length <= n ? list : Array.from({ length: n }, (_, i) => list[Math.round((i * (list.length - 1)) / (n - 1))]);
const favFirst = (photos) => [...photos.filter((p) => p.favBy?.length), ...photos.filter((p) => !p.favBy?.length)];
function folio(g, n, label) {
  g.fillStyle = MUTED; g.font = F(700, 26); g.textAlign = "left"; g.fillText(label.toUpperCase(), 110, H - 80);
  g.textAlign = "right"; g.fillText(String(n), W - 110, H - 80); g.textAlign = "left";
}

// ---------- Pages ----------
// Photo de couverture du livre (rizières et montagnes, choisie par Théo)
const COVER = new URL("../img/cover-book.jpg", import.meta.url).href;

async function pageCover(g, ctx, hero) {
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  const im = (await loadImg(COVER)) || (await loadImg(hero?.url || hero?.thumbUrl));
  cover(g, im, 0, 0, W, H, 0, 0.12); // cadrage vers le haut : on garde le ciel et les montagnes
  // Voile sombre en haut pour le titre, léger en bas pour les noms
  const top = g.createLinearGradient(0, 0, 0, H * 0.42);
  top.addColorStop(0, "rgba(15,23,42,.82)"); top.addColorStop(0.6, "rgba(15,23,42,.45)"); top.addColorStop(1, "rgba(15,23,42,0)");
  g.fillStyle = top; g.fillRect(0, 0, W, H * 0.42);
  const bot = g.createLinearGradient(0, H * 0.84, 0, H);
  bot.addColorStop(0, "rgba(15,23,42,0)"); bot.addColorStop(1, "rgba(15,23,42,.75)");
  g.fillStyle = bot; g.fillRect(0, H * 0.84, W, H * 0.16);
  const s = ctx.s;
  g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 24;
  g.fillStyle = "#FDBA74"; g.font = F(800, 40); g.fillText("ĐI THÔI !", 110, 200);
  g.fillStyle = "#fff"; g.font = F(800, 168); g.letterSpacing = "-4px"; g.fillText(s.title || "Vietnam 2027", 100, 370); g.letterSpacing = "0px";
  g.fillStyle = "#E2E8F0"; g.font = F(600, 46);
  g.fillText(TRAVELERS.map((t) => t.name).join(" & "), 110, 460);
  if (s.startDate) { g.font = F(600, 40); g.fillText(`${fmtFull(s.startDate)} → ${fmtFull(s.endDate)}`, 110, H - 110); }
  g.shadowBlur = 0; g.shadowColor = "transparent";
}

async function pageMap(g, ctx, mapCanvas, st) {
  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  g.fillStyle = JADE; g.font = F(800, 34); g.fillText("NOTRE ITINÉRAIRE", 110, 190);
  g.fillStyle = INK; g.font = F(800, 96); g.fillText(`${st.stops} étapes, ${st.km.toLocaleString("fr-FR")} km`, 110, 300);
  if (mapCanvas) {
    const mw = W - 220, mh = Math.min(H - 900, mapCanvas.height * (mw / mapCanvas.width));
    g.save(); g.beginPath(); g.roundRect(110, 380, mw, mh, 40); g.clip();
    const sc = Math.max(mw / mapCanvas.width, mh / mapCanvas.height);
    g.drawImage(mapCanvas, 110 + (mw - mapCanvas.width * sc) / 2, 380 + (mh - mapCanvas.height * sc) / 2, mapCanvas.width * sc, mapCanvas.height * sc);
    g.restore();
  }
  const tiles = [[st.days || "—", "jours"], [st.flights, "vols"], [st.photos, "photos"], [st.spent ? eur(st.spent) : "—", "à deux"]];
  const tw = (W - 220 - 3 * 30) / 4, ty = H - 470;
  tiles.forEach(([v, l], i) => {
    const x = 110 + i * (tw + 30);
    g.fillStyle = i === 0 ? INK : "#fff"; g.beginPath(); g.roundRect(x, ty, tw, 230, 36); g.fill();
    g.fillStyle = i === 0 ? "#fff" : INK; g.textAlign = "center"; g.font = F(800, String(v).length > 6 ? 54 : 84); g.fillText(String(v), x + tw / 2, ty + 125);
    g.fillStyle = i === 0 ? "#FDBA74" : MUTED; g.font = F(700, 30); g.fillText(l.toUpperCase(), x + tw / 2, ty + 185);
  });
  g.textAlign = "left";
  folio(g, 2, "Đi Thôi !");
}

async function pageStop(g, ctx, x, i, pageNo) {
  const { d } = ctx;
  g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
  const photos = favFirst(d.photos.filter((p) => p.stopId === x.id));
  cover(g, await loadImg(photos[0]?.url || photos[0]?.thumbUrl), 0, 0, W, H * 0.46);
  g.fillStyle = ORANGE; g.font = F(800, 220); g.fillText(String(i + 1).padStart(2, "0"), 100, H * 0.46 + 230);
  g.fillStyle = INK; g.font = F(800, 120); wrap(g, x.name, 100, H * 0.46 + 380, W - 200, 130, 2);
  g.fillStyle = MUTED; g.font = F(600, 44);
  const nights = x.arrive && x.depart ? Math.round((new Date(x.depart) - new Date(x.arrive)) / 86400000) : 0;
  let y = H * 0.46 + 520;
  if (x.arrive) { g.fillText(`${fmtShort(x.arrive)}${x.depart ? " → " + fmtShort(x.depart) : ""}${nights ? ` · ${nights} nuit${nights > 1 ? "s" : ""}` : ""}`, 100, y); y += 64; }
  const wx = x.lat != null && x.arrive ? cachedDay(x.lat, x.lng, x.arrive) : null;
  const hn = (Array.isArray(x.stays) && x.stays.length > 1 ? x.stays.map((s) => s.hotelName).filter(Boolean).join(" · ") : x.hotelName) || "";
  if (hn) { g.fillText(`🏨 ${hn}`, 100, y); y += 64; }
  if (wx) { g.fillText(`${wx.ic} ${wx.max}° / ${wx.min}°`, 100, y); y += 64; }
  const items = d.items.filter((it) => it.date && x.arrive && it.date >= x.arrive && (!x.depart || it.date <= x.depart)).sort((a, b) => a.date.localeCompare(b.date) || slotTime(a).localeCompare(slotTime(b)));
  y += 30; g.font = F(600, 38);
  for (const it of items.slice(0, 9)) {
    if (y > H - 170) break;
    g.fillStyle = JADE; g.fillText("●", 100, y); g.fillStyle = INK; y = wrap(g, it.title, 150, y, W - 260, 52, 1) + 6;
  }
  folio(g, pageNo, x.name);
}

async function pageDay(g, ctx, day, idx, pageNo) {
  const { d } = ctx;
  const st = stopForDate(d.stops, day);
  const photos = pick(favFirst(d.photos.filter((p) => p.date === day).sort((a, b) => (a.takenAt || 0) - (b.takenAt || 0))), 5);
  g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
  g.fillStyle = ORANGE; g.font = F(800, 34); g.fillText(`JOUR ${idx + 1}${st ? " · " + st.name.toUpperCase() : ""}`, 110, 170);
  g.fillStyle = INK; g.font = F(800, 76); g.fillText(fmtDayLong(day), 110, 260);
  const ims = await Promise.all(photos.map((p, i) => loadImg(i === 0 ? p.url || p.thumbUrl : p.thumbUrl || p.url)));
  const top = 320, gw = W - 220, gap = 24;
  if (ims.length === 1) cover(g, ims[0], 110, top, gw, 1300, 36);
  else if (ims.length) {
    cover(g, ims[0], 110, top, gw, 860, 36);
    const rest = ims.slice(1), cw = (gw - gap * (rest.length - 1)) / rest.length;
    rest.forEach((im, i) => cover(g, im, 110 + i * (cw + gap), top + 860 + gap, cw, 420, 28));
  }
  if (photos[0]?.favBy?.length) {
    g.fillStyle = "rgba(15,23,42,.72)"; g.beginPath(); g.roundRect(140, top + 30, 380, 72, 36); g.fill();
    g.fillStyle = "#FDE68A"; g.font = F(800, 34); g.fillText("★ Photo du jour", 172, top + 78);
  }
  let y = top + (ims.length > 1 ? 860 + gap + 420 : 1300) + 110;
  const items = d.items.filter((it) => it.date === day).sort((a, b) => slotTime(a).localeCompare(slotTime(b)));
  g.font = F(600, 38);
  for (const it of items.slice(0, 5)) {
    if (y > H - 170) break;
    g.fillStyle = JADE; g.fillText("✓", 110, y); g.fillStyle = INK; y = wrap(g, it.title, 165, y, W - 280, 52, 1) + 4;
  }
  folio(g, pageNo, st?.name || "Đi Thôi !");
}

async function pageEnd(g, ctx, st, favs) {
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  const ims = await Promise.all(pick(favs, 6).map((p) => loadImg(p.thumbUrl || p.url)));
  const cw = (W - 220 - 2 * 20) / 3;
  ims.forEach((im, i) => cover(g, im, 110 + (i % 3) * (cw + 20), 160 + Math.floor(i / 3) * (cw + 20), cw, cw, 28));
  const y0 = ims.length ? 160 + Math.ceil(ims.length / 3) * (cw + 20) + 120 : 500;
  g.fillStyle = "#FDBA74"; g.font = F(800, 36); g.fillText("FIN DU VOYAGE", 110, y0);
  g.fillStyle = "#fff"; g.font = F(800, 110); g.fillText("Hẹn gặp lại,", 110, y0 + 140); g.fillText("Việt Nam !", 110, y0 + 270);
  g.fillStyle = "#94A3B8"; g.font = F(600, 40); g.fillText("(« À bientôt, Vietnam ! »)", 110, y0 + 350);
  g.fillStyle = "#CBD5E1"; g.font = F(600, 44);
  g.fillText(`${st.days || "—"} jours · ${st.stops} étapes · ${st.photos} photos`, 110, H - 200);
  g.fillStyle = "#fff"; g.font = F(800, 40); g.fillText("Đi Thôi !", 110, H - 110);
}

// ---------- Assemblage ----------
export async function buildBook(ctx, { tripStats, makeTripCanvas }) {
  const { d, s } = ctx;
  const st = tripStats(d, s);
  let days = daysOfTrip(s);
  if (!days.length) days = [...new Set(d.photos.map((p) => p.date).filter(Boolean))].sort();
  const stops = sortStops(d.stops);
  const photoDays = days.filter((day) => d.photos.some((p) => p.date === day));
  const total = 3 + stops.length + photoDays.length;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  await loadBookFont();
  try { await document.fonts.load(F(800, 60), "Hội Việt"); await document.fonts.load(F(600, 40), "Hẹn gặp"); } catch {}
  const pages = [];
  const snap = async () => {
    const b = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.86));
    if (!b) throw new Error("Une photo bloque l'export (accès refusé).");
    pages.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: W, h: H });
    toast(`Livre : page ${pages.length} / ${total}…`, 4000);
    await new Promise((r) => setTimeout(r, 0)); // laisse respirer l'affichage
  };
  const favs = favFirst(d.photos).filter((p) => p.favBy?.length);
  let mapCanvas = null;
  try { mapCanvas = await makeTripCanvas(ctx); } catch {}
  g.textBaseline = "alphabetic";
  await pageCover(g, ctx, favs[0] || d.photos[0]); await snap();
  await pageMap(g, ctx, mapCanvas, st); await snap();
  let n = 3;
  for (const [i, x] of stops.entries()) {
    await pageStop(g, ctx, x, i, n++); await snap();
    for (const day of photoDays.filter((dd) => stopForDate(d.stops, dd)?.id === x.id)) { await pageDay(g, ctx, day, days.indexOf(day), n++); await snap(); }
  }
  for (const day of photoDays.filter((dd) => !stopForDate(d.stops, dd))) { await pageDay(g, ctx, day, days.indexOf(day), n++); await snap(); }
  await pageEnd(g, ctx, st, favs.length ? favs : d.photos); await snap();
  imgCache.clear();
  return makePdf(pages);
}

export async function exportBook(ctx, deps) {
  toast("Préparation du livre…", 4000);
  try {
    const pdf = await buildBook(ctx, deps);
    const name = `${(ctx.s.title || "Vietnam 2027").replace(/[^\p{L}\p{N}]+/gu, "-")}-livre.pdf`;
    const file = new File([pdf], name, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch {} }
    const a = document.createElement("a"); a.href = URL.createObjectURL(pdf); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast(`Livre prêt : ${Math.round(pdf.size / 1e6 * 10) / 10} Mo`);
  } catch (e) { toast("Livre impossible : " + (e.message || e)); }
}
