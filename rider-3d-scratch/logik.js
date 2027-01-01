// Fahrphysik, Strecken und Punkte von Rider 3D für Scratch, ohne Darstellung. Ausgangspunkt war ../rider-3d/logik.js,
// seither laufen beide getrennt: Hier kippen und schleudern die Bahnen sanfter, und es gibt mehr Abschnitte.
// Jede Änderung an der Physik muss auch in programm/fahrt.js stehen, pruefe.mjs vergleicht beide.
// Gefahren wird in einer Ebene: x = Weg nach vorn, y = Höhe. Die Kurven der Strecke entstehen erst beim
// Zeichnen (weg in welt.js), z ist nur der seitliche Versatz im Looping.
// Alles steckt in einer Funktion: Safari 16 findet Variablen in einem bloßen Block { } manchmal nicht.
(() => {
  'use strict';
  const TAU = Math.PI * 2, DT = 1 / 60;          // Scratch schafft 30 Bilder je Sekunde, also zwei Schritte je Bild
  const MITTE = 0.62;       // Mittelpunkt des Motorrads über der Fahrbahn
  const KRAFT = 24, TEMPO = 21, SCHWERE = 15, ROLLEN = 7;
  const DREHEN = 8.2, WARTEN = 0.12;     // Drehung in der Luft, beginnt kurz nach dem Absprung
  const STURZ = 1.25, PERFEKT = 0.2;     // Winkel zur Bahn bei der Landung
  const HALTEN = 0;                        // so stark klebt das Motorrad auf Kuppen, 0 = nur sein Gewicht
  const HINTEN = .74, VORN = .76, RADIUS = .37, NICKEN = 13;   // Achsen vor und hinter der Mitte, Reifen, wie schnell das andere Rad nachkippt
  const BRUCH = 0.5;                     // Sekunden, bis Bruchglas nach der ersten Berührung zerspringt
  const BREMSE = 45;                     // so stark hält eine Fähre das Motorrad, wenn man kein Gas gibt
  const FEDER = 13.5;                    // so schnell wirft ein Trampolin nach oben
  const SCHLEUDER = 3;                   // mehr Schwung nach oben gibt eine bewegliche Bahn nicht mit
  const TRAEGT = ['rad', 'faehre', 'schaukel'];   // hier bleibt man ohne Gas stehen und fährt mit
  const VORLAUF = 170;                   // so weit vor dem Motorrad wird im Endlosmodus gebaut

  const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
  const rund = (a) => a - TAU * Math.round(a / TAU);
  // Steht das Motorrad um nick schräg zur Bahn, trägt nur ein Rad: Hinterrad bei nick > 0, sonst Vorderrad.
  // Lage der Mitte gegenüber dem Punkt, an dem sie mit beiden Rädern am Boden wäre: längs und über der Bahn
  function stuetze(nick) {
    const c = Math.cos(nick), n = Math.sin(nick), a = nick > 0 ? HINTEN : -VORN, h = MITTE - RADIUS;
    return { l: a * c - h * n - a, h: RADIUS + a * n + h * c };
  }
  function wuerfel(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ------------------------------------------------------------ Streckenbau

  class Bau {
    constructor() {
      Object.assign(this, { x: 0, y: 0, z: 0, bahnen: [], steine: [], scheiben: [], sperren: [], abschnitte: [], offen: null });
    }
    kurve(n, f, looping = false) {
      this.offen ||= { punkte: [{ x: this.x, y: this.y, z: 0 }] };
      const { x, y } = this;
      for (let i = 1; i <= n; i++) {
        const [dx, dy, z = 0] = f(i / n);
        this.offen.punkte.push({ x: x + dx, y: y + dy, z, looping });
      }
      const e = this.offen.punkte[this.offen.punkte.length - 1];
      this.x = e.x; this.y = e.y;
      return this;
    }
    gerade(l) { return this.kurve(Math.ceil(l), (t) => [l * t, 0]); }
    // weicher Übergang auf eine andere Höhe
    steigung(l, h) { return this.kurve(Math.ceil(l * 1.4), (t) => [l * t, h * (1 - Math.cos(Math.PI * t)) / 2]); }
    huegel(l, h) { return this.kurve(Math.ceil(l * 1.6), (t) => [l * t, h * (1 - Math.cos(TAU * t)) / 2]); }
    rampe(l, h) { return this.kurve(Math.ceil(l * 1.8), (t) => [l * t, h * t * t]); }
    auslauf(l, h) { return this.kurve(Math.ceil(l * 1.5), (t) => [l * t, h * ((1 - t) ** 2 - 1)]); }
    // Kreisbogen nach oben bis zur Neigung a
    kehle(r, a) { return this.kurve(Math.ceil(r * a * 2), (t) => [r * Math.sin(a * t), r * (1 - Math.cos(a * t))]); }
    // Rein und raus liegen nebeneinander, deshalb wandert die Bahn zur Seite
    looping(r) {
      const b = -1.9;                                 // Ausfahrt links, dort steht die Kamera nicht im Weg
      this.kurve(14, (t) => [12 * t, 0, -b * (1 - Math.cos(Math.PI * t)) / 2]);
      this.kurve(56, (t) => [r * Math.sin(TAU * t), r * (1 - Math.cos(TAU * t)), -b * Math.cos(Math.PI * t)], true);
      return this.kurve(14, (t) => [12 * t, 0, b * (1 + Math.cos(Math.PI * t)) / 2]);
    }
    fertig(mehr = {}) {
      const b = this.offen, p = b.punkte;
      let s = 0, h = 0;
      p.forEach((q, i) => { if (i) s += Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y); q.s = s; });
      p.forEach((q, i) => {
        const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)];
        h += rund(Math.atan2(c.y - a.y, c.x - a.x) - h);
        q.h = h;
      });
      p.forEach((q, i) => {
        const a = p[Math.max(0, i - 1)], c = p[Math.min(p.length - 1, i + 1)];
        q.k = (c.h - a.h) / (c.s - a.s);
      });
      Object.assign(b, { laenge: s, x0: p[0].x, x1: p[p.length - 1].x, dy: 0, beruehrt: -1, weg: false }, mehr);
      b.bis = Math.max(...p.map((q) => q.x));
      // Bewegliche Bahnen: um dreh gedreht (Drehpunkt px, py) und um dx, dy verschoben, siehe bewege()
      b.dx = b.dreh = b.vw = b.vx = b.vy = 0;
      b.px ??= (b.x0 + b.x1) / 2; b.py ??= p[0].y;
      if (b.art === 'wippe') b.dreh = b.max;
      if (b.art === 'faehre') b.bis += b.weit;
      if (b.art === 'schaukel') b.bis += b.seil;
      if (b.art === 'rad') b.bis = b.rad.x + b.rad.r + b.laenge;
      this.bahnen.push(b);
      this.offen = null;
      return this;
    }
    luecke(dx, dy) { this.x += dx; this.y += dy; return this; }
    reihe(dx, n) { for (let i = 0; i < n; i++) this.steine.push({ x: this.x + dx + i * 2.2, y: this.y + 0.9 }); return this; }
    // Punkt der Flugbahn, dx hinter der Kante
    flug(dx, neigung, v) { return this.y + MITTE + neigung * dx - SCHWERE * dx * dx * (1 + neigung ** 2) / (2 * v * v); }
    bogen(neigung, v, von, bis, n) {
      for (let i = 0; i < n; i++) { const dx = von + (bis - von) * i / Math.max(1, n - 1); this.steine.push({ x: this.x + dx, y: this.flug(dx, neigung, v) }); }
      return this;
    }
    scheibe(dx, neigung, v) { this.scheiben.push({ x: this.x + dx, y: this.flug(dx, neigung, v) }); return this; }
  }
  // Wie weit man mit Tempo v springt, wenn die Landung um tief tiefer liegt
  const weite = (v, neigung, tief) => {
    const a = Math.atan(neigung), vy = v * Math.sin(a);
    return v * Math.cos(a) * (vy + Math.sqrt(vy * vy + 2 * SCHWERE * tief)) / SCHWERE;
  };

  // Eine Wippe, links unten. Der Stift steht danach am rechten Ende, wenn sie nach rechts gekippt ist.
  // Nach vorn kippt sie nur ein wenig, sonst schlüge das Motorrad unten auf
  const UNTEN = .07;
  function wippe(p, l, max) {
    const { x, y } = p, mx = x + l / 2 * Math.cos(max), my = y + l / 2 * Math.sin(max);
    p.x = mx - l / 2; p.y = my;
    p.gerade(l).fertig({ art: 'wippe', max, unten: UNTEN });
    p.steine.push({ x: mx + l * .3, y: my + 1 });
    p.x = mx + l / 2 * Math.cos(UNTEN); p.y = my - l / 2 * Math.sin(UNTEN);
  }

  // Alle Abschnitte beginnen und enden mit gerader Bahn, deshalb passt jeder hinter jeden.
  // d = Schwierigkeit 0..1, r = Zufall
  const TEILE = {
    huegel: { f(p, d, r) {
      p.gerade(6);
      for (let i = 0; i < 2 + Math.round(r() + d); i++) { if (r() < .6) p.reihe(3, 2); p.huegel(24 + r() * 8, 1.6 + r() * (1 + d)); }
      p.gerade(8).fertig();
    } },
    luecke: { f(p, d, r) {
      const w = weite(TEMPO * .92, .5, 1.5);
      p.gerade(16).rampe(8, 2).fertig().bogen(.5, 20, 5, 15, 3);
      if (r() < .5) p.scheibe(w * .5, .5, 19.5);
      p.luecke(w * (.45 + .3 * d + r() * .08), -1.5).auslauf(12, 1.2).gerade(20 - d * 5).fertig();
    } },
    tiefsprung: { f(p, d, r) {
      const t = 6 + r() * 3, w = weite(TEMPO * .9, .6, t);
      p.gerade(16).rampe(10, 3).fertig().bogen(.6, 20, 8, w * .75, 4).scheibe(w * .42, .6, 19.5);
      p.luecke(w * (.5 + .2 * d), -t).auslauf(18, 3).gerade(22).fertig();
    } },
    looping: { f(p, d, r) {
      const R = 5.2 + r() * 1.6;
      p.gerade(10).fertig().gerade(8).fertig({ schub: 23 });
      p.steine.push({ x: p.x + 12, y: p.y + 2 * R - 1 }, { x: p.x + 12 + R - .9, y: p.y + R }, { x: p.x + 12 - R + .9, y: p.y + R });
      p.looping(R);
      if (d > .45 && r() < .6) p.looping(R - .6);
      p.gerade(8).fertig();
    } },
    stufen: { f(p, d, r) {
      p.gerade(18).fertig();
      for (let i = 0; i < 3 + Math.round(d * 2 + r()); i++) p.luecke(4 + d * 2.5 + r(), -1.1 - r() * .5).reihe(2, 2).gerade(10 - d * 3).fertig();
      p.luecke(5, -1.2).gerade(18).fertig();
    } },
    bruchglas: { f(p, d, r) {
      p.gerade(14).fertig();
      for (let i = 0; i < 6 + Math.round(d * 6); i++) { if (i % 3 === 1) p.reihe(1.5, 1); p.gerade(3.6).fertig({ bruch: true }).luecke(.12, 0); }
      if (r() < d) { p.luecke(3 + r() * 2, -.8); for (let i = 0; i < 4; i++) p.gerade(3.6).fertig({ bruch: true }).luecke(.12, 0); }
      p.gerade(14).fertig();
    } },
    turbo: { f(p, d, r) {
      const w = weite(26, .48, 4);
      p.gerade(12).fertig().gerade(9).rampe(9, 2.16).fertig({ schub: 27 });
      for (const u of [.25, .45, .65]) p.scheibe(w * u, .48, 26.3);
      p.bogen(.48, 26, 6, w * .75, 5).luecke(w * (.62 + .14 * d), -4).auslauf(20, 2.5).gerade(24).fertig();
    } },
    sperre: { f(p, d, r) {
      // Rote Scheiben fahren auf und ab: Gas weg, warten, durch
      p.gerade(24);
      const n = 1 + (d > .5 && r() < .7 ? 1 : 0);
      for (let i = 0; i < n; i++) { p.sperren.push({ x: p.x + 2, y: p.y + 3.4, hub: 2.7, w: 2.3 + d * .7, ph: r() * TAU, r: 1.15 }); p.reihe(6, 2).gerade(26); }
      p.fertig();
    } },
    insel: { f(p, d, r) {
      // Kurze Insel nach dem Sprung, dort wieder Schwung holen
      const w = weite(TEMPO * .85, .5, 2);
      p.gerade(16).rampe(8, 2).fertig().bogen(.5, 18, 5, 14, 3).luecke(w * .55, -2);
      const l = 17 - d * 4;
      p.gerade(l).rampe(6, 1.5).fertig({ insel: true });
      p.bogen(.5, 17, 4, 11, 2).luecke(9 + r() * 2 + d * 2, -2.5).auslauf(12, 1).gerade(20).fertig();
    } },
    aufzug: { f(p, d, r) {
      const w = weite(TEMPO * .92, .5, 3.5), hub = 1 + d * 1.1;
      p.gerade(16).rampe(8, 2).fertig().bogen(.5, 20, 5, 13, 2);
      p.luecke(w * .5, -3.2).reihe(4, 3).gerade(26 - d * 5).fertig({ hub, ph: r() * TAU });
      p.luecke(6, -2 - hub).auslauf(12, 1).gerade(18).fertig();
    } },
    steil: { f(p, d, r) {
      // Fast senkrecht in die Luft: Ohne Salto landet man auf dem Dach
      const n = Math.tan(1.32);
      p.gerade(22).kehle(7 + r() * 2, 1.32).fertig();
      p.bogen(n, 17.5, 1.5, 6, 3).luecke(3.5, -3.5 - r() * 2).gerade(34 - d * 8).fertig();
    } },
    deckel: { f(p, d, r) {
      // Über dem Sprung hängt eine Walze: Wer zu schnell ist, fliegt hinein
      const w = weite(11, .5, 2.5);
      p.gerade(32).rampe(8, 2).fertig();
      p.sperren.push({ x: p.x + 8, y: p.flug(8, .5, 21) + .7 - d * .3, hub: 0, w: 0, ph: 0, r: 1.15 });
      p.bogen(.5, 13.5, 4, 10, 2).luecke(w * (.75 + r() * .1), -2.5).gerade(30).fertig();
    } },
    tal: { f(p, d, r) {
      const h = 6 + r() * 3, w = weite(TEMPO, .55, 3);
      p.gerade(8).steigung(h * 3.2, -h).gerade(3).rampe(11, 3.02).fertig().bogen(.55, 22, 6, 18, 4).scheibe(w * .5, .55, 22);
      p.luecke(w * (.45 + .2 * d), -3).auslauf(16, 2).gerade(20).fertig();
    } },
  };
  Object.assign(TEILE, {
    // ---- Teile, die sich bewegen
    wippe: { f(p, d, r) {
      // Kippt nach vorn, sobald das Motorrad über die Mitte ist
      p.gerade(10).fertig();
      const n = 1 + Math.round(d * 1.4 + r() * .7);
      for (let i = 0; i < n; i++) { wippe(p, 21 - d * 4 + r() * 3, .17 + r() * .05); if (i < n - 1) p.luecke(3 + d * 2, -1); }
      p.luecke(3.5, -.8).gerade(27 - d * 5).fertig();
    } },
    trampolin: { f(p, d, r) {
      p.gerade(12).fertig().luecke(1.5, -2.6);
      const n = 1 + Math.round(d * 2 + r());
      for (let i = 0; i < n; i++) {
        const l = i ? 10 - d * 2 : 17, noch = i < n - 1, luecke = noch ? 13 + d * 3 : 11 + d * 2;
        // nach: Mitte der Landung. Jedes Trampolin wirft genau dorthin
        p.gerade(l).fertig({ art: 'feder', nach: p.x + luecke + 5 - d, zeit: noch ? 2 * FEDER / SCHWERE : (FEDER + Math.sqrt(FEDER ** 2 + 4 * SCHWERE)) / SCHWERE });
        const b = p.bahnen[p.bahnen.length - 1], von = p.x - l * .45;
        for (const t of [.45, .9, 1.35]) p.steine.push({ x: von + (b.nach - von) * t / b.zeit, y: p.y + MITTE + FEDER * t - SCHWERE / 2 * t * t });
        p.luecke(luecke, noch ? 0 : -2);
      }
      p.gerade(28).fertig();
    } },
    kipprampe: { f(p, d, r) {
      // Die Bahn hebt sich unter dem Motorrad und schleudert es hinauf
      p.gerade(14).fertig();
      const l = 15 + r() * 3, w = .3 + r() * .07, { x, y } = p;
      p.gerade(l).fertig({ art: 'kipp', max: w, px: x, py: y });
      p.x = x + l * Math.cos(w); p.y = y + l * Math.sin(w);
      p.scheibe(12, w * 1.2, 21).bogen(w * 1.2, 21, 5, 18, 3).luecke(10 + d * 5, -l * Math.sin(w) + 1).gerade(40).fertig();
    } },
    propeller: { f(p, d, r) {
      // Balken, die sich drehen und genau zur Ankunft waagerecht stehen
      p.gerade(16).fertig();
      for (let i = 0; i < 2 + Math.round(d * 2 + r()); i++) p.luecke(4 + d * 2, -.9).reihe(4, 2).gerade(12 - d * 3).fertig({ art: 'propeller', tempo: (i % 2 ? -1 : 1) * (.05 + r() * .025) });
      p.luecke(4.5, -1).gerade(20).fertig();
    } },
    riesenrad: { f(p, d, r) {
      // Auf die Gondel rollen, Gas weg, und das Rad bringt einen hinüber
      const R = 7.5 + r() * 2, l = 11 - d * 1.5;
      p.gerade(20).fertig().luecke(1.2, -.3);
      const rad = { x: p.x + l / 2 + R, y: p.y, r: R };
      const { x, y } = p;
      for (let i = 0; i < 4; i++) { p.x = rad.x - l / 2; p.y = y; p.gerade(l).fertig({ art: 'rad', rad, ph: Math.PI + i * Math.PI / 2 }); }
      p.steine.push({ x: rad.x, y: y - R + 1.1 }, { x: rad.x - R * .7, y: y - R * .7 + 1.1 }, { x: rad.x + R * .7, y: y - R * .7 + 1.1 });
      p.x = x + l + 2 * R + .6; p.y = y - .4;
      p.gerade(24).fertig();
    } },
    faehre: { f(p, d, r) {
      // Schwebende Platte: ohne Gas bleibt man stehen und fährt mit
      const l = 13 - d * 2, weit = 14 + r() * 5 + d * 5, hoch = (r() < .5 ? 1 : -1) * (2 + r() * 2);
      p.gerade(20).fertig().luecke(1.5, -.4).gerade(l).fertig({ art: 'faehre', weit, hoch, dauer: 1.7 + weit * .03 });
      for (const t of [.35, .6, .85]) { const e = (1 - Math.cos(Math.PI * t)) / 2; p.steine.push({ x: p.x - l * .4 + weit * e, y: p.y + .9 + hoch * e }); }
      p.luecke(weit + .6, hoch - .4).gerade(26).fertig();
    } },
    fluegel: { f(p, d, r) {
      // Rote Flügel drehen sich über der Bahn
      p.gerade(24);
      for (let i = 0; i < 1 + Math.round(d * 1.2); i++) { p.sperren.push({ art: 'fluegel', x: p.x + 2, y: p.y + 3.8, r: 3.1, arme: 2, w: (i % 2 ? -1 : 1) * (1.3 + d * .6), ph: r() * TAU }); p.reihe(7, 2).gerade(26); }
      p.fertig();
    } },
    pendel: { f(p, d, r) {
      p.gerade(26);
      for (let i = 0; i < 1 + Math.round(d * 1.2); i++) { p.sperren.push({ art: 'pendel', x: p.x + 2, y: p.y + 8.8, l: 7.5, r: .85, max: 1.2, w: 1.7 + d * .5, ph: r() * TAU }); p.reihe(9, 2).gerade(30); }
      p.fertig();
    } },
  });
  Object.assign(TEILE, {
    zugbruecke: { f(p, d, r) {
      // Zwei Hälften stehen hoch und senken sich, wenn man kommt. Später bleibt in der Mitte ein Spalt zum Springen
      const l = 11 + r() * 2, spalt = d > .12 && r() < .65, rest = spalt ? .17 : 0;
      p.gerade(20).fertig();
      const zu = p.x - 9, { x, y } = p;
      p.gerade(l).fertig({ art: 'bruecke', seite: 1, rest, zu, px: x, py: y });
      const b = p.x = x + 2 * l * Math.cos(rest) + (spalt ? 4 + d * 3 : 0);
      if (spalt) p.steine.push(...[-2.2, 0, 2.2].map((u) => ({ x: (x + b) / 2 + u, y: y + l * Math.sin(rest) + 2 - u * u * .05 })));
      p.x = b - l; p.y = y;
      p.gerade(l).fertig({ art: 'bruecke', seite: -1, rest, zu, px: b, py: y });
      p.x = b; p.y = y;
      if (!spalt) p.reihe(4, 3);
      p.gerade(18).fertig();
    } },
    sinkplatten: { f(p, d, r) {
      // Platten, die unter dem Motorrad langsam absinken: Wer trödelt, kommt nicht mehr hinüber
      p.gerade(16).fertig().luecke(2.5, -.5);
      const n = 3 + Math.round(d * 2 + r());
      for (let i = 0; i < n; i++) { if (i % 2) p.reihe(2.5, 2); p.gerade(10 - d * 2).fertig({ art: 'sink' }).luecke(3 + d * 1.5 + r() * .5, -.35); }
      p.gerade(20).fertig();
    } },
    schaukel: { f(p, d, r) {
      // Hängt an langen Seilen und schwingt mit dem Motorrad hinüber
      const l = 12 - d * 1.5, seil = 9 + r() * 2, max = .72, weg = seil * Math.sin(max), hoch = seil * (1 - Math.cos(max));
      p.gerade(20).fertig().luecke(1.3 + weg, -.4 - hoch);
      const { x, y } = p;
      p.gerade(l).fertig({ art: 'schaukel', seil, max, dauer: 2.1 });
      for (const w of [-.35, 0, .35]) p.steine.push({ x: x + l / 2 + seil * Math.sin(w), y: y + .9 + seil * (1 - Math.cos(w)) });
      p.x = x + l + weg + .7; p.y = y + hoch - .4;
      p.gerade(26).fertig();
    } },
    wind: { f(p, d, r) {
      // Ein Luftstrom trägt über den Abgrund
      const w = 30 + d * 12 + r() * 6;
      p.gerade(18).rampe(8, 2).fertig();
      const y = p.y + 3.4;
      p.sperren.push({ art: 'wind', x: p.x + w / 2, y, r: w / 2 - 2, w: 0, ph: 0 });
      for (let u = 6; u < w - 4; u += 3.2) p.steine.push({ x: p.x + u, y: y + .8 * Math.sin(u / 4) });
      p.luecke(w, -1).gerade(38).fertig();
    } },
    ringe: { f(p, d, r) {
      // Jeder Ring gibt neuen Schwung bis zum nächsten
      p.gerade(20).rampe(8, 2.2).fertig();
      const x = p.x + 9, y = p.flug(9, .5, 19.5), n = 2 + Math.round(d * 2 + r());
      for (let i = 0; i < n; i++) { p.sperren.push({ art: 'ring', x: x + i * 17, y, r: 3, w: 0, ph: 0 }); if (i) p.steine.push({ x: x + i * 17 - 8.5, y: y + 1.4 }); }
      p.x = x + (n - 1) * 17 + 14; p.y = y - 4;
      p.gerade(36).fertig();
    } },
    korkenzieher: { f(p, d, r) {
      // Zwei Loopings in einem Zug, die Bahn windet sich dabei zur Seite
      const R = 5 + r() * .8, z = 3.3, n = d > .5 ? 3 : 2, vor = 7 * n;
      p.gerade(10).fertig().gerade(8).fertig({ schub: 24 });
      p.kurve(18, (t) => [18 * t, 0, z * (1 - Math.cos(Math.PI * t)) / 2]);
      for (let i = 0; i < n; i++) p.steine.push({ x: p.x + vor * (i + .5) / n, y: p.y + 2 * R - 1 });
      p.kurve(52 * n, (t) => [vor * t + R * Math.sin(n * TAU * t), R * (1 - Math.cos(n * TAU * t)), z * Math.cos(Math.PI * t)], true);
      p.kurve(18, (t) => [18 * t, 0, -z * (1 + Math.cos(Math.PI * t)) / 2]).gerade(10).fertig();
    } },
    zweiwege: { f(p, d, r) {
      // Wer schnell abspringt, landet oben bei den Kristallen, alle anderen unten
      const l = 34 + r() * 8;
      p.gerade(20).rampe(8, 2).fertig();
      const { x, y } = p;
      // Die obere Bahn kommt zuerst in die Liste, damit sie über der unteren gezeichnet wird
      p.luecke(9, .9).reihe(5, 7).auslauf(5, .5).gerade(l - 8).fertig().scheibe(5, 0, 20);
      p.x = x + 3; p.y = y - 3.6;
      p.reihe(20, 3).gerade(l + 24).fertig().luecke(4, -.8).gerade(18).fertig();
    } },
    treppe: { f(p, d, r) {
      // Mit kleinen Sprüngen hinauf
      p.gerade(14);
      const n = 2 + Math.round(d + r());
      for (let i = 0; i < n; i++) p.rampe(7, 1.7).fertig().bogen(.48, 19, 3, 7, 2).luecke(6 + d * 3, .5).gerade(13 - d * 2);
      p.reihe(0, 2).gerade(8).steigung(30, -5).gerade(10).fertig();
    } },
    achterbahn: { f(p, d, r) {
      // Lange Abfahrt, Buckel, wieder hinauf
      const h = 7 + r() * 3;
      p.gerade(8).steigung(24, 4).gerade(4).reihe(2, 2).steigung(h * 3.9, -h - 2);
      p.huegel(30, 2 + r()).reihe(4, 3).huegel(26, 1.5 + r()).steigung(h * 4, h - 2).gerade(12).fertig();
    } },
  });
  // Ab welchem Level ein Abschnitt vorkommt. In diesem Level ist er sicher dabei
  const AB = {
    huegel: 1, luecke: 1, zugbruecke: 1, wippe: 1, looping: 1, propeller: 1, achterbahn: 1, trampolin: 2, zweiwege: 2, wind: 2, tiefsprung: 2,
    kipprampe: 3, ringe: 3, stufen: 3, sinkplatten: 4, treppe: 4, riesenrad: 5, tal: 5, korkenzieher: 6, bruchglas: 6, schaukel: 7, turbo: 7,
    faehre: 8, sperre: 8, fluegel: 9, insel: 9, pendel: 10, aufzug: 11, steil: 12, deckel: 13,
  };
  // Wird gezeigt, wenn man einem Teil zum ersten Mal begegnet
  const HINWEISE = {
    wippe: 'Wippe: Über die Mitte, dann kippt sie', trampolin: 'Trampolin: Zeit für einen Salto', kipprampe: 'Diese Bahn schleudert dich hoch',
    propeller: 'Drehende Balken: Einfach weiter Gas geben', riesenrad: 'Gondel: Gas loslassen und mitfahren', bruchglas: 'Bruchglas: Nicht stehen bleiben',
    faehre: 'Fähre: Gas loslassen und mitfahren', fluegel: 'Rote Flügel: Abwarten, dann durch', pendel: 'Pendel: Abwarten, dann durch', sperre: 'Rote Walze: Abwarten, dann durch',
    zugbruecke: 'Zugbrücke: Sie senkt sich, wenn du kommst', sinkplatten: 'Diese Platten sinken: Nicht stehen bleiben', schaukel: 'Schaukel: Gas loslassen und mitschwingen',
    wind: 'Luftstrom: Spring hinein, er trägt dich', ringe: 'Spring durch die Ringe, sie geben Schwung', zweiwege: 'Zwei Wege: Schnell springen führt nach oben',
    steil: 'Steil nach oben: Hier hilft nur ein Salto', deckel: 'Tiefe Walze: Langsam springen',
  };
  const KNIFFLIG = ['steil', 'deckel', 'sperre', 'fluegel', 'pendel', 'faehre', 'riesenrad', 'schaukel'];
  // Nach Abstiegen wieder hinauf, damit die Strecke auf ungefähr einer Höhe bleibt
  function gleicheHoeheAus(p) {
    while (p.y < -4) { const h = Math.min(7, -p.y); p.gerade(3).steigung(h * 4.4, h).gerade(3).fertig(); }
  }
  function haengeAn(p, name, d, r) { gleicheHoeheAus(p); p.abschnitte.push({ x: p.x, name }); TEILE[name].f(p, d, r); }
  // Was lange nicht dran war, kommt am ehesten. vor(n): vor wie vielen Abschnitten oder Leveln es n zuletzt gab
  function waehle(da, r, vor) {
    const g = da.map((n) => Math.min(4, vor(n)) ** 2);
    let u = r() * g.reduce((a, b) => a + b, 0);
    for (let i = 0; i < da.length; i++) if ((u -= g[i]) <= 0) return da[i];
    return da[da.length - 1];
  }

  // ------------------------------------------------------------ Level

  const WELTEN = ['Neonbucht', 'Tiefsee', 'Lavaglut', 'Polarnacht'];
  const LEVEL = Array.from({ length: 40 }, (_, i) => ({ welt: Math.floor(i / 10), d: .04 + .92 * (i / 39) ** .85, saat: 7000 + i * 31, teile: 6 + Math.floor(i / 8) }));
  // Welche Abschnitte in welchem Level stehen: in einem Level nie zweimal derselbe, und möglichst nicht die aus den Leveln davor
  const PLAN = [], zuletzt = {};
  LEVEL.forEach((l, i) => {
    const r = wuerfel(l.saat + 5), da = Object.keys(AB).filter((n) => AB[n] <= i + 1), plan = da.filter((n) => AB[n] === i + 1).slice(0, l.teile);
    while (plan.length < l.teile) {
      let frei = da.filter((n) => !plan.includes(n));
      // Ab Level 8 verlangt jedes Level mehr als am Boden Gas zu geben
      if (i > 6 && plan.length === l.teile - 1 && !plan.some((n) => KNIFFLIG.includes(n))) frei = frei.filter((n) => KNIFFLIG.includes(n));
      plan.push(waehle(frei, r, (n) => i - (zuletzt[n] ?? -9)));
    }
    for (let k = plan.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [plan[k], plan[j]] = [plan[j], plan[k]]; }
    for (const n of plan) zuletzt[n] = i;
    PLAN.push(plan);
  });

  function baue(modus) {
    const p = new Bau();
    p.x = -14;
    p.gerade(30).fertig();
    if (modus.teil) { haengeAn(p, modus.teil, modus.d, wuerfel(modus.saat)); p.gerade(30).fertig(); p.ziel = p.x - 18; }
    if (modus.level !== undefined) {
      const l = LEVEL[modus.level], r = wuerfel(l.saat);
      for (const n of PLAN[modus.level]) haengeAn(p, n, l.d, r);
      gleicheHoeheAus(p);
      p.gerade(46).fertig();
      p.ziel = p.x - 28;
    }
    return p;
  }

  // ------------------------------------------------------------ Fahrt

  class Fahrt {
    // modus: { level } | { endlos: true, saat } | { schau: true } | { teil, d, saat }
    constructor(modus) {
      this.modus = modus;
      this.bau = baue(modus);
      this.r = wuerfel(modus.saat || 1);
      this.zuletzt = [];
      Object.assign(this, { zeit: 0, punkte: 0, steine: 0, salti: 0, serie: 1, tot: '', gewonnen: false, ereignisse: [], nr: 0 });
      this.rad = { boden: true, bahn: 0, s: 12, v: modus.v || 0, x: 0, y: 0, z: 0, w: 0, vx: 0, vy: 0, dreh: 0, gedreht: 0, luft: 0, nick: 0, nv: 0, h: 0, druck: 0, dv: 0 };
      this.baueWeiter();
      this.setzeAufBahn();
    }
    get bahnen() { return this.bau.bahnen; }
    melde(art, mehr) { this.ereignisse.push({ art, ...mehr }); }

    baueWeiter() {
      const { endlos, schau } = this.modus;
      if (!endlos && !schau) return;
      while (this.bau.x < this.rad.x + VORLAUF) {
        if (schau) { this.bau.gerade(10).huegel(34, 1.3).gerade(6).fertig(); continue; }
        const d = klemme(this.rad.x / 3200, .04, 1), z = this.zuletzt, n = waehle(Object.keys(AB).filter((t) => AB[t] <= 3 + d * 20 && !z.slice(-8).includes(t)), this.r, (t) => (z.includes(t) ? (z.length - z.lastIndexOf(t)) / 8 : 4));
        this.zuletzt.push(n);
        haengeAn(this.bau, n, d, this.r);
      }
    }
    // Wo der Punkt x, y einer Bahn gerade ist
    lege(b, x, y) {
      if (!b.dreh) return { x: x + b.dx, y: y + b.dy };
      const c = Math.cos(b.dreh), s = Math.sin(b.dreh), u = x - b.px, v = y - b.py;
      return { x: b.px + b.dx + u * c - v * s, y: b.py + b.dy + u * s + v * c };
    }
    // Bewegt Bahn i. Vor der Ankunft hängt alles am Ort des Motorrads, nicht an der Uhr: So steht es immer gleich
    bewege(b, i) {
      const m = this.rad, auf = m.boden && m.bahn === i, seit = b.beruehrt < 0 ? 0 : this.zeit - b.beruehrt, vorher = [b.dx, b.dy, b.dreh];
      const weich = (t) => (1 - Math.cos(Math.PI * klemme(t, 0, 1))) / 2;
      if (b.art === 'wippe') {
        // Kippt gemächlich und wird zum Anschlag hin langsamer
        b.schwung = auf ? Math.max((b.schwung || 0) - (2 * m.s / b.laenge - 1) * 4 * DT, -.6, -(b.dreh + b.unten) * 5 - .03) : 0;
        b.dreh = klemme(b.dreh + b.schwung * DT, -b.unten, b.max);
        if (b.dreh === b.max || b.dreh === -b.unten) b.schwung = 0;
      } else if (b.art === 'kipp') b.dreh = b.max * weich(seit / 1.1);
      else if (b.art === 'propeller') {
        // Dreht sich langsam aus und steht bei der Ankunft waagerecht
        const e = auf ? 0 : m.x < b.x0 - 1 ? b.x0 - 1 - m.x : m.x > b.x1 + 2 ? b.x1 + 2 - m.x : 0;
        b.dreh = b.tempo * e * Math.abs(e) / (Math.abs(e) + 10);
      } else if (b.art === 'sink') b.dy = -Math.min(6, .9 * seit * seit);
      else if (b.art === 'schaukel') {
        const w = b.max * (b.beruehrt < 0 ? -Math.cos(klemme((b.x0 - 9 - m.x) * .04, 0, TAU)) : 2 * weich(seit / b.dauer) - 1);
        b.dx = b.seil * Math.sin(w); b.dy = b.seil * (1 - Math.cos(w));
      } else if (b.art === 'bruecke') b.dreh = b.seite * (b.rest + klemme((b.zu - m.x) * .045, 0, 1.25 - b.rest));
      else if (b.art === 'faehre') { const e = weich(seit / b.dauer); b.dx = b.weit * e; b.dy = b.hoch * e; }
      else if (b.art === 'rad') {
        const { x, y, r } = b.rad, w = b.ph + (b.beruehrt < 0 ? Math.max(0, x - r - 9 - m.x) * -.06 : Math.PI * weich(seit / 2.4));
        b.dx = r * Math.cos(w); b.dy = r * Math.sin(w); b.winkel = w;
      } else if (b.art === 'feder') b.dy = b.beruehrt < 0 ? 0 : -.7 * Math.exp(-5 * seit) * Math.cos(22 * seit);
      if (b.art !== 'feder') { b.vx = (b.dx - vorher[0]) / DT; b.vy = (b.dy - vorher[1]) / DT; b.vw = (b.dreh - vorher[2]) / DT; }
    }
    beruehre(b) {
      b.beruehrt = this.zeit;
      if (b.bruch) this.melde('riss', { bahn: b });
      if (b.rad) for (const o of this.bahnen) if (o.rad === b.rad) o.beruehrt = this.zeit;
      if (b.art) this.melde('bewegt', { bahn: b });
    }
    // Stelle s auf Bahn b
    stelle(b, s) {
      const p = b.punkte;
      let u = 0, o = p.length - 1;
      while (o - u > 1) { const m = (u + o) >> 1; if (p[m].s <= s) u = m; else o = m; }
      const a = p[u], c = p[o], t = klemme((s - a.s) / (c.s - a.s), 0, 1);
      return { ...this.lege(b, a.x + (c.x - a.x) * t, a.y + (c.y - a.y) * t), z: a.z + (c.z - a.z) * t, h: a.h + (c.h - a.h) * t + b.dreh, k: a.k + (c.k - a.k) * t, looping: c.looping };
    }
    setzeAufBahn() {
      const m = this.rad, q = this.stelle(this.bahnen[m.bahn], m.s);
      const t = stuetze(m.nick), c = Math.cos(q.h), n = Math.sin(q.h);
      m.x = q.x + c * t.l - n * t.h; m.y = q.y + n * t.l + c * t.h; m.z = q.z; m.h = q.h; m.w = q.h + m.nick;
      return q;
    }
    // Höhe der Bahn unter x, sonst null. Für Schatten und Kamera
    unter(x, y) {
      let da = null;
      for (let i = this.nr; i < this.bahnen.length && this.bahnen[i].x0 <= x + 14; i++) {
        const b = this.bahnen[i];
        if (b.weg || b.bis < x) continue;
        const p = b.punkte;
        for (let k = 1; k < p.length; k++) {
          if (!b.art && (p[k - 1].x > x || p[k].x < x)) continue;
          const u = this.lege(b, p[k - 1].x, p[k - 1].y), v = this.lege(b, p[k].x, p[k].y);
          if (u.x > x || v.x < x || v.x <= u.x || (p[k].looping && Math.cos(p[k].h) < .3)) continue;
          const h = u.y + (v.y - u.y) * (x - u.x) / (v.x - u.x);
          if (h <= y && (!da || h > da.y)) da = { y: h, h: p[k].h + b.dreh, z: p[k].z };
        }
      }
      return da;
    }
    hoehe(s) { return s.y + s.hub * Math.sin(this.zeit * s.w + s.ph); }
    // Drehwinkel der Flügel, Ausschlag des Pendels (0 = senkrecht nach unten)
    winkel(s) { return s.art === 'pendel' ? s.max * Math.sin(this.zeit * s.w + s.ph) : this.zeit * s.w + s.ph; }
    // Luftstrom und Ringe helfen: Sie tragen oder geben Schwung
    hilft(s) {
      const m = this.rad, x = m.x - s.x, y = m.y - s.y;
      if (m.boden) return;
      if (s.art === 'wind') {
        if (Math.abs(x) > s.r || y < -9) return;
        m.vy += (SCHWERE - y * 3 - m.vy * 2.4) * DT;
        if (m.vx < 15) m.vx += 12 * DT;
      } else if (x >= 0 && x < m.vx * DT && Math.abs(y) < s.r) { m.vx = 20; m.vy = 6.5 - y; this.melde('schub'); }
    }
    trifft(s, x, y) {
      if (s.art === 'fluegel') {
        for (let i = 0; i < s.arme; i++) {
          const w = this.winkel(s) + i * TAU / s.arme, c = Math.cos(w), n = Math.sin(w), t = klemme((x - s.x) * c + (y - s.y) * n, 0, s.r);
          if ((x - s.x - t * c) ** 2 + (y - s.y - t * n) ** 2 < .7 ** 2) return true;
        }
        return false;
      }
      const w = s.art === 'pendel' ? this.winkel(s) : 0, sx = s.art === 'pendel' ? s.x + s.l * Math.sin(w) : s.x, sy = s.art === 'pendel' ? s.y - s.l * Math.cos(w) : this.hoehe(s);
      return (sx - x) ** 2 + (sy - y) ** 2 < (s.r + .5) ** 2;
    }

    schritt(gas) {
      if (this.tot) return;
      const m = this.rad, B = this.bahnen;
      this.zeit += DT;
      while (this.nr < m.bahn && B[this.nr].bis < m.x - 60) this.nr++;
      if (this.modus.endlos || this.modus.schau) this.baueWeiter();
      for (let i = this.nr; i < B.length && B[i].x0 < m.x + 200; i++) {
        const b = B[i];
        // Aufzüge hängen am Motorrad, nicht an der Uhr: Bei der Ankunft stehen sie immer gleich
        if (b.hub && b.beruehrt < 0) b.dy = b.hub * Math.sin((m.x - b.x0) / 15 + b.ph);
        if (b.art) this.bewege(b, i);
        if (b.bruch && !b.weg && b.beruehrt >= 0 && this.zeit - b.beruehrt > BRUCH) {
          b.weg = true;
          this.melde('bruch', { bahn: b });
          if (m.boden && m.bahn === i) this.hebeAb();
        }
      }
      // Federung, nur fürs Auge: taucht bei der Landung ein, in der Luft hängen die Räder etwas durch
      m.dv += (((m.boden ? 0 : -.05) - m.druck) * 260 - m.dv * 17) * DT;
      m.druck = klemme(m.druck + m.dv * DT, -.06, .17);
      if (m.boden) this.fahre(gas); else this.fliege(gas);
      this.sammle();
      if (!this.gewonnen && this.bau.ziel !== undefined && m.boden && m.x > this.bau.ziel && !this.tot) { this.gewonnen = true; this.melde('ziel'); }
    }

    fahre(gas) {
      const m = this.rad, B = this.bahnen;
      let b = B[m.bahn];
      const q = this.stelle(b, m.s);
      if (b.schub) m.v += (b.schub - m.v) * Math.min(1, 5 * DT);
      if (gas) { if (m.v < TEMPO) m.v += KRAFT * (1 - (m.v / TEMPO) ** 3) * DT; else m.v -= 3 * DT; } else m.v -= Math.min(m.v, (q.looping ? 1.5 : TRAEGT.includes(b.art) ? BREMSE : ROLLEN) * DT);
      m.v = Math.max(0, m.v - SCHWERE * Math.sin(q.h) * DT * (q.looping ? .55 : .8));
      m.s += m.v * DT;
      this.nicke(gas);
      if (b.beruehrt < 0) this.beruehre(b);
      while (m.s >= b.laenge) {
        const n = B[m.bahn + 1], p = b.punkte[b.punkte.length - 1], e = this.lege(b, p.x, p.y), a = n && this.lege(n, n.punkte[0].x, n.punkte[0].y);
        // Weiter geht es nur, wenn die nächste Bahn direkt anschließt und nicht nach unten abknickt
        if (!n || n.weg || n.art === 'feder' || Math.abs(a.x - e.x) > .5 || Math.abs(a.y - e.y) > .3 || rund(n.punkte[0].h + n.dreh - p.h - b.dreh) < -.35) { m.s = b.laenge; this.setzeAufBahn(); return this.hebeAb(); }
        m.s -= b.laenge;
        b = B[++m.bahn];
        if (b.schub) this.melde('schub');
      }
      const j = this.setzeAufBahn();
      // Mit Gas kommt man immer herum, sonst hinge man an der steilen Wand fest
      if (j.looping) { if (!gas && Math.cos(j.h) < .2 && m.v < 3.5) this.hebeAb(); }
      else if (m.v * m.v * j.k + SCHWERE * Math.cos(j.h) < -HALTEN) this.hebeAb();
    }
    // Ein Rad in der Luft: Das Gewicht zieht es herunter, Gas hält das Vorderrad länger oben. Beim Aufsetzen federt es kurz nach
    nicke(gas) {
      const m = this.rad;
      if (!m.nick && !m.nv) return;
      const oben = m.nick > 0 || (m.nick === 0 && m.nv > 0) ? 1 : -1, zug = oben > 0 && gas ? 6 * (1 - Math.min(1, m.v / TEMPO)) + 3 : 0;
      m.nv += (zug - oben * NICKEN * Math.cos(m.nick)) * DT;
      m.nick = klemme(m.nick + m.nv * DT, -STURZ, STURZ);
      if (m.nick * oben <= 0) {
        const auf = Math.abs(m.nv);
        m.nick = 0; m.dv += auf * .25;
        m.nv = auf > 1.2 ? oben * auf * .28 : 0;
      }
    }
    hebeAb() {
      const m = this.rad, b = this.bahnen[m.bahn];
      // Den Schwung einer beweglichen Bahn nimmt das Motorrad mit
      const sanft = TRAEGT.includes(b.art);     // sonst flöge man über den nächsten Abschnitt hinweg
      const vx = sanft ? Math.min(3, b.vx) : b.vx, vy = sanft ? 0 : klemme((b.vy + b.vw * (m.x - b.px - b.dx)) * .4, 0, SCHLEUDER);
      Object.assign(m, { boden: false, vx: m.v * Math.cos(m.h) + vx, vy: m.v * Math.sin(m.h) + vy, dreh: klemme(m.nv, -2, 2), gedreht: m.nick, luft: 0, w: rund(m.w), nick: 0, nv: 0 });
    }

    fliege(gas) {
      const m = this.rad, B = this.bahnen;
      m.luft += DT;
      m.vy -= SCHWERE * DT;
      m.x += m.vx * DT; m.y += m.vy * DT;
      m.z *= 1 - 3 * DT;
      if (gas && m.luft > WARTEN) m.dreh = Math.min(DREHEN, m.dreh + 40 * DT);
      else m.dreh *= 1 - 9 * DT;
      m.w += m.dreh * DT; m.gedreht += m.dreh * DT;
      let grund = Infinity;
      for (let i = Math.max(this.nr, m.bahn - 1); i < B.length && B[i].x0 < m.x + 30; i++) {
        const b = B[i], p = b.punkte;
        if (b.weg || b.bis < m.x - 12) continue;
        if (b.x0 < m.x + 12) grund = Math.min(grund, p[0].y + b.dy, p[p.length - 1].y + b.dy);
        // Rechnet in der Bahn, als läge sie noch so, wie sie gebaut wurde
        const c0 = Math.cos(b.dreh), s0 = Math.sin(b.dreh), ux = m.x - b.px - b.dx, uy = m.y - b.py - b.dy;
        const x = b.px + ux * c0 + uy * s0, y = b.py - ux * s0 + uy * c0, vx = m.vx * c0 + m.vy * s0, vy = m.vy * c0 - m.vx * s0;
        if (p[p.length - 1].x < x - 1 && b.bis < x - 1 || b.x0 > x + 1) continue;
        for (let k = 1; k < p.length; k++) {
          const a = p[k - 1], c = p[k];
          if (Math.abs(a.x - x) > 3.2 || c.x <= a.x || (c.looping && Math.cos(c.h) < .3)) continue;
          const l = Math.hypot(c.x - a.x, c.y - a.y), ex = (c.x - a.x) / l, ey = (c.y - a.y) / l;
          const rx = x - a.x, ry = y - a.y, t = rx * ex + ry * ey, n = ry * ex - rx * ey;
          const schief = rund(m.w - a.h - b.dreh), hoch = Math.abs(schief) > STURZ ? MITTE : stuetze(schief).h;   // ein Rad hängt tiefer
          if (t < -.05 || t > l + .05 || n >= hoch || n < -.9 || vy * ex - vx * ey >= (m.luft < .12 ? -.8 : 0)) continue;   // gleich nach dem Abheben zählt Streifen nicht
          return n < .05 ? this.stuerze('kante') : this.lande(i, a.s + klemme(t, 0, l), a.h + b.dreh);
        }
      }
      if (m.y < (grund === Infinity ? this.tiefe ?? -20 : (this.tiefe = grund - 9))) this.stuerze('tiefe');
    }
    lande(i, s, h) {
      const m = this.rad, schief = rund(m.w - h);
      if (Math.abs(schief) > STURZ) return this.stuerze('dach');
      const n = Math.floor((m.gedreht + 1) / TAU), perfekt = Math.abs(schief) < PERFEKT && m.luft > .45;
      const vor = m.vx * Math.cos(h) + m.vy * Math.sin(h), auf = m.vx * Math.sin(h) - m.vy * Math.cos(h);
      m.dv += klemme(auf, 0, 14) * .3;
      Object.assign(m, { nick: schief, nv: klemme(m.dreh, -8, 8) * .3 - Math.sign(schief) * Math.min(1.5, auf * .1) });
      Object.assign(m, { boden: true, bahn: i, s: Math.max(0, s - stuetze(schief).l), v: Math.max(0, vor) + (perfekt ? 2 : 0) });
      this.salti += n;
      let plus = n ? n * (n + 1) / 2 * 10 : 0;
      if (perfekt) plus += 5;
      if (n || perfekt) { this.serie = Math.min(8, this.serie + 1); plus *= this.serie - 1; } else if (m.luft > .45) this.serie = 1;
      this.punkte += plus;
      this.melde('landung', { salti: n, perfekt, plus, luft: m.luft, serie: this.serie, auf });
      this.setzeAufBahn();
      const b = this.bahnen[i];
      if (b.art === 'feder') {
        // Wirft immer gleich hoch und genau bis zur nächsten Landung
        this.beruehre(b);
        Object.assign(m, { boden: false, vx: (b.nach - m.x) / b.zeit, vy: FEDER, dreh: -schief * 9, gedreht: schief, luft: 0, nick: 0, nv: 0 });      // richtet das Motorrad dabei auf
        this.melde('feder');
      }
    }
    stuerze(grund) {
      this.tot = grund;
      this.melde('sturz', { grund });
    }

    sammle() {
      const m = this.rad, u = this.bau;
      const nah = (liste, f) => { for (const e of liste) if (!e.weg && Math.abs(e.x - m.x) < 2.6) f(e); };
      nah(u.steine, (e) => { if ((e.x - m.x) ** 2 + (e.y - m.y) ** 2 < 1.7) { e.weg = true; this.steine++; this.punkte++; this.melde('stein', { e }); } });
      nah(u.scheiben, (e) => { if (Math.abs(e.x - m.x) < .4 && Math.abs(e.y - m.y) < 2) { e.weg = true; this.punkte += 5 * this.serie; this.melde('scheibe', { e, plus: 5 * this.serie }); } });
      for (const e of u.sperren) if (e.art === 'wind' || e.art === 'ring') this.hilft(e); else if (!this.gewonnen && Math.abs(e.x - m.x) < 10 && this.trifft(e, m.x, m.y)) this.stuerze('sperre');
    }

    // Kopie zum Vorausrechnen (Testfahrer)
    kopie() {
      const k = Object.assign(Object.create(Fahrt.prototype), this, { rad: { ...this.rad }, ereignisse: [] });
      k.bau = Object.assign(Object.create(Bau.prototype), this.bau, {
        bahnen: this.bau.bahnen.map((b, i) => (i < this.nr || b.x0 > this.rad.x + 320 ? b : { ...b })),
        steine: [], scheiben: [],
      });
      k.modus = {};
      return k;
    }
  }

  const alles = { Bau, PLAN, Fahrt, LEVEL, WELTEN, TEILE, HINWEISE, DT, MITTE, TEMPO, wuerfel, klemme };
  globalThis.Rider3D = alles;
  if (typeof module !== 'undefined') module.exports = alles;
})();
