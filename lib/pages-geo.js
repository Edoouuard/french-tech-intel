// Pages « réponse » pour le référencement classique et les moteurs IA (GEO) :
// classements, levées de la semaine, données ouvertes (CSV), flux RSS, page d'installation MCP
// et pages en anglais. Branchées dans lib/pages.js (createPages) avec ses outils de rendu.

const MCP_URL = "https://www.insights-french-tech.com/mcp";
const MCP_NAME = "insights-french-tech";

function createGeoPages(ctx) {
  const { SITE, D, INS, page, panel, kpi, dealTable, chips, esc, amtLong, amt, monthLabel, MonthLabel, listFr, truncate, sum, stats, byYear, YEARS, CUR, ASOF, asofLabel, yLabel, sourceLine, faqLd, faqHtml, datasetLd, startupUrl, fundUrl, GENERIC, ORG, monthKeys, LATEST, slugify } = ctx;

  const dayKey = (d) => d.date + "-" + String(d.day || 1).padStart(2, "0");
  const addDays = (iso, n) => { const t = new Date(iso + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const frDate = (iso) => { const [y, m, d] = iso.split("-"); return `${+d} ${["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][+m - 1]} ${y}`; };
  const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const enDate = (iso) => { const [y, m, d] = iso.split("-"); return `${EN_MONTHS[+m - 1]} ${+d}, ${y}`; };
  const amtEn = (m) => (m == null ? "undisclosed" : m >= 1000 ? "€" + (m / 1000).toFixed(1).replace(".0", "") + "bn" : "€" + (m >= 10 ? Math.round(m) : Math.round(m * 10) / 10) + "m");
  const itemListLd = (name, items) => ({ "@context": "https://schema.org", "@type": "ItemList", name, numberOfItems: items.length, itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.name, url: x.url ? SITE + x.url : undefined })) });
  const ago12 = monthKeys[11] || monthKeys[monthKeys.length - 1];

  // ---------- Levées de la semaine (7 jours jusqu'à la dernière levée datée)
  const WEEK_FROM = addDays(ASOF, -6);
  const weekDeals = D.filter((d) => d.day && dayKey(d) >= WEEK_FROM && dayKey(d) <= ASOF).sort((a, b) => dayKey(b).localeCompare(dayKey(a)) || (b.amount_eur_m || 0) - (a.amount_eur_m || 0));

  function weekPage() {
    const W = stats(weekDeals);
    const top = W.top.slice(0, 3);
    const lede = weekDeals.length
      ? `Du ${esc(frDate(WEEK_FROM))} au ${esc(frDate(ASOF))}, ${W.n} startups françaises ont annoncé une levée de fonds${W.tot ? `, pour ${esc(amtLong(W.tot))} au total` : ""}${top.length ? `. Les plus gros tours : ${esc(listFr(top.map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`)))}` : ""}.`
      : `Aucune levée datée entre le ${esc(frDate(WEEK_FROM))} et le ${esc(frDate(ASOF))}.`;
    const qa = [
      ["Quelles startups françaises ont levé des fonds cette semaine ?", weekDeals.length ? `Du ${frDate(WEEK_FROM)} au ${frDate(ASOF)} : ${listFr(weekDeals.slice(0, 8).map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`))}${weekDeals.length > 8 ? ` et ${weekDeals.length - 8} autres` : ""}.` : ""],
      ["Quelle est la plus grosse levée de la semaine en France ?", top[0] ? `${top[0].company}, ${top[0].stage_raw || "tour"} de ${amtLong(top[0].amount_eur_m)}${top[0].investors.length ? ` avec ${listFr(top[0].investors.slice(0, 3))}` : ""}.` : ""],
      ["À quelle fréquence cette liste est-elle mise à jour ?", "Chaque lundi, avec les levées annoncées la semaine précédente. Les mois complets sont sur la page Levées par mois."],
    ].filter(([, a]) => a);
    const body = `<div class="grid">${kpi("Levées", String(W.n), `du ${frDate(WEEK_FROM)} au ${frDate(ASOF)}`)}${kpi("Montant total", W.tot ? amtLong(W.tot) : "n.c.", "montants communiqués")}${kpi("Ticket médian", W.med != null ? amtLong(W.med) : "n.c.", "de la semaine", "c3", true)}${top[0] ? kpi("Plus gros tour", top[0].company, `${amtLong(top[0].amount_eur_m)} · ${top[0].stage_raw || "NC"}`, "c3", true) : ""}</div>
${weekDeals.length ? panel("Toutes les levées de la semaine", "de la plus récente à la plus ancienne", dealTable(weekDeals)) : ""}
${panel("Questions fréquentes", "", faqHtml(qa))}
<div class="pnav"><a class="btn sm" href="/levees/${LATEST}">Tout ${esc(monthLabel(LATEST))} →</a><a class="btn sm" href="/feed.xml">Flux RSS</a><a class="btn sm" href="/barometre">Baromètre</a></div>`;
    return page({
      path: "/levees-de-la-semaine", nav: "levees", app: "/#levees",
      title: `Levées de fonds de la semaine : startups françaises du ${frDate(WEEK_FROM)} au ${frDate(ASOF)} | Insights French Tech`,
      description: truncate(`${W.n} levées de startups françaises cette semaine${W.tot ? ` pour ${amtLong(W.tot)}` : ""}${top[0] ? `, dont ${top[0].company} (${amtLong(top[0].amount_eur_m)})` : ""}. Mise à jour chaque lundi.`, 158),
      h1: "Les levées de fonds <em>de la semaine</em>", lede,
      crumbs: [{ name: "Levées", path: "/levees" }, { name: "Cette semaine", path: "/levees-de-la-semaine" }], body,
      jsonld: [itemListLd(`Levées de fonds de startups françaises du ${frDate(WEEK_FROM)} au ${frDate(ASOF)}`, weekDeals.map((d) => ({ name: `${d.company} : ${amtLong(d.amount_eur_m)}`, url: startupUrl(d.company) }))), faqLd(qa)],
    });
  }

  // ---------- Classements
  const last12 = D.filter((d) => d.date >= ago12);
  const invRank = (deals) => { const c = {}; deals.forEach((d) => [...new Set(d.investors)].forEach((n) => { if (!GENERIC.test(n.trim()) && !/business angels?|^angels?$/i.test(n)) { c[n] = c[n] || { n: 0, m: 0, cos: [] }; c[n].n++; c[n].m += d.amount_eur_m || 0; if (c[n].cos.length < 3) c[n].cos.push(d.company); } })); return Object.entries(c).sort((a, b) => b[1].n - a[1].n || b[1].m - a[1].m); };
  const rankTable = (rows, cols) => `<div class="table"><div class="tr head t-rank"><span>#</span>${cols.map((c) => `<span${c.r ? ' class="r"' : ""}>${esc(c.h)}</span>`).join("")}</div>${rows.map((r, i) => { const u = r.url; const tag = u ? `a href="${u}"` : "div"; return `<${tag} class="tr row t-rank"><span class="dt">${i + 1}</span>${cols.map((c) => `<span class="${c.r ? "r" : c.cls || ""}">${c.f(r)}</span>`).join("")}</${u ? "a" : "div"}>`; }).join("")}</div>`;

  const RANKS = {};
  YEARS.forEach((y) => {
    RANKS[`plus-grosses-levees-${y}`] = {
      title: `Les plus grosses levées de fonds de la French Tech en ${y}`, short: `Plus grosses levées ${y}`,
      build() {
        const deals = D.filter((d) => d.date.startsWith(y) && d.amount_eur_m != null).sort((a, b) => b.amount_eur_m - a.amount_eur_m).slice(0, 30);
        const S = stats(D.filter((d) => d.date.startsWith(y)));
        const rows = deals.map((d) => ({ ...d, url: startupUrl(d.company) }));
        const facts = [`En ${yLabel(y)}, ${S.n} startups françaises ont levé ${amtLong(S.tot)} ; les 10 plus gros tours en représentent ${S.tot ? Math.round((sum(deals.slice(0, 10).map((d) => d.amount_eur_m)) / S.tot) * 100) : 0} %.`, deals[0] ? `Le plus gros tour de ${y} est celui de ${deals[0].company} (${deals[0].sector_raw || "secteur n.c."}) : ${amtLong(deals[0].amount_eur_m)} en ${monthLabel(deals[0].date)}.` : ""].filter(Boolean);
        return {
          lede: `Le top 30 des levées annoncées par des startups françaises en ${esc(yLabel(y))}, par montant.`, facts,
          table: rankTable(rows, [{ h: "Startup", cls: "nm", f: (r) => `${esc(r.company)}<small>${esc(r.sector_raw || "")}</small>` }, { h: "Stade", f: (r) => esc(r.stage_raw || "NC") }, { h: "Mois", f: (r) => esc(MonthLabel(r.date)) }, { h: "Montant", r: true, f: (r) => `<b class="amt">${esc(amtLong(r.amount_eur_m))}</b>` }]),
          items: rows.map((d) => ({ name: `${d.company} (${amtLong(d.amount_eur_m)})`, url: d.url })),
          qa: [[`Quelle est la plus grosse levée de fonds française en ${y} ?`, deals[0] ? `${deals[0].company}, avec ${amtLong(deals[0].amount_eur_m)} (${deals[0].stage_raw || "tour"}, ${monthLabel(deals[0].date)}), devant ${listFr(deals.slice(1, 4).map((d) => `${d.company} (${amtLong(d.amount_eur_m)})`))}.` : ""]],
        };
      },
    };
  });
  const fundRank = (key, label, filter, note) => {
    RANKS[key] = {
      title: label, short: label.replace(/ en France.*$/, ""),
      build() {
        const R = invRank(last12.filter(filter)).slice(0, 30);
        const rows = R.map(([n, v]) => ({ name: n, ...v, url: fundUrl(n) }));
        return {
          lede: `${esc(note)} Classement sur les 12 derniers mois (depuis ${esc(monthLabel(ago12))}), par nombre de levées auxquelles l'investisseur a participé.`,
          facts: rows[0] ? [`Sur les 12 derniers mois, ${rows[0].name} est l'investisseur le plus actif (${rows[0].n} levées), devant ${listFr(rows.slice(1, 4).map((r) => `${r.name} (${r.n})`))}.`] : [],
          table: rankTable(rows, [{ h: "Investisseur", cls: "nm", f: (r) => `${esc(r.name)}<small>dont ${esc(listFr(r.cos))}</small>` }, { h: "Levées", r: true, f: (r) => String(r.n) }, { h: "Montant des tours", r: true, f: (r) => esc(amtLong(r.m)) }]),
          items: rows.map((r) => ({ name: `${r.name} (${r.n} levées)`, url: r.url })),
          qa: [[`${label.replace(/^Les /, "Quels sont les ")} ?`, rows.length ? `Sur 12 mois : ${listFr(rows.slice(0, 6).map((r) => `${r.name} (${r.n} levées)`))}.` : ""]],
        };
      },
    };
  };
  fundRank("fonds-les-plus-actifs", "Les fonds les plus actifs en France", () => true, "Fonds VC, investisseurs publics et corporates qui participent au plus grand nombre de levées de startups françaises.");
  fundRank("fonds-seed", "Les fonds seed les plus actifs en France", (d) => d.stage_raw === "Pre-seed" || d.stage_raw === "Seed", "Investisseurs les plus présents dans les tours pre-seed et seed.");
  fundRank("fonds-serie-a", "Les fonds série A les plus actifs en France", (d) => d.stage_raw === "Série A", "Investisseurs les plus présents dans les séries A.");
  fundRank("fonds-ia", "Les fonds les plus actifs dans l'IA en France", (d) => d.sector_raw === "IA", "Investisseurs les plus présents dans les levées de startups françaises d'intelligence artificielle.");
  RANKS["startups-les-mieux-financees"] = {
    title: "Les startups françaises les mieux financées depuis 2024", short: "Startups les mieux financées",
    build() {
      const by = new Map(); D.forEach((d) => { const k = d.company.toLowerCase(); const o = by.get(k) || { name: d.company, m: 0, n: 0, sector: d.sector_raw, last: d }; o.m += d.amount_eur_m || 0; o.n++; if (dayKey(d) > dayKey(o.last)) o.last = d; by.set(k, o); });
      const rows = [...by.values()].filter((r) => r.m > 0).sort((a, b) => b.m - a.m).slice(0, 30).map((r) => ({ ...r, url: startupUrl(r.name) }));
      return {
        lede: "Le total levé par chaque startup française depuis janvier 2024, toutes levées confondues (montants communiqués).",
        facts: rows[0] ? [`Depuis 2024, ${rows[0].name} est la startup française qui a le plus levé : ${amtLong(rows[0].m)} en ${rows[0].n} tour${rows[0].n > 1 ? "s" : ""}.`] : [],
        table: rankTable(rows, [{ h: "Startup", cls: "nm", f: (r) => `${esc(r.name)}<small>${esc(r.sector || "")}</small>` }, { h: "Tours", r: true, f: (r) => String(r.n) }, { h: "Dernier tour", f: (r) => esc(MonthLabel(r.last.date)) }, { h: "Total levé", r: true, f: (r) => `<b class="amt">${esc(amtLong(r.m))}</b>` }]),
        items: rows.map((r) => ({ name: `${r.name} (${amtLong(r.m)})`, url: r.url })),
        qa: [["Quelle startup française a le plus levé depuis 2024 ?", rows[0] ? `${rows[0].name} (${amtLong(rows[0].m)}), puis ${listFr(rows.slice(1, 4).map((r) => `${r.name} (${amtLong(r.m)})`))}.` : ""]],
      };
    },
  };

  function rankPage(slug) {
    const R = RANKS[slug]; if (!R) return null;
    const b = R.build();
    const qa = b.qa.filter(([, a]) => a);
    const body = `${b.facts.length ? panel("À retenir", sourceLine, `<ul class="facts">${b.facts.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul>`) : ""}
${panel(esc(R.title), `données au ${esc(asofLabel)}`, b.table)}
${qa.length ? panel("Questions fréquentes", "", faqHtml(qa)) : ""}
${panel("Autres classements", "", `<div class="chips">${Object.entries(RANKS).filter(([k]) => k !== slug).map(([k, v]) => `<a class="chip" href="/classements/${k}">${esc(v.short)}</a>`).join("")}</div>`)}`;
    return page({
      path: `/classements/${slug}`, nav: "barometre", app: "/#ov",
      title: `${R.title} (${asofLabel}) | Insights French Tech`,
      description: truncate(`${b.facts[0] || R.title}. Classement mis à jour chaque lundi, avec les sources de chaque levée.`, 158),
      h1: esc(R.title).replace(/(French Tech|France|2024|20\d\d)/, "<em>$1</em>"), lede: b.lede,
      crumbs: [{ name: "Classements", path: "/classements" }, { name: R.short, path: `/classements/${slug}` }], body,
      jsonld: [itemListLd(R.title, b.items), ...(qa.length ? [faqLd(qa)] : [])],
    });
  }
  function ranksIndex() {
    const body = panel("Classements", sourceLine, `<div class="table">${Object.entries(RANKS).map(([k, v]) => `<a class="tr row t-sec" href="/classements/${k}"><span class="nm">${esc(v.title)}</span><span class="r"></span><span class="r">→</span></a>`).join("")}</div>`);
    return page({ path: "/classements", nav: "barometre", app: "/#ov", title: "Classements de la French Tech : plus grosses levées, fonds les plus actifs | Insights French Tech", description: "Les plus grosses levées de fonds par année, les fonds VC les plus actifs (seed, série A, IA) et les startups françaises les mieux financées, mis à jour chaque lundi.", h1: "Classements <em>French Tech</em>", lede: "Les tops les plus demandés, recalculés chaque lundi à partir de la base des levées.", crumbs: [{ name: "Classements", path: "/classements" }], body });
  }

  // ---------- Données ouvertes : CSV et page de présentation
  const csvCell = (v) => { const s = v == null ? "" : String(v); return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  function csv() {
    const head = ["date", "startup", "secteur", "stade", "montant_millions_eur", "investisseurs", "fiche", "source"];
    const rows = D.slice().sort((a, b) => dayKey(b).localeCompare(dayKey(a))).map((d) => [d.day ? dayKey(d) : d.date, d.company, d.sector_raw || "", d.stage_raw || "", d.amount_eur_m == null ? "" : d.amount_eur_m, d.investors.join(" | "), (startupUrl(d.company) ? SITE + startupUrl(d.company) : ""), (d.sources[0] && d.sources[0].url) || ""]);
    return "﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  }
  function dataPage() {
    const A = stats(D);
    const body = `<div class="grid">${kpi("Levées", String(A.n), "depuis janvier 2024")}${kpi("Colonnes", "8", "date, startup, secteur, stade, montant, investisseurs, fiche, source")}${kpi("Mise à jour", "chaque lundi", `données au ${asofLabel}`, "c3", true)}${kpi("Format", "CSV UTF-8", "séparateur virgule", "c3", true)}</div>
${panel("Télécharger", "", `<p><a class="btn btn-primary sm" href="/donnees/levees-french-tech.csv" download>Télécharger le CSV des levées (${A.n} lignes)</a></p><p class="muted">Une ligne par levée annoncée par une startup française depuis janvier 2024. Les montants sont ceux annoncés, en millions d'euros ; vide quand ils ne sont pas communiqués. Les investisseurs sont séparés par « | ».</p>`)}
${panel("Réutilisation", "", `<p>Vous pouvez réutiliser ces données, y compris dans un article, une étude ou un outil, en citant la source : <b>« Insights French Tech (insights-french-tech.com), données au ${esc(asofLabel)} »</b>, avec un lien vers la page consultée.</p><p>Pour interroger la base depuis un assistant IA plutôt que de télécharger le fichier, branchez le <a href="/assistant-ia">serveur MCP</a>.</p>`)}
${panel("Dictionnaire des colonnes", "", `<div class="table">${[["date", "Date de l'annonce (AAAA-MM-JJ, ou AAAA-MM si le jour est inconnu)"], ["startup", "Nom de la startup"], ["secteur", "Secteur principal"], ["stade", "Pre-seed, Seed, Série A, B, C, Growth…"], ["montant_millions_eur", "Montant annoncé, en millions d'euros"], ["investisseurs", "Investisseurs cités, séparés par « | »"], ["fiche", "Fiche de la startup sur Insights French Tech"], ["source", "Article ou communiqué d'origine"]].map(([k, v]) => `<div class="tr row t-sec"><span class="nm"><code>${k}</code></span><span class="inv" style="grid-column:span 2">${esc(v)}</span></div>`).join("")}</div>`)}`;
    return page({
      path: "/donnees", nav: "barometre", app: "",
      title: "Données ouvertes : levées de fonds des startups françaises (CSV) | Insights French Tech",
      description: `Téléchargez la base des ${A.n} levées de fonds de startups françaises depuis 2024 au format CSV : montants, stades, secteurs, investisseurs et sources. Mise à jour chaque lundi.`,
      h1: "Données <em>ouvertes</em>", lede: `La base des levées de la French Tech depuis janvier 2024, en un fichier CSV mis à jour chaque lundi.`,
      crumbs: [{ name: "Données", path: "/donnees" }], body,
      jsonld: [datasetLd("Levées de fonds des startups françaises depuis 2024 (CSV)", `Une ligne par levée annoncée par une startup française depuis janvier 2024 : ${A.n} tours, avec date, secteur, stade, montant, investisseurs et source. Mise à jour chaque lundi.`, "/donnees", { more: { distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: SITE + "/donnees/levees-french-tech.csv" }, { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: MCP_URL, description: "Serveur MCP (Model Context Protocol)" }] } })],
    });
  }

  // ---------- Flux RSS des dernières levées
  const xml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]));
  function rss() {
    const items = D.filter((d) => d.day).sort((a, b) => dayKey(b).localeCompare(dayKey(a))).slice(0, 60);
    const rfc = (d) => new Date(dayKey(d) + "T08:00:00Z").toUTCString();
    return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Insights French Tech : levées de fonds des startups françaises</title>
<link>${SITE}/levees-de-la-semaine</link>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
<description>Chaque levée de fonds annoncée par une startup française : montant, stade, secteur et investisseurs. Mis à jour chaque lundi.</description>
<language>fr</language>
<lastBuildDate>${new Date(ASOF + "T08:00:00Z").toUTCString()}</lastBuildDate>
${items.map((d) => { const u = SITE + (startupUrl(d.company) || "/levees/" + d.date); return `<item><title>${xml(`${d.company} lève ${amtLong(d.amount_eur_m)}${d.stage_raw && d.stage_raw !== "NC" ? ` (${d.stage_raw})` : ""}`)}</title><link>${xml(u)}</link><guid isPermaLink="false">ift-${xml(d.id || d.company + dayKey(d))}</guid><pubDate>${rfc(d)}</pubDate>${d.sector_raw ? `<category>${xml(d.sector_raw)}</category>` : ""}<description>${xml(`${d.company}${d.sector_raw ? ` (${d.sector_raw})` : ""} annonce une levée de ${amtLong(d.amount_eur_m)}${d.investors.length ? ` auprès de ${listFr(d.investors.slice(0, 4))}` : ""}.${d.pitch ? " " + truncate(d.pitch, 220) : ""}`)}</description></item>`; }).join("\n")}
</channel></rss>
`;
  }

  // ---------- Installer le serveur MCP (FR et EN)
  const cursorLink = "cursor://anysphere.cursor-deeplink/mcp/install?name=" + MCP_NAME + "&config=" + Buffer.from(JSON.stringify({ url: MCP_URL })).toString("base64");
  const vscodeLink = "vscode:mcp/install?" + encodeURIComponent(JSON.stringify({ name: MCP_NAME, type: "http", url: MCP_URL }));
  const code = (s) => `<pre style="white-space:pre-wrap;word-break:break-all;background:var(--bg2,rgba(127,127,127,.08));padding:12px;border-radius:8px;font-family:'JetBrains Mono',monospace;font-size:.85rem;margin:8px 0">${esc(s)}</pre>`;
  const installSteps = (en) => [
    [en ? "Claude (web, desktop, mobile)" : "Claude (web, bureau, mobile)", en ? `Settings → Connectors → <b>Add custom connector</b>, then paste the server URL.` : `Paramètres → Connecteurs → <b>Ajouter un connecteur personnalisé</b>, puis collez l'adresse du serveur.`, code(MCP_URL)],
    ["ChatGPT", en ? `Settings → Apps &amp; Connectors → Advanced → turn on developer mode, then <b>Create</b> a connector with the server URL (no authentication).` : `Paramètres → Applications et connecteurs → Avancé → activez le mode développeur, puis <b>Créer</b> un connecteur avec l'adresse du serveur (sans authentification).`, code(MCP_URL)],
    ["Cursor", en ? "One click:" : "En un clic :", `<p><a class="btn btn-primary sm" href="${esc(cursorLink)}">${en ? "Add to Cursor" : "Ajouter à Cursor"}</a></p>`],
    ["VS Code (Copilot)", en ? "One click:" : "En un clic :", `<p><a class="btn btn-primary sm" href="${esc(vscodeLink)}">${en ? "Add to VS Code" : "Ajouter à VS Code"}</a></p>`],
    ["Claude Code", en ? "In a terminal:" : "Dans un terminal :", code(`claude mcp add --transport http ${MCP_NAME} ${MCP_URL}`)],
    [en ? "Any other MCP client" : "Tout autre client MCP", en ? "Streamable HTTP, no authentication, stateless:" : "Streamable HTTP, sans authentification, sans état :", code(JSON.stringify({ mcpServers: { [MCP_NAME]: { type: "http", url: MCP_URL } } }, null, 2))],
  ];
  const stepsHtml = (en) => `<div class="table">${installSteps(en).map(([t, p, extra]) => `<div style="padding:14px 0;border-top:1px solid var(--line)"><b>${esc(t)}</b><p style="margin:6px 0">${p}</p>${extra}</div>`).join("")}</div>`;
  const examplesFr = ["Quelles startups IA françaises ont levé plus de 10 M€ depuis septembre, et avec quels fonds ?", "Je lève une seed de 3 M€ dans la santé : quels fonds français investissent à ce stade ?", "Quels groupes ont racheté des startups SaaS françaises cette année ?", "Compare les levées fintech en Allemagne et au Royaume-Uni en 2025.", "Quelles aides non dilutives pour une startup deeptech en amorçage ?"];
  const examplesEn = ["Which French AI startups raised more than €10m since September, and with which funds?", "I'm raising a €3m seed in healthtech: which French VCs invest at this stage?", "Who acquired French SaaS startups this year, and at what price?", "Compare fintech funding in Germany and the UK in 2025.", "What non-dilutive funding can a French deeptech startup get at pre-seed?"];
  function mcpPage(en) {
    const A = stats(D);
    const qa = en ? [
      ["What is the Insights French Tech MCP server?", `A free, read-only Model Context Protocol server that lets Claude, ChatGPT, Cursor and other AI assistants query ${A.n} French startup funding rounds since 2024, M&A deals, active VC funds, European rounds (UK, Germany, Italy, Spain) and 60+ non-dilutive funding programs.`],
      ["Does it need an account or an API key?", "No. The server is public, stateless and requires no authentication."],
      ["How fresh is the data?", `Updated every Monday. Latest data: ${enDate(ASOF)}.`],
    ] : [
      ["Qu'est-ce que le serveur MCP d'Insights French Tech ?", `Un serveur Model Context Protocol gratuit et en lecture seule : Claude, ChatGPT, Cursor ou tout assistant compatible y cherche les ${A.n} levées de startups françaises depuis 2024, les rachats, les fonds VC actifs, les levées européennes (Royaume-Uni, Allemagne, Italie, Espagne) et plus de 60 aides non dilutives.`],
      ["Faut-il un compte ou une clé d'API ?", "Non. Le serveur est public, sans état et sans authentification."],
      ["Les données sont-elles à jour ?", `Elles sont mises à jour chaque lundi. Dernières données : ${frDate(ASOF)}.`],
    ];
    const body = `${panel(en ? "Connect in under a minute" : "Brancher en moins d'une minute", en ? "server URL: " + MCP_URL : "adresse du serveur : " + MCP_URL, stepsHtml(en))}
${panel(en ? "Try these prompts" : "Exemples de questions", "", `<ul class="facts">${(en ? examplesEn : examplesFr).map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul>`)}
${panel(en ? "What's inside" : "Ce que contient le serveur", "", `<p>${en ? `30 read-only tools, including <code>search_deals</code>, <code>get_startup</code>, <code>find_investors</code>, <code>get_investor</code>, <code>comparables</code>, <code>exits_and_ma</code>, <code>likely_acquirers</code>, <code>search_europe_deals</code>, <code>find_non_dilutive_funding</code>, <code>market_overview</code>, <code>whats_new</code> and <code>fundraising_brief</code>. Every round links to its source.` : `30 outils en lecture seule, dont <code>search_deals</code>, <code>get_startup</code>, <code>find_investors</code>, <code>get_investor</code>, <code>comparables</code>, <code>exits_and_ma</code>, <code>likely_acquirers</code>, <code>search_europe_deals</code>, <code>find_non_dilutive_funding</code>, <code>market_overview</code>, <code>whats_new</code> et <code>fundraising_brief</code>. Chaque levée renvoie à sa source.`}</p><p class="muted">${en ? "Also listed in the official MCP Registry as" : "Également publié sur le registre MCP officiel sous le nom"} <code>io.github.Edoouuard/insights-french-tech</code>. <a href="${en ? "/confidentialite" : "/confidentialite"}">${en ? "Privacy policy (French)" : "Politique de confidentialité"}</a>.</p>`)}
${panel(en ? "FAQ" : "Questions fréquentes", "", faqHtml(qa))}`;
    const softwareLd = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Insights French Tech MCP server", applicationCategory: "DeveloperApplication", operatingSystem: "Any", url: SITE + (en ? "/en/mcp-server" : "/assistant-ia"), offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" }, publisher: ORG, description: qa[0][1] };
    return page({
      path: en ? "/en/mcp-server" : "/assistant-ia", nav: "mcp", app: "", lang: en ? "en" : "fr",
      alternates: { fr: "/assistant-ia", en: "/en/mcp-server" },
      title: en ? "French startup funding data in Claude, ChatGPT and Cursor (MCP server) | Insights French Tech" : "Les levées de la French Tech dans Claude, ChatGPT et Cursor (serveur MCP) | Insights French Tech",
      description: en ? `Connect the free Insights French Tech MCP server to Claude, ChatGPT, Cursor or VS Code: ${A.n} French startup funding rounds, VC funds, M&A and European rounds. No API key.` : `Branchez le serveur MCP gratuit d'Insights French Tech à Claude, ChatGPT, Cursor ou VS Code : ${A.n} levées, fonds VC, rachats et levées européennes. Sans clé d'API.`,
      h1: en ? "French startup data <em>in your AI assistant</em>" : "La French Tech <em>dans votre IA</em>",
      lede: en ? "A free, public MCP server: your assistant searches funding rounds, investors, acquisitions and comparables itself, and cites the sources." : "Un serveur MCP gratuit et public : votre assistant cherche lui-même les levées, les investisseurs, les rachats et les comparables, et cite les sources.",
      crumbs: [{ name: en ? "MCP server" : "Serveur MCP", path: en ? "/en/mcp-server" : "/assistant-ia" }], body,
      jsonld: [softwareLd, faqLd(qa)],
    });
  }

  // ---------- Page d'accueil en anglais (chiffres clés citables)
  function enHome() {
    const Y = byYear(D), A = stats(D), last = Y[CUR], prev = Y[YEARS[YEARS.length - 2]];
    const R = stats(last12);
    const yl = (y) => (y === CUR ? `${y} (to ${enDate(ASOF)})` : y);
    const facts = [
      `Since January 2024, French startups have announced ${A.n} funding rounds totalling ${amtEn(A.tot)} (disclosed amounts).`,
      ...YEARS.slice().reverse().map((y) => `In ${yl(y)}: ${Y[y].n} rounds for ${amtEn(Y[y].tot)}, median round ${amtEn(Y[y].med)}${Y[y].top[0] ? `; largest round: ${Y[y].top[0].company} (${amtEn(Y[y].top[0].amount_eur_m)})` : ""}.`),
      R.investors[0] ? `Most active investor over the last 12 months: ${R.investors[0][0]} (${R.investors[0][1]} rounds), followed by ${R.investors.slice(1, 4).map(([n, c]) => `${n} (${c})`).join(", ")}.` : "",
    ].filter(Boolean);
    const qa = [
      [`How much did French startups raise in ${prev ? YEARS[YEARS.length - 2] : CUR}?`, prev ? `${prev.n} rounds for ${amtEn(prev.tot)} in ${YEARS[YEARS.length - 2]} (disclosed amounts), with a median round of ${amtEn(prev.med)}, according to Insights French Tech.` : ""],
      [`How much has French Tech raised in ${CUR}?`, `${last.n} rounds for ${amtEn(last.tot)} as of ${enDate(ASOF)}. Figures are updated every Monday.`],
      [`What is the largest French startup funding round in ${CUR}?`, last.top[0] ? `${last.top[0].company} with ${amtEn(last.top[0].amount_eur_m)}, ahead of ${last.top.slice(1, 3).map((d) => `${d.company} (${amtEn(d.amount_eur_m)})`).join(" and ")}.` : ""],
      ["Who are the most active VCs in France?", `Over the last 12 months: ${R.investors.slice(0, 6).map(([n, c]) => `${n} (${c} rounds)`).join(", ")}.`],
      ["Where does the data come from?", "Every round is collected from public press articles and announcements, with a link to its source. The database is updated every Monday; amounts are as announced, in euros."],
    ].filter(([, a]) => a);
    const yearTableEn = `<div class="table"><div class="tr head t-year"><span>Year</span><span class="r">Rounds</span><span class="r">Amount</span><span class="r">Median</span><span>Largest round</span></div>${YEARS.slice().reverse().map((y) => { const s = Y[y]; const t = s.top[0]; return `<div class="tr row t-year"><span class="dt">${esc(yl(y))}</span><span class="r">${s.n}</span><span class="r amt">${esc(amtEn(s.tot))}</span><span class="r">${esc(amtEn(s.med))}</span><span class="nm">${t ? `${esc(t.company)} · ${esc(amtEn(t.amount_eur_m))}` : "—"}</span></div>`; }).join("")}</div>`;
    const top = A.top.slice(0, 15);
    const body = `<div class="grid">${kpi("Rounds since 2024", String(A.n), "French startups")}${kpi("Total raised", amtEn(A.tot), "disclosed amounts")}${kpi(`Rounds in ${CUR}`, String(last.n), `to ${enDate(ASOF)}`)}${kpi(`Raised in ${CUR}`, amtEn(last.tot), prev ? `${YEARS[YEARS.length - 2]}: ${amtEn(prev.tot)}` : "")}</div>
${panel("Key figures", `Source: Insights French Tech (insights-french-tech.com), data as of ${esc(enDate(ASOF))}.`, `<ul class="facts">${facts.map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul>`)}
${panel("Year by year", "disclosed amounts, in euros", yearTableEn)}
${panel("Largest French startup rounds since 2024", "", `<div class="table">${top.map((d) => `<a class="tr row t-sec" href="${startupUrl(d.company) || "#"}"><span class="nm">${esc(d.company)}<small>${esc(d.sector_raw || "")} · ${esc(d.stage_raw || "")}</small></span><span class="r">${esc(EN_MONTHS[+d.date.slice(5, 7) - 1].slice(0, 3) + " " + d.date.slice(0, 4))}</span><span class="r amt">${esc(amtEn(d.amount_eur_m))}</span></a>`).join("")}</div>`)}
${panel("Most active investors", "last 12 months, number of rounds", chips(R.investors.slice(0, 16).map(([n]) => n), (n) => R.investors.find((x) => x[0] === n)[1]))}
${panel("Query this data from your AI assistant", "", `<p>Connect the free <a href="/en/mcp-server">Insights French Tech MCP server</a> to Claude, ChatGPT, Cursor or VS Code. You can also <a href="/donnees">download the CSV</a> (French column names).</p>`)}
${panel("FAQ", "", faqHtml(qa))}`;
    return page({
      path: "/en", nav: "barometre", app: "/", lang: "en", alternates: { fr: "/barometre", en: "/en" },
      title: `French Tech funding tracker ${CUR}: startup rounds, VCs and M&A | Insights French Tech`,
      description: truncate(`How much do French startups raise? ${last.n} rounds for ${amtEn(last.tot)} in ${CUR}, ${A.n} since 2024. Largest rounds, most active VCs, updated every Monday.`, 158),
      h1: "French Tech <em>funding tracker</em>",
      lede: `${A.n} funding rounds by French startups since January 2024, totalling ${esc(amtEn(A.tot))}. In ${esc(yl(CUR))}: ${last.n} rounds and ${esc(amtEn(last.tot))}. Updated every Monday.`,
      crumbs: [{ name: "English", path: "/en" }], body,
      jsonld: [datasetLd("French startup funding rounds since 2024", `Funding rounds announced by French startups since January 2024: ${A.n} rounds with amount, stage, sector, investors and source. Updated every Monday.`, "/en", { more: { inLanguage: "en" } }), faqLd(qa)],
    });
  }

  // ---------- URL à signaler en priorité (IndexNow) et entrées du plan du site
  const sitemapUrls = () => [
    { loc: "/levees-de-la-semaine", pr: "0.9", cf: "weekly" }, { loc: "/classements", pr: "0.8", cf: "weekly" },
    ...Object.keys(RANKS).map((k) => ({ loc: `/classements/${k}`, pr: "0.8", cf: "weekly" })),
    { loc: "/donnees", pr: "0.7", cf: "weekly" }, { loc: "/assistant-ia", pr: "0.8", cf: "monthly" },
    { loc: "/en", pr: "0.8", cf: "weekly" }, { loc: "/en/mcp-server", pr: "0.8", cf: "monthly" },
  ];
  const freshUrls = () => {
    const since = addDays(ASOF, -13);
    const recent = D.filter((d) => d.day && dayKey(d) >= since);
    return [...new Set(["/", "/barometre", "/levees", `/levees/${CUR}`, `/levees/${LATEST}`, "/startups", "/fonds", "/secteurs", "/europe", ...sitemapUrls().map((u) => u.loc), ...recent.map((d) => startupUrl(d.company)).filter(Boolean), ...recent.flatMap((d) => d.investors.map(fundUrl)).filter(Boolean)])];
  };

  function render(p) {
    let m;
    if (p === "/levees-de-la-semaine") return { body: weekPage() };
    if (p === "/classements") return { body: ranksIndex() };
    if ((m = p.match(/^\/classements\/([a-z0-9-]+)$/))) return { body: rankPage(m[1]) };
    if (p === "/donnees") return { body: dataPage() };
    if (p === "/donnees/levees-french-tech.csv") return { type: "text/csv; charset=utf-8", body: csv() };
    if (p === "/feed.xml") return { type: "application/rss+xml; charset=utf-8", body: rss() };
    if (p === "/assistant-ia") return { body: mcpPage(false) };
    if (p === "/en/mcp-server") return { body: mcpPage(true) };
    if (p === "/en") return { body: enHome() };
    return null;
  }

  return { render, sitemapUrls, freshUrls, rankKeys: Object.keys(RANKS), weekCount: weekDeals.length };
}

module.exports = { createGeoPages };
