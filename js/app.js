// Đi Thôi ! — point d'entrée : démarrage, navigation, actions
import { createStore, defaultTasks } from "./store.js";
import { todayISO, fmtClock, uid, stopForDate, sortStops } from "./utils.js";
import { toast } from "./ui.js";
import { renderCarte, renderProgramme, afterProgramme, tripActions } from "./views-trip.js";
import { updateNav } from "./nav.js";
import { initSheet } from "./sheet.js";
import { initPresence } from "./presence.js";
import { initGeo } from "./geo.js";
import { initVersionCheck } from "./version.js";
import { countdownActions, syncTicker } from "./countdown.js";
import { every, debounce } from "./lifecycle.js";
import { initNet } from "./net.js";
import { initDrag } from "./drag.js";
import { fillWeather } from "./weather.js";
const idle = (fn) => (window.requestIdleCallback || ((cb) => setTimeout(cb, 300)))(fn);
import { driverActions, openDriver, canDrive } from "./driver.js";
import { transitActions } from "./transit.js";
import { takeShare, shareToIdea } from "./share.js";

const $ = (id) => document.getElementById(id);
const store = createStore();
const ctx = {
  store,
  ui: { showPhotos: false, sheet: "peek", stopId: null },
  get d() { return store.data; },
  get s() { return store.data.settings || {}; },
  get me() { return store.me; },
  get today() { return todayISO(); },
  render,
  go: (h) => { location.hash = h; },
};
// Actions qui modifient les données : refusées aux invités en lecture seule
const EDIT_ACTS = new Set(["checkin", "docDel", "expAdd", "expEdit", "ideaAdd", "ideaEdit", "ideaPlan", "itemAdd", "itemEdit", "itemToggle",
  "linkAdd", "linkEdit", "notifKind", "notifOn", "notifOff", "rateUpdate", "settingsEdit", "sharePublish", "shareStop", "stopAdd", "stopEdit",
  "taskAdd", "taskEdit", "taskToggle", "trAdd", "trEdit", "trCheckin", "backupPick", "backupRestore", "inboxCheck", "inboxKey", "cmpAdd", "cmpPick", "cmpBook", "cmpDel", "stayEdit", "stayAdd"]);
const ACTIONS = { ...tripActions, ...countdownActions, ...driverActions, ...transitActions };

// Chargement à la demande : seule la page d'accueil (carte + planning) est chargée au lancement.
// Le reste arrive en arrière-plan juste après, ou tout de suite si on ouvre la page concernée.
const LAZY = {
  plan: () => import("./views-plan.js"), money: () => import("./views-money.js"), bible: () => import("./bible.js"),
  recap: () => import("./recap.js"), wrapped: () => import("./wrapped.js"), notify: () => import("./notify.js"),
  photos: () => import("./photos.js"), offline: () => import("./offline.js"),
  inbox: () => import("./inbox.js"), hotel: () => import("./hotel.js"), search: () => import("./search.js"), backup: () => import("./backup.js"), guide: () => import("./guide.js"), cmp: () => import("./hotels-cmp.js"),
};
const mods = {}, loading = {};
function load(name) {
  return (loading[name] ??= LAZY[name]().then((m) => {
    for (const [k, v] of Object.entries(m)) if (k.endsWith("Actions")) Object.assign(ACTIONS, v);
    return (mods[name] = m);
  }).catch((e) => { delete loading[name]; throw e; }));
}
const loadAll = () => Promise.all(Object.keys(LAZY).map(load));
const TAB_MOD = { avant: "plan", reglages: "plan", historique: "plan", budget: "money", apres: "money", bible: "bible", resume: "recap", hotels: "cmp" };

// Suppression avec « Annuler » pendant 5 secondes
ctx.del = (col, id, label = "Supprimé") => {
  const x = ctx.d[col]?.find((d) => d.id === id);
  store.remove(col, id);
  if (x) toast(label, 5000, { label: "Annuler", fn: () => store.restore(col, x) });
};
const NAV_TABS = ["programme", "carte", "bible"];
const TABS = [...NAV_TABS, "avant", "budget", "apres", "reglages", "historique", "resume", "hotels"];

