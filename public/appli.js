import { numeroCamptocamp, depuisCamptocamp } from './lib/topo.js';
import { lireGpx, couperAuxNuits } from './lib/gpx.js';
import { proposerNuits, couperAuxIndices } from './lib/coupe.js';
import { refugesProches } from './lib/refuges.js';
import { calculerProfil } from './lib/profil.js';
import { controleTrace, cumul } from './lib/geo.js';
import { centres, depuisTopo, echanger, orientations } from './lib/variantes.js';
import { esc, lettre, totaux, valeur } from './lib/dossier.js';
import { partager, renvoyer, arreter, adresse, accesIA, lirePlaces, messageIA, ouvrir } from './lib/partage.js';
import { empreintes, fusionner } from './lib/fusion.js';
import { lireRaids, ecrireRaids, verifier, nouvelId, jourVide, MAX_VARIANTES, ORIENTATIONS, PREP } from './lib/stock.js';

const $ = (s) => document.querySelector(s), COUL = ['--a', '--b', '--c', '--d'];
const nf = (n) => Math.round(n).toLocaleString('fr-FR');
let raids = lireRaids(), ouvert = null, recherche = null;
const neuf = () => { const r = { id: nouvelId(), titre: '', depart: '', options: [], valide: null, prep: Object.fromEntries(PREP.map((k) => [k, ''])) }; raids.push(r); return r; };
let raid = raids.find((r) => r.id === new URLSearchParams(location.search).get('raid')) || raids.at(-1) || neuf();

const dire = (t = '', erreur = false) => { $('#etat').textContent = t; $('#etat').classList.toggle('erreur', erreur); };
const garder = (r = raid) => { if (r.partage) { r.partage.du = true; envoyerBientot(r); } try { ecrireRaids(raids); return true; } catch { dire('Plus de place sur cet appareil : exporte puis supprime un ancien raid.', true); return false; } };

/* ---------- affichage ---------- */
const ia = (x, ...k) => (k.some((c) => x.ia?.includes(c)) ? ' <span class="ia-m" title="Écrit par une IA, à vérifier">✦ IA</span>' : '');
const chiffre = (l, j, k, u) => { const c = j.calc?.[k]; return `<label class="ch"><span>${l}${ia(j, k)}</span><input type="number" min="0" step="any" data-k="${k}" value="${j[k] ?? ''}" placeholder="${c != null ? `${k === 'km' ? c : Math.round(c)} (trace)` : u}"></label>`; };
const etatTrace = (j) => {
  if (!j.traces.length) return 'Aucune trace.';
  const c = controleTrace(j.traces[0]);
  if (!c.ok) return `${j.calc?.ter ? `Pente la plus forte sous la trace : ${j.calc.ter.max}°, à vérifier : ` : 'Trace non utilisée pour le calcul : '}${c.motif}.`;
  return j.calc ? (j.calc.ter ? `Pente la plus forte sous la trace : ${j.calc.ter.max}°.` : `Profil calculé${j.calc.motif ? `, ${j.calc.motif}` : ''}.`) : 'Trace prête, profil à calculer.';
};
// Variantes d'un jour : liste, courses camptocamp proches à cocher, lien ou GPX.
const OF = { SW: 'SO', W: 'O', NW: 'NO' }, orientFr = (L) => L.map((o) => OF[o] || o).join(', ');
const faits = (x, or) => [x.up != null && `${nf(x.up)} m D+`, x.max != null && `${nf(x.max)} m`, x.cot && esc(x.cot), or.length && orientFr(or)].filter(Boolean).join(' · ');
const urlDe = (x) => x.origine?.url || x.topos[0]?.url || '', numeroDe = (x) => numeroCamptocamp(urlDe(x));
const varianteHtml = (v) => { const u = urlDe(v), c = v.traces.length && controleTrace(v.traces[0]);
  return `<li data-v="${v.id}"><p><b>${/^https?:/.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(v.titre)}</a>` : esc(v.titre)}</b>${v.repli ? ' <span class="pill ok">Repli</span>' : ''}${ia(v, 'choix')}<br><span class="small">${faits({ up: valeur(v, 'up'), max: valeur(v, 'max'), cot: v.cot }, orientations(v))}${v.calc?.ter ? ` · pente max ${v.calc.ter.max}°` : ''}${!c ? ' · pas de trace, ajoute un GPX' : c.ok ? '' : ` · ${c.motif}`}</span></p>
