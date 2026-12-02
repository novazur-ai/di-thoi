// Résumé du soir : une image 1080 × 1350 (format portrait des réseaux) avec la journée en un coup d'œil,
// à garder ou à envoyer à la famille (partage Android : WhatsApp, Messages…).
import { TRAVELERS } from "./config.js";
import { esc, daysOfTrip, fmtDayLong, stopForDate, haversineKm, eur, addDays } from "./utils.js";
import { I, toast } from "./ui.js";
import { cachedDay } from "./weather.js";

export function recapData(ctx, date) {
  const { d, s } = ctx;
  const days = daysOfTrip(s), idx = days.indexOf(date);
  const st = stopForDate(d.stops, date);
  // Distance : somme des positions du jour, pour la personne qui a le plus de points
  let km = 0;
  for (const t of TRAVELERS) {
    const pts = d.checkins.filter((c) => c.date === date && (c.by || TRAVELERS[0].id) === t.id && c.lat != null).sort((a, b) => a.at - b.at);
    let sum = 0;
    for (let i = 1; i < pts.length; i++) sum += haversineKm(pts[i - 1], pts[i]);
    km = Math.max(km, sum);
  }
  // Jour d'arrivée sans positions : distance depuis l'étape précédente
  if (!km && st && st.arrive === date) {
    const prev = stopForDate(d.stops, addDays(date, -1));
    if (prev && prev.id !== st.id && prev.lat != null && st.lat != null) km = haversineKm(prev, st);
  }
  const items = d.items.filter((i) => i.date === date);
  const done = items.filter((i) => i.done);
  const photos = d.photos.filter((p) => p.date === date).sort((a, b) => (a.takenAt || a.createdAt || 0) - (b.takenAt || b.createdAt || 0));
  const favs = photos.filter((p) => p.favBy?.length);
  const pics = (favs.length ? favs : photos).slice(0, 2);
  const spent = d.expenses.filter((e) => e.date === date).reduce((a, e) => a + (+e.eur || 0), 0);
  const wx = st && st.lat != null ? cachedDay(st.lat, st.lng, date) : null;
  return { date, idx, st, km: Math.round(km), items, done: done.length ? done : items, photos, pics, spent, wx };
}

const loadImg = (src) => new Promise((res) => {
  if (!src) return res(null);
  const im = new Image();
  im.crossOrigin = "anonymous";
  im.onload = () => res(im); im.onerror = () => res(null);
  im.src = src;
});

function cover(g, im, x, y, w, h, r) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  if (im) {
    const sc = Math.max(w / im.width, h / im.height), iw = im.width * sc, ih = im.height * sc;
    g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  } else {
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, "#134E4A"); gr.addColorStop(1, "#EA580C");
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.font = "160px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("🇻🇳", x + w / 2, y + h / 2);
  }
  g.restore();
}

function fit(g, text, max) {
  let t = text;
  while (g.measureText(t).width > max && t.length > 3) t = t.slice(0, -2);
  return t === text ? t : t.trimEnd() + "…";
}

