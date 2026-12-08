// Écrans « Carte » (accueil) et « Programme »
import { TRAVELERS } from "./config.js";
import {
  staysOf, stayForDate, stayPatch, rawStays, HOTEL_KEYS, uid,
  esc, sortStops, stopStatus, daysOfTrip, diffDays, fmtDayLong, fmtShort, fmtFull, mapsLink, directionsLink,
  hasGeo, SLOTS, slotTime, stopForDate, addDays, isISO,
} from "./utils.js";
import { I, KIND_ICON, form, toast, confirmBox, lightbox } from "./ui.js";
import { createMap, drawTrip, fitTrip, replay, setBasemapMode, getBasemapMode, BASEMAP_MODES } from "./map.js";
import { presenceHtml } from "./presence.js";
import { firstPlace } from "./places.js";
import { setSheet } from "./sheet.js";
import { avatar, statusBadge, stopDates, nights, extLink, uploadBtn, photoGrid, empty, trav, addBtn, grabBtn } from "./parts.js";
import { countdownMini, clocksHtml } from "./countdown.js";
import { canDrive } from "./driver.js";
import { transitAlerts, adviceHtml } from "./transit.js";
import { wxSlot } from "./weather.js";

// =====================================================================
//  CARTE
// =====================================================================
// Marges pour que le tracé ne passe pas sous le panneau ni sous l'en-tête
// Centre la carte sur un point en tenant compte du panneau du bas
export function focusOn(ctx, x, zoom = 11) {
  const map = ctx.map;
  if (innerWidth >= 900) return map.flyTo([x.lat, x.lng], zoom, { duration: 0.8 });
  const sh = document.getElementById("sheet").offsetHeight;
  const pt = map.project([x.lat, x.lng], zoom).add([0, sh / 2 - 20]);
  map.flyTo(map.unproject(pt, zoom), zoom, { duration: 0.8 });
}

export function fitPad() {
  const desk = innerWidth >= 900;
  const sh = document.getElementById("sheet")?.offsetHeight || 0;
  return desk ? { tl: [450, 90], br: [50, 50] } : { tl: [40, 90], br: [40, sh + 30] };
}
export function renderCarte(ctx) {
  const { d, s, ui, today } = ctx;
  if (!ctx.map) {
    ctx.map = createMap(document.getElementById("map"), { control: false });
    ctx.map.on("click", () => {
      if (ui.bmOpen) { ui.bmOpen = false; ctx.render(); return; }
      if (ui.sheet !== "peek") setSheet(ctx, "peek");
    });
  }
  setTimeout(() => ctx.map.invalidateSize(), 50);
  const stops = sortStops(d.stops);
  const sel = stops.find((x) => x.id === ui.stopId);
  drawTrip(ctx.map, d, {
    today,
    photos: ui.showPhotos,
    items: sel ? d.items.filter((it) => it.date >= sel.arrive && it.date <= sel.depart) : null,
    onStop: (st) => { ui.stopId = st.id; ctx.render(); setSheet(ctx, "half"); setTimeout(() => focusOn(ctx, st), 280); },
    onPhoto: (p) => openPhoto(ctx, p.id),
  });
  // Recadrage quand les étapes changent, ou quand la place de la carte change (grand écran)
  const side = document.body.classList.contains("wide") && document.body.dataset.tab !== "carte";
  const key = stops.map((x) => `${x.id}${x.lat}${x.lng}`).join("|") + (document.body.classList.contains("wide") ? side : "");
  if (ctx._fitKey !== key && !sel) { ctx._fitKey = key; setTimeout(() => { ctx.map.invalidateSize(); fitTrip(ctx.map, d, side ? { tl: [50, 60], br: [50, 50] } : fitPad()); }, 60); }

  const bm = getBasemapMode();
  document.getElementById("mapTop").innerHTML = `
    <div class="brand-wrap">
      <button type="button" class="brand" data-act="bmToggle" aria-expanded="${ui.bmOpen ? "true" : "false"}" aria-label="Đi Thôi ! — fond de carte">Đi Thôi !${ctx.store.mode === "demo" ? ' <span class="demo-tag">démo</span>' : ""}
        <span class="brand-layers" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg></span></button>
      ${ui.bmOpen ? `<div class="bm-pop" role="menu">${BASEMAP_MODES.map((m) => `<button type="button" role="menuitemradio" aria-checked="${m.id === bm}" class="${m.id === bm ? "on" : ""}" data-act="bmSet" data-id="${m.id}"><strong>${m.label}</strong>${m.hint ? `<small>${m.hint}</small>` : ""}</button>`).join("")}</div>` : ""}
    </div>
    <div class="top-right">
      ${presenceHtml(ctx, 32)}
      <button type="button" class="icon-btn" data-act="search" aria-label="Rechercher">${I.search}</button><a class="icon-btn" href="#/reglages" aria-label="Menu">${I.gear}</a>
    </div>`;
  document.getElementById("mapOverlay").innerHTML = countdownCard(ctx);
  const body = document.getElementById("sheetBody");
  const top = body.scrollTop;
  body.innerHTML = sel ? stopDetail(ctx, sel) : stopList(ctx, stops);
  body.scrollTop = sel && ctx._lastSel !== sel.id ? 0 : top;
  ctx._lastSel = sel?.id;
  // En-tête du panneau (visible même replié)
  const n = stops.length, nn = stops.reduce((a, x) => a + nights(x), 0);
  const peek = document.getElementById("sheetPeek");
  peek.classList.toggle("nav", !!sel);
  peek.innerHTML = sel
    ? stopTitle(stops, sel)
    : `<strong>Notre itinéraire</strong><small>${n} étape${n > 1 ? "s" : ""}${nn ? ` · ${nn} nuits` : ""}</small>`;
}

