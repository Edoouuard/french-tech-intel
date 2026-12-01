#!/usr/bin/env node
// Rattache à chaque levée d'Insights le récapitulatif hebdomadaire Les Pépites Tech qui la cite.
// Usage : node tools/pepites-sources.js <dossier contenant pepites-recaps.json> [--dry]
// Règle : le nom de la société apparaît (mot entier, insensible aux accents) dans un récap publié
// entre 2 jours avant et 24 jours après la date de la levée ; on garde le récap le plus proche.
// Sans le montant exact dans le texte, le nom doit ouvrir une fiche du récap (« Nom 3,000,000 en Seed »).
"use strict";
const path = require("path");
const d = require("./data-io.js");

const dir = process.argv[2];
const dry = process.argv.includes("--dry");
if (!dir) { console.error("usage : node tools/pepites-sources.js <dossier> [--dry]"); process.exit(1); }
const recaps = require(path.resolve(dir, "pepites-recaps.json")).rows;

const fold = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const day = (s) => Math.round(Date.parse(s) / 864e5);
const texts = recaps.map((r) => ({ ...r, t: fold(r.text), d: day(r.date) }));
const NAME = "Les Pépites Tech";

const LD = d.load("LD_BASE");
let hit = 0;
for (const row of LD) {
  const name = fold(row.s).trim();
  if (!name || name.length < 3) continue;
  const rowDay = day(`${row.an}-${String(row.mo).padStart(2, "0")}-${String(row.j || 15).padStart(2, "0")}`);
  const span = row.j ? [-2, 24] : [-16, 40];
  const re = new RegExp(`(^|[^a-z0-9])${esc(name)}([^a-z0-9]|$)`);
  // Montant tel qu'écrit par Les Pépites Tech : « 3,000,000 » ou « 455,000,000 ».
  const amt = row.m ? Math.round(row.m * 1e6).toLocaleString("en-US") : null;
  // En-tête de fiche du récap : « Nom 23,000,000 en Serie B » (nom tel qu'écrit, suivi d'un montant).
  const exact = new RegExp(`(^|[^\\p{L}\\p{N}])${esc(String(row.s).trim())}(\\s*\\([^)]*\\))?\\s+\\d[\\d ,.]*\\s+en\\s`, "iu");
  const cands = texts.filter((r) => r.d - rowDay >= span[0] && r.d - rowDay <= span[1] && re.test(r.t) &&
    ((amt && r.t.includes(amt)) || (name.length >= 4 && exact.test(r.text))));
  if (!cands.length) continue;
  const best = cands.sort((a, b) => Math.abs(a.d - rowDay) - Math.abs(b.d - rowDay))[0];
  row.src = Array.isArray(row.src) ? row.src : [];
  if (row.src.some((x) => x.u === best.url)) continue;
  row.src.push({ n: NAME, u: best.url });
  hit++;
}
const sourced = LD.filter((r) => (r.src || []).length).length;
console.log(`Les Pépites Tech : ${hit} sources ajoutées · levées sourcées ${sourced}/${LD.length} (${Math.round((100 * sourced) / LD.length)} %)`);
if (!dry) { d.save({ LD_BASE: LD }); console.log("index.html mis à jour"); }
