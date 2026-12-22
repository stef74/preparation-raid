// Lecture d'un GPX sans dépendance. Rend une liste de tracés {nom, pts:[[lat,lon]], t:[ms|null]}.
import { dist } from './geo.js';

const attr = (s, n) => { const m = s.match(new RegExp(`\\b${n}\\s*=\\s*["']([^"']+)["']`)); return m ? Number(m[1]) : NaN; };
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const texte = (s) => (s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => ENT[e]).trim();
const nom = (bloc) => texte((bloc.replace(/<(?:\w+:)?(trkpt|rtept)\b[\s\S]*$/, '').match(/<(?:\w+:)?name>([\s\S]*?)<\/(?:\w+:)?name>/) || [])[1]);

function points(bloc, balise) {
  const pts = [], t = [];
  const re = new RegExp(`<(?:\\w+:)?${balise}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${balise}>)`, 'g');
  for (const m of bloc.matchAll(re)) {
    const lat = attr(m[1], 'lat'), lon = attr(m[1], 'lon');
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const h = (m[2] || '').match(/<(?:\w+:)?time>([^<]+)</);
    pts.push([lat, lon]);
    t.push(h && Number.isFinite(Date.parse(h[1])) ? Date.parse(h[1]) : null);
  }
  return { pts, t };
}

export function lireGpx(xml) {
  if (!/<(?:\w+:)?gpx\b/.test(xml)) throw new Error('Ce fichier n\'est pas un GPX.');
  const out = [];
  for (const [balise, point] of [['trk', 'trkpt'], ['rte', 'rtept']]) {
    for (const m of xml.matchAll(new RegExp(`<(?:\\w+:)?${balise}>([\\s\\S]*?)</(?:\\w+:)?${balise}>`, 'g'))) {
      const p = points(m[1], point);
      if (p.pts.length > 1) out.push({ nom: nom(m[1]), ...p });
    }
    if (out.length) break; // des tracés enregistrés valent mieux que des itinéraires dessinés
  }
  if (!out.length) throw new Error('Aucune trace dans ce GPX.');
  return out;
}

// Coupe une trace enregistrée là où la nuit a été passée : pause de plus de 6 h.
export function couperAuxNuits({ nom, pts, t }) {
  const out = []; let d = 0;
  for (let i = 1; i < pts.length; i++) {
    if (t[i] != null && t[i - 1] != null && t[i] - t[i - 1] > 6 * 3600e3 && dist(pts[i - 1], pts[i]) < 2000) { out.push(pts.slice(d, i)); d = i; }
  }
  out.push(pts.slice(d));
  return out.filter((p) => p.length > 1).map((p) => ({ nom, pts: p }));
}
