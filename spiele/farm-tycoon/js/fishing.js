/* Angeln: auswerfen, auf den Biss warten, anschlagen, Fisch müde machen */
(function () {
  'use strict';
  const { ITEMS, FISH, clamp } = Farm, $ = (id) => document.getElementById(id);

  class Fishing {
    constructor(sim, world, player) {
      this.sim = sim; this.world = world; this.player = player; this.stage = 'off'; this.held = false;
      const b = $('fishBtn');
      const down = () => { if (this.stage === 'reel') this.held = true; else this.press(); };
      const up = () => (this.held = false);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.focus({ preventScroll: true }); down(); });
      addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      addEventListener('keydown', (e) => {
        if (this.stage === 'off' || (e.key !== ' ' && e.key !== 'Enter')) return;
        if (document.activeElement && document.activeElement.dataset.act === 'fishEnd') return;
        e.preventDefault(); if (!e.repeat) down();
      });
      addEventListener('keyup', up);
      // Bedienhilfen (Screenreader) lösen nur einen Klick ohne Zeiger aus
      b.addEventListener('click', (e) => { if (e.detail === 0 && e.pointerType === '' && this.stage !== 'reel') this.press(); });
    }
    open() {
      if (this.sim.free < 1) return this.sim.fail('Dein Korb ist voll. Bring die Ware erst in den Laden.');
      document.body.classList.add('angling');
      $('fishing').hidden = false;
      const back = { dist: this.world.goal.dist };
      const p = { x: Farm.MAP.POND[0], z: Farm.MAP.POND[1] }, tall = this.world.w / this.world.h < 0.9;
      this.world.lookAt(p.x, p.z + (tall ? 3 : 1.8), tall ? 40 : 32);
      this.player.fish(true);
      this.back = back;
      this.cast();
      $('fishBtn').focus({ preventScroll: true });
    }
    close() {
      if (this.back) Object.assign(this.world.goal, this.back); // Kamera zurück zum Hof
      this.back = null;
      this.player.fish(false);
      this.stage = 'off'; this.held = false;
      this.world.bobber.visible = this.world.bite = false;
      $('fishing').hidden = true;
      document.body.classList.remove('angling');
    }
    show(text, btn, now = false) {
      $('fishText').textContent = text;
      $('fishBtn').textContent = btn;
      $('fishBtn').classList.toggle('now', now);
      $('reel').hidden = this.stage !== 'reel';
      $('caught').hidden = this.stage !== 'done';
      this.world.bobber.visible = this.stage !== 'done' && this.stage !== 'lost';
      this.world.bite = this.stage === 'bite' || this.stage === 'reel';
    }
    cast(text = 'Warte, bis die Pose zuckt …') {
      this.stage = 'wait'; this.t = 1.4 + Math.random() * 3.2;
      Sound.play('cast');
      this.show(text, 'Anschlagen');
    }
    press() {
      if (this.stage === 'wait') { Sound.play('fail'); this.cast('Zu früh! Erst anschlagen, wenn die Pose zuckt.'); }
      else if (this.stage === 'bite') this.startReel();
      else if (this.stage === 'done' || this.stage === 'lost') { if (this.t <= 0) { if (this.sim.free < 1) { this.close(); this.sim.fail('Dein Korb ist voll. Bring die Ware erst in den Laden.'); } else this.cast(); } }
    }
    startReel() {
      this.prey = this.sim.rollFish();
      this.speed = FISH[this.prey.id].speed;
      this.width = 0.3 + this.sim.s.up.rod * 0.035;
      Object.assign(this, { x: 0.5, to: 0.5, zone: 0.5, v: 0, turn: 0.8, power: 0.4, held: false });
      this.stage = 'reel';
      $('prey').innerHTML = icon(this.prey.id);
      this.show('Bleib am Fisch! Halten zieht das Feld nach rechts.', 'Gedrückt halten');
    }
    update(dt) {
      if (this.stage === 'off') return;
      dt = Math.min(dt, 0.05);
      this.t -= dt;
      if (this.stage === 'wait' && this.t <= 0) {
        this.stage = 'bite'; this.t = 1.3 + this.sim.s.up.rod * 0.15;
        Sound.play('bite');
        this.show('Biss!', 'Jetzt anschlagen!', true);
      } else if (this.stage === 'bite' && this.t <= 0) this.cast('Zu spät, der Köder ist weg. Neuer Versuch …');
      else if (this.stage === 'reel') {
        if ((this.turn -= dt) <= 0) { this.to = 0.1 + Math.random() * 0.8; this.turn = (0.7 + Math.random() * 1.3) / this.speed; }
        const step = clamp(this.to - this.x, -1, 1), old = this.x;
        this.x += clamp(step * 2.2, -0.42 * this.speed, 0.42 * this.speed) * dt;
        this.v = (this.v + (this.held ? 2 : -2) * dt) * (1 - 1.6 * dt);
        this.zone += this.v * dt;
        const half = this.width / 2;
        if (this.zone < half || this.zone > 1 - half) { this.zone = clamp(this.zone, half, 1 - half); this.v *= -0.25; }
        const inside = Math.abs(this.x - this.zone) < half;
        this.power += (inside ? 0.24 : -0.15) * dt;
        $('zone').style.cssText = `left:${(this.zone - half) * 100}%;width:${this.width * 100}%`;
        $('zone').className = inside ? '' : 'off';
        $('prey').style.left = this.x * 100 + '%';
        if (Math.abs(this.x - old) > 0.0004) $('prey').style.transform = `scaleX(${this.x < old ? -1 : 1})`;
        $('catchBar').style.width = clamp(this.power, 0, 1) * 100 + '%';
        if (this.power >= 1) this.land(); else if (this.power <= 0) { this.stage = 'lost'; this.t = 0.4; Sound.play('lost'); this.show('Der Fisch hat sich losgerissen.', 'Nochmal'); }
      }
    }
    land() {
      const { id, kg } = this.prey, record = kg > ((this.sim.s.album[id] || {}).max || 0);
      this.stage = 'done'; this.t = 0.4; this.held = false;
      this.sim.landFish(this.prey);
      $('caught').innerHTML = `${iconSpan(id)}<div><b>${ITEMS[id].name}</b>${kg.toLocaleString('de-DE')} kg${record ? ', dein neuer Rekord' : ''}<br>Preis im Laden: ${ITEMS[id].base}</div>`;
      this.show('Gefangen!', 'Nochmal');
    }
  }
  window.Fishing = Fishing;
})();
