// Carte « Montrer au chauffeur » : l'adresse en grand, en vietnamien, lisible et prononçable.
import { esc, hasGeo, mapsLink, staysOf, stayPatch } from "./utils.js";
import { I } from "./ui.js";
import { grabBtn, extLink } from "./parts.js";
import { overlay } from "./countdown.js";
import { placeInVietnamese } from "./places.js";
import { speak } from "./voice.js";

const ASK_VI = "Làm ơn chở tôi đến địa chỉ này.";

// Ce qu'on montre, selon qu'il s'agit de l'hôtel d'une étape ou du lieu d'une activité
function target(ctx, col, id, sid = "") {
  if (col === "stops") {
    const st = ctx.d.stops.find((s) => s.id === id);
    if (!st) return null;
    const l = staysOf(st), x = l.find((y) => y.sid === sid) || l[0]; // l'hôtel du séjour demandé
    return { col, id, name: x.hotelName || x.name, placeId: x.hotelPlaceId || "", address: x.hotelAddress || "", city: x.name,
      nameVi: x.hotelNameVi, addrVi: x.hotelAddrVi, geo: hasGeo({ lat: x.hotelLat, lng: x.hotelLng }) ? { lat: x.hotelLat, lng: x.hotelLng } : null,
      maps: { mapsUrl: x.hotelMapsUrl, placeId: x.hotelPlaceId, name: `${x.hotelName || ""} ${x.name}` }, save: (v) => stayPatch(ctx.d.stops.find((s) => s.id === id) || st, x.sid, { hotelNameVi: v.name, hotelAddrVi: v.address }) };
  }
  const x = ctx.d.items.find((s) => s.id === id);
  if (!x) return null;
  return { col, id, name: x.place || x.title, placeId: x.placeId || "", address: "", city: "", nameVi: x.nameVi, addrVi: x.addrVi,
    geo: hasGeo(x) ? { lat: x.lat, lng: x.lng } : null, maps: x, save: (v) => ({ nameVi: v.name, addrVi: v.address }) };
}

export const canDrive = (o) => !!(o && (o.hotelPlaceId || o.hotelAddress || o.placeId));

export function openDriver(ctx, col, id, sid = "") {
  const t = target(ctx, col, id, sid);
  if (!t) return;
  const addr = t.addrVi || t.address || t.city;
  const { el } = overlay(`<div class="driver">
      <p class="drv-k">Montrer au chauffeur</p>
      <p class="drv-ask" lang="vi">${esc(ASK_VI)}</p>
      <p class="drv-tr">S'il vous plaît, emmenez-moi à cette adresse.</p>
      <h2 class="drv-name" lang="vi">${esc(t.nameVi || t.name)}</h2>
      <p class="drv-addr" lang="vi">${esc(addr)}</p>
      <p class="drv-status muted small">${t.addrVi || !t.placeId ? "" : "Traduction de l'adresse en vietnamien…"}</p>
      <div class="drv-btns">
        <button type="button" class="btn btn-primary" data-drv-say>${I.play} Écouter</button>
        ${t.geo ? grabBtn(t.geo, "btn btn-soft") : ""}
        ${extLink(mapsLink(t.maps), `${I.map} Maps`, "btn btn-soft")}
      </div>
      <p class="muted small">Astuce : montez la luminosité de l'écran.</p>
    </div>`, "ovl-light");
  el.querySelector("[data-drv-say]").addEventListener("click", () => {
    speak(`${ASK_VI} ${el.querySelector(".drv-name").textContent}. ${el.querySelector(".drv-addr").textContent}`, "vi-VN");
  });
  // Adresse vietnamienne : demandée une fois à Google, puis gardée (lisible hors ligne ensuite)
  if (!t.addrVi && t.placeId) {
    placeInVietnamese(t.placeId).then((v) => {
      if (!v.address) throw new Error("vide");
      el.querySelector(".drv-name").textContent = v.name || t.name;
      el.querySelector(".drv-addr").textContent = v.address;
      el.querySelector(".drv-status").textContent = "";
      ctx.store.update(t.col, t.id, t.save(v));
    }).catch(() => { el.querySelector(".drv-status").textContent = "Adresse en vietnamien indisponible pour l'instant (hors ligne ?)."; });
  }
}

export const driverActions = { driver: (ctx, el) => openDriver(ctx, el.dataset.col, el.dataset.id, el.dataset.stay || "") };
