/* Anzeigen, Hofbuch und Eingaben */
(function () {
  'use strict';
  const { FISH, ITEMS, KINDS, QUESTS, MAP, SHELF, ANIMALS, kindName } = Farm;
  const $ = (id) => document.getElementById(id);
  const fmt = (n) => Math.floor(n).toLocaleString('de-DE');
  const dur = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} Std. ${Math.floor((s % 3600) / 60)} Min.` : s >= 60 ? `${Math.floor(s / 60)} Min.` : `${Math.ceil(s)} Sek.`);
  const coin = (n) => `${icon('muenze')}${fmt(n)}`;
  const put = (el, html) => { if (el._h !== html) { el._h = html; el.innerHTML = html; } };

  class UI {
    constructor(sim, world, player, fishing, onReset) {
      Object.assign(this, { sim, world, player, fishing, onReset, tab: null, down: false, sureReset: false, shownMoney: sim.s.money, marks: new Map(), fullT: 0 });
      this.bindStage();
      document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) this.act(b.dataset.act, b.dataset.arg); });
      document.addEventListener('pointerdown', (e) => { this.down = !!e.target.closest('#sheet, #quest'); Sound.start(); }, true);
      for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, () => setTimeout(() => (this.down = false), 60), true);
      addEventListener('keydown', (e) => { Sound.start(); this.key(e); });
      sim.on((e) => this.react(e));
      this.refresh();
    }
    act(a, arg) {
      const g = this.sim;
      if (a !== 'reset') this.sureReset = false;
      if (a === 'open') this.tab === arg ? this.close() : this.open(arg);
      if (a === 'close') this.close();
      if (a === 'fishEnd') this.fishing.close();
      if (a === 'sound') { g.s.sound = Sound.on = !g.s.sound; Sound.play('collect'); }
      if (a === 'reset') { if (this.sureReset) return this.onReset(); this.sureReset = true; }
      this.refresh(true);
    }
    startFishing() { if (this.player.atDock && this.fishing.stage === 'off') { this.close(); this.fishing.open(); } }

    // ---- Steuerung ----
    control() {
      const k = this.keys, on = (...l) => l.some((n) => k.has(n));
      const x = on('d', 'arrowright') - on('a', 'arrowleft'), y = on('s', 'arrowdown') - on('w', 'arrowup');
      this.player.input = x || y ? [x, y] : this.stick;
      $('go').hidden = !this.player.atDock || this.fishing.stage !== 'off';
    }
    key(e) {
      if (this.fishing.stage !== 'off') { if (e.key === 'Escape') this.fishing.close(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(), scroll = this.tab && e.target.closest('#sheet') && k.startsWith('arrow');
      if (k === 'escape') this.close();
      else if (/^([wasd]|arrow(up|down|left|right))$/.test(k) && !scroll) { this.keys.add(k); e.preventDefault(); }
      else if ((k === ' ' || k === 'e') && !e.target.closest('button') && !e.repeat) { e.preventDefault(); this.startFishing(); }
      else if (k === 'h') this.act('open', 'buch');
      else if (k === '+') this.world.zoomBy(0.85);
      else if (k === '-') this.world.zoomBy(1.18);
    }
    bindStage() {
      const stage = $('stage'), stick = $('stick'), knob = stick.firstElementChild, touch = new Map(), R = 46;
      let moved = 0, origin = null, gap = 0;
      this.stick = [0, 0]; this.keys = new Set();
      const rest = () => { origin = null; this.stick = [0, 0]; stick.classList.remove('on'); stick.style.cssText = ''; knob.style.transform = ''; };
      stage.addEventListener('pointerdown', (e) => {
        if (this.fishing.stage !== 'off' || (e.button && e.pointerType === 'mouse')) return;
        touch.set(e.pointerId, [e.clientX, e.clientY]);
        stage.setPointerCapture(e.pointerId);
        if (touch.size === 1) { moved = 0; origin = [e.clientX, e.clientY]; } else { moved = 99; gap = 0; rest(); }
      });
      stage.addEventListener('pointermove', (e) => {
        const p = touch.get(e.pointerId);
        if (!p) return;
        p[0] = e.clientX; p[1] = e.clientY;
        if (touch.size === 2) { // zwei Finger: zoomen
          const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
          if (gap && d) this.world.zoomBy(gap / d);
          gap = d;
        } else if (origin) { // ein Finger: Steuerknüppel dort, wo der Daumen liegt
          let dx = p[0] - origin[0], dy = p[1] - origin[1];
          const d = Math.hypot(dx, dy);
          moved = Math.max(moved, d);
          if (moved < 8) return;
          if (d > R) { dx *= R / d; dy *= R / d; }
          stick.classList.add('on');
          stick.style.cssText = `left:${origin[0]}px;top:${origin[1]}px;bottom:auto;margin:-60px 0 0 -60px`;
          knob.style.transform = `translate(${dx}px,${dy}px)`;
          this.stick = [dx / R, dy / R];
        }
      });
      const end = (e) => {
        if (!touch.delete(e.pointerId)) return;
        const tap = origin && moved < 8 && e.type === 'pointerup';
        rest();
        if (!tap) return;
        this.close();
        const p = this.world.ground(e.clientX, e.clientY);
        if (p) this.player.walkTo(p); // Tippen heißt: dorthin laufen
      };
      stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
      stage.addEventListener('wheel', (e) => { e.preventDefault(); if (this.fishing.stage === 'off') this.world.zoomBy(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022)); }, { passive: false });
      $('go').addEventListener('click', () => this.startFishing());
      addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
      addEventListener('blur', () => { this.keys.clear(); touch.clear(); rest(); });
    }

    // ---- Schilder in der Landschaft ----
    listMarks() {
      const g = this.sim, s = g.s, out = [], add = (id, x, y, z, cls, html) => out.push({ id, x, y, z, cls, html });
      for (const p of g.pads()) add(p.id, p.x, 0.1, p.z + (p.id.startsWith('field') ? 2 : 1.45), s.money ? 'pad' : 'pad poor', `<i>${icon(p.icon)}${p.name}</i><b>${coin(p.left)}</b>`);
      for (const k of KINDS) if (g.open(k)) {
        const [x, z] = MAP.STANDS[k], n = g.stock(k);
        if (!n) add('s_' + k, x, 1.5, z, 'need', icon(k === 'fisch' ? 'karpfen' : k)); else if (n >= SHELF) add('s_' + k, x, 2, z, 'full', 'Voll');
      }
      for (const a in ANIMALS) if (s.pens[a].n && !s.pens[a].food) add('p_' + a, MAP.PENS[a][0], 2.4, MAP.PENS[a][1], 'need', icon(ANIMALS[a].feed));
      const front = g.line()[0];
      if (g.waiting) add('desk', MAP.DESK[0], 2.3, MAP.DESK[1] - 1, 'need', icon('kasse'));
      if (front) add('front', front.x, 2.35, front.z, 'say', front.got.slice(0, 3).map(icon).join(''));
      for (const c of g.customers) if (c.st === 'walk' && c.want.length && !c.path.length && !g.stock(c.want[0][0])) add('c' + c.id, c.x, 2.35, c.z, 'say', icon(c.want[0][0] === 'fisch' ? 'karpfen' : c.want[0][0]));
      if (s.order && this.world.truckT < 0) add('truck', MAP.TRUCK[0], 2.9, MAP.TRUCK[1], 'order', `${s.order.want.map(([k, n, h]) => `<i class="${h >= n ? 'ok' : ''}">${icon(k === 'fisch' ? 'karpfen' : k)}${h}/${n}</i>`).join('')}<b>${coin(s.order.pay)}</b>`);
      add('silo', MAP.SILO_SPOT[0], 0.9, MAP.SILO_SPOT[1] + 0.6, 'sign', 'Rest für halben Preis');
      if (s.cash) add('cash', MAP.CASH[0], 1.3, MAP.CASH[1], 'cash', coin(s.cash));
      if (g.free < 1) add('me', this.player.x, 3.1 + g.cap * 0.13, this.player.z, 'full', 'Korb voll');
      return out;
    }
    placeMarks() {
      const o = {}, v = this.v || (this.v = new THREE.Vector3()), k = Math.max(0.75, Math.min(1.1, 40 / this.world.view.dist)), live = new Set();
      if (this.fishing.stage === 'off') for (const m of this.listMarks()) {
        live.add(m.id);
        let el = this.marks.get(m.id);
        if (!el) { el = document.createElement('div'); $('marks').append(el); this.marks.set(m.id, el); }
        if (el.className !== 'mark ' + m.cls) el.className = 'mark ' + m.cls;
        put(el, `<span>${m.html}</span>`);
        this.world.project(v.set(m.x, m.y, m.z), o);
        el.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-50%) scale(${k.toFixed(3)})`;
      }
      for (const [id, el] of this.marks) if (!live.has(id)) { el.remove(); this.marks.delete(id); }
    }
    float(x, y, z, html) {
      const o = this.world.project(new THREE.Vector3(x, y, z), {}), el = document.createElement('div');
      el.className = 'float'; el.style.left = o.x + 'px'; el.style.top = o.y + 'px'; el.innerHTML = html;
      $('floats').append(el);
      setTimeout(() => el.remove(), 1250);
    }
    news(html, good = false, ms = 2600) {
      const box = $('news'), el = document.createElement('div');
      if (good) el.className = 'good'; else box.querySelectorAll(':scope > div:not(.good)').forEach((x) => x.remove());
      el.innerHTML = html;
      box.append(el);
      while (box.children.length > 2) box.firstChild.remove();
      setTimeout(() => el.remove(), ms);
    }
    react(e) {
      const me = this.player;
      if (e.type === 'item') { if (e.to === 'player') Sound.pop(this.sim.s.carry.length); else if (e.from === 'player') Sound.pop(this.sim.s.carry.length, true); }
      if (e.type === 'pay') Sound.pop(3);
      if (e.type === 'cash') { Sound.play('sell'); this.float(me.x, 2.6, me.z, `+${coin(e.sum)}`); }
      if (e.type === 'sale') { Sound.play('coin'); this.float(MAP.CASH[0], 1.8, MAP.CASH[1], `+${coin(e.sum)}`); }
      if (e.type === 'built') Sound.play('upgrade');
      if (e.type === 'fish') Sound.play('fish');
      if (e.type === 'fail') { Sound.play('fail'); this.news(e.text); }
      if (e.type === 'deliver') { Sound.play('deliver'); this.news(`<b>Lieferung unterwegs</b>${fmt(e.sum)} Münzen verdient`, true); }
      if (e.type === 'quest') { Sound.play('level'); this.news(`<b>Ziel geschafft</b>${fmt(e.money)} Münzen Belohnung`, true, 2600); }
      if (e.type === 'rain') this.news('Es regnet. Das Getreide wächst jetzt schneller.');
    }

    // ---- Kopfzeile und Hofbuch ----
    refresh(now = false) {
      const g = this.sim, q = g.questInfo();
      const n = `${g.s.carry.length}/${g.cap}`;
      if ($('storeNo').textContent !== n) $('storeNo').textContent = n;
      $('storage').classList.toggle('full', g.free < 1);
      $('quest').hidden = !q;
      if (this.down && !now) return; // nichts unter dem Finger austauschen
      if (q) put($('quest'), `${iconSpan('ziel')}<span>${q.text}${q.goal > 1 ? ` (${fmt(q.have)}/${fmt(q.goal)})` : ''}<b>+${fmt(q.money)}</b></span>`);
      if (this.tab) this.keepFocus($('sheetBody'), this[this.tab]());
    }
    keepFocus(el, html) {
      if (el._h === html) return;
      const f = el.contains(document.activeElement) ? document.activeElement.dataset.act : null, top = el.scrollTop;
      put(el, html);
      el.scrollTop = top;
      if (f) { const b = el.querySelector(`[data-act="${f}"]`); if (b) b.focus({ preventScroll: true }); }
    }
    countMoney(dt) {
      const m = this.sim.s.money, d = m - this.shownMoney;
      this.shownMoney = Math.abs(d) < 1 ? m : this.shownMoney + d * Math.min(1, dt * 12);
      const t = fmt(this.shownMoney + 0.5);
      if ($('moneyNo').textContent !== t) $('moneyNo').textContent = t;
    }
    open(tab) {
      this.tab = tab;
      $('sheetTitle').textContent = { buch: 'Hofbuch', zurueck: 'Willkommen zurück' }[tab];
      $('sheet').hidden = false;
      this.refresh(true);
      $('sheetBody').scrollTop = 0;
      this.before = document.activeElement;
      document.querySelector('#sheet .head button').focus({ preventScroll: true });
    }
    close() {
      if (!this.tab) return;
      this.tab = null;
      $('sheet').hidden = true;
      if (document.activeElement) document.activeElement.blur();
    }
    buch() {
      const g = this.sim, s = g.s, q = g.questInfo(), n = (k) => fmt(s.stats[k] || 0);
      return `<h3>${q ? `Ziel ${s.quest + 1} von ${QUESTS.length}` : 'Alle Ziele geschafft'}</h3><p>${q ? `${q.text} (${fmt(q.have)}/${fmt(q.goal)}). Belohnung: ${fmt(q.money)} Münzen` : 'Dein Hof ist der schönste weit und breit.'}</p>
        <h3>Im Hofladen</h3><div class="want">${g.kinds().map((k) => `<span>${icon(k === 'fisch' ? 'karpfen' : k)}${g.stock(k)}/${SHELF} ${kindName(k)}</span>`).join('')}</div>
        <h3>Fischalbum</h3><div class="album">${Object.keys(FISH).map((f) => { const a = s.album[f]; return `<div class="${a ? '' : 'unseen'}">${icon(f)}${a ? FISH[f].name : 'Unbekannt'}<small>${a ? `${fmt(a.n)}-mal, bis ${a.max.toLocaleString('de-DE')} kg` : FISH[f].rod ? `ab Angel ${FISH[f].rod + 1}` : 'noch nicht gefangen'}</small></div>`; }).join('')}</div>
        <h3>Dein Hof in Zahlen</h3><p>Münzen verdient: ${n('earned')}<br>Kunden bedient: ${n('served')}<br>Lieferungen: ${n('orders')}<br>Fische gefangen: ${n('fish')}</p>
        <h3>So geht es</h3><p>Zieh mit dem Daumen, um zu laufen, oder tippe auf eine Stelle. Am Computer gehen auch WASD und die Pfeiltasten.</p>
        <p>Lauf durch reife Felder, um zu ernten. Trag das Getreide zu seiner Auslage im Hofladen oder zu den Tieren. Steh an der Kasse, um Kunden zu bedienen, und hol dir das Geld daneben ab. Auf gestrichelten Plätzen bleibst du kurz stehen, um zu kaufen. Beim Drüberlaufen wird kein Geld ausgegeben.</p>
        <p>Übrige Ware nimmt der Landhandel am Silo zum halben Preis. Mit Personal läuft der Hof bis zu 8 Stunden weiter, wenn das Spiel zu ist.</p>
        <h3>Einstellungen</h3><div class="row"><button class="btn light" data-act="sound">Ton ist ${s.sound ? 'an' : 'aus'}</button><button class="btn ${this.sureReset ? 'warn' : 'light'}" data-act="reset">${this.sureReset ? 'Wirklich alles löschen?' : 'Neu anfangen'}</button></div>`;
    }
    zurueck() {
      const r = this.away;
      return `<p>Du warst ${dur(r.seconds)} weg.</p>${r.served ? `<div class="item">${iconSpan('muenze')}<div><strong>${fmt(r.cash)} Münzen liegen an der Kasse</strong><small>Dein Personal hat ${fmt(r.served)} Kunden bedient.</small></div></div>` : '<p>Stell einen Kassierer ein, dann verdienst du auch, wenn du nicht da bist.</p>'}<p></p><button class="btn" data-act="close">An die Arbeit</button>`;
    }
    welcome(r) { this.away = r; this.open('zurueck'); }
  }
  window.UI = UI;
})();
