// Carnet de topos : le texte camptocamp de chaque jour, mot pour mot, avec sa licence. Rien n'est résumé ni rédigé.
import { dateJour, esc, valeur } from './dossier.js';
import { numeroCamptocamp, texteSimple } from './topo.js';
import { adresseC2c, orientations, parcoursDuJour } from './variantes.js';

const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const OF = { SW: 'SO', W: 'O', NW: 'NO' };

// Mise en page du texte camptocamp : titres, gras, listes, liens. Les mots ne changent pas, seules les images sont retirées.
export function miseEnPage(t) {
  const ligne = (s) => esc(s)
    .replace(/\[\[([a-z]+)\/(\d+)[^\]|]*\|([^\]]+)\]\]/g, '<a href="https://www.camptocamp.org/$1/$2">$3</a>').replace(/\[\[([a-z]+)\/(\d+)[^\]|]*\]\]/g, '<a href="https://www.camptocamp.org/$1/$2">$1/$2</a>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>').replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => `<b>${a ?? b}</b>`);
  const out = []; let P = [], L = [];
  const vider = () => { if (P.length) out.push(`<p>${P.join('<br>')}</p>`); if (L.length) out.push(`<ul>${L.map((x) => `<li>${x}</li>`).join('')}</ul>`); P = []; L = []; };
  for (const s of String(t || '').replace(/\[img[^\]]*\/\]|\[img[^\]]*\][\s\S]*?\[\/img\]|!\[[^\]]*\]\([^)]*\)/g, '').split(/\r?\n/)) {
    const h = s.match(/^\s*#{1,6}\s*(.+?)\s*#*$/), l = s.match(/^\s*[-*•]\s+(.+)$/);
    if (h) { vider(); out.push(`<h5>${ligne(h[1])}</h5>`); } else if (l) { if (P.length) vider(); L.push(ligne(l[1])); } else if (!s.trim()) vider(); else { if (L.length) vider(); P.push(ligne(s)); }
  }
  vider();
  return out.join('');
}

const numeros = (x) => [...new Set([x.origine?.url, ...x.topos.map((t) => t.url)].map((u) => numeroCamptocamp(u || '')).filter(Boolean))];
// Topos à lire : celui du raid, puis ceux de chaque jour, variantes comprises.
export function aLire(o) {
  return [...new Set([numeroCamptocamp(o.source.url || ''), ...o.jours.flatMap((j) => parcoursDuJour(j).flatMap(({ x }) => numeros(x)))].filter(Boolean))];
}

