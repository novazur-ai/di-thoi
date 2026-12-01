// Import des photos : lecture EXIF (date + GPS), compression, rattachement à l'étape
import { toISO, stopForDate, sortStops, hasGeo, haversineKm, uid } from "./utils.js";

const EXIFR = "https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/lite.esm.mjs";
let exifr = null;

async function readExif(file) {
  try {
    if (!exifr) exifr = await import(EXIFR);
    // Valeurs brutes : la date EXIF est l'heure locale de l'appareil au moment de la photo.
    // On la garde telle quelle pour que le jour soit juste, même si on importe depuis la France.
    const t = await exifr.parse(file, { reviveValues: false }).catch(() => null);
    const raw = String(t?.DateTimeOriginal || t?.CreateDate || "");
    const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):?(\d{2})?/);
    return {
      date: m ? `${m[1]}-${m[2]}-${m[3]}` : "",
      takenAt: m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : null, // « heure murale », pour trier
      lat: Number.isFinite(t?.latitude) ? +t.latitude.toFixed(6) : null,
      lng: Number.isFinite(t?.longitude) ? +t.longitude.toFixed(6) : null,
    };
  } catch {
    return { date: "", takenAt: null, lat: null, lng: null };
  }
}

async function resize(bitmap, max, quality) {
  const r = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * r), h = Math.round(bitmap.height * r);
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  cv.getContext("2d").drawImage(bitmap, 0, 0, w, h);
  const blob = await new Promise((res) => cv.toBlob(res, "image/jpeg", quality));
  return { blob, w, h };
}

// Étape la plus probable : d'abord par la date, sinon la plus proche en GPS
export function guessStop(stops, dateISO, lat, lng) {
  const byDate = dateISO ? stopForDate(stops, dateISO) : null;
  if (byDate) return byDate.id;
  if (lat != null) {
    const near = sortStops(stops).filter(hasGeo).map((s) => [haversineKm(s, { lat, lng }), s]).sort((a, b) => a[0] - b[0])[0];
    if (near && near[0] < 80) return near[1].id;
  }
  return "";
}

// Traite et envoie une liste de fichiers. fallbackDate : jour affiché quand la photo n'a pas de date.
// Contexte : stopId = envoi depuis une étape ; forceDate = envoi depuis un jour du planning.
export async function importPhotos(files, { store, fallbackDate, stopId: ctxStop = "", forceDate = "", onProgress }) {
  const list = [...files].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
  let ok = 0, noGps = 0;
  const errors = [];
  for (let i = 0; i < list.length; i++) {
    const f = list[i];
    onProgress?.(i + 1, list.length);
    try {
      const meta = await readExif(f);
      let bitmap;
      try {
        bitmap = await createImageBitmap(f, { imageOrientation: "from-image" });
      } catch {
        throw new Error(/hei[cf]/i.test(f.name + f.type) ? "format HEIC non lu par le navigateur (réglez l'appareil photo en JPEG)" : "image illisible");
      }
      const full = await resize(bitmap, 2048, 0.85);
      const thumb = await resize(bitmap, 800, 0.78);
      bitmap.close?.();
      const id = uid();
      const up1 = await store.upload(`photos/${id}.jpg`, full.blob);
      const up2 = await store.upload(`photos/${id}_t.jpg`, thumb.blob);
      let date = meta.date || fallbackDate || toISO(new Date());
      let stopId;
      if (ctxStop) {
        // Envoyée depuis une étape : elle y reste ; date de la photo si elle tombe pendant l'étape, sinon 1er jour de l'étape
        const st = store.data.stops.find((x) => x.id === ctxStop);
        stopId = ctxStop;
        if (st?.arrive && !(meta.date && meta.date >= st.arrive && meta.date <= (st.depart || st.arrive))) date = st.arrive;
      } else if (forceDate) {
        // Envoyée depuis un jour du planning : rangée ce jour-là, sauf si sa date tombe un autre jour du voyage
        const { startDate: a, endDate: b } = store.data.settings || {};
        date = meta.date && a && b && meta.date >= a && meta.date <= b ? meta.date : forceDate;
        stopId = guessStop(store.data.stops, date, meta.lat, meta.lng);
      } else {
        stopId = guessStop(store.data.stops, date, meta.lat, meta.lng);
      }
      if (meta.lat == null) noGps++;
      store.add("photos", {
        path: up1.path, url: up1.url, thumbPath: up2.path, thumbUrl: up2.url,
        w: full.w, h: full.h, date, takenAt: meta.takenAt, lat: meta.lat, lng: meta.lng,
        stopId, name: f.name,
      });
      ok++;
    } catch (e) {
      errors.push(`${f.name} : ${e.message || e}`);
    }
  }
  if (ok) store.logActivity("photos", `a ajouté ${ok} photo${ok > 1 ? "s" : ""}`);
  return { ok, noGps, errors };
}
