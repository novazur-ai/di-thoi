// Un seul gestionnaire pour toutes les minuteries : elles s'arrêtent quand l'app est cachée
// (écran éteint, autre appli) et reprennent au retour, pour économiser la batterie.
const timers = new Set();

function disarm(t) { clearTimeout(t.to); clearInterval(t.id); t.to = t.id = null; }
function arm(t) {
  disarm(t);
  if (t.align) {
    // Calé sur le changement de minute (ou autre pas) : une seule mise à jour utile
    t.to = setTimeout(() => { t.fn(); t.id = setInterval(t.fn, t.ms); }, t.align - (Date.now() % t.align) + 50);
  } else t.id = setInterval(t.fn, t.ms);
}

// every(ms, fn, { align, runOnShow }) → fonction d'arrêt
export function every(ms, fn, { align = 0, runOnShow = false } = {}) {
  const t = { ms, fn, align, runOnShow, id: null, to: null };
  timers.add(t);
  if (!document.hidden) arm(t);
  return () => { disarm(t); timers.delete(t); };
}

document.addEventListener("visibilitychange", () => {
  for (const t of timers) {
    if (document.hidden) disarm(t);
    else { if (t.runOnShow) t.fn(); arm(t); }
  }
});

export const debounce = (fn, ms = 150) => { let h; return (...a) => { clearTimeout(h); h = setTimeout(() => fn(...a), ms); }; };
