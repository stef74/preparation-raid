// Prévision par jour à un point haut, d'après plusieurs modèles (Open-Meteo). Valeur affichée : la médiane des modèles.
export const MODELES = {
  ecmwf_ifs025: 'ECMWF', icon_eu: 'ICON-EU', icon_d2: 'ICON-D2', meteofrance_arome_france_hd: 'AROME', meteofrance_arpege_europe: 'ARPEGE', meteoswiss_icon_ch2: 'ICON-CH2',
  icon_global: 'ICON', gfs_global: 'GFS',
};
// Modèles à grosse maille : seulement les jours où moins de 3 modèles fins répondent. Rafales de GFS écartées, trop faibles en altitude.
const LOIN = ['icon_global', 'gfs_global'], SANS_RAFALE = ['gfs_global'];
const VAR = ['wind_gusts_10m', 'wind_direction_10m', 'snowfall', 'freezing_level_height', 'cloud_cover', 'temperature_2m'];

const quantile = (v, q) => {
  const a = [...v].sort((x, y) => x - y), i = (a.length - 1) * q, k = Math.floor(i);
  return a[k] + ((a[k + 1] ?? a[k]) - a[k]) * (i - k);
};
export const mediane = (v) => (v.length ? quantile(v, 0.5) : null);

// `hourly` : réponse d'Open-Meteo pour un point, une série par variable et par modèle. Rend { 'AAAA-MM-JJ': {…} }.
export function parJour(hourly) {
  const heures = {}, out = {};
  hourly.time.forEach((t, i) => { (heures[t.slice(0, 10)] ??= []).push(i); });
  for (const [d, idx] of Object.entries(heures)) {
    // Un modèle qui donne moins de 20 heures sur la journée est ignoré ce jour-là.
    const serie = (v, m) => { const s = idx.map((i) => hourly[`${v}_${m}`]?.[i]).filter((x) => x != null); return s.length >= 20 ? s : null; };
    const lire = (v, f, sauf = []) => {
      const de = (L) => L.filter((m) => !sauf.includes(m)).map((m) => ({ m, s: serie(v, m) })).filter((x) => x.s).map((x) => ({ m: x.m, v: f(x.s) }));
      const fins = de(Object.keys(MODELES).filter((m) => !LOIN.includes(m)));
      return fins.length >= 3 ? fins : [...fins, ...de(LOIN)];
    };
    const max = (s) => Math.max(...s), min = (s) => Math.min(...s), som = (s) => s.reduce((a, b) => a + b, 0), val = (L) => L.map((x) => x.v);
    const raf = lire('wind_gusts_10m', max, SANS_RAFALE), neige = val(lire('snowfall', som)), iso = val(lire('freezing_level_height', max));
    if (!raf.length && !neige.length) continue;
    const mr = mediane(val(raf)), ref = raf.length ? raf.reduce((a, b) => (Math.abs(b.v - mr) < Math.abs(a.v - mr) ? b : a)) : null;
    let dir = null;
    if (ref) {
      const h = idx.reduce((a, i) => ((hourly[`wind_gusts_10m_${ref.m}`][i] ?? -1) > (hourly[`wind_gusts_10m_${ref.m}`][a] ?? -1) ? i : a), idx[0]);
      dir = hourly[`wind_direction_10m_${ref.m}`]?.[h] ?? null;
    }
    const rond = (x) => (x == null ? null : Math.round(x));
    out[d] = {
      raf: rond(mr), rafMin: rond(raf.length ? min(val(raf)) : null), rafMax: rond(raf.length ? max(val(raf)) : null), dir, modeles: raf.map((x) => MODELES[x.m]),
      cm: neige.length ? Math.round(mediane(neige) * 10) / 10 : null, p75: neige.length ? Math.round(quantile(neige, 0.75) * 10) / 10 : null,
      iso: rond(mediane(iso)), nu: rond(mediane(val(lire('cloud_cover', (s) => som(s) / s.length)))),
      tmin: rond(mediane(val(lire('temperature_2m', min)))), tmax: rond(mediane(val(lire('temperature_2m', max)))),
    };
  }
  return out;
}

export async function prevision(points, debut, fin) {
  const q = new URLSearchParams({ latitude: points.map((p) => p.lat.toFixed(4)).join(','), longitude: points.map((p) => p.lon.toFixed(4)).join(','), hourly: VAR.join(','), timezone: 'Europe/Paris', start_date: debut, end_date: fin, models: Object.keys(MODELES).join(',') });
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!r.ok) throw new Error(`Open-Meteo répond ${r.status}`);
  const j = await r.json();
  return [j].flat().map((x) => parJour(x.hourly));
}
