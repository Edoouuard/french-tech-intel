# La fabrique French Tech

Le parcours de financement d'une startup, de l'amorçage à la croissance, simulé comme une ligne de production
en 3D : un poste par étape, et dans chaque poste les fonds les plus présents à ce stade dans le secteur choisi
et les aides non dilutives adaptées.

- Pages : `/fabrique` (tous secteurs) et `/fabrique/<secteur>`, générées par `node tools/fabrique.js`
  (lancé aussi par `npm run rebuild`).
- Moteur : [Factory Skill](https://github.com/AirsupHQ/factory-skill) (licence MIT, `assets/LICENSE-factory-skill.txt`)
  et three.js (MIT). `assets/app.js` est adapté (textes en français, échelle de temps, panneau d'étape) ;
  `assets/des.js` transmet aussi le taux de passage aux prévisions.
- Échelle : une journée de simulation = une année, 7 200 s = un mois. La ligne suit 1 000 startups qui entrent
  en amorçage chaque année ; un jeton = dix startups.
- Durées et taux de passage : repères publiés (Dealroom, Carta), cités dans chaque poste. Volumes, tickets,
  fonds : base Insights. Aides : base /non-dilutif.
