// Die Glaswelt von Rider 3D: Himmel, Strecke, Motorrad, Splitter und Kamera.
// Echte Lichtbrechung (transmission in three.js) zeichnet alles doppelt und ist für alte Handys zu schwer.
// Deshalb rechnet jedes Glas den gebrochenen Blickstrahl selbst aus und schaut damit in einen Himmel,
// der nur aus einer Formel besteht (himmel im Shader). Rot, Grün und Blau werden etwas verschieden gebrochen.
globalThis.RiderWelt = (() => {
  'use strict';
  const T = THREE, { MITTE, klemme } = Rider3D;
  T.ColorManagement.enabled = false;
  const WASSER = -25, SICHT = 210;

  // Nachthimmel: oben, Mitte, Horizont, unten (Wasser), Mond; dazu Neon: akzent = Schienen, zweit = Gegenfarbe
  const FARBEN = [
    { oben: '#05030f', mitte: '#170a3a', horizont: '#5a1a78', unten: '#07051a', sonne: '#ff5fc0', akzent: '#ff2e9a', zweit: '#22d3ff', saeulen: ['#ff3fa8', '#2fd4ff', '#8a5bff'], stand: [.5, .2] },
    { oben: '#010a10', mitte: '#032836', horizont: '#067a78', unten: '#01141b', sonne: '#8affe6', akzent: '#12ffc4', zweit: '#2f8bff', saeulen: ['#17f5c0', '#2fa8ff', '#b6ff4a'], stand: [-.5, .3] },
    { oben: '#0c0308', mitte: '#350a1c', horizont: '#a8301c', unten: '#16040c', sonne: '#ffb15a', akzent: '#ff7a1a', zweit: '#ff2f5e', saeulen: ['#ff8a2a', '#ff3b52', '#ffd23f'], stand: [.3, .12] },
    { oben: '#02040f', mitte: '#0a1746', horizont: '#2f55c4', unten: '#040a22', sonne: '#dcecff', akzent: '#8f7bff', zweit: '#6ff0ff', saeulen: ['#7f8cff', '#7cf3ff', '#e07bff'], stand: [-.4, .26] },
  ];
  const farbe = (h) => new T.Color(h);
  const U = {
    uOben: { value: farbe('#fff') }, uMitte: { value: farbe('#fff') }, uHorizont: { value: farbe('#fff') }, uUnten: { value: farbe('#fff') }, uSonne: { value: farbe('#fff') },
    uAkzent: { value: farbe('#fff') }, uZweit: { value: farbe('#fff') }, uRichtung: { value: new T.Vector3(1, .3, 0) }, uZeit: { value: 0 }, uRad: { value: new T.Vector3() },
  };

  const HIMMEL = `
    #ifndef SCHEIBE
    #define SCHEIBE smoothstep(.9972, .9984, s) * .7
    #endif
    uniform vec3 uOben, uMitte, uHorizont, uUnten, uSonne, uAkzent, uZweit, uRichtung, uRad;
    uniform float uZeit;
    vec3 himmel(vec3 d) {
      float t = d.y;
      vec3 c = t > 0. ? mix(mix(uHorizont, uMitte, smoothstep(0., .26, t)), uOben, smoothstep(.12, .85, t)) : mix(uHorizont, uUnten, smoothstep(0., .45, -t));
      // Neonschleier wie Polarlicht, und ein leuchtender Rand am Horizont
      float b = sin(t * 9. + sin(d.x * 2.3 + d.z * 1.7) * 1.5 + d.z * 1.4 + uZeit * .05);
      c += mix(uZweit, uAkzent, .5 + .5 * sin(d.x * 2. - d.z * 3.)) * smoothstep(.45, 1., b) * .2 * smoothstep(.03, .3, t) * smoothstep(.95, .4, t);
      c += uHorizont * exp(-abs(t) * 26.) * .7;
      float s = max(dot(d, uRichtung), 0.);
      return c + uSonne * (pow(s, 10.) * .12 + pow(s, 120.) * .25 + SCHEIBE);
    }
    // Was sich im Glas spiegelt: der Himmel und lange Leuchtröhren darüber, die beim Fahren vorbeiziehen
    vec3 studio(vec3 d, vec3 ort) {
      vec3 c = himmel(d);
      vec2 p = d.xz / max(abs(d.y), .12) + ort.xz * .05;
      float a = abs(fract(p.x * .31 + p.y * .12) - .5), b = abs(fract(p.y * .27 - p.x * .09 + .3) - .5), oben = smoothstep(.02, .3, d.y);
      c += (vec3(.95) + uZweit * .4) * smoothstep(.09, .05, a) * oben;
      c += uAkzent * smoothstep(.07, .03, b) * oben * .9;
      return c + uZweit * smoothstep(.05, .02, abs(d.y + .16)) * .55;
    }`;
  const PUNKT = `
    varying vec3 vOrt, vNormale, vTint, vKante;
    #ifdef KANTIG
      attribute vec3 aKante;
    #endif
    varying vec2 vBahn;
    #ifdef BAHN
      attribute vec2 aBahn;
    #endif
    void main() {
      vec4 p = vec4(position, 1.);
      vec3 n = normal;
      vTint = vec3(1.);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
        n = mat3(instanceMatrix) * (n / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #endif
      #ifdef BAHN
        vBahn = aBahn;
      #elif defined(SAEULE)
        vBahn = vec2(abs(normal.y) > .5 ? -1. : uv.x * 6., position.y);
      #else
        vBahn = vec2(0.);
      #endif
      #ifdef KANTIG
        vKante = aKante;
      #else
        vKante = vec3(1.);
      #endif
      p = modelMatrix * p;
      vOrt = p.xyz;
      vNormale = mat3(modelMatrix) * n;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`;
  const GLAS = `
    precision highp float;
    ${HIMMEL}
    uniform vec3 uFarbe;
    uniform float uDichte, uAlpha, uLeuchten, uRiss, uPrisma, uEigen, uWoelbung, uSchliff;
    varying vec3 vOrt, vNormale, vTint, vKante;
    varying vec2 vBahn;
    void main() {
      vec3 v = normalize(vOrt - cameraPosition), n = normalize(vNormale);
      #ifdef KANTIG
        // Jede Facette ist leicht gewölbt, damit Lichter darüber wandern statt sie flach zu füllen
        n = normalize(n + (vOrt - uRad) * uWoelbung);
      #endif
      if (dot(v, n) > 0.) n = -n;
      float f = pow(1. - max(-dot(v, n), 0.), 3.5);
      vec3 tint = uFarbe * vTint;
      if (uPrisma > 0.) tint = mix(tint, .62 + .38 * cos(6.283 * (n.x * .5 + n.y * .7 + v.x * .6 + uZeit * .05) + vec3(0., 2.1, 4.2)), uPrisma);
      vec3 g = vec3(himmel(refract(v, n, .74)).r, himmel(refract(v, n, .69)).g, himmel(refract(v, n, .64)).b);
      // Gefärbtes Glas: Grundhelligkeit von innen, dazu das Licht, das hindurchscheint
      g = mix(g, vec3(dot(g, vec3(.3, .59, .11)) * .9 + .16 + .8 * pow(.5 + .5 * dot(refract(v, n, .67), normalize(vec3(.3, .8, .5))), 4.)), uEigen);
      g *= mix(vec3(1.), tint, uDichte);
      vec3 s = studio(reflect(v, n), vOrt);
      vec3 c = g * (1. - .5 * f) + s * mix(.16 + .84 * f, .5 + .5 * f, uEigen) * mix(vec3(1.), tint + .25, uEigen * .35);
      c += (uSonne + .5) * pow(max(dot(reflect(v, n), uRichtung), 0.), 120.) * .9;
      #ifdef KANTIG
        // Geschliffene Kanten fangen Licht
        vec3 kk = vKante / max(fwidth(vKante), vec3(1e-4));
        c += (tint * .7 + .3) * (1. - smoothstep(.3, 1.2, min(kk.x, min(kk.y, kk.z)))) * .26 * uSchliff;
      #endif
      c = mix(c, tint * 1.05, uLeuchten);
      float a = uAlpha + (1. - uAlpha) * f;
      #ifdef BAHN
        // vBahn.x: Weg entlang der Bahn, .y: 0 Glas, 1 leuchtende Schiene, 2 Schliffkante
        float schiene = 1. - step(.5, abs(vBahn.y - 1.)), kante = step(1.5, vBahn.y);
        float strich = smoothstep(.06, .03, abs(fract(vBahn.x / 4.) - .5)) * (1. - schiene) * (1. - kante) * step(.02, abs(vNormale.y));
        c = mix(c, uZweit, strich * .5 + kante * .35);
        c = mix(c, uAkzent * 1.1 + .12, schiene);
        a = max(a, max(schiene, max(kante * .92, strich * .7)));
      #endif
      #ifdef SAEULE
        // vBahn.x: rundherum, ganze Zahlen sind die senkrechten Kanten, -1 oben. vBahn.y: Höhe
        if (vBahn.x < -.5 && vOrt.y < ${WASSER}.) discard;                // Deckel im Spiegelbild sähe man von unten
        float deckel = step(vBahn.x, -.5), rand = (1. - deckel) * smoothstep(.455, .475, abs(fract(vBahn.x) - .5)) * smoothstep(150., 50., distance(vOrt, cameraPosition));
        c = mix(c, s * .6 + tint * .3, deckel * .7);
        c = mix(c, tint, rand * .95);
        a = max(.5 + f * .35, max(rand, deckel * .85));
      #endif
      c = mix(c, vec3(1.), uRiss * (.45 + .3 * step(.5, fract(vOrt.x * 1.7 + vOrt.z * 2.3))));
      float w = distance(vOrt, cameraPosition);
      c = mix(c, uHorizont, smoothstep(70., ${SICHT}., w) * .95);
      gl_FragColor = vec4(c, a * smoothstep(${SICHT + 10}., ${SICHT - 25}., w));
    }`;
  function glas(o = {}) {
    return new T.ShaderMaterial({
      vertexShader: PUNKT, fragmentShader: GLAS, defines: o.kantig ? { KANTIG: 1 } : o.bahn ? { BAHN: 1 } : o.fern ? { SAEULE: 1 } : {}, transparent: (o.alpha ?? 1) < 1 || !!o.fern, side: o.beide ? T.DoubleSide : 0,
      uniforms: { ...U, uFarbe: { value: farbe(o.farbe || '#fff') }, uDichte: { value: o.dichte ?? .6 }, uAlpha: { value: o.alpha ?? 1 }, uLeuchten: { value: o.leuchten ?? 0 }, uRiss: { value: 0 }, uEigen: { value: o.eigen ?? 0 }, uPrisma: { value: 0 }, uWoelbung: { value: o.woelbung ?? 0 }, uSchliff: { value: o.schliff ?? 1 } },
    });
  }

  // ------------------------------------------------------------ Der Weg macht Kurven

  const tafel = [[0, 0]], ANFANG = -80;
  const richtung = (x) => .6 * Math.sin(x / 105) + .4 * Math.sin(x / 61 + 1);
  function weg(x) {
    const u = Math.max(0, x - ANFANG), i = Math.floor(u), t = u - i;
    while (tafel.length < i + 2) {
      const [a, b] = tafel[tafel.length - 1], w = richtung(ANFANG + tafel.length - .5);
      tafel.push([a + Math.cos(w), b + Math.sin(w)]);
    }
    const a = tafel[i], b = tafel[i + 1];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  function ort(x, y, z = 0, v = new T.Vector3()) {
    const [a, b] = weg(x), w = richtung(x);
    return v.set(a - Math.sin(w) * z, y, b + Math.cos(w) * z);
  }
  const eins = new T.Vector3(1, 1, 1), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), O = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), M = new T.Matrix4();
  // Lage eines Gegenstands: vorn = Fahrtrichtung, um h geneigt, um neigung zur Seite gelegt
  function lage(m, x, y, z, h = 0, neigung = 0, gross = eins) {
    const w = richtung(x), c = Math.cos(h), s = Math.sin(h);
    X.set(Math.cos(w) * c, s, Math.sin(w) * c);
    Y.set(-Math.cos(w) * s, c, -Math.sin(w) * s);
    Z.set(-Math.sin(w), 0, Math.cos(w));
    if (neigung) { const n = Math.cos(neigung), k = Math.sin(neigung), y0 = Y.clone(); Y.multiplyScalar(n).addScaledVector(Z, k); Z.multiplyScalar(n).addScaledVector(y0, -k); }
    return m.makeBasis(X, Y, Z).scale(gross).setPosition(ort(x, y, z, O));
  }

  // ------------------------------------------------------------ Bahn als geschliffenes Glasband

  // Querschnitt: [z0, y0, z1, y1, Art]
  const PROFIL = [
    [-1.12, 0, 1.12, 0, 0], [-1.3, 0, -1.12, 0, 1], [1.12, 0, 1.3, 0, 1],
    [-1.5, -.16, -1.3, 0, 2], [1.3, 0, 1.5, -.16, 2], [-1.5, -.42, -1.5, -.16, 0], [1.5, -.16, 1.5, -.42, 0], [1.5, -.42, -1.5, -.42, 0],
  ];
  // Bewegliche Bahnen werden jedes Bild neu gelegt: p = ihre Punkte gerade jetzt, alt = die vorhandene Form
  function band(b, p = b.punkte, alt = null) {
    const n = p.length, f = PROFIL.length, da = alt?.attributes, lage3 = da ? da.position.array : new Float32Array((n * f * 2 + 8) * 3), norm = da ? da.normal.array : new Float32Array(lage3.length), bahn = da ? da.aBahn.array : new Float32Array((n * f * 2 + 8) * 2), index = [];
    const v = new T.Vector3();
    let j = 0;
    const setze = (q, z, y, nz, ny, nt, art) => {
      const w = richtung(q.x), s = Math.sin(q.h), c = Math.cos(q.h);
      ort(q.x - s * y, q.y + c * y, q.z + z, v).toArray(lage3, j * 3);
      norm[j * 3] = Math.cos(w) * (-s * ny + c * nt) - Math.sin(w) * nz; norm[j * 3 + 1] = c * ny + s * nt; norm[j * 3 + 2] = Math.sin(w) * (-s * ny + c * nt) + Math.cos(w) * nz;
      bahn[j * 2] = q.s + b.x0; bahn[j * 2 + 1] = art;
      return j++;
    };
    for (const [z0, y0, z1, y1, art] of PROFIL) {
      const l = Math.hypot(z1 - z0, y1 - y0), nz = -(y1 - y0) / l, ny = (z1 - z0) / l;
      p.forEach((q, i) => {
        const a = setze(q, z0, y0, nz, ny, 0, art);
        setze(q, z1, y1, nz, ny, 0, art);
        if (i) index.push(a - 2, a, a - 1, a, a + 1, a - 1);
      });
    }
    for (const [q, r] of [[p[0], -1], [p[n - 1], 1]]) {
      const a = setze(q, -1.5, -.05, 0, 0, r, 2); setze(q, 1.5, -.05, 0, 0, r, 2); setze(q, 1.5, -.42, 0, 0, r, 2); setze(q, -1.5, -.42, 0, 0, r, 2);
      index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
    if (alt) { da.position.needsUpdate = da.normal.needsUpdate = true; return alt; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(lage3, 3));
    g.setAttribute('normal', new T.BufferAttribute(norm, 3));
    g.setAttribute('aBahn', new T.BufferAttribute(bahn, 2));
    g.setIndex(index);
    return g;
  }
  // Pfeile auf den Schubstrecken
  function pfeile(b) {
    const orte = [], norm = [], v = new T.Vector3(), i0 = b.punkte[0];
    for (let s = 1; s < Math.min(b.laenge, 9) - 1; s += 1.8) {
      const q = (z, x) => { ort(i0.x + s + x, i0.y + .04, z, v); orte.push(v.x, v.y, v.z); norm.push(0, 1, 0); };
      for (const e of [-1, 1]) { q(0, .9); q(e * .85, 0); q(e * .85, -.5); q(0, .9); q(e * .85, -.5); q(0, .4); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(orte), 3));
    g.setAttribute('normal', new T.BufferAttribute(new Float32Array(norm), 3));
    return g;
  }

  // ------------------------------------------------------------ Motorrad

  const RAEDER = [
    { name: 'Eisblau', preis: 0, farbe: '#2fd8ff' }, { name: 'Smaragd', preis: 40, farbe: '#1fffa0' },
    { name: 'Bernstein', preis: 80, farbe: '#ffa51f' }, { name: 'Kobalt', preis: 140, farbe: '#3f63ff' },
    { name: 'Rubin', preis: 220, farbe: '#ff2350' }, { name: 'Amethyst', preis: 320, farbe: '#b44dff' },
    { name: 'Rauchglas', preis: 450, farbe: '#8c9db3' }, { name: 'Prisma', preis: 700, farbe: '#ffffff', prisma: 1 },
  ];

  // Jedes Dreieck wird eine eigene, flache Facette und kennt seine Kanten (aKante)
  function facetten(g) {
    const f = g.index ? g.toNonIndexed() : g, n = f.attributes.position.count, k = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) k[i * 3 + i % 3] = 1;
    f.setAttribute('aKante', new T.BufferAttribute(k, 3));
    f.computeVertexNormals();
    return f;
  }
  // Körper aus Querschnitten: [x, [y, z], ...], jeweils die rechte Hälfte von oben nach unten, links gespiegelt
  function schliff(ringe) {
    const voll = ringe.map(([x, ...p]) => [...p, ...p.slice(1, -1).reverse().map(([y, z]) => [y, -z])].map(([y, z]) => [x, y, z])), o = [];
    const m = voll[0].length, dreieck = (a, b, c) => o.push(...a, ...b, ...c);
    for (let i = 1; i < voll.length; i++) for (let j = 0; j < m; j++) {
      const a = voll[i - 1][j], b = voll[i - 1][(j + 1) % m], c = voll[i][j], d = voll[i][(j + 1) % m];
      if ((i + j) % 2) { dreieck(a, b, c); dreieck(b, d, c); } else { dreieck(a, b, d); dreieck(a, d, c); }
    }
    const e = voll[voll.length - 1];
    for (let j = 1; j < m - 1; j++) { dreieck(voll[0][0], voll[0][j + 1], voll[0][j]); dreieck(e[0], e[j], e[j + 1]); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(o), 3));
    return facetten(g);
  }

  function motorrad() {
    const alles = new T.Group(), kantig = true;
    const lack = glas({ dichte: .96, alpha: .88, eigen: 1, kantig, woelbung: .3 }), dunkel = glas({ farbe: '#141a2c', dichte: .95, eigen: 1, kantig, woelbung: .2, schliff: .25 }), chrom = glas({ farbe: '#dfe9ff', dichte: .8, eigen: 1, kantig }),
      licht = glas({ leuchten: 1 }), kern = glas({ leuchten: .8 }), rot = glas({ farbe: '#ff2440', leuchten: 1 }), scheibe = glas({ farbe: '#cfe6ff', alpha: .4, dichte: .5, eigen: .5, kantig });
    const da = (g, m, x = 0, y = 0, z = 0) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); alles.add(k); return k; };
    const splitterG = facetten(new T.OctahedronGeometry(1)), stabG = facetten(new T.CylinderGeometry(1, 1, 1, 6));
    const klinge = (m, x, y, z, a, b, c, dreh = 0) => { const k = da(splitterG, m, x, y, z); k.scale.set(a, b, c); k.rotation.z = dreh; return k; };
    const stab = (m, a, b, r) => {
      const u = new T.Vector3(...a), w = new T.Vector3(...b), k = da(stabG, m);
      k.scale.set(r, u.distanceTo(w), r); k.position.copy(u).add(w).multiplyScalar(.5);
      k.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(u).normalize());
    };
    // Leuchtender Kern, den man durch das Glas sieht
    klinge(kern, .2, .12, 0, .5, .1, .07, -.12);
    klinge(dunkel, .08, -.24, 0, .34, .17, .2);
    // Verkleidung und Tank
    da(schliff([
      [-.46, [.27, 0], [.25, .07], [.18, .1], [.1, .07], [.07, 0]],
      [-.2, [.45, 0], [.37, .15], [.16, .2], [-.12, .15], [-.2, 0]],
      [.12, [.55, 0], [.45, .19], [.17, .3], [-.22, .17], [-.32, 0]],
      [.36, [.52, 0], [.43, .22], [.18, .27], [-.14, .2], [-.24, 0]],
      [.62, [.43, 0], [.35, .18], [.24, .31], [.15, .2], [.12, 0]],
      [.88, [.29, 0], [.25, .13], [.19, .19], [.14, .11], [.13, 0]],
      [1.16, [.1, 0], [.09, .03], [.08, .04], [.07, .02], [.06, 0]],
    ]), lack);
    // Kurzes Heck, endet noch über dem Hinterrad
    da(schliff([
      [-.98, [.55, 0], [.54, .03], [.52, .05], [.49, .03], [.48, 0]],
      [-.84, [.49, 0], [.46, .1], [.39, .14], [.34, .07], [.33, 0]],
      [-.68, [.4, 0], [.36, .12], [.29, .18], [.22, .09], [.2, 0]],
      [-.36, [.3, 0], [.27, .1], [.19, .14], [.1, .08], [.06, 0]],
    ]), lack);
    da(schliff([[-.78, [.51, 0], [.49, .07], [.43, .1], [.42, .05], [.42, 0]], [-.56, [.43, 0], [.4, .1], [.33, .12], [.32, .06], [.32, 0]], [-.26, [.44, 0], [.38, .08], [.3, .1], [.3, .05], [.3, 0]]]), dunkel);
    da(schliff([[.3, [.53, 0], [.5, .1], [.45, .15], [.43, .08], [.42, 0]], [.48, [.62, 0], [.56, .1], [.44, .19], [.4, .1], [.38, 0]], [.9, [.33, 0], [.3, .08], [.25, .13], [.22, .06], [.22, 0]]]), scheibe).renderOrder = 3;
    const raeder = [[-.74, 1.7], [.76, 1.15]].map(([x, dick]) => {
      const r = new T.Group();
      r.position.set(x, -MITTE + .37, 0);
      const teil = (g, m, z) => { const k = new T.Mesh(g, m); k.scale.z = z; r.add(k); return k; };
      teil(facetten(new T.TorusGeometry(.275, .095, 6, 18)), dunkel, dick);
      teil(new T.TorusGeometry(.2, .017, 6, 36), licht, 1).position.z = .085 * dick;
      teil(new T.TorusGeometry(.2, .017, 6, 36), licht, 1).position.z = -.085 * dick;
      for (let i = 0; i < 5; i++) { const w = i * Math.PI * .4, k = teil(splitterG, chrom, .05); k.position.set(Math.cos(w) * .1, Math.sin(w) * .1, 0); k.scale.set(.11, .035, .06); k.rotation.z = w + .35; }
      alles.add(r);
      return r;
    });
    for (const e of [-1, 1]) {
      stab(chrom, [.5, .36, e * .13], [.76, -.25, e * .15], .03);
      stab(chrom, [-.12, -.18, e * .17], [-.74, -.25, e * .21], .042);
      stab(dunkel, [.38, .5, e * .1], [.3, .5, e * .4], .028);
      stab(chrom, [-.1, -.3, e * .16], [-.6, -.02, e * .24], .045);        // Auspuff
      stab(rot, [-.6, -.02, e * .24], [-.63, -.005, e * .245], .034);
      klinge(lack, .4, .12, e * .3, .46, .1, .035, .28);                   // Klingen an den Seiten
      klinge(lack, .02, -.16, e * .24, .36, .09, .03, -.18);
      klinge(lack, -.72, .36, e * .16, .22, .05, .025, -.36);
      klinge(licht, .3, .02, e * .3, .3, .014, .012, .28);
      klinge(licht, .93, .2, e * .15, .1, .025, .02, -.35);
    }
    klinge(rot, -.96, .52, 0, .06, .035, .1);
    alles.matrixAutoUpdate = false;
    return {
      alles, raeder,
      faerbe(r) { for (const m of [lack, licht, kern]) { m.uniforms.uFarbe.value.set(r.farbe); m.uniforms.uPrisma.value = r.prisma || 0; } },
    };
  }

  // ------------------------------------------------------------ Aufbau

  return {
    RAEDER, FARBEN,
    starte(leinwand) {
      const zeichner = new T.WebGLRenderer({ canvas: leinwand, antialias: false, powerPreference: 'high-performance' });
      const szene = new T.Scene(), kamera = new T.PerspectiveCamera(60, 1, .1, 900), ruhig = matchMedia('(prefers-reduced-motion: reduce)');
      const viele = (g, m, n, bunt) => {
        const k = new T.InstancedMesh(g, m, n);
        k.instanceMatrix.setUsage(T.DynamicDrawUsage);
        k.frustumCulled = false; k.count = 0;
        if (bunt) for (let i = 0; i < n; i++) k.setColorAt(i, farbe('#fff'));
        szene.add(k);
        return k;
      };

      const kugel = new T.Mesh(new T.SphereGeometry(600, 24, 16), new T.ShaderMaterial({
        uniforms: U, side: T.BackSide, depthWrite: false,
        vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
        fragmentShader: `precision highp float; ${HIMMEL} varying vec3 vD; void main() { gl_FragColor = vec4(himmel(normalize(vD)), 1.); }`,
      }));
      kugel.renderOrder = -2; kugel.frustumCulled = false;
      const wasser = new T.Mesh(new T.CircleGeometry(560, 48).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        uniforms: U, transparent: true,
        vertexShader: 'varying vec3 vOrt; void main() { vec4 p = modelMatrix * vec4(position, 1.); vOrt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `precision highp float;
#define SCHEIBE pow(s, 260.) * .8
${HIMMEL} varying vec3 vOrt; void main() {
          vec3 v = vOrt - cameraPosition; float w = length(v); v /= w;
          vec2 p = vOrt.xz * .11; float t = uZeit * .5, r = 1. / (1. + w * .012);
          vec3 n = normalize(vec3((sin(p.x * 2.1 + t) + sin(p.y * 3.3 - t * 1.3 + p.x)) * .05 * r, 1., (cos(p.y * 1.9 + t * .8) + sin(p.x * 3.7 + p.y * 2. + t)) * .05 * r));
          vec3 d = reflect(v, n); d.y = abs(d.y);
          float f = .22 + .78 * pow(1. - max(-dot(v, n), 0.), 3.);
          vec3 c = mix(uUnten, himmel(normalize(d)), f);
          gl_FragColor = vec4(mix(c, uHorizont * 1.1, smoothstep(120., 480., w)), mix(.5 + n.x * 1.6, 1., smoothstep(60., 240., w))); }`,
      }));
      wasser.position.y = WASSER; wasser.renderOrder = -1;
      szene.add(kugel, wasser);

      // Kristallsäulen: sechseckig, oben schräg geschliffen
      const saeule = new T.CylinderGeometry(.86, 1, 1, 6).toNonIndexed(); saeule.translate(0, .5, 0);
      const spitze = saeule.attributes.position;
      for (let i = 0; i < spitze.count; i++) if (spitze.getY(i) > .5) spitze.setY(i, 1 + spitze.getX(i) * .09);
      saeule.computeVertexNormals();
      const saeulen = viele(saeule, glas({ dichte: .85, eigen: .25, fern: true }), 150, true), gespiegelt = viele(saeule, saeulen.material, 150, true);
      gespiegelt.renderOrder = -3;

      const steine = viele(new T.OctahedronGeometry(.34), glas({ farbe: '#ffd83d', dichte: .8, leuchten: .55, eigen: 1 }), 90);
      const scheiben = viele(new T.CylinderGeometry(1.75, 1.75, .1, 40).rotateZ(Math.PI / 2), glas({ alpha: .22, dichte: .2 }), 20);
      const ringe = viele(new T.TorusGeometry(1.8, .07, 8, 40).rotateY(Math.PI / 2), glas({ leuchten: 1 }), 20);
      ringe.material.uniforms.uFarbe = U.uZweit;
      const walzen = viele(new T.CylinderGeometry(1.15, 1.15, 2.5, 10).toNonIndexed().rotateX(Math.PI / 2), glas({ farbe: '#ff2440', dichte: .95, leuchten: .55, eigen: 1, alpha: .85 }), 12);
      walzen.geometry.computeVertexNormals();
      const pfosten = viele(new T.CylinderGeometry(.09, .09, 1, 8), glas({ farbe: '#ff3b57', leuchten: .8 }), 24);
      // Drehende Flügel, und Stäbe für alles Gestänge: neon = trägt, rot = gefährlich
      const klingen = viele(new T.BoxGeometry(1, 1, 1), walzen.material, 12);
      const stabG = new T.CylinderGeometry(1, 1, 1, 6), staebe = viele(stabG, glas({ leuchten: .75 }), 420), rotstaebe = viele(stabG, pfosten.material, 40);
      staebe.material.uniforms.uFarbe = U.uZweit;
      const HOCH = new T.Vector3(0, 1, 0), P1 = new T.Vector3(), P2 = new T.Vector3();
      function stab(k, x0, y0, z0, x1, y1, z1, dick) {
        if (k.count >= k.instanceMatrix.count) return;
        ort(x0, y0, z0, P1); ort(x1, y1, z1, P2);
        O.copy(P1).add(P2).multiplyScalar(.5);
        const l = P2.sub(P1).length();
        k.setMatrixAt(k.count++, M.compose(O, Q.setFromUnitVectors(HOCH, P2.divideScalar(l || 1)), S.set(dick, l, dick)));
      }
      // Was eine bewegliche Bahn trägt
      function gestell(b) {
        const mx = b.px + b.dx, my = b.py + b.dy;
        if (b.art === 'rad') {
          const { x, y, r } = b.rad;
          for (const z of [-1.75, 1.75]) stab(staebe, x, y, z, mx, my - .3, z, .035);
          if (b.ph > Math.PI) return;                                  // Reifen und Ständer nur einmal
          for (const z of [-1.75, 1.75]) {
            for (let i = 0; i < 20; i++) { const u = i * Math.PI / 10, w = u + Math.PI / 10; stab(staebe, x + r * Math.cos(u), y - .3 + r * Math.sin(u), z, x + r * Math.cos(w), y - .3 + r * Math.sin(w), z, .04); }
            if (z < 0) for (const e of [-3, 3]) stab(staebe, x, y, z * 1.15, x + e, WASSER, z * 1.5, .1);   // rechts stünde es vor der Kamera
          }
          stab(staebe, x, y, -2.1, x, y, 1.9, .14);
        } else if (b.art === 'faehre') {
          const h = my - .75, x = b.px, y = b.py - .75;
          for (const z of [-.8, .8]) { stab(staebe, x, y, z, x + b.weit, y + b.hoch, z, .05); stab(staebe, mx - 1.2, h + .1, z, mx + 1.2, h + .1, z, .16); }
        } else if (b.art === 'feder') {
          for (const x of [b.x0 + 1, (b.x0 + b.x1) / 2, b.x1 - 1]) for (const z of [-1, 1]) for (let i = 0; i < 4; i++) {
            const h = (2 + b.dy) / 4, e = i % 2 ? -.45 : .45;
            stab(staebe, x - e, my - .45 - i * h, z, x + e, my - .45 - (i + 1) * h, z, .06);
          }
          stab(staebe, b.x0, b.py - 2.45, 0, b.x1, b.py - 2.45, 0, .12);
        } else if (b.art === 'kipp') {
          const a = fahrt.lege(b, b.px + b.laenge * .7, b.py - .4);
          for (const z of [-1.1, 1.1]) { stab(staebe, a.x, a.y, z, b.px + b.laenge * .85, b.py - 7, z, .11); stab(staebe, b.px + b.laenge * .85, b.py - 7, z, b.px + b.laenge * .85, WASSER, z, .2); }
          stab(staebe, b.px, my - .3, -1.8, b.px, my - .3, 1.8, .2);
        } else {                                                         // Wippe und Drehbalken: Achse und Ständer
          stab(staebe, mx, my - .25, -2, mx, my - .25, 2, .26);
          for (const z of [-1.8, 1.8]) for (const e of [-1.6, 1.6]) stab(staebe, mx, my - .25, z, mx + e, WASSER, z, .09);
        }
      }
      const scherben = viele(new T.CylinderGeometry(.5, .5, .06, 3).toNonIndexed(), glas({ dichte: .9, eigen: 1, leuchten: .35 }), 260, true);
      scherben.geometry.computeVertexNormals();
      const tor = new T.Mesh(facetten(new T.TorusGeometry(4.6, .34, 6, 32).rotateY(Math.PI / 2)), glas({ farbe: '#cfd8ff', dichte: .5, eigen: .6, kantig: true }));
      const torlicht = new T.Mesh(new T.TorusGeometry(4.2, .09, 8, 56).rotateY(Math.PI / 2), glas({ leuchten: .95 }));
      torlicht.material.uniforms.uFarbe = U.uAkzent;
      for (const k of [tor, torlicht]) { k.matrixAutoUpdate = false; k.visible = false; szene.add(k); }

      // Lichtfleck unter dem Motorrad: zeigt in der Luft, wo man landet
      const fleck = new T.Mesh(new T.PlaneGeometry(3.2, 1.7).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uFarbe: { value: farbe('#fff') }, uKraft: { value: 1 } },
        vertexShader: 'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `precision highp float; uniform vec3 uFarbe; uniform float uKraft; varying vec2 vU; void main() {
          float r = length(vU), ring = smoothstep(.25, .0, abs(r - .62));
          gl_FragColor = vec4(uFarbe * (.5 + ring * .9), smoothstep(1., .2, r) * (.34 + ring * .5) * uKraft); }`,
      }));
      fleck.matrixAutoUpdate = false; fleck.renderOrder = 2;
      szene.add(fleck);

      // Lichtspur
      const LANG = 46, spurOrte = new Float32Array(LANG * 6), spurAlter = new Float32Array(LANG * 2), spurG = new T.BufferGeometry(), spurI = [];
      for (let i = 0; i < LANG; i++) { spurAlter[i * 2] = spurAlter[i * 2 + 1] = 1 - i / (LANG - 1); if (i) spurI.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
      spurG.setAttribute('position', new T.BufferAttribute(spurOrte, 3).setUsage(T.DynamicDrawUsage));
      spurG.setAttribute('alter', new T.BufferAttribute(spurAlter, 1));
      spurG.setIndex(spurI);
      const spur = new T.Mesh(spurG, new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uFarbe: { value: farbe('#fff') } },
        vertexShader: 'attribute float alter; varying float vA; void main() { vA = alter; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: 'precision highp float; uniform vec3 uFarbe; varying float vA; void main() { gl_FragColor = vec4(uFarbe * 1.05 + .05, vA * vA * .85); }',
      }));
      spur.frustumCulled = false; spur.renderOrder = 2;
      szene.add(spur);
      let spurPunkte = [];

      const rad = motorrad();
      // Spiegelbild in der gläsernen Bahn: dasselbe Motorrad auf dem Kopf, man sieht es durch das Glas
      const bildUnten = rad.alles.clone(), kippe = new T.Matrix4().makeScale(1, -1, 1);
      const bildRaeder = rad.raeder.map((r) => bildUnten.children[rad.alles.children.indexOf(r)]);
      bildUnten.renderOrder = -1;
      szene.add(rad.alles, bildUnten);

      const streifen = new Map(), flug = [];
      const bahnGlas = () => glas({ bahn: true, alpha: .62, farbe: '#9fb4ff', dichte: .5, beide: true });
      const fest = bahnGlas(), beweglich = bahnGlas(), sprung = bahnGlas(), gold = { value: farbe('#ffc928') };
      // Bewegliches erkennt man an der Farbe: Schienen in der zweiten Neonfarbe, Trampoline in Gold
      beweglich.uniforms.uAkzent = U.uZweit; beweglich.uniforms.uZweit = U.uAkzent; sprung.uniforms.uAkzent = sprung.uniforms.uZweit = gold;
      const jetzt = (b) => Array.from({ length: 7 }, (_, i) => Object.assign(fahrt.stelle(b, b.laenge * i / 6), { s: b.laenge * i / 6 }));
      const schubGlas = glas({ leuchten: .9 });
      schubGlas.uniforms.uFarbe = U.uAkzent;
      // ---- Leuchten: Das Bild wird verkleinert, Helles weich verteilt und wieder daraufgelegt
      const flach = new T.Scene(), auge = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), ziel4 = [];
      const FLACH = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0., 1.); }';
      const pass = (uniforms, text) => new T.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: FLACH, fragmentShader: 'precision highp float; varying vec2 vU; ' + text });
      const hell = pass({ uBild: { value: null }, uPixel: { value: new T.Vector3() } }, `uniform sampler2D uBild; uniform vec3 uPixel; void main() {
        vec3 c = vec3(0.);
        for (int i = 0; i < 4; i++) c += texture2D(uBild, vU + uPixel.xy * (vec2(float(i / 2), mod(float(i), 2.)) * 2. - 1.)).rgb * .25;
        float h = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(.55, 1., h), 1.); }`);
      const weichP = pass({ uBild: { value: null }, uPixel: { value: new T.Vector3() } }, `uniform sampler2D uBild; uniform vec3 uPixel; void main() {
        vec3 c = texture2D(uBild, vU).rgb * .227;
        c += (texture2D(uBild, vU + uPixel.xy * 1.385).rgb + texture2D(uBild, vU - uPixel.xy * 1.385).rgb) * .316;
        c += (texture2D(uBild, vU + uPixel.xy * 3.231).rgb + texture2D(uBild, vU - uPixel.xy * 3.231).rgb) * .0705;
        gl_FragColor = vec4(c, 1.); }`);
      const fertigP = pass({ uBild: { value: null }, uNah: { value: null }, uWeit: { value: null } }, `uniform sampler2D uBild, uNah, uWeit; void main() {
        vec3 c = texture2D(uBild, vU).rgb, l = texture2D(uNah, vU).rgb * .55 + texture2D(uWeit, vU).rgb * .75;
        c = 1. - (1. - min(c, 1.)) * (1. - min(l, 1.));
        vec2 r = vU - .5;
        c *= 1. - dot(r, r) * .55;
        c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160.;   // gegen Streifen in dunklen Verläufen
        gl_FragColor = vec4(c, 1.); }`);
      const tafelM = new T.Mesh(new T.PlaneGeometry(2, 2), hell);
      tafelM.frustumCulled = false; flach.add(tafelM);
      function legeZieleAn(b, h, proben) {
        ziel4.splice(0).forEach((z) => z.dispose());
        const neu = (t, o) => { const z = new T.WebGLRenderTarget(Math.max(2, Math.round(b / t)), Math.max(2, Math.round(h / t)), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, ...o }); ziel4.push(z); return z; };
        neu(1, { depthBuffer: true, samples: proben }); neu(4); neu(4); neu(12); neu(12);
      }
      function male(material, quelle, nach, dx = 0, dy = 0) {
        tafelM.material = material;
        if (quelle) { material.uniforms.uBild.value = quelle.texture; material.uniforms.uPixel.value.set(dx / quelle.width, dy / quelle.height, 0); }
        zeichner.setRenderTarget(nach); zeichner.render(flach, auge);
      }
      function gibAus() {
        const [voll, a, b, c, d] = ziel4;
        zeichner.setRenderTarget(voll); zeichner.render(szene, kamera);
        male(hell, voll, a, 1, 1);
        male(weichP, a, b, 1, 0); male(weichP, b, a, 0, 1);
        male(weichP, a, c, 3, 0); male(weichP, c, d, 0, 1); male(weichP, d, c, 1, 0); male(weichP, c, d, 0, 2);
        fertigP.uniforms.uBild.value = voll.texture; fertigP.uniforms.uNah.value = a.texture; fertigP.uniforms.uWeit.value = d.texture;
        male(fertigP, null, null);
      }

      let sparsam = false, fahrt = null, zelle = NaN, radFarbe = farbe('#fff'), ziel = null, blick = null, neigung = 0, schwenk = 0, tieferPunkt = 0, wackeln = 0;

      function leere() {
        for (const k of streifen.values()) entferne(k);
        streifen.clear(); flug.length = 0; spurPunkte = []; blick = null; zelle = NaN; neigung = 0; wackeln = 0;
      }
      function entferne(k) { szene.remove(k); k.geometry.dispose(); if (k.eigen) k.material.dispose(); for (const c of k.children) c.geometry.dispose(); }

      // Splitter: n Stück um einen Punkt, mit der Geschwindigkeit des Motorrads
      function splitter(x, y, z, n, { breit = 1, schnell = 5, vx = 0, vy = 0, f = '#ffffff', gross = .4 } = {}) {
        const w = richtung(x), c = farbe(f);
        for (let i = 0; i < n; i++) {
          if (flug.length >= 260) flug.shift();
          const p = ort(x + (Math.random() - .5) * breit, y + (Math.random() - .5) * breit, z + (Math.random() - .5) * breit), a = Math.random() * 6.28, u = Math.random() * 2 - 1, k = Math.sqrt(1 - u * u), t = schnell * (.3 + Math.random());
          flug.push({ p, v: new T.Vector3(Math.cos(w) * vx + Math.cos(a) * k * t, vy + u * t + 1.5, Math.sin(w) * vx + Math.sin(a) * k * t), a: new T.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(), w: Math.random() * 6, d: 4 + Math.random() * 9, g: gross * (.35 + Math.random()), zeit: 1.3 + Math.random() * .7, f: c });
        }
      }

      const zufall = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
      function stelleSaeulen(x) {
        const z = Math.floor(x / 7);
        if (z === zelle) return;
        zelle = z;
        let i = 0;
        for (let c = z - 3; c < z + 34; c++) for (let k = 0; k < 4 && i < 150; k++) {
          const n = c * 4 + k, seite = k % 2 ? 1 : -1, weitWeg = k > 1, a = zufall(n), b = zufall(n + .3), e = zufall(n + .6);
          if (a < .22) continue;
          const dicke = weitWeg ? 2.5 + b * 4 : 1 + b * 1.7, hoch = weitWeg ? 16 + e * e * 44 : 9 + e * 17;
          S.set(dicke, hoch, dicke);
          Q.setFromAxisAngle(Y.set(0, 1, 0), a * 6);
          ort(c * 7 + a * 7, WASSER, seite * (weitWeg ? 34 + b * 48 : 13 + a * 16), O);
          const f = saeulenFarben[Math.floor(b * 2.999)];
          saeulen.setMatrixAt(i, M.compose(O, Q, S)); saeulen.setColorAt(i, f);
          O.y = WASSER; S.y = -hoch;
          gespiegelt.setMatrixAt(i, M.compose(O, Q, S)); gespiegelt.setColorAt(i++, f);
        }
        for (const k of [saeulen, gespiegelt]) { k.count = i; k.instanceMatrix.needsUpdate = k.instanceColor.needsUpdate = true; }
      }

      const saeulenFarben = [farbe('#fff'), farbe('#fff'), farbe('#fff')], hilf = farbe('#fff'), stand = [.5, .3];
      // Farbwelt i einstellen, anteil < 1 blendet dorthin über
      function welt(i, anteil = 1) {
        const w = FARBEN[i % FARBEN.length];
        for (const [u, k] of [['uOben', 'oben'], ['uMitte', 'mitte'], ['uHorizont', 'horizont'], ['uUnten', 'unten'], ['uSonne', 'sonne'], ['uAkzent', 'akzent'], ['uZweit', 'zweit']]) U[u].value.lerp(hilf.set(w[k]), anteil);
        w.saeulen.forEach((f, k) => saeulenFarben[k].lerp(hilf.set(f), anteil));
        stand[0] += (w.stand[0] - stand[0]) * anteil; stand[1] += (w.stand[1] - stand[1]) * anteil;
        if (anteil === 1) zelle = NaN;
      }

      function reihe(k, liste, von, bis, f) {
        let i = 0;
        for (const e of liste) if (!e.weg && e.x > von && e.x < bis && i < k.count2) i = f(e, i);
        k.count = i;
        k.instanceMatrix.needsUpdate = true;
      }
      for (const k of [steine, scheiben, ringe, walzen, klingen, pfosten]) k.count2 = k.instanceMatrix.count - 1;

      function zeichne(dt, zeit, modus) {
        const m = fahrt.rad, bau = fahrt.bau, x = m.x;
        U.uZeit.value = zeit;
        ort(x, m.y, m.z, U.uRad.value);
        // ---- Bahnen
        for (let i = fahrt.nr; i < bau.bahnen.length; i++) {
          const b = bau.bahnen[i];
          if (b.x0 > x + SICHT) break;
          if (streifen.has(b) || b.weg || b.bis < x - 40) continue;
          const k = new T.Mesh(b.art ? band(b, jetzt(b)) : band(b), b.bruch ? bahnGlas() : b.art === 'feder' ? sprung : b.art ? beweglich : fest);
          k.eigen = b.bruch; k.frustumCulled = !b.art;
          k.renderOrder = 1;
          if (b.schub) k.add(new T.Mesh(pfeile(b), schubGlas));
          szene.add(k);
          streifen.set(b, k);
        }
        staebe.count = rotstaebe.count = 0;
        for (const [b, k] of streifen) {
          if (b.weg || b.bis < x - 45) { entferne(k); streifen.delete(b); continue; }
          if (b.art) { if (b.x0 < x + 130) { band(b, jetzt(b), k.geometry); gestell(b); } continue; }
          k.position.y = b.dy;
          if (b.bruch && b.beruehrt >= 0) { k.material.uniforms.uRiss.value = 1; k.position.y = b.dy + Math.sin(zeit * 90) * .02; }
        }
        stelleSaeulen(x);
        // ---- Dinge auf der Strecke
        const von = x - 25, bis = x + 180;
        reihe(steine, bau.steine, von, bis, (e, i) => { Q.setFromAxisAngle(Y.set(0, 1, 0), zeit * 2 + e.x); steine.setMatrixAt(i, M.compose(ort(e.x, e.y + Math.sin(zeit * 3 + e.x) * .08, 0, O), Q, eins)); return i + 1; });
        reihe(scheiben, bau.scheiben, von, bis, (e, i) => { lage(M, e.x, e.y, 0); scheiben.setMatrixAt(i, M); ringe.setMatrixAt(i, M); return i + 1; });
        ringe.count = scheiben.count; ringe.instanceMatrix.needsUpdate = true;
        reihe(walzen, bau.sperren, von, bis, (e, i) => {
          if (e.art === 'fluegel') return i;
          if (e.art !== 'pendel') { walzen.setMatrixAt(i, lage(M, e.x, fahrt.hoehe(e), 0, zeit * 1.5)); return i + 1; }
          const w = fahrt.winkel(e), px = e.x + e.l * Math.sin(w), py = e.y - e.l * Math.cos(w);
          for (const z of [-1.1, 1.1]) stab(rotstaebe, e.x, e.y, z, px, py, z, .07);
          stab(rotstaebe, e.x, e.y, -1.5, e.x, e.y, 1.5, .14);
          S.set(e.r / 1.15, e.r / 1.15, 1); walzen.setMatrixAt(i, lage(M, px, py, 0, w, 0, S));
          return i + 1;
        });
        reihe(klingen, bau.sperren, von, bis, (e, i) => {
          if (e.art !== 'fluegel') return i;
          stab(rotstaebe, e.x, e.y, -1.6, e.x, e.y, 1.6, .22);
          S.set(e.r * 2 + .3, .5, 2.3); klingen.setMatrixAt(i, lage(M, e.x, e.y, 0, fahrt.winkel(e), 0, S));
          return i + 1;
        });
        // Pfosten: von der Bahn bis zur Achse, bei der Walze etwas darüber hinaus
        reihe(pfosten, bau.sperren, von, bis, (e, i) => { const h = e.art === 'fluegel' ? 3.8 : e.art === 'pendel' ? 8.8 : 7.6; S.set(1, h, 1); for (const s of [-1.42, 1.42]) pfosten.setMatrixAt(i++, lage(M, e.x, e.art ? e.y - h / 2 : e.y + .1, s, 0, 0, S)); return i; });
        staebe.instanceMatrix.needsUpdate = rotstaebe.instanceMatrix.needsUpdate = true;
        tor.visible = torlicht.visible = bau.ziel - x < SICHT - 20;
        if (tor.visible) { lage(tor.matrix, bau.ziel, bau.y + 2.2, 0); torlicht.matrix.copy(tor.matrix); tor.matrixWorldNeedsUpdate = torlicht.matrixWorldNeedsUpdate = true; }

        // ---- Motorrad
        const kreis = m.boden && fahrt.bahnen[m.bahn].punkte.length > 80 && fahrt.stelle(fahrt.bahnen[m.bahn], m.s).looping;
        const kurve = (richtung(x + 3) - richtung(x - 3)) / 6;
        neigung += (klemme(kurve * m.v * 2.6, -.5, .5) * (m.boden ? 1 : 0) - neigung) * Math.min(1, dt * 5);
        rad.alles.visible = !fahrt.tot || fahrt.tot === 'tiefe';
        lage(rad.alles.matrix, x + Math.sin(m.w) * m.druck, m.y - Math.cos(m.w) * m.druck, m.z, m.w, neigung);
        for (const r of [...rad.raeder, ...bildRaeder]) r.position.y = -MITTE + .37 + m.druck;
        rad.alles.matrixWorldNeedsUpdate = true;
        bildUnten.visible = !sparsam && rad.alles.visible && m.boden && !kreis;
        if (bildUnten.visible) {
          // An der Bahn gespiegelt, auch wenn das Motorrad gerade nur auf einem Rad steht
          const c = Math.cos(m.h), n = Math.sin(m.h), q = fahrt.stelle(fahrt.bahnen[m.bahn], m.s), h = 2 * (c * (m.y - q.y) - n * (x - q.x)) - m.druck;
          lage(M, x + n * h, m.y - c * h, m.z, m.h - m.nick, neigung);
          bildUnten.matrix.multiplyMatrices(M, kippe);
        }
        bildUnten.matrixWorldNeedsUpdate = true;
        for (const r of rad.raeder) r.rotation.z -= Math.max(m.v, 6 * !m.boden) * dt / .37;
        const u = fahrt.unter(x, m.y + .5);
        fleck.visible = !!u && !kreis && rad.alles.visible;
        if (u) { const ab = Math.max(0, m.y - u.y - MITTE); S.setScalar(1 + ab * .05); lage(fleck.matrix, x, u.y + .05, u.z, u.h, 0, S); fleck.matrixWorldNeedsUpdate = true; fleck.material.uniforms.uKraft.value = 1 / (1 + ab * .06); }
        if (rad.alles.visible && dt) {
          O.set(-.95, .4, 0).applyMatrix4(rad.alles.matrix); Y.setFromMatrixColumn(rad.alles.matrix, 1);
          spurPunkte.unshift([O.x, O.y, O.z, O.x + Y.x * .16, O.y + Y.y * .16, O.z + Y.z * .16]);
          spurPunkte.length = Math.min(spurPunkte.length, LANG);
        }
        for (let i = 0; i < LANG; i++) spurOrte.set(spurPunkte[Math.min(i, spurPunkte.length - 1)] || [0, 0, 0, 0, 0, 0], i * 6);
        spurG.attributes.position.needsUpdate = true;

        // ---- Splitter
        let n = 0;
        for (let i = flug.length - 1; i >= 0; i--) {
          const e = flug[i];
          if ((e.zeit -= dt) <= 0) { flug.splice(i, 1); continue; }
          e.v.y -= 13 * dt; e.p.addScaledVector(e.v, dt); e.w += e.d * dt;
          S.setScalar(e.g * Math.min(1, e.zeit * 2.5));
          scherben.setMatrixAt(n, M.compose(e.p, Q.setFromAxisAngle(e.a, e.w), S));
          scherben.setColorAt(n++, e.f);
        }
        scherben.count = n;
        if (n) scherben.instanceMatrix.needsUpdate = scherben.instanceColor.needsUpdate = true;

        // ---- Kamera: schräg hinter dem Motorrad, etwas rechts und darüber
        const hoch = kamera.aspect < 1, w = richtung(x + 4), schau = modus === 'menue';
        schwenk += ((schau ? 1 : 0) - schwenk) * Math.min(1, dt * 2.2);
        const zurueck = (hoch ? 6.9 : 5.9) - schwenk * (hoch ? 1.6 : 2) + (m.boden ? 0 : 1.2) + (kreis ? 5 : 0), seite = (hoch ? 2.7 : 4) + (kreis ? 2.5 : 0) + schwenk * .6, ueber = (hoch ? 2.9 : 2.5) - schwenk * 1.3;
        const boden = u ? u.y + MITTE : m.y, hoehe = kreis ? fahrt.bahnen[m.bahn].punkte[0].y + MITTE + (m.y - fahrt.bahnen[m.bahn].punkte[0].y) * .45 : m.boden ? m.y : m.y * .75 + Math.max(boden, m.y - 8) * .25;
        X.set(Math.cos(w), 0, Math.sin(w)); Z.set(-X.z, 0, X.x);
        ort(x, 0, m.z * .5, O);
        if (blick === null) { blick = { y: hoehe, zurueck, ueber, seite }; }
        const weich = 1 - Math.exp(-dt * 7), traege = 1 - Math.exp(-dt * 2.5);
        blick.y += (hoehe - blick.y) * weich;
        for (const [k, v] of [['zurueck', zurueck], ['ueber', ueber], ['seite', seite]]) blick[k] += (v - blick[k]) * traege;
        wackeln *= Math.exp(-dt * 6);
        const zittern = ruhig.matches ? 0 : wackeln;
        kamera.position.copy(O).addScaledVector(X, -blick.zurueck).addScaledVector(Z, blick.seite);
        kamera.position.y = blick.y + blick.ueber + Math.sin(zeit * 70) * zittern * .25;
        // Blickpunkt vor dem Motorrad, damit man die Strecke früh sieht
        const vor = (hoch ? 5.5 : 6) * (1 - schwenk) + schwenk * .2;
        S.copy(O).addScaledVector(X, vor).addScaledVector(Z, (hoch ? -.1 : .8) * (1 - schwenk) + schwenk * (hoch ? 0 : -1.5));
        S.y = blick.y + (hoch ? .3 : .5) * (1 - schwenk) + schwenk * (hoch ? -.35 : .2);
        kamera.up.set(0, 1, 0); kamera.lookAt(S);
        const feld = (hoch ? 66 : 54) + (ruhig.matches ? 0 : klemme((m.v - 14) * .7, 0, 9)) * (1 - schwenk);
        kamera.fov += (feld - kamera.fov) * traege;
        kamera.updateProjectionMatrix();
        kugel.position.copy(kamera.position); wasser.position.x = kamera.position.x; wasser.position.z = kamera.position.z;
        // Die Sonne steht immer vorn, sonst wäre das Glas in Kurven stumpf
        const a = w * .5 + stand[0], h = Math.asin(klemme(stand[1], .05, .9));
        U.uRichtung.value.set(Math.cos(a) * Math.cos(h), Math.sin(h), Math.sin(a) * Math.cos(h));
        gibAus();
      }

      return {
        zeichne, welt, leere, zahlen: () => zeichner.info.render,
        neu(f) { leere(); fahrt = f; },
        faerbe(r) { rad.faerbe(r); radFarbe = farbe(r.farbe); fleck.material.uniforms.uFarbe.value.copy(radFarbe); spur.material.uniforms.uFarbe.value.copy(radFarbe); },
        // sparsam: ohne Spiegelbilder, für langsame Geräte
        groesse(b, h, dichte, spar) { sparsam = spar; gespiegelt.visible = !spar; zeichner.setPixelRatio(dichte); zeichner.setSize(b, h, false); legeZieleAn(Math.round(b * dichte), Math.round(h * dichte), dichte > 1.5 ? 2 : 4); kamera.aspect = b / h; kamera.updateProjectionMatrix(); },
        ereignis(e) {
          const m = fahrt.rad;
          if (e.art === 'sturz' && e.grund !== 'tiefe') { splitter(m.x, m.y + .2, m.z, 70, { breit: 1.6, schnell: 7, vx: m.boden ? m.v * .5 : m.vx * .5, f: '#' + radFarbe.getHexString(), gross: .42 }); splitter(m.x, m.y, m.z, 30, { breit: 1.4, vx: 5, gross: .3 }); wackeln = 1; }
          if (e.art === 'scheibe') splitter(e.e.x, e.e.y, 0, 60, { breit: 2.6, schnell: 5, vx: 14, gross: .5, f: '#9fdcff' });
          if (e.art === 'bruch') { const p = e.bahn.punkte, q = p[p.length >> 1]; splitter(q.x, q.y + e.bahn.dy, 0, 26, { breit: 3, schnell: 2.5, vy: -2, gross: .75, f: '#8fb8ff' }); }
          if (e.art === 'feder') { splitter(m.x, m.y - .5, 0, 16, { breit: 1.6, schnell: 4, vx: 8, vy: 5, gross: .2, f: '#ffd84d' }); wackeln = .3; }
          if (e.art === 'stein') splitter(e.e.x, e.e.y, 0, 7, { breit: .3, schnell: 4, vx: m.boden ? m.v : m.vx, gross: .16, f: '#ffe14d' });
          if (e.art === 'landung' && e.luft > .5) wackeln = Math.min(.5, Math.max(0, e.auf) * .035);
          if (e.art === 'ziel') for (const s of [-3, 0, 3]) splitter(m.x + 1, m.y + 2.5, s, 40, { breit: 3, schnell: 8, vx: 8, f: s ? '#ffffff' : '#ffe14d' });
        },
      };
    },
  };
})();
