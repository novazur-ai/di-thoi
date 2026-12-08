// Écrans « Avant de partir » et « Réglages »
import { TRAVELERS, TZ_HOME, TZ_TRIP } from "./config.js";
import { esc, staysOf, sortStops, daysOfTrip, diffDays, fmtShort, fmtFull, fmtDayLong, fmtClock, isISO, SLOTS, safeUrl, mapsLink, eur, uid, download } from "./utils.js";
import { I, KIND_ICON, form, toast, confirmBox } from "./ui.js";
import { trav, stopDates, extLink, uploadBtn, empty, sectionHead, addBtn, avatar } from "./parts.js";
import { itemForm } from "./views-trip.js";
import { presenceHtml, partnerOf } from "./presence.js";
import { versionSectionHtml, forceUpdate } from "./version.js";
import { docState, openDoc } from "./offline.js";
import { stopSummaryHtml } from "./weather.js";
import { notifSectionHtml } from "./notify.js";
import { backupSectionHtml } from "./backup.js";
import { inboxSectionHtml } from "./inbox.js";
import { boardingPass, clocksHtml } from "./countdown.js";
import { DEFAULT_MARGIN_INTL, DEFAULT_MARGIN_DOM, DEFAULT_TO_AIRPORT } from "./transit.js";

const SEGMENTS = [
  { value: "approche", label: "Trajet vers l'aéroport" },
  { value: "aller", label: "Vol aller" },
  { value: "interne", label: "Sur place (vol, train…)" },
  { value: "retour", label: "Vol retour" },
];
const KINDS = [
  { value: "vol", label: "Avion" }, { value: "train", label: "Train" }, { value: "voiture", label: "Voiture" },
  { value: "bus", label: "Bus" }, { value: "grab", label: "Grab / taxi" }, { value: "autre", label: "Autre" },
];

