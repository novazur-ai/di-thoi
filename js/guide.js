// Mini-guide du premier lancement (3 écrans), à revoir depuis le Menu.
import { overlay } from "./countdown.js";

const SEEN = "dithoi-guide-seen";
const SLIDES = (ro) => [
  { ic: "🧭", t: "Trois onglets, tout le voyage", p: "Planning pour le jour par jour, Carte pour les étapes et le trajet, Bible pour le convertisseur, les phrases utiles et les urgences. Glissez à gauche ou à droite pour passer de l'un à l'autre." },
  ro
    ? { ic: "👀", t: "Vous êtes invité", p: "Vous pouvez tout consulter : programme, carte, photos, budget. La loupe en haut retrouve un lieu ou une activité. Seuls les voyageurs peuvent modifier." }
    : { ic: "✍️", t: "Ajoutez sans effort", p: "Cherchez un lieu dès 3 lettres, partagez un lien depuis Instagram ou Google Maps vers l'app, et tirez une activité par sa poignée pour la déplacer. Une suppression s'annule pendant 5 secondes." },
  ro
    ? { ic: "🇻🇳", t: "Suivez le voyage", p: "Pendant le voyage, la carte montre le trajet, et chaque journée affiche ses photos. Bonne visite !" }
    : { ic: "🇻🇳", t: "Sur place", p: "L'app note votre position quand elle est ouverte, garde vos documents hors ligne et montre l'adresse de l'hôtel au chauffeur. Chaque soir, choisissez votre photo du jour ★." },
];

export function openGuide(ctx) {
  const s = SLIDES(!!ctx.store.ro);
  let i = 0;
  const { el, close } = overlay(`<div class="gd"><div class="gd-ic" aria-hidden="true"></div><h2 class="gd-t"></h2><p class="gd-p"></p>
      <div class="gd-dots" aria-hidden="true">${s.map(() => "<i></i>").join("")}</div>
      <button type="button" class="btn btn-primary full" data-gd="next"></button></div>`, "ovl-light ovl-guide");
  const paint = () => {
    el.querySelector(".gd-ic").textContent = s[i].ic;
    el.querySelector(".gd-t").textContent = s[i].t;
    el.querySelector(".gd-p").textContent = s[i].p;
    el.querySelectorAll(".gd-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
    el.querySelector("[data-gd]").textContent = i === s.length - 1 ? "C'est parti" : "Suivant";
  };
  el.querySelector("[data-gd]").addEventListener("click", () => { if (++i >= s.length) return close(); paint(); });
  try { localStorage.setItem(SEEN, "1"); } catch {}
  paint();
}

// Premier lancement sur ce téléphone : on attend qu'aucune fenêtre ne soit ouverte
export function maybeGuide(ctx, tries = 0) {
  let seen = true;
  try { seen = !!localStorage.getItem(SEEN); } catch {}
  if (seen) return;
  if (document.querySelector("dialog[open], .ovl")) { if (tries < 20) setTimeout(() => maybeGuide(ctx, tries + 1), 3000); return; }
  openGuide(ctx);
}

export const guideActions = { guide: (ctx) => openGuide(ctx) };
