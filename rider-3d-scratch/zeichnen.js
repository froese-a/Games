// Läuft im Browser (bilder.mjs): Himmel, Säulen, Kristalle, Knöpfe und Schrift. Alles in doppelter Größe.
globalThis.zeichneAlles = async (schrift, TEXTE) => {
  const uebersetzt = (t) => { if (!Object.hasOwn(TEXTE, t)) throw new Error('Übersetzung fehlt: ' + t); return TEXTE[t]; };
  const f = new FontFace('Mona', `url(data:font/woff2;base64,${schrift})`, { weight: '200 900', stretch: '75% 125%' }); await f.load(); document.fonts.add(f);
  const TAU = Math.PI * 2, aus = {};
  const leinwand = (b, h, male, mx = b / 2, my = h / 2) => { const l = document.createElement('canvas'); l.width = Math.round(b * 2); l.height = Math.round(h * 2); const c = l.getContext('2d'); c.scale(2, 2); male(c, b, h); return { png: l.toDataURL('image/png').split(',')[1], x: mx * 2, y: my * 2 }; };
  const lege = (figur, name, bild) => { (aus[figur] ||= []).push({ name, ...bild }); };
  const verlauf = (c, x0, y0, x1, y1, ...s) => { const g = c.createLinearGradient(x0, y0, x1, y1); s.forEach(([p, f]) => g.addColorStop(p, f)); return g; };
  const kreis = (c, x, y, r, ...s) => { const g = c.createRadialGradient(x, y, 0, x, y, r); s.forEach(([p, f]) => g.addColorStop(p, f)); return g; };
  let saat = 5; const r = () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
  const WELTEN = RiderWelt.FARBEN;

  // ---- Himmel und Meer. Horizont bei y = 125 (Scratch: 55)
  WELTEN.forEach((w, n) => {
    lege('Bühne', `himmel${n + 1}`, leinwand(480, 360, (c) => {
      c.fillStyle = verlauf(c, 0, 0, 0, 125, [0, w.oben], [.45, w.mitte], [1, w.horizont]); c.fillRect(0, 0, 480, 126);
      c.fillStyle = verlauf(c, 0, 125, 0, 360, [0, w.horizont], [.22, w.mitte], [.6, w.unten], [1, w.unten]); c.fillRect(0, 125, 480, 235);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${.15 + r() * .5})`; const g = .3 + r() * .6; c.fillRect(r() * 480, r() * 80, g, g); }
      // Polarlicht: weiche Bänder in beiden Neonfarben
      c.filter = 'blur(9px)';
      for (let i = 0; i < 5; i++) { c.strokeStyle = i % 2 ? w.akzent : w.zweit; c.globalAlpha = .13; c.lineWidth = 8 + r() * 12; c.beginPath(); const y = 18 + i * 17, p = r() * 6; for (let x = -20; x <= 500; x += 20) c.lineTo(x, y + Math.sin(x / 70 + p) * 11); c.stroke(); }
      c.filter = 'none'; c.globalAlpha = 1;
      // Leuchtender Rand am Horizont
      c.fillStyle = verlauf(c, 0, 93, 0, 157, [0, 'transparent'], [.5, w.horizont], [1, 'transparent']); c.fillRect(0, 93, 480, 64);
      c.globalAlpha = .55; c.fillStyle = verlauf(c, 0, 117, 0, 133, [0, 'transparent'], [.5, w.sonne], [1, 'transparent']); c.fillRect(0, 117, 480, 16);
      // Wellen
      for (let i = 0; i < 260; i++) { const t = r() ** 2, y = 129 + t * 200, l = 8 + t * 90 * r(); c.globalAlpha = (.2 - t * .15) * r(); c.fillStyle = r() < .3 ? w.zweit : w.horizont; c.beginPath(); c.ellipse(r() * 480, y, l, .5 + t * 1.6, 0, 0, TAU); c.fill(); }
    }));
    lege('Fahrt', `sonne${n + 1}`, leinwand(120, 120, (c) => {
      c.fillStyle = kreis(c, 60, 60, 60, [0, w.sonne + 'aa'], [.42, w.sonne + '66'], [1, w.sonne + '00']); c.fillRect(0, 0, 120, 120);
      c.beginPath(); c.arc(60, 60, 25, 0, TAU); c.fillStyle = verlauf(c, 0, 35, 0, 85, [0, '#fff'], [.35, w.sonne], [1, w.sonne + 'bb']); c.fill();
    }));
    lege('Farbschleier', `schleier${n + 1}`, leinwand(480, 360, (c) => {
      // Farbüberlagerung: Akzentfarbe links unten, Gegenfarbe rechts oben, dunkler Rand
      c.fillStyle = kreis(c, 60, 330, 330, [0, w.akzent + '66'], [1, w.akzent + '00']); c.fillRect(0, 0, 480, 360);
      c.fillStyle = kreis(c, 440, 40, 330, [0, w.zweit + '4d'], [1, w.zweit + '00']); c.fillRect(0, 0, 480, 360);
      c.fillStyle = kreis(c, 240, 180, 310, [0, '#0000'], [.66, '#0000'], [1, '#03010ecc']); c.fillRect(0, 0, 480, 360);
    }));
  });

  // ---- Kristallsäulen: sechseckig, oben schräg. Maßstab 20 Pixel je Meter, Ursprung unten in der Mitte
  [[36, 3.2], [29, 2.9], [22, 3.4], [15, 3.1]].forEach(([hoch, breit], n) => lege('Fahrt', `saeule${n + 1}`, leinwand(breit * 20 + 12, hoch * 20 + 24, (c, b, h) => {
    const m = b / 2, k = breit * 10, y = 26, x = [-k, -k * .42, k * .5, k], oben = [y + 5, y + 12, y + 8, y - 2], hinten = [[k * .42, y - 13], [-k * .5, y - 8]];
    const seite = (i, hell) => { c.beginPath(); c.moveTo(m + x[i], oben[i]); c.lineTo(m + x[i + 1], oben[i + 1]); c.lineTo(m + x[i + 1], h); c.lineTo(m + x[i], h); c.closePath(); c.fillStyle = verlauf(c, 0, y, 0, h, [0, `hsla(191,75%,${hell}%,.8)`], [.45, `hsla(205,80%,${hell * .55}%,.72)`], [1, `hsla(215,85%,${hell * .3}%,.55)`]); c.fill(); };
    seite(0, 26); seite(1, 38); seite(2, 20);
    // Spiegelstreifen auf den Flächen
    c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const u = y + 25 + r() * (h * .6); c.fillStyle = `hsla(191,90%,75%,${.06 + r() * .1})`; c.beginPath(); c.moveTo(m + x[1], u); c.lineTo(m + x[2], u - 5); c.lineTo(m + x[2], u + 14 + r() * 16); c.lineTo(m + x[1], u + 26); c.fill(); } c.restore();
    c.beginPath(); x.forEach((q, i) => c.lineTo(m + q, oben[i])); hinten.forEach(([q, p]) => c.lineTo(m + q, p)); c.closePath(); c.fillStyle = verlauf(c, m - k, 0, m + k, 0, [0, 'hsla(191,80%,62%,.95)'], [.6, 'hsla(191,60%,86%,.95)'], [1, 'hsla(191,85%,50%,.9)']); c.fill();
    c.lineJoin = 'round';
    for (const [d, a] of [[5, .16], [2.4, .45], [1, 1]]) { c.lineWidth = d; c.strokeStyle = `hsla(191,100%,${d < 2 ? 72 : 55}%,${a})`; x.forEach((q, i) => { c.beginPath(); c.moveTo(m + q, oben[i]); c.lineTo(m + q, h); c.stroke(); }); }
    // unten läuft die Säule ins dunkle Wasser aus
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = verlauf(c, 0, h * .5, 0, h, [0, '#0000'], [1, '#000d']); c.fillRect(0, h * .5, b, h);
  }, breit * 10 + 6, hoch * 20 + 24)));

  // ---- Kristalle: sechs Bilder einer halben Drehung. 20 Pixel je Meter
  for (let n = 0; n < 6; n++) lege('Fahrt', `stein${n + 1}`, leinwand(24, 24, (c) => {
    c.fillStyle = kreis(c, 12, 12, 12, [0, '#ffd83d88'], [1, '#ffd83d00']); c.fillRect(0, 0, 24, 24);
    const w = n * Math.PI / 12, e = [0, 1, 2, 3].map((i) => 7 * Math.cos(w + i * Math.PI / 2)), t = [0, 1, 2, 3].map((i) => Math.sin(w + i * Math.PI / 2));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (t[i] + t[j] < 0) continue; const h = 50 + 26 * (e[i] + e[j]) / 14; for (const [y, d] of [[3.6, 14], [20.4, -8]]) { c.beginPath(); c.moveTo(12, y); c.lineTo(12 + e[i], 12); c.lineTo(12 + e[j], 12); c.closePath(); c.fillStyle = `hsl(48,100%,${h + d}%)`; c.fill(); c.strokeStyle = '#fff6c4aa'; c.lineWidth = .4; c.stroke(); } }
  }));
  const ring = (radius, dick, glas) => (c, b, h) => {
    c.save(); c.translate(b / 2, h / 2); c.scale(.93, 1);
    if (glas) { c.beginPath(); c.arc(0, 0, radius, 0, TAU); c.fillStyle = verlauf(c, -radius, -radius, radius, radius, [0, '#bff2ff66'], [.35, '#8fdcff1c'], [.5, '#e8fbff55'], [.58, '#8fdcff18'], [1, '#bff2ff40']); c.fill(); }
    for (const [d, a, l] of [[5, .14, 55], [3, .3, 55], [1.5, 1, 58], [.5, 1, 85]]) { c.beginPath(); c.arc(0, 0, radius, 0, TAU); c.lineWidth = dick * d; c.strokeStyle = `hsla(191,100%,${l}%,${a})`; c.stroke(); }
    c.restore();
  };
  lege('Fahrt', 'scheibe', leinwand(92, 92, ring(36, 1.7, true)));
  lege('Fahrt', 'tor', leinwand(110, 110, (c, b, h) => { ring(46, 1.5, false)(c, b, h); ring(41, .7, false)(c, b, h); }));                 // 10 Pixel je Meter
  lege('Fahrt', 'walze', leinwand(70, 64, (c) => {
    c.fillStyle = kreis(c, 35, 32, 35, [.4, '#ff244055'], [1, '#ff244000']); c.fillRect(0, 0, 70, 64);
    const h = [9, 13, 21, 32, 43, 51, 55], f = [72, 62, 52, 46, 38, 30]; for (let i = 0; i < 6; i++) { c.fillStyle = `hsla(${350 - i},100%,${f[i]}%,.88)`; c.beginPath(); c.moveTo(10, h[i] + 2); c.lineTo(56, h[i]); c.lineTo(56, h[i + 1]); c.lineTo(10, h[i + 1] + 1.6); c.fill(); }
    c.beginPath(); c.ellipse(56, 32, 6, 23, 0, 0, TAU); c.fillStyle = '#ff6a7ddd'; c.fill(); c.strokeStyle = '#ffc4cc'; c.lineWidth = .8; c.stroke();
  }));
  lege('Fahrt', 'fleck', leinwand(76, 34, (c) => { c.save(); c.scale(1, 34 / 76); c.fillStyle = kreis(c, 38, 38, 38, [0, 'hsla(191,100%,60%,.35)'], [.5, 'hsla(191,100%,55%,.3)'], [.64, 'hsla(191,100%,72%,.95)'], [.76, 'hsla(191,100%,55%,.35)'], [1, 'hsla(191,100%,50%,0)']); c.fillRect(0, 0, 76, 76); c.restore(); }));
  [[[3, 20], [22, 14], [10, 3]], [[2, 8], [20, 3], [16, 21]], [[4, 3], [21, 10], [6, 20]]].forEach((p, n) => lege('Fahrt', `scherbe${n + 1}`, leinwand(24, 24, (c) => { c.beginPath(); p.forEach((q) => c.lineTo(...q)); c.closePath(); c.fillStyle = verlauf(c, 0, 0, 24, 24, [0, 'hsla(191,90%,86%,.95)'], [.5, 'hsla(191,95%,58%,.8)'], [1, 'hsla(205,95%,42%,.8)']); c.fill(); c.strokeStyle = 'hsla(191,100%,92%,1)'; c.lineWidth = 1; c.lineJoin = 'round'; c.stroke(); })));
  // Leere Kostüme für den Stift: „gross“ verhindert, dass Scratch Linien am Bildrand umbiegt
  lege('Fahrt', 'klein', leinwand(1, 1, () => {})); lege('Fahrt', 'gross', leinwand(48, 36, () => {}));

  // ---- Schrift
  const satz = (c, t, x, y, px, dick, art = 'center') => { c.font = `${dick} ${px}px Mona`; c.fontStretch = 'expanded'; c.textAlign = art; c.textBaseline = 'alphabetic'; c.fillText(t, x, y); };
  const messen = document.createElement('canvas').getContext('2d'), breite = (t, px, dick) => { messen.font = `${dick} ${px}px Mona`; messen.fontStretch = 'expanded'; return messen.measureText(t).width; };
  const zeile = (figur, name, text, px, dick = 700, farbe = '#fff', schein = '#0a0420') => { text = uebersetzt(text); const b = breite(text, px, dick) + 12, h = px * 1.5 + 6; lege(figur, name, leinwand(b, h, (c) => { c.shadowColor = schein; c.shadowBlur = 8; c.fillStyle = farbe; satz(c, text, b / 2, h * .66, px, dick); })); };
  const glasplatte = (c, x, y, b, h, rund, hell = 1) => { c.beginPath(); c.roundRect(x, y, b, h, rund); c.fillStyle = verlauf(c, x, y, x + b, y + h, [0, `rgba(70,60,130,${.72 * hell})`], [.5, `rgba(26,18,66,${.8 * hell})`], [1, `rgba(40,30,96,${.76 * hell})`]); c.fill(); c.strokeStyle = verlauf(c, x, y, x + b, y + h, [0, '#ffffffb0'], [.4, '#ffffff30'], [1, '#ffffff70']); c.lineWidth = 1; c.stroke(); };
  lege('Schrift', 'titel', leinwand(150, 84, (c) => { c.shadowColor = '#ff2e9a'; c.shadowBlur = 14; c.fillStyle = '#fff'; satz(c, 'Rider', 6, 38, 40, 850, 'left'); satz(c, '3D', 6, 75, 40, 850, 'left'); }));
  for (const [n, t, px] of [['garage', 'Garage', 22], ['pause', 'Pause', 22], ['code', 'Dein Code', 20], ['geschafft', 'Geschafft', 22], ['grund1', 'Auf dem Dach gelandet', 13], ['grund2', 'An der Kante zerschellt', 13], ['grund3', 'In die Tiefe gefallen', 13], ['grund4', 'In Rot gefahren', 16], ['level', 'Level', 16]]) zeile('Schrift', n, t, px, 800);
  for (const [n, t] of [['punkte', 'Punkte'], ['rekord', 'Neuer Rekord']]) zeile('Schrift', n, t, 11, 600, '#cfd0ff');
  Rider3D.WELTEN.forEach((t, i) => zeile('Schrift', `welt${i + 1}`, t, 11, 600, '#cfd0ff'));
  ['Eisblau', 'Smaragd', 'Bernstein', 'Kobalt', 'Rubin', 'Amethyst', 'Limette', 'Prisma'].forEach((t, i) => zeile('Schrift', `farbe${i + 1}`, t, 14, 700));
  ['Klinge', 'Kreuzer', 'Buggy'].forEach((t, i) => zeile('Schrift', `modell${i + 1}`, t, 14, 700));
  for (let i = 0; i < 5; i++) for (const p of [0, 1]) { const t = ['', 'Salto', 'Doppelsalto', 'Dreifachsalto', 'Megasalto'][i]; if (i || p) zeile('Schrift', `salto${i}${p}`, p ? (t ? t + ', perfekt' : 'Perfekt') : t, 21, 850, '#fff', '#ff2e9a'); }
  zeile('Schrift', 'scheibe', 'Durchs Glas', 21, 850, '#fff', '#22d3ff');
  const hinweis = (name, t) => { t = uebersetzt(t); const b = breite(t, 12.5, 650) + 28; lege('Schrift', name, leinwand(b + 2, 32, (c) => { glasplatte(c, 1, 1, b, 30, 15); c.fillStyle = '#fff'; satz(c, t, b / 2 + 1, 20.4, 12.5, 650); })); };
  for (const [n, t] of Object.entries(Rider3D.HINWEISE)) hinweis(n, t);
  hinweis('start', 'Halten, um Gas zu geben'); hinweis('salto', 'In der Luft halten: Salto. Loslassen: gerade landen'); hinweis('falsch', 'Dieser Code stimmt nicht');
  const stein = (c, x, y, g) => { c.beginPath(); c.moveTo(x, y - g); c.lineTo(x + g * .72, y); c.lineTo(x, y + g); c.lineTo(x - g * .72, y); c.closePath(); c.fillStyle = '#ffd83d'; c.fill(); c.beginPath(); c.moveTo(x, y - g); c.lineTo(x + g * .72, y); c.lineTo(x, y); c.closePath(); c.fillStyle = '#fff0a8'; c.fill(); };
  lege('Schrift', 'kristall', leinwand(16, 18, (c) => stein(c, 8, 9, 7.5)));
  for (const z of '0123456789') lege('Ziffer', 'z' + z, leinwand(15, 26, (c) => { c.shadowColor = '#0a0420'; c.shadowBlur = 4; c.fillStyle = '#fff'; satz(c, z, 7.5, 20, 18, 800); }));
  lege('Ziffer', 'plus', leinwand(15, 26, (c) => { c.fillStyle = '#fff'; satz(c, '+', 7.5, 20, 18, 800); }));

  // ---- Knöpfe
  const knopf = (nr, b, h, male, hell) => lege('Knopf', `knopf${nr}`, leinwand(b + 12, h + 12, (c) => {
    if (hell) { c.shadowColor = '#22d3ff'; c.shadowBlur = 9; c.beginPath(); c.roundRect(6, 6, b, h, 12); c.fillStyle = verlauf(c, 6, 6, 6 + b, 6 + h, [0, '#a8efff'], [.4, '#35d5ff'], [1, '#1fb8ee']); c.fill(); c.shadowBlur = 0; c.beginPath(); c.roundRect(8, 7.5, b - 4, h * .42, 10); c.fillStyle = '#ffffff40'; c.fill(); c.fillStyle = '#06041a'; } else { glasplatte(c, 6, 6, b, h, 11); c.fillStyle = '#fff'; }
    male(c, 6 + b / 2, 6 + h / 2);
  }));
  const wort = (t, px = 13) => (c, x, y) => satz(c, uebersetzt(t), x, y + px * .36, px, 750), pfeil = (e) => (c, x, y) => { c.beginPath(); c.moveTo(x - 4 * e, y - 7); c.lineTo(x + 5 * e, y); c.lineTo(x - 4 * e, y + 7); c.closePath(); c.fill(); };
  for (const [n, e] of [[1, -1], [2, 1], [9, -1], [10, 1], [11, -1], [12, 1]]) knopf(n, 30, 30, pfeil(e));
  knopf(3, 172, 38, wort('Fahren', 17), true); knopf(4, 172, 30, wort('Endlos')); knopf(5, 82, 30, wort('Garage')); knopf(6, 82, 30, wort('Code')); knopf(7, 172, 28, wort('Ton an', 12)); knopf(8, 172, 28, wort('Ton aus', 12));
  knopf(13, 172, 36, wort('Kaufen', 16), true); knopf(23, 172, 36, wort('Nehmen', 16), true); knopf(15, 172, 30, wort('Zurück'));
  knopf(16, 30, 30, (c, x, y) => { c.fillRect(x - 6, y - 7, 4, 14); c.fillRect(x + 2, y - 7, 4, 14); });
  knopf(17, 172, 38, wort('Weiter', 17), true); knopf(18, 172, 30, wort('Menü')); knopf(19, 172, 38, wort('Weiter', 17), true); knopf(20, 172, 38, wort('Nochmal', 17), true); knopf(24, 172, 30, wort('Nochmal')); knopf(21, 172, 36, wort('Code eingeben', 15), true);
  lege('Knopf', 'knopf22', leinwand(200, 262, (c) => glasplatte(c, 1, 1, 198, 260, 18, .92)));

  // ---- Fortschritt in 41 Stufen
  for (let i = 0; i <= 40; i++) lege('Fortschritt', `balken${i}`, leinwand(462, 7, (c) => { c.beginPath(); c.roundRect(1, 1, 460, 4, 2); c.fillStyle = '#ffffff38'; c.fill(); if (i) { c.beginPath(); c.roundRect(1, 1, 460 * i / 40, 4, 2); c.fillStyle = '#2fd8ff'; c.fill(); } }));
  return { figuren: aus };
};
