// Plusieurs parcours pour un même jour : celui prévu (le jour lui-même), un repli, des variantes.
// Rien n'est conseillé : l'appli range des faits côte à côte, la personne choisit.
import { controleTrace } from './geo.js';
import { esc, valeur } from './dossier.js';
import { joindre } from './topo.js';
import { nouvelId, ORIENTATIONS } from './stock.js';

const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const OF = { SW: 'SO', W: 'O', NW: 'NO' }, lire = (L) => L.map((o) => OF[o] || o).join(', ');
export const adresseC2c = (id) => `https://www.camptocamp.org/routes/${id}`;
export const fiable = (x) => x.traces.length > 0 && controleTrace(x.traces[0]).ok;

// Trace à emporter : précise, ou approchée et annoncée comme telle.
export const approchee = (x) => x.traces.length > 0 && !!controleTrace(x.traces[0]).approche;
export const emportable = (x) => fiable(x) || approchee(x);

export function depuisTopo(t) {
  const url = adresseC2c(t.id);
  return { id: nouvelId(), repli: false, titre: t.titre || 'Itinéraire', texte: '', up: t.up, dn: t.dn, km: null, max: t.altMax, cot: t.cot, passages: [], topos: [{ url, nom: t.titre || 'Itinéraire' }], or: t.or || [],
    traces: joindre(t.traces), origine: t.traces.length ? { url, nom: t.titre, licence: t.licence } : null, calc: null, ia: [] };
}

const CHAMPS = ['titre', 'texte', 'up', 'dn', 'km', 'max', 'cot', 'passages', 'topos', 'traces', 'origine', 'calc', 'or', 'ia'];
// La variante devient le parcours prévu, l'ancien prend sa place dans la liste. La nuit ne change pas.
export function echanger(j, v) {
  const nuitIA = j.ia.includes('nuit');
  for (const c of CHAMPS) [j[c], v[c]] = [v[c], j[c]];
  j.ia = [...j.ia.filter((c) => !['choix', 'nuit'].includes(c)), ...(nuitIA ? ['nuit'] : [])]; v.ia = v.ia.filter((c) => c !== 'nuit');
}

// « Versant NE », « canale SE », « face nord » : le titre contredit parfois la fiche, on garde les deux.
const MOT = { n: 'N', nord: 'N', ne: 'NE', 'nord-est': 'NE', e: 'E', est: 'E', se: 'SE', 'sud-est': 'SE', 'sud-ouest': 'SW', s: 'S', sud: 'S', so: 'SW', sw: 'SW', o: 'W', w: 'W', ouest: 'W', no: 'NW', nw: 'NW', 'nord-ouest': 'NW', ovest: 'W', 'nord-ovest': 'NW', 'sud-ovest': 'SW' };
const duTitre = (t) => [...(t || '').matchAll(/(?:versants?|versante|faces?|parete|canal[ei]?|canalone|canalino|couloir|combe|pente)\s+(nord-ouest|nord-ovest|nord-est|sud-ouest|sud-ovest|sud-est|nord|sud|ouest|ovest|est|[ns][eow]?|[eow])(?![\p{L}\d'’])/giu)].filter((m) => m[1].length > 1 || m[1] !== m[1].toLowerCase()).map((m) => MOT[m[1].toLowerCase()]);
// Orientations de la fiche camptocamp, du titre et des passages raides de la trace.
export const orientations = (x) => ORIENTATIONS.filter((o) => x.or?.includes(o) || duTitre(x.titre).includes(o) || x.calc?.ter?.pas?.some((p) => p.or === o));

// Où chercher : le refuge ou le départ du matin, et l'arrivée du soir s'ils sont éloignés.
export function centres(o, k) {
  const pos = (p) => (p?.lat != null ? [p.lat, p.lon] : null), j = o.jours[k], t = j.traces[0], der = k === o.jours.length - 1;
  const C = [pos(o.jours[k - 1]?.nuit) || t?.[0], der ? t?.at(-1) : pos(j.nuit) || t?.at(-1), pos(j.passages[0])].filter(Boolean).map((p) => p.map((v) => v.toFixed(2)).join(','));
  return [...new Set(C)].slice(0, 2);
}

// Met le bulletin en face d'un parcours : niveau au point haut, orientations en commun. Jamais « c'est bon ».
export function face(x, b) {
  if (!b) return '–';
  const max = valeur(x, 'max'), n = b.seuil && b.haut !== b.bas ? (max == null ? null : max > b.seuil ? b.haut : b.bas) : b.n, O = orientations(x), com = O.filter((o) => b.or.includes(o));
  const l = [n == null ? `Danger ${b.haut} au-dessus de ${nf(b.seuil)} m, ${b.bas} en dessous` : `Danger ${n}${max != null && b.seuil ? ` au point haut` : ''}`];
  if (!b.or.length) l.push('orientations non précisées par le bulletin');
  else if (b.or.length === 8) l.push('toutes orientations citées');
  else if (!O.length) l.push(`bulletin : ${lire(b.or)} ; orientation du parcours inconnue`);
  else l.push(com.length ? `<b>${lire(com)}</b> cité${com.length > 1 ? 's' : ''} par le bulletin` : `parcours : ${lire(O)} ; bulletin : ${lire(b.or)}`);
  return `${l[0]}<br>${l[1]}`;
}

export const parcoursDuJour = (j) => [{ x: j, role: 'Prévu', id: null }, ...j.variantes.filter((v) => v.repli).map((v) => ({ x: v, role: 'Repli', id: v.id })), ...j.variantes.filter((v) => !v.repli).map((v) => ({ x: v, role: 'Variante', id: v.id }))];

// Tableau d'un jour. `b` : bulletin de la zone, s'il est connu. `dl` : boutons GPX actifs (option validée seulement).
export function tableau(j, k, { b, dl = false } = {}) {
  const m = (v) => (v == null ? '–' : `${nf(v)} m`), t = j.variantes.find((v) => v.repli)?.traces.length;
  const L = parcoursDuJour(j).map(({ x, role, id }) => {
    const u = x.origine?.url || x.topos[0]?.url, nom = esc(x.titre || `J${k + 1}`), pente = x.calc?.ter?.max;
    return [`<b>${role}</b>${x.ia.includes('choix') ? ' <span class="ia-m" title="Proposé par une IA, à vérifier">✦ IA</span>' : ''}<br>${/^https?:\/\//.test(u || '') ? `<a href="${esc(u)}" target="_blank" rel="noopener">${nom}</a>` : nom}`, m(valeur(x, 'up')), m(valeur(x, 'max')), esc(x.cot || '–'), lire(orientations(x)) || '–', pente == null ? '–' : `${pente}°`,
      ...(b ? [face(x, b)] : []), ...(dl ? [emportable(x) ? `<button type="button" class="dl" data-dl="gpx-${k}${id ? `-${id}` : ''}">GPX${approchee(x) ? ' approché' : ''}</button>` : 'pas de trace précise'] : [])];
  });
  const H = ['Parcours', 'D+', 'Point haut', 'Cotation', 'Orientation', 'Pente max', ...(b ? ['Bulletin'] : []), ...(dl ? ['Trace'] : [])];
  return `<div class="scroll"><table class="stack"><thead><tr>${H.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${L.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
<p class="small">${t ? 'Repli en vert sur la carte du jour. ' : ''}Orientation : fiche et titre camptocamp, passages raides de la trace. Elle peut être incomplète ou fausse : à vérifier sur la carte.${b ? ' Un versant que le bulletin ne cite pas n\'est pas sûr pour autant.' : ''}</p>`;
}
