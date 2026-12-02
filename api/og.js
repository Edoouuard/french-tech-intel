// Images d'aperçu (Open Graph, 1200×630) pour les partages LinkedIn, X, Slack, WhatsApp… :
// /og/<chemin de la page>.png, par exemple /og/startup/korben.png ou /og/index.png pour l'accueil.
// Le titre, le fil d'Ariane et les chiffres clés sont lus dans la page elle-même, pour rester à jour.
const fs = require("fs");
const path = require("path");
const { createPages } = require("../lib/pages.js");
const { createNonDilutif } = require("../lib/nondilutif.js");
const VEH = require("../data/vehicles.json");

const read = (f) => { try { return fs.readFileSync(path.join(__dirname, "..", f), "utf8"); } catch (e) { return ""; } };
const font = (f) => fs.readFileSync(path.join(__dirname, "..", "assets/fonts", f));
let pages = null, nd = null, fonts = null;
const getNd = () => nd || (nd = createNonDilutif(read("non-dilutif/data.js")));
const get = () => pages || (pages = createPages(read("index.html"), VEH, read("assets/logos.js"), getNd(), read("data/europe-rounds.json")));
const getFonts = () => fonts || (fonts = [
  { name: "Grotesk", data: font("familjen-grotesk-latin-400-normal.woff"), weight: 400, style: "normal" },
  { name: "Grotesk", data: font("familjen-grotesk-latin-700-normal.woff"), weight: 700, style: "normal" },
  { name: "Serif", data: font("alegreya-latin-700-normal.woff"), weight: 700, style: "normal" },
]);

const text = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
function info(p) {
  const r = p === "/" ? { body: get().render("/barometre").body } : p.startsWith("/non-dilutif") ? getNd().render(p) : get().render(p);
  const html = r && r.body;
  if (!html || !/^<!doctype html/i.test(html)) return null;
  const h1 = text((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
  const crumbs = [...((html.match(/<nav class="crumbs"[^>]*>([\s\S]*?)<\/nav>/) || [])[1] || "").split(" / ")].map(text).filter((x) => x && x !== "Accueil");
  const kpis = [...html.matchAll(/<div class="kpi[^"]*"><span class="k">([\s\S]*?)<\/span><span class="v[^"]*">([\s\S]*?)<\/span>/g)].slice(0, 3).map((m) => [text(m[1]), text(m[2])]);
  const lede = text((html.match(/<p class="lede">([\s\S]*?)<\/p>/) || [])[1]);
  const k = Object.fromEntries(kpis);
  const head = p.startsWith("/startup/") && k["Total levé"] && k["Total levé"] !== "n.c." ? `${h1.replace(/ : levées de fonds$/, "")} a levé ${k["Total levé"]}` : h1;
  return { h1: p === "/" ? "Les levées de fonds de la French Tech" : head, kicker: p === "/" ? "Baromètre mis à jour chaque lundi" : crumbs.slice(0, -1).join(" · ") || "Insights French Tech", kpis, lede };
}

const h = (type, style, ...children) => ({ type, props: { style, children: children.length === 1 ? children[0] : children } });
function card(I) {
  const title = I.h1.length > 70 ? I.h1.slice(0, 68).replace(/\s+\S*$/, "") + "…" : I.h1;
  const size = title.length > 46 ? 58 : title.length > 28 ? 70 : 84;
  return h("div", { width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#FFFFFF", color: "#111111", padding: "56px 64px", fontFamily: "Grotesk", borderTop: "14px solid #C8231A" },
    h("div", { display: "flex", alignItems: "baseline", justifyContent: "space-between" },
      h("div", { display: "flex", alignItems: "baseline" }, h("span", { fontFamily: "Serif", fontSize: 40, fontWeight: 700 }, "Insights"), h("span", { fontFamily: "Serif", fontSize: 40, fontWeight: 700, color: "#C8231A" }, "."), h("span", { fontSize: 18, letterSpacing: 4, marginLeft: 14, fontWeight: 700 }, "FRENCH TECH")),
      h("span", { fontSize: 22, color: "#5A5A5A" }, I.kicker)),
    h("div", { display: "flex", flexDirection: "column" },
      h("div", { fontFamily: "Serif", fontSize: size, fontWeight: 700, lineHeight: 1.05, letterSpacing: -1 }, title),
      !I.kpis.length && I.lede ? h("div", { fontSize: 28, color: "#5A5A5A", marginTop: 20, lineHeight: 1.35 }, I.lede.length > 150 ? I.lede.slice(0, 148).replace(/\s+\S*$/, "") + "…" : I.lede) : h("div", { display: "none" }, "")),
    h("div", { display: "flex", alignItems: "flex-end", justifyContent: "space-between", borderTop: "2px solid #111111", paddingTop: 22 },
      h("div", { display: "flex" }, ...(I.kpis.length ? I.kpis : [["", ""]]).map(([k, v]) => h("div", { display: "flex", flexDirection: "column", marginRight: 56 }, h("span", { fontSize: 18, color: "#5A5A5A", textTransform: "uppercase", letterSpacing: 1.5 }, k || " "), h("span", { fontSize: 40, fontWeight: 700, marginTop: 4 }, v || " ")))),
      h("span", { fontSize: 22, color: "#C8231A", fontWeight: 700 }, "insights-french-tech.com")));
}

module.exports = async (req, res) => {
  const url = new URL(req.url, "https://www.insights-french-tech.com");
  let p = (url.searchParams.get("p") || "/index").replace(/\.png$/, "").replace(/\/+$/, "");
  if (p === "/index" || p === "") p = "/";
  let I = null;
  try { I = info(decodeURIComponent(p)); } catch (e) { console.error(e); }
  if (!I) I = { h1: "Levées, fonds et rachats de la French Tech", kicker: "Mis à jour chaque lundi", kpis: [], lede: "" };
  try {
    const { ImageResponse } = await import("@vercel/og");
    const img = new ImageResponse(card(I), { width: 1200, height: 630, fonts: getFonts() });
    const buf = Buffer.from(await img.arrayBuffer());
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800");
    res.status(200).send(buf);
  } catch (e) { console.error(e); res.status(500).send("Erreur"); }
};
