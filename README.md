# Préparation de raid à ski

Appli web pour préparer un raid à ski : on part d'un topo camptocamp, d'un GPX ou d'étapes saisies à la main, on obtient des options comparées et le détail de chaque jour. Aucune IA dans cette version : tout vient de règles fixes et de calculs.

## Ce qu'elle fait

- **Lien de topo** : découpe le texte en journées (« Jour 1 », « J2 », « Premier jour »…), retrouve les nuits, les D+ et les traces des étapes liées. Ce qui manque est signalé.
- **GPX** : un fichier par jour, ou un seul coupé aux pauses de nuit, sinon aux refuges proches de la trace.
- **À la main** : jours, nuits, chiffres. Un GPX peut être ajouté à chaque jour plus tard.
- **Dossier** : comparatif, cartes, profils, pentes et passages délicats, hébergements, matériel, budget.

- **Neige, météo, bulletins** : à partir de 10 jours avant le départ, chargés à l'ouverture du dossier.

- **Partage** : un lien secret par raid. Ceux qui l'ont voient le dossier et modifient les places des refuges, sans compte.

- **Option validée** : « Valider cette option », dans l'éditeur ou le dossier. Le dossier passe en mode préparation : onglet « Logistique » en premier (à faire, rendez-vous, téléchargements, nuits, repas, liens, secours), conditions de la seule option retenue, autres options repliées. « Revenir au choix » annule.
- **Variantes** : pour chaque jour, un parcours prévu, un repli et d'autres courses, choisis parmi les fiches camptocamp proches, un lien ou un GPX.
- **Départ** : à J-3, les places des refuges se figent et un pack est proposé (GPX par parcours, carnet de topos, fiche). À partir de midi, l'accueil montre le parcours du lendemain, son repli et le bulletin.
- **Avec une IA** (facultatif) : Claude, ou une autre IA qui accepte un connecteur MCP, lit le raid, ajoute des options et remplit les étapes vides.

Sans partage, les raids restent dans le navigateur (localStorage). « Exporter » donne un fichier. « Ouvrir l'exemple », ou l'adresse `/?exemple`, ouvre une copie du raid de Noël 2026 (`public/exemple.json`), sans donnée personnelle.

## Organisation

| Dossier | Rôle |
|---|---|
| `src/partage.js` | Raids partagés : un objet Durable par raid |
| `src/mcp.js`, `src/ia.js` | Connecteur pour une IA, et ce qu'elle a le droit d'écrire |
| `src/worker.js` | Relais Cloudflare : lit camptocamp et les stations de neige suisses par leur code, rien d'autre |
| `public/lib/` | Règles et calculs, sans dépendance |
| `public/moteur/` | Moteur d'affichage, copié du gabarit de dossier CAF |
| `outils/` | Schéma du moteur et scripts Python du gabarit |

Retouches du moteur par rapport au gabarit, à reporter si le gabarit évolue : fond de carte en `blob:`, chiffres absents masqués, carte « Description » (`day.desc`), « Difficultés » masquée si vide, pastille gardé/autonomie facultative, barre « textes IA » masquée par `DOS.sansIA` sauf si `DOS.avecIA`, nombre de jours compté même sans D+, tableau « Conditions » sur l'accueil quand il n'y a qu'une option, images du tableau lues dans `moteur/`, situations avalancheuses présentées comme lues dans le bulletin, page Météo qui commence par les prévisions et sans tableau vide, date de la nuit lue dans `nuitIso` pour les saisies, page Transport cachée si elle est vide. `extra` accepte `at:'haut'` et `at:` identifiant d'un jour, comme le gabarit.

## Pentes

Même méthode que `outils/pentes_jour.py`. Aucune pente n'est donnée si la trace est trop grossière, trop droite, dessinée sur une grille, ou hors de France et de Suisse. Le pays vient des limites officielles, car les services d'altitude débordent de leurs frontières avec un relief moins précis.

## Neige, météo, bulletins

- **Météo** (`meteo.js`) : Open-Meteo, au point haut de chaque jour. Médiane des modèles fins (ECMWF, ICON, ICON-D2, ICON-CH2, AROME, ARPEGE) ; ICON global et GFS seulement les jours où moins de trois modèles fins répondent. Rafales de GFS écartées, trop faibles en altitude.
- **Neige au sol** (`stations.js`) : postes et nivôses Météo-France, avec 1 à 2 jours de retard, et stations du SLF par le relais. Jusqu'à 4 stations au-dessus de 1 800 m, à moins de 20 km. Pas de station italienne.
- **Bulletins** (`bulletins.js`) : niveaux, seuil, orientations et situations au format européen. Le texte n'est pas repris, il est en lien. Si plusieurs zones sont traversées, le tableau prend la plus dangereuse. Météo-France ne donne pas les situations dans ce format.
- **Risque** : bulletin, pente et orientations du tracé. Aucune méthode de calcul du risque.

