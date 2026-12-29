// Prüft das Games-Konto in allen Spielen mit nachgestellten Konten (Firebase-Emulator, kein echtes Konto).
// Die Repositories farm-tycoon, hillclimb-racing, fast-and-life und rider müssen neben diesem liegen.
// 1. firebase emulators:start --project demo-games   (Auth auf 9099, Firestore auf 8080)
// 2. node test/konto.test.js [ordner für bilder]   (braucht Playwright mit Chromium)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OBEN = path.join(__dirname, '..', '..'), BILDER = process.argv[2], P = 'demo-games', PORT = 8013;
const ORDNER = { Games: path.join(__dirname, '..'), 'Farm-tycoon': path.join(OBEN, 'farm-tycoon'), 'Hillclimb-Racing': path.join(OBEN, 'hillclimb-racing'), 'Fast-and-Life': path.join(OBEN, 'fast-and-life', 'web'), Rider: path.join(OBEN, 'rider') };
const CFG = { apiKey: 'fake', authDomain: P + '.firebaseapp.com', projectId: P, testAuth: 'http://127.0.0.1:9099', testFirestore: 'http://127.0.0.1:8080', testTakt: 1000 };
const FS = `http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents/`;
const B = `http://127.0.0.1:${PORT}/`, FARM = 'farm-tycoon-v1', RIDGE = 'kraxelkiste.v1', NEON = 'rider2.stand';
const MINI = '<!DOCTYPE html><meta charset=utf-8><canvas id=canvas></canvas><script src="konto.js"></script><script>window.gestartet=false;Konto.starten({startGame:async()=>{window.gestartet=true}},{});</script>';
const ART = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let rot = 0;
const ok = (c, m) => { console.log((c ? 'ok      ' : 'FEHLER  ') + m); if (!c) rot++; };

const server = http.createServer((q, a) => {
  const [, seite, ...rest] = decodeURI(q.url.split('?')[0]).split('/'), datei = rest.join('/') || 'index.html';
  a.setHeader('Content-Type', ART[path.extname(datei)] || 'text/plain');
  if (datei === 'mini.html') return a.end(MINI);
  if (datei === 'firebase-config.js') return a.end('');
  if (!ORDNER[seite]) { a.statusCode = 404; return a.end(); }
  fs.readFile(path.join(ORDNER[seite], path.normalize('/' + datei)), (e, d) => { if (e) a.statusCode = 404; a.end(d); });
}).listen(PORT, '127.0.0.1');

const setzeRegeln = async (text) => {
  const r = await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: text }] } }) });
  if (!r.ok) throw new Error('Regeln: ' + await r.text());
};
const imKonto = async (pfad) => { const r = await fetch(FS + pfad, { headers: { Authorization: 'Bearer owner' } }); return r.ok ? (await r.json()).fields : null; };
const bis = async (f, ms = 9000) => { for (const ende = Date.now() + ms; Date.now() < ende;) { const w = await f().catch(() => null); if (w) return w; await new Promise((r) => setTimeout(r, 100)); } return null; };

