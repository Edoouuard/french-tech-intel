// « La fabrique French Tech » : le parcours de financement d'une startup, vu comme une ligne de production.
// Moteur : Factory Skill (MIT, github.com/AirsupHQ/factory-skill), dans fabrique/assets/.
//   node tools/fabrique.js            → écrit fabrique/<secteur>.html et fabrique/index.html
//
// Échelle de temps : une journée de production = une année, 7 200 s de simulation = un mois.
// Chaque poste est une étape de financement. Durée à chaque étape et taux de passage : repères publiés
// (Dealroom, Carta, cités dans chaque poste). Volumes, tickets et fonds : données Insights, par secteur.
// Aides non dilutives : base /non-dilutif filtrée par stade et secteur.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const I = require("../lib/insights.js");
const { createPages } = require("../lib/pages.js");
const { createNonDilutif } = require("../lib/nondilutif.js");

const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const MONTH = 7200;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const amt = (m) => (m == null ? "n.c." : m >= 1000 ? (m / 1000).toFixed(1).replace(".", ",") + " Md€" : (m >= 10 ? Math.round(m) : Math.round(m * 10) / 10).toString().replace(".", ",") + " M€");
const median = (a) => { const v = a.filter((x) => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };

const html0 = read("index.html");
const INS = I.parse(html0);
const ND = createNonDilutif(read("non-dilutif/data.js"));
const P = createPages(html0, require("../data/vehicles.json"), read("assets/logos.js"), ND, read("data/europe-rounds.json"));
const DEALS = INS.deals.filter((d) => d.company && d.date);
const LAST = DEALS.map((d) => d.date).sort().pop();
const FIRST = DEALS.map((d) => d.date).sort()[0];
const YEARS = (() => { const [y1, m1] = FIRST.split("-").map(Number), [y2, m2] = LAST.split("-").map(Number); return ((y2 - y1) * 12 + (m2 - m1) + 1) / 12; })();
const monthsAgo = (n) => { const [y, m] = LAST.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 - n, 1)); return d.toISOString().slice(0, 7); };

// ---- secteurs (regroupements des secteurs de la base) et correspondance avec la base non dilutive
const SECTEURS = [
  { slug: "tous", nom: "Tous secteurs", dans: "tous secteurs confondus", match: null, nd: null },
  { slug: "ia-logiciel", nom: "IA et logiciel", dans: "en IA et logiciel", match: ["IA", "SaaS", "Cloud & Data", "Cybersécurité", "Cybersecurity", "HRTech", "LegalTech", "EdTech", "PropTech", "E-commerce"], nd: ["numerique"] },
  { slug: "sante", nom: "Santé", dans: "en santé", match: ["MedTech", "Biotech", "HealthTech"], nd: ["sante"] },
  { slug: "climat-energie", nom: "Climat et énergie", dans: "dans le climat et l'énergie", match: ["GreenTech", "Energy", "AgriTech", "FoodTech", "Mobility", "Circular Economy"], nd: ["environnement"] },
  { slug: "deeptech-industrie", nom: "Deeptech et industrie", dans: "dans la deeptech et l'industrie", match: ["DeepTech", "Industry 4.0", "Robotics", "Aerospace", "Defense", "ConTech"], nd: ["deeptech", "industrie"] },
  { slug: "fintech", nom: "Fintech", dans: "dans la fintech", match: ["FinTech", "InsurTech"], nd: ["numerique"] },
];

// ---- étapes : repères publiés pour la durée et le passage à l'étape suivante
const ETAPES = [
  { id: "amorcage", nom: "Amorçage", stades: ["Pre-seed"], nd: ["amorcage"], machine: "bench", mois: 24, passage: 0.23,
    quoi: "Prototype, premiers clients, bourses et prêts d'honneur, business angels.",
    src: "Passage : 23 % des startups financées en pre-seed lèvent un seed (Dealroom, entonnoir mondial). Durée : plus de 24 mois en Europe entre pre-seed et seed (Dealroom, T1 2025)." },
  { id: "seed", nom: "Seed", stades: ["Seed"], nd: ["seed"], machine: "robot", mois: 25, passage: 0.19,
    quoi: "Premier tour de fonds, recherche du marché, premières embauches.",
    src: "Passage : 19 % des seeds européens lèvent une série A dans les 36 mois (Dealroom). Durée : 25 mois en médiane en Europe fin 2024 (Dealroom)." },
  { id: "serie-a", nom: "Série A", stades: ["Série A"], nd: ["serie-a"], machine: "cnc", mois: 28, passage: 0.4,
    quoi: "Modèle qui marche, accélération commerciale, structuration de l'équipe.",
    src: "Passage : environ 40 % des séries A lèvent une série B dans les 3 ans pour une cohorte « normale », 15 % pour la cohorte 2022 (Carta). Durée : 844 jours en moyenne entre A et B." },
  { id: "serie-b", nom: "Série B", stades: ["Série B"], nd: ["serie-a", "croissance"], machine: "robot", variant: "weld", mois: 36, passage: 0.3,
    quoi: "Passage à l'échelle, international, nouveaux produits.",
    src: "Passage : environ 30 % des séries B lèvent une série C (Carta, cohorte 2018 suivie 6 ans : 14,8 % atteignent la B, 4,4 % la C). Durée : 1 090 jours en moyenne entre B et C." },
  { id: "croissance", nom: "Croissance (série C et +)", stades: ["Série C", "Growth"], nd: ["croissance"], machine: "bay", mois: 24, passage: 1,
    quoi: "Scale-up : tours de croissance, rachats, préparation d'une sortie.",
    src: "Durée indicative de 24 mois à ce stade avant le tour suivant ou une sortie (hypothèse)." },
];
const STAGE_SHAPES = { idee: { shape: "puck", color: "#d8d2c4", scale: 0.8 }, amorcage: { shape: "box", color: "#f2c14e", scale: 0.8 }, seed: { shape: "tote", color: "#e98a3a" }, "serie-a": { shape: "crate", color: "#d1495b" }, "serie-b": { shape: "module", color: "#7c4dbd" }, croissance: { shape: "pack", color: "#2e7d6b", scale: 1.15 } };
const ACCENTS = ["#f2c14e", "#e98a3a", "#d1495b", "#7c4dbd", "#2e7d6b"];

