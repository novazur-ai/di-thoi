// Position automatique : une prise à l'ouverture de l'app puis toutes les 10 minutes
// tant qu'elle reste ouverte. Enregistrée seulement pendant le voyage (± 1 jour) et
// seulement si on a bougé d'au moins 250 m ou si la dernière date de plus d'une heure.
import { daysOfTrip, addDays, haversineKm, stopForDate } from "./utils.js";
import { form } from "./ui.js";

const ASKED = "dithoi-geo-asked";
const EVERY = 10 * 60 * 1000;
const MIN_KM = 0.25;
const MAX_GAP = 60 * 60 * 1000;
let started = false, lastSnap = 0;

function inTrip(ctx) {
  const days = daysOfTrip(ctx.s);
  if (!days.length) return false;
  return ctx.today >= addDays(days[0], -1) && ctx.today <= addDays(days[days.length - 1], 1);
}

function snap(ctx) {
  if (Date.now() - lastSnap < 2 * 60 * 1000) return;
  lastSnap = Date.now();
  navigator.geolocation.getCurrentPosition(
    (p) => {
      if (!inTrip(ctx) || !ctx.me) return;
      const pt = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) };
      const mine = (ctx.d.checkins || []).filter((c) => c.by === ctx.me.id).sort((a, b) => b.at - a.at);
      const last = mine[0];
      if (last && haversineKm(last, pt) < MIN_KM && Date.now() - last.at < MAX_GAP) return;
      const st = stopForDate(ctx.d.stops, ctx.today);
      ctx.store.add("checkins", { ...pt, acc: Math.round(p.coords.accuracy), at: Date.now(), date: ctx.today, stopId: st?.id || "", auto: true });
    },
    () => {},
    // Précision « réseau » (moins gourmande que le GPS pur), position récente acceptée
    { enableHighAccuracy: false, maximumAge: 5 * 60 * 1000, timeout: 20000 }
  );
}

function start(ctx) {
  if (started) return;
  started = true;
  snap(ctx);
  setInterval(() => document.visibilityState === "visible" && snap(ctx), EVERY);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && snap(ctx));
}

export async function initGeo(ctx) {
  if (!("geolocation" in navigator)) return;
  let state = "prompt";
  try { state = (await navigator.permissions.query({ name: "geolocation" })).state; } catch {}
  if (state === "granted") return start(ctx);
  if (state === "denied") return;
  try { if (localStorage.getItem(ASKED)) return; } catch {}
  const ok = await form({
    title: "Partager votre position ?",
    intro: "Pendant le voyage, l'app note votre position à son ouverture puis toutes les 10 minutes pour dessiner votre vrai trajet sur la carte. Rien n'est enregistré quand l'app est fermée.",
    fields: [],
    submitLabel: "Autoriser",
  });
  try { localStorage.setItem(ASKED, "1"); } catch {}
  if (!ok) return;
  // Déclenche la demande d'autorisation du navigateur
  navigator.geolocation.getCurrentPosition(() => start(ctx), () => {}, { timeout: 20000 });
}
