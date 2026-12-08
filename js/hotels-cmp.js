// Comparateur d'hôtels Booking / Agoda, partagé entre les voyageurs (une fiche par hôtel dans « hotels »).
// La logique (score, classement, liens, fenêtres côte à côte) reprend le prototype validé à l'usage.
import { esc, sortStops, isISO, diffDays, fmtDay, staysOf, stayPatch } from "./utils.js";
import { I, toast, form } from "./ui.js";
import { TRAVELERS } from "./config.js";
import { trav, avatar, PAYERS } from "./parts.js";

// Identifiants de ville Agoda (relevés sur agoda.com le 7 déc. 2026)
const AGODA = { "hanoi": 2758, "ho chi minh": 13170, "ho chi minh city": 13170, "saigon": 13170, "da nang": 16440, "hoi an": 16552, "hue": 3738, "ninh binh": 17245, "sapa": 17160, "ha long": 17182, "cat ba": 17243, "ha giang": 204060, "phu quoc": 17188, "nha trang": 2679, "da lat": 15932, "dalat": 15932, "can tho": 16079, "phong nha": 228387, "quy nhon": 17242, "con dao": 105652, "mai chau": 226263, "dong hoi": 18866, "vung tau": 17190, "phan thiet": 16264, "chau doc": 17162, "cao bang": 204057, "moc chau": 226464, "hai phong": 17161 };
const DEF = { budget: 100, note: 8, pdj: true, w: 60 };
const TEXT = ["name", "pb", "pa", "nb", "na", "zone", "lb", "la"], BOOL = ["pdj", "annul", "fb", "fa"];

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
const num = (v) => { const n = parseFloat(String(v ?? "").replace(",", ".")); return isFinite(n) && n > 0 ? n : null; };
const eur = (v) => Math.round(v).toLocaleString("fr-FR") + " €";
const fr1 = (v) => v.toFixed(1).replace(".", ",");
const pl = (n, w) => `${n} ${w}${n > 1 ? "s" : ""}`;

export const critOf = (ctx) => ({ ...DEF, ...(ctx.s.hotelCrit || {}) });
// Un séjour vu par le comparateur : l'étape entière, ou l'une de ses périodes si elle compte plusieurs hôtels.
// La ville sert à la recherche sur les deux sites. Un hôtel comparé appartient au séjour dont il porte
// l'identifiant (stayId) ; sans identifiant connu, il reste rattaché au premier séjour de l'étape.
function stagesOfStop(st, hotels) {
  const mine = hotels.filter((h) => h.stopId === st.id), l = staysOf(st), known = new Set(l.map((y) => y.sid));
  return l.map((y) => ({
    id: y.sid ? `${st.id}~${y.sid}` : st.id, stopId: st.id, sid: y.sid, idx: y.idx, count: y.count,
    label: y.count > 1 ? `${st.name} · hôtel ${y.idx + 1}` : st.name, city: String(st.name || "").replace(/\s*\(.*?\)\s*/g, " ").trim(),
    in: y.in, out: y.out, adults: TRAVELERS.length, agodaId: st.agodaId,
    hotels: mine.filter((h) => (known.has(h.stayId || "") ? (h.stayId || "") === y.sid : y.idx === 0)).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)),
  }));
}
const stagesOf = (ctx) => sortStops(ctx.d.stops).flatMap((st) => stagesOfStop(st, ctx.d.hotels || []));

const nights = (s) => (isISO(s.in) && isISO(s.out) ? Math.max(0, diffDays(s.in, s.out)) : 0);
function dateIssue(s, today) {
  if (!isISO(s.in) || !isISO(s.out)) return "Dates incomplètes.";
  if (s.in < today) return "La date d'arrivée est dans le passé (vérifiez l'année) : les deux sites ignorent alors les dates.";
  if (+s.in.slice(0, 4) > +today.slice(0, 4) + 2) return "L'année d'arrivée paraît trop lointaine.";
  if (s.out <= s.in) return "Le départ doit être après l'arrivée.";
  if (nights(s) > 30) return "Séjour de plus de 30 nuits : découpez en plusieurs étapes.";
  return null;
}
const agodaId = (s) => s.agodaId || AGODA[norm(s.city)] || null;

