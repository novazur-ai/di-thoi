// Petits morceaux d'interface réutilisés par plusieurs écrans
import { PEOPLE, TRAVELERS } from "./config.js";
import { esc, safeUrl, fmtShort, diffDays, grabLink, hasGeo } from "./utils.js";
import { I } from "./ui.js";

// Compte commun : un payeur possible en plus des voyageurs
export const JOINT = { id: "commun", name: "Compte commun", color: "#64748B" };
export const PAYERS = [...TRAVELERS, JOINT];
export const trav = (id) => (id === JOINT.id ? JOINT : null) || PEOPLE.find((t) => t.id === id) || { id, name: id || "?", color: "#64748B" };

export const avatar = (id, size = 30) => {
  const t = trav(id);
  return `<span class="avatar" style="width:${size}px;height:${size}px;background:${esc(t.color)};font-size:${Math.round(size * 0.42)}px" title="${esc(t.name)}">${esc(t.name[0] || "?")}</span>`;
};

export const STATUS = {
  fait: ["Fait", "st-done"],
  encours: ["En cours", "st-cur"],
  avenir: ["À venir", "st-next"],
};
export const statusBadge = (st) => (STATUS[st] ? `<span class="status ${STATUS[st][1]}">${STATUS[st][0]}</span>` : "");

export const nights = (s) => (s.arrive && s.depart ? diffDays(s.arrive, s.depart) : 0);
export const stopDates = (s) =>
  s.arrive ? `${fmtShort(s.arrive)}${s.depart ? " → " + fmtShort(s.depart) : ""}${nights(s) ? ` · ${nights(s)} nuit${nights(s) > 1 ? "s" : ""}` : ""}` : "Dates à préciser";

export const extLink = (url, label, cls = "link") =>
  safeUrl(url) ? `<a class="${cls}" href="${esc(safeUrl(url))}" target="_blank" rel="noopener">${label}</a>` : "";

// Lien Grab (intent:// sur Android) : pas de target=_blank pour que l'appli s'ouvre
export const grabBtn = (o, cls = "link grab") => {
  const u = grabLink(o);
  return `<a class="${cls}" href="${esc(u)}" ${u.startsWith("https:") ? 'target="_blank" rel="noopener"' : ""}>Grab</a>`;
};

export const uploadBtn = (kind, { date = "", stop = "", label = "+ Photo", cls = "btn btn-primary", accept = "image/*" } = {}) =>
  `<label class="${cls} upload">${esc(label)}<input type="file" ${kind === "photos" ? "multiple" : ""} accept="${accept}" data-upload="${kind}" data-date="${esc(date)}" data-stop="${esc(stop)}"></label>`;

export function photoGrid(photos, { limit = 0, cls = "grid-photos" } = {}) {
  const list = [...photos].sort((a, b) => (a.takenAt || a.createdAt || 0) - (b.takenAt || b.createdAt || 0));
  const shown = limit ? list.slice(0, limit) : list;
  const more = limit && list.length > limit ? list.length - limit : 0;
  return `<div class="${cls}">${shown
    .map(
      (p, i) => `<button type="button" class="ph" data-act="photoOpen" data-id="${esc(p.id)}" aria-label="Voir la photo">
        ${safeUrl(p.thumbUrl) ? `<img loading="lazy" src="${esc(safeUrl(p.thumbUrl))}" alt="">` : ""}
        ${p.favBy?.length ? `<span class="ph-star" aria-label="Photo du jour">★</span>` : ""}
        ${more && i === shown.length - 1 ? `<span class="ph-more">+${more}</span>` : ""}</button>`
    )
    .join("")}</div>`;
}

export const empty = (icon, title, text = "", action = "") =>
  `<div class="empty">${icon}<strong>${esc(title)}</strong>${text ? `<p>${esc(text)}</p>` : ""}${action}</div>`;

export const sectionHead = (title, action = "") =>
  `<div class="sec-head"><h2>${esc(title)}</h2>${action}</div>`;

export const addBtn = (act, label = "Ajouter", data = "") =>
  `<button type="button" class="btn btn-soft btn-sm" data-act="${act}" ${data}>${I.plus} ${esc(label)}</button>`;