const route = () => {
  const [tab = "carte", arg = ""] = location.hash.replace(/^#\/?/, "").split("/");
  return { tab: tab || "carte", arg };
};

// ---------------------------------------------------------------------
function render() {
  renderView();
  syncTicker();
  idle(() => {
    fillWeather(); if (route().tab === "avant") mods.offline?.syncDocs(ctx);
    if (document.querySelector("[data-hotel]:not([data-done])")) load("hotel").then((m) => m.fillHotels(ctx)).catch(() => {});
  }); // compte à rebours : minuterie seulement s'il est à l'écran
}
function renderView() {
  const { tab, arg } = route();
  if (tab === "famille" || !store.me) return;
  const t = TABS.includes(tab) ? tab : "carte";
  document.body.dataset.tab = t;
  updateNav(NAV_TABS.includes(t) ? t : null);
  const isMap = t === "carte";
  const wide = isWide();
  document.body.classList.toggle("wide", wide);
  const full = t === "hotels"; // comparateur d'hôtels : pleine largeur sur ordinateur, sans la carte
  $("mapView").hidden = !isMap && (!wide || full);
  $("view").hidden = isMap;
  if (wide && !isMap && !full) renderCarte(ctx); // la carte reste affichée à gauche de la page
  // Glissement entre onglets : seule la page arrive en glissant (la carte s'affiche directement,
  // l'animer en entier est lourd pour le téléphone). Le débordement est coupé en CSS (overflow-x: clip).
  if (slideDir && !isMap && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("view").animate?.([{ transform: `translateX(${slideDir * 28}px)`, opacity: 0.5 }, { transform: "none", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)" });
  }
  slideDir = 0;
  if (isMap) return renderCarte(ctx);

  const view = $("view");
  const key = t + "/" + arg;
  const same = view.dataset.key === key;
  // Ne pas redessiner pendant qu'on tape dans un champ de la page : on attend qu'il perde le focus
  const a = document.activeElement;
  // (sauf le comparateur d'hôtels, qui se redessine en gardant le champ en cours)
  const keep = same && t === "hotels" ? mods.cmp?.focusKey(a, view) : null;
  if (!keep && same && a && view.contains(a) && a.matches("input, textarea")) {
    if (!a.dataset.pendingRender) {
      a.dataset.pendingRender = "1";
      a.addEventListener("blur", () => { delete a.dataset.pendingRender; setTimeout(render, 0); }, { once: true });
    }
    return;
  }
  const y = wide ? view.scrollTop : window.scrollY;
  const need = TAB_MOD[t];
  if (need && !mods[need]) {
    // Page pas encore chargée (ouverture très rapide ou hors ligne au premier lancement)
    view.innerHTML = `<div class="page"><p class="muted page-load">Chargement…</p></div>`;
    view.dataset.key = "";
    load(need).then(render).catch(() => { view.innerHTML = `<div class="page"><p class="muted page-load">Page indisponible hors ligne pour l'instant. Réessayez avec du réseau.</p></div>`; });
    return;
  }
  const { plan, money, bible, recap, cmp } = mods;
  view.innerHTML =
    t === "avant" ? plan.renderAvant(ctx)
    : t === "programme" ? renderProgramme(ctx, arg)
    : t === "budget" ? money.renderBudget(ctx)
    : t === "apres" ? money.renderApres(ctx)
    : t === "bible" ? bible.renderBible(ctx)
    : t === "historique" ? plan.renderHistorique(ctx)
    : t === "resume" ? recap.renderResume(ctx, arg)
    : t === "hotels" ? cmp.renderHotels(ctx)
    : plan.renderReglages(ctx);
  view.dataset.key = key;
  if (wide) view.scrollTop = same ? y : 0; else window.scrollTo(0, same ? y : 0);
  if (keep) cmp.refocus(ctx, view, keep);
  if (t === "programme") afterProgramme();
  if (t === "resume") recap.afterResume(ctx);
}

// ---------------------------------------------------------------------
//  Glisser à gauche / à droite pour changer d'onglet
// ---------------------------------------------------------------------
let slideDir = 0;
(() => {
  let x0 = 0, y0 = 0, t0 = 0, ok = false;
  const blocked = (el) => el.closest(".leaflet-container, #sheetHandle, input, textarea, select, dialog, .pills, .bubbles, .bm-pop, .ovl");
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    ok = e.touches.length === 1 && !blocked(e.target) && NAV_TABS.includes(route().tab);
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!ok || document.querySelector("dialog[open]")) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Date.now() - t0 > 700 || Math.abs(dx) < 70 || Math.abs(dx) < 1.8 * Math.abs(dy)) return;
    // Dans une étape ouverte : glisser passe à l'étape suivante ou précédente
    if (route().tab === "carte" && ctx.ui.stopId && e.target.closest?.("#sheetBody")) {
      const b = document.querySelector(`.stop-nav .sn-b.${dx < 0 ? "next" : "prev"}`);
      if (b) b.click();
      return;
    }
    const i = NAV_TABS.indexOf(route().tab), j = i + (dx < 0 ? 1 : -1);
    if (j < 0 || j >= NAV_TABS.length) return;
    slideDir = dx < 0 ? 1 : -1;
    ctx.go("#/" + NAV_TABS[j]);
  }, { passive: true });
})();