function countdownCard(ctx) {
  const { s, today, d } = ctx;
  const days = daysOfTrip(s);
  if (!days.length)
    return `<a class="float-card" href="#/reglages"><span class="big">Dates</span><span>à fixer dans les réglages</span></a>`;
  if (today < days[0]) return countdownMini(ctx);
  if (today > days[days.length - 1])
    return `<a class="float-card" href="#/apres"><span class="big">Terminé</span><span>Voir nos souvenirs</span></a>`;
  const st = stopForDate(d.stops, today);
  return `<a class="float-card" href="#/programme/${today}"><span class="big">Jour ${days.indexOf(today) + 1}</span><span>${st ? esc(st.name) : `sur ${days.length}`}</span></a>`;
}

function todayCard(ctx) {
  const { d, today, s } = ctx;
  const days = daysOfTrip(s);
  if (!days.length || today < days[0] || today > days[days.length - 1]) return "";
  const st = stopForDate(d.stops, today);
  const now = new Date().toTimeString().slice(0, 5);
  const items = d.items.filter((i) => i.date === today && !i.done).sort((a, b) => slotTime(a).localeCompare(slotTime(b)));
  const next = items.find((i) => slotTime(i) >= now) || items[0];
  const hotelStop = st ? stayForDate(st, today) : null; // l'hôtel de ce soir, si l'étape en compte plusieurs
  return `<div class="today">
    <div class="today-k"><span class="grow">Aujourd'hui · ${esc(fmtDayLong(today))}</span>${wxSlot(st, today)}</div>
    ${clocksHtml("on-dark mini")}
    ${next ? `<div class="today-next"><span>Prochain${next.slot === "heure" ? " · " + esc(next.time) : " · " + esc((SLOTS.find((x) => x.id === next.slot) || {}).label || "")}</span><strong>${esc(next.title)}</strong>
      <div class="row">${extLink(mapsLink(next), "Google Maps", "btn btn-white btn-sm")}${hasGeo(next) ? grabBtn(next, "btn btn-ghost-w btn-sm") : ""}<a class="btn btn-ghost-w btn-sm" href="#/programme/${today}">Planning du jour</a></div></div>`
      : `<div class="today-next"><strong>Rien de prévu, profitez !</strong><div class="row"><a class="btn btn-white btn-sm" href="#/programme/${today}">Planning du jour</a></div></div>`}
    ${hotelStop && (hotelStop.hotelName || hasGeo(hotelStop)) ? (() => {
      const hg = hasGeo({ lat: hotelStop.hotelLat, lng: hotelStop.hotelLng }) ? { lat: hotelStop.hotelLat, lng: hotelStop.hotelLng } : null;
      return `<div class="hotel-line">${I.home}<div class="grow"><small>Hôtel ce soir</small><strong>${esc(hotelStop.hotelName || hotelStop.name)}</strong></div>
      <a class="link strong" href="${esc(directionsLink(hg || hotelStop))}" target="_blank" rel="noopener">Y aller</a>${hg ? grabBtn(hg, "link strong") : ""}</div>
      ${new Date().getHours() >= 19 ? `<a class="btn btn-soft btn-sm full" href="#/resume/${today}">🌙 Résumé du jour</a>` : ""}
      ${canDrive(hotelStop) ? `<button type="button" class="btn btn-white btn-sm full drv-open" data-act="driver" data-col="stops" data-id="${esc(hotelStop.id)}" data-stay="${esc(hotelStop.sid)}">${I.car} Montrer au chauffeur</button>` : ""}`;
    })() : ""}
  </div>`;
}

function stopList(ctx, stops) {
  const { today } = ctx;
  const n = stops.reduce((a, x) => a + nights(x), 0);
  return `${transitAlerts(ctx)}${todayCard(ctx)}
    ${stops.length ? `<ol class="stops">${stops.map((x, i) => {
      const st = stopStatus(x, today);
      return `<li><button type="button" class="stop-row" data-act="stopOpen" data-id="${esc(x.id)}">
        <span class="num ${st}">${i + 1}</span>
        <span class="grow"><strong>${esc(x.name)}</strong><small>${esc(stopDates(x))}${hasGeo(x) ? "" : " · pas encore sur la carte"}</small></span>
        ${statusBadge(st)}</button></li>`;
    }).join("")}</ol>` : empty(I.map, "Aucune étape pour l'instant", "Ajoutez vos villes dans l'ordre du voyage : elles apparaîtront sur la carte, reliées entre elles.")}
    <button type="button" class="btn btn-soft full" data-act="stopAdd">${I.plus} Ajouter une étape</button>
`;
}

