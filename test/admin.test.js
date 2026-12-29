// Prüft Admins und Sperren mit nachgestellten Konten (Firebase-Emulator, kein echtes Konto).
// Vorbereitung wie in test/konto.test.js, dann: node test/admin.test.js [ordner für bilder]
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OBEN = path.join(__dirname, '..', '..'), BILDER = process.argv[2], P = 'demo-admin', PORT = 8014;
const ORDNER = { Games: path.join(__dirname, '..'), 'Farm-tycoon': path.join(OBEN, 'farm-tycoon'), 'Hillclimb-Racing': path.join(OBEN, 'hillclimb-racing'), Rider: path.join(OBEN, 'rider'), 'Fast-and-Life': path.join(OBEN, 'fast-and-life', 'web') };
const CFG = { apiKey: 'fake', authDomain: P + '.firebaseapp.com', projectId: P, testAuth: 'http://127.0.0.1:9099', testFirestore: 'http://127.0.0.1:8080', testTakt: 1000 };
const DOK = `projects/${P}/databases/(default)/documents`, FS = `http://127.0.0.1:8080/v1/${DOK}`, B = `http://127.0.0.1:${PORT}/`;
const MINI = '<!DOCTYPE html><meta charset=utf-8><canvas id=canvas></canvas><script src="konto.js"></script><script>window.gestartet=false;Konto.starten({startGame:async()=>{window.gestartet=true}},{});</script>';
const ART = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
let rot = 0;
const ok = (c, m) => { console.log((c ? 'ok      ' : 'FEHLER  ') + m); if (!c) rot++; };

const server = http.createServer((q, a) => {
  const [, seite, ...rest] = decodeURI(q.url.split('?')[0]).split('/'), datei = rest.join('/') || 'index.html';
  a.setHeader('Content-Type', ART[path.extname(datei)] || 'text/plain');
  if (datei === 'mini.html') return a.end(MINI);
  if (datei === 'firebase-config.js') return a.end('');
  if (datei === 'autos.json') return a.end('{"autos":{},"kaufbar":[],"statistik":[]}');
  if (!ORDNER[seite]) { a.statusCode = 404; return a.end(); }
  fs.readFile(path.join(ORDNER[seite], path.normalize('/' + datei)), (e, d) => { if (e) a.statusCode = 404; a.end(d); });
}).listen(PORT, '127.0.0.1');

