// Figur „Fahrzeug“: zeigt das vorgerenderte Glas-Modell im passenden Winkel. Die Farbe kommt aus dem Farbeffekt.
let w, farbe;
wenn('flagge', () => { verstecke(); farbe = 0; });
wenn('Bild', () => {
  if (RadDa === 0 || RadGross < 1) { verstecke(); return; }
  w = floor(RadWinkel + 0.5) % 360;
  kostuem(BildNr[w + 1] + (Modell - 1) * BILDER);
  groesse(RadGross); richte(90 + RadNeigung); gehe(RadX, RadY);
  // Prisma wechselt laufend die Farbe
  farbe += 1.2;
  if (Farbton > 900) effektFarbe(farbe); else effektFarbe(Farbton);
  zeige();
});
