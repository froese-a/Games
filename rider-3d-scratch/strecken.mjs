// Holt die 40 Level aus ../rider-3d/logik.js, dünnt ihre Punkte aus und legt sie als Listen für Scratch ab.
// Dieselben ausgedünnten Strecken fährt auch der Testfahrer (pruefe.mjs), nur in JavaScript.
import fs from 'node:fs';
import vm from 'node:vm';

const quelle = fs.readFileSync(new URL('../rider-3d/logik.js', import.meta.url), 'utf8');
function tausche(t, a, b) { if (!t.includes(a)) throw new Error('logik.js hat sich geändert, nicht gefunden: ' + a); return t.replace(a, b); }
let t = tausche(quelle, 'DT = 1 / 120', 'DT = 1 / 60');          // Scratch schafft 30 Bilder je Sekunde, also zwei Schritte je Bild
t = tausche(t, 'const alles = { Fahrt,', 'const alles = { Bau, haengeAn, waehle, Fahrt,');
t = tausche(t, 'Math.abs(a.x - x) > 2.5', 'Math.abs(a.x - x) > 3.2');            // die ausgedünnten Punkte liegen weiter auseinander
const umgebung = {}; umgebung.globalThis = umgebung;
vm.runInNewContext(t, Object.assign(umgebung, { Math, console }));
export const R = umgebung.Rider3D;

export const ARTEN = { fest: 0, wippe: 1, feder: 2, kipp: 3, propeller: 4, rad: 5, faehre: 6 };
const r3 = (v) => Math.round(v * 1000) / 1000, r5 = (v) => Math.round(v * 1e5) / 1e5;

// Von den dichten Punkten bleibt nur, was man für Kurven und Sprossen braucht
function duenne(b) {
  const p = b.punkte, neu = [];
  let letzter = null;
  p.forEach((q, i) => {
    const ecke = i === 0 || i === p.length - 1 || !!q.looping !== !!p[i + 1]?.looping;
    if (!ecke && q.s - letzter.s < 1.95 && Math.abs(q.h - letzter.h) < .13) return;
    if (!ecke && p[p.length - 1].s - q.s < .6) return;
    neu.push(letzter = { x: r3(q.x), y: r3(q.y), z: r3(q.z), s: r3(q.s), h: r5(q.h), k: r5(q.k), looping: !!q.looping });
  });
  b.punkte = neu;
  b.laenge = neu[neu.length - 1].s; b.x0 = neu[0].x; b.x1 = neu[neu.length - 1].x; b.bis = r3(b.bis);
  for (const n of ['px', 'py', 'max', 'nach', 'zeit', 'tempo', 'weit', 'hoch', 'dauer', 'ph', 'hub', 'schub']) if (typeof b[n] === 'number') b[n] = r5(b[n]);
  if (b.rad && !b.rad.rund) Object.assign(b.rad, { x: r5(b.rad.x), y: r5(b.rad.y), r: r5(b.rad.r), rund: true });
  if (b.art === 'wippe') b.dreh = b.max;
}

const ENDLOS = 4400;
export const ENDLOSSAATEN = [3, 11, 19, 27];
export function fahrt(was) {
  let f;
  if (was.level !== undefined) f = new R.Fahrt({ level: was.level });
  else if (was.endlos) {
    f = new R.Fahrt({ endlos: true, saat: was.endlos });
    const v = f.rad.x;
    while (f.bau.x < ENDLOS) { f.rad.x = f.bau.x - 165; f.baueWeiter(); }
    f.rad.x = v; f.bau.gerade(60).fertig(); f.bau.ziel = f.bau.x - 30;
  } else {
    f = new R.Fahrt({ schau: true, v: 11 });
    while (f.bau.x < 1300) f.bau.gerade(10).huegel(34, 1.3).gerade(6).fertig();
    f.bau.ziel = f.bau.x - 120;
  }
  f.modus = {};
  for (const b of f.bau.bahnen) duenne(b);
  for (const e of [...f.bau.steine, ...f.bau.scheiben]) { e.x = r3(e.x); e.y = r3(e.y); }
  for (const e of f.bau.sperren) for (const n of Object.keys(e)) if (typeof e[n] === 'number') e[n] = r5(e[n]);
  f.bau.ziel = r3(f.bau.ziel);
  f.setzeAufBahn();
  return f;
}
export const ALLE = [...R.LEVEL.map((l, i) => ({ level: i, welt: l.welt })), ...ENDLOSSAATEN.map((s) => ({ endlos: s, welt: 0 })), { schau: true, welt: 0 }];

// Zeichenreihenfolge: Ein Looping zerfällt in Stücke, sonst läge die ferne Seite über der nahen
function stuecke(p) {
  const l = p.findIndex((q) => q.looping);
  if (l < 0) return [[0, p.length - 1]];
  const teile = []; let a = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const wechsel = p[i].looping !== p[i + 1].looping, oben = p[i].looping && Math.cos(p[i].h) < 0 && Math.sin(p[i].h) <= 0 && Math.sin(p[i - 1].h) > 0;
    if (wechsel || oben) { teile.push([a, i]); a = i; }
  }
  teile.push([a, p.length - 1]);
  const mitte = ([u, o]) => { let s = 0; for (let i = u; i <= o; i++) s += p[i].x; return s / (o - u + 1); };
  return teile.sort((u, o) => mitte(u) - mitte(o));                // aufsteigend nach x, gezeichnet wird rückwärts
}