// Premier lancement en mode réel : crée les checklists par défaut
let seeding = false;
function maybeSeed() {
  if (store.mode !== "firebase" || !store.ready || seeding || store.data.settings.seeded) return;
  seeding = true;
  store.saveSettings({ seeded: true, title: store.data.settings.title || "Vietnam 2027" });
  if (!store.data.tasks.length) defaultTasks().forEach((t) => store.add("tasks", t));
}

// ---------------------------------------------------------------------
function showLogin(reason, email) {
  $("main").hidden = true;
  $("nav").hidden = true;
  $("login").hidden = false;
  $("loginMsg").textContent =
    reason === "refused" ? `Le compte ${email} n'est pas autorisé pour ce voyage.` : "";
  $("loginOut").hidden = reason !== "refused";
}

async function showFamille() {
  document.body.dataset.tab = "famille";
  $("login").hidden = true;
  $("main").hidden = false;
  $("nav").hidden = true;
  $("mapView").hidden = true;
  $("view").hidden = false;
  await (await load("money")).renderFamille(ctx, route().arg, $("view"));
}

async function boot() {
  try {
    await store.boot((me, reason, email) => {
      $("boot").hidden = true;
      if (route().tab === "famille") return showFamille();
      if (!me) return showLogin(reason, email);
      $("login").hidden = true;
      $("main").hidden = false;
      $("nav").hidden = false;
      if (store.mode === "demo") document.body.classList.add("is-demo");
      document.body.classList.toggle("ro", !!store.ro);
      render();
      if (!ctx._inited) { ctx._inited = true; initPresence(ctx); if (!store.ro) initGeo(ctx); initVersionCheck();
        // Le reste de l'app se charge en arrière-plan, une fois la page d'accueil affichée
        idle(() => loadAll().then(() => {
          mods.plan.autoFamily(ctx); mods.notify.refreshPush(ctx); mods.backup.autoBackup(ctx); mods.guide.maybeGuide(ctx);
          setTimeout(() => mods.inbox.checkInbox(ctx), 2500);
          mods.offline.refreshOffline(ctx.d.docs).then(() => route().tab === "avant" && render());
          document.addEventListener("visibilitychange", () => { if (!document.hidden) idle(() => mods.plan.autoFamily(ctx)); });
        }).catch(() => {}));
        const sh = takeShare();
        if (sh) load("plan").then((m) => m.ideaForm(ctx, shareToIdea(sh)));
        // Raccourci de l'icône : « Montrer au chauffeur »
        const q = new URLSearchParams(location.search);
        if (q.get("do") === "chauffeur") {
          q.delete("do"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
          const st = stopForDate(ctx.d.stops, ctx.today) || sortStops(ctx.d.stops).find((x) => canDrive(x));
          if (st && canDrive(st)) openDriver(ctx, "stops", st.id); else toast("Ajoutez d'abord un hôtel à une étape (via la recherche).", 5000);
        }
      }
      requestAnimationFrame(() => updateNav(NAV_TABS.includes(route().tab) ? route().tab : route().tab === "" ? "carte" : null, { animate: false }));
    });
  } catch (e) {
    console.error(e);
    $("boot").innerHTML = `<p><strong>Impossible de démarrer.</strong></p><p class="muted">Vérifiez votre connexion et la configuration Firebase (js/config.js).</p>`;
  }
}

store.onChange(() => {
  if (!store.me || route().tab === "famille") return;
  maybeSeed();
  render();
});

window.addEventListener("hashchange", (e) => {
  if (route().tab === "famille") return showFamille();
  if (/#\/famille\//.test(e.oldURL)) return location.reload(); // on quitte la vue famille
  render();
});

// ---------------------------------------------------------------------
//  Événements délégués
// ---------------------------------------------------------------------
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.tagName === "SELECT" || !store.me) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) { // action d'une partie pas encore chargée : on la charge puis on l'exécute
    const act = el.dataset.act;
    if (!(store.ro && EDIT_ACTS.has(act))) loadAll().then(() => ACTIONS[act]?.(ctx, el)).catch(() => {});
    return;
  }
  if (el.tagName !== "INPUT") e.preventDefault();
  if (store.ro && EDIT_ACTS.has(el.dataset.act)) { if (el.tagName === "INPUT") el.checked = !el.checked; return toast("Accès en lecture seule 👀"); }
  fn(ctx, el);
});

