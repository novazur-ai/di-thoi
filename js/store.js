// Couche de données : Firebase (Auth + Firestore + Storage) ou mode démo local
import { FIREBASE_CONFIG, TRAVELERS, GUESTS, TRIP_ID, FIREBASE_VERSION } from "./config.js";
import { uid } from "./utils.js";

export const COLLECTIONS = ["stops", "items", "tasks", "transports", "expenses", "photos", "checkins", "ideas", "docs", "links", "presence", "hotels"];
// Collections dont les ajouts apparaissent dans l'historique
const LOGGED = {
  stops: (d) => `a ajouté l'étape « ${d.name} »`,
  items: (d) => `a ajouté « ${d.title} » au planning`,
  expenses: (d) => `a noté une dépense : ${d.label} (${Math.round(d.eur || 0)} €)`,
  transports: (d) => `a ajouté le trajet ${d.from} → ${d.to}`,
  tasks: (d) => `a ajouté « ${d.label} » à la liste`,
  ideas: (d) => `a eu une idée de génie : ${d.title}`,
  docs: (d) => `a ajouté le document ${d.name}`,
  links: (d) => `a ajouté le lien « ${d.title} »`,
};
export const isDemo = () => !FIREBASE_CONFIG.apiKey || new URLSearchParams(location.search).has("demo");

const emptyData = () => Object.fromEntries([["settings", {}], ["activity", []], ...COLLECTIONS.map((c) => [c, []])]);

export async function travelerByEmail(email) {
  if (!email) return null;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return [...TRAVELERS, ...GUESTS].find((t) => t.emailSha256 === hex) || null;
}

export function createStore() {
  return isDemo() ? new DemoStore() : new FirebaseStore();
}

class BaseStore {
  // Invité en lecture seule : aucune écriture ne part
  get ro() { return !!this.me?.readOnly; }
  // Écritures en attente d'envoi (sert au bandeau « Hors ligne »)
  pending = 0;
  w(p) {
    this.pending++; this.onPending?.();
    return p.catch(report).finally(() => { this.pending--; this.onPending?.(); });
  }
  constructor() {
    this.data = emptyData();
    this.me = null;
    this.ready = false;
    this._subs = new Set();
    this._t = null;
  }
  onChange(fn) { this._subs.add(fn); }
  // Historique : une ligne par ajout (les photos sont regroupées par envoi)
  logActivity(col, text) {
    if (!this.me || this.ro) return;
    this._addRaw("activity", { col, text, by: this.me.id, at: Date.now() });
  }
  _maybeLog(c, data) { if (LOGGED[c]) try { this.logActivity(c, LOGGED[c](data)); } catch {} }
  emit() {
    clearTimeout(this._t);
    this._t = setTimeout(() => this._subs.forEach((f) => f(this.data)), 30);
  }
}

// =====================================================================
//  Firebase
// =====================================================================
class FirebaseStore extends BaseStore {
  mode = "firebase";

  async boot(onAuth) {
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
    const [appM, A, F, S] = await Promise.all([
      import(base + "firebase-app.js"),
      import(base + "firebase-auth.js"),
      import(base + "firebase-firestore.js"),
      import(base + "firebase-storage.js"),
    ]);
    this.A = A; this.F = F; this.S = S;
    const app = appM.initializeApp(FIREBASE_CONFIG);
    this.app = app; this.base = base;
    this.auth = A.getAuth(app);
    A.useDeviceLanguage(this.auth);
    try {
      // Cache local persistant : l'app reste consultable sans réseau
      this.db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
    } catch {
      this.db = F.getFirestore(app);
    }
    this.storage = S.getStorage(app);
    A.getRedirectResult(this.auth).catch((e) => console.warn(e));
    A.onAuthStateChanged(this.auth, async (u) => {
      this._unsubs?.forEach((f) => f());
      this._unsubs = [];
      if (!u) { this.me = null; return onAuth(null); }
      const t = u.emailVerified ? await travelerByEmail(u.email) : null;
      if (!t) { this.me = null; return onAuth(null, "refused", u.email); }
      this.me = { ...t, email: u.email, photo: u.photoURL };
      this.subscribe();
      onAuth(this.me);
    });
  }

  col(c) { return this.F.collection(this.db, "trips", TRIP_ID, c); }
  tripDoc() { return this.F.doc(this.db, "trips", TRIP_ID); }

