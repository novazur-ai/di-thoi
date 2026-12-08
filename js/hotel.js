// Fiche hôtel illustrée : il suffit de choisir l'hôtel dans la recherche Google de l'étape.
import { esc, safeUrl } from "./utils.js";
import { I } from "./ui.js";
import { hotelDetails } from "./places.js";

function card(h, x) {
  const stars = h.rating != null ? `<span class="ht-rate"><b>★ ${h.rating.toFixed(1).replace(".", ",")}</b>${h.count ? ` · ${h.count.toLocaleString("fr-FR")} avis Google` : ""}</span>` : "";
  // Petit-déjeuner : oui ou non, réglé à la main dans le formulaire de l'étape
  const bf = x.hotelBreakfast === true ? `<span class="hc ok">${I.check}Petit-déjeuner inclus</span>` : x.hotelBreakfast === false ? `<span class="hc no">Sans petit-déjeuner</span>` : "";
  const by = [...new Set(h.photos.map((p) => p.by).filter(Boolean))].slice(0, 3).join(", ");
  return `${h.photos.length ? `<div class="ht-photos n${h.photos.length}">${h.photos.map((p, i) => `<img src="${esc(p.url)}" alt="${i ? "" : "Photo de " + esc(h.name)}" ${i ? 'loading="lazy"' : ""} decoding="async">`).join("")}</div>` : ""}
    <div class="ht-body">
      ${stars}
      ${h.summary ? `<p class="ht-sum">${esc(h.summary)}</p>` : ""}
      ${h.address ? `<p class="ht-addr">${I.pin || ""}${esc(h.address)}</p>` : ""}
      ${bf ? `<div class="ht-chips">${bf}</div>` : ""}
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
