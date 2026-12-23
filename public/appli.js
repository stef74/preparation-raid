import { numeroCamptocamp, depuisCamptocamp } from './lib/topo.js';
import { lireGpx, couperAuxNuits } from './lib/gpx.js';
import { proposerNuits, couperAuxIndices } from './lib/coupe.js';
import { refugesProches } from './lib/refuges.js';
import { calculerProfil } from './lib/profil.js';
import { controleTrace, cumul } from './lib/geo.js';
import { esc, lettre, totaux, valeur } from './lib/dossier.js';
import { partager, renvoyer, arreter, adresse } from './lib/partage.js';
import { lireRaids, ecrireRaids, verifier, nouvelId, jourVide } from './lib/stock.js';

const $ = (s) => document.querySelector(s), COUL = ['--a', '--b', '--c', '--d'];
const nf = (n) => Math.round(n).toLocaleString('fr-FR');
let raids = lireRaids(), ouvert = null;
const neuf = () => { const r = { id: nouvelId(), titre: '', depart: '', options: [] }; raids.push(r); return r; };
let raid = raids.find((r) => r.id === new URLSearchParams(location.search).get('raid')) || raids.at(-1) || neuf();

const dire = (t = '', erreur = false) => { $('#etat').textContent = t; $('#etat').classList.toggle('erreur', erreur); };
const garder = (r = raid) => { if (r.partage) { r.partage.du = true; envoyerBientot(r); } try { ecrireRaids(raids); return true; } catch { dire('Plus de place sur cet appareil : exporte puis supprime un ancien raid.', true); return false; } };

