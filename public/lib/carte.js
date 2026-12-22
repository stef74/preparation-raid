// Fond de carte assemblé dans le navigateur, au format attendu par le moteur du dossier : {img, z, x0, y0, w, h}.
const ign = (couche, z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`;
const FONDS = {
  FR: { tuiles: (z, x, y) => [ign('GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', z, x, y)], pentes: (z, x, y) => ign('GEOGRAPHICALGRIDSYSTEMS.SLOPES.MOUNTAIN', z, x, y), note: '' },
  CH: { tuiles: (z, x, y) => [`https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/${z}/${x}/${y}.jpeg`], pentes: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.hangneigung-ueber_30/default/current/3857/${z}/${x}/${y}.png`, note: '© swisstopo, pentes de plus de 30°.' },
  XX: { tuiles: (z, x, y) => [`https://a.tile.opentopomap.org/${z}/${x}/${y}.png`], note: '© OpenStreetMap, SRTM, © OpenTopoMap (CC BY-SA).' },
};
export const pixel = (z, lat, lon) => {
  const n = 256 * 2 ** z, s = Math.sin((lat * Math.PI) / 180);
  return [((lon + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
};
export function cadre(pts, { max = 1100, zmax = 14, marge = 50 } = {}) {
  for (let z = zmax; ; z--) {
    const P = pts.map((p) => pixel(z, ...p)), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
    const mi = (a) => a.reduce((x, y) => Math.min(x, y)), ma = (a) => a.reduce((x, y) => Math.max(x, y));
    let x0 = mi(xs) - marge, y0 = mi(ys) - marge, w = ma(xs) + marge - x0, h = ma(ys) + marge - y0;
    if (Math.max(w, h) > max && z > 5) continue;
    const W = Math.max(w, 520), H = Math.max(h, 420);
    x0 -= (W - w) / 2; y0 -= (H - h) / 2;
    return { z, x0: Math.round(x0), y0: Math.round(y0), w: Math.round(W), h: Math.round(H) };
  }
}
const charger = (url) => new Promise((ok) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });

export async function composer(pts, pays, { pentes = false, ...o } = {}) {
  const m = cadre(pts, o), F = FONDS[pays] || FONDS.XX, c = document.createElement('canvas');
  c.width = m.w; c.height = m.h;
  const g = c.getContext('2d'), T = [];
  g.fillStyle = '#f2f6f9'; g.fillRect(0, 0, m.w, m.h);
  for (let x = Math.floor(m.x0 / 256); x * 256 < m.x0 + m.w; x++) for (let y = Math.floor(m.y0 / 256); y * 256 < m.y0 + m.h; y++) T.push([x, y]);
  let ok = 0;
  await Promise.all(T.map(async ([x, y]) => {
    const [fond, sur] = await Promise.all([charger(F.tuiles(m.z, x, y)[0]), pentes && F.pentes ? charger(F.pentes(m.z, x, y)) : null]);
    if (fond) { g.drawImage(fond, x * 256 - m.x0, y * 256 - m.y0); ok++; }
    if (sur) { g.globalAlpha = 0.5; g.drawImage(sur, x * 256 - m.x0, y * 256 - m.y0); g.globalAlpha = 1; }
  }));
  return { ...m, img: ok ? URL.createObjectURL(await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))) : undefined, note: F.note };
}
