import { lireRaids } from './lib/stock.js';
import { versDossier, pointsDuJour } from './lib/dossier.js';
import { composer } from './lib/carte.js';
import { chargerConditions, completer, message, periode, versChoix } from './lib/conditions.js';

const id = new URLSearchParams(location.search).get('raid'), raid = lireRaids().find((r) => r.id === id);
document.querySelector('#retour').href = `./?raid=${encodeURIComponent(id || '')}`;
const script = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.body.append(s); });

// Une demi-heure en mémoire : passer de l'éditeur au dossier ne relance pas les services.
async function conditions(r) {
  const cle = `conditions-${r.id}`, sig = JSON.stringify([r.depart, r.options.map((o) => o.jours.map((j) => [j.passages, j.nuit, j.calc?.max, j.traces[0]?.length, j.traces[0]?.[0]]))]);
  try { const v = JSON.parse(sessionStorage.getItem(cle)); if (v?.sig === sig && Date.now() - new Date(v.C.maj) < 18e5) return v.C; } catch { /* mémoire illisible : on relit les services */ }
  const C = await chargerConditions(r);
  if (C.etat === 'ok' && !C.erreurs.length) try { sessionStorage.setItem(cle, JSON.stringify({ sig, C })); } catch { /* mémoire pleine */ }
  return C;
}

if (!raid || !raid.options.some((o) => o.jours.length)) {
  document.querySelector('#main').textContent = raid ? 'Ce raid n\'a pas encore d\'étape.' : 'Ce raid n\'est pas enregistré sur cet appareil.';
} else {
  raid.options = raid.options.filter((o) => o.jours.length);
  const cartes = await Promise.all(raid.options.map(async (o) => {
    const jours = o.jours.map((j, i) => pointsDuJour(j, i === o.jours.length - 1)), tous = jours.flat(), pays = [...new Set(o.jours.map((j) => j.calc?.pays).filter(Boolean))];
    const C = await Promise.all(jours.map((p, i) => (p.length ? composer(p, o.jours[i].calc?.pays || (pays.length === 1 ? pays[0] : 'XX'), { pentes: true }) : undefined)));
    C.ensemble = tous.length ? await composer(tous, pays.length === 1 ? pays[0] : 'XX', { zmax: 13 }) : null;
    return C;
  }));
  window.DOS = versDossier(raid, cartes);
  window.CHOIX = null;
  await script('moteur/groupe.js');
  await script('moteur/choix-final.js');
  await script('moteur/app.js');
  // Le dossier s'affiche d'abord, les conditions le complètent quand elles arrivent.
  const etat = document.querySelector('#conditions');
  if (periode(raid).etat === 'ok') etat.textContent = 'Lecture de la météo, de la neige et des bulletins…';
  try {
    const C = await conditions(raid), y = scrollY;
    completer(window.DOS, C);
    window.CHOIX = versChoix(raid, C);
    if (window.CHOIX) { dispatchEvent(new HashChangeEvent('hashchange')); scrollTo(0, y); }
    etat.textContent = message(C);
  } catch (e) { console.error(e); etat.textContent = 'Météo, neige et bulletins indisponibles pour le moment.'; }
}
