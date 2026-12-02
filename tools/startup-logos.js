#!/usr/bin/env node
// Intègre au site les logos de startups récupérés par la GitHub Action (tools/startup-logos-fetch.js).
// Lit <dossier>/startup-sites.json et <dossier>/startup-logos/*.webp (branche data-techeu), garde les startups
// présentes dans les levées ou les opérations d'Insights, copie leurs logos dans assets/slogos/ et écrit
// assets/startup-logos.js : window.IFT_SLOGOS = { "<nom normalisé>": "<fichier>" }.
// Usage : node tools/startup-logos.js <dossier>   (ex. /tmp/techeu après git show de la branche data-techeu)
"use strict";
const fs = require("fs");
const path = require("path");
const IFT = require("../lib/insights.js");
const io = require("./data-io.js");

const dir = process.argv[2];
if (!dir) { console.error("Usage : node tools/startup-logos.js <dossier>"); process.exit(1); }
const ROOT = path.join(__dirname, "..");
const key = (n) => IFT.coreName(String(n || "").replace(/\(.*?\)/g, " "));

const sites = JSON.parse(fs.readFileSync(path.join(dir, "startup-sites.json"), "utf8")).rows.filter((r) => r.file);
const names = new Set();
io.load("LD_BASE").forEach((r) => names.add(key(r.s)));
try { io.load("MD_BASE").forEach((r) => names.add(key(r.s))); } catch (e) { /* pas d opérations */ }

// une image identique pour plusieurs startups n'est pas un logo (icône d'hébergeur, image par défaut) : on l'écarte
const crypto = require("crypto");
const hashOf = (r) => { const f = path.join(dir, "startup-logos", r.file); return fs.existsSync(f) ? crypto.createHash("md5").update(fs.readFileSync(f)).digest("hex") : null; };
const counts = new Map();
sites.forEach((r) => { r.h = hashOf(r); if (r.h) counts.set(r.h, (counts.get(r.h) || 0) + 1); });
const outDir = path.join(ROOT, "assets", "slogos");
fs.mkdirSync(outDir, { recursive: true });
const map = {};
let kept = 0;
for (const r of sites) {
  const k = key(r.name);
  if (!k || !names.has(k) || map[k] || !r.h || counts.get(r.h) > 1) continue;
  const src = path.join(dir, "startup-logos", r.file);
  if (!fs.existsSync(src)) continue;
  fs.copyFileSync(src, path.join(outDir, r.file));
  map[k] = r.file;
  kept++;
}
// supprimer les fichiers qui ne servent plus
for (const f of fs.readdirSync(outDir)) if (!Object.values(map).includes(f)) fs.unlinkSync(path.join(outDir, f));
fs.writeFileSync(path.join(ROOT, "assets", "startup-logos.js"),
  "// Généré par tools/startup-logos.js : logos des startups (icône du site ou logo publié par Les Pépites Tech), 64 px, dans assets/slogos/.\n" +
  "window.IFT_SLOGOS=" + JSON.stringify(map) + ";\n");
const total = names.size;
console.log(`${kept} logos sur ${total} startups (${Math.round((kept / total) * 100)} %)`);
