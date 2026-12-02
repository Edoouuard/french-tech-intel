# Insights French Tech

Intelligence de marché sur la French Tech : levées de fonds, exits & M&A, fonds VC (dont les fonds en cours de déploiement), PE Watch, comparables et acquéreurs. Site : https://www.insights-french-tech.com

## Structure

| Chemin | Rôle |
|---|---|
| `index.html` | Page publiée. Contient les données `var XX_BASE=[…];` (une ligne par jeu), mises à jour chaque semaine. |
| `assets/app.js` | Interface (vues, graphiques, fiches, recherche ⌘K, page MCP). |
| `assets/insights-lib.js` | Normalisation des données `*_BASE`, partagée avec le serveur MCP. |
| `assets/europe-map.js` | Contours des pays d'Europe (Natural Earth, domaine public) pour la carte des levées européennes. |
| `assets/vehicles.js`, `assets/logos.js` | Fonds VC européens en déploiement (vue « Fonds européens ») et logos des investisseurs. |
| `src/shell.html` | Gabarit HTML/CSS d'`index.html`. |
| `api/mcp.js`, `lib/` | Serveur MCP hébergé sur `/mcp` (fonction Vercel). |
| `api/pages.js`, `lib/pages.js` | Pages indexables rendues côté serveur depuis les données d'`index.html` : `/startup/<slug>`, `/fonds/<slug>` (investisseurs avec au moins 3 deals, hors business angels individuels), `/levees/<AAAA-MM>`, les index `/startups`, `/fonds`, `/levees`, et `/sitemap.xml`. Routage dans `vercel.json`, cache CDN jusqu'au déploiement suivant : rien à régénérer après une mise à jour des données. |
| `non-dilutif/` | Section « Financements non dilutifs » : application (`app.js`, `walk.js`, `styles.css`, `insights-bar.css`, images) et base des dispositifs (`data.js`, `window.DZ`). Servie sous `/non-dilutif`, avec de vraies adresses : `/non-dilutif/aides/<id>`, `/non-dilutif/operateurs/<id>`, `/non-dilutif/explorer`, etc. |
| `lib/nondilutif.js` | Rendu serveur de la section (titre, description, canonique et contenu lisible sans JavaScript pour chaque adresse), URL du sitemap, recherche utilisée par l'outil MCP `find_non_dilutive_funding` et par les liens croisés des fiches startup et fonds. |
| `robots.txt` | Autorise l'indexation (hors `/api/`) et déclare le sitemap. |
| `data/vehicles.json` | Fonds en déploiement, lus par le serveur MCP. |
| `data/public-profiles.json` | Profils publics des fonds les plus actifs (véhicule concerné, ticket, stades, réinvestissement, rôle, source), uniquement ce que dit la source citée, affichés sur les fiches sans comparaison avec les deals, qui sont rattachés à la société de gestion tous fonds confondus. `npm run rebuild` en génère `assets/public-profiles.js`. |

## Mise à jour hebdomadaire des données

Ajouter les nouvelles levées à la fin du tableau de la ligne `var LD_BASE=[…];` et les opérations à celle de `var MD_BASE=[…];`, directement dans `index.html`, sans reformater les lignes. Le format d'une levée :

```json
{"s":"Startup","t":"IA","p":"Pitch en une phrase.","m":3,"i":"Fonds A, Fonds B","stade":"Seed","mo":9,"an":2026,"j":21}
```

Chaque commit redéploie le site et le serveur MCP avec les nouvelles données.

Pour modifier les données par script, `tools/data-io.js` lit et réécrit une ligne `*_BASE` sans toucher au reste du fichier :

```js
const d = require("./tools/data-io");
const L = d.load("LD_BASE");
L.push({ s: "Startup", t: "IA", p: "…", m: 3, i: "Fonds A", stade: "Seed", mo: 11, an: 2026, j: 18 });
d.save({ LD_BASE: L });
```

La procédure complète suivie par la tâche planifiée (sources, rapprochement semaine par semaine, règles anti-doublons) est dans `docs/mise-a-jour-hebdo.md`.

Avant chaque commit de données, lancer `npm run check` (`tools/check-data.js`) : JSON valide, champs plausibles, doublons (même société à moins de 120 jours), tirets cadratins, et couverture par mois et par semaine pour repérer une mise à jour qui décroche. Le script sort en erreur sur un doublon certain ou une donnée invalide.

Conventions : `j` (jour) est toujours renseigné sur les nouvelles levées ; quand seule la semaine est connue, `j` vaut le vendredi de la semaine et `"jw":1` le signale. Les stades suivent `STAGE_ORDER` d'`assets/app.js` (au-delà de la Série C : `Growth`, extension ou obligations convertibles : stade vide). L'annonce d'une prise de participation sans montant (ex. un corporate qui annonce entrer au capital) n'a pas de ligne propre si le tour chiffré correspondant est publié dans les mois qui suivent : on garde uniquement le tour chiffré.

