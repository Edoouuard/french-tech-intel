// Pages indexables d'Insights French Tech : une page par startup, par fonds et par mois de levées,
// leurs index, le sitemap et la table de correspondance utilisée par l'application.
// Rendues côté serveur à partir des mêmes données que le site (lignes *_BASE d'index.html) et
// habillées avec la feuille de style du site (servie sur /site.css), donc identiques visuellement
// et à jour à chaque déploiement, sans fichiers générés à committer.
const I = require("./insights.js");
const { createGeoPages } = require("./pages-geo.js");
const { build } = require("./model.js");

const SITE = "https://www.insights-french-tech.com";
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MOIS_C = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const MIN_FUND_DEALS = 3; // en dessous, la fiche fonds serait trop mince pour être utile
const STAGE_ORDER = ["Pre-seed", "Seed", "Série A", "Série B", "Série C", "Growth", "Post-IPO", "Secondary", "NC"];

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slugify = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " et ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
const monthLabel = (ym) => { const [y, m] = ym.split("-"); return `${MOIS[+m - 1]} ${y}`; };
const MonthLabel = (ym) => { const l = monthLabel(ym); return l[0].toUpperCase() + l.slice(1); };
const shortDate = (d) => { const [y, m] = d.date.split("-"); return (d.day ? d.day + " " : "") + MOIS_C[+m - 1] + " " + y.slice(2); };
const amt = (m) => (m == null ? "n.c." : m >= 1000 ? "€" + (m / 1000).toFixed(m >= 10000 ? 0 : 1).replace(".", ",").replace(",0", "") + " Md" : m >= 10 ? "€" + Math.round(m) + "M" : "€" + String(Math.round(m * 10) / 10).replace(".", ",") + "M");
const amtLong = (m) => (m == null ? "montant non communiqué" : m >= 1000 ? (m / 1000).toFixed(1).replace(".", ",").replace(",0", "") + " Md€" : String(m >= 10 ? Math.round(m) : Math.round(m * 10) / 10).replace(".", ",") + " M€");
const sum = (arr) => arr.reduce((s, x) => s + (x || 0), 0);
const truncate = (s, n) => (s && s.length > n ? s.slice(0, n - 1).replace(/[\s,;:.]+\S*$/, "") + "…" : s || "");
const listFr = (a) => (a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + " et " + a[a.length - 1]);
const initials = (n) => String(n).split(/[\s-]+/).filter((w) => /[A-Za-zÀ-ÿ0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "·";
const stageColor = (s) => `var(--s${Math.min(6, Math.max(0, STAGE_ORDER.indexOf(s || "NC")))})`;
const pill = (s) => `<span class="pill"><i style="background:${stageColor(s)}"></i>${esc(s || "NC")}</span>`;

// Feuille de style du site : le bloc <style> d'index.html, complété par les styles propres aux pages.
const PAGE_CSS = `
.top .tabs a.tab{text-decoration:none}
.top .tabs a.tab[aria-current="page"]{color:var(--fg)}
.top .tabs a.tab[aria-current="page"]::after{content:"";position:absolute;left:14px;right:14px;bottom:0;height:2px;border-radius:2px;background:var(--accent)}
.top a.searchbtn{text-decoration:none}
.crumbs{font-family:var(--f-mono);font-size:.7rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-bottom:14px}
.crumbs a{color:var(--muted);text-decoration:none}.crumbs a:hover{color:var(--accent)}
.hero{display:flex;gap:18px;align-items:center;margin-bottom:10px}
.hero .av{width:64px;height:64px;border-radius:18px;font-size:1.1rem}
.view-head.pg{align-items:flex-start;margin-bottom:22px}
.view-head.pg h1{max-width:22ch}
.view-head.pg .lede{max-width:62ch;margin-top:12px;color:var(--fg);opacity:.86;font-size:1.04rem;line-height:1.6}
.head-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.tagrow{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}
a.kpi{display:block;color:inherit;text-decoration:none;cursor:default}
.kpi .v.sm{font-size:clamp(1.5rem,2.6vw,2rem)}
.sec{margin-top:16px}
a.tr{color:inherit;text-decoration:none}
.t-pdeals{grid-template-columns:72px minmax(0,2fr) 96px 80px minmax(0,2.6fr)}
.t-year{grid-template-columns:150px 80px 100px 110px minmax(0,1fr)}
.t-rank{grid-template-columns:36px minmax(0,2fr) repeat(3,minmax(0,1fr))}
.t-rank:has(> span:nth-child(4):last-child){grid-template-columns:36px minmax(0,2fr) repeat(2,minmax(0,1fr))}
.t-sec{grid-template-columns:minmax(0,1fr) 100px 110px}
.t-sec4{grid-template-columns:minmax(0,1.4fr) repeat(3,minmax(0,1fr))}
.t-sec4 small{color:var(--muted)}
.facts{margin:0;padding:0;list-style:none;display:grid;gap:10px}
.facts li{padding:12px 14px;border-left:3px solid var(--accent);background:color-mix(in srgb,var(--accent) 5%,transparent);font-size:1rem;line-height:1.5}
.faq details{border-top:1px solid var(--line);padding:12px 0}
.faq summary{cursor:pointer;font-weight:600;list-style:none}
.faq summary::-webkit-details-marker{display:none}
.faq summary::before{content:"+";display:inline-block;width:1.2em;color:var(--accent)}
.faq details[open] summary::before{content:"–"}
.faq p{margin:8px 0 0 1.2em;color:var(--muted)}
@media (max-width:700px){.t-year{grid-template-columns:90px 60px 90px}.t-year>span:nth-child(4),.t-year>span:nth-child(5){display:none}.t-sec4{grid-template-columns:minmax(0,1fr) 90px}.t-sec4>span:nth-child(n+3){display:none}}
.t-pstart{grid-template-columns:72px 96px 80px minmax(0,3fr)}
@media (max-width:860px){.t-pdeals,.t-pstart{grid-template-columns:minmax(0,1fr) auto;gap:4px 12px}.t-pdeals>:nth-child(1),.t-pstart>:nth-child(1){grid-column:1/-1}.t-pdeals>.inv,.t-pstart>.inv{grid-column:1/-1}}
.inv a{color:var(--signal);text-decoration:none}.inv a:hover{text-decoration:underline}
.tl{position:relative;padding-left:22px}
.tl::before{content:"";position:absolute;left:6px;top:8px;bottom:8px;width:2px;background:var(--line-strong);border-radius:2px}
.tl-it{position:relative;padding:4px 0 18px}
.tl-it::before{content:"";position:absolute;left:-21px;top:9px;width:12px;height:12px;border-radius:50%;background:var(--bg-2);border:3px solid var(--accent)}
.tl-it .when{font-family:var(--f-mono);font-size:.72rem;color:var(--muted);letter-spacing:.04em}
.tl-it .what{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin:4px 0 6px}
.tl-it .what b{font-family:var(--f-display);font-size:1.5rem;font-weight:500;letter-spacing:-.03em}
.tl-it p{font-size:.92rem;line-height:1.55;opacity:.86;max-width:70ch}
.tl-it .inv{margin-top:8px;font-size:.86rem;color:var(--muted)}
a.chip{text-decoration:none;display:inline-flex;align-items:center;gap:6px}
a.chip:hover{color:var(--fg);border-color:var(--fg)}
.chip .n{font-family:var(--f-mono);font-size:.7rem;color:var(--accent)}
a.icard{color:inherit;text-decoration:none}
.cta{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:16px;align-items:center;padding:18px 20px;border:1px solid color-mix(in srgb,var(--accent) 45%,var(--line));border-radius:var(--r);background:linear-gradient(120deg,color-mix(in srgb,var(--accent) 12%,var(--bg-2)),var(--bg-2) 60%)}
.cta .ic{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--fg);color:var(--bg)}
.cta b{font-family:var(--f-display);font-size:1.05rem}.cta p{font-size:.88rem;color:var(--muted);margin-top:2px}
@media (max-width:700px){.cta{grid-template-columns:1fr}.cta .ic{display:none}}
.mbars{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:6px;align-items:end;height:150px;margin-top:6px}
.mbars a{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%;text-decoration:none;color:var(--muted);font-family:var(--f-mono);font-size:.64rem}
.mbars a i{display:block;width:100%;border-radius:6px 6px 2px 2px;background:linear-gradient(180deg,var(--signal),color-mix(in srgb,var(--signal) 45%,transparent));min-height:3px;transition:filter .2s}
.mbars a:hover{color:var(--fg)}.mbars a:hover i{filter:brightness(1.2)}
.mbars a.cur i{background:linear-gradient(180deg,var(--accent),color-mix(in srgb,var(--accent) 45%,transparent))}
.mbars a span.n{color:var(--fg)}
.mbars a.empty{pointer-events:none;opacity:.35}
.pnav{display:flex;justify-content:space-between;gap:10px;margin-top:16px;flex-wrap:wrap}
.search-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.search-row .input{flex:1 1 280px;font-size:1rem;padding:12px 14px}
.letters{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px}
.letters a{font-family:var(--f-mono);font-size:.74rem;min-width:28px;height:28px;display:grid;place-items:center;border:1px solid var(--line);border-radius:8px;color:var(--muted);text-decoration:none}
.letters a:hover{border-color:var(--accent);color:var(--fg)}
.lgroup h3{font-family:var(--f-mono);font-size:.8rem;color:var(--accent);margin:18px 0 4px;letter-spacing:.1em}
a.lrow{color:inherit;text-decoration:none}
.lrow .v.muted{color:var(--muted)}
.count{font-family:var(--f-mono);font-size:.74rem;color:var(--muted)}
[data-hide]{display:none!important}
.mcp-ask{font-size:.9rem;color:var(--muted);margin-top:10px}.mcp-ask code{font-family:var(--f-mono);font-size:.8rem;color:var(--fg);background:var(--bg-3);padding:2px 6px;border-radius:6px}

[data-style="edito"] .crumbs{font-family:var(--f-body);font-weight:700;letter-spacing:.14em;color:var(--fg)}
[data-style="edito"] .top .tabs a.tab[aria-current="page"]{color:var(--accent);opacity:1}
[data-style="edito"] .top .tabs a.tab[aria-current="page"]::after{border-radius:0;height:3px;left:0;right:0}
[data-style="edito"] .cta{background:transparent;border:0;border-block:3px double var(--fg);border-radius:0}
[data-style="edito"] .cta .ic{border-radius:0;background:var(--accent);color:var(--accent-ink)}
[data-style="edito"] .hero .av,[data-style="edito"] .letters a{border-radius:0}
[data-style="edito"] .tl-it .what b{font-weight:400}
[data-style="edito"] .tl-it::before{border-radius:0;border:0;background:var(--accent);width:9px;height:9px;left:-19px;top:11px}
[data-style="edito"] .mbars a i{border-radius:0;background:var(--fg)}
[data-style="edito"] .mbars a.cur i{background:var(--accent)}
[data-style="edito"] .lgroup h3{font-family:var(--f-display);font-size:1.6rem;color:var(--fg);letter-spacing:-.02em;border-bottom:2px solid var(--fg);padding-bottom:4px}
[data-style="edito"] .chip .n{color:var(--fg);font-weight:700}
[data-style="bento"] .top .tabs a.tab[aria-current="page"]{background:var(--fg);color:var(--bg)}
[data-style="bento"] .top .tabs a.tab[aria-current="page"]::after{display:none}
[data-style="bento"] .cta{border:0;border-radius:var(--r);background:var(--fg);color:var(--bg);padding:24px}
[data-style="bento"] .cta p{color:color-mix(in srgb,var(--bg) 72%,transparent)}
[data-style="bento"] .cta .ic{background:var(--coral);color:#0E0E10;border-radius:16px}
[data-style="bento"] .cta .btn{background:var(--bg);color:var(--fg)}
[data-style="bento"] .hero .av{border-radius:20px}
[data-style="bento"] .letters a{border:0;border-radius:99px;background:var(--bg-2)}
[data-style="bento"] .letters a:hover{background:var(--fg);color:var(--bg)}
[data-style="bento"] .mbars a i{border-radius:10px;background:var(--fg)}
[data-style="bento"] .mbars a.cur i{background:var(--accent)}
[data-style="bento"] .lgroup h3{font-family:var(--f-display);font-size:2.1rem;font-weight:800;color:var(--accent);letter-spacing:0}
[data-style="bento"] .view-head.pg .lede{font-size:1.1rem}
[data-style="bento"] .tl-it .what b{font-weight:800;letter-spacing:0}
[data-style="bento"] .search-row .input{border-radius:99px;background:var(--bg-2)}
`;

function createPages(html, VEH, logosJs, ND, EU) {
  const INS = I.parse(html);
  const M = build(INS, VEH);
  const D = INS.deals.filter((d) => d.company && d.date);
  const GENERIC = /^(business angels?|angels?|fondateurs?|founders?|family offices?|nc|nd|non communiqu.*|non divulgu.*|investisseurs? historiques?|actionnaires historiques.*|existing investors|undisclosed|dirigeants|management|autres?)$/i;
  const siteCss = (() => { const m = html.match(/<style>([\s\S]*?)<\/style>/); return (m ? m[1] : "") + PAGE_CSS; })();

  // Logos des investisseurs (même clé que l'application : nom réduit à son cœur, sans parenthèses)
  let LOGOS = {};
  if (logosJs) { const i = logosJs.indexOf("{"), j = logosJs.lastIndexOf("}"); try { LOGOS = JSON.parse(logosJs.slice(i, j + 1)); } catch (e) { LOGOS = {}; } }
  const logoKey = (n) => I.coreName(String(n || "").replace(/\(.*?\)/g, " "));
  // Les logos sont servis à part (/logo/<clé>, cache long) pour garder des pages légères.
  const avatar = (name, cls = "av") => { const k = logoKey(name); return LOGOS[k] ? `<span class="${cls} has-logo"><img src="/logo/${encodeURIComponent(k)}" alt="" loading="lazy" width="32" height="32"></span>` : `<span class="${cls}">${esc(initials(name))}</span>`; };
  const logoFile = (k) => { const src = LOGOS[k]; const m = src && src.match(/^data:([^;,]+);base64,(.*)$/); return m ? { type: m[1], body: Buffer.from(m[2], "base64"), immutable: true } : null; };

  // --- Startups : un slug unique par société (variantes de casse et d'accents regroupées)
  const startups = new Map(); // slug -> { name, deals }
  const startupSlug = new Map(); // norm(name) -> slug
  for (const d of D) {
    const k = I.norm(d.company);
    let slug = startupSlug.get(k);
    if (!slug) {
      slug = slugify(d.company);
      let n = 2; while (startups.has(slug)) slug = slugify(d.company) + "-" + n++;
      startupSlug.set(k, slug);
      startups.set(slug, { name: d.company, deals: [] });
    }
    startups.get(slug).deals.push(d);
  }
  const startupUrl = (name) => { const s = startupSlug.get(I.norm(name)); return s ? `/startup/${s}` : null; };

  // --- Fonds : entités investisseurs du modèle, hors business angels individuels et noms génériques
  const funds = new Map(); // slug -> { key, name, info }
  const fundByName = new Map();
  for (const e of M.listInvestors({ limit: 100000 })) {
    if (!e || !e.name || GENERIC.test(e.name.trim()) || (e.deals || []).length < MIN_FUND_DEALS) continue;
    const info = M.getInvestor(e.name);
    if (!info || /business angel/i.test(info.type || "")) continue;
    let slug = slugify(e.name), n = 2;
    while (funds.has(slug)) slug = slugify(e.name) + "-" + n++;
    funds.set(slug, { key: e.key, name: e.name, info, deals: e.deals || [] });
    fundByName.set(info.name, slug);
  }
  const fundUrlCache = new Map();
  const fundUrl = (name) => {
    if (fundUrlCache.has(name)) return fundUrlCache.get(name);
    let url = null;
    const info = GENERIC.test(String(name).trim()) ? null : M.getInvestor(name);
    if (info && fundByName.has(info.name)) url = `/fonds/${fundByName.get(info.name)}`;
    fundUrlCache.set(name, url);
    return url;
  };

  // --- Liens croisés avec la section non dilutive (/non-dilutif)
  const ND_STAGE = { "Pre-seed": "amorcage", Seed: "seed", "Série A": "serie-a", "Série B": "croissance", "Série C": "croissance", Growth: "croissance" };
  const ND_SECTOR = { IA: "numerique", SaaS: "numerique", FinTech: "numerique", InsurTech: "numerique", "E-commerce": "numerique", Cybersécurité: "numerique", Cybersecurity: "numerique", "Cloud & Data": "numerique", EdTech: "numerique", HRTech: "numerique", LegalTech: "numerique", PropTech: "numerique", DeepTech: "deeptech", Quantique: "deeptech", SpaceTech: "deeptech", Aerospace: "deeptech", "Semi-conducteurs": "deeptech", MedTech: "sante", Biotech: "sante", HealthTech: "sante", GreenTech: "environnement", Energy: "environnement", "Circular Economy": "environnement", AgriTech: "environnement", FoodTech: "environnement", "Industry 4.0": "industrie", Robotics: "industrie", Defense: "industrie", Mobility: "industrie", ConTech: "industrie", ConstructionTech: "industrie" };
  const ndFor = (stage, sector) => {
    if (!ND) return null;
    const st = ND_STAGE[stage] || null, se = ND_SECTOR[sector] || null;
    const list = ND.search({ stage: st || undefined, sector: se || undefined }).filter((x) => x.category !== "Venture debt & RBF" || st === "serie-a" || st === "croissance");
    const qs = new URLSearchParams(Object.fromEntries([["stade", st], ["secteur", se]].filter(([, v]) => v))).toString();
    return { list: list.sort((a, b) => (b.max_eur || 0) - (a.max_eur || 0)).slice(0, 6), url: "/non-dilutif/explorer" + (qs ? "?" + qs : ""), st, se };
  };
  const ndOperatorFor = (name) => {
    if (!ND) return null;
    const n = I.norm(name).replace(/\b(europe|capital|partners|ventures|group|groupe|sa|sas)\b/g, "").trim();
    if (!n) return null;
    for (const o of ND.data.fournisseurs) { const on = I.norm(o.nom).replace(/\(.*?\)/g, "").replace(/\b(europe|capital|partners|ventures|group|groupe|sa|sas)\b/g, "").trim(); if (on && (on === n || (on.length > 4 && n.startsWith(on)) || (n.length > 4 && on.startsWith(n)))) return o; }
    return null;
  };
  const ndPanel = (title, note, items, moreUrl, moreLabel) => items.length ? panel(title, note, `<div class="table">${items.map((x) => `<a class="tr row" href="${x.page.replace(SITE, "")}" style="grid-template-columns:minmax(0,2fr) minmax(0,1.2fr) minmax(0,1fr)"><span class="nm">${esc(x.name)}<small>${esc(x.operator)} · ${esc(x.form || x.category)}</small></span><span class="inv">${esc(x.amount)}</span><span class="inv">${esc(x.stages)}</span></a>`).join("")}</div><p style="margin-top:12px"><a class="btn sm" href="${moreUrl}">${moreLabel}</a></p>`) : "";

  // --- Mois
  const months = new Map();
  for (const d of D) (months.get(d.date) || months.set(d.date, []).get(d.date)).push(d);
  const monthKeys = [...months.keys()].sort().reverse();
  const LATEST = INS.meta.latest_deal_month || monthKeys[0];
  const byRecent = (a, b) => (b.date || "").localeCompare(a.date || "") || (b.day || 0) - (a.day || 0);

  // ---------- gabarit commun
  const BRAND = `<span class="lg lg-edito"><b>Insights<i>.</i></b><small>FRENCH TECH</small></span><span class="lg lg-bento"><span class="dot">ı</span>nsights</span>`;
  const MCP_SVG = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h10M4 18h7"/><path d="m16 15 3 3-3 3"/></svg>`;
  const TABS = [["/", "Vue d'ensemble", "home"], ["/barometre", "Baromètre", "barometre"], ["/levees", "Levées par mois", "levees"], ["/startups", "Startups", "startups"], ["/fonds", "Fonds", "fonds"], ["/non-dilutif", "Non-dilutif", "nd"], ["/assistant-ia", "MCP", "mcp"]];

  function page({ path, title, description, h1, lede = "", crumbs = [], head = "", body, jsonld = [], app = "/", nav, script = "", lang = "fr", alternates = null }) {
    const url = SITE + path;
    const ld = [{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ name: "Insights French Tech", path: "/" }, ...crumbs].map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: SITE + c.path })) }, ...jsonld];
    return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<script>(function(){var r=document.documentElement,t=null,s=null;try{t=localStorage.getItem("ift-theme");s=localStorage.getItem("ift-style")}catch(e){}if(t)r.dataset.theme=t;r.dataset.style=(s==="bento"||s==="edito")?s:"edito"})()</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
