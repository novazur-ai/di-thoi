// Compte à rebours façon carte d'embarquement, double horloge et fenêtres plein écran.
import { TRAVELERS, TZ_HOME, TZ_TRIP } from "./config.js";
import { esc, daysOfTrip, fmtShort, fmtClock, diffDays } from "./utils.js";
import { I } from "./ui.js";
import { every } from "./lifecycle.js";

// Heure locale (date + heure dans un fuseau) → horodatage
export function zonedEpoch(date, time, tz) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  return guess - off(guess - off(guess));
}

// Le départ : premier vol « aller » s'il existe, sinon le premier jour du voyage à minuit
export function departure(ctx) {
  const days = daysOfTrip(ctx.s);
  if (!days.length) return null;
  const legs = ctx.d.transports.filter((t) => t.segment === "aller").sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || (a.time || "").localeCompare(b.time || ""));
  const fl = legs[0], last = legs[legs.length - 1]; // avec une escale : départ du 1er vol, arrivée du dernier
  const date = fl?.date || days[0];
  return { epoch: zonedEpoch(date, fl?.time || "00:00", TZ_HOME), date, time: fl?.time || "", from: fl?.from || "", to: last?.to || "", ref: fl?.ref || "", end: days[days.length - 1] };
}

const parts = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { j: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
};
const digits = (n, w) => String(n).padStart(w, "0").split("");
const flip = (u, n, w) => `<span class="fl-u" data-u="${u}">${digits(n, w).map((c) => `<span class="fd">${c}</span>`).join("")}</span>`;

function flipClock(epoch) {
  const p = parts(epoch - Date.now());
  const w = Math.max(2, String(p.j).length);
  return `<div class="flip" data-cd="${epoch}" data-w="${w}">
    <div class="fl-c">${flip("j", p.j, w)}<small>jours</small></div><b class="fl-sep">:</b>
    <div class="fl-c">${flip("h", p.h, 2)}<small>heures</small></div><b class="fl-sep">:</b>
    <div class="fl-c">${flip("m", p.m, 2)}<small>min</small></div><b class="fl-sep">:</b>
    <div class="fl-c">${flip("s", p.s, 2)}<small>sec</small></div></div>`;
}

const code = (x, fallback) => {
  const v = (x || fallback).trim();
  return /^[A-Za-z]{3}$/.test(v) ? `<span class="iata">${esc(v.toUpperCase())}</span>` : `<span class="iata long">${esc(v)}</span>`;
};

export function clocksHtml(cls = "") {
  return `<div class="dual-clock ${cls}">
    <span><i>🇫🇷</i><small>France</small><b data-clock="${TZ_HOME}">${fmtClock(TZ_HOME)}</b></span>
    <span><i>🇻🇳</i><small>Vietnam</small><b data-clock="${TZ_TRIP}">${fmtClock(TZ_TRIP)}</b></span></div>`;
}

// Carte d'embarquement complète
export function boardingPass(ctx) {
  const dep = departure(ctx);
  if (!dep) return "";
  return `<div class="bpass">
    <div class="bp-top"><span class="bp-brand">Đi Thôi ! <small>Boarding pass</small></span><span class="bp-tag">${esc(ctx.s.title || "Vietnam 2027")}</span></div>
    <div class="bp-route">
      <div>${code(dep.from, "MIL")}<small>Départ</small></div>
      <div class="bp-plane"><span></span>${I.plane}<span></span></div>
      <div class="r">${code(dep.to, "VN")}<small>Arrivée</small></div>
    </div>
    ${flipClock(dep.epoch)}
    <div class="bp-cut"></div>
    <dl class="bp-info">
      <div><dt>Passagers</dt><dd>${TRAVELERS.map((t) => esc(t.name)).join(" · ")}</dd></div>
      <div><dt>Vol</dt><dd>${esc(dep.ref || "—")}</dd></div>
      <div><dt>Date</dt><dd>${esc(fmtShort(dep.date))}</dd></div>
      <div><dt>Heure</dt><dd>${esc(dep.time || "—")}</dd></div>
      <div><dt>Retour</dt><dd>${esc(fmtShort(dep.end))}</dd></div>
    </dl>
    ${clocksHtml("on-dark")}
    <div class="bp-code" aria-hidden="true"></div>
  </div>`;
}

// Petite carte flottante sur la carte (avant le départ)
export function countdownMini(ctx) {
  const dep = departure(ctx);
  const p = parts(dep.epoch - Date.now());
  return `<button type="button" class="float-card cd-mini" data-act="cdOpen" aria-label="Compte à rebours">
    <span class="big">J-${diffDays(ctx.today, dep.date)}</span><span class="cd-hms" data-cdmini="${dep.epoch}">${pad2(p.h)}:${pad2(p.m)}:${pad2(p.s)}</span><span>Départ le ${esc(fmtShort(dep.date))}</span></button>`;
}
const pad2 = (n) => String(n).padStart(2, "0");

// Fenêtre plein écran générique
export function overlay(html, cls = "") {
  const el = document.createElement("div");
  el.className = "ovl " + cls;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.innerHTML = `<button type="button" class="ovl-x icon-btn" data-ovl-close aria-label="Fermer">${I.x}</button><div class="ovl-in">${html}</div>`;
  const close = () => { el.remove(); syncTicker(); removeEventListener("keydown", onKey); removeEventListener("hashchange", close); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  addEventListener("keydown", onKey);
  addEventListener("hashchange", close);
  el.addEventListener("click", (e) => { if (e.target.closest("[data-ovl-close]")) close(); });
  document.body.appendChild(el);
  syncTicker();
  return { el, close };
}

export function openCountdown(ctx) {
  overlay(`${boardingPass(ctx)}<p class="ovl-note">Le compte à rebours suit l'heure du vol aller (heure de Milan). Renseignez-le dans Avant de partir → Trajets et vols.</p>`, "ovl-dark");
  tick();
}

// Mise à jour chaque seconde, avec effet de bascule sur les chiffres qui changent
function tick() {
  document.querySelectorAll("[data-cd]").forEach((box) => {
    const p = parts(+box.dataset.cd - Date.now());
    const w = +box.dataset.w || 2;
    for (const [u, n, ww] of [["j", p.j, w], ["h", p.h, 2], ["m", p.m, 2], ["s", p.s, 2]]) {
      const ds = digits(n, ww), spans = box.querySelectorAll(`[data-u="${u}"] .fd`);
      spans.forEach((sp, i) => {
        if (sp.textContent === ds[i]) return;
        sp.textContent = ds[i];
        sp.classList.remove("go"); void sp.offsetWidth; sp.classList.add("go");
      });
    }
  });
  document.querySelectorAll("[data-cdmini]").forEach((el) => {
    const p = parts(+el.dataset.cdmini - Date.now());
    el.textContent = `${pad2(p.h)}:${pad2(p.m)}:${pad2(p.s)}`;
  });
}
// La minuterie ne tourne que si un compte à rebours est affiché (et l'app visible)
let stopTick = null;
export function syncTicker() {
  const need = !!document.querySelector("[data-cd], [data-cdmini]");
  if (need && !stopTick) stopTick = every(1000, tick, { runOnShow: true });
  else if (!need && stopTick) { stopTick(); stopTick = null; }
}

export const countdownActions = { cdOpen: (ctx) => openCountdown(ctx) };
