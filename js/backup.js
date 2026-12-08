// Sauvegardes : copie automatique chaque semaine dans le téléphone, import d'un fichier, restauration.
// Concerne les textes du voyage (étapes, activités, dépenses, trajets, listes, idées, liens, réglages).
// Les photos et documents ne sont pas touchés.
import { esc } from "./utils.js";
import { toast, confirmBox } from "./ui.js";

const COLS = ["stops", "items", "expenses", "transports", "tasks", "ideas", "links", "hotels"];
const SETTINGS = ["title", "startDate", "endDate", "budgetTotal", "vndPerEur", "marginIntl", "marginDomestic"];
const KEY = "dithoi-backups-v1", WEEK = 7 * 86400000, MAX = 5;

const list = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const save = (l) => { try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, MAX))); } catch {} };

export function snapshot(ctx) {
  const data = {};
  for (const c of COLS) data[c] = ctx.d[c] || [];
  const settings = {};
  for (const k of SETTINGS) if (ctx.s[k] != null) settings[k] = ctx.s[k];
  return { at: Date.now(), data, settings };
}
const count = (snap) => COLS.reduce((a, c) => a + (snap.data[c]?.length || 0), 0);

function keep(ctx, label) {
  const snap = snapshot(ctx);
  if (!count(snap)) return;
  save([{ ...snap, label }, ...list()]);
}

// Une copie par semaine, faite en arrière-plan à l'ouverture
export function autoBackup(ctx) {
  if (ctx.store.ro) return;
  const last = list().find((b) => b.label === "auto");
  if (!last || Date.now() - last.at > WEEK) keep(ctx, "auto");
}

// Accepte nos sauvegardes automatiques et les fichiers « Exporter (JSON) »
function parse(obj) {
  const src = obj?.data && typeof obj.data === "object" ? obj.data : obj;
  if (!src || !COLS.some((c) => Array.isArray(src[c]))) throw new Error("Ce fichier n'est pas une sauvegarde Đi Thôi.");
  const data = {};
  for (const c of COLS) data[c] = (Array.isArray(src[c]) ? src[c] : []).filter((x) => x && typeof x.id === "string");
  const st = obj.settings || src.settings || {}, settings = {};
  for (const k of SETTINGS) if (st[k] != null) settings[k] = st[k];
  return { at: obj.at || Date.parse(obj.exportedAt) || Date.now(), data, settings, has: COLS.filter((c) => Array.isArray(src[c])), add: obj.mode === "ajout", title: String(obj.title || "") };
}

// Fichier d'ajout : complète le voyage sans rien supprimer (un élément déjà présent est mis à jour)
async function applyAdd(ctx, snap) {
  const n = count(snap);
  const ok = await confirmBox(`Ajouter « ${snap.title || "ces éléments"} » au voyage ? ${n} élément${n > 1 ? "s" : ""}${Object.keys(snap.settings).length ? " et les dates du voyage" : ""}. Rien n'est supprimé.`, "Ajouter");
  if (!ok) return false;
  keep(ctx, "avant restauration");
  for (const c of COLS) for (const x of snap.data[c]) {
    // Hôtels du comparateur : un relevé complète la fiche existante (on garde vos coups de cœur, « retenu », « réservé »)
    const old = c === "hotels" ? (ctx.d.hotels || []).find((h) => h.id === x.id) : null;
    ctx.store.restore(c, { ...old, ...x, by: old?.by || x.by || ctx.store.me.id, createdAt: old?.createdAt || x.createdAt || Date.now() });
  }
  if (Object.keys(snap.settings).length) ctx.store.saveSettings(snap.settings);
  toast("Ajouté au voyage ✓", 4000);
  ctx.render();
  return true;
}
// Utilisé par la boîte de réception (envois de Claude)
export const importObject = (ctx, obj) => applyAdd(ctx, parse(obj));

async function apply(ctx, snap) {
  if (snap.add) return applyAdd(ctx, snap);
  const when = new Date(snap.at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const ok = await confirmBox(`Restaurer la sauvegarde du ${when} ? Elle contient ${snap.data.stops.length} étapes, ${snap.data.items.length} activités et ${snap.data.expenses.length} dépenses. Les textes actuels du voyage seront remplacés (photos et documents non touchés).`, "Restaurer");
  if (!ok) return;
  keep(ctx, "avant restauration"); // filet de sécurité : la restauration est elle-même annulable
  for (const c of snap.has || COLS) { // une liste absente du fichier (ancienne sauvegarde) n'est pas touchée
    const ids = new Set(snap.data[c].map((x) => x.id));
    for (const x of [...(ctx.d[c] || [])]) if (!ids.has(x.id)) ctx.store.remove(c, x.id);
    for (const x of snap.data[c]) ctx.store.restore(c, x);
  }
  if (Object.keys(snap.settings).length) ctx.store.saveSettings(snap.settings);
  toast("Sauvegarde restaurée ✓", 4000);
  ctx.render();
}

export function backupSectionHtml(ctx) {
  if (ctx.store.ro) return "";
  const l = list();
  const fmt = (t) => new Date(t).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) + " à " + new Date(t).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return `<button type="button" class="btn btn-soft btn-sm" data-act="backupPick">Importer un fichier</button>
    <p class="small muted bk-note">Une copie des textes du voyage est aussi gardée chaque semaine dans ce téléphone (5 dernières).</p>
    ${l.length ? `<ul class="bk-list">${l.map((b, i) => `<li><span class="grow"><strong>${esc(fmt(b.at))}</strong><small>${b.label === "auto" ? "Copie automatique" : "Avant une restauration"} · ${count(b)} éléments</small></span>
      <button type="button" class="btn btn-ghost btn-sm" data-act="backupRestore" data-i="${i}">Restaurer</button></li>`).join("")}</ul>` : ""}`;
}

export const backupActions = {
  backupPick: (ctx) => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "application/json,.json";
    inp.onchange = async () => {
      const f = inp.files?.[0];
      if (!f) return;
      try { await apply(ctx, parse(JSON.parse(await f.text()))); }
      catch (e) { toast(e instanceof SyntaxError ? "Fichier illisible (ce n'est pas un fichier JSON valide)." : e.message, 6000); }
    };
    inp.click();
  },
  backupRestore: (ctx, el) => { const b = list()[+el.dataset.i]; if (b) apply(ctx, b); },
};
