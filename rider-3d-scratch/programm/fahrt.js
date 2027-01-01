// Figur „Fahrt“: Fahrphysik und 3D-Bild. Übertragen aus logik.js und ../rider-3d/welt.js
const PI = 3.14159265359, TAU = 6.28318530718, DT = 1 / 60;
const MITTE = 0.62, KRAFT = 24, TEMPO = 21, SCHWERE = 15, ROLLEN = 7, DREHEN = 8.2, WARTEN = 0.12, STURZ = 1.25, PERFEKT = 0.2;
const HAUCH = 60 * 16777216, HALB = 130 * 16777216;   // Durchsichtigkeit steckt im obersten Byte der Stiftfarbe
const HINTEN = 0.74, VORN = 0.76, RADIUS = 0.37, NICKEN = 13, BRUCH = 0.5, BREMSE = 45, FEDER = 13.5, SCHLEUDER = 3;
const NAH = 1.7, HORIZONT = 55, MASS = 52.4;

let bahn, seg, ms, boden, vx, vy, vz, dreh, gedreht, luft, nick, nv, mh, druck, dv, zeit, nr;
let von, bis, versatz, punktVersatz, ziel, zielY, serie, tiefe, scheibeNr, tippNr;
let qx, qy, qz, qh, qk, ql, lx, ly, sl, sh, wx, wz, ww, u, o, t, c, n, a, b, i, j, k, w, seit, plus;
let bvx, bvy, bvw, vorX, vorY, vorD, schwung;
let kx, ky, kz, blickX, blickZ, blickY, blickV, zurueck, seite, ueber, brenn, yaw, dt, kreis, wackeln, weich;
let d, s, y, nd, ns, vorherD, vorherS, vorherY, vorherN, p0, p1, e1, e2, len, bahnen, lx0, ly0, lx1, ly1, rx0, ry0, rx1, ry1, br, farbe, f;
let px, py, ps, pd, ax, ay, az, bx, by, bz, da, db, grundY, grundH, grundDa, uhr, danach, sperre, schritte, letzte, tippZeit, steinNr, neig, hub, wo, klingel, probiert, tippStufe, rufZeit, nah, vorher, SICHT = 118, lahm = 0;
let zdx = [], zdy = [], zdreh = [], zber = [], zweg = [], zseg = [];
let KarteX = [], KarteZ = [], QuerX = [], QuerZ = [];
let LX = [], LY = [], RX = [], RY = [], Mass = [], Tiefe = [], Da = [];
let SteinWeg = [], ScheibeWeg = [];
let SpurX = [], SpurY = [], SpurZ = [];
let TX = [], TY = [], TZ = [], TVX = [], TVY = [], TVZ = [], TZeit = [], TGross = [], TFarbe = [], TBild = [];

// ------------------------------------------------------------ Hilfen

function rund(x) { w = x - TAU * floor(x / TAU + 0.5); }
// Ort und Richtung des Wegs auf der Karte
function weg(x) {
  t = x + 81; if (t < 1) t = 1;
  j = floor(t); t -= j;
  wx = WegX[j] + (WegX[j + 1] - WegX[j]) * t; wz = WegZ[j] + (WegZ[j + 1] - WegZ[j]) * t;
  ww = 0.6 * sin(x / 105) + 0.4 * sin(x / 61 + 1);
}
// Wo der Punkt x, y einer beweglichen Bahn gerade ist
function lege(nummer, x, y) {
  j = nummer - versatz;
  if (zdreh[j] === 0) { lx = x + zdx[j]; ly = y + zdy[j]; return; }
  c = cos(zdreh[j]); n = sin(zdreh[j]);
  lx = BahnMitteX[nummer] + zdx[j] + (x - BahnMitteX[nummer]) * c - (y - BahnMitteY[nummer]) * n;
  ly = BahnMitteY[nummer] + zdy[j] + (x - BahnMitteX[nummer]) * n + (y - BahnMitteY[nummer]) * c;
}
// Steht das Motorrad schräg zur Bahn, trägt nur ein Rad
function stuetze(winkel) {
  c = cos(winkel); n = sin(winkel);
  if (winkel > 0) a = HINTEN; else a = -VORN;
  sl = a * c - (MITTE - RADIUS) * n - a; sh = RADIUS + a * n + (MITTE - RADIUS) * c;
}

// ------------------------------------------------------------ Strecke laden

function ladeStrecke(nummer) {
  von = LevelBahnVon[nummer]; bis = LevelBahnBis[nummer]; versatz = von - 1; ziel = LevelZiel[nummer]; zielY = LevelZielY[nummer];
  zdx.leere(); zdy.leere(); zdreh.leere(); zber.leere(); zweg.leere(); zseg.leere();
  for (i = von; i <= bis; i++) {
    zdx.push(0); zdy.push(0); zber.push(-1); zweg.push(0); zseg.push(BahnVon[i]);
    if (BahnArt[i] === 1) zdreh.push(BahnA[i]); else zdreh.push(0);
  }
  punktVersatz = BahnVon[von] - 1;
  KarteX.leere(); KarteZ.leere(); QuerX.leere(); QuerZ.leere(); LX.leere(); LY.leere(); RX.leere(); RY.leere(); Mass.leere(); Tiefe.leere(); Da.leere();
  for (i = BahnVon[von]; i <= BahnBis[bis]; i++) {
    weg(PunktX[i]);
    n = 0 - sin(ww); c = cos(ww);
    QuerX.push(n); QuerZ.push(c); KarteX.push(wx + n * PunktZ[i]); KarteZ.push(wz + c * PunktZ[i]);
    LX.push(0); LY.push(0); RX.push(0); RY.push(0); Mass.push(0); Tiefe.push(0); Da.push(0);
  }
  SteinWeg.leere(); for (i = LevelSteinVon[nummer]; i <= LevelSteinBis[nummer]; i++) SteinWeg.push(0);
  ScheibeWeg.leere(); for (i = LevelScheibeVon[nummer]; i <= LevelScheibeBis[nummer]; i++) ScheibeWeg.push(0);
  steinNr = LevelSteinVon[nummer]; tippNr = LevelTippVon[nummer]; Strecke = nummer; Welt = LevelWelt[nummer];
  SpurX.leere(); SpurY.leere(); SpurZ.leere(); TX.leere(); TY.leere(); TZ.leere(); TVX.leere(); TVY.leere(); TVZ.leere(); TZeit.leere(); TGross.leere(); TFarbe.leere(); TBild.leere();
  bahn = von; seg = BahnVon[von]; nr = von; ms = 12; boden = 1; mv = 0; vx = 0; vy = 0; mz = 0; mx = 0; my = 0; mw = 0; dreh = 0; gedreht = 0; luft = 0; nick = 0; nv = 0; mh = 0; druck = 0; dv = 0; zeit = 0;
  Punkte = 0; Steine = 0; Salti = 0; serie = 1; Tot = 0; Gewonnen = 0; tiefe = -20; schwung = 0; bvx = 0; bvy = 0; bvw = 0;
  setzeAufBahn(); blickY = my; blickV = 0; zurueck = 5.9; seite = 3.6; ueber = 2.5; brenn = 353; wackeln = 0; neig = 0; danach = 0; uhr = 0; tippZeit = 0;
}

// ------------------------------------------------------------ Fahrphysik

