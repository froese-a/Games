// Fährt die Level im echten Scratch-Kern (scratch-vm) nach und prüft, dass jedes ins Ziel kommt.
//   node pruefe.mjs [erstes Level] [letztes Level]     ohne Angaben alle 40, aufgeteilt auf vier Prozesse
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { fahre } from './testfahrer.mjs';

if (!process.argv[2]) {
  const ergebnis = await Promise.all([1, 11, 21, 31].map((a) => new Promise((f) => spawn(process.execPath, [fileURLToPath(import.meta.url), a, a + 9], { stdio: 'inherit' }).on('exit', f))));
  process.exit(ergebnis.some((c) => c) ? 1 : 0);
}
const schreibe = (t) => fs.writeSync(1, t + '\n');
console.log = console.warn = console.error = () => {};          // scratch-vm meldet jedes Bild, das ohne Grafik nicht lädt
const r = createRequire(import.meta.url), VM = r('scratch-vm'), { ScratchStorage } = r('scratch-storage');
const vm = new VM(); vm.attachStorage(new ScratchStorage());
await vm.loadProject(fs.readFileSync(new URL('rider-3d.sb3', import.meta.url)));
// Ohne Grafik wüsste der Kern nicht, wann ein Bild fertig ist: nach jedem Durchlauf
let gefragt = 0; Object.defineProperty(vm.runtime, 'redrawRequested', { get: () => gefragt++ > 0, set: () => { gefragt = 0; } });
vm.runtime.currentStepTime = 1000 / 30;
const v = (n) => vm.runtime.targets.map((t) => t.lookupVariableByNameAndType(n, '')).find(Boolean), bild = (n = 1) => { while (n--) vm.runtime._step(); };
vm.greenFlag(); bild(10); v('TestMode').value = 2; bild(3);
let fehler = 0;
for (let l = +process.argv[2]; l <= +process.argv[3]; l++) {
  const { f, eingabe } = fahre({ level: l - 1, welt: 0 });
  v('Unlocked').value = 40; v('Level').value = l; v('Action').value = 3; v('Throttle').value = 0; bild();
  for (const g of [...eingabe.slice(1), 1, 1, 1, 1]) { v('Throttle').value = g; bild(); if (v('Crashed').value > 0 || +v('Won').value === 1) break; }
  const gut = f.gewonnen && +v('Won').value === 1 && +v('Score').value === f.punkte;
  if (!gut) fehler = 1;
  schreibe(`${gut ? 'ok    ' : 'FEHLER'} Level ${l}, ${v('Score').value} Punkte`);
  v('Action').value = 18; bild();
}
process.exit(fehler);
