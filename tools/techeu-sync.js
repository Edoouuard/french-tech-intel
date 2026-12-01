#!/usr/bin/env node
// Télécharge les levées (et exits) du Tech.eu Funding Explorer, données sous licence CC BY 4.0.
// Attribution obligatoire : « Tech.eu Funding Explorer » + lien vers la page du deal (pageUrl).
// Usage : node tools/techeu-sync.js --country UK --from 2024-01-01 [--exits] [--out data/techeu]
// API : https://funding.tech.eu/api-docs (sans clé, 120 requêtes/min, 2 000/jour par IP).
"use strict";
const fs = require("fs");
const path = require("path");

const BASE = "https://funding.tech.eu/api/v1";
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : def; };
const country = opt("country", "UK");
const from = opt("from", "2024-01-01");
const outDir = opt("out", "data/techeu");
const withExits = args.includes("--exits");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, tries = 5) {
  for (let k = 0; k < tries; k++) {
    const res = await fetch(url, { headers: { "user-agent": "insights-french-tech-sync (+https://www.insights-french-tech.com)" } });
    if (res.status === 429) { await sleep((Number(res.headers.get("retry-after")) || 30) * 1000); continue; }
    if (!res.ok) { if (res.status === 400 || k === tries - 1) throw new Error(`${res.status} ${url} ${(await res.text()).slice(0, 300)}`); await sleep(3000); continue; }
    return res.json();
  }
  throw new Error("échec " + url);
}

async function walk(kind) {
  const rows = [];
  let after = null;
  for (;;) {
    const q = new URLSearchParams({ country, from, limit: "100" });
    if (after) q.set("after", after);
    const page = await get(`${BASE}/${kind}?${q}`);
    rows.push(...(page.data || []));
    process.stderr.write(`${kind} ${country}: ${rows.length}\r`);
    if (!page.nextCursor || !(page.data || []).length) break;
    after = page.nextCursor;
    await sleep(700);
  }
  process.stderr.write("\n");
  return rows;
}

const slim = (r) => ({
  id: r.id, date: r.date, stage: r.stage, raw: r.rawRoundType,
  eur: r.amountEur, native: r.amountNative, cur: r.currency,
  co: r.company && r.company.name, city: r.company && r.company.city, country: r.company && r.company.country,
  coUrl: r.company && r.company.pageUrl, sectors: (r.company && r.company.sectors) || [],
  inv: r.investors || [], url: r.pageUrl, srcDomain: r.source && r.source.domain, conf: r.confidence,
  acq: r.acquirer || r.buyer || undefined, type: r.type || r.exitType || undefined,
});

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const meta = { source: "Tech.eu Funding Explorer", licence: "CC BY 4.0", api: BASE, country, from, fetchedAt: new Date().toISOString() };
  const rounds = (await walk("rounds")).map(slim);
  fs.writeFileSync(path.join(outDir, `rounds-${country}.json`), JSON.stringify({ meta, rows: rounds }));
  console.log(`rounds-${country}.json : ${rounds.length} tours`);
  if (withExits) {
    const exits = (await walk("exits")).map((r) => ({ ...slim(r), _raw: r }));
    fs.writeFileSync(path.join(outDir, `exits-${country}.json`), JSON.stringify({ meta, rows: exits }));
    console.log(`exits-${country}.json : ${exits.length} exits`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
