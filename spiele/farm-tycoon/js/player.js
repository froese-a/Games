/* Die Spielfigur: laufen und Hindernissen ausweichen. Gearbeitet wird von selbst, sobald man am richtigen Ort steht. */
(function () {
  'use strict';
  const T = THREE, { MAP, clamp, FIELD_CROPS } = Farm;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Rechtecke, durch die niemand laufen kann: Mitte x, Mitte z, halbe Breite, halbe Tiefe
  const WALLS = [[-12.5, -15.5, 3.7, 3.2], [1.2, -16, 2.7, 2.8], [MAP.DESK[0], MAP.DESK[1], 0.95, 0.35], [MAP.TRUCK[0] + 0.4, MAP.TRUCK[1], 2.3, 0.8]];
  const ROUNDS = [[MAP.SILO[0], MAP.SILO[1], 1.5], [13, -16, 2.1], [-17.8, -13, 0.9], [-18.6, -11.4, 0.9], ...World.APPLES.map(([x, z]) => [x, z, 0.35])];
  for (const a in MAP.PENS) {
    const [x, z] = MAP.PENS[a], w = MAP.PEN_W / 2, d = MAP.PEN_D / 2, t = 0.06;
    WALLS.push([x, z - d, w, t], [x - w, z, t, d], [x + w, z, t, d], [x - w * 0.7, z + d, w * 0.3, t], [x + w * 0.7, z + d, w * 0.3, t], [x - 1.9, z - 2.3, 1.35, 0.7], [x + 2.1, z - 2.6, 0.9, 0.3]);
  }
  const DOCK = MAP.DOCK, DOCK_END = [DOCK[0] + 0.45, DOCK[1] + 3.05];
  const STOP = 0.6; // so viele Sekunden muss man stehen, bevor Geld ausgegeben wird
  const onDock = (x, z, edge = 0) => { const lz = z - DOCK[1], lx = x - DOCK[0] - lz * 0.15; return Math.abs(lx) < 0.75 - edge && lz > -0.3 && lz < 3.5 - edge; };

  class Player {
    constructor(sim, world) {
      Object.assign(this, { sim, world, x: -9.5, z: 8.4, face: 2.4, input: [0, 0], to: null, step: 0, speed: 0, fishing: false, still: 0, stacked: 0 });
      this.look = world.crowd.person({ shirt: '#d23a2e', pants: '#2a63a8', hat: '#f0cf6d' });
      this.look.group.scale.setScalar(1.2);
      this.rod = new T.Mesh(Models.rod(), world.mat);
      this.rod.position.set(0.1, -0.42, 0); this.rod.visible = false;
      this.look.arms[1].add(this.rod);
      const flat = (geo, color, opacity) => { const m = new T.Mesh(geo.rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); world.scene.add(m); return m; };
      this.ring = flat(new T.RingGeometry(0.66, 0.82, 28), '#ffffff', 0.85);
      this.arrow = flat(new T.ShapeGeometry(new T.Shape([[2.35, 0], [1.35, 0.68], [1.6, 0], [1.35, -0.68]].map((p) => new T.Vector2(...p)))), '#ffc928', 1);
      this.line = new T.Line(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3)), new T.LineBasicMaterial({ color: '#ffffff' }));
      this.line.frustumCulled = false; this.line.visible = false;
      world.scene.add(this.line);
      world.follow(this.x, this.z, true);
    }
    blocked(x, z) {
      const r = 0.32;
      if (x < -23 || x > 24.5 || z < -18.5 || z > 21) return true;
      for (const [a, b, w, d] of WALLS) if (Math.abs(x - a) < w + r && Math.abs(z - b) < d + r) return true;
      for (const k in MAP.STANDS) { const [a, b] = MAP.STANDS[k]; if (this.sim.open(k) && Math.abs(x - a) < 0.85 + r && Math.abs(z - b) < 0.5 + r) return true; }
      for (const [a, b, q] of ROUNDS) if (Math.hypot(x - a, z - b) < q + r) return true;
      if (this.sim.s.built.dock && onDock(x, z, 0.2)) return false;
      return Math.hypot((x - MAP.POND[0]) / (6.7 + r), (z - MAP.POND[1]) / (3.8 + r)) < 1;
    }
    // Schritt in eine Richtung, an Hindernissen entlangrutschen
    move(dx, dz, dist) {
      const stuck = this.blocked(this.x, this.z); // wer feststeckt, weil gerade etwas gebaut wurde, darf heraus
      for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
        const c = Math.cos(turn), s = Math.sin(turn), l = dist * (turn ? c : 1), x = this.x + (dx * c - dz * s) * l, z = this.z + (dx * s + dz * c) * l;
        if (stuck || !this.blocked(x, z)) { this.x = clamp(x, -23, 24.5); this.z = clamp(z, -18.5, 21); return; }
      }
    }
    walkTo(p) { this.to = { x: p.x, z: p.z, stuck: 0 }; }
    get atDock() { return this.sim.s.built.dock && (onDock(this.x, this.z) || Math.hypot(this.x - DOCK[0], this.z - DOCK[1] + 0.4) < 1.1); }
    fish(on) {
      this.fishing = this.rod.visible = on; this.line.visible = false; this.to = null;
      if (on) { [this.x, this.z] = DOCK_END; const b = this.world.bobber.position; this.face = Math.atan2(-(b.z - this.z), b.x - this.x); }
    }
    update(dt, goal) {
      const w = this.world;
      let dx = 0, dz = 0, push = 0;
      if (!this.fishing) {
        const [ix, iy] = this.input, len = Math.hypot(ix, iy);
        if (len > 0.12) {
          const c = Math.cos(w.view.yaw), s = Math.sin(w.view.yaw);
          push = Math.min(1, 0.25 + len); dx = (ix * c + iy * s) / len; dz = (-ix * s + iy * c) / len; this.to = null;
        } else if (this.to) {
          dx = this.to.x - this.x; dz = this.to.z - this.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.15 || this.to.stuck > 0.5) this.to = null; else { dx /= d; dz /= d; push = Math.min(1, 0.35 + d / 2); }
        }
      }
      const x0 = this.x, z0 = this.z;
      if (push) {
        this.move(dx, dz, push * this.sim.speed * dt);
        const turn = Math.atan2(-dz, dx) - this.face;
        this.face += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 13);
      }
      const real = dt > 0 ? Math.hypot(this.x - x0, this.z - z0) / dt : 0;
      if (this.to) this.to.stuck = real < 0.8 ? this.to.stuck + dt : 0;
      this.speed += (real - this.speed) * Math.min(1, dt * 12);
      this.still = push || this.speed > 0.4 ? 0 : this.still + dt;
      if (!this.fishing) { this.sim.act(this.x, this.z, dt, this.still > STOP); w.follow(this.x, this.z); }
      this.pose(dt, goal);
    }
    pose(dt, goal) {
      const t = this.world.time, y = this.sim.s.built.dock && onDock(this.x, this.z) ? 0.42 : this.world.fieldAt(this.x, this.z) >= 0 ? 0.12 : 0.05, L = this.look;
      this.y = y;
      this.world.crowd.walkPose(L, this.x, y, this.z, this.face, this.speed, dt, this.sim.s.carry.length > 0);
      if (this.fishing) L.arms.forEach((a) => (a.rotation.z = 1.15 + (this.world.bite ? 0.25 + Math.sin(t * 20) * 0.08 : Math.sin(t * 2) * 0.03)));
      this.ring.visible = !this.fishing;
      this.ring.position.set(this.x, y + 0.09, this.z);
      const far = goal && Math.hypot(goal[0] - this.x, goal[1] - this.z) > 2.6;
      this.arrow.visible = !!far && !this.fishing;
      if (far) {
        this.arrow.position.set(this.x, y + 0.35, this.z);
        this.arrow.rotation.y = Math.atan2(-(goal[1] - this.z), goal[0] - this.x);
        this.arrow.scale.setScalar(1.15 + (calm ? 0 : Math.sin(t * 5) * 0.08));
      }
      this.line.visible = this.fishing && this.world.bobber.visible;
      if (this.line.visible) {
        L.group.updateMatrixWorld(true);
        const tip = this.rod.localToWorld(new T.Vector3(...Models.ROD_TIP)), p = this.line.geometry.attributes.position, o = this.world.bobber.position;
        p.setXYZ(0, tip.x, tip.y, tip.z); p.setXYZ(1, o.x, o.y + 0.35, o.z); p.needsUpdate = true;
      }
    }
    // Ziel des gelben Pfeils
    questSpot() {
      const g = this.sim, q = g.questInfo(), s = g.s;
      if (!q) return null;
      const spot = (id) => { const p = g.pads().find((x) => x.id === id); return p && [p.x, p.z]; };
      const wantPad = q.stat.startsWith('b_') ? q.stat.slice(2) : q.stat.startsWith('u_') ? 'up_' + q.stat.slice(2) : null;
      if (wantPad) {
        const p = g.pads().find((x) => x.id === wantPad);
        if (p && s.money >= p.left) return [p.x, p.z];
        if (s.cash > 0) return MAP.CASH; // erst Geld holen
        return p && s.money > 0 ? spot(wantPad) : null;
      }
      if (q.at === 'field') return MAP.fieldPos(0);
      if (q.at === 'field1') return MAP.fieldPos(1);
      if (q.at === 'stand') return s.carry.length ? [MAP.STANDS.weizen[0], MAP.STANDS.weizen[1] - 1.1] : MAP.fieldPos(0);
      if (q.at === 'desk') return [MAP.DESK[0], MAP.DESK[1] - 1.2];
      if (q.at === 'cash') return s.cash > 0 ? MAP.CASH : null;
      if (q.at === 'huhn') return s.carry.includes('weizen') ? MAP.gate('huhn') : MAP.fieldPos(FIELD_CROPS.indexOf('weizen'));
      if (q.at === 'dock') return DOCK;
      if (q.at === 'truck') return s.order ? MAP.LOAD : null;
      return null;
    }
  }
  window.Player = Player;
})();
