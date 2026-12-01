// Documents disponibles hors ligne : chaque document est copié une fois dans le téléphone
// (Cache du navigateur), puis s'ouvre même sans réseau (avion, baie d'Hạ Long…).
export const DOCS_CACHE = "dithoi-docs-v1";
const MAX = 25 * 1024 * 1024;
const keyFor = (x) => new Request(new URL("./__doc/" + encodeURIComponent(x.id), location.href).href);
export const offline = new Set();   // ids des documents déjà copiés
const failed = new Set();
let syncing = false;

const isRemote = (x) => /^https:\/\//.test(x.url || "");

export async function refreshOffline(docs) {
  if (!("caches" in window)) return;
  const c = await caches.open(DOCS_CACHE);
  for (const x of docs) if (!isRemote(x) || (await c.match(keyFor(x)))) offline.add(x.id);
}

// Copie en arrière-plan les documents manquants (seulement avec du réseau, sans bloquer l'affichage)
export async function syncDocs(ctx) {
  if (syncing || !navigator.onLine || !("caches" in window)) return;
  syncing = true;
  const before = offline.size;
  let changed = false;
  try {
    await refreshOffline(ctx.d.docs);
    if (offline.size !== before) changed = true;
    const c = await caches.open(DOCS_CACHE);
    for (const x of ctx.d.docs) {
      if (offline.has(x.id) || failed.has(x.id) || (x.size && x.size > MAX)) continue;
      try {
        const r = await fetch(x.url, { mode: "cors" });
        if (!r.ok) throw new Error(r.status);
        const blob = await r.blob();
        if (blob.size > MAX) continue;
        await c.put(keyFor(x), new Response(blob, { headers: { "content-type": blob.type || x.type || "application/octet-stream" } }));
        offline.add(x.id); changed = true;
      } catch { failed.add(x.id); }
    }
    // Ménage : documents supprimés
    const ids = new Set(ctx.d.docs.map((x) => x.id));
    for (const req of await c.keys()) {
      const id = decodeURIComponent(req.url.split("/__doc/")[1] || "");
      if (id && !ids.has(id)) { await c.delete(req); offline.delete(id); }
    }
  } finally { syncing = false; }
  if (changed) ctx.render();
}

export const docState = (x) => !isRemote(x) || offline.has(x.id) ? "ok" : failed.has(x.id) ? "ko" : "wait";

// Ouvre la copie locale si elle existe, sinon le document en ligne
export async function openDoc(x) {
  let url = x.url, revoke = false;
  if ("caches" in window && isRemote(x)) {
    const r = await (await caches.open(DOCS_CACHE)).match(keyFor(x));
    if (r) { url = URL.createObjectURL(await r.blob()); revoke = true; }
  }
  const a = document.createElement("a");
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  if (revoke && !/^image\//.test(x.type || "")) a.download = x.name || "document";
  document.body.appendChild(a); a.click(); a.remove();
  if (revoke) setTimeout(() => URL.revokeObjectURL(url), 60000);
}