// Stelle ms auf der Bahn: Ort qx qy qz, Neigung qh, Krümmung qk, Looping ql
function stelle() {
  while (seg + 1 < BahnBis[bahn] && PunktS[seg + 1] <= ms) seg++;
  while (seg > BahnVon[bahn] && PunktS[seg] > ms) seg--;
  o = (ms - PunktS[seg]) / (PunktS[seg + 1] - PunktS[seg]);
  if (o < 0) o = 0; if (o > 1) o = 1;
  lege(bahn, PunktX[seg] + (PunktX[seg + 1] - PunktX[seg]) * o, PunktY[seg] + (PunktY[seg + 1] - PunktY[seg]) * o);
  qx = lx; qy = ly;
  qz = PunktZ[seg] + (PunktZ[seg + 1] - PunktZ[seg]) * o;
  qh = PunktH[seg] + (PunktH[seg + 1] - PunktH[seg]) * o + zdreh[bahn - versatz];
  qk = PunktK[seg] + (PunktK[seg + 1] - PunktK[seg]) * o;
  ql = PunktArt[seg + 1] > 1;
}
function setzeAufBahn() {
  stelle(); stuetze(nick);
  c = cos(qh); n = sin(qh);
  mx = qx + c * sl - n * sh; my = qy + n * sl + c * sh; mz = qz; mh = qh; mw = qh + nick;
}
// Weicher Anfang und weiches Ende, t von 0 bis 1
function sanft(x) { if (x < 0) { e1 = 0; return; } if (x > 1) { e1 = 1; return; } e1 = (1 - cos(PI * x)) / 2; }
// Bewegt eine Bahn. Vor der Ankunft hängt alles am Ort des Motorrads, nicht an der Uhr
function bewege(nummer) {
  k = nummer - versatz; a = BahnArt[nummer];
  if (zber[k] < 0) seit = 0; else seit = zeit - zber[k];
  vorX = zdx[k]; vorY = zdy[k]; vorD = zdreh[k];
  if (a === 1) {
    if (boden === 1 && bahn === nummer) {
      // Kippt gemächlich und wird zum Anschlag hin langsamer
      schwung -= (2 * ms / PunktS[BahnBis[nummer]] - 1) * 4 * DT;
      if (schwung < -0.6) schwung = -0.6;
      b = (zdreh[k] + BahnB[nummer]) * -5 - 0.03; if (schwung < b) schwung = b;
      b = zdreh[k] + schwung * DT;
      if (b >= BahnA[nummer]) { b = BahnA[nummer]; schwung = 0; }
      if (b <= 0 - BahnB[nummer]) { b = 0 - BahnB[nummer]; schwung = 0; }
      zdreh[k] = b;
    }
  }
  if (a === 2) { if (zber[k] >= 0) zdy[k] = -0.7 * exp(-5 * seit) * cos(22 * seit); return; }
  if (a === 3) { sanft(seit / 1.1); zdreh[k] = BahnA[nummer] * e1; }
  if (a === 4) {
    b = 0;
    if (!(boden === 1 && bahn === nummer)) {
      if (mx < BahnX0[nummer] - 1) b = BahnX0[nummer] - 1 - mx;
      else if (mx > BahnX1[nummer] + 2) b = BahnX1[nummer] + 2 - mx;
    }
    zdreh[k] = BahnA[nummer] * b * abs(b) / (abs(b) + 10);
  }
  if (a === 5) {
    if (zber[k] < 0) { b = BahnA[nummer] - BahnC[nummer] - 9 - mx; if (b < 0) b = 0; b = b * -0.06; } else { sanft(seit / 2.4); b = PI * e1; }
    b += BahnPhase[nummer];
    zdx[k] = BahnC[nummer] * cos(b); zdy[k] = BahnC[nummer] * sin(b);
  }
  if (a === 6) { sanft(seit / BahnC[nummer]); zdx[k] = BahnA[nummer] * e1; zdy[k] = BahnB[nummer] * e1; }
  if (a === 7) { b = 0.9 * seit * seit; if (b > 6) b = 6; zdy[k] = 0 - b; }
  if (a === 8) {
    if (zber[k] < 0) { b = (BahnX0[nummer] - 9 - mx) * 0.04; if (b < 0) b = 0; if (b > TAU) b = TAU; b = 0 - cos(b); } else { sanft(seit / BahnC[nummer]); b = 2 * e1 - 1; }
    b = b * BahnA[nummer]; zdx[k] = BahnB[nummer] * sin(b); zdy[k] = BahnB[nummer] * (1 - cos(b));
  }
  if (a === 9) { b = (BahnC[nummer] - mx) * 0.045; if (b < 0) b = 0; if (b > 1.25 - BahnB[nummer]) b = 1.25 - BahnB[nummer]; zdreh[k] = BahnA[nummer] * (BahnB[nummer] + b); }
  if (bahn === nummer) { bvx = (zdx[k] - vorX) / DT; bvy = (zdy[k] - vorY) / DT; bvw = (zdreh[k] - vorD) / DT; }
}
function beruehre(nummer) {
  zber[nummer - versatz] = zeit; schwung = 0;
  if (BahnBruch[nummer] === 1) sende('Riss');
  if (BahnArt[nummer] === 5) {
    for (i = nummer - 4; i <= nummer + 4; i++) if (i >= von && i <= bis && BahnArt[i] === 5 && BahnA[i] === BahnA[nummer]) zber[i - versatz] = zeit;
  }
  if (BahnArt[nummer] > 0 && !(BahnArt[nummer] === 2)) sende('Bewegt');
}
function schritt(gas) {
  if (Tot > 0) return;
  zeit += DT;
  while (nr < bahn && BahnEnde[nr] < mx - 30) nr++;
  bvx = 0; bvy = 0; bvw = 0;
  for (i = nr; i <= bis && BahnX0[i] < mx + 125; i++) {
    if (BahnHub[i] > 0 && zber[i - versatz] < 0) zdy[i - versatz] = BahnHub[i] * sin((mx - BahnX0[i]) / 15 + BahnPhase[i]);
    if (BahnArt[i] > 0) bewege(i);
    if (BahnBruch[i] === 1 && zweg[i - versatz] === 0 && zber[i - versatz] >= 0 && zeit - zber[i - versatz] > BRUCH) {
      zweg[i - versatz] = 1; sende('Bruch');
      p0 = floor((BahnVon[i] + BahnBis[i]) / 2);
      splitter(PunktX[p0], PunktY[p0] + zdy[i - versatz], 12, 3, 2.5, 0, -2, 0.75, 10);
      if (boden === 1 && bahn === i) hebeAb();
    }
  }
  b = 0; if (boden === 0) b = -0.05;
  dv += ((b - druck) * 260 - dv * 17) * DT; druck += dv * DT;
  if (druck < -0.06) druck = -0.06; if (druck > 0.17) druck = 0.17;
  if (boden === 1) fahre(gas); else fliege(gas);
  sammle();
  if (Gewonnen === 0 && Tot === 0 && boden === 1 && mx > ziel) {
    Gewonnen = 1;
    if (Seite === 'fahrt') { sende('Ziel'); for (i = 1; i <= 3; i++) splitter(mx + 1, my + 2.5, 12, 6, 8, 8, 2, 0.35, -79 * (i > 1)); }
  }
}
function fahre(gas) {
  a = BahnArt[bahn]; stelle();
  if (BahnSchub[bahn] > 0) mv += (BahnSchub[bahn] - mv) * 5 * DT;
  if (gas === 1) {
    if (mv < TEMPO) mv += KRAFT * (1 - mv * mv * mv / (TEMPO * TEMPO * TEMPO)) * DT; else mv -= 3 * DT;
  } else if (ql === 1) mv -= 1.5 * DT; else if (a === 5 || a === 6 || a === 8) mv -= BREMSE * DT; else mv -= ROLLEN * DT;
  if (mv < 0) mv = 0;
  if (ql === 1) mv -= SCHWERE * sin(qh) * DT * 0.55; else mv -= SCHWERE * sin(qh) * DT * 0.8;
  if (mv < 0) mv = 0;
  ms += mv * DT;
  nicke(gas);
  if (zber[bahn - versatz] < 0) beruehre(bahn);
  while (ms >= PunktS[BahnBis[bahn]]) {
    k = BahnBis[bahn];
    if (bahn >= bis) { ms = PunktS[k]; setzeAufBahn(); hebeAb(); return; }
    lege(bahn, PunktX[k], PunktY[k]); lx0 = lx; ly0 = ly;
    lege(bahn + 1, PunktX[k + 1], PunktY[k + 1]);
    rund(PunktH[k + 1] + zdreh[bahn + 1 - versatz] - PunktH[k] - zdreh[bahn - versatz]);
    // Weiter geht es nur, wenn die nächste Bahn direkt anschließt und nicht nach unten abknickt
    if (zweg[bahn + 1 - versatz] === 1 || BahnArt[bahn + 1] === 2 || abs(lx - lx0) > 0.5 || abs(ly - ly0) > 0.3 || w < -0.35) { ms = PunktS[k]; setzeAufBahn(); hebeAb(); return; }
    ms -= PunktS[k]; bahn++; seg = BahnVon[bahn];
    if (BahnSchub[bahn] > 0) sende('Schub');
  }
  setzeAufBahn();
  if (ql === 1) { if (gas === 0 && cos(qh) < 0.2 && mv < 3.5) hebeAb(); } else if (mv * mv * qk + SCHWERE * cos(qh) < 0) hebeAb();
}
// Ein Rad in der Luft: Das Gewicht zieht es herunter, Gas hält das Vorderrad länger oben
function nicke(gas) {
  if (nick === 0 && nv === 0) return;
  o = -1; if (nick > 0 || (nick === 0 && nv > 0)) o = 1;
  b = 0;
  if (o > 0 && gas === 1) { b = 3; if (mv < TEMPO) b += 6 * (1 - mv / TEMPO); }
  nv += (b - o * NICKEN * cos(nick)) * DT; nick += nv * DT;
  if (nick > STURZ) nick = STURZ; if (nick < 0 - STURZ) nick = 0 - STURZ;
  if (nick * o <= 0) {
    a = abs(nv); nick = 0; dv += a * 0.25;
    if (a > 1.2) nv = o * a * 0.28; else nv = 0;
  }
}
function hebeAb() {
  // Den Schwung einer beweglichen Bahn nimmt das Motorrad mit
  a = bvx; b = (bvy + bvw * (mx - BahnMitteX[bahn] - zdx[bahn - versatz])) * 0.4;
  if (b < 0) b = 0; if (b > SCHLEUDER) b = SCHLEUDER;
  if (BahnArt[bahn] === 5 || BahnArt[bahn] === 6 || BahnArt[bahn] === 8) { if (a > 3) a = 3; b = 0; }
  boden = 0; vx = mv * cos(mh) + a; vy = mv * sin(mh) + b;
  dreh = nv; if (dreh > 2) dreh = 2; if (dreh < -2) dreh = -2;
  gedreht = nick; luft = 0; rund(mw); mw = w; nick = 0; nv = 0;
}
function fliege(gas) {
  luft += DT; vy -= SCHWERE * DT; mx += vx * DT; my += vy * DT; mz = mz * (1 - 3 * DT);
  if (gas === 1 && luft > WARTEN) { dreh += 40 * DT; if (dreh > DREHEN) dreh = DREHEN; } else dreh = dreh * (1 - 9 * DT);
  mw += dreh * DT; gedreht += dreh * DT;
  grundY = 9999;
  i = bahn - 1; if (i < nr) i = nr;
  while (i <= bis && BahnX0[i] < mx + 30) {
    k = i - versatz;
    if (zweg[k] === 0 && !(BahnEnde[i] < mx - 12)) {
      if (BahnX0[i] < mx + 12) {
        b = PunktY[BahnVon[i]] + zdy[k]; if (b < grundY) grundY = b;
        b = PunktY[BahnBis[i]] + zdy[k]; if (b < grundY) grundY = b;
      }
      pruefeBahn(i);
      if (boden === 1 || Tot > 0 || luft === 0) return;
    }
    i++;
  }
  if (grundY < 9999) tiefe = grundY - 9;
  if (my < tiefe) stuerze(3);
}
// Trifft das Motorrad im Flug diese Bahn?
function pruefeBahn(nummer) {
  // Rechnet in der Bahn, als läge sie noch so, wie sie gebaut wurde
  k = nummer - versatz; e1 = cos(zdreh[k]); e2 = sin(zdreh[k]);
  ax = mx - BahnMitteX[nummer] - zdx[k]; ay = my - BahnMitteY[nummer] - zdy[k];
  px = BahnMitteX[nummer] + ax * e1 + ay * e2; py = BahnMitteY[nummer] - ax * e2 + ay * e1;
  bx = vx * e1 + vy * e2; by = vy * e1 - vx * e2;
  if (BahnX0[nummer] > px + 1 || (BahnX1[nummer] < px - 1 && BahnEnde[nummer] < px - 1)) return;
  p1 = BahnBis[nummer];
  if (BahnStueckBis[nummer] > BahnStueckVon[nummer]) p0 = BahnVon[nummer]; else {
    p0 = zseg[k];
    while (p0 < p1 && PunktX[p0 + 1] < px - 3.2) p0++;
    while (p0 > BahnVon[nummer] && PunktX[p0] > px - 3.2) p0--;
    zseg[k] = p0;
  }
  while (p0 < p1) {
    if (!(abs(PunktX[p0] - px) > 3.2) && PunktX[p0 + 1] > PunktX[p0] && !(PunktArt[p0 + 1] > 1 && cos(PunktH[p0 + 1]) < 0.3)) {
      ax = PunktX[p0 + 1] - PunktX[p0]; ay = PunktY[p0 + 1] - PunktY[p0]; len = sqrt(ax * ax + ay * ay); ax = ax / len; ay = ay / len;
      o = (px - PunktX[p0]) * ax + (py - PunktY[p0]) * ay; u = (py - PunktY[p0]) * ax - (px - PunktX[p0]) * ay;
      if (!(u >= 1.2) && !(o < -0.05) && !(o > len + 0.05) && !(u < -0.9)) {
        rund(mw - PunktH[p0] - zdreh[k]); d = w;
        if (abs(d) > STURZ) sh = MITTE; else stuetze(d);
        b = -0.8 * (luft < 0.12);
        if (u < sh && by * ax - bx * ay < b) {
          if (u < 0.05) { stuerze(2); return; }
          if (o < 0) o = 0; if (o > len) o = len;
          lande(nummer, PunktS[p0] + o, PunktH[p0] + zdreh[k]); return;
        }
      }
    } else if (PunktX[p0] > px + 3.2 && BahnStueckBis[nummer] === BahnStueckVon[nummer]) return;
    p0++;
  }
}
function lande(nummer, stelleS, neigung) {
  if (abs(d) > STURZ) { stuerze(1); return; }
  o = floor((gedreht + 1) / TAU); u = abs(d) < PERFEKT && luft > 0.45;
  c = cos(neigung); n = sin(neigung); e1 = vx * c + vy * n; e2 = vx * n - vy * c;
  b = e2; if (b < 0) b = 0; if (b > 14) b = 14; dv += b * 0.3;
  wackeln = 0; if (luft > 0.5) { wackeln = (b - 6) * 0.03; if (wackeln < 0) wackeln = 0; if (wackeln > 0.2) wackeln = 0.2; }
  b = e2 * 0.1; if (b > 1.5) b = 1.5;
  nv = dreh; if (nv > 8) nv = 8; if (nv < -8) nv = -8;
  nv = nv * 0.3; if (d > 0) nv -= b; if (d < 0) nv += b;
  nick = d; stuetze(d); ms = stelleS - sl; if (ms < 0) ms = 0;
  if (e1 < 0) e1 = 0; mv = e1 + u * 2;
  boden = 1; bahn = nummer; seg = BahnVon[nummer];
  Salti += o; plus = o * (o + 1) * 5 + u * 5;
  if (o > 0 || u === 1) { serie++; if (serie > 8) serie = 8; plus = plus * (serie - 1); } else if (luft > 0.45) serie = 1;
  Punkte += plus;
  if (Seite === 'fahrt') {
    if (o > 0 || u === 1) {
      if (o > 3) rufe(verbinde('salto4', u), plus); else rufe(verbinde(verbinde('salto', o), u), plus);
      sende('Salto');
    } else if (luft > 0.4) sende('Landung');
    if (tippStufe === 3) { tippStufe = 0; Tipp = ''; }
  }
  w = d; e2 = luft; setzeAufBahn();
  if (BahnArt[nummer] === 2) {
    // Trampolin: wirft immer gleich hoch und genau bis zur nächsten Landung
    beruehre(nummer); e1 = d;
    boden = 0; vx = (BahnA[nummer] - mx) / BahnB[nummer]; vy = FEDER; dreh = d * -9; gedreht = d; luft = 0; nick = 0; nv = 0; wackeln = 0.3;
    sende('Feder'); splitter(mx, my - 0.5, 8, 1.6, 4, 8, 5, 0.2, -79);
  }
}
function stuerze(grund) {
  if (Tot > 0) return;
  Tot = grund;
  if (Seite === 'fahrt') sende('Sturz');
  if (!(grund === 3)) { wackeln = 1; splitter(mx, my + 0.2, 30, 1.6, 7, (vx * (boden === 0) + mv * (boden === 1)) * 0.5, 0, 0.55, Farbton); }
}
function rufe(name, wieviel) { Ruf = name; RufPlus = wieviel; rufZeit = 1.2; }
function sammle() {
  while (steinNr <= LevelSteinBis[Strecke] && SteinX[steinNr] < mx - 25) steinNr++;
  for (i = steinNr; i <= LevelSteinBis[Strecke] && SteinX[i] < mx + 25; i++) {
    if (abs(SteinX[i] - mx) < 1.31) {
      j = i - LevelSteinVon[Strecke] + 1;
      if (SteinWeg[j] === 0 && (SteinX[i] - mx) * (SteinX[i] - mx) + (SteinY[i] - my) * (SteinY[i] - my) < 1.7) {
        SteinWeg[j] = 1; Steine++; Punkte++; sende('Stein'); splitter(SteinX[i], SteinY[i], 4, 0.3, 4, mv, 0, 0.2, -79);
      }
    }
  }
  for (i = LevelScheibeVon[Strecke]; i <= LevelScheibeBis[Strecke]; i++) {
    if (abs(ScheibeX[i] - mx) < 0.4 && abs(ScheibeY[i] - my) < 2 && ScheibeWeg[i - LevelScheibeVon[Strecke] + 1] === 0) {
      ScheibeWeg[i - LevelScheibeVon[Strecke] + 1] = 1; Punkte += 5 * serie; rufe('scheibe', 5 * serie); sende('Scheibe');
      splitter(ScheibeX[i], ScheibeY[i], 26, 2.6, 5, 14, 0, 0.6, 8);
    }
  }
  for (i = LevelSperreVon[Strecke]; i <= LevelSperreBis[Strecke]; i++) {
    if (SperreArt[i] > 2) { if (boden === 0) hilft(i); } else if (Gewonnen === 0 && abs(SperreX[i] - mx) < 10) trifft(i);
  }
}
// Luftstrom und Ringe helfen: Sie tragen oder geben Schwung
function hilft(nummer) {
  a = mx - SperreX[nummer]; b = my - SperreY[nummer];
  if (SperreArt[nummer] === 3) {
    if (abs(a) > SperreRadius[nummer] || b < -9) return;
    vy += (SCHWERE - b * 3 - vy * 2.4) * DT;
    if (vx < 15) vx += 12 * DT;
  } else if (a >= 0 && a < vx * DT && abs(b) < SperreRadius[nummer]) {
    vx = 20; vy = 6.5 - b; sende('Schub'); splitter(mx, my, 10, 3, 4, 12, 1, 0.3, -79);
  }
}
// Lage eines roten Hindernisses: px, py Mitte, o Winkel
function sperreLage(nummer) {
  o = zeit * SperreTempo[nummer] + SperrePhase[nummer]; px = SperreX[nummer]; py = SperreY[nummer];
  if (SperreArt[nummer] === 0) py += SperreHub[nummer] * sin(o);
  if (SperreArt[nummer] === 2) { o = 1.2 * sin(o); px += SperreHub[nummer] * sin(o); py -= SperreHub[nummer] * cos(o); }
}
function trifft(nummer) {
  sperreLage(nummer);
  if (SperreArt[nummer] === 1) {
    for (j = 0; j < 2; j++) {
      c = cos(o + j * PI); n = sin(o + j * PI);
      t = (mx - px) * c + (my - py) * n; if (t < 0) t = 0; if (t > SperreRadius[nummer]) t = SperreRadius[nummer];
      ax = mx - px - t * c; ay = my - py - t * n;
      if (ax * ax + ay * ay < 0.49) stuerze(4);
    }
    return;
  }
  if ((px - mx) * (px - mx) + (py - my) * (py - my) < (SperreRadius[nummer] + 0.5) * (SperreRadius[nummer] + 0.5)) stuerze(4);
}

