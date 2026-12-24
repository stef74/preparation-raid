import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { Partage, routePartage } from '../src/partage.js';
import { fusionner, empreintes } from '../public/lib/fusion.js';
import { verifier, jourVide } from '../public/lib/stock.js';
import { versDossier } from '../public/lib/dossier.js';
import { sentier } from './outils.js';

const memoire = () => { const m = new Map(); return { get: async (k) => structuredClone(m.get(k)), put: async (k, v) => { for (const [a, b] of typeof k === 'string' ? [[k, v]] : Object.entries(k)) m.set(a, structuredClone(b)); }, deleteAll: async () => m.clear(), setAlarm: async () => {}, deleteAlarm: async () => {} }; };
const espace = () => { const T = new Map(); return { idFromName: (n) => n, get: (n) => { if (!T.has(n)) T.set(n, new Partage({ storage: memoire() })); return { fetch: (r) => T.get(n).fetch(r) }; } }; };
const jours = () => [{ ...jourVide('Montée'), up: 900, nuit: { nom: 'Refuge X' } }, jourVide('')];
const raid = () => verifier({ id: 'abc', titre: 'Essai', depart: '2027-03-27', options: [{ id: 'opt1', nom: 'A', source: { type: 'manuel' }, jours: jours() }] });

const R = 20037508.34, merc = ([la, lo]) => [(lo * R) / 180, (Math.log(Math.tan(((90 + la) * Math.PI) / 360)) / Math.PI) * R];
const c2c = { 'routes/555': { document_id: 555, locales: [{ lang: 'fr', title: 'Montée au refuge', description: 'Texte' }], height_diff_up: 800, height_diff_down: 10, elevation_max: 2400, ski_rating: '2.1', geometry: { geom_detail: JSON.stringify({ type: 'LineString', coordinates: sentier(200).map(merc) }) }, license: { id: 'CC-BY-SA-3.0', url: 'https://x' } },
  'waypoints/77': { document_id: 77, waypoint_type: 'hut', elevation: 2076, locales: [{ lang: 'fr', title: 'Refuge de Buffère' }], geometry: { geom: JSON.stringify({ type: 'Point', coordinates: merc([45.02, 6.57]) }) } } };
globalThis.fetch = async (u) => { const k = String(u).replace('https://api.camptocamp.org/', ''); return c2c[k] ? Response.json(c2c[k]) : new Response('{}', { status: 404 }); };

async function preparer() {
  const E = espace(), ctx = { exports: { Partage: E } }, env = {};
  const api = async (chemin, methode, corps, entetes = {}) => { const r = await routePartage(new Request(`https://x${chemin}`, { method: methode, headers: entetes, body: corps && JSON.stringify(corps) }), chemin, E); return { s: r.status, j: await r.json() }; };
  const { id, cle } = (await api('/api/partage', 'POST', raid())).j, prive = (await api(`/api/partage/${id}/acces-ia`, 'PUT', {}, { 'x-cle': cle })).j.cle, lien = `https://x/?ia=${id}-${prive}`;
  const rpc = async (method, params, entetes = {}) => { const r = await worker.fetch(new Request('https://x/mcp', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...entetes }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env, ctx), t = await r.text(), d = t.match(/^data: (.*)$/m); return { s: r.status, ...(t ? JSON.parse(d ? d[1] : t) : {}) }; };
  const outil = async (name, args = {}) => { const { result, error } = await rpc('tools/call', { name, arguments: { lien, ...args } }); if (error) return { erreur: error.message }; const t = result.content[0].text; return result.isError ? { erreur: t } : JSON.parse(t); };
  return { api, id, cle, prive, lien, rpc, outil, lire: async () => (await api(`/api/partage/${id}`, 'GET')).j };
}

