// Déplacer une activité du planning : on la tire par sa poignée vers un autre moment de la journée,
// ou sur un autre jour (les pastilles J1, J2… en haut).
import { toast } from "./ui.js";
import { SLOTS, fmtShort } from "./utils.js";

export function initDrag(ctx) {
  let drag = null;
  const zoneAt = (x, y) => document.elementFromPoint(x, y)?.closest("[data-drop-slot], [data-drop-date]");
  const scroller = () => (document.body.classList.contains("wide") ? document.getElementById("view") : document.scrollingElement);

  document.addEventListener("pointerdown", (e) => {
    const grip = e.target.closest("[data-grip]");
    if (!grip || ctx.store.ro) return;
    const card = grip.closest(".it"), r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add("it-ghost");
    ghost.style.cssText = `width:${r.width}px;left:${r.left}px;top:${r.top}px`;
    document.body.appendChild(ghost);
    card.classList.add("it-lifted");
    document.body.classList.add("dragging");
    drag = { id: grip.dataset.grip, ghost, card, dx: e.clientX - r.left, dy: e.clientY - r.top, zone: null, grip };
    grip.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.ghost.style.left = e.clientX - drag.dx + "px";
    drag.ghost.style.top = e.clientY - drag.dy + "px";
    const z = zoneAt(e.clientX, e.clientY);
    if (z !== drag.zone) { drag.zone?.classList.remove("drop-on"); z?.classList.add("drop-on"); drag.zone = z; }
    // Défilement automatique près du haut et du bas de l'écran
    if (e.clientY > innerHeight - 130) scroller().scrollBy(0, 14);
    else if (e.clientY < 190 && !z?.dataset.dropDate) scroller().scrollBy(0, -14);
  });
  const end = (e, cancel) => {
    if (!drag) return;
    const { id, ghost, card, zone } = drag;
    drag = null;
    ghost.remove(); card.classList.remove("it-lifted"); zone?.classList.remove("drop-on");
    document.body.classList.remove("dragging");
    const it = ctx.d.items.find((x) => x.id === id);
    if (cancel || !zone || !it) return;
    const before = { date: it.date, slot: it.slot, time: it.time || "" };
    let patch, label;
    if (zone.dataset.dropDate) {
      if (zone.dataset.dropDate === it.date) return;
      patch = { date: zone.dataset.dropDate }; label = `Déplacé au ${fmtShort(patch.date)}`;
    } else {
      if (zone.dataset.dropSlot === it.slot) return;
      patch = { slot: zone.dataset.dropSlot, time: "" };
      label = `Déplacé : ${SLOTS.find((s) => s.id === patch.slot)?.label || patch.slot}`;
    }
    ctx.store.update("items", id, patch);
    toast(label, 5000, { label: "Annuler", fn: () => ctx.store.update("items", id, before) });
  };
  document.addEventListener("pointerup", (e) => end(e, false));
  document.addEventListener("pointercancel", (e) => end(e, true));
}