document.addEventListener("submit", (e) => {
  if (e.target.matches("[data-trform]")) { e.preventDefault(); mods.bible?.onTranslatorSubmit(ctx, e.target); }
});
document.addEventListener("toggle", (e) => {
  if (e.target.matches?.("details[data-sos]")) ctx.ui.sosOpen = e.target.open;
  if (e.target.closest?.(".cmp")) mods.cmp?.onToggle(e.target);
}, true);

document.addEventListener("input", (e) => {
  if (e.target.matches("[data-conv]")) mods.bible?.onConvInput(ctx, e.target);
  if (e.target.closest(".cmp")) mods.cmp?.onInput(e.target);
});

document.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.matches("select[data-act]")) return ACTIONS[el.dataset.act]?.(ctx, el);
  if (el.dataset.f && el.closest(".cmp")) return mods.cmp?.onChange(ctx, el);
  if (!el.matches("input[data-upload]") || !el.files?.length) return;
  if (store.ro) { el.value = ""; return toast("Accès en lecture seule 👀"); }
  const files = [...el.files];
  el.value = "";
  try {
    if (el.dataset.upload === "photos") {
      const r = await (await load("photos")).importPhotos(files, {
        store,
        fallbackDate: todayISO(),
        stopId: el.dataset.stop || "",
        forceDate: el.dataset.date || "",
        onProgress: (i, n) => toast(`Envoi des photos ${i}/${n}…`, 120000),
      });
      let msg = `${r.ok} photo${r.ok > 1 ? "s" : ""} ajoutée${r.ok > 1 ? "s" : ""}.`;

      if (r.errors.length) msg += ` ${r.errors.length} en échec (${r.errors[0]}).`;
      toast(msg, 6000);
    } else {
      for (const f of files) {
        if (f.size > 20 * 1024 * 1024) { toast(`${f.name} dépasse 20 Mo.`); continue; }
        toast(`Envoi de ${f.name}…`, 60000);
        const safe = f.name.replace(/[^\w.\-]+/g, "_").slice(-80);
        const up = await store.upload(`docs/${uid()}-${safe}`, f);
        store.add("docs", { name: f.name, path: up.path, url: up.url, size: f.size, type: f.type });
      }
      toast("Document ajouté.");
    }
  } catch (err) {
    console.error(err);
    toast(/402|billing|plan/i.test(String(err?.message || err))
      ? "Stockage Firebase indisponible : le projet doit être en formule Blaze (voir le guide)."
      : "Envoi impossible : " + (err?.message || err), 8000);
  }
});

initSheet(ctx);
initNet(ctx);
initDrag(ctx);
// Grand écran : barre latérale, carte toujours visible, pages dans un panneau à droite
const wideMQ = matchMedia("(min-width: 1024px)");
const isWide = () => wideMQ.matches && route().tab !== "famille";
wideMQ.addEventListener("change", () => store.me && render());
addEventListener("resize", debounce(() => ctx.map?.invalidateSize(), 200));
$("loginBtn").addEventListener("click", () =>
  store.signIn().catch((e) => ($("loginMsg").textContent = "Connexion impossible : " + (e.code || e.message)))
);
$("loginOut").addEventListener("click", () => store.signOut());

// Horloges France / Vietnam et changement de jour
// (calées sur le changement de minute, en pause quand l'app est cachée)
every(60000, () => document.querySelectorAll("[data-clock]").forEach((el) => (el.textContent = fmtClock(el.dataset.clock))), { align: 60000, runOnShow: true });
let lastDay = todayISO();
every(60000, () => { if (todayISO() !== lastDay && !document.querySelector("dialog[open]")) { lastDay = todayISO(); render(); } }, { runOnShow: true });

document.fonts?.ready.then(() => window.dispatchEvent(new Event("resize")));
if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("./sw.js").catch(() => {});

boot();
