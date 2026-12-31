// Erzeugt Töne und Musik als WAV (22050 Hz, 16 Bit, mono). Alles selbst berechnet.
const HZ = 22050, TAU = Math.PI * 2;
let saat = 11; const rausch = () => { saat = (saat * 16807) % 2147483647; return saat / 1073741823.5 - 1; };
const puffer = (s) => new Float32Array(Math.round(s * HZ));
function wav(d, spitze = .9) {
  let m = 0; for (const v of d) m = Math.max(m, Math.abs(v));
  const b = Buffer.alloc(44 + d.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + d.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(d.length * 2, 40);
  d.forEach((v, i) => b.writeInt16LE(Math.round(v / m * spitze * 32767), 44 + i * 2));
  return { daten: b, anzahl: d.length, rate: HZ };
}
function glocke(d, hz, ab = 0, laut = 1, lang = .7) { for (const [k, l] of [[1, 1], [2.76, .35], [5.4, .15]]) { if (hz * k > 10000) continue; const n = Math.floor(ab * HZ); for (let i = 0; i < lang * 1.6 * HZ && n + i < d.length; i++) { const t = i / HZ; d[n + i] += Math.sin(TAU * hz * k * t) * laut * l * Math.min(1, t / .004) * Math.exp(-t * 5.5 * Math.sqrt(k) / lang); } } }
const mit = (s, f) => { const d = puffer(s); f(d); const n = Math.min(400, d.length); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return wav(d); };

function musik() {
  // 100 Schläge je Minute, 8 Takte, eigene Folge: Fis-Moll, D, A, E
  const S = 60 / 100, L = S * 32, d = puffer(L), n = d.length, ton = (m) => 440 * 2 ** ((m - 69) / 12);
  const AKKORDE = [[42, 61, 66, 69], [38, 62, 66, 69], [45, 61, 64, 69], [40, 59, 64, 68]];
  const dazu = (ab, lang, f) => { const a = Math.round(ab * HZ); for (let i = 0; i < lang * HZ; i++) d[(a + i) % n] += f(i / HZ, i); };       // läuft am Ende vorn weiter, damit die Schleife nahtlos ist
  const saege = (p) => 2 * (p - Math.floor(p + .5));
  for (let t = 0; t < 8; t++) {
    const [bass, ...hoch] = AKKORDE[Math.floor(t / 2) % 4], ab = t * 4 * S;
    for (const m of hoch) for (const v of [-.06, .07]) { let y = 0; dazu(ab, 4 * S + .3, (u) => { y += (saege(ton(m + v) * u) - y) * (.07 + .04 * Math.sin(u * 1.3 + t)); return y * .1 * Math.min(1, u / .25, Math.max(0, (4 * S + .3 - u) / .3)); }); }
    for (let i = 0; i < 8; i++) { let y = 0; const m = bass + (i % 4 === 3 ? 12 : 0); dazu(ab + i * S / 2, S * .46, (u) => { y += (saege(ton(m) * u) * .7 + Math.sin(TAU * ton(m) * u) - y) * (.05 + .28 * Math.exp(-u * 12)); return y * .3 * Math.min(1, u / .005, (S * .46 - u) / .03); }); }
    const folge = [0, 2, 1, 2, 0, 1, 2, 1], hebung = t % 4 === 3 ? 12 : 0;
    for (let i = 0; i < 16; i++) { if (t < 2 && i % 2) continue; const m = hoch[folge[(i + t) % 8]] + 12 + (i % 8 === 6 ? hebung : 0); for (const [echo, l] of [[0, .1], [S * .75, .045]]) dazu(ab + i * S / 4 + echo, .3, (u) => (Math.sin(TAU * ton(m) * u) + .3 * Math.sin(TAU * 2 * ton(m) * u)) * l * Math.min(1, u / .004) * Math.exp(-u * 13)); }
    for (let i = 0; i < 4; i++) {
      dazu(ab + i * S, .22, (u) => Math.sin(TAU * (46 * u + 7 * (1 - Math.exp(-u * 32)))) * .5 * Math.exp(-u * 13));
      if (i % 2) { let y = 0; dazu(ab + i * S, .2, (u) => { const x = rausch(); y += (x - y) * .35; return (x - y) * .2 * Math.exp(-u * 20) + Math.sin(TAU * 190 * u) * .12 * Math.exp(-u * 28); }); }
      let z = 0; dazu(ab + (i + .5) * S, .06, (u) => { const x = rausch(); const v = x - z; z = x; return v * .05 * Math.exp(-u * 60); });
    }
  }
  return wav(d, .85);
}

export function klaenge() {
  const klirr = mit(.9, (d) => { let y = 0; for (let i = 0; i < d.length; i++) { const x = rausch(); y += (x - y) * .5; d[i] += (x - y) * .8 * Math.exp(-i / HZ * 10); } for (let i = 0; i < 12; i++) glocke(d, 1700 + (rausch() + 1) * 1800, (rausch() + 1) * .22, .22, .2 + (rausch() + 1) * .12); });
  return {
    'Töne': {
      kristall: mit(.5, (d) => glocke(d, 1047, 0, 1, .4)), klirr, riss: mit(.14, (d) => glocke(d, 2900, 0, 1, .1)),
      feder: mit(.7, (d) => { glocke(d, 196, 0, 1, .5); glocke(d, 392, .06, .6, .5); }), glocke: mit(.5, (d) => glocke(d, 262, 0, 1, .35)),
      schub: mit(.7, (d) => { glocke(d, 392, 0, 1, .4); glocke(d, 784, .07, 1, .4); let y = 0; for (let i = 0; i < d.length; i++) { const u = i / HZ; y += (rausch() - y) * (.05 + .3 * u); d[i] += y * .6 * Math.exp(-u * 5); } }),
      salto: mit(1, (d) => [523, 659, 784, 1047].forEach((h, i) => glocke(d, h, i * .07, 1, .8))), landung: mit(.25, (d) => glocke(d, 180, 0, 1, .15)),
      ziel: mit(1.5, (d) => [523, 659, 880, 1319].forEach((h, i) => glocke(d, h, i * .1, 1, 1.2))),
    },
    Motor: { motor: (() => { const d = puffer(4); let y = 0; for (let i = -HZ; i < d.length; i++) { const p = 96 * i / HZ, x = 1.2 * (p - Math.floor(p + .5)) + .5 * (4 * Math.abs(2 * p - Math.floor(2 * p + .5)) - 1); y += (x - y) * .16; if (i >= 0) d[i] = y; } return wav(d, .8); })() },
    Musik: { musik: musik() },
  };
}