## Modifier l'interface

Éditer `src/shell.html` ou `assets/app.js`, puis `npm run rebuild` pour régénérer `index.html` : les lignes de données actuelles sont conservées telles quelles.

## Serveur MCP

URL : `https://www.insights-french-tech.com/mcp` (Streamable HTTP, sans authentification). Mode d'emploi dans l'onglet « MCP » du site.

30 outils (financements non dilutifs, levées France avec leurs sources, levées Europe (`search_europe_deals`), investisseurs, fonds européens, exits, dossier de levée, nouveautés de la semaine, comparaison de fonds, co-investisseurs, tour suivant, tendances sectorielles, acquéreurs probables), 4 parcours guidés (`preparer_levee`, `brief_investisseur`, `veille_hebdo`, `strategie_sortie`) et la ressource `insights://methodologie`. Code dans `lib/model.js` et `lib/tools.js`.

Mesure d'usage : `lib/mcp-tracking.js` envoie un événement Vercel Web Analytics par connexion (« MCP connexion » : nom et version du client), par appel d'outil (« MCP outil » : outil, paramètres résumés, client, résultat ok / vide / introuvable, durée) et par parcours guidé (« MCP parcours »). À consulter dans Vercel > Analytics > Events. Rien n'est envoyé hors de Vercel (tests locaux).

```bash
npm install
npm run mcp:test                                              # test local
node tools/test-mcp.js https://www.insights-french-tech.com/mcp   # test de la prod
```

## Sources et levées européennes

- Chaque levée (`LD_BASE`) et opération (`MD_BASE`) porte un champ `src` : `[{ "n": "Nom de la source", "u": "https://…" }]`, affiché sur les fiches, les pages SEO et dans les réponses du MCP (`sources`). `npm run check` donne le taux de lignes sourcées.
- Le workflow GitHub « Synchro des sources » (chaque lundi 05:17 UTC, ou à la demande) publie sur la branche `data-techeu` les levées Royaume-Uni, Allemagne, Italie et Espagne (et une liste de contrôle France) du [Tech.eu Funding Explorer](https://funding.tech.eu) (licence CC BY 4.0) et le texte des récapitulatifs hebdomadaires de Les Pépites Tech.
- `node tools/techeu-europe.js <dossier>` (par défaut UK Germany Italy Spain) reconstruit `data/europe-rounds.json` (onglet Levées, périmètre Europe : carte, chiffres par pays, aperçu des startups ; outil MCP `search_europe_deals`) ; `node tools/pepites-sources.js <dossier>` ajoute aux lignes France le lien du récapitulatif Les Pépites Tech qui les cite. Les sources des lignes France sont toujours des articles ou communiqués, jamais Tech.eu.
- Licence CC BY 4.0 : l'attribution tient dans la mention discrète en bas de la vue Levées · Europe. Ne pas la retirer tant que ces données sont publiées.

## Avis des visiteurs

- L'onglet « Votre avis » (côté droit de l'écran, en bas sur mobile) et la présentation de première visite ouvrent une fenêtre d'avis : note sur 5, sujet, message, contact facultatif.
- Les avis sont envoyés à `api/avis.js`, qui les enregistre en JSON dans un magasin **Vercel Blob privé** (`avis/<date>-<id>.json`). Aucune adresse IP n'est conservée ; un champ piège écarte les robots.
- Back-office : **/admin/avis** (non indexé). Mot de passe = variable `AVIS_ADMIN_TOKEN`. Filtres, recherche, suppression, export CSV.
- Mise en service, une fois : Vercel > Storage > Create > Blob, accès **Private**, puis « Connect to project » french-tech-intel (crée `BLOB_READ_WRITE_TOKEN`) ; ajouter `AVIS_ADMIN_TOKEN` dans Settings > Environment Variables ; redéployer.
- La présentation de première visite se remontre à tout le monde en changeant `INTRO_KEY` dans `assets/app.js`. Pour la revoir soi-même : `/?intro=1`.


## Référencement dans les IA (GEO)

- Pages serveur citables : `/barometre` (chiffres clés, FAQ, méthodologie), `/secteurs` et `/secteur/<slug>`, `/europe` et `/europe/<pays>`, en plus de `/levees/<mois>`, `/startup/…` et `/fonds/…`. Chaque page s'ouvre sur une phrase chiffrée et datée.
- Données structurées : `Dataset`, `FAQPage`, `Organization` et `WebSite` (accueil et baromètre), fil d'Ariane partout.
- `robots.txt` autorise explicitement les robots des assistants IA ; `/llms.txt` est généré avec les chiffres du jour ; `/confidentialite` est requis par les annuaires de connecteurs.
- Inscription du serveur MCP dans les annuaires (Claude, ChatGPT, registre MCP officiel, annuaires communautaires) : voir `docs/annuaires-mcp.md` et `server.json`.
