// Avis des visiteurs. POST /api/avis enregistre un avis dans le magasin Vercel Blob du projet ;
// GET /api/avis (en-tête Authorization: Bearer <AVIS_ADMIN_TOKEN>) les renvoie au back-office /admin/avis.
// Variables d'environnement : BLOB_READ_WRITE_TOKEN (créée quand le magasin Blob est relié au projet)
// et AVIS_ADMIN_TOKEN (mot de passe du back-office). Aucune adresse IP ni identifiant n'est conservé.
const crypto = require("crypto");

const ACCESS = process.env.AVIS_BLOB_ACCESS === "public" ? "public" : "private";
const PREFIX = "avis/";
const clean = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const json = (res, code, body) => { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "no-store"); res.status(code).send(JSON.stringify(body)); };

function sameToken(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch (e) { return {}; }
}

// Accès au magasin Blob, deux modes selon la façon dont Vercel l'a relié au projet :
// - jeton : BLOB_READ_WRITE_TOKEN (ou *_READ_WRITE_TOKEN avec un préfixe), valeur « vercel_blob_rw_… » ;
// - OIDC (magasins récents) : BLOB_STORE_ID (ou *_STORE_ID) + jeton d'identité Vercel de la requête.
function blobAuth(req) {
  const env = process.env, keys = Object.keys(env);
  if (env.BLOB_READ_WRITE_TOKEN) return { name: "BLOB_READ_WRITE_TOKEN", opts: { token: env.BLOB_READ_WRITE_TOKEN } };
  const k = keys.find((x) => /READ_WRITE_TOKEN$/.test(x) && /^vercel_blob_rw_/.test(env[x] || ""));
  if (k) return { name: k, opts: { token: env[k] } };
  const sid = env.BLOB_STORE_ID ? "BLOB_STORE_ID" : keys.find((x) => /(^|_)STORE_ID$/.test(x) && /^store_/i.test(env[x] || ""));
  if (sid) {
    const oidc = (req.headers && req.headers["x-vercel-oidc-token"]) || env.VERCEL_OIDC_TOKEN || "";
    return { name: sid + (oidc ? " + OIDC" : " (OIDC absent)"), opts: oidc ? { storeId: env[sid], oidcToken: oidc } : { storeId: env[sid] } };
  }
  return null;
}

module.exports = async (req, res) => {
  const auth = blobAuth(req);
  // Diagnostic sans secret : /api/avis?diag=1 (noms des variables seulement, jamais leurs valeurs)
  if (req.method === "GET" && /[?&]diag=1/.test(req.url || "")) {
    let test = null;
    if (auth) { try { await require("@vercel/blob").list({ ...auth.opts, prefix: PREFIX, limit: 1 }); test = "lecture ok"; } catch (e) { test = "échec : " + e.message.slice(0, 160); } }
    return json(res, 200, { stockage: auth ? "ok (" + auth.name + ")" : "absent", test, mot_de_passe_admin: process.env.AVIS_ADMIN_TOKEN ? "ok" : "absent", environnement: process.env.VERCEL_ENV || "local", acces: ACCESS,
      variables_blob: Object.keys(process.env).filter((x) => /BLOB|STORE/.test(x)).sort() });
  }
  if (!auth) return json(res, 503, { error: "Stockage des avis non configuré" });
  const blob = require("@vercel/blob");
  const T = auth.opts;

  if (req.method === "POST") {
    const b = await readBody(req);
    if (b.website) return json(res, 200, { ok: true }); // champ piège : rempli seulement par les robots
    const note = Number.isInteger(b.note) && b.note >= 1 && b.note <= 5 ? b.note : null;
    const message = clean(b.message, 3000);
    if (!note && message.length < 3) return json(res, 400, { error: "Donnez une note ou écrivez quelques mots." });
    const now = new Date();
    const avis = {
      id: now.toISOString().replace(/[-:.TZ]/g, "") + "-" + crypto.randomBytes(3).toString("hex"),
      date: now.toISOString(), note, message,
      sujet: clean(b.sujet, 60), contact: clean(b.contact, 200), page: clean(b.page, 200),
      style: clean(b.style, 10), langue: clean(req.headers["accept-language"], 40).split(",")[0],
    };
    try { await blob.put(PREFIX + avis.id + ".json", JSON.stringify(avis), { ...T, access: ACCESS, contentType: "application/json", addRandomSuffix: false }); }
    catch (e) { console.error("[avis]", e.message); return json(res, 500, { error: /access|public|private/i.test(e.message) ? "Le magasin Blob n'accepte pas ce mode d'accès (privé/public)" : "L'avis n'a pas pu être enregistré. Réessayez dans un instant" }); }
    return json(res, 200, { ok: true });
  }

  if (req.method === "GET") {
    const auth = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!process.env.AVIS_ADMIN_TOKEN) return json(res, 503, { error: "AVIS_ADMIN_TOKEN n'est pas défini dans Vercel." });
    if (!sameToken(auth, process.env.AVIS_ADMIN_TOKEN)) return json(res, 401, { error: "Mot de passe incorrect." });
    const items = [];
    let cursor;
    do {
      const page = await blob.list({ ...T, prefix: PREFIX, cursor, limit: 1000 });
      items.push(...page.blobs); cursor = page.hasMore ? page.cursor : null;
    } while (cursor && items.length < 5000);
    items.sort((a, b) => String(b.pathname).localeCompare(String(a.pathname)));
    const avis = (await Promise.all(items.slice(0, 1000).map(async (it) => {
      try {
        if (ACCESS === "public") return await (await fetch(it.url)).json();
        const r = await blob.get(it.pathname, { ...T, access: "private", useCache: false });
        return JSON.parse(await new Response(r.stream).text());
      } catch (e) { return null; }
    }))).filter(Boolean);
    return json(res, 200, { total: items.length, avis });
  }

  if (req.method === "DELETE") {
    const auth = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!sameToken(auth, process.env.AVIS_ADMIN_TOKEN)) return json(res, 401, { error: "Mot de passe incorrect." });
    const id = clean(new URL(req.url, "https://x").searchParams.get("id"), 80);
    if (!/^[0-9a-f-]+$/i.test(id)) return json(res, 400, { error: "id invalide" });
    try { await blob.del(PREFIX + id + ".json", T); } catch (e) { return json(res, 500, { error: e.message }); }
    return json(res, 200, { ok: true });
  }

  res.setHeader("Allow", "GET, POST, DELETE");
  return json(res, 405, { error: "Méthode non autorisée" });
};
