// Eingabe, Menüs, Ton und Speichern. Physik: logik.js, Zeichnen: welt.js
(() => {
  'use strict';
  const { Fahrt, LEVEL, WELTEN, HINWEISE, DT } = Rider3D, SCHLUESSEL = 'rider-3d.v1', RAEDER = RiderWelt.RAEDER;
  const $ = (id) => document.getElementById(id), alle = (s, f) => document.querySelectorAll(s).forEach(f);
  const zahl = (n) => n.toLocaleString('de-DE'), ganz = (n) => (Number.isFinite(+n) ? Math.max(0, Math.floor(+n)) : 0);

  // ------------------------------------------------------------ Spielstand

  function lies() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SCHLUESSEL)); } catch { /* privater Modus */ }
    s = s && typeof s === 'object' ? s : {};
    const raeder = Array.isArray(s.raeder) ? s.raeder.filter((i) => RAEDER[i]) : [];
    if (!raeder.includes(0)) raeder.unshift(0);
    return {
      offen: Math.min(LEVEL.length, ganz(s.offen)),       // so viele Level sind geschafft
      best: LEVEL.map((_, i) => ganz(s.best?.[i])), endlos: ganz(s.endlos), steine: ganz(s.steine),
      raeder, rad: raeder.includes(s.rad) ? s.rad : 0, ton: s.ton !== false,
      kennt: Array.isArray(s.kennt) ? s.kennt.filter((n) => HINWEISE[n]) : [],       // Hinweise, die man schon gesehen hat
    };
  }
  const stand = lies();
  function speichere() {
    const konto = window.GamesKonto;
    if (konto?.ruht) return;
    try { localStorage.setItem(SCHLUESSEL, JSON.stringify(stand)); } catch { return; }
    konto?.gespeichert();
  }

  // ------------------------------------------------------------ Ton, komplett erzeugt

  const ton = (() => {
    let ac = null, aus, rausch, motor, wind;
    function baue() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      aus = ac.createDynamicsCompressor(); aus.connect(ac.destination);
      rausch = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = rausch.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; g.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(g).connect(aus); o.start(); o2.start();
      motor = { o, o2, f, g };
      const s = ac.createBufferSource(), wf = ac.createBiquadFilter(), wg = ac.createGain();
      s.buffer = rausch; s.loop = true; wf.type = 'bandpass'; wf.frequency.value = 700; wg.gain.value = 0;
      s.connect(wf).connect(wg).connect(aus); s.start();
      wind = { f: wf, g: wg };
    }
    function glocke(hz, spaeter = 0, laut = .1, lang = .7) {
      if (!ac || !stand.ton) return;
      const t = ac.currentTime + spaeter;
      for (const [k, l] of [[1, 1], [2.76, .35], [5.4, .15]]) {
        if (hz * k > 16000) continue;
        const o = ac.createOscillator(), g = ac.createGain();
        o.frequency.value = hz * k;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut * l, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + lang / Math.sqrt(k));
        o.connect(g).connect(aus); o.start(t); o.stop(t + lang + .05);
      }
    }
    function klirr(laut = .3, lang = .5) {
      if (!ac || !stand.ton) return;
      const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = rausch; f.type = 'highpass'; f.frequency.value = 3200;
      g.gain.setValueAtTime(laut, t); g.gain.exponentialRampToValueAtTime(.0001, t + lang * .6);
      s.connect(f).connect(g).connect(aus); s.start(t, Math.random() * .4); s.stop(t + lang);
      for (let i = 0; i < 7; i++) glocke(1800 + Math.random() * 3400, Math.random() * lang * .7, laut * .1, .16 + Math.random() * .2);
    }
    return {
      // Muss aus einer Berührung heraus laufen, sonst bleibt iOS stumm
      wecke() { if (!stand.ton) return; if (!ac) baue(); if (ac && ac.state !== 'running') ac.resume().catch(() => {}); },
      glocke, klirr,
      lauf(an, v, gas, luft) {
        if (!ac) return;
        const t = ac.currentTime, w = an && stand.ton;
        const hz = 48 + v * 4.4 + (luft && gas ? 34 : 0);
        motor.o.frequency.setTargetAtTime(hz, t, .06); motor.o2.frequency.setTargetAtTime(hz * 2.01, t, .06);
        motor.f.frequency.setTargetAtTime(gas ? 900 + v * 40 : 380, t, .08);
        motor.g.gain.setTargetAtTime(w ? (gas ? .055 : .028) : 0, t, .08);
        wind.f.frequency.setTargetAtTime(500 + v * 45, t, .1);
        wind.g.gain.setTargetAtTime(w ? Math.min(.09, v * .0022 + (luft ? .03 : 0)) : 0, t, .15);
      },
    };
  })();
  const LEITER = [523, 587, 659, 784, 880, 1047, 1175, 1319];

  // ------------------------------------------------------------ Ablauf

  let welt;
  try { welt = RiderWelt.starte($('bild')); } catch (e) {
    console.error(e);
    document.body.dataset.seite = 'fehler';
    $('fehler').hidden = false;
    $('fehler').textContent = 'Dein Browser kann gerade keine 3D-Grafik zeigen. Schließ andere Tabs und lade die Seite neu.';
    return;
  }
  let seite = 'menue', fahrt = null, gas = false, endlos = stand.offen >= LEVEL.length, level = Math.min(stand.offen, LEVEL.length - 1);
  let rest = 0, uhr = 0, vorher = 0, danach = 0, probe = stand.rad, farbwelt = 0, tippStufe = 0, probiert = 0, hinweis = null;

  function faerbe(r) { welt.faerbe(r); document.documentElement.style.setProperty('--neon', r.prisma ? '#d9c8ff' : r.farbe); }
  function zeige(s) {
    seite = s;
    document.body.dataset.seite = s;
    gas = false;
    if (s !== 'fahrt') $('tipp').hidden = true;
  }
  function menue() {
    fahrt = new Fahrt({ schau: true, v: 11 });
    farbwelt = endlos ? 0 : LEVEL[level].welt;
    welt.neu(fahrt); welt.welt(farbwelt);
    probe = stand.rad; faerbe(RAEDER[probe]);
    zeige('menue'); schreibeMenue();
  }
  function schreibeMenue() {
    alle('.steine', (e) => { e.textContent = zahl(stand.steine); });
    $('mLevel').querySelector('b').textContent = `Level ${level + 1}`;
    $('mLevel').querySelector('span').textContent = WELTEN[LEVEL[level].welt];
    $('mEndlos').querySelector('span').textContent = stand.endlos ? `Rekord ${zahl(stand.endlos)}` : 'So weit du kommst';
    $('mLevel').setAttribute('aria-pressed', !endlos); $('mEndlos').setAttribute('aria-pressed', endlos);
    $('ton').textContent = stand.ton ? 'Ton an' : 'Ton aus'; $('ton').setAttribute('aria-pressed', stand.ton);
  }
  function starte() {
    if (window.GamesKonto?.ruht) return;
    fahrt = new Fahrt(endlos ? { endlos: true, saat: Math.floor(Math.random() * 1e9) + 1 } : { level });
    farbwelt = endlos ? 0 : LEVEL[level].welt;
    welt.neu(fahrt); welt.welt(farbwelt);
    faerbe(RAEDER[stand.rad]);
    rest = danach = 0; hinweis = null;
    $('punkte').textContent = '0';
    $('fortschritt').hidden = endlos;
    $('ruf').className = '';
    zeige('fahrt');
    tippStufe = stand.offen < 2 && probiert < 3 && !stand.endlos ? 1 : 0;
    if (tippStufe) tipp('Halten, um Gas zu geben');
    $('bild').focus({ preventScroll: true });
  }
  function tipp(text) { $('tipp').hidden = !text; $('tipp').textContent = text; }
  // Kurz vor einem neuen Teil steht einmal da, was zu tun ist
  function zeigeHinweis(x) {
    if (hinweis) { if (x > hinweis.x + 34 || fahrt.tot) { hinweis = null; if (!tippStufe) tipp(''); } return; }
    if (tippStufe || fahrt.tot || fahrt.gewonnen) return;
    const a = fahrt.bau.abschnitte.find((e) => e.x > x - 5 && e.x < x + 18 && HINWEISE[e.name] && !stand.kennt.includes(e.name));
    if (a) { hinweis = a; stand.kennt.push(a.name); tipp(HINWEISE[a.name]); }
  }
  function ruf(text) {
    const r = $('ruf');
    r.textContent = text; r.className = '';
    void r.offsetWidth;
    r.className = 'da';
  }

  const GRUND = { dach: 'Auf dem Dach gelandet', kante: 'An der Kante zerschellt', tiefe: 'In die Tiefe gefallen', sperre: 'In ein rotes Hindernis gefahren' };
  function beende() {
    const f = fahrt, p = f.punkte + (endlos ? Math.floor(f.rad.x / 10) : 0);
    probiert++;
    stand.steine += f.steine;
    const alt = endlos ? stand.endlos : stand.best[level], neu = p > alt && (endlos || f.gewonnen);
    if (neu) { if (endlos) stand.endlos = p; else stand.best[level] = p; }
    if (f.gewonnen) stand.offen = Math.max(stand.offen, level + 1);
    speichere();
    $('grund').textContent = f.gewonnen ? `Level ${level + 1} geschafft` : GRUND[f.tot];
    $('ePunkte').textContent = zahl(p); $('eSalti').textContent = zahl(f.salti);
    $('eSteine').textContent = f.modus.level !== undefined ? `${f.steine}/${f.bau.steine.length}` : zahl(f.steine);
    const weit = Math.round(100 * f.rad.x / f.bau.ziel);
    $('rekord').textContent = neu ? (alt ? `Neuer Rekord, vorher ${zahl(alt)}` : 'Dein erster Rekord') : endlos || f.gewonnen ? `Dein Rekord: ${zahl(alt)}` : `Du hast ${Math.max(0, weit)} % der Strecke geschafft.`;
    const letztes = level === LEVEL.length - 1;
    $('naechstes').textContent = f.gewonnen ? (letztes ? 'Endlos fahren' : 'Nächstes Level') : 'Nochmal';
    $('nochmal2').hidden = !f.gewonnen;
    zeige('ende');
    $('naechstes').focus({ preventScroll: true });
  }

  function ereignisse() {
    for (const e of fahrt.ereignisse) {
      if (seite !== 'fahrt') continue;
      welt.ereignis(e);
      if (e.art === 'stein') ton.glocke(LEITER[fahrt.steine % 8] * 2, 0, .06, .4);
      if (e.art === 'scheibe') { ton.klirr(.32); ruf(`Durchs Glas +${e.plus}`); }
      if (e.art === 'bruch') ton.klirr(.16, .35);
      if (e.art === 'riss') ton.glocke(2600 + Math.random() * 900, 0, .03, .1);
      if (e.art === 'feder') { ton.glocke(196, 0, .16, .5); ton.glocke(392, .06, .1, .5); }
      if (e.art === 'bewegt' && e.bahn.art !== 'feder') ton.glocke(262, 0, .06, .35);
      if (e.art === 'schub') { ton.glocke(392, 0, .08, .4); ton.glocke(784, .07, .08, .4); }
      if (e.art === 'landung') {
        if (e.salti || e.perfekt) {
          const s = ['', 'Salto', 'Doppelsalto', 'Dreifachsalto'][e.salti] ?? `${e.salti} Saltos`;
          ruf(`${s && e.perfekt ? s + ', perfekt' : s || 'Perfekt'} +${e.plus}`);
          for (let i = 0; i <= e.salti + 1; i++) ton.glocke(LEITER[(i * 2 + e.serie) % 8], i * .07, .09, .8);
        } else if (e.luft > .4) ton.glocke(180, 0, .1, .15);
        if (tippStufe === 3) { tippStufe = 0; tipp(''); }
      }
      if (e.art === 'sturz') { danach = .9; ton.klirr(.5, .9); ton.glocke(90, 0, .25, .3); tipp(''); }
      if (e.art === 'ziel') { danach = 1.1; ton.klirr(.2); [0, 2, 4, 7].forEach((n, i) => ton.glocke(LEITER[n], i * .1, .12, 1.2)); tipp(''); }
    }
    fahrt.ereignisse.length = 0;
  }

  function bild(jetzt) {
    requestAnimationFrame(bild);
    const roh = (jetzt - vorher) / 1000;
    vorher = jetzt;
    if (document.hidden) return;
    const dt = Math.min(.05, Math.max(0, roh)), haelt = seite === 'halt';
    messe(roh);
    if (!haelt) {
      uhr += dt; rest += dt;
      const m = fahrt.rad;
      while (rest >= DT) {
        rest -= DT;
        if (fahrt.modus.schau) fahrt.schritt(m.v < 12);
        else if (fahrt.gewonnen) { m.v *= 1 - 2.2 * DT; fahrt.schritt(false); } else fahrt.schritt(gas);
      }
      ereignisse();
      if (seite === 'fahrt') {
        $('punkte').textContent = zahl(fahrt.punkte + (endlos ? Math.max(0, Math.floor(m.x / 10)) : 0));
        if (!endlos) $('fortschritt').firstChild.style.transform = `scaleX(${Math.min(1, Math.max(0, m.x / fahrt.bau.ziel))})`;
        else { const w = Math.floor(Math.max(0, m.x) / 700) % 4; if (w !== farbwelt) farbwelt = w; welt.welt(farbwelt, Math.min(.99, dt * .8)); }
        if (tippStufe === 1 && gas && m.v > 14) { tippStufe = 2; tipp(''); }
        if (tippStufe === 2 && !m.boden && m.luft > .15) { tippStufe = 3; tipp('In der Luft halten: Salto. Loslassen: gerade landen'); }
        zeigeHinweis(m.x);
        if (danach && (danach -= dt) <= 0) beende();
      }
    }
    ton.lauf(seite === 'fahrt' && !fahrt.tot, fahrt.rad.v, gas, !fahrt.rad.boden);
    welt.zeichne(haelt ? 0 : dt, uhr, seite === 'menue' || seite === 'garage' ? 'menue' : 'fahrt');
  }

  // ------------------------------------------------------------ Auflösung passt sich dem Gerät an

  const STUFEN = [2, 1.6, 1.25, 1];
  const MERKE = 'rider-3d.stufe';         // gilt nur für dieses Gerät
  let stufe = 0, langsam = 0, gemessen = 0;
  function groesse() { welt.groesse(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, STUFEN[stufe]), stufe > 1); }
  function messe(s) {
    if (s > .2) return;                // Tabwechsel
    gemessen++; if (s > 1 / 48) langsam++;
    if (gemessen < 90) return;
    if (langsam > 40 && stufe < STUFEN.length - 1) { do stufe++; while (stufe < STUFEN.length - 1 && STUFEN[stufe] >= devicePixelRatio); groesse(); try { localStorage.setItem(MERKE, stufe); } catch { /* privater Modus */ } }
    gemessen = langsam = 0;
  }
  try { stufe = Math.min(STUFEN.length - 1, ganz(localStorage.getItem(MERKE))); } catch { /* privater Modus */ }
  addEventListener('resize', groesse);

  // ------------------------------------------------------------ Eingabe

  const finger = new Set();
  $('bild').addEventListener('pointerdown', (e) => {
    if (e.button) return;
    ton.wecke();
    if (seite === 'fahrt') { finger.add(e.pointerId); gas = true; }
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { if (finger.delete(e.pointerId) && !finger.size) gas = false; });
  for (const n of ['contextmenu', 'selectstart']) document.addEventListener(n, (e) => e.preventDefault());
  $('bild').addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });   // keine Lupe auf dem iPhone
  const GAS = ['Space', 'ArrowUp', 'KeyW'];
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    ton.wecke();
    if (seite === 'fahrt' && GAS.includes(e.code)) { e.preventDefault(); gas = true; }
    if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP') && !$('levelwahl').open) {
      if (seite === 'fahrt') pausiere(); else if (seite === 'halt') zeige('fahrt'); else if (seite === 'garage') menue();
    }
    if (!e.repeat && e.code === 'KeyR' && (seite === 'fahrt' || seite === 'ende')) starte();
  });
  addEventListener('keyup', (e) => { if (GAS.includes(e.code)) gas = false; });
  function pausiere() { if (seite === 'fahrt' && !danach) { finger.clear(); zeige('halt'); $('weiter').focus({ preventScroll: true }); } }
  addEventListener('blur', () => { gas = false; finger.clear(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pausiere(); ton.lauf(false, 0, false, false); } });

  alle('button', (k) => k.addEventListener('click', ton.wecke));
  $('los').onclick = starte;
  $('pause').onclick = pausiere;
  $('weiter').onclick = () => { zeige('fahrt'); $('bild').focus({ preventScroll: true }); };
  alle('.nochmal', (k) => { k.onclick = starte; });
  alle('.heim', (k) => { k.onclick = () => { if (fahrt.gewonnen && level < LEVEL.length - 1) level++; menue(); }; });
  $('naechstes').onclick = () => {
    if (fahrt.gewonnen) { if (level < LEVEL.length - 1) level++; else endlos = true; }
    starte();
  };
  $('mLevel').onclick = () => { endlos = false; schreibeMenue(); };
  $('mEndlos').onclick = () => { endlos = true; schreibeMenue(); };
  $('ton').onclick = () => { stand.ton = !stand.ton; ton.wecke(); speichere(); schreibeMenue(); ton.glocke(784); };

  $('zuLevel').onclick = () => {
    $('liste').innerHTML = WELTEN.map((n, w) => `<h3>${n}</h3><div>${LEVEL.map((l, i) => (l.welt === w ? `<button type="button" data-i="${i}" ${i > stand.offen ? 'disabled' : ''}>${i + 1}<span>${i > stand.offen ? 'zu' : stand.best[i] ? zahl(stand.best[i]) : 'neu'}</span></button>` : '')).join('')}</div>`).join('');
    $('levelwahl').showModal();
    $('liste').querySelector(`[data-i="${level}"]`)?.focus();
  };
  $('liste').onclick = (e) => { const k = e.target.closest('button'); if (!k) return; level = +k.dataset.i; endlos = false; $('levelwahl').close(); starte(); };
  $('lzu').onclick = () => $('levelwahl').close();
  $('levelwahl').onclick = (e) => { if (e.target === $('levelwahl')) $('levelwahl').close(); };

  function garage() {
    zeige('garage');
    const r = RAEDER[probe], mein = stand.raeder.includes(probe), k = $('kaufen');
    alle('.steine', (e) => { e.textContent = zahl(stand.steine); });
    $('radName').textContent = r.name;
    $('raeder').innerHTML = RAEDER.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${i === probe}" aria-label="${x.name}${stand.raeder.includes(i) ? '' : ', ' + x.preis + ' Kristalle'}"><i style="--f:${x.prisma ? 'conic-gradient(#ff8fa3,#ffe08a,#8dffd9,#7fb4ff,#d59bff,#ff8fa3)' : x.farbe}"></i>${stand.raeder.includes(i) ? (i === stand.rad ? 'Aktiv' : 'Deins') : zahl(x.preis)}</button>`).join('');
    k.disabled = mein ? probe === stand.rad : stand.steine < r.preis;
    k.textContent = mein ? (probe === stand.rad ? 'Ausgewählt' : 'Auswählen') : stand.steine < r.preis ? `Dir fehlen ${zahl(r.preis - stand.steine)} Kristalle` : `Für ${zahl(r.preis)} Kristalle kaufen`;
  }
  $('zuGarage').onclick = garage;
  $('raeder').onclick = (e) => {
    const k = e.target.closest('button');
    if (!k) return;
    probe = +k.dataset.i;
    faerbe(RAEDER[probe]); ton.glocke(LEITER[probe], 0, .08, .5); garage();
    $('raeder').querySelector(`[data-i="${probe}"]`).focus({ preventScroll: true });
  };
  $('kaufen').onclick = () => {
    if (!stand.raeder.includes(probe)) { if (stand.steine < RAEDER[probe].preis) return; stand.steine -= RAEDER[probe].preis; stand.raeder.push(probe); }
    stand.rad = probe; speichere(); ton.glocke(1047); garage();
  };
  document.querySelector('.zurueck').onclick = () => { probe = stand.rad; faerbe(RAEDER[probe]); zeige('menue'); schreibeMenue(); };

  // ------------------------------------------------------------ Start

  $('bild').addEventListener('webglcontextlost', (e) => { e.preventDefault(); pausiere(); });
  groesse();
  menue();
  requestAnimationFrame((t) => { vorher = t; bild(t); });

  if (window.GamesKonto) {
    const knopf = $('konto');
    knopf.hidden = false;
    knopf.onclick = () => GamesKonto.oeffne();
    GamesKonto.spiel({
      id: 'rider-3d',
      schluessel: SCHLUESSEL,
      beschreibe: (s) => `${s.offen || 0} von ${LEVEL.length} Leveln`,
      lohnt: (s) => s.offen > 0 || s.endlos > 0 || s.steine > 0,
      beiAenderung: () => { const n = GamesKonto.angemeldet(); knopf.textContent = n || 'Anmelden'; knopf.title = n ? 'Konto: ' + n : ''; },
    });
  }

  // Für Tests und Bilder: ?test
  if (/[?&]test\b/.test(location.search)) globalThis.R3D = { stand, get fahrt() { return fahrt; }, get seite() { return seite; }, gas: (an) => { gas = an; }, level(i) { level = i; endlos = false; starte(); }, endlos() { endlos = true; starte(); }, setzeStufe(i) { stufe = i; groesse(); }, welt };
})();
