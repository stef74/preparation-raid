// Découpe d'une trace unique en journées, aux refuges proches.
import { dist, cumul, plusProche } from './geo.js';

// Refuges à moins de `max` m de la trace, dans l'ordre du parcours. Un refuge revu plus loin compte deux fois.
export function refugesSurTrace(pts, refuges, max = 300) {
  const c = cumul(pts), out = [];
  for (const r of refuges) {
    let meilleur = null, dernier = -1;
    const poser = () => { if (meilleur) out.push({ ...r, i: meilleur.i, d: Math.round(meilleur.d), km: c[meilleur.i] / 1000 }); meilleur = null; };
    pts.forEach((p, i) => {
      const d = dist(p, [r.lat, r.lon]);
      if (d <= max) { if (!meilleur || d < meilleur.d) meilleur = { i, d }; dernier = i; }
      else if (meilleur && c[i] - c[dernier] > 1000) poser();
    });
    poser();
  }
  return out.filter((r) => c[r.i] > 500 && c.at(-1) - c[r.i] > 500).sort((a, b) => a.i - b.i);
}

// Choisit les n-1 nuits qui équilibrent le mieux les journées (plus longue journée la plus courte possible).
export function proposerNuits(pts, candidats, jours) {
  const L = cumul(pts).at(-1) / 1000, bornes = [{ km: 0 }, ...candidats, { km: L }], N = bornes.length - 1;
  const n = Math.min(jours, candidats.length + 1);
  if (n < 2) return [];
  const cout = Array.from({ length: n + 1 }, () => Array(N + 1).fill(Infinity)), prec = cout.map((l) => l.map(() => 0));
  cout[0][0] = 0;
  for (let j = 1; j <= n; j++) for (let b = j; b <= N; b++) for (let a = j - 1; a < b; a++) {
    // somme des carrés : pénalise les journées trop longues comme les trop courtes
    const v = cout[j - 1][a] + (bornes[b].km - bornes[a].km) ** 2;
    if (v < cout[j][b]) { cout[j][b] = v; prec[j][b] = a; }
  }
  const nuits = [];
  for (let j = n, b = N; j > 1; j--) { b = prec[j][b]; nuits.unshift(b - 1); }
  return nuits;
}

export function couperAuxIndices(pts, indices) {
  const b = [0, ...indices, pts.length - 1];
  return b.slice(1).map((f, k) => pts.slice(b[k], f + 1));
}

// Coupe la trace d'un topo à ses nuits, si chaque refuge est bien sur la trace et dans l'ordre. Sinon null.
export function couperAuxPoints(pts, nuits, max = 500) {
  const ix = []; let d = 0;
  for (const n of nuits) {
    const p = plusProche(pts.slice(d), [n.lat, n.lon]);
    if (p.d > max || p.i < 1) return null;
    d += p.i; ix.push(d);
  }
  return d < pts.length - 1 ? couperAuxIndices(pts, ix) : null;
}