// ------------------------------------------------------------ Splitter

function splitter(x, y, anzahl, breit, schnell, vorwaerts, hoch, gross, ton) {
  weg(x); c = cos(ww); n = sin(ww);
  wiederhole(anzahl, () => {
    if (TX.length < 60) {
      e1 = (zufall(0, 1.0001) - 0.5) * breit; TX.push(wx - n * e1); TZ.push(wz + c * e1); TY.push(y + (zufall(0, 1.0001) - 0.5) * breit);
      e1 = (zufall(0, 1.0001) - 0.5) * schnell; TVX.push(c * vorwaerts * zufall(0.4, 1.2) - n * e1); TVZ.push(n * vorwaerts * zufall(0.4, 1.2) + c * e1); TVY.push(hoch + zufall(0.1, 1.2) * schnell);
      TZeit.push(zufall(0.5, 1.4)); TGross.push(gross * zufall(0.4, 1.1)); TFarbe.push(ton); TBild.push(zufall(1, 3));
    }
  });
}
function maleSplitter() {
  for (i = TX.length; i > 0; i--) {
    TZeit[i] -= dt; TVY[i] -= 13 * dt; TX[i] += TVX[i] * dt; TY[i] += TVY[i] * dt; TZ[i] += TVZ[i] * dt;
    if (TZeit[i] <= 0) { TX.entferne(i); TY.entferne(i); TZ.entferne(i); TVX.entferne(i); TVY.entferne(i); TVZ.entferne(i); TZeit.entferne(i); TGross.entferne(i); TFarbe.entferne(i); TBild.entferne(i); } else {
      auge(TX[i], TY[i], TZ[i]);
      if (pd > NAH && abs(px) < 235 && abs(py) < 175) {
        kostuem(verbinde('scherbe', TBild[i])); effektFarbe(TFarbe[i]); effektGeist(100 - TZeit[i] * 160); groesse(TGross[i] * ps * 2); richte(TZeit[i] * 500 + i * 70); gehe(px, py); stemple();
      }
    }
  }
  richte(90);
}

