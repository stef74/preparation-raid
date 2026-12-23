// Raids partagés. Un objet Durable par partage : le raid, sa clé de modification et les places saisies par les participants.
// Lire et saisir une place : il suffit d'avoir le lien. Changer ou effacer le raid : il faut la clé, gardée sur l'appareil de l'auteur.
import { verifier } from '../public/lib/stock.js';
import { appliquer } from './ia.js';

export const json = (corps, statut = 200, cache = 'no-store') =>
  new Response(JSON.stringify(corps), { status: statut, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache } });
const non = (statut, erreur, plus) => json({ erreur, ...plus }, statut);

const JOUR = 864e5, GARDE = 90 * JOUR, MAX = 1.5e6, NUITS = 500;
const hexa = (o) => [...o].map((x) => x.toString(16).padStart(2, '0')).join('');
const secret = () => hexa(crypto.getRandomValues(new Uint8Array(16)));
const empreinte = async (t) => hexa(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))));
const ligne = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');

// Refuse un corps trop gros sans attendre la fin de l'envoi.
async function lire(requete, max) {
  const morceaux = [];
  let n = 0;
  for await (const m of requete.body || []) { n += m.byteLength; if (n > max) return { trop: true }; morceaux.push(m); }
  try { return { v: JSON.parse(await new Blob(morceaux).text()) }; } catch { return { v: null }; }
}

export function lireSaisie(x) {
  const s = { o: ligne(x?.o, 20), iso: ligne(x?.iso, 10), ref: ligne(x?.ref, 200), fc: x?.fc, t: ligne(x?.t, 80), par: ligne(x?.par, 40) };
  if (!/^[a-z0-9]{3,20}$/.test(s.o) || !/^\d{4}-\d\d-\d\d$/.test(s.iso) || !s.ref || !['', 'ok', 'warn', 'hot'].includes(s.fc)) return null;
  return s;
}
const cleNuit = (s) => `${s.o}|${s.iso}|${s.ref}`;

const LOURD = 'Ce raid est trop lourd pour être partagé. Retire une option ou allège les GPX.';
const tete = (r, n) => r.headers.get(n) || '';

export class Partage {
  constructor(ctx) { this.s = ctx.storage; this.file = Promise.resolve(); }

  async garder(raid) {
    // Le raid s'efface trois mois après le départ ou la dernière modification.
    const fin = Math.max(Date.now(), raid?.depart ? Date.parse(raid.depart) || 0 : 0) + GARDE;
    await this.s.setAlarm(Math.min(fin, Date.now() + 800 * JOUR));
  }

  async alarm() { await this.s.deleteAll(); }

  // Une demande à la fois : deux écritures ne se marchent jamais dessus.
  async fetch(requete) {
    const quoi = new URL(requete.url).pathname.slice(1), corps = ['POST', 'PUT'].includes(requete.method) ? await lire(requete, quoi === 'places' ? 4000 : MAX) : {};
    if (corps.trop) return non(413, LOURD);
    const tour = this.file.then(() => this.traiter(requete, quoi, corps.v));
    this.file = tour.catch(() => {});
    return tour;
  }

  async raid() { return JSON.parse(new TextDecoder().decode(await this.s.get('raid'))); }

