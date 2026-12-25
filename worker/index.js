// Site et serveur MCP sur Cloudflare Workers. Les pages sont des fichiers statiques (_site/) ;
// ce script ne reçoit que /mcp et les anciennes adresses /api/* et /admin/*.
// worker/data.json est généré par tools/worker-data.js à chaque publication.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import model from "../lib/model.js";
import tools from "../lib/tools.js";
import tracking from "../lib/mcp-tracking.js";
import nonDilutif from "../lib/nondilutif.js";
import VEH from "../data/vehicles.json";
import DATA from "./data.json";

// Préparé une seule fois au démarrage, puis partagé entre les requêtes.
const INS = DATA.ins;
const M = model.build(INS, VEH);
const ND = nonDilutif.createNonDilutif(DATA.nd);

// Remplit les caches au démarrage : les premières requêtes restent sous la limite de calcul.
for (const q of ["zzqx capital", "mistral ai"]) { M.didYouMean(q); M.getAcquirerFuzzy(q); M.getEuropeanFundFuzzy(q); M.globalSearch(q); }
M.fundraisingBrief({ sector: "IA", stage: "Seed", amount_eur_m: 2 }); M.getInvestorFuzzy("Kima Ventures"); M.getStartupFuzzy("Mistral AI"); M.coInvestors({ investors: ["Kima Ventures"] }); M.whatsNew({}); M.sectorTrends({}); M.deployingFunds({});
tools.warmUp();

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-expose-headers": "Mcp-Session-Id" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...CORS } });
const rpcError = (status, code, message) => json(status, { jsonrpc: "2.0", error: { code, message }, id: null });

// Mesure d'usage anonyme, lisible dans Cloudflare > Workers > Logs : outil, paramètres résumés, famille du client.
function tracker(ua) {
  let client = tracking.clientFamily("", ua);
  const log = (event, data) => console.log(JSON.stringify({ event, client, ...data }));
  return {
    setClient: (n) => { client = tracking.clientFamily(n, ua); },
    tool: (tool, args, result, ms) => log("MCP outil", { tool, params: tracking.summarizeArgs(args), result: tracking.outcome(result), ms }),
    prompt: (prompt, args) => log("MCP parcours", { prompt, params: tracking.summarizeArgs(args) }),
    connection: (i = {}) => log("MCP connexion", { client_name: String(i.name || "").slice(0, 200), client_version: String(i.version || "").slice(0, 60) }),
  };
}

async function mcp(req) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method === "GET") return json(200, { name: "insights-french-tech", transport: "streamable-http", endpoint: "/mcp", deals: INS.meta.counts.deals, latest_month: INS.meta.latest_deal_month, docs: "https://www.insights-french-tech.com/#mcp" });
  if (req.method !== "POST") return rpcError(405, -32000, "Method not allowed.");
  let body;
  try { body = await req.json(); } catch (e) { return rpcError(400, -32700, "Parse error"); }
  try {
    const tr = tracker(req.headers.get("user-agent") || "");
    const init = [].concat(body).find((m) => m && m.method === "initialize");
    if (init) { const ci = (init.params && init.params.clientInfo) || {}; tr.setClient(ci.name); tr.connection(ci); }
    const server = tools.createServer({ M: () => M, INS: () => INS, lastRefresh: () => ({ ok: true, source: "déploiement du site", at: DATA.at }), tracker: tr, ND });
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    const r = await transport.handleRequest(req, { parsedBody: body });
    const headers = new Headers(r.headers);
    for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
    return new Response(r.body, { status: r.status, headers });
  } catch (e) {
    console.error(e);
    return rpcError(500, -32603, "Internal error");
  }
}

export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    if (pathname === "/mcp" || pathname === "/mcp/") return mcp(req);
    if (pathname.startsWith("/api/") || pathname.startsWith("/admin")) return json(404, { error: "Non disponible" });
    return env.ASSETS.fetch(req);
  },
};
