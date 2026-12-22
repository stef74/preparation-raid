// Trace sinueuse de n points espacés d'environ 30 m.
export const sentier = (n, lat0 = 45, lon0 = 6.6) => {
  const p = []; let a = 0.4, lat = lat0, lon = lon0;
  for (let i = 0; i < n; i++) { p.push([lat, lon]); a = 0.4 + 0.7 * Math.sin(i / 7); lat += 0.00027 * Math.sin(a); lon += 0.00038 * Math.cos(a); }
  return p;
};