// ------------------------------------------------------------ Kamera

// Punkt der Karte ins Bild: px, py Ort, ps Maßstab, pd Tiefe
function auge(x, h, z) {
  pd = (x - kx) * blickX + (z - kz) * blickZ;
  if (pd < 0.1) { ps = 0; return; }
  ps = brenn / pd; px = ((z - kz) * blickX - (x - kx) * blickZ) * ps; py = HORIZONT + (h - ky) * ps;
}
function ort(x, h, z) { weg(x); auge(wx - sin(ww) * z, h, wz + cos(ww) * z); }
function kamera() {
  kreis = boden === 1 && ql === 1;
  // Boden unter dem Motorrad, für Lichtfleck und Kamera
  grundDa = boden; grundY = qy; grundH = qh;
  if (boden === 0) {
    i = bahn; grundY = -9999;
    while (i <= bis && BahnX0[i] <= mx + 12) {
      k = i - versatz;
      if (zweg[k] === 0 && BahnX0[i] + zdx[k] <= mx && BahnX1[i] + zdx[k] >= mx) {
        p0 = zseg[k]; px = mx - zdx[k];
        while (p0 + 1 < BahnBis[i] && PunktX[p0 + 1] < px) p0++;
        b = PunktY[p0] + zdy[k] + (PunktY[p0 + 1] - PunktY[p0]) * (px - PunktX[p0]) / (PunktX[p0 + 1] - PunktX[p0] + 0.0001);
        if (b < my + 0.3 && b > grundY) { grundY = b; grundDa = 1; }
      }
      i++;
    }
  }
  // Erst bei langen Sprüngen geht die Kamera langsam zurück, kleine Hüpfer über Buckel ändern nichts
  a = 0; if (boden === 0 && luft > 0.4) a = (luft - 0.4) * 1.5; if (a > 1.2) a = 1.2;
  a += 5.9 + 5 * kreis; b = 3.6 + 2.5 * kreis;
  y = my;
  if (kreis === 1) y = PunktY[BahnVon[bahn]] + MITTE + (my - PunktY[BahnVon[bahn]]) * 0.45;
  // Gedämpfte Feder: Auch das Tempo der Kamera ändert sich nur allmählich, deshalb ruckt sie beim Abheben und Landen nicht
  // Bei langem Fall folgt sie schneller, damit das Motorrad im Bild bleibt
  o = blickY - y; w = 9; if (abs(o) > 0.8) w += (abs(o) - 0.8) * 6;
  b = (blickV + w * o) * dt; weich = exp(0 - w * dt);
  blickV = (blickV - w * b) * weich; blickY = y + (o + b) * weich;
  b = 3.6 + 2.5 * kreis;
  weich = 1 - exp(-2.5 * dt); zurueck += (a - zurueck) * weich; seite += (b - seite) * weich;
  b = (mv - 14) * 0.7; if (b < 0 || !(Seite === 'fahrt')) b = 0; if (b > 9) b = 9;
  brenn += (353 - b * 6 - brenn) * weich;
  wackeln = wackeln * exp(-6 * dt);
  weg(mx + 4); yaw = ww; c = cos(yaw); n = sin(yaw);
  weg(mx);
  kx = wx - sin(ww) * mz * 0.5 - c * zurueck - n * seite; kz = wz + cos(ww) * mz * 0.5 - n * zurueck + c * seite;
  ky = blickY + ueber + sin(uhr * 70) * wackeln * 0.25;
  // Blick auf einen Punkt vor dem Motorrad
  ax = wx + c * 6 - n * 0.9 - kx; az = wz + n * 6 + c * 0.9 - kz; len = sqrt(ax * ax + az * az); blickX = ax / len; blickZ = az / len;
}

