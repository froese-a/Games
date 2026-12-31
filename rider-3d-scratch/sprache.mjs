// Übersetzt eine kleine Teilmenge von JavaScript (programm/*.js) in Scratch-Blöcke.
//   let x = 0            Variable            const N = 5         wird beim Übersetzen eingesetzt
//   function f(a) {}     eigener Block (läuft ohne Bildaktualisierung), return = „stoppe dieses Skript“
//   liste[i]             Element, Zählung ab 1 wie in Scratch
//   wenn('flagge', () => {...})   Skript mit Kopfblock
// Winkel stehen im Programm in Bogenmaß, sin/cos rechnen in Grad um.
import { parse } from 'acorn';

const GRAD = 180 / Math.PI;
const RECHNEN = { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide', '%': 'mod' };
const MATHE = { abs: 'abs', floor: 'floor', ceil: 'ceiling', sqrt: 'sqrt', ln: 'ln', exp: 'e ^', sinGrad: 'sin', cosGrad: 'cos', atanGrad: 'atan' };
// Blöcke ohne Rückgabe: [Opcode, [Eingaben], {Felder}]. Eingabe: Name:Art, Art n Zahl, s Text, menü:Opcode:Feld
const BEFEHLE = {
  warte: ['control_wait', ['DURATION:n']], klone: ['control_create_clone_of', ['CLONE_OPTION:m:control_create_clone_of_menu:CLONE_OPTION']], loescheKlon: ['control_delete_this_clone', []],
  zeige: ['looks_show', []], verstecke: ['looks_hide', []], kostuem: ['looks_switchcostumeto', ['COSTUME:m:looks_costume:COSTUME']], buehnenbild: ['looks_switchbackdropto', ['BACKDROP:m:looks_backdrops:BACKDROP']],
  groesse: ['looks_setsizeto', ['SIZE:n']], effektFarbe: ['looks_seteffectto', ['VALUE:n'], { EFFECT: 'COLOR' }], effektGeist: ['looks_seteffectto', ['VALUE:n'], { EFFECT: 'GHOST' }], effektHell: ['looks_seteffectto', ['VALUE:n'], { EFFECT: 'BRIGHTNESS' }],
  nachVorn: ['looks_gotofrontback', [], { FRONT_BACK: 'front' }], nachHinten: ['looks_gotofrontback', [], { FRONT_BACK: 'back' }], ebenen: ['looks_goforwardbackwardlayers', ['NUM:n'], { FORWARD_BACKWARD: 'forward' }],
  gehe: ['motion_gotoxy', ['X:n', 'Y:n']], richte: ['motion_pointindirection', ['DIRECTION:n']],
  wische: ['pen_clear', []], stemple: ['pen_stamp', []], stiftAn: ['pen_penDown', []], stiftAus: ['pen_penUp', []], stiftFarbe: ['pen_setPenColorToColor', ['COLOR:c']], stiftDicke: ['pen_setPenSizeTo', ['SIZE:n']],
  klang: ['sound_play', ['SOUND_MENU:m:sound_sounds_menu:SOUND_MENU']], klangGanz: ['sound_playuntildone', ['SOUND_MENU:m:sound_sounds_menu:SOUND_MENU']], tonhoehe: ['sound_seteffectto', ['VALUE:n'], { EFFECT: 'PITCH' }], lautstaerke: ['sound_setvolumeto', ['VOLUME:n']], stummDiese: ['sound_stopallsounds', []],
  frage: ['sensing_askandwait', ['QUESTION:s']], stoppuhrNull: ['sensing_resettimer', []],
};
const WERTE = { maus: ['sensing_mousedown', 'b'], stoppuhr: ['sensing_timer', 'n'], antwort: ['sensing_answer', 'n'], zeichenAnzahl: ['operator_length', 'n', ['STRING:s']], zeichen: ['operator_letter_of', 'n', ['LETTER:n', 'STRING:s']], verbinde: ['operator_join', 'n', ['STRING1:s', 'STRING2:s']], zufall: ['operator_random', 'n', ['FROM:n', 'TO:n']], runde: ['operator_round', 'n', ['NUM:n']], taste: ['sensing_keypressed', 'b', ['KEY_OPTION:m:sensing_keyoptions:KEY_OPTION']] };

let zaehler = 0;
const neueId = () => 'r' + (zaehler++).toString(36);

export class Welt {
  constructor() { this.vars = new Map(); this.listen = new Map(); this.konst = new Map(); this.nachrichten = new Map(); }
  liste(name, werte = []) { this.listen.set(name, { id: 'L_' + name, werte }); }
  variable(name, wert = 0) { if (!this.vars.has(name)) this.vars.set(name, { id: 'V_' + name, wert }); }
}

export function uebersetze(text, welt) {
  const baum = parse(text, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
  const bloecke = {}, eigene = new Map(), eigeneVars = new Map(), eigeneListen = new Map(), konst = new Map(welt.konst);
  let args = null, yOrt = 0, spalte = 0;
  const hoehen = [0, 0, 0, 0];
  const fehler = (k, m) => { throw new Error(`${m} in Zeile ${text.slice(0, k.start).split('\n').length}: ${text.slice(k.start, k.start + 80)}`); };
  const block = (opcode, inputs = {}, fields = {}, extra = {}) => { const id = neueId(); bloecke[id] = { opcode, next: null, parent: null, inputs, fields, shadow: false, topLevel: false, ...extra }; for (const e of Object.values(inputs)) for (const t of e.slice(1)) if (typeof t === 'string' && bloecke[t]) bloecke[t].parent = id; return id; };

  // Ausdruck -> { zahl } | { text } | { id, bool } | { var }
  const variable = (n) => eigeneVars.get(n) || welt.vars.get(n), listeVon = (n) => eigeneListen.get(n) || welt.listen.get(n);
  function wert(k) {
    switch (k.type) {
      case 'Literal': return typeof k.value === 'number' ? { zahl: k.value } : { text: String(k.value) };
      case 'Identifier': {
        if (args?.has(k.name)) return { id: block('argument_reporter_string_number', {}, { VALUE: [k.name, null] }) };
        if (konst.has(k.name)) { const v = konst.get(k.name); return typeof v === 'number' ? { zahl: v } : { text: v }; }
        const v = variable(k.name); if (!v) fehler(k, 'Unbekannt: ' + k.name);
        return { var: [k.name, v.id] };
      }
      case 'UnaryExpression': {
        if (k.operator === '-') { const a = wert(k.argument); return a.zahl !== undefined ? { zahl: -a.zahl } : { id: block('operator_subtract', { NUM1: ein({ zahl: 0 }), NUM2: ein(a) }) }; }
        if (k.operator === '!') return { bool: true, id: block('operator_not', { OPERAND: [2, wahr(k.argument)] }) };
        break;
      }
      case 'LogicalExpression': return { bool: true, id: block(k.operator === '&&' ? 'operator_and' : 'operator_or', { OPERAND1: [2, wahr(k.left)], OPERAND2: [2, wahr(k.right)] }) };
      case 'BinaryExpression': {
        const o = k.operator;
        if (RECHNEN[o]) {
          const a = wert(k.left), b = wert(k.right);
          if (a.zahl !== undefined && b.zahl !== undefined) return { zahl: { '+': a.zahl + b.zahl, '-': a.zahl - b.zahl, '*': a.zahl * b.zahl, '/': a.zahl / b.zahl, '%': ((a.zahl % b.zahl) + b.zahl) % b.zahl }[o] };
          return { id: block('operator_' + RECHNEN[o], { NUM1: ein(a), NUM2: ein(b) }) };
        }
        const v = { '<': 'lt', '>': 'gt', '===': 'equals', '>=': '!lt', '<=': '!gt', '!==': '!equals' }[o];
        if (!v) fehler(k, 'Operator ' + o);
        const id = block('operator_' + v.replace('!', ''), { OPERAND1: ein(zahlig(wert(k.left)), 's'), OPERAND2: ein(zahlig(wert(k.right)), 's') });
        return { bool: true, id: v[0] === '!' ? block('operator_not', { OPERAND: [2, id] }) : id };
      }
      case 'MemberExpression': {
        const l = listeVon(k.object.name); if (!l) fehler(k, 'Keine Liste: ' + k.object.name);
        if (!k.computed) return { id: block('data_lengthoflist', {}, { LIST: [k.object.name, l.id] }) };
        return { id: block('data_itemoflist', { INDEX: ein(wert(k.property), 'i') }, { LIST: [k.object.name, l.id] }) };
      }
      case 'CallExpression': {
        const n = k.callee.name, a = k.arguments;
        if (n === 'sin' || n === 'cos') { const w = wert({ type: 'BinaryExpression', operator: '*', left: a[0], right: { type: 'Literal', value: GRAD } }); return { id: block('operator_mathop', { NUM: ein(w) }, { OPERATOR: [n, null] }) }; }
        if (n === 'atan') return wert({ type: 'BinaryExpression', operator: '/', left: { ...k, callee: { name: 'atanGrad' } }, right: { type: 'Literal', value: GRAD } });
        if (MATHE[n]) return { id: block('operator_mathop', { NUM: ein(wert(a[0])) }, { OPERATOR: [MATHE[n], null] }) };
        if (n === 'enthaelt') { const l = listeVon(a[0].value); return { bool: true, id: block('data_listcontainsitem', { ITEM: ein(wert(a[1]), 's') }, { LIST: [a[0].value, l.id] }) }; }
        if (n === 'text') return { id: block('operator_join', { STRING1: ein(wert(a[0]), 's'), STRING2: ein({ text: '' }, 's') }) };
        const w = WERTE[n]; if (!w) fehler(k, 'Unbekannter Wert ' + n);
        return { bool: w[1] === 'b', id: block(w[0], eingaben(w[2] || [], a)) };
      }
    }
    fehler(k, 'Nicht übersetzbar: ' + k.type);
  }
  const zahlig = (w) => (w.bool ? { id: block('operator_add', { NUM1: ein(w), NUM2: ein({ zahl: 0 }) }) } : w);
  const zahlText = (z) => (Math.abs(z) < 1e-6 ? String(+z.toFixed(12)) : String(z));
  function ein(w, art = 'n') {
    const code = { n: 4, s: 10, i: 7, c: 9 }[art];
    if (w.zahl !== undefined) return [1, [art === 'c' ? 10 : code, zahlText(w.zahl)]];
    if (w.text !== undefined) return [1, [10, w.text]];
    const schatten = art === 'c' ? [9, '#ffffff'] : [code, art === 's' ? '' : art === 'i' ? '1' : '0'];
    return w.var ? [3, [12, ...w.var], schatten] : [3, w.id, schatten];
  }
  function wahr(k) { const w = wert(k); return w.bool ? w.id : block('operator_equals', { OPERAND1: ein(w, 's'), OPERAND2: ein({ zahl: 1 }, 's') }); }
  function eingaben(arten, a) {
    const o = {};
    arten.forEach((s, i) => {
      const [name, art, op, feld] = s.split(':'), w = a[i] ? wert(a[i]) : { text: '_myself_' };
      if (art !== 'm') { o[name] = ein(zahlig(w), art); return; }
      const m = block(op, {}, { [feld]: [w.text !== undefined ? w.text : 'x', null] }, { shadow: true });
      o[name] = w.text !== undefined ? [1, m] : [3, w.var ? [12, ...w.var] : w.id, m];
    });
    return o;
  }

  function reihe(knoten) {
    let erster = null, letzter = null;
    const an = (id) => { if (!id) return; if (letzter) { bloecke[letzter].next = id; bloecke[id].parent = letzter; } else erster = id; letzter = id; while (bloecke[letzter].next) letzter = bloecke[letzter].next; };
    for (const k of knoten) for (const id of satz(k)) an(id);
    return erster;
  }
  const koerper = (k) => reihe(k.type === 'BlockStatement' ? k.body : [k]);
  const sub = (o, name, id) => { if (id) o[name] = [2, id]; return o; };
  function setze(ziel, op, rechts) {
    if (ziel.type === 'MemberExpression') {
      const l = listeVon(ziel.object.name); if (!l) fehler(ziel, 'Keine Liste');
      const neu = op === '=' ? rechts : { type: 'BinaryExpression', operator: op[0], left: ziel, right: rechts, start: ziel.start };
      return block('data_replaceitemoflist', { INDEX: ein(wert(ziel.property), 'i'), ITEM: ein(zahlig(wert(neu)), 's') }, { LIST: [ziel.object.name, l.id] });
    }
    const v = variable(ziel.name); if (!v) fehler(ziel, 'Unbekannte Variable ' + ziel.name);
    const feld = { VARIABLE: [ziel.name, v.id] };
    if (op === '=') return block('data_setvariableto', { VALUE: ein(zahlig(wert(rechts)), 's') }, feld);
    if (op === '+=') return block('data_changevariableby', { VALUE: ein(zahlig(wert(rechts))) }, feld);
    return block('data_setvariableto', { VALUE: ein(wert({ type: 'BinaryExpression', operator: op[0], left: ziel, right: rechts, start: ziel.start }), 's') }, feld);
  }
  function satz(k) {
    switch (k.type) {
      case 'EmptyStatement': return [];
      case 'BlockStatement': return [koerper(k)];
      case 'ReturnStatement': return [block('control_stop', {}, { STOP_OPTION: ['this script', null] }, { mutation: { tagName: 'mutation', children: [], hasnext: 'false' } })];
      case 'IfStatement': {
        const o = { CONDITION: [2, wahr(k.test)] };
        sub(o, 'SUBSTACK', koerper(k.consequent));
        if (k.alternate) sub(o, 'SUBSTACK2', koerper(k.alternate));
        return [block(k.alternate ? 'control_if_else' : 'control_if', o)];
      }
      case 'WhileStatement': {
        if (k.test.type === 'Literal' && k.test.value === true) return [block('control_forever', sub({}, 'SUBSTACK', koerper(k.body)))];
        const t = k.test.type === 'UnaryExpression' && k.test.operator === '!' ? wahr(k.test.argument) : block('operator_not', { OPERAND: [2, wahr(k.test)] });
        return [block('control_repeat_until', sub({ CONDITION: [2, t] }, 'SUBSTACK', koerper(k.body)))];
      }
      case 'ForStatement': {
        const a = k.init ? satz({ type: 'ExpressionStatement', expression: k.init }) : [];
        const inhalt = reihe([...(k.body.type === 'BlockStatement' ? k.body.body : [k.body]), { type: 'ExpressionStatement', expression: k.update }]);
        return [...a, block('control_repeat_until', sub({ CONDITION: [2, block('operator_not', { OPERAND: [2, wahr(k.test)] })] }, 'SUBSTACK', inhalt))];
      }
      case 'ExpressionStatement': {
        const e = k.expression;
        if (e.type === 'AssignmentExpression') return [setze(e.left, e.operator, e.right)];
        if (e.type === 'UpdateExpression') return [setze(e.argument, '+=', { type: 'Literal', value: e.operator === '++' ? 1 : -1 })];
        if (e.type === 'SequenceExpression') return e.expressions.flatMap((x) => satz({ type: 'ExpressionStatement', expression: x }));
        if (e.type !== 'CallExpression') fehler(k, 'Kein Befehl');
        const a = e.arguments;
        if (e.callee.type === 'MemberExpression') {
          const n = e.callee.object.name, l = listeVon(n); if (!l) fehler(k, 'Keine Liste ' + n);
          const feld = { LIST: [n, l.id] };
          if (e.callee.property.name === 'push') return a.map((x) => block('data_addtolist', { ITEM: ein(zahlig(wert(x)), 's') }, feld));
          if (e.callee.property.name === 'leere') return [block('data_deletealloflist', {}, feld)];
          if (e.callee.property.name === 'entferne') return [block('data_deleteoflist', { INDEX: ein(wert(a[0]), 'i') }, feld)];
          if (e.callee.property.name === 'vorn') return [block('data_insertatlist', { ITEM: ein(wert(a[0]), 's'), INDEX: ein({ zahl: 1 }, 'i') }, feld)];
          fehler(k, 'Listenbefehl');
        }
        const n = e.callee.name;
        if (n === 'wiederhole') return [block('control_repeat', sub({ TIMES: ein(wert(a[0])) }, 'SUBSTACK', koerper(a[1].body)))];
        if (n === 'sende' || n === 'sendeUndWarte') { const m = a[0].value; welt.nachrichten.set(m, 'N_' + m); return [block(n === 'sende' ? 'event_broadcast' : 'event_broadcastandwait', { BROADCAST_INPUT: [1, [11, m, 'N_' + m]] })]; }
        if (eigene.has(n)) {
          const p = eigene.get(n), o = {};
          if (a.length !== p.args.length) fehler(k, 'Anzahl Eingaben');
          p.args.forEach((x, i) => { o[p.ids[i]] = ein(zahlig(wert(a[i])), 's'); });
          return [block('procedures_call', o, {}, { mutation: { tagName: 'mutation', children: [], proccode: p.code, argumentids: JSON.stringify(p.ids), warp: 'true' } })];
        }
        const b = BEFEHLE[n]; if (!b) fehler(k, 'Unbekannter Befehl ' + n);
        return [block(b[0], eingaben(b[1], a), Object.fromEntries(Object.entries(b[2] || {}).map(([x, y]) => [x, [y, null]])))];
      }
    }
    fehler(k, 'Nicht übersetzbar: ' + k.type);
  }

  // Skripte in vier Spalten anordnen
  const laenge = (id) => { let n = 0; for (let i = id; i; i = bloecke[i].next) { n++; for (const s of ['SUBSTACK', 'SUBSTACK2']) if (bloecke[i].inputs[s]) n += laenge(bloecke[i].inputs[s][1]) + 1; } return n; };
  function oben(id) { spalte = hoehen.indexOf(Math.min(...hoehen)); Object.assign(bloecke[id], { topLevel: true, x: spalte * 1100, y: hoehen[spalte] }); hoehen[spalte] += laenge(id) * 52 + 140; }

  for (const k of baum.body) {
    if (k.type === 'VariableDeclaration') for (const d of k.declarations) {
      const n = d.id.name;
      if (k.kind === 'const') { const w = d.init.type === 'ArrayExpression' ? null : wert(d.init); if (!w) { eigeneListen.set(n, { id: 'E' + zaehler++ + n, werte: d.init.elements.map((e) => { const x = wert(e); return x.zahl ?? x.text; }) }); continue; } konst.set(n, w.zahl ?? w.text); } else if (d.init?.type === 'ArrayExpression') eigeneListen.set(n, { id: 'E' + zaehler++ + n, werte: d.init.elements.map((e) => { const x = wert(e); return x.zahl ?? x.text; }) });
      else { const w = d.init ? wert(d.init) : { zahl: 0 }; eigeneVars.set(n, { id: 'E' + zaehler++ + n, wert: w.zahl ?? w.text }); }
    } else if (k.type === 'FunctionDeclaration') {
      const a = k.params.map((p) => p.name);
      eigene.set(k.id.name, { args: a, ids: a.map((_, i) => `${k.id.name}_${i}`), code: [k.id.name, ...a.map(() => '%s')].join(' ') });
    }
  }
  for (const k of baum.body) {
    if (k.type === 'FunctionDeclaration') {
      const p = eigene.get(k.id.name); args = new Set(p.args);
      const o = {};
      p.args.forEach((x, i) => { o[p.ids[i]] = [1, block('argument_reporter_string_number', {}, { VALUE: [x, null] }, { shadow: true })]; });
      const proto = block('procedures_prototype', o, {}, { shadow: true, mutation: { tagName: 'mutation', children: [], proccode: p.code, argumentids: JSON.stringify(p.ids), argumentnames: JSON.stringify(p.args), argumentdefaults: JSON.stringify(p.args.map(() => '')), warp: 'true' } });
      const kopf = block('procedures_definition', { custom_block: [1, proto] }), rumpf = koerper(k.body);
      if (rumpf) { bloecke[kopf].next = rumpf; bloecke[rumpf].parent = kopf; }
      oben(kopf); args = null;
    } else if (k.type === 'ExpressionStatement') {
      const e = k.expression; if (e.callee?.name !== 'wenn') fehler(k, 'Nur wenn(...) auf oberster Ebene');
      const art = e.arguments[0].value, f = e.arguments[e.arguments.length - 1];
      let kopf;
      if (art === 'flagge') kopf = block('event_whenflagclicked');
      else if (art === 'klon') kopf = block('control_start_as_clone');
      else if (art === 'klick') kopf = block('event_whenthisspriteclicked');
      else { welt.nachrichten.set(art, 'N_' + art); kopf = block('event_whenbroadcastreceived', {}, { BROADCAST_OPTION: [art, 'N_' + art] }); }
      const rumpf = koerper(f.body); if (rumpf) { bloecke[kopf].next = rumpf; bloecke[rumpf].parent = kopf; }
      oben(kopf);
    }
  }
  return {
    blocks: bloecke,
    variables: Object.fromEntries([...eigeneVars].map(([n, v]) => [v.id, [n, v.wert]])),
    lists: Object.fromEntries([...eigeneListen].map(([n, l]) => [l.id, [n, l.werte]])),
  };
}
