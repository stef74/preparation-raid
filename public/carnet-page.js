import { chargerRaid } from './lib/charger.js';
import { aLire, carnet, lireTopos, STYLE } from './lib/carnet.js';

const $ = (s) => document.querySelector(s), style = document.createElement('style');
style.textContent = STYLE; document.head.append(style);
$('#retour').href = `dossier${location.search}`;
$('#imprimer').addEventListener('click', () => print());
const { raid, absent } = await chargerRaid(), o = raid?.options.find((x) => x.id === raid.valide);
if (!o) $('#etat').textContent = raid ? 'Valide d\'abord une option.' : absent;
else {
  const ids = aLire(o), T = await lireTopos(ids, (n, N) => { $('#etat').textContent = `Lecture des topos : ${n} sur ${N}…`; }), rates = ids.filter((i) => !T.get(i)).length;
  $('#main').innerHTML = carnet(raid, o, T); document.title = `Carnet de topos, ${raid.titre || o.nom}`;
  $('#etat').textContent = rates ? `${rates} topo${rates > 1 ? 's' : ''} non lu${rates > 1 ? 's' : ''} : recharge la page plus tard.` : ''; $('#imprimer').disabled = false;
}
