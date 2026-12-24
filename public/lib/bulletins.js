// Bulletins d'avalanche officiels, au format européen (CAAML) : niveaux, seuil d'altitude, orientations, situations.
// Seules ces données chiffrées sont reprises. Le texte se lit sur le site officiel, en lien.
import { dedans } from './pays.js';

const CARTES = 'https://regions.avalanches.org/micro-regions', EAWS = 'https://static.avalanche.report/eaws_bulletins';
// Emprises [sud, ouest, nord, est] : évitent de charger des zones sans rapport.
const ZONES = [['FR', 41, -2, 46.6, 10], ['CH', 45.8, 5.9, 47.9, 10.6], ['IT-21', 44, 6.6, 46.5, 9.3], ['IT-23', 45.4, 6.7, 46.1, 8], ['IT-25', 45.5, 8.9, 46.7, 10.7], ['IT-32-BZ', 46.2, 10.3, 47.2, 12.6], ['IT-32-TN', 45.6, 10.4, 46.6, 12], ['AT-07', 46.6, 10, 47.8, 13]];
const SITES = { FR: 'https://meteofrance.com/meteo-montagne', CH: 'https://whiterisk.ch/fr/conditions', IT: 'https://bollettini.aineva.it', AT: 'https://avalanche.report' };
const NIVEAU = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 };
const SITUATION = { new_snow: 'fraiche', wind_slab: 'ventee', persistent_weak_layers: 'persistante', wet_snow: 'humide', gliding_snow: 'glissement' };
const ORIENT = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

const cache = new Map();
const lire = (url) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${new URL(url).hostname} répond ${r.status}`); return r.json(); }).catch((e) => { cache.delete(url); throw e; }));
  return cache.get(url);
};

const polys = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);
export const zoneDuPoint = (lat, lon, features, jour) => features.find(({ properties: p, geometry }) => (!p.start_date || p.start_date <= jour) && (!p.end_date || p.end_date > jour) && dedans(lat, lon, polys(geometry)))?.properties.id || null;

// Un niveau qui change dans la journée ou selon l'altitude : le plus haut est retenu.
export function resumer(b) {
  const R = (b.dangerRatings || []).map((r) => ({ n: NIVEAU[r.mainValue], bas: +r.elevation?.lowerBound || null, haut: +r.elevation?.upperBound || null })).filter((r) => r.n);
  if (!R.length) return null;
  const n = Math.max(...R.map((r) => r.n)), dessus = R.filter((r) => r.bas), dessous = R.filter((r) => r.haut), pire = (L) => Math.max(...L.map((r) => r.n));
  const P = (b.avalancheProblems || []).filter((p) => SITUATION[p.problemType]);
  const or = [...new Set([...P.flatMap((p) => p.aspects || []), ...(P.length ? [] : b.customData?.MeteoFrance?.avalancheProneLocation?.aspects || [])])];
  const seuil = dessus.length && dessous.length ? dessus[0].bas : null;
  return {
    n, seuil, haut: seuil ? pire(dessus) : null, bas: seuil ? pire(dessous) : null, or: ORIENT.filter((o) => or.includes(o)), sit: [...new Set(P.map((p) => SITUATION[p.problemType]))],
    debut: b.validTime.startTime, fin: b.validTime.endTime, publie: b.publicationTime || b.validTime.startTime,
  };
}

const plus = (jour, n) => { const d = new Date(`${jour}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const autour = (p, m) => Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, d = m / 111195; return { lat: p.lat + d * Math.cos(a), lon: p.lon + (d * Math.sin(a)) / Math.cos((p.lat * Math.PI) / 180) }; });

// Bulletin le plus récent de la zone de chaque point : [{ zone, nom, url, n, … }] ou null.
export async function bulletins(points, jour) {
  const Z = ZONES.filter(([, s, w, n, e]) => points.some((p) => p.lat > s && p.lat < n && p.lon > w && p.lon < e));
  const [noms, ...lots] = await Promise.all([
    lire(`${CARTES}_names/fr.json`).catch(() => ({})),
    ...Z.map(async ([z]) => {
      const carte = await lire(`${CARTES}/${z}_micro-regions.geojson.json`).catch(() => null);
      if (!carte || !points.some((p) => [p, ...autour(p, 500), ...autour(p, 1000)].some((q) => zoneDuPoint(q.lat, q.lon, carte.features, jour)))) return { z, carte, B: [] };
      // Le bulletin du lendemain paraît l'après-midi : les deux dates sont lues, le dernier publié est gardé.
      const src = z === 'CH' ? ['https://aws.slf.ch/api/bulletin/caaml/fr/json'] : [plus(jour, 1), jour].map((d) => `${EAWS}/${d}/${d}-${z}.json`);
      return { z, carte, B: (await Promise.all(src.map((u) => lire(u).then((j) => j.bulletins, () => [])))).flat() };
    }),
  ]);
  const lirePoint = (p) => {
    for (const { z, carte, B } of lots) {
      const id = carte && zoneDuPoint(p.lat, p.lon, carte.features, jour);
      if (!id) continue;
      const S = B.filter((b) => b.regions?.some((r) => r.regionID === id)).map((b) => ({ r: resumer(b), nom: b.regions.find((r) => r.regionID === id).name })).filter((x) => x.r)
        .sort((a, b) => new Date(b.r.publie) - new Date(a.r.publie) || new Date(b.r.fin) - new Date(a.r.fin))[0];
      const pays = z.slice(0, 2);
      return S ? { zone: id, nom: (pays === 'CH' && S.nom) || noms[id] || S.nom || id, url: SITES[pays], pays, ...S.r } : null;
    }
    return undefined;
  };
  return points.map((p) => {
    const b = lirePoint(p);
    if (b !== undefined) return b;
    // Col frontière : les contours des pays, simplifiés, laissent un vide. Bulletin le plus élevé à 500 m, sinon à 1 km.
    for (const m of [500, 1000]) {
      const V = autour(p, m).map(lirePoint).filter(Boolean);
      if (V.length) return V.reduce((x, y) => (y.n > x.n ? y : x));
    }
    return null;
  });
}
