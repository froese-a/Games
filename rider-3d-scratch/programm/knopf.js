// Figur „Knopf“: jeder Klon ist ein Knopf. Ein Klick setzt nur Aktion, den Rest macht „Fahrt“.
let nr = 0, an;
function sichtbar() {
  an = 0;
  if (Seite === 'menue') { an = nr < 8 || nr === 22; if (nr === 1 && Level === 1) an = 0; if (nr === 2 && (Level > Offen || Level === 40)) an = 0; if (nr === 7 && TonAn === 0) an = 0; if (nr === 8) an = TonAn === 0; }
  if (Seite === 'garage') { an = (nr > 8 && nr < 13) || nr === 15 || nr === 22; if (nr === 13) an = FarbeDa[Probe] === 0 || ModellDa[Modell] === 0; if (nr === 14) an = 0; if (nr === 23) an = FarbeDa[Probe] === 1 && ModellDa[Modell] === 1; }
  if (Seite === 'fahrt') an = nr === 16;
  if (Seite === 'halt') an = nr === 17 || nr === 18 || nr === 22;
  if (Seite === 'ende') { an = nr === 18 || nr === 22; if (nr === 19) an = Gewonnen; if (nr === 20) an = Gewonnen === 0; if (nr === 24) an = Gewonnen; }
  if (Seite === 'code') an = nr === 21 || nr === 15 || nr === 22;
}
function verteile() {
  // zuerst die Glasplatte, sie liegt hinten
  nr = 22; klone();
  nr = 0; wiederhole(24, () => { nr++; if (!(nr === 22 || nr === 14)) klone(); });
  nr = 0;
}
wenn('Aufbau', () => {
  verstecke(); groesse(100); richte(90); verteile();
});
wenn('klon', () => { kostuem(verbinde('knopf', nr)); gehe(KnopfX[nr], KnopfY[nr]); if (nr === 22) { effektGeist(12); } nachVorn(); });
wenn('Bild', () => {
  if (nr > 0) { sichtbar(); if (an === 1) zeige(); else verstecke(); }
});
wenn('klick', () => {
  if (nr === 22 || nr === 0) return;
  effektHell(35); 
  if (nr === 8) Aktion = 7; else if (nr === 23) Aktion = 13; else if (nr === 24) Aktion = 20; else Aktion = nr;
  warte(0.12); effektHell(0);
});