const LANGUES = { it: 'italien', de: 'allemand', en: 'anglais', es: 'espagnol', ca: 'catalan', eu: 'basque' };
function topo(t, id) {
  if (!t) return `<p><b>Topo non lu.</b> <a href="${adresseC2c(id)}">${adresseC2c(id)}</a></p>`;
  const bloc = (h, x) => (x?.trim() ? `<h5>${h}</h5>${miseEnPage(x)}` : ''), corps = `${miseEnPage(t.resume)}${miseEnPage(t.description)}${bloc('Pente', t.pente)}${bloc('Matériel', t.materiel)}${bloc('Remarques', t.remarques)}`;
  const li = t.licence, sur = (u) => (/^https:\/\//.test(u || '') ? esc(u) : null);
  return `<div class="topo"><h4>${esc(t.titre)}</h4>${corps || '<p>Ce topo n\'a pas de texte sur camptocamp.</p>'}
<p class="src">Texte camptocamp repris mot pour mot${LANGUES[t.lang] ? `, en ${LANGUES[t.lang]}` : ''}, sans les images. ${adresseC2c(id)}${li ? `. ${sur(li.auteurs) ? `<a href="${sur(li.auteurs)}">Auteurs</a>` : 'Contributeurs camptocamp'}, licence ${sur(li.url) ? `<a href="${sur(li.url)}">${esc(li.id)}</a>` : esc(li.id)}` : ''}.</p></div>`;
}

// `T` : Map numéro -> topo lu, ou null si la lecture a échoué. Un topo déjà imprimé n'est pas répété.
export function carnet(raid, o, T) {
  const vus = new Map(), n = o.jours.length, quand = (k) => { const d = dateJour(raid.depart, k); return d ? d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) : ''; };
  const poser = (id, ou) => { if (vus.has(id)) return `<p>${esc(T.get(id)?.titre || `Topo ${id}`)} : voir ${vus.get(id)}.</p>`; vus.set(id, ou); return topo(T.get(id), id); };
  const chiffres = (x) => [valeur(x, 'up') != null && `${nf(valeur(x, 'up'))} m D+`, valeur(x, 'max') != null && `point haut ${nf(valeur(x, 'max'))} m`, x.cot && `cotation ${esc(x.cot)}`, orientations(x).length && `orientation ${orientations(x).map((c) => OF[c] || c).join(', ')}`, x.calc?.ter?.max != null && `pente max sous la trace ${x.calc.ter.max}°`].filter(Boolean).join(' · ');
  const general = numeroCamptocamp(o.source.url || ''), plat = (s) => texteSimple(s).replace(/[\s#*_]+/g, ' ').trim(), tout = plat(T.get(general)?.description), deja = (s) => tout.includes(plat(s));
  return `<h1>${esc(raid.titre || o.nom)}</h1><p>Carnet de topos : ${esc(o.nom)}</p>${general ? `<section><h2>Topo du raid</h2>${poser(general, 'topo du raid')}</section>` : ''}
${o.jours.map((j, k) => `<section class="j"><h2>J${k + 1} : ${esc(j.titre)}</h2><p>${[quand(k), k < n - 1 && j.nuit?.nom && `nuit : ${esc(j.nuit.nom)}`].filter(Boolean).join(' · ')}</p>${parcoursDuJour(j).map(({ x, role }) => {
    // Le texte du jour n'est repris que s'il n'est pas déjà dans le topo du raid.
    const N = numeros(x), ia = x.ia.includes('texte'), propre = x.texte && !deja(x.texte) ? `${ia ? '<p><b>✦ IA, à vérifier</b></p>' : ''}<p>${esc(x.texte).replace(/\n/g, '<br>')}</p>` : '';
    return `<h3>${role}${x === j ? '' : ` : ${esc(x.titre)}`}${x.ia.includes('choix') ? ' (✦ IA)' : ''}</h3>${chiffres(x) ? `<p>${chiffres(x)}</p>` : ''}${propre}${N.map((id) => poser(id, `J${k + 1}`)).join('')}${N.length || propre ? '' : general ? '<p>Voir le topo du raid.</p>' : '<p>Pas de topo.</p>'}`;
  }).join('')}</section>`).join('')}
<p class="src">Bulletin d'avalanche et météo : à relire la veille et chaque matin, ils ne sont pas dans ce carnet.</p>`;
}

const lireUn = async (id) => { const r = await fetch(`/api/topo/camptocamp/${id}`); if (!r.ok) throw new Error(`${r.status}`); return r.json(); };
// Quatre lectures à la fois. Un topo illisible n'empêche pas les autres.
export async function lireTopos(ids, avance = () => {}) {
  const T = new Map(), F = [...ids]; let n = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (F.length) { const id = F.shift(); T.set(id, await lireUn(id).catch(() => null)); avance(++n, ids.length); } }));
  return T;
}

export const STYLE = 'body{font:11pt/1.45 system-ui,sans-serif;color:#111;background:#fff;max-width:760px;margin:0 auto;padding:16px;overflow-wrap:anywhere}h1{font-size:20pt;margin:0 0 4pt}h2{font-size:15pt;margin:16pt 0 4pt;border-bottom:1pt solid #999}h3{font-size:12.5pt;margin:12pt 0 3pt}h4{font-size:11.5pt;margin:8pt 0 2pt}h5{font-size:11pt;margin:7pt 0 2pt}p{margin:0 0 6pt}ul{margin:0 0 6pt;padding-left:18pt}.src,small{font-size:9pt;color:#444}a{color:inherit}table{width:100%;border-collapse:collapse}th,td{border:.5pt solid #999;padding:3pt 5pt;text-align:left;vertical-align:top;font-size:9.5pt}@media print{body{padding:0;max-width:none}section+.j{break-before:page}h2,h3,h4,h5{break-after:avoid}.non{display:none}}';
export const page = (titre, corps) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(titre)}</title><style>${STYLE}</style></head><body>${corps}</body></html>`;
