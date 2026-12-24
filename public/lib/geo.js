// Géométrie commune. Un point est [lat, lon].
export const dist = (a, b) => {
  const k = Math.PI / 180, dy = (b[0] - a[0]) * k, dx = (b[1] - a[1]) * k * Math.cos(((a[0] + b[0]) / 2) * k);
  return Math.hypot(dx, dy) * 6371000;
};
export const cumul = (pts) => {
  const c = [0];
  for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + dist(pts[i - 1], pts[i]));
  return c;
};
export const longueur = (pts) => (pts.length ? cumul(pts).at(-1) : 0);

export function densifie(pts, pas = 25) {
  const c = cumul(pts), L = c.at(-1), n = Math.max(1, Math.round(L / pas)), out = [], km = [];
  for (let k = 0, i = 0; k <= n; k++) {
    const d = (L * k) / n;
    while (i < pts.length - 2 && c[i + 1] < d) i++;
    const t = c[i + 1] > c[i] ? (d - c[i]) / (c[i + 1] - c[i]) : 0;
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
    km.push(d);
  }
  return { pts: out, cum: km };
}

// Dénivelés avec un seuil, pour ne pas compter le bruit des altitudes.
export function deniveles(alts, seuil = 10) {
  let up = 0, dn = 0, ref = null;
  for (const z of alts) {
    if (z == null) continue;
    if (ref == null) ref = z;
    else if (z - ref >= seuil) { up += z - ref; ref = z; }
    else if (ref - z >= seuil) { dn += ref - z; ref = z; }
  }
  return { up: Math.round(up), dn: Math.round(dn) };
}

// Ni grand segment droit, ni un quart du tracé en lignes de plus de 300 m, ni grille.
const surGrille = (a, b) => { const k = Math.cos((b[0] * Math.PI) / 180), g = (Math.atan2(b[0] - a[0], (b[1] - a[1]) * k) * 180) / Math.PI; return Math.abs(g / 45 - Math.round(g / 45)) * 45 < 0.5; };
function propre(pts, L) {
  const S = pts.slice(1).map((p, i) => [dist(pts[i], p), surGrille(pts[i], p)]), part = (f) => S.filter(f).reduce((s, x) => s + x[0], 0) / L;
  return S.every(([d]) => d <= 1000) && part(([d]) => d > 300) <= 0.25 && part((x) => x[1]) <= 0.2;
}

// Une trace ne sert au calcul des pentes que si elle suit vraiment le terrain :
// assez de points, et pas un tracé généré sur une grille (segments à 0, 45 ou 90°).
export function controleTrace(pts) {
  if (!pts || pts.length < 2) return { ok: false, motif: 'pas de trace' };
  const L = longueur(pts), pas = L / (pts.length - 1);
  // « approche » : tracé trop simplifié pour mesurer des pentes, mais encore utile pour se repérer.
  const approche = pas <= 200 && propre(pts, L);
  if (pas > 100) return { ok: false, approche, motif: `trace trop grossière (un point tous les ${Math.round(pas)} m)` };
  let grille = 0, longs = 0, max = 0;
  for (let i = 1; i < pts.length; i++) {
    const long = dist(pts[i - 1], pts[i]);
    if (surGrille(pts[i - 1], pts[i])) grille += long;
    if (long > 300) longs += long;
    max = Math.max(max, long);
  }
  // Un GPS simplifié garde quelques longues lignes droites (lac, piste) ; au-delà, on ne sait plus où passe la trace.
  if (max > 1000) return { ok: false, motif: `segment droit de ${(max / 1000).toFixed(1).replace('.', ',')} km` };
  if (longs / L > 0.05) return { ok: false, approche, motif: `${Math.round((longs / L) * 100)} % de la trace en longs segments droits` };
  if (grille / L > 0.2) return { ok: false, motif: 'trace qui semble générée sur une grille' };
  return { ok: true };
}

export const plusProche = (pts, p) => {
  let b = { i: 0, d: Infinity };
  pts.forEach((q, i) => { const d = dist(q, p); if (d < b.d) b = { i, d }; });
  return b;
};
