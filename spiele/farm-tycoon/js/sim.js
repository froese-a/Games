/* Spielregeln ohne Grafik. Läuft im Browser und in Node (für die Tests). */
(function (root) {
  'use strict';

  // time = Sekunden bis reif, base = Preis pro Stück
  const CROPS = {
    weizen: { name: 'Weizen', time: 10, base: 3 },
    mais: { name: 'Mais', time: 16, base: 6 },
    gerste: { name: 'Gerste', time: 24, base: 10 },
    hafer: { name: 'Hafer', time: 34, base: 16 },
    roggen: { name: 'Roggen', time: 50, base: 28 },
  };
  // time = Sekunden, die ein Tier für ein Produkt braucht; ein Getreide wird zu einem Produkt
  const ANIMALS = {
    huhn: { name: 'Huhn', plural: 'Hühner', feed: 'weizen', gives: 'ei', time: 11, more: 60 },
    kuh: { name: 'Kuh', plural: 'Kühe', feed: 'mais', gives: 'milch', time: 17, more: 200 },
    schaf: { name: 'Schaf', plural: 'Schafe', feed: 'hafer', gives: 'wolle', time: 24, more: 450 },
    schwein: { name: 'Schwein', plural: 'Schweine', feed: 'gerste', gives: 'trueffel', time: 22, more: 700 },
  };
  const PRODUCTS = { ei: { name: 'Eier', base: 10 }, milch: { name: 'Milch', base: 26 }, wolle: { name: 'Wolle', base: 58 }, trueffel: { name: 'Trüffel', base: 66 } };
  // chance = Häufigkeit, rod = nötige Angel, speed = Schwierigkeit
  const FISH = {
    rotauge: { name: 'Rotauge', base: 14, chance: 46, rod: 0, speed: 0.55, kg: [0.2, 0.9] },
    karpfen: { name: 'Karpfen', base: 26, chance: 30, rod: 0, speed: 0.7, kg: [1.5, 12] },
    forelle: { name: 'Forelle', base: 42, chance: 18, rod: 0, speed: 1, kg: [0.4, 4] },
    zander: { name: 'Zander', base: 80, chance: 13, rod: 1, speed: 1.15, kg: [1, 9] },
    hecht: { name: 'Hecht', base: 140, chance: 9, rod: 2, speed: 1.4, kg: [2, 16] },
    wels: { name: 'Wels', base: 320, chance: 5, rod: 3, speed: 1.6, kg: [8, 60] },
  };
  const ITEMS = { ...CROPS, ...PRODUCTS, ...FISH };
  const KINDS = [...Object.keys(CROPS), ...Object.keys(PRODUCTS), 'fisch']; // je eine Auslage im Hofladen
  const kindOf = (item) => (FISH[item] ? 'fisch' : item);
  const kindName = (k) => (k === 'fisch' ? 'Fisch' : ITEMS[k].name);

  // ---- Lageplan (x nach rechts, z nach vorn) ----
  const FIELD_CROPS = ['weizen', 'mais', 'gerste', 'weizen', 'hafer', 'mais', 'roggen', 'gerste', 'roggen'];
  const fieldPos = (i) => [-14.5 + (i % 3) * 6.3, 4.8 - Math.floor(i / 3) * 6.3];
  const PENS = { huhn: [9, 1.8], kuh: [18, 1.8], schaf: [9, -6.6], schwein: [18, -6.6] };
  const PEN_W = 7.6, PEN_D = 7;
  const gate = (a) => [PENS[a][0], PENS[a][1] + PEN_D / 2 + 0.7];
  const STANDS = {};
  KINDS.forEach((k, i) => (STANDS[k] = [-16.8 + (i % 5) * 2.9, i < 5 ? 10.4 : 13.6]));
  const DESK = [-1.2, 12.1], CASH = [1, 11.3], TRUCK = [2.6, 18.2], LOAD = [2.4, 16], POND = [11.5, 13.2], DOCK = [8.9, 8.8], SILO = [-6.4, -15.6], SILO_SPOT = [-6.4, -12.9], DOOR = [-32, 17.2];
  const QUEUE = [[-1.2, 13.4], [-1.2, 14.6], [-1.2, 15.8], [-2.4, 15.8], [-3.6, 15.8], [-4.8, 15.8], [-6, 15.8]];
  const MAP = { fieldPos, PENS, PEN_W, PEN_D, gate, STANDS, DESK, CASH, TRUCK, LOAD, POND, DOCK, SILO, SILO_SPOT, QUEUE };

  const YIELD = 8, SHELF = 16, TROUGH = 10, PEN_OUT = 12, PEN_MAX = 6;
  const UPGRADES = {
    basket: { name: 'Größerer Korb', costs: [60, 350, 1500], values: [10, 16, 24, 36], need: 'field1', at: [-16.2, -10.9] },
    shoes: { name: 'Schnelle Stiefel', costs: [120, 700], values: [5.8, 6.9, 8], need: 'pen_huhn', at: [-11.8, -10.9] },
    water: { name: 'Bewässerung', costs: [500, 2600], values: [1, 1.35, 1.8], need: 'field3', at: [-2.6, -10.9] },
    tractor: { name: 'Traktor mit Fahrer', costs: [900, 4000], values: [0, 10, 22], need: 'pen_kuh', at: [1.6, -10.9] },
    rod: { name: 'Bessere Angel', costs: [150, 700, 2500], values: [0, 1, 2, 3], need: 'dock', at: [6.2, 8] },
    clerk: { name: 'Kassierer', costs: [250], values: [0, 1], need: 'pen_huhn', at: [3.4, 11.6] },
    helper: { name: 'Stallhilfe', costs: [1400, 5000], values: [0, 8, 18], need: 'field4', at: [3.4, -4.4] },
  };
  // Baustellen zum Draufstellen, need = was vorher fertig sein muss
  const BUILDS = {
    field1: { cost: 25, need: 'field0' }, dock: { name: 'Steg und Fischtheke', cost: 60, need: 'field1' }, pen_huhn: { cost: 90, need: 'field1' },
    field2: { cost: 160, need: 'pen_huhn' }, field3: { cost: 220, need: 'pen_huhn' }, pen_kuh: { cost: 380, need: 'field2' },
    field4: { cost: 650, need: 'pen_kuh' }, field5: { cost: 600, need: 'pen_kuh' }, pen_schaf: { cost: 1100, need: 'field4' },
    pen_schwein: { cost: 1900, need: 'pen_schaf' }, field6: { cost: 1500, need: 'pen_schaf' }, field7: { cost: 1700, need: 'field6' }, field8: { cost: 3200, need: 'field6' },
  };

  const QUESTS = [
    { text: 'Lauf ins Weizenfeld und ernte', goal: 5, stat: 'got_weizen', money: 5, at: 'field' },
    { text: 'Bring Weizen in den Hofladen', goal: 5, stat: 'shelved', money: 5, at: 'stand' },
    { text: 'Stell dich an die Kasse und kassiere', goal: 1, stat: 'served', money: 5, at: 'desk' },
    { text: 'Sammle das Geld neben der Kasse ein', goal: 1, stat: 'cashed', money: 10, at: 'cash' },
    { text: 'Stell dich auf das Maisfeld und kaufe es', goal: 1, stat: 'b_field1', money: 15 },
    { text: 'Ernte 10 Mais', goal: 10, stat: 'got_mais', money: 25, at: 'field1' },
    { text: 'Kaufe den Hühnerstall', goal: 1, stat: 'b_pen_huhn', money: 20 },
    { text: 'Fütterung: Bring den Hühnern Weizen', goal: 3, stat: 'fed', money: 20, at: 'huhn' },
    { text: 'Baue den Angelsteg', goal: 1, stat: 'b_dock', money: 25 },
    { text: 'Fange einen Fisch', goal: 1, stat: 'fish', money: 40, at: 'dock' },
    { text: 'Belade den Lieferwagen', goal: 1, stat: 'orders', money: 60, at: 'truck' },
    { text: 'Stelle einen Kassierer ein', goal: 1, stat: 'u_clerk', money: 60 },
    { text: 'Baue Gerste an', goal: 1, stat: 'b_field2', money: 50 },
    { text: 'Kaufe den Kuhstall', goal: 1, stat: 'b_pen_kuh', money: 100 },
    { text: 'Hole den Traktor mit Fahrer', goal: 1, stat: 'u_tractor', money: 200 },
    { text: 'Bediene 100 Kunden', goal: 100, stat: 'served', money: 300, at: 'desk' },
    { text: 'Kaufe den Schafstall', goal: 1, stat: 'b_pen_schaf', money: 400 },
    { text: 'Kaufe den Schweinestall', goal: 1, stat: 'b_pen_schwein', money: 600 },
    { text: 'Fange einen Wels', goal: 1, stat: 'got_wels', money: 1500, at: 'dock' },
    { text: 'Baue alle 9 Felder an', goal: 8, stat: 'fieldsBought', money: 2000 },
    { text: 'Verdiene insgesamt 50.000', goal: 50000, stat: 'earned', money: 5000, at: 'cash' },
  ];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

  function newState() {
    const s = {
      v: 2, money: 0, clock: 60, fields: [], built: { field0: 1 }, paid: {}, pens: {}, stands: {}, carry: [], cash: 0,
      up: {}, order: null, orderT: 20, quest: 0, stats: {}, album: {}, rain: 0, rainIn: 150, sound: true, saved: 0,
    };
    for (let i = 0; i < 9; i++) s.fields.push({ g: i ? 0 : 1, n: i ? 0 : YIELD });
    for (const a in ANIMALS) s.pens[a] = { n: 0, food: 0, out: 0, p: 0 };
    for (const k of KINDS) s.stands[k] = {};
    for (const u in UPGRADES) s.up[u] = 0;
    return s;
  }
  const num = (v, d, max = 1e12) => (Number.isFinite(v) && v >= 0 ? Math.min(v, max) : d);
  const int = (v, max) => Math.floor(num(v, 0, max));

  // Spielstand der ersten Fassung (alles per Klick) in die neue Form bringen
  function fromV1(raw) {
    const s = newState();
    s.money = num(raw.money, 0);
    for (const i in raw.store || {}) if (ITEMS[i]) s.money += ITEMS[i].base * int(raw.store[i], 1e4);
    const owned = clamp(int(raw.owned, 9), 3, 9);
    for (let i = 1; i < owned; i++) s.built['field' + i] = 1;
    for (const a in ANIMALS) { const n = int(raw.pens && raw.pens[a] && raw.pens[a].n, PEN_MAX); if (n) { s.built['pen_' + a] = 1; s.pens[a].n = Math.max(2, n); } }
    const u = raw.up || {}, st = raw.stats || {};
    if (st.fish || u.rod) s.built.dock = 1;
    Object.assign(s.up, { basket: int(u.silo, 3), rod: int(u.rod, 3), water: int(u.water, 2), tractor: int(u.tractor, 2), helper: int(u.helper, 1) });
    s.album = raw.album || {};
    s.stats = { fish: num(st.fish, 0), earned: num(st.earned, 0), orders: num(st.orders, 0), fieldsBought: owned - 1 };
    for (const b in s.built) s.stats['b_' + b] = 1;
    for (const k in s.up) if (s.up[k]) s.stats['u_' + k] = s.up[k];
    s.sound = raw.sound !== false; s.saved = num(raw.saved, 0, 1e15);
    return s;
  }
  function repair(raw) {
    const s = newState();
    if (!raw || typeof raw !== 'object') return s;
    if (raw.v === 1) return repair(fromV1(raw));
    if (raw.v !== 2) return s;
    for (const k of ['money', 'clock', 'cash', 'orderT', 'rain', 'rainIn']) s[k] = num(raw[k], s[k]);
    s.saved = num(raw.saved, 0, 1e15); // Zeitstempel in Millisekunden
    // Ältere Stände (erkennbar an foxIn) hatten an Stelle 15 ein Ziel mehr
    s.quest = Math.min(QUESTS.length, int(raw.quest, 99) - (raw.foxIn !== undefined && raw.quest > 15 ? 1 : 0)); s.sound = raw.sound !== false;
    for (const b in BUILDS) if (raw.built && raw.built[b]) s.built[b] = 1;
    for (const u in UPGRADES) s.up[u] = int(raw.up && raw.up[u], UPGRADES[u].costs.length);
    s.fields.forEach((f, i) => { const r = (raw.fields && raw.fields[i]) || {}; f.g = num(r.g, 0, 1); f.n = f.g >= 1 ? clamp(int(r.n, YIELD), 1, YIELD) : 0; });
    for (const a in ANIMALS) { const r = (raw.pens && raw.pens[a]) || {}; s.pens[a] = { n: s.built['pen_' + a] ? clamp(int(r.n, PEN_MAX), 2, PEN_MAX) : 0, food: int(r.food, TROUGH), out: int(r.out, PEN_OUT), p: num(r.p, 0, 1) }; }
    for (const k of KINDS) for (const i in (raw.stands && raw.stands[k]) || {}) if (ITEMS[i] && kindOf(i) === k) { const n = Math.min(int(raw.stands[k][i], SHELF), SHELF - sum(s.stands[k])); if (n > 0) s.stands[k][i] = n; }
    s.carry = (Array.isArray(raw.carry) ? raw.carry : []).filter((i) => ITEMS[i]).slice(0, UPGRADES.basket.values[s.up.basket]);
    for (const p in raw.paid || {}) s.paid[p] = num(raw.paid[p], 0);
    for (const k in raw.stats || {}) s.stats[k] = num(raw.stats[k], 0);
    for (const f in FISH) { const a = raw.album && raw.album[f]; if (a) s.album[f] = { n: num(a.n, 0), max: num(a.max, 0) }; }
    const o = raw.order;
    if (o && Array.isArray(o.want) && o.want.length && o.want.every((w) => KINDS.includes(w[0]) && w[1] > 0 && w[2] >= 0) && o.pay > 0) s.order = { want: o.want.map((w) => [w[0], int(w[1], 99), Math.min(int(w[2], 99), int(w[1], 99))]), pay: num(o.pay, 1) };
    return s;
  }

  class Sim {
    constructor(state, rng = Math.random) {
      this.rng = rng; this.s = repair(state); this.listeners = []; this.quiet = false;
      this.customers = []; this.nextCustomer = 2; this.ids = 1; this.serveT = 0; this.pad = null; this.bought = false; this.tick = 0;
      this.player = null; // [x, z], solange jemand spielt
      this.workers = {
        tractor: { x: -1, z: -8, carry: [], path: [], st: 'idle', speed: 5.5 },
        helper: { x: 3.4, z: 5, carry: [], path: [], st: 'idle', speed: 4.6 },
      };
    }
    on(fn) { this.listeners.push(fn); }
    emit(type, data = {}) { if (!this.quiet) for (const fn of this.listeners) fn({ type, ...data }); }
    fail(text) { this.emit('fail', { text }); return false; }

    // ---- Abfragen ----
    get cap() { return UPGRADES.basket.values[this.s.up.basket]; }
    get free() { return this.cap - this.s.carry.length; }
    get speed() { return UPGRADES.shoes.values[this.s.up.shoes]; }
    get growth() { return UPGRADES.water.values[this.s.up.water] * (this.s.rain > 0 ? 1.5 : 1); }
    stock(k) { return sum(this.s.stands[k]); }
    // Auslagen, für die es schon etwas zu verkaufen gibt
    open(k) {
      const b = this.s.built;
      if (k === 'fisch') return !!b.dock;
      if (CROPS[k]) return FIELD_CROPS.some((c, i) => c === k && b['field' + i]);
      return Object.keys(ANIMALS).some((a) => ANIMALS[a].gives === k && b['pen_' + a]);
    }
    kinds() { return KINDS.filter((k) => this.open(k)); }
    questInfo() { const q = QUESTS[this.s.quest]; return q ? { ...q, have: Math.min(q.goal, Math.floor(this.s.stats[q.stat] || 0)) } : null; }
    // Alle Stellen, an denen man gerade etwas kaufen kann
    pads() {
      const s = this.s, out = [], add = (id, name, icon, cost, [x, z]) => out.push({ id, name, icon, cost, x, z, left: Math.max(0, cost - (s.paid[id] || 0)) });
      for (const b in BUILDS) {
        if (s.built[b] || !s.built[BUILDS[b].need]) continue;
        if (b.startsWith('field')) { const i = +b[5]; add(b, `${CROPS[FIELD_CROPS[i]].name}feld`, FIELD_CROPS[i], BUILDS[b].cost, fieldPos(i)); }
        else if (b === 'dock') add(b, BUILDS[b].name, 'rod', BUILDS[b].cost, [DOCK[0] - 0.2, DOCK[1] - 1.2]);
        else { const a = b.slice(4); add(b, `2 ${ANIMALS[a].plural}`, a, BUILDS[b].cost, gate(a)); }
      }
      for (const u in UPGRADES) { const d = UPGRADES[u], l = s.up[u]; if (l < d.costs.length && s.built[d.need]) add(`up_${u}`, d.name + (l ? ` ${l + 1}` : ''), u, d.costs[l], d.at); }
      for (const a in ANIMALS) { const n = s.pens[a].n; if (n >= 2 && n < PEN_MAX) add(`more_${a}`, `${ANIMALS[a].name} dazu`, a, Math.round((ANIMALS[a].more * Math.pow(1.5, n - 2)) / 10) * 10, [gate(a)[0] + 2.7, gate(a)[1]]); }
      return out;
    }

    // ---- Buchhaltung ----
    count(stat, n = 1) {
      const s = this.s;
      s.stats[stat] = (s.stats[stat] || 0) + n;
      let q;
      while ((q = QUESTS[s.quest]) && (s.stats[q.stat] || 0) >= q.goal) { s.quest++; s.money += q.money; this.emit('quest', { text: q.text, money: q.money }); }
    }
    finish(id) {
      const s = this.s;
      delete s.paid[id];
      if (id.startsWith('up_')) { const u = id.slice(3); s.up[u]++; this.count('u_' + u); }
      else if (id.startsWith('more_')) { s.pens[id.slice(5)].n++; this.count('animals'); }
      else {
        s.built[id] = 1;
        if (id.startsWith('pen_')) s.pens[id.slice(4)].n = 2;
        if (id.startsWith('field')) { s.fields[+id[5]].g = 0.5; this.count('fieldsBought'); }
        this.count('b_' + id);
      }
      this.emit('built', { id });
    }

    // ---- Ware bewegen; from/to sind Orte für die Flugbahn ----
    give(item, from) { this.s.carry.push(item); this.count('got_' + item); this.emit('item', { item, from, to: 'player' }); }
    drop(i, to) { const [item] = this.s.carry.splice(i, 1); this.emit('item', { item, from: 'player', to }); return item; }
    shelve(item) { const st = this.s.stands[kindOf(item)]; st[item] = (st[item] || 0) + 1; }
    unshelve(k) { const st = this.s.stands[k], item = Object.keys(st)[0]; if (!item) return null; if (!--st[item]) delete st[item]; return item; }
    pickField(i) {
      const f = this.s.fields[i];
      if (!this.s.built['field' + i] || f.g < 1 || f.n < 1) return null;
      if (!--f.n) { f.g = 0; this.emit('cut', { field: i }); }
      return FIELD_CROPS[i];
    }

    // Die Figur steht bei (x, z): alles Mögliche geschieht von selbst
    act(x, z, dt, still = true) {
      const s = this.s, me = [x, z];
      this.player = me;
      // Bauplatz: Geld fließt nur, solange man darauf stehen bleibt
      if (!still) this.bought = false; // nach einem Kauf erst weitergehen, bevor der nächste beginnt
      const pad = still && !this.bought ? this.pads().find((p) => dist(me, [p.x, p.z]) < (p.id.startsWith('field') ? 1.7 : 0.95)) : null;
      this.pad = pad ? pad.id : null;
      if (pad && s.money > 0) {
        const n = Math.min(pad.left, s.money, Math.max(1, Math.ceil((pad.cost * dt) / 1.1)));
        s.money -= n; s.paid[pad.id] = (s.paid[pad.id] || 0) + n;
        this.emit('pay', { x: pad.x, z: pad.z });
        if (s.paid[pad.id] >= pad.cost) { this.bought = true; this.finish(pad.id); }
      }
      if (s.cash > 0 && dist(me, CASH) < 1.6) {
        const n = s.cash;
        s.cash = 0; s.money += n;
        this.emit('cash', { sum: n }); this.count('earned', n); this.count('cashed');
      }
      this.tick -= dt;
      if (this.tick > 0) return;
      this.tick = 0.075;
      this.full = false;
      for (let i = 0; i < 9; i++) {
        const p = fieldPos(i), f = s.fields[i];
        if (Math.abs(x - p[0]) > 2.9 || Math.abs(z - p[1]) > 2.9 || !s.built['field' + i] || f.g < 1) continue;
        if (this.free > 0) return this.give(this.pickField(i), [x, 0.8, z]);
        this.full = true;
      }
      for (const a in ANIMALS) {
        const p = s.pens[a], d = ANIMALS[a], [gx, gz] = gate(a);
        if (!p.n || (dist(me, [gx, gz]) > 1.5 && (Math.abs(x - PENS[a][0]) > PEN_W / 2 || Math.abs(z - PENS[a][1]) > PEN_D / 2))) continue;
        const i = s.carry.lastIndexOf(d.feed);
        if (i >= 0 && p.food < TROUGH) { this.drop(i, [PENS[a][0] + 2.1, 0.6, PENS[a][1] - 2.6]); p.food++; this.count('fed'); return; }
        if (p.out > 0) { if (this.free > 0) { p.out--; return this.give(d.gives, [gx, 0.4, gz - 1.2]); } this.full = true; }
      }
      if (s.order && dist(me, LOAD) < 2.2) for (const w of s.order.want) {
        const i = w[2] < w[1] ? s.carry.findLastIndex((c) => kindOf(c) === w[0]) : -1;
        if (i < 0) continue;
        this.drop(i, [TRUCK[0] - 0.6, 1.2, TRUCK[1]]); w[2]++;
        if (s.order.want.every((v) => v[2] >= v[1])) {
          const pay = s.order.pay;
          s.order = null; s.orderT = 30; s.money += pay;
          this.emit('deliver', { sum: pay }); this.count('earned', pay); this.count('orders');
        }
        return;
      }
      for (let i = s.carry.length - 1; i >= 0; i--) {
        const k = kindOf(s.carry[i]), p = STANDS[k];
        if (Math.abs(x - p[0]) > 1.55 || Math.abs(z - p[1]) > 1.75 || !this.open(k) || this.stock(k) >= SHELF) continue;
        this.shelve(this.drop(i, [p[0], 1, p[1]])); this.count('shelved');
        return;
      }
      if (s.carry.length && dist(me, SILO_SPOT) < 1.4) { // Rest an den Landhandel, halber Preis
        const item = this.drop(s.carry.length - 1, [SILO[0], 2, SILO[1]]), n = Math.max(1, Math.floor(ITEMS[item].base / 2));
        s.money += n; this.count('earned', n); this.emit('coin');
      }
    }

    // ---- Angeln ----
    rollFish() {
      const rod = this.s.up.rod, list = Object.keys(FISH).filter((f) => FISH[f].rod <= rod);
      const weight = (f) => FISH[f].chance * (FISH[f].rod ? 1 + 0.5 * (rod - FISH[f].rod) : 1);
      let r = this.rng() * list.reduce((a, f) => a + weight(f), 0), id = list[0];
      for (const f of list) { id = f; r -= weight(f); if (r <= 0) break; }
      const [a, b] = FISH[id].kg, u = this.rng();
      return { id, kg: Math.round((a + (b - a) * u * u) * 10) / 10 };
    }
    landFish({ id, kg }) {
      if (this.free < 1) return this.fail('Dein Korb ist voll. Der Fisch darf zurück ins Wasser.');
      const a = this.s.album[id] || (this.s.album[id] = { n: 0, max: 0 });
      a.n++; a.max = Math.max(a.max, kg);
      this.emit('fish', { item: id, kg });
      this.give(id, [POND[0], 0.3, POND[1]]); this.count('fish');
      return true;
    }

    // ---- Kunden ----
    // Wege im Laden: südlich der Auslagen (Straße) oder in der Gasse zwischen den Reihen
    walk(c, k) {
      const [sx, sz] = STANDS[k], lane = sz < 12, path = [], gx = sx + 1.45;
      if (lane && !c.lane) path.push([gx, 15.4], [gx, 12]);
      if (!lane && c.lane) path.push([c.gx, 12], [c.gx, 15.4]);
      path.push([sx + (c.id % 3) * 0.4 - 0.4, lane ? 11.8 : 15]);
      Object.assign(c, { path, lane, gx, st: 'walk', k, wait: 0 });
    }
    next(c) {
      while (c.want.length) { const w = c.want[0]; if (w[1] > 0 && this.open(w[0])) return this.walk(c, w[0]); c.want.shift(); }
      if (!c.got.length) return this.leave(c);
      c.st = 'queue'; c.path = c.lane ? [[c.gx, 12], [c.gx, 15.4]] : []; c.lane = false;
      this.line().includes(c) || (c.no = this.ids++);
    }
    line() { return this.customers.filter((c) => c.st === 'queue').sort((a, b) => a.no - b.no); }
    leave(c) { c.st = 'leave'; c.path = c.lane ? [[c.gx, 12], [c.gx, 15.4], DOOR] : [[c.x - 1, 16.6], DOOR]; c.lane = false; }
    spawn() {
      const kinds = this.kinds(), stocked = kinds.filter((k) => this.stock(k)), pool = stocked.length ? stocked.slice() : kinds.slice(0, 1), want = [];
      for (let n = 1 + Math.floor(this.rng() * Math.min(3, pool.length)); n > 0; n--) want.push([pool.splice(Math.floor(this.rng() * pool.length), 1)[0], 1 + Math.floor(this.rng() * 3)]);
      const c = { id: this.ids++, x: DOOR[0] + this.rng() * 2, z: DOOR[1], want, got: [], lane: false, speed: 3.3 + this.rng() };
      this.customers.push(c);
      this.next(c);
    }
    go(c, dt) {
      let d = c.speed * dt;
      while (c.path.length && d > 0) {
        const [tx, tz] = c.path[0], l = Math.hypot(tx - c.x, tz - c.z);
        if (l > 0.01) { c.dx = (tx - c.x) / l; c.dz = (tz - c.z) / l; }
        if (l <= d) { c.x = tx; c.z = tz; c.path.shift(); d -= l; } else { c.x += c.dx * d; c.z += c.dz * d; d = 0; }
      }
      c.moving = c.path.length > 0;
      return !c.path.length;
    }
    shop(dt) {
      const s = this.s;
      if ((this.nextCustomer -= dt) <= 0) {
        this.nextCustomer = Math.max(1.7, 6 - 0.45 * this.kinds().length) * (0.7 + this.rng() * 0.6);
        if (this.customers.length < 16 && this.line().length < QUEUE.length) this.spawn();
      }
      this.line().forEach((c, i) => { if (!c.lane && (!c.path.length || c.q !== i)) { const p = QUEUE[Math.min(i, QUEUE.length - 1)]; if (Math.hypot(c.x - p[0], c.z - p[1]) > 0.05) c.path = [...(c.path.length > 1 ? c.path.slice(0, -1) : c.path.length && c.q === undefined ? c.path : []), p]; c.q = i; } });
      for (const c of this.customers) {
        const there = this.go(c, dt);
        if (c.st === 'walk' && there) {
          const w = c.want[0];
          c.wait += dt;
          if (c.wait > 0.35 && this.stock(w[0])) { const item = this.unshelve(w[0]); c.got.push(item); c.wait = 0; this.emit('item', { item, from: [STANDS[w[0]][0], 1, STANDS[w[0]][1]], to: c }); if (!--w[1]) this.next(c); }
          else if (c.wait > 9) { w[1] = 0; c.sad = !c.got.length; this.next(c); }
        }
      }
      const first = this.line()[0], me = this.player, staffed = s.up.clerk || (me && Math.abs(me[0] - DESK[0]) < 1.6 && me[1] > 9.6 && me[1] < 12);
      this.waiting = !!first && !first.path.length && !staffed;
      if (first && !first.path.length && Math.hypot(first.x - QUEUE[0][0], first.z - QUEUE[0][1]) < 0.2 && staffed) {
        if ((this.serveT += dt) > 0.8) {
          this.serveT = 0;
          const total = first.got.reduce((a, i) => a + ITEMS[i].base, 0);
          s.cash += total; first.paid = true;
          this.emit('sale', { sum: total }); this.count('served'); this.leave(first);
        }
      } else this.serveT = 0;
      this.customers = this.customers.filter((c) => !(c.st === 'leave' && !c.path.length));
    }

    // ---- Personal ----
    toStand(w, k) {
      const [sx, sz] = STANDS[k];
      if (w === this.workers.tractor) return [[sx, 8.4]];
      const out = [];
      if (w.x > 3) out.push([3.4, w.z]);
      out.push([w.z > 9.5 ? w.x : 3.4, 8.9]);
      if (sz < 12) out.push([sx, 8.9]); else out.push([sx + 1.45, 8.9], [sx + 1.45, 12], [sx, 12]);
      return out;
    }
    drive(w, dt) { // Traktor: reife Felder abernten und in den Laden bringen
      const s = this.s, cap = UPGRADES.tractor.values[s.up.tractor];
      if (!cap) return;
      w.speed = s.up.tractor > 1 ? 7.5 : 5.5;
      if (!this.go(w, dt)) return;
      if ((w.t = (w.t || 0) - dt) > 0) return;
      w.t = 0.08;
      const room = (k) => SHELF - this.stock(k) - w.carry.filter((c) => c === k).length;
      if (w.st === 'field') {
        const i = w.i, k = FIELD_CROPS[i];
        for (let n = dt > 0.5 ? 12 : 1; n > 0; n--) { const item = w.carry.length < cap && room(k) > 0 ? this.pickField(i) : null; if (!item) { w.st = 'idle'; break; } w.carry.push(item); this.emit('item', { item, from: [w.x, 0.5, w.z], to: w }); }
        return;
      }
      if (w.st === 'stand') {
        for (let n = dt > 0.5 ? 12 : 1; n > 0; n--) { const j = w.carry.lastIndexOf(w.k); if (j < 0 || this.stock(w.k) >= SHELF) { w.st = 'idle'; w.carry = w.carry.filter((c) => c !== w.k); break; } w.carry.splice(j, 1); this.shelve(w.k); this.emit('item', { item: w.k, from: w, to: [STANDS[w.k][0], 1, STANDS[w.k][1]] }); }
        return;
      }
      let best = -1, score = 0;
      if (w.carry.length < cap) for (let i = 0; i < 9; i++) {
        const f = s.fields[i], k = FIELD_CROPS[i], r = Math.min(room(k), f.n);
        if (s.built['field' + i] && f.g >= 1 && r >= Math.min(4, f.n) && r * CROPS[k].base > score) { best = i; score = r * CROPS[k].base; }
      }
      if (best >= 0) { w.st = 'field'; w.i = best; w.path = [fieldPos(best)]; }
      else if (w.carry.length) { w.st = 'stand'; w.k = w.carry[w.carry.length - 1]; w.path = this.toStand(w, w.k); }
    }
    tend(w, dt) { // Stallhilfe: Futter aus dem Laden holen, füttern, Produkte zurückbringen
      const s = this.s, cap = UPGRADES.helper.values[s.up.helper];
      if (!cap) return;
      w.speed = s.up.helper > 1 ? 6.5 : 4.8;
      if (!this.go(w, dt)) return;
      if ((w.t = (w.t || 0) - dt) > 0) return;
      w.t = 0.1;
      const many = dt > 0.5 ? 9 : 1;
      if (w.st === 'fetch') {
        const p = s.pens[w.a], k = ANIMALS[w.a].feed;
        for (let n = many; n > 0; n--) {
          if (w.carry.length >= Math.min(cap, TROUGH - p.food) || !this.stock(k)) { w.st = 'pen'; w.path = [[w.x, 8.9], [3.4, 8.9], [3.4, gate(w.a)[1]], gate(w.a)]; return; }
          w.carry.push(this.unshelve(k)); this.emit('item', { item: k, from: [STANDS[k][0], 1, STANDS[k][1]], to: w });
        }
        return;
      }
      if (w.st === 'pen') {
        const p = s.pens[w.a], d = ANIMALS[w.a];
        for (let n = many; n > 0; n--) {
          const i = w.carry.lastIndexOf(d.feed);
          if (i >= 0 && p.food < TROUGH) { w.carry.splice(i, 1); p.food++; this.emit('item', { item: d.feed, from: w, to: [PENS[w.a][0] + 2.1, 0.6, PENS[w.a][1] - 2.6] }); }
          else if (p.out > 0 && w.carry.length < cap) { p.out--; w.carry.push(d.gives); this.emit('item', { item: d.gives, from: [gate(w.a)[0], 0.4, gate(w.a)[1] - 1.2], to: w }); }
          else { w.st = 'idle'; break; }
        }
        return;
      }
      if (w.st === 'stand') {
        for (let n = many; n > 0; n--) {
          const j = w.carry.lastIndexOf(w.k);
          if (j < 0) { w.st = 'idle'; break; }
          if (this.stock(w.k) >= SHELF) { w.st = 'idle'; w.t = 1; break; }
          w.carry.splice(j, 1); this.shelve(w.k); this.emit('item', { item: w.k, from: w, to: [STANDS[w.k][0], 1, STANDS[w.k][1]] });
        }
        return;
      }
      if (w.carry.length) { const k = w.carry[w.carry.length - 1]; if (w.k !== k || dist([w.x, w.z], [STANDS[k][0], STANDS[k][1] < 12 ? 8.9 : 12]) > 0.3) { w.path = w.z > 11 && STANDS[k][1] > 12 ? [[STANDS[k][0], 12]] : this.toStand(w, k); } w.k = k; w.st = 'stand'; return; }
      let best = null, score = 2;
      for (const a in ANIMALS) {
        const p = s.pens[a], d = ANIMALS[a];
        if (!p.n) continue;
        const feed = Math.min(TROUGH - p.food, this.stock(d.feed)), out = this.stock(d.gives) < SHELF ? p.out : 0, v = (feed + out) * PRODUCTS[d.gives].base * (p.food < 3 ? 2 : 1);
        if (feed + out >= 3 && v > score) { best = a; score = v; w.a = a; w.st = feed >= 3 ? 'fetch' : 'pen'; }
      }
      if (best) w.path = w.st === 'fetch' ? (w.z > 9.5 ? [[w.x, 12], [w.x + 1.45, 12], [w.x + 1.45, 8.9], [STANDS[ANIMALS[best].feed][0], 8.9]] : this.toStand(w, ANIMALS[best].feed)) : [...(w.z > 9.5 ? [[w.x + 1.45, 12], [w.x + 1.45, 8.9]] : []), [3.4, w.z > 9.5 ? 8.9 : w.z], [3.4, gate(best)[1]], gate(best)];
    }

    makeOrder() {
      const pool = this.kinds().filter((k) => k !== 'fisch' || this.s.stats.fish), want = [];
      for (let n = Math.min(pool.length, 1 + Math.floor(this.rng() * 2.5)); n > 0; n--) want.push([pool.splice(Math.floor(this.rng() * pool.length), 1)[0], 0, 0]);
      for (const w of want) w[1] = w[0] === 'fisch' ? 1 + Math.floor(this.rng() * 2) : 3 + Math.floor(this.rng() * 5);
      const worth = want.reduce((a, [k, n]) => a + n * (k === 'fisch' ? 26 : ITEMS[k].base), 0);
      return { want, pay: Math.round(worth * 1.8) + 10 };
    }

    // ---- Zeit ----
    step(dt) {
      const s = this.s;
      s.clock += dt;
      if (s.rain > 0) { s.rain = Math.max(0, s.rain - dt); if (!s.rain) s.rainIn = 140 + this.rng() * 160; }
      else if ((s.rainIn -= dt) <= 0) { s.rain = 35 + this.rng() * 25; this.emit('rain', { on: true }); }
      s.fields.forEach((f, i) => {
        if (!s.built['field' + i] || f.g >= 1) return;
        f.g = Math.min(1, f.g + (dt * this.growth) / CROPS[FIELD_CROPS[i]].time);
        if (f.g >= 1) f.n = YIELD;
      });
      for (const a in ANIMALS) {
        const p = s.pens[a];
        if (!p.n || !p.food || p.out >= PEN_OUT) continue;
        p.p += (dt * p.n) / ANIMALS[a].time;
        while (p.p >= 1) { p.p -= 1; if (p.food && p.out < PEN_OUT) { p.food--; p.out++; } else p.p = 0; }
      }
      if (!s.order && s.built.pen_huhn && (s.orderT -= dt) <= 0) { s.order = this.makeOrder(); this.emit('order'); }
      this.shop(dt); this.drive(this.workers.tractor, dt); this.tend(this.workers.helper, dt);
    }
    // Zeit nachholen, während das Spiel zu war (höchstens 8 Stunden). Die Einnahmen warten an der Kasse.
    catchUp(seconds) {
      const total = clamp(seconds, 0, 8 * 3600), cash = this.s.cash, served = this.s.stats.served || 0;
      this.quiet = true; this.player = null;
      for (let t = total; t > 0; t -= 1) this.step(Math.min(1, t));
      this.quiet = false;
      return { seconds: total, cash: this.s.cash - cash, served: (this.s.stats.served || 0) - served };
    }
  }

  root.Farm = { Sim, CROPS, ANIMALS, PRODUCTS, FISH, ITEMS, KINDS, UPGRADES, BUILDS, QUESTS, FIELD_CROPS, MAP, YIELD, SHELF, TROUGH, PEN_MAX, PEN_OUT, kindOf, kindName, clamp };
  if (typeof module !== 'undefined') module.exports = root.Farm;
})(typeof window !== 'undefined' ? window : globalThis);