export async function drawRecap(ctx, date, canvas) {
  const r = recapData(ctx, date);
  const W = 1080, H = 1350;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d");
  await document.fonts?.ready;
  const F = (w, px) => `${w} ${px}px "Plus Jakarta Sans", system-ui, sans-serif`;

  const bg = g.createLinearGradient(0, 0, W * 0.4, H);
  bg.addColorStop(0, "#0F172A"); bg.addColorStop(0.6, "#0F2A2A"); bg.addColorStop(1, "#134E4A");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  // En-tête
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = "#FDBA74"; g.font = F(800, 30);
  g.fillText(((r.idx >= 0 ? `JOUR ${r.idx + 1} · ` : "") + fmtDayLong(date)).toUpperCase(), 64, 104);
  g.fillStyle = "#fff"; g.font = F(800, 84);
  g.fillText(fit(g, r.st?.name || "Notre journée", W - 128 - (r.wx ? 230 : 0)), 64, 196);
  if (r.wx) {
    g.textAlign = "right"; g.font = F(800, 52); g.fillText(`${r.wx.ic} ${r.wx.max}°`, W - 64, 190); g.textAlign = "left";
  }

  // Photos (photos du jour en priorité)
  const ims = await Promise.all(r.pics.map((p) => loadImg(p.url || p.thumbUrl)));
  const py = 248, ph = 600;
  if (ims.length >= 2) { cover(g, ims[0], 64, py, 468, ph, 36); cover(g, ims[1], 548, py, 468, ph, 36); }
  else cover(g, ims[0] || null, 64, py, W - 128, ph, 36);
  if (r.pics.some((p) => p.favBy?.length)) {
    g.fillStyle = "rgba(15,23,42,.7)"; g.beginPath(); g.roundRect(88, py + ph - 76, 300, 52, 26); g.fill();
    g.fillStyle = "#FDE68A"; g.font = F(800, 26); g.fillText("★ Photos du jour", 112, py + ph - 41);
  }

  // Chiffres
  const tiles = [
    [r.km ? `${r.km}` : "—", "km"], [String(r.done.length), r.done.length > 1 ? "activités" : "activité"],
    [String(r.photos.length), r.photos.length > 1 ? "photos" : "photo"], [r.spent ? eur(r.spent).replace(/\s/g, " ") : "—", "dépensés"],
  ];
  const ty = py + ph + 36, tw = (W - 128 - 3 * 20) / 4;
  tiles.forEach(([v, l], i) => {
    const x = 64 + i * (tw + 20);
    g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.roundRect(x, ty, tw, 150, 28); g.fill();
    g.fillStyle = i === 0 ? "#FDBA74" : "#fff"; g.font = F(800, v.length > 6 ? 40 : 54); g.textAlign = "center";
    g.fillText(v, x + tw / 2, ty + 78);
    g.fillStyle = "#94A3B8"; g.font = F(700, 24); g.fillText(l.toUpperCase(), x + tw / 2, ty + 122);
  });
  g.textAlign = "left";

  // Activités
  let y = ty + 218;
  g.font = F(700, 34);
  for (const it of r.done.slice(0, 3)) {
    g.fillStyle = "#6EE7B7"; g.fillText("✓", 64, y);
    g.fillStyle = "#E2E8F0"; g.fillText(fit(g, it.title, W - 180), 112, y);
    y += 54;
  }
  if (r.done.length > 3) { g.fillStyle = "#94A3B8"; g.font = F(600, 28); g.fillText(`+ ${r.done.length - 3} autres`, 112, y); }

  // Pied
  g.fillStyle = "#fff"; g.font = F(800, 34); g.fillText("Đi Thôi !", 64, H - 60);
  g.fillStyle = "#94A3B8"; g.font = F(600, 26); g.textAlign = "right";
  g.fillText(`${TRAVELERS.map((t) => t.name).join(" & ")} · ${ctx.s.title || "Vietnam 2027"}`, W - 64, H - 62);
  g.textAlign = "left";
  return r;
}

export function renderResume(ctx, date) {
  const days = daysOfTrip(ctx.s);
  const day = days.includes(date) ? date : ctx.today;
  return `<div class="page">
    <div class="page-head"><div><a class="back" href="#/programme/${day}">${I.back} Planning du jour</a><h1>Résumé du jour</h1></div></div>
    <div class="recap-wrap"><canvas id="recapCanvas" class="recap-cv" data-date="${esc(day)}" aria-label="Résumé de la journée"></canvas></div>
    <div class="row wrap gap-s recap-btns">
      <button type="button" class="btn btn-primary" data-act="recapShare" data-date="${esc(day)}">${I.link} Envoyer à la famille</button>
      <button type="button" class="btn btn-soft" data-act="recapSave" data-date="${esc(day)}">${I.dl} Enregistrer l'image</button>
    </div>
    <p class="muted small">Les km viennent de vos positions de la journée (ou de la distance depuis l'étape précédente le jour d'un trajet). Les photos du jour ★ sont mises en avant.</p>
  </div>`;
}

export function afterResume(ctx) {
  const cv = document.getElementById("recapCanvas");
  if (cv) drawRecap(ctx, cv.dataset.date, cv).catch(() => toast("Impossible de dessiner le résumé."));
}

const blobOf = () => new Promise((res) => document.getElementById("recapCanvas").toBlob(res, "image/jpeg", 0.9));

export const recapActions = {
  recapShare: async (ctx, el) => {
    const b = await blobOf();
    if (!b) return toast("Image indisponible (photo non autorisée ?).");
    const file = new File([b], `dithoi-${el.dataset.date}.jpg`, { type: "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Notre journée au Vietnam", text: "La journée d'aujourd'hui 🇻🇳" }); } catch {}
    } else recapActions.recapSave(ctx, el);
  },
  recapSave: async (ctx, el) => {
    const b = await blobOf();
    if (!b) return toast("Image indisponible.");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = `dithoi-${el.dataset.date}.jpg`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
};
