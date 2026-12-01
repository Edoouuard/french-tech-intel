#!/usr/bin/env node
// Rattache une source Tech.eu Funding Explorer (CC BY 4.0) aux levées et M&A France déjà présentes.
// Usage : node tools/techeu-sources.js <dossier contenant rounds-France.json et exits-France.json> [--dry]
// Règle : même société (nom normalisé), date à ±60 jours (±120 pour les M&A), montant compatible quand les deux sont connus.
// N'ajoute que des liens : ne modifie jamais un montant, une date ou un investisseur.
"use strict";
const path = require("path");
const d = require("./data-io.js");

const dir = process.argv[2];
const dry = process.argv.includes("--dry");
if (!dir) { console.error("usage : node tools/techeu-sources.js <dossier> [--dry]"); process.exit(1); }
const rounds = require(path.resolve(dir, "rounds-France.json")).rows;
const exits = require(path.resolve(dir, "exits-France.json")).rows;

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/&/g, " and ").replace(/\b(sas|sa|inc|ltd|gmbh|group|groupe|technologies|technology|labs?|ai|io)\b/g, " ").replace(/[^a-z0-9]+/g, "");
const day = (s) => Math.round(Date.parse(s) / 864e5);
const ymd = (r) => day(`${r.an}-${String(r.mo).padStart(2, "0")}-${String(r.j || 15).padStart(2, "0")}`);
const TECHEU = "Tech.eu Funding Explorer";
const addSrc = (row, url) => {
  row.src = Array.isArray(row.src) ? row.src : [];
  if (row.src.some((x) => x.u === url)) return false;
  row.src.push({ n: TECHEU, u: url });
  return true;
};

const byName = new Map();
for (const r of rounds) { const k = norm(r.co); if (k) (byName.get(k) || byName.set(k, []).get(k)).push(r); }

const LD = d.load("LD_BASE");
let ldHit = 0, ldAdded = 0;
for (const row of LD) {
  const cands = (byName.get(norm(row.s)) || []).filter((r) => Math.abs(day(r.date) - ymd(row)) <= 60);
  const amtOk = (r) => row.m == null || !r.eur || Math.abs(r.eur / 1e6 - row.m) <= 0.3 * Math.max(r.eur / 1e6, row.m);
  const best = cands.filter(amtOk).sort((a, b) => Math.abs(day(a.date) - ymd(row)) - Math.abs(day(b.date) - ymd(row)))[0];
  if (!best) continue;
  ldHit++;
  if (addSrc(row, best.url)) ldAdded++;
}

const exByName = new Map();
for (const r of exits) { const k = norm(r.co); if (k) (exByName.get(k) || exByName.set(k, []).get(k)).push(r); }
const MD = d.load("MD_BASE");
let mdHit = 0, mdAdded = 0;
for (const row of MD) {
  const best = (exByName.get(norm(row.s)) || []).filter((r) => Math.abs(day(r.date) - ymd(row)) <= 120)
    .sort((a, b) => Math.abs(day(a.date) - ymd(row)) - Math.abs(day(b.date) - ymd(row)))[0];
  if (!best || !best.coUrl) continue;
  mdHit++;
  if (addSrc(row, best.coUrl)) mdAdded++;
}

console.log(`Levées : ${ldHit}/${LD.length} rapprochées (${ldAdded} nouvelles sources)`);
console.log(`M&A : ${mdHit}/${MD.length} rapprochées (${mdAdded} nouvelles sources)`);
if (!dry) { d.save({ LD_BASE: LD, MD_BASE: MD }); console.log("index.html mis à jour"); }
