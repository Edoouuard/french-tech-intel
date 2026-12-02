// Signale à IndexNow (Bing, Yandex, Seznam, Naver…) les pages qui viennent de changer.
// Bing alimente aussi ChatGPT Search et Copilot : c'est le moyen le plus rapide d'y être à jour.
//   node tools/indexnow.js          → pages récentes (accueil, baromètre, semaine, classements, startups et fonds des 14 derniers jours)
//   node tools/indexnow.js --all    → toutes les URL du plan du site (à lancer une fois, ou après une refonte)
//   node tools/indexnow.js --dry    → affiche la liste sans rien envoyer
// La clé est le nom du fichier <clé>.txt servi à la racine du site.
const fs = require("fs");
const path = require("path");
const { createPages } = require("../lib/pages.js");
const { createNonDilutif } = require("../lib/nondilutif.js");

const HOST = "www.insights-french-tech.com";
const SITE = "https://" + HOST;
const root = path.join(__dirname, "..");
const read = (f) => { try { return fs.readFileSync(path.join(root, f), "utf8"); } catch (e) { return ""; } };
const keyFile = fs.readdirSync(root).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!keyFile) { console.error("Fichier clé IndexNow introuvable à la racine."); process.exit(1); }
const key = keyFile.slice(0, -4);

const all = process.argv.includes("--all"), dry = process.argv.includes("--dry");
const P = createPages(read("index.html"), require("../data/vehicles.json"), read("assets/logos.js"), createNonDilutif(read("non-dilutif/data.js")), read("data/europe-rounds.json"));
const urls = all
  ? [...P.render("/sitemap.xml").body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
  : P.freshUrls().map((u) => SITE + u);

(async () => {
  console.log(`${urls.length} URL${all ? " (plan du site complet)" : " récentes"}`);
  if (dry) { console.log(urls.join("\n")); return; }
  for (let i = 0; i < urls.length; i += 10000) {
    const res = await fetch("https://api.indexnow.org/indexnow", {
      method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: HOST, key, keyLocation: `${SITE}/${key}.txt`, urlList: urls.slice(i, i + 10000) }),
    });
    console.log(`IndexNow : HTTP ${res.status} ${res.statusText}`, (await res.text()).slice(0, 300));
    if (res.status >= 400 && res.status !== 429) process.exitCode = 1;
  }
})();
