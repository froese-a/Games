/* Alle Modelle entstehen aus einfachen Formen mit Farben an den Ecken: keine Bilddateien nötig. */
(function () {
  'use strict';
  const T = THREE;
  const tmp = new T.Object3D();

  // Eine Form einfärben und platzieren. color2 = Farbe im reifen Zustand (nur Pflanzen).
  function part(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, color2 = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    tmp.position.set(...p); tmp.rotation.set(...r);
    if (Array.isArray(s)) tmp.scale.set(...s); else tmp.scale.setScalar(s);
    tmp.updateMatrix();
    g.applyMatrix4(tmp.matrix);
    g.computeVertexNormals();
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const fill = (name, col) => {
      const c = new T.Color(col), a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute(name, new T.BufferAttribute(a, 3));
    };
    fill('color', color);
    if (color2 !== null) fill('color2', color2);
    return g;
  }
  const merge = (list) => T.mergeGeometries(list);
  const box = new T.BoxGeometry(1, 1, 1);
  const ball = new T.IcosahedronGeometry(1, 1);
  const smooth = new T.IcosahedronGeometry(1, 2);
  const seed = new T.IcosahedronGeometry(1, 0); // grob, für Körner in großer Zahl
  const stalk = new T.CylinderGeometry(1, 1, 1, 4, 1, true);
  const tube = new T.CylinderGeometry(1, 1, 1, 8);
  const cone = new T.ConeGeometry(1, 1, 8);
  const pyramid = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4); // Grundfläche 1 x 1
  const blade = new T.ConeGeometry(1, 1, 3);

  // Satteldach: Breite x, Höhe y, Tiefe z
  function gable(w, h, d) {
    const shape = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]);
    return new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
  }
  // Dach aus zwei Platten mit Überstand
  function roof(w, h, d, color, y, t = 0.18) {
    const len = Math.hypot(w / 2, h) + 0.45, a = Math.atan2(h, w / 2), out = [];
    for (const k of [-1, 1])
      out.push(part(box, color, { p: [k * (w / 4 + 0.12), y + h / 2 - 0.02, 0], r: [0, 0, -k * a], s: [len, t, d + 0.7] }));
    out.push(part(box, color, { p: [0, y + h + 0.02, 0], s: [0.35, 0.16, d + 0.7] }));
    return out;
  }

  const plants = {
    weizen() {
      const o = [];
      for (const [x, z, h] of [[0, 0, 1], [0.17, 0.09, 0.9], [-0.15, 0.13, 0.95], [0.04, -0.18, 0.88], [-0.17, -0.1, 0.84]]) {
        o.push(part(stalk, '#6fae35', { p: [x, h * 0.4, z], s: [0.022, h * 0.8, 0.022], color2: '#dcab3a' }));
        o.push(part(seed, '#8cc63f', { p: [x * 1.25, h * 0.9, z * 1.25], r: [z, 0, -x], s: [0.055, 0.17, 0.055], color2: '#f4c63d' }));
      }
      return merge(o);
    },
    mais() {
      const o = [part(stalk, '#4f9b34', { p: [0, 0.85, 0], s: [0.05, 1.7, 0.05], color2: '#5c9a36' })];
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4, y = 0.3 + i * 0.2;
        o.push(part(blade, i % 2 ? '#4aa336' : '#5fb53f', { p: [Math.cos(a) * 0.24, y + 0.18, Math.sin(a) * 0.24], r: [Math.sin(a) * 0.95, 0, -Math.cos(a) * 0.95], s: [0.075, 0.72, 0.03], color2: i % 2 ? '#4f9434' : '#68a83c' }));
      }
      for (const [k, y] of [[1, 0.85], [-1, 1.08]]) {
        o.push(part(seed, '#5fb53f', { p: [k * 0.13, y, 0.07], r: [0.15, 0, -k * 0.35], s: [0.1, 0.25, 0.1], color2: '#ffc21f' }));
        o.push(part(cone, '#5fb53f', { p: [k * 0.12, y - 0.13, 0.07], r: [Math.PI, 0, -k * 0.35], s: [0.12, 0.2, 0.12], color2: '#7fbf4a' }));
      }
      o.push(part(cone, '#8cc63f', { p: [0, 1.78, 0], s: [0.07, 0.3, 0.07], color2: '#d9b25a' }));
      return merge(o);
    },
    gerste() {
      const o = [];
      for (const [x, z, h] of [[0, 0, 0.85], [0.18, 0.05, 0.75], [-0.13, 0.15, 0.8], [0.02, -0.18, 0.74]]) {
        o.push(part(stalk, '#7db94a', { p: [x, h * 0.4, z], s: [0.022, h * 0.8, 0.022], color2: '#d8b45c' }));
        o.push(part(seed, '#a2cf62', { p: [x * 1.3, h * 0.88, z * 1.3], r: [z * 2, 0, -x * 2], s: [0.05, 0.15, 0.05], color2: '#e6c877' }));
        for (const k of [-1, 0, 1]) o.push(part(blade, '#b9dc7e', { p: [x * 1.5 + k * 0.05, h * 1.12, z * 1.5], r: [z * 2, 0, -x * 2 - k * 0.2], s: [0.012, 0.32, 0.012], color2: '#f3dd9d' }));
      }
      return merge(o);
    },
    hafer() {
      const o = [];
      for (const [x, z, h] of [[0, 0.02, 1.05], [0.17, -0.08, 0.95], [-0.16, -0.05, 0.9]]) {
        o.push(part(stalk, '#74b04c', { p: [x, h / 2, z], s: [0.022, h, 0.022], color2: '#d9c489' }));
        for (let i = 0; i < 6; i++) {
          const a = i * 2.2, y = h * (0.62 + i * 0.075), q = 0.15 - i * 0.017;
          o.push(part(cone, '#a5d07a', { p: [x + Math.cos(a) * q, y, z + Math.sin(a) * q], r: [Math.PI, 0, 0], s: [0.035, 0.12, 0.035], color2: '#f3e3b3' }));
        }
      }
      return merge(o);
    },
    roggen() {
      const o = [];
      for (const [x, z, h] of [[0, 0, 1.35], [0.16, 0.1, 1.2], [-0.15, 0.1, 1.28], [0.03, -0.17, 1.15]]) {
        o.push(part(stalk, '#5fa27a', { p: [x, h * 0.42, z], s: [0.022, h * 0.84, 0.022], color2: '#b98a4a' }));
        o.push(part(seed, '#79b98c', { p: [x * 1.2 + 0.05, h * 0.94, z * 1.2], r: [0, 0, -0.5], s: [0.05, 0.2, 0.05], color2: '#c8904a' }));
      }
      return merge(o);
    },
  };

  const legs = (color, x, z, h, w) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => part(box, color, { p: [a * x, h / 2, b * z], s: [w, h, w] }));
  const eyes = (x, y, z, s = 0.035) => [1, -1].map((k) => part(ball, '#1c1a18', { p: [x, y, k * z], s }));
  // Alle Tiere schauen nach +x
  const animals = {
    huhn() {
      return merge([
        part(smooth, '#fffaf0', { p: [0, 0.4, 0], s: [0.32, 0.26, 0.24] }),
        part(smooth, '#fffaf0', { p: [0.24, 0.68, 0], s: [0.14, 0.17, 0.13] }),
        part(ball, '#f1e6d2', { p: [-0.02, 0.42, 0.21], s: [0.2, 0.14, 0.06] }),
        part(ball, '#f1e6d2', { p: [-0.02, 0.42, -0.21], s: [0.2, 0.14, 0.06] }),
        part(cone, '#e9dcc4', { p: [-0.34, 0.56, 0], r: [0, 0, 0.8], s: [0.13, 0.34, 0.1] }),
        part(cone, '#f59a1b', { p: [0.42, 0.67, 0], r: [0, 0, -Math.PI / 2], s: [0.05, 0.13, 0.05] }),
        part(ball, '#e0322b', { p: [0.24, 0.87, 0], s: [0.11, 0.08, 0.03] }),
        part(ball, '#e0322b', { p: [0.37, 0.57, 0], s: [0.035, 0.06, 0.03] }),
        part(tube, '#f59a1b', { p: [0.02, 0.1, 0.09], s: [0.02, 0.2, 0.02] }),
        part(tube, '#f59a1b', { p: [0.02, 0.1, -0.09], s: [0.02, 0.2, 0.02] }),
        ...eyes(0.34, 0.72, 0.09, 0.024),
      ]);
    },
    kuh() {
      return merge([
        part(smooth, '#fbf7f0', { p: [0, 0.98, 0], s: [0.85, 0.46, 0.46] }),
        part(ball, '#3a2a22', { p: [0.2, 1.16, 0.26], s: [0.32, 0.26, 0.22] }),
        part(ball, '#3a2a22', { p: [-0.42, 1.06, -0.26], s: [0.3, 0.3, 0.21] }),
        part(ball, '#3a2a22', { p: [-0.5, 1.22, 0.16], s: [0.24, 0.18, 0.2] }),
        part(smooth, '#fbf7f0', { p: [0.95, 1.32, 0], s: [0.27, 0.27, 0.23] }),
        part(smooth, '#f0a9a0', { p: [1.15, 1.2, 0], s: [0.16, 0.15, 0.19] }),
        ...[1, -1].flatMap((k) => [
          part(ball, '#3a2a22', { p: [0.86, 1.42, k * 0.3], r: [k * 0.4, 0, 0], s: [0.07, 0.08, 0.17] }),
          part(cone, '#e8dcc0', { p: [0.9, 1.62, k * 0.14], r: [k * 0.3, 0, 0], s: [0.05, 0.2, 0.05] }),
        ]),
        part(ball, '#f0a9a0', { p: [-0.35, 0.58, 0], s: [0.2, 0.14, 0.17] }),
        part(tube, '#3a2a22', { p: [-0.87, 0.85, 0], r: [0, 0, -0.12], s: [0.03, 0.6, 0.03] }),
        ...legs('#e9e0d2', 0.5, 0.25, 0.66, 0.17), ...eyes(1.13, 1.42, 0.15, 0.04),
      ]);
    },
    schaf() {
      const o = [part(smooth, '#fff8ea', { p: [0, 0.72, 0], s: [0.55, 0.4, 0.4] })];
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, u = -0.45 + (i / 12) * 0.9;
        o.push(part(ball, i % 3 ? '#fffdf6' : '#f1e8d6', { p: [u, 0.78 + Math.sin(a) * 0.27, Math.cos(a) * 0.31], s: 0.22 }));
      }
      o.push(part(smooth, '#43383a', { p: [0.66, 0.92, 0], r: [0, 0, -0.4], s: [0.23, 0.17, 0.15] }), part(ball, '#fffdf6', { p: [0.55, 1.09, 0], s: [0.17, 0.12, 0.16] }));
      for (const k of [1, -1]) o.push(part(ball, '#43383a', { p: [0.55, 0.96, k * 0.21], r: [k * 0.5, 0, 0], s: [0.06, 0.05, 0.13] }), part(ball, '#ffffff', { p: [0.78, 0.96, k * 0.1], s: 0.035 }));
      return merge([...o, ...legs('#43383a', 0.28, 0.2, 0.42, 0.1)]);
    },
    schwein() {
      return merge([
        part(smooth, '#f5a7a4', { p: [0, 0.62, 0], s: [0.66, 0.42, 0.42] }),
        part(smooth, '#f8b5b0', { p: [0.6, 0.76, 0], s: [0.29, 0.28, 0.28] }),
        part(tube, '#ea8683', { p: [0.89, 0.71, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.13, 0.14] }),
        ...[1, -1].flatMap((k) => [
          part(cone, '#ea8683', { p: [0.55, 1.04, k * 0.17], r: [k * 0.3, 0, -0.3], s: [0.1, 0.2, 0.07] }),
          part(ball, '#9c4a4c', { p: [0.955, 0.72, k * 0.05], s: [0.02, 0.035, 0.022] }),
        ]),
        part(new T.TorusGeometry(0.08, 0.025, 5, 9), '#ea8683', { p: [-0.7, 0.75, 0], r: [0, 0.6, 0] }),
        ...legs('#ea9591', 0.34, 0.21, 0.32, 0.15), ...eyes(0.82, 0.86, 0.15, 0.034),
      ]);
    },
  };

  function barn() {
    const red = '#b8322a', white = '#fff6e6', o = [
      part(box, red, { p: [0, 2, 0], s: [7, 4, 6] }),
      part(gable(7, 2.6, 5.98), red, { p: [0, 4, 0] }),
      ...roof(7, 2.6, 6, '#5a4a48', 4),
      part(box, '#8a7a6c', { p: [0, 0.15, 0], s: [7.2, 0.3, 6.2] }),
      part(box, '#8f241e', { p: [0, 1.5, 3.03], s: [2.8, 2.8, 0.08] }),
      part(box, '#3a2620', { p: [0, 4.6, 3.03], s: [1.1, 1.1, 0.08] }),
    ];
    for (const x of [-1.45, 0, 1.45]) o.push(part(box, white, { p: [x, 1.5, 3.09], s: [0.14, 3, 0.1] }));
    for (const y of [0.15, 2.95]) o.push(part(box, white, { p: [0, y, 3.09], s: [3.04, 0.14, 0.1] }));
    for (const k of [-1, 1]) {
      const len = Math.hypot(1.45, 2.8), a = Math.atan2(2.8, 1.45);
      o.push(part(box, white, { p: [k * 0.725, 1.55, 3.08], r: [0, 0, a], s: [len, 0.11, 0.08] }), part(box, white, { p: [k * 0.725, 1.55, 3.08], r: [0, 0, -a], s: [len, 0.11, 0.08] }));
      for (const z of [-2.98, 2.98]) o.push(part(box, white, { p: [k * 3.45, 2, z], s: [0.2, 4, 0.16] }));
      o.push(part(box, white, { p: [k * 0.6, 4.6, 3.09], s: [0.12, 1.3, 0.1] }), part(box, white, { p: [0, 4.6 + k * 0.6, 3.09], s: [1.3, 0.12, 0.1] }));
    }
    return merge(o);
  }
  function house() {
    const o = [
      part(box, '#fff3dc', { p: [0, 1.5, 0], s: [5, 3, 4.4] }),
      part(gable(4.4, 2.2, 4.98).rotateY(Math.PI / 2), '#fff3dc', { p: [0, 3, 0] }),
      ...roof(4.4, 2.2, 5, '#c9572f', 3).map((g) => g.rotateY(Math.PI / 2)),
      part(box, '#a3968a', { p: [0, 0.15, 0], s: [5.2, 0.3, 4.6] }),
      part(box, '#a24a35', { p: [1.5, 4.9, -0.7], s: [0.6, 1.8, 0.6] }),
      part(box, '#2f6f5e', { p: [0, 1.15, 2.22], s: [0.95, 1.9, 0.1] }),
      part(ball, '#ffc928', { p: [0.32, 1.1, 2.3], s: 0.06 }),
      part(box, '#a3968a', { p: [0, 0.12, 2.6], s: [1.4, 0.24, 0.7] }),
    ];
    for (const x of [-1.6, 1.6]) {
      o.push(part(box, '#7b5638', { p: [x, 0.92, 2.32], s: [1.1, 0.22, 0.25] }));
      for (let i = 0; i < 5; i++) o.push(part(ball, ['#e8452c', '#ffc928', '#f27ba5'][i % 3], { p: [x - 0.4 + i * 0.2, 1.1, 2.34], s: 0.11 }));
      for (const k of [-1, 1]) o.push(part(box, '#2f6f5e', { p: [x + k * 0.62, 1.65, 2.22], s: [0.28, 1.1, 0.08] }));
    }
    return merge(o);
  }
  const houseWindows = () => merge([[-1.6, 1.65, 2.21], [1.6, 1.65, 2.21]].map((p) => part(box, '#ffffff', { p, s: [0.9, 1, 0.06] })));
  function silo(level) {
    const h = 4 + level * 0.8, o = [
      part(new T.CylinderGeometry(1.4, 1.4, 1, 18), '#dfe6e8', { p: [0, h / 2, 0], s: [1, h, 1] }),
      part(new T.SphereGeometry(1.4, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2), '#b8322a', { p: [0, h, 0], s: [1.03, 0.75, 1.03] }),
    ];
    for (let y = 0.7; y < h; y += 0.9) o.push(part(new T.TorusGeometry(1.41, 0.05, 5, 20), '#9fb0b5', { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }));
    for (let y = 0.3; y < h; y += 0.4) o.push(part(box, '#6d7c82', { p: [0.55, y, 1.42], s: [0.5, 0.06, 0.06] }));
    for (const k of [0.3, 0.8]) o.push(part(box, '#6d7c82', { p: [k, h / 2, 1.42], s: [0.06, h, 0.06] }));
    return merge(o);
  }
  const mill = () => merge([
    part(new T.CylinderGeometry(1.15, 1.9, 5.4, 8), '#fff3dc', { p: [0, 2.7, 0] }),
    part(new T.CylinderGeometry(1.95, 2, 0.5, 8), '#a3968a', { p: [0, 0.25, 0] }),
    part(new T.ConeGeometry(1.5, 1.6, 8), '#5a4a48', { p: [0, 6.2, 0] }),
    part(box, '#7b5638', { p: [0, 1, 1.75], r: [-0.13, 0, 0], s: [0.9, 1.7, 0.12] }),
    part(box, '#3a2620', { p: [0, 3.5, 1.42], r: [-0.13, 0, 0], s: [0.55, 0.7, 0.1] }),
    part(tube, '#7b5638', { p: [0, 5.2, 1.3], r: [Math.PI / 2, 0, 0], s: [0.14, 0.9, 0.14] }),
  ]);
  function millSails() {
    const o = [part(ball, '#7b5638', { s: 0.25 })];
    for (let i = 0; i < 4; i++) {
      const g = [part(box, '#7b5638', { p: [0, 1.5, 0], s: [0.1, 3, 0.08] }), part(box, '#ffffff', { p: [0.32, 1.8, 0.01], s: [0.52, 2.2, 0.04] })];
      for (let y = 0.9; y < 2.9; y += 0.45) g.push(part(box, '#a98055', { p: [0.32, y, 0.04], s: [0.56, 0.05, 0.05] }));
      g.forEach((x) => o.push(x.rotateZ((i * Math.PI) / 2)));
    }
    return merge(o);
  }
  const wheel = (x, y, z, r, w, hub = '#ffc928') => [
    part(new T.CylinderGeometry(r, r, w, 16), '#2b2a2c', { p: [x, y, z], r: [Math.PI / 2, 0, 0] }),
    part(new T.CylinderGeometry(r * 0.5, r * 0.5, w + 0.04, 10), hub, { p: [x, y, z], r: [Math.PI / 2, 0, 0] }),
  ];
  function tractor() {
    const g = '#2f8f3e', o = [
      part(box, g, { p: [0.75, 0.95, 0], s: [1.5, 0.65, 0.75] }), part(box, '#256f31', { p: [-0.35, 0.8, 0], s: [1, 0.6, 0.85] }),
      part(box, '#ffc928', { p: [1.51, 0.95, 0], s: [0.05, 0.5, 0.6] }), part(tube, '#3a3a3c', { p: [1.05, 1.6, 0.22], s: [0.05, 0.8, 0.05] }),
      part(box, g, { p: [-0.4, 2.2, 0], s: [1.25, 0.1, 1.15] }), part(box, '#bfe4ee', { p: [-0.35, 1.62, 0], s: [0.85, 1, 0.8] }),
      part(box, g, { p: [-0.55, 1.28, 0.62], s: [1.1, 0.1, 0.38] }), part(box, g, { p: [-0.55, 1.28, -0.62], s: [1.1, 0.1, 0.38] }),
    ];
    for (const x of [-0.85, 0.1]) for (const z of [-0.45, 0.45]) o.push(part(box, g, { p: [x, 1.65, z], s: [0.08, 1.1, 0.08] }));
    o.push(part(box, '#a9713f', { p: [-1.75, 0.62, 0], s: [1.15, 0.16, 1.45] }), part(box, '#3a3a3c', { p: [-1.05, 0.5, 0], s: [0.5, 0.08, 0.1] }), part(box, '#c98d55', { p: [-2.32, 0.82, 0], s: [0.07, 0.3, 1.45] }));
    for (const k of [-1, 1]) o.push(part(box, '#c98d55', { p: [-1.75, 0.82, k * 0.7], s: [1.15, 0.3, 0.07] }), ...wheel(-1.75, 0.34, k * 0.6, 0.34, 0.2));
    for (const k of [-1, 1]) o.push(...wheel(-0.5, 0.65, k * 0.62, 0.65, 0.34), ...wheel(1.15, 0.38, k * 0.5, 0.38, 0.24));
    return merge(o);
  }
  function truck() {
    const o = [
      part(box, '#2a7fa8', { p: [1.35, 1.15, 0], s: [1.3, 1.3, 1.5] }), part(box, '#bfe4ee', { p: [1.72, 1.45, 0], s: [0.6, 0.55, 1.52] }),
      part(box, '#2a7fa8', { p: [2.2, 0.8, 0], s: [0.6, 0.65, 1.4] }), part(box, '#3a3a3c', { p: [0.4, 0.45, 0], s: [4, 0.18, 1.1] }),
      part(box, '#a9713f', { p: [-0.6, 0.65, 0], s: [2.6, 0.15, 1.6] }),
    ];
    for (const z of [-0.8, 0.8]) for (const y of [0.95, 1.25]) o.push(part(box, '#c98d55', { p: [-0.6, y, z], s: [2.6, 0.2, 0.08] }));
    for (const [x, c] of [[-1.3, '#ffc21f'], [-0.5, '#f3e3b3'], [0.25, '#c8904a']]) o.push(part(ball, c, { p: [x, 1.05, 0], s: [0.42, 0.45, 0.6] }));
    for (const z of [-0.65, 0.65]) o.push(...wheel(1.8, 0.4, z, 0.4, 0.26, '#e9e4da'), ...wheel(-1.1, 0.4, z, 0.4, 0.26, '#e9e4da'));
    return merge(o);
  }
  function tree(kind) {
    if (kind === 'tanne') return merge([
      part(tube, '#6b4a30', { p: [0, 0.5, 0], s: [0.18, 1, 0.18] }),
      ...[[1.35, 1.5, '#2c6b45'], [1.05, 2.5, '#347a4e'], [0.7, 3.4, '#3f8a59']].map(([r, y, c]) => part(cone, c, { p: [0, y, 0], s: [r, 1.6, r] })),
    ]);
    const apple = kind === 'apfel', o = [part(new T.CylinderGeometry(0.16, 0.26, 1.7, 7), '#7b5638', { p: [0, 0.85, 0] })];
    for (const [x, y, z, s, c] of [[0, 2.5, 0, 1.2, '#4b9a3c'], [0.75, 2.15, 0.3, 0.8, '#58a844'], [-0.7, 2.2, 0.35, 0.85, '#428c37'], [0.1, 2.2, -0.75, 0.85, '#428c37'], [0.15, 3.25, 0.1, 0.8, '#67b54e']])
      o.push(part(ball, c, { p: [x, y, z], s }));
    if (apple) for (let i = 0; i < 9; i++) o.push(part(ball, '#e0322b', { p: [Math.cos(i * 2.4) * 1.12, 1.9 + (i % 4) * 0.38, Math.sin(i * 2.4) * 1.05], s: 0.14 }));
    return merge(o);
  }
  // Menschen in Teilen, damit Arme und Beine schwingen können. Schauen nach +x.
  function person({ shirt, pants, skin = '#f0b88c', hair = '#8a4b22', hat = null, apron = false }) {
    const o = [
      part(smooth, pants, { p: [0, 0.8, 0], s: [0.26, 0.28, 0.29] }), part(smooth, shirt, { p: [0, 1.06, 0], s: [0.26, 0.28, 0.32] }),
      part(smooth, skin, { p: [0.02, 1.52, 0], s: [0.28, 0.28, 0.27] }), part(ball, '#e59f74', { p: [0.3, 1.49, 0], s: [0.06, 0.055, 0.055] }),
      part(smooth, hair, { p: [-0.07, 1.57, 0], s: [0.265, 0.275, 0.29] }), ...eyes(0.27, 1.56, 0.1, 0.034),
    ];
    if (apron) o.push(part(box, '#ffffff', { p: [0.22, 0.95, 0], r: [0, 0, 0.06], s: [0.12, 0.55, 0.36] }));
    if (hat) o.push(part(new T.CylinderGeometry(0.52, 0.55, 0.05, 16), hat, { p: [0, 1.72, 0] }), part(new T.CylinderGeometry(0.22, 0.3, 0.26, 14), hat, { p: [0, 1.86, 0] }), part(new T.CylinderGeometry(0.3, 0.31, 0.07, 14), '#b8322a', { p: [0, 1.78, 0] }));
    return {
      body: merge(o),
      leg: merge([part(tube, pants, { p: [0, -0.22, 0], s: [0.11, 0.46, 0.11] }), part(smooth, '#3a2a22', { p: [0.06, -0.52, 0], s: [0.19, 0.11, 0.12] })]),
      arm: merge([part(tube, shirt, { p: [0, -0.15, 0], s: [0.085, 0.32, 0.085] }), part(tube, skin, { p: [0, -0.36, 0], s: [0.065, 0.18, 0.065] }), part(ball, skin, { p: [0, -0.46, 0], s: 0.085 })]),
    };
  }
  const ROD_TIP = [2.1, 0.9, 0];
  const rod = () => part(tube.clone().rotateZ(-Math.PI / 2), '#8a5a34', { p: [ROD_TIP[0] / 2, ROD_TIP[1] / 2, 0], r: [0, 0, Math.atan2(ROD_TIP[1], ROD_TIP[0])], s: [Math.hypot(ROD_TIP[0], ROD_TIP[1]) / 1, 0.03, 0.03] });
  // Ware: etwa 0,34 breit und 0,22 hoch, Unterkante bei 0
  function goods() {
    const sheaf = (straw, grain) => merge([
      part(new T.CylinderGeometry(0.075, 0.09, 0.24, 8), straw, { p: [-0.05, 0.11, 0], r: [0, 0, Math.PI / 2] }), part(tube, '#b8322a', { p: [-0.05, 0.11, 0], r: [0, 0, Math.PI / 2], s: [0.1, 0.05, 0.1] }),
      ...[[0, 0], [0.06, 0.05], [-0.05, 0.05], [0.05, -0.05], [-0.05, -0.05]].map(([y, z]) => part(seed, grain, { p: [0.13, 0.12 + y, z], s: [0.1, 0.05, 0.05] })),
    ]);
    const fishy = (body, belly, fin, s = 1) => merge([part(smooth, body, { p: [0, 0.11, 0], s: [0.21 * s, 0.09, 0.075] }), part(smooth, belly, { p: [0.02, 0.085, 0], s: [0.18 * s, 0.07, 0.065] }), part(blade, fin, { p: [-0.24 * s, 0.11, 0], r: [0, 0, -Math.PI / 2], s: [0.1, 0.13, 0.03] }), part(blade, fin, { p: [0, 0.2, 0], s: [0.07, 0.08, 0.02] }), ...eyes(0.15 * s, 0.13, 0.055, 0.02)]);
    return {
      weizen: sheaf('#dcab3a', '#f6c93f'), gerste: sheaf('#d8b45c', '#efd891'), hafer: sheaf('#cdb87c', '#fbf0cc'), roggen: sheaf('#a87435', '#c8904a'),
      mais: merge([part(smooth, '#ffc21f', { p: [0.04, 0.1, 0], s: [0.18, 0.085, 0.085] }), part(cone, '#5fae3c', { p: [-0.08, 0.1, 0.03], r: [0, 0, -Math.PI / 2], s: [0.1, 0.24, 0.08] }), part(cone, '#3f8a2c', { p: [-0.08, 0.09, -0.04], r: [0, 0, -Math.PI / 2], s: [0.09, 0.22, 0.07] })]),
      ei: merge([part(box, '#a9b7a0', { p: [0, 0.04, 0], s: [0.34, 0.08, 0.3] }), ...[-0.085, 0.085].flatMap((x) => [-0.07, 0.07].map((z) => part(seed, x * z > 0 ? '#fff6e6' : '#eac79c', { p: [x, 0.12, z], s: [0.07, 0.09, 0.07] })))]),
      milch: merge([-0.09, 0.09].flatMap((x) => [part(tube, '#ffffff', { p: [x, 0.08, 0], s: [0.075, 0.16, 0.075] }), part(tube, '#2a7fa8', { p: [x, 0.19, 0], s: [0.045, 0.06, 0.045] })])),
      wolle: merge([part(smooth, '#fff6e2', { p: [0, 0.12, 0], s: [0.17, 0.125, 0.15] }), part(new T.TorusGeometry(0.14, 0.022, 5, 12), '#e07b92', { p: [0, 0.12, 0], r: [0.5, 0.4, 0] })]),
      trueffel: merge([[0, 0.1, 0, 0.12], [0.11, 0.07, 0.05, 0.075], [-0.1, 0.07, -0.05, 0.08]].map(([x, y, z, r], i) => part(ball, ['#5b4032', '#6d4d3c', '#4a3328'][i], { p: [x, y, z], s: r }))),
      rotauge: fishy('#8fb3bf', '#e4eef0', '#e0533a', 0.85), karpfen: fishy('#c08a3a', '#f0cf8a', '#8f5f22', 1), forelle: fishy('#7d9a5c', '#f6c9a8', '#a96b4a', 1), zander: fishy('#7f8f6a', '#e8ead2', '#5d6b4a', 1.1), hecht: fishy('#4f7f3f', '#e9e6a8', '#a5602f', 1.25), wels: fishy('#4a4a58', '#b9b4b8', '#33333f', 1.35),
      geld: merge([part(box, '#6fbf6a', { p: [0, 0.04, 0], s: [0.36, 0.08, 0.22] }), part(box, '#e9f7dc', { p: [0, 0.045, 0], s: [0.09, 0.085, 0.225] })]),
    };
  }
  // Offener Hofladen: Holzboden, Auslagen, Kasse
  function shopFloor() {
    const o = [];
    for (let i = 0; i < 14; i++) o.push(part(box, i % 2 ? '#e3bd86' : '#dbb279', { p: [0, 0.03, -3.4 + i * 0.52], s: [19.4, 0.06, 0.52] }));
    return merge(o);
  }
  const TRIM = { weizen: '#dda227', mais: '#ffc21f', gerste: '#cfa94f', hafer: '#c9a85c', roggen: '#a86f34', ei: '#d23a2e', milch: '#2a7fa8', wolle: '#e07b92', trueffel: '#7a5642', fisch: '#3aa8a0' };
  function stand(k) {
    const o = [part(box, '#b57b47', { p: [0, 0.45, 0], s: [1.6, 0.78, 0.9] }), part(box, '#8a5a34', { p: [0, 0.86, 0], s: [1.74, 0.08, 1.02] }), part(box, TRIM[k], { p: [0, 0.5, 0.47], s: [1.62, 0.46, 0.06] }), part(box, '#ffffff', { p: [0, 0.5, 0.505], s: [0.62, 0.3, 0.03] })];
    for (const x of [-0.84, 0.84]) o.push(part(box, '#c98d55', { p: [x, 0.95, 0], s: [0.06, 0.14, 1.02] }));
    for (const z of [-0.48, 0.48]) o.push(part(box, '#c98d55', { p: [0, 0.95, z], s: [1.74, 0.14, 0.06] }));
    return merge(o);
  }
  const desk = () => merge([
    part(box, '#b8322a', { p: [0, 0.48, 0], s: [1.8, 0.92, 0.65] }), part(box, '#fff6e6', { p: [0, 0.97, 0], s: [1.95, 0.08, 0.78] }), part(box, '#ffc928', { p: [0, 0.5, 0.34], s: [1.3, 0.4, 0.04] }),
    part(box, '#4a4a58', { p: [0.45, 1.12, 0], s: [0.5, 0.24, 0.4] }), part(box, '#bfe4ee', { p: [0.45, 1.34, 0.05], r: [-0.3, 0, 0], s: [0.42, 0.26, 0.05] }),
  ]);
  // Gestrichelter Rahmen am Boden
  function padFrame() {
    const o = [];
    for (let i = 0; i < 4; i++) for (const k of [-1, 0, 1]) { const g = part(box, '#ffffff', { p: [k * 0.62, 0, 0.9], s: [k ? 0.56 : 0.4, 0.03, 0.11] }); o.push(g.rotateY((i * Math.PI) / 2)); }
    return merge(o);
  }
  // Zaun um ein Rechteck, vorn mit offenem Tor
  function fence(w, d) {
    const o = [], c = '#f6ead2', post = (x, z) => o.push(part(box, c, { p: [x, 0.45, z], s: [0.15, 0.9, 0.15] }));
    const rail = (x, z, l, along) => { for (const y of [0.38, 0.7]) o.push(part(box, c, { p: [x, y, z], s: along ? [l, 0.1, 0.06] : [0.06, 0.1, l] })); };
    for (let i = 0; i <= 5; i++) { const x = -w / 2 + (w * i) / 5; post(x, -d / 2); if (i !== 2 && i !== 3) post(x, d / 2); if (i && i < 5) { post(-w / 2, -d / 2 + (d * i) / 5); post(w / 2, -d / 2 + (d * i) / 5); } }
    rail(0, -d / 2, w, true); rail(-w / 2, 0, d, false); rail(w / 2, 0, d, false);
    rail(-w * 0.35, d / 2, w * 0.3, true); rail(w * 0.35, d / 2, w * 0.3, true);
    return merge(o);
  }
  // Kleiner Unterstand, Dachfarbe je Tierart
  const shed = (color) => merge([
    part(box, '#c98d55', { p: [0, 0.85, -0.7], s: [2.6, 1.7, 0.12] }), part(box, '#b57b47', { p: [-1.25, 0.85, 0], s: [0.12, 1.7, 1.5] }), part(box, '#b57b47', { p: [1.25, 0.85, 0], s: [0.12, 1.7, 1.5] }),
    part(box, color, { p: [0, 1.85, 0.1], r: [0.18, 0, 0], s: [3, 0.14, 2.1] }), part(box, '#f0cf6d', { p: [0, 0.08, 0], s: [2.3, 0.14, 1.2] }),
  ]);
  const trough = () => merge([part(box, '#8a5a34', { p: [0, 0.25, 0], s: [1.8, 0.4, 0.6] })]);
  const dock = () => {
    const o = [];
    for (let i = 0; i < 9; i++) o.push(part(box, i % 2 ? '#b98250' : '#a97345', { p: [0, 0.42, i * 0.42], s: [1.5, 0.1, 0.38] }));
    for (const z of [0.2, 3.2]) for (const x of [-0.65, 0.65]) o.push(part(tube, '#7b5638', { p: [x, 0.2, z], s: [0.09, 1.3, 0.09] }));
    o.push(part(tube, '#7b5638', { p: [0.45, 0.75, 2.6], s: [0.2, 0.5, 0.2] })); // Eimer
    return merge(o);
  };
  const fish = () => merge([part(smooth, '#2b6e80', { s: [0.42, 0.08, 0.15] }), part(blade, '#2b6e80', { p: [-0.48, 0, 0], r: [0, 0, -Math.PI / 2], s: [0.2, 0.25, 0.04] })]);

  window.Models = { part, merge, box, ball, smooth, tube, cone, pyramid, blade, plants, animals, barn, house, houseWindows, silo, mill, millSails, tractor, truck, tree, fence, shed, trough, dock, fish, person, rod, ROD_TIP, goods, shopFloor, stand, desk, padFrame };
})();