// Titre du panneau quand une étape est ouverte : étape précédente · nom, dates et nuits · étape suivante
function stopTitle(all, x) {
  const i = all.findIndex((s) => s.id === x.id), prev = all[i - 1], next = all[i + 1];
  // Nom court sur les côtés (« Hanoï (retour) » → « Hanoï ») pour tenir sur une ligne
  const short = (s) => String(s.name || "").replace(/\s*\(.*?\)\s*/g, " ").trim() || s.name;
  const navBtn = (s, dir) => s
    ? `<button type="button" class="sn-b ${dir}" data-act="stopOpen" data-id="${esc(s.id)}" aria-label="Étape ${dir === "prev" ? "précédente" : "suivante"} : ${esc(s.name)}">${dir === "prev" ? I.back : ""}<span>${esc(short(s))}</span>${dir === "next" ? I.chev : ""}</button>`
    : `<span class="sn-b off"></span>`;
  const n = nights(x), same = x.arrive && x.depart && x.arrive.slice(0, 7) === x.depart.slice(0, 7);
  const dates = x.arrive && x.depart ? `${same ? +x.arrive.slice(8) : fmtShort(x.arrive)} → ${fmtShort(x.depart)}` : "";
  return `<div class="stop-nav">${navBtn(prev, "prev")}
    <span class="sn-c"><strong>${esc(x.name)}</strong><small>${dates ? `${esc(dates)} · ${n} nuit${n > 1 ? "s" : ""}` : "Dates à fixer"}</small></span>
    ${navBtn(next, "next")}</div>`;
}

function stopDetail(ctx, x) {
  const { d, today } = ctx;
  const photos = d.photos.filter((p) => p.stopId === x.id);
  const days = [];
  if (isISO(x.arrive) && isISO(x.depart)) for (let k = x.arrive; k <= x.depart; k = addDays(k, 1)) days.push(k);
  const stays = staysOf(x);
  // Navigation d'une étape à l'autre (flèches, ou glisser à gauche / à droite)
  const all = sortStops(d.stops), i = all.findIndex((s) => s.id === x.id), prev = all[i - 1], next = all[i + 1];
  const n = nights(x);
  return `<div class="detail-head"><button type="button" class="back" data-act="stopClose">${I.back} Itinéraire</button>
      <span class="dh-acts">${all.length > 1 ? `<small class="dh-pos" title="Position dans le voyage">${i + 1} / ${all.length}</small>` : ""}${statusBadge(stopStatus(x, today))}
        <a class="icon-btn round" href="${esc(mapsLink(x))}" target="_blank" rel="noopener" aria-label="Ouvrir dans Google Maps" title="Google Maps">${I.map}</a>
        <button type="button" class="icon-btn round" data-act="stopEdit" data-id="${esc(x.id)}" aria-label="Modifier l'étape" title="Modifier">${I.edit}</button></span></div>
    ${stays.map((y) => {
      const hg = hasGeo({ lat: y.hotelLat, lng: y.hotelLng }) ? { lat: y.hotelLat, lng: y.hotelLng } : null;
      const when = y.count > 1 ? `Hôtel ${y.idx + 1} · ${y.in.slice(0, 7) === y.out.slice(0, 7) ? +y.in.slice(8) : fmtShort(y.in)} → ${fmtShort(y.out)} · ${y.n} nuit${y.n > 1 ? "s" : ""}` : "Hébergement";
      return `<div class="card-line">${I.home}<div class="grow"><small>${esc(when)}</small><strong>${esc(y.hotelName || "À définir")}</strong></div>
      ${y.hotelName ? `<span class="status ${y.hotelBooked ? "st-done" : "st-warn"}">${y.hotelBooked ? "Réservé" : "À réserver"}</span>` : ""}
      ${y.hotelName || hg ? `<a class="link strong" target="_blank" rel="noopener" href="${esc(y.hotelMapsUrl || directionsLink(hg || { hotelName: y.hotelName + " " + x.name }))}">Y aller</a>` : ""}${hg ? grabBtn(hg, "link strong") : ""}
      <button type="button" class="icon-btn sm" data-act="stayEdit" data-id="${esc(x.id)}" data-stay="${esc(y.sid)}" aria-label="Modifier cet hôtel">${I.edit}</button></div>
    ${y.hotelPlaceId ? `<div class="hotel-card" data-hotel="${esc(y.hotelPlaceId)}" data-stop="${esc(x.id)}" data-stay="${esc(y.sid)}"></div>` : y.hotelName ? `<p class="muted small">${y.hotelBreakfast === true ? "Petit-déjeuner inclus. " : y.hotelBreakfast === false ? "Sans petit-déjeuner. " : ""}Pour voir les photos et les infos de l'hôtel, choisissez-le dans la recherche (crayon).</p>` : ""}
    ${canDrive(y) ? `<button type="button" class="btn btn-soft btn-sm full" data-act="driver" data-col="stops" data-id="${esc(x.id)}" data-stay="${esc(y.sid)}">${I.car} Montrer au chauffeur</button>` : ""}`;
    }).join("")}
    ${stays.length < stays.reduce((a, y) => a + y.n, 0) ? `<button type="button" class="link stay-add" data-act="stayAdd" data-id="${esc(x.id)}">${I.plus} Autre hôtel sur cette étape</button>` : ""}
    ${days.length ? `<h3 class="h3">Programme</h3><div class="day-links">${days.map((k) => {
      const its = d.items.filter((i) => i.date === k).sort((a, b) => slotTime(a).localeCompare(slotTime(b)));
      return `<a class="day-link" href="#/programme/${k}"><span class="dl-d">${esc(fmtShort(k))}${wxSlot(x, k)}</span><span class="grow">${its.length ? esc(its.map((i) => i.title).join(" · ")) : '<span class="muted">Rien de prévu</span>'}</span>${I.chev}</a>`;
    }).join("")}</div>` : ""}
    <div class="sec-head"><h3 class="h3">Photos · ${photos.length}</h3>${uploadBtn("photos", { stop: x.id, label: "+ Photos", cls: "btn btn-soft btn-sm" })}</div>
    ${photos.length ? photoGrid(photos, { limit: 9 }) : '<p class="muted">Pas encore de photo pour cette étape.</p>'}`;
}