function stationHtml(sec, et, deals) {
  const atStage = deals.filter((d) => et.stades.includes(d.stage_raw));
  const recent = atStage.filter((d) => d.date >= monthsAgo(23));
  const med = median(atStage.map((d) => d.amount_eur_m));
  // fonds les plus présents à ce stade et dans ce secteur, sur 24 mois
  const c = new Map();
  recent.forEach((d) => [...new Set(d.investors)].forEach((n) => { if (!/business angels?|^angels?$|non nommé|^family offices?$/i.test(n)) c.set(n, (c.get(n) || 0) + 1); }));
  const funds = [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  // aides non dilutives compatibles avec le stade et le secteur
  const aides = ND.data.dispositifs
    .filter((a) => a.stades.some((s) => et.nd.includes(s)) && (a.secteurs.includes("tous") || !sec.nd || a.secteurs.some((x) => sec.nd.includes(x))))
    .sort((a, b) => (a.statut === "verifie" ? 0 : 1) - (b.statut === "verifie" ? 0 : 1) || (b.max || 0) - (a.max || 0))
    .slice(0, 6);
  const euro = (v) => (v == null ? "" : v >= 1e6 ? ` · jusqu'à ${String(Math.round(v / 1e5) / 10).replace(".", ",")} M€` : ` · jusqu'à ${Math.round(v / 1000)} k€`);
  const link = (href, txt) => (href ? `<a href="${esc(href)}" target="_top">${esc(txt)}</a>` : esc(txt));
  return [
    `<p>${esc(et.quoi)}</p>`,
    `<p><b>${atStage.length} levées</b> à ce stade ${esc(sec.dans)} depuis 2024${recent.length ? `, dont ${recent.length} sur 24 mois` : ""}${med != null ? ` · ticket médian <b>${esc(amt(med))}</b>` : ""}.</p>`,
    funds.length ? `<p class="fs-h">Fonds les plus présents à ce stade (24 mois)</p><p>${funds.map(([n, k]) => `${link(P.fundUrl(n), n)} <span class="fs-n">${k}</span>`).join(" · ")}</p>` : `<p class="fs-h">Fonds</p><p>Pas assez de levées récentes à ce stade dans ce secteur.</p>`,
    aides.length ? `<p class="fs-h">Aides non dilutives pour ce stade</p><ul class="fs-aides">${aides.map((a) => `<li>${link(a.url, a.nom)}<span class="fs-n">${esc(a.forme || "")}${esc(euro(a.max))}</span></li>`).join("")}</ul><p><a href="/non-dilutif/trouver" target="_top">Toutes les aides adaptées à ton projet →</a></p>` : "",
    `<p class="fs-src">${esc(et.src)}</p>`,
  ].join("");
}

function specFor(sec) {
  const deals = sec.match ? DEALS.filter((d) => sec.match.includes(d.sector_raw)) : DEALS;
  // La ligne suit 1 000 startups qui entrent en amorçage chaque année (un jeton = dix startups) :
  // avec les taux publiés, seules quelques-unes atteignent la croissance, et il en faut assez pour les voir passer.
  const entries = 1000, perToken = 10; // un jeton = 10 startups
  let rate = entries; // startups par an entrant dans l'étape
  const stations = ETAPES.map((et, i) => {
    const inStage = (rate * et.mois) / 12 / perToken; // jetons présents en moyenne
    // 4 postes par étape, chacun avec assez de places pour que personne n'attende : la durée à l'étape est un temps de séjour.
    // (servers est fixé : le dimensionnement automatique raisonne en objectif de sortie, ce qui n'a pas de sens ici)
    const perMachine = Math.max(1, Math.ceil((inStage * 1.6) / 4));
    const st = {
      id: et.id, name: et.nom, machine: et.machine, ct: et.mois * MONTH, cv: 0.45, perMachine, servers: 4 * perMachine, buffer: 40,
      yield: et.passage, stage: et.id, accent: ACCENTS[i], note: et.src, html: stationHtml(sec, et, deals),
    };
    if (et.variant) st.variant = et.variant;
    if (i === 0) st.input = "idee";
    rate *= et.passage;
    return st;
  });
  const nav = `<span class="ft-nav"><a href="/" target="_top" class="ft-home"><b>Insights<i>.</i></b></a> La fabrique French Tech · ${SECTEURS.map((s) => (s.slug === sec.slug ? `<b>${esc(s.nom)}</b>` : `<a href="/fabrique/${s.slug === "tous" ? "" : s.slug}">${esc(s.nom)}</a>`)).join(" · ")}</span><span class="ft-stage">Ton stade : ${ETAPES.map((e) => `<a href="?select=${e.id}">${esc(e.nom.replace(/ \(.*\)/, ""))}</a>`).join(" · ")}</span>`;
  return {
    id: sec.slug, title: `${sec.nom} : le parcours de financement`,
    prompt: `une startup française ${sec.dans}, de l'amorçage à la croissance`,
    product: { name: "startup", unit: "startups", perToken }, demand: { perDay: entries },
    calendar: { shifts: 3, hoursPerShift: 8, startHour: 0 }, sizing: { targetUtil: 0.85 }, release: "takt", seed: 7,
    stations, stages: STAGE_SHAPES, navHtml: nav, speed: 3600, speeds: [600, 3600, 14400],
  };
}

function page(spec, sec) {
  const desc = `Le parcours de financement d'une startup française ${sec.dans}, simulé étape par étape : fonds actifs à chaque stade, aides non dilutives adaptées, taux de passage et délais entre levées.`;
  const v = require("crypto").createHash("sha1").update(["app.js", "des.js", "world.js", "kit.js", "look.js", "hud.css"].map((f) => read("fabrique/assets/" + f)).join("")).digest("hex").slice(0, 8);
  const js = (f) => `<script src="/fabrique/assets/${f}?v=${v}"></script>`;
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>La fabrique French Tech · ${esc(sec.nom)} | Insights French Tech</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="https://www.insights-french-tech.com/fabrique${sec.slug === "tous" ? "" : "/" + sec.slug}">
<meta property="og:title" content="La fabrique French Tech · ${esc(sec.nom)}"><meta property="og:description" content="${esc(desc)}">
<meta name="generator" content="Factory Skill (MIT) adapté par Insights French Tech">
<link rel="icon" href="/icon-192.png">
<link rel="stylesheet" href="/fabrique/assets/hud.css?v=${v}">
<style>
.fs-prompt,.fs-corner.tr{display:none}
.fs-corner.tl{max-width:calc(100vw - 440px);line-height:1.8;pointer-events:auto;font-size:10.5px}
@media (max-width:900px){.fs-corner.tl{max-width:none;right:16px}}
.ft-nav,.ft-stage{display:block}.ft-nav a,.ft-stage a{color:inherit;opacity:.72;text-decoration:none;border-bottom:1px dotted currentColor}.ft-nav a:hover,.ft-stage a:hover{opacity:1}
.ft-home b{font-family:Georgia,serif}.ft-home i{color:#C8231A;font-style:normal}.ft-nav .ft-home{border:0;opacity:1;margin-right:6px}
.fs-html p{margin:0 0 8px}.fs-html .fs-h{font-weight:700;margin-top:12px;margin-bottom:4px}.fs-html .fs-n{opacity:.6;margin-left:4px;font-size:.92em}
.fs-html ul.fs-aides{margin:0 0 8px;padding-left:16px}.fs-html ul.fs-aides li{margin:2px 0}.fs-html a{color:inherit}
.fs-html .fs-src{opacity:.6;font-size:.88em;margin-top:10px}
.fs-insp{max-height:62vh;overflow:auto}
</style>
</head>
<body>
${js("three.bundle.js")}
${js("des.js")}
${js("look.js")}
${js("kit.js")}
${js("world.js")}
${js("app.js")}
<script>
FactorySkill.define(${JSON.stringify(spec).replace(/<\/script/gi, "<\\/script")})
</script>
</body>
</html>
`;
}

// ---- vérification avec le même moteur, puis écriture
const ctx = { console }; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(read("fabrique/assets/des.js"), ctx);
for (const sec of SECTEURS) {
  const spec = specFor(sec);
  const plan = ctx.FactorySkill.plan(spec);
  const t0 = Date.now(); const f = ctx.FactorySkill.forecast(plan, {}, { days: 10, release: "takt" }); const ms = Date.now() - t0;
  const out = path.join(root, "fabrique", (sec.slug === "tous" ? "index" : sec.slug) + ".html");
  fs.writeFileSync(out, page(spec, sec));
  console.log(`${sec.slug.padEnd(20)} entrées ${String(spec.demand.perDay).padStart(4)}/an · 1 jeton = ${spec.product.perToken} · places ${plan.stations.map((s) => s.servers).join("/")} · atteignent la croissance ${f.perDay.toFixed(1)}/an (prévision en ${ms} ms)`);
}
