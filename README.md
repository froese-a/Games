# Games

Eine Website mit allen Spielen. Man kann sie durchsuchen, nach Kategorien filtern und direkt im Browser spielen.

**Ansehen:** Repository herunterladen und `index.html` öffnen. Es muss nichts installiert werden. Fast and Life braucht Internet.

| Spiel | Woher es kommt |
| --- | --- |
| Farm Tycoon | Kopie aus [Farm-tycoon](https://github.com/froese-a/Farm-tycoon) in `spiele/farm-tycoon` |
| Ridge Rascals | Kopie aus [Hillclimb-Racing](https://github.com/froese-a/Hillclimb-Racing) in `spiele/ridge-rascals` |
| Fast and Life | läuft auf <https://froese-a.github.io/Fast-and-Life/> und wird von dort eingebunden, ist also immer aktuell |

## Kopien aktualisieren

Änderungen an Farm Tycoon und Ridge Rascals gehören in deren eigene Repositories. Danach holt `sh werkzeug/spiele-aktualisieren.sh` die neueste Fassung hierher.

## Neues Spiel aufnehmen

Spiel in einen Ordner unter `spiele/` legen, ein Bild (960 × 600) unter `bilder/` und einen Eintrag in `spiele.js`. Neue Kategorien erscheinen von selbst als Filter.

## Veröffentlichen

GitHub Pages, Quelle „Deploy from a branch“, Branch `main`, Ordner `/ (root)`. Adresse: <https://froese-a.github.io/Games/>

Tests: `node --test test/suche.test.js`

Schrift: Rubik (OFL), im Repository enthalten.
