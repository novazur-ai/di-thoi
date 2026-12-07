// Notifications de Đi Thôi ! : une seule tâche planifiée, toutes les 10 minutes.
// Elle envoie :
//  - les nouveautés ajoutées par l'autre (regroupées : « Alessia : 12 photos, 1 activité ») ;
//  - la veille d'un vol à 18 h (heure locale du départ), avec rappel d'enregistrement en ligne ;
//  - l'heure de départ conseillée vers l'aéroport, 15 min avant ;
//  - à 21 h (heure du Vietnam), un rappel « photo du jour » à qui n'en a pas choisi ;
//  - à 21 h 30, « le résumé du jour est prêt ».
// Chaque envoi est noté dans notifLog pour ne jamais partir deux fois.
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

const TRIP_ID = "vietnam-2027";
const TZ_HOME = "Europe/Paris";
const TZ_TRIP = "Asia/Ho_Chi_Minh";
const NAMES = { theo: "Théo", alessia: "Alessia" };
const WINDOW = 30 * 60 * 1000; // un rappel manqué reste envoyable 30 min

// Heure locale (date + heure dans un fuseau) → horodatage
function zonedEpoch(date, time, tz) {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  return guess - off(guess - off(guess));
}
const localDate = (t, tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(t));
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const fmt = (n) => { const v = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`; };

exports.notifications = onSchedule({ schedule: "every 10 minutes", timeZone: TZ_HOME, region: "europe-west1", maxInstances: 1, memory: "256MiB" }, async () => {
  const trip = db.collection("trips").doc(TRIP_ID);
  const now = Date.now();
  const [tripSnap, tokSnap, stateSnap] = await Promise.all([trip.get(), trip.collection("pushTokens").get(), trip.collection("meta").doc("notif").get()]);
  if (tokSnap.empty) return;
  const s = tripSnap.data()?.settings || tripSnap.data() || {};
  const prefs = (who, kind) => s.notif?.[who]?.[kind] !== false;
  const tokens = {}; // who → [{token, ref}]
  tokSnap.forEach((d) => { const x = d.data(); (tokens[x.who] ||= []).push({ token: x.token, ref: d.ref }); });
  const state = stateSnap.data() || {};

  const sent = new Set();
  async function once(key, fn) {
    if (sent.has(key)) return;
    const ref = trip.collection("notifLog").doc(key);
    try { await ref.create({ at: now }); } catch { return; } // déjà envoyé
    sent.add(key);
    await fn();
  }
  async function push(who, kind, msg) {
    if (!prefs(who, kind) || !tokens[who]?.length) return;
    const list = tokens[who];
    const res = await admin.messaging().sendEachForMulticast({
      tokens: list.map((x) => x.token),
      data: { title: msg.title, body: msg.body || "", url: msg.url || "./", tag: msg.tag || kind, kind },
      webpush: { headers: { Urgency: "high", TTL: String(msg.ttl || 6 * 3600) } },
    });
    // Ménage des téléphones qui ne sont plus abonnés
    await Promise.all(res.responses.map((r, i) => {
      const code = r.error?.code || "";
      return /registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code) ? list[i].ref.delete().catch(() => {}) : null;
    }));
  }
  const others = (who) => Object.keys(NAMES).filter((x) => x !== who);

  // 1. Nouveautés de l'autre (regroupées par personne)
  const since = state.activityAt || now - 15 * 60 * 1000;
  const act = await trip.collection("activity").where("at", ">", since).orderBy("at").limit(200).get();
  if (!act.empty) {
    const byWho = {};
    act.forEach((d) => { const x = d.data(); (byWho[x.by] ||= []).push(x); });
    for (const [by, list] of Object.entries(byWho)) {
      const name = NAMES[by] || "Quelqu'un";
      const body = list.length === 1 ? list[0].text : `${list.length} nouveautés : ${list.slice(0, 3).map((x) => x.text).join(" · ")}${list.length > 3 ? "…" : ""}`;
      for (const to of others(by)) await push(to, "activity", { title: `${name} ✨`, body, url: "./#/historique", tag: "activity-" + by, ttl: 3600 });
    }
    await trip.collection("meta").doc("notif").set({ activityAt: act.docs[act.docs.length - 1].data().at }, { merge: true });
  } else if (!state.activityAt) {
    await trip.collection("meta").doc("notif").set({ activityAt: now }, { merge: true });
  }

  // 2. Vols : la veille à 18 h, puis l'heure de départ conseillée
  const trs = await trip.collection("transports").where("kind", "==", "vol").get();
  for (const d of trs.docs) {
    const t = d.data();
    if (t.connection || !t.date || !/^\d{2}:\d{2}$/.test(t.time || "")) continue; // correspondance : pas de rappel
    const tz = t.segment === "aller" || t.segment === "approche" ? TZ_HOME : TZ_TRIP;
    const eve = zonedEpoch(addDays(t.date, -1), "18:00", tz);
    if (now >= eve && now < eve + WINDOW) {
      await once(`fl-eve-${d.id}-${t.date}`, () => Promise.all(Object.keys(NAMES).map((who) => push(who, "flights", {
        title: `✈️ Vol demain à ${t.time}`, body: `${t.from} → ${t.to}${t.ref ? " · " + t.ref : ""}${t.checkedIn ? "" : " · Pensez à l'enregistrement en ligne"}`, url: "./#/carte", tag: "fl-" + d.id,
      }))));
    }
    const intl = t.segment === "aller" || t.segment === "retour";
    const margin = +(intl ? s.marginIntl ?? 180 : s.marginDomestic ?? 90);
    const leaveMin = toMin(t.time) - margin - +(t.toAirportMin ?? 45);
    const leaveAt = zonedEpoch(t.date, "00:00", tz) + leaveMin * 60000;
    const warn = leaveAt - 15 * 60000;
    if (now >= warn && now < warn + WINDOW) {
      await once(`fl-leave-${d.id}-${t.date}`, () => Promise.all(Object.keys(NAMES).map((who) => push(who, "flights", {
        title: `🧳 ${t.segment === "aller" ? "Départ" : "On quitte l'hôtel"} vers ${fmt(leaveMin)}`, body: `Vol ${t.from} → ${t.to} à ${t.time}${t.ref ? " (" + t.ref + ")" : ""}`, url: "./#/carte", tag: "fl-" + d.id,
      }))));
    }
  }

  // 3 et 4. Pendant le voyage : photo du jour (21 h) et résumé du soir (21 h 30), heure du Vietnam
  const day = localDate(now, TZ_TRIP);
  if (s.startDate && s.endDate && day >= s.startDate && day <= s.endDate) {
    const pod = zonedEpoch(day, "21:00", TZ_TRIP);
    if (now >= pod && now < pod + WINDOW) {
      const photos = await trip.collection("photos").where("date", "==", day).get();
      const has = new Set();
      photos.forEach((p) => (p.data().favBy || []).forEach((w) => has.add(w)));
      for (const who of Object.keys(NAMES)) {
        if (has.has(who) || photos.empty) continue;
        await once(`pod-${day}-${who}`, () => push(who, "photoDay", { title: "★ Votre photo du jour ?", body: "Choisissez votre photo préférée de la journée : elle servira au film et au livre.", url: `./#/programme/${day}`, tag: "pod" }));
      }
    }
    const rec = zonedEpoch(day, "21:30", TZ_TRIP);
    if (now >= rec && now < rec + WINDOW) {
      await once(`recap-${day}`, () => Promise.all(Object.keys(NAMES).map((who) => push(who, "recap", { title: "🌙 Le résumé du jour est prêt", body: "Km, photos, activités, dépenses : à garder ou à envoyer à la famille.", url: `./#/resume/${day}`, tag: "recap" }))));
    }
  }
});
