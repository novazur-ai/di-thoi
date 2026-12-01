// Voix et traduction : Google Cloud Text-to-Speech + Cloud Translation (clé GOOGLE_API_KEY),
// reconnaissance vocale du navigateur (Chrome). Sans clé : voix du téléphone, pas de traduction.
import { GOOGLE_API_KEY } from "./config.js";

export const cloudReady = () => !!GOOGLE_API_KEY;
const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
export const canListen = () => !!SR;

// Voix Chirp 3 HD en priorité, sinon la voix par défaut de la langue
const VOICES = { "vi-VN": ["vi-VN-Chirp3-HD-Aoede", ""], "fr-FR": ["fr-FR-Chirp3-HD-Aoede", ""] };

function b64ToBlob(b64, type) {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type });
}

// Les sons déjà générés sont gardés sur le téléphone (gratuit et hors ligne ensuite)
async function cached(key, make) {
  let cache = null;
  try { cache = await caches.open("dithoi-voice"); const hit = await cache.match(key); if (hit) return hit.blob(); } catch {}
  const blob = await make();
  try { await cache?.put(key, new Response(blob, { headers: { "Content-Type": blob.type } })); } catch {}
  return blob;
}

async function synthesize(text, lang) {
  const key = `https://voice.di-thoi.local/${lang}/${encodeURIComponent(text)}`;
  return cached(key, async () => {
    let lastErr;
    for (const name of VOICES[lang] || [""]) {
      const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${GOOGLE_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: { text }, voice: name ? { languageCode: lang, name } : { languageCode: lang }, audioConfig: { audioEncoding: "MP3" } }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.audioContent) return b64ToBlob(j.audioContent, "audio/mpeg");
      lastErr = new Error(j.error?.message || "Synthèse vocale impossible");
    }
    throw lastErr;
  });
}

let player = null;
export async function speak(text, lang = "vi-VN") {
  if (player) { player.pause(); player = null; }
  if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
  if (cloudReady()) {
    try {
      const blob = await synthesize(text, lang);
      player = new Audio(URL.createObjectURL(blob));
      await player.play();
      return "cloud";
    } catch (e) { console.warn(e); }
  }
  if (typeof speechSynthesis === "undefined") throw new Error("Lecture vocale indisponible sur cet appareil.");
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  const v = speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith(lang.slice(0, 2)));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
  return v ? "device" : "device-approx";
}

export async function translate(text, source, target) {
  const r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${GOOGLE_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q: text, source, target, format: "text" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || "Traduction impossible");
  return j.data.translations[0].translatedText;
}

// Écoute une phrase. Renvoie { promise, stop }.
export function listen(lang, { onInterim } = {}) {
  const rec = new SR();
  rec.lang = lang;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.continuous = false;
  let final = "";
  const promise = new Promise((resolve, reject) => {
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t; else interim += t;
      }
      onInterim?.(final + interim);
    };
    rec.onerror = (e) => reject(new Error(e.error === "not-allowed" ? "Autorisez le micro pour l'app." : e.error === "no-speech" ? "Je n'ai rien entendu." : "Écoute impossible (" + e.error + ")."));
    rec.onend = () => resolve(final.trim());
  });
  rec.start();
  return { promise, stop: () => rec.stop() };
}