// =====================================================================
//  PROGRAMME
// =====================================================================
export function renderProgramme(ctx, arg) {
  const { d, s, today, ui } = ctx;
  const days = daysOfTrip(s);
  if (!days.length)
    return `<div class="page"><div class="page-head"><h1>Programme</h1><button type="button" class="icon-btn" data-act="search" aria-label="Rechercher">${I.search}</button><a class="icon-btn" href="#/reglages" aria-label="Menu">${I.gear}</a></div>${empty(I.cal, "Les dates du voyage ne sont pas encore fixées", "Renseignez le départ et le retour : un jour sera créé pour chaque date du voyage.", `<a class="btn btn-primary" href="#/reglages">Fixer les dates</a>`)}</div>`;
  let day = isISO(arg) ? arg : ui.day && days.includes(ui.day) ? ui.day : days.includes(today) ? today : days[0];
  ui.day = day;
  const idx = days.indexOf(day);
  const st = stopForDate(d.stops, day);
  const items = d.items.filter((i) => i.date === day);
  const trs = d.transports.filter((t) => t.date === day);
  const photos = d.photos.filter((p) => p.date === day);

  const rows = [
    ...SLOTS.map((sl) => ({ t: sl.t, slot: sl, items: items.filter((i) => i.slot === sl.id) })),
    ...items.filter((i) => i.slot === "heure").map((i) => ({ t: i.time || "00:00", timed: i })),
  ].sort((a, b) => a.t.localeCompare(b.t) || (a.timed ? 1 : -1));

  const itemCard = (it, timed) => `<div class="it ${timed ? "timed" : ""} ${it.done ? "done" : ""}">
      <span class="it-grip" data-grip="${esc(it.id)}" aria-hidden="true" title="Tirer pour déplacer">${I.grip}</span>
      <input type="checkbox" class="chk" data-act="itemToggle" data-id="${esc(it.id)}" ${it.done ? "checked" : ""} aria-label="Fait">
      <div class="grow"><strong>${esc(it.title)}</strong><span class="it-links">${extLink(mapsLink(it), "Google Maps")}${hasGeo(it) ? grabBtn(it) : ""}${it.placeId ? `<button type="button" class="link" data-act="driver" data-col="items" data-id="${esc(it.id)}">Chauffeur</button>` : ""}</span></div>
      <button type="button" class="icon-btn sm" data-act="itemEdit" data-id="${esc(it.id)}" aria-label="Modifier">${I.edit}</button></div>`;

  return `<div class="page has-fab">
    <div class="page-head"><div class="prog-head">
      <span class="kicker">${idx >= 0 ? `Jour ${idx + 1} · ` : ""}${esc(fmtDayLong(day))}</span>
      <h1>${esc(st ? st.name : "Journée")}</h1>
    </div><div class="row gap-s">${presenceHtml(ctx, 28)}<button type="button" class="icon-btn" data-act="search" aria-label="Rechercher">${I.search}</button><a class="icon-btn" href="#/reglages" aria-label="Menu">${I.gear}</a></div></div>
    <div class="pills" id="pills">${days.map((k, i) => `<a href="#/programme/${k}" data-drop-date="${k}" class="pill ${k === day ? "active" : ""} ${k === today ? "is-today" : ""}" ${k === day ? 'aria-current="date"' : ""}>J${i + 1}<small>${esc(fmtShort(k))}</small></a>`).join("")}</div>
    ${st ? `<div class="wx-day">${wxSlot(st, day, "big")}</div>` : ""}
    ${trs.map((t) => `<div class="tr-mini">${KIND_ICON[t.kind] || I.pin}<span class="grow"><strong>${esc(t.from)} → ${esc(t.to)}</strong>${t.time ? ` · ${esc(t.time)}` : ""}${t.ref ? ` · ${esc(t.ref)}` : ""}</span><span class="status ${t.booked ? "st-done" : "st-warn"}">${t.booked ? "Réservé" : "À réserver"}</span></div>${adviceHtml(t, ctx.s)}`).join("")}
    <div class="timeline">
      ${rows.map((r) => r.timed
        ? `<div class="tl-row"><span class="tl-t accent">${esc(r.timed.time || "")}</span>${itemCard(r.timed, true)}</div>`
        : `<div class="tl-row" data-drop-slot="${r.slot.id}"><span class="tl-t">${r.slot.label}</span><div class="tl-col">${r.items.map((it) => itemCard(it)).join("")}
            ${r.items.length ? "" : `<button type="button" class="it add" data-act="itemAdd" data-date="${day}" data-slot="${r.slot.id}">+ Ajouter</button>`}</div></div>`).join("")}
      <div class="tl-row"><span class="tl-t"></span><div class="row wrap gap-s">
        <button type="button" class="btn btn-ghost btn-sm" data-act="itemAdd" data-date="${day}" data-slot="heure">${I.clock} Ajouter un créneau horaire</button>
        <button type="button" class="btn btn-ghost btn-sm" data-act="itemAdd" data-date="${day}" data-slot="matin">${I.plus} Ajouter une activité</button></div></div>
    </div>
    <div class="sec-head"><h2>Photos du jour · ${photos.length}</h2>${uploadBtn("photos", { date: day, label: "+ Photos", cls: "btn btn-soft btn-sm" })}</div>
    ${favHero(photos)}
    ${photos.length ? photoGrid(photos, { limit: 12 }) : '<p class="muted">Les photos prises ce jour-là se rangent ici automatiquement.</p>'}
    ${day <= today ? `<a class="recap-link" href="#/resume/${day}">${I.image || I.cal}<span class="grow"><strong>Résumé de la journée</strong><small>Une image à garder ou à envoyer à la famille</small></span>${I.chev}</a>` : ""}
    <div class="day-nav">
      ${idx > 0 ? `<a class="btn btn-ghost btn-sm" href="#/programme/${days[idx - 1]}">${I.back} Veille</a>` : "<span></span>"}
      ${idx < days.length - 1 ? `<a class="btn btn-ghost btn-sm" href="#/programme/${days[idx + 1]}">Lendemain ${I.chev}</a>` : "<span></span>"}
    </div>
  </div>`;
}

