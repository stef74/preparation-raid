// Relais : camptocamp refuse les appels directs d'une page web, le Worker lit l'itinéraire à sa place.
// Il n'accepte que des numéros d'itinéraire, jamais une adresse libre.
import { mince } from './c2c.js';

const UN_JOUR = 86400;
const json = (corps, statut = 200, cache = 'no-store') =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });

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

export default {
  async fetch(requete, env) {
    const { pathname } = new URL(requete.url);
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
    if (pathname.startsWith('/api/')) return json({ erreur: 'Adresse inconnue' }, 404);
    return env.ASSETS.fetch(requete);
  },
};