<div><button class="s" data-a="v-defaut">Prévoir ce parcours</button><button class="s" data-a="v-repli">${v.repli ? 'Ne plus être le repli' : 'Choisir comme repli'}</button>${v.ia.includes('choix') ? '<button class="s" data-a="v-garder">Garder</button>' : ''}<label class="bt s">GPX<input type="file" data-a="gpx-v" accept=".gpx,application/gpx+xml"></label><button class="s" data-a="v-retirer">Retirer</button></div></li>`; };
const cotation = (c) => parseFloat(c) || null;
const pistes = (o, j, k) => {
  const R = recherche; if (!R || R.o !== o.id || R.k !== k) return '';
  if (!R.L) return `<p role="status">${R.erreur ? esc(R.erreur) : 'Recherche sur camptocamp…'}</p>`;
  const pris = new Set([j, ...j.variantes].map(numeroDe)), L = R.L.filter((x) => (!R.or || orientations(x).includes(R.or)) && (!R.cot || (cotation(x.cot) != null && cotation(x.cot) < R.cot + 1)));
  return `<div class="ligne"><label class="ch">Orientation<select data-r="or"><option value="">Toutes</option>${ORIENTATIONS.map((x) => `<option value="${x}"${R.or === x ? ' selected' : ''}>${OF[x] || x}</option>`).join('')}</select></label><label class="ch">Cotation max<select data-r="cot"><option value="">Toutes</option>${[1, 2, 3, 4].map((x) => `<option value="${x}"${R.cot === x ? ' selected' : ''}>${x}.x</option>`).join('')}</select></label><button class="s" data-a="v-fermer">Fermer la liste</button></div>
<p class="small" style="margin:0">${L.length} course${L.length > 1 ? 's' : ''} à moins de 8 km du départ ou de l'arrivée, à vol d'oiseau.</p><div class="pistes" role="group" aria-label="Courses proches">${L.map((x) => `<label><input type="checkbox" data-c2c="${x.id}"${pris.has(x.id) ? ' checked' : ''}${numeroDe(j) === x.id ? ' disabled' : ''}><span>${esc(x.titre)}<br><span class="small">${[faits(x, orientations(x)), `à ${(x.d / 1000).toFixed(1).replace('.', ',')} km`, x.trace && 'avec trace'].filter(Boolean).join(' · ')}</span></span></label>`).join('') || '<p>Rien avec ces filtres.</p>'}</div>`;
};
const variantesHtml = (o, j, k) => `<section class="vars"><h3>Variantes${j.variantes.length ? ` (${j.variantes.length})` : ''}</h3>${j.variantes.length ? `<ul>${j.variantes.map(varianteHtml).join('')}</ul>` : ''}${pistes(o, j, k)}
<div class="ligne">${recherche?.o === o.id && recherche.k === k ? '' : '<button class="s" data-a="v-chercher">Courses camptocamp proches</button>'}<label class="ch large">Lien camptocamp<input data-lien-v inputmode="url" placeholder="https://www.camptocamp.org/routes/…"></label><button class="s" data-a="v-lien">Ajouter</button><label class="bt s">Ajouter un GPX<input type="file" data-a="gpx-n" accept=".gpx,application/gpx+xml"></label></div></section>`;
const jourHtml = (j, k, n, i) => `<details class="jour" data-j="${k}"${ouvert === `${i}-${k}` ? ' open' : ''}><summary><span>J${k + 1}</span><b>${esc(j.titre) || 'Sans titre'}</b><span class="n">${valeur(j, 'up') != null ? `${nf(valeur(j, 'up'))} m D+` : ''}</span></summary><div class="corps">
<div class="ligne"><label class="ch large"><span>Étape${ia(j, 'titre')}</span><input data-k="titre" maxlength="300" value="${esc(j.titre)}" placeholder="Départ, col, refuge"></label>${k < n - 1 ? `<label class="ch large"><span>Nuit${ia(j, 'nuit')}</span><input data-k="nuit" maxlength="200" value="${esc(j.nuit?.nom)}" placeholder="Refuge"></label>` : ''}</div>
<div class="ligne">${chiffre('D+ (m)', j, 'up', 'm')}${chiffre('D− (m)', j, 'dn', 'm')}${chiffre('Distance (km)', j, 'km', 'km')}${chiffre('Point haut (m)', j, 'max', 'm')}<label class="ch"><span>Cotation${ia(j, 'cot')}</span><input data-k="cot" maxlength="40" value="${esc(j.cot)}" placeholder="2.3 E1"></label></div>
<label class="ch"><span>Description${ia(j, 'texte')}</span><textarea data-k="texte" maxlength="20000">${esc(j.texte)}</textarea></label>
<p class="small" style="margin:0">${esc(etatTrace(j))}</p>
<div class="ligne"><label class="bt s">${j.traces.length ? 'Remplacer le GPX' : 'Ajouter le GPX du jour'}<input type="file" data-a="gpx" accept=".gpx,application/gpx+xml"></label>${k < n - 1 ? '<button class="s" data-a="fusion">Fusionner avec le jour suivant</button>' : ''}<button class="s" data-a="apres">Insérer un jour après</button>${n > 1 ? '<button class="s" data-a="retirer">Retirer ce jour</button>' : ''}</div>${variantesHtml(raid.options[i], j, k)}</div></details>`;
const parcours = (o) => o.jours.flatMap((j) => [j, ...j.variantes]);
const aCalculer = (o) => parcours(o).filter((j) => j.traces.length && !j.calc && controleTrace(j.traces[0]).ok).length;
const bilan = (o) => { const T = totaux(o); return [`${T.jours} jour${T.jours > 1 ? 's' : ''}`, T.up != null && `${nf(T.up)} m D+`, T.haut && `point haut ${nf(T.haut)} m`].filter(Boolean).join(' · '); };
function dessiner() {
  $('#choix').innerHTML = raids.map((r) => `<option value="${r.id}"${r === raid ? ' selected' : ''}>${esc(r.titre) || 'Raid sans titre'}</option>`).join('');
  $('#titre').value = raid.titre; $('#depart').value = raid.depart; $('#groupe').value = raid.groupe || ''; $('#voir').href = `dossier?raid=${raid.id}`; $('#voir').hidden = !raid.options.length;
  dessinerPartage();
  const carteOption = (o, i) => `<section class="card option" data-o="${i}" style="--oc:var(${COUL[i % 4]})"><header><span class="lt" aria-hidden="true">${lettre(i)}</span><label class="ch large"><span>Option ${lettre(i)}${ia(o, 'nom')}</span><input data-k="nom" maxlength="300" value="${esc(o.nom)}"></label><button class="s" data-a="oter">Retirer l'option</button></header>${o.id === raid.valide ? '<p class="choisie"><span class="pill ok">Option validée</span><button class="s" data-a="devalider">Revenir au choix</button></p>' : o.jours.length ? `<p class="choisie"><button data-a="valider">Valider cette option</button></p>` : ''}