export function afterProgramme() {
  const a = document.querySelector("#pills .active");
  if (a) a.scrollIntoView({ inline: "center", block: "nearest" });
}

// =====================================================================
//  Actions
// =====================================================================
const slotOptions = [...SLOTS.map((x) => ({ value: x.id, label: x.label })), { value: "heure", label: "Heure précise" }];

// Champs d'hôtel tirés d'un formulaire (y = hôtel avant modification)
const hotelData = (r, y) => ({
  hotelName: r.hotel.name, hotelMapsUrl: r.hotel.mapsUrl, hotelLat: r.hotel.lat, hotelLng: r.hotel.lng, hotelPlaceId: r.hotel.placeId, hotelAddress: r.hotel.address || "",
  hotelBooked: r.hotelBooked, hotelBreakfast: r.hotel.name ? !!r.hotelBreakfast : null,
  ...(r.hotel.placeId !== y.hotelPlaceId ? { hotelAddrVi: "", hotelNameVi: "" } : {}),
});

// Un hôtel d'une étape : choix de l'hôtel, nombre de nuits si l'étape en compte plusieurs
async function stayForm(ctx, st, sid) {
  const l = staysOf(st), y = l.find((s) => s.sid === sid) || l[0], multi = y.count > 1;
  const nb = multi ? l[y.idx + 1] || l[y.idx - 1] : null; // l'hôtel voisin absorbe la différence de nuits
  const max = multi ? y.n + nb.n - 1 : y.n;
  const r = await form({
    title: multi ? `Hôtel ${y.idx + 1} à ${st.name}` : `Hôtel à ${st.name}`,
    fields: [
      { name: "hotel", label: "Hébergement", type: "place", placeholder: "Nom de l'hôtel", value: { name: y.hotelName, mapsUrl: y.hotelMapsUrl, lat: y.hotelLat, lng: y.hotelLng, placeId: y.hotelPlaceId, address: y.hotelAddress } },
      ...(multi ? [{ name: "n", label: `Nuits dans cet hôtel (1 à ${max})`, type: "number", value: y.n, help: `Du ${fmtShort(y.in)} au ${fmtShort(y.out)} pour l'instant. L'hôtel ${nb.idx + 1} s'ajuste tout seul.` }] : []),
      { name: "hotelBreakfast", label: "Petit-déjeuner inclus", type: "checkbox", value: y.hotelBreakfast },
      { name: "hotelBooked", label: "Hébergement réservé", type: "checkbox", value: y.hotelBooked },
    ],
    deleteLabel: multi ? "Retirer cet hôtel" : "",
  });
  if (!r) return;
  const cur = ctx.d.stops.find((s) => s.id === st.id) || st, raw = rawStays(cur);
  if (r.__delete) {
    if (!raw.length || !(await confirmBox(`Retirer l'hôtel ${y.idx + 1} de ${st.name} ? Ses nuits passent à l'hôtel voisin.`, "Retirer"))) return;
    const keep = l.filter((s) => s.sid !== y.sid).map((s) => ({ ...raw.find((z) => z.id === s.sid), n: s.n + (s.sid === (l[y.idx - 1] || l[y.idx + 1]).sid ? y.n : 0) }));
    const first = Object.fromEntries(HOTEL_KEYS.map((k) => [k, keep[0][k] ?? (k === "hotelBooked" ? false : k === "hotelBreakfast" ? null : "")]));
    ctx.store.update("stops", st.id, { ...first, stays: keep.length > 1 ? keep : [] });
    return toast("Hôtel retiré");
  }
  const data = hotelData(r, y);
  if (!multi || !raw.length) return ctx.store.update("stops", st.id, data);
  const n = Math.max(1, Math.min(max, Math.round(+r.n) || y.n));
  if (n !== Math.round(+r.n)) toast(`Nuits ramenées à ${n} : il en faut au moins une par hôtel.`, 4000);
  const patch = stayPatch(cur, y.sid, { ...data, n });
  delete patch.n;
  patch.stays = patch.stays.map((z) => (z.id === nb.sid ? { ...z, n: nb.n - (n - y.n) } : z.id === y.sid ? z : { ...z, n: l.find((s) => s.sid === z.id).n }));
  ctx.store.update("stops", st.id, patch);
}