/* ---------- affichage ---------- */
const chiffre = (l, j, k, u) => { const c = j.calc?.[k]; return `<label class="ch">${l}<input type="number" min="0" step="any" data-k="${k}" value="${j[k] ?? ''}" placeholder="${c != null ? `${k === 'km' ? c : Math.round(c)} (trace)` : u}"></label>`; };
const etatTrace = (j) => {
  if (!j.traces.length) return 'Aucune trace.';
  const c = controleTrace(j.traces[0]);
  if (!c.ok) return `Trace non utilisée pour le calcul : ${c.motif}.`;
  return j.calc ? (j.calc.ter ? `Pente la plus forte sous la trace : ${j.calc.ter.max}°.` : `Profil calculé${j.calc.motif ? `, ${j.calc.motif}` : ''}.`) : 'Trace prête, profil à calculer.';
};
const jourHtml = (j, k, n, i) => `<details class="jour" data-j="${k}"${ouvert === `${i}-${k}` ? ' open' : ''}><summary><span>J${k + 1}</span><b>${esc(j.titre) || 'Sans titre'}</b><span class="n">${valeur(j, 'up') != null ? `${nf(valeur(j, 'up'))} m D+` : ''}</span></summary><div class="corps">
<div class="ligne"><label class="ch large">Étape<input data-k="titre" maxlength="300" value="${esc(j.titre)}" placeholder="Départ, col, refuge"></label>${k < n - 1 ? `<label class="ch large">Nuit<input data-k="nuit" maxlength="200" value="${esc(j.nuit?.nom)}" placeholder="Refuge"></label>` : ''}</div>
<div class="ligne">${chiffre('D+ (m)', j, 'up', 'm')}${chiffre('D− (m)', j, 'dn', 'm')}${chiffre('Distance (km)', j, 'km', 'km')}${chiffre('Point haut (m)', j, 'max', 'm')}<label class="ch">Cotation<input data-k="cot" maxlength="40" value="${esc(j.cot)}" placeholder="2.3 E1"></label></div>
<label class="ch">Description<textarea data-k="texte" maxlength="20000">${esc(j.texte)}</textarea></label>
<p class="small" style="margin:0">${esc(etatTrace(j))}</p>
<div class="ligne"><label class="bt s">${j.traces.length ? 'Remplacer le GPX' : 'Ajouter le GPX du jour'}<input type="file" data-a="gpx" accept=".gpx,application/gpx+xml"></label>${k < n - 1 ? '<button class="s" data-a="fusion">Fusionner avec le jour suivant</button>' : ''}<button class="s" data-a="apres">Insérer un jour après</button>${n > 1 ? '<button class="s" data-a="retirer">Retirer ce jour</button>' : ''}</div></div></details>`;
const aCalculer = (o) => o.jours.filter((j) => j.traces.length && !j.calc && controleTrace(j.traces[0]).ok).length;
const bilan = (o) => { const T = totaux(o); return [`${T.jours} jour${T.jours > 1 ? 's' : ''}`, T.up != null && `${nf(T.up)} m D+`, T.haut && `point haut ${nf(T.haut)} m`].filter(Boolean).join(' · '); };
function dessiner() {
  $('#choix').innerHTML = raids.map((r) => `<option value="${r.id}"${r === raid ? ' selected' : ''}>${esc(r.titre) || 'Raid sans titre'}</option>`).join('');
  $('#titre').value = raid.titre; $('#depart').value = raid.depart; $('#groupe').value = raid.groupe || ''; $('#voir').href = `dossier?raid=${raid.id}`; $('#voir').hidden = !raid.options.length;
  dessinerPartage();
  $('#options').innerHTML = raid.options.map((o, i) => `<section class="card option" data-o="${i}" style="--oc:var(${COUL[i % 4]})"><header><span class="lt" aria-hidden="true">${lettre(i)}</span><label class="ch large">Option ${lettre(i)}<input data-k="nom" maxlength="300" value="${esc(o.nom)}"></label><button class="s" data-a="oter">Retirer l'option</button></header>
<p class="bilan">${bilan(o)}</p>${o.avis?.length ? `<ul class="avis">${o.avis.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}${o.jours.map((j, k) => jourHtml(j, k, o.jours.length, i)).join('')}${aCalculer(o) ? `<p><button data-a="calcul">Calculer profils et pentes (${aCalculer(o)} j)</button></p>` : ''}</section>`).join('');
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
  try { await renvoyer(r); dit(r.partage?.du ? 'Modifications à envoyer…' : 'À jour pour tous.'); } catch (e) {
    if (r.partage) r.partage.du = true;
    dit(e.statut === 404 ? 'Ce partage a été effacé. Arrête-le puis partage à nouveau.' : `Modifications pas encore envoyées : ${e.message}`, true);
  }
  envois.delete(r);
  try { ecrireRaids(raids); } catch { /* déjà signalé par garder() */ }
}
function dessinerPartage() {
  const p = raid.partage; $('#partage').hidden = !raid.options.length;
  $('#partage-corps').innerHTML = p ? `<p>Tous ceux qui ont ce lien voient le raid et peuvent modifier les places des refuges, sans compte.</p><div class="ligne"><label class="ch large">Lien<input readonly id="lien-partage" value="${esc(adresse(p.id))}"></label><button data-p="copier">Copier le lien</button><button class="s" data-p="arreter">Arrêter le partage</button></div>`
    : '<p>Crée un lien : ceux qui l\'ont voient le raid et peuvent modifier les places des refuges, sans compte. Le raid est alors enregistré en ligne, et effacé trois mois après le départ ou la dernière modification.</p><button data-p="partager">Créer le lien</button>';
}
let surArret = false;
$('#partage-corps').addEventListener('click', async (e) => {
  const a = e.target.dataset.p, r = raid; if (!a) return;
  if (a === 'copier') { const c = $('#lien-partage'); try { await navigator.clipboard.writeText(c.value); direPartage('Lien copié.'); } catch { c.select(); direPartage('Copie refusée : copie le lien sélectionné.'); } return; }
  if (a === 'arreter' && !surArret) { surArret = true; e.target.textContent = 'Confirmer : effacer le lien et les places'; setTimeout(() => { surArret = false; if (e.target.isConnected) e.target.textContent = 'Arrêter le partage'; }, 4000); return; }
  e.target.disabled = true; surArret = false;
  try {
    if (a === 'partager') { direPartage('Création du lien…'); const { id, cle } = await partager(r); r.partage = { id, cle, du: false }; ecrireRaids(raids); if (r === raid) direPartage('Lien créé.'); }
    else { try { await arreter(r.partage); } catch (x) { if (x.statut !== 404) throw x; } clearTimeout(minuteries.get(r)); delete r.partage; ecrireRaids(raids); if (r === raid) direPartage('Partage arrêté.'); }
    if (r === raid) dessinerPartage();
  } catch (x) { if (r === raid) direPartage(x.message, true); e.target.disabled = false; }
});

/* ---------- options ---------- */
async function calculer(o) {
  const r = raids.find((x) => x.options.includes(o)), L = o.jours.filter((j) => j.traces.length && !j.calc && controleTrace(j.traces[0]).ok), rates = [];
  for (const [n, j] of L.entries()) {
    dire(`Profil et pentes : jour ${n + 1} sur ${L.length}…`);
    const t = j.traces[0];
    try { const c = await calculerProfil(t); if (j.traces[0] === t) j.calc = c; } catch (e) { rates.push(e.message); }
    garder(r); dessiner();
  }
  dire(rates.length ? `Calcul impossible pour ${rates.length} jour${rates.length > 1 ? 's' : ''} : ${rates[0]}. Relance le calcul plus tard.` : L.length ? 'Profils et pentes calculés.' : '', !!rates.length);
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

const cible = (el) => { const o = raid.options[el.closest('[data-o]').dataset.o], d = el.closest('[data-j]'); return { o, k: d ? +d.dataset.j : null, j: d && o.jours[d.dataset.j] }; };
$('#options').addEventListener('input', (e) => {
  const k = e.target.dataset.k; if (!k) return;
  const { o, j } = cible(e.target), v = e.target.value;
  if (!j) o.nom = v;
  // Un autre refuge que celui du topo n'a plus la même position.
  else if (k === 'nuit') j.nuit = v.trim() ? (v === j.nuit?.nom ? j.nuit : { nom: v, lat: null, lon: null, alt: null, url: '', garde: null }) : null;
  else if (['up', 'dn', 'km', 'max'].includes(k)) j[k] = v === '' ? null : Number(v);
  else j[k] = v;
  garder();
  e.target.closest('.option').querySelector('.bilan').textContent = bilan(o);
  if (k === 'titre') e.target.closest('.jour').querySelector('summary b').textContent = v || 'Sans titre';
  if (k === 'up') e.target.closest('.jour').querySelector('summary .n').textContent = valeur(j, 'up') != null ? `${nf(valeur(j, 'up'))} m D+` : '';
});
$('#options').addEventListener('toggle', (e) => { if (e.target.matches('.jour')) { const id = `${e.target.closest('[data-o]').dataset.o}-${e.target.dataset.j}`; if (e.target.open) ouvert = id; else if (ouvert === id) ouvert = null; } }, true);
$('#options').addEventListener('click', (e) => {
  const a = e.target.dataset.a; if (!a || a === 'gpx') return;
  const { o, j, k } = cible(e.target), i = raid.options.indexOf(o);
  if (a === 'calcul') return occupe(e.target, () => calculer(o));
  if (a === 'oter') raid.options.splice(i, 1);
  if (a === 'retirer') o.jours.splice(k, 1);
  if (a === 'apres') { o.jours.splice(k + 1, 0, jourVide()); ouvert = `${i}-${k + 1}`; }
  if (a === 'fusion') {
    const s = o.jours[k + 1], som = (x, y) => (x != null && y != null ? x + y : null), t = j.traces.length === 1 && s.traces.length === 1 ? [[...j.traces[0], ...s.traces[0]]] : [];
    o.jours.splice(k, 2, { ...j, titre: [j.titre, s.titre].filter(Boolean).join(' puis '), texte: [j.texte, s.texte].filter(Boolean).join('\n\n'), up: som(j.up, s.up), dn: som(j.dn, s.dn), km: som(j.km, s.km), max: j.max != null && s.max != null ? Math.max(j.max, s.max) : null,
      nuit: s.nuit, passages: [...j.passages, ...(j.nuit?.lat ? [j.nuit] : []), ...s.passages], topos: [...j.topos, ...s.topos], traces: t, origine: t.length ? j.origine : null, calc: null });
  }
  garder(); dessiner();
});
$('#options').addEventListener('change', async (e) => {
  if (e.target.dataset.a !== 'gpx' || !e.target.files.length) return;
  const { o, j } = cible(e.target), f = e.target.files[0];
  try {
    const T = lireGpx(await f.text()).sort((a, b) => b.pts.length - a.pts.length);
    j.traces = T.map((t) => arrondir(t.pts)); j.origine = { nom: f.name }; j.calc = null; o.avis = [];
    const c = controleTrace(j.traces[0]); garder(); dessiner();
    if (c.ok) await calculer(o); else dire(`Trace ajoutée, mais sans calcul : ${c.motif}.`, true);
  } catch (x) { dire(`${f.name} : ${x.message}`, true); }
});
dessiner();
// Modifications restées sur l'appareil à la dernière visite.
raids.filter((r) => r.partage?.du).forEach(envoyer);
