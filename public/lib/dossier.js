// Transforme un raid saisi dans l'appli en données pour le moteur du dossier (voir outils/schema.md).
// Tout texte venu d'un topo ou d'un formulaire est échappé : le moteur accepte du HTML.
import { controleTrace } from './geo.js';
import { cadre } from './carte.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const lien = (u) => (/^https?:\/\//.test(u || '') ? esc(u) : '#');
const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
export const lettre = (k) => String.fromCharCode(65 + (k % 26));
// Nom court pour les tableaux et le fil d'Ariane, coupé entre deux mots.
const abrege = (t, n = 32) => { const s = String(t || '').trim(); return s.length <= n ? s : `${s.slice(0, n + 1).replace(/[\s:,(–-]+\S*$/, '')}…`; };
const COUL = ['--a', '--b', '--c', '--d'];
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

export const valeur = (j, k) => j[k] ?? j.calc?.[k] ?? null;
export const dateJour = (depart, k) => {
  if (!depart) return null;
  const d = new Date(`${depart}T12:00:00`);
  if (Number.isNaN(+d)) return null;
  d.setDate(d.getDate() + k);
  return d;
};
const jourFr = (d) => d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'long' });

export function totaux(o) {
  const v = (k) => o.jours.map((j) => valeur(j, k)).filter((x) => x != null), up = v('up'), max = v('max');
  return { jours: o.jours.length, up: up.length === o.jours.length ? up.reduce((a, b) => a + b, 0) : null, plusLong: up.length ? Math.max(...up) : null,
    haut: max.length ? Math.max(...max) : null, nuits: o.jours.slice(0, -1).map((j) => j.nuit?.nom).filter(Boolean) };
}

const BULLETINS = { FR: ['Météo-France, montagne', 'https://meteofrance.com/meteo-montagne'], CH: ['SLF, bulletin suisse', 'https://whiterisk.ch/fr/conditions'], IT: ['AINEVA, bulletins italiens', 'https://bollettini.aineva.it'] };
const bulletins = (pays) => (pays === 'FR' || pays === 'CH' ? [BULLETINS[pays]] : Object.values(BULLETINS));

// Marque posée sur tout ce que l'IA a écrit et que personne n'a repris.
const IA = '<span class="ia-m" title="Écrit par une IA, à vérifier">✦ IA</span>';
const NOMS_IA = { titre: 'titre', up: 'D+', dn: 'D−', km: 'distance', max: 'point haut', cot: 'cotation', nuit: 'nuit', passages: 'passages' };
const paragraphes = (t) => esc(t).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
// Les itinéraires camptocamp sont collectifs ; ailleurs, l'auteur est dans le nom de la source.
const licence = (o) => (o?.licence ? `${/camptocamp\.org\/routes/.test(o.url) ? 'Contributeurs camptocamp, ' : ''}<a href="${lien(o.licence.url)}" target="_blank" rel="noopener">${esc(o.licence.id)}</a>.` : '');

const origine = (x) => (x.origine?.url ? `<a href="${lien(x.origine.url)}" target="_blank" rel="noopener">${esc(x.origine.nom)}</a>. ${licence(x.origine)}` : `GPX : ${esc(x.origine?.nom || 'fichier ajouté')}.`);

function descriptif(j, o) {
  const m = (j.ia || []).filter((c) => NOMS_IA[c]).map((c) => NOMS_IA[c]), t = j.texte ? paragraphes(j.texte) + (o.source.type === 'camptocamp' && !j.ia?.includes('texte') ? `<p class="small">${licence(o.source)}</p>` : '') : '';
  return `${j.ia?.includes('texte') ? `<div class="ia">${IA}${t}</div>` : t}${m.length ? `<p class="small">${IA} Proposé par une IA, à vérifier : ${m.join(', ')}.</p>` : ''}`;
}

