const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const Suche = require('../suche.js');
const wurzel = path.join(__dirname, '..');
const SPIELE = new Function(fs.readFileSync(path.join(wurzel, 'spiele.js'), 'utf8') + '; return SPIELE;')();
const ids = (...a) => Suche.finde(SPIELE, ...a).map((s) => s.id).sort();

test('ohne Eingabe kommen alle Spiele', () => assert.equal(ids('', '').length, SPIELE.length));
test('Name, Groß- und Kleinschreibung egal', () => assert.deepEqual(ids('FARM', ''), ['farm-tycoon']));
test('Suchworte und Wortteile', () => assert.deepEqual(ids('bauern', ''), ['farm-tycoon']));
test('Umlaute in beiden Schreibweisen', () => {
  assert.deepEqual(ids('hügel', ''), ['ridge-rascals']);
  assert.deepEqual(ids('huegel', ''), ['ridge-rascals']);
});
test('Kategorie', () => assert.deepEqual(ids('', 'Autos'), ['fast-and-life', 'ridge-rascals']));
test('Suche und Kategorie zusammen', () => {
  assert.deepEqual(ids('auto', '3D'), ['fast-and-life']);
  assert.deepEqual(ids('farm', 'Autos'), []);
});
test('jedes Spiel ist vollständig und seine Dateien sind da', () => {
  assert.equal(new Set(SPIELE.map((s) => s.id)).size, SPIELE.length);
  for (const s of SPIELE) {
    assert.ok(s.name && s.text && s.bildtext && s.kategorien.length, s.id);
    assert.ok(fs.existsSync(path.join(wurzel, s.bild)), s.bild);
    if (!/^https:/.test(s.adresse)) assert.ok(fs.existsSync(path.join(wurzel, s.adresse)), s.adresse);
  }
});
