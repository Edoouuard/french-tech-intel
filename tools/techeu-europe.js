#!/usr/bin/env node
// Construit data/europe-rounds.json (levées hors France, servies au site et au MCP) à partir des fichiers
// rounds-<pays>.json produits par tools/techeu-sync.js. Données Tech.eu Funding Explorer, licence CC BY 4.0 :
// l'attribution tient dans une seule mention discrète en bas de la vue Europe ; aucun lien par levée.
// Usage : node tools/techeu-europe.js <dossier> [pays…]   (défaut : UK Germany Italy Spain)
"use strict";
const fs = require("fs");
const path = require("path");

const dir = process.argv[2];
const countries = process.argv.slice(3).length ? process.argv.slice(3) : ["UK", "Germany", "Italy", "Spain"];
if (!dir) { console.error("usage : node tools/techeu-europe.js <dossier> [pays…]"); process.exit(1); }

const STAGE = { "Pre-seed": "Pre-seed", "Pre-Seed": "Pre-seed", "Growth/Late": "Growth", "Early VC": "Seed", Crowdfunding: "Crowdfunding", Seed: "Seed", "Series A": "Série A", "Series B": "Série B", "Series C": "Série C", "Series D+": "Série D+", Growth: "Growth", Debt: "Dette", Grant: "Subvention", Other: "Non précisé" };
const rows = [];
let fetchedAt = null;
for (const c of countries) {
  const f = path.resolve(dir, `rounds-${c}.json`);
  if (!fs.existsSync(f)) { console.warn(`absent : ${f}`); continue; }
  const src = JSON.parse(fs.readFileSync(f, "utf8"));
  fetchedAt = src.meta.fetchedAt;
  for (const r of src.rows) {
    if (!r.co || !r.date) continue;
    rows.push([
      r.date, r.co, r.city || "", r.country || c, STAGE[r.stage] || r.stage || "",
      r.eur ? Math.round(r.eur / 1e4) / 100 : null, // M€, 2 décimales
      (r.sectors || []).join(", "), (r.inv || []).join(" | "),
    ]);
  }
}
rows.sort((a, b) => b[0].localeCompare(a[0]));
const out = {
  meta: {
    source: "Tech.eu Funding Explorer", licence: "CC BY 4.0", licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
    sourceUrl: "https://funding.tech.eu", countries: [...new Set(rows.map((r) => r[3]))], fetchedAt, count: rows.length,
    fields: ["date", "company", "city", "country", "stage", "amount_eur_m", "sectors", "investors"],
  },
  rows,
};
fs.writeFileSync(path.resolve(__dirname, "../data/europe-rounds.json"), JSON.stringify(out));
console.log(`data/europe-rounds.json : ${rows.length} levées (${countries.join(", ")})`);
