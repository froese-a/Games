// Baut „Rider 3D.sb3“: node baue.mjs [Zieldatei]     (braucht acorn, jszip, sharp und playwright)
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import JSZip from 'jszip';
import sharp from 'sharp';
import { Welt, uebersetze } from './sprache.mjs';
import { alsListen } from './strecken.mjs';
import { erzeuge, WINKEL } from './bilder.mjs';
import { klaenge } from './klaenge.mjs';

const ziel = process.argv[2] || new URL('rider-3d.sb3', import.meta.url), zwischen = process.env.BILDER;
const hex = (h) => parseInt(h.slice(1), 16), misch = (a, b, t) => { const x = hex(a), y = hex(b); return [16, 8, 0].reduce((s, v) => s + (Math.round(((x >> v) & 255) * (1 - t) + ((y >> v) & 255) * t) << v), 0); };

const bilder = zwischen && fs.existsSync(zwischen) ? JSON.parse(fs.readFileSync(zwischen)) : await erzeuge();
if (zwischen) fs.writeFileSync(zwischen, JSON.stringify(bilder));
// 256 Farben je Bild reichen und machen die Datei viermal kleiner
await Promise.all([...bilder.fahrzeuge, ...Object.values(bilder.figuren).flat()].map(async (b) => { b.png = (await sharp(Buffer.from(b.png, 'base64')).png({ palette: true, quality: 92, effort: 8, dither: .8 }).toBuffer()).toString('base64'); }));
const toene = klaenge();

const w = new Welt();
for (const [n, l] of Object.entries(alsListen())) w.liste(n, l);
const FARBEN = [['#ff2e9a', '#22d3ff', '#05030f'], ['#12ffc4', '#2f8bff', '#010a10'], ['#ff7a1a', '#ff2f5e', '#0c0308'], ['#8f7bff', '#6ff0ff', '#02040f']];
w.liste('NeonA', FARBEN.map((f) => hex(f[0]))); w.liste('NeonB', FARBEN.map((f) => hex(f[1])));
// Sechs Töne quer über das Glas der Bahn, der dritte ist ein Lichtstreifen
w.liste('GlasTon', FARBEN.flatMap(([a, b, c]) => [[a, .08], [a, .11], [b, .2], [b, .13], [a, .09], [a, .13]].map(([f, t]) => misch(c, f, t) )));
w.liste('KantenTon', FARBEN.map(([a, b, c]) => misch(c, b, .42)));
const ton = (grad) => Math.round((grad - 191) / 3.6 * 2 * 10) / 10;                       // Farbeffekt, der Blau (191°) auf diesen Farbwinkel dreht
w.liste('SaeulenTon', [325, 194, 257, 163, 205, 80, 29, 352, 48, 233, 187, 284].map(ton));
w.liste('ScheibenTon', [191, 212, 346, 187].map(ton));
w.liste('RadTon', [...[191, 155, 36, 229, 348, 275, 78].map(ton), 999]); w.liste('RadNeon', ['#2fd8ff', '#1fffa0', '#ffa51f', '#3f63ff', '#ff2350', '#b44dff', '#b6ff2e', '#ffffff'].map(hex));
w.liste('FarbePreis', [0, 40, 80, 140, 220, 320, 450, 700]); w.liste('ModellPreis', [0, 150, 400]);
w.liste('FarbeDa', [1, 0, 0, 0, 0, 0, 0, 0]); w.liste('ModellDa', [1, 0, 0]); w.liste('Kennt', []); w.liste('Leiter', [0, 2, 4, 7, 9, 12, 14, 16]);
let saat = 77; const r = () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; }, sechzig = (f) => Array.from({ length: 60 }, f);
w.liste('SaeuleWo', sechzig(() => Math.round(r() * 80) / 10)); w.liste('SaeuleSeite', sechzig(() => Math.round((17 + r() ** 1.5 * 34) * 10) / 10)); w.liste('SaeuleBild', sechzig(() => 1 + Math.floor(r() * 4))); w.liste('SaeuleFarbe', sechzig(() => 1 + Math.floor(r() * 3)));
const nach = (g) => { let b = 0, best = 999; WINKEL.forEach((x, i) => { const d = Math.abs(((x - g) % 360 + 540) % 360 - 180); if (d < best) { best = d; b = i + 1; } }); return b; };
w.liste('BildNr', Array.from({ length: 360 }, (_, g) => nach(g))); w.konst.set('BILDER', WINKEL.length);
const ORTE = { 1: [65, 74], 2: [211, 74], 3: [138, 24], 4: [138, -20], 5: [93, -60], 6: [183, -60], 7: [138, -100], 8: [138, -100], 9: [65, 38], 10: [211, 38], 11: [65, -2], 12: [211, -2], 13: [138, -68], 14: [0, 0], 15: [138, -110], 16: [217, 146], 17: [138, 20], 18: [138, -110], 19: [138, -34], 20: [138, -34], 21: [138, -30], 22: [138, -12], 23: [138, -68], 24: [138, -74] };
w.liste('KnopfX', Array.from({ length: 24 }, (_, i) => ORTE[i + 1][0])); w.liste('KnopfY', Array.from({ length: 24 }, (_, i) => ORTE[i + 1][1]));
for (const [n, v] of Object.entries({ Seite: 'menue', Aktion: 0, Gas: 0, Testlauf: 0, Strecke: 0, Welt: 1, Level: 1, Offen: 0, Endlos: 0, Punkte: 0, Stand: 0, Steine: 0, Salti: 0, Kristalle: 0, Rekord: 0, Neu: 0, Tot: 0, Gewonnen: 0, Weit: 0, TonAn: 1, Rad: 1, Probe: 1, Modell: 1, MeinModell: 1, Farbton: 0, NeonRad: 0, Tipp: '', Ruf: '', RufPlus: 0, Code: '', CodeGut: 0, RadX: 0, RadY: 0, RadGross: 0, RadWinkel: 0, RadNeigung: 0, RadDa: 0, mx: 0, my: 0, mz: 0, mw: 0, mv: 0 })) w.variable(n, v);

