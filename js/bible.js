// Page « Bible » : tout ce qu'il faut avoir sous la main au Vietnam
// Informations vérifiées le 30/11/2026 (sources indiquées sous chaque bloc).
import { TZ_HOME, TZ_TRIP } from "./config.js";
import { esc, eur, fmtClock, safeUrl, mapsLink } from "./utils.js";
import { I, form, toast, confirmBox } from "./ui.js";
import { sectionHead, addBtn, extLink, empty } from "./parts.js";

const CHECKED = "vérifié le 30/11/2026";
const SRC_CONTACTS = "https://www.diplomatie.gouv.fr/fr/information-par-pays/vietnam/conseils-aux-voyageurs-contacts-utiles";
const SRC_CONSEILS = "https://www.diplomatie.gouv.fr/fr/conseils-aux-voyageurs/conseils-par-pays-destination/vietnam/";

const EMERGENCY = [
  { n: "113", label: "Police", ic: "shield" },
  { n: "114", label: "Pompiers", ic: "fire" },
  { n: "115", label: "Urgences médicales", ic: "cross" },
];

const HEALTH = [
  { city: "Hanoï", places: [
    { name: "Hôpital Français de Hanoï", addr: "Phuong Mai, Dong Da", phones: [["Urgences", "+84 24 35 74 11 11"], ["Standard", "+84 24 35 77 11 00"]] },
    { name: "SOS International Vietnam", addr: "51 Xuan Dieu, Tay Ho", phones: [["Urgences", "+84 24 39 34 05 55"], ["Standard", "+84 24 39 34 06 66"]] },
  ] },
  { city: "Hô Chi Minh-Ville", places: [
    { name: "Hôpital franco-vietnamien", addr: "6 Nguyen Luong Bang, Phu My Hung, district 7", phones: [["Urgences 24h/24", "+84 28 5411 33 33"]] },
    { name: "Clinique International SOS", addr: "65 Nguyen Du, district 1", phones: [["Urgences 24h/24", "+84 28 3829 8520"], ["Standard", "+84 28 3829 8424"]] },
    { name: "Centre médical international (CMI)", addr: "30 Pham Ngoc Thach, district 3", phones: [["Standard", "+84 28 3827 23 67"]] },
  ] },
  { city: "Đà Nẵng", places: [
    { name: "Family Medical Practice Da Nang", addr: "50-52 Nguyen Van Linh, Hai Chau", phones: [["Standard", "+84 511 3582 699"]],
      warn: "Numéro tel qu'affiché par France Diplomatie, avec l'ancien indicatif 511 : il a probablement changé lors de la réforme des indicatifs vietnamiens. À vérifier avant le départ." },
  ] },
];

const PHRASES = [
  ["Xin chào", "Bonjour"],
  ["Cảm ơn", "Merci"],
  ["Xin lỗi", "Pardon, excusez-moi"],
  ["Bao nhiêu tiền?", "Combien ça coûte ?"],
  ["Đắt quá!", "C'est trop cher !"],
  ["Tính tiền", "L'addition"],
  ["Không cay", "Pas épicé"],
  ["Nhà vệ sinh ở đâu?", "Où sont les toilettes ?"],
  ["Tôi không hiểu", "Je ne comprends pas"],
  ["Cứu tôi với!", "À l'aide !"],
];

const LINK_CATS = [
  { value: "transport", label: "Transport" }, { value: "hebergement", label: "Hébergement" },
  { value: "activites", label: "Activités" }, { value: "sante", label: "Santé" }, { value: "autre", label: "Autre" },
];

