// Réseau : bandeau « Hors ligne » (avec le nombre d'ajouts en attente d'envoi) et erreurs visibles.
import { toast } from "./ui.js";

export function initNet(ctx) {
  const bar = document.createElement("div");
  bar.id = "offbar"; bar.hidden = true; bar.setAttribute("role", "status");
  document.body.appendChild(bar);
  let wasOff = false;
  const paint = () => {
    const off = !navigator.onLine, n = ctx.store.pending || 0;
    bar.hidden = !off;
    document.body.classList.toggle("offline", off);
    if (off) bar.textContent = n ? `Hors ligne · ${n} ajout${n > 1 ? "s" : ""} en attente d'envoi` : "Hors ligne · vos ajouts seront envoyés au retour du réseau";
    if (wasOff && !off) toast("De retour en ligne ✓");
    wasOff = off;
  };
  addEventListener("online", paint); addEventListener("offline", paint);
  ctx.store.onPending = paint;
  paint();

  // Erreur inattendue : on le dit (au plus une fois par minute), au lieu d'échouer en silence
  let last = 0;
  addEventListener("unhandledrejection", (e) => {
    const r = e.reason;
    if (r?.name === "AbortError" || !navigator.onLine || Date.now() - last < 60000) return;
    last = Date.now();
    console.error(r);
    toast("Un problème est survenu. Si ça se répète : Menu → Forcer la mise à jour.", 6000);
  });
}
