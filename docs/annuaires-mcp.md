# Inscrire le serveur MCP dans les annuaires

URL du serveur : `https://www.insights-french-tech.com/mcp` (Streamable HTTP, sans authentification, sans état).
Ces inscriptions se font avec ton compte : elles ne peuvent pas être faites depuis le code.

## 1. Annuaire des connecteurs Claude (le plus important)

C'est la seule façon d'apparaître dans Claude : la liste du registre MCP officiel ne suffit pas.

- Où : claude.ai/directory/manage → « Submit new » → « MCP connector » (abonnement Claude payant nécessaire).
- Avant d'envoyer : ajoute le serveur à Claude comme connecteur personnalisé (Paramètres → Connecteurs → Ajouter un connecteur personnalisé) et teste les exemples ci-dessous.
- Politique de confidentialité : https://www.insights-french-tech.com/confidentialite

## 2. Annuaire des apps ChatGPT

- Où : OpenAI Developer Platform → soumission d'app (connectivité MCP, consignes de test, métadonnées, pays).
- Même textes et mêmes exemples que pour Claude.

## 3. Registre MCP officiel (registry.modelcontextprotocol.io)

Automatique : le workflow `.github/workflows/publish-mcp.yml` publie `server.json` dès qu'il change sur master (connexion GitHub OIDC, aucun jeton à stocker). On peut aussi le lancer à la main : Actions → « Publish to MCP Registry » → Run workflow.

- Nom : `io.github.Edoouuard/insights-french-tech` (la casse doit être celle du compte GitHub).
- Pour publier une mise à jour, augmenter `version` dans `server.json` : le registre refuse une version déjà publiée.
- PulseMCP, Glama et d'autres agrégateurs reprennent le registre officiel tout seuls.

## 4. Annuaires communautaires

- Glama : la fiche est importée depuis le registre officiel ; `glama.json` (racine du dépôt) permet de la revendiquer avec le compte GitHub Edoouuard.
- mcp.so, Smithery, mcpservers.org : formulaire « Submit » avec l'URL et les textes ci-dessous (compte requis).
- awesome-mcp-servers (punkpeye) : pull request, catégorie « Finance & Fintech », une fois la fiche Glama en ligne.

---

## Textes prêts à coller

**Nom :** Insights French Tech

**Description courte (≤ 100 caractères) :**
Levées, rachats, fonds VC et aides non dilutives de la French Tech depuis 2024, et l'Europe.

**Description longue :**
Insights French Tech donne à votre assistant IA la base des levées de fonds des startups françaises depuis janvier 2024 (plus de 1 500 tours, avec montant, stade, secteur, investisseurs et lien vers la source), les rachats et opérations de M&A, les fonds VC en déploiement, les opérations de private equity, plus de 60 dispositifs de financement non dilutif et les levées au Royaume-Uni, en Allemagne, en Italie et en Espagne. La base est vérifiée et mise à jour chaque lundi. Utile pour préparer une levée, trouver les bons fonds, suivre un marché ou une concurrence, ou chercher des comparables de rachat.

**Catégories :** Finance, Données, Recherche

**Outils principaux :** `search_deals`, `get_startup`, `find_investors`, `get_investor`, `deploying_funds`, `comparables`, `exits_and_ma`, `likely_acquirers`, `search_europe_deals`, `find_non_dilutive_funding`, `market_overview`, `whats_new`, `fundraising_brief`, `sector_trends` (30 outils au total, tous en lecture seule).

**Exemples d'usage (à tester avant l'envoi) :**
1. « Quelles startups IA françaises ont levé plus de 10 M€ depuis septembre, et avec quels fonds ? »
2. « Je lève une seed de 3 M€ dans la santé : quels fonds français sont en déploiement et investissent à ce stade ? »
3. « Quels groupes ont racheté des startups SaaS françaises en 2026, et à quels prix ? »
4. « Compare les levées fintech en Allemagne et au Royaume-Uni en 2025. »
5. « Quelles aides non dilutives pour une startup deeptech en amorçage ? »

**Authentification :** aucune. **Données personnelles :** aucune ; l'usage est mesuré de façon anonyme (client, outil, paramètres de recherche).

**Contact / support :** https://www.linkedin.com/in/edouard-guillermain/

**Politique de confidentialité :** https://www.insights-french-tech.com/confidentialite