// ---------- Liens (vérifiés dans Chrome, à ne pas modifier) ----------
function bookingUrl(s, c) {
  const f = ["review_score=" + c.note * 10];
  if (c.pdj) f.push("mealplan=1");
  f.push("price=EUR-min-" + c.budget + "-1");
  const p = new URLSearchParams({ ss: s.city, checkin: s.in, checkout: s.out, group_adults: s.adults, no_rooms: 1, group_children: 0, selected_currency: "EUR", nflt: f.join(";") });
  return "https://www.booking.com/searchresults.fr.html?" + p;
}
function bookingNameUrl(s, h) {
  const p = new URLSearchParams({ ss: h.name + " " + s.city, checkin: s.in, checkout: s.out, group_adults: s.adults, no_rooms: 1, group_children: 0, selected_currency: "EUR" });
  return "https://www.booking.com/searchresults.fr.html?" + p;
}
function agodaUrl(s, c, plain) {
  const id = agodaId(s); if (!id) return null;
  const p = new URLSearchParams({ city: id, checkIn: s.in, checkOut: s.out, los: nights(s), rooms: 1, adults: s.adults, children: 0, currency: "EUR" });
  if (!plain) { p.set("hotelReviewScore", c.note); p.set("priceCur", "EUR"); p.set("priceFrom", 0); p.set("priceTo", c.budget); p.set("sort", "reviewAll"); }
  return "https://www.agoda.com/fr-fr/search?" + p;
}
const safeLink = (u) => (/^https:\/\/([a-z0-9-]+\.)*(booking\.com|agoda\.com)\//i.test(u || "") ? u : null);

// ---------- Score et classement ----------
const price = (h, k) => (h["f" + k] ? null : num(h["p" + k]));
const heart = (h) => Math.max(0, Math.min(3, +h.coeur || 0));
function calc(h, s, c) {
  const n = nights(s) || 1, pb = price(h, "b"), pa = price(h, "a"), nb = num(h.nb), na = num(h.na);
  const prices = [pb, pa].filter((v) => v != null), notes = [nb, na].filter((v) => v != null);
  if (!prices.length) return { ready: false };
  const best = Math.min(...prices), perNight = best / n;
  const note = notes.length ? notes.reduce((a, b) => a + b, 0) / notes.length : null;
  const site = pb != null && pa != null ? (pb < pa ? "Booking" : pa < pb ? "Agoda" : "Égalité") : (pb != null ? "Booking" : "Agoda");
  const diff = pb != null && pa != null ? Math.abs(pb - pa) : null;
  let score = null;
  if (note != null) {
    const q = Math.max(0, Math.min(100, (note - 7) / 3 * 100));
    const pr = Math.max(0, Math.min(100, (1 - perNight / c.budget) * 100));
    const w = c.w / 100;
    score = Math.min(100, Math.round(q * w + pr * (1 - w)) + 3 * heart(h));
  }
  return { ready: true, best, perNight, note, site, diff, score, over: perNight > c.budget, low: note != null && note < c.note };
}
function picked(s, c) {
  const h = s.hotels.find((x) => x.booked) || s.hotels.find((x) => x.pick); if (!h) return null;
  const r = calc(h, s, c); return r.ready ? { h, r } : null;
}
function ranked(s, c) {
  const rows = s.hotels.map((h) => ({ h, r: calc(h, s, c) })).sort((a, b) => {
    const k = (x) => (x.r.ready ? (x.r.over ? -1 : (x.r.score ?? -0.5)) : -2);
    return k(b) - k(a);
  });
  const top = rows.length && rows[0].r.ready && !rows[0].r.over && rows[0].r.score != null ? rows[0] : null;
  return { rows, top };
}

// ---------- Affichage ----------
const openSet = new Set();

function heroHtml(stages, c) {
  let bk = 0, ag = 0, tie = 0, saved = 0, total = 0, nb = 0, nightsAll = 0, bookedN = 0;
  stages.forEach((s) => {
    nightsAll += nights(s);
    if (s.hotels.some((h) => h.booked)) bookedN++;
    s.hotels.forEach((h) => { const pb = price(h, "b"), pa = price(h, "a"); if (pb != null && pa != null) { if (pb < pa) bk++; else if (pa < pb) ag++; else tie++; } });
    const t = picked(s, c) || ranked(s, c).top; if (t) { nb++; total += t.r.best; if (t.r.diff) saved += t.r.diff; }
  });
  const played = bk + ag + tie;
  const line = !played ? "Saisissez le prix d'un même hôtel sur les deux sites pour ouvrir le score."
    : (bk === ag ? "Égalité pour l'instant" : (bk > ag ? "Booking" : "Agoda") + " est le moins cher le plus souvent") + (tie ? `, ${pl(tie, "hôtel")} au même prix` : "") + ".";
  const facts = [
    [bookedN + " / " + stages.length, stages.length > 1 ? "étapes réservées" : "étape réservée"], [nightsAll, "nuit" + (nightsAll > 1 ? "s" : "")],
    [nb ? eur(total) : "–", "d'hébergement (retenus, sinon mieux classés)"], [nb ? eur(saved) : "–", "économisés en prenant le bon site"],
  ];
  return `<section class="cmp-hero">
    <div class="cmp-hero-top">
      <div><span class="cmp-kick">Booking contre Agoda</span>
        <p class="cmp-sub">La même recherche sur les deux sites, puis un classement par rapport qualité-prix pour chaque étape.</p></div>
      <div class="cmp-board" aria-label="Nombre d'hôtels où chaque site est le moins cher">
        <span class="n">${bk}</span><span class="sep">:</span><span class="n">${ag}</span>
        <span class="lab bk">Booking</span><span></span><span class="lab ag">Agoda</span>
        <p class="cmp-line">${line}</p>
      </div>
    </div>
    <div class="cmp-facts">${facts.map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join("")}</div>
  </section>
  <nav class="cmp-route" aria-label="Étapes du voyage">${stages.map((s) => {
    const t = picked(s, c), n = nights(s), done = t && t.h.booked;
    return `<button type="button" data-act="cmpGo" data-go="${esc(s.id)}" class="${done ? "booked" : t ? "done" : ""}"><i>${done ? "✓" : ""}</i><span><b>${esc(s.label)}</b><small>${pl(n, "nuit")}${done ? ", réservé" : t ? ", hôtel retenu" : ""}</small></span></button>`;
  }).join("")}</nav>`;
}

function critHtml(c, ro) {
  if (ro) return `<section class="card cmp-crit"><h2>Critères</h2><p class="small muted">Budget max ${c.budget} € par nuit · note minimale ${c.note} · ${c.pdj ? "petit-déjeuner inclus" : "petit-déjeuner indifférent"} · score : ${c.w} % note, ${100 - c.w} % prix.</p></section>`;
  return `<section class="card cmp-crit"><h2>Vos critères</h2>
    <div class="cmp-row">
      <label>Budget max par nuit (€)<input data-crit data-f="budget" type="number" min="10" step="5" value="${c.budget}"></label>
      <label>Note minimale<select data-crit data-f="note">${[6, 7, 8, 9].map((v) => `<option ${v === +c.note ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      <label class="cmp-check"><input data-crit data-f="pdj" type="checkbox" ${c.pdj ? "checked" : ""}> Petit-déjeuner inclus</label>
      <label class="cmp-w">Score : <span data-wv>${c.w} % note, ${100 - c.w} % prix</span><input data-crit data-f="w" type="range" min="20" max="80" step="5" value="${c.w}"></label>
    </div></section>`;
}

function duelRow(site, p, note, max, win, alone, full) {
  const cls = site === "Booking" ? "bk" : "ag", rate = `<span class="crate">${note != null ? "★ " + fr1(note) : ""}</span>`;
  if (full) return `<div class="drow off full"><span class="site ${cls}">${site}</span><div class="track"></div><span class="price">complet</span>${rate}</div>`;
  if (p == null) return `<div class="drow off"><span class="site ${cls}">${site}</span><div class="track"></div><span class="price">non saisi</span><span class="crate"></span></div>`;
  return `<div class="drow ${win ? "win" : alone ? "" : "lose"}"><span class="site ${cls}">${site}</span>
    <div class="track"><div class="bar ${cls}" style="width:${Math.max(3, p / max * 100).toFixed(1)}%"></div></div>
    <span class="price">${eur(p)}</span>${rate}</div>`;
}

function verdict(h, r, c) {
  if (h.fb && h.fa) return `<span class="tag warn">Complet sur les deux sites à ces dates</span>`;
  if (!r.ready) return `<span class="tag">Saisissez au moins un prix pour classer cet hôtel</span>` + (h.fb || h.fa ? `<span class="tag warn">Complet sur ${h.fb ? "Booking" : "Agoda"}</span>` : "");
  const t = [];
  if (h.fb || h.fa) t.push(`<span class="tag warn">Complet sur ${h.fb ? "Booking" : "Agoda"}, reste ${h.fb ? "Agoda" : "Booking"}</span>`);
  if (r.site === "Égalité") t.push(`<span class="tag">Même prix sur les deux sites</span>`);
  else if (r.diff != null) t.push(`<span class="tag ${r.site === "Booking" ? "bk" : "ag"} strong">${r.site} moins cher de ${eur(r.diff)} (${(r.diff / Math.max(num(h.pb), num(h.pa)) * 100).toFixed(0)} %)</span>`);
  t.push(`<span class="tag">${eur(r.perNight)} par nuit</span>`);
  if (r.note != null) t.push(`<span class="tag">Note moyenne ${fr1(r.note)}</span>`);
  if (heart(h)) t.push(`<span class="tag ag">${"♥".repeat(heart(h))} coup de cœur</span>`);
  if (h.pdj) t.push(`<span class="tag ok">Petit-déjeuner inclus</span>`);
  if (h.annul) t.push(`<span class="tag ok">Annulation gratuite</span>`);
  if (r.over) t.push(`<span class="tag warn">Au-dessus du budget</span>`);
  if (r.low) t.push(`<span class="tag warn">Sous la note minimale</span>`);
  if (c.pdj && !h.pdj) t.push(`<span class="tag warn">Petit-déjeuner non confirmé</span>`);
  const lb = safeLink(h.lb), la = safeLink(h.la);
  if (lb) t.push(`<a class="tag bk" href="${esc(lb)}" target="_blank" rel="noopener">Voir sur Booking</a>`);
  if (la) t.push(`<a class="tag ag" href="${esc(la)}" target="_blank" rel="noopener">Voir sur Agoda</a>`);
  return t.join("");
}

function hotelHtml({ h, r }, i, s, c, top, cap, max, ro) {
  const pb = price(h, "b"), pa = price(h, "a"), both = pb != null && pa != null, isTop = top && top.h.id === h.id, stageBooked = s.hotels.some((x) => x.booked);
  const open = openSet.has(h.id) || !r.ready || !h.name;
  const v = (k) => esc(h[k] ?? "");
  return `<article class="cmp-hotel ${isTop ? "best" : ""} ${h.pick ? "picked" : ""} ${h.booked ? "booked" : ""} ${r.ready && r.over ? "over" : ""}" data-h="${esc(h.id)}" style="--cap:${(cap / max * 100).toFixed(1)}%">
    <div class="cring" style="--p:${r.ready && r.score != null ? r.score : 0}"><b>${r.ready && r.score != null ? r.score : "–"}</b><span>sur 100</span></div>
    <div class="body">
      <div class="hname"><span class="rank">${i + 1}</span>${h.booked ? `<span class="okcheck" title="Réservé">✓</span>` : ""}<h3>${esc(h.name) || "Nouvel hôtel"}</h3>${isTop ? `<span class="crown">Meilleur rapport qualité-prix</span>` : ""}${h.booked ? `<span class="keep done">Réservé${h.bookedSite ? " sur " + esc(h.bookedSite) : ""}</span>` : h.pick ? `<span class="keep">Retenu${r.ready && r.site !== "Égalité" ? ", à réserver sur " + r.site : ""}</span>` : ""}</div>
      <p class="zone">${h.zone ? esc(h.zone) + " · " : ""}${h.by ? `${avatar(h.by, 18)} ajouté par ${esc(trav(h.by).name)}` : ""}</p>
      <div class="duel">
        ${duelRow("Booking", pb, num(h.nb), max, both && pb < pa, !both, h.fb)}
        ${duelRow("Agoda", pa, num(h.na), max, both && pa < pb, !both, h.fa)}
      </div>
      <div class="verdict">${verdict(h, r, c)}</div>
      <div class="acts">
        ${!ro && r.ready && !stageBooked ? `<button type="button" class="sm ${h.pick ? "on" : ""}" data-act="cmpPick">${h.pick ? "Ne plus retenir" : "Retenir cet hôtel"}</button>` : ""}
        ${ro ? "" : h.booked ? `<button type="button" class="sm" data-act="cmpBook">Retirer la coche « réservé »</button>` : r.ready && !stageBooked ? `<button type="button" class="sm" data-act="cmpBook">Marquer comme réservé</button>` : ""}
        ${h.name && !safeLink(h.lb) ? `<button type="button" class="sm" data-act="cmpFindBk">Chercher sur Booking</button>` : ""}
        ${h.name && !safeLink(h.la) ? `<button type="button" class="sm" data-act="cmpFindAg">Chercher sur Agoda</button>` : ""}
      </div>
      ${ro ? "" : `<details ${open ? "open" : ""}><summary>Modifier les infos</summary>
      <div class="fields">
        <label class="name">Nom de l'hôtel<input data-f="name" value="${v("name")}" placeholder="Carillon Boutique Hotel"></label>
        <label>Booking, total €<input data-f="pb" inputmode="decimal" value="${v("pb")}"></label>
        <label>Note Booking<input data-f="nb" inputmode="decimal" value="${v("nb")}" placeholder="sur 10"></label>
        <label>Agoda, total €<input data-f="pa" inputmode="decimal" value="${v("pa")}"></label>
        <label>Note Agoda<input data-f="na" inputmode="decimal" value="${v("na")}" placeholder="sur 10"></label>
        <label class="link2">Quartier ou distance du centre<input data-f="zone" value="${v("zone")}" placeholder="Vieux quartier, 400 m du lac"></label>
        <label class="link2">Coup de cœur<select data-f="coeur">${[0, 1, 2, 3].map((x) => `<option value="${x}" ${heart(h) === x ? "selected" : ""}>${x ? "♥".repeat(x) + " (+" + 3 * x + " points)" : "Aucun"}</option>`).join("")}</select></label>
        <label class="link2">Lien Booking<input data-f="lb" value="${v("lb")}" placeholder="https://"></label>
        <label class="link2">Lien Agoda<input data-f="la" value="${v("la")}" placeholder="https://"></label>
        <div class="cb"><label class="cmp-check"><input type="checkbox" data-f="pdj" ${h.pdj ? "checked" : ""}> Petit-déjeuner inclus</label>
          <label class="cmp-check"><input type="checkbox" data-f="annul" ${h.annul ? "checked" : ""}> Annulation gratuite</label>
          <label class="cmp-check"><input type="checkbox" data-f="fb" ${h.fb ? "checked" : ""}> Complet sur Booking</label>
          <label class="cmp-check"><input type="checkbox" data-f="fa" ${h.fa ? "checked" : ""}> Complet sur Agoda</label>
          <button type="button" class="x" data-act="cmpDel">Retirer cet hôtel</button></div>
      </div></details>`}
    </div>
  </article>`;
}

function stageHtml(s, c, today, ro) {
  const n = nights(s), aid = agodaId(s), bad = dateIssue(s, today), { rows, top } = ranked(s, c);
  const cap = c.budget * (n || 1);
  const max = Math.max(cap, ...s.hotels.flatMap((h) => [price(h, "b"), price(h, "a")]).filter((v) => v != null)) * 1.04;
  return `<section class="cmp-stage" id="cmp-${esc(s.id)}" data-s="${esc(s.stopId)}" data-y="${esc(s.sid)}">
    <div class="cmp-stage-head">
      <div><h2>${esc(s.label)}</h2>
        <p class="muted small">${isISO(s.in) && isISO(s.out) ? `${esc(fmtDay(s.in))} au ${esc(fmtDay(s.out))}, ${pl(n, "nuit")}, ${pl(s.adults, "adulte")}` : "Dates à fixer dans l'itinéraire"}</p></div>
      <div class="cmp-btns">
        <button type="button" class="btn btn-primary btn-sm cmp-both" data-act="cmpBoth">Ouvrir côte à côte</button>
        <button type="button" class="btn btn-sm bk" data-act="cmpBk">Booking</button>
        <button type="button" class="btn btn-sm ag" data-act="cmpAg">Agoda</button>
      </div>
    </div>
    ${bad ? `<div class="cmp-hint"><b>Dates à corriger dans l'itinéraire.</b> ${bad}</div>` : ""}
    ${aid ? "" : ro ? `<div class="cmp-hint">Agoda ne reconnaît pas ce lieu automatiquement.</div>` : `<div class="cmp-hint">Agoda ne reconnaît pas ce lieu automatiquement. Faites la recherche une fois sur Agoda, puis collez ici l'adresse de la page de résultats.
      <input data-f="agodaLink" placeholder="https://www.agoda.com/fr-fr/search?city=…"></div>`}
    ${rows.length ? `<div class="cmp-legend"><span>Prix total du séjour sur chaque site</span><span class="cap"><i></i>Budget : ${eur(cap)} (${c.budget} € par nuit)</span></div>` : `<p class="muted cmp-empty">Ouvrez les deux sites, repérez les hôtels qui vous plaisent, puis ajoutez-les ici pour les départager.</p>`}
    ${rows.map((row, i) => hotelHtml(row, i, s, c, top, cap, max, ro)).join("")}
    ${ro ? "" : `<div class="cmp-foot"><button type="button" class="btn btn-ghost btn-sm" data-act="cmpAdd">${I.plus} Ajouter un hôtel</button>
      ${s.count > 1 ? `<button type="button" class="x" data-act="stayEdit" data-id="${esc(s.stopId)}" data-stay="${esc(s.sid)}">Changer les nuits de ce séjour</button>`
        : n > 1 ? `<button type="button" class="x" data-act="stayAdd" data-id="${esc(s.stopId)}">Changer d'hôtel en cours d'étape</button>` : ""}</div>`}
  </section>`;
}

export function renderHotels(ctx) {
  const c = critOf(ctx), stages = stagesOf(ctx), ro = ctx.store.ro;
  return `<div class="page cmp">
    <a class="back" href="#/reglages">${I.back} Menu</a>
    <div class="page-head"><h1>Hôtels</h1></div>
    ${heroHtml(stages, c)}
    ${critHtml(c, ro)}
    ${stages.length ? stages.map((s) => stageHtml(s, c, ctx.today, ro)).join("") : `<section class="card"><p class="muted">Aucune étape pour l'instant. Ajoutez d'abord vos étapes dans l'itinéraire : elles apparaîtront ici avec leurs dates.</p></section>`}
    <p class="small muted cmp-note">Le score sur 100 combine la note (7 donne 0, 10 donne 100) et le prix par nuit (0 € donne 100, le budget max donne 0), selon le curseur, plus 3 points par cœur. Le prix retenu est le moins cher des deux sites. Saisissez les prix totaux du séjour, taxes et frais inclus. Agoda n'a pas de filtre petit-déjeuner dans le lien : cochez-le à la main sur le site.</p>
  </div>`;
}

// ---------- Saisie : chaque champ est enregistré seul, pour pouvoir remplir à deux en même temps ----------
export function onChange(ctx, el) {
  const f = el.dataset.f; if (!f || ctx.store.ro) return;
  if (el.dataset.crit != null) {
    const c = critOf(ctx);
    const v = f === "pdj" ? el.checked : f === "budget" ? (num(el.value) || DEF.budget) : +el.value;
    return void ctx.store.saveSettings({ hotelCrit: { ...c, [f]: v } });
  }
  if (f === "agodaLink") {
    const m = el.value.match(/[?&]city=(\d+)/), sid = el.closest("[data-s]")?.dataset.s;
    if (m && sid) ctx.store.update("stops", sid, { agodaId: +m[1] });
    else { el.value = ""; el.placeholder = "Lien non reconnu : il doit contenir city=…"; }
    return;
  }
  const id = el.closest("[data-h]")?.dataset.h; if (!id) return;
  if (BOOL.includes(f)) ctx.store.update("hotels", id, { [f]: el.checked });
  else if (f === "coeur") ctx.store.update("hotels", id, { coeur: Math.max(0, Math.min(3, +el.value || 0)) });
  else if (TEXT.includes(f)) ctx.store.update("hotels", id, { [f]: el.value.trim() });
}
export function onInput(el) {
  if (el.matches?.("[data-crit][data-f=w]")) { const o = el.closest("label")?.querySelector("[data-wv]"); if (o) o.textContent = `${el.value} % note, ${100 - el.value} % prix`; }
}
export function onToggle(el) {
  const h = el.closest?.("[data-h]"); if (!h || !el.matches("details")) return;
  el.open ? openSet.add(h.dataset.h) : openSet.delete(h.dataset.h);
}
// La page se redessine pendant la saisie (score en direct, ajouts de l'autre voyageur) : on garde le champ en cours
export function focusKey(a, view) {
  if (!a || !view.contains(a) || !a.dataset.f || !a.closest(".cmp")) return null;
  const k = { f: a.dataset.f, h: a.closest("[data-h]")?.dataset.h, s: a.closest("[data-s]")?.dataset.s, crit: a.dataset.crit != null, value: a.value, text: a.matches("input:not([type=checkbox]):not([type=range])") };
  try { k.start = a.selectionStart; k.end = a.selectionEnd; } catch {}
  return k;
}
export function refocus(ctx, view, k) {
  const q = (v) => CSS.escape(v);
  const sel = (k.crit ? "[data-crit]" : k.h ? `[data-h="${q(k.h)}"] ` : k.s ? `[data-s="${q(k.s)}"] ` : "") + `[data-f="${q(k.f)}"]`;
  const el = view.querySelector(sel); if (!el) return;
  el.focus({ preventScroll: true });
  if (!k.text) return;
  if (el.value !== k.value) { // saisie en cours : on la remet, et on l'enregistre à la sortie du champ
    el.value = k.value;
    el.addEventListener("blur", () => onChange(ctx, el), { once: true });
  }
  try { if (k.start != null) el.setSelectionRange(k.start, k.end); } catch {}
}

// ---------- Fenêtres côte à côte : Booking à gauche, Agoda à droite, réutilisées d'une étape à l'autre ----------
const wins = {};
const desk = () => matchMedia("(min-width: 1024px) and (pointer: fine)").matches;
function openSite(key, url, slot) {
  if (!desk()) { const t = window.open(url, "_blank"); try { if (t) t.opener = null; } catch {} return !!t; } // téléphone : simple onglet
  const W = screen.availWidth, H = screen.availHeight, L = screen.availLeft || 0, T = screen.availTop || 0, w = Math.floor(W / 2);
  const old = wins[key];
  if (old && !old.closed) { try { old.location.href = url; old.focus(); return true; } catch {} }
  const ref = window.open(url, "cmp_" + key, `popup=yes,left=${L + slot * w},top=${T},width=${w},height=${H}`);
  if (ref) wins[key] = ref;
  return !!ref;
}

const find = (ctx, el) => {
  const sec = el.closest("[data-s]"), st = ctx.d.stops.find((x) => x.id === sec?.dataset.s);
  if (!st) return {};
  const l = stagesOfStop(st, ctx.d.hotels || []), s = l.find((x) => x.sid === (sec.dataset.y || "")) || l[0], hid = el.closest("[data-h]")?.dataset.h;
  return { st, s, h: hid ? s.hotels.find((x) => x.id === hid) : null };
};
// Une date passée bloque les liens : les deux sites ignoreraient les dates
function datesOk(ctx, s, el) {
  if (!dateIssue(s, ctx.today)) return true;
  const old = el.textContent; el.textContent = "Corrigez les dates"; setTimeout(() => { if (el.isConnected) el.textContent = old; }, 1800);
  return false;
}
function openStage(ctx, el, which) {
  const { s } = find(ctx, el); if (!s || !datesOk(ctx, s, el)) return;
  const c = critOf(ctx);
  if (which !== "ag") openSite("booking", bookingUrl(s, c), 0);
  if (which !== "bk") {
    const ok = openSite("agoda", agodaUrl(s, c) || "https://www.agoda.com/fr-fr/", 1);
    if (!ok) toast("Chrome n'autorise qu'une nouvelle fenêtre par clic : Agoda a été bloqué. Cliquez sur l'icône de pop-up bloqué à droite de la barre d'adresse puis « Toujours autoriser », ou cliquez une fois sur le bouton Agoda. Tant que les deux fenêtres restent ouvertes, « Ouvrir côte à côte » les met ensuite à jour ensemble.", 14000);
  }
}

// Hôtel réservé : on propose de le reporter dans l'étape (planning) et dans le budget, sans ressaisie
async function afterBooked(ctx, st, s, h) {
  const r = calc(h, s, critOf(ctx));
  const site = r.ready && r.site !== "Égalité" ? r.site : price(h, "b") != null ? "Booking" : "Agoda";
  const res = await form({
    title: "Réservé : " + (h.name || "hôtel"),
    intro: `Reporter cette réservation dans l'étape ${s.label} et dans le budget ? Fermez cette fenêtre pour ne rien ajouter.`,
    fields: [
      { name: "site", label: "Réservé sur", type: "select", value: site, options: [{ value: "Booking", label: "Booking" }, { value: "Agoda", label: "Agoda" }] },
      { name: "amount", label: "Montant payé (€)", type: "number", value: r.ready ? Math.round(price(h, site === "Booking" ? "b" : "a") ?? r.best) : "" },
      { name: "payer", label: "Payé par", type: "select", value: ctx.me.id, options: PAYERS.map((t) => ({ value: t.id, label: t.name })) },
      { name: "toStop", label: "Ajouter l'hôtel à l'étape (planning)", type: "checkbox", value: true },
      { name: "toBudget", label: "Ajouter la dépense au budget", type: "checkbox", value: true },
    ],
    submitLabel: "Ajouter",
  });
  if (!res) return;
  ctx.store.update("hotels", h.id, { bookedSite: res.site });
  const amount = +res.amount || 0;
  if (res.toBudget && amount > 0) {
    // Identifiant fixe par étape : une nouvelle réservation remplace la dépense au lieu d'en créer une seconde
    ctx.store.restore("expenses", { id: "hotel-" + s.id.replace("~", "-"), label: `Hôtel ${h.name} (${s.city})`, amount, currency: "EUR", eur: amount, rate: 1,
      payer: res.payer, category: "hebergement", date: s.in || ctx.today, by: ctx.me.id, createdAt: Date.now() });
    ctx.store.logActivity("expenses", `a réservé l'hôtel ${h.name} à ${s.city} (${Math.round(amount)} €)`);
  }
  if (res.toStop) {
    const cur = () => ctx.d.stops.find((x) => x.id === st.id) || st;
    ctx.store.update("stops", st.id, stayPatch(cur(), s.sid, { hotelName: h.name, hotelBooked: true, hotelBreakfast: !!h.pdj }));
    try { // recherche Google pour la fiche illustrée (photos, adresse, « Y aller »)
      const { firstPlace } = await import("./places.js");
      const p = await firstPlace(`${h.name} ${s.city}`);
      if (p?.placeId) ctx.store.update("stops", st.id, stayPatch(cur(), s.sid, { hotelMapsUrl: p.mapsUrl || "", hotelLat: p.lat, hotelLng: p.lng, hotelPlaceId: p.placeId || "", hotelAddress: p.address || "", hotelAddrVi: "", hotelNameVi: "" }));
    } catch (e) { console.warn(e); }
  }
  toast([res.toStop && "étape", res.toBudget && amount > 0 && "budget"].filter(Boolean).length ? "Réservation reportée ✓" : "Hôtel marqué réservé ✓", 4000);
}

