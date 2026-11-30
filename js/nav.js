// Barre de navigation en pilules : Programme · Carte · Bible
// La pilule colorée (« indicateur ») se déplace selon l'une des 3 animations.
const LS = "dithoi-navanim";
export const NAV_ANIMS = [
  { id: "glisse", label: "Glissement", hint: "La pilule glisse avec un petit rebond" },
  { id: "elastique", label: "Élastique", hint: "Elle s'étire jusqu'à l'onglet puis se rétracte" },
  { id: "pop", label: "Pop", hint: "Elle disparaît et réapparaît en rebondissant" },
];
export const getNavAnim = () => { try { return localStorage.getItem(LS) || "glisse"; } catch { return "glisse"; } };
export const setNavAnim = (id) => { try { localStorage.setItem(LS, id); } catch {} };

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
export function updateNav(tab, { animate = true, mode = getNavAnim() } = {}) {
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

  const T = (g, extra = "") => `translateX(${g.x}px)${extra}`;
  if (mode === "glisse") {
    ind.animate(
      [{ transform: T(from), width: from.w + "px" }, { transform: T(to), width: to.w + "px" }],
      { duration: 460, easing: "cubic-bezier(.45,1.45,.45,1)" }
    );
  } else if (mode === "elastique") {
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
  } else {
    ind.animate(
      [
        { transform: T(to, " scale(.4)"), opacity: 0 },
        { transform: T(to, " scale(1.12)"), opacity: 1, offset: 0.6 },
        { transform: T(to, " scale(1)"), opacity: 1 },
      ],
      { duration: 420, easing: "cubic-bezier(.3,1.4,.5,1)" }
    );
    const ic = nav.querySelector(`a[data-tab="${tab}"] .pt-ic`);
    ic?.animate([{ transform: "translateY(0)" }, { transform: "translateY(-7px)" }, { transform: "translateY(0)" }], { duration: 380, easing: "ease-out" });
  }
}

// Démo dans le menu : fait défiler la pilule sur les trois onglets
export function demoNav(mode) {
  const back = current;
  const seq = ["programme", "bible", "carte"];
  let i = 0;
  const step = () => {
    if (i < seq.length) { updateNav(seq[i++], { mode }); setTimeout(step, 650); }
    else updateNav(back, { mode, animate: true });
  };
  step();
}

window.addEventListener("resize", () => current && updateNav(current, { animate: false }));