// =====================================================================
//  AVANT DE PARTIR
// =====================================================================
export function renderAvant(ctx) {
  const { d, s, today, ui, me } = ctx;
  const tasks = d.tasks;
  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;
  const days = daysOfTrip(s);

  const countdown = days.length
    ? today < days[0]
      ? `<span class="big">J-${diffDays(today, days[0])}</span><span>Départ le ${esc(fmtFull(days[0]))} · retour le ${esc(fmtFull(days[days.length - 1]))}</span>`
      : `<span class="big">${today > days[days.length - 1] ? "Terminé" : "C'est parti !"}</span><span>${esc(fmtFull(days[0]))} → ${esc(fmtFull(days[days.length - 1]))}</span>`
    : `<span class="big">Dates à fixer</span><span><a class="link" href="#/reglages">Renseigner le départ et le retour</a></span>`;

  // --- Trajets
  const trs = [...d.transports].sort((a, b) => SEGMENTS.findIndex((x) => x.value === a.segment) - SEGMENTS.findIndex((x) => x.value === b.segment) || (a.date || "").localeCompare(b.date || "") || (a.time || "").localeCompare(b.time || ""));
  const trHtml = trs.length
    ? SEGMENTS.map((sg) => {
        const list = trs.filter((t) => t.segment === sg.value);
        if (!list.length) return "";
        return `<div class="seg-k">${esc(sg.label)}</div>${list.map((t) => `<button type="button" class="tr" data-act="trEdit" data-id="${esc(t.id)}">
          <span class="tr-ic">${KIND_ICON[t.kind] || I.pin}</span>
          <span class="grow"><strong>${esc(t.from)} <span class="arrow">→</span> ${esc(t.to)}</strong>
          <small>${t.date ? esc(fmtDayLong(t.date)) : "Date à préciser"}${t.time ? " · " + esc(t.time) : ""}${t.arrTime ? " → " + esc(t.arrTime) : ""}${t.ref ? " · " + esc(t.ref) : ""}</small></span>
          <span class="status ${t.booked ? "st-done" : "st-warn"}">${t.booked ? "Réservé" : "À réserver"}</span></button>`).join("")}`;
      }).join("")
    : `<p class="muted">Ajoutez le trajet Nice → Milan, les vols aller/retour et les vols internes.</p>`;

  // --- Hébergements (tirés des étapes)
  const stops = sortStops(d.stops);
  const hotelHtml = stops.length
    ? stops.flatMap(staysOf).map((x) => `<button type="button" class="tr" data-act="stayEdit" data-id="${esc(x.id)}" data-stay="${esc(x.sid)}"><span class="tr-ic">${I.home}</span>
        <span class="grow"><strong>${esc(x.hotelName || x.name)}</strong><small>${esc(x.name)} · ${esc(stopDates({ arrive: x.in, depart: x.out }))}</small></span>
        <span class="status ${x.hotelBooked ? "st-done" : "st-warn"}">${x.hotelBooked ? "Réservé" : "À réserver"}</span></button>`).join("")
    : `<p class="muted">Les hébergements se renseignent dans chaque étape (onglet Carte).</p>`;

  // --- Checklists
  const taskRow = (t) => {
    const late = !t.done && isISO(t.due) && t.due < today;
    return `<div class="task ${t.done ? "done" : ""}"><input type="checkbox" class="chk" data-act="taskToggle" data-id="${esc(t.id)}" ${t.done ? "checked" : ""} aria-label="${esc(t.label)}">
      <button type="button" class="task-l" data-act="taskEdit" data-id="${esc(t.id)}">${esc(t.label)}</button>
      ${t.due ? `<span class="due ${late ? "late" : ""}">${late ? "en retard · " : "avant le "}${esc(fmtShort(t.due))}</span>` : ""}</div>`;
  };
  const form1 = tasks.filter((t) => t.list === "formalites").sort((a, b) => (a.done - b.done) || (a.due || "9").localeCompare(b.due || "9"));
  const vt = ui.valiseTab || me?.id || TRAVELERS[0].id;
  const val = tasks.filter((t) => t.list === "valise-" + vt);
  const valDone = val.filter((t) => t.done).length;

  // --- Idées & documents
  const ideas = d.ideas;
  const docs = [...d.docs].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  return `<div class="page">
    <a class="back" href="#/reglages">${I.back} Menu</a>
    <div class="page-head"><div><h1>Avant de partir</h1><p class="muted">${done} tâche${done > 1 ? "s" : ""} sur ${tasks.length} faites</p></div>
      <div class="ring" style="--p:${pct}"><span>${pct}%</span></div></div>

    ${days.length && today < days[0] ? boardingPass(ctx) : `<div class="card countdown">${countdown}${clocksHtml()}</div>`}

    <section class="card">${sectionHead("Trajets et vols", addBtn("trAdd"))}${trHtml}</section>
    <section class="card">${sectionHead("Hébergements")}${hotelHtml}</section>
    <section class="card">${sectionHead("Formalités", addBtn("taskAdd", "Ajouter", 'data-list="formalites"'))}
      ${form1.map(taskRow).join("") || '<p class="muted">Rien pour l\'instant.</p>'}</section>
    ${d.stops.length ? `<section class="card">${sectionHead("Météo sur place")}${stopSummaryHtml(sortStops(d.stops))}</section>` : ""}
    <section class="card">${sectionHead("Valise", `<div class="seg">${TRAVELERS.map((t) => `<button type="button" class="${t.id === vt ? "on" : ""}" data-act="valiseTab" data-id="${t.id}">${esc(t.name)}</button>`).join("")}</div>`)}
      <div class="bar"><div style="width:${val.length ? (valDone / val.length) * 100 : 0}%"></div></div>
      <p class="muted small">${valDone} objet${valDone > 1 ? "s" : ""} sur ${val.length}</p>
      ${val.sort((a, b) => a.done - b.done).map(taskRow).join("")}
      ${addBtn("taskAdd", "Ajouter un objet", `data-list="valise-${vt}"`)}</section>
    <section class="card">${sectionHead("Des idées de génie", addBtn("ideaAdd"))}
      ${ideas.length ? ideas.map((x) => `<div class="idea"><span class="tr-ic">${I.bulb}</span><div class="grow"><strong>${esc(x.title)}</strong>${x.note ? `<small>${esc(x.note)}</small>` : ""}<span class="it-links">${extLink(mapsLink(x), "Google Maps")}${extLink(x.link, "Voir le lien")}</span></div>
        <div class="col gap-s"><button type="button" class="btn btn-soft btn-sm" data-act="ideaPlan" data-id="${esc(x.id)}">Planifier</button>
        <button type="button" class="icon-btn sm" data-act="ideaEdit" data-id="${esc(x.id)}" aria-label="Modifier">${I.edit}</button></div></div>`).join("")
        : '<p class="muted">Notez ici les envies pas encore placées dans un jour (un temple, un resto, une activité…). Un clic sur « Planifier » les range dans le programme.</p>'}</section>
    <section class="card">${sectionHead("Documents", uploadBtn("docs", { label: "+ Ajouter", cls: "btn btn-soft btn-sm", accept: "application/pdf,image/*" }))}
      <p class="muted small">Confirmations de vols, d'hôtels, billets… Visibles uniquement par vous deux, et copiés dans le téléphone pour s'ouvrir sans réseau. Évitez d'y mettre des scans de passeport.</p>
      ${docs.map((x) => `<div class="doc" id="doc-${esc(x.id)}">${I.file}<div class="grow"><button type="button" class="link strong doc-open" data-act="docOpen" data-id="${esc(x.id)}">${esc(x.name)}</button><small>${avatar(x.by, 18)} ${esc(new Date(x.createdAt || 0).toLocaleDateString("fr-FR"))}${x.size ? " · " + Math.max(1, Math.round(x.size / 1024)) + " Ko" : ""}${docBadge(x)}</small></div>
        <button type="button" class="icon-btn sm" data-act="docDel" data-id="${esc(x.id)}" aria-label="Supprimer">${I.trash}</button></div>`).join("")}</section>
  </div>`;
}

