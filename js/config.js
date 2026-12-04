// ============================================================
//  Đi Thôi ! — configuration
//  C'est le SEUL fichier à modifier pour brancher votre Firebase.
//  Tant que apiKey est vide, l'app tourne en « mode démo »
//  (données d'exemple stockées uniquement dans ce navigateur).
// ============================================================

// 1) Collez ici l'objet donné par la console Firebase
//    (Paramètres du projet > Vos applications > Application Web > Configuration)
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCxvvJKvqYZR7pl2vI3RhP2RXw_U9-Dja0",
  authDomain: "di-thoi-9ca99.firebaseapp.com",
  projectId: "di-thoi-9ca99",
  storageBucket: "di-thoi-9ca99.firebasestorage.app",
  messagingSenderId: "65137474678",
  appId: "1:65137474678:web:6000ab5815e0851f20f357",
};

// 2) Les deux voyageurs. Le dépôt GitHub étant public, les adresses Gmail
//    ne sont PAS écrites ici : seule leur empreinte SHA-256 l'est
//    (adresse en minuscules). La vraie barrière reste les règles Firebase,
//    qui contiennent les adresses en clair et ne sont pas dans ce dépôt.
export const TRAVELERS = [
  { id: "theo", name: "Théo", emailSha256: "56fe8e038aca3213ed1f6e8df592565cc9e3c6f28c3b38d72976e18f3f3b9b15", color: "#0B6E5F" },
  { id: "alessia", name: "Alessia", emailSha256: "078d8be2377e765bed7dcab2d22c93ccd09928c4d50db55bfc6cb42d1cc55101", color: "#EA580C" },
];

// 3) Fonds de carte
//    - Stadia Maps (aquarelle Stamen + plan) : authentification par domaine,
//      aucune clé ici (domaine novazur-ai.github.io déclaré sur stadiamaps.com).
//    - MapTiler (satellite) : clé publique, formule gratuite non commerciale.
export const MAPTILER_KEY = "DoXu5MCFFfR7DxVQcdUJ";
// 4) Clé Google Cloud pour la voix vietnamienne et le traducteur
//    (API « Cloud Translation » + « Cloud Text-to-Speech », clé limitée au site
//    https://novazur-ai.github.io/* et à ces deux API). Vide = voix du téléphone.
export const GOOGLE_API_KEY = "AIzaSyBYJMUwGJsW5f5yJq1V9cnfdd__KEQSxj8";

// Niveau de zoom à partir duquel le mode « Auto » passe en satellite
export const SATELLITE_FROM_ZOOM = 10;

// Identifiant du voyage dans la base (inutile de le changer)
export const TRIP_ID = "vietnam-2027";

// Fuseaux horaires affichés
export const TZ_HOME = "Europe/Paris";
export const TZ_TRIP = "Asia/Ho_Chi_Minh";

// Versions des bibliothèques chargées depuis les CDN (testées avec ces versions)
export const FIREBASE_VERSION = "13.2.0";

// Notifications : clé publique « Web Push » (Firebase → Paramètres du projet → Cloud Messaging → Certificats Web Push)
export const FCM_VAPID_KEY = "";

// Invités en lecture seule : ils voient tout mais ne peuvent rien modifier (et ne comptent pas comme voyageurs)
export const GUESTS = [
  { id: "johann", name: "Johann", emailSha256: "b66add3892434b94042c40007accc862157a68dec30af3cb9a719de10a371d7e", color: "#6366F1", readOnly: true },
];
export const PEOPLE = [...TRAVELERS, ...GUESTS];
