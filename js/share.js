// Partager vers Đi Thôi : reçoit un lien envoyé depuis Instagram, TikTok, Google Maps… (appli installée sur Android)
import { parseMapsUrl } from "./utils.js";

const KEYS = ["share_title", "share_text", "share_url"];

// Lit puis efface les paramètres de partage de l'adresse
export function takeShare() {
  const q = new URLSearchParams(location.search);
  if (!KEYS.some((k) => q.get(k))) return null;
  const sh = { title: q.get("share_title") || "", text: q.get("share_text") || "", url: q.get("share_url") || "" };
  KEYS.forEach((k) => q.delete(k));
  history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + "#/avant");
  return sh;
}

// Transforme le partage en idée pré-remplie
export function shareToIdea(sh) {
  const url = sh.url || (sh.text.match(/https?:\/\/\S+/) || [])[0] || "";
  const text = sh.text.replace(url, "").trim();
  const first = text.split("\n").map((l) => l.trim()).find(Boolean) || "";
  const title = (sh.title || first).slice(0, 90);
  const isMaps = /google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(url);
  const pt = isMaps ? parseMapsUrl(url) : null;
  return {
    title,
    note: text && text !== title ? text : "",
    link: isMaps ? "" : url,
    place: isMaps ? title : "", mapsUrl: isMaps ? url : "", lat: pt?.lat ?? null, lng: pt?.lng ?? null,
  };
}