  subscribe() {
    const { onSnapshot } = this.F;
    const err = (e) => console.error("Firestore", e);
    this._unsubs.push(
      onSnapshot(this.tripDoc(), (s) => {
        this.data.settings = s.data()?.settings || {};
        this.ready = true;
        this.emit();
      }, err)
    );
    const F = this.F;
    this._unsubs.push(
      onSnapshot(F.query(this.col("activity"), F.orderBy("at", "desc"), F.limit(150)), (snap) => {
        this.data.activity = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        this.emit();
      }, err)
    );
    COLLECTIONS.forEach((c) =>
      this._unsubs.push(
        onSnapshot(this.col(c), (snap) => {
          this.data[c] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          this.emit();
        }, err)
      )
    );
  }

  async signIn() {
    const p = new this.A.GoogleAuthProvider();
    p.setCustomParameters({ prompt: "select_account" });
    try {
      await this.A.signInWithPopup(this.auth, p);
    } catch (e) {
      if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment")
        return this.A.signInWithRedirect(this.auth, p);
      throw e;
    }
  }
  signOut() { return this.A.signOut(this.auth); }

  // Écritures « optimistes » : l'écran se met à jour tout de suite, même hors ligne
  _addRaw(c, data) {
    const ref = this.F.doc(this.col(c));
    this.w(this.F.setDoc(ref, data));
    return ref.id;
  }
  add(c, data) {
    if (this.ro) return null;
    const id = this._addRaw(c, { ...data, by: this.me?.id || "", createdAt: Date.now() });
    this._maybeLog(c, data);
    return id;
  }
  // Abonne ce téléphone aux notifications et enregistre son jeton (un document par téléphone)
  async pushToken(vapidKey, reg) {
    if (this.ro) throw new Error("Accès en lecture seule");
    const M = await import(this.base + "firebase-messaging.js");
    if (!(await M.isSupported())) throw new Error("Notifications non prises en charge par ce navigateur");
    const token = await M.getToken(M.getMessaging(this.app), { vapidKey, serviceWorkerRegistration: reg });
    if (!token) throw new Error("Jeton indisponible");
    const id = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
    await this.F.setDoc(this.F.doc(this.col("pushTokens"), id), { token, who: this.me.id, at: Date.now(), ua: navigator.userAgent.slice(0, 120) });
    localStorage.setItem("dithoi-push-id", id);
    return id;
  }
  async pushOff() {
    const id = localStorage.getItem("dithoi-push-id");
    if (id) await this.F.deleteDoc(this.F.doc(this.col("pushTokens"), id)).catch(() => {});
    localStorage.removeItem("dithoi-push-id");
  }

  setPresence(online) {
    if (!this.me || this.ro) return;
    this.F.setDoc(this.F.doc(this.col("presence"), this.me.id), { online, at: Date.now() }).catch(() => {});
  }
  update(c, id, patch) { if (this.ro) return; this.w(this.F.updateDoc(this.F.doc(this.col(c), id), patch)); }
  // Remet un élément supprimé (bouton « Annuler »), avec le même identifiant
  restore(c, x) { if (this.ro) return; const { id, ...rest } = x; this.w(this.F.setDoc(this.F.doc(this.col(c), id), rest)); }
  remove(c, id) { if (this.ro) return; this.w(this.F.deleteDoc(this.F.doc(this.col(c), id))); }
  saveSettings(patch) { if (this.ro) return Promise.resolve(); return this.w(this.F.setDoc(this.tripDoc(), { settings: patch }, { merge: true })); }

  async upload(path, blob) {
    if (this.ro) throw new Error("Accès en lecture seule");
    const r = this.S.ref(this.storage, `trips/${TRIP_ID}/${path}`);
    await this.S.uploadBytes(r, blob, { contentType: blob.type || "application/octet-stream" });
    return { path: r.fullPath, url: await this.S.getDownloadURL(r) };
  }
  deleteFile(path) { if (path) this.S.deleteObject(this.S.ref(this.storage, path)).catch(() => {}); }

  publishPublic(token, snap) { if (this.ro) return Promise.resolve(); return this.F.setDoc(this.F.doc(this.db, "publicTrips", token), snap); }
  unpublish(token) { return this.F.deleteDoc(this.F.doc(this.db, "publicTrips", token)).catch(() => {}); }
  async readPublic(token) {
    const s = await this.F.getDoc(this.F.doc(this.db, "publicTrips", token));
    return s.exists() ? s.data() : null;
  }
}

function report(e) {
  console.error(e);
  if (e?.code === "unavailable") return; // hors ligne : l'envoi repartira tout seul
  const msg = e?.code === "permission-denied" ? "Modification refusée : ce compte n'a pas le droit de modifier le voyage."
    : e?.code === "resource-exhausted" ? "Limite Firebase atteinte pour aujourd'hui. Réessayez plus tard."
    : "Enregistrement impossible : " + (e?.message || e);
  import("./ui.js").then(({ toast }) => toast(msg, 6000));
}

