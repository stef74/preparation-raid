import test from 'node:test';
import assert from 'node:assert/strict';
import { parJour, mediane } from '../public/lib/meteo.js';
import { bulletins, resumer, zoneDuPoint } from '../public/lib/bulletins.js';
import { lireQuotidien, proches } from '../public/lib/stations.js';
import { chargerConditions, completer, message, periode, pointHaut, versChoix } from '../public/lib/conditions.js';
import { versDossier } from '../public/lib/dossier.js';
import { jourVide } from '../public/lib/stock.js';
import { mesureSlf } from '../src/worker.js';
import { sentier } from './outils.js';

const heures = (d) => Array.from({ length: 24 }, (_, h) => `${d}T${String(h).padStart(2, '0')}:00`);
const plat = (v) => Array(24).fill(v);

test('météo : médiane des modèles fins, gros modèles seulement en renfort', () => {
  const time = [...heures('2026-12-26'), ...heures('2026-12-27')], x = parJour({
    time, wind_gusts_10m_ecmwf_ifs025: [...plat(40), ...plat(50)], wind_gusts_10m_icon_eu: [...plat(60), ...plat(null)], wind_gusts_10m_icon_d2: [...plat(100), ...plat(null)],
    wind_gusts_10m_icon_global: [...plat(10), ...plat(70)], wind_gusts_10m_gfs_global: [...plat(5), ...plat(5)], snowfall_ecmwf_ifs025: [...plat(0.5), ...plat(0)],
  });
  assert.equal(x['2026-12-26'].raf, 60);
  assert.deepEqual(x['2026-12-26'].modeles, ['ECMWF', 'ICON-EU', 'ICON-D2']);
  assert.equal(x['2026-12-26'].cm, 12);
  assert.equal(x['2026-12-27'].raf, 60, 'ECMWF et ICON, jamais GFS pour les rafales');
  assert.equal(mediane([]), null);
});

const BULL = { bulletinID: 'a', regions: [{ regionID: 'FR-13' }], validTime: { startTime: '2026-12-22T16:00:00+01:00', endTime: '2026-12-23T18:00:00+01:00' }, customData: { MeteoFrance: { avalancheProneLocation: { aspects: ['N', 'NE'] } } },
  dangerRatings: [{ mainValue: 'moderate', elevation: { lowerBound: '2000' }, validTimePeriod: 'earlier' }, { mainValue: 'considerable', elevation: { lowerBound: '2000' }, validTimePeriod: 'later' }, { mainValue: 'moderate', elevation: { upperBound: '2000' } }] };

test('bulletin : le niveau le plus haut de la journée est retenu', () => {
  const r = resumer(BULL);
  assert.deepEqual([r.n, r.haut, r.bas, r.seuil, r.or, r.sit], [3, 3, 2, 2000, ['N', 'NE'], []]);
  const ch = resumer({ ...BULL, dangerRatings: [{ mainValue: 'high' }], avalancheProblems: [{ problemType: 'wind_slab', aspects: ['W', 'N'] }, { problemType: 'cornices', aspects: ['S'] }] });
  assert.deepEqual([ch.n, ch.seuil, ch.or, ch.sit], [4, null, ['N', 'W'], ['ventee']]);
  assert.equal(resumer({ ...BULL, dangerRatings: [{ mainValue: 'no_snow' }] }), null);
});

const carre = (id, p = {}) => ({ properties: { id, ...p }, geometry: { type: 'MultiPolygon', coordinates: [[[[6, 44], [7, 44], [7, 46], [6, 46], [6, 44]]]] } });
test('zone de bulletin : les anciens découpages sont ignorés', () => {
  const F = [carre('vieux', { end_date: '2026-11-01' }), carre('neuf', { start_date: '2026-11-01' })];
  assert.equal(zoneDuPoint(45, 6.5, F, '2026-12-23'), 'neuf');
  assert.equal(zoneDuPoint(47, 6.5, F, '2026-12-23'), null);
});

const TETE = 'NUM_POSTE;NOM_USUEL;LAT;LON;ALTI;AAAAMMJJ;HNEIGEF;NEIGETOTX;NEIGETOT06';
const poste = (id, nom, alt, lat, cm) => cm.map((v, i) => `${id};${nom};${lat};6.6;${alt};202612${14 + i};;${v + 2};${v}`);
const CSV = [TETE, ...poste('1', 'GALIBIER-NIVOSE', 2559, 45.05, [50, 50, 60, 58, 70, 69, 77, 77]), ...poste('2', 'Orelle -S-', 2400, 45.06, [40]), '3;SANS NEIGE;45;6.6;2000;20261221;;;', ''].join('\n');
test('stations : hauteur du matin, neige des 7 jours, postes muets ou anciens écartés', () => {
  const S = lireQuotidien(CSV, '20261210');
  assert.deepEqual(S.map((s) => [s.nom, s.cm, s.n7, s.le]), [['Nivôse Galibier', 77, 30, '2026-12-21'], ['Orelle', 40, null, '2026-12-14']]);
  assert.deepEqual(proches(S, [{ lat: 45.05, lon: 6.6 }], '2026-12-23').map((s) => s.nom), ['Nivôse Galibier']);
  assert.throws(() => lireQuotidien('a;b\n1;2', '20261210'));
});

