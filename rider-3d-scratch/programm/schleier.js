// Figur „Farbschleier“: liegt durchsichtig über allem und färbt das ganze Bild ein (Farbüberlagerung)
let blitz;
wenn('flagge', () => { gehe(0, 0); groesse(100); effektFarbe(0); effektHell(0); blitz = 0; zeige(); });
wenn('Bild', () => {
  kostuem(verbinde('schleier', Welt)); buehnenbild(verbinde('himmel', Welt));
  blitz = blitz * 0.86;
  effektGeist(45 - blitz * 45 + 3 * sin(stoppuhr() * 2)); effektHell(blitz * 45);
});
wenn('Schub', () => { blitz = 0.8; });
wenn('Welt', () => { blitz = 1; });
wenn('Sturz', () => { blitz = 1; });
wenn('Scheibe', () => { blitz = 0.6; });
wenn('Ziel', () => { blitz = 1; });