// =====================================================================
//  Mode démo : tout reste dans ce navigateur (localStorage + IndexedDB)
// =====================================================================
const LS_KEY = "dithoi-demo-v1";

class DemoStore extends BaseStore {
  mode = "demo";

  async boot(onAuth) {
    this.files = await openFiles();
    const saved = JSON.parse(localStorage.getItem(LS_KEY) || "null");
    this.data = saved ? { ...emptyData(), ...saved } : demoSeed();
    for (const c of ["photos", "docs"]) {
      for (const x of this.data[c]) {
        for (const k of ["path", "thumbPath"]) {
          if (!x[k]) continue;
          const blob = await this.files.get(x[k]);
          if (blob) x[k === "path" ? "url" : "thumbUrl"] = URL.createObjectURL(blob);
        }
      }
    }
    this.me = new URLSearchParams(location.search).has("ro") ? { ...GUESTS[0] } : { ...TRAVELERS[0] };
    this.ready = true;
    this.persist();
    onAuth(this.me);
    this.emit();
  }

  persist() {
    const clean = JSON.parse(JSON.stringify(this.data, (k, v) => (typeof v === "string" && v.startsWith("blob:") ? undefined : v)));
    try { localStorage.setItem(LS_KEY, JSON.stringify(clean)); } catch (e) { console.warn(e); }
  }
  commit() { this.persist(); this.emit(); }

  signIn() {}
  signOut() { localStorage.removeItem(LS_KEY); location.reload(); }
  switchUser() {
    const i = TRAVELERS.findIndex((t) => t.id === this.me.id);
    this.me = { ...TRAVELERS[(i + 1) % TRAVELERS.length] };
    this.emit();
  }

  _addRaw(c, data) {
    const id = uid();
    (this.data[c] ||= []).unshift({ ...data, id });
    if (c === "activity") this.data.activity = this.data.activity.slice(0, 150);
    this.commit();
    return id;
  }
  add(c, data) {
    if (this.ro) return null;
    const id = uid();
    this.data[c].push({ ...data, id, by: this.me.id, createdAt: Date.now() });
    this.commit();
    this._maybeLog(c, data);
    return id;
  }
  async pushToken() { throw new Error("Indisponible en mode démo"); }
  async pushOff() {}
  setPresence(online) {
    if (!this.me || this.ro) return;
    const list = (this.data.presence ||= []);
    const x = list.find((p) => p.id === this.me.id);
    if (x) Object.assign(x, { online, at: Date.now() }); else list.push({ id: this.me.id, online, at: Date.now() });
    this.commit();
  }
  update(c, id, patch) {
    if (this.ro) return;
    const x = this.data[c].find((d) => d.id === id);
    if (x) Object.assign(x, patch);
    this.commit();
  }
  restore(c, x) { if (this.ro) return; this.data[c] = this.data[c].filter((d) => d.id !== x.id); this.data[c].push(x); this.commit(); }
  remove(c, id) {
    if (this.ro) return;
    this.data[c] = this.data[c].filter((d) => d.id !== id);
    this.commit();
  }
  saveSettings(patch) {
    if (this.ro) return Promise.resolve();
    this.data.settings = deepMerge(this.data.settings || {}, patch);
    this.commit();
  }
  async upload(path, blob) {
    if (this.ro) throw new Error("Accès en lecture seule");
    const full = `trips/${TRIP_ID}/${path}`;
    await this.files.put(full, blob);
    return { path: full, url: URL.createObjectURL(blob) };
  }
  deleteFile(path) { if (path) this.files.del(path); }

  publishPublic(token, snap) { localStorage.setItem("dithoi-public-" + token, JSON.stringify(snap)); return Promise.resolve(); }
  unpublish(token) { localStorage.removeItem("dithoi-public-" + token); return Promise.resolve(); }
  async readPublic(token) { return JSON.parse(localStorage.getItem("dithoi-public-" + token) || "null"); }
}

function deepMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === "object" && !Array.isArray(v) ? deepMerge(a[k] || {}, v) : v;
  return out;
}

function openFiles() {
  return new Promise((resolve) => {
    const req = indexedDB.open("dithoi-demo-files", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("f");
    req.onerror = () => resolve({ get: async () => null, put: async () => {}, del: () => {} });
    req.onsuccess = () => {
      const db = req.result;
      const tx = (mode) => db.transaction("f", mode).objectStore("f");
      const wrap = (r) => new Promise((ok) => { r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); });
      resolve({
        get: (k) => wrap(tx("readonly").get(k)),
        put: (k, v) => wrap(tx("readwrite").put(v, k)),
        del: (k) => wrap(tx("readwrite").delete(k)),
      });
    };
  });
}