const zip = new JSZip(), md5 = (b) => createHash('md5').update(b).digest('hex');
const lege = (daten, art) => { const id = md5(daten); zip.file(`${id}.${art}`, daten); return id; };
const kostuem = (b) => { const id = lege(Buffer.from(b.png, 'base64'), 'png'); return { name: b.name, bitmapResolution: 2, dataFormat: 'png', assetId: id, md5ext: id + '.png', rotationCenterX: b.x, rotationCenterY: b.y }; };
const ton2 = (n) => Object.entries(toene[n] || {}).map(([name, t]) => { const id = lege(t.daten, 'wav'); return { name, assetId: id, dataFormat: 'wav', format: '', rate: t.rate, sampleCount: t.anzahl, md5ext: id + '.wav' }; });
bilder.figuren.Fahrzeug = bilder.fahrzeuge.map((b, i) => ({ ...b, name: `${['Klinge', 'Kreuzer', 'Buggy'][Math.floor(i / WINKEL.length)]} ${WINKEL[i % WINKEL.length]}°` }));
const leer = [bilder.figuren.Fahrt.find((b) => b.name === 'klein')];

const FIGUREN = [['Fahrt', 'fahrt'], ['Fahrzeug', 'rad'], ['Farbschleier', 'schleier'], ['Fortschritt', 'balken'], ['Knopf', 'knopf'], ['Schrift', 'schrift'], ['Ziffer', 'ziffer'], ['Töne', 'toene'], ['Motor', 'motor'], ['Musik', 'musik']];
const targets = FIGUREN.map(([name, datei], i) => ({
  isStage: false, name, ...uebersetze(fs.readFileSync(new URL(`programm/${datei}.js`, import.meta.url), 'utf8'), w), broadcasts: {}, comments: {},
  currentCostume: 0, costumes: (bilder.figuren[name] || leer).map(kostuem), sounds: ton2(name), volume: 100, layerOrder: i + 1, visible: false, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around',
}));
targets.unshift({
  isStage: true, name: 'Stage', variables: Object.fromEntries([...w.vars].map(([n, v]) => [v.id, [n, v.wert]])), lists: Object.fromEntries([...w.listen].map(([n, l]) => [l.id, [n, l.werte]])), broadcasts: Object.fromEntries([...w.nachrichten].map(([n, id]) => [id, n])),
  blocks: {}, comments: { info: { blockId: null, x: 40, y: 40, width: 420, height: 260, minimized: false, text: 'Rider 3D für Scratch\n\nSteuerung: Maustaste, Finger oder Leertaste. Am Boden halten = Gas, in der Luft halten = Salto.\n\nFahrt: Physik und 3D-Bild mit dem Stift\nFahrzeug: vorgerenderte Glas-Modelle\nFarbschleier: Farbüberlagerung über dem ganzen Bild\nKnopf, Schrift, Ziffer: Menüs' } },
  currentCostume: 0, costumes: bilder.figuren['Bühne'].map(kostuem), sounds: [], volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null,
});
const projekt = JSON.stringify({ targets, monitors: [], extensions: ['pen'], meta: { semver: '3.0.0', vm: '5.0.300', agent: 'rider-3d-scratch' } });
zip.file('project.json', projekt);
const datei = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });
fs.writeFileSync(ziel, datei);
console.log(`project.json ${(projekt.length / 1e6).toFixed(2)} MB, Datei ${(datei.length / 1e6).toFixed(2)} MB, Blöcke ${targets.reduce((s, t) => s + Object.keys(t.blocks).length, 0)}`);
