/* Alles, was sich im Hofladen bewegt: Ware, Kunden, Personal, Geld und Bauplätze */
(function () {
  'use strict';
  const T = THREE, M = Models, { MAP, ITEMS, KINDS, ANIMALS, SHELF, TROUGH } = Farm;
  const SHIRTS = ['#2a7fa8', '#e07b92', '#3d7f2d', '#f59a1b', '#7a5aa8', '#ffffff', '#c9572f', '#3aa8a0'], PANTS = ['#4a4a58', '#7a5642', '#2b4370', '#6d7c82'], HAIR = ['#3a2a22', '#8a4b22', '#e2b74c', '#c9572f', '#d8d4cc'], SKIN = ['#f0b88c', '#c98d5e', '#8d5a3a', '#f6cba6'];
  const pick = (l, n) => l[Math.floor(n) % l.length];

  class Crowd {
    constructor(world, sim) {
      Object.assign(this, { world, sim, list: [], flights: [], people: new Map(), step: 0 });
      this.o = new T.Object3D();
      // Je Ware ein Stapel gleicher Modelle, die jedes Bild neu verteilt werden
      this.pool = {};
      const geo = M.goods();
      for (const id of [...Object.keys(ITEMS), 'geld']) {
        const m = new T.InstancedMesh(geo[id], world.mat, id === 'geld' ? 130 : ITEMS[id].kg ? 60 : 170);
        m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
        world.scene.add(m); this.pool[id] = m;
      }
      // Ladenboden, Auslagen, Kasse
      world.mesh(M.shopFloor(), -9.2, 0, 12.6, 0, false);
      world.mesh(M.desk(), MAP.DESK[0], 0, MAP.DESK[1]);
      this.stands = {};
      for (const k of KINDS) this.stands[k] = world.mesh(M.stand(k), MAP.STANDS[k][0], 0, MAP.STANDS[k][1]);
      this.clerk = this.person({ shirt: '#3d7f2d', pants: '#4a4a58', hair: '#e2b74c', apron: true });
      this.helper = this.person({ shirt: '#f59a1b', pants: '#2a63a8', hat: '#e2b74c' });
      this.driver = this.person({ shirt: '#ffffff', pants: '#2a63a8', hat: '#3d7f2d' });
      // Bauplätze: Rahmen und Füllung
      this.padGeo = { frame: M.padFrame(), fill: new T.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2) };
      this.white = new T.MeshBasicMaterial({ color: '#ffffff' });
      this.fillMat = new T.MeshBasicMaterial({ color: '#ffc928', transparent: true, opacity: 0.75, depthWrite: false });
      this.back = new T.MeshBasicMaterial({ color: '#26301c', transparent: true, opacity: 0.28, depthWrite: false });
      this.pads = new Map();
      this.spot(MAP.CASH, '#ffc928'); this.spot([MAP.DESK[0], MAP.DESK[1] - 1.25], '#ffffff'); this.spot(MAP.LOAD, '#ffffff', 1.3); this.spot(MAP.SILO_SPOT, '#ffffff');
      sim.on((e) => {
        if (e.type === 'item') this.flights.push({ item: e.item, from: e.from, to: e.to, t: 0, seed: Math.random() });
        if (e.type === 'cash') for (let i = 0; i < Math.min(16, 3 + e.sum / 10); i++) this.flights.push({ item: 'geld', from: [MAP.CASH[0], 0.4 + i * 0.05, MAP.CASH[1]], to: 'player', t: -i * 0.035, seed: Math.random() });
        if (e.type === 'pay') this.flights.push({ item: 'geld', from: 'player', to: [e.x, 0.1, e.z], t: 0, seed: Math.random() });
        if (this.flights.length > 90) this.flights.splice(0, this.flights.length - 90);
      });
    }
    spot([x, z], color, s = 1) {
      const m = new T.Mesh(this.padGeo.frame, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 }));
      m.position.set(x, 0.075, z); m.scale.setScalar(s); this.world.scene.add(m);
    }
    person(look) {
      const g = new T.Group(), f = M.person(look);
      const add = (geo, x, y, z) => { const m = new T.Mesh(geo, this.world.mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
      add(f.body, 0, 0, 0);
      const legs = [add(f.leg, 0, 0.62, 0.14), add(f.leg, 0, 0.62, -0.14)], arms = [add(f.arm, 0, 1.18, 0.34), add(f.arm, 0, 1.18, -0.34)];
      this.world.scene.add(g);
      return { group: g, legs, arms, step: Math.random() * 6, geos: f };
    }
    walkPose(p, x, y, z, face, speed, dt, carrying) {
      const k = Math.min(1, speed / 4);
      p.step += dt * (3 + speed * 1.7) * (k > 0.05 ? 1 : 0.3);
      const s = Math.sin(p.step) * 0.85 * k;
      p.group.position.set(x, y + Math.abs(Math.cos(p.step)) * 0.08 * k, z);
      p.group.rotation.y = face;
      p.legs[0].rotation.z = s; p.legs[1].rotation.z = -s;
      p.arms[0].rotation.z = carrying ? 1.35 : -s; p.arms[1].rotation.z = carrying ? 1.35 : s;
    }
    put(id, x, y, z, ry = 0, s = 1) {
      const m = this.pool[id];
      if (m.count >= m.instanceMatrix.count) return;
      const o = this.o;
      o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    }
    // Getragener Stapel vor dem Bauch
    stack(list, x, y, z, face, s = 1, sway = 0, hide = 0) {
      const fx = Math.cos(face), fz = -Math.sin(face), n = Math.max(0, list.length - hide);
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / 2), side = (i % 2 ? 0.17 : -0.17) * s, d = 0.52 * s + Math.sin(this.world.time * 6 + row * 0.5) * 0.012 * row * sway;
        this.put(list[i], x + fx * d - fz * side, y + (1.02 + row * 0.23) * s, z + fz * d + fx * side, face, s);
      }
    }
    where(p) {
      if (p === 'player') { const q = this.player; return [q.x + Math.cos(q.face) * 0.5, q.y + 1.3 + this.sim.s.carry.length * 0.12, q.z - Math.sin(q.face) * 0.5]; }
      return Array.isArray(p) ? p : [p.x, 1.3, p.z];
    }
    update(dt) {
      const s = this.sim.s, g = this.sim, t = this.world.time;
      for (const id in this.pool) this.pool[id].count = 0;
      // Auslagen
      for (const k of KINDS) {
        const open = (this.stands[k].visible = g.open(k)), [x, z] = MAP.STANDS[k];
        if (!open) continue;
        let i = 0;
        for (const item in s.stands[k]) for (let n = s.stands[k][item]; n > 0; n--, i++) this.put(item, x - 0.6 + (i % 4) * 0.4, 0.93 + Math.floor(i / 8) * 0.24, z - 0.2 + (Math.floor(i / 4) % 2) * 0.42, ITEMS[item].kg ? 0 : ((i * 7) % 5) * 0.12);
      }
      // Tiere: fertige Produkte liegen am Tor, Futter füllt den Trog
      for (const a in ANIMALS) {
        const p = s.pens[a], [gx, gz] = MAP.gate(a);
        for (let i = 0; i < p.out; i++) this.put(ANIMALS[a].gives, gx - 0.75 + (i % 4) * 0.5, 0.1 + Math.floor(i / 8) * 0.24, gz - 1.6 + (Math.floor(i / 4) % 2) * 0.45);
        const f = this.world.pens[a].food;
        f.visible = p.food > 0; f.position.y = -0.22 + (p.food / TROUGH) * 0.24;
      }
      const bills = Math.min(96, Math.ceil(s.cash / 6));
      for (let i = 0; i < bills; i++) this.put('geld', MAP.CASH[0] - 0.42 + (i % 3) * 0.42, 0.1 + Math.floor(i / 12) * 0.1, MAP.CASH[1] - 0.45 + (Math.floor(i / 3) % 4) * 0.28);
      // Spieler
      const P = this.player, fly = this.flights.filter((f) => f.to === 'player' && f.item !== 'geld').length;
      if (P) this.stack(s.carry, P.x, P.y, P.z, P.face, 1.2, 1, fly);
      // Kunden
      const seen = new Set();
      for (const c of g.customers) {
        seen.add(c.id);
        let p = this.people.get(c.id);
        if (!p) {
          p = this.person({ shirt: pick(SHIRTS, c.id), pants: pick(PANTS, c.id * 1.7), hair: pick(HAIR, c.id * 2.3), skin: pick(SKIN, c.id * 1.3), hat: c.id % 5 === 0 ? pick(SHIRTS, c.id + 3) : null });
          Object.assign(p, { x: c.x, z: c.z, face: 0 }); this.people.set(c.id, p);
        }
        const look = c.moving ? Math.atan2(-c.dz, c.dx) : c.st === 'walk' ? Math.PI / 2 : c.st === 'queue' && c.q < 3 ? Math.PI / 2 : 0;
        this.glide(p, c, look, dt, c.got.length > 0);
        this.stack(c.got, p.x, 0.05, p.z, p.face, 0.9);
      }
      for (const [id, p] of this.people) if (!seen.has(id)) { this.world.scene.remove(p.group); Object.values(p.geos).forEach((q) => q.dispose()); this.people.delete(id); }
      // Personal
      this.clerk.group.visible = s.up.clerk > 0;
      if (s.up.clerk) { this.walkPose(this.clerk, MAP.DESK[0], 0.08, MAP.DESK[1] - 0.95, -Math.PI / 2, 0, dt, false); if (g.serveT > 0) this.clerk.arms.forEach((a, i) => (a.rotation.z = 1 + Math.sin(t * 16 + i * 2) * 0.4)); }
      const h = g.workers.helper; this.helper.group.visible = s.up.helper > 0;
      if (s.up.helper) { const p = this.helper; if (p.x === undefined) Object.assign(p, { x: h.x, z: h.z, face: 0 }); this.glide(p, h, h.moving ? Math.atan2(-h.dz, h.dx) : p.face, dt, h.carry.length > 0); this.stack(h.carry, p.x, 0.05, p.z, p.face); }
      const w = g.workers.tractor, m = this.world.tractor; m.visible = this.driver.group.visible = s.up.tractor > 0;
      if (m.visible) {
        const p = this.driver; if (p.x === undefined) Object.assign(p, { x: w.x, z: w.z, face: Math.PI / 2 });
        this.glide(p, w, w.moving ? Math.atan2(-w.dz, w.dx) : p.face, dt, true, 6);
        const c = Math.cos(p.face), q = -Math.sin(p.face);
        m.position.set(p.x, 0.08 + (w.moving ? Math.abs(Math.sin(t * 18)) * 0.05 : 0), p.z); m.rotation.y = p.face;
        p.group.position.set(p.x - c * 0.35, 0.6, p.z - q * 0.35); p.legs.forEach((l) => (l.rotation.z = 1.4));
        w.carry.forEach((it, i) => this.put(it, p.x - c * (1.5 + Math.floor((i % 6) / 3) * 0.45) - q * ((i % 3) - 1) * 0.42, 0.75 + Math.floor(i / 6) * 0.24, p.z - q * (1.5 + Math.floor((i % 6) / 3) * 0.45) + c * ((i % 3) - 1) * 0.42, p.face));
      }
      // Fliegende Ware
      this.flights = this.flights.filter((q) => {
        if ((q.t += dt * 3.6) >= 1) return false;
        if (q.t < 0) return true;
        const a = this.where(q.from), b = this.where(q.to), k = q.t;
        this.put(q.item, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * 1.3, a[2] + (b[2] - a[2]) * k, k * 6 + q.seed * 6);
        return true;
      });
      for (const id in this.pool) this.pool[id].instanceMatrix.needsUpdate = true;
      this.drawPads();
    }
    // Weiche Bewegung zwischen den Rechenschritten
    glide(p, c, look, dt, carrying, turnSpeed = 10) {
      const k = Math.min(1, dt * 14), x0 = p.x, z0 = p.z;
      if (Math.hypot(c.x - p.x, c.z - p.z) > 6) { p.x = c.x; p.z = c.z; }
      p.x += (c.x - p.x) * k; p.z += (c.z - p.z) * k;
      const turn = look - p.face;
      p.face += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * turnSpeed);
      this.walkPose(p, p.x, 0.05, p.z, p.face, dt ? Math.hypot(p.x - x0, p.z - z0) / dt : 0, dt, carrying);
    }
    drawPads() {
      const live = new Set();
      this.list = this.sim.pads();
      for (const p of this.list) {
        live.add(p.id);
        let m = this.pads.get(p.id);
        if (!m) {
          m = new T.Group();
          const back = new T.Mesh(this.padGeo.fill, this.back), fill = new T.Mesh(this.padGeo.fill, this.fillMat);
          back.position.y = 0.01; fill.position.y = 0.02;
          m.add(new T.Mesh(this.padGeo.frame, this.white), back, fill); m.userData.fill = fill;
          m.position.set(p.x, p.id.startsWith('field') ? 0.3 : 0.09, p.z); m.scale.setScalar(p.id.startsWith('field') ? 1.5 : 1);
          this.world.scene.add(m); this.pads.set(p.id, m);
        }
        const k = 1 - p.left / p.cost;
        m.userData.fill.scale.z = Math.max(0.001, k); m.userData.fill.position.z = 0.85 * (1 - k); m.userData.fill.visible = k > 0;
      }
      for (const [id, m] of this.pads) if (!live.has(id)) { this.world.scene.remove(m); this.pads.delete(id); }
    }
  }
  window.Crowd = Crowd;
})();
