// Pages indexables (/startup/…, /fonds/…, /levees/…, /barometre, /secteur/…, /europe/…, index, sitemap.xml et llms.txt), rendues à partir
// des données d'index.html. Les URL publiques sont réécrites vers cette fonction par vercel.json ;
// le chemin demandé arrive dans le paramètre `p`. Mises en cache par le CDN jusqu'au prochain déploiement.
const fs = require("fs");
const path = require("path");
const { createPages } = require("../lib/pages.js");
const { createNonDilutif } = require("../lib/nondilutif.js");
const VEH = require("../data/vehicles.json");

let pages = null;
const read = (f) => { try { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); } catch (e) { return ""; } };
let nd = null;
const getNd = () => nd || (nd = createNonDilutif(read("non-dilutif/data.js")));
const get = () => pages || (pages = createPages(read("index.html"), VEH, read("assets/logos.js"), getNd(), read("data/europe-rounds.json")));

module.exports = (req, res) => {
  const url = new URL(req.url, "https://www.insights-french-tech.com");
  const p = url.searchParams.get("p") || url.pathname;
  let out;
  try { out = p.startsWith("/non-dilutif") ? getNd().render(p) : get().render(p); } catch (e) { console.error(e); return res.status(500).send("Erreur"); }
  if (out.redirect) { res.setHeader("Location", out.redirect); return res.status(301).end(); }
  if (!out.body) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600");
    return res.status(404).send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page introuvable | Insights French Tech</title><p style="font-family:system-ui;padding:40px">Page introuvable. <a href="/">Retour à Insights French Tech</a> · <a href="/startups">Startups</a> · <a href="/fonds">Fonds</a> · <a href="/levees">Levées</a></p>`);
  }
  res.setHeader("Content-Type", out.type || "text/html; charset=utf-8");
  res.setHeader("Cache-Control", out.immutable ? "public, max-age=604800, s-maxage=604800" : "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800");
  res.status(200).send(out.body);
};