export const cmpActions = {
  cmpGo: (ctx, el) => document.getElementById("cmp-" + el.dataset.go)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }),
  cmpBoth: (ctx, el) => openStage(ctx, el, "both"),
  cmpBk: (ctx, el) => openStage(ctx, el, "bk"),
  cmpAg: (ctx, el) => openStage(ctx, el, "ag"),
  cmpFindBk: (ctx, el) => { const { s, h } = find(ctx, el); if (h && datesOk(ctx, s, el)) openSite("booking", bookingNameUrl(s, h), 0); },
  // Agoda ignore le nom d'hôtel dans le lien : on ouvre la ville et on copie le nom
  cmpFindAg: (ctx, el) => {
    const { s, h } = find(ctx, el); if (!h || !datesOk(ctx, s, el)) return;
    openSite("agoda", agodaUrl(s, critOf(ctx), true) || "https://www.agoda.com/fr-fr/", 1);
    const tell = (ok) => toast(ok ? "Nom de l'hôtel copié. Dans la fenêtre Agoda, collez-le dans la case « Rechercher » de la colonne de gauche." : "Dans la fenêtre Agoda, tapez le nom de l'hôtel dans la case « Rechercher » de la colonne de gauche.", 14000);
    try { navigator.clipboard.writeText(h.name).then(() => tell(true), () => tell(false)); } catch { tell(false); }
  },
  cmpAdd: (ctx, el) => {
    const sec = el.closest("[data-s]"), sid = sec?.dataset.s; if (!sid) return;
    const id = ctx.store.add("hotels", { stopId: sid, stayId: sec.dataset.y || "", name: "", pb: "", pa: "", nb: "", na: "", pdj: false, annul: false, fb: false, fa: false, zone: "", coeur: 0, lb: "", la: "", pick: false, booked: false });
    if (!id) return;
    openSet.add(id);
    const t0 = Date.now(), tick = () => { const i = document.querySelector(`[data-h="${CSS.escape(id)}"] [data-f=name]`); if (i) i.focus(); else if (Date.now() - t0 < 2000) setTimeout(tick, 60); };
    setTimeout(tick, 60);
  },
  // Un seul hôtel retenu et un seul réservé par étape
  cmpPick: (ctx, el) => {
    const { s, h } = find(ctx, el); if (!h) return;
    const v = !h.pick;
    s.hotels.forEach((x) => { if (x.id !== h.id && x.pick) ctx.store.update("hotels", x.id, { pick: false }); });
    ctx.store.update("hotels", h.id, { pick: v });
  },
  cmpBook: (ctx, el) => {
    const { st, s, h } = find(ctx, el); if (!h) return;
    const v = !h.booked;
    s.hotels.forEach((x) => { if (x.id !== h.id && (x.booked || (v && x.pick))) ctx.store.update("hotels", x.id, { booked: false, ...(v ? { pick: false } : {}) }); });
    ctx.store.update("hotels", h.id, v ? { booked: true, pick: true } : { booked: false, bookedSite: "" });
    if (v) afterBooked(ctx, st, s, h);
  },
  cmpDel: (ctx, el) => { const { h } = find(ctx, el); if (h) ctx.del("hotels", h.id, "Hôtel retiré"); },
};
