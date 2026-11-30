// ============================================================
//  Đi Thôi ! — configuration
//  C'est le SEUL fichier à modifier pour brancher votre Firebase.
//  Tant que apiKey est vide, l'app tourne en « mode démo »
//  (données d'exemple stockées uniquement dans ce navigateur).
// ============================================================

// 1) Collez ici l'objet donné par la console Firebase
//    (Paramètres du projet > Vos applications > Application Web > Configuration)
export const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",
};

// 2) Les deux voyageurs : mettez les adresses Gmail utilisées pour se connecter.
//    Ce sont les seules adresses autorisées (pensez à les mettre aussi
//    dans firestore.rules et storage.rules).
export const TRAVELERS = [
  { id: "theo", name: "Théo", email: "", color: "#0B6E5F" },
  { id: "alessia", name: "Alessia", email: "", color: "#EA580C" },
];

// Identifiant du voyage dans la base (inutile de le changer)
export const TRIP_ID = "vietnam-2027";

// Fuseaux horaires affichés
export const TZ_HOME = "Europe/Paris";
export const TZ_TRIP = "Asia/Ho_Chi_Minh";

// Versions des bibliothèques chargées depuis les CDN (testées avec ces versions)
export const FIREBASE_VERSION = "13.2.0";