// Découpe l'étape : le plus long séjour cède la moitié de ses nuits à un nouvel hôtel
function stayAdd(ctx, st) {
  const l = staysOf(st), total = l.reduce((a, y) => a + y.n, 0);
  if (l.length >= total) return toast("Il faut au moins une nuit par hôtel : ajoutez d'abord des nuits à l'étape.", 4500);
  const big = l.reduce((a, y) => (y.n > a.n ? y : a)), give = Math.floor(big.n / 2), id = uid();
  const raw = rawStays(st);
  const base = raw.length ? raw.map((z) => ({ ...z, n: l.find((s) => s.sid === z.id).n }))
    : [{ id: uid(), n: total, ...Object.fromEntries(HOTEL_KEYS.filter((k) => st[k] !== undefined).map((k) => [k, st[k]])) }];
  const at = raw.length ? big.idx : 0;
  base[at] = { ...base[at], n: base[at].n - give };
  base.splice(at + 1, 0, { id, n: give });
  ctx.store.update("stops", st.id, { stays: base });
  setTimeout(() => { const cur = ctx.d.stops.find((s) => s.id === st.id); if (cur && rawStays(cur).length) stayForm(ctx, cur, id); }, 250);
}

async function stopForm(ctx, x = {}) {
  const split = rawStays(x).length > 0;
  const r = await form({
    title: x.id ? "Modifier l'étape" : "Nouvelle étape",
    intro: split ? "Cette étape compte plusieurs hôtels : ils se modifient un par un dans l'étape (crayon à côté de chaque hôtel)." : "",
    fields: [
      { name: "stop", label: "Ville ou lieu", type: "place", required: true, placeholder: "ex. Hội An", value: { name: x.name, mapsUrl: x.mapsUrl, lat: x.lat, lng: x.lng, placeId: x.placeId } },
      { name: "arrive", label: "Arrivée", type: "date", value: x.arrive || "" },
      { name: "depart", label: "Départ", type: "date", value: x.depart || "" },
      ...(split ? [] : [
        { name: "hotel", label: "Hébergement", type: "place", placeholder: "Nom de l'hôtel", value: { name: x.hotelName, mapsUrl: x.hotelMapsUrl, lat: x.hotelLat, lng: x.hotelLng, placeId: x.hotelPlaceId, address: x.hotelAddress } },
        { name: "hotelBreakfast", label: "Petit-déjeuner inclus", type: "checkbox", value: x.hotelBreakfast },
        { name: "hotelBooked", label: "Hébergement réservé", type: "checkbox", value: x.hotelBooked },
      ]),
    ],
    deleteLabel: x.id ? "Supprimer l'étape" : "",
  });
  if (!r) return;
  if (r.__delete) {
    if (await confirmBox(`Supprimer l'étape « ${x.name} » ?`)) { ctx.del("stops", x.id, "Étape supprimée"); ctx.ui.stopId = null; ctx.render(); }
    return;
  }
  if (r.arrive && r.depart && r.depart < r.arrive) return toast("Le départ doit être après l'arrivée.");
  const data = {
    name: r.stop.name, arrive: r.arrive, depart: r.depart,
    mapsUrl: r.stop.mapsUrl, lat: r.stop.lat, lng: r.stop.lng, placeId: r.stop.placeId,
    ...(split ? {} : hotelData(r, x)),
  };
  let id = x.id;
  if (id) ctx.store.update("stops", id, data);
  else id = ctx.store.add("stops", { ...data, order: ctx.d.stops.length });
  if (!hasGeo(data)) autoGeocode(ctx, id, data.name);
}

