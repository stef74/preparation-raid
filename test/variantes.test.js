import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import worker from '../src/worker.js';
import { autour } from '../src/c2c.js';
import { aLire, carnet, miseEnPage } from '../public/lib/carnet.js';
import { aDecider, proche } from '../public/lib/calendrier.js';
import { empreintes } from '../public/lib/fusion.js';
import { aFaire, extras, fichiersPack, versGpx } from '../public/lib/preparation.js';
import { versDossier } from '../public/lib/dossier.js';
import { jourVide, verifier } from '../public/lib/stock.js';
import { centres, depuisTopo, echanger, face, orientations, parcoursDuJour } from '../public/lib/variantes.js';
import { zip } from '../public/lib/zip.js';
import { sentier } from './outils.js';

const T = { id: 429682, titre: 'Mittelberg', up: 700, dn: 700, altMax: 2836, cot: '2.3', or: ['N', 'NE'], traces: [sentier(120, 45.1)], licence: { id: 'CC-BY-SA-3.0', url: 'https://creativecommons.org/x' } };
const raid = (x = {}) => verifier({ id: 'abc', titre: 'Essai', depart: '2026-12-26', valide: 'opt1', options: [{ id: 'opt1', nom: 'Tour', source: { type: 'manuel' }, jours: [
  { ...jourVide('Montée'), traces: [sentier(200)], nuit: { nom: 'Refuge X', lat: 45, lon: 6.6 } },
  { ...jourVide('Albrunpass'), up: 500, max: 2409, texte: 'Mon texte', topos: [{ url: 'https://www.camptocamp.org/routes/264997', nom: 'Albrun' }], nuit: { nom: 'Refuge Y' }, variantes: [{ ...depuisTopo(T), id: 'var1' }, { ...depuisTopo({ ...T, id: 51457, titre: 'Corbernas <b>', traces: [] }), id: 'var2', repli: true }] }, jourVide('Descente')] }], ...x });

test('variantes : un seul repli, valeurs bornées, anciennes empreintes inchangées', () => {
  const r = raid(), j = r.options[0].jours[1]; assert.deepEqual(parcoursDuJour(j).map((p) => p.role), ['Prévu', 'Repli', 'Variante']); assert.deepEqual(j.variantes[0].or, ['N', 'NE']);
  const d = structuredClone(r); d.options[0].jours[1].variantes.forEach((v) => { v.repli = true; v.or = ['N', 'x']; }); assert.deepEqual(verifier(d).options[0].jours[1].variantes.map((v) => [v.repli, v.or.length]), [[true, 1], [false, 1]]);
  const e = empreintes(r).opt1; j.variantes = []; assert.notEqual(empreintes(r).opt1[2], e[2]); assert.equal(empreintes(r).opt1[1], e[1]);
  // Empreinte calculée par la version précédente de l'appli pour un jour vide.
  assert.equal(empreintes(verifier({ id: 'abc', options: [{ id: 'opt1', jours: [{}] }] })).opt1[1], '1oi3x6thwadm');
});

test('variantes : échange avec le parcours prévu, sans toucher à la nuit', () => {
  const j = raid().options[0].jours[1], v = j.variantes[0]; j.ia = ['nuit']; v.ia = ['choix'];
  echanger(j, v); assert.equal(j.titre, 'Mittelberg'); assert.equal(j.nuit.nom, 'Refuge Y'); assert.deepEqual(j.ia, ['nuit']); assert.equal(v.titre, 'Albrunpass'); assert.equal(v.texte, 'Mon texte'); assert.deepEqual(v.ia, []);
  assert.deepEqual(centres(raid().options[0], 1), ['45.00,6.60']); assert.deepEqual(centres(raid().options[0], 2), []);
});

test('bulletin en face d\'un parcours : des faits, jamais un feu vert', () => {
  const v = raid().options[0].jours[1].variantes[0], b = { n: 3, seuil: 2200, haut: 3, bas: 2, or: ['N', 'E'] };
  assert.match(face(v, b), /Danger 3 au point haut<br><b>N<\/b> cité par/); assert.match(face({ ...v, max: 2000, or: ['S'] }, b), /Danger 2.*parcours : S ; bulletin : N, E/); assert.match(face({ ...v, or: [] }, b), /inconnue/); assert.match(face({ ...v, max: null }, b), /3 au-dessus de/);
  assert.equal(face(v, null), '–');
  // Cas réel : la fiche dit ouest, le titre dit nord-est.
  const o = (titre, or = []) => orientations({ titre, or }).join(); assert.equal(o('Monte Corbernas : Versant NE par Crampiolo', ['W']), 'NE,W'); assert.equal(o('Pizzo Bandiera : canale SE da Devero'), 'SE'); assert.equal(o('Face nord-ouest'), 'NW'); assert.equal(o('Versante e discesa'), ''); assert.equal(o('Versante E'), 'E'); assert.equal(o('Versant en boucle'), ''); assert.equal(o('Couloir sommital'), '');
});

