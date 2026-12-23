// Relais : camptocamp et le SLF (stations de neige suisses) refusent les appels directs d'une page web, le Worker lit à sa place.
// Il n'accepte que des numéros d'itinéraire et des codes de station, jamais une adresse libre.
import { mince } from './c2c.js';
import { json, Partage, routePartage } from './partage.js';

export { Partage };

const UN_JOUR = 86400;

export async function lireItineraire(id, chercher = fetch) {
  for (let saut = 0; saut < 3; saut++) {
    const r = await chercher(`https://api.camptocamp.org/routes/${id}`, {
      headers: { 'user-agent': 'preparation-raid/1.0', accept: 'application/json' },
      cf: { cacheTtlByStatus: { '200-299': UN_JOUR, '400-599': 0 }, cacheEverything: true },
    });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`camptocamp répond ${r.status}`);
    const doc = await r.json();
    // Un itinéraire fusionné renvoie seulement le numéro de celui qui le remplace.
    if (!doc.redirects_to) return mince(doc);
    id = Number(doc.redirects_to);
  }
  return null;
}

const SLF = 'https://measurement-api.slf.ch/public/api/imis';
async function lireSlf(chemin, garde, chercher) {
  const r = await chercher(`${SLF}/${chemin}`, { headers: { 'user-agent': 'preparation-raid/1.0', accept: 'application/json' }, cf: { cacheTtlByStatus: { '200-299': garde, '400-599': 0 }, cacheEverything: true } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`SLF répond ${r.status}`);
  return r.json();
}
export const stationsSlf = async (chercher = fetch) => ((await lireSlf('stations', UN_JOUR, chercher)) || []).map((s) => ({ code: s.code, nom: s.label, lat: s.lat, lon: s.lon, alt: s.elevation, type: s.type }));
// Dernière hauteur de neige connue : la dernière ligne peut arriver sans elle.
export async function mesureSlf(code, chercher = fetch) {
  const m = await lireSlf(`station/${code}/measurements`, 1800, chercher), d = m?.filter((x) => x.HS != null).at(-1);
  return m && { cm: d ? Math.round(d.HS) : null, le: d?.measure_date || null };
}

export default {
  async fetch(requete, env, ctx) {
    const { pathname } = new URL(requete.url);
    if (pathname.startsWith('/api/partage')) {
      const r = await routePartage(requete, pathname, ctx.exports.Partage, env.FREIN);
      if (r) return r;
    }
    const m = pathname.match(/^\/api\/topo\/camptocamp\/(\d{1,9})$/);
    if (m) {
      if (requete.method !== 'GET') return json({ erreur: 'Méthode non autorisée' }, 405);
      try {
        const topo = await lireItineraire(Number(m[1]));
        return topo ? json(topo, 200, `public, max-age=${UN_JOUR}`) : json({ erreur: 'Itinéraire introuvable sur camptocamp' }, 404);
      } catch (e) {
        return json({ erreur: `Lecture impossible : ${e.message}` }, 502);
      }
    }
    const s = pathname.match(/^\/api\/neige\/slf\/(stations|[A-Z]{3}\d)$/);
    if (s) {
      if (requete.method !== 'GET') return json({ erreur: 'Méthode non autorisée' }, 405);
      try {
        const x = s[1] === 'stations' ? await stationsSlf() : await mesureSlf(s[1]);
        return x ? json(x, 200, `public, max-age=${s[1] === 'stations' ? UN_JOUR : 1800}`) : json({ erreur: 'Station introuvable' }, 404);
      } catch (e) {
        return json({ erreur: `Lecture impossible : ${e.message}` }, 502);
      }
    }
    if (pathname.startsWith('/api/')) return json({ erreur: 'Adresse inconnue' }, 404);
    return env.ASSETS.fetch(requete);
  },
};
