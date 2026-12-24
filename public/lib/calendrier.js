// Les moments du raid : avant, à partir de J-3, puis chaque soir. Tout est compté à l'heure de Paris.
const heureParis = (t) => { const p = Object.fromEntries(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(t).map((x) => [x.type, x.value])); return { jour: `${p.year}-${p.month}-${p.day}`, h: +p.hour }; };
const ecart = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / 864e5);

// À partir de trois jours avant le départ : les places des refuges ne se modifient plus. Vrai aussi pendant et après le raid.
export const proche = (raid, t = new Date()) => !!raid.depart && ecart(heureParis(t).jour, raid.depart) <= 3;
export const fini = (raid, n, t = new Date()) => !!raid.depart && ecart(raid.depart, heureParis(t).jour) >= n;

// Jour du raid à décider : celui du lendemain à partir de midi, sinon celui en cours. Rend { k, demain } ou null.
export function aDecider(raid, n, t = new Date()) {
  if (!raid.depart) return null;
  const { jour, h } = heureParis(t), demain = h >= 12, k = ecart(raid.depart, jour) + (demain ? 1 : 0);
  return k >= 0 && k < n ? { k, demain } : null;
}