<p class="bilan">${bilan(o)}</p>${o.avis?.length ? `<ul class="avis">${o.avis.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}${o.jours.map((j, k) => jourHtml(j, k, o.jours.length, i)).join('')}${aCalculer(o) ? `<p><button data-a="calcul">Calculer profils et pentes (${aCalculer(o)})</button></p>` : ''}</section>`;
  const H = raid.options.map(carteOption), v = raid.options.findIndex((o) => o.id === raid.valide), autres = H.filter((_, i) => i !== v);
  $('#options').innerHTML = v < 0 ? H.join('') : `${H[v]}${autres.length ? `<details class="autres"><summary>Autres options étudiées (${autres.length})</summary><div class="pile">${autres.join('')}</div></details>` : ''}`;
  $('#prep').hidden = v < 0; PREP.forEach((k) => { $(`#prep [data-p-k="${k}"]`).value = raid.prep[k]; });
  $('#voir').textContent = v < 0 ? 'Voir le dossier' : 'Voir la préparation';
}

/* ---------- partage ---------- */
// Un raid partagé est renvoyé tout seul deux secondes après la dernière modification.
const minuteries = new Map(), envois = new Map();
const direPartage = (t = '', erreur = false) => { $('#partage-etat').textContent = t; $('#partage-etat').classList.toggle('erreur', erreur); };
function envoyerBientot(r) { clearTimeout(minuteries.get(r)); minuteries.set(r, setTimeout(() => envoyer(r), 2000)); if (r === raid) direPartage('Modifications à envoyer…'); }
async function envoyer(r) {
  clearTimeout(minuteries.get(r));
  if (envois.get(r)) { envoyerBientot(r); return; }
  if (!r.partage) return;
  const dit = (...a) => { if (r === raid) direPartage(...a); };
  envois.set(r, true); r.partage.du = false;
  try {
    const base = empreintes(r), { v } = await renvoyer(r);
    if (r.partage) Object.assign(r.partage, { v, base });
    dit(r.partage?.du ? 'Modifications à envoyer…' : 'À jour pour tous.');
  } catch (e) {
    if (r.partage) r.partage.du = true;
    if (e.statut === 409 && e.raid) { envois.delete(r); if (!calculs) recevoir(r, e.raid, e.v); envoyerBientot(r); return; }
    dit(e.statut === 404 ? 'Ce partage a été effacé. Arrête-le puis partage à nouveau.' : `Modifications pas encore envoyées : ${e.message}`, true);
  }
  envois.delete(r);
  try { ecrireRaids(raids); } catch { /* déjà signalé par garder() */ }
}

// Ce que l'IA a écrit arrive toutes les 20 secondes, sauf pendant une saisie ou un calcul.
let calculs = 0, aRedessiner = false;
const saisieEnCours = (r) => calculs > 0 || (r === raid && !!document.activeElement?.closest('#options, .champs, #prep') && document.activeElement.matches('input, textarea'));
function recevoir(r, serveur, v) {
  const neuf = r.partage.du ? fusionner(r, serveur, r.partage.base) : verifier(serveur), avis = new Map(r.options.map((o) => [o.id, o.avis]));
  neuf.options.forEach((o) => { if (avis.get(o.id)) o.avis = avis.get(o.id); });
  // La base reste celle du serveur : ce qui en diffère ici est à renvoyer.
  Object.assign(r, { titre: neuf.titre, depart: neuf.depart, groupe: neuf.groupe, options: neuf.options, valide: neuf.valide, prep: neuf.prep }); Object.assign(r.partage, { v, base: empreintes(serveur) });
  try { ecrireRaids(raids); } catch { /* signalé au prochain enregistrement */ }
  if (r !== raid) return;
  if (saisieEnCours(r)) aRedessiner = true; else dessiner();
}
// Pendant une saisie, l'affichage attend que la personne quitte le champ.
document.addEventListener('focusout', () => setTimeout(() => { if (aRedessiner && !saisieEnCours(raid)) { aRedessiner = false; dessiner(); } }, 0));
async function relever(r = raid) {
  const p = r.partage; if (!p || document.hidden || envois.get(r) || saisieEnCours(r)) return;
  try {
    if ((await lirePlaces(p.id)).v !== p.v) {
      const s = await ouvrir(p.id);
      if (r.partage !== p || envois.get(r) || saisieEnCours(r)) return;
      recevoir(r, s.raid, s.v);
      if (p.du) envoyerBientot(r);
      if (r === raid) direPartage('Raid mis à jour.');
    }
    if (r === raid) for (const o of [...r.options]) if (aCalculer(o)) await calculer(o);
  } catch { /* pas de réseau : on réessaie au tour suivant */ }
}
setInterval(relever, 20000);
document.addEventListener('visibilitychange', () => relever());

