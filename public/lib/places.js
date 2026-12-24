// Fenêtre de saisie des places de refuge, pour tous ceux qui ont le lien. Reprend l'apparence de edition.js du gabarit.
import { esc, lettre } from './dossier.js';
import { proche } from './calendrier.js';
import { ecrirePlace, lirePlaces, memeNuit, nuits, versSaisies } from './partage.js';

const CHOIX = { '': 'Garder l\'info trouvée', ok: 'Avec place', warn: 'À confirmer', hot: 'Sans place' }, PRENOM = 'preparation-raid-prenom', RYTHME = 20000;
const jour = (i) => new Date(`${i}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const quand = (t) => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const memoire = (v) => { try { if (v != null) localStorage.setItem(PRENOM, v); return localStorage.getItem(PRENOM) || ''; } catch { return ''; } };

// `redessiner` : réaffiche le dossier. `annoncer` : ligne d'état de la page. `version` : version du raid affichée.
export function installerPlaces({ id, raid, D, places, version, redessiner, annoncer }) {
  const N = nuits(raid, D);
  let dlg = null, k = 0, occupe = false, brouillon = new Map();
  const cle = (n) => `${n.o}|${n.iso}|${n.ref}`, trouve = (n) => places.find((x) => memeNuit(x, n));
  const poser = () => { window.SAISIES = versSaisies(N, places); };
  const recevoir = (P) => { const avant = JSON.stringify(window.SAISIES); places = P; poser(); if (JSON.stringify(window.SAISIES) !== avant) redessiner(); };
  poser();
  if (!N.some((l) => l.length)) return;
  // À trois jours du départ, les places ne se modifient plus : les saisies restent affichées.
  if (!proche(raid)) window.edBtn = (r) => `<button type="button" class="ed-b" data-ed="${esc(r || '')}">Modifier les places des refuges</button>`;
  document.documentElement.classList.add('ed-on');

  const message = (t, c = '') => { const m = dlg.querySelector('.ed-m'); m.textContent = t; m.className = `ed-m ${c}`; };
  const change = () => [...brouillon.values()].filter(({ n, fc, t }) => { const s = trouve(n); return (s?.fc || '') !== fc || (fc && (s?.t || '') !== t); });
  const etat = () => { const c = change().length, b = dlg.querySelector('[data-ed-ok]'); b.disabled = !c || occupe; b.textContent = occupe ? 'Enregistrement…' : c ? `Enregistrer (${c} nuit${c > 1 ? 's' : ''})` : 'Enregistrer'; };
  const liste = () => {
    dlg.querySelector('.ed-l').innerHTML = N[k].map((n, i) => { const s = trouve(n), v = brouillon.get(cle(n)) || { fc: s?.fc || '', t: s?.t || '' };
      return `<fieldset data-i="${i}"><legend>${jour(n.iso)}</legend><p><b>${esc(n.ref)}</b>${s ? `<br><span class="small">${esc(s.par)}, le ${quand(s.le)} : ${CHOIX[s.fc].toLowerCase()}${s.t ? `, ${esc(s.t)}` : ''}</span>` : ''}</p><div class="ed-s">${Object.entries(CHOIX).map(([f, l]) => `<label><input type="radio" name="ed-${i}" value="${f}"${v.fc === f ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div><input type="text" maxlength="80" placeholder="Précision, ex. 7 places" aria-label="Précision pour ${jour(n.iso)}" value="${esc(v.t)}"${v.fc ? '' : ' hidden'}></fieldset>`; }).join('') || '<p>Aucune nuit en refuge dans cette option.</p>';
    etat();
  };
  const creer = () => {
    dlg = document.createElement('dialog'); dlg.className = 'ed'; dlg.setAttribute('aria-labelledby', 'ed-h'); document.body.append(dlg);
    dlg.innerHTML = `<form method="dialog"><h2 id="ed-h">Places des refuges</h2><label class="ed-r">Ton prénom<input type="text" id="ed-p" maxlength="40" autocomplete="given-name" value="${esc(memoire())}"></label>${N.length > 1 ? `<label class="ed-r">Option<select>${raid.options.map((o, i) => `<option value="${i}">${lettre(i)} · ${esc(o.nom)}</option>`).join('')}</select></label>` : ''}<div class="ed-l"></div><p class="ed-m" role="status"></p><div class="ed-a"><button type="button" data-ed-non>Fermer</button><button type="button" class="on" data-ed-ok>Enregistrer</button></div><p class="small">Visible par tous ceux qui ont le lien, avec ton prénom et la date.</p></form>`;
    dlg.addEventListener('submit', (e) => e.preventDefault());
    dlg.addEventListener('input', (e) => {
      if (e.target.id === 'ed-p') { memoire(e.target.value.trim()); return; }
      if (e.target.matches('select')) { k = +e.target.value; liste(); return; }
      const f = e.target.closest('fieldset'); if (!f) return;
      const n = N[k][f.dataset.i], fc = f.querySelector('input[type=radio]:checked').value, t = f.querySelector('input[type=text]');
      t.hidden = !fc;
      // Un autre avis : l'ancienne précision (« 4 places ») ne vaut plus.
      if (e.target.type === 'radio' && trouve(n) && fc !== trouve(n).fc && t.value === trouve(n).t) t.value = '';
      // `vu` : ce que la personne avait sous les yeux en modifiant, pour ne pas écraser la saisie d'un autre.
      const b = brouillon.get(cle(n));
      brouillon.set(cle(n), { n, fc, t: t.value.trim(), vu: b ? b.vu : trouve(n)?.le || null });
      message(''); etat();
    });
    dlg.addEventListener('click', (e) => { if (e.target.matches('[data-ed-non]')) dlg.close(); if (e.target.matches('[data-ed-ok]')) enregistrer(); });
  };
  const ouvrir = (r) => {
    if (!dlg) creer();
    const i = N.findIndex((l) => l[0]?.r === r); k = i >= 0 ? i : N[k].length ? k : N.findIndex((l) => l.length);
    const s = dlg.querySelector('select'); if (s) s.value = k;
    message(''); liste(); if (!dlg.open) dlg.showModal();
  };
  async function enregistrer() {
    const C = change(), par = dlg.querySelector('#ed-p').value.trim();
    if (!C.length || occupe) return;
    if (!par) { message('Indique ton prénom.', 'hot'); dlg.querySelector('#ed-p').focus(); return; }
    occupe = true; etat(); message('');
    try {
      for (const { n, fc, t, vu } of C) { const r = await ecrirePlace(id, { o: n.o, iso: n.iso, ref: n.ref, fc, t: fc ? t : '', par, vu }); brouillon.delete(cle(n)); recevoir(r.places); }
      brouillon.clear(); occupe = false; dlg.close(); annoncer('Places enregistrées, visibles par tous.');
    } catch (e) {
      occupe = false;
      if (e.places) { recevoir(e.places); brouillon.forEach((b) => { b.vu = trouve(b.n)?.le || null; }); liste(); } else etat();
      message(e.statut === 0 ? 'Pas de réseau. Ta saisie reste ici, réessaie plus tard.' : e.message, 'hot');
    }
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-ed]'); if (b && !proche(raid)) { e.preventDefault(); ouvrir(b.dataset.ed); } });

  // Les saisies des autres arrivent sans recharger, tant que la page est visible.
  let dernier = Date.now();
  const relire = async () => {
    if (document.hidden || occupe || dlg?.open) return;
    dernier = Date.now();
    try { const r = await lirePlaces(id); if (!occupe) recevoir(r.places); if (version && r.v > version) annoncer('Le raid a changé. Recharge la page pour voir la suite.'); } catch (e) { if (e.statut === 404) { annoncer(e.message); clearInterval(minuterie); } }
  };
  const minuterie = setInterval(relire, RYTHME);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - dernier > 5000) relire(); });
}
