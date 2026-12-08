// Recherche de lieux Google (Places API New, via Maps JavaScript API) avec repli OpenStreetMap.
import { GOOGLE_API_KEY } from "./config.js";

let loading = null;
function loadPlaces() {
  if (!GOOGLE_API_KEY) return Promise.reject(new Error("Pas de clé Google"));
  loading ||= new Promise((resolve, reject) => {
    window.__dithoiMaps = () => resolve();
    const s = document.createElement("script");
    s.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_API_KEY}&v=weekly&loading=async&language=fr&region=VN&callback=__dithoiMaps`;
    s.async = true;
    s.onerror = () => { loading = null; reject(new Error("Google Maps indisponible")); };
    document.head.appendChild(s);
  }).then(() => google.maps.importLibrary("places"));
  return loading;
}

let googleOk = true;
export async function newSession() {
  try { const lib = await loadPlaces(); return new lib.AutocompleteSessionToken(); } catch { return null; }
}

// Renvoie [{ main, secondary, resolve() → { name, lat, lng, mapsUrl, placeId, address } }]
export async function suggest(input, session) {
  if (googleOk && GOOGLE_API_KEY) {
    try {
      const lib = await loadPlaces();
      const { suggestions } = await lib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input, sessionToken: session || undefined, language: "fr", includedRegionCodes: ["vn"],
      });
      return suggestions.filter((x) => x.placePrediction).slice(0, 6).map(({ placePrediction: p }) => {
        const main = p.mainText?.toString() || p.text.toString();
        return {
          main, secondary: p.secondaryText?.toString() || "", source: "google",
          resolve: async () => {
            const place = p.toPlace();
            await place.fetchFields({ fields: ["location", "formattedAddress"] });
            return {
              name: main, lat: +place.location.lat().toFixed(6), lng: +place.location.lng().toFixed(6),
              address: place.formattedAddress || "", placeId: p.placeId,
              mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(main)}&query_place_id=${p.placeId}`,
            };
          },
        };
      });
    } catch (e) {
      console.warn("Recherche Google indisponible, repli OpenStreetMap :", e);
      googleOk = false;
    }
  }
  return osm(input);
}

async function osm(q) {
  const u = new URL("https://nominatim.openstreetmap.org/search");
  u.search = new URLSearchParams({ format: "jsonv2", limit: "6", "accept-language": "fr", countrycodes: "vn", q });
  const list = await (await fetch(u)).json();
  return list.map((r) => {
    const [main, ...rest] = String(r.display_name).split(", ");
    return {
      main, secondary: rest.slice(0, 3).join(", "), source: "osm",
      resolve: async () => ({ name: main, lat: +(+r.lat).toFixed(6), lng: +(+r.lon).toFixed(6), address: r.display_name, placeId: "", mapsUrl: "" }),
    };
  });
}

// Premier résultat d'une recherche (pour placer une étape saisie sans choisir dans la liste)
export async function firstPlace(q) {
  const list = await suggest(q, null);
  return list[0] ? list[0].resolve() : null;
}

// Nom et adresse d'un lieu Google en vietnamien (pour la carte « Montrer au chauffeur »)
export async function placeInVietnamese(placeId) {
  const lib = await loadPlaces();
  const place = new lib.Place({ id: placeId, requestedLanguage: "vi" });
  await place.fetchFields({ fields: ["displayName", "formattedAddress"] });
  return { name: place.displayName || "", address: place.formattedAddress || "" };
}

// Fiche d'un hôtel : photos, note, contact, accessibilité, services connus de Google.
// Gardée en mémoire le temps de la session (les conditions de Google interdisent de stocker ces données).
const FULL = ["displayName", "formattedAddress", "photos", "rating", "userRatingCount", "websiteURI", "internationalPhoneNumber",
  "accessibilityOptions", "editorialSummary", "parkingOptions", "servesBreakfast", "allowsDogs", "isGoodForChildren"];
const SAFE = ["displayName", "formattedAddress", "photos", "rating", "userRatingCount", "websiteURI", "internationalPhoneNumber", "accessibilityOptions"];
const hotelCache = new Map();
export function hotelDetails(placeId) {
  if (!hotelCache.has(placeId)) hotelCache.set(placeId, (async () => {
    const lib = await loadPlaces();
    let p = new lib.Place({ id: placeId, requestedLanguage: "fr" });
    try { await p.fetchFields({ fields: FULL }); }
    catch { p = new lib.Place({ id: placeId, requestedLanguage: "fr" }); await p.fetchFields({ fields: SAFE }); } // champ refusé : on se limite au socle
    const a = p.accessibilityOptions || {}, k = p.parkingOptions || {};
    return {
      name: p.displayName || "", address: p.formattedAddress || "", rating: p.rating ?? null, count: p.userRatingCount ?? null,
      website: p.websiteURI || "", phone: p.internationalPhoneNumber || "", summary: p.editorialSummary || "",
      photos: (p.photos || []).slice(0, 4).map((ph) => ({ url: ph.getURI({ maxWidth: 900, maxHeight: 700 }), by: ph.authorAttributions?.[0]?.displayName || "" })),
      access: { entrance: a.hasWheelchairAccessibleEntrance, parking: a.hasWheelchairAccessibleParking, restroom: a.hasWheelchairAccessibleRestroom, seating: a.hasWheelchairAccessibleSeating },
      parking: Object.entries(k).some(([n, v]) => v && /Free/i.test(n)) ? "free" : Object.values(k).some(Boolean) ? "paid" : null,
      breakfast: p.servesBreakfast, dogs: p.allowsDogs, kids: p.isGoodForChildren,
    };
  })().catch((e) => { hotelCache.delete(placeId); throw e; }));
  return hotelCache.get(placeId);
}
