// Pays de chaque point d'une trace, d'après les limites officielles : départements (IGN) et cantons (swisstopo).
// Les services d'altitude débordent de leur pays avec un relief moins précis : sans ce tri, la pente serait trompeuse.
const dansAnneau = (lon, lat, a) => {
  let dans = false;
  for (let i = 0, j = a.length - 1; i < a.length; j = i++) {
    const [xi, yi] = a[i], [xj, yj] = a[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dans = !dans;
  }
  return dans;
};
const polygones = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
export const dedans = (lat, lon, P) => P.some(([ext, ...trous]) => dansAnneau(lon, lat, ext) && !trous.some((t) => dansAnneau(lon, lat, t)));

const cache = new Map();
const lire = (url) => {
  if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${new URL(url).hostname} répond ${r.status}`); return r.json(); }).catch((e) => { cache.delete(url); throw e; }));
  return cache.get(url);
};

export async function paysDesPoints(pts) {
  const la = pts.map((p) => p[0]), lo = pts.map((p) => p[1]);
  // Emprise arrondie au dixième de degré : les jours d'un même raid partagent la réponse.
  const bas = (a) => (Math.floor(a.reduce((x, y) => Math.min(x, y)) * 10) / 10).toFixed(1), haut = (a) => (Math.ceil(a.reduce((x, y) => Math.max(x, y)) * 10) / 10).toFixed(1);
  const [s, w, n, e] = [bas(la), bas(lo), haut(la), haut(lo)];
  const fr = await lire(`https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ADMINEXPRESS-COG-CARTO.LATEST:departement&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&BBOX=${s},${w},${n},${e},urn:ogc:def:crs:EPSG::4326`);
  const FR = fr.features.flatMap((f) => polygones(f.geometry));
  let CH = [];
  if (+n > 45.8 && +s < 47.9 && +e > 5.9 && +w < 10.6) {
    const ch = await lire(`https://api3.geo.admin.ch/rest/services/all/MapServer/identify?geometry=${w},${s},${e},${n}&geometryType=esriGeometryEnvelope&layers=all:ch.swisstopo.swissboundaries3d-kanton-flaeche.fill&tolerance=0&mapExtent=0,0,0,0&imageDisplay=0,0,0&sr=4326&geometryFormat=geojson&returnGeometry=true`);
    CH = ch.results.flatMap((f) => polygones(f.geometry));
  }
  return pts.map(([lat, lon]) => (dedans(lat, lon, FR) ? 'FR' : dedans(lat, lon, CH) ? 'CH' : 'XX'));
}

export const paysPrincipal = (P) => {
  const nb = {}; P.forEach((p) => { nb[p] = (nb[p] || 0) + 1; });
  return Object.keys(nb).length > 1 ? 'XX' : P[0];
};
