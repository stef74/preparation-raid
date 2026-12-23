// Refuges et cabanes de refuges.info autour d'une trace.
import { refugesSurTrace } from './coupe.js';
import { dist } from './geo.js';

export async function refugesProches(pts, arrivee) {
  const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]), m = 0.005;
  const min = (a) => a.reduce((x, y) => Math.min(x, y)), max = (a) => a.reduce((x, y) => Math.max(x, y));
  const bbox = [min(lo) - m, min(la) - m, max(lo) + m, max(la) + m].map((v) => v.toFixed(4)).join(',');
  const r = await fetch(`https://www.refuges.info/api/bbox?bbox=${bbox}&type_points=refuge,gite,cabane&format=geojson&nb_points=all`);
  if (!r.ok) throw new Error(`refuges.info répond ${r.status}`);
  const j = await r.json();
  const R = j.features.map((f) => ({
    nom: f.properties.nom, type: f.properties.type?.valeur || '', garde: /gardé/.test(f.properties.type?.valeur || '') && !/non gardé/.test(f.properties.type?.valeur || ''),
    alt: f.properties.coord?.alt || null, places: f.properties.places?.valeur || null, url: f.properties.lien, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] }));
  // Avec un point d'arrivée : les refuges à moins de 500 m de lui. Sinon : ceux qui bordent la trace.
  return arrivee ? R.map((r) => ({ ...r, d: dist(arrivee, [r.lat, r.lon]) })).filter((r) => r.d < 500) : refugesSurTrace(pts, R);
}
