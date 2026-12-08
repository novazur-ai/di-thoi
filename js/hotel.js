// Fiche hôtel illustrée : il suffit de choisir l'hôtel dans la recherche Google de l'étape.
import { esc, safeUrl, staysOf } from "./utils.js";
import { I } from "./ui.js";
import { hotelDetails } from "./places.js";
import { overlay } from "./countdown.js";

// Photos en grand : toucher une photo, puis glisser ou utiliser les flèches
function openViewer(h, start) {
  let i = start;
  const { el } = overlay(`<div class="pv"><img class="pv-img" alt="">
      <button type="button" class="pv-a prev" aria-label="Photo précédente">${I.back}</button>
      <button type="button" class="pv-a next" aria-label="Photo suivante">${I.chev}</button>
      <p class="pv-cap"></p></div>`, "ovl-dark ovl-photo");
  const img = el.querySelector(".pv-img"), cap = el.querySelector(".pv-cap");
  const show = (n) => {
    i = (n + h.photos.length) % h.photos.length;
    img.src = h.photos[i].url; img.alt = `Photo ${i + 1} de ${h.name}`;
    cap.textContent = `${i + 1} / ${h.photos.length}${h.photos[i].by ? " · photo de " + h.photos[i].by : ""} · Google`;
  };
  el.querySelector(".prev").onclick = () => show(i - 1);
  el.querySelector(".next").onclick = () => show(i + 1);
  if (h.photos.length < 2) el.querySelectorAll(".pv-a").forEach((b) => (b.hidden = true));
  let x0 = null;
  el.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  el.addEventListener("touchend", (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); }, { passive: true });
  const onKey = (e) => { if (e.key === "ArrowLeft") show(i - 1); if (e.key === "ArrowRight") show(i + 1); };
  addEventListener("keydown", onKey);
  new MutationObserver((_, mo) => { if (!el.isConnected) { removeEventListener("keydown", onKey); mo.disconnect(); } }).observe(document.body, { childList: true });
  show(start);
}

function card(h, x) {
  const stars = h.rating != null ? `<span class="ht-rate"><b>★ ${h.rating.toFixed(1).replace(".", ",")}</b>${h.count ? ` · ${h.count.toLocaleString("fr-FR")} avis Google` : ""}</span>` : "";
  // Petit-déjeuner : oui ou non, réglé à la main dans le formulaire de l'étape
  const bf = x.hotelBreakfast === true ? `<span class="hc ok">${I.check}Petit-déjeuner inclus</span>` : x.hotelBreakfast === false ? `<span class="hc no">Sans petit-déjeuner</span>` : "";
  const by = [...new Set(h.photos.map((p) => p.by).filter(Boolean))].slice(0, 3).join(", ");
  return `${h.photos.length ? `<div class="ht-photos n${h.photos.length}">${h.photos.map((p, i) => `<button type="button" class="ht-ph" data-ph="${i}" aria-label="Agrandir la photo ${i + 1}"><img src="${esc(p.url)}" alt="${i ? "" : "Photo de " + esc(h.name)}" ${i ? 'loading="lazy"' : ""} decoding="async"></button>`).join("")}</div>` : ""}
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
    const st = ctx.d.stops.find((s) => s.id === el.dataset.stop), l = st ? staysOf(st) : [{}];
    const x = l.find((y) => y.sid === (el.dataset.stay || "")) || l[0];
    if (!navigator.onLine) { el.innerHTML = `<p class="ht-src">Fiche de l'hôtel indisponible hors ligne.</p>`; return; }
    el.classList.add("loading");
    hotelDetails(el.dataset.hotel).then((h) => {
      el.innerHTML = card(h, x);
      el.onclick = (e) => { const b = e.target.closest("[data-ph]"); if (b) openViewer(h, +b.dataset.ph); };
    })
      .catch(() => { el.innerHTML = `<p class="ht-src">Fiche de l'hôtel indisponible pour l'instant.</p>`; })
      .finally(() => el.classList.remove("loading"));
  });
}
