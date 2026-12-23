// Découpe le texte d'un topo de raid en journées, avec des règles fixes (aucune IA).
import { couperAuxPoints } from './coupe.js';
import { dist } from './geo.js';

const MOTS = 'jours?|journée|j|days?|giorno|tag|étape|etape|tappa|etappe|stage';
const ENTETE = new RegExp(`^[\\s#*_>|\\-–•]*(?:L#\\s*\\|?\\s*)?(?:${MOTS})\\s*[°#]?\\s*(\\d{1,2})(?!\\d)(?!\\s*(?:jours?|h|m)\\b)[\\s*_#]*[:.)\\-–—|]*\\s*(.*)$`, 'i');
// « Premier jour », « Deuxième étape », « Secondo giorno », « 2e jour »
const RANGS = [['premier', 'première', 'primo', 'prima', '1er', '1re', 'erster'], ['deuxième', 'second', 'seconde', 'secondo', 'seconda', 'zweiter'], ['troisième', 'terzo', 'terza', 'dritter'], ['quatrième', 'quarto', 'quarta', 'vierter'],
  ['cinquième', 'quinto', 'quinta', 'fünfter'], ['sixième', 'sesto', 'sesta', 'sechster'], ['septième', 'settimo', 'settima', 'siebter'], ['huitième', 'ottavo', 'ottava', 'achter'], ['neuvième', 'nono'], ['dixième', 'decimo']];
const RANG = new RegExp(`^[\\s#*_>|\\-–•]*(${RANGS.flat().join('|')}|\\d{1,2}(?:[eè]me|e|°))\\s+(?:${MOTS})(?![\\p{L}\\d])[\\s*_#]*[:.)\\-–—|]*\\s*(.*)$`, 'iu');
// [[routes/123|Jour 1]] ou [Jour 1](/routes/123) : le lien passe derrière le texte, il reste lisible par liens().
const sansLien = (s) => s.replace(/\[\[(routes\/\d+)[^\]|]*\|([^\]]+)\]\]/g, '$2 ($1)').replace(/\[([^\]]+)\]\([^)]*?(routes\/\d+)[^)]*\)/g, '$1 ($2)');
function entete(ligne) {
  const s = sansLien(ligne), m = s.match(ENTETE);
  if (m) return { n: Number(m[1]), reste: m[2] };
  const r = s.match(RANG);
  if (!r) return null;
  const k = RANGS.findIndex((x) => x.includes(r[1].toLowerCase()));
  return { n: k >= 0 ? k + 1 : parseInt(r[1], 10), reste: r[2] };
}
const HUTTES = new Set(['hut', 'gite', 'shelter', 'bivouac', 'camp_site', 'base_camp', 'local_product']);

const NUL = new Set('refuge rifugio cabane cabana hutte bivacco bivouac capanna gite auberge baita village hutte de du des la le les l d di del della dei a au aux et'.split(' '));
export const cle = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const noyau = (s) => cle(s).split(' ').filter((m) => !NUL.has(m)).join(' ');