function dessinerPartage() {
  const p = raid.partage, etape = (n, t, bouton) => `<li>${t}<br>${bouton}</li>`;
  $('#partage-corps').innerHTML = p ? `<p>Tous ceux qui ont ce lien voient le raid et peuvent modifier les places des refuges, sans compte.</p><div class="ligne"><label class="ch large">Lien<input readonly id="lien-partage" value="${esc(adresse(p.id))}"></label><button data-p="copier">Copier le lien</button><button class="s" data-p="arreter">Arrêter le partage</button></div>`
    : '<p>Crée un lien : ceux qui l\'ont voient le raid et peuvent modifier les places des refuges, sans compte. Le raid est alors enregistré en ligne, et effacé trois mois après le départ ou la dernière modification.</p><button data-p="partager">Créer le lien</button>';
  $('#ia-corps').innerHTML = p?.ia ? `<ol>${etape(1, `Une seule fois : ajoute un connecteur personnalisé dans <a href="https://claude.ai/customize/connectors" target="_blank" rel="noopener">Claude</a> ou une autre IA qui l\'accepte, avec cette adresse, sans connexion : <b class="adr">${esc(`${location.origin}/mcp`)}</b>`, '<button class="s" data-p="copier-mcp">Copier l\'adresse</button>')}${etape(2, 'Colle ce message dans une conversation. Il contient ton lien privé : ne l\'envoie pas au groupe.', '<button data-p="copier-ia">Copier pour l\'IA</button>')}</ol><button class="s" data-p="couper">Couper l'accès de l'IA</button>`
    : `<p>Une IA (Claude, Mistral…) lit le raid, ajoute des options et remplit les étapes vides. Ce qu'elle écrit porte la marque « ✦ IA ».${p ? '' : ' Le raid est alors enregistré en ligne.'}</p><button data-p="ia">Donner l'accès à une IA</button>`;
}
const copier = async (t) => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };
async function creerPartage(r) { const { id, cle, v } = await partager(r); r.partage = { id, cle, v, base: empreintes(r), du: false }; ecrireRaids(raids); }
let surArret = false;
$('#partage').addEventListener('click', async (e) => {
  const a = e.target.dataset.p, r = raid; if (!a) return;
  if (a === 'copier') { const c = $('#lien-partage'); if (await copier(c.value)) direPartage('Lien copié.'); else { c.select(); direPartage('Copie refusée : copie le lien sélectionné.'); } return; }
  if (a === 'copier-mcp') { direPartage(await copier(`${location.origin}/mcp`) ? 'Adresse copiée.' : 'Copie refusée : sélectionne l\'adresse à la main.'); return; }
  if (a === 'copier-ia') { if (await copier(messageIA(r))) direPartage('Message copié. Colle-le dans ta conversation avec l\'IA.'); else prompterCopie(messageIA(r)); return; }
  if (a === 'arreter' && !surArret) { surArret = true; e.target.textContent = 'Confirmer : effacer le lien et les places'; setTimeout(() => { surArret = false; if (e.target.isConnected) e.target.textContent = 'Arrêter le partage'; }, 4000); return; }
  e.target.disabled = true; surArret = false;
  try {
    if (a === 'partager') { direPartage('Création du lien…'); await creerPartage(r); if (r === raid) direPartage('Lien créé.'); }
    else if (a === 'ia') { direPartage('Création de l\'accès…'); if (!r.partage) await creerPartage(r); r.partage.ia = (await accesIA(r.partage, true)).cle; ecrireRaids(raids); if (r === raid) direPartage('Accès créé.'); }
    else if (a === 'couper') { await accesIA(r.partage, false); delete r.partage.ia; ecrireRaids(raids); if (r === raid) direPartage('L\'IA n\'a plus accès au raid.'); }
    else { try { await arreter(r.partage); } catch (x) { if (x.statut !== 404) throw x; } clearTimeout(minuteries.get(r)); delete r.partage; ecrireRaids(raids); if (r === raid) direPartage('Partage arrêté.'); }
    if (r === raid) dessinerPartage();
  } catch (x) { if (r === raid) direPartage(x.message, true); e.target.disabled = false; }
});
const prompterCopie = (t) => { const z = document.createElement('textarea'); z.readOnly = true; z.value = t; z.setAttribute('aria-label', 'Message pour l\'IA'); $('#ia-corps').append(z); z.select(); direPartage('Copie refusée : copie le texte sélectionné.'); };

/* ---------- options ---------- */
async function calculer(o) {
  const r = raids.find((x) => x.options.includes(o)), L = parcours(o).filter((j) => j.traces.length && !j.calc && controleTrace(j.traces[0]).ok), rates = [];
  calculs++;
  for (const [n, j] of L.entries()) {
    dire(`Profil et pentes : parcours ${n + 1} sur ${L.length}…`);
    const t = j.traces[0];
    try { const c = await calculerProfil(t); if (j.traces[0] === t) j.calc = c; } catch (e) { rates.push(e.message); }
    garder(r); dessiner();
  }
  calculs--;
  dire(rates.length ? `Calcul impossible pour ${rates.length} parcours : ${rates[0]}. Relance le calcul plus tard.` : L.length ? 'Profils et pentes calculés.' : '', !!rates.length);
}
async function ajouter(option, avis = []) {
  const o = { ...verifier({ id: 'tmp', options: [option] }).options[0], avis };
  raid.options.push(o);
  if (!raid.titre) raid.titre = o.nom;
  garder(); dessiner();
  $(`[data-o="${raid.options.length - 1}"]`).scrollIntoView({ block: 'start' });
  await calculer(o);
}
const lireTopo = async (id) => {
  const r = await fetch(`/api/topo/camptocamp/${id}`), j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erreur || `le relais répond ${r.status}`);
  return j;
};
const occupe = async (el, f) => { el.disabled = true; try { await f(); } catch (e) { dire(e.message, true); } finally { el.disabled = false; } };

/* ---------- GPX ---------- */
const arrondir = (pts) => pts.map((p) => [+p[0].toFixed(5), +p[1].toFixed(5)]);
const jourGpx = (pts, nom, titre) => ({ ...jourVide(titre), traces: [arrondir(pts)], origine: { nom } });
const nuitDe = (r) => r && { nom: r.nom, lat: r.lat, lon: r.lon, alt: r.alt, url: r.url, garde: r.garde };
let decoupe = null;

async function optionGpx(nom, morceaux) {
  dire('Recherche des refuges…');
  const jours = morceaux.map((m, k) => jourGpx(m.pts, m.nom || nom, m.nom && morceaux.length > 1 ? m.nom : `Jour ${k + 1}`));
  let avis = [];
  for (const [k, m] of morceaux.entries()) {
    if (k === morceaux.length - 1) break;
    let r = m.nuit;
    if (r === undefined) try {
      const fin = m.pts.at(-1);
      r = (await refugesProches([fin], fin)).sort((a, b) => a.d - b.d)[0];
    } catch { r = null; }
    jours[k].nuit = nuitDe(r);
    if (r) jours[k].titre = m.nom && morceaux.length > 1 ? jours[k].titre : `Vers ${r.nom}`;
    else avis.push(`Jour ${k + 1} : pas de refuge trouvé à l'arrivée.`);
  }
  await ajouter({ nom, resume: '', glacier: false, source: { type: 'gpx' }, jours }, avis);
}
function dessinerCoupe() {
  const { pts, R, jours, erreur } = decoupe, c = cumul(pts), choisis = new Set(decoupe.choix);
  $('#coupe').hidden = false;
  $('#coupe').innerHTML = `<h3>Découper la trace (${(c.at(-1) / 1000).toFixed(1).replace('.', ',')} km)</h3><div class="ligne"><label class="ch">Jours<input type="number" id="cj" min="1" max="15" value="${jours}"></label></div>
${R.length ? `<div class="nuits" role="group" aria-label="Nuits">${R.map((r, i) => `<label><input type="checkbox" value="${i}"${choisis.has(i) ? ' checked' : ''}><span>${esc(r.nom)} <span class="small">km ${r.km.toFixed(1).replace('.', ',')}, ${esc(r.type)}</span></span></label>`).join('')}</div>` : `<p>${erreur ? 'refuges.info ne répond pas.' : 'Aucun refuge à moins de 300 m de la trace.'}</p>`}
<label class="ch">Couper aussi aux km<input id="ckm" inputmode="decimal" placeholder="12,5 ; 27"></label><p><button type="submit">Créer l'option</button></p>`;
}
async function recevoirGpx(fichiers) {
  dire('Lecture…'); $('#coupe').hidden = true;
  const F = [...fichiers].sort((a, b) => a.name.localeCompare(b.name, 'fr', { numeric: true }));
  let T = [];
  for (const f of F) { try { T.push(...lireGpx(await f.text()).map((t) => ({ ...t, fichier: f.name.replace(/\.gpx$/i, '') }))); } catch (e) { throw new Error(`${f.name} : ${e.message}`); } }
  if (T.every((t) => t.t[0] != null)) T.sort((a, b) => a.t[0] - b.t[0]);
  const nom = F.length === 1 ? T[0].nom || T[0].fichier : 'Option GPX';
  let M = T.length > 1 ? T.map((t) => ({ nom: t.nom || t.fichier, pts: t.pts })) : couperAuxNuits(T[0]).map((m) => ({ pts: m.pts }));
  if (M.length > 1) return optionGpx(nom, M);
  const pts = T[0].pts; let R = [], erreur = false;
  dire('Recherche des refuges…');
  try { R = await refugesProches(pts); } catch { erreur = true; }
  const jours = Math.max(1, Math.min(Math.round(cumul(pts).at(-1) / 15000), 10));
  decoupe = { nom, pts, R, jours, erreur, choix: proposerNuits(pts, R, jours) };
  dessinerCoupe(); dire('');
}
async function validerCoupe() {
  const { nom, pts, R } = decoupe, c = cumul(pts);
  const N = [...document.querySelectorAll('.nuits input:checked')].map((x) => ({ i: R[+x.value].i, r: R[+x.value] }));
  for (const v of $('#ckm').value.split(/[;\s]+/).filter(Boolean)) {
    const km = Number(v.replace(',', '.'));
    if (!(km > 0 && km * 1000 < c.at(-1))) throw new Error(`« ${v} » n'est pas un kilomètre de la trace.`);
    N.push({ i: c.findIndex((d) => d >= km * 1000), r: null });
  }
  N.sort((a, b) => a.i - b.i);
  const U = N.filter((n, k) => n.i > 0 && n.i < pts.length - 1 && (!k || n.i > N[k - 1].i));
  await optionGpx(nom, couperAuxIndices(pts, U.map((n) => n.i)).map((p, k) => ({ pts: p, nuit: U[k]?.r ?? null })));
  $('#coupe').hidden = true; decoupe = null;
}

