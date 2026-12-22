import test from 'node:test';
import assert from 'node:assert/strict';
import { lireGpx, couperAuxNuits } from '../public/lib/gpx.js';
import { versDossier, totaux } from '../public/lib/dossier.js';
import { verifier, jourVide } from '../public/lib/stock.js';
import { mince } from '../src/c2c.js';
import worker, { lireItineraire } from '../src/worker.js';
import { sentier } from './outils.js';

const gpx = (pts, t) => `<?xml version="1.0"?><gpx version="1.1"><metadata><name>fichier</name></metadata><trk><name>Tour &amp; col</name><trkseg>${pts.map((p, i) => `<trkpt lat="${p[0]}" lon="${p[1]}"><ele>1</ele>${t ? `<time>${new Date(t(i)).toISOString()}</time>` : ''}</trkpt>`).join('')}</trkseg></trk></gpx>`;

test('lecture GPX et coupure à la nuit', () => {
  const s = sentier(200), [t] = lireGpx(gpx(s, (i) => 1.7e12 + i * 6e4 + (i >= 120 ? 14 * 3600e3 : 0)));
  assert.equal(t.nom, 'Tour & col'); assert.equal(t.pts.length, 200);
  assert.deepEqual(couperAuxNuits(t).map((m) => m.pts.length), [120, 80]);
  assert.equal(couperAuxNuits(lireGpx(gpx(s))[0]).length, 1);
  assert.throws(() => lireGpx('<html></html>'), /pas un GPX/);
  assert.throws(() => lireGpx('<gpx></gpx>'), /Aucune trace/);
  assert.equal(lireGpx('<gpx><rte><name>r</name><rtept lat="45" lon="6"/><rtept lat="45.1" lon="6"/></rte></gpx>')[0].pts.length, 2);
});

const raid = (o = {}) => ({ id: 'abc', titre: '<b>x</b>', depart: '2027-03-27', options: [{ nom: 'A<script>', resume: '', glacier: false, source: { type: 'manuel' }, jours: [{ ...jourVide('Montée'), up: 900, texte: '<img src=x onerror=alert(1)>', nuit: { nom: 'Refuge "X"' } }, { ...jourVide('Descente'), ...o }] }] });

test('dossier : textes échappés, dates, total seulement s\'il est complet', () => {
  const D = versDossier(raid()), s = JSON.stringify(D);
  assert.ok(!s.includes('<script>') && !s.includes('<img')); assert.match(D.sub, /27 mars/); assert.match(D.sub, /28 mars/);
  assert.equal(totaux(raid().options[0]).up, null, 'un jour sans D+ : pas de total trompeur');
  assert.equal(totaux(raid({ up: 100 }).options[0]).up, 1000);
  assert.equal(D.sansIA, true);
});

test('fichier importé : remis en forme', () => {
  const r = raid(); r.id = '"><x'; r.options[0].jours[0].up = '<b>'; r.options[0].jours[0].traces = [[['a', 1], [45, 6], [45.1, 6]]];
  r.options[0].jours[0].calc = { prof: [['<i>', 1]], ter: { pas: [{ or: '<b>', niv: 'x', n: '<b>' }], src: '<b>' } };
  const v = verifier(r), j = v.options[0].jours[0];
  assert.match(v.id, /^[a-z0-9]+$/); assert.equal(j.up, null); assert.equal(j.traces[0].length, 2);
  assert.ok(!JSON.stringify(j.calc).includes('<'));
  assert.throws(() => verifier({}), /pas un raid/);
});

const doc = { document_id: 5, locales: [{ lang: 'fr', title: 'T', title_prefix: 'P', description: 'd' }], geometry: { geom_detail: JSON.stringify({ type: 'LineString', coordinates: [[731446.98, 5623536.81], [731500, 5623600]] }) }, associations: { waypoints: [{ document_id: 1, waypoint_type: 'hut', elevation: 2000, locales: [{ lang: 'fr', title: 'Refuge' }], geometry: { geom: '{"type":"Point","coordinates":[731446.98,5623536.81]}' } }] } };

test('réduction d\'un itinéraire', () => {
  const m = mince(doc);
  assert.equal(m.titre, 'P : T'); assert.ok(Math.abs(m.traces[0][0][0] - 45.018) < 0.01 && Math.abs(m.traces[0][0][1] - 6.571) < 0.01);
  assert.equal(m.points[0].nom, 'Refuge');
  assert.deepEqual(mince({ document_id: 1, locales: [] }).traces, []);
});

test('relais : fusion suivie, adresses libres refusées', async () => {
  const vus = [], r = await lireItineraire(4, async (u) => { vus.push(u); return Response.json(u.endsWith('/4') ? { redirects_to: 5 } : doc); });
  assert.equal(r.id, 5); assert.equal(vus.length, 2);
  const env = { ASSETS: { fetch: () => new Response('page') } }, get = (p) => worker.fetch(new Request(`https://x.dev${p}`), env);
  assert.equal((await get('/api/topo/camptocamp/https://exemple.org')).status, 404);
  assert.equal((await get('/api/topo/camptocamp/12a')).status, 404);
  assert.equal(await (await get('/')).text(), 'page');
});