## Préparation de l'option validée

- `preparation.js` construit tout à partir du raid et des textes de l'encadrant ; rien n'est rédigé par une IA.
- « À faire » : date, rendez-vous, nuits sans refuge ou sans place confirmée, traces trop grossières, textes « ✦ IA » à vérifier.
- GPX : un tracé par jour, avec refuges, passages et source. Un tracé approché (quelques longues lignes droites ou points espacés) y est annoncé comme tel. Une trace trop grossière ou générée sur une grille n'y est pas.
- Fiche : passe par l'impression du navigateur, qui sait enregistrer en PDF. Ni météo ni bulletin dessus, ils changent.
- Cartes hors ligne : applis officielles de France et de Suisse, selon les pays traversés. Pas d'équivalent retenu pour l'Italie.

## Variantes et départ

- `variantes.js` : le parcours prévu est le jour lui-même. « Prévoir ce parcours » l'échange avec la variante ; la nuit ne change pas. Un seul repli par jour.
- Courses proches : itinéraires à ski camptocamp dont la fiche est à moins de 8 km du départ ou de l'arrivée du jour, 200 au plus. Cotation et D+ viennent de la fiche. L'orientation réunit la fiche, le titre et les passages raides de la trace, car ils se contredisent parfois.
- Bulletin en face d'un parcours : niveau au point haut et orientations en commun. L'appli ne conseille pas et ne dit jamais qu'un parcours est sûr.
- `carnet.js` : texte camptocamp relu à chaque ouverture, mot pour mot, sans les images, avec auteurs et licence. Un topo déjà imprimé n'est pas répété.
- `calendrier.js` : J-3 et midi sont comptés à l'heure de Paris. Le gel des places est dans l'affichage, pas sur le serveur.
- L'archive contient le carnet et la fiche en HTML, lisibles sans réseau. Le PDF passe par l'impression.

## Partage et places des refuges

- Le lien contient un numéro secret de 128 bits : l'avoir suffit pour lire le raid et saisir une place. Changer ou effacer le raid demande une clé, gardée sur l'appareil de l'auteur, jamais dans l'export.
- Une saisie est rattachée à l'option, à la date et au refuge. Si l'étape change, elle n'est plus affichée. Elle remplace l'info trouvée dans le compte des nuits, sans l'effacer.
- Si deux personnes modifient la même nuit, la seconde voit la saisie de la première avant d'enregistrer.
- Les saisies des autres arrivent toutes les 20 secondes, page ouverte. L'auteur modifie son raid : il est renvoyé tout seul.
- Effacement automatique trois mois après le départ ou la dernière modification. 1,5 Mo par raid, 30 écritures par minute et par adresse.
- Chaque adresse d'essai a son propre stockage : un raid partagé là n'existe pas sur l'appli en ligne.

## Connecteur pour une IA

- Adresse : `/mcp`, protocole MCP, sans compte ni clé d'API. L'IA tourne chez son fournisseur ; l'appli n'en appelle aucune.
- « Donner l'accès à une IA » crée un second lien, privé, à coller dans la conversation. Chaque outil le demande. « Couper l'accès » l'annule tout de suite.
- Outils : lire le raid, chercher un topo ou un lieu sur camptocamp, lire un topo, l'importer avec les règles fixes de l'appli, ajouter une option, compléter un jour, chercher les courses proches, proposer une variante.
- L'IA n'efface rien, et ne remplace un champ rempli par une personne ou un topo que si on le lui demande. Elle ne donne ni trace ni coordonnées : seulement des numéros camptocamp, que le serveur va lire.
- Ses champs portent « ✦ IA » dans l'éditeur et le dossier, jusqu'à ce qu'une personne les modifie.
- Ses ajouts arrivent dans l'éditeur en 20 secondes. Si tu as modifié le raid entre-temps, les deux versions sont réunies par option et par jour (`fusion.js`) ; sur un même jour modifié des deux côtés, la tienne gagne.

## Lancer et publier

```sh
npm install
npm test
npm run dev      # http://localhost:8787
npm run deploy   # demande un compte Cloudflare
```

Pour publier à chaque fusion : tableau de bord Cloudflare, Workers, importer ce dépôt. Aucune clé n'est nécessaire.

## Sources

camptocamp (textes CC BY-SA, licence de chaque document affichée), refuges.info (CC BY-SA), IGN, swisstopo, Open-Meteo, OpenTopoMap, SLF, services européens d'avalanche (EAWS), Météo-France (Licence Ouverte). Skitour n'est pas branché : ses conditions de réutilisation sont à confirmer. Gulliver refuse l'import automatique et la reprise de ses contenus : liens directs vers les fiches seulement.
