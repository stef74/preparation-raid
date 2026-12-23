# Préparation de raid à ski

Appli web pour préparer un raid à ski : on part d'un topo camptocamp, d'un GPX ou d'étapes saisies à la main, on obtient des options comparées et le détail de chaque jour. Aucune IA dans cette version : tout vient de règles fixes et de calculs.

## Ce qu'elle fait

- **Lien de topo** : découpe le texte en journées (« Jour 1 », « J2 », « Premier jour »…), retrouve les nuits, les D+ et les traces des étapes liées. Ce qui manque est signalé.
- **GPX** : un fichier par jour, ou un seul coupé aux pauses de nuit, sinon aux refuges proches de la trace.
- **À la main** : jours, nuits, chiffres. Un GPX peut être ajouté à chaque jour plus tard.
- **Dossier** : comparatif, cartes, profils, pentes et passages délicats, hébergements, matériel, budget.

Les raids restent dans le navigateur (localStorage). « Exporter » donne un fichier à partager.

## Organisation

| Dossier | Rôle |
|---|---|
| `src/worker.js` | Relais Cloudflare : lit un itinéraire camptocamp par son numéro, rien d'autre |
| `public/lib/` | Règles et calculs, sans dépendance |
| `public/moteur/` | Moteur d'affichage, copié du gabarit de dossier CAF |
| `outils/` | Schéma du moteur et scripts Python du gabarit |

Retouches du moteur par rapport au gabarit, à reporter si le gabarit évolue : fond de carte en `blob:`, chiffres absents masqués, carte « Description » (`day.desc`), « Difficultés » masquée si vide, pastille gardé/autonomie facultative, barre « textes IA » masquée par `DOS.sansIA`, nombre de jours compté même sans D+.

## Pentes

Même méthode que `outils/pentes_jour.py`. Aucune pente n'est donnée si la trace est trop grossière, trop droite, dessinée sur une grille, ou hors de France et de Suisse. Le pays vient des limites officielles, car les services d'altitude débordent de leurs frontières avec un relief moins précis.

## Lancer et publier

```sh
npm install
npm test
npm run dev      # http://localhost:8787
npm run deploy   # demande un compte Cloudflare
```

Pour publier à chaque fusion : tableau de bord Cloudflare, Workers, importer ce dépôt. Aucune clé n'est nécessaire.

## Sources

camptocamp (textes CC BY-SA, licence de chaque document affichée), refuges.info (CC BY-SA), IGN, swisstopo, Open-Meteo, OpenTopoMap. Skitour n'est pas branché : ses conditions de réutilisation sont à confirmer. Gulliver refuse l'import automatique et la reprise de ses contenus : liens directs vers les fiches seulement.