// ------------------------------------------------------------ 3D-Bild

function stiftmodus() { groesse(100); kostuem('klein'); groesse(9000); kostuem('gross'); effektGeist(0); effektFarbe(0); }
function maleHimmel() {
  // Die Sonne steht immer vorn und wandert in Kurven
  kostuem(verbinde('sonne', Welt)); effektFarbe(0); effektGeist(0); groesse(100);
  a = yaw * -110 + 95; if (a < -290) a = -290; if (a > 290) a = 290;
  gehe(a, 112); stemple();
  // Kristallsäulen, von fern nach nah
  for (i = floor((mx + SICHT + 40) / 11); i > mx / 11 - 1; i--) {
    j = i % 60 + 1; hub = j;
    saeule(i * 11 + SaeuleWo[hub], SaeuleSeite[hub], SaeuleBild[hub], SaeuleFarbe[hub]);
    hub = (j + 29) % 60 + 1;
    saeule(i * 11 + SaeuleWo[hub], 0 - SaeuleSeite[hub], SaeuleBild[hub], SaeuleFarbe[hub]);
  }
}
function saeule(x, z, bild, ton) {
  ort(x, -25, z);
  if (pd > 21 && abs(px) < 240 + ps * 4) {
    kostuem(verbinde('saeule', bild)); effektFarbe(SaeulenTon[Welt * 3 - 3 + ton]);
    effektGeist((pd - 60) * 0.85 + 12 * (pd < 60)); groesse(ps * 5);
    gehe(px, py); stemple();
  }
}
// Rechnet alle Punkte einer Bahn ins Bild um
function rechne(nummer) {
  k = nummer - versatz; vorherD = -1; p0 = BahnVon[nummer] - punktVersatz; p1 = BahnBis[nummer] - punktVersatz;
  hub = zdy[k]; e2 = BahnArt[nummer] > 0; s = 0;
  if (BahnBruch[nummer] === 1 && zber[k] >= 0) hub += sin(uhr * 90) * 0.03;
  for (i = p0; i <= p1; i++) {
    if (e2 === 1) {
      lege(nummer, PunktX[i + punktVersatz], PunktY[i + punktVersatz]); y = ly; weg(lx); ax = wx - kx; az = wz - kz; bx = 0 - sin(ww); bz = cos(ww);
    } else { ax = KarteX[i] - kx; az = KarteZ[i] - kz; bx = QuerX[i]; bz = QuerZ[i]; y = PunktY[i + punktVersatz] + hub; }
    d = ax * blickX + az * blickZ; s = az * blickX - ax * blickZ; nd = bx * blickX + bz * blickZ; ns = bz * blickX - bx * blickZ;
    y -= ky;
    if (d > NAH) {
      if (vorherD < NAH && i > p0) { o = (NAH - vorherD) / (d - vorherD); trage(i - 1, NAH, vorherS + (s - vorherS) * o, vorherY + (y - vorherY) * o); }
      trage(i, d, s, y);
    } else { Da[i] = 0; if (vorherD > NAH) { o = (NAH - vorherD) / (d - vorherD); trage(i, NAH, vorherS + (s - vorherS) * o, vorherY + (y - vorherY) * o); d = NAH + 0.001; } }
    vorherD = d; vorherS = s; vorherY = y;
  }
}
function trage(platz, tief, quer, hoch) {
  a = tief - 1.22 * nd; b = tief + 1.22 * nd;
  if (a < 0.8) a = 0.8; if (b < 0.8) b = 0.8;
  LX[platz] = (quer - 1.22 * ns) * brenn / a; LY[platz] = HORIZONT + hoch * brenn / a;
  RX[platz] = (quer + 1.22 * ns) * brenn / b; RY[platz] = HORIZONT + hoch * brenn / b;
  Mass[platz] = brenn / tief; Tiefe[platz] = tief; Da[platz] = 1;
}
// Eine leuchtende Linie entlang der Schiene: links oder rechts, dick in Metern
function schiene(rechts, start, ende, ton, dick, tiefer) {
  stiftAus(); stiftFarbe(ton);
  for (i = ende; i >= start; i--) {
    if (Da[i] === 1) {
      if (rechts === 1) gehe(RX[i], RY[i] - tiefer * Mass[i]); else gehe(LX[i], LY[i] - tiefer * Mass[i]);
      stiftDicke(dick * Mass[i] + 0.6); stiftAn();
    } else stiftAus();
  }
  stiftAus();
}
function flaeche(start, ende) {
  for (i = ende - 1; i >= start; i--) {
    if (Da[i] === 1 && Da[i + 1] === 1) {
      lx0 = LX[i]; ly0 = LY[i]; rx0 = RX[i] - lx0; ry0 = RY[i] - ly0; lx1 = LX[i + 1]; ly1 = LY[i + 1]; rx1 = RX[i + 1] - lx1; ry1 = RY[i + 1] - ly1;
      ax = lx1 + rx1 / 2 - lx0 - rx0 / 2; ay = ly1 + ry1 / 2 - ly0 - ry0 / 2; len = sqrt(ax * ax + ay * ay) + 0.01;
      a = abs(rx0 * ay - ry0 * ax) / len; b = abs(rx1 * ay - ry1 * ax) / len; if (b > a) a = b;
      if (a > 1) {
        bahnen = 1 + floor(a / 17); if (bahnen > 6) bahnen = 6;
        br = a / bahnen + 0.8; if (br > len * 1.5 + 3 && bahnen > 1) br = len * 1.5 + 3; stiftDicke(br);
        // An den Enden etwas kürzer, sonst stehen die runden Stiftenden über
        c = 0; d = 1; if (i === start) c = br / 2 / len; if (i === ende - 1) d = 1 - br / 2 / len; if (c > 0.5) c = 0.5; if (d < 0.5) d = 0.5;
        for (j = 1; j <= bahnen; j++) {
          o = (j - 0.5) / bahnen; stiftFarbe(GlasTon[Welt * 6 - 6 + floor(o * 6) + 1]);
          ax = lx0 + rx0 * o; ay = ly0 + ry0 * o; bx = lx1 + rx1 * o - ax; by = ly1 + ry1 * o - ay;
          gehe(ax + bx * c, ay + by * c); stiftAn(); gehe(ax + bx * d, ay + by * d); stiftAus();
        }
      }
    }
  }
}
function sprossen(start, ende, ton) {
  stiftFarbe(ton);
  for (i = ende; i >= start; i--) {
    if (Da[i] === 1 && Tiefe[i] < 62 && PunktArt[i + punktVersatz] % 2 === 1) {
      stiftDicke(0.12 * Mass[i] + 0.4); gehe(LX[i], LY[i]); stiftAn(); gehe(RX[i], RY[i]); stiftAus();
    }
  }
}
// Farbe abdunkeln oder aufhellen: jeder Anteil mal t, plus dazu. Ergebnis in b
function mische(ton, anteil, dazu) {
  b = floor(floor(ton / 65536) * anteil + dazu) * 65536 + floor(floor(ton / 256) % 256 * anteil + dazu) * 256 + floor(ton % 256 * anteil + dazu);
}
function maleBahn(nummer) {
  rechne(nummer);
  a = BahnArt[nummer]; e1 = NeonA[Welt]; e2 = NeonB[Welt];
  if (a > 0) { e1 = NeonB[Welt]; e2 = NeonA[Welt]; }
  if (a === 2) { e1 = 16762920; e2 = 16762920; }
  if (BahnBruch[nummer] === 1) { e2 = 10467583; if (zber[nummer - versatz] >= 0) { e1 = 16777215; e2 = 16777215; } }
  farbe = e1; f = e2;
  for (hub = BahnStueckBis[nummer]; hub >= BahnStueckVon[nummer]; hub--) {
    e1 = StueckVon[hub] - punktVersatz; e2 = StueckBis[hub] - punktVersatz;
    if (Da[e2] === 1 || Da[e1] === 1) {
      nah = Tiefe[e1] < SICHT * 0.38 || Da[e1] === 0;
      schiene(1, e1, e2, KantenTon[Welt], 0.3, 0.24);
      if (nah === 1) schiene(0, e1, e2, KantenTon[Welt], 0.2, 0.2);
      // Farbüberlagerung für das Neonleuchten: breit und dunkel, darüber kräftig, obenauf ein heller Kern
      if (nah === 1) { mische(farbe, 0.42, 0); schiene(0, e1, e2, b, 0.62, 0); schiene(1, e1, e2, b, 0.62, 0); mische(farbe, 0.68, 0); schiene(0, e1, e2, b, 0.4, 0); schiene(1, e1, e2, b, 0.4, 0); }
      flaeche(e1, e2);
      if (nah === 1) sprossen(e1, e2, f + HALB);
      if (BahnSchub[nummer] > 0) pfeile(e1, e2);
      schiene(0, e1, e2, farbe, 0.2, 0); schiene(1, e1, e2, farbe, 0.2, 0);
      if (nah === 1) { mische(farbe, 0.35, 165); schiene(0, e1, e2, b, 0.07, 0); schiene(1, e1, e2, b, 0.07, 0); }
    }
  }
}
// Pfeile auf den Schubstrecken
function pfeile(start, ende) {
  stiftFarbe(farbe);
  for (i = start + 1; i < start + 6 && i < ende; i++) {
    if (Da[i] === 1 && Da[i + 1] === 1) {
      stiftDicke(0.16 * Mass[i]);
      gehe(LX[i] * 0.8 + RX[i] * 0.2, LY[i] * 0.8 + RY[i] * 0.2); stiftAn();
      gehe((LX[i + 1] + RX[i + 1]) / 2, (LY[i + 1] + RY[i + 1]) / 2); gehe(LX[i] * 0.2 + RX[i] * 0.8, LY[i] * 0.2 + RY[i] * 0.8); stiftAus();
    }
  }
}
// Strich im Raum zwischen zwei Punkten der Karte, vorn an der Kamera abgeschnitten
function strich(x0, y0, z0, x1, y1, z1, dick) {
  ax = x0; ay = y0; az = z0; bx = x1; by = y1; bz = z1;
  da = (ax - kx) * blickX + (az - kz) * blickZ; db = (bx - kx) * blickX + (bz - kz) * blickZ;
  if (da < NAH && db < NAH) return;
  if (da < NAH) { o = (NAH - da) / (db - da); ax += (bx - ax) * o; ay += (by - ay) * o; az += (bz - az) * o; }
  if (db < NAH) { o = (NAH - db) / (da - db); bx += (ax - bx) * o; by += (ay - by) * o; bz += (az - bz) * o; }
  auge(ax, ay, az); gehe(px, py); a = ps; auge(bx, by, bz); stiftDicke(dick * (a + ps) / 2 + 0.5); stiftAn(); gehe(px, py); stiftAus();
}
// Dasselbe in Streckenkoordinaten
function stab(x0, y0, z0, x1, y1, z1, dick) {
  weg(x0); u = wx - sin(ww) * z0; w = wz + cos(ww) * z0; weg(x1);
  strich(u, y0, w, wx - sin(ww) * z1, y1, wz + cos(ww) * z1, dick);
}
// Was eine bewegliche Bahn trägt
function gestell(nummer) {
  k = nummer - versatz; stiftFarbe(NeonB[Welt] + HALB); wo = BahnMitteX[nummer] + zdx[k]; hub = BahnMitteY[nummer] + zdy[k]; f = BahnArt[nummer];
  if (f === 5) {
    e1 = BahnA[nummer]; e2 = BahnB[nummer]; d = BahnC[nummer];
    stab(e1, e2, -1.75, wo, hub - 0.3, -1.75, 0.1); stab(e1, e2, 1.75, wo, hub - 0.3, 1.75, 0.1);
    if (BahnArt[nummer - 1] === 5) return;
    for (i = 0; i < 16; i++) stab(e1 + d * cos(i * PI / 8), e2 - 0.3 + d * sin(i * PI / 8), -1.75, e1 + d * cos((i + 1) * PI / 8), e2 - 0.3 + d * sin((i + 1) * PI / 8), -1.75, 0.12);
    stab(e1, e2, -2, e1 - 3, -25, -2.6, 0.2); stab(e1, e2, -2, e1 + 3, -25, -2.6, 0.2); return;
  }
  if (f === 6) { stab(BahnMitteX[nummer], BahnMitteY[nummer] - 0.75, 0, BahnMitteX[nummer] + BahnA[nummer], BahnMitteY[nummer] + BahnB[nummer] - 0.75, 0, 0.12); stab(wo - 1.2, hub - 0.65, 0, wo + 1.2, hub - 0.65, 0, 0.5); return; }
  if (f === 8) {
    // Seile bis zum Drehpunkt. Der Bock steht nur auf der Seite, die der Kamera abgewandt ist
    e1 = BahnMitteX[nummer]; e2 = BahnMitteY[nummer] + BahnB[nummer]; d = (BahnX1[nummer] - BahnX0[nummer]) * 0.45;
    stab(e1, e2, -1.9, e1 - 4, -25, -2.6, 0.2); stab(e1, e2, -1.9, e1 + 4, -25, -2.6, 0.2);
    for (i = -1; i < 2; i += 2) {
      stab(e1, e2, i * 1.9, wo - d, hub, i * 1.3, 0.1); stab(e1, e2, i * 1.9, wo + d, hub, i * 1.3, 0.1);
    }
    stab(e1, e2, -1.9, e1, e2, 1.9, 0.3); return;
  }
  if (f === 2) {
    stiftFarbe(16762920);
    for (j = 0; j < 3; j++) { e1 = BahnX0[nummer] + 1 + j * (BahnX1[nummer] - BahnX0[nummer] - 2) / 2; w = j; for (i = 0; i < 4; i++) { klingel = j; stab(e1 - 0.45 + 0.9 * (i % 2), hub - 0.45 - i * (2 + zdy[k]) / 4, 0.9, e1 + 0.45 - 0.9 * (i % 2), hub - 0.45 - (i + 1) * (2 + zdy[k]) / 4, 0.9, 0.12); j = klingel; } }
    stab(BahnX0[nummer], BahnMitteY[nummer] - 2.45, 0, BahnX1[nummer], BahnMitteY[nummer] - 2.45, 0, 0.2); return;
  }
  if (f === 3) {
    d = BahnMitteX[nummer] + (BahnX1[nummer] - BahnX0[nummer]) * 0.85; lege(nummer, BahnMitteX[nummer] + (BahnX1[nummer] - BahnX0[nummer]) * 0.7, BahnMitteY[nummer] - 0.4); e1 = lx; e2 = ly;
    stab(e1, e2, 0, d, BahnMitteY[nummer] - 7, 0, 0.24); stab(d, BahnMitteY[nummer] - 7, 0, d, -25, 0, 0.4); return;
  }
  stab(wo, hub - 0.35, -1.9, wo, hub - 0.35, 1.9, 0.5); stab(wo, hub - 0.35, -1.8, wo - 1.6, -25, -1.8, 0.2); stab(wo, hub - 0.35, -1.8, wo + 1.6, -25, -1.8, 0.2);
}
// Helle Striche steigen aus zwei Düsenreihen auf
function maleWind(nummer) {
  d = SperreX[nummer]; e1 = SperreRadius[nummer]; e2 = SperreY[nummer] - 9;
  stiftFarbe(NeonB[Welt]);
  for (i = -1; i < 2; i += 2) stab(d - e1, e2, i * 1.8, d + e1, e2, i * 1.8, 0.12);
  mische(NeonB[Welt], 0.5, 120); f = b;
  for (i = 0; i < 26; i++) {
    s = (uhr * 11 + i * 4.7) % 12; stiftFarbe(f + HAUCH + HALB * (s > 8));
    wo = d + e1 * (i - 12.5) / 13; hub = (i % 3 - 1) * 1.6;
    if (wo > mx - 2) stab(wo, e2 + s, hub, wo, e2 + s + 2.6, hub, 0.2);
  }
}
function malePfosten(nummer) {
  if (SperreArt[nummer] === 3) { maleWind(nummer); return; }
  if (SperreArt[nummer] === 4) return;
  sperreLage(nummer); f = SperreArt[nummer]; wo = SperreX[nummer]; hub = SperreY[nummer]; d = o; klingel = py; s = px;
  e1 = hub + 3.9; e2 = hub - 3.7; if (f === 1) { e1 = hub; e2 = hub - 3.8; } if (f === 2) { e1 = hub; e2 = hub - 8.8; }
  stiftFarbe(16727895 + HAUCH); stab(wo, e2, -1.42, wo, e1, -1.42, 0.5); stab(wo, e2, 1.42, wo, e1, 1.42, 0.5);
  stiftFarbe(16727895); stab(wo, e2, -1.42, wo, e1, -1.42, 0.16); stab(wo, e2, 1.42, wo, e1, 1.42, 0.16);
  if (f === 0) return;
  stab(wo, hub, -1.5, wo, hub, 1.5, 0.26);
  if (f === 2) { stab(wo, hub, 0, s, klingel, 0, 0.16); return; }
  y = SperreRadius[nummer] + 0.15;
  stiftFarbe(16727895 + HALB); stab(wo - cos(d) * y, hub - sin(d) * y, 0, wo + cos(d) * y, hub + sin(d) * y, 0, 1.3);
  stiftFarbe(16740496); stab(wo - cos(d) * y, hub - sin(d) * y, -0.4, wo + cos(d) * y, hub + sin(d) * y, -0.4, 0.42);
  stiftFarbe(16764108); stab(wo - cos(d) * y, hub - sin(d) * y, -0.5, wo + cos(d) * y, hub + sin(d) * y, -0.5, 0.08);
}
function maleSpur() {
  if (Tot === 0) {
    weg(mx); c = cos(ww); n = sin(ww); a = -1.1 * cos(mw) - 0.42 * sin(mw);
    SpurX.vorn(wx + c * a - n * mz); SpurY.vorn(my - 1.1 * sin(mw) + 0.42 * cos(mw)); SpurZ.vorn(wz + n * a + c * mz);
  }
  while (SpurX.length > 16) { SpurX.entferne(17); SpurY.entferne(17); SpurZ.entferne(17); }
  mische(NeonRad, 0.55, 0); stiftFarbe(b);
  for (i = 2; i <= SpurX.length; i++) strich(SpurX[i - 1], SpurY[i - 1], SpurZ[i - 1], SpurX[i], SpurY[i], SpurZ[i], 0.2);
  stiftFarbe(NeonRad);
  for (i = 2; i <= SpurX.length; i++) {
    strich(SpurX[i - 1], SpurY[i - 1], SpurZ[i - 1], SpurX[i], SpurY[i], SpurZ[i], 0.09);
  }
}
function maleDinge() {
  for (i = LevelScheibeBis[Strecke]; i >= LevelScheibeVon[Strecke]; i--) if (ScheibeX[i] > mx - 3 && ScheibeX[i] < mx + SICHT && ScheibeWeg[i - LevelScheibeVon[Strecke] + 1] === 0) {
    ort(ScheibeX[i], ScheibeY[i], 0);
    if (pd > 3 && abs(px) < 280) { kostuem('scheibe'); effektFarbe(ScheibenTon[Welt]); effektGeist(pd / 2.4); groesse(ps * 5); gehe(px, py); stemple(); }
  }
  for (i = LevelSperreBis[Strecke]; i >= LevelSperreVon[Strecke]; i--) if (SperreX[i] > mx - 5 && SperreX[i] < mx + SICHT && !(SperreArt[i] === 1 || SperreArt[i] === 3)) {
    if (SperreArt[i] === 4) {
      ort(SperreX[i], SperreY[i], 0);
      if (pd > 3 && abs(px) < 300) { kostuem('tor'); effektFarbe(-79); effektGeist(pd / 2.4); groesse(ps * 10 * SperreRadius[i] / 4.6 * (1 + 0.04 * sin(uhr * 6))); gehe(px, py); stemple(); }
    } else {
    sperreLage(i); klingel = o; ort(px, py, 0);
    if (pd > 3 && abs(px) < 260) { kostuem('walze'); effektFarbe(0); effektGeist(pd / 2.4); groesse(ps * 5 * SperreRadius[i] / 1.15); richte(90 + 20 * (SperreArt[i] === 2) * sin(klingel)); gehe(px, py); stemple(); } }
  }
  richte(90); effektFarbe(0);
  for (i = LevelSteinBis[Strecke]; i >= steinNr; i--) if (SteinX[i] < mx + 95 && SteinWeg[i - LevelSteinVon[Strecke] + 1] === 0) {
    ort(SteinX[i], SteinY[i] + sin(uhr * 3 + SteinX[i]) * 0.08, 0);
    if (pd > 2 && abs(px) < 245 && abs(py) < 190) { kostuem(verbinde('stein', floor(uhr * 9 + SteinX[i]) % 6 + 1)); effektGeist(pd / 2 - 10); groesse(ps * 5); gehe(px, py); stemple(); }
  }
  if (ziel < mx + SICHT && ziel > mx - 4) { ort(ziel, zielY + 2.2, 0); if (pd > 3) { kostuem('tor'); effektFarbe(ScheibenTon[Welt]); effektGeist(pd / 2.4); groesse(ps * 10); gehe(px, py); stemple(); } }
}
function male() {
  uhr += dt; kamera(); wische(); maleHimmel(); stiftmodus();
  letzte = nr; while (letzte < bis && BahnX0[letzte + 1] < mx + SICHT) letzte++;
  for (schritte = letzte; schritte >= nr; schritte--) {
    if (zweg[schritte - versatz] === 0 && BahnEnde[schritte] > mx - 9) {
      if (BahnArt[schritte] > 0 && BahnX0[schritte] < mx + 80) gestell(schritte);
      maleBahn(schritte);
    }
  }
  for (schritte = LevelSperreBis[Strecke]; schritte >= LevelSperreVon[Strecke]; schritte--) if (SperreX[schritte] + SperreRadius[schritte] * (SperreArt[schritte] === 3) > mx - 5 && SperreX[schritte] < mx + 100) malePfosten(schritte);
  maleSpur();
  maleDinge();
  // Lichtfleck: zeigt in der Luft, wo man landet
  if (grundDa === 1 && kreis === 0 && Tot === 0) {
    ort(mx, grundY + 0.05, mz * (boden === 1)); kostuem('fleck'); effektFarbe(Farbton); b = my - grundY - MITTE; if (b < 0) b = 0; effektGeist(100 - 80 / (1 + b * 0.06)); groesse(ps * 4 * (1 + b * 0.05)); gehe(px, py); stemple();
  }
  maleSplitter();
  effektFarbe(0); effektGeist(0);
  // Motorrad: eigene Figur, sie liegt über dem Stiftbild
  weg(mx); u = wx; w = wz; e1 = ww; weg(mx + 3); b = ww; weg(mx - 3); b = (b - ww) / 6 * mv * 2.6 * (boden === 1); if (b > 0.5) b = 0.5; if (b < -0.5) b = -0.5;
  neig += (b - neig) * 5 * dt;
  auge(u - sin(e1) * mz + cos(e1) * sin(mw) * druck, my - cos(mw) * druck, w + cos(e1) * mz);
  RadX = px; RadY = py; RadGross = ps / MASS * 100; RadWinkel = mw * 180 / PI; RadNeigung = neig * 40; RadDa = !(Tot === 1 || Tot === 2 || Tot === 4);
}

