// Profil et pente du terrain sous une trace. Même méthode que outils/pentes_jour.py (maille de 20 m, un point tous les 25 m).
// France : RGE ALTI puis LiDAR HD sur les parties raides. Suisse : swissALTI3D. Ailleurs : altitude seule, pas de pente.
import { densifie, deniveles } from './geo.js';
import { paysDesPoints, paysPrincipal } from './pays.js';

const B = 20, PAS = 25, SECT = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const IGN = 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json';
const SUISSE = 'https://api3.geo.admin.ch/rest/services/profile.json';
const deg = (r) => (r * 180) / Math.PI;
const secteur = (gx, gy) => SECT[Math.floor((((deg(Math.atan2(-gx, -gy)) + 360) % 360) + 22.5) / 45) % 8];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function appel(url, options, essais = 4) {
  for (let k = 1; ; k++) {
    try {
      const r = await fetch(url, options);
      if (r.ok) return await r.json();
      if (k >= essais || (r.status < 500 && r.status !== 429)) throw new Error(`${new URL(url).hostname} répond ${r.status}`);
    } catch (e) { if (k >= essais) throw e; }
    await pause(1000 * k * k);
  }
}

async function altitudesIgn(pts, resource) {
  const out = [];
  for (let i = 0; i < pts.length; i += 4000) {
    const lot = pts.slice(i, i + 4000);
    const j = await appel(IGN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
      lon: lot.map((p) => p[1].toFixed(6)).join('|'), lat: lot.map((p) => p[0].toFixed(6)).join('|'), delimiter: '|', resource, zonly: 'true' }) });
    out.push(...j.elevations.map((z) => (z > -1000 ? z : null)));
    if (i + 4000 < pts.length) await pause(250);
  }
  return out;
}

export function versLv95(lat, lon) {
  const p = (lat * 3600 - 169028.66) / 10000, l = (lon * 3600 - 26782.5) / 10000;
  return [2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l ** 3,
    1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p ** 3];
}

async function ligneSuisse(EN) {
  const out = [];
  for (let i = 0; i < EN.length; i += 400) {
    const lot = EN.slice(i, i + 400);
    const geom = lot.length > 1 ? lot : [...lot, [lot[0][0] + 0.5, lot[0][1]]];
    const js = await appel(SUISSE, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ geom: JSON.stringify({ type: 'LineString', coordinates: geom.map((c) => c.map((v) => +v.toFixed(2))) }), sr: '2056', nb_points: String(geom.length), distinct_points: 'true' }).toString() });
    const vu = new Map();
    for (const x of js) { const k = lot.findIndex(([e, n]) => (e - x.easting) ** 2 + (n - x.northing) ** 2 < 4); if (k >= 0) vu.set(k, x.alts.DTM2 ?? null); }
    for (let k = 0; k < lot.length; k++) out.push(vu.get(k) ?? null);
  }
  return out;
}
async function grilleSuisse(pts) {
  const EN = pts.map((p) => versLv95(...p)), L = [];
  for (const [dx, dy] of [[0, 0], [B, 0], [-B, 0], [0, B], [0, -B]]) L.push(await ligneSuisse(EN.map(([e, n]) => [e + dx, n + dy])));
  return pts.map((_, k) => {
    const [c, e, w, n, s] = L.map((l) => l[k]);
    if ([c, e, w, n, s].includes(null)) return null;
    const gx = (e - w) / (2 * B), gy = (n - s) / (2 * B), pente = deg(Math.atan(Math.hypot(gx, gy)));
    return { z: c, pente, zone: pente, or: secteur(gx, gy), mnt: 'swissALTI3D' };
  });
}

const mailles = (pts) => pts.flatMap(([lat, lon]) => {
  const dl = B / 111320, dn = B / (111320 * Math.cos((lat * Math.PI) / 180));
  return [1, 0, -1].flatMap((j) => [-1, 0, 1].map((i) => [lat + j * dl, lon + i * dn]));
});
export function pente9(g) {
  if (g.length < 9 || g.includes(null)) return null;
  const [nw, n, ne, w, c, e, sw, s, se] = g, gx = (e - w) / (2 * B), gy = (n - s) / (2 * B);
  let zone = 0;
  for (const [a, b, u, v] of [[nw, n, w, c], [n, ne, c, e], [w, c, sw, s], [c, e, s, se]]) {
    zone = Math.max(zone, deg(Math.atan(Math.hypot((b + v - a - u) / (2 * B), (a + b - u - v) / (2 * B)))));
  }
  return { z: c, pente: deg(Math.atan(Math.hypot(gx, gy))), zone, or: secteur(gx, gy) };
}
async function grilleFrance(pts) {
  const q = mailles(pts), Z = await altitudesIgn(q, 'ign_rge_alti_wld');
  const prof = pts.map((_, k) => { const x = pente9(Z.slice(9 * k, 9 * k + 9)); return x && { ...x, mnt: 'RGE ALTI' }; });
  const raides = prof.flatMap((x, k) => (x && (x.pente >= 25 || x.zone >= 30) ? [k] : []));
  if (raides.length) {
    let L = [];
    try { L = await altitudesIgn(raides.flatMap((k) => q.slice(9 * k, 9 * k + 9)), 'ign_lidar_hd_mnt_mono_wld'); } catch { /* le RGE ALTI suffit */ }
    raides.forEach((k, i) => {
      const x = pente9(L.slice(9 * i, 9 * i + 9));
      if (x) prof[k] = { ...x, zone: Math.max(prof[k].zone, x.pente), mnt: 'LiDAR HD' };
    });
  }
  return prof;
}
// Hors de France et de Suisse : altitude seule. L'IGN déborde de ses frontières ; plus loin, Copernicus 90 m, un point sur quatre.
async function altitudesAilleurs(pts) {
  const ign = await altitudesIgn(pts, 'ign_rge_alti_wld'), out = ign.map((z) => (z == null ? null : { z, mnt: 'IGN hors France, approché' }));
  const trous = out.flatMap((x, k) => (x ? [] : [k]));
  if (!trous.length) return out;
  const ech = trous.filter((_, i) => i % 4 === 0 || i === trous.length - 1), z = [];
  for (let i = 0; i < ech.length; i += 100) {
    const lot = ech.slice(i, i + 100).map((k) => pts[k]);
    z.push(...(await appel(`https://api.open-meteo.com/v1/elevation?latitude=${lot.map((p) => p[0].toFixed(4))}&longitude=${lot.map((p) => p[1].toFixed(4))}`)).elevation);
  }
  for (const [i, k] of trous.entries()) {
    const a = Math.floor(i / 4), b = Math.min(a + 1, ech.length - 1), t = ech[b] > ech[a] ? (k - ech[a]) / (ech[b] - ech[a]) : 0;
    out[k] = { z: z[a] + (z[b] - z[a]) * t, mnt: 'Copernicus 90 m' };
  }
  return out;
}