  async traiter(requete, quoi, v) {
    const M = requete.method, infos = await this.s.get('infos'), cle = await empreinte(tete(requete, 'x-cle'));
    if (M === 'POST' && quoi === 'raid') return infos ? non(409, 'Ce partage existe déjà.') : this.ecrire(v, { cle, v: 0 });
    if (!infos) return non(404, 'Ce partage n\'existe pas ou plus.');
    if (quoi === 'places') {
      if (M === 'GET') return json({ v: infos.v, places: (await this.s.get('places')) || [] });
      if (M === 'PUT') return this.saisir(v, infos);
    }
    if (quoi === 'raid' && M === 'GET') return json({ v: infos.v, maj: infos.maj, raid: await this.raid(), places: (await this.s.get('places')) || [] });
    // L'IA a sa propre clé : lire, ajouter une option, compléter un jour. Ni effacer, ni changer le reste.
    if (quoi === 'ia') {
      if (!infos.ia || infos.ia !== cle) return non(403, 'Ce lien privé n\'est plus valable. Demande-en un nouveau dans l\'appli.');
      if (M === 'GET') return json({ v: infos.v, raid: await this.raid(), places: (await this.s.get('places')) || [] });
      if (M === 'POST') {
        const raid = await this.raid();
        let fait;
        try { fait = appliquer(raid, v); } catch (e) { return non(400, e.message); }
        const r = await this.ecrire(raid, infos);
        return r.ok ? json({ ...(await r.json()), ...fait }) : r;
      }
    }
    if (['raid', 'acces-ia'].includes(quoi) && ['PUT', 'DELETE'].includes(M)) {
      if (cle !== infos.cle) return non(403, 'Seul l\'auteur du partage peut le modifier.');
      if (quoi === 'acces-ia') {
        const neuve = M === 'PUT' ? secret() : null;
        await this.s.put('infos', { ...infos, ia: neuve && await empreinte(neuve) });
        return json({ cle: neuve });
      }
      if (M === 'PUT') {
        const vu = tete(requete, 'x-version');
        if (vu && Number(vu) !== infos.v) return non(409, 'Le raid a changé entre-temps.', { v: infos.v, raid: await this.raid() });
        return this.ecrire(v, infos);
      }
      await this.s.deleteAlarm(); await this.s.deleteAll();
      return json({ ok: true });
    }
    return non(405, 'Méthode non autorisée');
  }

  async ecrire(v, infos) {
    let raid;
    try { raid = verifier(v); } catch (e) { return non(400, e.message); }
    const o = new TextEncoder().encode(JSON.stringify(raid));
    if (o.byteLength > MAX) return non(413, LOURD);
    const suite = { ...infos, v: infos.v + 1, maj: new Date().toISOString(), depart: raid.depart };
    await this.s.put({ raid: o, infos: suite });
    await this.garder(raid);
    return json({ v: suite.v, maj: suite.maj });
  }

  async saisir(v, infos) {
    const s = lireSaisie(v);
    if (!s) return non(400, 'Saisie illisible.');
    if (!s.par) return non(400, 'Indique ton prénom.');
    const L = (await this.s.get('places')) || [], k = cleNuit(s), avant = L.find((x) => cleNuit(x) === k), reste = L.filter((x) => x !== avant);
    // Quelqu'un d'autre a saisi cette nuit entre-temps : on montre sa saisie au lieu de l'écraser.
    if ((avant?.le || null) !== (v.vu || null)) return non(409, `${avant ? `${avant.par} vient de modifier` : 'Quelqu\'un vient d\'effacer'} cette nuit. Vérifie avant d'enregistrer.`, { places: L });
    if (reste.length >= NUITS) return non(400, 'Trop de saisies sur ce raid.');
    const places = s.fc ? [...reste, { ...s, le: new Date().toISOString() }] : reste;
    await this.s.put('places', places);
    await this.garder(infos);
    return json({ v: infos.v, places });
  }
}

// `espace` : ctx.exports.Partage. `frein` : limite d'écritures par adresse, facultative.
export async function routePartage(requete, chemin, espace, frein) {
  const m = chemin.match(/^\/api\/partage(?:\/([0-9a-f]{32})(\/places|\/acces-ia)?)?$/);
  if (!m) return null;
  const M = requete.method, [, id, suite] = m;
  if (M !== 'GET' && frein && !(await frein.limit({ key: requete.headers.get('cf-connecting-ip') || '?' })).success) return non(429, 'Trop d\'enregistrements d\'affilée. Réessaie dans une minute.');
  const vers = (n, quoi, entetes) => espace.get(espace.idFromName(n)).fetch(new Request(`https://partage/${quoi}`, { method: M, headers: entetes, body: M === 'GET' || M === 'DELETE' ? undefined : requete.body, duplex: 'half' }));
  if (!id) {
    if (M !== 'POST') return non(405, 'Méthode non autorisée');
    const neuf = secret(), cle = secret(), r = await vers(neuf, 'raid', { 'x-cle': cle });
    return r.ok ? json({ id: neuf, cle, ...(await r.json()) }, 201) : r;
  }
  if (M === 'POST') return non(405, 'Méthode non autorisée');
  return vers(id, suite ? suite.slice(1) : 'raid', { 'x-cle': tete(requete, 'x-cle'), 'x-version': tete(requete, 'x-version') });
}
