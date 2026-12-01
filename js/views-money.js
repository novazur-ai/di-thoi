// Écrans « Budget », « Après » (souvenirs + exports) et vue « Famille »
import { TRAVELERS } from "./config.js";
import {
  esc, eur, vnd, todayISO, fmtDayLong, fmtShort, fmtFull, daysOfTrip, sortStops, routeKm, SLOTS, slotTime, safeUrl, hasGeo, mapsLink, download, stopForDate, isISO,
} from "./utils.js";
import { I, form, toast, confirmBox, lightbox } from "./ui.js";
import { avatar, trav, photoGrid, empty, sectionHead, uploadBtn, stopDates, extLink } from "./parts.js";
import { tripImage, createMap, drawTrip, fitTrip } from "./map.js";

export const CATS = [
  { value: "hebergement", label: "Hébergement", color: "#0B6E5F" },
  { value: "transports", label: "Transports", color: "#EA580C" },
  { value: "repas", label: "Repas", color: "#2563EB" },
  { value: "activites", label: "Activités", color: "#9333EA" },
  { value: "shopping", label: "Shopping", color: "#DB2777" },
  { value: "autre", label: "Autre", color: "#64748B" },
];
const SPLITS = [
  { value: "moitie", label: "Partagé 50/50" },
  { value: "perso", label: "Pour le payeur seulement" },
  { value: "autre", label: "Entièrement pour l'autre" },
];

// Solde : positif = le 2e voyageur doit au 1er
export function balance(expenses) {
  const [A, B] = TRAVELERS;
  let bal = 0;
  for (const e of expenses) {
    const x = e.split === "moitie" ? e.eur / 2 : e.split === "autre" ? e.eur : 0;
    bal += e.payer === A.id ? x : e.payer === B.id ? -x : 0;
  }
  return Math.round(bal * 100) / 100;
}

