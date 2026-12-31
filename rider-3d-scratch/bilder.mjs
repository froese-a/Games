// Erzeugt alle Kostüme: Fahrzeuge aus three.js, der Rest auf einer Leinwand gezeichnet.
import fs from 'node:fs';
import { TEXTE } from './englisch.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const lies = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

// Nah an der Waagerechten feiner, sonst in Schritten von 8 Grad
export const WINKEL = [...Array.from({ length: 23 }, (_, i) => -44 + i * 4), ...Array.from({ length: 33 }, (_, i) => 52 + i * 8)];

export async function erzeuge() {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), s = await b.newPage();
  s.on('pageerror', (e) => { throw e; }); s.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  await s.setContent('<body></body>');
  await s.addScriptTag({ content: lies('../rider-3d/three.min.js') });
  await s.addScriptTag({ content: lies('../rider-3d/logik.js') });
  const welt = lies('../rider-3d/welt.js'), stelle = '    RAEDER, FARBEN,\n    starte(leinwand)';
  if (!welt.includes(stelle)) throw new Error('welt.js hat sich geändert');
  await s.addScriptTag({ content: welt.replace(stelle, '    glas, schliff, facetten, motorrad, U,\n' + stelle) });
  await s.addScriptTag({ content: lies('modelle.js') });
  await s.addScriptTag({ content: lies('zeichnen.js') });
  const schrift = fs.readFileSync(new URL('../schrift/mona-sans.woff2', import.meta.url)).toString('base64');
  const fahrzeuge = await s.evaluate(([w, d]) => rendereFahrzeuge(w, d), [WINKEL, 2]);
  const rest = await s.evaluate(([f, t]) => zeichneAlles(f, t), [schrift, TEXTE]);
  await b.close();
  return { fahrzeuge, ...rest };
}
