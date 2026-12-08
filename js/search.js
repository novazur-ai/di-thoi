// Recherche globale : activités, étapes, idées, trajets, documents, dépenses, liens, listes.
import { esc, fmtShort } from "./utils.js";
import { I } from "./ui.js";
import { overlay } from "./countdown.js";
import { setSheet } from "./sheet.js";

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const text = (x) => Object.values(x).filter((v) => typeof v === "string" && !/^https?:/.test(v)).join(" ");

const GROUPS = [
  { col: "items", label: "Activités", title: (x) => x.title, sub: (x) => [x.date && fmtShort(x.date), x.place].filter(Boolean).join(" · "), href: (x) => `#/programme/${x.date || ""}` },
  { col: "stops", label: "Étapes", title: (x) => x.name, sub: (x) => (Array.isArray(x.stays) && x.stays.length > 1 ? x.stays.map((y) => y.hotelName).filter(Boolean).join(" · ") : x.hotelName) || "", href: () => "#/carte", stop: true },
  { col: "ideas", label: "Idées", title: (x) => x.title, sub: (x) => x.place || "", href: () => "#/avant" },
  { col: "transports", label: "Trajets", title: (x) => `${x.from || "?"} → ${x.to || "?"}`, sub: (x) => [x.date && fmtShort(x.date), x.time, x.ref].filter(Boolean).join(" · "), href: (x) => (x.date ? `#/programme/${x.date}` : "#/avant") },
  { col: "docs", label: "Documents", title: (x) => x.name, sub: () => "", href: () => "#/avant" },
  { col: "tasks", label: "Listes", title: (x) => x.title || x.label || "", sub: (x) => (x.done ? "Fait" : "À faire"), href: () => "#/avant" },
  { col: "expenses", label: "Dépenses", title: (x) => x.label, sub: (x) => (x.date ? fmtShort(x.date) : ""), href: () => "#/budget" },
  { col: "links", label: "Liens et infos", title: (x) => x.title, sub: () => "", href: () => "#/bible" },
];

function results(ctx, q) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length || words.join("").length < 2) return `<p class="muted sr-hint">Tapez au moins 2 lettres : un lieu, une activité, un vol, un document…</p>`;
  let total = 0;
  const html = GROUPS.map((g) => {
    const hits = (ctx.d[g.col] || []).filter((x) => { const t = norm(text(x)); return words.every((w) => t.includes(w)); }).slice(0, 8);
    if (!hits.length) return "";
    total += hits.length;
    return `<h3 class="sr-g">${g.label}</h3>${hits.map((x) => `<a class="sr-r" href="${esc(g.href(x))}" ${g.stop ? `data-stop="${esc(x.id)}"` : ""}>
      <span class="grow"><strong>${esc(g.title(x) || "Sans titre")}</strong>${g.sub(x) ? `<small>${esc(g.sub(x))}</small>` : ""}</span>${I.chev}</a>`).join("")}`;
  }).join("");
  return total ? html : `<p class="muted sr-hint">Rien trouvé pour « ${esc(q)} ».</p>`;
}

export function openSearch(ctx) {
  const { el, close } = overlay(`<div class="sr">
      <label class="sr-box">${I.search}<input type="search" id="srInput" placeholder="Hội An, vol, visa…" autocomplete="off" enterkeyhint="search" aria-label="Rechercher dans le voyage"></label>
      <div id="srOut" aria-live="polite">${results(ctx, "")}</div></div>`, "ovl-light ovl-search");
  const input = el.querySelector("#srInput"), out = el.querySelector("#srOut");
  let h;
  input.addEventListener("input", () => { clearTimeout(h); h = setTimeout(() => (out.innerHTML = results(ctx, input.value)), 120); });
  out.addEventListener("click", (e) => {
    const a = e.target.closest("a.sr-r");
    if (!a) return;
    if (a.dataset.stop) { ctx.ui.stopId = a.dataset.stop; setTimeout(() => { ctx.render(); setSheet(ctx, "half"); }, 60); }
    setTimeout(close, 0); // même page : la fenêtre ne se fermerait pas toute seule
  });
  setTimeout(() => input.focus(), 50);
}

export const searchActions = { search: (ctx) => openSearch(ctx) };
