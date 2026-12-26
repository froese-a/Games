# Games

Eine Website mit allen Spielen. Man kann sie durchsuchen, nach Kategorien filtern und direkt im Browser spielen. Ein Klick öffnet das Spiel in einem neuen Tab.

**Spielen:** <https://froese-a.github.io/Games/>

Die Spiele liegen in ihren eigenen Repositories und werden von ihrer eigenen Adresse geladen. Änderungen dort erscheinen hier von selbst.

| Spiel | Repository |
| --- | --- |
| Farm Tycoon | [Farm-tycoon](https://github.com/froese-a/Farm-tycoon) |
| Ridge Rascals | [Hillclimb-Racing](https://github.com/froese-a/Hillclimb-Racing) |
| Fast and Life | [Fast-and-Life](https://github.com/froese-a/Fast-and-Life) |

## Neues Spiel aufnehmen

Das Spiel in seinem Repository mit GitHub Pages veröffentlichen, dann hier ein Bild (960 × 600) unter `bilder/` legen und einen Eintrag mit der Adresse in `spiele.js` machen. Neue Kategorien erscheinen von selbst als Filter.

## Veröffentlichen

GitHub Pages, Quelle „Deploy from a branch“, Branch `main`, Ordner `/ (root)`. Adresse: <https://froese-a.github.io/Games/>

Tests: `node --test test/suche.test.js`

Schrift: Rubik (OFL), im Repository enthalten.