// Regroupe les pentes en passages : 35° et plus, ou 30° et plus sur 150 m. Trous de moins de 75 m fusionnés.
export function resume(pts, cum, prof) {
  const ok = prof.flatMap((x, i) => (x && x.pente != null ? [i] : [])), lis = {};
  for (const i of ok) { const v = [i - 1, i, i + 1].filter((j) => prof[j]?.pente != null).map((j) => prof[j].pente); lis[i] = v.reduce((a, b) => a + b, 0) / v.length; }
  const seg = [];
  for (const i of ok) if (lis[i] >= 30) { const s = seg.at(-1); if (s && cum[i] - cum[s.at(-1)] <= 75) s.push(i); else seg.push([i]); }
  const pas = [];
  for (const s of seg) {
    const L = cum[s.at(-1)] - cum[s[0]] + PAS, mx = Math.max(...s.map((i) => lis[i])), nb = {};
    if (!(mx >= 35 || L >= 150)) continue;
    s.forEach((i) => { nb[prof[i].or] = (nb[prof[i].or] || 0) + 1; });
    const im = s.reduce((a, b) => (lis[b] > lis[a] ? b : a)), z = s.map((i) => prof[i].z);
    pas.push({ n: pas.length + 1, km0: +(cum[s[0]] / 1000).toFixed(2), km1: +(cum[s.at(-1)] / 1000).toFixed(2), z0: Math.round(Math.min(...z)), z1: Math.round(Math.max(...z)),
      max: Math.round(mx), zone: Math.round(Math.max(...s.map((i) => prof[i].zone))), or: Object.keys(nb).reduce((a, b) => (nb[b] > nb[a] ? b : a)), long: Math.round(L / 25) * 25,
      niv: mx >= 40 || (mx >= 35 && L >= 200) ? 'hot' : mx >= 35 ? 'warn' : 'info', lat: +pts[im][0].toFixed(5), lon: +pts[im][1].toFixed(5) });
  }
  const p30 = Math.round((100 * ok.filter((i) => lis[i] >= 30).length) / Math.max(1, ok.length));
  return { lis, ok, pas, p30, max: ok.length ? Math.round(Math.max(...ok.map((i) => lis[i]))) : null };
}

export async function calculerProfil(trace) {
  const { pts, cum } = densifie(trace, PAS);
  const P = await paysDesPoints(pts), prof = pts.map(() => null);
  const remplir = async (ix, calcul) => { if (ix.length) (await calcul(ix.map((k) => pts[k]))).forEach((x, i) => { prof[ix[i]] = x; }); };
  const manque = (pays) => prof.flatMap((x, k) => (!x && (!pays || P[k] === pays) ? [k] : []));
  await remplir(manque('FR'), grilleFrance);
  await remplir(manque('CH'), grilleSuisse);
  await remplir(manque(), altitudesAilleurs);

  const r = resume(pts, cum, prof), couvert = r.ok.length / prof.length;
  const z = prof.map((x) => x.z), { up, dn } = deniveles(z), mnt = [...new Set(prof.map((x) => x.mnt))];
  // Le profil coloré demande une pente partout : sinon on n'affiche que l'altitude.
  const complet = couvert > 0.98;
  return {
    up, dn, km: +(cum.at(-1) / 1000).toFixed(1), max: Math.round(Math.max(...z)),
    prof: complet ? r.ok.map((i) => [+(cum[i] / 1000).toFixed(3), Math.round(prof[i].z), +r.lis[i].toFixed(1)]) : prof.map((x, i) => [+(cum[i] / 1000).toFixed(3), Math.round(x.z)]),
    ter: complet ? { max: r.max, p30: r.p30, pas: r.pas, src: `Pente du terrain sous la trace, un point tous les 25 m. Relief : ${mnt.join(', ')}. À comparer à la carte officielle des pentes.` } : null,
    pays: paysPrincipal(P), mnt, motif: complet ? null : `pentes non calculées : relief précis sur ${Math.round(couvert * 100)} % de la trace seulement`,
  };
}
