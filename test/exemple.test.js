import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifier } from '../public/lib/stock.js';
import { versDossier } from '../public/lib/dossier.js';
import { versGpx } from '../public/lib/preparation.js';
import { controleTrace } from '../public/lib/geo.js';

const brut = readFileSync(new URL('../public/exemple.json', import.meta.url), 'utf8'), raid = verifier(JSON.parse(brut)), jours = raid.options[0].jours;

test('exemple : lu sans perte, cinq jours tracés et un repli', () => {
  assert.deepEqual(raid, JSON.parse(brut)); assert.equal(raid.valide, raid.options[0].id); assert.equal(jours.length, 5);
  assert.ok(jours.every((j) => j.traces[0]?.length > 100 && j.origine?.licence)); assert.equal(jours[1].variantes.filter((v) => v.repli).length, 1);
  assert.ok(jours.every((j) => !j.texte || j.ia.includes('texte')));
});

test('exemple : ni téléphone, ni mail, ni dossier privé, ni reprise de Gulliver', () => {
  assert.doesNotMatch(brut, /[\w.]+@[\w.]+|\+\d\d[ \d]{6,}|drive\.google|tricount\.com|gulliver|partage|n° ?\d{5}/i);
});

test('sources des traces : seuls les itinéraires camptocamp sont attribués à leurs contributeurs, le repli est cité', () => {
  const D = versDossier(raid, raid.options.map(() => ({}))).raids[0].days;
  assert.doesNotMatch(D[0].origin, /Contributeurs camptocamp/); assert.match(D[2].origin, /Giancarlo Langini.*CC BY-NC-ND/);
  assert.match(D[1].origin, /Repli : .*OpenStreetMap.*ODbL/);
});

test('tracé approché : à emporter et annoncé, pentes gardées ; une grille reste exclue', () => {
  const o = raid.options[0], g = versGpx(raid, o);
  assert.deepEqual([...g.matchAll(/<trk><name>(J\d)[^<]*?( \(tracé approché\))?<\/name>/g)].map((m) => [m[1], !!m[2]]), [['J1', false], ['J2', true], ['J3', true], ['J4', true], ['J5', false]]);
  assert.match(versGpx(raid, o, [1], 'albrunrepli'), /<desc>Tracé approché.*glace/); assert.ok(jours[1].calc.ter.max >= 43);
  const grille = Array.from({ length: 40 }, (_, i) => [46 + i * 0.0012, 8]); assert.equal(controleTrace(grille).approche, false);
});
