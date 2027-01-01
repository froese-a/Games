// Figur „Fortschritt“: Balken oben, wie weit das Level geschafft ist
wenn('flagge', () => { verstecke(); effektGeist(0); });
wenn('Bild', () => {
  if (Seite === 'fahrt' && Endlos === 0) { effektFarbe(Farbton * (Farbton < 900)); kostuem(1 + floor(Weit * 40 + 0.5)); gehe(0, 173); zeige(); } else verstecke();
});
