// Zeichnen, Ziehen, Tasten, Ton und Speichern. Die Regeln stehen in logik.js.
(() => {
  'use strict';
  const { N, FORMEN } = Kiste, SCHLUESSEL = 'kachelkiste-v1';
  const $ = (id) => document.getElementById(id);
  const leinwand = $('bild'), stift = leinwand.getContext('2d');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)');
  const zahl = (n) => n.toLocaleString('de-DE');
  const GLASUR = ['Kobalt', 'Senf', 'Blattgrün', 'Ziegelrot', 'Creme'];

  let gespeichert = null;
  try { gespeichert = JSON.parse(localStorage.getItem(SCHLUESSEL)); } catch { /* privater Modus */ }
  let stand = Kiste.lies(gespeichert);

  function speichere() {
    const konto = window.GamesKonto;
    if (konto?.ruht) return;
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(stand)); } catch { return; }
    konto?.gespeichert();
  }

  // ------------------------------------------------------------ Kacheln, einmal je Größe gemalt

  const RUND = Math.PI * 2;
  const MOTIV = [
    { grund: '#21509e', male(c) {                          // vier weiße Blütenblätter
      c.fillStyle = '#f4ecdc';
      for (let i = 0; i < 4; i++) { c.rotate(RUND / 4); c.beginPath(); c.ellipse(.22, 0, .17, .095, 0, 0, RUND); c.fill(); }
      c.fillStyle = '#e2a325'; c.beginPath(); c.arc(0, 0, .075, 0, RUND); c.fill();
    } },
    { grund: '#e2a325', male(c) {                          // Viertelkreise in den Ecken
      c.strokeStyle = '#7b3b14'; c.lineWidth = .075;
      for (const [x, y] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) { c.beginPath(); c.arc(x, y, .34, 0, RUND); c.stroke(); }
      c.fillStyle = '#7b3b14'; c.beginPath(); c.arc(0, 0, .07, 0, RUND); c.fill();
    } },
    { grund: '#23795a', male(c) {                          // Zweig mit zwei Blättern
      c.rotate(-Math.PI / 4); c.fillStyle = '#c4e3b4';
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(-.3, 0); c.quadraticCurveTo(0, s * .4, .34, 0); c.quadraticCurveTo(0, s * .1, -.3, 0); c.fill(); }
    } },
    { grund: '#b5392b', male(c) {                          // Raute
      c.rotate(Math.PI / 4); c.strokeStyle = '#f6d9b8'; c.lineWidth = .07; c.strokeRect(-.21, -.21, .42, .42);
      c.fillStyle = '#f6d9b8'; c.fillRect(-.075, -.075, .15, .15);
    } },
    { grund: '#f4ecdc', male(c) {                          // achtstrahliger Stern
      c.fillStyle = '#16858f'; c.beginPath();
      for (let i = 0; i < 16; i++) { const r = i % 2 ? .15 : .35, w = i * RUND / 16; c.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
      c.fill(); c.fillStyle = '#f4ecdc'; c.beginPath(); c.arc(0, 0, .07, 0, RUND); c.fill();
    } },
  ];
  let kacheln = new Map(), dichte = 1;
  function kachel(g, groesse) {
    const px = Math.max(4, Math.round(groesse * dichte)), k = g + '/' + px;
    if (kacheln.has(k)) return kacheln.get(k);
    const l = document.createElement('canvas'), c = l.getContext('2d'), fuge = .03;
    l.width = l.height = px;
    c.scale(px, px);
    c.beginPath(); c.roundRect(fuge, fuge, 1 - 2 * fuge, 1 - 2 * fuge, .09); c.clip();
    c.fillStyle = MOTIV[g].grund; c.fillRect(0, 0, 1, 1);
    c.save(); c.translate(.5, .5); MOTIV[g].male(c); c.restore();
    // Glasur: oben Licht, unten dickerer Rand
    const licht = c.createLinearGradient(0, 0, .5, 1);
    licht.addColorStop(0, 'rgba(255,255,255,.34)'); licht.addColorStop(.42, 'rgba(255,255,255,.02)'); licht.addColorStop(1, 'rgba(40,15,0,.16)');
    c.fillStyle = licht; c.fillRect(0, 0, 1, 1);
    c.fillStyle = 'rgba(40,15,0,.24)'; c.fillRect(0, .91, 1, .1);
    c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(0, 0, 1, .06);
    kacheln.set(k, l);
    return l;
  }
  function maleKachel(g, x, y, s, breite = 1) {
    stift.drawImage(kachel(g, s), x + s * (1 - breite) / 2, y, s * breite, s);
  }
  function maleTeil(teil, x, y, s) {
    for (const [dx, dy] of FORMEN[teil.f].felder) maleKachel(teil.g, x + dx * s, y + dy * s, s);
  }

  // ------------------------------------------------------------ Aufteilung

  let B = 0, H = 0, wand = null, plaetze = [], platzMass = 0;   // plaetze: drei in der Kiste, der vierte ist das Regal
  // Kachelgröße in der Kiste, nur lange Teile werden kleiner
  const klein = (f) => Math.min(platzMass / Math.max(3.6, f.b, f.h), wand.s * .85);
  function teileAuf() {
    const r = leinwand.getBoundingClientRect();
    if (!r.width || !r.height) return;
    B = r.width; H = r.height;
    dichte = Math.min(3, devicePixelRatio || 1);
    leinwand.width = Math.round(B * dichte); leinwand.height = Math.round(H * dichte);
    kacheln = new Map();
    const RAND = 8, quer = B > H * 1.12;
    if (quer) {
      const s = Math.min((H - 2 * RAND) / N, (B - 2 * RAND - 24) / (N * 1.54)), w = s * N + 2 * RAND, p = Math.min((B - w - 24) / 2, w / 2 - 14, 190);
      const x0 = Math.max(0, (B - w - 24 - 2 * p) / 2), y0 = (H - w) / 2, x1 = x0 + w + 24, y1 = y0 + (w - 2 * p - 28) / 2;
      wand = { x: x0 + RAND, y: y0 + RAND, s, rand: RAND };
      plaetze = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ x: x1 + a * p, y: y1 + b * (p + 28), w: p, h: p }));
    } else {
      const s = Math.min((B - 2 * RAND) / N, (H - 2 * RAND - 40) / (N + 2.7)), w = s * N + 2 * RAND;
      const p = w / 4, h = Math.min(p * 1.15, H - w - 40), x0 = (B - w) / 2, y0 = Math.max(0, (H - w - h - 40) / 3);
      wand = { x: x0 + RAND, y: y0 + RAND, s, rand: RAND };
      plaetze = [0, 1, 2, 3].map((i) => ({ x: x0 + i * p, y: y0 + w + 12 + y0 / 2, w: p, h }));
    }
    platzMass = Math.min(plaetze[0].w - 24, plaetze[0].h - 20);
    male();
  }

  // ------------------------------------------------------------ Bild

  let hand = null;      // { platz, teil, x, y: linke obere Ecke auf der Leinwand, feld: [x, y] oder null, tasten }
  let effekte = [];     // { art, seit, dauer, ... }
  let laeuft = 0;
  const teilAn = (p) => (p === 3 ? stand.regal : stand.kiste[p]);
  const letztes = () => stand.kiste.filter(Boolean).length === 1 && !stand.regal;

  function rund(x, y, w, h, r, farbe) { stift.fillStyle = farbe; stift.beginPath(); stift.roundRect(x, y, w, h, r); stift.fill(); }

  function male(jetzt = performance.now()) {
    if (!wand) return;
    effekte = effekte.filter((e) => jetzt - e.seit < e.dauer);
    const { x: X, y: Y, s, rand } = wand;
    stift.setTransform(dichte, 0, 0, dichte, 0, 0);
    stift.clearRect(0, 0, B, H);
    rund(X - rand, Y - rand, N * s + 2 * rand, N * s + 2 * rand, 10, '#4b382c');
    for (let i = 0; i < N * N; i++) {
      const x = X + (i % N) * s, y = Y + Math.floor(i / N) * s;
      rund(x + s * .035, y + s * .035, s * .93, s * .93, s * .08, '#66503f');
      if (stand.wand[i] >= 0) maleKachel(stand.wand[i], x, y, s);
    }

    // Kiste aus Holz, daneben das Regal
    const [p0, , , p3] = plaetze, quer = plaetze[1].y !== plaetze[2].y ? plaetze[2].y > plaetze[0].y : false;
    stift.font = '600 15px "Mona Sans", system-ui, sans-serif'; stift.textBaseline = 'alphabetic'; stift.textAlign = 'left';
    for (let p = 0; p < 4; p++) {
      const o = plaetze[p], teil = teilAn(p), regal = p === 3;
      rund(o.x + 3, o.y, o.w - 6, o.h, 8, regal ? '#d8c0a0' : '#c29363');
      if (regal) rund(o.x, o.y + o.h - 7, o.w, 9, 3, '#8a5f3b');
      else rund(o.x + 7, o.y + 4, o.w - 14, o.h - 8, 5, '#a87849');
      if (teil && hand?.platz !== p) {
        const f = FORMEN[teil.f], neu = effekte.find((e) => e.art === 'neu' && e.platz === p);
        const t = neu ? weich(Math.min(1, (jetzt - neu.seit) / neu.dauer)) : 1, k = klein(f) * t;
        if (!Kiste.passtIrgendwo(stand.wand, teil.f)) stift.globalAlpha = .38;
        maleTeil(teil, o.x + (o.w - f.b * k) / 2, o.y + (o.h - f.h * k) / 2 - (regal ? 3 : 0), k);
        stift.globalAlpha = 1;
      }
      if (hand && regal && !stand.regal && hand.ueberRegal) {
        stift.strokeStyle = '#3b2a20'; stift.lineWidth = 3; stift.beginPath(); stift.roundRect(o.x + 4, o.y + 1, o.w - 8, o.h - 2, 7); stift.stroke();
      }
    }
    stift.fillStyle = '#6d5340';
    stift.fillText('Kiste', p0.x + 4, plaetze[quer ? 2 : 0].y + p0.h + 21);
    stift.fillText('Regal', p3.x + 4, p3.y + p3.h + 21);

    // Vorschau: wo das Teil landet und welche Reihen damit voll werden
    if (hand?.feld) {
      const [fx, fy] = hand.feld, e = Kiste.setze(stand.wand, hand.teil, fx, fy);
      for (const r of e.reihen) {
        const m = e.muster.includes(r), a = r[0], z = r[N - 1];
        stift.strokeStyle = m ? '#ffd766' : '#fff6e6'; stift.lineWidth = m ? 5 : 3;
        stift.beginPath(); stift.roundRect(X + (a % N) * s, Y + Math.floor(a / N) * s, ((z - a) % N + 1) * s, (Math.floor(z / N) - Math.floor(a / N) + 1) * s, 6); stift.stroke();
      }
      stift.globalAlpha = .55;
      maleTeil(hand.teil, X + fx * s, Y + fy * s, s);
      stift.globalAlpha = 1;
    }

    for (const e of effekte) {
      const t = (jetzt - e.seit) / e.dauer;
      if (e.art === 'weg') {            // Kacheln drehen sich nacheinander von der Wand
        for (const k of e.kacheln) {
          const q = Math.min(1, Math.max(0, (t * e.dauer - k.warte) / 260));
          if (q < 1) maleKachel(k.g, X + (k.i % N) * s, Y + Math.floor(k.i / N) * s, s, Math.max(.02, Math.cos(q * Math.PI / 2)));
        }
      } else if (e.art === 'text') {
        stift.globalAlpha = Math.min(1, (1 - t) * 3);
        stift.textAlign = 'center'; stift.lineJoin = 'round'; stift.strokeStyle = '#3b2a20'; stift.fillStyle = '#fff6e6';
        e.zeilen.forEach((z, i) => {
          const g = i ? Math.max(17, s * .46) : Math.max(28, s * .95), y = e.y - weich(t) * s * .8 + (i ? s * .25 + i * g * 1.2 : 0);
          stift.font = `800 ${g}px "Mona Sans", system-ui, sans-serif`; stift.lineWidth = g * .24;
          stift.strokeText(z, e.x, y); stift.fillText(z, e.x, y);
        });
        stift.globalAlpha = 1;
      } else if (e.art === 'heim') {    // falsch losgelassen: zurück an den Platz
        const q = weich(t), k = s + (klein(FORMEN[e.teil.f]) - s) * q;
        maleTeil(e.teil, e.x + (e.zx - e.x) * q, e.y + (e.zy - e.y) * q, k);
      }
    }

    if (hand && !(hand.tasten && hand.feld)) {
      stift.shadowColor = 'rgba(40,20,5,.45)'; stift.shadowBlur = 14 * dichte; stift.shadowOffsetY = 8 * dichte;
      maleTeil(hand.teil, hand.x, hand.y, s);
      stift.shadowColor = 'transparent'; stift.shadowBlur = stift.shadowOffsetY = 0;
    }
    if (hand?.tasten) {
      const f = FORMEN[hand.teil.f];
      stift.strokeStyle = hand.feld ? '#fff6e6' : '#ff9b85'; stift.lineWidth = 3;
      stift.strokeRect(X + hand.kx * s, Y + hand.ky * s, f.b * s, f.h * s);
    }
  }
  const weich = (t) => 1 - (1 - t) ** 3;

  function bewege(jetzt) {
    laeuft = 0;
    male(jetzt);
    if (effekte.length) laeuft = requestAnimationFrame(bewege);
  }
  const zeichne = () => { if (!laeuft) laeuft = requestAnimationFrame(bewege); };
  function effekt(e) {
    if (ruhig.matches && e.art !== 'text') return;
    effekte.push({ seit: performance.now(), ...e });
  }

  // ------------------------------------------------------------ Ton

  let audio = null;
  function klang(hoehe, nach = 0, laut = .16, dauer = .13) {
    if (!stand.ton) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime + nach;
      for (const [mal, anteil] of [[1, 1], [2.76, .35]]) {   // Keramik klingt nicht ganz harmonisch
        const o = audio.createOscillator(), l = audio.createGain();
        o.frequency.value = hoehe * mal;
        l.gain.setValueAtTime(laut * anteil, t); l.gain.exponentialRampToValueAtTime(.0005, t + dauer / mal ** .4);
        o.connect(l).connect(audio.destination); o.start(t); o.stop(t + dauer);
      }
    } catch { /* ohne Ton weiter */ }
  }

  // ------------------------------------------------------------ Spielen

  let zeigt = stand.punkte;
  function anzeige() {
    $('rekord').textContent = zahl(stand.rekord);
    $('ton').textContent = stand.ton ? 'Ton an' : 'Ton aus';
    $('ton').setAttribute('aria-pressed', stand.ton);
    if (zeigt > stand.punkte || ruhig.matches) zeigt = stand.punkte;
    $('punkte').textContent = zahl(zeigt);
    if (zeigt < stand.punkte) { zeigt += Math.ceil((stand.punkte - zeigt) / 6); setTimeout(anzeige, 30); }
  }

  let tippUhr = 0;
  function tipp(text, ms = 4000) {
    clearTimeout(tippUhr);
    $('tipp').textContent = text;
    $('tipp').hidden = !text;
    if (text && ms) tippUhr = setTimeout(() => { $('tipp').hidden = true; }, ms);
  }

  const nimmWeg = (p) => { if (p === 3) stand.regal = null; else stand.kiste[p] = null; };

  function fuelleNach() {
    if (stand.kiste.some(Boolean)) return;
    stand.kiste = Kiste.fuelle(stand.wand);
    for (let p = 0; p < 3; p++) effekt({ art: 'neu', platz: p, dauer: 260 + p * 90 });
  }

  function setzeTeil() {
    const { platz, teil, feld: [x, y] } = hand, e = Kiste.setze(stand.wand, teil, x, y), alterRekord = stand.rekord;
    hand = null;
    nimmWeg(platz);
    stand.wand = e.danach;
    stand.serie = e.reihen.length ? stand.serie + 1 : 0;
    const p = Kiste.punkte(e, stand.serie);
    stand.punkte += p;
    stand.rekord = Math.max(stand.rekord, stand.punkte);
    klang(300 + teil.g * 28, 0, .2, .09);
    if (e.reihen.length) {
      const f = FORMEN[teil.f], mx = x + f.b / 2, my = y + f.h / 2;
      const weg = [...new Set(e.reihen.flat())].map((i) => ({ i, g: e.voll[i], warte: 34 * Math.hypot(i % N + .5 - mx, Math.floor(i / N) + .5 - my) }));
      effekt({ art: 'weg', kacheln: weg, dauer: 700 });
      const zeilen = ['+' + zahl(p)];
      if (e.muster.length) zeilen.push(e.muster.length > 1 ? `${e.muster.length}-mal Muster` : 'Muster');
      if (stand.serie > 1) zeilen.push(`${stand.serie}. Mal in Folge`);
      if (e.danach.every((g) => g < 0)) zeilen.push('Wand leer');
      const { s } = wand;
      effekt({ art: 'text', zeilen, dauer: 1300, x: wand.x + Math.min(N - 2.4, Math.max(2.4, mx)) * s, y: wand.y + Math.min(N - 2.5, Math.max(2, my)) * s });
      for (let i = 0; i < 3 + e.reihen.length; i++) klang(520 * 1.1892 ** (i * 2 + Math.min(6, stand.serie - 1)), .06 + i * .065, .13, .3);
      if (e.muster.length) klang(1560, .4, .12, .7);
      try { navigator.vibrate?.(18); } catch { /* nicht überall erlaubt */ }
    }
    sag(`${zahl(p)} Punkte` + (e.reihen.length ? `, ${e.reihen.length} ${e.reihen.length === 1 ? 'Reihe' : 'Reihen'} voll` : ''));
    nachZug(alterRekord);
  }

  function insRegal() {
    const { platz, teil } = hand;
    hand = null;
    nimmWeg(platz);
    stand.regal = teil;
    klang(210, 0, .18, .12);
    sag('Teil liegt im Regal');
    nachZug(stand.rekord);
  }

  function nachZug() {
    fuelleNach();
    speichere();
    anzeige();
    tipp('');
    zeichne();
    if (Kiste.vorbei(stand)) setTimeout(ende, ruhig.matches ? 200 : 1000);
    else if (letztes() && !Kiste.passtIrgendwo(stand.wand, stand.kiste.find(Boolean).f)) tipp('Das letzte Teil passt nicht mehr. Leg es ins Regal, dann kommen drei neue.', 0);
  }

  function neuesSpiel() {
    Object.assign(stand, Kiste.neu());
    hand = null; effekte = []; zeigt = 0;
    for (let p = 0; p < 3; p++) effekt({ art: 'neu', platz: p, dauer: 260 + p * 90 });
    speichere(); anzeige(); tipp(''); zeichne();
  }

  const sag = (t) => { $('ansage').textContent = t; };

  // ------------------------------------------------------------ Ziehen mit Maus oder Finger

  function stelle(px, py, finger) {
    const f = FORMEN[hand.teil.f], { x: X, y: Y, s } = wand;
    hand.x = px - f.b * s / 2;
    hand.y = finger ? py - f.h * s - Math.min(46, s) : py - f.h * s / 2;   // über dem Finger, sonst sieht man es nicht
    // Für die unterste Zeile liegt der Finger schon auf dem oberen Rand des Regals, der zählt deshalb noch zur Wand
    const r = plaetze[3], oben = finger && r.y > Y + N * s ? r.y + r.h * .35 : r.y - 8;
    hand.ueberRegal = hand.platz !== 3 && !stand.regal && px > r.x && px < r.x + r.w && py > oben && py < r.y + r.h + 24;
    hand.feld = null;
    if (hand.ueberRegal) return;
    // Nächster freier Platz, höchstens ein knappes Feld entfernt
    const gx = (hand.x - X) / s, gy = (hand.y - Y) / s;
    let nah = .85;
    for (const x of [Math.floor(gx), Math.ceil(gx)]) for (const y of [Math.floor(gy), Math.ceil(gy)]) {
      const d = Math.hypot(x - gx, y - gy);
      if (d < nah && Kiste.passt(stand.wand, hand.teil.f, x, y)) { nah = d; hand.feld = [x, y]; }
    }
  }
  const punkt = (e) => { const r = leinwand.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  leinwand.addEventListener('pointerdown', (e) => {
    if (e.button || (hand && !hand.tasten) || !$('decke').hidden || window.GamesKonto?.ruht) return;
    hand = null;
    const [x, y] = punkt(e), p = plaetze.findIndex((o) => x >= o.x && x < o.x + o.w && y >= o.y - 8 && y < o.y + o.h + 24);
    if (p < 0 || !teilAn(p)) return zeichne();
    leinwand.setPointerCapture(e.pointerId);
    leinwand.classList.add('zieht');
    effekte = effekte.filter((f) => f.platz !== p);
    hand = { platz: p, teil: teilAn(p), zeiger: e.pointerId };
    stelle(x, y, e.pointerType === 'touch');
    klang(420, 0, .06, .05);
    zeichne();
  });
  leinwand.addEventListener('pointermove', (e) => {
    if (hand?.zeiger !== e.pointerId) return;
    stelle(...punkt(e), e.pointerType === 'touch');
    zeichne();
  });
  function zurueck() {
    const f = FORMEN[hand.teil.f], o = plaetze[hand.platz];
    effekt({ art: 'heim', teil: hand.teil, dauer: 180, x: hand.x, y: hand.y, zx: o.x + (o.w - f.b * klein(f)) / 2, zy: o.y + (o.h - f.h * klein(f)) / 2 });
    hand = null;
    zeichne();
  }
  leinwand.addEventListener('pointerup', (e) => {
    if (hand?.zeiger !== e.pointerId) return;
    leinwand.classList.remove('zieht');
    if (window.GamesKonto?.ruht) return zurueck();
    if (hand.ueberRegal) insRegal(); else if (hand.feld) setzeTeil(); else zurueck();
  });
  leinwand.addEventListener('pointercancel', (e) => {
    if (hand?.zeiger !== e.pointerId) return;
    leinwand.classList.remove('zieht');
    zurueck();
  });

  // ------------------------------------------------------------ Tasten

  function stelleTasten() {
    const { f } = hand.teil;
    hand.kx = Math.min(N - FORMEN[f].b, Math.max(0, hand.kx)); hand.ky = Math.min(N - FORMEN[f].h, Math.max(0, hand.ky));
    hand.feld = Kiste.passt(stand.wand, f, hand.kx, hand.ky) ? [hand.kx, hand.ky] : null;
    hand.x = wand.x + hand.kx * wand.s; hand.y = wand.y + hand.ky * wand.s;
    sag(`Spalte ${hand.kx + 1}, Zeile ${hand.ky + 1}, ${hand.feld ? 'passt' : 'passt nicht'}`);
  }
  addEventListener('keydown', (e) => {
    if (!$('decke').hidden) {
      if (e.key === 'Escape' && !$('nein').hidden) $('nein').click();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || window.GamesKonto?.ruht || (hand && !hand.tasten)) return;
    if (/^[1-4]$/.test(e.key) && teilAn(e.key - 1)) {
      const teil = teilAn(e.key - 1), f = FORMEN[teil.f];
      hand = { platz: e.key - 1, teil, tasten: true, kx: hand?.kx ?? Math.floor((N - f.b) / 2), ky: hand?.ky ?? Math.floor((N - f.h) / 2) };
      leinwand.focus();
      stelleTasten();
      sag(`${GLASUR[teil.g]}, ${f.felder.length} Kacheln, ${f.b} breit, ${f.h} hoch. ` + $('ansage').textContent);
    } else if (!hand) return;
    else if (e.key.startsWith('Arrow')) {
      hand.kx += (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'); hand.ky += (e.key === 'ArrowDown') - (e.key === 'ArrowUp');
      stelleTasten();
    } else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === leinwand) { if (hand.feld) setzeTeil(); }
    else if (e.key.toLowerCase() === 'r') { if (hand.platz !== 3 && !stand.regal) insRegal(); }
    else if (e.key === 'Escape') hand = null;
    else return;
    e.preventDefault();
    zeichne();
  });

  // ------------------------------------------------------------ Fenster

  function fenster(titel, inhalt, ja, nein, beiJa) {
    $('titel').textContent = titel;
    $('inhalt').innerHTML = inhalt;
    $('ja').textContent = ja;
    $('nein').textContent = nein || '';
    $('nein').hidden = !nein;
    const vorher = document.activeElement;
    const zu = () => { $('decke').hidden = true; $('spiel').inert = false; vorher?.focus?.({ preventScroll: true }); };
    $('ja').onclick = () => { zu(); beiJa?.(); };
    $('nein').onclick = zu;
    $('spiel').inert = true;
    $('decke').hidden = false;
    $('ja').focus({ preventScroll: true });
  }

  function ende() {
    if (!Kiste.vorbei(stand) || !$('decke').hidden || window.GamesKonto?.ruht) return;
    const neu = stand.punkte > 0 && stand.punkte === stand.rekord;
    [440, 370, 294].forEach((h, i) => klang(h, i * .14, .13, .35));
    fenster(neu ? 'Neuer Rekord' : 'Die Wand ist voll',
      `<p class="gross">${zahl(stand.punkte)}</p><p>${neu ? 'So viele Punkte hattest du noch nie.' : `Punkte. Dein Rekord ist ${zahl(stand.rekord)}.`} Keines deiner Teile passt mehr auf die Wand.</p>`,
      'Noch mal spielen', '', neuesSpiel);
  }

  $('hilfe').onclick = () => fenster('So geht’s', `<ul>
    <li>Zieh Teile aus der Kiste auf die Wand. Sind alle drei weg, kommen drei neue.</li>
    <li>Eine volle Reihe verschwindet, waagerecht oder senkrecht. Mehrere auf einmal geben viel mehr Punkte.</li>
    <li><b>Muster:</b> Besteht eine volle Reihe aus höchstens zwei Kachelsorten, gibt es 30 Punkte extra.</li>
    <li><b>Regal:</b> Hier kannst du ein Teil für später aufheben.</li>
    <li>Passt kein Teil mehr, ist das Spiel vorbei.</li></ul>
    <p>Mit Tastatur: 1 bis 4 nimmt ein Teil, die Pfeiltasten bewegen es, Enter setzt es, R legt es ins Regal.</p>`, 'Weiterspielen');
  $('ton').onclick = () => { stand.ton = !stand.ton; speichere(); anzeige(); klang(520); };
  $('neu').onclick = () => {
    if (!stand.punkte) return neuesSpiel();
    fenster('Neu anfangen?', `<p>Dein Spiel mit ${zahl(stand.punkte)} Punkten ist dann weg. Der Rekord bleibt.</p>`, 'Neu anfangen', 'Weiterspielen', neuesSpiel);
  };

  // ------------------------------------------------------------ Start

  new ResizeObserver(teileAuf).observe($('flaeche'));
  document.fonts?.load('600 15px "Mona Sans"').then(() => zeichne(), () => {});
  teileAuf();
  anzeige();
  if (!stand.punkte) tipp('Zieh ein Teil aus der Kiste auf die Wand.', 0);

  if (window.GamesKonto) {
    const knopf = $('konto');
    knopf.hidden = false;
    knopf.onclick = () => GamesKonto.oeffne();
    GamesKonto.spiel({
      id: 'kachelkiste',
      schluessel: SCHLUESSEL,
      beschreibe: (s) => `Rekord ${zahl(s.rekord)}`,
      lohnt: (s) => s.rekord > 0,
      beiAenderung: () => { const n = GamesKonto.angemeldet(); knopf.textContent = n || 'Anmelden'; knopf.title = n ? 'Konto: ' + n : ''; },
    });
  }
  ende();
})();