// Place automatiquement l'étape si aucune position n'a été donnée
async function autoGeocode(ctx, id, q) {
  try {
    const hit = await firstPlace(q);
    if (hit) { ctx.store.update("stops", id, { lat: hit.lat, lng: hit.lng, ...(hit.placeId ? { placeId: hit.placeId, mapsUrl: hit.mapsUrl } : {}) }); toast(`« ${q} » placé sur la carte.`); }
    else toast(`« ${q} » n'a pas été trouvé : modifiez l'étape et choisissez un lieu dans la liste.`);
  } catch { /* hors ligne : on réessaiera à la prochaine modification */ }
}

export async function itemForm(ctx, x = {}, preset = {}) {
  const days = daysOfTrip(ctx.s);
  const v = { slot: "matin", ...preset, ...x };
  const r = await form({
    title: x.id ? "Modifier l'activité" : "Nouvelle activité",
    fields: [
      { name: "title", label: "Quoi ?", required: true, value: v.title, placeholder: "ex. Marché de nuit" },
      days.length
        ? { name: "date", label: "Jour", type: "select", value: v.date, options: days.map((k, i) => ({ value: k, label: `J${i + 1} · ${fmtDayLong(k)}` })) }
        : { name: "date", label: "Jour", type: "date", value: v.date },
      { name: "slot", label: "Moment", type: "select", value: v.slot, options: slotOptions },
      { name: "time", label: "Heure", type: "time", value: v.time || "", showIf: { field: "slot", eq: "heure" } },
      { name: "place", label: "Lieu (facultatif)", type: "place", value: { name: v.place, mapsUrl: v.mapsUrl, lat: v.lat, lng: v.lng, placeId: v.placeId } },
    ],
    deleteLabel: x.id ? "Supprimer" : "",
  });
  if (!r) return null;
  if (r.__delete) { if (await confirmBox(`Supprimer « ${x.title} » ?`)) ctx.del("items", x.id, "Activité supprimée"); return null; }
  const data = { title: r.title, date: r.date, slot: r.slot, time: r.slot === "heure" ? r.time || "" : "", place: r.place.name, mapsUrl: r.place.mapsUrl, lat: r.place.lat, lng: r.place.lng, placeId: r.place.placeId };
  if (x.id) ctx.store.update("items", x.id, data);
  else ctx.store.add("items", { ...data, done: false });
  return data;
}

export function checkin(ctx) {
  if (!navigator.geolocation) return toast("Géolocalisation indisponible sur cet appareil.");
  toast("Recherche de votre position…");
  navigator.geolocation.getCurrentPosition(
    (p) => {
      const lat = +p.coords.latitude.toFixed(6), lng = +p.coords.longitude.toFixed(6);
      const st = stopForDate(ctx.d.stops, ctx.today);
      ctx.store.add("checkins", { lat, lng, acc: Math.round(p.coords.accuracy), at: Date.now(), date: ctx.today, stopId: st?.id || "" });
      toast("Position enregistrée sur la carte.");
    },
    (e) => toast(e.code === 1 ? "Autorisez la localisation pour utiliser ce bouton." : "Position introuvable, réessayez dehors."),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }
  );
}

// Photo du jour : chacun en choisit une par jour (elle servira au montage et au livre)
const isFav = (ctx, p) => (p.favBy || []).includes(ctx.store.me.id);
function toggleFav(ctx, p) {
  const me = ctx.store.me.id, on = !isFav(ctx, p);
  if (on) for (const o of ctx.d.photos) if (o.id !== p.id && o.date === p.date && (o.favBy || []).includes(me)) ctx.store.update("photos", o.id, { favBy: o.favBy.filter((x) => x !== me) });
  ctx.store.update("photos", p.id, { favBy: on ? [...(p.favBy || []), me] : (p.favBy || []).filter((x) => x !== me) });
}
function favHero(photos) {
  const favs = photos.filter((p) => p.favBy?.length);
  if (!favs.length) return photos.length ? `<p class="muted small fav-hint">Touchez une photo puis ☆ pour choisir votre photo du jour.</p>` : "";
  return `<div class="fav-hero n${Math.min(favs.length, 2)}">${favs.slice(0, 2).map((p) => `<button type="button" class="fav-ph" data-act="photoOpen" data-id="${esc(p.id)}" aria-label="Voir la photo du jour">
      <img src="${esc(p.thumbUrl || p.url)}" alt="" decoding="async"><span class="fav-by">${p.favBy.map((id) => avatar(id, 24)).join("")}<b>★ Photo du jour</b></span></button>`).join("")}</div>`;
}

