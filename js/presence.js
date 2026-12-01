// Présence en direct : chacun signale « je suis sur l'app » toutes les minutes.
// L'autre est considéré connecté si son dernier signal a moins de 3 minutes.
import { TRAVELERS } from "./config.js";
import { esc } from "./utils.js";
import { toast } from "./ui.js";
import { avatar } from "./parts.js";
import { every } from "./lifecycle.js";

const ONLINE_MS = 3 * 60 * 1000;
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.5 1.1 4.3 2.4.8-1.3 2.2-2.4 4.3-2.4 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="currentColor"/></svg>';
const fake = () => new URLSearchParams(location.search).has("fakeOnline");

export const partnerOf = (ctx) => TRAVELERS.find((t) => t.id !== ctx.me?.id) || TRAVELERS[1];

export function isOnline(ctx, id) {
  if (fake() && id !== ctx.me?.id) return true;
  const p = (ctx.d.presence || []).find((x) => x.id === id);
  return !!(p && p.online && Date.now() - p.at < ONLINE_MS);
}

// Les deux avatars ; celui de l'autre est entouré de petits cœurs quand il est connecté
export function presenceHtml(ctx, size = 32) {
  const other = partnerOf(ctx);
  const on = isOnline(ctx, other.id);
  return `<div class="avatars presence" title="${on ? esc(other.name) + " est sur l'app" : esc(other.name) + " n'est pas connecté·e"}">
    ${avatar(ctx.me?.id, size)}
    <span class="pres ${on ? "online" : ""}">${avatar(other.id, size)}${on ? `<span class="hearts" aria-hidden="true"><i>${HEART}</i><i>${HEART}</i><i>${HEART}</i></span><span class="pres-dot"></span>` : ""}</span>
  </div>`;
}

function burst() {
  const box = document.createElement("div");
  box.className = "heart-burst";
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="left:${8 + i * 9}%;animation-delay:${(i % 5) * 0.12}s">${HEART}</i>`).join("");
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3200);
}

export function initPresence(ctx) {
  const store = ctx.store;
  const beat = () => { if (document.visibilityState === "visible") store.setPresence(true); };
  beat();
  every(60 * 1000, beat);
  document.addEventListener("visibilitychange", () => store.setPresence(document.visibilityState === "visible"));
  window.addEventListener("pagehide", () => store.setPresence(false));

  let wasOnline = null;
  const check = () => {
    const other = partnerOf(ctx);
    const on = isOnline(ctx, other.id);
    if (wasOnline === false && on) { toast(`${other.name} vient d'ouvrir l'app`); burst(); }
    if (wasOnline !== null && wasOnline !== on) ctx.render();
    wasOnline = on;
  };
  store.onChange(check);
  every(30 * 1000, check, { runOnShow: true });
  check();
}
