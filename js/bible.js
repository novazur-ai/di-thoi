// Page « Bible » : convertisseur, phrases + traducteur, nos liens, urgences.
// Infos officielles vérifiées le 30/11/2026 sur diplomatie.gouv.fr (fiches Vietnam).
import { TZ_HOME, TZ_TRIP } from "./config.js";
import { esc, fmtClock, safeUrl, mapsLink } from "./utils.js";
import { I, form, toast, confirmBox } from "./ui.js";
import { sectionHead, addBtn, extLink } from "./parts.js";
import { updateRate } from "./views-money.js";
import { speak, translate, listen, canListen, cloudReady } from "./voice.js";
import { presenceHtml } from "./presence.js";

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
    { name: "Hôpital franco-vietnamien", addr: "6 Nguyen Luong Bang, district 7", phones: [["Urgences 24h/24", "+84 28 5411 33 33"]] },
    { name: "Clinique International SOS", addr: "65 Nguyen Du, district 1", phones: [["Urgences 24h/24", "+84 28 3829 8520"], ["Standard", "+84 28 3829 8424"]] },
    { name: "Centre médical international (CMI)", addr: "30 Pham Ngoc Thach, district 3", phones: [["Standard", "+84 28 3827 23 67"]] },
  ] },
  { city: "Đà Nẵng", places: [
    { name: "Family Medical Practice", addr: "50-52 Nguyen Van Linh, Hai Chau", phones: [["Standard", "+84 511 3582 699"]], check: true },
  ] },
];

