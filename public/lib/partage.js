// Appels au partage de raids (src/partage.js) et correspondance entre places saisies et nuits du dossier.
async function appel(chemin, { methode = 'GET', cle, corps } = {}) {
  let r;
  try {
    r = await fetch(`/api/partage${chemin}`, { method: methode, cache: 'no-store', headers: { ...(cle ? { 'x-cle': cle } : {}), ...(corps ? { 'content-type': 'application/json' } : {}) }, body: corps ? JSON.stringify(corps) : undefined });
  } catch { throw Object.assign(new Error('Pas de réseau.'), { statut: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erreur || `Le partage répond ${r.status}.`), { statut: r.status, places: j.places });
  return j;
}
const sansCle = ({ partage, ...raid }) => raid;

export const partager = (raid) => appel('', { methode: 'POST', corps: sansCle(raid) });
export const renvoyer = (raid) => appel(`/${raid.partage.id}`, { methode: 'PUT', cle: raid.partage.cle, corps: sansCle(raid) });
export const arreter = (p) => appel(`/${p.id}`, { methode: 'DELETE', cle: p.cle });
export const ouvrir = (id) => appel(`/${id}`);
export const lirePlaces = (id) => appel(`/${id}/places`);
export const ecrirePlace = (id, s) => appel(`/${id}/places`, { methode: 'PUT', corps: s });
export const adresse = (id) => `${location.origin}/dossier?partage=${id}`;

// Les nuits du dossier qui peuvent recevoir une saisie : une date et un refuge.
export const nuits = (raid, D) => raid.options.map((o, k) => D.raids[k].days.flatMap((d, i) => (d.night && d.nuitIso ? [{ o: o.id, r: `o${k + 1}`, iso: d.nuitIso, ref: o.jours[i].nuit.nom.replace(/\s+/g, ' ').trim().slice(0, 200) }] : [])));
export const memeNuit = (a, b) => a.o === b.o && a.iso === b.iso && a.ref === b.ref;
// Une saisie ne vaut que pour sa date et son refuge : si l'étape change, elle n'est plus affichée.
export const versSaisies = (N, places) => N.flat().flatMap((n) => { const p = places.find((x) => memeNuit(x, n)); return p ? [{ r: n.r, iso: n.iso, fc: p.fc, t: p.t, par: p.par, le: p.le }] : []; });