export function openPhoto(ctx, id) {
  const p = ctx.d.photos.find((x) => x.id === id);
  if (!p) return;
  const st = ctx.d.stops.find((x) => x.id === p.stopId);
  const { close } = lightbox(`<img src="${esc(p.url || p.thumbUrl)}" alt="">
    <div class="lb-bar"><div>${avatar(p.by, 26)} <span>${esc(fmtFull(p.date))}${st ? " · " + esc(st.name) : ""}</span></div>
    <div class="row gap-s">
      <button type="button" class="btn btn-sm ${isFav(ctx, p) ? "btn-primary" : "btn-white"}" data-lb="fav">${isFav(ctx, p) ? "★ Ma photo du jour" : "☆ Photo du jour"}</button>
      <a class="btn btn-white btn-sm" href="${esc(p.url)}" target="_blank" rel="noopener">${I.dl} Original</a>
      <button type="button" class="btn btn-white btn-sm" data-lb="move">${I.edit} Étape</button>
      <button type="button" class="btn btn-danger btn-sm" data-lb="del">${I.trash}</button></div></div>`);
  document.querySelector(".lightbox [data-lb=fav]").onclick = () => {
    const on = !isFav(ctx, p);
    toggleFav(ctx, p);
    const b = document.querySelector(".lightbox [data-lb=fav]");
    b.className = "btn btn-sm " + (on ? "btn-primary" : "btn-white");
    b.textContent = on ? "★ Ma photo du jour" : "☆ Photo du jour";
    if (on) toast("Photo du jour choisie ★");
  };
  document.querySelector(".lightbox [data-lb=del]").onclick = async () => {
    close();
    if (!(await confirmBox("Supprimer cette photo pour vous deux ?"))) return;
    ctx.store.deleteFile(p.path); ctx.store.deleteFile(p.thumbPath); ctx.store.remove("photos", p.id);
  };
  document.querySelector(".lightbox [data-lb=move]").onclick = async () => {
    close();
    const r = await form({
      title: "Ranger la photo",
      fields: [
        { name: "stopId", label: "Étape", type: "select", value: p.stopId || "", options: [{ value: "", label: "Aucune" }, ...sortStops(ctx.d.stops).map((x) => ({ value: x.id, label: x.name }))] },
        { name: "date", label: "Jour", type: "date", value: p.date },
      ],
    });
    if (r) ctx.store.update("photos", p.id, { stopId: r.stopId, date: r.date || p.date });
  };
}

export const tripActions = {
  stopOpen: (ctx, el) => {
    const x = ctx.d.stops.find((s) => s.id === el.dataset.id);
    const already = !!ctx.ui.stopId; // déjà dans une étape : on garde la hauteur du panneau
    ctx.ui.stopId = x.id; ctx.render(); if (!already) setSheet(ctx, "half");
    document.getElementById("sheetBody")?.scrollTo(0, 0);
    if (hasGeo(x)) setTimeout(() => focusOn(ctx, x), 300);
  },
  stopClose: (ctx) => { ctx.ui.stopId = null; ctx.render(); fitTrip(ctx.map, ctx.d, fitPad()); },
  stopAdd: (ctx) => stopForm(ctx),
  stopEdit: (ctx, el) => stopForm(ctx, ctx.d.stops.find((s) => s.id === el.dataset.id)),
  stayEdit: (ctx, el) => { const st = ctx.d.stops.find((s) => s.id === el.dataset.id); if (st) stayForm(ctx, st, el.dataset.stay || ""); },
  stayAdd: (ctx, el) => { const st = ctx.d.stops.find((s) => s.id === el.dataset.id); if (st) stayAdd(ctx, st); },
  togglePhotos: (ctx) => { ctx.ui.showPhotos = !ctx.ui.showPhotos; ctx.render(); if (ctx.ui.showPhotos && !ctx.d.photos.some(hasGeo)) toast("Aucune photo avec position GPS pour l'instant."); },
  replay: (ctx) => {
    if (location.hash !== "#/carte") { ctx.go("#/carte"); return setTimeout(() => tripActions.replay(ctx), 400); }
    ctx.ui.stopId = null; ctx.render(); setSheet(ctx, "peek");
    const stop = replay(ctx.map, ctx.d.stops, { pad: fitPad(), onEnd: () => fitTrip(ctx.map, ctx.d, fitPad()) });
    if (!stop) toast("Il faut au moins deux étapes placées sur la carte.");
  },
  checkin: (ctx) => checkin(ctx),
  itemAdd: (ctx, el) => itemForm(ctx, {}, { date: el.dataset.date, slot: el.dataset.slot }),
  itemEdit: (ctx, el) => itemForm(ctx, ctx.d.items.find((i) => i.id === el.dataset.id)),
  itemToggle: (ctx, el) => ctx.store.update("items", el.dataset.id, { done: el.checked }),
  photoOpen: (ctx, el) => openPhoto(ctx, el.dataset.id),
  bmToggle: (ctx) => { ctx.ui.bmOpen = !ctx.ui.bmOpen; ctx.render(); },
  bmSet: (ctx, el) => { setBasemapMode(ctx.map, el.dataset.id); ctx.ui.bmOpen = false; ctx.render(); },
};