function jour(j, k, o, depart, img) {
  const d = dateJour(depart, k), fiable = j.traces.length && controleTrace(j.traces[0]), pas = j.calc?.ter?.pas || [], pins = [];
  const der = k === o.jours.length - 1, P = [...j.passages, ...(j.nuit?.lat && !der ? [j.nuit] : [])];
  P.forEach((p) => pins.push([p.lat, p.lon, esc(p.nom)]));
  pas.forEach((p) => pins.push([p.lat, p.lon, `P${p.n}`]));
  const R = j.variantes?.find((v) => v.repli && v.traces.length);
  const topo = [...j.topos.map((t) => [lien(t.url), esc(t.nom)])];
  if (o.source.url && !topo.some((t) => t[0] === lien(o.source.url))) topo.unshift([lien(o.source.url), 'Topo du raid']);
  return {
    id: `j${k + 1}`, n: `J${k + 1}`, date: d ? jourFr(d) : `jour ${k + 1}`, t: esc(j.titre), up: valeur(j, 'up'), dn: valeur(j, 'dn'), km: valeur(j, 'km'), max: valeur(j, 'max'), cot: j.cot ? esc(j.cot) : null,
    diff: [], desc: descriptif(j, o),
    night: !der && j.nuit?.nom ? `n${k}` : undefined, nuitIso: d ? d.toLocaleDateString('sv-SE') : undefined, bera: bulletins(j.calc?.pays).map((_, i) => i), topo,
    mb: P.filter((p) => p.alt).map((p) => [esc(p.nom), p.lat, p.lon, p.alt]),
    tracks: [...(R ? [{ pts: R.traces[0], c: '--b', dash: controleTrace(R.traces[0]).ok ? undefined : 1 }] : []), ...j.traces.map((pts, i) => ({ pts, c: '--a', dash: i || !fiable.ok ? 1 : undefined }))], pins,
    map: img, mapNote: `${img?.note || ''}${R ? ' En vert : le repli.' : ''}` || undefined, prof: j.calc?.prof || undefined, ter: j.calc?.ter || undefined,
    origin: (j.traces.length ? `<p>${origine(j)}</p>${fiable.ok ? '' : `<p>${esc(fiable.motif)} : ${j.calc ? 'pentes à vérifier sur la carte' : 'ni profil ni pentes'}.</p>`}${j.calc?.motif ? `<p>${esc(j.calc.motif)}.</p>` : ''}` : '<p>Aucune trace : ajoute un GPX pour avoir la carte précise, le profil et les pentes.</p>') + (R ? `<p>Repli : ${origine(R)}</p>` : ''),
  };
}

export const pointsDuJour = (j, der) => [...j.traces.flat(), ...j.passages.map((p) => [p.lat, p.lon]), ...(j.nuit?.lat && !der ? [[j.nuit.lat, j.nuit.lon]] : [])];

// Cadre de la carte du jour : le repli y est dessiné aussi.
export const pointsCarte = (j, der) => [...pointsDuJour(j, der), ...(j.variantes?.find((v) => v.repli && v.traces.length)?.traces[0] || [])];

