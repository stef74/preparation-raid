// Archive ZIP sans compression : assez pour quelques fichiers de texte, sans dépendance.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
export const crc32 = (o) => { let c = ~0; for (const x of o) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };

// `fichiers` : [[nom, texte]]. Rend les octets de l'archive.
export function zip(fichiers, date = new Date()) {
  const E = new TextEncoder(), h = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1), j = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const locaux = [], central = []; let pos = 0;
  const bloc = (n, champs) => { const v = new DataView(new ArrayBuffer(n)); let p = 0; for (const [t, x] of champs) { if (t === 4) v.setUint32(p, x, true); else v.setUint16(p, x, true); p += t; } return new Uint8Array(v.buffer); };
  for (const [nom, texte] of fichiers) {
    const n = E.encode(nom), d = E.encode(texte), commun = [[2, 20], [2, 0x800], [2, 0], [2, h], [2, j], [4, crc32(d)], [4, d.length], [4, d.length], [2, n.length], [2, 0]];
    central.push(bloc(46, [[4, 0x02014b50], [2, 20], ...commun, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]), n);
    locaux.push(bloc(30, [[4, 0x04034b50], ...commun]), n, d); pos += 30 + n.length + d.length;
  }
  const taille = central.reduce((a, x) => a + x.length, 0), fin = bloc(22, [[4, 0x06054b50], [2, 0], [2, 0], [2, fichiers.length], [2, fichiers.length], [4, taille], [4, pos], [2, 0]]);
  const out = new Uint8Array(pos + taille + 22); let p = 0;
  for (const x of [...locaux, ...central, fin]) { out.set(x, p); p += x.length; }
  return out;
}