test('calendrier : J-3 et choix du soir à l\'heure de Paris', () => {
  const r = raid(), t = (s) => new Date(s);
  assert.equal(proche(r, t('2026-12-22T22:00:00Z')), false); assert.equal(proche(r, t('2026-12-22T23:30:00Z')), true); assert.equal(proche({ depart: '' }), false);
  assert.equal(aDecider(r, 3, t('2026-12-25T08:00:00Z')), null); assert.deepEqual(aDecider(r, 3, t('2026-12-25T17:00:00Z')), { k: 0, demain: true }); assert.deepEqual(aDecider(r, 3, t('2026-12-27T07:00:00Z')), { k: 1, demain: false }); assert.equal(aDecider(r, 3, t('2026-12-28T17:00:00Z')), null);
  const o = r.options[0], X = (s, C) => extras(r, o, { t: t(s), C }), soir = X('2026-12-26T17:00:00Z', { jours: [null, { b: { n: 3, seuil: null, or: ['N'], sit: [], nom: 'Zone', url: 'https://x', fin: '2026-12-26T16:00:00Z' } }] });
  assert.deepEqual(X('2026-12-01T12:00:00Z').map((x) => x.at), ['j2']); assert.deepEqual(X('2026-12-23T12:00:00Z').map((x) => x.h), ['Pack de départ', 'Parcours du jour']);
  assert.match(soir[0].h, /Demain, J2/); assert.match(soir[0].html, /s'arrête avant ce jour/); assert.match(soir[0].html, /Corbernas &lt;b&gt;/); assert.match(soir[0].html, /data-dl="gpx-1-var1"/); assert.doesNotMatch(JSON.stringify(soir), /undefined|NaN/);
  assert.match(aFaire(r, o).join('|'), /Compléter : trajet/); assert.equal(versDossier(r).raids[0].days[1].tracks.length, 0);
});

test('pack : un GPX par parcours dans une archive lisible', () => {
  const r = raid(), o = r.options[0], F = fichiersPack(r, o, [['carnet.html', 'é']]); assert.deepEqual(F.map((f) => f[0]), ['gpx/j1-montee.gpx', 'gpx/j2-variante-mittelberg.gpx', 'carnet.html']);
  assert.match(versGpx(r, o, [1], 'var1'), /J2 Mittelberg/); assert.equal(versGpx(r, o, [1]), null);
  const d = mkdtempSync(join(tmpdir(), 'zip-')), z = join(d, 'a.zip'); writeFileSync(z, zip(F));
  assert.equal(execFileSync('python3', ['-Ic', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),len(z.namelist()),z.read("carnet.html").decode())', z], { encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf8' } }).trim(), 'None 3 é');
});

test('carnet : texte mot pour mot, licence, pas de répétition ni de code injecté', () => {
  assert.equal(miseEnPage('##Accès\r\nPar [[routes/12/fr|le col]] <script>\r\nsuite\r\n\r\n- un\r\n- **deux**\r\n[img=1]x[/img][a](javascript:x)'), '<h5>Accès</h5><p>Par <a href="https://www.camptocamp.org/routes/12">le col</a> &lt;script&gt;<br>suite</p><ul><li>un</li><li><b>deux</b></li></ul><p>[a](javascript:x)</p>');
  const r = raid(), o = r.options[0]; o.jours[2].topos = [{ url: 'https://www.camptocamp.org/routes/264997', nom: '' }]; assert.deepEqual(aLire(o), [264997, 51457, 429682]);
  const H = carnet(r, o, new Map([[264997, { titre: 'Albrun', resume: '', description: 'Texte exact.', remarques: '', lang: 'it', licence: { id: 'CC-BY-SA-3.0', url: 'https://l', auteurs: 'https://www.camptocamp.org/h' } }], [51457, null], [429682, { titre: 'M', description: '' }]]));
  assert.match(H, /Texte exact\./); assert.match(H, /mot pour mot, en italien/); assert.match(H, /href="https:\/\/www.camptocamp.org\/h">Auteurs/); assert.match(H, /Albrun : voir J2/); assert.match(H, /Topo non lu/); assert.match(H, /pas de texte sur camptocamp/); assert.match(H, /Mon texte/); assert.doesNotMatch(H, /undefined|NaN|null/);
});

test('courses proches : triées par distance, position contrôlée par le relais', async () => {
  let u; const M = 20037508.34, doc = (id, x, y) => ({ document_id: id, locales: [{ lang: 'fr', title: `T${id}` }], orientations: ['N'], geometry: { geom: JSON.stringify({ type: 'Point', coordinates: [x, y] }) } }), y0 = (Math.log(Math.tan((136.32 * Math.PI) / 360)) / Math.PI) * M, x0 = (8.25 / 180) * M;
  const L = await autour(46.32, 8.25, async (a) => { u = a; return Response.json({ total: 2, documents: [doc(2, x0 + 5000, y0), doc(1, x0, y0 + 1000), { document_id: 3, locales: [] }] }); });
  assert.deepEqual(L.map((x) => x.id), [1, 2]); assert.ok(Math.abs(L[0].d - 691) < 3); assert.match(u, /bbox=\d+,\d+,\d+,\d+&act=skitouring/);
  assert.equal((await worker.fetch(new Request('https://x/api/topo/camptocamp/autour/99.00,8.25'), {}, {})).status, 400); assert.equal((await worker.fetch(new Request('https://x/api/topo/camptocamp/autour/https://a'), {}, {})).status, 404);
});