/* ---------- événements ---------- */
$('#titre').addEventListener('input', (e) => { raid.titre = e.target.value; garder(); $('#choix').selectedOptions[0].textContent = raid.titre || 'Raid sans titre'; });
$('#groupe').addEventListener('input', (e) => { const n = Math.round(+e.target.value); raid.groupe = n >= 1 && n <= 30 ? n : null; garder(); });
$('#depart').addEventListener('input', (e) => { raid.depart = e.target.value; garder(); });
$('#choix').addEventListener('change', (e) => { raid = raids.find((r) => r.id === e.target.value); ouvert = null; dire(); direPartage(); dessiner(); });
$('#neuf').addEventListener('click', () => { raid = neuf(); garder(); dire(); direPartage(); dessiner(); $('#titre').focus(); });
let sur = null;
$('#supprimer').addEventListener('click', async (e) => {
  if (sur !== raid.id) { sur = raid.id; e.target.textContent = raid.partage ? 'Confirmer : raid et lien effacés' : 'Confirmer la suppression'; setTimeout(() => { sur = null; e.target.textContent = 'Supprimer'; }, 4000); return; }
  const parti = raid;
  if (parti.partage) { clearTimeout(minuteries.get(parti)); try { await arreter(parti.partage); } catch (x) { if (x.statut !== 404) { dire(`Suppression impossible, le partage n'a pas pu être effacé : ${x.message}`, true); return; } } }
  raids = raids.filter((r) => r !== parti); direPartage(); raid = raids.at(-1) || neuf(); sur = null; e.target.textContent = 'Supprimer'; garder(); dessiner();
});
$('#exporter').addEventListener('click', () => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(raid)], { type: 'application/json' }));
  a.download = `${(raid.titre || 'raid').replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
});
$('#importer').addEventListener('change', async (e) => {
  try { const r = verifier(JSON.parse(await e.target.files[0].text())); if (raids.some((x) => x.id === r.id)) r.id = nouvelId(); raids.push(r); raid = r; garder(); dire('Raid importé.'); dessiner(); } catch (x) { dire(x instanceof SyntaxError ? 'Ce fichier n\'est pas lisible.' : x.message, true); }
  e.target.value = '';
});
// Raid d'exemple : une copie à soi, à modifier ou supprimer. Déjà ouverte, on y revient sans l'écraser.
async function ouvrirExemple() {
  const r = await fetch('exemple.json'); if (!r.ok) throw new Error('L\'exemple n\'a pas pu être lu. Réessaie plus tard.');
  const x = verifier(await r.json()), vide = !raid.titre && !raid.options.length && !raid.depart && !raid.partage ? raid : null, la = raids.find((y) => y.id === x.id);
  if (vide) raids = raids.filter((y) => y !== vide);
  if (!la) raids.push(x);
  raid = la || x; ouvert = null; garder(); direPartage(); dessiner(); dire(la ? 'Ta copie de l\'exemple est ouverte.' : 'Exemple ouvert : une copie à toi, à modifier ou supprimer.');
}
$('#exemple').addEventListener('click', (e) => occupe(e.target, ouvrirExemple));
document.querySelectorAll('[name=src]').forEach((x) => x.addEventListener('change', () => { document.querySelectorAll('form[data-src]').forEach((f) => { f.hidden = f.dataset.src !== x.value; }); dire(); }));
$('form[data-src=topo]').addEventListener('submit', (e) => { e.preventDefault(); occupe(e.submitter, async () => {
  const n = numeroCamptocamp($('#lien').value);
  if (!n) throw new Error('Colle l\'adresse d\'un itinéraire camptocamp, par exemple https://www.camptocamp.org/routes/1621132');
  dire('Lecture du topo…'); const { option, avis } = await depuisCamptocamp(n, lireTopo); $('#lien').value = ''; await ajouter(option, avis);
}); });
$('#gpx').addEventListener('change', (e) => occupe(e.target, async () => { try { await recevoirGpx(e.target.files); } finally { e.target.value = ''; } }));
$('form[data-src=gpx]').addEventListener('submit', (e) => { e.preventDefault(); if (decoupe) occupe(e.submitter || $('#coupe button'), validerCoupe); });
$('#coupe').addEventListener('change', (e) => { if (e.target.id === 'cj') { decoupe.jours = Math.max(1, Math.min(15, +e.target.value || 1)); decoupe.choix = proposerNuits(decoupe.pts, decoupe.R, decoupe.jours); dessinerCoupe(); } });
$('form[data-src=main]').addEventListener('submit', (e) => { e.preventDefault(); const n = Math.max(1, Math.min(15, +$('#nj').value || 1));
  ouvert = `${raid.options.length}-0`; ajouter({ nom: $('#nom').value.trim() || `Option ${lettre(raid.options.length)}`, resume: '', source: { type: 'manuel' }, jours: Array.from({ length: n }, () => jourVide()) }); $('#nom').value = ''; });

$('#prep').addEventListener('input', (e) => { const k = e.target.dataset.pK; if (k) { raid.prep[k] = e.target.value; garder(); } });
// Valider ouvre la préparation. Un raid partagé est envoyé avant de quitter la page.
async function valider(o) {
  raid.valide = o.id; const r = raid;
  if (!garder(r)) return;
  if (r.partage) await Promise.race([envoyer(r), new Promise((ok) => setTimeout(ok, 5000))]);
  location.href = `dossier?raid=${r.id}`;
}

const cible = (el) => { const o = raid.options[el.closest('[data-o]').dataset.o], d = el.closest('[data-j]'); return { o, k: d ? +d.dataset.j : null, j: d && o.jours[d.dataset.j] }; };
$('#options').addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const { o, j } = cible(e.target), v = e.target.value;
  if (!j) o.nom = v;
  // Un autre refuge que celui du topo n'a plus la même position.
  else if (k === 'nuit') j.nuit = v.trim() ? (v === j.nuit?.nom ? j.nuit : { nom: v, lat: null, lon: null, alt: null, url: '', garde: null }) : null;
  else if (['up', 'dn', 'km', 'max'].includes(k)) j[k] = v === '' ? null : Number(v);
  else j[k] = v;
  // Repris à la main : ce champ n'est plus marqué IA.
  const x = j || o; if (x.ia?.includes(k)) { x.ia = x.ia.filter((c) => c !== k); e.target.closest('label').querySelector('.ia-m')?.remove(); }
  garder();
  e.target.closest('.option').querySelector('.bilan').textContent = bilan(o);
  if (k === 'titre') e.target.closest('.jour').querySelector('summary b').textContent = v || 'Sans titre';
  if (k === 'up') e.target.closest('.jour').querySelector('summary .n').textContent = valeur(j, 'up') != null ? `${nf(valeur(j, 'up'))} m D+` : '';
});
$('#options').addEventListener('toggle', (e) => { if (e.target.matches('.jour')) { const id = `${e.target.closest('[data-o]').dataset.o}-${e.target.dataset.j}`; if (e.target.open) ouvert = id; else if (ouvert === id) ouvert = null; } }, true);
$('#options').addEventListener('click', (e) => {
  const a = e.target.dataset.a; if (!a || a.startsWith('gpx')) return;
  const { o, j, k } = cible(e.target), i = raid.options.indexOf(o);
  if (a === 'calcul') return occupe(e.target, () => calculer(o));
  if (a === 'valider') return occupe(e.target, () => valider(o));
  if (a === 'devalider') raid.valide = null;
  if (a.startsWith('v-')) return actionVariante(e.target, a.slice(2), o, j, k);
  if (a === 'oter') { raid.options.splice(i, 1); if (raid.valide === o.id) raid.valide = null; }
  if (a === 'retirer') o.jours.splice(k, 1);
  if (a === 'apres') { o.jours.splice(k + 1, 0, jourVide()); ouvert = `${i}-${k + 1}`; }
  if (a === 'fusion') {
    const s = o.jours[k + 1], som = (x, y) => (x != null && y != null ? x + y : null), t = j.traces.length === 1 && s.traces.length === 1 ? [[...j.traces[0], ...s.traces[0]]] : [];
    o.jours.splice(k, 2, { ...j, titre: [j.titre, s.titre].filter(Boolean).join(' puis '), texte: [j.texte, s.texte].filter(Boolean).join('\n\n'), up: som(j.up, s.up), dn: som(j.dn, s.dn), km: som(j.km, s.km), max: j.max != null && s.max != null ? Math.max(j.max, s.max) : null,
      nuit: s.nuit, passages: [...j.passages, ...(j.nuit?.lat ? [j.nuit] : []), ...s.passages], topos: [...j.topos, ...s.topos], traces: t, origine: t.length ? j.origine : null, calc: null, variantes: [...j.variantes, ...s.variantes.map((v) => ({ ...v, repli: v.repli && !j.variantes.some((x) => x.repli) }))].slice(0, MAX_VARIANTES) });
  }
  garder(); dessiner();
});
// Une variante ajoutée garde le parcours prévu : seule la personne en change.
async function ajouterC2c(o, j, id) {
  if ([j, ...j.variantes].some((x) => numeroDe(x) === id)) throw new Error('Ce parcours est déjà dans ce jour.');
  if (j.variantes.length >= MAX_VARIANTES) throw new Error(`${MAX_VARIANTES} variantes au plus par jour.`);
  dire('Lecture du topo…'); j.variantes.push(depuisTopo(await lireTopo(id))); garder(); dessiner(); dire('Variante ajoutée.');
  await calculer(o);
}
async function actionVariante(el, a, o, j, k) {
  if (a === 'fermer') { recherche = null; return dessiner(); }
  if (a === 'lien') { const c = el.closest('.vars').querySelector('[data-lien-v]'), n = numeroCamptocamp(c.value); return occupe(el, async () => { if (!n) throw new Error('Colle l\'adresse d\'un itinéraire camptocamp.'); await ajouterC2c(o, j, n); }); }
  if (a === 'chercher') {
    const C = centres(o, k), R = { o: o.id, k, L: null, or: '', cot: 0 };
    if (!C.length) return dire('Pas de position pour ce jour : ajoute un GPX, ou un refuge venu d\'un topo.', true);
    recherche = R; dessiner();
    try {
      const L = await Promise.all(C.map(async (c) => { const r = await fetch(`/api/topo/camptocamp/autour/${c}`), x = await r.json().catch(() => ({})); if (!r.ok) throw new Error(x.erreur || `le relais répond ${r.status}`); return x; }));
      R.L = [...new Map(L.flat().sort((x, y) => y.d - x.d).map((x) => [x.id, x])).values()].sort((x, y) => x.d - y.d);
    } catch (x) { R.erreur = x.message; }
    if (recherche === R) dessiner();
    return;
  }
  const v = j.variantes.find((x) => x.id === el.closest('[data-v]').dataset.v);
  if (a === 'retirer') j.variantes = j.variantes.filter((x) => x !== v);
  if (a === 'defaut') echanger(j, v);
  if (a === 'repli') { const oui = !v.repli; j.variantes.forEach((x) => { x.repli = false; }); v.repli = oui; }
  if (['repli', 'garder'].includes(a)) v.ia = v.ia.filter((c) => c !== 'choix');
  garder(); dessiner();
}
$('#options').addEventListener('change', async (e) => {
  const { r: filtre, c2c } = e.target.dataset;
  if (filtre) { recherche[filtre] = filtre === 'cot' ? Number(e.target.value) : e.target.value; dessiner(); document.querySelector(`[data-r="${filtre}"]`)?.focus(); return; }
  if (c2c) {
    const { o, j } = cible(e.target), id = Number(c2c), y = e.target.closest('.pistes').scrollTop, coche = e.target.checked;
    e.target.disabled = true;
    try { if (coche) await ajouterC2c(o, j, id); else { j.variantes = j.variantes.filter((x) => numeroDe(x) !== id); garder(); dessiner(); } } catch (x) { dire(x.message, true); dessiner(); }
    const L = document.querySelector('.pistes'); if (L) { L.scrollTop = y; L.querySelector(`[data-c2c="${c2c}"]`)?.focus({ preventScroll: true }); }
    return;
  }
  if (!e.target.dataset.a?.startsWith('gpx') || !e.target.files.length) return;
  const quoi = e.target.dataset.a, { o, j: jour } = cible(e.target), f = e.target.files[0];
  const j = quoi === 'gpx' ? jour : quoi === 'gpx-v' ? jour.variantes.find((x) => x.id === e.target.closest('[data-v]').dataset.v) : { ...jourVide(f.name.replace(/\.gpx$/i, '')), id: nouvelId(), repli: false };
  try {
    const T = lireGpx(await f.text()).sort((a, b) => b.pts.length - a.pts.length);
    j.traces = T.map((t) => arrondir(t.pts)); j.origine = { nom: f.name }; j.calc = null; o.avis = [];
    if (quoi === 'gpx-n') { if (jour.variantes.length >= MAX_VARIANTES) throw new Error(`${MAX_VARIANTES} variantes au plus par jour.`); jour.variantes.push(verifier({ options: [{ jours: [{ variantes: [j] }] }] }).options[0].jours[0].variantes[0]); }
    const c = controleTrace(j.traces[0]); garder(); dessiner();
    if (c.ok) await calculer(o); else dire(`Trace ajoutée, mais sans calcul : ${c.motif}.`, true);
  } catch (x) { dire(`${f.name} : ${x.message}`, true); }
});
// Venu du rappel du soir : le jour à décider est déjà ouvert.
const jourDemande = new URLSearchParams(location.search).get('jour'), rang = raid.options.findIndex((o) => o.id === raid.valide);
if (/^\d{1,2}$/.test(jourDemande || '') && rang >= 0) ouvert = `${rang}-${+jourDemande}`;
dessiner();
if (ouvert) $('.jour[open]')?.scrollIntoView();
// Modifications restées sur l'appareil à la dernière visite.
raids.filter((r) => r.partage?.du).forEach(envoyer);
relever();
if (new URLSearchParams(location.search).has('ia')) dire('Ce lien privé est pour ton IA : colle-le dans une conversation avec elle.');
if (new URLSearchParams(location.search).has('exemple')) { history.replaceState(null, '', location.pathname); occupe($('#exemple'), ouvrirExemple); }
