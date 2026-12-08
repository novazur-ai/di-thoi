// Versionnage : version installée, vérification à l'ouverture, mise à jour forcée, historique.
import { esc } from "./utils.js";
import { sectionHead } from "./parts.js";

export const APP = {
  name: "DiThoi",
  version: "0.14.1", // doit TOUJOURS correspondre à version.json au moment de la mise en ligne
  // Même adresse que l'app : le manifeste et les fichiers sont publiés ensemble par GitHub Pages
  manifestUrl: new URL("../version.json", import.meta.url).href,
};

// Entrée la plus récente EN PREMIER
export const CHANGELOG = [
  {
    version: "0.14.1", date: "2026-12-08", type: "mineur",
    changes: ["Planning : un bouton rond flottant pour ajouter une activité, et des créneaux vides plus discrets (pointillés avec un petit +)"],
  },
  {
    version: "0.14.0", date: "2026-12-08", type: "fonctionnalité",
    changes: [
      "Plusieurs hôtels sur une même étape : « Autre hôtel sur cette étape » répartit les nuits, chaque hôtel a sa fiche, ses dates et son crayon",
      "Page Hôtels : une étape découpée est comparée séjour par séjour, avec ses propres dates et son hôtel réservé",
      "« Hôtel ce soir » et « Montrer au chauffeur » suivent l'hôtel de la nuit",
    ],
  },
  {
    version: "0.13.3", date: "2026-12-08", type: "mineur",
    changes: ["Itinéraire : le titre du panneau d'une étape affiche sur une ligne l'étape précédente, le nom avec ses dates et ses nuits, et l'étape suivante"],
  },
  {
    version: "0.13.2", date: "2026-12-08", type: "mineur",
    changes: ["Itinéraire : en-tête d'étape allégé, avec l'étape précédente, le nombre de nuits sur place et l'étape suivante sur une seule ligne ; Google Maps et Modifier deviennent deux boutons ronds en haut"],
  },
  {
    version: "0.13.1", date: "2026-12-08", type: "mineur",
    changes: ["« Payé par » : nouveau choix « Compte commun », pour une dépense et pour une réservation d'hôtel"],
  },
  {
    version: "0.13.0", date: "2026-12-08", type: "fonctionnalité",
    changes: [
      "Nouvelle page « Hôtels » (dans le Menu) : comparez Booking et Agoda étape par étape, à deux et en direct",
      "Score sur 100, classement, barres de prix avec le trait du budget, hôtel retenu puis réservé",
      "Un hôtel marqué réservé peut être reporté dans l'étape et dans le budget sans ressaisie",
    ],
  },
  {
    version: "0.12.2", date: "2026-12-08", type: "mineur",
    changes: ["Fiche hôtel : touchez une photo pour l'afficher en grand, puis glissez pour voir les suivantes"],
  },
  {
    version: "0.12.1", date: "2026-12-08", type: "mineur",
    changes: ["Fiche hôtel : sections Services et Accessibilité retirées ; à la place, « Petit-déjeuner inclus » oui ou non, à cocher quand on saisit l'hôtel"],
  },
  {
    version: "0.12.0", date: "2026-12-08", type: "fonctionnalité",
    changes: ["Fiche hôtel illustrée : choisissez l'hôtel dans la recherche et l'étape affiche ses photos, sa note, son adresse, ses services et son accessibilité"],
  },
  {
    version: "0.11.0", date: "2026-12-08", type: "fonctionnalité",
    changes: ["Itinéraire : dans une étape ouverte, passez à la précédente ou à la suivante avec les flèches ou en glissant"],
  },
  {
    version: "0.10.0", date: "2026-12-07", type: "fonctionnalité",
    changes: ["Envois de Claude : les ajouts au voyage (vols, étapes, hôtels) arrivent chiffrés dans l'app, qui vous demande votre accord avant de les ajouter"],
  },
  {
    version: "0.9.0", date: "2026-12-07", type: "fonctionnalité",
    changes: [
      "Importer un fichier d'ajout : complète le voyage (vols, infos) sans rien supprimer",
      "Bible : un numéro de téléphone dans « Nos liens et infos » affiche un bouton Appeler",
      "Trajets : case « Correspondance » pour ne pas recevoir de conseil de départ sur une escale",
    ],
  },
  {
    version: "0.8.0", date: "2026-12-07", type: "fonctionnalité",
    changes: [
      "Bandeau « Hors ligne » avec le nombre d'ajouts en attente d'envoi",
      "Recherche globale : la loupe en haut retrouve une activité, un lieu, un vol, un document…",
      "Déplacer une activité en la tirant par sa poignée, vers un autre moment ou un autre jour",
      "Sauvegardes : copie automatique chaque semaine, restauration depuis le Menu ou un fichier",
      "Version ordinateur : barre latérale, carte toujours visible, pages à droite",
      "Guide de démarrage en 3 écrans, écrans vides plus accueillants, messages d'erreur plus clairs",
    ],
  },
  {
    version: "0.7.0", date: "2026-12-07", type: "fonctionnalité",
    changes: [
      "Bouton « Annuler » pendant 5 secondes après une suppression",
      "Raccourcis sur l'icône de l'app : Aujourd'hui et Montrer au chauffeur",
      "Ouverture plus rapide : seule la page d'accueil est chargée au lancement, le reste arrive en arrière-plan",
      "La carte et la police font maintenant partie de l'app (plus de dépendance à des serveurs externes)",
      "Les petites animations s'arrêtent après 3 passages pour économiser la batterie",
    ],
  },
  {
    version: "0.6.0", date: "2026-12-04", type: "fonctionnalité",
    changes: ["Accès invité en lecture seule : Johann peut tout consulter, sans rien pouvoir modifier"],
  },
  {
    version: "0.5.2", date: "2026-12-02", type: "mineur",
    changes: ["Livre PDF : nouvelle police Bricolage Grotesque, plus graphique"],
  },
  {
    version: "0.5.1", date: "2026-12-02", type: "mineur",
    changes: ["Livre PDF : nouvelle couverture pleine page avec la photo des rizières"],
  },
  {
    version: "0.5.0", date: "2026-12-02", type: "fonctionnalité",
    changes: [
      "Vietnam Wrapped : le voyage en stories animées, avec une image à partager",
      "Livre de voyage PDF : couverture, carte, un chapitre par étape, photos du jour en grand",
    ],
  },
  {
    version: "0.4.0", date: "2026-12-02", type: "fonctionnalité",
    changes: [
      "Résumé du soir : une image de la journée (km, photos, activités, dépenses) à envoyer à la famille",
      "Notifications : ajouts de l'autre, vols, photo du jour, résumé du soir (chacun choisit les siennes)",
    ],
  },
  {
    version: "0.3.2", date: "2026-12-02", type: "mineur",
    changes: ["Correctif : le glissement entre les onglets ne fait plus sauter l'écran (surtout Carte ⇄ Bible)"],
  },
  {
    version: "0.3.1", date: "2026-12-02", type: "mineur",
    changes: ["Correctif : le bouton de mise à jour ne tourne plus en boucle, la nouvelle version s'installe bien"],
  },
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
  // Anti-boucle : on note la version visée ; si après rechargement elle n'est toujours pas là, on n'insiste pas
  try { sessionStorage.setItem("dithoi-upd", (m && m.version) || ""); } catch {}
  // L'app est faite de plusieurs fichiers : on force le téléchargement de chacun, sinon le téléphone
  // peut resservir l'ancienne copie gardée en mémoire (jusqu'à 10 min sur GitHub Pages)
  const files = new Set([location.href.split(/[?#]/)[0], new URL("../version.json", import.meta.url).href]);
  for (const e of performance.getEntriesByType("resource")) {
    const u = e.name.split(/[?#]/)[0];
    if (u.startsWith(location.origin) && /\.(js|css|html|webmanifest|json)$/.test(u)) files.add(u);
  }
  await Promise.all([...files].map((u) => fetch(u, { cache: "reload" }).catch(() => {})));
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
    if (!m.version || m.version === APP.version) { try { sessionStorage.removeItem("dithoi-upd"); } catch {} return; }
    let tried = ""; try { tried = sessionStorage.getItem("dithoi-upd") || ""; } catch {}
    if (tried === m.version) return; // déjà tenté pendant cette session : publication pas encore terminée
    showUpdateButton(m);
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
