// Ouvre le raid demandé par l'adresse : `raid`, enregistré sur cet appareil, ou `partage`, reçu par un lien.
import { lireRaids, verifier } from './stock.js';
import { ouvrir } from './partage.js';

export async function chargerRaid(Q = new URLSearchParams(location.search)) {
  const id = Q.get('raid');
  let raid = lireRaids().find((r) => r.id === id), absent = 'Ce raid n\'est pas enregistré sur cet appareil.', partage = null, alerte = '';
  const auteur = !!raid, lien = raid?.partage?.id || (/^[0-9a-f]{32}$/.test(Q.get('partage')) ? Q.get('partage') : null);
  if (lien) try {
    const p = await ouvrir(lien);
    partage = { id: lien, places: p.places, version: p.v };
    // L'IA a écrit depuis la dernière ouverture de l'éditeur : on montre la version en ligne.
    if (raid && !raid.partage.du && raid.partage.v !== p.v) raid = { ...verifier(p.raid), id: raid.id };
    if (!raid) raid = { ...verifier(p.raid), id: lien.slice(0, 20) };
  } catch (e) { if (raid) alerte = `Places des refuges non lues : ${e.message}`; else absent = e.message; }
  else if (Q.has('partage')) absent = 'Ce lien de partage est incomplet.';
  return { id, raid, auteur, partage, absent, alerte };
}
