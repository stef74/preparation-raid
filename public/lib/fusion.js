// Fusion du raid de l'appareil et de celui du serveur, quand l'IA a écrit entre-temps.
// `base` garde l'empreinte de chaque option et de chaque jour à la dernière synchronisation : ce qui n'a pas bougé d'un côté prend la version de l'autre.
import { verifier } from './stock.js';

const empreinte = (x) => { let a = 5381, b = 52711; for (const c of JSON.stringify(x)) { const n = c.codePointAt(0); a = Math.imul(a, 33) ^ n; b = Math.imul(b, 31) ^ n; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const tete = ({ jours, ...o }) => empreinte(o);
// Les champs ajoutés après coup ne comptent que remplis : les empreintes déjà enregistrées restent valables.
const jour = ({ or, variantes, ...j }) => empreinte({ ...j, ...(or.length ? { or } : {}), ...(variantes.length ? { variantes } : {}) });
export const empreintes = (raid) => Object.fromEntries(verifier(raid).options.map((o) => [o.id, [tete(o), ...o.jours.map(jour)]]));

const memes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export function fusionner(local, serveur, base = {}) {
  const L = verifier(local), S = verifier(serveur), eL = empreintes(L), options = [];
  for (const o of L.options) {
    const s = S.options.find((x) => x.id === o.id), b = base[o.id];
    if (!s) { if (!b || !memes(eL[o.id], b)) options.push(o); continue; }
    if (!b || eL[o.id].length !== b.length || s.jours.length !== o.jours.length) { options.push(b && memes(eL[o.id], b) ? s : o); continue; }
    const libre = eL[o.id].map((e, i) => e === b[i]);
    options.push({ ...(libre[0] ? s : o), jours: o.jours.map((j, k) => (libre[k + 1] ? s.jours[k] : j)) });
  }
  // Nouvelle sur le serveur : on l'ajoute. Connue mais absente ici : la personne l'a retirée.
  for (const s of S.options) if (!base[s.id] && !L.options.some((o) => o.id === s.id)) options.push(s);
  return { ...L, options };
}