test('relais SLF : dernière hauteur connue', async () => {
  const m = await mesureSlf('BIN4', async () => Response.json([{ HS: 81.8, measure_date: 'a' }, { HS: null, measure_date: 'b' }]));
  assert.deepEqual(m, { cm: 82, le: 'a' });
});

const raid = (depart) => ({ id: 'abc', titre: 'T', depart, groupe: 6, options: [{ nom: 'A', resume: '', source: { type: 'manuel' }, jours: [
  { ...jourVide('Un'), traces: [sentier(200)], calc: { up: 500, dn: 0, km: 6, max: 2900, pays: 'FR', prof: [[0, 2000, 5], [3, 2900, 32], [6, 2500, 10]], ter: { max: 36, p30: 10, pas: [{ n: 1, max: 36, or: 'N', z1: 2800, long: 200, lat: 45, lon: 6.6 }] } } },
  jourVide('Deux')] }, { nom: 'Sans position', resume: '', source: { type: 'manuel' }, jours: [jourVide('x')] }] });

test('période : dix jours avant le départ, jusqu\'au dernier jour', () => {
  assert.equal(periode(raid(''), '2026-12-23').etat, 'sans-date');
  assert.deepEqual(periode(raid('2027-03-27'), '2026-12-23').des, '2027-03-17');
  assert.equal(periode(raid('2026-12-22'), '2026-12-23').etat, 'ok');
  assert.equal(periode(raid('2026-12-01'), '2026-12-23').etat, 'passe');
  assert.match(message(periode(raid('2027-03-27'), '2026-12-23')), /17\/03/);
});

test('conditions : du chargement au tableau, une source en panne ne bloque pas les autres', async () => {
  const vrai = globalThis.fetch;
  globalThis.fetch = async (u) => {
    u = String(u);
    if (u.includes('open-meteo')) { const time = ['23', '24', '25', '26', '27', '28'].flatMap((d) => heures(`2026-12-${d}`)); return Response.json({ hourly: { time, wind_gusts_10m_ecmwf_ifs025: time.map(() => 62), wind_direction_10m_ecmwf_ifs025: time.map(() => 320), snowfall_ecmwf_ifs025: time.map(() => 0.5), freezing_level_height_icon_global: time.map(() => 3000) } }); }
    if (u.includes('names')) return Response.json({ 'FR-13': 'Thabor <b>' });
    if (u.includes('FR_micro')) return Response.json({ features: [carre('FR-13')] });
    if (u.includes('2026-12-23-FR')) return Response.json({ bulletins: [BULL] });
    if (u.includes('Q_73')) return new Response(new Response(CSV).body.pipeThrough(new CompressionStream('gzip')));
    return new Response('', { status: 500 });
  };
  const alerte = console.warn; console.warn = () => {};
  try {
    const r = raid('2026-12-26'), C = await chargerConditions(r, '2026-12-23'), X = versChoix(r, C), o = X.opts.o1, D = versDossier(r);
    assert.equal(X.opts.o2, undefined);
    assert.deepEqual([o.av.n, o.av.zone, o.bul.seuil], [3, 'Thabor &lt;b&gt;', 2000]);
    assert.deepEqual([o.met.j.length, o.met.j[0].raf, o.met.j[0].cm, o.met.j[0].iso, o.pre.j.length], [2, 62, 12, 3000, 3]);
    assert.deepEqual([o.st.nom, o.st.cm, X.fiable, X.groupe], ['Nivôse Galibier', 77, 1, undefined]);
    completer(D, C);
    assert.equal(D.raids[0].days[1].iso, '2026-12-27');
    const page = D.raids[0].extra.map((x) => x.html).join('');
    assert.doesNotMatch(page, /undefined|NaN|null|<b>, valable/);
    assert.match(page, /Point haut de la trace, 2\u202f900 m/);
  } finally { globalThis.fetch = vrai; console.warn = alerte; }
});

test('point haut : au milieu du profil, pas au bord', () => {
  const p = pointHaut(raid('').options[0].jours[0]);
  assert.equal(p.alt, 2900);
  assert.ok(p.lat > 45.001);
});

test('col frontière entre deux contours : bulletin voisin le plus élevé, rien au-delà de 1 km', async () => {
  const vrai = globalThis.fetch, zone = (id, s, n) => ({ features: [{ properties: { id }, geometry: { type: 'Polygon', coordinates: [[[8, s], [9, s], [9, n], [8, n], [8, s]]] } }] });
  const B = (id, v) => ({ bulletins: [{ regions: [{ regionID: id, name: id }], validTime: { startTime: '2026-12-24T07:00:00Z', endTime: '2026-12-24T16:00:00Z' }, dangerRatings: [{ mainValue: v }] }] });
  globalThis.fetch = async (u) => ({ ok: true, json: async () => (/CH_micro/.test(u) ? zone('CH-1', 46.303, 46.4) : /IT-21_micro/.test(u) ? zone('IT-1', 46.2, 46.297) : /slf/.test(u) ? B('CH-1', 'moderate') : /IT-21\.json/.test(u) ? B('IT-1', 'considerable') : /micro/.test(u) ? { features: [] } : {}) });
  try {
    const L = await bulletins([{ lat: 46.3, lon: 8.5 }, { lat: 46.35, lon: 8.5 }, { lat: 46.42, lon: 8.5 }], '2026-12-24');
    assert.deepEqual(L.map((b) => b && [b.zone, b.n]), [['IT-1', 3], ['CH-1', 2], null]);
  } finally { globalThis.fetch = vrai; }
});
