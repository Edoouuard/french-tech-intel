#!/usr/bin/env node
// Logos des startups françaises (exécuté par la GitHub Action, qui a accès au web).
// 1. Relit chaque récapitulatif hebdomadaire Les Pépites Tech (liste : data/techeu/pepites-recaps.json) et en tire,
//    pour chaque levée, le nom de la startup, son site (« Voir le site web ») et le logo publié dans l'article.
// 2. Pour chaque startup : icône du site (service favicon de Google, 128 px) si elle est nette, sinon le logo de l'article.
// 3. Normalise en carré 64 × 64 (WebP, fond transparent) dans <out>/startup-logos/<slug>.webp
//    et écrit <out>/startup-sites.json : [{ name, slug, site, logo, file, recap }].
// Usage : node tools/startup-logos-fetch.js [--out data/techeu] [--limit 0]
"use strict";
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf("--" + name); return i >= 0 ? args[i + 1] : def; };
const outDir = opt("out", "data/techeu");
const limit = Number(opt("limit", "0"));
const UA = { "user-agent": "insights-french-tech-logos (+https://www.insights-french-tech.com)" };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slugify = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const decode = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#0?39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();

async function fetchBuf(url, tries = 3) {
  for (let k = 0; k < tries; k++) {
    try {
      const res = await fetch(url, { headers: UA, redirect: "follow" });
      if (res.ok) return { status: res.status, type: res.headers.get("content-type") || "", buf: Buffer.from(await res.arrayBuffer()) };
      if (res.status === 404) return { status: 404, buf: null };
    } catch (e) { /* réessai */ }
    await sleep(1500 * (k + 1));
  }
  return { status: 0, buf: null };
}

// Blocs d'un récap : <h2><img alt="Nom" src="logo"> Nom</h2> … <a href="https://site/?utm_source=LesPepitesTech.com">Voir le site web</a>
function parseRecap(html) {
  const out = [];
  const parts = html.split(/<h2[^>]*>/i).slice(1);
  for (const part of parts) {
    const head = part.split(/<\/h2>/i)[0];
    const name = decode(head);
    if (!name || name.length > 80 || !/<img/i.test(head)) continue;
    const logo = (head.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || null;
    const body = part.split(/<h2/i)[0];
    const site = (body.match(/<a[^>]+href="(https?:\/\/[^"]+?)"[^>]*>\s*Voir le site/i) || [])[1] || null;
    let host = null;
    if (site) { try { host = new URL(site).hostname.replace(/^www\./, ""); } catch (e) { /* lien invalide */ } }
    out.push({ name, logo: logo && logo.startsWith("//") ? "https:" + logo : logo, site: host });
  }
  return out;
}

(async () => {
  let sharp;
  try { sharp = require("sharp"); } catch (e) { console.error("sharp manquant : npm i --no-save sharp"); process.exit(1); }
  const recapsFile = path.join(outDir, "pepites-recaps.json");
  const R = JSON.parse(fs.readFileSync(recapsFile, "utf8"));
  const recaps = (R.recaps || R.rows || R).map((r) => r.url).filter(Boolean);
  const byName = new Map();
  for (const [i, url] of recaps.entries()) {
    const page = await fetchBuf(url);
    if (!page.buf) { console.error("récap illisible", url); continue; }
    for (const e of parseRecap(page.buf.toString("utf8"))) {
      const key = slugify(e.name);
      if (!key) continue;
      const prev = byName.get(key);
      // on garde le récap le plus récent (logo et site à jour)
      byName.set(key, { ...prev, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v)), slug: key, recap: url });
    }
    if (i % 10 === 0) process.stderr.write(`récaps ${i + 1}/${recaps.length} · ${byName.size} startups\n`);
    await sleep(500);
  }

  const dir = path.join(outDir, "startup-logos");
  fs.mkdirSync(dir, { recursive: true });
  const list = [...byName.values()].slice(0, limit || undefined);
  let ok = 0;
  const square = async (buf) => sharp(buf, { animated: false }).resize(64, 64, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 86 }).toBuffer();
  // 1er passage : icônes des sites. Une icône identique chez plusieurs startups est celle d'un hébergeur
  // ou d'un créateur de sites (pas un logo) : on la remplace par le logo publié dans le récap.
  const crypto = require("crypto");
  const fav = new Map(), seen = new Map();
  for (const [i, e] of list.entries()) {
    if (!e.site) continue;
    const r = await fetchBuf(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(e.site)}&sz=128`, 2);
    if (r.status === 200 && r.buf) {
      try {
        const meta = await sharp(r.buf).metadata();
        const st = await sharp(r.buf).stats();
        if ((meta.width || 0) >= 64 && st.entropy > 0.6) {
          const h = crypto.createHash("md5").update(r.buf).digest("hex");
          fav.set(e.slug, { buf: r.buf, h }); seen.set(h, (seen.get(h) || 0) + 1);
        }
      } catch (err) { /* image illisible */ }
    }
    if (i % 100 === 0) process.stderr.write(`icônes ${i + 1}/${list.length}\n`);
    await sleep(120);
  }
  // 2e passage : écriture, logo du récap en repli
  for (const [i, e] of list.entries()) {
    const file = path.join(dir, e.slug + ".webp");
    let done = false;
    const f = fav.get(e.slug);
    if (f && seen.get(f.h) === 1) { try { fs.writeFileSync(file, await square(f.buf)); e.source = "favicon"; done = true; } catch (err) { /* image illisible */ } }
    if (!done && e.logo) {
      const lg = await fetchBuf(e.logo, 2);
      if (lg.buf) { try { fs.writeFileSync(file, await square(lg.buf)); e.source = "recap"; done = true; } catch (err) { /* image illisible */ } await sleep(120); }
    }
    if (done) { e.file = e.slug + ".webp"; ok++; } else if (fs.existsSync(file)) fs.unlinkSync(file);
    if (i % 100 === 0) process.stderr.write(`logos ${i + 1}/${list.length} · ${ok} ok\n`);
  }
  fs.writeFileSync(path.join(outDir, "startup-sites.json"), JSON.stringify({ meta: { fetchedAt: new Date().toISOString(), recaps: recaps.length, startups: list.length, logos: ok }, rows: list }, null, 0));
  console.log(`${list.length} startups, ${ok} logos`);
})();
