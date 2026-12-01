// Versionnage : version installée, vérification à l'ouverture, mise à jour forcée, historique.
import { esc } from "./utils.js";
import { sectionHead } from "./parts.js";

export const APP = {
  name: "DiThoi",
  version: "0.3.0", // doit TOUJOURS correspondre à version.json au moment de la mise en ligne
  manifestUrl: "https://raw.githubusercontent.com/novazur-ai/di-thoi/main/version.json",
};

// Entrée la plus récente EN PREMIER
export const CHANGELOG = [
  {
    version: "0.3.0", date: "2026-12-02", type: "fonctionnalité",
    changes: [
      "Météo de chaque étape : prévisions à 16 jours, et moyennes des années passées avant",
      "Documents copiés dans le téléphone pour s'ouvrir sans réseau",
      "Photo du jour : chacun choisit sa préférée, mise en avant dans la journée",
      "Lien famille mis à jour automatiquement une fois par jour",
    ],
  },
  {
    version: "0.2.1", date: "2026-12-02", type: "mineur",
    changes: [
      "App plus économe en batterie : plus rien ne tourne quand elle est en arrière-plan",
      "Ouverture un peu plus rapide",
      "Animations réduites si le téléphone le demande (réglage d'accessibilité)",
    ],
  },
  {
    version: "0.2.0", date: "2026-12-01", type: "fonctionnalité",
    changes: [
      "Compte à rebours en carte d'embarquement, avec chiffres qui basculent",
      "Heure de France et du Vietnam côte à côte",
      "Partager un lien depuis Instagram, TikTok ou Google Maps vers « Des idées de génie »",
      "Carte « Montrer au chauffeur » : l'adresse en vietnamien, en grand, avec la voix",
      "Jours de vol : heure de départ conseillée et rappel d'enregistrement en ligne",
    ],
  },
  {
    version: "0.1.0", date: "2026-12-01", type: "fonctionnalité",
    changes: [
      "Première version numérotée (bêta)",
      "Budget simplifié : on note juste qui a payé",
      "Glisser à gauche ou à droite pour changer d'onglet",
      "Petits cœurs quand l'autre est connecté, et historique des ajouts par personne",
      "Recherche de lieux Google dès 3 lettres",
      "Position enregistrée automatiquement pendant le voyage",
      "Fonds de carte au clic sur le logo",
      "Les photos ajoutées depuis une étape sont bien rangées dans cette étape",
    ],
  },
];

async function fetchManifest() {
  const res = await fetch(APP.manifestUrl + "?t=" + Date.now(), { cache: "no-store" });
  if (!res.ok) throw new Error("Manifeste indisponible (" + res.status + ")");
  return res.json();
}

async function applyUpdate(m) {
  if ("serviceWorker" in navigator) {
    for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
  }
  if ("caches" in window) {
    // On garde les documents hors ligne, tout le reste est vidé
    for (const k of await caches.keys()) if (!k.startsWith("dithoi-docs")) await caches.delete(k);
  }
  const target = (m && m.url) || location.href.split(/[?#]/)[0];
  const hash = location.hash || "";
  location.replace(target + (target.includes("?") ? "&" : "?") + "v=" + encodeURIComponent((m && m.version) || Date.now()) + hash);
}

let btn = null;
function showUpdateButton(m) {
  if (btn) { btn.querySelector("span").textContent = `Mettre à jour vers la ${m.version}`; btn._m = m; return; }
  btn = document.createElement("button");
  btn.type = "button";
  btn.className = "btn btn-primary update-fab";
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg><span>Mettre à jour vers la ${esc(m.version)}</span>`;
  btn._m = m;
  btn.addEventListener("click", () => {
    btn.disabled = true;
    btn.querySelector("span").textContent = "Mise à jour…";
    applyUpdate(btn._m);
  });
  document.body.appendChild(btn);
}

export async function checkForUpdate() {
  try {
    const m = await fetchManifest();
    if (m.version && m.version !== APP.version) showUpdateButton(m);
  } catch (e) { /* hors ligne ou dépôt injoignable : on ne bloque pas l'app */ }
}

export async function forceUpdate(onError) {
  try {
    const m = await fetchManifest();
    await applyUpdate(m);
  } catch (e) {
    // Le dépôt est injoignable : on vide quand même les caches et on recharge la page actuelle
    if (onError) onError(e);
    await applyUpdate(null);
  }
}

// Au plus une vérification toutes les 15 min, lancée après le premier affichage
let lastCheck = 0;
function checkThrottled() {
  if (Date.now() - lastCheck < 15 * 60 * 1000) return;
  lastCheck = Date.now();
  checkForUpdate();
}
export function initVersionCheck() {
  (window.requestIdleCallback || ((cb) => setTimeout(cb, 1500)))(checkThrottled);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkThrottled(); });
}

const TYPE_LABEL = { "fonctionnalité": "Fonctionnalité", "mineur": "Correctif", "global": "Version majeure" };

export function versionSectionHtml() {
  const list = CHANGELOG.map((c) => `<li class="cl${c.version === APP.version ? " cur" : ""}">
      <div class="cl-head"><strong>${esc(c.version)}</strong><span class="cl-badge t-${esc(c.type)}">${esc(TYPE_LABEL[c.type] || c.type)}</span><small class="muted">${esc(new Date(c.date + "T12:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }))}</small>${c.version === APP.version ? `<small class="cl-now">installée</small>` : ""}</div>
      <ul>${c.changes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></li>`).join("");
  return `<section class="card">
    ${sectionHead("Application")}
    <div class="row wrap gap-s ver-row"><span class="ver">Version ${esc(APP.version)}</span><button type="button" class="btn btn-soft btn-sm" data-act="forceUpdate">Forcer la mise à jour</button></div>
    <details class="changelog"><summary>Historique des versions</summary><ul class="cl-list">${list}</ul></details>
  </section>`;
}
