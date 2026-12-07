// Jours de transport : heure de départ conseillée (selon vos marges) et rappel d'enregistrement en ligne.
import { esc, addDays } from "./utils.js";
import { I } from "./ui.js";

export const DEFAULT_MARGIN_INTL = 180;  // minutes avant le décollage, vols aller / retour (modifiable dans le Menu)
export const DEFAULT_MARGIN_DOM = 90;    // vols intérieurs
export const DEFAULT_TO_AIRPORT = 45;    // trajet jusqu'à l'aéroport

const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fmt = (n) => { const v = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`; };

export function leaveInfo(t, s = {}) {
  if (t.kind !== "vol" || t.connection || !/^\d{2}:\d{2}$/.test(t.time || "")) return null; // pas de conseil pour une correspondance
  const intl = t.segment === "aller" || t.segment === "retour";
  const margin = +(intl ? s.marginIntl ?? DEFAULT_MARGIN_INTL : s.marginDomestic ?? DEFAULT_MARGIN_DOM);
  const travel = +(t.toAirportMin ?? DEFAULT_TO_AIRPORT);
  const airport = toMin(t.time) - margin, leave = airport - travel;
  return { airport: fmt(airport), leave: fmt(leave), prevDay: leave < 0, margin, travel, from: t.segment === "aller" ? "Partir" : "Quitter l'hôtel" };
}

// Ligne sous un trajet (planning du jour)
export function adviceHtml(t, s) {
  const li = leaveInfo(t, s);
  if (!li) return "";
  return `<div class="tr-adv">${I.clock}<span class="grow"><strong>${li.from} vers ${li.leave}${li.prevDay ? " (la veille)" : ""}</strong>
      <small>À l'aéroport à ${li.airport} · marge ${li.margin} min + trajet ${li.travel} min</small></span>
      ${checkinBtn(t)}</div>`;
}

const checkinBtn = (t) => t.kind !== "vol" || t.connection ? "" : t.checkedIn
  ? `<button type="button" class="chip ok" data-act="trCheckin" data-id="${esc(t.id)}" aria-pressed="true">${I.check} Enregistré</button>`
  : `<button type="button" class="chip warn" data-act="trCheckin" data-id="${esc(t.id)}" aria-pressed="false">Enregistrement à faire</button>`;

// Encarts en haut du panneau de la carte : vol aujourd'hui, ou vol demain pas encore enregistré
export function transitAlerts(ctx) {
  const { d, s, today } = ctx;
  const tomorrow = addDays(today, 1);
  const now = new Date().toTimeString().slice(0, 5);
  const flights = d.transports.filter((t) => t.kind === "vol" && t.date && !t.connection);
  const todays = flights.filter((t) => t.date === today && (!t.time || t.time >= now));
  const tom = flights.filter((t) => t.date === tomorrow);
  const card = (t, when) => {
    const li = leaveInfo(t, s);
    return `<div class="transit ${when}">
      <div class="tz-k">${I.plane} ${when === "today" ? "Vol aujourd'hui" : "Vol demain"}${t.time ? ` · ${esc(t.time)}` : ""}${t.ref ? ` · ${esc(t.ref)}` : ""}</div>
      <strong class="tz-route">${esc(t.from)} → ${esc(t.to)}</strong>
      ${li ? `<p class="tz-leave">${li.from} vers <b>${li.leave}</b>${li.prevDay ? " (la veille)" : ""} <small>· à l'aéroport à ${li.airport}</small></p>` : ""}
      <div class="row wrap gap-s">${checkinBtn(t)}
        <a class="chip" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("aéroport " + t.from)}" target="_blank" rel="noopener">${I.map} Aéroport</a>
        ${d.docs.length ? `<a class="chip" href="#/avant">${I.file} Billets</a>` : ""}</div>
    </div>`;
  };
  return todays.map((t) => card(t, "today")).join("") + tom.map((t) => card(t, "tomorrow")).join("");
}

export const transitActions = {
  trCheckin: (ctx, el) => {
    const t = ctx.d.transports.find((x) => x.id === el.dataset.id);
    if (t) ctx.store.update("transports", t.id, { checkedIn: !t.checkedIn });
  },
};