export function alsListen() {
  const L = {}, neu = (...n) => n.forEach((x) => { L[x] = []; });
  neu('PunktX', 'PunktY', 'PunktZ', 'PunktS', 'PunktH', 'PunktK', 'PunktArt');
  neu('BahnVon', 'BahnBis', 'BahnX0', 'BahnX1', 'BahnEnde', 'BahnArt', 'BahnMitteX', 'BahnMitteY', 'BahnA', 'BahnB', 'BahnC', 'BahnPhase', 'BahnBruch', 'BahnSchub', 'BahnHub', 'BahnStueckVon', 'BahnStueckBis', 'StueckVon', 'StueckBis');
  neu('LevelBahnVon', 'LevelBahnBis', 'LevelZiel', 'LevelZielY', 'LevelWelt', 'LevelSteinVon', 'LevelSteinBis', 'LevelScheibeVon', 'LevelScheibeBis', 'LevelSperreVon', 'LevelSperreBis', 'LevelTippVon', 'LevelTippBis');
  neu('SteinX', 'SteinY', 'ScheibeX', 'ScheibeY', 'SperreArt', 'SperreX', 'SperreY', 'SperreRadius', 'SperreHub', 'SperreTempo', 'SperrePhase', 'TippX', 'TippName');
  for (const was of ALLE) {
    const f = fahrt(was), u = f.bau;
    L.LevelBahnVon.push(L.BahnVon.length + 1); L.LevelSteinVon.push(L.SteinX.length + 1); L.LevelScheibeVon.push(L.ScheibeX.length + 1); L.LevelSperreVon.push(L.SperreX.length + 1); L.LevelTippVon.push(L.TippX.length + 1);
    for (const b of u.bahnen) {
      const p = b.punkte, von = L.PunktX.length + 1, art = ARTEN[b.art || 'fest'];
      L.BahnVon.push(von);
      p.forEach((q, i) => {
        L.PunktX.push(q.x); L.PunktY.push(q.y); L.PunktZ.push(q.z); L.PunktS.push(q.s); L.PunktH.push(q.h); L.PunktK.push(q.k);
        // 1 = Sprosse, dazu 2 = Looping
        const sprosse = i && Math.floor(q.s / 3.8) !== Math.floor(p[i - 1].s / 3.8);
        L.PunktArt.push((sprosse ? 1 : 0) + (q.looping ? 2 : 0));
      });
      L.BahnBis.push(L.PunktX.length);
      L.BahnX0.push(b.x0); L.BahnX1.push(b.x1); L.BahnEnde.push(b.bis); L.BahnArt.push(art); L.BahnMitteX.push(r5(b.px)); L.BahnMitteY.push(r5(b.py));
      const [a, c, d] = { 0: [0, 0, 0], 1: [b.max, 0, 0], 2: [b.nach, b.zeit, 0], 3: [b.max, 0, 0], 4: [b.tempo, 0, 0], 5: [b.rad?.x, b.rad?.y, b.rad?.r], 6: [b.weit, b.hoch, b.dauer] }[art];
      L.BahnA.push(a); L.BahnB.push(c); L.BahnC.push(d); L.BahnPhase.push(b.ph || 0); L.BahnBruch.push(b.bruch ? 1 : 0); L.BahnSchub.push(b.schub || 0); L.BahnHub.push(b.hub || 0);
      L.BahnStueckVon.push(L.StueckVon.length + 1);
      for (const [x, y] of stuecke(p)) { L.StueckVon.push(von + x); L.StueckBis.push(von + y); }
      L.BahnStueckBis.push(L.StueckVon.length);
    }
    for (const e of u.steine) { L.SteinX.push(e.x); L.SteinY.push(e.y); }
    for (const e of u.scheiben) { L.ScheibeX.push(e.x); L.ScheibeY.push(e.y); }
    for (const e of u.sperren) {
      // 0 Walze, 1 Flügel, 2 Pendel. Hub: bei der Walze der Weg, beim Pendel die Länge
      L.SperreArt.push(e.art === 'fluegel' ? 1 : e.art === 'pendel' ? 2 : 0); L.SperreX.push(e.x); L.SperreY.push(e.y); L.SperreRadius.push(e.r); L.SperreHub.push(e.art === 'pendel' ? e.l : e.hub || 0); L.SperreTempo.push(e.w); L.SperrePhase.push(e.ph);
    }
    if (!was.schau) for (const e of u.abschnitte) if (R.HINWEISE[e.name]) { L.TippX.push(Math.round(e.x)); L.TippName.push(e.name); }
    L.LevelBahnBis.push(L.BahnVon.length); L.LevelSteinBis.push(L.SteinX.length); L.LevelScheibeBis.push(L.ScheibeX.length); L.LevelSperreBis.push(L.SperreX.length); L.LevelTippBis.push(L.TippX.length);
    L.LevelZiel.push(u.ziel); L.LevelZielY.push(r3(u.y)); L.LevelWelt.push(was.welt + 1);
  }
  // Der Weg macht Kurven wie im Original: Ort auf der Karte für jeden Meter
  const richtung = (x) => .6 * Math.sin(x / 105) + .4 * Math.sin(x / 61 + 1);
  L.WegX = []; L.WegZ = []; let a = 0, b = 0;
  for (let x = -80; x < ENDLOS + 500; x++) { L.WegX.push(r3(a)); L.WegZ.push(r3(b)); const w = richtung(x + .5); a += Math.cos(w); b += Math.sin(w); }
  return L;
}