async function trForm(ctx, x = {}) {
  const r = await form({
    title: x.id ? "Modifier le trajet" : "Nouveau trajet",
    fields: [
      { name: "segment", label: "Type de trajet", type: "select", value: x.segment || "aller", options: SEGMENTS },
      { name: "kind", label: "Moyen", type: "select", value: x.kind || "vol", options: KINDS },
      { name: "from", label: "Départ", required: true, value: x.from, placeholder: "ex. MXP ou Nice" },
      { name: "to", label: "Arrivée", required: true, value: x.to, placeholder: "ex. HAN" },
      { name: "date", label: "Date", type: "date", value: x.date || "" },
      { name: "time", label: "Heure de départ (heure locale)", type: "time", value: x.time || "" },
      { name: "arrTime", label: "Heure d'arrivée (heure locale)", type: "time", value: x.arrTime || "" },
      { name: "ref", label: "N° de vol ou de réservation", value: x.ref },
      { name: "notes", label: "Notes", type: "textarea", value: x.notes, placeholder: "Terminal, bagages, escale…" },
      { name: "toAirportMin", label: "Trajet jusqu'à l'aéroport (min)", type: "number", value: x.toAirportMin ?? DEFAULT_TO_AIRPORT, showIf: { field: "kind", eq: "vol" }, help: "Sert à calculer l'heure de départ conseillée." },
      { name: "connection", label: "Correspondance (même billet, sans sortir de l'aéroport)", type: "checkbox", value: x.connection, showIf: { field: "kind", eq: "vol" } },
      { name: "booked", label: "Réservé", type: "checkbox", value: x.booked },
      { name: "checkedIn", label: "Enregistrement en ligne fait", type: "checkbox", value: x.checkedIn, showIf: { field: "kind", eq: "vol" } },
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return;
  if (r.__delete) { if (await confirmBox("Supprimer ce trajet ?")) ctx.del("transports", x.id, "Trajet supprimé"); return; }
  if (x.id) ctx.store.update("transports", x.id, r); else ctx.store.add("transports", r);
}

async function taskForm(ctx, x = {}, list) {
  const r = await form({
    title: x.id ? "Modifier" : "Ajouter",
    fields: [
      { name: "label", label: "Intitulé", required: true, value: x.label },
      ...((x.list || list) === "formalites" ? [{ name: "due", label: "À faire avant le", type: "date", value: x.due || "" }] : []),
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return;
  if (r.__delete) { ctx.del("tasks", x.id, "Élément supprimé"); return; }
  if (x.id) ctx.store.update("tasks", x.id, r);
  else ctx.store.add("tasks", { list, done: false, due: "", ...r });
}

export async function ideaForm(ctx, x = {}) {
  const r = await form({
    title: x.id ? "Modifier l'idée" : "Nouvelle idée",
    fields: [
      { name: "title", label: "Idée", required: true, value: x.title, placeholder: "ex. Cours de cuisine" },
      { name: "place", label: "Lieu (facultatif)", type: "place", value: { name: x.place, mapsUrl: x.mapsUrl, lat: x.lat, lng: x.lng, placeId: x.placeId } },
      { name: "link", label: "Lien (Instagram, TikTok, site…)", type: "url", value: x.link, placeholder: "https://…" },
      { name: "note", label: "Note", type: "textarea", value: x.note },
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return;
  if (r.__delete) { ctx.del("ideas", x.id, "Idée supprimée"); return; }
  const data = { title: r.title, note: r.note, link: r.link || "", place: r.place.name, mapsUrl: r.place.mapsUrl, lat: r.place.lat, lng: r.place.lng, placeId: r.place.placeId };
  if (x.id) ctx.store.update("ideas", x.id, data); else ctx.store.add("ideas", data);
}

export const planActions = {
  trAdd: (ctx) => trForm(ctx),
  trEdit: (ctx, el) => trForm(ctx, ctx.d.transports.find((t) => t.id === el.dataset.id)),
  taskAdd: (ctx, el) => taskForm(ctx, {}, el.dataset.list),
  taskEdit: (ctx, el) => taskForm(ctx, ctx.d.tasks.find((t) => t.id === el.dataset.id)),
  taskToggle: (ctx, el) => ctx.store.update("tasks", el.dataset.id, { done: el.checked }),
  valiseTab: (ctx, el) => { ctx.ui.valiseTab = el.dataset.id; ctx.render(); },
  ideaAdd: (ctx) => ideaForm(ctx),
  ideaEdit: (ctx, el) => ideaForm(ctx, ctx.d.ideas.find((t) => t.id === el.dataset.id)),
  ideaPlan: async (ctx, el) => {
    const x = ctx.d.ideas.find((t) => t.id === el.dataset.id);
    const days = daysOfTrip(ctx.s);
    const r = await itemForm(ctx, {}, { title: x.title, place: x.place, mapsUrl: x.mapsUrl, lat: x.lat, lng: x.lng, placeId: x.placeId, date: days[0] || "", slot: "matin" });
    if (r) { ctx.store.remove("ideas", x.id); toast("Idée ajoutée au programme."); }
  },
  docOpen: (ctx, el) => { const x = ctx.d.docs.find((t) => t.id === el.dataset.id); if (x) openDoc(x); },
  docDel: async (ctx, el) => {
    const x = ctx.d.docs.find((t) => t.id === el.dataset.id);
    if (!(await confirmBox(`Supprimer « ${x.name} » ?`))) return;
    ctx.store.deleteFile(x.path); ctx.store.remove("docs", x.id);
  },
};

// =====================================================================
//  RÉGLAGES
// =====================================================================
// Tuile « Hôtels » : étapes dont l'hôtel est réservé dans le comparateur
const hotelsLine = (ctx) => { const l = ctx.d.stops.flatMap(staysOf); return `${l.filter((y) => y.hotelBooked).length}/${l.length} réservés`; };
export function renderReglages(ctx) {
  const { s, store, me } = ctx;
  const share = s.share || {};
  const link = share.token ? `${location.origin}${location.pathname}#/famille/${share.token}` : "";
  const tasks = ctx.d.tasks, tDone = tasks.filter((t) => t.done).length;
  const spent = ctx.d.expenses.filter((e) => e.category !== "remboursement").reduce((a, e) => a + (e.eur || 0), 0);
  return `<div class="page">
    <div class="page-head"><h1>Menu</h1>${presenceHtml(ctx, 30)}</div>
    <div class="menu-tiles">
      <a class="menu-t" href="#/avant"><span class="tr-ic">${I.check}</span><strong>Avant de partir</strong><small>${tDone}/${tasks.length} tâches</small></a>
      <a class="menu-t" href="#/budget"><span class="tr-ic">${I.wallet}</span><strong>Budget</strong><small>${eur(spent)}${s.budgetTotal ? " / " + eur(s.budgetTotal) : ""}</small></a>
      <a class="menu-t" href="#/hotels"><span class="tr-ic">${I.home}</span><strong>Hôtels</strong><small>${hotelsLine(ctx)}</small></a>
      <a class="menu-t" href="#/apres"><span class="tr-ic">${I.image}</span><strong>Après le voyage</strong><small>${ctx.d.photos.length} photos</small></a>
      <a class="menu-t" href="#/historique"><span class="tr-ic">${I.clock}</span><strong>Historique</strong><small>Derniers ajouts</small></a>
      <button type="button" class="menu-t" data-act="replay"><span class="tr-ic">${I.play}</span><strong>Rejouer le voyage</strong><small>Sur la carte</small></button>
    </div>
    ${store.mode === "demo" ? `<div class="card warn"><strong>Mode démo</strong><p class="small">Firebase n'est pas encore branché : les données d'exemple ne sont enregistrées que dans ce navigateur. Suivez le guide (README) pour passer en mode réel.</p>
      <div class="row wrap gap-s"><button type="button" class="btn btn-soft btn-sm" data-act="demoSwitch">Jouer le rôle de l'autre voyageur</button><button type="button" class="btn btn-ghost btn-sm danger" data-act="logout">Réinitialiser la démo</button></div></div>` : ""}
    <section class="card">${sectionHead("Le voyage", `<button type="button" class="btn btn-soft btn-sm" data-act="settingsEdit">${I.edit} Modifier</button>`)}
      <dl class="kv"><dt>Nom</dt><dd>${esc(s.title || "Vietnam 2027")}</dd>
      <dt>Départ</dt><dd>${s.startDate ? esc(fmtFull(s.startDate)) : "à fixer"}</dd>
      <dt>Retour</dt><dd>${s.endDate ? esc(fmtFull(s.endDate)) : "à fixer"}</dd>
      <dt>Budget prévu</dt><dd>${s.budgetTotal ? eur(s.budgetTotal) : "—"}</dd>
      <dt>Taux de change</dt><dd>${s.vndPerEur ? `1 € = ${Math.round(s.vndPerEur).toLocaleString("fr-FR")} ₫` : "—"}</dd></dl></section>
    <section class="card">${sectionHead("Lien famille")}
      <p class="small muted">Un lien en lecture seule (carte, étapes, programme, photos) à envoyer à vos proches. Le budget, les documents et les checklists ne sont jamais partagés. Il se met à jour automatiquement une fois par jour, dès que l'un de vous ouvre l'app (et à la demande avec le bouton).</p>
      ${share.enabled
        ? `<div class="share-box"><input type="text" readonly value="${esc(link)}" aria-label="Lien famille"><button type="button" class="btn btn-primary btn-sm" data-act="shareCopy">${I.link} Copier</button></div>
           <p class="small muted">Dernière mise à jour : ${share.updatedAt ? esc(new Date(share.updatedAt).toLocaleString("fr-FR")) : "—"}</p>
           <div class="row wrap gap-s"><button type="button" class="btn btn-soft btn-sm" data-act="sharePublish">Mettre à jour le lien</button><button type="button" class="btn btn-ghost btn-sm danger" data-act="shareStop">Désactiver</button></div>`
        : `<button type="button" class="btn btn-primary btn-sm" data-act="sharePublish">${I.people} Créer le lien famille</button>`}</section>
    <section class="card">${sectionHead("Sauvegarde")}
      <p class="small muted">Télécharge toutes les données du voyage dans un fichier (les photos restent en ligne, le fichier contient leurs liens).</p>
      <div class="row wrap gap-s"><button type="button" class="btn btn-soft btn-sm" data-act="exportJson">${I.dl} Exporter (JSON)</button></div>
      ${backupSectionHtml(ctx)}</section>
    <section class="card">${sectionHead("Compte")}
      <p>${me ? `${avatar(me.id, 26)} Connecté en tant que <strong>${esc(me.name)}</strong>${me.email ? ` (${esc(me.email)})` : ""}` : ""}</p>
      ${store.ro ? `<p class="ro-note">👀 Accès en lecture seule : vous pouvez tout consulter, mais pas modifier.</p>` : ""}
      ${store.mode === "firebase" ? `<button type="button" class="btn btn-ghost btn-sm danger" data-act="logout">Se déconnecter</button>` : ""}</section>
    ${notifSectionHtml(ctx)}
    ${inboxSectionHtml(ctx)}
    <section class="card">${sectionHead("Aide")}<button type="button" class="btn btn-soft btn-sm" data-act="guide">Revoir le guide de démarrage</button></section>
    ${versionSectionHtml()}
    <p class="credits small muted">Fonds de carte © Stadia Maps, © Stamen Design, © MapTiler, © OpenStreetMap · Recherche de lieux : Google, Nominatim (OpenStreetMap) · Taux : <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a> · Image du trajet : Natural Earth · Météo : <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC-BY 4.0) · Police du livre : Bricolage Grotesque (OFL).</p>
  </div>`;
}

export function publicSnapshot(ctx) {
  const { d, s } = ctx;
  const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined && o[k] !== null).map((k) => [k, o[k]]));
  return {
    title: s.title || "Vietnam 2027", startDate: s.startDate || "", endDate: s.endDate || "", travelers: TRAVELERS.map((t) => pick(t, ["id", "name", "color"])),
    stops: sortStops(d.stops).map((x) => pick(x, ["id", "name", "arrive", "depart", "lat", "lng"])),
    items: d.items.map((x) => pick(x, ["date", "slot", "time", "title", "lat", "lng", "mapsUrl"])),
    photos: d.photos.filter((p) => /^https:/.test(p.url || "")).map((p) => pick(p, ["id", "url", "thumbUrl", "date", "stopId", "lat", "lng", "by", "takenAt"])),
    checkins: d.checkins.map((x) => pick(x, ["lat", "lng", "at", "by"])),
    updatedAt: Date.now(),
  };
}

const docBadge = (x) => ({ ok: ` · <span class="off ok">${I.check} hors ligne</span>`, ko: ` · <span class="off ko">en ligne seulement</span>`, wait: ` · <span class="off">copie…</span>` })[docState(x)];

// Lien famille : republié automatiquement une fois par jour (au premier lancement de la journée)
export async function autoFamily(ctx) {
  const sh = ctx.s.share;
  if (!sh?.enabled || !sh.token || !navigator.onLine) return;
  if (sh.updatedAt && new Date(sh.updatedAt).toDateString() === new Date().toDateString()) return;
  try {
    await ctx.store.publishPublic(sh.token, publicSnapshot(ctx));
    await ctx.store.saveSettings({ share: { ...sh, updatedAt: Date.now() } });
  } catch {}
}

export const settingsActions = {
  forceUpdate: async (ctx, el) => {
    el.disabled = true; el.textContent = "Mise à jour…";
    await forceUpdate(() => toast("Dépôt injoignable : on recharge la version en cache."));
  },
  settingsEdit: async (ctx) => {
    const s = ctx.s;
    const r = await form({
      title: "Le voyage",
      fields: [
        { name: "title", label: "Nom du voyage", value: s.title || "Vietnam 2027" },
        { name: "startDate", label: "Départ", type: "date", value: s.startDate || "" },
        { name: "endDate", label: "Retour", type: "date", value: s.endDate || "" },
        { name: "budgetTotal", label: "Budget prévu (€)", type: "number", value: s.budgetTotal ?? "" },
        { name: "vndPerEur", label: "Taux : 1 € = … ₫", type: "number", value: s.vndPerEur || "", help: "Se met à jour automatiquement depuis l'onglet Budget." },
        { name: "marginIntl", label: "Marge avant un vol aller / retour (min)", type: "number", value: s.marginIntl ?? DEFAULT_MARGIN_INTL, help: "Temps que vous voulez avoir à l'aéroport avant le décollage. Vérifiez les consignes de la compagnie sur le billet." },
        { name: "marginDomestic", label: "Marge avant un vol intérieur (min)", type: "number", value: s.marginDomestic ?? DEFAULT_MARGIN_DOM },
      ],
    });
    if (!r) return;
    if (r.startDate && r.endDate && r.endDate < r.startDate) return toast("Le retour doit être après le départ.");
    ctx.store.saveSettings({ ...r, budgetTotal: r.budgetTotal || 0, vndPerEur: r.vndPerEur || 0, marginIntl: r.marginIntl ?? DEFAULT_MARGIN_INTL, marginDomestic: r.marginDomestic ?? DEFAULT_MARGIN_DOM });
  },
  sharePublish: async (ctx) => {
    const token = ctx.s.share?.token || uid() + uid();
    try {
      await ctx.store.publishPublic(token, publicSnapshot(ctx));
      await ctx.store.saveSettings({ share: { token, enabled: true, updatedAt: Date.now() } });
      toast("Lien famille à jour.");
    } catch (e) { toast("Impossible de publier : " + (e.message || e)); }
  },
  shareStop: async (ctx) => {
    if (!(await confirmBox("Désactiver le lien ? Les personnes qui l'ont ne verront plus rien.", "Désactiver"))) return;
    await ctx.store.unpublish(ctx.s.share.token);
    ctx.store.saveSettings({ share: { token: "", enabled: false, updatedAt: 0 } });
  },
  shareCopy: async (ctx) => {
    const link = `${location.origin}${location.pathname}#/famille/${ctx.s.share.token}`;
    try { await navigator.clipboard.writeText(link); toast("Lien copié."); }
    catch { document.querySelector(".share-box input")?.select(); toast("Sélectionnez le lien et copiez-le."); }
  },
  exportJson: (ctx) => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), ...ctx.d, settings: { ...ctx.s, inbox: undefined } }, null, 2)], { type: "application/json" });
    download(blob, `di-thoi-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`);
  },
  logout: async (ctx) => {
    if (ctx.store.mode === "demo" && !(await confirmBox("Effacer les données de démo de ce navigateur ?", "Réinitialiser"))) return;
    ctx.store.signOut();
  },
  histWho: (ctx, el) => { ctx.ui.histWho = el.dataset.id; ctx.render(); },
  demoSwitch: (ctx) => { ctx.store.switchUser(); toast(`Vous êtes maintenant ${ctx.store.me.name}.`); },
};

// =====================================================================
//  HISTORIQUE (derniers ajouts, par personne)
// =====================================================================
const COL_ICON = { stops: "map", items: "cal", expenses: "wallet", transports: "plane", tasks: "check", ideas: "bulb", docs: "file", links: "link", photos: "image" };

export function renderHistorique(ctx) {
  const { ui, d } = ctx;
  const who = ui.histWho || partnerOf(ctx).id;
  const list = (d.activity || []).filter((a) => a.by === who).sort((a, b) => b.at - a.at);
  const dayKey = (t) => new Date(t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  const today = dayKey(Date.now()), yesterday = dayKey(Date.now() - 864e5);
  const groups = [];
  list.forEach((a) => {
    const k = dayKey(a.at);
    const g = groups[groups.length - 1];
    if (g && g.k === k) g.items.push(a); else groups.push({ k, items: [a] });
  });
  return `<div class="page">
    <a class="back" href="#/reglages">${I.back} Menu</a>
    <div class="page-head"><h1>Historique</h1>${presenceHtml(ctx, 30)}</div>
    <div class="seg big">${TRAVELERS.map((t) => `<button type="button" class="${t.id === who ? "on" : ""}" data-act="histWho" data-id="${t.id}">${esc(t.name)}</button>`).join("")}</div>
    ${groups.length ? groups.map((g) => `<h3 class="h3">${g.k === today ? "Aujourd'hui" : g.k === yesterday ? "Hier" : esc(g.k)}</h3>
      <div class="card list">${g.items.map((a) => `<div class="hist"><span class="tr-ic">${I[COL_ICON[a.col]] || I.plus}</span>
        <span class="grow">${esc(a.text)}</span><small>${new Date(a.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}</small></div>`).join("")}</div>`).join("")
      : empty(I.clock, "Rien pour l'instant", "Les ajouts apparaîtront ici au fil de l'eau.")}
  </div>`;
}
