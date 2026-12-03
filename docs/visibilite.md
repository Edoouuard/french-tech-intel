# Visibilité et GEO : ce qui est en place, ce qui reste à faire

## En place dans le code

| Quoi | Où | Pourquoi |
|---|---|---|
| IndexNow | `.github/workflows/indexnow.yml`, `tools/indexnow.js`, clé `e277…0092.txt` | Bing est prévenu à chaque mise à jour ; Bing alimente ChatGPT Search et Copilot. Première fois : Actions → IndexNow → Run workflow avec « all ». |
| Levées de la semaine | `/levees-de-la-semaine` | Page fraîche chaque lundi, formulée comme les questions posées aux IA. |
| Classements | `/classements/…` | Tops (plus grosses levées par année, fonds les plus actifs, seed, série A, IA, startups les mieux financées) avec `ItemList` et FAQ en JSON-LD. |
| Données ouvertes | `/donnees`, `/donnees/levees-french-tech.csv` | Source citable, décrite en `Dataset` (Google Dataset Search). |
| Flux RSS | `/feed.xml` | Repris par les agrégateurs et lecteurs de flux. |
| Page MCP | `/assistant-ia`, `/en/mcp-server` | Boutons d'installation Cursor et VS Code, instructions Claude, ChatGPT, Claude Code. |
| Anglais | `/en` | Chiffres clés en anglais, reliés au baromètre par `hreflang`. |
| llms.txt, sitemap | `/llms.txt`, `/sitemap.xml` | Mis à jour avec les nouvelles pages. |

## À faire avec ton compte

### 1. Google Search Console et Bing Webmaster Tools (10 min)
- Search Console : ajouter le domaine `insights-french-tech.com` (vérification DNS chez le registrar), puis Sitemaps → `https://www.insights-french-tech.com/sitemap.xml`.
- Bing Webmaster Tools : « Importer depuis Google Search Console », puis vérifier que le sitemap est bien repris.

### 2. data.gouv.fr
Avant de publier, vérifie que tu peux redistribuer la base : environ 70 % des levées viennent des récaps de Les Pépites Tech. Les faits (nom, montant, date, investisseurs) ne sont pas protégés en eux-mêmes, mais une extraction substantielle d'une base peut l'être. Le CSV ne contient que des faits et un lien vers la source, pas de texte repris.

Fiche suggérée :
- **Titre :** Levées de fonds des startups françaises depuis 2024
- **Description :** Une ligne par levée de fonds annoncée par une startup française depuis janvier 2024 : date, startup, secteur, stade, montant en millions d'euros, investisseurs et lien vers la source (article ou communiqué). Mise à jour chaque lundi par Insights French Tech.
- **Fréquence :** hebdomadaire
- **Couverture :** France, depuis le 1er janvier 2024
- **Ressource :** lien distant vers `https://www.insights-french-tech.com/donnees/levees-french-tech.csv` (toujours à jour, rien à re-téléverser)
- **Mots-clés :** startups, levées de fonds, capital-risque, French Tech, innovation
- **Licence :** à choisir après la vérification ci-dessus (Licence Ouverte 2.0 ou CC BY 4.0).

### 3. Mentions sur d'autres sites (le plus gros levier GEO)
Les IA citent surtout ce qui est repris ailleurs.

**Show HN (Hacker News), en anglais :**
> Show HN: An MCP server for French startup funding data
>
> I track every funding round announced by French startups since 2024 (about 1,500 rounds, with amount, stage, investors and a link to the source), plus M&A, active VC funds and rounds in the UK, Germany, Italy and Spain. The data is free on the site and through a public MCP server, so Claude, ChatGPT or Cursor can answer things like "which French seed funds invested in healthtech this year?" with sources. No API key. Setup: https://www.insights-french-tech.com/en/mcp-server. Feedback welcome, especially on tool design.

**Mail à une rédaction (Maddyness, FrenchWeb, Les Echos Start) :**
> Objet : Les chiffres des levées French Tech, mis à jour chaque semaine et interrogeables depuis ChatGPT
>
> Bonjour,
> Je publie Insights French Tech, une base des levées de fonds des startups françaises depuis 2024 (environ 1 500 tours, avec montant, stade, investisseurs et source), mise à jour chaque lundi. Elle est en accès libre, téléchargeable en CSV, et interrogeable depuis Claude ou ChatGPT grâce à un serveur MCP, une première à ma connaissance pour la French Tech.
> Si cela peut servir vos articles (classements, chiffres du trimestre, fonds les plus actifs), les données sont citables telles quelles : https://www.insights-french-tech.com/barometre. Je peux aussi vous préparer un focus sur un secteur.
> Edouard Guillermain

**Post LinkedIn mensuel :** un chiffre du baromètre et un classement (par exemple « les 10 fonds seed les plus actifs ces 12 derniers mois »), avec le lien vers la page `/classements/…` correspondante.

## Indexation Google des fiches fonds et startups

Si la Search Console affiche « Détectée, actuellement non indexée » :
- Le plan du site est découpé (`/sitemap-pages.xml`, `/sitemap-fonds.xml`, `/sitemap-startups.xml`) avec la vraie date de mise à jour de chaque page. Dans la Search Console, envoyer à nouveau `sitemap.xml` : les trois parties apparaissent et l'on suit l'indexation des fonds à part.
- Demander l'indexation à la main (Inspection de l'URL → Demander l'indexation) pour 10 à 15 fiches fonds parmi les plus actifs, environ 10 par jour.
- La page d'accueil contient désormais des liens HTML vers 60 fonds, 40 startups récentes et les secteurs : Google découvre les fiches en explorant le site, pas seulement par le plan du site.
- Chaque fiche fonds a un résumé propre, son portefeuille complet et une FAQ : moins de risque d'être vue comme une page modèle répétée.
- Les liens depuis d'autres sites (presse, LinkedIn, annuaires) restent ce qui accélère le plus l'exploration d'un site récent.

## Tableau de bord de visibilité (/admin/visibilite)

Page privée du site, même mot de passe que /admin/avis (AVIS_ADMIN_TOKEN). Elle affiche l'usage du serveur MCP, l'audience du site, la fiche du registre officiel et de Glama, et la liste des inscriptions (statuts modifiables, gardés dans le magasin Blob privé).

Pour les statistiques, une seule étape :
1. Sur vercel.com/account/tokens, créer un jeton (portée : l'équipe du projet, expiration au choix).
2. Dans le projet Vercel → Settings → Environment Variables, ajouter `VERCEL_ANALYTICS_TOKEN` avec ce jeton (Production, type Sensitive), puis redéployer.
