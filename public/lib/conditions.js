// Neige, météo et bulletins d'un raid : rassemble les trois sources, puis remplit le tableau et les pages du dossier.
// Rien n'est rédigé : des chiffres, leur source, leur date.
import { cumul, dist } from './geo.js';
import { dateJour, esc, lettre } from './dossier.js';
import { prevision } from './meteo.js';
import { bulletins } from './bulletins.js';
import { stations, proches } from './stations.js';

export const AVANT = 10; // jours avant le départ à partir desquels les conditions s'affichent
const FIABLE = 3; // au-delà de 3 jours, la prévision est hachurée
const nf = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
const isoJour = (d) => d.toLocaleDateString('sv-SE');
export const aujourdhui = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());
const ecart = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 864e5);
const plus = (j, n) => { const d = new Date(`${j}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const court = (j) => `${j.slice(8, 10)}/${j.slice(5, 7)}`;
const heure = (t) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(' ', ' à ').replace(':', ' h ').replace(' h 00', ' h');
export const OF = { SW: 'SO', W: 'O', NW: 'NO' };
export const orient = (o) => OF[o] || o;
const SIT = { fraiche: 'neige fraîche', ventee: 'neige ventée', persistante: 'couche fragile persistante', humide: 'neige humide', glissement: 'glissement' };

// Point haut d'un jour : sur le profil calculé s'il existe, sinon le plus haut des passages et du refuge.
export function pointHaut(j) {
  const P = [...(j.passages || []), ...(j.nuit?.lat != null ? [j.nuit] : [])].filter((p) => p.lat != null && p.lon != null);
  if (j.calc?.prof?.length && j.traces.length) {
    const h = j.calc.prof.reduce((a, b) => (b[1] > a[1] ? b : a)), pts = j.traces[0], c = cumul(pts), d = (h[0] / j.calc.prof.at(-1)[0]) * c.at(-1);
    const i = Math.max(0, c.findIndex((x) => x >= d)), [lat, lon] = pts[i], pres = P.map((p) => ({ p, d: dist([lat, lon], [p.lat, p.lon]) })).filter((x) => x.d < 300).sort((a, b) => a.d - b.d)[0];
    return { lat, lon, alt: Math.round(h[1]), nom: pres?.p.nom || 'Point haut de la trace' };
  }
  const h = P.filter((p) => p.alt).sort((a, b) => b.alt - a.alt)[0];
  if (h) return { lat: h.lat, lon: h.lon, alt: h.alt, nom: h.nom };
  const t = j.traces[0], m = t?.[t.length >> 1];
  return m ? { lat: m[0], lon: m[1], alt: null, nom: 'Milieu de la trace' } : null;
}

// Un jour sans aucune position reprend le point du jour le plus proche.
export function pointsHauts(o) {
  const P = o.jours.map(pointHaut);
  return P.map((p, i) => p || P.map((q, k) => [q, Math.abs(k - i)]).filter((x) => x[0]).sort((a, b) => a[1] - b[1])[0]?.[0] || null);
}

export function periode(raid, auj = aujourdhui()) {
  const d = dateJour(raid.depart, 0);
  if (!d) return { etat: 'sans-date' };
  const depart = isoJour(d), n = Math.max(0, ...raid.options.map((o) => o.jours.length)), fin = plus(depart, Math.max(0, n - 1));
  if (fin < auj) return { etat: 'passe', depart, fin };
  return ecart(auj, depart) > AVANT ? { etat: 'loin', depart, fin, des: plus(depart, -AVANT) } : { etat: 'ok', depart, fin };
}

export async function chargerConditions(raid, auj = aujourdhui()) {
  const T = periode(raid, auj);
  if (T.etat !== 'ok') return T;
  const opts = raid.options.map((o) => { const P = pointsHauts(o); return P[0] ? { P, haut: P.reduce((a, b) => ((b.alt || 0) > (a.alt || 0) ? b : a)) } : null; });
  const tous = [], rang = new Map(), place = (p) => { const k = `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`; if (!rang.has(k)) { rang.set(k, tous.length); tous.push(p); } return rang.get(k); };
  opts.forEach((x) => { if (x) { x.i = x.P.map(place); x.h = place(x.haut); } });
  if (!tous.length) return { etat: 'sans-point' };
  const debut = T.depart < auj ? T.depart : auj, erreurs = [], ou = (nom, p, vide) => p.catch((e) => { console.warn(nom, e); erreurs.push(nom); return vide; });
  const [M, B, S] = await Promise.all([
    ou('météo', prevision(tous, debut, T.fin), []), ou('bulletins', bulletins(tous, auj), []), ou('neige au sol', stations(tous, auj), { S: [] }),
  ]);
  if (S.manque) erreurs.push('une partie des stations de neige');
  return { ...T, auj, maj: new Date().toISOString(), erreurs,
    opts: opts.map((x, k) => (x ? {
      jours: x.P.map((p, i) => ({ d: plus(T.depart, i), p, m: M[x.i[i]]?.[plus(T.depart, i)] || null, b: B[x.i[i]] || null })),
      avant: Array.from({ length: Math.max(0, ecart(auj, T.depart)) }, (_, i) => plus(auj, i)).map((d) => ({ d, p: x.haut, m: M[x.h]?.[d] || null })),
      haut: x.haut, S: proches(S.S, x.P, auj), dep: depart(raid.options[k].jours[0], S.S, auj),
    } : null)) };
}

// Mesure de neige près du départ, à la même altitude ou plus bas : dit si on peut partir skis aux pieds.
function depart(j, S, auj) {
  const t = j?.traces?.[0]?.[0], z = j?.calc?.prof?.[0]?.[1];
  if (!t || z == null) return null;
  return proches(S, [{ lat: t[0], lon: t[1] }], auj, { rayon: 8000, haut: z - 400 }).find((s) => s.alt <= z + 50) || null;
}

const pireBulletin = (J) => J.map((x) => x.b).filter(Boolean).sort((a, b) => b.n - a.n)[0] || null;

// Données du tableau de comparaison (format CHOIX, voir outils/schema.md).
export function versChoix(raid, C) {
  if (C.etat !== 'ok') return null;
  const met = (x) => ({ d: x.d, cm: x.m.cm ?? 0, p75: x.m.p75 ?? x.m.cm ?? 0, raf: x.m.raf ?? 0, dir: x.m.dir, iso: x.m.iso, nu: x.m.nu ?? 100 }), opts = {};
  C.opts.forEach((o, k) => {
    if (!o) return;
    const b = pireBulletin(o.jours), J = o.jours.slice(0, (o.jours.findIndex((x) => !x.m) + 1 || o.jours.length + 1) - 1), A = o.avant.filter((x) => x.m), st = o.S[0];
    const cm = o.S.map((s) => s.cm), alt = o.S.map((s) => s.alt), zones = [...new Set(o.jours.map((x) => x.b?.nom).filter(Boolean))];
    opts[`o${k + 1}`] = {
      av: b ? { n: b.n, fin: b.fin, zone: esc(zones.join(', ')) } : null,
      bul: b ? { sit: b.sit, fin: b.fin, le: court(b.publie.slice(0, 10)), url: b.url, haut: b.haut ?? undefined, bas: b.bas ?? undefined, seuil: b.seuil ?? undefined, or: b.or.length ? b.or : undefined, zone: zones.length > 1 ? esc(b.nom) : undefined } : undefined,
      st: st ? { nom: esc(st.nom), alt: st.alt, cm: st.cm, n7: st.n7, le: st.le } : null,
      sol: o.S.length > 1 ? { min: Math.min(...cm), max: Math.max(...cm), ou: `${nf(Math.min(...alt))}–${nf(Math.max(...alt))} m, ${o.S.length} stations`, le: court(st.le) } : undefined,
      ch: o.dep ? { min: o.dep.alt, cm: o.dep.cm, le: court(o.dep.le) } : undefined,
      pre: A.length ? { cm: A.reduce((t, x) => t + (x.m.cm || 0), 0), raf: Math.max(...A.map((x) => x.m.raf ?? 0)), j: A.map(met) } : null,
      met: J.length ? { alt: o.haut.alt, j: J.map(met) } : null,
    };
  });
  const jours = Array.from({ length: ecart(C.depart, C.fin) + 1 }, (_, i) => plus(C.depart, i));
  return { maj: C.maj, jours, fiable: jours.filter((d) => ecart(C.auj, d) <= FIABLE).length, opts,
    carte: Object.keys(opts).length > 1 ? { img: 'alpes.jpg', z: 9, x0: 67690, y0: 46270, w: 1010, h: 1120, note: 'Fond IGN.' } : undefined,
    src: [['Open-Meteo', 'https://open-meteo.com'], ['Bulletins européens (EAWS)', 'https://avalanche.report'], ['SLF', 'https://www.slf.ch'], ['Météo-France', 'https://www.data.gouv.fr/datasets/donnees-climatologiques-de-base-quotidiennes']],
    note: 'Neige, vent et isotherme : médiane de plusieurs modèles, au point haut de chaque jour. Points et modèles : page Météo de chaque option. Hypothèse haute : un modèle sur quatre prévoit plus.' };
}

export const ligneBulletin = (b) => `Danger <b>${b.haut && b.bas !== b.haut ? `${b.haut} au-dessus de ${nf(b.seuil)} m, ${b.bas} en dessous` : b.n}</b>${b.or.length && b.or.length < 8 ? `, surtout ${b.or.map(orient).join(', ')}` : ''}${b.sit.length ? `. Situations : ${b.sit.map((s) => SIT[s]).join(', ')}` : ''}`;
const ligneStation = (s) => `${esc(s.nom)}, ${nf(s.alt)} m : <b>${nf(s.cm)} cm</b>`;
const ligneMeteo = (m) => [m.cm != null && `Neige ${nf(m.cm)}${Math.round(m.p75) > Math.round(m.cm) ? `–${nf(m.p75)}` : ''} cm`, m.raf != null && `rafales ${nf(m.raf)} km/h`, m.iso != null && `0 °C vers ${nf(Math.round(m.iso / 50) * 50)} m`, m.tmin != null && `${m.tmin} à ${m.tmax} °C`].filter(Boolean).join(', ');
const table = (h, L) => `<div class="scroll"><table class="stack"><thead><tr>${h.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${L.map((l) => `<tr>${l.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const tiret = (v, f = nf) => (v == null ? '–' : f(v));

// Complète le dossier déjà affiché : date de chaque jour, analyse à moins de 48 h, blocs de la page Météo.
export function completer(D, C) {
  if (C.etat !== 'ok') return;
  D.raids.forEach((r, k) => {
    const o = C.opts[k];
    if (!o) return;
    r.days.forEach((d, i) => {
      const x = o.jours[i];
      d.iso = x.d;
      const rang = ['FR', 'CH', 'IT'].indexOf(x.b?.pays);
      if (rang >= 0) d.bera = [rang];
      d.ana = {
        aval: x.b ? `${ligneBulletin(x.b)}. ${esc(x.b.nom)}, valable jusqu'au ${heure(x.b.fin)}. <a href="${x.b.url}" target="_blank" rel="noopener">Bulletin</a>` : 'Pas de bulletin trouvé pour cette zone.',
        met: x.m ? `${ligneMeteo(x.m)}.<br><span class="small">${esc(x.p.nom)}${x.p.alt ? `, ${nf(x.p.alt)} m` : ''}</span>` : 'Pas encore de prévision.',
        obs: o.S.length ? o.S.slice(0, 2).map((s) => `${ligneStation(s)} le ${court(s.le)}`).join('<br>') : 'Pas de station de neige à moins de 20 km.',
      };
    });
    const lignes = [...o.avant, ...o.jours].filter((x) => x.m), M = [...new Set(lignes.flatMap((x) => x.m.modeles))], B = [...new Map(o.jours.filter((x) => x.b).map((x) => [x.b.zone, x.b])).values()];
    r.extra = [
      ...(r.extra || []).filter((x) => x.at !== 'meteo'),
      { at: 'meteo', h: 'Prévision par jour', html: lignes.length ? `${table(['Jour', 'Point', 'Neige', 'Rafales', '0 °C', 'Températures'], lignes.map((x) => { const i = o.jours.indexOf(x), m = x.m;
        return [`${i < 0 ? '' : `<b>J${i + 1}</b> `}${court(x.d)}`, `${esc(x.p.nom)}${x.p.alt ? `, ${nf(x.p.alt)} m` : ''}`, m.cm == null ? '–' : `${nf(m.cm)}${Math.round(m.p75) > Math.round(m.cm) ? `–${nf(m.p75)}` : ''} cm`,
          m.raf == null ? '–' : `<b>${nf(m.raf)} km/h</b>${m.modeles.length > 1 ? `<br><span class="small">de ${nf(m.rafMin)} à ${nf(m.rafMax)}, ${m.modeles.length} modèles</span>` : `<br><span class="small">${m.modeles[0]} seul</span>`}`,
          tiret(m.iso, (v) => `${nf(Math.round(v / 50) * 50)} m`), m.tmin == null ? '–' : `${m.tmin} à ${m.tmax} °C`]; }))}<p class="small">Source : Open-Meteo, mis à jour le ${heure(C.maj)}. Rafales : maximum du jour à 10 m du sol, médiane des modèles (${M.join(', ')}). Sur une crête, le vent peut être plus fort.</p>` : '<p>Pas de prévision pour le moment.</p>' },
      { at: 'meteo', h: 'Bulletins de la zone', html: B.length ? table(['Zone', 'Danger', 'Valable jusqu\'au', ''], B.map((b) => [esc(b.nom), ligneBulletin(b), `${heure(b.fin)}${new Date(b.fin) < new Date() ? ' <b>(expiré)</b>' : ''}`, `<a href="${b.url}" target="_blank" rel="noopener">Bulletin officiel</a>`])) : '<p>Pas de bulletin trouvé pour cette zone.</p>' },
      { at: 'meteo', h: 'Neige au sol', html: o.S.length ? `${table(['Station', 'Altitude', 'Au sol', 'Neige tombée en 7 jours', 'Mesure'], o.S.map((s) => [`${esc(s.nom)}<br><span class="small">à ${nf(s.d / 1000)} km</span>`, `${nf(s.alt)} m`, `<b>${nf(s.cm)} cm</b>`, tiret(s.n7, (v) => `${nf(v)} cm`), `${s.src}, ${court(s.le)}`]))}<p class="small">Stations au-dessus de 1 800 m, à moins de 20 km des points hauts. Neige tombée : somme des hausses d'un jour à l'autre.</p>` : '<p>Pas de station de neige à moins de 20 km.</p>' },
    ];
  });
}

export function message(C) {
  if (C.etat === 'sans-date') return 'Ajoute une date de départ pour avoir la météo, la neige et les bulletins.';
  if (C.etat === 'loin') return `Météo, neige et bulletins : à partir du ${court(C.des)}, ${AVANT} jours avant le départ.`;
  if (C.etat === 'sans-point') return 'Pas de météo : aucune position dans ce raid. Ajoute un GPX.';
  if (C.etat === 'ok' && C.erreurs.length) return `Données indisponibles pour le moment : ${C.erreurs.join(', ')}. Recharge la page plus tard.`;
  const sans = C.etat === 'ok' ? C.opts.flatMap((o, k) => (o ? [] : [lettre(k)])) : [];
  return sans.length ? `Pas de météo pour ${sans.join(', ')} : aucune position. Ajoute un GPX.` : '';
}
