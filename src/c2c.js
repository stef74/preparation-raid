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
    titre: titre(l),
    resume: l.summary || '',
    description: l.description || '',
    remarques: l.remarks || '',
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
