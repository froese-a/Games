# Games

Eine Website mit allen Spielen. Man kann sie durchsuchen, nach Kategorien filtern und direkt im Browser spielen. Ein Klick öffnet das Spiel in einem neuen Tab.

**Spielen:** <https://froese-a.github.io/Games/>

Die meisten Spiele liegen in ihren eigenen Repositories und werden von ihrer eigenen Adresse geladen. Änderungen dort erscheinen hier von selbst. Kachelkiste, Rider 3D und Rückwärtsheld liegen direkt hier.

| Spiel | Repository |
| --- | --- |
| Farm Tycoon | [Farm-tycoon](https://github.com/froese-a/Farm-tycoon) |
| Ridge Rascals | [Hillclimb-Racing](https://github.com/froese-a/Hillclimb-Racing) |
| Fast and Life | [Fast-and-Life](https://github.com/froese-a/Fast-and-Life) |
| Neon Stunt, auch als Version für alte Geräte (`?leicht`) | [Rider](https://github.com/froese-a/Rider) |
| Rider 3D | Ordner `rider-3d/` in diesem Repository |
| Rückwärtsheld | Ordner `rueckwaertsheld/` in diesem Repository |
| Kachelkiste | Ordner `kachelkiste/` in diesem Repository |

## Games-Konto

Man meldet sich auf der Games-Seite oder in einem der Spiele an, mit Google oder mit Benutzername und Passwort. Die Anmeldung gilt dann überall, und der Fortschritt aller Spiele liegt im Konto. Ohne Anmeldung speichert jedes Spiel wie bisher im Browser.

- **Technik:** `konto/konto.js`. Farm Tycoon, Ridge Rascals und Neon Stunt laden die Datei von hier (`../Games/konto/konto.js`), Fast and Life hat eine eigene Fassung im selben Firebase-Projekt (`fast-and-life-474af`). Weil alles unter `froese-a.github.io` liegt, teilen sich alle Seiten die Anmeldung.
- **Bestehende Konten** aus Fast and Life gelten weiter, ihr Spielstand bleibt an seinem Platz (`spielstaende/<Nutzer-ID>`). Die anderen Spiele liegen unter `fortschritt/<Nutzer-ID>/spiele/<Spiel>`.
- **Zugriffsregeln:** `web/firebase/firestore.rules` im Repository Fast-and-Life. Nach einer Änderung im Admin-Bereich (`admin.html` oder in Fast and Life) die neuen Regeln kopieren und in Firebase einfügen.
- **Zwei Stände:** Gibt es im Konto und auf dem Gerät verschiedenen Fortschritt, fragt das Spiel, welcher bleibt. Es speichert immer das zuletzt gestartete Gerät.
- **Spiel anbinden:** `<script src="../Games/konto/konto.js"></script>` einbauen, `GamesKonto.spiel({...})` aufrufen, nach jedem Speichern `GamesKonto.gespeichert()`, und nicht speichern, solange `GamesKonto.ruht` gilt. Beispiel: `js/main.js` in Farm-tycoon. Fehlt die Datei, zum Beispiel ohne Internet, läuft das Spiel wie bisher.

## Admins und Sperren

`admin.html`, der Knopf „Admin“ erscheint nur für Admins neben dem Konto. Dort stehen alle Konten mit ihren Spielen.

- **Organisator:** Seine Nutzer-ID steht in den Firestore-Regeln in der Firebase-Konsole. Nur er ernennt und entfernt Admins (`admins/<Nutzer-ID>`) und löscht Konten. Niemand kann ihn sperren, löschen oder ihm die Rechte nehmen.
- **Admins** sehen alle Konten, sperren und entsperren Spieler und benutzen den Admin-Bereich von Fast and Life. Andere Admins können sie nicht sperren.
- **Sperre** (`gesperrt/<Nutzer-ID>`): Die Games-Seite und alle Spiele laden mit dem Konto nie fertig, absichtlich ohne Hinweis. Offene Seiten und laufende Spiele prüfen das alle 30 Sekunden, und die Regeln lehnen das Speichern ab. Im selben Browser gilt die Sperre nach dem Abmelden weiter, bis sich ein anderes Konto anmeldet. In einem anderen Browser kann jemand ohne Konto oder mit einem neuen Konto spielen.
- **Spielerliste:** Jedes Konto legt Name und letzten Besuch in `konten/<Nutzer-ID>` ab, bei Google nur den Vornamen.

## Neues Spiel aufnehmen

Das Spiel in seinem Repository mit GitHub Pages veröffentlichen, dann hier ein Bild (960 × 600) unter `bilder/` legen und einen Eintrag mit der Adresse in `spiele.js` machen. Neue Kategorien erscheinen von selbst als Filter. Kleine Spiele können auch als Ordner hier liegen, dann ist die Adresse zum Beispiel `kachelkiste/`.

## Rider 3D

Ein Finger genügt: Am Boden halten gibt Gas, in der Luft halten dreht einen Rückwärtssalto. Die Kamera fährt schräg hinter dem Motorrad.

| Datei | Inhalt |
| --- | --- |
| `rider-3d/logik.js` | Fahrphysik, Abschnitte (`TEILE`) und die 40 Level, ohne Darstellung. Gefahren wird in einer Ebene, die Kurven entstehen erst beim Zeichnen |
| `rider-3d/welt.js` | Glas, Himmel, Motorrad, Splitter und Kamera. Die Farben der vier Welten stehen in `FARBEN` |
| `rider-3d/spiel.js` | Eingabe, Menüs, Ton, Spielstand (`rider-3d.v1`) |
| `rider-3d/three.min.js` | Nur die benutzten Teile von three.js (MIT), gebaut aus `three-auswahl.js` für Safari ab 15 |

Das Glas ist eine eigene, sparsame Formel statt echter Lichtbrechung, damit es auch auf alten Handys läuft. Danach verteilt `gibAus` helle Stellen weich über das Bild, daher das Neonleuchten. Ruckelt es, senkt das Spiel die Auflösung von selbst und lässt die Spiegelbilder weg. Bewegliche Bahnen (Wippe, Trampolin, Schleuderbahn, Drehbalken, Gondel, Fähre) haben eine `art`: `bewege` in `logik.js` legt sie, `gestell` in `welt.js` zeichnet das Gestänge dazu. Vor der Ankunft hängen sie am Ort des Motorrads statt an der Uhr, damit ein Level immer gleich zu schaffen ist. Nach Änderungen an Physik oder Abschnitten den Test laufen lassen: Ein Testfahrer muss jedes Level schaffen.

### Rider 3D für Scratch

`rider-3d-scratch/rider-3d.sb3` ist dasselbe Spiel als Scratch-Projekt, ganz aus normalen Blöcken und der Stift-Erweiterung. Bei [Scratch](https://scratch.mit.edu/projects/editor/) mit „Datei“, „Hochladen von deinem Computer“ öffnen.

- **Quelltext:** Die Skripte stehen in `rider-3d-scratch/programm/` in einer kleinen Teilmenge von JavaScript, `sprache.mjs` macht daraus Blöcke. Änderungen im Scratch-Editor kommen nicht hierher zurück.
- **Sprache:** Im Scratch-Projekt ist alles englisch, vom Menü bis zu Variablen und Blöcken. Der Quelltext bleibt deutsch, die Übersetzung steht in `englisch.mjs`. Fehlt dort ein Name, bricht der Bau ab.
- **3D:** Strecke, Gestänge und Lichtspur zeichnet der Stift. Säulen, Kristalle und Scheiben sind gestempelte Bilder. Die Fahrzeuge sind in 56 Winkeln vorgerendert (`modelle.js`), der Farbeffekt färbt sie um.
- **Farbüberlagerung:** Jede Schiene besteht aus vier Linien übereinander, von breit und dunkel bis schmal und hell. Darüber liegt die Figur „ColorOverlay“.
- **Level:** `rider-3d-scratch/logik.js` ist eine eigene Fassung mit sanfteren Plattformen und neun weiteren Abschnitten (Zugbrücke, Luftstrom, Ringe, Schaukel, Sinkplatten, zwei Wege, Korkenzieher, Treppe, Achterbahn). `AB` legt fest, ab welchem Level ein Abschnitt vorkommt, `PLAN` mischt ohne Wiederholung im Level. `strecken.mjs` macht daraus Listen. Physik immer in `logik.js` und `programm/fahrt.js` zugleich ändern.
- **Bauen und prüfen:** im Ordner `npm install`, dann `npm run bauen` und `npm run pruefen` (etwa eine Minute). Der Test fährt alle Level im echten Scratch-Kern.
- **Spielstand:** Scratch merkt sich nach dem Neuladen nichts, deshalb gibt es im Menü einen Code zum Aufschreiben.

## Rückwärtsheld

Alles steckt in `rueckwaertsheld/index.html`, auch Schriften (Grenze, OFL), Figuren und Musik. Der Teil `<script id="kern">` enthält Physik, Gegner und die sechs Level (`LEVELS`) ohne Darstellung, danach kommen Bild, Ton und Ablauf. Spielstand: `rueckwaertsheld.v1`.

Hindernisse haben mehrere Lösungen (`wall`, `trench`, `thorns`, die Buchstaben nennen die Fähigkeiten): in Level 2 je zwei, in Level 3 drei, in Level 4 vier, in Level 5 alle fünf. Nach Änderungen an Physik oder Leveln den Test laufen lassen (etwa eine Minute): Ein Testspieler muss jedes Level mit jeder Auswahl an Fähigkeiten ohne Treffer schaffen.

## Veröffentlichen

GitHub Pages, Quelle „Deploy from a branch“, Branch `main`, Ordner `/ (root)`. Adresse: <https://froese-a.github.io/Games/>

Tests: `node --test test/suche.test.js test/kachelkiste.test.js test/rider-3d.test.js test/rueckwaertsheld.test.js`

Test für das Konto mit nachgestellten Konten: siehe Kopf von `test/konto.test.js`. Admins und Sperren: `test/admin.test.js`.

Schrift: Mona Sans (OFL), im Repository enthalten.