// `cartes[option][jour]` et `cartes[option].ensemble` : fonds déjà assemblés par lib/carte.js.
export function versDossier(raid, cartes = []) {
  const raids = raid.options.map((o, k) => {
    const T = totaux(o), heb = {}, C = cartes[k] || {}, pays = [...new Set(o.jours.map((j) => j.calc?.pays).filter(Boolean))];
    o.jours.slice(0, -1).forEach((j, i) => { if (j.nuit?.nom) heb[`n${i}`] = { n: esc(j.nuit.nom), t: j.nuit.garde == null ? undefined : j.nuit.garde ? 'g' : 'a', i: j.nuit.alt ? `${nf(j.nuit.alt)} m.` : '', tel: [], web: j.nuit.url ? [['Fiche', lien(j.nuit.url)]] : [], todo: 'Gardiennage et places à vérifier' }; });
    const m = [pluriel(T.jours, 'jour'), T.up != null && `${nf(T.up)} m D+`, T.haut && `point haut ${nf(T.haut)} m`].filter(Boolean).join(' · ');
    const nom = esc(o.nom), res = o.ia?.includes('resume') ? `<span class="ia">${IA} ${esc(o.resume)}</span>` : `${o.ia?.includes('nom') ? `${IA} ` : ''}${esc(o.resume)}`, pts = o.jours.flatMap((j, i) => pointsDuJour(j, i === o.jours.length - 1));
    const fond = C.ensemble || (pts.length ? cadre(pts) : null);
    return {
      id: `o${k + 1}`, k: lettre(k), c: COUL[k % 4], tab: esc(abrege(o.nom)) || `Option ${lettre(k)}`, t: nom, m: T.haut ? `Point haut ${nf(T.haut)} m` : '', p: res, title: nom, sub: m, lede: res, glacier: o.glacier, pays: pays.filter((p) => p !== 'XX'),
      totals: [[String(T.jours), 'jours'], ...(T.up != null ? [[`${nf(T.up)} m`, 'D+']] : []), ...(T.haut ? [[`${nf(T.haut)} m`, 'point haut']] : [])],
      ov: fond ? { ...fond, tracks: o.jours.flatMap((j, i) => j.traces.slice(0, 1).map((t) => ({ pts: t, c: COUL[i % 4], dash: controleTrace(t).ok ? undefined : 1 }))), pins: o.jours.slice(0, -1).flatMap((j) => (j.nuit?.lat ? [[j.nuit.lat, j.nuit.lon, esc(j.nuit.nom)]] : [])) } : undefined,
      bul: Object.values(BULLETINS), heb, days: o.jours.map((j, i) => { const x = jour(j, i, o, raid.depart, C[i]); x.bera = bulletins(j.calc?.pays).map((b) => Object.values(BULLETINS).indexOf(b)); return x; }),
      src: o.source.type === 'camptocamp' ? `Topo : <a href="${lien(o.source.url)}" target="_blank" rel="noopener">camptocamp</a>. ${licence(o.source)}` : o.source.type === 'gpx' ? 'Étapes tirées d\'un GPX.' : o.source.type === 'ia' ? `Étapes écrites par une IA, à vérifier.${o.source.url ? ` Source : <a href="${lien(o.source.url)}" target="_blank" rel="noopener">topo</a>.` : ''}` : 'Étapes saisies à la main.',
    };
  });
  const fin = raid.options.length ? Math.max(...raid.options.map((o) => o.jours.length)) - 1 : 0, d = dateJour(raid.depart, 0), f = dateJour(raid.depart, fin);
  const sub = d ? (fin ? `Du ${jourFr(d)} au ${jourFr(f)}` : jourFr(d)) : 'Dates à fixer';
  const pente = (r) => { const v = r.days.map((x) => x.ter?.max).filter((x) => x != null); return v.length === r.days.length ? `${Math.max(...v)}°` : v.length ? `≥ ${Math.max(...v)}° (${v.length} j sur ${r.days.length})` : 'non calculée'; };
  return {
    id: `raid-${raid.id}`, title: esc(raid.titre || 'Raid à ski'), sub, totals: [[String(raids.length), raids.length > 1 ? 'options' : 'option']], raids, coll: [],
    // Le moteur ne pose pas lui-même la marque « ✦ IA » : elle est mise ici, champ par champ, sur ce que l'IA a écrit.
    sansIA: true, avecIA: raid.options.some((o) => o.ia?.length || o.jours.some((j) => j.ia?.length)), humain: ['lede', 'p', 'notes', 'key', 'diff', 'aval', 'rep', 'logi', 'ana', 'att', 'lg'],
    cmp: { h: ['Option', 'Jours', 'D+', 'Plus grosse journée', 'Point haut', 'Pente la plus forte', 'Nuits'], rows: raid.options.map((o, k) => { const T = totaux(o), n = (v) => (v == null ? '–' : `${nf(v)} m`); return [`<b>${lettre(k)}</b> ${esc(o.nom)}`, String(T.jours), n(T.up), n(T.plusLong), n(T.haut), pente(raids[k]), esc(T.nuits.join(', ')) || '–']; }) },
    mat: [
      ['Sécurité', [['DVA, pelle, sonde', '', 'k'], ['Téléphone chargé et batterie', '', 'k'], ['Couverture de survie', ''], ['Frontale', '', 'k']]],
      ['Glacier', [['Baudrier, broche, matériel de mouflage', '', 'g'], ['Crampons, piolet', '', 'g']]],
      ['Ski', [['Peaux et couteaux', '', 'k'], ['Casque', ''], ['Réparation : lien, colle, vis', '']]],
      ['Nuit', [['Drap de sac', ''], ['Carte d\'adhérent', '', 'k'], ['Espèces', '']]],
    ],
    src: '<p>Relief : IGN, swisstopo, Open-Meteo. Refuges : <a href="https://www.refuges.info" target="_blank" rel="noopener">refuges.info</a> (CC BY-SA) et camptocamp.</p><details class="methode"><summary>Méthode de calcul</summary><ol><li>Un point tous les 25 m sur la trace. Les D+ ne comptent que les variations de 10 m et plus.</li><li>Pente du terrain sur une maille de 20 m, moyenne de 3 points. Passage retenu : 35° et plus, ou 30° et plus sur 150 m.</li><li>Pas de pente si la trace est trop grossière, dessinée sur une grille, ou hors de France et de Suisse. Toujours comparer à la carte officielle des pentes.</li></ol></details>',
  };
}