export const texteSimple = (s) => (s || '')
  .replace(/\[img[^\]]*\][\s\S]*?\[\/img\]|\[img[^\]]*\/?\]/g, '')
  .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/\(?\s*routes\/\d+[^\s)]*\s*\)?/g, ' ')
  .replace(/^#+\s*/gm, '').replace(/\*\*|__/g, '').replace(/[ \t]+/g, ' ').trim();

export const liens = (s) => [...new Set([...(s || '').matchAll(/routes\/(\d+)/g)].map((m) => Number(m[1])))];

const nb = (s) => Number(s.replace(/\D/g, ''));
const N = '(\\d{1,2}[ .\\u00a0\\u202f]\\d{3}|\\d{2,4})';
export function denivele(s, signe = '+') {
  const S = signe === '+' ? '\\+' : '[-–−]', mot = signe === '+' ? '(?:de )?(?:montée|dénivelé|dislivello)' : '(?:de )?(?:descente|discesa)';
  const re = [`D\\s*${S}\\s*[:=]?\\s*(?:de\\s*)?${N}`, `${N}\\s*m?\\s*(?:de\\s*)?D\\s*${S}`, `(?:^|\\s|\\(|/)${S}\\s*${N}\\s*m\\b`, `${N}\\s*m\\s*${mot}`];
  for (const r of re) { const m = s.match(new RegExp(r, 'i')); if (m) return nb(m[1]); }
  return null;
}

export function decouper(description) {
  const jours = []; let avant = [];
  for (const ligne of (description || '').split(/\r?\n/)) {
    const m = entete(ligne), n = m?.n;
    // On n'accepte un jour que s'il suit le précédent : « J3 » cité dans une option n'ouvre pas une journée.
    if (m && n === (jours.at(-1)?.n ?? n - 1) + 1 && (jours.length || n <= 1)) jours.push({ n, entete: m.reste, lignes: [] });
    else (jours.length ? jours.at(-1).lignes : avant).push(ligne);
  }
  return jours.length > 1 ? jours.map((j) => ({ n: j.n, entete: j.entete, texte: j.lignes.join('\n').trim() })) : [];
}

// Points de passage cités dans un texte, dans l'ordre où ils apparaissent.
export function cites(texte, points) {
  const t = ` ${cle(texte)} `.replace(/ (de|du|des|la|le|les|l|d|di|del|della|dei) /g, ' ').replace(/ (de|du|des|la|le|les|l|d|di|del|della|dei) /g, ' ');
  return points.flatMap((p) => { const k = noyau(p.nom); const i = k.length > 2 ? t.lastIndexOf(` ${k} `) : -1; return i < 0 ? [] : [{ ...p, pos: i }]; })
    .sort((a, b) => a.pos - b.pos);
}

export const joindre = (traces) => {
  const out = [];
  for (const t of traces) { const d = out.at(-1); if (d && dist(d.at(-1), t[0]) < 200) d.push(...t); else out.push([...t]); }
  return out.sort((a, b) => b.length - a.length);
};

const CABANE = /(refuge|rifugio|cabane|capanna|camona|bivouac|bivacco|g[iî]te|h[uü]tte|\bhut\b)/i;
// Lieu d'arrivée lu dans le titre du jour (« A → B par le col »), quand le topo n'a pas de point de passage pour lui.
export function arrivee(titre) {
  const t = titre.replace(/\s*[+-]\s*\d.*$/, ''), fleche = /→|>+|=>/.test(t);
  const m = t.split(/\s*(?:→|=?>+)\s*|\s+[-–]\s+/).map((x) => x.replace(/\s*(?:\bpar\b|\bvia\b|\bavec\b|\bet\b|,|\(|:|\.).*$/i, '').trim()).filter(Boolean);
  const x = m.length > 1 ? m.at(-1) : '';
  return x && x.length < 60 && (fleche || CABANE.test(x)) ? x : null;
}

const court = (s, n = 90) => (s.length > n ? s.slice(0, n).replace(/\s\S*$/, '') + '…' : s);

// `lire(id)` rend un itinéraire réduit (voir src/c2c.js). Rend une option de raid et la liste des points à vérifier.
export async function depuisCamptocamp(id, lire) {
  const topo = await lire(id), avis = [];
  const url = (n) => `https://www.camptocamp.org/routes/${n}`;
  const source = { type: 'camptocamp', url: url(id), licence: topo.licence };
  const bloc = decouper(topo.description);
  if (!bloc.length) avis.push('Le texte du topo n\'annonce pas les journées : une seule journée est créée, à découper.');
  const base = bloc.length ? bloc : [{ n: 1, entete: topo.titre, texte: topo.description }];

  const jours = [];
  for (const [k, b] of base.entries()) {
    const der = k === base.length - 1, tout = `${b.entete}\n${b.texte}`;
    const h = cites(b.entete, topo.points).filter((p) => HUTTES.has(p.type)), h2 = cites(tout, topo.points).filter((p) => HUTTES.has(p.type));
    let nuit = der ? null : h.at(-1) || null;
    const simple = texteSimple(b.entete), but = der ? null : arrivee(simple);
    const net = simple.replace(/\s*\(?\s*D\s*[+-].*$/i, '').replace(/\s*[-–]?\s*\+\s*\d.*$/, '').replace(/^[\s:.,()–-]+|[\s:(–-]+$/g, '');
    const titre = court(net && net[0].toUpperCase() + net.slice(1))
      || (!der && (nuit || h2.at(-1)) ? `Vers ${(nuit || h2.at(-1)).nom}` : court(texteSimple(b.texte).split('\n')[0], 60)) || `Jour ${b.n}`;
    // Le titre l'emporte sur un refuge cité au fil du texte.
    if (!nuit && !der) nuit = but ? { nom: but } : h2.at(-1) || null;
    const j = { titre: b.entete.length > 160 ? (nuit ? `Vers ${nuit.nom}` : `Jour ${b.n}`) : titre,
      texte: texteSimple(b.entete.length > 160 || titre.endsWith('…') ? tout : b.texte).replace(/^[\s:–—-]+/, ''), up: denivele(tout), dn: denivele(tout, '-'), max: null, cot: null, km: null,
      nuit: nuit && { nom: nuit.nom, lat: nuit.lat ?? null, lon: nuit.lon ?? null, alt: nuit.alt ?? null, url: nuit.id ? `https://www.camptocamp.org/waypoints/${nuit.id}` : '' },
      passages: cites(tout, topo.points).filter((p) => !HUTTES.has(p.type) && p.type !== 'virtual').map(({ nom, lat, lon, alt }) => ({ nom, lat, lon, alt })),
      topos: liens(tout).map((n) => ({ url: url(n), nom: `Itinéraire ${n}` })), traces: [], origine: null };
    // Seul un lien placé dans le titre du jour décrit cette journée ; ailleurs, c'est souvent une option.
    const lien = liens(b.entete);
    if (lien.length === 1) {
      try {
        const r = await lire(lien[0]);
        j.topos = j.topos.map((t) => (t.url === url(lien[0]) ? { ...t, nom: r.titre } : t));
        j.up ??= r.up; j.dn ??= r.dn; j.max = r.altMax; j.cot = r.cot;
        if (r.traces.length) { j.traces = joindre(r.traces); j.origine = { url: url(lien[0]), nom: r.titre, licence: r.licence }; }
      } catch { avis.push(`Jour ${b.n} : l'itinéraire lié n'a pas pu être lu.`); }
    }
    jours.push(j);
  }

  if (topo.traces.length && !jours.some((j) => j.traces.length)) {
    const T = joindre(topo.traces), nuits = jours.slice(0, -1).map((j) => j.nuit), o = { url: url(id), nom: topo.titre, licence: topo.licence };
    const coupe = T.length === 1 && nuits.every((n) => n?.lat) ? couperAuxPoints(T[0], nuits) : null;
    if (coupe) coupe.forEach((t, k) => { jours[k].traces = [t]; jours[k].origine = o; });
    else if (T.length === jours.length && jours.length > 1) avis.push('Le topo a une trace par morceaux, mais l\'ordre des jours n\'est pas certain : ajoute le GPX de chaque jour.');
    else if (jours.length === 1) { jours[0].traces = T; jours[0].origine = o; }
    else avis.push('La trace du topo ne passe pas par toutes les nuits trouvées : elle n\'est pas répartie par jour.');
  }
  jours.forEach((j, k) => {
    if (!j.traces.length) avis.push(`Jour ${k + 1} : pas de trace, ajoute un GPX pour avoir le profil et les pentes.`);
    else if (j.traces.length > 1) avis.push(`Jour ${k + 1} : trace en ${j.traces.length} morceaux, le profil suit le plus long.`);
    if (k < jours.length - 1 && !j.nuit) avis.push(`Jour ${k + 1} : hébergement non trouvé dans le topo.`);
  });
  return { option: { nom: topo.titre, resume: texteSimple(topo.resume), glacier: topo.glacier, source, jours }, avis };
}

export const numeroCamptocamp = (s) => {
  const m = String(s).match(/^\s*(?:https?:\/\/)?(?:www\.)?camptocamp\.org\/routes\/(\d+)/i) || String(s).match(/^\s*(\d{4,9})\s*$/);
  return m ? Number(m[1]) : null;
};
