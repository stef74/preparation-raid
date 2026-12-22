import { lireRaids } from './lib/stock.js';
import { versDossier, pointsDuJour } from './lib/dossier.js';
import { composer } from './lib/carte.js';

const id = new URLSearchParams(location.search).get('raid'), raid = lireRaids().find((r) => r.id === id);
document.querySelector('#retour').href = `./?raid=${encodeURIComponent(id || '')}`;
const script = (src) => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = ko; document.body.append(s); });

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
  await script('moteur/choix-final.js');
  await script('moteur/app.js');
}