const setzeRegeln = async (text) => {
  const r = await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}:securityRules`, { method: 'PUT', body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: text }] } }) });
  if (!r.ok) throw new Error('Regeln: ' + await r.text());
};
const chef = { headers: { Authorization: 'Bearer owner' } };
const imKonto = async (pfad) => { const r = await fetch(`${FS}/${pfad}`, chef); return r.ok ? (await r.json()).fields || {} : null; };
const bis = async (f, ms = 9000) => { for (const ende = Date.now() + ms; Date.now() < ende;) { const w = await f().catch(() => null); if (w) return w; await new Promise((r) => setTimeout(r, 100)); } return null; };

let b;
(async () => {
  await fetch(`http://127.0.0.1:8080/emulator/v1/${DOK}`, { method: 'DELETE' });
  const vorlage = fs.readFileSync(path.join(ORDNER['Fast-and-Life'], 'firebase', 'firestore.rules'), 'utf8');
  b = await chromium.launch();
  const z = String(Date.now()).slice(-7);
  const geraet = async (opt = { viewport: { width: 1100, height: 760 } }) => {
    const c = await b.newContext(opt);
    c.setDefaultTimeout(12000);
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
  const drin = (p) => p.waitForFunction(() => window.GamesKonto?.angemeldet());
  const konto = async (c, name) => {      // neues Konto auf der Games-Seite
    const p = await seite(c, 'Games/');
    await p.locator('#konto').click(); await p.locator('.benutzer').fill(name); await p.locator('.passwort').fill('geheim1');
    await p.locator('.neu').click(); await p.getByRole('button', { name: 'Konto erstellen', exact: true }).click();
    await drin(p); await p.locator('.zu').click();
    return p;
  };
  const uidVon = (p) => p.evaluate(() => firebase.auth().currentUser.uid);
  const zeile = (p, name) => p.locator('.spielerliste li', { hasText: name });
  const ja = (p) => p.locator('.wahl button').first().click();
  const warten = (p) => p.getByText('Games wird geladen.').waitFor();
  // Schreibversuch an der Oberfläche vorbei, liefert den Status
  const versuch = (p, writes) => p.waitForFunction(() => window.firebase?.apps?.length && firebase.auth().currentUser).then(() => p.evaluate(async ([u, writes]) => (await fetch(u + ':commit', { method: 'POST', headers: { Authorization: 'Bearer ' + await firebase.auth().currentUser.getIdToken() }, body: JSON.stringify({ writes }) })).status, [FS, writes]));
  const lies = (p, pfad) => p.evaluate(async (u) => (await fetch(u, { headers: { Authorization: 'Bearer ' + await firebase.auth().currentUser.getIdToken() } })).status, `${FS}/${pfad}`);
  const setz = (pfad, fields = {}) => ({ update: { name: `${DOK}/${pfad}`, fields } }), weg = (pfad) => ({ delete: `${DOK}/${pfad}` });
  const s = (stringValue) => ({ stringValue });

  await setzeRegeln(vorlage);
  const [O, H, S, F] = await Promise.all([geraet(), geraet(), geraet(), geraet()]);
  const [NO, NH, NS, NF] = ['Orga_', 'Helfer_', 'Stoerer_', 'Freund_'].map((n) => n + z);
  const [o, h, st, fr] = await Promise.all([konto(O, NO), konto(H, NH), konto(S, NS), konto(F, NF)]);
  const [uo, uh, us, uf] = await Promise.all([o, h, st, fr].map(uidVon));

  // ---- Einrichten: Das ist der Stand in Firebase vor dieser Neuerung
  const alt = `rules_version = '2'; service cloud.firestore { match /databases/{database}/documents {
    match /{alles=**} { allow read, write: if request.auth != null && request.auth.uid == '${uo}' && !(alles.matches('(admins|konten).*')); }
    match /gesperrt/{uid} { allow get: if request.auth != null && request.auth.uid == uid; }
    match /admin/{id} { allow get: if request.auth != null && request.auth.uid == '${uo}'; } } }`;
  await setzeRegeln(alt);
  await o.reload(); await o.locator('#admin').click();
  const regeln = await o.locator('#regeln').innerText();
  ok(regeln.includes(uo) && !regeln.includes('ADMIN_NUTZER_ID'), 'alte Regeln: der Organisator bekommt die neuen fertig zum Kopieren');
  await o.getByRole('button', { name: 'Fertig, prüfen' }).click(); await o.getByText('Noch nicht freigeschaltet').waitFor();
  await setzeRegeln(regeln);
  await o.getByRole('button', { name: 'Fertig, prüfen' }).click(); await zeile(o, NO).waitFor(); ok(true, 'mit neuen Regeln öffnet sich der Admin-Bereich');

  // ---- Alle Konten in der Liste, auch wer kein Fast and Life spielt
  await Promise.all([h, st, fr].map(async (p) => { await p.evaluate(() => localStorage.removeItem('games_gemeldet')); await p.reload(); await drin(p); }));
  const farm = await seite(S, 'Farm-tycoon/'); await drin(farm);
  await bis(() => imKonto(`fortschritt/${us}/spiele/farm-tycoon`));
  ok(await bis(() => imKonto('konten/' + us)), 'der Name kommt in die Liste');
  await o.reload(); await zeile(o, NS).waitFor();
  const text = await zeile(o, NS).innerText();
  ok(text.includes('Spielt Farm Tycoon') && text.includes('Benutzername') && await zeile(o, NH).count() === 1, 'Liste zeigt Spieler und ihre Spiele');
  ok(await zeile(o, NO).locator('button').count() === 0, 'der Organisator hat bei sich keine Knöpfe');
  await o.locator('#suche').fill('stoer'); ok(await zeile(o, NH).count() === 0 && await zeile(o, NS).count() === 1, 'Suche'); await o.locator('#suche').fill('');
  ok(await st.locator('#admin').isHidden(), 'ein Spieler sieht keinen Admin-Knopf');
  const fremd = await seite(S, 'Games/admin.html'); await fremd.getByText('kein Admin von Games').waitFor(); ok(true, 'und im Admin-Bereich nichts'); await fremd.close();

  // ---- Admin ernennen
  await zeile(o, NH).getByRole('button', { name: 'Zum Admin machen' }).click(); await ja(o); await o.getByText('ist jetzt Admin').waitFor();
  await zeile(o, NF).getByRole('button', { name: 'Zum Admin machen' }).click(); await ja(o); await o.getByText(NF + ' ist jetzt Admin').waitFor();
  if (BILDER) await o.screenshot({ path: BILDER + '/organisator.png', fullPage: true });
  await h.reload(); await h.locator('#admin').click(); await zeile(h, NS).waitFor(); ok(true, 'der neue Admin kommt in den Admin-Bereich');
  ok((await zeile(h, NO).innerText()).includes('Organisator') && await zeile(h, NO).locator('button').count() === 0 && await zeile(h, NF).locator('button').count() === 0
    && await h.getByRole('button', { name: 'Zum Admin machen' }).count() === 0, 'er kann Organisator und andere Admins nicht anfassen und niemanden ernennen');
  await setzeRegeln(regeln);
  const verboten = {
    'Organisator sperren': await versuch(h, [setz('gesperrt/' + uo)]), 'Organisator löschen': await versuch(h, [setz('geloescht/' + uo)]),
    'Organisator Spielstand löschen': await versuch(h, [weg('spielstaende/' + uo)]), 'Organisator zurücksetzen': await versuch(h, [setz('auftraege/x', { uid: s(uo), text: s('{"art":"neustart"}') })]),
    'Organisator aus der Liste': await versuch(h, [weg('admins/' + uo)]), 'Admin sperren': await versuch(h, [setz('gesperrt/' + uf)]), 'Admin entfernen': await versuch(h, [weg('admins/' + uf)]),
    'Admin ernennen': await versuch(h, [setz('admins/' + us)]), 'Spieler löschen': await versuch(h, [setz('geloescht/' + us)]), 'sich selbst sperren': await versuch(h, [setz('gesperrt/' + uh)]),
    'Spieler ernennt sich': await versuch(st, [setz('admins/' + us)]), 'Spieler sperrt': await versuch(st, [setz('gesperrt/' + uf)]), 'Spieler liest Konten': await lies(st, 'konten'), 'Spieler liest Admins': await lies(st, 'admins'),
    'falscher Name': await versuch(st, [{ ...setz('konten/' + us, { name: s(NO), art: s('name') }), updateTransforms: [{ fieldPath: 'zeit', setToServerValue: 'REQUEST_TIME' }] }]),
    'falsche Art': await versuch(st, [{ ...setz('konten/' + us, { name: s(NO), art: s('google') }), updateTransforms: [{ fieldPath: 'zeit', setToServerValue: 'REQUEST_TIME' }] }]),
  };
  ok(Object.values(verboten).every((x) => x === 403), 'Firebase lehnt ab: ' + JSON.stringify(verboten));

  // ---- Admin sperrt einen Spieler, während der spielt
  const spielt = await seite(S, 'Fast-and-Life/mini.html'); await spielt.waitForFunction('window.gestartet');
  await spielt.evaluate(() => { Konto.speichern('[player]\n\nmoney=45000\nowned=["pico"]\nraces_won=0\n'); return Konto.zurKartenwahl(''); });
  await bis(() => imKonto('spielstaende/' + us));
  const hf = await seite(H, 'Fast-and-Life/'); await hf.locator('#admin').click(); await hf.locator('.spieler', { hasText: NS }).click();
  ok(await hf.getByRole('button', { name: 'Spieler sperren' }).isVisible() && await hf.getByRole('button', { name: 'Konto löschen' }).count() === 0, 'Fast and Life: ein Admin kann sperren, aber keine Konten löschen');
  await hf.close();
  await spielt.goto(B + 'Fast-and-Life/mini.html'); await spielt.waitForFunction('window.gestartet');
  // Ridge Rascals und Neon Stunt stehen im Menü, die Games-Seite ist nur offen: Dort speichert gerade nichts
  const [ridge, neon] = await Promise.all([seite(S, 'Hillclimb-Racing/'), seite(S, 'Rider/')]);
  await drin(ridge); await drin(neon); await ridge.waitForTimeout(1500);
  await farm.bringToFront();
  // Der letzte Fortschritt kommt vor der Sperre nicht mehr ins Konto und liegt nur im Browser
  await farm.route('**/documents:commit', (r) => r.abort());
  await farm.evaluate(() => { game.sim.s.money = 4321; }); await farm.waitForFunction(() => JSON.parse(localStorage['farm-tycoon-v1']).money === 4321);
  await zeile(h, NS).getByRole('button', { name: 'Sperren' }).click(); if (BILDER) await h.screenshot({ path: BILDER + '/sperren.png' });
  await ja(h); await h.getByText('ist gesperrt').waitFor();
  await warten(farm); ok(!/sperr|admin/i.test(await farm.evaluate(() => document.body.innerText + [...document.body.children].map((e) => e.shadowRoot?.querySelector('.fenster')?.innerText || '').join())), 'das laufende Spiel hört auf, ohne Hinweis auf die Sperre');
  await farm.unroute('**/documents:commit');
  if (BILDER) await farm.screenshot({ path: BILDER + '/gesperrt.png' });
  await spielt.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  ok(await bis(() => spielt.evaluate(() => window.gestartet === false)), 'Fast and Life auch'); await spielt.waitForTimeout(1500);
  ok(await spielt.evaluate(() => window.gestartet === false), 'und startet nicht mehr');
  await Promise.all([ridge, neon, st].map(warten)); ok(true, 'Ridge Rascals und Neon Stunt im Menü und die offene Games-Seite auch'); await ridge.close(); await neon.close();
  await st.goto(B + 'Games/'); await warten(st); ok(true, 'die Games-Seite lädt nicht mehr fertig');
  ok(await versuch(st, [setz(`fortschritt/${us}/spiele/farm-tycoon`, { text: s('{}') })]) === 403 && await versuch(st, [weg('gesperrt/' + us)]) === 403, 'an der Seite vorbei geht es auch nicht');
  await st.evaluate(async () => { await firebase.auth().signOut(); }); await st.reload(); await warten(st); ok(true, 'Abmelden hilft im selben Browser nicht');

  // Neben einem 3D-Spiel oder bei langsamem Netz kommt Firebase manchmal zu spät
  await S.route('**/firebase/*.js', (r) => new Promise((k) => setTimeout(k, 11000)).then(() => r.continue()).catch(() => {}));
  await farm.reload({ waitUntil: 'commit' }); await warten(farm); ok(true, 'die Sperre gilt nach dem Neuladen auch, wenn Firebase nicht rechtzeitig lädt'); await S.unroute('**/firebase/*.js');
  // Geschwister am selben Gerät: über Fast and Life angemeldet
  const falS = await seite(S, 'Fast-and-Life/'); await falS.evaluate(async ([m]) => { await firebase.auth().createUserWithEmailAndPassword(m, 'geheim1'); }, ['bruder_' + z + '@' + P + '.firebaseapp.com']); await falS.close();
  await st.reload(); await drin(st); await st.waitForFunction(() => !GamesKonto.ruht); ok(true, 'ein anderes Konto im selben Browser ist nicht gesperrt');
  await st.evaluate(async () => { await firebase.auth().signOut(); }); await st.reload(); await warten(st); ok(true, 'danach abgemeldet gilt die Sperre wieder');

  // ---- Entsperren: von selbst weiter, der Fortschritt ist da
  await zeile(h, NS).getByRole('button', { name: 'Entsperren' }).click(); await h.getByText('kann wieder spielen').waitFor();
  await st.bringToFront(); await st.locator('#konto', { hasText: 'Anmelden' }).waitFor(); await st.waitForFunction(() => !GamesKonto.ruht); ok(true, 'entsperrt: die Seite geht von selbst wieder auf');
  await st.locator('#konto').click(); await st.locator('.benutzer').fill(NS); await st.locator('.passwort').fill('geheim1'); await st.locator('.haupt[type=submit]').click(); await drin(st);
  await st.locator('.zu').click(); await farm.bringToFront(); await drin(farm);   // lädt von selbst neu
  ok(await farm.waitForFunction(() => window.game?.sim.s.money === 4321).then(() => true, () => false), 'der letzte Fortschritt vor der Sperre ist noch da');
  ok(await bis(async () => (await fetch(FS + '/auftraege', chef).then((r) => r.json())).documents === undefined), 'kein Rest der Sperre');

  // ---- Organisator entfernt einen Admin und sperrt den anderen
  await o.reload(); await zeile(o, NH).getByRole('button', { name: 'Admin entfernen' }).click(); await ja(o); await o.getByText('ist kein Admin mehr').waitFor();
  ok(await lies(h, 'konten') === 403 && await versuch(h, [setz('gesperrt/' + us)]) === 403, 'ein entfernter Admin hat sofort keine Rechte mehr');
  await zeile(o, NF).getByRole('button', { name: 'Sperren' }).click(); await ja(o); await o.getByText('ist gesperrt').waitFor();
  ok(await lies(fr, 'konten') === 403 && await versuch(fr, [weg('gesperrt/' + uf)]) === 403, 'ein gesperrter Admin auch, und er kann sich nicht selbst entsperren');

  // ---- Gesperrtes Konto meldet sich auf einem anderen Gerät an
  const N = await geraet(BILDER ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 } : undefined), neu = await seite(N, 'Games/');
  await neu.locator('#konto').click(); await neu.locator('.benutzer').fill(NF); await neu.locator('.passwort').fill('geheim1'); await neu.locator('.haupt[type=submit]').click();
  await warten(neu); ok(true, 'auch auf einem anderen Gerät kommt ein gesperrtes Konto nicht rein');

  await o.setViewportSize({ width: 390, height: 844 }); await o.waitForTimeout(200);
  ok(await o.evaluate(() => document.documentElement.scrollWidth <= 390), 'passt aufs Handy');
  if (BILDER) await o.screenshot({ path: BILDER + '/handy.png', fullPage: true });
  await o.goto(B + 'Games/'); await o.locator('#admin').waitFor();
  ok(await o.evaluate(() => document.documentElement.scrollWidth <= 390), 'die Games-Seite mit Admin-Knopf auch');
  ok(await o.evaluate(() => document.querySelector('.rechts').getBoundingClientRect().left >= document.querySelector('h1').getBoundingClientRect().left + 100), 'und verdeckt nicht den Titel');
  if (BILDER) await o.screenshot({ path: BILDER + '/handy-games.png' });
  console.log('FEHLER:', rot || 'keine');
  await b.close(); server.close(); process.exit(rot ? 1 : 0);
})().catch(async (e) => {
  if (BILDER) for (const [i, p] of (b?.contexts() || []).flatMap((c) => c.pages()).entries()) await p.screenshot({ path: `${BILDER}/abbruch-${i}.png` }).catch(() => {});
  console.log('ABBRUCH', e.message, e.stack.split('\n').find((x) => x.includes('admin.test.js:'))); process.exit(1);
});
