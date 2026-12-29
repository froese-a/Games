# Games

Eine Website mit allen Spielen. Man kann sie durchsuchen, nach Kategorien filtern und direkt im Browser spielen. Ein Klick öffnet das Spiel in einem neuen Tab.

**Spielen:** <https://froese-a.github.io/Games/>

Die Spiele liegen in ihren eigenen Repositories und werden von ihrer eigenen Adresse geladen. Änderungen dort erscheinen hier von selbst.

| Spiel | Repository |
| --- | --- |
| Farm Tycoon | [Farm-tycoon](https://github.com/froese-a/Farm-tycoon) |
| Ridge Rascals | [Hillclimb-Racing](https://github.com/froese-a/Hillclimb-Racing) |
| Fast and Life | [Fast-and-Life](https://github.com/froese-a/Fast-and-Life) |
| Neon Stunt | [Rider](https://github.com/froese-a/Rider) |

## Games-Konto

Man meldet sich auf der Games-Seite oder in einem der Spiele an, mit Google oder mit Benutzername und Passwort. Die Anmeldung gilt dann überall, und der Fortschritt aller Spiele liegt im Konto. Ohne Anmeldung speichert jedes Spiel wie bisher im Browser.

- **Technik:** `konto/konto.js`. Farm Tycoon und Ridge Rascals laden die Datei von hier (`../Games/konto/konto.js`), Fast and Life hat eine eigene Fassung im selben Firebase-Projekt (`fast-and-life-474af`). Weil alles unter `froese-a.github.io` liegt, teilen sich alle Seiten die Anmeldung.
- **Bestehende Konten** aus Fast and Life gelten weiter, ihr Spielstand bleibt an seinem Platz (`spielstaende/<Nutzer-ID>`). Die anderen Spiele liegen unter `fortschritt/<Nutzer-ID>/spiele/<Spiel>`.
- **Zugriffsregeln:** `web/firebase/firestore.rules` im Repository Fast-and-Life. Nach einer Änderung im Admin-Bereich von Fast and Life auf „Regeln erneuern“ tippen.
- **Zwei Stände:** Gibt es im Konto und auf dem Gerät verschiedenen Fortschritt, fragt das Spiel, welcher bleibt. Es speichert immer das zuletzt gestartete Gerät.
- **Spiel anbinden:** `<script src="../Games/konto/konto.js"></script>` einbauen, `GamesKonto.spiel({...})` aufrufen, nach jedem Speichern `GamesKonto.gespeichert()`, und nicht speichern, solange `GamesKonto.ruht` gilt. Beispiel: `js/main.js` in Farm-tycoon. Fehlt die Datei, zum Beispiel ohne Internet, läuft das Spiel wie bisher.

## Neues Spiel aufnehmen

Das Spiel in seinem Repository mit GitHub Pages veröffentlichen, dann hier ein Bild (960 × 600) unter `bilder/` legen und einen Eintrag mit der Adresse und einer Farbe in `spiele.js` machen. Neue Kategorien erscheinen von selbst als Filter.

## Veröffentlichen

GitHub Pages, Quelle „Deploy from a branch“, Branch `main`, Ordner `/ (root)`. Adresse: <https://froese-a.github.io/Games/>

Tests: `node --test test/suche.test.js`

Test für das Konto mit nachgestellten Konten: siehe Kopf von `test/konto.test.js`.

Schriften: Anybody und Rubik (beide OFL), im Repository enthalten.