// =====================================================================
//  BUDGET
// =====================================================================
export function renderBudget(ctx) {
  const { d, s } = ctx;
  const exp = d.expenses.filter((e) => e.category !== "remboursement");
  const total = exp.reduce((a, e) => a + (e.eur || 0), 0);
  const plan = +s.budgetTotal || 0;
  const pct = plan ? Math.min(100, (total / plan) * 100) : 0;
  const byCat = CATS.map((c) => ({ ...c, v: exp.filter((e) => (e.category || "autre") === c.value).reduce((a, e) => a + e.eur, 0) })).filter((c) => c.v > 0);
  const bal = balance(d.expenses);
  const [A, B] = TRAVELERS;
  const debtor = bal > 0 ? B : A, creditor = bal > 0 ? A : B;
  const paid = TRAVELERS.map((t) => ({ t, v: exp.filter((e) => e.payer === t.id).reduce((a, e) => a + e.eur, 0) }));
  const groups = {};
  [...d.expenses].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || 0) - (a.createdAt || 0)).forEach((e) => (groups[e.date || ""] ||= []).push(e));

  return `<div class="page">
    <a class="back" href="#/reglages">${I.back} Menu</a>
    <div class="page-head"><h1>Budget</h1><button type="button" class="btn btn-primary btn-sm" data-act="expAdd">${I.plus} Dépense</button></div>
    <section class="card">
      <div class="sum"><span class="big">${eur(total)}</span><span class="muted">${plan ? `sur ${eur(plan)} prévus` : `<button type="button" class="link" data-act="settingsEdit">Fixer un budget</button>`}</span></div>
      ${plan ? `<div class="bar lg ${total > plan ? "over" : ""}"><div style="width:${pct}%"></div></div>` : ""}
      ${total ? `<div class="stack">${byCat.map((c) => `<div style="flex:${c.v};background:${c.color}" title="${esc(c.label)}"></div>`).join("")}</div>
      <div class="legend">${byCat.map((c) => `<span><i style="background:${c.color}"></i>${esc(c.label)} ${Math.round((c.v / total) * 100)} %</span>`).join("")}</div>` : ""}
      <div class="paid">${paid.map((p) => `<span>${avatar(p.t.id, 22)} ${esc(p.t.name)} a payé <b>${eur(p.v)}</b></span>`).join("")}</div>
    </section>
    ${Math.abs(bal) >= 0.5
      ? `<div class="banner"><span><strong>${esc(debtor.name)}</strong> doit <strong>${eur(Math.abs(bal))}</strong> à ${esc(creditor.name)}</span><button type="button" class="btn btn-dark btn-sm" data-act="settle">Équilibrer</button></div>`
      : `<div class="banner ok">Vous êtes à l'équilibre.</div>`}
    <div class="rate small muted">${s.vndPerEur ? `1 € = ${Math.round(s.vndPerEur).toLocaleString("fr-FR")} ₫${s.rateDate ? ` · taux du ${esc(new Date(s.rateDate).toLocaleDateString("fr-FR"))}` : " · saisi à la main"}` : "Taux € / ₫ pas encore renseigné."}
      <button type="button" class="link" data-act="rateUpdate">Mettre à jour</button> · <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></div>
    ${Object.keys(groups).length ? Object.entries(groups).map(([day, list]) => `<h3 class="h3">${day ? esc(fmtDayLong(day)) : "Sans date"}</h3>
      <div class="card list">${list.map((e) => {
        const c = CATS.find((x) => x.value === e.category);
        return `<button type="button" class="exp" data-act="expEdit" data-id="${esc(e.id)}">${avatar(e.payer, 30)}
          <span class="grow"><strong>${esc(e.label)}</strong><small>${esc(c ? c.label : e.category === "remboursement" ? "Remboursement" : "Autre")} · ${esc((SPLITS.find((x) => x.value === e.split) || {}).label || "")}</small></span>
          <span class="amt">${eur(e.eur)}${e.currency === "VND" ? `<small>${vnd(e.amount)}</small>` : ""}</span></button>`;
      }).join("")}</div>`).join("")
      : empty(I.wallet, "Aucune dépense", "Saisissez une dépense en euros ou en dongs : la conversion et le partage entre vous deux sont automatiques.")}
  </div>`;
}

async function expForm(ctx, x = {}) {
  const r = await form({
    title: x.id ? "Modifier la dépense" : "Nouvelle dépense",
    fields: [
      { name: "label", label: "Quoi ?", required: true, value: x.label, placeholder: "ex. Dîner" },
      { name: "amount", label: "Montant", type: "number", required: true, value: x.amount ?? "" },
      { name: "currency", label: "Devise", type: "select", value: x.currency || "VND", options: [{ value: "VND", label: "Dong (₫)" }, { value: "EUR", label: "Euro (€)" }] },
      { name: "payer", label: "Payé par", type: "select", value: x.payer || ctx.me.id, options: TRAVELERS.map((t) => ({ value: t.id, label: t.name })) },
      { name: "split", label: "Pour qui ?", type: "select", value: x.split || "moitie", options: SPLITS },
      { name: "category", label: "Catégorie", type: "select", value: x.category || "repas", options: [...CATS, ...(x.category === "remboursement" ? [{ value: "remboursement", label: "Remboursement" }] : [])] },
      { name: "date", label: "Date", type: "date", value: x.date || todayISO() },
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return;
  if (r.__delete) { if (await confirmBox("Supprimer cette dépense ?")) ctx.store.remove("expenses", x.id); return; }
  let rate = ctx.s.vndPerEur;
  if (r.currency === "VND" && !rate) { await updateRate(ctx); rate = ctx.store.data.settings.vndPerEur; }
  if (r.currency === "VND" && !rate) return toast("Renseignez d'abord le taux € / ₫ (Réglages).");
  const eurV = r.currency === "EUR" ? r.amount : Math.round((r.amount / rate) * 100) / 100;
  const data = { ...r, eur: eurV, rate: r.currency === "VND" ? rate : 1 };
  if (x.id) ctx.store.update("expenses", x.id, data); else ctx.store.add("expenses", data);
}

async function updateRate(ctx, { silent = false } = {}) {
  try {
    const j = await (await fetch("https://open.er-api.com/v6/latest/EUR")).json();
    if (j.result !== "success" || !j.rates?.VND) throw new Error();
    await ctx.store.saveSettings({ vndPerEur: j.rates.VND, rateDate: j.time_last_update_unix * 1000 });
    if (!silent) toast(`Taux mis à jour : 1 € = ${Math.round(j.rates.VND).toLocaleString("fr-FR")} ₫`);
  } catch {
    if (!silent) toast("Mise à jour impossible : saisissez le taux dans Réglages.");
  }
}

// =====================================================================
//  APRÈS LE VOYAGE
// =====================================================================
export function tripStats(d, s) {
  const days = daysOfTrip(s);
  return {
    km: routeKm(d.stops),
    stops: d.stops.length,
    days: days.length,
    photos: d.photos.length,
    photosBy: TRAVELERS.map((t) => ({ t, n: d.photos.filter((p) => p.by === t.id).length })),
    flights: d.transports.filter((t) => t.kind === "vol").length,
    rides: d.transports.length,
    checkins: d.checkins.length,
    spent: d.expenses.filter((e) => e.category !== "remboursement").reduce((a, e) => a + (e.eur || 0), 0),
  };
}

export function renderApres(ctx) {
  const { d, s, ui } = ctx;
  const st = tripStats(d, s);
  const g = ui.gallery || (ui.gallery = { who: "all", stop: "" });
  const photos = d.photos.filter((p) => (g.who === "all" || p.by === g.who) && (!g.stop || p.stopId === g.stop));
  const stops = sortStops(d.stops);
  const tile = (v, l, cls = "") => `<div class="stat ${cls}"><span>${v}</span><small>${l}</small></div>`;
  return `<div class="page">
    <a class="back" href="#/reglages">${I.back} Menu</a>
    <div class="page-head"><div><span class="kicker">${esc(s.title || "Vietnam 2027")}${s.startDate ? " · " + esc(fmtShort(s.startDate)) + " → " + esc(fmtShort(s.endDate)) : ""}</span><h1>Notre voyage en chiffres</h1></div></div>
    <div class="stats">
      ${tile(st.km.toLocaleString("fr-FR"), "km entre les étapes", "dark")}
      ${tile(st.stops, "étapes", "tint")}
      ${tile(st.days || "—", "jours")}
      ${tile(st.photos, "photos · " + st.photosBy.map((p) => `${esc(p.t.name)} ${p.n}`).join(" · "))}
      ${tile(st.flights, "vols")}
      ${tile(eur(st.spent), "dépensés à deux")}
    </div>
    <section class="card">${sectionHead("Exporter et partager")}
      <button type="button" class="action" data-act="replay"><span class="tr-ic">${I.play}</span><span class="grow"><strong>Rejouer le voyage</strong><small>Le trajet se dessine étape par étape sur la carte</small></span>${I.chev}</button>
      <button type="button" class="action" data-act="carnet"><span class="tr-ic">${I.book}</span><span class="grow"><strong>Carnet de voyage PDF</strong><small>Jour par jour, avec la carte et vos photos (aussi pour l'imprimer en album)</small></span>${I.chev}</button>
      <button type="button" class="action" data-act="tripImage"><span class="tr-ic">${I.map}</span><span class="grow"><strong>Image du trajet</strong><small>La carte du Vietnam avec votre tracé (PNG)</small></span>${I.chev}</button>
      <a class="action" href="#/reglages"><span class="tr-ic">${I.people}</span><span class="grow"><strong>Lien famille</strong><small>${s.share?.enabled ? "Actif · pensez à le mettre à jour" : "Une page en lecture seule pour vos proches"}</small></span>${I.chev}</a>
      <div class="action disabled"><span class="tr-ic">${I.video}</span><span class="grow"><strong>Film du voyage</strong><small>Montage 3 à 5 min · arrive dans une prochaine version</small></span></div>
    </section>
    <div class="sec-head"><h2>Galerie · ${photos.length}</h2>${uploadBtn("photos", { label: "+ Photos", cls: "btn btn-soft btn-sm" })}</div>
    <div class="row wrap gap-s filters">
      <div class="seg">${[{ id: "all", name: "Tous" }, ...TRAVELERS].map((t) => `<button type="button" class="${g.who === t.id ? "on" : ""}" data-act="galWho" data-id="${t.id}">${esc(t.name)}</button>`).join("")}</div>
      <select data-act="galStop" aria-label="Filtrer par étape"><option value="">Toutes les étapes</option>${stops.map((x) => `<option value="${esc(x.id)}" ${g.stop === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
    </div>
    ${photos.length ? photoGrid(photos, { cls: "grid-photos big" }) : empty(I.image, "Pas encore de photos", "Ajoutez-les pendant le voyage ou au retour : elles se rangent toutes seules par jour et par étape grâce à leur date.")}
  </div>`;
}

// ---------- Image du trajet ----------
async function makeTripCanvas(ctx) {
  const { d, s } = ctx;
  const st = tripStats(d, s);
  return tripImage({
    stops: d.stops,
    title: s.title || "Vietnam 2027",
    subtitle: `${TRAVELERS.map((t) => t.name).join(" & ")}${s.startDate ? " · " + fmtFull(s.startDate) + " → " + fmtFull(s.endDate) : ""}`,
    footer: `${st.stops} étapes · ${st.km.toLocaleString("fr-FR")} km${st.days ? ` · ${st.days} jours` : ""}${st.photos ? ` · ${st.photos} photos` : ""}`,
  });
}

// ---------- Carnet de voyage (impression / PDF) ----------
async function buildCarnet(ctx) {
  const { d, s } = ctx;
  toast("Préparation du carnet…", 6000);
  let cover = "";
  try { cover = (await makeTripCanvas(ctx)).toDataURL("image/jpeg", 0.9); } catch (e) { console.warn(e); }
  let days = daysOfTrip(s);
  if (!days.length) days = [...new Set([...d.items.map((i) => i.date), ...d.photos.map((p) => p.date)].filter(isISO))].sort();
  const st = tripStats(d, s);
  let lastStop = null;
  const blocks = days.map((day, i) => {
    const stop = stopForDate(d.stops, day);
    const head = stop && stop.id !== lastStop ? `<h2 class="pr-stop">${esc(stop.name)} <small>${esc(stopDates(stop))}</small></h2>` : "";
    lastStop = stop?.id || lastStop;
    const items = d.items.filter((x) => x.date === day).sort((a, b) => slotTime(a).localeCompare(slotTime(b)));
    const photos = d.photos.filter((p) => p.date === day).sort((a, b) => (a.takenAt || 0) - (b.takenAt || 0)).slice(0, 6);
    if (!items.length && !photos.length && !head) return "";
    return `${head}<article class="pr-day"><h3>Jour ${i + 1} · ${esc(fmtDayLong(day))}</h3>
      ${items.length ? `<ul>${items.map((x) => `<li><b>${x.slot === "heure" ? esc(x.time) : esc((SLOTS.find((k) => k.id === x.slot) || {}).label || "")}</b> ${esc(x.title)}</li>`).join("")}</ul>` : ""}
      ${photos.length ? `<div class="pr-photos">${photos.map((p) => `<img src="${esc(safeUrl(p.thumbUrl))}" alt="">`).join("")}</div>` : ""}</article>`;
  }).join("");
  const el = document.getElementById("print");
  el.innerHTML = `<section class="pr-cover"><p class="pr-k">Đi Thôi !</p><h1>${esc(s.title || "Vietnam 2027")}</h1>
    <p>${esc(TRAVELERS.map((t) => t.name).join(" & "))}${s.startDate ? " · " + esc(fmtFull(s.startDate)) + " → " + esc(fmtFull(s.endDate)) : ""}</p>
    ${cover ? `<img class="pr-map" src="${cover}" alt="Carte du trajet">` : ""}
    <p class="pr-stats">${st.stops} étapes · ${st.km.toLocaleString("fr-FR")} km · ${st.photos} photos</p></section>${blocks}`;
  await Promise.all([...el.querySelectorAll("img")].map((img) => (img.complete ? 0 : new Promise((r) => { img.onload = img.onerror = r; }))));
  document.body.classList.add("printing");
  const done = () => { document.body.classList.remove("printing"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  setTimeout(() => window.print(), 100);
}

export { updateRate };
export const moneyActions = {
  expAdd: (ctx) => expForm(ctx),
  expEdit: (ctx, el) => expForm(ctx, ctx.d.expenses.find((e) => e.id === el.dataset.id)),
  rateUpdate: (ctx) => updateRate(ctx),
  settle: async (ctx) => {
    const bal = balance(ctx.d.expenses);
    const [A, B] = TRAVELERS;
    const debtor = bal > 0 ? B : A, creditor = bal > 0 ? A : B;
    if (!(await confirmBox(`Enregistrer que ${debtor.name} a remboursé ${eur(Math.abs(bal))} à ${creditor.name} ?`, "Enregistrer"))) return;
    ctx.store.add("expenses", { label: `Remboursement à ${creditor.name}`, amount: Math.abs(bal), currency: "EUR", eur: Math.abs(bal), payer: debtor.id, split: "autre", category: "remboursement", date: todayISO() });
  },
  galWho: (ctx, el) => { ctx.ui.gallery.who = el.dataset.id; ctx.render(); },
  galStop: (ctx, el) => { ctx.ui.gallery.stop = el.value; ctx.render(); },
  carnet: (ctx) => buildCarnet(ctx),
  tripImage: async (ctx) => {
    toast("Création de l'image…");
    try {
      const cv = await makeTripCanvas(ctx);
      cv.toBlob((b) => download(b, "di-thoi-trajet.png"), "image/png");
    } catch (e) { toast("Impossible de créer l'image (connexion ?)."); console.error(e); }
  },
};

// =====================================================================
//  FAMILLE (lecture seule, sans connexion)
// =====================================================================
export async function renderFamille(ctx, token, view) {
  view.innerHTML = `<div class="page"><p class="muted">Chargement…</p></div>`;
  let snap = null;
  try { snap = await ctx.store.readPublic(token); } catch (e) { console.error(e); }
  if (!snap) { view.innerHTML = `<div class="page">${empty(I.link, "Lien inactif", "Ce lien n'existe pas ou a été désactivé.")}</div>`; return; }
  const days = daysOfTrip(snap);
  const stops = sortStops(snap.stops || []);
  const fake = { stops, checkins: snap.checkins || [], photos: snap.photos || [] };
  view.innerHTML = `<div class="page fam">
    <span class="kicker">Đi Thôi ! · ${esc((snap.travelers || []).map((t) => t.name).join(" & "))}</span>
    <h1>${esc(snap.title)}</h1>
    <p class="muted">${snap.startDate ? esc(fmtFull(snap.startDate)) + " → " + esc(fmtFull(snap.endDate)) + " · " : ""}mis à jour le ${esc(new Date(snap.updatedAt).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" }))}</p>
    <div id="famMap" class="fam-map"></div>
    <section class="card"><h2>Les étapes</h2><ol class="stops">${stops.map((x, i) => `<li><div class="stop-row static"><span class="num">${i + 1}</span><span class="grow"><strong>${esc(x.name)}</strong><small>${esc(stopDates(x))}</small></span></div></li>`).join("")}</ol></section>
    ${days.map((day, i) => {
      const its = (snap.items || []).filter((x) => x.date === day).sort((a, b) => slotTime(a).localeCompare(slotTime(b)));
      const ph = (snap.photos || []).filter((p) => p.date === day);
      if (!its.length && !ph.length) return "";
      return `<section class="card"><h3 class="h3">Jour ${i + 1} · ${esc(fmtDayLong(day))}</h3>
        ${its.map((x) => `<p class="fam-it"><b>${x.slot === "heure" ? esc(x.time) : esc((SLOTS.find((k) => k.id === x.slot) || {}).label || "")}</b> ${esc(x.title)}</p>`).join("")}
        ${ph.length ? photoGrid(ph.map((p) => ({ ...p, id: p.id || p.url })), { limit: 9 }) : ""}</section>`;
    }).join("")}
  </div>`;
  const map = createMap(document.getElementById("famMap"));
  document.getElementById("famMap").insertAdjacentHTML("beforeend", `<a class="mt-logo" href="https://www.maptiler.com/" target="_blank" rel="noopener"><img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler" onerror="this.parentNode.textContent='MapTiler'"></a>`);
  drawTrip(map, fake, { photos: true, onPhoto: (p) => famPhoto(p) });
  fitTrip(map, fake);
  view.onclick = (e) => {
    const b = e.target.closest("[data-act=photoOpen]");
    if (b) famPhoto((snap.photos || []).find((p) => (p.id || p.url) === b.dataset.id));
  };
  function famPhoto(p) { if (p) lightbox(`<img src="${esc(safeUrl(p.url))}" alt=""><div class="lb-bar"><span>${esc(fmtFull(p.date))}</span></div>`); }
}
