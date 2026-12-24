// Préparer la sortie une fois l'option validée : ce qui manque, la logistique, les fichiers à télécharger.
// Tout vient du raid et de ce que l'encadrant a écrit ; rien n'est rédigé.
import { dateJour, esc, totaux, valeur } from './dossier.js';
import { aDecider, fini, proche } from './calendrier.js';
import { ligneBulletin } from './conditions.js';
import { approchee, emportable, fiable, tableau } from './variantes.js';

const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const jourFr = (d) => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const quand = (raid, k) => { const d = dateJour(raid.depart, k); return d ? jourFr(d) : `J${k + 1}`; };
const lignes = (t) => `<p>${esc(t.trim()).replace(/\n/g, '<br>')}</p>`;
const puces = (L) => `<ul>${L.map((x) => `<li>${x}</li>`).join('')}</ul>`;
const ETAT = { ok: 'avec place', warn: 'à confirmer', hot: 'sans place' };

// Applis officielles qui gardent la carte hors ligne, par pays traversé.
const APPLIS = {
  FR: ['Cartes IGN', 'https://apps.apple.com/fr/app/cartes-ign/id748345888', 'https://play.google.com/store/apps/details?id=fr.ign.geoportail'],
  CH: ['swisstopo', 'https://apps.apple.com/ch/app/swisstopo/id1505986543', 'https://play.google.com/store/apps/details?id=ch.admin.swisstopo'],
};

