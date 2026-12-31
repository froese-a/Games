// Figur „Schrift“: jeder Klon zeigt eine Textzeile, die als Kostüm vorliegt
let nr = 0, name = '', geist;
function welcher() {
  name = '';
  if (nr === 1) {
    if (Seite === 'menue') name = 'titel'; if (Seite === 'garage') name = 'garage'; if (Seite === 'halt') name = 'pause'; if (Seite === 'code') name = 'code';
    if (Seite === 'ende') { if (Gewonnen === 1) name = 'geschafft'; else name = verbinde('grund', Tot); }
  }
  if (nr === 2) { if (Seite === 'menue') name = verbinde('welt', LevelWelt[Level]); if (Seite === 'garage') name = verbinde('farbe', Probe); if (Seite === 'ende') if (Neu === 1) name = 'rekord'; }
  if (nr === 3) { if (Seite === 'menue') name = 'level'; if (Seite === 'garage') name = verbinde('modell', Modell); if (Seite === 'ende') name = 'punkte'; }
  if (nr === 4) name = Tipp;
  if (nr === 5 && Seite === 'fahrt') name = Ruf;
  if (nr === 6 && (Seite === 'menue' || Seite === 'garage' || Seite === 'ende')) name = 'kristall';
}
function wohin() {
  if (nr === 1) { if (Seite === 'menue') gehe(-150, 128); else gehe(138, 92); }
  if (nr === 2) { if (Seite === 'ende') gehe(138, -8); else if (Seite === 'menue') gehe(138, 62); else gehe(138, 38); }
  if (nr === 3) { if (Seite === 'menue') gehe(122, 84); if (Seite === 'garage') gehe(138, -2); if (Seite === 'ende') gehe(138, 66); }
  if (nr === 4) gehe(0, -146);
  if (nr === 5) gehe(20, 112);
  if (nr === 6) { if (Seite === 'ende') gehe(118, 16); else gehe(164, 158); }
}
function verteile() { nr = 0; wiederhole(6, () => { nr++; klone(); }); nr = 0; }
wenn('Aufbau', () => { verstecke(); verteile(); });
wenn('klon', () => { nachVorn(); });
wenn('Bild', () => {
  if (nr > 0) {
    welcher();
    if (name === '') verstecke(); else { kostuem(name); wohin(); zeige(); nachVorn(); }
  }
});