const PHRASES = [
  ["Xin chào", "Bonjour"],
  ["Cảm ơn", "Merci"],
  ["Xin lỗi", "Pardon"],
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

const ICS = {
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3-1-3 0-6 1-8.5z"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  send: '<path d="M4 12l16-8-6 16-2-6z"/>',
};
const ic = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICS[k]}</svg>`;
const telHref = (p) => "tel:" + p.replace(/[^\d+]/g, "");
const fmtVnd = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString("fr-FR") : "");
const parseNum = (s) => {
  const v = parseFloat(String(s).replace(/\s| /g, "").replace(",", "."));
  return Number.isFinite(v) ? v : NaN;
};

let rateChecked = false;

export function renderBible(ctx) {
  const { s, d, ui } = ctx;
  const rate = +s.vndPerEur || 0;
  // Taux mis à jour en silence (au plus une fois par session, s'il a plus de 12 h)
  if (!rateChecked && (!rate || !s.rateDate || Date.now() - s.rateDate > 12 * 3600e3)) {
    rateChecked = true;
    updateRate(ctx, { silent: true });
  }
  const conv = ui.conv || (ui.conv = { vnd: 100000 });
  const eurVal = rate && conv.vnd ? conv.vnd / rate : NaN;
  const links = [...(d.links || [])].sort((a, b) => (a.category || "").localeCompare(b.category || "") || (a.title || "").localeCompare(b.title || ""));

  return `<div class="page bible">
    <div class="page-head"><h1>La Bible</h1><div class="row gap-s">${presenceHtml(ctx, 28)}<button type="button" class="icon-btn" data-act="search" aria-label="Rechercher">${I.search}</button><a class="icon-btn" href="#/reglages" aria-label="Menu">${I.gear}</a></div></div>

    <section class="card conv">
      ${sectionHead("Convertisseur")}
      <div class="conv-row">
        <label class="conv-f"><span>Dong</span><input inputmode="decimal" data-conv="vnd" value="${fmtVnd(conv.vnd)}" aria-label="Montant en dongs" ${rate ? "" : "disabled"}><b>₫</b></label>
        <span class="conv-eq">=</span>
        <label class="conv-f"><span>Euro</span><input inputmode="decimal" data-conv="eur" value="${Number.isFinite(eurVal) ? eurVal.toFixed(2).replace(".", ",") : ""}" aria-label="Montant en euros" ${rate ? "" : "disabled"}><b>€</b></label>
      </div>
      <div class="chips">${[50000, 100000, 200000].map((v) => `<button type="button" class="chip" data-act="convQuick" data-v="${v}">${(v / 1000).toLocaleString("fr-FR")} k₫</button>`).join("")}</div>
    </section>

    <section class="card">
      ${sectionHead("Phrases utiles")}
      <div class="phrases">${PHRASES.map(([vi, fr]) => `<button type="button" class="phrase" data-act="say" data-t="${esc(vi)}"><span class="grow"><strong lang="vi">${esc(vi)}</strong><small>${esc(fr)}</small></span>${I.play}</button>`).join("")}</div>
    </section>

    <section class="card tr-card">
      ${sectionHead("Traducteur")}
      <div id="trBox">${translatorHtml(ctx)}</div>
    </section>

    <section class="card">
      ${sectionHead("Nos liens et infos", addBtn("linkAdd"))}
      ${links.length ? links.map((x) => `<div class="mylink"><div class="grow">${safeUrl(x.url) ? extLink(x.url, esc(x.title), "link strong") : `<strong>${esc(x.title)}</strong>`}
          ${x.note ? `<small class="pre">${esc(x.note)}</small>` : ""}</div>
          ${x.phone ? `<a class="btn btn-soft btn-sm" href="${esc(telHref(x.phone))}">Appeler</a>` : ""}
          <button type="button" class="icon-btn sm" data-act="linkEdit" data-id="${esc(x.id)}" aria-label="Modifier">${I.edit}</button></div>`).join("")
        : '<p class="muted small">Aucun lien pour l\'instant.</p>'}
    </section>

    <section class="card">
      ${sectionHead("Urgences au Vietnam")}
      <div class="sos">${EMERGENCY.map((e) => `<a class="sos-t" href="tel:${e.n}">${ic(e.ic)}<strong>${e.n}</strong><small>${e.label}</small></a>`).join("")}</div>
      <details class="more" ${ui.sosOpen ? "open" : ""} data-sos>
        <summary>Ambassade, hôpitaux, formalités ${I.chev}</summary>

        <h3 class="h3">Ambassade et consulat de France</h3>
        <div class="contact"><div class="grow"><strong>Ambassade · Hanoï</strong><small>57 Trần Hưng Đạo</small></div>
          <div class="row gap-s"><a class="btn btn-soft btn-sm" href="tel:+842439445700">Appeler</a>${extLink(mapsLink({ name: "Ambassade de France, 57 Tran Hung Dao, Hanoi" }), "Plan", "btn btn-ghost btn-sm")}</div></div>
        <div class="contact"><div class="grow"><strong>Consulat · Hô Chi Minh-Ville</strong><small>27 Nguyễn Thị Minh Khai, district 1</small></div>
          <div class="row gap-s"><a class="btn btn-soft btn-sm" href="tel:+842835206800">Appeler</a>${extLink(mapsLink({ name: "Consulat général de France, 27 Nguyen Thi Minh Khai, Ho Chi Minh" }), "Plan", "btn btn-ghost btn-sm")}</div></div>

        <h3 class="h3">Hôpitaux</h3>
        ${HEALTH.map((c) => `<p class="city">${esc(c.city)}</p>${c.places.map((p) => `<div class="contact">
          <div class="grow"><strong>${esc(p.name)}</strong><small>${esc(p.addr)}</small>
            <div class="phones">${p.phones.map(([l, n]) => `<a href="${telHref(n)}">${esc(l)} · ${esc(n)}</a>`).join("")}${p.check ? '<span class="tag-warn">n° à vérifier</span>' : ""}</div></div>
          ${extLink(mapsLink({ name: `${p.name}, ${p.addr}, ${c.city}` }), "Plan", "btn btn-ghost btn-sm")}</div>`).join("")}`).join("")}

        <h3 class="h3">Formalités</h3>
        <ul class="facts">
          <li>Sans visa jusqu'à <b>45 jours</b> (entrée et sortie comprises)</li>
          <li>Passeport valide <b>6 mois</b> après le retour</li>
          <li>Aucun vaccin obligatoire</li>
        </ul>
        <span class="tag-warn">à revérifier avant le départ</span>

        <h3 class="h3">Pratique</h3>
        <dl class="kv">
          <dt>Heure</dt><dd>Vietnam <b data-clock="${TZ_TRIP}">${fmtClock(TZ_TRIP)}</b> · France <b data-clock="${TZ_HOME}">${fmtClock(TZ_HOME)}</b></dd>
          <dt>Électricité</dt><dd>220 V · prises A, C, F</dd>
        </dl>
      </details>
    </section>
  </div>`;
}

// ---------------------------------------------------------------------
//  Traducteur : je parle français → vietnamien ; on me répond en vietnamien → français
// ---------------------------------------------------------------------
function translatorHtml(ctx) {
  const tr = ctx.ui.tr || (ctx.ui.tr = { msgs: [], listening: null, interim: "", busy: false, typeLang: "fr" });
  if (!cloudReady()) return `<p class="muted small">Le traducteur s'active avec la clé Google.</p>`;
  const mic = canListen();
  return `
    ${tr.msgs.length ? `<div class="bubbles">${tr.msgs.map((m, i) => `<div class="bubble ${m.from === "fr" ? "me" : "them"}">
        <strong lang="${m.from === "fr" ? "vi" : "fr"}">${esc(m.out)}</strong><small lang="${m.from}">${esc(m.src)}</small>
        <button type="button" class="icon-btn sm" data-act="trReplay" data-i="${i}" aria-label="Réécouter">${I.play}</button></div>`).join("")}</div>
        <button type="button" class="link tr-clear" data-act="trClear">Effacer la conversation</button>` : ""}
    ${tr.listening ? `<div class="listening"><span class="pulse"></span><span class="interim">${esc(tr.interim || (tr.listening === "fr" ? "J'écoute…" : "Đang nghe…"))}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-act="trStop">Terminé</button></div>` : ""}
    ${tr.busy ? `<p class="muted small">Traduction…</p>` : ""}
    ${mic ? `<div class="mics">
        <button type="button" class="mic fr ${tr.listening === "fr" ? "on" : ""}" data-act="trListen" data-lang="fr">${ic("mic", 26)}<strong>Je parle</strong><small>français → vietnamien</small></button>
        <button type="button" class="mic vi ${tr.listening === "vi" ? "on" : ""}" data-act="trListen" data-lang="vi">${ic("mic", 26)}<strong lang="vi">Tôi nói</strong><small>vietnamien → français</small></button>
      </div>` : ""}
    <form class="tr-type" data-trform>
      <button type="button" class="lang-tg" data-act="trLang" aria-label="Changer la langue d'écriture">${tr.typeLang === "fr" ? "FR" : "VI"}</button>
      <input type="text" name="q" placeholder="${tr.typeLang === "fr" ? "Écrire en français…" : "Viết bằng tiếng Việt…"}" aria-label="Texte à traduire" autocomplete="off">
      <button type="submit" class="icon-btn" aria-label="Traduire">${ic("send", 20)}</button>
    </form>`;
}

