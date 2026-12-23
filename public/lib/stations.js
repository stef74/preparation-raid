// Neige au sol mesurée près de l'itinéraire : postes et nivôses Météo-France (données climatologiques quotidiennes,
// en ligne avec 1 à 2 jours de retard) et stations automatiques suisses du SLF (par le relais).
import { dist } from './geo.js';

const RAYON = 20000, HAUT = 1800;
// Départements de montagne : [numéro, sud, ouest, nord, est].
const DEP = [['74', 45.68, 5.8, 46.42, 7.05], ['73', 45.05, 5.62, 45.94, 7.19], ['38', 44.69, 4.74, 45.89, 6.36], ['05', 44.18, 5.41, 45.13, 7.08], ['04', 43.66, 5.49, 44.66, 6.97], ['06', 43.48, 6.63, 44.37, 7.72],
  ['64', 42.77, -1.79, 43.6, 0.03], ['65', 42.67, -0.33, 43.61, 0.65], ['31', 42.68, 0.44, 43.92, 2.05], ['09', 42.57, 0.82, 43.32, 2.18], ['66', 42.33, 1.72, 42.92, 3.18], ['11', 42.64, 1.68, 43.46, 3.25], ['2A', 41.33, 8.53, 42.39, 9.41], ['2B', 41.83, 8.57, 43.03, 9.57]];

const propre = (s) => {
  const nivose = /NIVOSE/i.test(s), n = s.replace(/[-_ ]*(NIVOSE|NIVO|SAPC)\b/gi, '').replace(/\s*-S-\s*$/, '').trim().toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  return nivose ? `Nivôse ${n}` : n;
};

// Lignes d'un fichier quotidien Météo-France → une station par poste, avec la dernière hauteur et la neige cumulée sur 7 jours.
export function lireQuotidien(texte, depuis) {
  const L = texte.split('\n'), h = L[0].trim().split(';'), c = (k) => h.indexOf(k), [iN, iLa, iLo, iAl, iJ, iT, iX, iId] = ['NOM_USUEL', 'LAT', 'LON', 'ALTI', 'AAAAMMJJ', 'NEIGETOT06', 'NEIGETOTX', 'NUM_POSTE'].map(c), S = new Map();
  if ([iN, iLa, iLo, iAl, iJ, iT, iX, iId].some((i) => i < 0)) throw new Error('format Météo-France inattendu');
  for (let i = 1; i < L.length; i++) {
    const v = L[i].split(';');
    if (!(v[iJ] >= depuis)) continue;
    const cm = v[iT] !== '' ? v[iT] : v[iX];
    if (cm === '' || cm == null) continue;
    if (!S.has(v[iId])) S.set(v[iId], { nom: propre(v[iN]), lat: +v[iLa], lon: +v[iLo], alt: +v[iAl], auto: !/-S-/.test(v[iN]), j: {} });
    S.get(v[iId]).j[v[iJ]] = +cm;
  }
  return [...S.values()].map(({ j, ...s }) => {
    const J = Object.keys(j).sort(), der = J.at(-1), base = new Date(iso(der)), sept = J.filter((d) => (base - new Date(iso(d))) / 864e5 <= 7);
    // Somme des hausses d'un jour à l'autre : il faut une mesure presque tous les jours pour qu'elle ait un sens.
    const n7 = sept.length >= 7 ? sept.slice(1).reduce((t, d, k) => t + Math.max(0, j[d] - j[sept[k]]), 0) : null;
    return { ...s, cm: j[der], n7, le: iso(der), src: 'Météo-France' };
  });
}
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

// Les plus proches d'abord, sans doublon : deux postes au même endroit ne comptent qu'une fois, le plus récent.
export function proches(S, points, jour, { rayon = RAYON, max = 4, haut = HAUT } = {}) {
  const V = S.map((s) => ({ ...s, d: Math.min(...points.map((p) => dist([s.lat, s.lon], [p.lat, p.lon]))) }))
    .filter((s) => s.d <= rayon && s.alt >= haut && (new Date(jour) - new Date(s.le.slice(0, 10))) / 864e5 <= 4)
    .sort((a, b) => b.le.slice(0, 10).localeCompare(a.le.slice(0, 10)) || b.auto - a.auto || a.d - b.d);
  const G = [];
  for (const s of V) if (!G.some((g) => dist([g.lat, g.lon], [s.lat, s.lon]) < 1500 && Math.abs(g.alt - s.alt) < 150)) G.push(s);
  return G.sort((a, b) => a.d - b.d).slice(0, max);
}

const autour = (points, [, s, w, n, e]) => points.some((p) => p.lat > s - 0.18 && p.lat < n + 0.18 && p.lon > w - 0.26 && p.lon < e + 0.26);

async function france(dep, jour) {
  const an = +jour.slice(0, 4), depuis = new Date(new Date(jour) - 12 * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  // Le nom du fichier porte deux années et change dans le courant de janvier.
  for (const a of [an - 1, an - 2]) {
    const r = await fetch(`https://meteofrance.s3.sbg.io.cloud.ovh.net/data/synchro_ftp/BASE/QUOT/Q_${dep}_latest-${a}-${a + 1}_autres-parametres.csv.gz`);
    if (r.ok) return lireQuotidien(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text(), depuis);
  }
  return [];
}

async function suisse(points) {
  const r = await fetch('api/neige/slf/stations');
  if (!r.ok) throw new Error(`relais SLF : ${r.status}`);
  const P = (await r.json()).filter((s) => s.type !== 'WIND' && s.alt >= HAUT).map((s) => ({ ...s, d: Math.min(...points.map((p) => dist([s.lat, s.lon], [p.lat, p.lon]))) })).filter((s) => s.d <= RAYON).sort((a, b) => a.d - b.d).slice(0, 12);
  return (await Promise.all(P.map(async (s) => {
    const m = await fetch(`api/neige/slf/${s.code}`).then((x) => (x.ok ? x.json() : null), () => null);
    return m?.cm == null ? null : { nom: s.nom, lat: s.lat, lon: s.lon, alt: s.alt, auto: true, cm: m.cm, n7: null, le: m.le, src: 'SLF' };
  }))).filter(Boolean);
}

export async function stations(points, jour) {
  const enSuisse = points.some((p) => p.lat > 45.6 && p.lat < 48 && p.lon > 5.7 && p.lon < 10.8);
  const lots = await Promise.allSettled([...DEP.filter((d) => autour(points, d)).map((d) => france(d[0], jour)), ...(enSuisse ? [suisse(points)] : [])]);
  return { S: lots.flatMap((l) => (l.status === 'fulfilled' ? l.value : [])), manque: lots.some((l) => l.status === 'rejected') };
}
