# Schéma de data.js (gabarit dossier CAF Annecy)

`window.DOS = {id, title, tz?, chf?, groups?, raids[], mat, coll, cmp?, notes?, sub?, lede?, totals?, src}`. Chaînes en HTML autorisé. Tout champ absent est simplement omis de la page.

- `ovs` (multi-options) : cartes d'ensemble de l'accueil, une par groupe d'options proches, `[{img,z,x0,y0,w,h,tracks,pins,legend,cap,note}]`. Les produire avec `outils/carte_options.py.txt` (à renommer en .py, avec `carte_fond.py` à côté) : `python3 carte_options.py dossier/ '{"id":["CH"],…}' [--km 80]`. Options à moins de 80 km l'une de l'autre = même carte ; sinon une carte de plus. Chaque raid porte `pays:['CH']`. Chaque carte porte `ids` (options qu'elle montre) : sur l'accueil, chaque groupe d'options est aligné en face de sa carte.
- `raids[]` : une entrée = un dossier complet. Plusieurs entrées = options distinctes (page d'accueil avec cartes A, B, C…, chacune avec ses jours et sa logistique). Dans ce cas `DOS.sub/lede/totals/cmp{h,rows}/notes` alimentent l'accueil général et chaque raid porte `k` (lettre), `c` (`'--a'`…`'--d'`), `tab`, `t`, `m` (méta), `p` (texte de carte).
- `groups: [{k,l}]` : groupes pour la liste de matériel (ex. groupe 1 / à partir de Larche).
- `mat: [[catégorie, [[libellé, note, flag, groupes]]]]`. flag : `'k'` clé, `'g'` seulement si `raid.glacier`. groupes : chaîne de clés (`'12'`), vide = tous.
- `coll: [[quoi, qté, qui, pourquoi, flag]]` (pourquoi `'CARTES'` = `raid.maps`).

## Un raid
`{id, title, sub, lede, totals:[[gros, légende]], tab?, tz?, split?, glacier?, maps?`
- `ov`: carte d'accueil `{img?, z,x0,y0,w,h | b:[latmin,latmax,lonmin,lonmax] avec w,h, tracks:[{pts:[[lat,lon]],c,dash}], pins:[[lat,lon,nom,'l'|'r']], legend:[[couleur,dash,texte]], fs?, sw?}`. Sans `img` et `z` : schéma sur la boîte `b`.
- `parts: [{id,t,dates,s,p,c}]` regroupe les jours (`day.part`).
- `vars: [{k,c,t,m,p,days:[[jour,étape,itinéraire,D+,ski,nuit,idPageJour]],maps?:[[idJour,[indices de tracks]]],note?}]` + `cmp:{h,rows}` + `daysLede` : variantes d'un même raid (cartes A–D + comparatif).
- `notes: [[classe '' | 'w' | 'h', html]]`, `extra: [{at:'home'|'heb'|'trans'|'meteo'|'mat'|'bud', h, html}]`.
- `bul: [[libellé, url]]` bulletins, indexés par `day.bera`.
- `heb: {clé:{n, t:'g'|'a', i, tel[], mail, web:[[libellé,url]], todo, flag, fc:'ok'|'warn'|'hot', price, cur:'CHF'?, est}}`, `hebExtra: [[nuit, hébergement, contact, à faire]]`.
- `tr: {scen:[[classe,étiquette,titre,texte,durée]], roads:[[nom,via,km,minutes]], att[], map?}`.
- `food: {idJour:[petit-déj, midi, soir]}`.
- `bud: {km, toll:nombre|{1:€,2:€}, tunnel?, tollNote?, tx:{lbl,v,pp?,chf?}, scen?:[[libellé,km,tx|null,{1,2}?]], note, np, nc, nk}`.
- `lg: {heb|trans|meteo|mat|bud:{l (chapô), n (note de bas de page)}}`. `src` : sources du raid.

## Un jour
`{id, n, date, t, via?, part?, up, dn, km, max, cot, figs?:[[gros,légende]], key, diff[], night (clé de heb), nightTxt?, bera:[index bul], aval, crn, rep, logi[]|html, topo:[[url,libellé]], mb:[[nom,lat,lon,alt]], map:{img,z,x0,y0,w,h}, tracks:[{pts,c,dash}], pins:[[lat,lon,nom]], prof:[[km,alt]], origin?, mapNote?, sec?}`.
Page libre : `html` à la place des champs chiffrés (ex. page d'accès d'un groupe).

## Analyse et terrain (boîte à outils ski)
- `day.iso` : date `AAAA-MM-JJ`. Elle déclenche les blocs d'analyse : avant J−48 h, la page affiche les blocs vides avec « Le jj/mm, 48 h avant » (mise en page stable), sans rien publier de `day.ana` ni de `day.crn`.
- `day.ana: {aval, met, obs}` (HTML) : analyse avalanche (`analyse_ski.py` : niveau à l'altitude, grille, MRP), météo du jour (`openmeteo.py`), conditions récentes (sorties c2c, `avalanches.py`). À remplir seulement à J−2.
- `day.pte` (HTML) : ancien résumé des pentes (`pentes.py` sur l'itinéraire c2c), affiché seulement sans `day.ter`.
- Profil détaillé : `outils/pentes_jour.py.txt` (à côté de `pentes.py` de la boîte à outils ski) calcule la pente du terrain sous `day.tracks[0]` (FR : RGE ALTI + LiDAR HD ; CH : swissALTI3D 2 m) : `python3 pentes_jour.py data.js sortie.json`. Il remplit `day.prof` en `[[km, alt, pente]]` (profil coloré par classe de pente + bande de pente) et `day.ter: {max, p30, pas:[{n,km0,km1,z0,z1,max,zone,or,long,niv:'info'|'warn'|'hot',note?}], bands?:[{n,km0,km1,niv}], src}` (carte « Passages délicats » ; `bands` = zones du profil quand un passage revient au retour). Retenus : pente lissée ≥ 35°, ou ≥ 30° sur 150 m ; `hot` si ≥ 40° ou ≥ 35° sur 200 m. Ajouter les pins `[lat,lon,'P1']` sur la carte du jour.
  `pas[].cl` : classe de la carte officielle des pentes au même endroit (0, 30, 35, 40, 45 ; IGN SLOPES.MOUNTAIN, swisstopo hangneigung-ueber_30), affichée à côté de notre valeur. La trace doit être réelle (GPS, topo, carte officielle) : jamais un tracé généré sur une grille, contrôler que moins de 20 % de la longueur suit 0/45/90°.
- Pente affichée dans le tableau : la plus forte tenue sur 100 m d'affilée (`tenue()` dans `app.js`, calculée sur `day.prof`) ; la MRP garde la pointe `pas[].max`.

## Secours (`day.sec`, recopié du JSON de couverture_secours.py)
`{code:'tel'|'tel_limite'|'radio'|'balise'|'hors_zone', verdict, materiel, radio:'GRA'|'canal E'|'GRA ou canal E'|'GRA et canal E', relais_gra_a_declencher:[{nom,canal,distance_km}], pct_tel_aucun, plus_long_sans_tel_km}`. Le moteur affiche le bloc du jour, la pastille sur l'accueil et l'encadré « Matériel de secours pour la sortie » (cas le plus exigeant des jours).

Les images vont dans `cartes/` (`map.img` = nom du fichier).

## Couleurs des tracés
Sur les cartes, `c:'--a'…'--d'` est rendu dans une teinte foncée fixe (indépendante du thème clair ou sombre) avec un liseré blanc. Ne pas passer de couleur claire en dur.

## Fonds de carte (`outils/carte_fond.py.txt`)
FR seul : Plan IGN v2 (`--pentes` pour les pages de jour). CH seul : swisstopo carte nationale. IT, autre pays ou plusieurs pays : OpenTopoMap. Le fond est éclairci automatiquement à petite échelle (zoom ≤ 11).

## Tracés précis (`outils/traces_c2c.py.txt`)
Recalcule un tracé approché (points de passage) sur le réseau des itinéraires et des sorties GPS camptocamp du secteur (ski de rando) : `Reseau(points, cache).trace(points)`. Hors réseau, le tracé reste en ligne droite. Contrôler le rendu sur la carte du jour (allers-retours parasites).

## Composant « Choix final » (`choix.js` + `choix-final.js`)
Tableau de comparaison sur l'accueil d'un dossier à plusieurs `raids[]` : avalanches, neige au sol, météo, refuges, route, avis. L'avis sort de règles fixes (constante `SEUILS` de `choix-final.js`), jamais d'un texte ou d'un jugement de l'IA. Ne pas écrire ce tableau en HTML dans `data.js`.
`choix.js` : `window.CHOIX={maj, jours:[AAAA-MM-JJ], fiable, refLe, groupe:{n,dist}, src:[[libellé,url]], note?, carte?, opts:{idRaid:{cle, reg, zone, sol?, rte?, bul?, ch?, av, st, pre, met}}}` ; `null` = pas de tableau.
- Saisi à la main à la création : `jours` ; `fiable` (nombre de jours jugés fiables, les suivants sont hachurés) ; `cle` (station Skimetric la plus proche, `find_resorts`) ; `reg` (zone de bulletin attendue, ex. `FR-13` Thabor : vérifier que c'est le bon massif) ; `zone` (son nom) ; `sol:{min,max,ou,bas,le}` ; `rte:{c:'ok'|'warn'|'hot', t, url, le}` ; `refLe` (date des places).
- Relevé dans le bulletin à chaque mise à jour : `bul:{sit:['fraiche'|'ventee'|'persistante'|'humide'|'glissement'], fin (fin de validité, ISO), le, url, haut?, bas?, seuil?, zone? (si le bulletin lu est celui d'une zone voisine)}`. Vocabulaire fermé, pas de phrase.
  `bul.or` : orientations dangereuses du bulletin, en codes `N NE E SE S SW W NW` (sert à la MRP).
- Chaussage, relevé dans le bulletin à chaque mise à jour : `ch:{min, max?, le}` = limite de neige skiable en versant nord (`min`) et sud (`max`) ; ou, sans bulletin, `ch:{min:altitude, cm, le}` = hauteur mesurée au plus près du départ. Absent = « non renseigné ». L'altitude du départ vient de `days[0].prof`.
- MRP (seule méthode de risque du tableau, décision de Stéphane du 22/12/2026 ; ne pas ajouter Cristal, MRE, MRG, QCNF ni 3×3) : `CHOIX.groupe:{n, dist}` ; calculée sur `days[].ter.pas`. Sans `ter`, l'option affiche « MRP non calculable » et une pente d'après `cot`. La MRP d'un jour n'apparaît qu'à partir de 48 h avant ce jour (`SEUILS.mrp.jours`, décision de Stéphane) ; avant, le tableau montre la pente maximale, les orientations raides et la date d'affichage.
- Isotherme : `met.j[].iso`, comparé à `days[].max` (rouge au-dessus, orange à moins de 300 m).
- Écrit par `outils/choix.py.txt` (à renommer en .py) : `maj, av, st, pre, met`. Mise à jour : un appel `snow_forecast` de Skimetric par `cle`, puis `python3 -I choix.py choix.js <sorties…>`, puis publier `choix.js` seul.
- Tableau unique : il remplace `DOS.cmp` (ignoré quand `choix.js` est rempli). Région et D+ viennent de `raids[].m`, plus `raids[].haut` (point haut), `raids[].prix` et `DOS.prixNote` (budget).
- Rafales : au-dessus de 30 km/h, valeur en bleu.
- Refuges : lus dans `raids[].heb[].fc` et `flag`, rien à recopier.

## Textes de l'IA
Le moteur marque « ✦ IA » les champs rédigés : `lede`, `p`, `notes`, `key`, `diff`, `aval`, `rep`, `logi`, `ana`, `att`, `lg`. Champ écrit ou relu par Stéphane : l'ajouter à `DOS.humain` (ex. `['rep','aval']`), la marque disparaît.

Pictogrammes des situations : `sat/{fraiche,ventee,persistante,humide,glissement}.png`, © EAWS, à copier avec le moteur. La case météo montre les jours du raid puis les jours d'avant départ (`pre.j`) ; la case neige au sol montre la neige fraîche sur 7 jours (`st.n7`) et celle attendue avant le départ (`pre.cm`).

Route (décision de Stéphane, 22/12/2026) : une route fermée n'est pas bloquante, elle met l'option « à surveiller ».

Affichage du tableau : mode Basique (par défaut) ou Avancé, tri par avis, route, neige ou D+ ; choix gardés sur l'appareil. Rien à écrire par dossier : la route vient de `raids[].m` (« ≈ 2 h 30 »), la neige de `sol.min`, le D+ de `days[].up`.

Carte des options : `CHOIX.carte:{img, z, x0, y0, w, h, depart?:[lat, lon, nom], note}`, même repère que les cartes `ov` (pixels Web Mercator au zoom `z`). Fond prêt à l'emploi `cartes/alpes.jpg`, du Léman au Queyras et de l'Isère au Val Formazza : `{"img":"alpes.jpg","z":9,"x0":67690,"y0":46270,"w":1010,"h":1120,"depart":[45.899,6.129,"Annecy"],"note":"Fond IGN."}`. Le repère de chaque option est le centre de ses tracés ; `raids[].pos:[lat, lon]` le remplace. Sans `carte`, rien ne s'affiche.

Origine des blocs : marques fixes Source, Calcul, Terrain et IA posées par le moteur (`og()` dans `app.js`). La case « Masquer les textes IA » cache tous les champs rédigés par l'IA ; ceux de `DOS.humain` restent visibles.

Infobulles du tableau : textes fixes dans `TIP` de `choix-final.js` (survol, clavier, toucher). Rien à écrire par dossier.
