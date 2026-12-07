// Boîte de réception : Claude dépose dans le dépôt un fichier d'ajout CHIFFRÉ (vols, étapes, hôtels…).
// Le dépôt est public, mais seule l'app peut le lire : la clé privée reste dans vos données Firebase,
// visibles uniquement par les membres du voyage. Rien n'est ajouté sans votre accord.
import { esc } from "./utils.js";
import { toast } from "./ui.js";
import { sectionHead } from "./parts.js";
import { importObject } from "./backup.js";

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const RSA = { name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };

// Première fois : l'app crée la paire de clés (un seul téléphone suffit)
async function ensureKeys(ctx) {
  if (ctx.s.inbox?.pub && ctx.s.inbox?.priv) return ctx.s.inbox;
  const kp = await crypto.subtle.generateKey(RSA, true, ["encrypt", "decrypt"]);
  const inbox = { pub: await crypto.subtle.exportKey("jwk", kp.publicKey), priv: await crypto.subtle.exportKey("jwk", kp.privateKey) };
  await ctx.store.saveSettings({ inbox });
  return inbox;
}

async function decrypt(inbox, box) {
  const priv = await crypto.subtle.importKey("jwk", inbox.priv, RSA, false, ["decrypt"]);
  const raw = await crypto.subtle.decrypt({ name: "RSA-OAEP" }, priv, unb64(box.key));
  const aes = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, aes, unb64(box.data));
  return JSON.parse(new TextDecoder().decode(plain));
}

let busy = false;
export async function checkInbox(ctx, { manual = false } = {}) {
  if (ctx.store.ro || busy || !navigator.onLine || !crypto?.subtle) return;
  busy = true;
  try {
    const inbox = await ensureKeys(ctx);
    const idx = await (await fetch(new URL("../inbox/index.json", import.meta.url).href + "?t=" + Date.now(), { cache: "no-store" })).json();
    const done = ctx.s.inboxDone || {};
    const todo = (idx.items || []).filter((x) => x.id && !done[x.id] && !skipped.has(x.id));
    if (!todo.length) { if (manual) toast("Rien de nouveau dans la boîte de réception."); return; }
    for (const it of todo) {
      if (document.querySelector("dialog[open], .ovl")) break; // on ne coupe pas ce que vous faites : au prochain passage
      let obj;
      try { obj = await decrypt(inbox, await (await fetch(new URL("../inbox/" + it.file, import.meta.url).href, { cache: "no-store" })).json()); }
      catch { if (manual) toast("Un envoi de Claude est illisible avec la clé de cette app. Renvoyez-lui la clé publique.", 7000); continue; }
      const ok = await importObject(ctx, { ...obj, mode: "ajout", title: obj.title || it.title });
      if (ok) await ctx.store.saveSettings({ inboxDone: { [it.id]: Date.now() } });
      else skipped.add(it.id); // refusé : reproposé au prochain lancement
    }
  } catch (e) { if (manual) toast("Boîte de réception injoignable pour l'instant."); }
  finally { busy = false; }
}
const skipped = new Set();

export function inboxSectionHtml(ctx) {
  if (ctx.store.ro) return "";
  const pub = ctx.s.inbox?.pub;
  return `<section class="card">${sectionHead("Envois de Claude")}
    <p class="small muted">Claude peut déposer ici des ajouts au voyage (vols, étapes, hôtels). Ils sont chiffrés : seule cette app peut les lire, et rien n'est ajouté sans votre accord.</p>
    <div class="row wrap gap-s">
      <button type="button" class="btn btn-soft btn-sm" data-act="inboxCheck">Vérifier maintenant</button>
      ${pub ? `<button type="button" class="btn btn-ghost btn-sm" data-act="inboxKey">Copier la clé publique</button>` : ""}
    </div>
    ${pub ? "" : `<p class="small muted">La clé se crée au premier passage : touchez « Vérifier maintenant ».</p>`}
  </section>`;
}

export const inboxActions = {
  inboxCheck: async (ctx) => { await checkInbox(ctx, { manual: true }); ctx.render(); },
  inboxKey: async (ctx) => {
    const text = "DITHOI-CLE-PUBLIQUE:" + btoa(JSON.stringify(ctx.s.inbox.pub));
    try { await navigator.clipboard.writeText(text); toast("Clé publique copiée : collez-la dans la conversation avec Claude."); }
    catch { prompt("Copiez cette clé et envoyez-la à Claude :", text); }
  },
};
