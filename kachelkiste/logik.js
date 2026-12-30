// Regeln der Kachelkiste, ohne Bezug zur Seite, damit sie sich mit "node --test" prüfen lassen.
// Die Wand ist eine Liste aus 81 Feldern: -1 ist leer, sonst die Nummer der Glasur.
// Ein Teil ist { f: Nummer der Form, g: Nummer der Glasur }.
const Kiste = (() => {
  const N = 9, GLASUREN = 5;

  // Bild der Form, Häufigkeit, in wie viele Richtungen sie gedreht vorkommt
  const VORLAGEN = [
    ['#', 2, 1], ['##', 3, 2], ['###', 4, 2], ['####', 3, 2], ['#####', 2, 2],
    ['##/#.', 5, 4], ['##/##', 4, 1], ['###/###', 3, 2], ['###/#..', 5, 4], ['###/..#', 5, 4],
    ['###/.#.', 5, 4], ['##./.##', 3, 2], ['.##/##.', 3, 2], ['###/#../#..', 3, 4],
    ['.#./###/.#.', 2, 1], ['#.#/###', 3, 4], ['###/###/###', 1, 1],
  ];
  const drehe = (z) => [...z[0]].map((_, x) => z.map((r) => r[x]).reverse().join(''));
  const FORMEN = [];
  for (const [bild, oft, richtungen] of VORLAGEN) {
    let z = bild.split('/');
    for (let i = 0; i < richtungen; i++, z = drehe(z)) {
      const felder = z.flatMap((r, y) => [...r].flatMap((c, x) => (c === '#' ? [[x, y]] : [])));
      FORMEN.push({ felder, b: z[0].length, h: z.length, oft: oft / richtungen });
    }
  }

  const leer = () => Array(N * N).fill(-1);

  function passt(wand, form, x, y) {
    const { felder, b, h } = FORMEN[form];
    return x >= 0 && y >= 0 && x + b <= N && y + h <= N && felder.every(([dx, dy]) => wand[(y + dy) * N + x + dx] < 0);
  }
  function passtIrgendwo(wand, form) {
    for (let i = 0; i < N * N; i++) if (passt(wand, form, i % N, Math.floor(i / N))) return true;
    return false;
  }

  const REIHEN = [];
  for (let a = 0; a < N; a++) {
    REIHEN.push(Array.from({ length: N }, (_, i) => a * N + i));   // waagerecht
    REIHEN.push(Array.from({ length: N }, (_, i) => i * N + a));   // senkrecht
  }

  // Setzt ein Teil. Muster: Eine volle Reihe aus höchstens zwei Glasuren.
  function setze(wand, teil, x, y) {
    const voll = wand.slice(), gesetzt = FORMEN[teil.f].felder.map(([dx, dy]) => (y + dy) * N + x + dx);
    for (const i of gesetzt) voll[i] = teil.g;
    const reihen = REIHEN.filter((r) => r.every((i) => voll[i] >= 0));
    const muster = reihen.filter((r) => new Set(r.map((i) => voll[i])).size <= 2);
    const danach = voll.slice();
    for (const r of reihen) for (const i of r) danach[i] = -1;
    return { voll, danach, gesetzt, reihen, muster };
  }

  // serie: wie oft hintereinander, dieses Mal mitgezählt, etwas fertig wurde
  function punkte({ gesetzt, reihen, muster, danach }, serie) {
    const n = reihen.length;
    if (!n) return gesetzt.length;
    return gesetzt.length + 10 * n * (n + 1) + 30 * muster.length + 10 * (serie - 1) + (danach.every((g) => g < 0) ? 200 : 0);
  }

  // Lassen sich alle Teile in irgendeiner Reihenfolge setzen? Probiert je Teil nur den besten Platz,
  // findet also nicht jede Lösung, aber was sie findet, stimmt.
  function geht(wand, teile) {
    if (!teile.length) return true;
    return teile.some((t, n) => {
      let best = null, wert = -1;
      for (let i = 0; i < N * N; i++) {
        const x = i % N, y = Math.floor(i / N);
        if (!passt(wand, t.f, x, y)) continue;
        const e = setze(wand, t, x, y);
        let w = e.reihen.length * 100;
        for (const j of e.gesetzt) {   // eng an Rand und Nachbarn
          const jx = j % N, jy = Math.floor(j / N);
          for (const [a, b] of [[jx - 1, jy], [jx + 1, jy], [jx, jy - 1], [jx, jy + 1]]) if (a < 0 || b < 0 || a >= N || b >= N || wand[b * N + a] >= 0) w++;
        }
        if (w > wert) { wert = w; best = e.danach; }
      }
      return best && geht(best, teile.filter((_, k) => k !== n));
    });
  }

  function zieh(zufall) {
    let z = zufall() * FORMEN.reduce((s, f) => s + f.oft, 0), f = 0;
    while (f < FORMEN.length - 1 && (z -= FORMEN[f].oft) >= 0) f++;
    return { f, g: Math.floor(zufall() * GLASUREN) };
  }

  // Drei neue Teile, möglichst so, dass alle drei unterzubringen sind. Mindestens eines passt immer.
  function fuelle(wand, zufall = Math.random) {
    let teile;
    for (let i = 0; i < 40; i++) {
      teile = [zieh(zufall), zieh(zufall), zieh(zufall)];
      if (geht(wand, teile)) return teile;
    }
    if (!teile.some((t) => passtIrgendwo(wand, t.f))) teile[0].f = 0;
    return teile;
  }

  // Das letzte Teil darf ins leere Regal, dann kommen drei neue
  function vorbei({ wand, kiste, regal }) {
    const da = kiste.filter(Boolean);
    if ([...da, regal].some((t) => t && passtIrgendwo(wand, t.f))) return false;
    return !!regal || da.length > 1;
  }

  const istTeil = (t) => !!t && Number.isInteger(t.f) && !!FORMEN[t.f] && Number.isInteger(t.g) && t.g >= 0 && t.g < GLASUREN;
  const zahl = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

  function neu(zufall) {
    const wand = leer();
    return { wand, kiste: fuelle(wand, zufall), regal: null, punkte: 0, serie: 0 };
  }

  // Gespeicherter Stand, Unbrauchbares wird ersetzt
  function lies(s) {
    s = s && typeof s === 'object' ? s : {};
    const heil = Array.isArray(s.wand) && s.wand.length === N * N && s.wand.every((g) => Number.isInteger(g) && g >= -1 && g < GLASUREN)
      && Array.isArray(s.kiste) && s.kiste.length === 3 && s.kiste.every((t) => t === null || istTeil(t)) && s.kiste.some(Boolean);
    const lauf = heil ? { wand: s.wand, kiste: s.kiste, regal: istTeil(s.regal) ? s.regal : null, punkte: zahl(s.punkte), serie: zahl(s.serie) } : neu();
    return { ...lauf, rekord: Math.max(zahl(s.rekord), lauf.punkte), ton: s.ton !== false };
  }

  return { N, GLASUREN, FORMEN, leer, passt, passtIrgendwo, setze, punkte, geht, fuelle, vorbei, neu, lies };
})();
if (typeof module !== 'undefined') module.exports = Kiste;