function paintTranslator(ctx) {
  const box = document.getElementById("trBox");
  if (!box) return;
  box.innerHTML = translatorHtml(ctx);
  const last = box.querySelector(".bubbles")?.lastElementChild;
  if (last) last.parentNode.scrollTop = last.parentNode.scrollHeight;
}

async function doTranslate(ctx, text, from) {
  const tr = ctx.ui.tr;
  if (!text) return;
  const to = from === "fr" ? "vi" : "fr";
  tr.busy = true; paintTranslator(ctx);
  try {
    const out = await translate(text, from, to);
    tr.msgs.push({ from, src: text, out });
    tr.busy = false; paintTranslator(ctx);
    speak(out, to === "vi" ? "vi-VN" : "fr-FR").catch(() => {});
  } catch (e) {
    tr.busy = false; paintTranslator(ctx);
    toast("Traduction impossible : " + (e.message || e));
  }
}

export function onTranslatorSubmit(ctx, formEl) {
  const q = formEl.elements.q.value.trim();
  formEl.elements.q.value = "";
  doTranslate(ctx, q, ctx.ui.tr.typeLang);
}

// ---------- Convertisseur ----------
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
      { name: "phone", label: "Téléphone (facultatif)", type: "tel", value: x.phone, placeholder: "+33 1 23 45 67 89" },
      { name: "note", label: "Note", type: "textarea", value: x.note, placeholder: "Code wifi, n° de réservation, contact…" },
      { name: "category", label: "Catégorie", type: "select", value: x.category || "autre", options: LINK_CATS },
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return;
  if (r.__delete) { if (await confirmBox(`Supprimer « ${x.title} » ?`)) ctx.del("links", x.id, "Lien supprimé"); return; }
  if (r.url && !/^https?:\/\//i.test(r.url)) r.url = "https://" + r.url;
  if (x.id) ctx.store.update("links", x.id, r); else ctx.store.add("links", r);
}

let current = null;
export const bibleActions = {
  convQuick: (ctx, el) => {
    const input = document.querySelector('[data-conv="vnd"]');
    if (!input || input.disabled) return;
    input.value = fmtVnd(+el.dataset.v);
    onConvInput(ctx, input);
  },
  say: async (ctx, el) => {
    try {
      const how = await speak(el.dataset.t, "vi-VN");
      if (how === "device-approx") toast("Pas de voix vietnamienne sur ce téléphone : prononciation approximative.");
    } catch (e) { toast(e.message); }
  },
  trListen: async (ctx, el) => {
    const tr = ctx.ui.tr;
    if (current) { current.stop(); return; }
    const from = el.dataset.lang;
    tr.listening = from; tr.interim = ""; paintTranslator(ctx);
    try {
      current = listen(from === "fr" ? "fr-FR" : "vi-VN", {
        onInterim: (t) => { tr.interim = t; const sp = document.querySelector(".listening .interim"); if (sp) sp.textContent = t; },
      });
      const text = await current.promise;
      current = null; tr.listening = null; paintTranslator(ctx);
      if (text) doTranslate(ctx, text, from); else toast(from === "fr" ? "Je n'ai rien entendu." : "Không nghe thấy gì.");
    } catch (e) {
      current = null; tr.listening = null; paintTranslator(ctx);
      toast(e.message);
    }
  },
  trStop: () => current?.stop(),
  trReplay: (ctx, el) => {
    const m = ctx.ui.tr.msgs[+el.dataset.i];
    if (m) speak(m.out, m.from === "fr" ? "vi-VN" : "fr-FR").catch((e) => toast(e.message));
  },
  trLang: (ctx) => { ctx.ui.tr.typeLang = ctx.ui.tr.typeLang === "fr" ? "vi" : "fr"; paintTranslator(ctx); },
  trClear: (ctx) => { ctx.ui.tr.msgs = []; paintTranslator(ctx); },
  linkAdd: (ctx) => linkForm(ctx),
  linkEdit: (ctx, el) => linkForm(ctx, (ctx.d.links || []).find((x) => x.id === el.dataset.id)),
};
