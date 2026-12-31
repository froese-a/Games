// Alle Spiele der Website. Ein neues Spiel braucht nur einen weiteren Eintrag,
// neue Kategorien erscheinen dann von selbst als Filter.
//   id          kurzer, eindeutiger Name
//   adresse     Startseite des Spiels, dort wird immer die neueste Fassung geladen
//   bild        Bild im Format 16:10
//   kategorien  danach wird gefiltert
//   suchworte   zusätzliche Wörter, die die Suche findet
//   fortschrittVon  nur bei einer zweiten Version: id des Spiels, dessen Fortschritt sie teilt
const SPIELE = [
  {
    id: 'fast-and-life',
    name: 'Fast and Life',
    text: 'Fahr frei durch eine erfundene Version von Las Vegas, gewinne Rennen und kauf dir neue Autos. Auch online mit anderen.',
    adresse: 'https://froese-a.github.io/Fast-and-Life/',
    bild: 'bilder/fast-and-life-rennauto.jpg',
    bildtext: 'Roter Rennwagen rast nachts durch die Stadt mit Neonlicht',
    kategorien: ['Autos', 'Rennen', 'Open World', 'Online', '3D'],
    alter: 'Ab 16',
    suchworte: 'autospiel autorennen stadt polizei kasino casino stunt stuntpark rampe flugzeug boot tuning mehrspieler multiplayer vegas',
  },
  {
    id: 'ridge-rascals',
    name: 'Ridge Rascals',
    text: 'Fahr über steile Hügel, bis der Sprit ausgeht. Mit gesammelten Kronkorken schaltest du 56 Fahrzeuge und 26 Strecken frei.',
    adresse: 'https://froese-a.github.io/Hillclimb-Racing/',
    bild: 'bilder/ridge-rascals.jpg',
    bildtext: 'Türkises Auto fährt einen grünen Hügel hinauf, dahinter Berge',
    kategorien: ['Autos', 'Geschicklichkeit', '2D'],
    suchworte: 'hillclimb hill climb racing berge auto motorrad laster panzer tuning physik rico fahrspiel',
  },
  {
    id: 'farm-tycoon',
    name: 'Farm Tycoon',
    text: 'Ernte Getreide, versorge Tiere, geh angeln und verkauf alles im Hofladen, bis aus dem kleinen Hof ein großer wird.',
    adresse: 'https://froese-a.github.io/Farm-tycoon/',
    bild: 'bilder/farm-tycoon.jpg',
    bildtext: 'Bauernhof von oben mit Feldern, Tieren und Hofladen',
    kategorien: ['Aufbau', 'Tiere', '3D'],
    suchworte: 'bauernhof bauer traktor kuh huhn schaf schwein mais weizen angeln fische laden simulation idle landwirtschaft',
  },
  {
    id: 'neon-stunt',
    name: 'Neon Stunt',
    text: 'Gib mit einem Finger Gas, dreh in der Luft Rückwärtssaltos und lande auf den Rädern. 100 Level und ein Endlosmodus.',
    adresse: 'https://froese-a.github.io/Rider/',
    bild: 'bilder/neon-stunt.jpg',
    bildtext: 'Motorrad springt nachts über eine Lücke in einer leuchtenden Straße, dahinter eine Stadt',
    kategorien: ['Motorrad', 'Geschicklichkeit', '2D'],
    suchworte: 'rider bike moped stunts salto flip looping rampe neon arcade endlos ein finger handy hochformat',
  },
  {
    id: 'neon-stunt-leicht',
    fortschrittVon: 'neon-stunt',
    name: 'Neon Stunt für alte Geräte',
    text: 'Dieselben 100 Level mit einfacherer Grafik, gemacht für ältere Handys wie das iPhone X. Dein Fortschritt gilt in beiden Versionen.',
    adresse: 'https://froese-a.github.io/Rider/?leicht',
    bild: 'bilder/neon-stunt-leicht.jpg',
    bildtext: 'Motorrad fährt nachts eine leuchtende Rampe hinauf, dahinter eine Stadt',
    kategorien: ['Motorrad', 'Geschicklichkeit', '2D'],
    suchworte: 'rider bike moped stunts salto flip leicht lite einfach schwach langsam ruckelt iphone x ios 16 alt altes handy tablet',
  },
  {
    id: 'rider-3d',
    name: 'Rider 3D',
    text: 'Fahr mit einem Motorrad aus geschliffenem Glas durch die Neonnacht, dreh Saltos und spring durch Scheiben. 40 Level und ein Endlosmodus.',
    adresse: 'rider-3d/',
    bild: 'bilder/rider-3d.jpg',
    bildtext: 'Kantiges Motorrad aus leuchtendem Glas von schräg hinten auf einer Neonstrecke, daneben Kristallsäulen in der Nacht',
    kategorien: ['Motorrad', 'Geschicklichkeit', '3D'],
    suchworte: 'rider3d bike moped stunts salto flip looping rampe glas glass kristall arcade endlos ein finger handy neon stunt',
  },
  {
    id: 'kachelkiste',
    name: 'Kachelkiste',
    text: 'Setz bunte Kacheln auf die Wand und mach Reihen voll. Ein Teil darfst du dir im Regal für später aufheben.',
    adresse: 'kachelkiste/',
    bild: 'bilder/kachelkiste.jpg',
    bildtext: 'Wand mit bunten Kacheln, daneben eine Kiste mit neuen Teilen',
    kategorien: ['Puzzle', '2D'],
    suchworte: 'block blöcke blockpuzzle steine fliesen legen knobeln denkspiel raetsel gehirn reihen farben endlos handy hochformat',
  },
];
