// Composants d'interface : icônes, toasts, formulaires en fenêtre
import { esc, parseMapsUrl, hasGeo } from "./utils.js";
import { suggest, newSession } from "./places.js";

const sv = (d, extra = "") =>
  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;

export const I = {
  search: sv('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  grip: sv('<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>'),
  plus: sv('<path d="M12 5v14M5 12h14"/>'),
  pin: sv('<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  map: sv('<path d="M9 3L3 6v15l6-3 6 3 6-3V3l-6 3z"/><path d="M9 3v15M15 6v15"/>'),
  check: sv('<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>'),
  cal: sv('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>'),
  wallet: sv('<path d="M20 7H5a2 2 0 0 1 0-4h13v4"/><path d="M3 5v14a2 2 0 0 0 2 2h15V7"/><circle cx="16" cy="14" r="1.5"/>'),
  image: sv('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-9 7"/>'),
  gear: sv('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  back: sv('<path d="M15 18l-6-6 6-6"/>'),
  chev: sv('<path d="M9 18l6-6-6-6"/>'),
  trash: sv('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  edit: sv('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  plane: sv('<path d="M17.8 19.2L16 11l3.5-3.5a2.1 2.1 0 0 0-3-3L13 8 4.8 6.2l-1.3 1.3 6.6 3.9-3.3 3.3-2.3-.4-1 1 3.2 1.8 1.8 3.2 1-1-.4-2.3 3.3-3.3 3.9 6.6z"/>'),
  train: sv('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4"/><circle cx="9" cy="14" r=".5"/><circle cx="15" cy="14" r=".5"/>'),
  car: sv('<path d="M5 17h14v-5l-2-5H7l-2 5z"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>'),
  bus: sv('<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M8 21v-3M16 21v-3"/>'),
  play: sv('<circle cx="12" cy="12" r="9"/><path d="M10 8l6 4-6 4z"/>'),
  dl: sv('<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>'),
  link: sv('<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'),
  file: sv('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>'),
  book: sv('<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>'),
  x: sv('<path d="M18 6L6 18M6 6l12 12"/>'),
  home: sv('<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-6h6v6"/>'),
  video: sv('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3"/>'),
  locate: sv('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  people: sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
  bulb: sv('<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>'),
  clock: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
};

export const KIND_ICON = { vol: I.plane, train: I.train, voiture: I.car, bus: I.bus, grab: I.car, autre: I.pin };

// ---------- Toast ----------
let toastTimer;
export function toast(msg, ms = 2600, action = null) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.setAttribute("role", "status");
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.toggle("has-act", !!action);
  if (action) {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = action.label;
    b.onclick = () => { el.classList.remove("show"); action.fn(); };
    el.appendChild(b);
  }
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}

// ---------- Confirmation ----------
export async function confirmBox(message, okLabel = "Supprimer") {
  const r = await form({ title: message, fields: [], submitLabel: okLabel, danger: true });
  return !!r;
}

// ---------- Formulaire générique dans une fenêtre ----------
// fields: [{name,label,type,value,options,required,placeholder,showIf:{field,eq},searchFrom,help}]
export function form({ title, intro = "", fields = [], submitLabel = "Enregistrer", deleteLabel = "", danger = false }) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "dlg";
    dlg.innerHTML = `
      <form method="dialog" class="dlg-form" novalidate>
        <div class="dlg-head"><h2>${esc(title)}</h2>
          <button type="button" class="icon-btn" data-x aria-label="Fermer">${I.x}</button></div>
        ${intro ? `<p class="muted">${esc(intro)}</p>` : ""}
        <div class="dlg-body">${fields.map(fieldHtml).join("")}</div>
        <p class="dlg-err" role="alert"></p>
        <div class="dlg-actions">
          ${deleteLabel ? `<button type="button" class="btn btn-ghost danger" data-del>${esc(deleteLabel)}</button>` : "<span></span>"}
          <button type="submit" class="btn ${danger ? "btn-danger" : "btn-primary"}">${esc(submitLabel)}</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    const f = dlg.querySelector("form");

    const done = (val) => { dlg.close(); dlg.remove(); resolve(val); };
    dlg.querySelector("[data-x]").onclick = () => done(null);
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); done(null); });
    const del = dlg.querySelector("[data-del]");
    if (del) del.onclick = () => done({ __delete: true });

    // Champs conditionnels
    const refresh = () => {
      fields.forEach((fd) => {
        if (!fd.showIf) return;
        const src = f.elements[fd.showIf.field];
        const row = f.querySelector(`[data-row="${fd.name}"]`);
        if (row && src) row.hidden = src.value !== fd.showIf.eq;
      });
    };
    f.addEventListener("change", refresh);
    refresh();

    // Champs « lieu »
    fields.filter((fd) => fd.type === "place").forEach((fd) => setupPlace(f, fd));

    f.onsubmit = (e) => {
      e.preventDefault();
      const out = {};
      for (const fd of fields) {
        const row = f.querySelector(`[data-row="${fd.name}"]`);
        if (row && row.hidden) continue;
        if (fd.type === "place") {
          const q = f.elements[fd.name + "_q"].value.trim();
          if (fd.required && !q) {
            f.querySelector(".dlg-err").textContent = `« ${fd.label} » est obligatoire.`;
            f.elements[fd.name + "_q"].focus();
            return;
          }
          const num = (k) => (f.elements[fd.name + k].value === "" ? null : +f.elements[fd.name + k].value);
          out[fd.name] = { name: q, lat: num("_lat"), lng: num("_lng"), mapsUrl: f.elements[fd.name + "_url"].value, placeId: f.elements[fd.name + "_pid"].value, address: f.elements[fd.name + "_addr"].value };
          continue;
        }
        const el = f.elements[fd.name];
        if (!el) continue;
        let v = fd.type === "checkbox" ? el.checked : el.value.trim();
        if (fd.type === "number") v = v === "" ? null : +String(v).replace(",", ".");
        if (fd.required && (v === "" || v === null)) {
          f.querySelector(".dlg-err").textContent = `« ${fd.label} » est obligatoire.`;
          el.focus();
          return;
        }
        out[fd.name] = v;
      }
      done(out);
    };
    dlg.showModal();
    const first = f.querySelector(".dlg-body input:not([type=hidden]), .dlg-body select, .dlg-body textarea");
    if (first && !matchMedia("(pointer:coarse)").matches) first.focus();
  });
}

function fieldHtml(fd) {
  const id = "f_" + fd.name;
  const v = fd.value ?? "";
  const req = fd.required ? " *" : "";
  const help = fd.help ? `<small class="muted">${esc(fd.help)}</small>` : "";
  let input;
  switch (fd.type) {
    case "textarea":
      input = `<textarea id="${id}" name="${fd.name}" rows="3" placeholder="${esc(fd.placeholder || "")}">${esc(v)}</textarea>`;
      break;
    case "select":
      input = `<select id="${id}" name="${fd.name}">${fd.options
        .map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? "selected" : ""}>${esc(o.label)}</option>`)
        .join("")}</select>`;
      break;
    case "checkbox":
      return `<label class="check-row" data-row="${fd.name}"><input type="checkbox" name="${fd.name}" ${v ? "checked" : ""}><span>${esc(fd.label)}</span></label>`;
    case "place": {
      const p = v || {};
      return `<div class="field place" data-row="${fd.name}">
        <label for="${id}_q">${esc(fd.label || "Lieu")}${req}</label>
        <div class="ac">
          <input id="${id}_q" name="${fd.name}_q" type="text" value="${esc(p.name || "")}" placeholder="${esc(fd.placeholder || "Rechercher un lieu (3 lettres min.)")}"
            autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}_list">
          <ul class="ac-list" id="${id}_list" role="listbox" hidden></ul>
        </div>
        <input type="hidden" name="${fd.name}_lat" value="${hasGeo(p) ? p.lat : ""}">
        <input type="hidden" name="${fd.name}_lng" value="${hasGeo(p) ? p.lng : ""}">
        <input type="hidden" name="${fd.name}_url" value="${esc(p.mapsUrl || "")}">
        <input type="hidden" name="${fd.name}_pid" value="${esc(p.placeId || "")}">
        <input type="hidden" name="${fd.name}_addr" value="${esc(p.address || "")}">
        <small class="place-status"></small>
      </div>`;
    }
    default:
      input = `<input id="${id}" name="${fd.name}" type="${fd.type || "text"}" value="${esc(v)}" placeholder="${esc(fd.placeholder || "")}" ${
        fd.type === "number" ? 'inputmode="decimal" step="any"' : ""}>`;
  }
  return `<div class="field" data-row="${fd.name}"><label for="${id}">${esc(fd.label)}${req}</label>${input}${help}</div>`;
}

function setupPlace(f, fd) {
  const row = f.querySelector(`[data-row="${fd.name}"]`);
  const q = f.elements[fd.name + "_q"], list = row.querySelector(".ac-list"), status = row.querySelector(".place-status");
  const H = (k) => f.elements[fd.name + k];
  let timer = null, session = null, items = [], seq = 0;
  const showStatus = () => {
    status.textContent = H("_lat").value ? "Lieu placé sur la carte" : q.value.trim() ? "Choisissez un lieu dans la liste" : "";
    status.classList.toggle("ok", !!H("_lat").value);
  };
  const set = (p) => {
    H("_lat").value = p?.lat ?? ""; H("_lng").value = p?.lng ?? "";
    H("_url").value = p?.mapsUrl || ""; H("_pid").value = p?.placeId || ""; H("_addr").value = p?.address || "";
    showStatus();
  };
  const close = () => { list.hidden = true; list.innerHTML = ""; q.setAttribute("aria-expanded", "false"); };
  showStatus();

  q.addEventListener("focus", async () => { session ||= await newSession(); });
  q.addEventListener("input", () => {
    const v = q.value.trim();
    set(null);
    // Lien Google Maps collé : on garde le lien et la position s'il la contient
    if (/^https?:\/\//.test(v)) {
      const pt = parseMapsUrl(v);
      H("_url").value = v;
      if (pt) { H("_lat").value = pt.lat; H("_lng").value = pt.lng; }
      close(); showStatus();
      return;
    }
    clearTimeout(timer);
    if (v.length < 3) return close();
    timer = setTimeout(async () => {
      const my = ++seq;
      try { items = await suggest(v, session); } catch { items = []; }
      if (my !== seq) return;
      list.innerHTML = items.length
        ? items.map((it, i) => `<li role="option" data-i="${i}"><strong>${esc(it.main)}</strong>${it.secondary ? `<small>${esc(it.secondary)}</small>` : ""}</li>`).join("")
        : `<li class="none">Aucun lieu trouvé</li>`;
      list.hidden = false;
      q.setAttribute("aria-expanded", "true");
    }, 280);
  });
  list.addEventListener("click", async (e) => {
    const li = e.target.closest("[data-i]");
    if (!li) return;
    const it = items[+li.dataset.i];
    close();
    q.value = it.main;
    status.textContent = "…";
    try { set(await it.resolve()); session = await newSession(); }
    catch { status.textContent = "Position introuvable, réessayez."; }
  });
  q.addEventListener("keydown", (e) => { if (e.key === "Escape" && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); } });
}

// ---------- Visionneuse photo ----------
export function lightbox(html) {
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.innerHTML = `<button type="button" class="icon-btn lb-close" aria-label="Fermer">${I.x}</button>${html}`;
  document.body.appendChild(dlg);
  const close = () => { dlg.close(); dlg.remove(); };
  dlg.querySelector(".lb-close").onclick = close;
  dlg.addEventListener("cancel", close);
  dlg.showModal();
  return { dlg, close };
}
