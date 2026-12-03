// Tableau de bord de visibilité (back-office /admin/visibilite). Toutes les requêtes demandent
// l'en-tête Authorization: Bearer <AVIS_ADMIN_TOKEN> (même mot de passe que /admin/avis).
//   GET  /api/visibilite?semaines=12  → statistiques (Vercel Web Analytics), fiches registre MCP et Glama, liste des inscriptions
//   PUT  /api/visibilite               → { id, statut } : met à jour le statut d'une inscription
// Variables : VERCEL_ANALYTICS_TOKEN (jeton d'accès Vercel en lecture, à créer sur vercel.com/account/tokens),
// BLOB_READ_WRITE_TOKEN (déjà là pour les avis) pour garder la liste des inscriptions.
const crypto = require("crypto");
const DEFAULT_LIST = require("../data/visibilite-checklist.json");

const PROJECT = process.env.VERCEL_PROJECT_ID || "prj_EhA8jiNWw5qF4RElRoyjmAzIfDId";
const TEAM = process.env.VERCEL_TEAM_ID || "team_9xhcY37xRptTBfgpwSrDVg8Z";
const LIST_PATH = "visibilite/checklist.json";
const STATUTS = ["à faire", "en cours", "fait"];

const json = (res, code, body) => { res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("Cache-Control", "no-store"); res.status(code).send(JSON.stringify(body)); };
const sameToken = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch (e) { return {}; }
}
function blobOpts() {
  const env = process.env;
  if (env.BLOB_READ_WRITE_TOKEN) return { token: env.BLOB_READ_WRITE_TOKEN };
  const k = Object.keys(env).find((x) => /READ_WRITE_TOKEN$/.test(x) && /^vercel_blob_rw_/.test(env[x] || ""));
  return k ? { token: env[k] } : null;
}

// --- Liste des inscriptions : version par défaut du dépôt, statuts modifiés gardés dans Blob (privé)
async function readSaved() {
  const opts = blobOpts();
  if (!opts) return {};
  try {
    const blob = require("@vercel/blob");
    const r = await blob.get(LIST_PATH, { ...opts, access: "private", useCache: false });
    return r && r.stream ? JSON.parse(await new Response(r.stream).text()) : {};
  } catch (e) { return {}; } // pas encore de fichier : statuts par défaut
}
async function readList() {
  const saved = await readSaved();
  return DEFAULT_LIST.map((x) => ({ ...x, ...(saved[x.id] || {}) }));
}
async function saveStatus(id, statut) {
  const opts = blobOpts();
  if (!opts) throw new Error("Stockage Blob non configuré");
  const saved = await readSaved();
  saved[id] = { statut, modifie_le: new Date().toISOString().slice(0, 10) };
  await require("@vercel/blob").put(LIST_PATH, JSON.stringify(saved), { ...opts, access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
}

// --- Vercel Web Analytics (API REST, même source que l'onglet Analytics de Vercel)
async function va(kind, by, since, until, extra = {}) {
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  if (!token) throw new Error("VERCEL_ANALYTICS_TOKEN absent");
  const u = new URL(`https://api.vercel.com/v1/query/web-analytics/${kind}/aggregate`);
  u.searchParams.set("projectId", PROJECT); u.searchParams.set("teamId", TEAM);
  [].concat(by).forEach((b) => u.searchParams.append("by", b));
  u.searchParams.set("since", since); u.searchParams.set("until", until);
  Object.entries(extra).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { Authorization: "Bearer " + token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || "Vercel " + r.status);
  return j.data || [];
}
const iso = (d) => d.toISOString().slice(0, 10);
function period(weeks) {
  const d = new Date(); d.setUTCHours(0, 0, 0, 0);
  const until = new Date(d); until.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  const since = new Date(d); since.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) - 7 * (weeks - 1));
  return { since: iso(since), until: iso(until) };
}
const settle = async (p) => { try { return { ok: true, data: await p }; } catch (e) { return { ok: false, error: e.message }; } };

async function stats(weeks) {
  const { since, until } = period(weeks);
  const [mcpWeekly, clients, tools, siteWeekly, referrers, paths, registry, glama] = await Promise.all([
    settle(va("events", ["week", "eventName"], since, until, { limit: "10" })),
    settle(va("events", ["eventData/client"], since, until, { filter: "eventName eq 'MCP connexion'", limit: "15" })),
    settle(va("events", ["eventData/tool"], since, until, { filter: "eventName eq 'MCP outil'", limit: "12" })),
    settle(va("visits", ["week"], since, until)),
    settle(va("visits", ["referrerHostname"], since, until, { limit: "50" })),
    settle(va("visits", ["requestPath"], since, until, { limit: "100" })),
    settle(fetch("https://registry.modelcontextprotocol.io/v0.1/servers?search=insights-french-tech").then((r) => r.json()).then((j) => (j.servers || []).map((s) => { const m = (s._meta && s._meta["io.modelcontextprotocol.registry/official"]) || {}; return { nom: s.server.name, version: s.server.version, statut: m.status, mis_a_jour: String(m.updatedAt || "").slice(0, 10) }; }))),
    settle(fetch("https://glama.ai/mcp/connectors/io.github.Edoouuard/insights-french-tech", { redirect: "follow" }).then((r) => ({ present: r.status === 200, code: r.status }))),
  ]);
  return { periode: { since, until, semaines: weeks }, mcpWeekly, clients, tools, siteWeekly, referrers, paths, registry, glama };
}

module.exports = async (req, res) => {
  const auth = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!process.env.AVIS_ADMIN_TOKEN) return json(res, 503, { error: "Mot de passe admin non configuré (AVIS_ADMIN_TOKEN)" });
  if (!sameToken(auth, process.env.AVIS_ADMIN_TOKEN)) return json(res, 401, { error: "Mot de passe incorrect" });
  try {
    if (req.method === "GET") {
      const w = [4, 12, 24].includes(Number(new URL(req.url, "http://x").searchParams.get("semaines"))) ? Number(new URL(req.url, "http://x").searchParams.get("semaines")) : 12;
      const [s, list] = await Promise.all([stats(w), readList()]);
      return json(res, 200, { ...s, liste: list, analytics: !!process.env.VERCEL_ANALYTICS_TOKEN, stockage: !!blobOpts() });
    }
    if (req.method === "PUT") {
      const b = await readBody(req);
      if (!DEFAULT_LIST.some((x) => x.id === b.id) || !STATUTS.includes(b.statut)) return json(res, 400, { error: "Inscription ou statut inconnu" });
      await saveStatus(b.id, b.statut);
      return json(res, 200, { ok: true });
    }
    return json(res, 405, { error: "Méthode non autorisée" });
  } catch (e) { console.error(e); return json(res, 500, { error: e.message }); }
};