const telHref = (p) => "tel:" + p.replace(/[^\d+]/g, "");
const ICS = {
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-8.5z"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
};
const ic = (k) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${ICS[k]}</svg>`;
const src = (url, label = "France Diplomatie") => `<p class="src">Source : <a href="${url}" target="_blank" rel="noopener">${label}</a> · ${CHECKED}</p>`;

const fmtVnd = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString("fr-FR") : "");
const parseNum = (s) => {
  const v = parseFloat(String(s).replace(/\s| /g, "").replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
};

export function renderBible(ctx) {
  const { s, d, ui } = ctx;
  const rate = +s.vndPerEur || 0;
  const conv = ui.conv || (ui.conv = { vnd: 100000 });
  const eurVal = rate && conv.vnd ? conv.vnd / rate : NaN;
  const links = [...(d.links || [])].sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.title || "").localeCompare(b.title || ""));

  return `<div class="page bible">
    <div class="page-head"><div><span class="kicker">Tout sous la main</span><h1>La Bible</h1></div>
      <a class="icon-btn" href="#/reglages" aria-label="Menu">${I.gear}</a></div>

    <section class="card conv" id="conv">
      ${sectionHead("Convertisseur express")}
      ${rate ? `<div class="conv-row">
          <label class="conv-f"><span>Dong</span><input inputmode="decimal" data-conv="vnd" value="${fmtVnd(conv.vnd)}" aria-label="Montant en dongs"><b>₫</b></label>
          <span class="conv-eq">=</span>
          <label class="conv-f"><span>Euro</span><input inputmode="decimal" data-conv="eur" value="${Number.isFinite(eurVal) ? eurVal.toFixed(2).replace(".", ",") : ""}" aria-label="Montant en euros"><b>€</b></label>
        </div>
        <div class="chips">${[10000, 20000, 50000, 100000, 200000, 500000].map((v) => `<button type="button" class="chip" data-act="convQuick" data-v="${v}">${(v / 1000).toLocaleString("fr-FR")} k</button>`).join("")}</div>
        <p class="src">1 € = ${fmtVnd(rate)} ₫${s.rateDate ? ` · taux du ${esc(new Date(s.rateDate).toLocaleDateString("fr-FR"))}` : ""} · <button type="button" class="link" data-act="rateUpdate">Mettre à jour</button> · <a href="https://www.exchangerate-api.com" target="_blank" rel="noopener">Rates By Exchange Rate API</a></p>`
        : `<p class="muted small">Il faut d'abord récupérer le taux de change.</p><button type="button" class="btn btn-primary btn-sm" data-act="rateUpdate">Récupérer le taux du jour</button>`}
    </section>

    <section class="card">
      ${sectionHead("Urgences au Vietnam")}
      <div class="sos">${EMERGENCY.map((e) => `<a class="sos-t" href="tel:${e.n}">${ic(e.ic)}<strong>${e.n}</strong><small>${e.label}</small></a>`).join("")}</div>
      <p class="small muted">En cas d'accident grave, France Diplomatie conseille de se placer sous la protection de la police (113), puis de contacter l'ambassade ou le consulat.</p>
      ${src(SRC_CONTACTS)}
    </section>

    <section class="card">
      ${sectionHead("Ambassade et consulat de France")}
      <div class="contact"><div class="grow"><strong>Ambassade de France · Hanoï</strong><small>57 Trần Hưng Đạo, Hà Nội</small></div>
        <div class="row gap-s"><a class="btn btn-soft btn-sm" href="tel:+842439445700">Appeler</a>${extLink(mapsLink({ name: "Ambassade de France, 57 Tran Hung Dao, Hanoi" }), "Plan", "btn btn-ghost btn-sm")}</div></div>
      <div class="contact"><div class="grow"><strong>Consulat général · Hô Chi Minh-Ville</strong><small>27 Nguyễn Thị Minh Khai, district 1</small></div>
        <div class="row gap-s"><a class="btn btn-soft btn-sm" href="tel:+842835206800">Appeler</a>${extLink(mapsLink({ name: "Consulat général de France, 27 Nguyen Thi Minh Khai, Ho Chi Minh" }), "Plan", "btn btn-ghost btn-sm")}</div></div>
      <p class="small muted">Téléphones : +84 24 39 44 57 00 (ambassade) · +84 28 35 20 68 00 (consulat). France Diplomatie n'indique pas de numéro d'urgence de nuit sur ses pages.</p>
      ${src(SRC_CONTACTS)}
    </section>

    <section class="card">
      ${sectionHead("Santé : hôpitaux recommandés")}
      ${HEALTH.map((c) => `<h3 class="h3">${esc(c.city)}</h3>${c.places.map((p) => `<div class="contact">
        <div class="grow"><strong>${esc(p.name)}</strong><small>${esc(p.addr)}</small>
          <div class="phones">${p.phones.map(([l, n]) => `<a href="${telHref(n)}">${esc(l)} · ${esc(n)}</a>`).join("")}</div>
          ${p.warn ? `<p class="warn-txt">${esc(p.warn)}</p>` : ""}</div>
        ${extLink(mapsLink({ name: `${p.name}, ${p.addr}, ${c.city}` }), "Plan", "btn btn-ghost btn-sm")}</div>`).join("")}`).join("")}
      ${src(SRC_CONTACTS)}
      <h3 class="h3">Vaccins</h3>
      <p class="small">Aucun vaccin obligatoire. Recommandés : rappels DTP et ROR, hépatites A et B, typhoïde ; rage fortement conseillée selon le type de séjour, encéphalite japonaise pour les séjours en zone rurale. À voir avec un centre de vaccinations internationales bien avant le départ.</p>
      ${src(SRC_CONSEILS, "France Diplomatie (conseils aux voyageurs)")}
    </section>

    <section class="card">
      ${sectionHead("Formalités d'entrée (Français)")}
      <ul class="facts">
        <li>Séjour <b>sans visa jusqu'à 45 jours</b>, jours d'entrée et de sortie compris.</li>
        <li>Passeport <b>valide au moins 6 mois</b> après la fin du séjour.</li>
        <li>Au-delà de 45 jours : visa obligatoire (l'e-visa permet jusqu'à 90 jours).</li>
      </ul>
      <p class="warn-txt">La fiche officielle date de 2018 (contenu confirmé valide en juin 2024) : à revérifier quelques semaines avant le départ.</p>
      <div class="row wrap gap-s">${extLink(SRC_CONSEILS, "Conseils aux voyageurs", "btn btn-soft btn-sm")}${extLink("https://fildariane.diplomatie.gouv.fr", "S'inscrire sur Fil d'Ariane", "btn btn-soft btn-sm")}</div>
      ${src(SRC_CONSEILS)}
    </section>

    <section class="card">
      ${sectionHead("Pratique")}
      <dl class="kv">
        <dt>Heure</dt><dd>Vietnam <b data-clock="${TZ_TRIP}">${fmtClock(TZ_TRIP)}</b> · France <b data-clock="${TZ_HOME}">${fmtClock(TZ_HOME)}</b></dd>
        <dt>Monnaie</dt><dd>Dong vietnamien (₫, VND)</dd>
        <dt>Électricité</dt><dd>220 V, 50 Hz · prises A, C et F les plus courantes</dd>
      </dl>
      <p class="src">Électricité : d'après plusieurs guides de voyage (source non officielle) · ${CHECKED}</p>
    </section>

    <section class="card">
      ${sectionHead("Applis et liens utiles")}
      <div class="apps">
        ${extLink("https://www.grab.com/vn/", `<strong>Grab</strong><small>Taxis, motos, livraison</small>`, "app-t")}
        ${extLink("https://maps.google.com", `<strong>Google Maps</strong><small>Itinéraires</small>`, "app-t")}
        ${extLink("https://translate.google.com/?sl=fr&tl=vi", `<strong>Google Traduction</strong><small>Pensez au pack hors ligne</small>`, "app-t")}
        ${extLink(SRC_CONSEILS, `<strong>Conseils aux voyageurs</strong><small>France Diplomatie</small>`, "app-t")}
      </div>
    </section>

    <section class="card">
      ${sectionHead("Phrases utiles")}
      <div class="phrases">${PHRASES.map(([vi, fr]) => `<button type="button" class="phrase" data-act="say" data-t="${esc(vi)}"><span class="grow"><strong lang="vi">${esc(vi)}</strong><small>${esc(fr)}</small></span>${I.play}</button>`).join("")}</div>
      <p class="src">Appuyez pour écouter (selon les voix disponibles sur le téléphone).</p>
    </section>

    <section class="card">
      ${sectionHead("Nos liens et infos", addBtn("linkAdd"))}
      ${links.length ? links.map((x) => `<div class="mylink"><div class="grow">${safeUrl(x.url) ? extLink(x.url, esc(x.title), "link strong") : `<strong>${esc(x.title)}</strong>`}
          <small>${esc((LINK_CATS.find((c) => c.value === x.category) || {}).label || "")}${x.note ? " · " + esc(x.note) : ""}</small></div>
          <button type="button" class="icon-btn sm" data-act="linkEdit" data-id="${esc(x.id)}" aria-label="Modifier">${I.edit}</button></div>`).join("")
        : '<p class="muted small">Ajoutez vos propres liens et infos (réservations, contacts d\'hôtels, codes wifi…). Ils sont partagés entre vous deux.</p>'}
    </section>
  </div>`;
}

// ---------- Saisie du convertisseur (mise à jour sans tout redessiner) ----------
export function onConvInput(ctx, el) {
  const rate = +ctx.s.vndPerEur || 0;
  if (!rate) return;
  const v = parseNum(el.value);
  const other = document.querySelector(`[data-conv="${el.dataset.conv === "vnd" ? "eur" : "vnd"}"]`);
  if (!Number.isFinite(v)) { other.value = ""; return; }
  if (el.dataset.conv === "vnd") { ctx.ui.conv.vnd = v; other.value = (v / rate).toFixed(2).replace(".", ","); }
  else { ctx.ui.conv.vnd = v * rate; other.value = fmtVnd(v * rate); }
}

async function linkForm(ctx, x = {}) {
  const r = await form({
    title: x.id ? "Modifier" : "Nouveau lien ou info",
    fields: [
      { name: "title", label: "Titre", required: true, value: x.title, placeholder: "Réservation hôtel Hội An" },
      { name: "url", label: "Lien (facultatif)", type: "url", value: x.url, placeholder: "https://…" },
      { name: "note", label: "Note", type: "textarea", value: x.note, placeholder: "Code wifi, n° de réservation, contact…" },
      { name: "category", label: "Catégorie", type: "select", value: x.category || "autre", options: LINK_CATS },
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return;
  if (r.__delete) { if (await confirmBox(`Supprimer « ${x.title} » ?`)) ctx.store.remove("links", x.id); return; }
  if (r.url && !/^https?:\/\//i.test(r.url)) r.url = "https://" + r.url;
  if (x.id) ctx.store.update("links", x.id, r); else ctx.store.add("links", r);
}

export const bibleActions = {
  convQuick: (ctx, el) => {
    const input = document.querySelector('[data-conv="vnd"]');
    if (!input) return;
    input.value = fmtVnd(+el.dataset.v);
    onConvInput(ctx, input);
  },
  say: (ctx, el) => {
    if (!("speechSynthesis" in window)) return toast("La lecture vocale n'est pas disponible sur cet appareil.");
    const u = new SpeechSynthesisUtterance(el.dataset.t);
    u.lang = "vi-VN";
    u.rate = 0.85;
    const v = speechSynthesis.getVoices().find((x) => /^vi/i.test(x.lang));
    if (v) u.voice = v;
    else toast("Pas de voix vietnamienne installée : la prononciation peut être approximative.");
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  },
  linkAdd: (ctx) => linkForm(ctx),
  linkEdit: (ctx, el) => linkForm(ctx, (ctx.d.links || []).find((x) => x.id === el.dataset.id)),
};
