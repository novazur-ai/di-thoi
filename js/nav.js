// Barre de navigation en pilules : Programme · Carte · Bible
// La pilule colorée (« indicateur ») se déplace selon l'une des 3 animations.
const LS = "dithoi-navanim";
export const NAV_ANIMS = [
  { id: "glisse", label: "Glissement", hint: "La pilule glisse avec un petit rebond" },
  { id: "elastique", label: "Élastique", hint: "Elle s'étire jusqu'à l'onglet puis se rétracte" },
  { id: "pop", label: "Pop", hint: "Elle disparaît et réapparaît en rebondissant" },
  { id: "goutte", label: "Goutte", hint: "Elle se roule en goutte, saute puis s'étale", isNew: true },
  { id: "comete", label: "Comète", hint: "Elle file en laissant une traînée", isNew: true },
  { id: "rideau", label: "Rideau", hint: "La couleur se vide d'un côté et remplit l'autre", isNew: true },
  { id: "saut", label: "Saut", hint: "Elle bondit en arc et s'écrase à l'arrivée", isNew: true },
  { id: "flip", label: "Flip", hint: "Elle se retourne comme une carte", isNew: true },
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
  } else if (mode === "goutte") {
    const r = 48, cx0 = from.x + from.w / 2 - r / 2, cx1 = to.x + to.w / 2 - r / 2;
    ind.animate(
      [
        { transform: T(from), width: from.w + "px" },
        { transform: `translateX(${cx0}px)`, width: r + "px", offset: 0.25 },
        { transform: `translateX(${(cx0 + cx1) / 2}px) translateY(-16px) scale(.8)`, width: r + "px", offset: 0.55 },
        { transform: `translateX(${cx1}px) scale(1.05, .9)`, width: r + "px", offset: 0.78 },
        { transform: T(to), width: to.w + "px" },
      ],
      { duration: 640, easing: "ease-in-out" }
    );
  } else if (mode === "comete") {
    const run = (el, delay, op) =>
      el.animate(
        [{ transform: T(from), width: from.w + "px", opacity: op }, { transform: T(to), width: to.w + "px", opacity: op }],
        { duration: 420, delay, easing: "cubic-bezier(.6,0,.2,1)", fill: "backwards" }
      );
    [[90, 0.35], [170, 0.16]].forEach(([delay, op]) => {
      const g = ghost(ind, to);
      run(g, delay, op).finished.then(() => g.animate([{ opacity: op }, { opacity: 0 }], { duration: 160 }).finished).then(() => g.remove());
    });
    run(ind, 0, 1);
  } else if (mode === "rideau") {
    const right = to.x > from.x;
    const g = ghost(ind, from);
    g.animate(
      [{ clipPath: "inset(0 0 0 0 round 999px)" }, { clipPath: right ? "inset(0 0 0 100% round 999px)" : "inset(0 100% 0 0 round 999px)" }],
      { duration: 380, easing: "ease-in", fill: "forwards" }
    ).finished.then(() => g.remove());
    ind.animate(
      [{ clipPath: right ? "inset(0 100% 0 0 round 999px)" : "inset(0 0 0 100% round 999px)" }, { clipPath: "inset(0 0 0 0 round 999px)" }],
      { duration: 420, delay: 140, easing: "ease-out", fill: "backwards" }
    );
  } else if (mode === "saut") {
    const mid = (from.x + to.x) / 2, mw = (from.w + to.w) / 2;
    ind.animate(
      [
        { transform: T(from), width: from.w + "px" },
        { transform: T(from, " scale(1.06, .86)"), width: from.w + "px", offset: 0.12 },
        { transform: `translateX(${mid}px) translateY(-26px) scale(.92)`, width: mw * 0.8 + "px", offset: 0.5 },
        { transform: T(to, " scale(1.12, .82)"), width: to.w + "px", offset: 0.82 },
        { transform: T(to), width: to.w + "px" },
      ],
      { duration: 620, easing: "cubic-bezier(.4,0,.3,1)" }
    );
  } else if (mode === "flip") {
    const g = ghost(ind, from);
    g.animate([{ transform: T(from, " perspective(300px) rotateX(0deg)") }, { transform: T(from, " perspective(300px) rotateX(90deg)") }],
      { duration: 200, easing: "ease-in", fill: "forwards" }).finished.then(() => g.remove());
    ind.animate(
      [{ transform: T(to, " perspective(300px) rotateX(-90deg)") }, { transform: T(to, " perspective(300px) rotateX(12deg)"), offset: 0.75 }, { transform: T(to, " perspective(300px) rotateX(0deg)") }],
      { duration: 360, delay: 190, easing: "ease-out", fill: "backwards" }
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

// Copie temporaire de la pilule (traînées, rideau, flip)
function ghost(ind, g) {
  const el = document.createElement("span");
  el.className = "nav-ind ghost";
  el.setAttribute("aria-hidden", "true");
  el.style.cssText = `opacity:1;width:${g.w}px;transform:translateX(${g.x}px)`;
  ind.parentNode.insertBefore(el, ind);
  return el;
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
