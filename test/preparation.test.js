import test from 'node:test';
import assert from 'node:assert/strict';
import { aFaire, fiche, infos, liensUtiles, versGpx } from '../public/lib/preparation.js';
import { versDossier } from '../public/lib/dossier.js';
import { lireGpx } from '../public/lib/gpx.js';
import { fusionner, empreintes } from '../public/lib/fusion.js';
import { jourVide, verifier } from '../public/lib/stock.js';
import { sentier } from './outils.js';

const raid = (x = {}) => verifier({ id: 'abc', titre: 'Essai', depart: '2027-03-27', groupe: 6, valide: 'opt1', prep: { rdv: 'Gare <b>7 h</b>' }, options: [{ id: 'opt1', nom: 'Tour & col', source: { type: 'manuel' }, jours: [
  { ...jourVide('Montée'), up: 900, traces: [sentier(200)], nuit: { nom: 'Refuge X', lat: 45, lon: 6.6, alt: 2000 }, passages: [{ nom: 'Col <A>', lat: 45.1, lon: 6.6, alt: 2500 }], calc: { prof: [], pays: 'FR' } },
  { ...jourVide('Traversée'), traces: [[[45, 6], [45.1, 6.1]]], ia: ['titre'] }, jourVide('Descente')] }], ...x });

test('validation : gardée si l\'option existe, perdue sinon ; logistique bornée', () => {
  assert.equal(raid().valide, 'opt1'); assert.equal(raid({ valide: 'autre' }).valide, null); assert.equal(raid({ prep: null }).prep.rdv, '');
  assert.equal(raid({ prep: { rdv: 'x'.repeat(9999), pirate: 1 } }).prep.rdv.length, 3000); assert.equal('pirate' in raid({ prep: { pirate: 1 } }).prep, false);
  const L = raid({ valide: null }), S = raid(); assert.equal(fusionner({ ...L, valide: 'opt1' }, S, empreintes(S)).valide, 'opt1');
});

test('à faire : nuits, places, traces, textes IA', () => {
  const r = raid(), L = aFaire(r, r.options[0]).join('|');
  assert.match(L, /Trouver où dormir : J2/); assert.match(L, /Confirmer les places : .*Refuge X/); assert.match(L, /GPX précis : J2, J3/); assert.match(L, /✦ IA » : J2/); assert.doesNotMatch(L, /rendez-vous|date/);
  assert.doesNotMatch(aFaire(r, r.options[0], [{ fc: 'ok' }]).join('|'), /Refuge X/); assert.match(aFaire(r, r.options[0], [{ fc: 'hot' }]).join('|'), /Pas de place/);
});

test('GPX : relu à l\'identique, sans les traces trop grossières', () => {
  const r = raid(), o = r.options[0], g = versGpx(r, o), T = lireGpx(g);
  assert.equal(T.length, 1); assert.deepEqual(T[0].pts[5].slice(0, 2), o.jours[0].traces[0][5]); assert.match(g, /<name>Tour &amp; col<\/name>/); assert.match(g, /<ele>2500<\/ele><name>Col &lt;A&gt;/); assert.equal(versGpx(r, o, [1]), null);
});

test('logistique et fiche : texte échappé, liens sûrs, applis des pays traversés', () => {
  assert.deepEqual(liensUtiles('Tricount : https://t.co/a\nsans adresse\nhttps://www.x.fr/b\njavascript:alert(1)'), [['Tricount', 'https://t.co/a'], ['x.fr', 'https://www.x.fr/b']]);
  const r = raid(), o = r.options[0], I = infos(r, o), H = JSON.stringify(I);
  assert.match(H, /Gare &lt;b&gt;7 h/); assert.match(H, /Cartes IGN/); assert.doesNotMatch(H, /swisstopo|144/); assert.doesNotMatch(H, /Compléter la logistique/);
  assert.match(JSON.stringify(infos(r, o, { editer: './?raid=abc#prep' })), /Compléter la logistique/);
  const F = fiche(r, o, versDossier(r)); assert.match(F, /Gare &lt;b&gt;/); assert.match(F, /Col &lt;A&gt; 2\u202f500 m/); assert.match(F, /✦ IA/); assert.doesNotMatch(F, /undefined|null|NaN/);
});