// ------------------------------------------------------------ Ablauf

function faerbe(nummer) {
  Farbton = RadTon[nummer]; NeonRad = RadNeon[nummer];
}
function menue() { ladeStrecke(45); mv = 11; Seite = 'menue'; Tipp = ''; Ruf = ''; faerbe(Rad); Modell = MeinModell; Probe = Rad; }
function starte() {
  if (Endlos === 1) ladeStrecke(40 + zufall(1, 4)); else ladeStrecke(Level);
  faerbe(Rad); Modell = MeinModell; Seite = 'fahrt'; Ruf = ''; Tipp = ''; sperre = 1; tippStufe = 0; Neu = 0;
  if (probiert < 3 && Offen < 2) { tippStufe = 1; Tipp = 'start'; }
}
function beende() {
  probiert++; Kristalle += Steine; Seite = 'ende'; Tipp = ''; Ruf = '';
  if (Endlos === 1) { Punkte += floor(mx / 10); if (Punkte > Rekord) { Rekord = Punkte; Neu = 1; } } else if (Gewonnen === 1 && Level > Offen) Offen = Level;
}
// Kurz vor einem neuen Teil steht einmal da, was zu tun ist
function hinweis() {
  if (tippStufe === 1 && Gas === 1 && mv > 14) { tippStufe = 2; Tipp = ''; }
  if (tippStufe === 2 && boden === 0 && luft > 0.15) { tippStufe = 3; Tipp = 'salto'; }
  if (tippStufe > 0) return;
  if (tippZeit > 0) { tippZeit -= dt; if (tippZeit <= 0) Tipp = ''; }
  if (tippNr <= LevelTippBis[Strecke]) if (TippX[tippNr] < mx + 18) {
    if (!enthaelt('Kennt', TippName[tippNr])) { Tipp = TippName[tippNr]; Kennt.push(Tipp); tippZeit = 2.6; }
    tippNr++;
  }
}
function kaufe() {
  a = 0; if (FarbeDa[Probe] === 0) a += FarbePreis[Probe]; if (ModellDa[Modell] === 0) a += ModellPreis[Modell];
  if (a > Kristalle) { sende('Riss'); return; }
  if (a > 0) sende('Schub');
  Kristalle -= a; FarbeDa[Probe] = 1; ModellDa[Modell] = 1; Rad = Probe; MeinModell = Modell;
}
// Spielstand als Zahl: geschaffte Level, Kristalle, Farben, Fahrzeuge, Prüfzahl
function baueCode() {
  a = 0; for (i = 8; i > 0; i--) a = a * 2 + FarbeDa[i];
  b = 0; for (i = 3; i > 0; i--) b = b * 2 + ModellDa[i];
  c = Kristalle; if (c > 99999) c = 99999;
  Code = verbinde(100 + Offen, verbinde(100000 + c, verbinde(100 + a, b)));
  o = 7; for (i = 1; i <= zeichenAnzahl(Code); i++) o = (o * 3 + zeichen(i, Code)) % 97;
  Code = verbinde(Code, 10 + o % 90);
}
function liesCode(eingabe) {
  CodeGut = 0;
  if (!(zeichenAnzahl(eingabe) === 15)) return;
  o = 7; for (i = 1; i < 14; i++) o = (o * 3 + zeichen(i, eingabe)) % 97;
  if (!(verbinde(zeichen(14, eingabe), zeichen(15, eingabe)) === 10 + o % 90)) return;
  a = zeichen(2, eingabe) * 10 + zeichen(3, eingabe); if (a > 40) return;
  CodeGut = 1; Offen = a; Level = a + 1; if (Level > 40) Level = 40;
  Kristalle = 0; for (i = 5; i < 10; i++) Kristalle = Kristalle * 10 + zeichen(i, eingabe);
  a = zeichen(10, eingabe) * 100 + zeichen(11, eingabe) * 10 + zeichen(12, eingabe) - 100;
  for (i = 1; i <= 8; i++) { FarbeDa[i] = a % 2; a = floor(a / 2); }
  a = zeichen(13, eingabe) + 0;
  for (i = 1; i <= 3; i++) { ModellDa[i] = a % 2; a = floor(a / 2); }
  FarbeDa[1] = 1; ModellDa[1] = 1; Rad = 1; MeinModell = 1;
}
function tue(was) {
  sende('Tipp');
  if (was === 1 && Level > 1) { Level--; }
  if (was === 2 && Level < 40 && Level <= Offen) Level++;
  if (was === 3) { Endlos = 0; starte(); }
  if (was === 4) { Endlos = 1; starte(); }
  if (was === 5) { Seite = 'garage'; Probe = Rad; Modell = MeinModell; }
  if (was === 6) { baueCode(); Seite = 'code'; }
  if (was === 7) TonAn = 1 - TonAn;
  if (was === 9 || was === 10) { Probe += (was === 10) * 2 - 1; if (Probe < 1) Probe = 8; if (Probe > 8) Probe = 1; faerbe(Probe); }
  if (was === 11 || was === 12) { Modell += (was === 12) * 2 - 1; if (Modell < 1) Modell = 3; if (Modell > 3) Modell = 1; }
  if (was === 13) kaufe();
  if (was === 15) menue();
  if (was === 16) Seite = 'halt';
  if (was === 17) { Seite = 'fahrt'; sperre = 1; }
  if (was === 18) menue();
  if (was === 19) { if (Endlos === 0 && Gewonnen === 1) { if (Level < 40) Level++; else Endlos = 1; } starte(); }
  if (was === 20) starte();
  Aktion = 0;
}
function rechneBild() {
  if (Seite === 'halt') return;
  schritte = runde(dt * 60); if (schritte < 1) schritte = 1; if (schritte > 4) schritte = 4;
  if (Testlauf > 0) schritte = 2;
  dt = schritte / 60; klingel = schritte;
  if (Seite === 'fahrt') {
    if (danach === 0 || Gewonnen === 1) wiederhole(schritte, () => { if (Gewonnen === 1) { mv = mv * (1 - 2.2 * DT); schritt(0); } else schritt(Gas); });
    dt = klingel / 60;
    if (Tot > 0 || Gewonnen === 1) danach += dt;
    hinweis();
    if (rufZeit > 0) { rufZeit -= dt; if (rufZeit <= 0) Ruf = ''; }
    if (Endlos === 1) { a = floor(mx / 700) % 4 + 1; if (!(a === Welt)) { Welt = a; sende('Welt'); } Stand = Punkte + floor(mx / 10); } else Stand = Punkte;
    Weit = mx / ziel; if (Weit > 1) Weit = 1; if (Weit < 0) Weit = 0;
    if (danach > 1.1) beende();
  } else if (!(Seite === 'ende')) {
    wiederhole(schritte, () => { schritt(mv < 12); });
    dt = klingel / 60;
    if (mx > ziel || Tot > 0) { ladeStrecke(45); mv = 11; }
  }
  if (Testlauf < 2) male();                         // der Test rechnet ohne Bild
}
wenn('flagge', () => {
  verstecke(); stiftAus(); wische();
  Testlauf = 0; Offen = 0; Level = 1; Kristalle = 0; Rad = 1; MeinModell = 1; Modell = 1; Probe = 1; Rekord = 0; Endlos = 0; TonAn = 1; probiert = 0; Kennt.leere(); Aktion = 0; Gas = 0; rufZeit = 0; SICHT = 118; lahm = 0.033;
  for (i = 1; i <= 8; i++) FarbeDa[i] = i === 1;
  for (i = 1; i <= 3; i++) ModellDa[i] = i === 1;
  menue(); sende('Aufbau'); stoppuhrNull(); vorher = 0;
  while (true) {
    dt = stoppuhr() - vorher; vorher = stoppuhr();
    // Ruckelt es auf einem langsamen Gerät, reicht die Sicht weniger weit
    if (dt < 0.3) lahm += (dt - lahm) * 0.03;
    if (lahm > 0.048 && SICHT > 60) { SICHT -= 20; lahm = 0.033; }
    if (!(Aktion === 0)) { if (Aktion === 21) { frage('Dein Code (15 Ziffern):'); liesCode(antwort()); if (CodeGut === 1) menue(); else Tipp = 'falsch'; Aktion = 0; vorher = stoppuhr(); } else tue(Aktion); }
    if (Testlauf === 0) Gas = maus() || taste('space') || taste('up arrow');
    if (sperre === 1) { if (Gas === 0) sperre = 0; Gas = 0; }
    rechneBild();
    if (Testlauf < 2) sende('Bild');
  }
});
