import test from 'node:test';
import assert from 'node:assert/strict';
import { Partage, routePartage, lireSaisie } from '../src/partage.js';
import { verifier, jourVide } from '../public/lib/stock.js';
import { versDossier } from '../public/lib/dossier.js';
import { nuits, versSaisies } from '../public/lib/partage.js';

const memoire = () => { const m = new Map(); return { m, get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { for (const [a, b] of typeof k === 'string' ? [[k, v]] : Object.entries(k)) m.set(a, structuredClone(b)); }, deleteAll: async () => m.clear(), setAlarm: async (t) => { m.alarme = t; }, deleteAlarm: async () => { m.alarme = null; } }; };
const espace = () => { const T = new Map(); return { T, idFromName: (n) => n, get: (n) => { if (!T.has(n)) { const s = memoire(); T.set(n, { s, o: new Partage({ storage: s }) }); } return { fetch: (r) => T.get(n).o.fetch(r) }; } }; };
const raid = () => verifier({ id: 'abc', titre: 'Essai', depart: '2027-03-27', partage: { id: 'a'.repeat(32), cle: 'b'.repeat(32) }, options: [{ id: 'opt1', nom: 'A', source: { type: 'manuel' }, jours: [{ ...jourVide('J1'), nuit: { nom: 'Refuge  X' } }, jourVide('J2')] }] });
const outil = (frein) => { const E = espace(); return { E, f: async (chemin, methode = 'GET', corps, cle) => { const r = await routePartage(new Request(`https://x${chemin}`, { method: methode, headers: cle ? { 'x-cle': cle } : {}, body: corps === undefined ? undefined : JSON.stringify(corps) }), chemin, E, frein); return r && { s: r.status, j: await r.json() }; } }; };
const place = (x = {}) => ({ o: 'opt1', iso: '2027-03-27', ref: 'Refuge X', fc: 'ok', t: '4 places', par: 'Alex', vu: null, ...x });

test('partage : création, lecture, modification réservée à l\'auteur, effacement', async () => {
  const { E, f } = outil(), c = await f('/api/partage', 'POST', raid());
  assert.equal(c.s, 201); assert.match(c.j.id, /^[0-9a-f]{32}$/); assert.notEqual(c.j.id, c.j.cle);
  const u = `/api/partage/${c.j.id}`, l = await f(u);
  assert.equal(l.j.raid.titre, 'Essai'); assert.ok(!JSON.stringify(l.j).includes(c.j.cle)); assert.equal(l.j.raid.partage, undefined);
  assert.equal((await f(u, 'PUT', raid())).s, 403); assert.equal((await f(u, 'DELETE', undefined, 'c'.repeat(32))).s, 403);
  assert.equal((await f(u, 'PUT', { ...raid(), titre: 'Neuf' }, c.j.cle)).j.v, 2); assert.equal((await f(u)).j.raid.titre, 'Neuf');
  assert.equal((await f(u, 'PUT', { n: 1 }, c.j.cle)).s, 400);
  const jours = (E.T.get(c.j.id).s.m.alarme - Date.parse('2027-03-27')) / 864e5; assert.ok(jours >= 90);
  assert.equal((await f(u, 'DELETE', undefined, c.j.cle)).s, 200); assert.equal((await f(u)).s, 404);
});

test('partage : adresses inconnues, raid trop lourd, trop d\'écritures', async () => {
  const { f } = outil();
  assert.equal(await f('/api/partage/abc'), null); assert.equal((await f(`/api/partage/${'0'.repeat(32)}`)).s, 404);
  const gros = raid(); gros.options = Array.from({ length: 90 }, () => ({ ...gros.options[0], resume: 'x'.repeat(20000) }));
  assert.equal((await f('/api/partage', 'POST', gros)).s, 413);
  assert.equal((await outil({ limit: async () => ({ success: false }) }).f('/api/partage', 'POST', raid())).s, 429);
});

test('places : saisie sans compte, conflit signalé, retour à l\'info trouvée', async () => {
  const { f } = outil(), c = await f('/api/partage', 'POST', raid()), u = `/api/partage/${c.j.id}/places`;
  const a = await f(u, 'PUT', place()); assert.equal(a.s, 200); assert.equal(a.j.places[0].par, 'Alex');
  const b = await f(u, 'PUT', place({ par: 'Sam', fc: 'hot' })); assert.equal(b.s, 409); assert.match(b.j.erreur, /Alex/); assert.equal(b.j.places.length, 1);
  const d = await f(u, 'PUT', place({ par: 'Sam', fc: 'hot', vu: b.j.places[0].le })); assert.equal(d.j.places.length, 1); assert.equal(d.j.places[0].fc, 'hot');
  assert.equal((await f(u, 'PUT', place({ par: ' ' }))).s, 400); assert.equal((await f(u, 'PUT', place({ fc: 'x' }))).s, 400);
  assert.equal((await f(u, 'PUT', place({ fc: '', vu: d.j.places[0].le }))).j.places.length, 0);
  assert.equal(lireSaisie(place({ t: 'x'.repeat(200) })).t.length, 80);
});

test('places : rattachées à l\'option, à la date et au refuge, pas à la position', () => {
  const r = raid(); r.options.unshift({ ...r.options[0], id: 'opt0', jours: [jourVide('J1')] });
  const P = [{ ...place(), le: '2026-12-23T10:00:00Z' }], S = () => versSaisies(nuits(r, versDossier(r)), P);
  assert.deepEqual(S().map((x) => [x.r, x.iso, x.fc]), [['o2', '2027-03-27', 'ok']]);
  r.depart = '2027-03-28'; assert.equal(S().length, 0);
  r.depart = ''; assert.equal(nuits(r, versDossier(r)).flat().length, 0);
});

test('options : numéro gardé, doublons séparés', () => {
  const o = raid().options[0], v = verifier({ options: [o, o, { ...o, id: '<b>' }, { ...o, id: undefined }] });
  assert.equal(v.options[0].id, 'opt1'); assert.equal(new Set(v.options.map((x) => x.id)).size, 4); assert.ok(v.options.every((x) => typeof x.id === 'string' && x.id !== 'undefined'));
});
