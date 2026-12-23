import test from 'node:test';
import assert from 'node:assert/strict';
import { controleTrace, deniveles, densifie, dist, longueur } from '../public/lib/geo.js';
import { proposerNuits, refugesSurTrace, couperAuxPoints, couperAuxIndices } from '../public/lib/coupe.js';
import { pente9, resume, versLv95 } from '../public/lib/profil.js';
import { dedans } from '../public/lib/pays.js';
import { sentier } from './outils.js';

test('distance et pas régulier', () => {
  assert.ok(Math.abs(dist([45, 6], [46, 6]) - 111195) < 10);
  const { pts, cum } = densifie(sentier(200), 25);
  assert.ok(Math.abs(cum[1] - 25) < 1);
  assert.ok(Math.abs(longueur(pts) - longueur(sentier(200))) < 60);
});

test('dénivelés : le bruit ne compte pas', () => {
  assert.deepEqual(deniveles([1000, 1004, 999, 1003, 1500, 1495, 1498, 1200]), { up: 500, dn: 300 });
});

test('contrôle de trace', () => {
  assert.equal(controleTrace(sentier(300)).ok, true);
  assert.match(controleTrace(sentier(300).filter((_, i) => i % 5 === 0)).motif, /grossière/);
  // tracé en escalier sur une grille : c'est ce qui avait faussé les pentes du raid de Noël
  const grille = Array.from({ length: 200 }, (_, i) => [45 + Math.floor(i / 2) * 0.0003, 6 + Math.floor((i + 1) / 2) * 0.0003]);
  assert.match(controleTrace(grille).motif, /grille/);
  const troue = [...sentier(300), ...sentier(300, 45.2)];
  assert.match(controleTrace(troue).motif, /segment droit/);
  assert.equal(controleTrace([]).ok, false);
});

test('découpe aux refuges', () => {
  const t = sentier(1500), R = [200, 500, 700, 1000, 1300].map((i) => ({ nom: `R${i}`, lat: t[i][0], lon: t[i][1] }));
  const C = refugesSurTrace(t, [...R, { nom: 'loin', lat: 44, lon: 6 }]);
  assert.deepEqual(C.map((c) => c.nom), ['R200', 'R500', 'R700', 'R1000', 'R1300']);
  assert.deepEqual(proposerNuits(t, C, 3).map((i) => C[i].nom), ['R500', 'R1000']);
  assert.deepEqual(proposerNuits(t, C, 1), []);
  assert.equal(proposerNuits(t, C, 12).length, 5);
  assert.equal(couperAuxPoints(t, [R[1], R[3]]).length, 3);
  assert.equal(couperAuxPoints(t, [R[3], R[1]]), null, 'nuits dans le désordre');
  const M = couperAuxIndices(t, [500, 1000]);
  assert.deepEqual(M[0].at(-1), M[1][0]);
});

test('pente et orientation sur une maille', () => {
  // plan qui descend vers le nord à 45°
  const p = pente9([80, 80, 80, 100, 100, 100, 120, 120, 120]);
  assert.ok(Math.abs(p.pente - 45) < 0.01); assert.equal(p.or, 'N');
  assert.equal(pente9([1, 2, 3, 4, null, 6, 7, 8, 9]), null);
});

test('passages délicats', () => {
  const n = 41, cum = Array.from({ length: n }, (_, i) => i * 25), pts = cum.map(() => [45, 6]);
  const prof = cum.map((_, i) => ({ z: 2000 + i, pente: i >= 10 && i < 20 ? 38 : 15, zone: 38, or: 'NE' }));
  const r = resume(pts, cum, prof);
  assert.equal(r.max, 38); assert.equal(r.pas.length, 1); assert.equal(r.pas[0].or, 'NE'); assert.equal(r.pas[0].niv, 'hot');
});

test('coordonnées suisses et limites de pays', () => {
  const [e, n] = versLv95(46.951083, 7.438637);
  assert.ok(Math.abs(e - 2600000) < 1 && Math.abs(n - 1200000) < 1);
  const P = [[[[0, 0], [10, 0], [10, 10], [0, 10]], [[4, 4], [6, 4], [6, 6], [4, 6]]]];
  assert.equal(dedans(2, 2, P), true); assert.equal(dedans(5, 5, P), false); assert.equal(dedans(12, 2, P), false);
});
