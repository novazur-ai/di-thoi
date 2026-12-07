// Chiffre un fichier d'ajout pour la boîte de réception de l'app (usage : Claude, depuis le dépôt).
//   node tools/inbox-encrypt.mjs <fichier.json> <id> "<titre>"
// Lit la clé publique dans inbox/public-key.json, écrit inbox/<id>.json et met à jour inbox/index.json.
import { readFileSync, writeFileSync } from "node:fs";
import { webcrypto as c } from "node:crypto";

const [, , src, id, title = ""] = process.argv;
if (!src || !id) { console.error("usage: node tools/inbox-encrypt.mjs <fichier.json> <id> \"<titre>\""); process.exit(1); }
const root = new URL("../inbox/", import.meta.url);
const jwk = JSON.parse(readFileSync(process.env.DITHOI_PUB || new URL("public-key.json", root)));
const pub = await c.subtle.importKey("jwk", jwk, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
const aes = await c.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt"]);
const iv = c.getRandomValues(new Uint8Array(12));
const data = await c.subtle.encrypt({ name: "AES-GCM", iv }, aes, readFileSync(src));
const key = await c.subtle.encrypt({ name: "RSA-OAEP" }, pub, await c.subtle.exportKey("raw", aes));
const b64 = (b) => Buffer.from(b).toString("base64");
const out = process.env.DITHOI_INBOX ? new URL(process.env.DITHOI_INBOX, "file://") : root;
writeFileSync(new URL(`${id}.json`, out), JSON.stringify({ v: 1, id, key: b64(key), iv: b64(iv), data: b64(data) }));
const idxUrl = new URL("index.json", out);
let idx = { items: [] };
try { idx = JSON.parse(readFileSync(idxUrl)); } catch {}
idx.items = [...idx.items.filter((x) => x.id !== id), { id, file: `${id}.json`, title, at: new Date().toISOString().slice(0, 10) }];
writeFileSync(idxUrl, JSON.stringify(idx, null, 1));
console.log("ok", id);