// ---------- Listes par défaut (créées au premier lancement) ----------
export function defaultTasks() {
  const f = [
    "Vérifier la validité des passeports",
    "Vérifier visa ou exemption pour le Vietnam",
    "Souscrire une assurance voyage",
    "Rendez-vous médecin (vaccins, traitements)",
    "Carte bancaire adaptée à l'étranger",
    "Réserver le trajet Nice → Milan",
    "Réserver les vols",
    "Réserver les hébergements",
    "eSIM ou carte SIM locale",
    "Copies numériques des documents importants",
  ].map((label) => ({ list: "formalites", label, done: false, due: "" }));
  const v = ["Passeport", "Chargeur et batterie externe", "Adaptateur de prise", "Crème solaire", "Anti-moustique",
    "Trousse à pharmacie", "Vêtements légers", "Veste de pluie", "Maillot de bain", "Lunettes de soleil"];
  const valises = TRAVELERS.flatMap((t) => v.map((label) => ({ list: "valise-" + t.id, label, done: false, due: "" })));
  return [...f, ...valises];
}

function demoSeed() {
  const d = emptyData();
  const id = () => uid();
  d.settings = {
    title: "Vietnam 2027",
    startDate: "2027-03-06",
    endDate: "2027-03-26",
    budgetTotal: 3000,
    vndPerEur: 0,
    seeded: true,
    demo: true,
  };
  const stops = [
    ["Hanoï", "2027-03-06", "2027-03-10", 21.0285, 105.8542, "[Hôtel à Hanoï]"],
    ["Baie d'Hạ Long", "2027-03-10", "2027-03-12", 20.9101, 107.1839, "[Croisière à choisir]"],
    ["Ninh Bình", "2027-03-12", "2027-03-15", 20.2506, 105.9745, ""],
    ["Hội An", "2027-03-15", "2027-03-20", 15.8801, 108.338, "[Hôtel à Hội An]"],
    ["Hô Chi Minh-Ville", "2027-03-20", "2027-03-26", 10.7769, 106.7009, ""],
  ].map(([name, arrive, depart, lat, lng, hotelName], i) => ({ id: id(), name, arrive, depart, lat, lng, hotelName, order: i, by: "theo" }));
  d.stops = stops;
  d.items = [
    { date: "2027-03-16", slot: "matin", title: "Vieille ville à vélo", lat: 15.8775, lng: 108.3264 },
    { date: "2027-03-16", slot: "dejeuner", title: "[Resto à choisir]" },
    { date: "2027-03-16", slot: "heure", time: "15:30", title: "Grab → plage d'An Bàng", lat: 15.9135, lng: 108.3398 },
    { date: "2027-03-16", slot: "soir", title: "Marché de nuit", lat: 15.8767, lng: 108.3283 },
    { date: "2027-03-07", slot: "matin", title: "Lac Hoàn Kiếm", lat: 21.0287, lng: 105.8524 },
    { date: "2027-03-13", slot: "matin", title: "Tràng An en barque", lat: 20.2537, lng: 105.9151 },
  ].map((x) => ({ id: id(), done: false, by: "theo", ...x }));
  d.transports = [
    { segment: "approche", kind: "train", from: "Nice", to: "Milan Malpensa", date: "2027-03-05", time: "", ref: "", booked: false },
    { segment: "aller", kind: "vol", from: "MXP", to: "HAN", date: "2027-03-05", time: "", ref: "", booked: false },
    { segment: "interne", kind: "vol", from: "HAN", to: "DAD", date: "2027-03-15", time: "", ref: "", booked: false },
    { segment: "retour", kind: "vol", from: "SGN", to: "MXP", date: "2027-03-26", time: "", ref: "", booked: false },
  ].map((x) => ({ id: id(), by: "theo", ...x }));
  d.tasks = defaultTasks().map((t, i) => ({ id: id(), ...t, done: i === 0 || i === 2 }));
  d.ideas = [{ id: id(), title: "Cours de cuisine à Hội An", note: "", by: "alessia" }];
  d.links = [
    { id: id(), title: "Exemple : réservation hôtel Hội An", url: "", note: "N° de réservation, code wifi…", category: "hebergement", by: "theo" },
  ];
  d.expenses = [
    { label: "Vol interne → Đà Nẵng", amount: 96, currency: "EUR", eur: 96, payer: "alessia", split: "moitie", category: "transports", date: "2027-03-15" },
    { label: "Dîner marché de nuit", amount: 18, currency: "EUR", eur: 18, payer: "theo", split: "moitie", category: "repas", date: "2027-03-16" },
  ].map((x) => ({ id: id(), by: x.payer, ...x }));
  return d;
}