let b;
(async () => {
  const regeln = fs.readFileSync(path.join(ORDNER['Fast-and-Life'], 'firebase', 'firestore.rules'), 'utf8');
  await setzeRegeln(regeln);
  b = await chromium.launch();
  const z = String(Date.now()).slice(-7);
  const geraet = async (opt = { viewport: { width: 480, height: 320 } }) => {  // klein, weil 3D ohne Grafikkarte sonst sehr langsam ist
    const c = await b.newContext(opt);
    c.setDefaultTimeout(30000);  // 3D ohne Grafikkarte braucht nach dem Anmelden bis zu 16 Sekunden
    // 5 Bilder pro Sekunde: Mehrere 3D-Spiele gleichzeitig sind ohne Grafikkarte sonst zu langsam
    await c.addInitScript((cfg) => { window.FIREBASE_CONFIG = cfg; window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 200); }, CFG);
    return c;
  };
  const seite = async (c, wo) => {
    const p = await c.newPage();
    p.on('pageerror', (e) => ok(false, 'Seitenfehler: ' + e.message));
    if (process.env.V) p.on('console', (m) => console.log('   >', m.text()));
    await p.goto(B + wo);
    return p;
  };
  const rein = async (p, name, neu) => {
    await p.locator('.benutzer').fill(name); await p.locator('.passwort').fill('geheim1');
    await p.locator(neu ? '.neu' : '.haupt[type=submit]').click();
    if (neu) await p.getByRole('button', { name: 'Konto erstellen', exact: true }).click();
  };
  const drin = (p) => p.waitForFunction(() => window.GamesKonto?.angemeldet());
  // Spielstand so setzen, wie das Spiel ihn schreibt, aber ohne dass es ihn beim Verlassen überschreibt
  const setze = async (p, k, tu) => {
    const alt = await p.evaluate((k) => { GamesKonto.ruht = true; return localStorage.getItem(k); }, k), s = JSON.parse(alt);
    tu(s);
    await p.evaluate(([k, t]) => localStorage.setItem(k, t), [k, JSON.stringify(s)]);
    await p.reload();
  };
  const farmGeld = (p) => p.waitForFunction(() => window.game).then(() => p.evaluate(() => game.sim.s.money));
  const ridgeGeld = (p) => p.evaluate(() => KK.Stand.d.konto);
  const neonStand = (p) => p.waitForFunction(() => window.__rider).then(() => p.evaluate(() => [__rider.garage.gems, __rider.garage.bike, document.querySelector('#mLevel b').textContent].join(' ')));
  const NEONPFAD = (u) => `fortschritt/${u}/spiele/neon-stunt`;
  const FARMPFAD = (u) => `fortschritt/${u}/spiele/farm-tycoon`;
  const uidVon = (p) => p.evaluate(() => firebase.auth().currentUser.uid);

  // ---- Ein Gerät mit Fortschritt ohne Konto, Anmeldung auf der Games-Seite
  const A = await geraet({ viewport: { width: 1100, height: 760 } }), name = 'Hof_' + z;
  let farm = await seite(A, 'Farm-tycoon/');
  await farm.waitForFunction(() => window.game && localStorage.getItem('farm-tycoon-v1'));
  await setze(farm, FARM, (s) => { s.money = 1234; s.stats.earned = 1300; });
  ok(await farmGeld(farm) === 1234, 'Farm Tycoon spielt ohne Konto wie bisher');
  await farm.close();
  let ridge = await seite(A, 'Hillclimb-Racing/');
  await ridge.evaluate(() => KK.Stand.sichern());
  await setze(ridge, RIDGE, (s) => { s.konto = 777; s.gesamt = 900; });
  ok(await ridgeGeld(ridge) === 777, 'Ridge Rascals spielt ohne Konto wie bisher');
  await ridge.close();
  // Neon Stunt hatte früher für jeden Wert einen eigenen Eintrag
  let neon = await seite(A, 'Rider/');
  await neon.evaluate(() => { GamesKonto.ruht = true; localStorage.removeItem('rider2.stand'); Object.entries({ levels: { 0: 100, 1: 40 }, best: 55, hints: 3, garage: { gems: 120, bikes: [0, 1], trails: [0], bike: 1, trail: 0 }, sel: { mode: 'level', i: 1 }, opts: { sound: false } }).forEach(([k, v]) => { localStorage['rider2.' + k] = JSON.stringify(v); }); });
  await neon.reload();
  ok(await neonStand(neon) === '120 1 Level 2' && await neon.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('rider2.')).sort().join()) === 'rider2.opts,rider2.stand', 'Neon Stunt übernimmt den bisherigen Fortschritt');
  await neon.close();

  const games = await seite(A, 'Games/');
  await games.locator('#konto').click();
  await rein(games, 'x y', false); ok(await games.getByText('3 bis 16 Zeichen').isVisible(), 'ungültiger Name wird erklärt');
  await rein(games, name, false); await games.getByText('ist falsch').waitFor(); ok(true, 'unbekanntes Konto wird abgelehnt');
  if (BILDER) await games.screenshot({ path: BILDER + '/anmelden.png' });
  await rein(games, name, true); await drin(games);
  ok((await games.locator('#konto').textContent()) === 'Konto: ' + name, 'Anmelden auf der Games-Seite');
  const uid = await uidVon(games);
  await games.locator('.zu').click();

  farm = await seite(A, 'Farm-tycoon/'); await drin(farm);
  ok((await bis(() => imKonto(FARMPFAD(uid))))?.info.stringValue === '1.234 Münzen', 'Farm Tycoon ist schon angemeldet und legt den Fortschritt ins Konto');
  ok(await farmGeld(farm) === 1234, 'der Hof bleibt dabei erhalten');
  ridge = await seite(A, 'Hillclimb-Racing/'); await drin(ridge);
  ok((await bis(() => imKonto(`fortschritt/${uid}/spiele/ridge-rascals`)))?.info.stringValue === '777 Taler und 1 Fahrzeug', 'Ridge Rascals auch');
  neon = await seite(A, 'Rider/'); await drin(neon);
  ok((await bis(() => imKonto(NEONPFAD(uid))))?.info.stringValue === '1 Level geschafft, 120 Diamanten', 'Neon Stunt auch');
  ok(await neon.locator('#konto').textContent() === name, 'und zeigt den Namen');
  const fal = await seite(A, 'Fast-and-Life/mini.html'); await fal.waitForFunction('window.gestartet');
  ok(await fal.evaluate(() => Konto.angemeldet()) === name, 'Fast and Life ist auch angemeldet');
  await fal.evaluate(() => { Konto.speichern('[player]\n\nmoney=45000\nowned=["pico"]\nraces_won=0\n'); return Konto.zurKartenwahl(''); });
  await bis(async () => (await imKonto('spielstaende/' + uid)).text.stringValue.includes('45000'));
  await games.reload();
  ok(await games.locator('.stand').nth(3).waitFor().then(() => true, () => false) && (await games.locator('.stand').allTextContents()).join('|') === 'In deinem Konto: 45.000 $|In deinem Konto: 777 Taler und 1 Fahrzeug|In deinem Konto: 1.234 Münzen|In deinem Konto: 1 Level geschafft, 120 Diamanten', 'die Games-Seite zeigt den Fortschritt aller vier Spiele');
  if (BILDER) await games.screenshot({ path: BILDER + '/games.png', fullPage: true });

  // ---- Zweites Gerät, Anmeldung im Spiel
  const C = await geraet();
  let farmC = await seite(C, 'Farm-tycoon/'); await farmC.waitForFunction(() => window.game);
  await farmC.locator('#konto').click(); await rein(farmC, name, false);
  await farmC.waitForFunction(() => window.game?.sim.s.money === 1234 && GamesKonto.angemeldet());
  ok(true, 'zweites Gerät: Anmelden in Farm Tycoon bringt den Hof aus dem Konto');
  const ridgeC = await seite(C, 'Hillclimb-Racing/');
  await ridgeC.waitForFunction(() => window.KK?.Stand?.d.konto === 777); ok(true, 'und Ridge Rascals ist dort ohne neue Anmeldung dabei');
  const neonC = await seite(C, 'Rider/');
  await neonC.waitForFunction(() => window.__rider?.garage.gems === 120 && GamesKonto.angemeldet());
  ok(await neonStand(neonC) === '120 1 Level 2', 'Neon Stunt bringt Diamanten, Bike und Level aus dem Konto mit');
  await neon.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));  // ohne Bildschirm meldet der Browser den Wechsel nicht
  await neon.getByText('Du spielst gerade woanders').waitFor(); ok(true, 'Neon Stunt hört auf dem ersten Gerät auf zu speichern');
  await neonC.bringToFront();
  await neonC.locator('#home .garage').click(); await neonC.locator('#shop button').nth(0).click(); await neonC.locator('#buy').click();
  ok(await bis(async () => JSON.parse((await imKonto(NEONPFAD(uid))).text.stringValue).garage.bike === 0), 'ein Wechsel in der Garage kommt ins Konto');
  await neonC.locator('#dGarage .close').click();
  await neonC.locator('.settings').click(); await neonC.locator('#wipe').click(); await neonC.locator('#wipe').click();
  ok(await bis(async () => (await imKonto(NEONPFAD(uid))).info.stringValue === '0 Level geschafft, 0 Diamanten'), 'Spielstand zurücksetzen gilt auch im Konto');
  await setze(neonC, NEON, (s) => { s.garage.gems = 70; }); await drin(neonC);
  await neonC.locator('#play').click(); await neonC.waitForTimeout(300);
  await farm.bringToFront();
  await farm.getByText('Du spielst gerade woanders').waitFor(); ok(true, 'erstes Gerät hört auf zu speichern und sagt Bescheid');
  await farmC.evaluate(() => { game.sim.s.money = 5000; });
  await bis(async () => (await imKonto(FARMPFAD(uid))).info.stringValue === '5.000 Münzen');
  await farm.getByRole('button', { name: 'Hier weiterspielen' }).click();
  await farm.waitForFunction(() => window.game?.sim.s.money === 5000 && GamesKonto.angemeldet()); ok(true, 'nach „Hier weiterspielen“ gilt der neue Stand');

  // ---- Ohne Netz gespielt, inzwischen woanders weiter: nachfragen
  const zu = (r) => r.abort();
  await C.route('**/documents**', zu);
  await setze(farmC, FARM, (s) => { s.money = 8000; });
  await farmC.waitForFunction(() => window.game?.sim.s.money === 8000);
  await farmC.evaluate(() => { const m = JSON.parse(localStorage['games_merker_farm-tycoon']); m.schmutzig = true; m.seit = Date.now() - 1e6; m.bis = Date.now(); GamesKonto.ruht = true; localStorage['games_merker_farm-tycoon'] = JSON.stringify(m); });
  await farm.evaluate(() => { game.sim.s.money = 6000; });
  await bis(async () => (await imKonto(FARMPFAD(uid))).info.stringValue === '6.000 Münzen');
  await C.unroute('**/documents**', zu); await farmC.reload();
  await farmC.getByText('Zwei verschiedene Spielstände').waitFor();
  const wahl = await farmC.locator('.wahl').innerText();
  ok(wahl.includes('6.000 Münzen') && wahl.includes('8.000 Münzen'), 'zwei Stände: fragt nach');
  await farmC.locator('.wahl button').nth(1).click();
  ok(await bis(async () => (await imKonto(FARMPFAD(uid))).info.stringValue === '8.000 Münzen'), 'der gewählte Stand kommt ins Konto');

  await A.close();

  // ---- Schließen direkt nach dem Speichern
  await farmC.evaluate(() => { game.sim.s.money = 8111; }); await farmC.close({ runBeforeUnload: false });
  farmC = await seite(C, 'Farm-tycoon/'); await drin(farmC);
  ok(await farmGeld(farmC) === 8111, 'Schließen verliert nichts');

  // ---- Neu anfangen gilt auch im Konto
  await farmC.evaluate(() => { game.ui.act('reset'); game.ui.act('reset'); });
  ok(await bis(async () => (await imKonto(FARMPFAD(uid))).info.stringValue === '0 Münzen'), 'Neu anfangen setzt auch den Hof im Konto zurück');
  await farmC.waitForFunction(() => window.game && GamesKonto.angemeldet());
  await farmC.evaluate(() => { game.sim.s.money = 300; game.sim.s.stats.earned = 300; });
  await bis(async () => (await imKonto(FARMPFAD(uid))).info.stringValue === '300 Münzen');

  // ---- Abmelden auf der Games-Seite gilt überall, der nächste Spieler sieht nichts davon
  const gamesC = await seite(C, 'Games/'); await drin(gamesC);
  await gamesC.locator('#konto').click(); await gamesC.locator('.raus').click();
  await gamesC.waitForFunction(() => !GamesKonto.angemeldet());
  ok(await gamesC.locator('.stand').count() === 0, 'Abmelden auf der Games-Seite');
  await farmC.waitForFunction(() => window.game?.sim.s.money === 0 && !GamesKonto.angemeldet()); ok(true, 'der offene Hof ist danach leer');
  await neonC.waitForFunction(() => window.__rider?.garage.gems === 0 && !GamesKonto.angemeldet());
  ok(await neonC.locator('#konto').textContent() === 'Anmelden', 'Neon Stunt auch');
  await farmC.evaluate(() => { game.sim.s.money = 50; game.sim.s.stats.earned = 50; });
  await farmC.waitForFunction(() => JSON.parse(localStorage['farm-tycoon-v1']).money === 50);
  if (await gamesC.locator('.zu').count() === 0) await gamesC.locator('#konto').click();
  await rein(gamesC, name, false); await drin(gamesC);
  await farmC.getByText('Welchen Fortschritt behalten?').waitFor();
  const wahl2 = await farmC.locator('.wahl').innerText();
  ok(wahl2.includes('300 Münzen') && wahl2.includes('50 Münzen'), 'Fortschritt ohne Konto und im Konto: fragt nach');
  await farmC.locator('.wahl button').first().click();
  await farmC.waitForFunction(() => window.game?.sim.s.money === 300 && GamesKonto.angemeldet()); ok(true, 'der Stand aus dem Konto ist wieder da');

  // ---- Zweites Konto auf demselben Gerät
  await gamesC.locator('.raus').click(); await gamesC.waitForFunction(() => !GamesKonto.angemeldet());
  await rein(gamesC, 'Neu_' + z, true); await drin(gamesC);
  await farmC.waitForFunction(() => window.game?.sim.s.money === 0 && GamesKonto.angemeldet());
  const uid2 = await uidVon(farmC);
  ok(uid2 !== uid && (await bis(() => imKonto(FARMPFAD(uid2)))).info.stringValue === '0 Münzen', 'ein anderes Konto beginnt mit eigenem Hof');
  ok((await imKonto(FARMPFAD(uid))).info.stringValue === '300 Münzen', 'der Hof des ersten Kontos bleibt unberührt');
  const fremd = await farmC.evaluate(async (u) => (await fetch(u, { headers: { Authorization: 'Bearer ' + await firebase.auth().currentUser.getIdToken() } })).status, FS + FARMPFAD(uid));
  ok(fremd === 403, 'fremder Fortschritt ist gesperrt');

  // ---- Fast and Life: Fortschritt ohne Konto, angemeldet auf der Games-Seite
  const D = await geraet(), falD = await seite(D, 'Fast-and-Life/leer.html');
  await falD.evaluate(() => new Promise((fertig, nein) => {
    const r = indexedDB.open('/userfs', 21);
    r.onupgradeneeded = () => r.result.createObjectStore('FILE_DATA');
    r.onerror = nein;
    r.onsuccess = () => { const t = r.result.transaction('FILE_DATA', 'readwrite'); t.objectStore('FILE_DATA').put({ contents: new TextEncoder().encode('[player]\n\nmoney=9999\nowned=["pico"]\nraces_won=0\n') }, '/userfs/fast_and_life.cfg'); t.oncomplete = () => { r.result.close(); fertig(); }; };
  }));
  const gamesD = await seite(D, 'Games/'); await gamesD.locator('#konto').click(); await rein(gamesD, name, false); await drin(gamesD);
  await falD.goto(B + 'Fast-and-Life/mini.html'); await falD.getByText('Welchen Fortschritt behalten?').waitFor();
  const wahl3 = await falD.locator('.wahl').innerText();
  ok(wahl3.includes('45.000 $') && wahl3.includes('9.999 $'), 'Fast and Life fragt nach, statt Fortschritt ohne Konto zu übergehen');
  await falD.locator('.wahl button').first().click(); await falD.waitForFunction('window.gestartet');
  ok((await falD.evaluate(() => Konto.laden())).includes('45000'), 'und nimmt den gewählten');

  // ---- Regeln noch nicht erneuert: es geht nichts verloren
  await setzeRegeln(regeln.replace(/ {4}\/\/ Fortschritt der anderen Spiele[\s\S]*?\n {4}}\n/, ''));
  const E = await geraet(), farmE = await seite(E, 'Farm-tycoon/'); await farmE.waitForFunction(() => window.game);
  await setze(farmE, FARM, (s) => { s.money = 42; s.stats.earned = 42; }); await farmE.waitForFunction(() => window.game);
  await farmE.locator('#konto').click(); await rein(farmE, name, false);
  await farmE.getByText('noch nicht freigeschaltet').waitFor();
  ok(await farmGeld(farmE) === 42, 'ohne neue Regeln bleibt der Fortschritt im Browser');
  await setzeRegeln(regeln); await farmE.reload();
  await farmE.getByText('Welchen Fortschritt behalten?').waitFor(); ok(true, 'mit neuen Regeln geht es von selbst weiter');

  await D.close(); await E.close();

  // ---- Gelöschtes Konto
  await fetch(FS + 'geloescht/' + uid2, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify({ fields: {} }) });
  await fetch(FS + FARMPFAD(uid2), { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await farmC.getByText('Dein Konto wurde gelöscht').waitFor(); await farmC.locator('.wahl button').click();
  await farmC.waitForFunction(() => window.game && !GamesKonto.angemeldet()); ok(true, 'vom Admin gelöschtes Konto wird abgemeldet');

  // ---- Ohne die Datei der Games-Seite
  const F = await geraet(); await F.route('**/Games/**', zu);
  const farmF = await seite(F, 'Farm-tycoon/'); await farmF.waitForFunction(() => window.game);
  const ridgeF = await seite(F, 'Hillclimb-Racing/');
  const neonF = await seite(F, 'Rider/'); await neonF.locator('#play').click();
  ok(await farmF.locator('#konto').isHidden() && await ridgeF.locator('#kontoKnopf').isHidden() && await neonF.locator('#konto').isHidden() && await neonF.evaluate(() => __rider.mode === 'ride' && !!localStorage['rider2.stand']), 'ohne konto.js laufen die Spiele wie bisher');

  if (BILDER) {
    const H = await geraet({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
    for (const [datei, wo] of [['handy-games', 'Games/'], ['handy-farm', 'Farm-tycoon/'], ['handy-ridge', 'Hillclimb-Racing/'], ['handy-neon', 'Rider/']]) {
      const p = await seite(H, wo); await p.waitForTimeout(1500); await p.screenshot({ path: `${BILDER}/${datei}.png` });
      if (datei === 'handy-farm') { await p.locator('#konto').click(); await p.waitForTimeout(300); await p.screenshot({ path: `${BILDER}/handy-anmelden.png` }); }
    }
  }
  console.log('FEHLER:', rot || 'keine');
  await b.close(); server.close(); process.exit(rot ? 1 : 0);
})().catch(async (e) => {
  if (BILDER) for (const [i, p] of b.contexts().flatMap((c) => c.pages()).entries()) await p.screenshot({ path: `${BILDER}/abbruch-${i}.png` }).catch(() => {});
  console.log('ABBRUCH', e.message, e.stack.split('\n').find((x) => x.includes('konto.test.js'))); process.exit(1);
});
