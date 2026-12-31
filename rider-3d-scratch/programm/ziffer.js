// Figur „Ziffer“: zeigt Zahlen. Jeder Klon ist eine Stelle eines Feldes.
// Felder: 1 Punkte beim Fahren, 2 Kristalle, 3 Level, 4 Punkte am Ende, 5 Preis, 6 Bonus, 7 Code, 8 Kristalle dieser Fahrt
let feld = 0, stelle = 0, was = '', x, y, gross, links;
let Laenge = [6, 6, 2, 6, 4, 5, 15, 4];
function inhalt() {
  was = ''; links = 1; gross = 100;
  if (feld === 1) { if (Seite === 'fahrt' || Seite === 'halt') was = Stand; x = -226; y = 143; gross = 170; }
  if (feld === 2) { if (Seite === 'menue' || Seite === 'garage') was = Kristalle; x = 178; y = 158; gross = 80; }
  if (feld === 3) { if (Seite === 'menue') was = Level; x = 156; y = 84; gross = 100; }
  if (feld === 4) { if (Seite === 'ende') was = Punkte; x = 138; y = 42; gross = 140; links = 0; }
  if (feld === 5) { if (Seite === 'garage') { was = FarbePreis[Probe] * (FarbeDa[Probe] === 0) + ModellPreis[Modell] * (ModellDa[Modell] === 0); if (was === 0) was = ''; } x = 138; y = -37; links = 0; gross = 90; }
  if (feld === 6) { if (Seite === 'fahrt' && !(Ruf === '')) was = verbinde('+', RufPlus); x = 20; y = 84; links = 0; gross = 120; }
  if (feld === 7) { if (Seite === 'code') was = Code; x = 138; y = 22; links = 0; gross = 72; }
  if (feld === 8) { if (Seite === 'ende') was = Steine; x = 132; y = 16; gross = 80; }
}
function verteile() {
  feld = 0; wiederhole(8, () => { feld++; stelle = 0; wiederhole(Laenge[feld], () => { stelle++; klone(); }); });
  feld = 0;
}
wenn('Aufbau', () => {
  verstecke(); verteile();
});
wenn('klon', () => { nachVorn(); });
wenn('Bild', () => {
  if (feld > 0) {
    inhalt();
    if (stelle > zeichenAnzahl(was)) verstecke(); else {
      if (zeichen(stelle, was) === '+') kostuem('plus'); else kostuem(verbinde('z', zeichen(stelle, was)));
      groesse(gross);
      if (links === 0) x -= zeichenAnzahl(was) * gross * 0.065;
      gehe(x + (stelle - 0.5) * gross * 0.13, y); zeige(); nachVorn();
    }
  }
});
