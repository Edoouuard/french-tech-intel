// Prépare worker/data.json : données du site déjà lues, pour que le Worker réponde vite. Lancé par npm run cloudflare.
const fs = require("fs"), path = require("path");
const Insights = require("../lib/insights.js");
const { loadData } = require("../lib/nondilutif.js");
const root = path.join(__dirname, "..");
const ins = Insights.parse(fs.readFileSync(path.join(root, "index.html"), "utf8"));
ins.meta.url = "https://www.insights-french-tech.com/";
const f = path.join(root, "worker/data.json");
fs.writeFileSync(f, JSON.stringify({ at: new Date().toISOString(), ins, nd: loadData(fs.readFileSync(path.join(root, "non-dilutif/data.js"), "utf8")) }));
console.log("worker/data.json :", Math.round(fs.statSync(f).size / 1024), "Ko");