${alternates ? Object.entries(alternates).map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${h}">`).join("") + `<link rel="alternate" hreflang="x-default" href="${SITE}${alternates.fr}">` : ""}
<link rel="alternate" type="application/rss+xml" title="Levées de fonds French Tech" href="/feed.xml">
<meta property="og:type" content="website"><meta property="og:site_name" content="Insights French Tech"><meta property="og:locale" content="${lang === "en" ? "en_GB" : "fr_FR"}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og${path === "/" ? "/index" : path}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${SITE}/og${path === "/" ? "/index" : path}.png"><meta name="theme-color" content="#0A1D30">
<link rel="icon" href="/icon-192.png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.json">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alegreya:ital,wght@0,400..900;1,400..900&family=Alegreya+Sans:ital,wght@0,400;0,500;0,700;0,800;1,400&family=Big+Shoulders+Display:wght@500;600;700;800;900&family=Familjen+Grotesk:ital,wght@0,400..700;1,400..700&family=JetBrains+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="/site.css">
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head><body>
<header class="top"><div class="wrap">
  <div class="top-row">
    <a class="brand" href="/" aria-label="Insights French Tech, accueil">${BRAND}</a>
    <span class="live">Mis à jour chaque lundi</span>
    <a class="searchbtn" href="/startups#q" aria-label="Rechercher"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Startup, fonds…</span></a>
    <div class="stylesw" id="styleSw" role="group" aria-label="Style du site"><button type="button" data-style-set="edito" aria-pressed="true">Édito</button><button type="button" data-style-set="bento" aria-pressed="false">Bento</button></div>
    <button class="themebtn" id="themeBtn" type="button" aria-label="Changer de thème"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/></svg></button>
  </div>
  <nav class="tabs" aria-label="Sections">${TABS.map(([href, label, key]) => `<a class="tab" href="${href}"${key === nav ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("")}</nav>
</div></header>
<main class="wrap">
  ${crumbs.length ? `<nav class="crumbs" aria-label="Fil d'Ariane"><a href="/">Accueil</a>${crumbs.map((c, i) => " / " + (i < crumbs.length - 1 ? `<a href="${c.path}">${esc(c.name)}</a>` : esc(c.name))).join("")}</nav>` : ""}
  <div class="view-head pg"><div>${head}<h1>${h1}</h1>${lede ? `<p class="lede">${lede}</p>` : ""}${app ? `<div class="head-acts"><a class="btn btn-primary sm" href="${esc(app)}">Ouvrir dans l'application →</a></div>` : ""}</div></div>
  ${body}
  <div class="cta sec"><span class="ic">${MCP_SVG}</span><div><b>Interrogez ces données depuis Claude ou ChatGPT</b><p>Branchez le serveur MCP d'Insights French Tech : votre assistant cherche lui-même les levées, les fonds et les comparables.</p></div><a class="btn sm" href="/assistant-ia">Comment ça marche →</a></div>
</main>
<footer><div class="wrap"><span>Insights French Tech · levées, exits, fonds VC et PE de la French Tech, à partir de sources publiques. Données à jour : ${esc(monthLabel(LATEST))}.</span><span><a href="/barometre">Baromètre</a> · <a href="/levees-de-la-semaine">Cette semaine</a> · <a href="/classements">Classements</a> · <a href="/donnees">Données</a> · <a href="/en">English</a> · <a href="/confidentialite">Confidentialité</a> · <a href="/secteurs">Secteurs</a> · <a href="/europe">Europe</a> · <a href="/levees/${CUR}">Levées ${CUR}</a> · <a href="/levees">Levées par mois</a> · <a href="/startups">Startups</a> · <a href="/fonds">Fonds</a> · <a href="/assistant-ia">MCP</a> · Fait par <a href="https://www.linkedin.com/in/edouard-guillermain/" target="_blank" rel="noopener">Edouard Guillermain</a></span></div></footer>
<script>(function(){var r=document.documentElement,b=[].slice.call(document.querySelectorAll("[data-style-set]"));function a(v){r.dataset.style=v;b.forEach(function(x){x.setAttribute("aria-pressed",String(x.dataset.styleSet===v))})}a(r.dataset.style);b.forEach(function(x){x.addEventListener("click",function(){a(x.dataset.styleSet);try{localStorage.setItem("ift-style",x.dataset.styleSet)}catch(e){}})})})();
document.getElementById("themeBtn").addEventListener("click",function(){var r=document.documentElement,c=r.dataset.theme||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"),n=c==="light"?"dark":"light";r.dataset.theme=n;try{localStorage.setItem("ift-theme",n)}catch(e){}});${script}</script>
</body></html>`;
  }

  const kpi = (k, v, s, cls = "c3", small = false) => `<div class="kpi ${cls}"><span class="k">${esc(k)}</span><span class="v${small ? " sm" : ""}">${esc(v)}</span>${s ? `<span class="s">${esc(s)}</span>` : ""}</div>`;
  const panel = (title, note, inner, cls = "") => `<section class="panel sec ${cls}"><div class="ph"><h3>${title}</h3>${note ? `<p>${note}</p>` : ""}</div>${inner}</section>`;
  const invLinks = (list) => list.map((n) => { const u = fundUrl(n); return u ? `<a href="${u}">${esc(n)}</a>` : esc(n); }).join(", ");
  const dealTable = (deals) => `<div class="table"><div class="tr head t-pdeals"><span>Date</span><span>Startup</span><span>Stade</span><span class="r">Montant</span><span>Investisseurs</span></div>${deals.map((d) => {
    const su = startupUrl(d.company);
    return `<a class="tr row t-pdeals" href="${su || "#"}"><span class="dt">${esc(shortDate(d))}</span><span class="nm">${esc(d.company)}<small>${esc(d.sector_raw || "")}${d.pitch ? " · " + esc(truncate(d.pitch, 90)) : ""}</small></span><span>${pill(d.stage_raw)}</span><span class="r amt">${esc(amt(d.amount_eur_m))}</span><span class="inv">${esc(d.investors.join(", "))}</span></a>`;
  }).join("")}</div>`;
  const hbars = (rows, fmt = (n) => n, link = () => null) => { const mx = Math.max(1, ...rows.map((r) => r[1])); return rows.map(([k, n]) => { const u = link(k); const inner = `<span>${esc(k)}</span><span class="t"><i style="width:${Math.max(2, (n / mx) * 100).toFixed(1)}%"></i></span><span class="r">${esc(fmt(n))}</span>`; return u ? `<a class="hbar" href="${u}" style="color:inherit;text-decoration:none">${inner}</a>` : `<div class="hbar" style="cursor:default">${inner}</div>`; }).join(""); };
  const stageBar = (deals) => {
    const c = {}; deals.forEach((d) => { const s = STAGE_ORDER.includes(d.stage_raw) ? d.stage_raw : "NC"; c[s] = (c[s] || 0) + 1; });
    const rows = STAGE_ORDER.filter((s) => c[s]).map((s) => [s, c[s]]);
    const tot = sum(rows.map((r) => r[1]));
    return `<div class="stagebar">${rows.map(([s, n]) => `<div style="flex:${n};background:${stageColor(s)};cursor:default" title="${esc(s)} : ${n}">${n / tot > 0.08 ? n : ""}</div>`).join("")}</div><div style="margin-top:10px">${rows.map(([s, n]) => `<div class="srow" style="cursor:default"><i style="background:${stageColor(s)}"></i><span>${esc(s)}</span><span class="r">${n}</span><span class="r">${Math.round((n / tot) * 100)} %</span></div>`).join("")}</div>`;
  };
  const chips = (names, withCount = null) => `<div class="chips">${names.map((n) => { const u = fundUrl(n); const cnt = withCount ? `<span class="n">${withCount(n)}</span>` : ""; return u ? `<a class="chip chip-logo" href="${u}">${avatar(n, "av xs")}${esc(n)}${cnt}</a>` : `<span class="chip chip-logo" style="cursor:default">${avatar(n, "av xs")}${esc(n)}${cnt}</span>`; }).join("")}</div>`;

  // Badge à poser sur le site d'une startup ou d'un fonds (lien retour vers sa fiche)
  const badgeSvg = (line1, line2) => `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="48" viewBox="0 0 240 48" role="img" aria-label="${esc(line1 + " " + line2)}"><rect x=".5" y=".5" width="239" height="47" rx="6" fill="#fff" stroke="#111"/><rect x="0" y="0" width="6" height="48" rx="3" fill="#C8231A"/><text x="18" y="20" font-family="Georgia,serif" font-size="14" font-weight="700" fill="#111">Insights<tspan fill="#C8231A">.</tspan> <tspan font-family="Helvetica,Arial,sans-serif" font-size="9" letter-spacing="1.5">FRENCH TECH</tspan></text><text x="18" y="37" font-family="Helvetica,Arial,sans-serif" font-size="11.5" fill="#444">${esc(line2)}</text></svg>`;
  const badgePanel = (kind, slug, name) => { const page = `${SITE}/${kind}/${slug}`, img = `${SITE}/badge/${kind}/${slug}.svg`; return `<details class="panel sec" style="padding:16px 20px"><summary style="cursor:pointer;font-weight:600">Vous êtes ${esc(name)} ? Ajoutez ce badge à votre site</summary><p style="margin:14px 0"><a href="${page}"><img src="/badge/${kind}/${slug}.svg" alt="${esc(name)} sur Insights French Tech" width="240" height="48"></a></p><p class="muted" style="font-size:.85rem">Copiez ce code dans votre site (page presse, pied de page, page investisseurs) :</p><pre style="white-space:pre-wrap;word-break:break-all;font-family:'JetBrains Mono',monospace;font-size:.78rem;background:rgba(127,127,127,.08);padding:12px;border-radius:8px">${esc(`<a href="${page}"><img src="${img}" alt="${name} sur Insights French Tech" width="240" height="48"></a>`)}</pre></details>`; };

  // ---------- pages
  function startupPage(slug) {
    const s = startups.get(slug);
    if (!s) return null;
    const deals = s.deals.slice().sort(byRecent);
    const info = M.getStartup(s.name) || {};
    const pitch = info.pitch || deals.find((d) => d.pitch)?.pitch || "";
    const total = sum(deals.map((d) => d.amount_eur_m));
    const last = deals[0], first = deals[deals.length - 1];
    const investors = [...new Set(deals.flatMap((d) => d.investors))].filter((x) => !GENERIC.test(x));
    const sector = last.sector_raw || info.sector || "";
    const exits = (info.exits || []).filter((o) => o.acquirer);
    const peers = D.filter((d) => d.sector_raw === sector && I.norm(d.company) !== I.norm(s.name)).sort(byRecent).slice(0, 8);
    const desc = `${s.name}${sector ? ` (${sector})` : ""} : ${deals.length > 1 ? `${deals.length} levées de fonds` : "levée de fonds"}${total ? `, ${amtLong(total)} au total` : ""}. Dernier tour : ${last.stage_raw || "tour"} ${last.amount_eur_m != null ? "de " + amtLong(last.amount_eur_m) + " " : ""}en ${monthLabel(last.date)}${last.investors.length ? " avec " + listFr(last.investors.slice(0, 3)) : ""}.`;
    const timeline = `<div class="tl">${deals.map((d) => `<div class="tl-it"><div class="when">${esc(d.day ? `${d.day} ${monthLabel(d.date)}` : MonthLabel(d.date))}</div><div class="what"><b class="amt">${esc(amtLong(d.amount_eur_m))}</b>${pill(d.stage_raw)}</div>${d.pitch && d.pitch !== pitch ? `<p>${esc(d.pitch)}</p>` : ""}${d.investors.length ? `<div class="inv">Avec ${invLinks(d.investors)}</div>` : ""}${d.sources.length ? `<div class="inv">Source : ${d.sources.map((x) => `<a href="${esc(x.url)}" rel="nofollow noopener">${esc(x.name)}</a>`).join(", ")}</div>` : ""}</div>`).join("")}</div>`;
    const body = `<div class="grid">${kpi("Total levé", total ? amtLong(total) : "n.c.", "montants communiqués")}${kpi("Tours recensés", String(deals.length), deals.length > 1 ? `depuis ${monthLabel(first.date)}` : monthLabel(first.date))}${kpi("Dernier tour", last.stage_raw || "NC", MonthLabel(last.date), "c3", true)}${kpi("Investisseurs", String(investors.length), "fonds et business angels cités", "c3")}</div>
<div class="grid">
  ${panel(`Historique des levées de ${esc(s.name)}`, "du plus récent au plus ancien", timeline, "c7")}
  ${panel(`Investisseurs de ${esc(s.name)}`, investors.length ? `${investors.length} au capital` : "", investors.length ? chips(investors) : `<p class="muted">Investisseurs non communiqués.</p>`, "c5")}
</div>
${exits.length ? panel("Opérations de M&amp;A", "", `<div class="table">${exits.map((o) => `<div class="tr t-pstart" style="grid-template-columns:90px minmax(0,1fr) 90px"><span class="dt">${esc(o.date ? MonthLabel(o.date) : "n.c.")}</span><span class="nm">${esc(o.type || "Opération")} par ${esc(o.acquirer)}</span><span class="r amt">${esc(amt(o.amount_eur_m))}</span></div>`).join("")}</div>`) : ""}
${(() => { const nd = ndFor(last.stage_raw, sector); return nd ? ndPanel("Financements non dilutifs possibles", `pour une startup ${esc(last.stage_raw || "")} ${sector ? "en " + esc(sector) : ""} · Insights French Tech`, nd.list, nd.url, "Voir toutes les aides adaptées →") : ""; })()}
${badgePanel("startup", slug, s.name)}
${peers.length ? panel(`Autres levées récentes en ${esc(sector)}`, `<a href="/levees/${last.date}">Toutes les levées de ${esc(monthLabel(last.date))} →</a>`, dealTable(peers)) : ""}`;
    return page({
      path: `/startup/${slug}`, app: "/#startup:" + encodeURIComponent(s.name), nav: "startups",
      title: `${s.name} : levées de fonds, investisseurs et montants | Insights French Tech`,
      description: truncate(desc, 158), h1: `${esc(s.name)} : <em>levées de fonds</em>`,
      head: `<div class="tagrow" style="margin:0 0 12px">${sector ? `<span class="tag">${esc(sector)}</span>` : ""}${pill(last.stage_raw)}</div>`,
      lede: esc(pitch), crumbs: [{ name: "Startups", path: "/startups" }, { name: s.name, path: `/startup/${slug}` }], body,
      jsonld: [{ "@context": "https://schema.org", "@type": "Organization", name: s.name, description: pitch || undefined, url: SITE + `/startup/${slug}`, funder: investors.slice(0, 20).map((n) => ({ "@type": "Organization", name: n })) }],
    });
  }

  function fundPage(slug) {
    const f = funds.get(slug);
    if (!f) return null;
    const v = f.info;
    const recent = (v.recent_deals || []).slice(0, 25);
    const obs = (v.thesis && v.thesis.observed) || {};
    const act = v.activity || {};
    const co = (v.frequent_coinvestors || []).slice(0, 16);
    const largest = (v.largest_deals || []).slice(0, 8);
    const asDeal = (x) => ({ company: x.company, date: x.date, day: null, stage_raw: x.stage, amount_eur_m: x.amount_eur_m, sector_raw: x.sector, investors: x.investors || [], pitch: x.pitch });
    const years = Object.entries(act.by_year || {}).sort((a, b) => a[0].localeCompare(b[0]));
    const stages = (act.by_stage || []).slice(0, 7), sectors = (act.by_sector || []).slice(0, 8);
    const mainSt = (obs.main_stages || []).map((x) => `${x.name} (${x.share_pct} %)`), mainSe = (obs.main_sectors || []).map((x) => `${x.name} (${x.share_pct} %)`);
    const desc = `${v.name} : ${v.deals_tracked} investissements recensés dans des startups françaises, dont ${v.deals_last_12m} sur 12 mois.${mainSt.length ? " Stades : " + mainSt.slice(0, 2).join(", ") + "." : ""}${mainSe.length ? " Secteurs : " + mainSe.slice(0, 2).join(", ") + "." : ""} Derniers deals et co-investisseurs.`;
    const lede = [v.focus && v.focus !== "Tous secteurs" ? esc(v.focus) : "", mainSt.length ? `Investit surtout en ${esc(listFr((obs.main_stages || []).slice(0, 2).map((x) => x.name)))}` : "", mainSe.length ? `principalement ${esc(listFr((obs.main_sectors || []).slice(0, 2).map((x) => x.name)))}` : ""].filter(Boolean).join(", ") + (mainSt.length || mainSe.length ? "." : "");
    // Texte propre à chaque fonds (résumé, portefeuille complet, FAQ) : du contenu unique pour l'indexation
    const pf = new Map();
    (f.deals || []).slice().sort(byRecent).forEach((d) => { const k = I.norm(d.company); if (!pf.has(k)) pf.set(k, d); });
    const portfolio = [...pf.values()];
    const lastD = portfolio[0];
    const topCo = co.slice(0, 3).map((c) => c.name);
    const tick = v.ticket_eur_m && /^[\d.]+(→[\d.]+)?$/.test(String(v.ticket_eur_m).trim()) ? String(v.ticket_eur_m).trim().replace(/\./g, ",").replace("→", " à ") + " M€" : null;
    const about = [
      `${esc(v.name)}${v.type ? ` (${esc(v.type[0].toLowerCase() + v.type.slice(1))})` : ""} a participé à <b>${v.deals_tracked} levées de fonds de startups françaises</b> recensées depuis janvier 2024, ${v.deals_last_12m ? `dont ${v.deals_last_12m} sur les 12 derniers mois` : "aucune sur les 12 derniers mois"}, soit ${portfolio.length} startups différentes.`,
      mainSt.length ? `Ses investissements se concentrent en ${esc(listFr(mainSt.slice(0, 3)))}${mainSe.length ? `, surtout dans les secteurs ${esc(listFr(mainSe.slice(0, 3)))}` : ""}.` : "",
      obs.median_round_eur_m ? `Le tour médian auquel il participe est de ${esc(amtLong(obs.median_round_eur_m))}${tick ? ` ; son ticket annoncé va de ${esc(tick)}` : ""}.` : (tick ? `Son ticket annoncé va de ${esc(tick)}.` : ""),
      lastD ? `Son investissement le plus récent recensé : ${esc(lastD.company)} (${esc(lastD.stage_raw || "tour")}${lastD.amount_eur_m != null ? " de " + esc(amtLong(lastD.amount_eur_m)) : ""}, ${esc(monthLabel(lastD.date))}).` : "",
      topCo.length ? `Il co-investit le plus souvent avec ${esc(listFr(topCo))}.` : "",
    ].filter(Boolean).join(" ");
    const fqa = [
      [`Dans quelles startups françaises ${v.name} a-t-il investi ?`, portfolio.length ? `Depuis 2024 : ${listFr(portfolio.slice(0, 10).map((d) => d.company))}${portfolio.length > 10 ? ` et ${portfolio.length - 10} autres` : ""}.` : ""],
      [`Quels stades et quels secteurs finance ${v.name} ?`, mainSt.length ? `Surtout ${listFr(mainSt.slice(0, 3))}${mainSe.length ? ` ; secteurs principaux : ${listFr(mainSe.slice(0, 3))}` : ""}.` : ""],
      [`Quel est le ticket de ${v.name} ?`, tick || obs.median_round_eur_m ? `${tick ? `Ticket annoncé : ${tick}. ` : ""}${obs.median_round_eur_m ? `Taille médiane des tours auxquels il participe : ${amtLong(obs.median_round_eur_m)}.` : ""}` : ""],
      [`Avec quels fonds ${v.name} co-investit-il ?`, co.length ? `${listFr(co.slice(0, 6).map((c) => `${c.name} (${c.deals_together} deals)`))}.` : ""],
    ].filter(([, a]) => a);
    const body = `<div class="grid">${kpi("Deals recensés", String(v.deals_tracked), "dans des startups françaises")}${kpi("12 derniers mois", String(v.deals_last_12m), "nouveaux investissements")}${kpi("Tour médian", obs.median_round_eur_m ? amtLong(obs.median_round_eur_m) : "n.c.", obs.round_iqr_eur_m ? `la moitié entre ${amtLong(obs.round_iqr_eur_m[0])} et ${amtLong(obs.round_iqr_eur_m[1])}` : "taille des tours cofinancés", "c3", true)}${kpi("Ticket annoncé", v.ticket_eur_m ? v.ticket_eur_m.replace("→", " à ") + " M€" : "n.c.", v.type || "", "c3", true)}</div>
<div class="grid">
  ${panel("Stades", "répartition des deals", stages.length ? stageBar(stages.flatMap(([s, n]) => Array(n).fill({ stage_raw: s }))) : "", "c4")}
  ${panel("Secteurs", "nombre de deals", hbars(sectors), "c4")}
  ${panel("Activité par an", "deals recensés", hbars(years), "c4")}
</div>
${panel(`Derniers investissements de ${esc(v.name)}`, `${recent.length} plus récents`, dealTable(recent.map(asDeal)))}
${largest.length ? panel("Plus gros tours cofinancés", "", dealTable(largest.map(asDeal))) : ""}
${(() => { const o = ndOperatorFor(v.name); if (!o) return ""; const items = ND.search({}).filter((x) => x.operator === o.nom); return ndPanel(`Financements non dilutifs de ${esc(v.name)}`, "prêts, subventions, venture debt · Insights French Tech", items, `/non-dilutif/operateurs/${o.id}`, "Fiche opérateur →"); })()}
${co.length ? panel("Co-investisseurs fréquents", "nombre de deals en commun", chips(co.map((c) => c.name), (n) => (co.find((c) => c.name === n) || {}).deals_together)) : ""}
${portfolio.length ? panel(`Portefeuille French Tech de ${esc(v.name)}`, `${portfolio.length} startups financées depuis 2024`, `<div class="chips">${portfolio.map((d) => { const u = startupUrl(d.company); return u ? `<a class="chip" href="${u}">${esc(d.company)}</a>` : `<span class="chip">${esc(d.company)}</span>`; }).join("")}</div>`) : ""}
${badgePanel("fonds", slug, v.name)}
${fqa.length ? panel("Questions fréquentes", `données au ${esc(monthLabel(LATEST))}`, `<div class="faq">${fqa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div>`) : ""}`;
    return page({
      path: `/fonds/${slug}`, app: "/#ent:" + encodeURIComponent(f.key), nav: "fonds",
      title: `${v.name} : portefeuille et investissements en France (${portfolio.length} startups) | Insights French Tech`,
      description: truncate(desc, 158), h1: `${esc(v.name)} <em>dans la French Tech</em>`,
      head: `<div class="hero">${avatar(v.name)}<div class="tagrow" style="margin:0"><span class="tag">${esc(v.type || "Investisseur")}</span>${v.deploying_vehicles && v.deploying_vehicles.length ? '<span class="deploy-tag">Fonds en déploiement</span>' : ""}</div></div>`,
      lede: about || lede, crumbs: [{ name: "Fonds", path: "/fonds" }, { name: v.name, path: `/fonds/${slug}` }], body,
      jsonld: [{ "@context": "https://schema.org", "@type": "Organization", name: v.name, url: SITE + `/fonds/${slug}`, description: about.replace(/<[^>]+>/g, "") }, ...(fqa.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: fqa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] : [])],
    });
  }

  function monthPage(ym) {
    const deals = (months.get(ym) || []).slice().sort(byRecent);
    if (!deals.length) return null;
    const total = sum(deals.map((d) => d.amount_eur_m));
    const known = deals.filter((d) => d.amount_eur_m != null).map((d) => d.amount_eur_m).sort((a, b) => a - b);
    const median = known.length ? known[Math.floor(known.length / 2)] : null;
    const top = deals.filter((d) => d.amount_eur_m != null).sort((a, b) => b.amount_eur_m - a.amount_eur_m).slice(0, 3);
    const bySector = Object.entries(deals.reduce((a, d) => { const k = d.sector_raw || "Autre"; a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const invCount = {}; deals.forEach((d) => d.investors.forEach((n) => { if (!GENERIC.test(n)) invCount[n] = (invCount[n] || 0) + 1; }));
    const topInv = Object.entries(invCount).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 14);
    const i = monthKeys.indexOf(ym), prev = monthKeys[i + 1], next = monthKeys[i - 1];
    const partial = ym === LATEST;
    const ml = monthLabel(ym), when = partial ? `en ${ml} (au ${asofLabel})` : `en ${ml}`;
    const many = deals.length > 1, S = stats(deals);
    const lastYear = `${+ym.slice(0, 4) - 1}${ym.slice(4)}`, ly = !partial && months.has(lastYear) ? stats(months.get(lastYear)) : null;
    const versus = ly ? ` En ${monthLabel(lastYear)}, ${ly.n} levées étaient recensées pour ${amtLong(ly.tot)}.` : "";
    const secN = bySector.filter(([k]) => k !== "Autre");
    const qa = [
      [`Combien les startups françaises ont-elles levé en ${ml} ?`, `${deals.length} levée${many ? "s" : ""} de startups françaises ${many ? "sont recensées" : "est recensée"} ${esc(when)}${total ? `, pour ${esc(amtLong(total))} de montants communiqués` : ""}.${median != null ? ` Le tour médian est de ${esc(amtLong(median))}.` : ""}${esc(versus)} <a href="/levees/${ym.slice(0, 4)}">Voir toute l'année ${ym.slice(0, 4)}</a>.`],
      top.length ? [`Quelles sont les plus grosses levées de fonds françaises de ${ml} ?`, `${esc(listFr(S.top.slice(0, 5).map((d) => `${d.company} (${amtLong(d.amount_eur_m)}${d.sector_raw ? `, ${d.sector_raw}` : ""})`)))}.`] : null,
      secN.length ? [`Quels secteurs ont le plus levé en ${ml} ?`, `En nombre de tours : ${esc(listFr(secN.slice(0, 3).map(([k, n]) => `${k} (${n})`)))}.${S.sectors[0] && S.sectors[0][1].m ? ` En montant, ${esc(S.sectors[0][0])} arrive en tête avec ${esc(amtLong(S.sectors[0][1].m))}.` : ""}`] : null,
    ].filter(Boolean);
    const desc = `Levées de fonds des startups françaises en ${monthLabel(ym)} : ${deals.length} tours${total ? ` pour ${amtLong(total)}` : ""}${top.length ? `, dont ${listFr(top.map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`))}` : ""}.`;
    const body = `<div class="grid">${kpi("Levées", String(deals.length), partial ? "mois en cours, mis à jour chaque lundi" : "tours recensés")}${kpi("Montant total", total ? amtLong(total) : "n.c.", "montants communiqués")}${kpi("Tour médian", median != null ? amtLong(median) : "n.c.", `${known.length} montants connus`, "c3", true)}${top[0] ? kpi("Plus gros tour", top[0].company, `${amtLong(top[0].amount_eur_m)} · ${top[0].stage_raw || "NC"}`, "c3", true) : ""}</div>
${panel(`Toutes les levées de ${esc(monthLabel(ym))}`, "cliquez pour ouvrir la fiche", dealTable(deals))}
<div class="grid">
  ${panel("Par stade", "", stageBar(deals), "c4")}
  ${panel("Par secteur", "nombre de levées", hbars(bySector), "c4")}
  ${panel("Investisseurs les plus actifs", "2 deals ou plus ce mois-ci", topInv.length ? chips(topInv.map(([n]) => n), (n) => invCount[n]) : `<p class="muted">Aucun investisseur n'a fait plus d'un deal ce mois-ci.</p>`, "c4")}
</div>
${panel("Questions fréquentes", "", faqHtml(qa))}
<p class="muted">${sourceLine}</p>
<div class="pnav">${prev ? `<a class="btn sm" href="/levees/${prev}">← ${esc(MonthLabel(prev))}</a>` : "<span></span>"}<a class="btn sm" href="/levees">Tous les mois</a>${next ? `<a class="btn sm" href="/levees/${next}">${esc(MonthLabel(next))} →</a>` : "<span></span>"}</div>`;
    return page({
      path: `/levees/${ym}`, app: "/#levees", nav: "levees",
      title: `Levées de fonds ${ml} : ${deals.length} startups françaises${total ? `, ${amtLong(total)}` : ""}`,
      description: truncate(desc, 158), h1: `Levées de fonds des startups françaises <em>en ${esc(ml)}</em>`,
      lede: `${partial ? `Au ${esc(asofLabel)}, ` : `En ${esc(ml)}, `}${deals.length} levée${many ? "s" : ""} de startups françaises ${many ? "sont recensées" : "est recensée"}${partial ? ` en ${esc(ml)}` : ""}${total ? `, pour ${esc(amtLong(total))} au total` : ""}${top.length ? `. Les plus gros tours : ${esc(listFr(top.map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`)))}` : ""}.`,
      crumbs: [{ name: "Levées", path: "/levees" }, { name: ym.slice(0, 4), path: `/levees/${ym.slice(0, 4)}` }, { name: MonthLabel(ym), path: `/levees/${ym}` }], body,
      jsonld: [...(top.length ? [{ "@context": "https://schema.org", "@type": "ItemList", name: `Les plus grosses levées de fonds de startups françaises en ${ml}`, numberOfItems: Math.min(10, S.top.length), itemListElement: S.top.slice(0, 10).map((d, j) => ({ "@type": "ListItem", position: j + 1, name: `${d.company} (${amtLong(d.amount_eur_m)})`, url: startupUrl(d.company) ? SITE + startupUrl(d.company) : undefined })) }] : []), faqLd(qa)],
    });
  }

  // Page annuelle : toutes les levées recensées d'une année (/levees/2026), pour les recherches du type « levées de fonds startups françaises 2026 ».
  function yearPage(y) {
    const deals = D.filter((d) => d.date.startsWith(y + "-")).sort(byRecent);
    if (!deals.length) return null;
    const S = stats(deals), known = S.top, yl = yLabel(y), cur = y === CUR;
    const ks = monthKeys.filter((k) => k.startsWith(y));
    const bySector = S.sectors.slice().sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([k, v]) => [k, v.n]);
    const inv = S.investors.slice(0, 14), invN = Object.fromEntries(inv);
    const top = (n) => listFr(known.slice(0, n).map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`));
    const desc = `${deals.length} levées de startups françaises recensées en ${yl}, pour ${amtLong(S.tot)} : montants, stades, secteurs, investisseurs.`;
    const qa = [
      [`Combien les startups françaises ont-elles levé en ${y} ?`, `${deals.length} levées sont recensées en ${esc(yl)}, pour ${esc(amtLong(S.tot))} de montants communiqués. Le tour médian est de ${esc(amtLong(S.med))}.`],
      known.length ? [`Quelles sont les plus grosses levées de fonds françaises en ${y} ?`, `${esc(top(5))}. <a href="/classements/plus-grosses-levees-${y}">Voir le top 30</a>.`] : null,
      inv.length ? [`Quels investisseurs ont le plus investi dans la French Tech en ${y} ?`, `${esc(listFr(inv.slice(0, 5).map(([n, c]) => `${n} (${c} levées)`)))}, en nombre de tours recensés.`] : null,
    ].filter(Boolean);
    const months12 = ks.map((k) => { const ds = months.get(k), st = stats(ds), big = st.top[0]; return `<a class="tr row" href="/levees/${k}" style="grid-template-columns:minmax(0,1.2fr) 90px 100px minmax(0,2fr)"><span class="nm">${esc(MonthLabel(k))}</span><span class="r">${ds.length} levée${ds.length > 1 ? "s" : ""}</span><span class="r amt">${esc(amt(st.tot))}</span><span class="inv">${big ? `Plus gros tour : ${esc(big.company)} (${esc(amt(big.amount_eur_m))})` : ""}</span></a>`; }).join("");
    const body = `<div class="grid">${kpi("Levées", String(deals.length), cur ? `au ${asofLabel}` : "tours recensés")}${kpi("Montant total", amtLong(S.tot), "montants communiqués")}${kpi("Tour médian", amtLong(S.med), `${known.length} montants connus`, "c3", true)}${known[0] ? kpi("Plus gros tour", known[0].company, amtLong(known[0].amount_eur_m), "c3", true) : ""}</div>
${panel(`Les 10 plus grosses levées de ${y}`, `<a href="/classements/plus-grosses-levees-${y}">Voir le top 30 →</a>`, dealTable(known.slice(0, 10)))}
${panel(`Mois par mois en ${y}`, "nombre de levées et montant", `<div class="table">${months12}</div>`)}
<div class="grid">
  ${panel("Par secteur", "nombre de levées", hbars(bySector, undefined, sectorUrl), "c4")}
  ${panel("Par stade", "", stageBar(deals), "c4")}
  ${panel("Investisseurs les plus actifs", "nombre de levées", chips(inv.map(([n]) => n), (n) => invN[n]), "c4")}
</div>
${panel(`Toutes les levées recensées en ${y}`, "de la plus récente à la plus ancienne", dealTable(deals))}
${panel("Questions fréquentes", "", faqHtml(qa))}
<p class="muted">${sourceLine}</p>
<div class="pnav">${YEARS.filter((x) => x !== y).map((x) => `<a class="btn sm" href="/levees/${x}">Levées ${x}</a>`).join("")}<a class="btn sm" href="/donnees">Télécharger les données</a></div>`;
    return page({
      path: `/levees/${y}`, app: "/#levees", nav: "levees",
      title: `Levées de fonds des startups françaises en ${y} : la liste`,
      description: truncate(desc, 158), h1: `Levées de fonds des startups françaises <em>en ${y}</em>`,
      lede: `${cur ? `Au ${esc(asofLabel)}` : `En ${y}`}, ${deals.length} levées de startups françaises sont recensées ${cur ? `en ${y}` : ""} pour ${esc(amtLong(S.tot))}.${known.length ? ` Les plus gros tours : ${esc(top(3))}.` : ""}`.replace(/ {2,}/g, " "),
      crumbs: [{ name: "Levées", path: "/levees" }, { name: y, path: `/levees/${y}` }], body,
      jsonld: [{ "@context": "https://schema.org", "@type": "ItemList", name: `Les 10 plus grosses levées de fonds de startups françaises en ${y}`, numberOfItems: Math.min(10, known.length), itemListElement: known.slice(0, 10).map((d, i) => ({ "@type": "ListItem", position: i + 1, name: `${d.company} (${amtLong(d.amount_eur_m)})`, url: startupUrl(d.company) ? SITE + startupUrl(d.company) : undefined })) }, faqLd(qa)],
    });
  }

  function leveesIndex() {
    const years = [...new Set(monthKeys.map((k) => k.slice(0, 4)))];
    const yearPanel = (y) => {
      const ks = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`);
      const tot = ks.map((k) => sum((months.get(k) || []).map((d) => d.amount_eur_m)));
      const cnt = ks.map((k) => (months.get(k) || []).length);
      const mx = Math.max(1, ...cnt);
      const all = sum(cnt), allAmt = sum(tot);
      return panel(`<a href="/levees/${y}">Levées de fonds ${y}</a>`, `${all} levées · ${esc(amtLong(allAmt))} · <a href="/levees/${y}">Toute l'année →</a>`, `<div class="mbars">${ks.map((k, i) => cnt[i] ? `<a href="/levees/${k}" class="${k === LATEST ? "cur" : ""}" title="${esc(MonthLabel(k))} : ${cnt[i]} levées, ${esc(amtLong(tot[i]))}"><span class="n">${cnt[i]}</span><i style="height:${Math.max(3, (cnt[i] / mx) * 78).toFixed(1)}%"></i><span>${MOIS_C[i]}</span></a>` : `<a class="empty"><i style="height:3px"></i><span>${MOIS_C[i]}</span></a>`).join("")}</div>
<div class="table" style="margin-top:16px">${ks.filter((k) => months.has(k)).reverse().map((k) => { const ds = months.get(k); const t = sum(ds.map((d) => d.amount_eur_m)); const big = ds.filter((d) => d.amount_eur_m != null).sort((a, b) => b.amount_eur_m - a.amount_eur_m)[0]; return `<a class="tr row" href="/levees/${k}" style="grid-template-columns:minmax(0,1.2fr) 90px 100px minmax(0,2fr)"><span class="nm">${esc(MonthLabel(k))}</span><span class="r">${ds.length} levées</span><span class="r amt">${esc(amt(t))}</span><span class="inv">${big ? `Plus gros tour : ${esc(big.company)} (${esc(amt(big.amount_eur_m))})` : ""}</span></a>`; }).join("")}</div>`);
    };
    const total = D.length, totAmt = sum(D.map((d) => d.amount_eur_m));
    const Y = byYear(D);
    const qa = [
      ["Où suivre les levées de fonds des startups françaises ?", `Insights French Tech recense les levées de fonds annoncées par les startups françaises depuis janvier 2024 : ${total} tours au ${esc(asofLabel)}, avec montant, stade, secteur, investisseurs et lien vers la source quand elle est connue. La base est gratuite et sans inscription. On peut la suivre par la page des <a href="/levees-de-la-semaine">levées de la semaine</a>, le <a href="/feed.xml">flux RSS</a>, le <a href="/donnees">fichier CSV</a> ou depuis <a href="/assistant-ia">Claude et ChatGPT</a>.`],
      ["Existe-t-il une base de données gratuite des levées de fonds en France ?", `Oui. La base d'Insights French Tech est en accès libre et téléchargeable <a href="/donnees">au format CSV</a>, une ligne par levée : date, startup, secteur, stade, montant en millions d'euros, investisseurs et source.`],
      [`Combien de startups françaises ont levé des fonds en ${CUR} ?`, `Au ${esc(asofLabel)}, ${Y[CUR].n} levées sont recensées en ${CUR}, pour ${esc(amtLong(Y[CUR].tot))} de montants communiqués. <a href="/levees/${CUR}">Voir la liste complète</a>.`],
    ];
    const body = `<div class="grid">${kpi("Levées recensées", String(total), `depuis ${monthLabel(monthKeys[monthKeys.length - 1])}`)}${kpi("Montant total", amtLong(totAmt), "montants communiqués")}${kpi("Mois couverts", String(monthKeys.length), "mis à jour chaque lundi")}${kpi("Dernier mois", MonthLabel(LATEST), `${(months.get(LATEST) || []).length} levées`, "c3", true)}</div>${years.map(yearPanel).join("")}${panel("Questions fréquentes", "", faqHtml(qa))}<p class="muted">${sourceLine}</p>`;
    return page({ path: "/levees", nav: "levees", app: "/#levees", title: `Levées de fonds des startups françaises : la base 2024-${CUR}`, description: truncate(`${total} levées de fonds de startups françaises depuis 2024 : montants, stades, secteurs et investisseurs, par mois et par année. Base gratuite, mise à jour chaque semaine.`, 165), h1: "Levées de fonds <em>des startups françaises</em>", lede: `${total} levées recensées depuis janvier 2024, pour ${esc(amtLong(totAmt))}, avec montants, stades, secteurs et investisseurs. Cliquez sur une année ou un mois pour voir le détail.`, crumbs: [{ name: "Levées", path: "/levees" }], body, jsonld: [faqLd(qa)] });
  }

  const filterScript = (itemSel, groupSel) => `(function(){var q=document.getElementById("q"),items=[].slice.call(document.querySelectorAll("${itemSel}")),groups=[].slice.call(document.querySelectorAll("${groupSel}")),chipsEl=[].slice.call(document.querySelectorAll("[data-f]")),cnt=document.getElementById("cnt"),f="";function norm(s){return(s||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase()}function run(){var t=norm(q.value),n=0;items.forEach(function(el){var ok=(!t||norm(el.dataset.s).indexOf(t)>=0)&&(!f||el.dataset.c===f);if(ok){el.removeAttribute("data-hide");n++}else el.setAttribute("data-hide","")});groups.forEach(function(g){g.toggleAttribute("data-hide",!g.querySelector("${itemSel}:not([data-hide])"))});cnt.textContent=n+" résultat"+(n>1?"s":"")}q.addEventListener("input",run);chipsEl.forEach(function(c){c.addEventListener("click",function(){f=f===c.dataset.f?"":c.dataset.f;chipsEl.forEach(function(x){x.setAttribute("aria-pressed",x.dataset.f===f?"true":"false")});run()})});if(location.hash==="#q")q.focus();run()})();`;

  function startupsIndex() {
    const list = [...startups.entries()].map(([slug, s]) => { const ds = s.deals.slice().sort(byRecent); return { slug, name: s.name, last: ds[0], total: sum(ds.map((d) => d.amount_eur_m)), n: ds.length }; }).sort((a, b) => a.name.localeCompare(b.name, "fr", { sensitivity: "base" }));
    const groups = new Map();
    list.forEach((x) => { const L = /^[a-z]/.test(x.slug[0]) ? x.slug[0].toUpperCase() : "#"; (groups.get(L) || groups.set(L, []).get(L)).push(x); });
    const sectors = Object.entries(list.reduce((a, x) => { const k = x.last.sector_raw || "Autre"; a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const body = `<section class="panel sec"><div class="search-row"><input class="input" id="q" type="search" placeholder="Rechercher une startup, un secteur, un investisseur…" aria-label="Rechercher une startup" autocomplete="off"><span class="count" id="cnt"></span></div>
<div class="chips" style="margin-bottom:12px">${sectors.map(([k, n]) => `<button class="chip" type="button" data-f="${esc(k)}" aria-pressed="false">${esc(k)} · ${n}</button>`).join("")}</div>
<nav class="letters" aria-label="Lettres">${[...groups.keys()].map((L) => `<a href="#l-${L === "#" ? "0" : L}">${L}</a>`).join("")}</nav>
${[...groups.entries()].map(([L, arr]) => `<div class="lgroup"><h3 id="l-${L === "#" ? "0" : L}">${L}</h3>${arr.map((x) => `<a class="lrow" href="/startup/${x.slug}" data-s="${esc(x.name + " " + (x.last.sector_raw || "") + " " + x.last.investors.slice(0, 5).join(" "))}" data-c="${esc(x.last.sector_raw || "Autre")}"><span class="dt">${esc(shortDate(x.last))}</span><span class="co">${esc(x.name)}<small>${esc(x.last.sector_raw || "")} · ${esc(x.last.stage_raw || "NC")}${x.n > 1 ? ` · ${x.n} tours` : ""}</small></span><span class="v${x.total ? "" : " muted"}">${esc(x.total ? amt(x.total) : "n.c.")}</span></a>`).join("")}</div>`).join("")}</section>`;
    return page({ path: "/startups", nav: "startups", app: "/#levees", title: `Startups françaises financées : ${list.length} fiches | Insights French Tech`, description: `Annuaire de ${list.length} startups françaises ayant levé des fonds : montants, stades, dates et investisseurs de chaque tour.`, h1: `${list.length} startups <em>financées</em>`, lede: "Toutes les startups françaises qui ont annoncé une levée depuis 2024, avec le montant total levé et leur dernier tour. Recherchez par nom, secteur ou investisseur.", crumbs: [{ name: "Startups", path: "/startups" }], body, script: filterScript("a.lrow", ".lgroup") });
  }

  function fondsIndex() {
    const rows = [...funds.entries()].map(([slug, f]) => ({ slug, name: f.name, v: f.info })).sort((a, b) => b.v.deals_last_12m - a.v.deals_last_12m || b.v.deals_tracked - a.v.deals_tracked);
    const typeOf = (v) => v.type || "Investisseur";
    const types = Object.entries(rows.reduce((a, r) => { const k = typeOf(r.v); a[k] = (a[k] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
    const card = (r) => { const obs = (r.v.thesis && r.v.thesis.observed) || {}; const st = (obs.main_stages || [])[0], se = (obs.main_sectors || [])[0]; return `<a class="icard${r.v.deploying_vehicles && r.v.deploying_vehicles.length ? " dep" : ""}" href="/fonds/${r.slug}" data-s="${esc(r.name + " " + typeOf(r.v) + " " + (r.v.focus || "") + " " + (obs.main_sectors || []).map((x) => x.name).join(" "))}" data-c="${esc(typeOf(r.v))}"><div class="ih">${avatar(r.name)}<div style="min-width:0"><div class="nm">${esc(r.name)}</div><div class="ty">${esc(typeOf(r.v))}</div></div></div><div class="facts"><div><b>${r.v.deals_last_12m}</b><span>deals 12 mois</span></div><div><b>${esc(st ? st.name : "n.c.")}</b><span>stade principal</span></div><div><b>${esc(se ? se.name : "n.c.")}</b><span>secteur principal</span></div></div></a>`; };
    const body = `<section class="panel sec"><div class="search-row"><input class="input" id="q" type="search" placeholder="Rechercher un fonds, un secteur, un type d'investisseur…" aria-label="Rechercher un fonds" autocomplete="off"><span class="count" id="cnt"></span></div>
<div class="chips" style="margin-bottom:16px">${types.map(([k, n]) => `<button class="chip" type="button" data-f="${esc(k)}" aria-pressed="false">${esc(k)} · ${n}</button>`).join("")}</div>
<div class="icards fgroup">${rows.map(card).join("")}</div></section>`;
    return page({ path: "/fonds", nav: "fonds", app: "/#fonds", title: `Fonds VC actifs en France : ${rows.length} investisseurs | Insights French Tech`, description: "Les fonds VC et investisseurs les plus actifs dans la French Tech : nombre de deals, stades, secteurs, derniers investissements et co-investisseurs.", h1: `${rows.length} investisseurs <em>de la French Tech</em>`, lede: "Fonds VC, corporates, investisseurs publics et clubs actifs dans les startups françaises, classés par nombre de deals sur les 12 derniers mois.", crumbs: [{ name: "Fonds", path: "/fonds" }], body, script: filterScript("a.icard", ".fgroup") });
  }

  // ---------- GEO : pages de chiffres citables (baromètre, secteurs, Europe), FAQ et données structurées
  const LI = "https://www.linkedin.com/in/edouard-guillermain/";
  const ORG = { "@type": "Organization", "@id": SITE + "/#org", name: "Insights French Tech", url: SITE + "/", founder: { "@type": "Person", name: "Edouard Guillermain", sameAs: [LI] }, sameAs: [LI] };
  const median = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const SECT_ALIAS = { Cybersecurity: "Cybersécurité" };
  const sectorOf = (d) => SECT_ALIAS[d.sector_raw] || d.sector_raw || "";
  const ASOF = D.reduce((m, d) => { const k = d.date + "-" + String(d.day || 1).padStart(2, "0"); return k > m ? k : m; }, "");
  const asofLabel = (() => { const [y, m, dd] = ASOF.split("-"); return `${+dd} ${MOIS[+m - 1]} ${y}`; })();
  const YEARS = [...new Set(D.map((d) => d.date.slice(0, 4)))].sort();
  const CUR = YEARS[YEARS.length - 1];
  const yLabel = (y) => (y === CUR ? `${y} (au ${asofLabel})` : y);
  const stats = (deals) => {
    const am = deals.map((d) => d.amount_eur_m).filter((x) => x != null);
    const top = deals.filter((d) => d.amount_eur_m != null).sort((a, b) => b.amount_eur_m - a.amount_eur_m);
    const sec = {}; deals.forEach((d) => { const k = sectorOf(d); if (k && k !== "Autre") { sec[k] = sec[k] || { n: 0, m: 0 }; sec[k].n++; sec[k].m += d.amount_eur_m || 0; } });
    const inv = {}; deals.forEach((d) => d.investors.forEach((n) => { if (!GENERIC.test(n)) inv[n] = (inv[n] || 0) + 1; }));
    return { n: deals.length, tot: sum(am), med: median(am), top, sectors: Object.entries(sec).sort((a, b) => b[1].m - a[1].m), investors: Object.entries(inv).sort((a, b) => b[1] - a[1]) };
  };
  const byYear = (deals) => Object.fromEntries(YEARS.map((y) => [y, stats(deals.filter((d) => d.date.startsWith(y)))]));
  const cite = (txt) => `<li><span>${txt}</span></li>`;
  const sourceLine = `Source : Insights French Tech (insights-french-tech.com), données au ${esc(asofLabel)}, à partir d'articles de presse et de communiqués publics.`;
  const yearTable = (Y, link) => `<div class="table"><div class="tr head t-year"><span>Année</span><span class="r">Levées</span><span class="r">Montant</span><span class="r">Ticket médian</span><span>Plus gros tour</span></div>${YEARS.slice().reverse().map((y) => { const s = Y[y]; const t = s.top[0]; return `<div class="tr row t-year"><span class="dt">${esc(yLabel(y))}</span><span class="r">${s.n}</span><span class="r amt">${esc(amtLong(s.tot))}</span><span class="r">${esc(s.med != null ? amtLong(s.med) : "n.c.")}</span><span class="nm">${t ? (link ? `<a href="${link(t)}">${esc(t.company)}</a>` : esc(t.company)) + ` · ${esc(amtLong(t.amount_eur_m))}` : "—"}</span></div>`; }).join("")}</div>`;
  const datasetLd = (name, description, path, extra = {}) => ({ "@context": "https://schema.org", "@type": "Dataset", name, description, url: SITE + path, creator: ORG, publisher: ORG, inLanguage: "fr", isAccessibleForFree: true, dateModified: ASOF, temporalCoverage: `2024-01-01/${ASOF}`, spatialCoverage: extra.spatial || "France", keywords: ["levées de fonds", "startups françaises", "French Tech", "capital-risque", "VC"], ...extra.more });
  const faqLd = (qa) => ({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qa.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a.replace(/<[^>]+>/g, "") } })) });
  const faqHtml = (qa) => `<div class="faq">${qa.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join("")}</div>`;

  // Secteurs (8 levées ou plus)
  const sectors = new Map();
  D.forEach((d) => { const k = sectorOf(d); if (!k || k === "Autre") return; const sl = slugify(k); (sectors.get(sl) || sectors.set(sl, { name: k, deals: [] }).get(sl)).deals.push(d); });
  [...sectors.keys()].forEach((k) => { if (sectors.get(k).deals.length < 8) sectors.delete(k); });
  const sectorUrl = (name) => { const sl = slugify(SECT_ALIAS[name] || name); return sectors.has(sl) ? `/secteur/${sl}` : null; };
  const stageMed = (deals, st) => median(deals.filter((d) => d.stage_raw === st).map((d) => d.amount_eur_m));

  function barometrePage() {
    const Y = byYear(D), A = stats(D);
    const last = Y[CUR], prev = Y[YEARS[YEARS.length - 2]];
    const recent = D.filter((d) => d.date >= monthKeys[11]);
    const R = stats(recent);
    const ops = (INS.operations || []).filter((o) => (o.date || "").startsWith(CUR));
    const ia = last.sectors.find(([k]) => k === "IA");
    const facts = [
      `Depuis janvier 2024, les startups françaises ont annoncé <b>${A.n} levées de fonds</b> pour <b>${esc(amtLong(A.tot))}</b> (montants communiqués).`,
      ...YEARS.slice().reverse().map((y) => `En ${esc(yLabel(y))}, <b>${Y[y].n} levées</b> pour <b>${esc(amtLong(Y[y].tot))}</b>, avec un ticket médian de ${esc(amtLong(Y[y].med))}${Y[y].top[0] ? ` ; plus gros tour : ${esc(Y[y].top[0].company)} (${esc(amtLong(Y[y].top[0].amount_eur_m))})` : ""}.`),
      ia ? `L'intelligence artificielle est le premier secteur en ${CUR} : <b>${ia[1].n} levées</b> pour ${esc(amtLong(ia[1].m))}, soit ${Math.round((ia[1].m / last.tot) * 100)} % du montant levé.` : "",
      R.investors[0] ? `Sur les 12 derniers mois, l'investisseur le plus actif est <b>${esc(R.investors[0][0])}</b> (${R.investors[0][1]} levées), devant ${esc(listFr(R.investors.slice(1, 4).map(([n, c]) => `${n} (${c})`)))}.` : "",
      ops.length ? `En ${esc(yLabel(CUR))}, Insights a recensé <b>${ops.length} rachats et opérations de M&amp;A</b> de startups françaises.` : "",
    ].filter(Boolean);
    const seedMed = stageMed(D.filter((d) => d.date >= `${YEARS[YEARS.length - 2]}-01`), "Seed"), aMed = stageMed(D.filter((d) => d.date >= `${YEARS[YEARS.length - 2]}-01`), "Série A");
    const qa = [
      [`Combien les startups françaises ont-elles levé en ${prev ? YEARS[YEARS.length - 2] : CUR} ?`, prev ? `En ${YEARS[YEARS.length - 2]}, Insights French Tech a recensé ${prev.n} levées de fonds de startups françaises pour ${amtLong(prev.tot)} (montants communiqués), avec un ticket médian de ${amtLong(prev.med)}.` : ""],
      [`Combien la French Tech a-t-elle levé en ${CUR} ?`, `Au ${asofLabel}, ${last.n} levées pour ${amtLong(last.tot)} en ${CUR}, ticket médian ${amtLong(last.med)}. Les chiffres sont mis à jour chaque lundi.`],
      [`Quelle est la plus grosse levée de fonds d'une startup française en ${CUR} ?`, last.top[0] ? `${last.top[0].company} (${last.top[0].sector_raw || "secteur n.c."}) avec ${amtLong(last.top[0].amount_eur_m)}, devant ${listFr(last.top.slice(1, 3).map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`))}.` : ""],
      [`Quel secteur lève le plus en France en ${CUR} ?`, last.sectors[0] ? `${last.sectors[0][0]} : ${last.sectors[0][1].n} levées pour ${amtLong(last.sectors[0][1].m)}. Suivent ${listFr(last.sectors.slice(1, 4).map(([k, v]) => `${k} (${amtLong(v.m)})`))}.` : ""],
      ["Quels sont les investisseurs les plus actifs dans la French Tech ?", `Sur les 12 derniers mois : ${listFr(R.investors.slice(0, 6).map(([n, c]) => `${n} (${c} levées)`))}.`],
      ["Quel est le montant médian d'une levée seed ou série A en France ?", `Depuis ${YEARS[YEARS.length - 2]} : ${seedMed != null ? `${amtLong(seedMed)} en seed` : "n.c. en seed"} et ${aMed != null ? `${amtLong(aMed)} en série A` : "n.c. en série A"} (médianes des montants communiqués).`],
      ["D'où viennent ces chiffres ?", "Chaque levée est recensée à partir d'articles de presse et de communiqués publics, avec le lien vers sa source. La base est mise à jour chaque lundi ; les montants sont ceux annoncés, en euros."],
      ["Peut-on interroger ces données depuis ChatGPT ou Claude ?", `Oui : le serveur MCP d'Insights French Tech (${SITE}/mcp) permet à Claude, ChatGPT ou Cursor de chercher les levées, les fonds, les rachats et les comparables.`],
    ].filter(([, a]) => a);
    const months12 = monthKeys.slice(0, 12).reverse();
    const body = `<div class="grid">${kpi("Levées depuis 2024", String(A.n), "startups françaises")}${kpi("Montant total", amtLong(A.tot), "montants communiqués")}${kpi(`Levées ${CUR}`, String(last.n), `au ${asofLabel}`)}${kpi(`Montant ${CUR}`, amtLong(last.tot), prev ? `${YEARS[YEARS.length - 2]} : ${amtLong(prev.tot)}` : "")}</div>
${panel("Chiffres clés à citer", sourceLine, `<ul class="facts">${facts.map(cite).join("")}</ul>`)}
${panel("Année par année", "montants communiqués, en euros", yearTable(Y, (d) => startupUrl(d.company) || "#"))}
<div class="grid">
  ${panel(`Secteurs en ${esc(yLabel(CUR))}`, "par montant levé", `<div class="table">${last.sectors.slice(0, 10).map(([k, v]) => { const u = sectorUrl(k); return `<${u ? `a href="${u}"` : "div"} class="tr row t-sec"><span class="nm">${esc(k)}</span><span class="r">${v.n} levées</span><span class="r amt">${esc(amtLong(v.m))}</span></${u ? "a" : "div"}>`; }).join("")}</div>`, "c6")}
  ${panel("Investisseurs les plus actifs", "12 derniers mois, nombre de levées", chips(R.investors.slice(0, 16).map(([n]) => n), (n) => R.investors.find((x) => x[0] === n)[1]), "c6")}
</div>
${panel("Les 12 derniers mois", "nombre de levées et montant par mois", `<div class="table">${months12.map((k) => { const ds = months.get(k) || []; return `<a class="tr row t-sec" href="/levees/${k}"><span class="nm">${esc(MonthLabel(k))}</span><span class="r">${ds.length} levées</span><span class="r amt">${esc(amtLong(sum(ds.map((d) => d.amount_eur_m))))}</span></a>`; }).join("")}</div>`)}
${panel("Les 10 plus grosses levées depuis 2024", "", dealTable(A.top.slice(0, 10)))}
${panel("Questions fréquentes", "", faqHtml(qa))}
${panel("Méthodologie", "", `<p>Insights French Tech recense les levées de fonds annoncées par des startups françaises depuis janvier 2024 : montant, stade, secteur, investisseurs et lien vers la source (article ou communiqué). La base est vérifiée et complétée chaque lundi. Les montants sont ceux annoncés, en euros ; les levées sans montant communiqué sont comptées dans le nombre mais pas dans les totaux. Les rachats (M&amp;A) et les opérations de private equity sont suivis à part.</p><p class="muted">${sourceLine}</p>`)}`;
    return page({
      path: "/barometre", nav: "barometre", app: "/#ov", alternates: { fr: "/barometre", en: "/en" },
      title: `Baromètre des levées de fonds de la French Tech ${CUR} | Insights French Tech`,
      description: truncate(`Combien lèvent les startups françaises ? ${last.n} levées pour ${amtLong(last.tot)} en ${CUR} (au ${asofLabel}), ${prev ? `${prev.n} pour ${amtLong(prev.tot)} en ${YEARS[YEARS.length - 2]}` : ""}. Chiffres par année, secteur et investisseur, mis à jour chaque lundi.`, 158),
      h1: `Baromètre des levées <em>French Tech</em>`,
      lede: `${A.n} levées de startups françaises depuis janvier 2024, pour ${esc(amtLong(A.tot))}. En ${esc(yLabel(CUR))} : ${last.n} levées et ${esc(amtLong(last.tot))}. Mis à jour chaque lundi.`,
      crumbs: [{ name: "Baromètre", path: "/barometre" }], body,
      jsonld: [datasetLd("Levées de fonds des startups françaises (French Tech) depuis 2024", `Base des levées de fonds annoncées par des startups françaises depuis janvier 2024 : ${A.n} tours, montants, stades, secteurs, investisseurs et sources. Mise à jour chaque lundi.`, "/barometre", { more: { variableMeasured: ["montant levé (M€)", "stade", "secteur", "investisseurs"], distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: SITE + "/donnees/levees-french-tech.csv" }] } }), faqLd(qa), { "@context": "https://schema.org", ...ORG }],
    });
  }

  function sectorPage(slug) {
    const S = sectors.get(slug); if (!S) return null;
    const deals = S.deals.slice().sort(byRecent), Y = byYear(deals), A = stats(deals), last = Y[CUR];
    const R = stats(deals.filter((d) => d.date >= monthKeys[11]));
    const share = Y[CUR] && byYear(D)[CUR].tot ? Math.round((last.tot / byYear(D)[CUR].tot) * 100) : null;
    const lede = `${A.n} startups françaises ${esc(S.name)} ont annoncé une levée depuis janvier 2024, pour ${esc(amtLong(A.tot))}. En ${esc(yLabel(CUR))} : ${last.n} levées et ${esc(amtLong(last.tot))}${share != null ? `, soit ${share} % du montant levé par la French Tech` : ""}.`;
    const qa = [
      [`Combien ont levé les startups françaises ${S.name} en ${CUR} ?`, `${last.n} levées pour ${amtLong(last.tot)} au ${asofLabel}, ticket médian ${amtLong(last.med)}.`],
      [`Quelle est la plus grosse levée ${S.name} en France depuis 2024 ?`, A.top[0] ? `${A.top[0].company} avec ${amtLong(A.top[0].amount_eur_m)} (${monthLabel(A.top[0].date)}).` : ""],
      [`Quels fonds investissent le plus dans les startups ${S.name} françaises ?`, R.investors.length ? `Sur 12 mois : ${listFr(R.investors.slice(0, 5).map(([n, c]) => `${n} (${c})`))}.` : ""],
    ].filter(([, a]) => a);
    const body = `<div class="grid">${kpi("Levées depuis 2024", String(A.n), esc(S.name))}${kpi("Montant total", amtLong(A.tot), "montants communiqués")}${kpi(`Levées ${CUR}`, String(last.n), `au ${asofLabel}`)}${kpi("Ticket médian", A.med != null ? amtLong(A.med) : "n.c.", "depuis 2024")}</div>
${panel("Année par année", sourceLine, yearTable(Y, (d) => startupUrl(d.company) || "#"))}
<div class="grid">
  ${panel("Par stade", "", stageBar(deals), "c4")}
  ${panel("Investisseurs les plus actifs", "12 derniers mois", R.investors.length ? chips(R.investors.slice(0, 12).map(([n]) => n), (n) => R.investors.find((x) => x[0] === n)[1]) : `<p class="muted">Pas assez de levées récentes.</p>`, "c8")}
</div>
${panel("Plus grosses levées depuis 2024", "", dealTable(A.top.slice(0, 10)))}
${panel("Levées récentes", `<a href="/barometre">Baromètre de toute la French Tech →</a>`, dealTable(deals.slice(0, 25)))}
${panel("Questions fréquentes", "", faqHtml(qa))}`;
    return page({
      path: `/secteur/${slug}`, nav: "barometre", app: "/#levees",
      title: `Levées de fonds ${S.name} en France : ${A.n} startups depuis 2024 | Insights French Tech`,
      description: truncate(`Startups françaises ${S.name} : ${last.n} levées pour ${amtLong(last.tot)} en ${CUR}, ${A.n} depuis 2024. Plus gros tours, investisseurs actifs et ticket médian, mis à jour chaque lundi.`, 158),
      h1: `Levées <em>${esc(S.name)}</em> en France`, lede,
      crumbs: [{ name: "Baromètre", path: "/barometre" }, { name: "Secteurs", path: "/secteurs" }, { name: S.name, path: `/secteur/${slug}` }], body,
      jsonld: [datasetLd(`Levées de fonds des startups françaises ${S.name} depuis 2024`, lede.replace(/<[^>]+>/g, ""), `/secteur/${slug}`), faqLd(qa)],
    });
  }

  function secteursIndex() {
    const rows = [...sectors.entries()].map(([sl, s]) => ({ sl, name: s.name, A: stats(s.deals), Y: stats(s.deals.filter((d) => d.date.startsWith(CUR))) })).sort((a, b) => b.A.tot - a.A.tot);
    const body = panel("Secteurs", sourceLine, `<div class="table"><div class="tr head t-sec4"><span>Secteur</span><span class="r">Levées depuis 2024</span><span class="r">Montant</span><span class="r">${esc(yLabel(CUR))}</span></div>${rows.map((r) => `<a class="tr row t-sec4" href="/secteur/${r.sl}"><span class="nm">${esc(r.name)}</span><span class="r">${r.A.n}</span><span class="r amt">${esc(amtLong(r.A.tot))}</span><span class="r">${r.Y.n} · ${esc(amtLong(r.Y.tot))}</span></a>`).join("")}</div>`);
    return page({ path: "/secteurs", nav: "barometre", app: "/#levees", title: "Levées de fonds par secteur : IA, SaaS, santé, climat… | Insights French Tech", description: "Combien lèvent les startups françaises de chaque secteur : nombre de levées, montants, plus gros tours et investisseurs actifs depuis 2024.", h1: "Levées par <em>secteur</em>", lede: `${rows.length} secteurs de la French Tech, du plus financé au moins financé depuis janvier 2024.`, crumbs: [{ name: "Baromètre", path: "/barometre" }, { name: "Secteurs", path: "/secteurs" }], body });
  }

  // Europe (Royaume-Uni, Allemagne, Italie, Espagne) : données sous licence CC BY 4.0, mention en pied de page
  const EUC = { "royaume-uni": ["UK", "Royaume-Uni", "au Royaume-Uni"], allemagne: ["Germany", "Allemagne", "en Allemagne"], italie: ["Italy", "Italie", "en Italie"], espagne: ["Spain", "Espagne", "en Espagne"] };
  const EUR = (() => { try { const j = typeof EU === "string" ? JSON.parse(EU) : EU; return j && j.rows ? j.rows.map((r) => ({ date: r[0].slice(0, 7), day: +r[0].slice(8, 10), company: r[1], city: r[2], country: r[3], stage_raw: r[4], amount_eur_m: r[5], sector_raw: (r[6] || "").split(", ")[0], investors: r[7] ? r[7].split(" | ") : [] })) : []; } catch (e) { return []; } })();
  const euEq = (d) => d.stage_raw !== "Dette" && d.stage_raw !== "Subvention";
  const euLicence = `<p class="muted" style="font-size:.72rem;opacity:.7">Données Royaume-Uni, Allemagne, Italie, Espagne : Tech.eu, CC BY 4.0. Montants convertis en euros au taux BCE du jour de l'annonce.</p>`;
  const euTable = (deals) => `<div class="table"><div class="tr head t-pdeals"><span>Date</span><span>Startup</span><span>Stade</span><span class="r">Montant</span><span>Investisseurs</span></div>${deals.map((d) => `<div class="tr row t-pdeals"><span class="dt">${esc(monthLabel(d.date))}</span><span class="nm">${esc(d.company)}<small>${esc([d.city, d.sector_raw].filter(Boolean).join(" · "))}</small></span><span>${pill(d.stage_raw)}</span><span class="r amt">${esc(amtLong(d.amount_eur_m))}</span><span class="inv">${esc(d.investors.slice(0, 4).join(", ") || "n.c.")}</span></div>`).join("")}</div>`;
  function europePage(slug) {
    const C = EUC[slug]; if (!C || !EUR.length) return null;
    const deals = EUR.filter((d) => d.country === C[0] && euEq(d)).sort(byRecent); if (!deals.length) return null;
    const Y = Object.fromEntries(YEARS.map((y) => [y, stats(deals.filter((d) => d.date.startsWith(y)))])), A = stats(deals), last = Y[CUR];
    const fr = byYear(D)[CUR];
    const lede = `${A.n} levées de startups ${esc(C[2])} depuis janvier 2024, pour ${esc(amtLong(A.tot))}. En ${esc(yLabel(CUR))} : ${last.n} levées et ${esc(amtLong(last.tot))}, contre ${esc(amtLong(fr.tot))} pour la France.`;
    const secs = {}; deals.filter((d) => d.date.startsWith(CUR)).forEach((d) => { if (d.sector_raw) { secs[d.sector_raw] = (secs[d.sector_raw] || 0) + (d.amount_eur_m || 0); } });
    const body = `<div class="grid">${kpi("Levées depuis 2024", String(A.n), "hors dette et subventions")}${kpi("Montant total", amtLong(A.tot), "en euros")}${kpi(`Montant ${CUR}`, amtLong(last.tot), `France : ${amtLong(fr.tot)}`)}${kpi("Ticket médian", A.med != null ? amtLong(A.med) : "n.c.", "depuis 2024")}</div>
${panel("Année par année", "", yearTable(Y, null))}
<div class="grid">
  ${panel(`Secteurs en ${esc(yLabel(CUR))}`, "par montant levé", hbars(Object.entries(secs).sort((a, b) => b[1] - a[1]).slice(0, 8), (n) => amtLong(n)), "c6")}
  ${panel("Investisseurs les plus actifs", "depuis 2024", `<div class="chips">${A.investors.slice(0, 14).map(([n, c]) => `<span class="chip">${esc(n)} <span class="n">${c}</span></span>`).join("")}</div>`, "c6")}
</div>
${panel("Plus grosses levées depuis 2024", "", euTable(A.top.slice(0, 10)))}
${panel("Levées récentes", `<a href="/europe">Comparer les pays →</a>`, euTable(deals.slice(0, 20)))}
${euLicence}`;
    return page({ path: `/europe/${slug}`, nav: "barometre", app: "/#eu", title: `Levées de fonds des startups ${C[2]} depuis 2024 | Insights French Tech`, description: truncate(`${last.n} levées pour ${amtLong(last.tot)} ${C[2]} en ${CUR}, ${A.n} depuis 2024 : plus gros tours, secteurs et investisseurs, comparés à la France.`, 158), h1: `Levées <em>${esc(C[2])}</em>`, lede, crumbs: [{ name: "Europe", path: "/europe" }, { name: C[1], path: `/europe/${slug}` }], body, jsonld: [datasetLd(`Levées de fonds des startups ${C[2]} depuis 2024`, lede.replace(/<[^>]+>/g, ""), `/europe/${slug}`, { spatial: C[1] })] });
  }
  function europeIndex() {
    if (!EUR.length) return null;
    const fr = byYear(D);
    const rows = [["France", null, fr], ...Object.entries(EUC).map(([sl, C]) => [C[1], sl, Object.fromEntries(YEARS.map((y) => [y, stats(EUR.filter((d) => d.country === C[0] && euEq(d) && d.date.startsWith(y)))]))])];
    const body = panel("Comparaison par pays", "montant levé en equity, en euros", `<div class="table"><div class="tr head t-sec4"><span>Pays</span>${YEARS.slice().reverse().map((y) => `<span class="r">${esc(yLabel(y))}</span>`).join("")}</div>${rows.map(([name, sl, Y]) => `<${sl ? `a href="/europe/${sl}"` : `a href="/barometre"`} class="tr row t-sec4"><span class="nm">${esc(name)}</span>${YEARS.slice().reverse().map((y) => `<span class="r">${esc(amtLong(Y[y].tot))}<small> · ${Y[y].n}</small></span>`).join("")}</a>`).join("")}</div>`) + euLicence;
    return page({ path: "/europe", nav: "barometre", app: "/#eu", title: "Levées de fonds en Europe : Royaume-Uni, Allemagne, France, Espagne, Italie | Insights French Tech", description: "Comparez les levées de fonds des startups au Royaume-Uni, en Allemagne, en France, en Espagne et en Italie depuis 2024 : montants, nombre de tours, plus gros tours.", h1: "Levées en <em>Europe</em>", lede: "Royaume-Uni, Allemagne, France, Italie et Espagne : le capital levé par les startups de chaque pays depuis janvier 2024.", crumbs: [{ name: "Europe", path: "/europe" }], body });
  }

  const GEO = createGeoPages({ SITE, D, INS, page, panel, kpi, dealTable, chips, esc, amtLong, amt, monthLabel, MonthLabel, listFr, truncate, sum, stats, byYear, YEARS, CUR, ASOF, asofLabel, yLabel, sourceLine, faqLd, faqHtml, datasetLd, startupUrl, fundUrl, GENERIC, ORG, monthKeys, LATEST, slugify });

  function llmsTxt() {
    const A = stats(D), last = byYear(D)[CUR];
    return `# Insights French Tech

> Base de données des levées de fonds, rachats (M&A), fonds VC et opérations de private equity de la French Tech depuis janvier 2024, mise à jour chaque lundi. Chaque levée renvoie à sa source (article ou communiqué). Également interrogeable par les assistants IA via un serveur MCP.

Données au ${asofLabel} : ${A.n} levées de startups françaises pour ${amtLong(A.tot)} depuis 2024 ; ${last.n} levées pour ${amtLong(last.tot)} en ${CUR}. Créé par Edouard Guillermain (${LI}).

## Chiffres et pages de référence
- [Baromètre des levées French Tech](${SITE}/barometre) : chiffres clés par année, secteurs, investisseurs actifs, FAQ et méthodologie
- [Levées de la semaine](${SITE}/levees-de-la-semaine) : les levées annoncées ces 7 derniers jours ([flux RSS](${SITE}/feed.xml))
- [Classements](${SITE}/classements) : plus grosses levées par année, fonds les plus actifs (seed, série A, IA), startups les mieux financées
${YEARS.slice().reverse().map((y) => `- [Levées de fonds ${y}](${SITE}/levees/${y}) : toutes les levées recensées de l'année`).join("\n")}
- [Levées mois par mois](${SITE}/levees) : chaque mois depuis janvier 2024
- [Levées par secteur](${SITE}/secteurs) : IA, SaaS, santé, climat, fintech…
- [Startups financées](${SITE}/startups) : une fiche par startup (historique des tours, investisseurs)
- [Fonds VC actifs en France](${SITE}/fonds) : une fiche par investisseur
- [Levées en Europe](${SITE}/europe) : Royaume-Uni, Allemagne, Italie, Espagne comparés à la France
- [Financements non dilutifs](${SITE}/non-dilutif) : subventions, prêts d'honneur, crédits d'impôt, venture debt

## Accès programmatique
- [Données ouvertes (CSV)](${SITE}/donnees) : toutes les levées depuis 2024, une ligne par tour
- [Brancher le serveur MCP](${SITE}/assistant-ia) : Claude, ChatGPT, Cursor, VS Code ([in English](${SITE}/en/mcp-server))
- [English summary](${SITE}/en) : key figures in English
- [Serveur MCP](${SITE}/mcp) : recherche de levées, fonds, rachats, comparables et levées européennes depuis Claude, ChatGPT ou Cursor
- [Plan du site](${SITE}/sitemap.xml)

## Citation
Source : Insights French Tech (insights-french-tech.com). Citer la page consultée et la date des données.
`;
  }

  function privacyPage() {
    const body = panel("Ce que le site collecte", "", `<p><b>Aucun compte, aucun cookie publicitaire.</b> Le site se consulte sans inscription.</p>
<p><b>Avis.</b> Si vous envoyez un avis depuis la fenêtre « Votre avis », sont enregistrés : la note, le sujet, le message, le contact que vous choisissez d'indiquer (facultatif), la page d'où vous écrivez, le style d'affichage et la langue du navigateur. Aucune adresse IP n'est conservée. Ces avis sont stockés dans un espace privé chez Vercel (hébergeur du site) et ne sont lus que par l'éditeur. Pour en faire supprimer un, écrivez-moi sur LinkedIn.</p>
<p><b>Préférences.</b> Le style (Édito ou Bento), le thème clair ou sombre et le fait d'avoir vu la présentation sont gardés dans votre navigateur (stockage local), jamais envoyés au serveur.</p>
<p><b>Serveur MCP.</b> Quand un assistant IA (Claude, ChatGPT, Cursor…) interroge Insights, sont mesurés de façon anonyme : la famille du client, l'outil appelé, ses paramètres de recherche (par exemple un secteur ou un stade) et le fait que la réponse soit vide ou non, via Vercel Web Analytics. Aucun identifiant de l'utilisateur, aucun contenu de conversation.</p>
<p><b>Hébergement.</b> Vercel Inc. Les journaux techniques de l'hébergeur (adresse IP, date, page demandée) sont conservés par Vercel selon sa propre politique.</p>
<p><b>Données publiées.</b> Les levées, rachats et fonds sont des informations publiques sur des entreprises, tirées d'articles et de communiqués. Pour corriger ou retirer une information, écrivez-moi sur LinkedIn.</p>
<p><b>Contact.</b> Edouard Guillermain, <a href="${LI}" target="_blank" rel="noopener">LinkedIn</a>.</p>`);
    return page({ path: "/confidentialite", nav: "", app: "", title: "Politique de confidentialité | Insights French Tech", description: "Ce que collecte Insights French Tech : avis envoyés volontairement, mesure anonyme de l'usage du serveur MCP, préférences gardées dans le navigateur.", h1: "Politique de <em>confidentialité</em>", lede: "Ce que le site et son serveur MCP collectent, et pourquoi.", crumbs: [{ name: "Confidentialité", path: "/confidentialite" }], body });
  }

  // Plan du site découpé (pages, fonds, startups) avec la vraie date de dernière modification de chaque page :
  // une date qui change tous les jours sur toutes les URL est ignorée par Google.
  const dOf = (d) => d.date + "-" + String(d.day || 1).padStart(2, "0");
  const latestOf = (deals) => deals.reduce((m, d) => { const k = dOf(d); return k > m ? k : m; }, "2024-01-01");
  const monthEnd = (ym) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
  function sitemapParts() {
    return {
      pages: [
        { loc: "/", pr: "1.0", cf: "weekly", lm: ASOF }, { loc: "/levees", pr: "0.9", cf: "weekly", lm: ASOF }, { loc: "/startups", pr: "0.8", cf: "weekly", lm: ASOF }, { loc: "/fonds", pr: "0.9", cf: "weekly", lm: ASOF },
        ...YEARS.map((y) => ({ loc: `/levees/${y}`, pr: y === CUR ? "0.9" : "0.7", cf: y === CUR ? "weekly" : "monthly", lm: y === CUR ? ASOF : monthEnd(`${y}-12`) })),
        ...monthKeys.map((k) => ({ loc: `/levees/${k}`, pr: k === LATEST ? "0.8" : "0.6", cf: k === LATEST ? "weekly" : "monthly", lm: k === LATEST ? ASOF : monthEnd(k) })),
        { loc: "/barometre", pr: "0.9", cf: "weekly", lm: ASOF }, { loc: "/secteurs", pr: "0.7", cf: "weekly", lm: ASOF },
        ...[...sectors.entries()].map(([s, v]) => ({ loc: `/secteur/${s}`, pr: "0.7", cf: "weekly", lm: latestOf(v.deals) })),
        ...(EUR.length ? [{ loc: "/europe", pr: "0.7", cf: "weekly", lm: ASOF }, ...Object.keys(EUC).map((s) => ({ loc: `/europe/${s}`, pr: "0.6", cf: "weekly", lm: ASOF }))] : []),
        ...GEO.sitemapUrls().map((u) => ({ ...u, lm: ASOF })),
        ...(ND ? ND.sitemapUrls() : []),
      ],
      fonds: [...funds.entries()].map(([s, f]) => ({ loc: `/fonds/${s}`, pr: "0.8", cf: "weekly", lm: latestOf(f.deals || []) })),
      startups: [...startups.entries()].map(([s, v]) => ({ loc: `/startup/${s}`, pr: "0.6", cf: "monthly", lm: latestOf(v.deals) })),
    };
  }
  const urlset = (urls) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u.loc}</loc>${u.lm ? `<lastmod>${u.lm}</lastmod>` : ""}<changefreq>${u.cf}</changefreq><priority>${u.pr}</priority></url>`).join("\n")}\n</urlset>\n`;
  function sitemap(part) {
    const P = sitemapParts();
    if (part) return P[part] ? urlset(P[part]) : null;
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.entries(P).map(([k, u]) => `<sitemap><loc>${SITE}/sitemap-${k}.xml</loc><lastmod>${u.reduce((m, x) => (x.lm && x.lm > m ? x.lm : m), "2024-01-01")}</lastmod></sitemap>`).join("\n")}\n</sitemapindex>\n`;
  }
  // Bloc de liens HTML pour la page d'accueil (injecté par tools/build.js)
  function seoLinks() {
    const fl = [...funds.entries()].map(([slug, f]) => ({ slug, name: f.name, n: f.info.deals_last_12m, t: f.info.deals_tracked })).sort((a, b) => b.n - a.n || b.t - a.t).slice(0, 60);
    const recent = [...startups.entries()].map(([slug, v]) => ({ slug, name: v.name, lm: latestOf(v.deals) })).sort((a, b) => b.lm.localeCompare(a.lm)).slice(0, 40);
    const secs = [...sectors.entries()].sort((a, b) => b[1].deals.length - a[1].deals.length);
    const link = (h, t) => `<a href="${h}">${esc(t)}</a>`;
    return `<nav class="seo-links" aria-label="Explorer la base"><div class="wrap">
<div><h2>Fonds VC actifs en France</h2><p>${fl.map((f) => link(`/fonds/${f.slug}`, f.name)).join(" · ")} · ${link("/fonds", "tous les fonds →")}</p></div>
<div><h2>Startups récemment financées</h2><p>${recent.map((r) => link(`/startup/${r.slug}`, r.name)).join(" · ")} · ${link("/startups", "toutes les startups →")}</p></div>
<div><h2>Levées par secteur</h2><p>${secs.map(([sl, v]) => link(`/secteur/${sl}`, v.name)).join(" · ")}</p><h2 style="margin-top:14px">Classements</h2><p>${link("/levees-de-la-semaine", "Levées de la semaine")} · ${link("/classements/fonds-les-plus-actifs", "Fonds les plus actifs")} · ${link("/classements/fonds-seed", "Fonds seed")} · ${link("/classements/fonds-serie-a", "Fonds série A")} · ${link(`/classements/plus-grosses-levees-${CUR}`, `Plus grosses levées ${CUR}`)} · ${link("/barometre", "Baromètre")}</p></div>
</div></nav>`;
  }
  const allSitemapUrls = () => Object.values(sitemapParts()).flat().map((u) => SITE + u.loc);

  // Correspondance utilisée par l'application pour afficher « Page dédiée » dans les fiches
  function pagesIndex() {
    const s = {}; startupSlug.forEach((slug, k) => { s[k] = slug; });
    const f = {}; funds.forEach((v, slug) => { f[v.key] = slug; });
    return JSON.stringify({ startups: s, funds: f });
  }

  function render(pathname) {
    const p = decodeURIComponent(pathname).replace(/\/+$/, "") || "/";
    let m;
    const g = GEO.render(p); if (g) return g;
    if ((m = p.match(/^\/badge\/(startup|fonds)\/([a-z0-9-]+)\.svg$/))) {
      const ok = m[1] === "startup" ? startups.get(m[2]) : funds.get(m[2]);
      if (!ok) return { body: null };
      const st = m[1] === "startup" ? (() => { const t = sum(ok.deals.map((d) => d.amount_eur_m)); return t ? `Levée de ${amtLong(t)} recensée` : "Levée recensée"; })() : `${ok.info.deals_tracked} investissements recensés`;
      return { type: "image/svg+xml; charset=utf-8", body: badgeSvg(ok.name, st) };
    }
    if (p === "/sitemap.xml") return { type: "application/xml; charset=utf-8", body: sitemap() };
    if ((m = p.match(/^\/sitemap-(pages|fonds|startups)\.xml$/))) return { type: "application/xml; charset=utf-8", body: sitemap(m[1]) };
    if (p === "/site.css") return { type: "text/css; charset=utf-8", body: siteCss };
    if (p === "/pages-index.json") return { type: "application/json; charset=utf-8", body: pagesIndex() };
    if ((m = p.match(/^\/logo\/(.+)$/))) return logoFile(m[1]) || { body: null };
    if (p === "/llms.txt") return { type: "text/plain; charset=utf-8", body: llmsTxt() };
    if (p === "/barometre") return { body: barometrePage() };
    if (p === "/confidentialite") return { body: privacyPage() };
    if (p === "/secteurs") return { body: secteursIndex() };
    if ((m = p.match(/^\/secteur\/([a-z0-9-]+)$/))) return { body: sectorPage(m[1]) };
    if (p === "/europe") return { body: europeIndex() };
    if ((m = p.match(/^\/europe\/([a-z-]+)$/))) return { body: europePage(m[1]) };
    if (p === "/levees") return { body: leveesIndex() };
    if (p === "/startups") return { body: startupsIndex() };
    if (p === "/fonds") return { body: fondsIndex() };
    if ((m = p.match(/^\/levees\/(\d{4})$/))) return { body: yearPage(m[1]) };
    if ((m = p.match(/^\/levees\/(\d{4}-\d{2})$/))) return { body: monthPage(m[1]) };
    if ((m = p.match(/^\/startup\/([a-z0-9-]+)$/))) return { body: startupPage(m[1]) };
    if ((m = p.match(/^\/fonds\/([a-z0-9-]+)$/))) return { body: fundPage(m[1]) };
    return { body: null };
  }

  return { render, seoLinks, freshUrls: GEO.freshUrls, allSitemapUrls, counts: { startups: startups.size, funds: funds.size, months: monthKeys.length, sectors: sectors.size }, startupSlugs: [...startups.keys()], fundSlugs: [...funds.keys()], monthKeys };
}

module.exports = { createPages, slugify };
