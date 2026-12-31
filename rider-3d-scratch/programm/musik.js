// Figur „Musik“: eigene Neon-Musik in Schleife
wenn('flagge', () => { verstecke(); lautstaerke(0); while (true) klangGanz('musik'); });
wenn('Bild', () => { if (Seite === 'halt') lautstaerke(12 * TonAn); else lautstaerke(38 * TonAn); });
