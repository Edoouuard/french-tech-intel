#!/usr/bin/env node
// Récupère le texte des récapitulatifs hebdomadaires « Millions d'euros levés par les startups françaises »
// de Les Pépites Tech depuis 2024, pour rattacher chaque levée d'Insights à l'article qui l'annonce.
// Ne copie pas les articles sur le site : seuls l'URL et la date servent de source ; le texte reste dans data/techeu (branche de données).
// Usage : node tools/pepites-sync.js [--from 2024-01-01] [--out data/techeu]
"use strict";
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : def; };
const from = opt("from", "2024-01-01");
const outDir = opt("out", "data/techeu");
const BASE = "https://lespepitestech.com";
const RE = /\/blog\/(\d{4})\/(\d{2})\/(\d{2})\/[^"'#?\s]*leves-par-les-startups-francaises-semaine-[^"'#?\s]*/g;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { "user-agent": "insights-french-tech-sources (+https://www.insights-french-tech.com)" };

async function get(url) {
  for (let k = 0; k < 4; k++) {
    try { const res = await fetch(url, { headers: UA }); if (res.ok) return res.text(); } catch (e) { /* réessai */ }
    await sleep(3000 * (k + 1));
  }
  return "";
}
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

(async () => {
  const urls = new Map();
  let oldestSeen = "9999";
  for (let page = 0; page < 200 && oldestSeen >= from.slice(0, 7); page++) {
    const html = await get(`${BASE}/blog${page ? "?page=" + page : ""}`);
    if (!html) break;
    // Date médiane des articles de la page (les blocs latéraux contiennent de vieux liens).
    const dates = [...html.matchAll(/\/blog\/(\d{4})\/(\d{2})\/\d{2}\//g)].map((m) => `${m[1]}-${m[2]}`).sort();
    if (dates.length) oldestSeen = dates[Math.floor(dates.length / 2)];
    for (const m of html.matchAll(RE)) { const date = `${m[1]}-${m[2]}-${m[3]}`; if (date >= from) urls.set(BASE + m[0], date); }
    process.stderr.write(`page ${page} · ${urls.size} récaps · médiane ${oldestSeen}\n`);
    await sleep(800);
  }
  process.stderr.write("\n");
  const rows = [];
  for (const [url, date] of [...urls.entries()].sort((a, b) => a[1].localeCompare(b[1]))) {
    const html = await get(url);
    const t = text(html);
    const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || "";
    rows.push({ url, date, title: text(title), text: t.slice(0, 60000) });
    await sleep(800);
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "pepites-recaps.json"), JSON.stringify({ meta: { source: "Les Pépites Tech", from, fetchedAt: new Date().toISOString() }, rows }));
  console.log(`pepites-recaps.json : ${rows.length} récapitulatifs`);
})().catch((e) => { console.error(e); process.exit(1); });
