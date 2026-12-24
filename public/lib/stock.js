// Les raids restent sur l'appareil (localStorage). Export et import en fichier JSON.
const CLE = 'preparation-raid';
export const nouvelId = () => Math.random().toString(36).slice(2, 9);
export function lireRaids() {
  try { const r = JSON.parse(localStorage.getItem(CLE)); return Array.isArray(r) ? r.flatMap((x) => { try { return [{ ...verifier(x), ...partage(x) }]; } catch { return []; } }) : []; } catch { return []; }
}
// Le lien de partage et sa clé ne sortent jamais avec le raid : ni dans l'export, ni dans la copie envoyée au serveur.
const HEX = /^[0-9a-f]{32}$/;
const partage = ({ partage: p }) => (HEX.test(p?.id) && HEX.test(p?.cle) ? { partage: { id: p.id, cle: p.cle, du: !!p.du, v: num(p.v), base: p.base && typeof p.base === 'object' ? p.base : {}, ...(HEX.test(p.ia) ? { ia: p.ia } : {}) } } : {});
export const ecrireRaids = (raids) => localStorage.setItem(CLE, JSON.stringify(raids));

const txt = (v, n = 20000) => (typeof v === 'string' ? v.slice(0, n) : '');
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const point = (p) => ({ nom: txt(p?.nom, 200), lat: num(p?.lat), lon: num(p?.lon), alt: num(p?.alt) });
const trace = (t) => (Array.isArray(t) ? t.filter((p) => Array.isArray(p) && num(p[0]) != null && num(p[1]) != null).map((p) => [p[0], p[1]]) : []);
const lic = (l) => (l ? { id: txt(l.id, 60), url: txt(l.url, 300) } : null);
// Champs écrits par une IA et pas encore repris à la main : ils portent la marque « ✦ IA ».
const IA_JOUR = ['titre', 'texte', 'up', 'dn', 'km', 'max', 'cot', 'nuit', 'passages'], marques = (l, permis) => (Array.isArray(l) ? permis.filter((k) => l.includes(k)) : []);
const calc = (c) => (c && Array.isArray(c.prof) ? { up: num(c.up), dn: num(c.dn), km: num(c.km), max: num(c.max), pays: txt(c.pays, 2), motif: txt(c.motif, 200) || null,
  prof: c.prof.filter(Array.isArray).map((p) => p.map(Number)),
  ter: c.ter && Array.isArray(c.ter.pas) ? { max: num(c.ter.max), p30: num(c.ter.p30), src: txt(c.ter.src, 400).replace(/[<>]/g, ''), pas: c.ter.pas.map((p) => ({ ...Object.fromEntries(['n', 'km0', 'km1', 'z0', 'z1', 'max', 'zone', 'long', 'lat', 'lon'].map((k) => [k, num(p[k])])), or: /^[NESW]{1,2}$/.test(p.or) ? p.or : 'N', niv: ['info', 'warn', 'hot'].includes(p.niv) ? p.niv : 'info' })) } : null } : null);

// Logistique de l'option validée, écrite par la personne.
export const PREP = ['rdv', 'trajet', 'repas', 'paiement', 'materiel', 'notes', 'liens'];
const prep = (p) => Object.fromEntries(PREP.map((k) => [k, txt(p?.[k], 3000)]));

export const jourVide = (titre = '') => ({ titre, texte: '', up: null, dn: null, km: null, max: null, cot: null, nuit: null, passages: [], topos: [], traces: [], origine: null, calc: null, ia: [], or: [], variantes: [] });

export const ORIENTATIONS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], MAX_VARIANTES = 20;
// Ce qu'un jour et une variante ont en commun : un parcours.
const parcours = (j) => ({ titre: txt(j.titre, 300), texte: txt(j.texte), up: num(j.up), dn: num(j.dn), km: num(j.km), max: num(j.max), cot: txt(j.cot, 40) || null,
  passages: (j.passages || []).map(point).filter((p) => p.lat != null && p.lon != null), topos: (j.topos || []).map((t) => ({ url: txt(t.url, 300), nom: txt(t.nom, 300) })),
  traces: (j.traces || []).map(trace).filter((t) => t.length > 1), origine: j.origine ? { url: txt(j.origine.url, 300), nom: txt(j.origine.nom, 300), licence: lic(j.origine.licence) } : null, calc: calc(j.calc), or: marques(j.or, ORIENTATIONS) });
// Un seul repli par jour. « choix » : variante proposée par une IA, pas encore gardée par une personne.
const variantes = (L) => { let repli = false; return distincts((Array.isArray(L) ? L : []).slice(0, MAX_VARIANTES).map((v) => { const r = !!v.repli && !repli; repli ||= r; return { id: numero(v.id), repli: r, ...parcours(v), ia: marques(v.ia, [...IA_JOUR, 'choix']) }; })); };

const numero = (v) => (typeof v === 'string' && /^[a-z0-9]{3,20}$/.test(v) ? v : nouvelId());
// Chaque option garde son numéro quand l'ordre change : les places saisies y sont rattachées.
const distincts = (L) => { const vus = new Set(); for (const o of L) { if (vus.has(o.id)) o.id = nouvelId(); vus.add(o.id); } return L; };

// Remet un raid importé dans la forme attendue : un fichier reçu d'un autre n'est jamais pris tel quel.
export function verifier(r) {
  if (!r || !Array.isArray(r.options)) throw new Error('Ce fichier n\'est pas un raid exporté par l\'appli.');
  const R = { id: numero(r.id), titre: txt(r.titre, 200), depart: /^\d{4}-\d\d-\d\d$/.test(r.depart) ? r.depart : '', groupe: num(r.groupe) >= 1 && num(r.groupe) <= 30 ? Math.round(r.groupe) : null,
    options: distincts(r.options.map((o) => ({ id: numero(o.id), nom: txt(o.nom, 300), resume: txt(o.resume), glacier: !!o.glacier, ia: marques(o.ia, ['nom', 'resume']),
      source: { type: ['camptocamp', 'gpx', 'manuel', 'ia'].includes(o.source?.type) ? o.source.type : 'manuel', url: txt(o.source?.url, 300), licence: lic(o.source?.licence) },
      jours: (Array.isArray(o.jours) ? o.jours : []).map((j) => ({ ...jourVide(), ...parcours(j), variantes: variantes(j.variantes),
        nuit: j.nuit?.nom ? { ...point(j.nuit), url: txt(j.nuit.url, 300), garde: typeof j.nuit.garde === 'boolean' ? j.nuit.garde : null } : null, ia: marques(j.ia, IA_JOUR) })) }))) };
  return { ...R, valide: R.options.some((o) => o.id === r.valide && o.jours.length) ? r.valide : null, prep: prep(r.prep) };
}
