import { ecrireRaids, lireRaids } from './lib/stock.js';
import { renvoyer } from './lib/partage.js';
import { chargerRaid } from './lib/charger.js';
import { empreintes } from './lib/fusion.js';
import { installerPreparation } from './lib/preparation.js';
import { installerPlaces } from './lib/places.js';
import { lettre, versDossier, pointsCarte, pointsDuJour } from './lib/dossier.js';
import { composer } from './lib/carte.js';
import { chargerConditions, completer, message, periode, versChoix } from './lib/conditions.js';

const Q = new URLSearchParams(location.search), etat = document.querySelector('#conditions'), annonce = document.querySelector('#annonce');
const annoncer = (t) => { annonce.textContent = t; };
const redessiner = () => { const y = scrollY; dispatchEvent(new HashChangeEvent('hashchange')); scrollTo(0, y); };

// L'auteur voit aussi les places saisies.
const { id, raid, auteur, partage, absent, alerte } = await chargerRaid(Q);
if (alerte) annoncer(alerte);
const retour = document.querySelector('#retour');
retour.href = `./?raid=${encodeURIComponent(id || '')}`;
if (Q.has('partage')) retour.parentElement.hidden = true;
// L'auteur valide depuis le dossier, après avoir comparé. Envoi impossible : l'éditeur renverra à la prochaine ouverture.
async function choisir(valide) {
  const L = lireRaids(), r = L.find((x) => x.id === id); if (!r) return;
  r.valide = valide; if (r.partage) r.partage.du = true;
  ecrireRaids(L);
  if (r.partage) try { const base = empreintes(r), { v } = await renvoyer(r); Object.assign(r.partage, { v, base, du: false }); ecrireRaids(L); } catch (e) { console.warn('Envoi remis à plus tard', e); }
  location.hash = ''; location.reload();
}
function barreChoix() {
  const z = document.querySelector('#validation'), v = raid.options.findIndex((o) => o.id === raid.valide), k = raid.options.findIndex((_, i) => location.hash.startsWith(`#o${i + 1}`)), i = raid.options.length === 1 ? 0 : k;
  const vue = i >= 0 && i !== v ? raid.options[i] : null;
  z.innerHTML = `${v >= 0 ? `<span class="pill ok">Option ${lettre(v)} validée</span>` : ''}${vue ? `<button type="button" data-v="${vue.id}">Valider l'option ${lettre(i)}</button>` : ''}${v >= 0 && !vue ? '<button type="button" class="s" data-v="">Revenir au choix</button>' : ''}`;
}
document.querySelector('#validation').addEventListener('click', (e) => { const v = e.target.dataset.v; if (v === undefined) return; e.target.disabled = true; choisir(v || null); });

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
  document.querySelector('#main').textContent = raid ? 'Ce raid n\'a pas encore d\'étape.' : absent;
} else {
  raid.options = raid.options.filter((o) => o.jours.length);
  const cartes = await Promise.all(raid.options.map(async (o) => {
    const jours = o.jours.map((j, i) => pointsDuJour(j, i === o.jours.length - 1)), tous = jours.flat(), pays = [...new Set(o.jours.map((j) => j.calc?.pays).filter(Boolean))];
    const C = await Promise.all(o.jours.map((j, i) => pointsCarte(j, i === o.jours.length - 1)).map((p, i) => (p.length ? composer(p, o.jours[i].calc?.pays || (pays.length === 1 ? pays[0] : 'XX'), { pentes: true }) : undefined)));
    C.ensemble = tous.length ? await composer(tous, pays.length === 1 ? pays[0] : 'XX', { zmax: 13 }) : null;
    return C;
  }));
  window.DOS = versDossier(raid, cartes);
  window.CHOIX = null;
  const poser = installerPreparation({ raid, D: window.DOS, editer: auteur ? `./?raid=${encodeURIComponent(id)}#prep` : null, carnet: `carnet${location.search}`, annoncer });
  if (auteur) { barreChoix(); addEventListener('hashchange', barreChoix); }
  if (partage) installerPlaces({ ...partage, raid, D: window.DOS, redessiner, annoncer });
  await script('moteur/groupe.js');
  await script('moteur/choix-final.js');
  await script('moteur/app.js');
  // Le dossier s'affiche d'abord, les conditions le complètent quand elles arrivent.
  if (periode(raid).etat === 'ok') etat.textContent = 'Lecture de la météo, de la neige et des bulletins…';
  try {
    const C = await conditions(raid);
    completer(window.DOS, C);
    window.CHOIX = versChoix(raid, C);
    if (poser) poser(C);
    if (window.CHOIX || poser) redessiner();
    etat.textContent = message(C);
  } catch (e) { console.error(e); etat.textContent = 'Météo, neige et bulletins indisponibles pour le moment.'; }
}
