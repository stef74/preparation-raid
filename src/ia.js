// Ce que l'IA a le droit d'écrire dans un raid, vérifié côté serveur. Elle ajoute et complète ; elle n'efface rien.
import { jourVide, nouvelId } from '../public/lib/stock.js';

const OPTIONS = 12, vide = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const NOMS = { titre: 'titre', texte: 'description', up: 'D+', dn: 'D−', km: 'distance', max: 'point haut', cot: 'cotation', nuit: 'nuit', passages: 'passages', traces: 'trace' };

// Pose des champs sur un jour. `source` : champs lus dans un topo, sans marque IA.
function poser(j, champs, source = {}, remplacer = false) {
  const pris = Object.keys(champs).filter((k) => k in NOMS && !vide(champs[k]) && !vide(j[k]) && !j.ia.includes(k));
  if (pris.length && !remplacer) throw new Error(`Déjà rempli par une personne ou un topo : ${pris.map((k) => NOMS[k]).join(', ')}. Rien n'a été changé. Demande d'abord à la personne si elle veut les remplacer.`);
  const faits = [];
  for (const [k, v] of Object.entries(champs)) if (k in NOMS && !vide(v)) {
    j[k] = v; faits.push(NOMS[k]);
    if (k === 'traces') { j.calc = null; j.origine = champs.origine; } else j.ia = [...new Set([...j.ia, k])];
  }
  for (const [k, v] of Object.entries(source)) if (k in NOMS && !vide(v) && vide(j[k])) { j[k] = v; faits.push(NOMS[k]); }
  if (champs.topo && !j.topos.some((t) => t.url === champs.topo.url)) j.topos.push(champs.topo);
  return faits;
}

export function appliquer(raid, op) {
  if (op?.type === 'option') {
    if (raid.options.length >= OPTIONS) throw new Error(`Ce raid a déjà ${OPTIONS} options.`);
    const o = { ia: [], ...op.option, id: nouvelId(), jours: op.jours ? op.jours.map(({ champs, source }) => { const j = jourVide(); poser(j, champs, source); return j; }) : op.option.jours };
    if (!o.jours?.length) throw new Error('Une option a au moins un jour.');
    raid.options.push(o);
    return { option: o.id };
  }
  if (op?.type === 'jour') {
    const o = raid.options.find((x) => x.id === op.option), j = o?.jours[op.jour - 1];
    if (!o) throw new Error('Option inconnue : relis le raid pour avoir les bons numéros.');
    if (!j) throw new Error(`Cette option a ${o.jours.length} jour${o.jours.length > 1 ? 's' : ''}.`);
    if (op.jour === o.jours.length && op.champs.nuit) throw new Error('Pas de nuit le dernier jour.');
    const faits = poser(j, op.champs, op.source, op.remplacer === true);
    if (!faits.length && !op.champs.topo) throw new Error('Rien à écrire : donne au moins un champ.');
    return { ecrit: faits };
  }
  throw new Error('Demande inconnue.');
}
