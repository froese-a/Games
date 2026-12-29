// Das Games-Konto: eine Anmeldung für alle Spiele, der Fortschritt liegt im Konto.
// Läuft auf der Games-Seite und in den Spielen, die diese Datei von hier laden (siehe README).
//
// Alle Spiele liegen unter derselben Adresse (froese-a.github.io) und benutzen dasselbe
// Firebase-Projekt wie Fast and Life. Deshalb gilt eine Anmeldung sofort überall.
// Spielstände:  fortschritt/<Nutzer-ID>/spiele/<Spiel>, Fast and Life: spielstaende/<Nutzer-ID>
// Zugriffsregeln: web/firebase/firestore.rules im Repository Fast-and-Life
//
// Ein Spiel speichert weiter wie immer in localStorage. GamesKonto.spiel(...) gleicht diesen
// Eintrag mit dem Konto ab und lädt die Seite neu, wenn ein anderer Stand gilt.
(() => {
  'use strict';
  const CFG = window.FIREBASE_CONFIG || {
    apiKey: 'AIzaSyBH7GMkcz8bYFOMSrjDHTbxRJyxnCPJrZk',
    authDomain: 'fast-and-life-474af.firebaseapp.com',
    projectId: 'fast-and-life-474af',
    appId: '1:335760326884:web:2b504f2845c9b2a2482cf1',
  };
  const TAKT = CFG.testTakt || 60000;  // ms zwischen zwei Uploads
  const FRIST = 10000;                 // ms, danach gilt das Netz als weg
  const KEEPALIVE_MAX = 60000;         // Browser senden beim Schließen höchstens 64 KB
  const BASIS = document.currentScript.src.replace(/[^/]*$/, '');
  const DOKUMENTE = `projects/${CFG.projectId}/databases/(default)/documents`;
  const SERVER = `${CFG.testFirestore || 'https://firestore.googleapis.com'}/v1/`;

  const lies = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const schreib = (k, v) => { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } };
  const weg = (k) => { try { localStorage.removeItem(k); } catch { /* privater Modus */ } };
  const liesJson = (k) => { try { return JSON.parse(lies(k)); } catch { return null; } };
  const zufall = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const warne = (e) => console.warn('Games-Konto:', e.code || e.message);

  let auth = null, nutzer = null, token = '', startet = null;
  let beschaeftigt = false;            // An- oder Abmelden läuft auf dieser Seite
  let spiel = null;                    // Angaben des Spiels, null auf der Games-Seite
  // start: noch unklar, gast, bereit, offline, zu: Regeln fehlen in Firebase, woanders: anderes Gerät spielt
  let zustand = 'start';
  let laeuft = null, zuletzt = 0;
  const sitzung = zufall(), geraet = lies('games_geraet') || zufall();
  schreib('games_geraet', geraet);

  const hoerer = [];
  const melde = () => { hoerer.forEach((f) => f()); zeigeStatus(); };
  const setzeZustand = (z) => { zustand = z; melde(); };

  // ------------------------------------------------------------ Firebase

  const mitFrist = (p, ms = FRIST) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('Zeit abgelaufen')), ms))]);

  const ladeSkript = (name) => new Promise((ok, nein) => {
    const s = document.createElement('script');
    s.src = `${BASIS}firebase/${name}`;
    s.onload = ok;
    s.onerror = () => nein(new Error('Skript fehlt: ' + name));
    document.head.append(s);
  });

  async function starteFirebase() {
    if (!window.firebase?.auth) { await ladeSkript('firebase-app-compat.js'); await ladeSkript('firebase-auth-compat.js'); }
    if (!firebase.apps.length) firebase.initializeApp(CFG);
    const a = firebase.auth();
    a.languageCode = 'de';
    if (CFG.testAuth) a.useEmulator(CFG.testAuth, { disableWarnings: true });
    await new Promise((ok) => {
      a.onAuthStateChanged((u) => {
        if (auth) return anderswo(u);
        auth = a; nutzer = u; ok();
      });
    });
  }

  // In einem anderen Tab an- oder abgemeldet
  function anderswo(u) {
    if (beschaeftigt || (u?.uid || '') === (nutzer?.uid || '')) return;
    if (spiel) return neuLaden();
    nutzer = u;
    pruefeSperre().then(() => { setzeZustand(u ? 'bereit' : 'gast'); meldeKonto(); });
  }

  function neuLaden() {
    GamesKonto.ruht = true;
    location.reload();
  }

  // Anfrage an Firestore. Wirft bei Fehlern, mit .status
  async function anfrage(pfad, inhalt, keepalive = false) {
    if (nutzer && (!keepalive || !token)) token = await mitFrist(nutzer.getIdToken());
    const r = await mitFrist(fetch(SERVER + DOKUMENTE + pfad, {
      method: inhalt ? 'POST' : 'GET', cache: 'no-store', keepalive,
      headers: { ...(nutzer && { Authorization: 'Bearer ' + token }), 'Content-Type': 'application/json' },
      body: inhalt && JSON.stringify(inhalt),
    }));
    if (r.ok) return r.json();
    throw Object.assign(new Error('Anfrage: ' + r.status), { status: r.status, text: await r.text().catch(() => '') });
  }

  // ------------------------------------------------------------ Spielstand im Konto

  const pfad = () => `/fortschritt/${nutzer.uid}/spiele/${spiel.id}`;

  // null, wenn es noch keinen gibt
  async function hole() {
    try {
      const d = await anfrage(pfad()), f = d.fields || {};
      return { text: f.text?.stringValue || '', stand: d.updateTime, geraet: f.geraet?.stringValue, sitzung: f.sitzung?.stringValue };
    } catch (e) {
      if (e.status !== 404) throw e;
      await pruefeGeloescht();
      return null;
    }
  }

  // Schreibt nur, wenn im Konto noch der bekannte Stand liegt. Sonst false.
  async function sende(text, stand, keepalive) {
    const feld = (s) => ({ stringValue: s });
    try {
      const r = await anfrage(':commit', { writes: [{
        update: { name: DOKUMENTE + pfad(), fields: { text: feld(text), info: feld(beschreibe(text)), geraet: feld(geraet), sitzung: feld(sitzung) } },
        currentDocument: stand ? { updateTime: stand } : { exists: false },
      }] }, keepalive);
      return r.writeResults[0].updateTime;
    } catch (e) {
      if (e.status === 409 || e.status === 404 || (e.status === 400 && e.text.includes('FAILED_PRECONDITION'))) return false;
      if (e.status === 403 && !keepalive) { await pruefeSperre(); await pruefeGeloescht(); }
      throw e;
    }
  }

  // Hat der Admin das Konto gelöscht? Dann abmelden. Den Zugang selbst kann nur der Spieler löschen.
  async function pruefeGeloescht() {
    try { await anfrage('/geloescht/' + nutzer.uid); } catch (e) {
      if (e.status === 404 || e.status === 403) return;
      throw e;
    }
    beschaeftigt = GamesKonto.ruht = true;
    if (merker.uid === nutzer.uid) { weg(spiel.schluessel); weg(MERKER()); }
    weg(KOPIE(nutzer.uid)); weg('games_angemeldet'); weg('fl_angemeldet');
    await mitFrist(nutzer.delete()).catch(warne);
    await auth.signOut();
    await frage('Dein Konto wurde gelöscht', 'Der Admin hat dieses Konto mit dem ganzen Fortschritt gelöscht. Wenn du magst, kannst du ein neues erstellen.', ['OK']);
    location.reload();
    await new Promise(() => {});
  }

  // ------------------------------------------------------------ Vom Admin gesperrt

  // Steht das Konto in gesperrt/<Nutzer-ID>? Ohne Netz gilt, was zuletzt bekannt war.
  // Abgemeldet, und solange Firebase noch lädt, zählt das Konto, das in diesem Browser zuletzt gesperrt
  // oder angemeldet war. Die Einträge teilt sich die Seite mit Fast and Life.
  const SPERRE = 'fl_gesperrt', ZULETZT = 'games_zuletzt';
  async function istGesperrt() {
    const uid = nutzer ? nutzer.uid
      : auth ? lies(SPERRE) || lies(ZULETZT) || merker.uid
        : lies(ZULETZT) || lies(SPERRE) || merker.uid;   // sonst träfe es kurz auch das nächste Konto
    if (!uid) return false;
    try {
      await anfrage('/gesperrt/' + uid);
      schreib(SPERRE, uid);
      return true;
    } catch (e) {
      if (e.status === 404 || e.status === 403) {    // nicht gesperrt oder alte Regeln
        if (lies(SPERRE) === uid) weg(SPERRE);
        return false;
      }
      warne(e);
      return lies(SPERRE) === uid;
    }
  }

  const merkeZuletzt = () => { if (nutzer) schreib(ZULETZT, nutzer.uid); if (haeltAn) melde(); };

  // Gesperrt: Die Seite lädt nie fertig (das Versprechen endet nicht), absichtlich ohne Hinweis auf den
  // Grund. Ein laufendes Spiel lädt vorher neu. Was noch nicht im Konto war, bleibt im Browser liegen.
  // Ist die Sperre wieder weg, geht es von allein weiter.
  let haeltAn = false;
  async function pruefeSperre() {
    if (!haeltAn) {
      if (!await istGesperrt()) return;
      if (haeltAn) return new Promise(() => {});   // eine andere Prüfung war schneller
      haeltAn = GamesKonto.ruht = true;
      if (spiel && zustand !== 'start') location.reload();
      else {
        const w = fenster('<h2>Einen Moment …</h2><p>Games wird geladen.</p>', 'Games wird geladen');
        w.querySelector('.grund').style.background = '#191a1f';
        // Tasten kämen sonst noch beim Spiel dahinter an
        for (const n of ['keydown', 'keyup', 'keypress']) addEventListener(n, (e) => e.stopImmediatePropagation(), true);
        document.activeElement?.blur?.();
        const frei = () => { if (!document.hidden) istGesperrt().then((ja) => { if (!ja) location.reload(); }); };
        setInterval(frei, TAKT);
        hoerer.push(frei);             // Firebase ist da: Vielleicht ist längst ein anderes Konto angemeldet
      }
    }
    await new Promise(() => {});
  }

  // Eine Sperre soll auch greifen, wenn die Seite schon offen ist, egal ob jemand spielt oder im Menü steht
  function wache() {
    const pruefe = () => { if (!beschaeftigt && !haeltAn && !document.hidden) pruefeSperre(); };
    setInterval(pruefe, CFG.testTakt || 30000);
    document.addEventListener('visibilitychange', pruefe);
  }

  // ------------------------------------------------------------ Admins

  // Name und letzter Besuch für die Spielerliste der Admins, höchstens einmal in der Stunde
  function meldeKonto() {
    if (!nutzer) return;
    const [wer, wann] = (lies('games_gemeldet') || '').split(' '), uid = nutzer.uid;
    if (wer === uid && Date.now() - wann < 3600000) return;
    const mail = nutzer.email || '', ende = adresse(''), anzeige = nutzer.displayName || '';
    const kurz = mail.endsWith(ende) ? mail.slice(0, -ende.length) : '';
    // Bei Google nur der Vorname, wie in Fast and Life
    const name = kurz ? (anzeige.toLowerCase() === kurz ? anzeige : kurz) : anzeige.split(' ')[0].slice(0, 40) || 'Ohne Namen';
    anfrage(':commit', { writes: [{
      update: { name: `${DOKUMENTE}/konten/${uid}`, fields: { name: { stringValue: name }, art: { stringValue: kurz ? 'name' : 'google' } } },
      updateTransforms: [{ fieldPath: 'zeit', setToServerValue: 'REQUEST_TIME' }],
    }] }).then(() => schreib('games_gemeldet', `${uid} ${Date.now()}`), warne);
  }

  // 'organisator', 'admin' oder ''. Das entscheiden die Firestore-Regeln, nicht diese Seite.
  async function rolle() {
    if (!nutzer) return '';
    const darf = (p) => anfrage(p).then(() => true, (e) => {
      if (e.status !== 403 && e.status !== 404) throw e;
      return e.status === 404;         // darf lesen, nur steht dort nichts
    });
    return await darf('/admin/organisator') ? 'organisator' : await darf('/admin/zugang') ? 'admin' : '';
  }

  // ------------------------------------------------------------ Abgleich mit localStorage

  // merker gehört zum Eintrag des Spiels: von welchem Konto er ist, welcher Stand im Konto zuletzt
  // bekannt war und ob hier etwas Neues liegt. Ohne uid ist es Fortschritt ohne Konto.
  let merker = {};
  const MERKER = () => 'games_merker_' + spiel.id;
  const KOPIE = (uid) => `games_kopie_${spiel.id}_${uid}`;
  const merke = () => schreib(MERKER(), JSON.stringify(merker));
  const lokal = () => lies(spiel.schluessel) || '';

  function beschreibe(text) {
    try { return spiel.beschreibe(JSON.parse(text)).slice(0, 80); } catch { return 'Spielstand'; }
  }
  function lohnt(text) {
    try { return !!text && spiel.lohnt(JSON.parse(text)); } catch { return false; }
  }

  // Der Eintrag gehört einem Konto, das gerade nicht angemeldet ist: beiseitelegen
  function legeBeiseite() {
    if (lokal()) schreib(KOPIE(merker.uid), JSON.stringify({ ...merker, text: lokal() }));
    merker = {};
    weg(MERKER());
    weg(spiel.schluessel);
  }

  // Anderen Stand einsetzen. Das Spiel liest ihn beim Neuladen.
  async function setzeEin(text) {
    GamesKonto.ruht = true;
    if (text) schreib(spiel.schluessel, text); else weg(spiel.schluessel);
    if (lokal() !== text) { GamesKonto.ruht = false; throw new Error('Browser speichert nichts'); }
    merke();
    location.reload();
    await new Promise(() => {});
  }

  async function gleicheAb(versuch = 1) {
    const uid = nutzer.uid;
    let c = await hole(), nimm = c ? 'konto' : '', gefragt = false;
    const waehle = async (titel, text, imKonto, hier, zusatz = '') => {
      gefragt = true;
      return await frage(titel, text, [`Aus dem Konto: ${beschreibe(imKonto)}`, `Von diesem Gerät: ${beschreibe(hier)}${zusatz}`]) === 1;
    };
    const fremd = !!merker.uid && merker.uid !== uid;
    const mein = merker.uid === uid ? { ...merker, text: null } : liesJson(KOPIE(uid));   // text null: der laufende Stand
    const hier = () => mein.text ?? lokal();

    if (mein && hier()) {
      // Leerlauf von ein paar Sekunden ist kein eigener Fortschritt
      const neu = mein.schmutzig && !(spiel.leerlauf && mein.bis - mein.seit < spiel.leerlauf);
      if (!c || c.stand === mein.stand || c.geraet === geraet) nimm = 'hier';
      else if (neu && hier() !== c.text && await waehle('Zwei verschiedene Spielstände',
        'Auf diesem Gerät liegt Fortschritt, der noch nicht im Konto ist. Inzwischen hast du auf einem anderen Gerät gespielt. Mit welchem geht es weiter? Der andere wird ersetzt.',
        c.text, hier())) nimm = 'hier';
    }
    if (!merker.uid && lokal()) {
      const da = nimm === 'hier' ? hier() : nimm === 'konto' ? c.text : '';
      if (!da || (lohnt(lokal()) && lokal() !== da && await waehle('Welchen Fortschritt behalten?',
        'In deinem Konto gibt es schon einen Spielstand. Der auf diesem Gerät ist ein anderer.', da, lokal(), ' (ersetzt den im Konto)'))) nimm = 'gast';
    }

    // Zuerst ins Konto schreiben: Ab dann hört ein anderes Gerät auf zu speichern
    const bleibt = nimm === 'gast' || (nimm === 'hier' && mein.text === null);
    let text = '', stand = null;
    for (;;) {
      text = bleibt ? lokal() : nimm === 'hier' ? mein.text : c?.text || '';
      if (!text) break;                // ein anderes Konto war hier, dieses hat noch nichts
      stand = await sende(text, c ? c.stand : null);
      if (stand !== false) break;
      if (++versuch > 5) throw new Error('Speichern: zu viele Änderungen');
      if (!gefragt) return gleicheAb(versuch);
      c = await hole();                // die Antwort gilt weiter, auch wenn das andere Gerät inzwischen gespeichert hat
    }
    if (fremd) legeBeiseite();
    const jetzt = Date.now();
    merker = { uid, stand, schmutzig: bleibt && lokal() !== text, seit: jetzt, bis: jetzt };
    // Erst wenn der Stand am richtigen Platz liegt, darf die beiseitegelegte Kopie weg
    if (!bleibt && (fremd || text !== lokal())) await setzeEin(text);
    merke();
    weg(KOPIE(uid));
    schreib('games_angemeldet', '1');
    if (stand) zuletzt = jetzt;
    setzeZustand('bereit');
  }

  // Wie gleicheAb, aber Fehler werden zum Zustand
  async function versucheAbgleich() {
    try { await gleicheAb(); } catch (e) {
      warne(e);
      if (zustand !== 'woanders') setzeZustand(e.status === 403 ? 'zu' : 'offline');
    }
  }

  function ladeHoch(keepalive) {
    if (zustand !== 'bereit' || GamesKonto.ruht || !lokal() || !merker.schmutzig) return Promise.resolve();
    if (laeuft && !keepalive) return laeuft;
    const dieser = (async () => {
      const text = lokal();
      let neu = await sende(text, merker.stand, keepalive);
      if (neu === false) {
        // Wir selbst (Antwort verpasst) oder ein anderes Gerät?
        const c = await hole();
        if (c && c.sitzung !== sitzung) return haengeAb();
        neu = await sende(text, c ? c.stand : null);
        if (neu === false) throw new Error('Speichern: zu viele Änderungen');
      }
      merker.stand = neu;
      if (lokal() === text) merker.schmutzig = false;
      zuletzt = Date.now();
      merke();
      melde();
    })();
    laeuft = dieser;
    const fertig = () => { if (laeuft === dieser) laeuft = null; };
    dieser.then(fertig, fertig);
    return dieser;
  }

  function haengeAb() {
    if (GamesKonto.ruht) return;
    GamesKonto.ruht = true;
    setzeZustand('woanders');
    frage('Du spielst gerade woanders', 'Dieses Spiel läuft mit deinem Konto auf einem anderen Gerät oder in einem anderen Tab. Hier wird deshalb nicht mehr gespeichert.', ['Hier weiterspielen'])
      .then(() => location.reload());
  }

  function beobachte() {
    setInterval(() => {
      if (beschaeftigt || GamesKonto.ruht || document.hidden) return;
      if (zustand !== 'offline') ladeHoch().catch(warne);
      else if (!auth) startet = bereiteVor(true);
      else if (nutzer) versucheAbgleich();
    }, TAKT);
    document.addEventListener('visibilitychange', () => {
      if (!nutzer || beschaeftigt || GamesKonto.ruht || zustand !== 'bereit') return;
      if (document.hidden) ladeHoch(new Blob([lokal()]).size < KEEPALIVE_MAX).catch(warne);
      else hole().then((c) => { if (c && c.sitzung !== sitzung) haengeAb(); }).catch(warne);
    });
  }

  async function bereiteVor(still) {
    // Bis klar ist, welcher Stand gilt, soll niemand auf dem falschen weiterspielen
    const warten = spiel && !still && (lies('games_angemeldet') || lies('fl_angemeldet')) ? fenster('<h2>Dein Fortschritt wird geladen</h2>', 'Dein Fortschritt wird geladen') : null;
    // Nicht auf Firebase warten: Neben einem 3D-Spiel oder bei langsamem Netz dauert das manchmal zu lange,
    // und dann ginge es ohne Prüfung weiter
    pruefeSperre();
    try {
      await mitFrist(starteFirebase());
      merkeZuletzt();
      await pruefeSperre();
      if (nutzer && spiel) await Promise.race([versucheAbgleich(), new Promise((ok) => hoerer.push(() => { if (zustand !== 'start') ok(); }))]);
      else {
        if (!nutzer) weg('games_angemeldet');
        if (spiel && merker.uid) {     // woanders abgemeldet
          GamesKonto.ruht = true;
          legeBeiseite();
          location.reload();
          await new Promise(() => {});
        }
        setzeZustand(nutzer ? 'bereit' : 'gast');
      }
    } catch (e) {
      warne(e);
      setzeZustand('offline');
    }
    warten?.host.remove();
    meldeKonto();
  }

  // ------------------------------------------------------------ Anmelden und Abmelden

  // Firebase kennt nur E-Mail und Passwort. Aus dem Benutzernamen wird deshalb eine Adresse unter der
  // Domain des Projekts, genauso wie in Fast and Life. Post kommt dort nie an.
  const adresse = (name) => `${name.toLowerCase()}@${CFG.projectId}.firebaseapp.com`;
  const NAME = /^[A-Za-z0-9_-]{3,16}$/;

  function kontoName() {
    const mail = nutzer.email || '', ende = adresse('');
    return mail.endsWith(ende) ? nutzer.displayName || mail.slice(0, -ende.length) : mail || nutzer.displayName || 'Konto';
  }

  async function mitPasswort(name, passwort, neu) {
    if (!neu) return mitFrist(auth.signInWithEmailAndPassword(adresse(name), passwort));
    const e = await mitFrist(auth.createUserWithEmailAndPassword(adresse(name), passwort));
    await mitFrist(e.user.updateProfile({ displayName: name })).catch(warne);   // nur für Großbuchstaben
    return e;
  }

  async function anmelden(zugang) {
    beschaeftigt = true;
    try {
      nutzer = (await zugang()).user;
      merkeZuletzt();
      await pruefeSperre();
      if (spiel) await versucheAbgleich(); else setzeZustand('bereit');
      meldeKonto();
    } finally { beschaeftigt = false; }
  }

  async function abmelden() {
    beschaeftigt = true;
    try {
      if (spiel && zustand === 'bereit') { if (laeuft) await laeuft; await ladeHoch(); }
      await auth.signOut();
      weg('games_angemeldet'); weg('fl_angemeldet'); weg('fl_admin');
      nutzer = null;
      if (spiel) {
        GamesKonto.ruht = true;
        if (merker.uid) legeBeiseite();
        location.reload();
      } else setzeZustand('gast');
    } finally { beschaeftigt = false; }
  }

  // ------------------------------------------------------------ Fenster

  const STIL = `:host{all:initial}*{box-sizing:border-box}[hidden]{display:none!important}
    .grund{position:fixed;inset:0;z-index:2147483000;display:flex;overflow:auto;padding:16px;background:rgba(14,15,19,.66);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font:400 17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#191a1f;-webkit-text-size-adjust:100%}
    .fenster{margin:auto;width:100%;max-width:460px;padding:24px;background:#fff;border-radius:26px;box-shadow:0 40px 80px -20px rgba(0,0,0,.7);animation:auf .4s cubic-bezier(.2,.8,.2,1);user-select:text;-webkit-user-select:text}
    h2{margin:0 0 10px;font-size:26px;font-weight:800;line-height:1.15;letter-spacing:-.01em}p{margin:0 0 16px}
    button,input{font:inherit;color:inherit}button{cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}button:disabled{opacity:.55;cursor:default}
    :focus-visible{outline:3px solid #191a1f;outline-offset:3px}
    .knopf{min-height:50px;padding:8px 20px;font-weight:600;background:#fff;border:1.5px solid #c3c7d1;border-radius:25px}.knopf:hover{background:#f0f1f5}
    .haupt{background:#191a1f;border-color:#191a1f;color:#fff}.haupt:hover{background:#3a3d48}
    .wahl .knopf{display:block;width:100%;margin-top:10px;text-align:left}
    form p{margin:20px 0 10px}label{display:block;margin-bottom:12px;font-weight:600}
    input[type=text],input[type=password]{display:block;width:100%;height:50px;margin-top:4px;padding:0 14px;font-weight:400;background:#fff;border:1.5px solid #868c9b;border-radius:14px}
    .haken{display:flex;gap:10px;align-items:center;min-height:44px;font-weight:400;margin:0}.haken input{width:22px;height:22px;margin:0;accent-color:#191a1f}
    .reihe{display:flex;flex-wrap:wrap;gap:10px}.fehler{margin-top:14px;color:#b01c2d;font-weight:600}.fehler:empty{display:none}
    .google{display:flex;width:100%;justify-content:center;align-items:center;gap:12px;font-weight:600}.google svg{width:22px;height:22px}
    .ende{display:flex;gap:10px;justify-content:flex-end;margin-top:20px;padding-top:16px;border-top:2px solid #e3e5ee}.raus{margin-right:auto}
    @keyframes auf{from{opacity:0;transform:translateY(24px) scale(.97)}}@media(prefers-reduced-motion:reduce){.fenster{animation:none}}`;

  const G = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  function fenster(html, titel) {
    const halter = document.createElement('div'), wurzel = halter.attachShadow({ mode: 'open' });
    wurzel.innerHTML = `<style>${STIL}</style><div class="grund"><div class="fenster" role="dialog" aria-modal="true" aria-label="${titel}">${html}</div></div>`;
    // Tasten und Berührungen gehören dem Fenster, nicht dem Spiel dahinter
    for (const n of ['keydown', 'keyup', 'keypress', 'pointerdown', 'pointerup', 'click', 'touchstart', 'contextmenu']) halter.addEventListener(n, (e) => e.stopPropagation());
    document.body.append(halter);
    return wurzel;
  }

  // Auswahl mit Knöpfen, liefert die Nummer
  function frage(titel, text, knoepfe) {
    return new Promise((ok) => {
      const w = fenster('<h2></h2><p></p><div class="wahl"></div>', titel);
      w.querySelector('h2').textContent = titel;
      w.querySelector('p').textContent = text;
      knoepfe.forEach((k, i) => {
        const b = document.createElement('button');
        b.className = 'knopf'; b.textContent = k;
        b.onclick = () => { w.host.remove(); ok(i); };
        w.querySelector('.wahl').append(b);
      });
      w.querySelector('.wahl button').focus();
    });
  }

  let offen = null;                    // Wurzel des offenen Konto-Fensters

  function zeigeStatus() {
    if (!offen) return;
    const $ = (s) => offen.querySelector(s), drin = !!nutzer;
    $('h2').textContent = drin ? 'Dein Games-Konto' : 'Bei Games anmelden';
    $('.status').textContent = !drin
      ? 'Ein Konto für alle Spiele. Dein Fortschritt liegt dann im Konto und du kannst auf jedem Gerät weiterspielen. Konten aus Fast and Life gelten auch hier.'
      : `Angemeldet als ${kontoName()}. ` + (!spiel ? 'Du bist damit in allen Spielen angemeldet.'
        : zustand === 'bereit' ? (!zuletzt ? 'Dein Fortschritt wird gerade hochgeladen.' : `Dein Fortschritt liegt im Konto, zuletzt gespeichert um ${new Date(zuletzt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr.`)
          : zustand === 'zu' ? 'Das Speichern im Konto ist noch nicht freigeschaltet. Dein Fortschritt liegt weiter in diesem Browser.'
            : zustand === 'offline' ? 'Dein Konto ist gerade nicht erreichbar. Dein Fortschritt liegt solange in diesem Browser.'
              : 'Dein Fortschritt wird geladen.');
    $('.rein').hidden = drin;
    $('.raus').hidden = !drin;
  }

  const FEHLER = {
    'auth/email-already-in-use': 'Diesen Benutzernamen gibt es schon. Nimm einen anderen, oder tippe auf „Anmelden“, wenn es dein Konto ist.',
    'auth/user-disabled': 'Dieses Konto ist gesperrt.',
    'auth/weak-password': 'Dieses Passwort ist zu einfach. Nimm ein längeres.',
    'auth/password-does-not-meet-requirements': 'Dieses Passwort ist zu einfach. Nimm ein längeres.',
    'auth/too-many-requests': 'Zu viele Versuche. Warte ein paar Minuten und versuch es dann noch mal.',
    'auth/popup-blocked': 'Der Browser hat das Google-Fenster blockiert. Erlaube Pop-ups für diese Seite und versuch es noch mal.',
    'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '',
  };
  for (const c of ['invalid-credential', 'invalid-login-credentials', 'wrong-password', 'user-not-found']) FEHLER['auth/' + c] = 'Benutzername oder Passwort ist falsch.';

  function oeffne() {
    if (offen || GamesKonto.ruht) return;
    const vorher = document.activeElement;
    const w = offen = fenster(`<h2></h2><p class="status" role="status"></p>
      <div class="rein"><button class="knopf google" type="button">${G}<span>Mit Google anmelden</span></button>
      <form><p>Oder mit Benutzername und Passwort:</p>
      <label>Benutzername<input class="benutzer" type="text" name="username" maxlength="16" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <label>Passwort<input class="passwort" type="password" name="password" autocomplete="current-password"></label>
      <label class="haken"><input type="checkbox">Passwort zeigen</label>
      <div class="reihe"><button class="knopf haupt" type="submit">Anmelden</button><button class="knopf neu" type="button">Neues Konto erstellen</button></div></form></div>
      <p class="fehler" role="alert"></p>
      <div class="ende"><button class="knopf raus" type="button">Abmelden</button><button class="knopf zu" type="button">Schließen</button></div>`, 'Games-Konto');
    const $ = (s) => w.querySelector(s), name = $('.benutzer'), passwort = $('.passwort'), fehler = $('.fehler');
    const zu = () => { if (offen !== w) return; offen = null; w.host.remove(); vorher?.focus?.({ preventScroll: true }); };

    async function tu(arbeit, sonst) {
      const knoepfe = w.querySelectorAll('button:not(.zu)');
      fehler.textContent = '';
      knoepfe.forEach((b) => { b.disabled = true; });
      try {
        await mitFrist(startet);
        if (!auth) { startet = bereiteVor(); await startet; }     // beim Laden der Seite war kein Netz da
        if (!auth) throw new Error('Firebase nicht erreichbar');
        await arbeit();
        passwort.value = '';
        melde();
      } catch (e) {
        warne(e);
        fehler.textContent = FEHLER[e.code] ?? sonst;
      }
      knoepfe.forEach((b) => { b.disabled = false; });
    }
    const KEIN_NETZ = 'Das hat nicht geklappt. Dein Fortschritt auf diesem Gerät ist unverändert. Prüf die Verbindung und versuch es noch mal.';

    function pruefe(neu) {
      fehler.textContent = !NAME.test(name.value.trim()) ? 'Der Benutzername braucht 3 bis 16 Zeichen: Buchstaben ohne Umlaute, Zahlen, - und _, keine Leerzeichen.'
        : !passwort.value ? 'Gib ein Passwort ein.' : neu && passwort.value.length < 6 ? 'Das Passwort braucht mindestens 6 Zeichen.' : '';
      return !fehler.textContent;
    }
    $('.google').onclick = () => tu(() => anmelden(() => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())), KEIN_NETZ);
    $('form').onsubmit = (e) => { e.preventDefault(); if (pruefe(false)) tu(() => anmelden(() => mitPasswort(name.value.trim(), passwort.value, false)), KEIN_NETZ); };
    $('.neu').onclick = async () => {
      if (!pruefe(true)) return;
      // Es gibt kein "Passwort vergessen", deshalb vorher einmal darauf hinweisen
      if (await frage('Passwort gemerkt?', 'Vergisst du dein Passwort, kommst du nicht mehr an deinen Fortschritt. Schreib es dir auf oder speichere es auf deinem Gerät.', ['Konto erstellen', 'Zurück'])) return;
      tu(() => anmelden(() => mitPasswort(name.value.trim(), passwort.value, true)), KEIN_NETZ);
    };
    $('.haken input').onchange = (e) => { passwort.type = e.target.checked ? 'text' : 'password'; };
    $('.raus').onclick = () => tu(abmelden, 'Dein letzter Fortschritt ist noch nicht im Konto. Prüf die Verbindung und melde dich dann ab.');
    $('.zu').onclick = zu;
    w.addEventListener('keydown', (e) => { if (e.key === 'Escape') zu(); });
    zeigeStatus();
    $('.zu').focus({ preventScroll: true });
  }

  // ------------------------------------------------------------ Schnittstelle

  const GamesKonto = window.GamesKonto = {
    /// true: Das Spiel darf nicht mehr speichern, die Seite lädt gleich neu oder ein anderes Gerät spielt
    ruht: false,

    /// Games-Seite: f läuft bei jeder Änderung
    seite(f) {
      hoerer.push(f);
      if (!startet) wache();
      return (startet ||= bereiteVor());
    },

    /// Für den Admin-Bereich (admin.html)
    rolle,
    admin: { anfrage, frage, uid: () => nutzer?.uid, dokumente: DOKUMENTE, projekt: CFG.projectId },

    /// Spiel anbinden:
    ///   id          wie in spiele.js
    ///   schluessel  Eintrag in localStorage, in dem der Spielstand als JSON liegt
    ///   beschreibe  (stand) => kurzer Text, z. B. "1.200 Münzen"
    ///   lohnt       (stand) => ist das mehr als ein frisch gestartetes Spiel?
    ///   leerlauf    ms: So kurzer Fortschritt zählt bei zwei Ständen nicht, für Spiele, die von allein weiterlaufen
    ///   beiAenderung  läuft, wenn sich an der Anmeldung etwas ändert
    spiel(angaben) {
      if (spiel) return;
      spiel = angaben;
      merker = liesJson(MERKER()) || {};
      if (spiel.beiAenderung) hoerer.push(spiel.beiAenderung);
      beobachte();
      wache();
      startet = bereiteVor();
    },

    /// Nach jedem Schreiben in localStorage aufrufen
    gespeichert() {
      if (!spiel || !merker.uid || (nutzer && merker.uid !== nutzer.uid) || (zustand !== 'bereit' && zustand !== 'offline')) return;
      merker.bis = Date.now();
      if (!merker.schmutzig) { merker.schmutzig = true; merker.seit = merker.bis; }
      merke();
    },

    angemeldet: () => (nutzer ? nutzer.displayName || kontoName() : ''),
    oeffne,

    /// Was im Konto liegt: { 'farm-tycoon': '1.200 Münzen', ... }
    async fortschritt() {
      if (!nutzer) return {};
      const still = (p) => p.catch((e) => { if (e.status !== 404) warne(e); return {}; });
      const [andere, fal] = await Promise.all([
        still(anfrage(`/fortschritt/${nutzer.uid}/spiele?mask.fieldPaths=info`)),
        still(anfrage(`/spielstaende/${nutzer.uid}?mask.fieldPaths=text`)),
      ]);
      const alle = {};
      for (const d of andere.documents || []) alle[d.name.split('/').pop()] = d.fields?.info?.stringValue || '';
      const geld = fal.fields?.text?.stringValue?.match(/^money=(-?\d+)/m);
      if (geld) alle['fast-and-life'] = `${(+geld[1]).toLocaleString('de-DE')} $`;
      return alle;
    },
  };
})();
