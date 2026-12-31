// Ein Testfahrer rechnet voraus und muss jedes Level und jeden Abschnitt schaffen.
const test = require('node:test');
const assert = require('node:assert');
const { Fahrt, LEVEL, TEILE, TEMPO } = require('../rider-3d/logik.js');

// Fahrweisen: erst n Schritte halten (oder nicht), danach am Boden Gas bis zum Tempo v (-1: rollen lassen) und in der Luft nichts
const WEISEN = [{ n: 0 }, ...[24, 60, 110, 170, 240].map((n) => ({ n, halten: false })), ...[70, 90, 110, 130, 160, 190].map((n) => ({ n, halten: true })), ...[17, 14, 11, 8].map((v) => ({ n: 0, v })), ...[0, 24, 48, 80].map((n) => ({ n, halten: true, v: -1 }))];
const gas = (f, w, i) => (i < w.n ? w.halten : f.rad.boden && f.rad.v < (w.v ?? 99));
// Wie lange überlebt man damit? Wer überlebt, wird danach bewertet, wie weit er kommt: nur stehen bleiben gilt nicht.
function voraus(f, w, schritte) {
  const k = f.kopie();
  let frueh = 0;                       // zählt mehr, sonst wartet er ewig auf später
  for (let i = 0; i < schritte && !k.gewonnen; i++) {
    k.schritt(gas(k, w, i));
    k.ereignisse.length = 0;
    if (k.tot) return i;
    if (i === 119) frueh = k.rad.x - f.rad.x;
  }
  return 1000 + frueh * 4 + k.rad.x - f.rad.x + (k.gewonnen ? 1000 : 0);
}
function fahre(f, sekunden = 150) {
  for (let i = 0; i < sekunden * 5 && !f.tot && !f.gewonnen; i++) {
    let best = null;
    for (const w of WEISEN) {
      const t = voraus(f, w, 420);
      if (!best || t > best.t) best = { t, w };
      if (w === WEISEN[0] && t > 1012) break;
    }
    for (let k = 0; k < 24; k++) f.schritt(gas(f, best.w, k));
  }
  return f;
}

test('jedes Level ist zu schaffen', () => {
  LEVEL.forEach((_, level) => {
    const f = fahre(new Fahrt({ level }));
    assert.ok(f.gewonnen, `Level ${level + 1}: ${f.tot || 'Zeit um'} bei x=${f.rad.x.toFixed()} von ${f.bau.ziel.toFixed()}`);
    if (process.env.ZEIGE) console.log(level + 1, f.zeit.toFixed(1) + ' s', f.steine + '/' + f.bau.steine.length, f.salti, f.punkte);
  });
});
test('jeder Abschnitt ist zu schaffen, auch im Stand oder mit Tempo', () => {
  const schlecht = [];
  for (const teil of Object.keys(TEILE)) for (const d of [TEILE[teil].ab, .5, 1]) for (let saat = 1; saat <= 8; saat++) for (const v of [0, TEMPO]) {
    const f = fahre(new Fahrt({ teil, d: Math.max(d, TEILE[teil].ab), saat, v }));
    if (!f.gewonnen) schlecht.push(`${teil} d=${d} saat=${saat} v=${v}: ${f.tot} x=${f.rad.x.toFixed()}`);
  }
  assert.deepEqual(schlecht, []);
});
test('ab Level 8 reicht es nicht, nur am Boden Gas zu geben', () => {
  const faehrt = (gas) => LEVEL.flatMap((_, level) => { const f = new Fahrt({ level }); for (let i = 0; i < 18000 && !f.tot && !f.gewonnen; i++) f.schritt(gas(f)); return f.gewonnen ? [level + 1] : []; });
  assert.deepEqual(faehrt(() => true), []);
  const leicht = faehrt((f) => f.rad.boden);
  assert.ok(leicht.includes(1) && leicht.includes(2), 'die ersten Level sind leicht');
  assert.ok(leicht.filter((l) => l > 7).length <= 2, String(leicht));
});
test('Salto zählt, auf dem Dach endet die Fahrt', () => {
  const f = new Fahrt({ teil: 'tiefsprung', d: .3, saat: 1 });
  for (let i = 0; i < 4000 && !f.tot && !f.gewonnen; i++) { const m = f.rad; f.schritt(m.boden || m.gedreht < 5.3); }
  assert.ok(f.gewonnen); assert.ok(f.salti >= 1);
  const g = new Fahrt({ teil: 'tiefsprung', d: .3, saat: 1 });
  for (let i = 0; i < 4000 && !g.tot && !g.gewonnen; i++) { const m = g.rad; g.schritt(m.boden || m.gedreht < 2.6); }
  assert.equal(g.tot, 'dach');
});
test('Endlos baut immer weiter und bleibt auf ungefähr einer Höhe', () => {
  const f = fahre(new Fahrt({ endlos: true, saat: 5 }), 60);
  assert.ok(f.rad.x > 400 && f.bau.x > f.rad.x);
  assert.ok(f.bahnen.every((b) => b.punkte[0].y > -30 && b.punkte[0].y < 14));
});
test('Landung auf dem Hinterrad: das Vorderrad kippt nach, statt am Boden zu kleben', () => {
  const f = new Fahrt({ teil: 'tiefsprung', d: .3, saat: 1, v: 15 }), m = f.rad;
  let winkel = m.w, seit = 0, dauer = 0;
  while (!f.tot && !f.gewonnen) {
    const vorher = m.boden;
    f.schritt(m.boden || m.gedreht < .1);
    assert.ok(Math.abs(m.w - winkel) < .15, `kein Ruck bei x=${m.x.toFixed()}`);
    if (m.boden && !vorher && m.luft > .5) { assert.ok(m.nick > .5); seit = f.zeit; }
    if (seit && !dauer && m.nick < .05) dauer = f.zeit - seit;
    winkel = m.w;
  }
  assert.ok(f.gewonnen); assert.ok(dauer > .2 && dauer < .8, String(dauer));
});
