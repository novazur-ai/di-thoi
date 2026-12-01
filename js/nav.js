// Barre de navigation en pilules : Planning · Carte · Bible
// La pilule colorée (« indicateur ») passe d'un onglet à l'autre avec l'animation « élastique ».
import { debounce } from "./lifecycle.js";
let current = null;
const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function geom(tab) {
  const nav = document.getElementById("nav");
  const a = nav.querySelector(`a[data-tab="${tab}"]`);
  if (!a) return null;
  const nb = nav.querySelector(".tabs").getBoundingClientRect(), r = a.getBoundingClientRect();
  return { x: r.left - nb.left, w: r.width };
}

// tab = "programme" | "carte" | "bible" | null (page du menu : aucune pilule active)
export function updateNav(tab, { animate = true } = {}) {
  const nav = document.getElementById("nav");
  const ind = nav.querySelector(".nav-ind");
  nav.querySelectorAll("a[data-tab]").forEach((a) => {
    const on = a.dataset.tab === tab;
    a.classList.toggle("active", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
  const to = tab && geom(tab);
  if (!to) { ind.style.opacity = "0"; current = null; return; }
  const from = current && geom(current);
  ind.style.opacity = "1";
  ind.style.width = to.w + "px";
  ind.style.transform = `translateX(${to.x}px)`;
  const changed = current !== tab;
  current = tab;
  if (!animate || !from || !changed || reduce() || !ind.animate) return;

  // Élastique : la pilule s'étire jusqu'au nouvel onglet puis se rétracte
  const T = (g, extra = "") => `translateX(${g.x}px)${extra}`;
  const left = Math.min(from.x, to.x), right = Math.max(from.x + from.w, to.x + to.w);
  ind.animate(
    [
      { transform: T(from), width: from.w + "px" },
      { transform: `translateX(${left}px) scaleY(.82)`, width: right - left + "px", offset: 0.45 },
      { transform: T(to, " scaleY(1.06)"), width: to.w + "px", offset: 0.8 },
      { transform: T(to), width: to.w + "px" },
    ],
    { duration: 560, easing: "ease-in-out" }
  );
}

// Recalage si la largeur de la barre change (rotation, barre de défilement, police chargée…)
const realign = debounce(() => current && updateNav(current, { animate: false }), 100);
window.addEventListener("resize", realign);
if ("ResizeObserver" in window) addEventListener("DOMContentLoaded", () => { const t = document.querySelector(".tabs"); if (t) new ResizeObserver(realign).observe(t); });
