// Fiche hôtel illustrée : il suffit de choisir l'hôtel dans la recherche Google de l'étape.
import { esc, safeUrl } from "./utils.js";
import { I } from "./ui.js";
import { hotelDetails } from "./places.js";

const chip = (ok, label) => ok === true ? `<span class="hc ok">${I.check}${label}</span>` : ok === false ? `<span class="hc no">${I.x}${label}</span>` : "";

function card(h, x) {
  const stars = h.rating != null ? `<span class="ht-rate"><b>★ ${h.rating.toFixed(1).replace(".", ",")}</b>${h.count ? ` · ${h.count.toLocaleString("fr-FR")} avis Google` : ""}</span>` : "";
  const access = [chip(h.access.entrance, "Entrée accessible en fauteuil"), chip(h.access.parking, "Parking accessible"), chip(h.access.restroom, "Toilettes accessibles"), chip(h.access.seating, "Places assises accessibles")].join("");
  const services = [chip(h.breakfast, "Petit-déjeuner"), h.parking ? chip(true, h.parking === "free" ? "Parking gratuit" : "Parking payant") : "", chip(h.dogs, "Animaux acceptés"), chip(h.kids, "Adapté aux enfants"),
    ...(x.hotelTags || "").split(",").map((t) => t.trim()).filter(Boolean).map((t) => `<span class="hc mine">${esc(t)}</span>`)].join("");
  const by = [...new Set(h.photos.map((p) => p.by).filter(Boolean))].slice(0, 3).join(", ");
  return `${h.photos.length ? `<div class="ht-photos n${h.photos.length}">${h.photos.map((p, i) => `<img src="${esc(p.url)}" alt="${i ? "" : "Photo de " + esc(h.name)}" ${i ? 'loading="lazy"' : ""} decoding="async">`).join("")}</div>` : ""}
    <div class="ht-body">
      ${stars}
      ${h.summary ? `<p class="ht-sum">${esc(h.summary)}</p>` : ""}
      ${h.address ? `<p class="ht-addr">${I.pin || ""}${esc(h.address)}</p>` : ""}
      ${services ? `<div class="ht-k">Services</div><div class="ht-chips">${services}</div>` : ""}
      ${access ? `<div class="ht-k">Accessibilité</div><div class="ht-chips">${access}</div>` : ""}
      <div class="row wrap gap-s ht-btns">
        ${h.phone ? `<a class="btn btn-soft btn-sm" href="tel:${esc(h.phone.replace(/[^\d+]/g, ""))}">Appeler</a>` : ""}
        ${safeUrl(h.website) ? `<a class="btn btn-soft btn-sm" href="${esc(h.website)}" target="_blank" rel="noopener">Site de l'hôtel</a>` : ""}
      </div>
      <p class="ht-src">Infos et photos : Google${by ? ` · photos de ${esc(by)}` : ""}</p>
    </div>`;
}

export function fillHotels(ctx) {
  document.querySelectorAll("[data-hotel]:not([data-done])").forEach((el) => {
    el.dataset.done = "1";
    const x = ctx.d.stops.find((s) => s.id === el.dataset.stop) || {};
    if (!navigator.onLine) { el.innerHTML = `<p class="ht-src">Fiche de l'hôtel indisponible hors ligne.</p>`; return; }
    el.classList.add("loading");
    hotelDetails(el.dataset.hotel).then((h) => { el.innerHTML = card(h, x); })
      .catch(() => { el.innerHTML = `<p class="ht-src">Fiche de l'hôtel indisponible pour l'instant.</p>`; })
      .finally(() => el.classList.remove("loading"));
  });
}
