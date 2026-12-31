// Testfahrer: rechnet voraus und sucht für jede Strecke eine Fahrt bis ins Ziel. Ergebnis: Finger an/aus je Bild (30 je Sekunde).
import { fahrt } from './strecken.mjs';
const WEISEN = [{ n: 0 }, ...[12, 30, 54, 84, 120].map((n) => ({ n, halten: false })), ...[34, 44, 54, 64, 80, 96].map((n) => ({ n, halten: true })), ...[17, 14, 11, 8].map((v) => ({ n: 0, v })), ...[0, 12, 24, 40].map((n) => ({ n, halten: true, v: -1 }))];
const gas = (f, w, i) => (i < w.n ? !!w.halten : f.rad.boden && f.rad.v < (w.v ?? 99));
function voraus(f, w, schritte) {
  const k = f.kopie();
  let frueh = 0;
  for (let i = 0; i < schritte && !k.gewonnen; i += 2) {
    const g = gas(k, w, i);
    k.schritt(g); k.schritt(g); k.ereignisse.length = 0;
    if (k.tot) return i;
    if (i === 58) frueh = k.rad.x - f.rad.x;
  }
  return 1000 + frueh * 4 + k.rad.x - f.rad.x + (k.gewonnen ? 1000 : 0);
}
export function fahre(was, sekunden = 400) {
  const f = fahrt(was), eingabe = [0], spur = [];
  f.schritt(false); f.schritt(false); spur.push([f.rad.x, f.rad.y, f.rad.w, f.rad.v]);       // im ersten Bild zählt der Finger noch nicht, er liegt auf „Fahren“
  for (let i = 0; i < sekunden * 5 && !f.tot && !f.gewonnen; i++) {
    let best = null;
    for (const w of WEISEN) { const t = voraus(f, w, 210); if (!best || t > best.t) best = { t, w }; if (w === WEISEN[0] && t > 1012) break; }
    for (let k = 0; k < 12 && !f.tot && !f.gewonnen; k += 2) { const g = gas(f, best.w, k); f.schritt(g); f.schritt(g); eingabe.push(g ? 1 : 0); spur.push([f.rad.x, f.rad.y, f.rad.w, f.rad.v]); }
  }
  return { f, eingabe, spur };
}
