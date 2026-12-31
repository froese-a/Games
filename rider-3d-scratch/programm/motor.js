// Figur „Motor“: ein Brummen, dessen Tonhöhe dem Tempo folgt
wenn('flagge', () => { verstecke(); lautstaerke(0); while (true) klangGanz('motor'); });
wenn('Bild', () => {
  if (Seite === 'fahrt' && Tot === 0 && TonAn === 1) lautstaerke(16 + 24 * Gas); else lautstaerke(0);
  tonhoehe(173.1 * ln((48 + mv * 4.4 + 20 * Gas) / 96));
});