// « Tricount https://… », un lien par ligne. Une ligne sans adresse est ignorée.
export const liensUtiles = (t) => String(t || '').split('\n').flatMap((l) => { const m = l.match(/https?:\/\/[^\s<>"']+/); return m ? [[l.replace(m[0], '').replace(/[\s:–-]+$/, '').trim() || new URL(m[0]).hostname.replace(/^www\./, ''), m[0]]] : []; });

// Ce qui manque encore. `places` : saisies affichées dans le dossier, une par nuit au plus.
export function aFaire(raid, o, places = []) {
  const L = [], n = o.jours.length, noms = (K) => K.map((k) => `J${k + 1}`).join(', '), K = o.jours.map((_, k) => k), P = raid.prep;
  if (!raid.depart) L.push('Fixer la date de départ');
  if (!P.rdv.trim()) L.push('Donner le rendez-vous');
  const vides = [['trajet', 'trajet et parking'], ['repas', 'repas'], ['paiement', 'paiement'], ['materiel', 'matériel particulier']].filter(([c]) => !P[c].trim()); if (vides.length) L.push(`Compléter : ${vides.map((x) => x[1]).join(', ')}`);
  const sans = K.filter((k) => k < n - 1 && !o.jours[k].nuit?.nom); if (sans.length) L.push(`Trouver où dormir : ${noms(sans)}`);
  K.filter((k) => k < n - 1 && o.jours[k].nuit?.nom).forEach((k) => { const s = places[k], r = `${quand(raid, k)}, ${esc(o.jours[k].nuit.nom)}`; if (s?.fc === 'hot') L.push(`<b>Pas de place :</b> ${r}`); else if (s?.fc !== 'ok') L.push(`${proche(raid) ? 'Appeler le refuge, places non confirmées' : 'Confirmer les places'} : ${r}`); });
  const rep = K.filter((k) => o.jours[k].variantes.length && !o.jours[k].variantes.some((v) => v.repli)); if (rep.length) L.push(`Choisir un repli : ${noms(rep)}`);
  const tr = K.filter((k) => !fiable(o.jours[k])); if (tr.length) L.push(`Ajouter un GPX précis : ${noms(tr)}`);
  const prop = K.filter((k) => o.jours[k].variantes.some((v) => v.ia.includes('choix'))); if (prop.length) L.push(`Garder ou retirer les variantes « ✦ IA » : ${noms(prop)}`);
  const ia = K.filter((k) => o.jours[k].ia?.length); if (ia.length || o.ia?.length) L.push(`Vérifier les textes « ✦ IA »${ia.length ? ` : ${noms(ia)}` : ''}`);
  return L;
}

const xml = (s) => esc(s).replace(/&#39;/g, '&apos;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
// Un tracé par jour, plus les refuges et passages. Une trace approchée est annoncée ; trop grossière ou générée, elle est laissée de côté.
// `variante` : numéro d'une variante du premier jour demandé, à la place du parcours prévu.
export function versGpx(raid, o, jours = o.jours.map((_, k) => k), variante = null) {
  const J = jours.map((k) => { const v = variante && o.jours[k].variantes.find((x) => x.id === variante); return [k, v ? { ...v, nuit: o.jours[k].nuit } : o.jours[k]]; }), pts = new Map(), n = o.jours.length;
  J.forEach(([k, j]) => [...j.passages, ...(j.nuit?.lat != null && k < n - 1 ? [j.nuit] : [])].forEach((p) => pts.set(`${p.lat},${p.lon}`, p)));
  const T = J.filter(([, j]) => emportable(j)); if (!T.length) return null;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Préparation de raid" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${xml(o.nom)}</name></metadata>
${[...pts.values()].map((p) => `<wpt lat="${p.lat}" lon="${p.lon}">${p.alt != null ? `<ele>${p.alt}</ele>` : ''}<name>${xml(p.nom)}</name></wpt>`).join('\n')}
${T.map(([k, j]) => `<trk><name>${xml(`J${k + 1} ${j.titre}${approchee(j) ? ' (tracé approché)' : ''}`)}</name>${approchee(j) ? `<desc>${xml(`Tracé approché, à adapter sur le terrain et à la carte. ${j.texte}`.trim())}</desc>` : ''}${j.origine?.nom ? `<src>${xml([j.origine.nom, j.origine.url, j.origine.licence?.id].filter(Boolean).join(', '))}</src>` : ''}${j.traces.map((t) => `<trkseg>${t.map((p) => `<trkpt lat="${p[0]}" lon="${p[1]}"/>`).join('')}</trkseg>`).join('')}</trk>`).join('\n')}</gpx>\n`;
}

const bouton = (d, t) => `<button type="button" class="dl" data-dl="${d}">${t}</button>`;
// Un fichier par jour, un par variante, le carnet, la fiche, et le tout en une archive.
const telechargements = (o, carnet) => `<div class="dls"><button type="button" class="dl plein" data-dl="pack">Tout télécharger (ZIP)</button><a class="dl" href="${esc(carnet)}">Carnet de topos</a>${bouton('fiche', 'Fiche à imprimer')}${o.jours.flatMap((j, k) => [[j, `gpx-${k}`, ''], ...j.variantes.map((v) => [v, `gpx-${k}-${v.id}`, v.repli ? ' repli' : ' variante'])].flatMap(([x, d, s]) => (emportable(x) ? [`<button type="button" class="dl" data-dl="${d}" title="${esc(x.titre)}">GPX J${k + 1}${s}${approchee(x) ? ' approché' : ''}</button>`] : []))).join('')}</div>`;

// Cartes de l'onglet Logistique, au format raids[].infos du moteur.
export function infos(raid, o, { places = [], vers = (x) => `#${x}`, editer = null, carnet = 'carnet' } = {}) {
  const P = raid.prep, n = o.jours.length, quels = (f) => o.jours.flatMap((j, k) => (f(j) ? [`J${k + 1}`] : [])), sans = quels((j) => !emportable(j)), flou = quels(approchee);
  const pays = [...new Set(o.jours.map((j) => j.calc?.pays).filter((p) => APPLIS[p]))], A = aFaire(raid, o, places), ici = (x, t) => `<p><a href="${vers(x)}">${t}</a></p>`;
  const topos = [...new Map([...(o.source.url ? [[o.source.url, 'Topo du raid']] : []), ...o.jours.flatMap((j) => [j, ...j.variantes].flatMap((x) => x.topos).map((t) => [t.url, t.nom || 'Topo']))].filter(([u]) => /^https?:\/\//.test(u))).entries()];
  const L = [];
  L.push(['À faire avant de partir', `${A.length ? puces(A) : '<p>Rien ne manque dans l\'appli.</p>'}${editer ? `<p><a href="${esc(editer)}">Compléter la logistique</a></p>` : ''}`]);
  L.push(['Rendez-vous', `<p><b>${raid.depart ? `${n > 1 ? `Du ${quand(raid, 0)} au ${quand(raid, n - 1)}` : quand(raid, 0)}` : 'Dates à fixer'}</b>${raid.groupe ? `, ${raid.groupe} personne${raid.groupe > 1 ? 's' : ''}` : ''}</p>${P.rdv.trim() ? lignes(P.rdv) : ''}${P.trajet.trim() ? `<p><b>Trajet et parking</b></p>${lignes(P.trajet)}` : ''}`]);
  L.push(['À télécharger avant de partir', `${telechargements(o, carnet)}${sans.length ? `<p class="small">Pas de trace assez précise : ${sans.join(', ')}.</p>` : ''}${flou.length ? `<p class="small">Tracé approché, à adapter sur le terrain : ${flou.join(', ')}.</p>` : ''}${pays.length ? `<p>Carte hors ligne, à charger chez toi :</p>${puces(pays.map((p) => `${APPLIS[p][0]} : <a href="${APPLIS[p][1]}" target="_blank" rel="noopener">iPhone</a>, <a href="${APPLIS[p][2]}" target="_blank" rel="noopener">Android</a>`))}` : ''}${topos.length ? `<p>Topos :</p>${puces(topos.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`))}` : ''}`]);
  if (n > 1) L.push(['Nuits', `${puces(o.jours.slice(0, -1).map((j, k) => `<b>${quand(raid, k)} :</b> ${j.nuit?.nom ? `${esc(j.nuit.nom)}${j.nuit.garde == null ? '' : j.nuit.garde ? ', gardé' : ', non gardé'}${places[k] ? `, ${ETAT[places[k].fc]}` : ''}` : 'à trouver'}`))}${ici('heb', 'Contacts et places')}`]);
  L.push(['Repas et matériel', `${P.repas.trim() ? lignes(P.repas) : ''}${P.materiel.trim() ? `<p><b>Matériel particulier</b></p>${lignes(P.materiel)}` : ''}${ici('mat', 'Liste à cocher')}`]);
  if (P.paiement.trim()) L.push(['Paiement', lignes(P.paiement)]);
  if (P.notes.trim()) L.push(['À savoir', lignes(P.notes)]);
  const U = liensUtiles(P.liens); if (U.length) L.push(['Liens utiles', '', U.map(([t, u]) => [esc(t), esc(u)])]);
  L.push(['Secours', `<p><b>112</b> partout.${pays.includes('CH') ? ' En Suisse : <b>144</b>, ou <b>1414</b> (Rega, hors Valais).' : ''}</p>`]);
  return L;
}

// Fiche d'une page ou deux, à imprimer ou à enregistrer en PDF depuis la fenêtre d'impression.
export function fiche(raid, o, D, places = []) {
  const P = raid.prep, T = totaux(o), m = (v) => (v == null ? '–' : `${nf(v)} m`), n = o.jours.length;
  const bloc = (t, x) => (x?.trim() ? `<h2>${t}</h2>${lignes(x)}` : '');
  return `<h1>${esc(raid.titre || o.nom)}</h1><p><b>${esc(o.nom)}</b><br>${raid.depart ? `Du ${quand(raid, 0)} au ${quand(raid, n - 1)}` : 'Dates à fixer'}${raid.groupe ? `, ${raid.groupe} pers.` : ''}${T.up != null ? `, ${nf(T.up)} m D+` : ''}</p>
${bloc('Rendez-vous', P.rdv)}${bloc('Trajet et parking', P.trajet)}<h2>Étapes</h2><table><thead><tr><th>Jour</th><th>Étape</th><th>D+</th><th>D−</th><th>Point haut</th><th>Cotation</th><th>Nuit</th></tr></thead><tbody>${o.jours.map((j, k) => `<tr><td><b>J${k + 1}</b><br>${raid.depart ? quand(raid, k) : ''}</td><td>${esc(j.titre)}${j.passages.length ? `<br><small>${j.passages.map((p) => `${esc(p.nom)}${p.alt ? ` ${nf(p.alt)} m` : ''}`).join(', ')}</small>` : ''}${j.calc?.ter?.max != null ? `<br><small>Pente la plus forte sous la trace : ${j.calc.ter.max}°</small>` : ''}${j.ia?.length ? '<br><small>✦ IA, à vérifier</small>' : ''}${j.variantes.filter((v) => v.repli).map((v) => `<br><small>Repli : ${esc(v.titre)}</small>`).join('')}</td><td>${m(valeur(j, 'up'))}</td><td>${m(valeur(j, 'dn'))}</td><td>${m(valeur(j, 'max'))}</td><td>${esc(j.cot || '–')}</td><td>${k < n - 1 ? `${esc(j.nuit?.nom || 'à trouver')}${places[k] ? `<br><small>${ETAT[places[k].fc]}${places[k].t ? `, ${esc(places[k].t)}` : ''}</small>` : ''}` : ''}</td></tr>`).join('')}</tbody></table>
${bloc('Repas', P.repas)}${bloc('Paiement', P.paiement)}${bloc('À savoir', P.notes)}<h2>Matériel</h2>${P.materiel.trim() ? lignes(P.materiel) : ''}<p>${D.mat.flatMap((c) => c[1]).filter((x) => x[2] !== 'g' || o.glacier).map((x) => x[0]).join(' · ')}</p><h2>Secours</h2><p>112 partout. En Suisse : 144, ou 1414 (Rega, hors Valais).</p><p><small>Bulletin d'avalanche et météo : à relire la veille et chaque matin, ils ne sont pas sur cette fiche.</small></p>`;
}

const fichier = (t) => (t || 'raid').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 60) || 'raid';

// Tableaux posés dans le dossier : variantes de chaque jour, pack à partir de J-3, choix du soir.
// `C` : conditions lues, ou null tant qu'elles ne sont pas arrivées.
export function extras(raid, o, { carnet = 'carnet', editer = null, vers = (x) => `#${x}`, C = null, t = new Date() } = {}) {
  const n = o.jours.length, X = [], bul = (k) => C?.jours[k]?.b || null, d = aDecider(raid, n, t);
  if (d) {
    const j = o.jours[d.k], b = bul(d.k), jour = dateJour(raid.depart, d.k), perime = b && new Date(b.fin) < jour;
    const bulletin = b ? `<p>${ligneBulletin(b)}. ${esc(b.nom)}. <a href="${esc(b.url)}" target="_blank" rel="noopener">Bulletin officiel</a></p>${perime ? `<p><b>Ce bulletin s'arrête avant ce jour.</b> Le suivant paraît en fin d'après-midi : recharge la page à ce moment-là.</p>` : ''}` : '<p>Bulletin pas encore lu, ou absent pour cette zone.</p>';
    X.push({ at: 'haut', h: `${d.demain ? 'Demain' : 'Aujourd\'hui'}, J${d.k + 1} : ${j.variantes.length ? 'quel parcours ?' : esc(j.titre)}`, html: `${bulletin}${tableau(j, d.k, { b, dl: true })}<p><a href="${vers(`j${d.k + 1}`)}">Fiche du jour</a>${editer && j.variantes.length ? ` · <a href="${esc(editer.replace('#prep', `&jour=${d.k}#options`))}">Changer le parcours prévu</a>` : ''}</p>` });
  }
  if (proche(raid, t) && !fini(raid, n, t)) X.push({ at: 'haut', h: 'Pack de départ', html: `<p>À télécharger avant de perdre le réseau.</p>${telechargements(o, carnet)}` });
  o.jours.forEach((j, k) => { if (j.variantes.length) X.push({ at: `j${k + 1}`, h: 'Parcours du jour', html: tableau(j, k, { b: bul(k), dl: true }) }); });
  return X;
}

// Fichiers de l'archive : un GPX par parcours, la fiche et le carnet, lisibles sans réseau.
export function fichiersPack(raid, o, fiches) {
  const L = [];
  o.jours.forEach((j, k) => [[j, null, ''], ...j.variantes.map((v) => [v, v.id, v.repli ? '-repli' : '-variante'])].forEach(([x, id, s]) => {
    const g = versGpx(raid, o, [k], id); if (g) L.push([`gpx/j${k + 1}${s}-${fichier(x.titre)}.gpx`, g]);
  }));
  const vus = new Map(), uniques = L.map(([nom, t]) => { const c = (vus.get(nom) || 0) + 1; vus.set(nom, c); return [c > 1 ? nom.replace(/\.gpx$/, `-${c}.gpx`) : nom, t]; });
  return [...uniques, ...fiches];
}

const donner = (nom, contenu, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenu], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

// Branche l'option validée sur le dossier : cartes de logistique relues à chaque affichage, et boutons de téléchargement.
export function installerPreparation({ raid, D, editer, carnet, annoncer = () => {} }) {
  const k = raid.options.findIndex((o) => o.id === raid.valide); if (k < 0) return false;
  const o = raid.options[k], r = D.raids[k], vers = (x) => `#${D.raids.length > 1 ? `${r.id}/` : ''}${x}`;
  const places = () => r.days.map((d) => (window.SAISIES || []).find((s) => s.r === r.id && s.iso === d.nuitIso));
  D.choisi = r.id;
  Object.defineProperty(r, 'infos', { get: () => infos(raid, o, { places: places(), vers, editer, carnet }) });
  const poser = (C = null) => { r.extra = [...(r.extra || []).filter((x) => x.at === 'meteo'), ...extras(raid, o, { carnet, editer, vers, C: C?.etat === 'ok' ? C.opts[k] : null })]; };
  poser();
  const papier = document.createElement('div'); papier.id = 'fiche'; document.body.append(papier);
  addEventListener('beforeprint', () => { papier.innerHTML = fiche(raid, o, D, places()); });
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dl]'), d = b?.dataset.dl; if (!d) return;
    if (d === 'fiche') { papier.innerHTML = fiche(raid, o, D, places()); print(); return; }
    if (d === 'pack') {
      b.disabled = true; annoncer('Préparation de l\'archive…');
      try {
        const [{ aLire, carnet: ecrire, lireTopos, page }, { zip }] = await Promise.all([import('./carnet.js'), import('./zip.js')]), ids = aLire(o), T = await lireTopos(ids), rates = ids.filter((i) => !T.get(i)).length;
        const F = fichiersPack(raid, o, [['carnet-de-topos.html', page('Carnet de topos', ecrire(raid, o, T))], ['fiche-du-raid.html', page('Fiche du raid', fiche(raid, o, D, places()))]]);
        donner(`${fichier(raid.titre || o.nom)}.zip`, zip(F), 'application/zip');
        annoncer(`Archive prête : ${F.length} fichiers.${rates ? ` ${rates} topo${rates > 1 ? 's' : ''} camptocamp non lu${rates > 1 ? 's' : ''}, réessaie plus tard.` : ''}`);
      } catch (x) { annoncer(`Archive impossible : ${x.message}`); }
      b.disabled = false; return;
    }
    const [, j, id] = d.split('-'), v = id && o.jours[j].variantes.find((x) => x.id === id);
    donner(`${fichier(raid.titre || o.nom)}-j${+j + 1}${v ? `-${fichier(v.titre).slice(0, 30)}` : ''}.gpx`, versGpx(raid, o, [+j], id || null), 'application/gpx+xml');
  });
  return poser;
}
