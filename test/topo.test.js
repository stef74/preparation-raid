import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decouper, denivele, depuisCamptocamp, numeroCamptocamp, arrivee, liens } from '../public/lib/topo.js';
import { sentier } from './outils.js';

const cerces = JSON.parse(readFileSync(new URL('./donnees/cerces.json', import.meta.url)));
const etape = (id) => ({ id, titre: `Étape ${id}`, resume: '', description: '', up: 900, dn: 800, altMax: 2800, cot: '2.2 E1', points: [], licence: null, traces: id === 1621630 ? [sentier(300)] : [] });

test('raid entier : jours, nuits, D+ et trace du jour lié', async () => {
  const { option, avis } = await depuisCamptocamp(1621132, async (id) => (id === 1621132 ? cerces : etape(id)));
  assert.equal(option.jours.length, 6);
  assert.deepEqual(option.jours.map((j) => j.nuit?.nom ?? null), ['Refuge de Buffère', 'Refuge du Chardonnet', 'Refuge de Terre Rouge', 'Refuge I Re Magi', 'Refuge de Laval', null]);
  assert.deepEqual(option.jours.map((j) => j.up), [480, 1400, 1100, 1100, 1300, 1000]);
  assert.equal(option.jours[0].titre, 'Montée au refuge Buffère');
  assert.equal(option.jours[3].traces.length, 1);
  assert.deepEqual(option.jours[4].passages.map((p) => p.nom), ['Pic du Lac Blanc']);
  assert.equal(avis.filter((a) => /pas de trace/.test(a)).length, 5);
});

test('un lien illisible n\'empêche pas l\'import', async () => {
  const { option, avis } = await depuisCamptocamp(1621132, async (id) => { if (id !== 1621132) throw new Error('502'); return cerces; });
  assert.equal(option.jours.length, 6);
  assert.ok(avis.some((a) => /n'a pas pu être lu/.test(a)));
});

test('trace du raid coupée à ses nuits', async () => {
  const t = sentier(900), p = (i, nom) => ({ id: i, nom, type: 'hut', alt: 2000, lat: t[i][0], lon: t[i][1] });
  const topo = { ...cerces, description: 'J1 : montée au refuge Alpha\nJ2 : refuge Bêta\nJ3 : descente', points: [p(300, 'Refuge Alpha'), p(600, 'Refuge Bêta')], traces: [t] };
  const { option } = await depuisCamptocamp(1, async () => topo);
  assert.deepEqual(option.jours.map((j) => j.traces[0].length), [301, 301, 300]);
});

test('formes de titres de jour', () => {
  const n = (s) => decouper(s).map((j) => j.n);
  assert.deepEqual(n('##### J1 Départ\ntexte\n##### J2 Traversée'), [1, 2]);
  assert.deepEqual(n('**Jour 1:** a\n**Jour 2:** b\n**Jour 3:** c'), [1, 2, 3]);
  assert.deepEqual(n('## Premier jour : a\n## Deuxième jour : b'), [1, 2]);
  assert.deepEqual(n('**Primo giorno.**\nx\n**Secondo giorno.**\ny'), [1, 2]);
  assert.deepEqual(n('1er jour\nx\n2ème jour\ny'), [1, 2]);
  assert.deepEqual(n('J1 : a\nJ3 possible en option\nJ2 : b'), [1, 2]);
  assert.deepEqual(n('Montée en S\nDescente en N'), []);
  assert.deepEqual(n('Jours 2 jours suffisent'), []);
});

test('dénivelés écrits de plusieurs façons', () => {
  assert.equal(denivele('Montée D+ 480 m'), 480);
  assert.equal(denivele('D + 1 100 m'), 1100);
  assert.equal(denivele('Traversée + 1350 m / - 1450 m'), 1350);
  assert.equal(denivele('Traversée + 1350 m / - 1450 m', '-'), 1450);
  assert.equal(denivele('une montée de 700 m'), null);
  assert.equal(denivele('1300 m de montée'), 1300);
});

test('arrivée, liens et adresse', () => {
  assert.equal(arrivee('Alpe Dèvero → BinntalHütte'), 'BinntalHütte');
  assert.equal(arrivee('Traversée Refuge Jervis - Col Selliere - Refuge du Viso + 1100 m / – 400 m'), 'Refuge du Viso');
  assert.equal(arrivee('Traversée du col - versant nord'), null);
  assert.deepEqual(liens('[a](/routes/12/fr/x) [[routes/34|b]] routes/12'), [12, 34]);
  assert.equal(numeroCamptocamp('https://www.camptocamp.org/routes/1621132/fr/tour'), 1621132);
  assert.equal(numeroCamptocamp('https://exemple.org/routes/1621132'), null);
});

test('la description d’un jour ne commence pas par la ponctuation du topo', async () => {
  const { option } = await depuisCamptocamp(1621132, async (id) => (id === 1621132 ? cerces : etape(id)));
  for (const j of option.jours) assert.doesNotMatch(j.texte, /^[\s:–—-]/);
});