test('connecteur : ouverture, liste des outils, lien refusé', async () => {
  const P = await preparer();
  const i = await P.rpc('initialize', { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  assert.equal(i.result.serverInfo.name, 'preparation-raid'); assert.match(i.result.instructions, /N'invente rien/);
  const L = (await P.rpc('tools/list', {})).result.tools;
  assert.deepEqual(L.map((t) => t.name), ['lire_raid', 'chercher_camptocamp', 'lire_topo', 'importer_topo', 'ajouter_option', 'completer_jour', 'courses_proches', 'ajouter_variante']);
  assert.equal(L[0].annotations.readOnlyHint, true); assert.equal(L[4].annotations.readOnlyHint, false);
  assert.match((await P.outil('lire_raid', { lien: 'https://x/dossier?partage=abc' })).erreur, /lien privé/);
  assert.match((await P.outil('lire_raid', { lien: `${P.id}-${P.cle}` })).erreur, /plus valable/);
});

test('connecteur : l\'IA complète sans écraser, avec marque et sources réelles', async () => {
  const P = await preparer(), l = await P.outil('lire_raid');
  assert.equal(l.options[0].jours[0].nuit, 'Refuge X');
  assert.match((await P.outil('completer_jour', { option: 'opt1', jour: 1, up: 1200, texte: 'T' })).erreur, /Déjà rempli.*D\+/);
  assert.equal((await P.lire()).raid.options[0].jours[0].texte, '');
  assert.deepEqual((await P.outil('completer_jour', { option: 'opt1', jour: 1, texte: 'T', itineraire: 555 })).ecrit, ['description', 'trace', 'D−', 'point haut', 'cotation']);
  const j = (await P.lire()).raid.options[0].jours[0];
  assert.deepEqual(j.ia, ['texte']); assert.equal(j.up, 900); assert.equal(j.cot, '2.1'); assert.equal(j.traces[0].length, 200); assert.match(j.origine.url, /555$/);
  assert.ok((await P.outil('completer_jour', { option: 'opt1', jour: 1, texte: 'T2' })).ecrit);
  assert.match((await P.outil('completer_jour', { option: 'opt1', jour: 2, nuit: 'R' })).erreur, /dernier jour/);
  const o = await P.outil('ajouter_option', { nom: 'B', resume: 'Résumé', jours: [{ titre: 'J1', nuit_id: 77 }, { titre: 'J2', up: 300 }] });
  assert.deepEqual(o.sans_trace, [1, 2]);
  const r = (await P.lire()).raid.options[1]; assert.equal(r.jours[0].nuit.nom, 'Refuge de Buffère'); assert.ok(Math.abs(r.jours[0].nuit.lat - 45.02) < 1e-4); assert.deepEqual(r.jours[1].ia, ['titre', 'up']);
  const D = versDossier({ ...(await P.lire()).raid }); assert.equal(D.avecIA, true); assert.match(D.raids[1].lede, /class="ia".*Résumé/);
  assert.ok((await P.outil('ajouter_option', { nom: 'C', texte: 'mal nommé', jours: [{ titre: 'x' }] })).erreur); assert.equal((await P.lire()).raid.options.length, 2); assert.match(D.raids[1].days[1].desc, /✦ IA.*titre, D\+/s); assert.match(D.raids[1].src, /écrites par une IA/);
  // Un texte de l'IA n'est pas attribué à camptocamp.
  const c = raid(); c.options[0].source = { type: 'camptocamp', url: 'https://www.camptocamp.org/routes/1', licence: { id: 'CC-BY-SA-3.0', url: 'https://x' } }; c.options[0].jours[0].texte = 'T';
  assert.match(versDossier(c).raids[0].days[0].desc, /camptocamp/); c.options[0].jours[0].ia = ['texte']; assert.doesNotMatch(versDossier(c).raids[0].days[0].desc, /camptocamp/);
  assert.equal(versDossier(raid()).avecIA, false);
});

test('connecteur : l\'IA propose une variante, la personne choisit', async () => {
  const P = await preparer(), a = { option: 'opt1', jour: 2, itineraire: 555 };
  assert.equal((await P.outil('ajouter_variante', a)).trace, true); assert.match((await P.outil('ajouter_variante', a)).erreur, /déjà dans ce jour/);
  const v = (await P.lire()).raid.options[0].jours[1].variantes[0]; assert.deepEqual(v.ia, ['choix']); assert.equal(v.repli, false); assert.equal(v.up, 800); assert.equal(v.traces[0].length, 200);
  assert.match((await P.outil('courses_proches', { option: 'opt1', jour: 1 })).erreur, /aucune position/); assert.equal((await P.outil('lire_raid')).options[0].jours[1].variantes[0].trace, true);
});

test('connecteur : accès coupé, clé de l\'IA limitée', async () => {
  const P = await preparer(), u = `/api/partage/${P.id}`;
  assert.equal((await P.api(u, 'DELETE', undefined, { 'x-cle': P.prive })).s, 403); assert.equal((await P.api(u, 'PUT', raid(), { 'x-cle': P.prive })).s, 403);
  assert.equal((await P.api(`${u}/acces-ia`, 'PUT', {}, { 'x-cle': P.prive })).s, 403);
  await P.api(`${u}/acces-ia`, 'DELETE', undefined, { 'x-cle': P.cle }); assert.match((await P.outil('lire_raid')).erreur, /plus valable/);
});

test('synchronisation : version périmée refusée, fusion par option et par jour', async () => {
  const P = await preparer(), u = `/api/partage/${P.id}`, base = empreintes(raid());
  await P.outil('completer_jour', { option: 'opt1', jour: 2, titre: 'Descente' }); await P.outil('ajouter_option', { nom: 'B', jours: [{ titre: 'x' }] });
  const local = raid(); local.titre = 'Neuf'; local.options[0].jours[0].up = 1000;
  const c = await P.api(u, 'PUT', local, { 'x-cle': P.cle, 'x-version': '1' }); assert.equal(c.s, 409); assert.equal(c.j.v, 3);
  const f = fusionner(local, c.j.raid, base);
  assert.equal(f.titre, 'Neuf'); assert.equal(f.options[0].jours[0].up, 1000); assert.equal(f.options[0].jours[1].titre, 'Descente'); assert.equal(f.options.length, 2);
  assert.equal((await P.api(u, 'PUT', f, { 'x-cle': P.cle, 'x-version': '3' })).j.v, 4);
  // Option retirée ici : elle ne revient pas.
  assert.equal(fusionner({ ...f, options: [f.options[0]] }, f, empreintes(f)).options.length, 1);
});
