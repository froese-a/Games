// Admin-Bereich der Games-Seite: alle Konten, Sperren für die ganze Website, Admins ernennen.
// Wer was darf, entscheiden die Firestore-Regeln (web/firebase/firestore.rules im Repository
// Fast-and-Life). Ohne Rechte liefert Firebase nichts, die Knöpfe hier sind nur die Bedienung dazu.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { anfrage, frage, uid: ich, dokumente, projekt } = GamesKonto.admin;
  const NAMEN = Object.fromEntries(SPIELE.map((s) => [s.id, s.name]));
  const REGELN = '../Fast-and-Life/firebase/firestore.rules';
  let organisator = false, spieler = [], beschaeftigt = false;

  function el(tag, eigenschaften = {}, ...kinder) {
    const e = Object.assign(document.createElement(tag), eigenschaften);
    e.append(...kinder.filter((k) => k !== null));
    return e;
  }
  const knopf = (text, onclick, klasse = '') => el('button', { type: 'button', className: 'knopf ' + klasse, onclick }, text);
  let ausblenden = 0;
  const melde = (text) => {
    $('meldung').textContent = text;
    clearTimeout(ausblenden);
    ausblenden = setTimeout(() => { $('meldung').textContent = ''; }, 6000);
  };
  const KEIN_NETZ = 'Das hat nicht geklappt. Prüf die Verbindung und versuch es noch mal.';

  // ------------------------------------------------------------ Daten

  const id = (d) => d.name.split('/').pop();

  async function alle(sammlung, felder) {
    const liste = [];
    let seite = '';
    do {
      const d = await anfrage(`/${sammlung}?pageSize=300${felder.map((f) => '&mask.fieldPaths=' + f).join('')}${seite && '&pageToken=' + encodeURIComponent(seite)}`);
      liste.push(...d.documents || []);
      seite = d.nextPageToken || '';
    } while (seite);
    return liste;
  }
  const suche = async (abfrage) => (await anfrage(':runQuery', { structuredQuery: abfrage })).filter((z) => z.document).map((z) => z.document);

  // Ein Konto steht in konten/, sobald es nach dieser Neuerung einmal auf der Website war. Ältere
  // erkennt man an ihren Spielständen.
  async function lade() {
    const [konten, fal, andere, gesperrt, admins] = await Promise.all([
      alle('konten', ['name', 'art', 'zeit']), alle('spielstaende', ['name']),
      suche({ from: [{ collectionId: 'spiele', allDescendants: true }], select: { fields: [{ fieldPath: 'info' }] } }),
      alle('gesperrt', []), alle('admins', ['name', 'organisator']),
    ]);
    const nach = new Map();
    const hol = (uid) => nach.get(uid) || nach.set(uid, { uid, name: '', art: '', zeit: 0, spiele: [], gesperrt: false, rolle: '' }).get(uid);
    const gesehen = (p, zeit) => { p.zeit = Math.max(p.zeit, Date.parse(zeit) || 0); };
    for (const d of konten) {
      const p = hol(id(d));
      p.name = d.fields.name.stringValue;
      p.art = d.fields.art.stringValue;
      gesehen(p, d.fields.zeit.timestampValue);
    }
    for (const d of fal) {
      const p = hol(id(d));
      p.name ||= d.fields?.name?.stringValue || '';
      p.spiele.push(NAMEN['fast-and-life']);
      gesehen(p, d.updateTime);
    }
    for (const d of andere) {
      const p = hol(d.name.split('/').at(-3));
      p.spiele.push(NAMEN[id(d)] || id(d));
      gesehen(p, d.updateTime);
    }
    for (const d of admins) {
      const p = hol(id(d));
      p.name ||= d.fields?.name?.stringValue || '';
      p.rolle = d.fields?.organisator?.booleanValue ? 'Organisator' : 'Admin';
    }
    if (organisator) hol(ich()).rolle = 'Organisator';
    for (const d of gesperrt) hol(id(d)).gesperrt = true;
    spieler = [...nach.values()].sort((a, b) => b.zeit - a.zeit);
    for (const p of spieler) p.name ||= 'Ohne Namen';
  }

  // ------------------------------------------------------------ Ändern

  const eintrag = (pfad, fields = {}) => ({ update: { name: `${dokumente}/${pfad}`, fields } });
  const loesche = (pfad) => ({ delete: `${dokumente}/${pfad}` });
  const schreibe = (writes) => anfrage(':commit', { writes });
  const text = (stringValue) => ({ stringValue });

  // gesperrt/<Nutzer-ID> gilt auf der Games-Seite und in allen Spielen. Ein laufendes Fast and Life
  // fragt nicht selbst danach, sondern merkt es am Auftrag (siehe holeAuftraege in web/konto.js dort).
  const sperre = (p) => schreibe([eintrag('gesperrt/' + p.uid),
    eintrag(`auftraege/${Date.now()}-${Math.random().toString(36).slice(2, 10)}`, { uid: text(p.uid), text: text('{"art":"sperre"}') })]);

  async function entsperre(p) {
    const auftraege = await suche({ from: [{ collectionId: 'auftraege' }], where: { fieldFilter: { field: { fieldPath: 'uid' }, op: 'EQUAL', value: text(p.uid) } } });
    await schreibe([loesche('gesperrt/' + p.uid),
      ...auftraege.filter((d) => d.fields.text.stringValue === '{"art":"sperre"}').map((d) => loesche('auftraege/' + id(d)))]);
  }

  // Der eigene Eintrag gibt dem Organisator keine Rechte, er zeigt den anderen Admins nur, wer er ist
  const ernenne = (p) => schreibe([eintrag('admins/' + p.uid, { name: text(p.name) }),
    eintrag('admins/' + ich(), { name: text(spieler.find((s) => s.uid === ich()).name), organisator: { booleanValue: true } })]);

  async function tu(aktion, fertig) {
    if (beschaeftigt) return;
    beschaeftigt = true;
    melde('');
    document.querySelectorAll('.verwaltung button').forEach((b) => { b.disabled = true; });
    try {
      await aktion();
      await lade();
      melde(fertig);
    } catch (e) {
      console.warn('Admin:', e.message);
      melde(e.status === 403 ? 'Dazu hast du keine Rechte.' : KEIN_NETZ);
    }
    beschaeftigt = false;
    zeige();
  }

  async function mitFrage(titel, erklaerung, ja, aktion, fertig) {
    if (await frage(titel, erklaerung, [ja, 'Abbrechen']) === 0) tu(aktion, fertig);
  }

  // ------------------------------------------------------------ Anzeige

  function zeile(p) {
    const knoepfe = el('div', { className: 'knoepfe' }), binIch = p.uid === ich();
    if (organisator && !binIch && p.rolle === 'Admin') {
      knoepfe.append(knopf('Admin entfernen', () => mitFrage(`${p.name} als Admin entfernen?`, 'Das Konto und der Fortschritt bleiben, nur die Admin-Rechte sind weg.', 'Entfernen',
        () => schreibe([loesche('admins/' + p.uid)]), `${p.name} ist kein Admin mehr.`)));
    } else if (organisator && !binIch && !p.gesperrt) {
      knoepfe.append(knopf('Zum Admin machen', () => mitFrage(`${p.name} zum Admin machen?`,
        'Admins sehen alle Konten, können Spieler sperren und in Fast and Life Spielstände ändern. Sie können dich und andere Admins nicht sperren, niemanden zum Admin machen und keine Konten löschen.', 'Zum Admin machen',
        () => ernenne(p), `${p.name} ist jetzt Admin.`)));
    }
    if (p.gesperrt && !binIch && (organisator || !p.rolle)) {
      knoepfe.append(knopf('Entsperren', () => tu(() => entsperre(p), `${p.name} kann wieder spielen.`), 'haupt'));
    } else if (!binIch && (organisator || !p.rolle)) {
      knoepfe.append(knopf('Sperren', () => mitFrage(`${p.name} sperren?`,
        'Die Games-Seite und alle Spiele laden mit diesem Konto dann einfach nicht mehr fertig. Einen Hinweis auf die Sperre gibt es nicht. Der Fortschritt bleibt, und du kannst die Sperre jederzeit aufheben.', 'Sperren',
        () => sperre(p), `${p.name} ist gesperrt.`)));
    }
    const wann = p.zeit ? 'zuletzt da: ' + new Date(p.zeit).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    return el('li', {}, el('div', {},
      el('b', {}, p.name + (binIch ? ' (du)' : '')),
      p.rolle ? el('span', { className: 'marke' }, p.rolle) : null,
      p.gesperrt ? el('span', { className: 'marke zu' }, 'Gesperrt') : null,
      el('p', {}, [{ google: 'Google-Konto', name: 'Benutzername' }[p.art], wann].filter(Boolean).join(', ')),
      el('p', {}, p.spiele.length ? 'Spielt ' + p.spiele.join(', ') : 'Hat noch nichts gespielt')), knoepfe);
  }

  function zeige() {
    const wort = $('suche').value.trim().toLowerCase();
    const passt = (p) => p.name.toLowerCase().includes(wort);
    const liste = (teil) => el('ul', { className: 'spielerliste' }, ...teil.map(zeile));
    const admins = spieler.filter((p) => p.rolle), rest = spieler.filter((p) => !p.rolle && passt(p));
    $('suchform').hidden = false;
    $('inhalt').replaceChildren(
      el('h2', {}, 'Admins'),
      el('p', { className: 'hinweis' }, organisator
        ? 'Du bist der Organisator. Nur du kannst Admins ernennen und entfernen, und dich kann niemand entfernen oder sperren.'
        : 'Admins ernennen und entfernen kann nur der Organisator.'),
      liste(admins),
      el('h2', {}, `Spieler (${spieler.length - admins.length})`),
      el('p', { className: 'hinweis' }, 'Eine Sperre gilt für die Games-Seite und alle Spiele. Geld, Autos und Nachrichten verwaltest du im ',
        el('a', { href: '../Fast-and-Life/' }, 'Admin-Bereich von Fast and Life'), '.'),
      rest.length ? liste(rest) : el('p', {}, wort ? 'Kein Spieler mit diesem Namen.' : 'Noch hat sich niemand angemeldet.'));
  }

  // Die Rechte stehen in der Firebase-Konsole. Neue Regeln muss der Organisator dort einmal einfügen.
  async function zeigeRegeln() {
    const r = await fetch(REGELN, { cache: 'no-cache' });
    if (!r.ok) throw new Error('Regeln fehlen');
    const vorlage = await r.text();
    if (!vorlage.includes('/admins/')) throw new Error('Fast and Life ist noch nicht auf dem neuen Stand');
    const regeln = vorlage.replace('ADMIN_NUTZER_ID', ich());
    $('inhalt').replaceChildren(
      el('h2', {}, 'Regeln erneuern'),
      el('p', { className: 'hinweis' }, 'Der neue Admin-Bereich braucht einmal neue Regeln in Firebase:'),
      el('ol', {}, el('li', {}, 'Tippe auf „Regeln kopieren“. Deine Nutzer-ID steht schon drin.'),
        el('li', {}, 'Öffne die ', el('a', { href: `https://console.firebase.google.com/project/${projekt}/firestore/rules`, target: '_blank', rel: 'noopener' }, 'Firestore-Regeln'),
          ', lösche dort alles, füge den Text ein und tippe auf „Veröffentlichen“.'),
        el('li', {}, 'Komm hierher zurück und tippe auf „Fertig, prüfen“.')),
      el('div', { className: 'knoepfe' },
        knopf('Regeln kopieren', () => navigator.clipboard.writeText(regeln).then(() => melde('Kopiert.'), () => melde('Kopieren ging nicht. Markiere den Text unten und kopiere ihn von Hand.')), 'haupt'),
        knopf('Fertig, prüfen', () => { melde('Einen Moment …'); start(true); })),
      el('pre', { id: 'regeln', tabIndex: 0 }, regeln));
  }

  let lauf = 0;
  async function start(geprueft) {
    const dieser = ++lauf;
    $('konto').textContent = GamesKonto.angemeldet() ? 'Konto: ' + GamesKonto.angemeldet() : 'Anmelden';
    try {
      const rolle = await GamesKonto.rolle();
      if (dieser !== lauf) return;
      organisator = rolle === 'organisator';
      if (!rolle) {
        spieler = [];
        $('suchform').hidden = true;
        $('inhalt').replaceChildren(el('h2', {}, 'Nur für Admins'),
          el('p', { className: 'hinweis' }, GamesKonto.angemeldet() ? 'Dieses Konto ist kein Admin von Games.' : 'Melde dich mit deinem Admin-Konto an.'));
        return melde('');
      }
      await lade();
      if (dieser !== lauf) return;
      melde('');
      zeige();
    } catch (e) {
      if (dieser !== lauf) return;
      console.warn('Admin:', e.message);
      if (e.status === 403 && organisator) {
        if (geprueft) return melde('Noch nicht freigeschaltet. Neue Regeln brauchen manchmal eine Minute, versuch es dann noch mal.');
        return zeigeRegeln().catch(() => melde('Die neuen Regeln lassen sich gerade nicht laden. Prüf die Verbindung und lade die Seite neu.'));
      }
      $('inhalt').replaceChildren(el('h2', {}, 'Admin-Bereich'), knopf('Noch mal versuchen', () => start()));
      melde(KEIN_NETZ);
    }
  }

  $('suche').addEventListener('input', () => { if (!beschaeftigt) zeige(); });
  $('suchform').addEventListener('submit', (e) => { e.preventDefault(); $('suche').blur(); });
  $('konto').addEventListener('click', () => GamesKonto.oeffne());
  GamesKonto.seite(() => start());
})();
