// Panneau du bas de la carte : 3 positions (replié, moitié, plein écran)
// On le tire par la poignée, ou on touche la poignée pour passer à la position suivante.
import { debounce } from "./lifecycle.js";
const $ = (id) => document.getElementById(id);
const desk = () => innerWidth >= 900;

function heights() {
  const H = $("mapView").clientHeight || innerHeight;
  return { peek: 92, half: Math.round(H * 0.52), full: H - 72 };
}

export function setSheet(ctx, state, { animate = true } = {}) {
  ctx.ui.sheet = state;
  const sheet = $("sheet");
  sheet.dataset.state = state;
  if (desk()) { sheet.style.height = ""; return; }
  const h = heights()[state];
  sheet.style.transition = animate ? "" : "none";
  sheet.style.height = h + "px";
  $("mapView").style.setProperty("--sheet-h", h + "px");
  $("sheetHandle").setAttribute("aria-expanded", String(state !== "peek"));
}

export function initSheet(ctx) {
  const sheet = $("sheet"), handle = $("sheetHandle");
  let startY = 0, startH = 0, lastY = 0, lastT = 0, vel = 0, dragging = false, moved = false;

  handle.addEventListener("pointerdown", (e) => {
    if (desk() || e.target.closest("[data-act]")) return; // les flèches d'étape du titre restent de simples boutons
    dragging = true; moved = false;
    startY = lastY = e.clientY; lastT = performance.now();
    startH = sheet.getBoundingClientRect().height;
    sheet.style.transition = "none";
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dy = e.clientY - startY;
    if (Math.abs(dy) > 6) moved = true;
    const { peek, full } = heights();
    const h = Math.max(peek - 20, Math.min(full + 10, startH - dy));
    sheet.style.height = h + "px";
    $("mapView").style.setProperty("--sheet-h", h + "px");
    const now = performance.now();
    vel = (e.clientY - lastY) / Math.max(1, now - lastT); // px/ms, positif = vers le bas
    lastY = e.clientY; lastT = now;
  });
  const end = () => {
    if (!dragging) return;
    dragging = false;
    sheet.style.transition = "";
    const order = ["peek", "half", "full"];
    if (!moved) {
      // simple toucher : position suivante (plein → replié)
      const i = order.indexOf(ctx.ui.sheet || "peek");
      return setSheet(ctx, order[(i + 1) % 3]);
    }
    const h = sheet.getBoundingClientRect().height, H = heights();
    let target;
    if (vel > 0.6) target = h > H.half ? "half" : "peek";       // lancé vers le bas
    else if (vel < -0.6) target = h < H.half ? "half" : "full"; // lancé vers le haut
    else target = order.reduce((best, k) => (Math.abs(H[k] - h) < Math.abs(H[best] - h) ? k : best), "peek");
    setSheet(ctx, target);
  };
  handle.addEventListener("pointerup", end);
  handle.addEventListener("pointercancel", end);
  window.addEventListener("resize", debounce(() => setSheet(ctx, ctx.ui.sheet || "peek", { animate: false }), 150));
  setSheet(ctx, ctx.ui.sheet || "peek", { animate: false });
}
