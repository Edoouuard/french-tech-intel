// Génère le site complet en fichiers statiques dans _site/, pour un hébergement sans serveur (GitHub Pages).
//   npm run static
// Les adresses restent identiques : /startup/korben est servi par startup/korben.html.
//   npm run cloudflare  (CIBLE=cloudflare) : même site, avec le serveur MCP de worker/index.js, sans bandeau.
// Non repris : le formulaire d'avis et /admin. Sur GitHub Pages, /mcp non plus : un bandeau le signale.
const fs = require("fs");
const path = require("path");
const { createPages } = require("../lib/pages.js");
const { createNonDilutif } = require("../lib/nondilutif.js");

const root = path.join(__dirname, "..");
const out = path.join(root, "_site");
const CF = process.env.CIBLE === "cloudflare";
const HOST = "www.insights-french-tech.com";
const SITE = "https://" + HOST;
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");

const ND = createNonDilutif(read("non-dilutif/data.js"));
const P = createPages(read("index.html"), require("../data/vehicles.json"), read("assets/logos.js"), ND, read("data/europe-rounds.json"));
const render = (p) => (p.startsWith("/non-dilutif") ? ND.render(p) : P.render(p));

fs.rmSync(out, { recursive: true, force: true });
const write = (rel, body) => { const f = path.join(out, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, body); };

const NOTE = (en) => `<div role="status" style="background:#FFF3CD;color:#3B2F00;padding:10px 20px;font:500 15px/1.4 system-ui,sans-serif;text-align:center">${en ? "The MCP server is temporarily offline. The site data is up to date." : "Le serveur MCP (Claude, ChatGPT) est momentanément hors ligne. Les données du site restent consultables."}</div>`;
const MCP_PAGES = new Set(["/", "/assistant-ia", "/en/mcp-server"]);
// Une image d'aperçu propre aux pages principales, l'image générale pour les milliers de fiches.
const ownOg = (p) => p.startsWith("/") && !/^\/(startup|fonds|non-dilutif\/aides|non-dilutif\/operateurs)\//.test(p);
const ogOf = (p) => (p === "/" ? "/index" : p) + ".png";

function adapt(html, p) {
  html = html
    .replace(/\s*<script\b[^>]*src="\/_vercel\/insights\/script\.js"[^>]*><\/script>/g, "")
    .replace(/ ou <button class="linkbtn"[^>]*data-avis[^>]*>[^<]*<\/button>/g, "")
    .replace("</head>", "<style>[data-avis]{display:none!important}</style></head>");
  if (!ownOg(p)) html = html.split(`${SITE}/og${ogOf(p)}`).join(`${SITE}/og/index.png`);
  if (!CF && MCP_PAGES.has(p)) html = html.replace(/<body[^>]*>/, (m) => m + NOTE(p.startsWith("/en")));
  return html;
}

// 1. Fichiers servis tels quels
fs.cpSync(path.join(root, "assets"), path.join(out, "assets"), { recursive: true });
fs.rmSync(path.join(out, "assets", "slogos"), { recursive: true, force: true });
fs.rmSync(path.join(out, "assets", "startup-logos.js"), { force: true });
fs.cpSync(path.join(root, "non-dilutif"), path.join(out, "non-dilutif"), { recursive: true });
for (const f of fs.readdirSync(root)) if (/\.png$|^manifest\.json$|^robots\.txt$|^google[0-9a-f]+\.html$|^[0-9a-f]{32}\.txt$/.test(f)) fs.copyFileSync(path.join(root, f), path.join(out, f));
if (CF) write("_headers", "/assets/*.js\n  Cache-Control: public, max-age=31536000, immutable\n/assets/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/og/*\n  Cache-Control: public, max-age=86400\n");
else { write(".nojekyll", ""); write("CNAME", HOST + "\n"); }
write("index.html", adapt(read("index.html"), "/"));
write("404.html", `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Page introuvable | Insights French Tech</title><p style="font-family:system-ui;padding:40px">Page introuvable. <a href="/">Retour à l'accueil</a></p></html>`);

// 2. Pages générées : plan du site, puis tous les liens internes rencontrés
const queue = ["/site.css", "/pages-index.json", "/sitemap.xml", "/sitemap-pages.xml", "/sitemap-fonds.xml", "/sitemap-startups.xml", "/llms.txt", "/feed.xml", "/confidentialite", "/europe",
  ...P.allSitemapUrls().map((u) => u.replace(SITE, "") || "/")];
const seen = new Set(["/"]), broken = new Set(), og = new Set(["/"]);
let n = 0;
while (queue.length) {
  const p = decodeURIComponent(queue.pop()).replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  if (seen.has(p)) continue;
  seen.add(p);
  if (/^\/(mcp|api|admin|og|_vercel)(\/|$)/.test(p)) continue;
  if (fs.existsSync(path.join(out, p)) && fs.statSync(path.join(out, p)).isFile()) continue;
  const r = render(p);
  if (r && r.redirect) { write(p.slice(1) + ".html", `<!doctype html><meta charset="utf-8"><title>Redirection</title><link rel="canonical" href="${SITE}${r.redirect}"><meta http-equiv="refresh" content="0;url=${r.redirect}">`); queue.push(r.redirect); continue; }
  if (!r || !r.body) { broken.add(p); continue; }
  n++;
  if (r.type && !/html/.test(r.type)) { write(p.slice(1), r.body); continue; }
  const html = adapt(String(r.body), p);
  write(p.slice(1) + ".html", html);
  if (ownOg(p)) og.add(p);
  for (const m of html.matchAll(/\b(?:href|src)="(\/(?!\/)[^"#?]*)/g)) if (!seen.has(m[1])) queue.push(m[1]);
}

// 3. Images d'aperçu : même code que api/og.js
(async () => {
  const handler = require("../api/og.js");
  let k = 0;
  for (const p of og) {
    let status = 200;
    const res = { setHeader() {}, status(s) { status = s; return this; }, send(b) { if (status === 200) { write("og" + ogOf(p), b); k++; } } };
    await handler({ url: "/api/og?p=" + encodeURIComponent(ogOf(p)) }, res);
    if (status !== 200) { console.error("Image d'aperçu en échec :", p); process.exitCode = 1; }
  }
  console.log(`${n} pages et fichiers générés, ${k} images d'aperçu.`);
  if (broken.size) console.log(`${broken.size} liens internes sans page :`, [...broken].slice(0, 20).join(" "));
  if (n < 1500) { console.error("Trop peu de pages : génération suspecte."); process.exitCode = 1; }
})();
