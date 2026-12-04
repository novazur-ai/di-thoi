// Notifications : activation sur ce téléphone et choix de ce qu'on reçoit (chacun ses réglages).
import { FCM_VAPID_KEY } from "./config.js";
import { esc } from "./utils.js";
import { toast } from "./ui.js";
import { sectionHead } from "./parts.js";

export const KINDS = [
  { id: "activity", label: "Les ajouts de l'autre", hint: "Regroupés, au plus toutes les 10 min" },
  { id: "flights", label: "Vols", hint: "La veille à 18 h, puis l'heure de départ conseillée" },
  { id: "photoDay", label: "Photo du jour", hint: "À 21 h (Vietnam) si vous n'en avez pas choisi" },
  { id: "recap", label: "Résumé du soir", hint: "À 21 h 30 (Vietnam)" },
];

const supported = () => "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
const active = () => supported() && Notification.permission === "granted" && !!localStorage.getItem("dithoi-push-id");

export function notifSectionHtml(ctx) {
  if (ctx.store.ro) return "";
  const me = ctx.store.me?.id, p = ctx.s.notif?.[me] || {};
  let status, btn = "";
  if (!FCM_VAPID_KEY) status = "À configurer : il manque la clé Web Push (voir le guide d'installation).";
  else if (ctx.store.mode === "demo") status = "Indisponibles en mode démo.";
  else if (!supported()) status = "Ce navigateur ne gère pas les notifications. Sur Android, installez l'app sur l'écran d'accueil depuis Chrome.";
  else if (Notification.permission === "denied") status = "Bloquées pour ce site : autorisez-les dans les réglages de Chrome (Paramètres des sites → Notifications).";
  else if (active()) { status = "Activées sur ce téléphone."; btn = `<button type="button" class="btn btn-ghost btn-sm" data-act="notifOff">Désactiver sur ce téléphone</button>`; }
  else { status = "Pas encore activées sur ce téléphone."; btn = `<button type="button" class="btn btn-primary btn-sm" data-act="notifOn">Activer les notifications</button>`; }
  return `<section class="card">${sectionHead("Notifications")}
    <p class="small muted">${esc(status)}</p>${btn ? `<div class="row wrap gap-s">${btn}</div>` : ""}
    <div class="notif-kinds">${KINDS.map((k) => `<label class="nk"><input type="checkbox" data-act="notifKind" data-id="${k.id}" ${p[k.id] === false ? "" : "checked"}><span><strong>${esc(k.label)}</strong><small>${esc(k.hint)}</small></span></label>`).join("")}</div>
  </section>`;
}

async function enable(ctx) {
  if (!FCM_VAPID_KEY) return toast("Clé Web Push manquante.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return toast("Notifications refusées.");
  try {
    const reg = await navigator.serviceWorker.ready;
    await ctx.store.pushToken(FCM_VAPID_KEY, reg);
    toast("Notifications activées 🔔");
  } catch (e) { toast("Activation impossible : " + (e.message || e)); }
  ctx.render();
}

// À chaque ouverture : on renouvelle le jeton (il change après une mise à jour de l'app)
export function refreshPush(ctx) {
  if (!FCM_VAPID_KEY || ctx.store.mode !== "firebase" || !supported() || Notification.permission !== "granted" || !localStorage.getItem("dithoi-push-id")) return;
  navigator.serviceWorker.ready.then((reg) => ctx.store.pushToken(FCM_VAPID_KEY, reg)).catch(() => {});
}

export const notifActions = {
  notifOn: (ctx) => enable(ctx),
  notifOff: async (ctx) => { await ctx.store.pushOff(); toast("Notifications désactivées sur ce téléphone."); ctx.render(); },
  notifKind: (ctx, el) => {
    const me = ctx.store.me.id;
    ctx.store.saveSettings({ notif: { [me]: { [el.dataset.id]: el.checked } } });
  },
};
