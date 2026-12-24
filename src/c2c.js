// Réduit un itinéraire camptocamp à ce que l'appli utilise. Coordonnées rendues en [lat, lon].
const R = 20037508.34;
export const versLatLon = ([x, y]) => [
  +((Math.atan(Math.exp((y / R) * Math.PI)) * 360) / Math.PI - 90).toFixed(5),
  +((x / R) * 180).toFixed(5),
];

const langue = (locales = []) => locales.find((l) => l.lang === 'fr') || locales[0] || {};
const geo = (t) => { try { return t ? JSON.parse(t) : null; } catch { return null; } };
const titre = (l) => [l.title_prefix, l.title].filter(Boolean).join(' : ');

export function mince(doc) {
  const l = langue(doc.locales);
  const g = geo(doc.geometry?.geom_detail);
  const lignes = !g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
  return {
    id: doc.document_id,
    lang: l.lang || null,
    titre: titre(l),
    resume: l.summary || '',
    description: l.description || '',
    remarques: l.remarks || '',
    pente: l.slope || '',
    materiel: l.gear || '',
    or: doc.orientations || [],
    altMax: doc.elevation_max ?? null,
    up: doc.height_diff_up ?? null,
    dn: doc.height_diff_down ?? null,
    cot: [doc.ski_rating, doc.ski_exposition].filter(Boolean).join(' ') || doc.labande_ski_rating || null,
    global: doc.labande_global_rating || null,
    durees: doc.durations || [],
    glacier: !!doc.glacier_gear && doc.glacier_gear !== 'no',
    licence: doc.license ? { id: doc.license.id, url: doc.license.url, auteurs: doc.license.attribution_url } : null,
    traces: lignes.filter((c) => c.length > 1).map((c) => c.map(versLatLon)),
    points: (doc.associations?.waypoints || []).flatMap((w) => {
      const p = geo(w.geometry?.geom);
      if (!p) return [];
      const [lat, lon] = versLatLon(p.coordinates);
      return [{ id: w.document_id, nom: langue(w.locales).title || '', type: w.waypoint_type, alt: w.elevation ?? null, lat, lon }];
    }),
  };
}

const JOUR = 86400, HOTE = 'https://api.camptocamp.org';
async function demander(chemin, chercher, garde = JOUR) {
  const r = await chercher(`${HOTE}/${chemin}`, { headers: { 'user-agent': 'preparation-raid/1.0', accept: 'application/json' }, cf: { cacheTtlByStatus: { '200-299': garde, '400-599': 0 }, cacheEverything: true } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`camptocamp répond ${r.status}`);
  return r.json();
}
// Un document fusionné renvoie seulement le numéro de celui qui le remplace.
async function document(type, id, chercher) {
  for (let saut = 0; saut < 3; saut++) {
    const doc = await demander(`${type}/${id}`, chercher);
    if (!doc?.redirects_to) return doc;
    id = Number(doc.redirects_to);
  }
  return null;
}
export async function lireItineraire(id, chercher = fetch) { const d = await document('routes', id, chercher); return d && mince(d); }

const lieu = (w) => { const p = geo(w.geometry?.geom), [lat, lon] = p ? versLatLon(p.coordinates) : [null, null]; return { id: w.document_id, nom: langue(w.locales).title || '', type: w.waypoint_type, alt: w.elevation ?? null, lat, lon }; };
export async function lireLieu(id, chercher = fetch) { const d = await document('waypoints', id, chercher); return d && lieu(d); }

const massif = (d) => (d.areas || []).filter((a) => a.area_type === 'range').map((a) => langue(a.locales).title).join(', ');
// Recherche par nom : itinéraires à ski, ou lieux (refuges, cols, sommets).
export async function chercherC2c(texte, type, chercher = fetch) {
  const t = type === 'lieu' ? 'w' : 'r', j = await demander(`search?q=${encodeURIComponent(texte)}&t=${t}&limit=30&pl=fr`, chercher, 3600);
  if (t === 'w') return (j?.waypoints?.documents || []).slice(0, 10).map((w) => { const { lat, lon, ...x } = lieu(w); return { ...x, massif: massif(w) }; });
  return (j?.routes?.documents || []).filter((r) => r.activities?.includes('skitouring')).slice(0, 10).map((r) => { const l = langue(r.locales); return { id: r.document_id, titre: titre(l), resume: (l.summary || '').slice(0, 300), massif: massif(r), up: r.height_diff_up ?? null, max: r.elevation_max ?? null, cot: [r.ski_rating, r.ski_exposition].filter(Boolean).join(' ') || null, jours: r.durations || [], trace: !!r.geometry?.has_geom_detail }; });
}

// Itinéraires à ski autour d'un point, du plus proche au plus loin. La position est celle de la fiche, souvent le sommet.
const RAYON = 8000;
export async function autour(lat, lon, chercher = fetch) {
  const k = Math.cos((lat * Math.PI) / 180), x = (lon / 180) * R, y = (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * R, d = RAYON / k;
  const page = (n) => demander(`routes?bbox=${[x - d, y - d, x + d, y + d].map(Math.round)}&act=skitouring&limit=100&offset=${n}&pl=fr`, chercher);
  const a = await page(0), D = [...(a?.documents || []), ...(a?.total > 100 ? (await page(100))?.documents || [] : [])];
  return D.flatMap((r) => {
    const p = geo(r.geometry?.geom); if (!p) return [];
    const l = langue(r.locales);
    return [{ id: r.document_id, titre: titre(l), up: r.height_diff_up ?? null, max: r.elevation_max ?? null, cot: [r.ski_rating, r.ski_exposition].filter(Boolean).join(' ') || null, or: r.orientations || [], jours: r.durations || [], trace: !!r.geometry.has_geom_detail, d: Math.round(Math.hypot(p.coordinates[0] - x, p.coordinates[1] - y) * k) }];
  }).sort((a, b) => a.d - b.d);
}
