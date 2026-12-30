const test = require('node:test');
const assert = require('node:assert');
const K = require('../kachelkiste/logik.js');
const form = (b, h, n) => K.FORMEN.findIndex((f) => f.b === b && f.h === h && f.felder.length === n);
const EINS = form(1, 1, 1), QUER3 = form(3, 1, 3), NEUN = form(3, 3, 9);
// Fester Zufall, damit jeder Lauf gleich ist
const wuerfel = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

test('Teile bleiben auf der Wand und überdecken nichts', () => {
  const w = K.leer();
  assert.ok(K.passt(w, QUER3, 6, 8));
  assert.ok(!K.passt(w, QUER3, 7, 8));
  assert.ok(!K.passt(w, QUER3, -1, 0));
  w[1] = 0;
  assert.ok(!K.passt(w, QUER3, 0, 0));
});
test('keine Form kommt doppelt vor', () => {
  assert.equal(new Set(K.FORMEN.map((f) => JSON.stringify(f.felder))).size, K.FORMEN.length);
});
test('eine volle Reihe verschwindet, der Rest bleibt', () => {
  const w = K.leer();
  for (let x = 0; x < 6; x++) w[x] = x % 3;
  w[40] = 2;
  const e = K.setze(w, { f: QUER3, g: 4 }, 6, 0);
  assert.equal(e.reihen.length, 1);
  assert.equal(e.muster.length, 0);
  assert.deepEqual(e.danach.flatMap((g, i) => (g >= 0 ? [i] : [])), [40]);
  assert.equal(K.punkte(e, 1), 3 + 20);
  assert.equal(K.punkte(e, 3), 3 + 20 + 20);
});
test('Waagerecht und senkrecht zugleich, mit Muster und leerer Wand', () => {
  const w = K.leer();
  for (let i = 1; i < 9; i++) w[i] = w[i * 9] = 1;
  const e = K.setze(w, { f: EINS, g: 0 }, 0, 0);
  assert.equal(e.reihen.length, 2);
  assert.equal(e.muster.length, 2);
  assert.equal(K.punkte(e, 1), 1 + 60 + 60 + 200);
});
test('Ende erst, wenn auch das Regal nicht mehr hilft', () => {
  const wand = K.leer().map((_, i) => ((i % 9 + Math.floor(i / 9)) % 2 ? 0 : -1));   // Schachbrett
  const gross = { f: NEUN, g: 0 };
  assert.ok(K.vorbei({ wand, kiste: [gross, gross, null], regal: null }));
  assert.ok(!K.vorbei({ wand, kiste: [gross, null, null], regal: null }));
  assert.ok(K.vorbei({ wand, kiste: [gross, null, null], regal: gross }));
  assert.ok(!K.vorbei({ wand, kiste: [gross, null, null], regal: { f: EINS, g: 0 } }));
});
test('neue Teile: mindestens eines passt, auch auf einer fast vollen Wand', () => {
  const z = wuerfel(7), wand = K.leer().map((_, i) => ((i % 9 + Math.floor(i / 9)) % 9 ? 0 : -1));
  for (let i = 0; i < 20; i++) assert.ok(K.fuelle(wand, z).some((t) => K.passtIrgendwo(wand, t.f)));
});
test('ganze Spiele laufen bis zum Ende durch', () => {
  for (let s = 1; s <= 15; s++) {
    const z = wuerfel(s), lauf = K.neu(z);
    let zuege = 0;
    while (!K.vorbei(lauf) && zuege++ < 3000) {
      const n = lauf.kiste.findIndex((t) => t && K.passtIrgendwo(lauf.wand, t.f));
      if (n < 0) {
        if (lauf.regal && K.passtIrgendwo(lauf.wand, lauf.regal.f)) { lauf.kiste[lauf.kiste.indexOf(null)] = lauf.regal; lauf.regal = null; continue; }
        lauf.regal = lauf.kiste.find(Boolean); lauf.kiste = [null, null, null];
      } else {
        const t = lauf.kiste[n], frei = lauf.wand.map((_, i) => i).filter((i) => K.passt(lauf.wand, t.f, i % 9, Math.floor(i / 9)));
        const i = frei[Math.floor(z() * frei.length)];
        lauf.wand = K.setze(lauf.wand, t, i % 9, Math.floor(i / 9)).danach;
        lauf.kiste[n] = null;
      }
      if (!lauf.kiste.some(Boolean)) lauf.kiste = K.fuelle(lauf.wand, z);
    }
    assert.ok(zuege > 5 && zuege < 3000, 'Züge: ' + zuege);
  }
});
test('kaputte Spielstände werden ersetzt, der Rekord bleibt', () => {
  for (const s of [null, 'x', {}, { wand: [1], rekord: 50 }, { ...K.neu(), kiste: [null, null, null] }, { ...K.neu(), wand: Array(81).fill(9) }]) {
    const g = K.lies(s);
    assert.equal(g.wand.length, 81);
    assert.ok(g.kiste.every(Boolean));
  }
  assert.equal(K.lies({ rekord: 50 }).rekord, 50);
  const g = { ...K.lies(null), punkte: 12, rekord: 30, ton: false };
  assert.deepEqual(K.lies(JSON.parse(JSON.stringify(g))), g);
});
