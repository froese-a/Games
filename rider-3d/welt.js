// Die Glaswelt von Rider 3D: Himmel, Strecke, Motorrad, Splitter und Kamera.
// Echte Lichtbrechung (transmission in three.js) zeichnet alles doppelt und ist für alte Handys zu schwer.
// Deshalb rechnet jedes Glas den gebrochenen Blickstrahl selbst aus und schaut damit in einen Himmel,
// der nur aus einer Formel besteht (himmel im Shader). Rot, Grün und Blau werden etwas verschieden gebrochen.
globalThis.RiderWelt = (() => {
  'use strict';
  const T = THREE, { MITTE, klemme } = Rider3D;
  T.ColorManagement.enabled = false;
  const WASSER = -25, SICHT = 210;

  // oben, Horizont, unten (Wasser), Sonne, Akzent der Strecke, Säulen, Sonnenstand [Seite, Höhe]
  const FARBEN = [
    { oben: '#2f86d8', mitte: '#a6dcf7', horizont: '#ffe0c9', unten: '#7fb9c9', sonne: '#fff1d0', akzent: '#ff6b4a', saeulen: ['#ffd2bd', '#bfe6ee', '#ffffff'], stand: [.5, .2] },
    { oben: '#0a7fb0', mitte: '#6fdcd6', horizont: '#e4fde6', unten: '#0f7f86', sonne: '#ffffff', akzent: '#ffb300', saeulen: ['#8ff0d4', '#c9fff2', '#5ccbe0'], stand: [-.6, .5] },
    { oben: '#513a94', mitte: '#e8709a', horizont: '#ffb87d', unten: '#a2486f', sonne: '#ffe08a', akzent: '#fff0b8', saeulen: ['#ff9f8a', '#ffd19a', '#c987d6'], stand: [.25, .1] },
    { oben: '#0d2258', mitte: '#2b6f9e', horizont: '#8fe3cc', unten: '#123a63', sonne: '#d8fff2', akzent: '#8dffd9', saeulen: ['#6fb7ff', '#9affe0', '#a99bff'], stand: [-.4, .3] },
  ];
  const farbe = (h) => new T.Color(h);
  const U = {
    uOben: { value: farbe('#fff') }, uMitte: { value: farbe('#fff') }, uHorizont: { value: farbe('#fff') }, uUnten: { value: farbe('#fff') }, uSonne: { value: farbe('#fff') },
    uAkzent: { value: farbe('#fff') }, uRichtung: { value: new T.Vector3(1, .3, 0) }, uZeit: { value: 0 }, uRad: { value: new T.Vector3() },
  };

  const HIMMEL = `
    #ifndef SCHEIBE
    #define SCHEIBE smoothstep(.9972, .9984, s) * .7
    #endif
    uniform vec3 uOben, uMitte, uHorizont, uUnten, uSonne, uAkzent, uRichtung, uRad;
    uniform float uZeit;
    vec3 himmel(vec3 d) {
      float t = d.y;
      vec3 c = t > 0. ? mix(mix(uHorizont, uMitte, smoothstep(0., .26, t)), uOben, smoothstep(.12, .85, t)) : mix(uHorizont, uUnten, smoothstep(0., .45, -t));
      // breite, weiche Lichtbänder, damit das Glas etwas zu brechen hat
      float b = sin(t * 10. + sin(d.x * 2.3 + d.z * 1.7) * 1.4 + d.z * 1.5);
      c += (vec3(1.) - c) * smoothstep(.3, 1., b) * .42 * smoothstep(-.02, .22, t);
      float s = max(dot(d, uRichtung), 0.);
      return c + uSonne * (pow(s, 8.) * .1 + pow(s, 90.) * .22 + SCHEIBE);
    }`;
  const PUNKT = `
    varying vec3 vOrt, vNormale, vTint;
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
      p = modelMatrix * p;
      vOrt = p.xyz;
      vNormale = mat3(modelMatrix) * n;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`;
  const GLAS = `
    precision highp float;
    ${HIMMEL}
    uniform vec3 uFarbe;
    uniform float uDichte, uAlpha, uLeuchten, uRiss, uPrisma, uEigen;
    varying vec3 vOrt, vNormale, vTint;
    varying vec2 vBahn;
    void main() {
      vec3 v = normalize(vOrt - cameraPosition), n = normalize(vNormale);
      if (dot(v, n) > 0.) n = -n;
      float f = pow(1. - max(-dot(v, n), 0.), 3.5);
      vec3 tint = uFarbe * vTint;
      if (uPrisma > 0.) tint = mix(tint, .62 + .38 * cos(6.283 * (n.x * .5 + n.y * .7 + v.x * .6 + uZeit * .05) + vec3(0., 2.1, 4.2)), uPrisma);
      vec3 g = vec3(himmel(refract(v, n, .74)).r, himmel(refract(v, n, .69)).g, himmel(refract(v, n, .64)).b);
      // Eigene Farbe: gefärbtes Glas nimmt vom Himmel nur die Helligkeit, sonst wird Rot vor Türkis braun
      g = mix(g, vec3(dot(g, vec3(.3, .59, .11)) * .5 + .66), uEigen);
      g *= mix(vec3(1.), tint, uDichte);
      vec3 s = himmel(reflect(v, n));
      vec3 c = mix(g, s, .06 + .8 * f);
      c += uSonne * pow(max(dot(reflect(v, n), uRichtung), 0.), 90.) * .8 + f * .16;
      c = mix(c, tint, uLeuchten);
      float a = uAlpha + (1. - uAlpha) * f;
      #ifdef BAHN
        // vBahn.x: Weg entlang der Bahn, .y: 0 Glas, 1 leuchtende Schiene, 2 Schliffkante
        float schiene = 1. - step(.5, abs(vBahn.y - 1.)), kante = step(1.5, vBahn.y);
        float strich = smoothstep(.06, .03, abs(fract(vBahn.x / 4.) - .5)) * (1. - schiene) * (1. - kante) * step(.02, abs(vNormale.y));
        c = mix(c, vec3(1.), strich * .55 + kante * .5);
        c = mix(c, uAkzent, schiene * .92);
        a = max(a, max(schiene, max(kante * .92, strich * .8)));
      #endif
      #ifdef SAEULE
        // vBahn.x: rundherum, ganze Zahlen sind die senkrechten Kanten, -1 oben. vBahn.y: Höhe
        float deckel = step(vBahn.x, -.5), rand = (1. - deckel) * smoothstep(.455, .475, abs(fract(vBahn.x) - .5)) * smoothstep(95., 35., distance(vOrt, cameraPosition));
        c = mix(c, mix(s, vec3(1.), .35), deckel * .6);
        c = mix(c, vec3(1.), rand * .6);
        a = max(mix(.22, .62, vBahn.y) + f * .35, max(rand * .85, deckel * .75));
      #endif
      c = mix(c, vec3(1.), uRiss * (.45 + .3 * step(.5, fract(vOrt.x * 1.7 + vOrt.z * 2.3))));
      float w = distance(vOrt, cameraPosition);
      c = mix(c, uHorizont, smoothstep(70., ${SICHT}., w) * .95);
      gl_FragColor = vec4(c, a * smoothstep(${SICHT + 10}., ${SICHT - 25}., w));
    }`;
  function glas(o = {}) {
    return new T.ShaderMaterial({
      vertexShader: PUNKT, fragmentShader: GLAS, defines: o.bahn ? { BAHN: 1 } : o.fern ? { SAEULE: 1 } : {}, transparent: (o.alpha ?? 1) < 1 || !!o.fern, side: o.beide ? T.DoubleSide : 0,
      uniforms: { ...U, uFarbe: { value: farbe(o.farbe || '#fff') }, uDichte: { value: o.dichte ?? .6 }, uAlpha: { value: o.alpha ?? 1 }, uLeuchten: { value: o.leuchten ?? 0 }, uRiss: { value: 0 }, uEigen: { value: o.eigen ?? 0 }, uPrisma: { value: 0 } },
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
  function band(b) {
    const p = b.punkte, n = p.length, f = PROFIL.length, lage3 = new Float32Array((n * f * 2 + 8) * 3), norm = new Float32Array(lage3.length), bahn = new Float32Array((n * f * 2 + 8) * 2), index = [];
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
    { name: 'Klar', preis: 0, farbe: '#ff7a5c' }, { name: 'Meerglas', preis: 40, farbe: '#3fd9b8' },
    { name: 'Bernstein', preis: 80, farbe: '#ffb32e' }, { name: 'Kobalt', preis: 140, farbe: '#3d6bff' },
    { name: 'Rubin', preis: 220, farbe: '#f0264f' }, { name: 'Amethyst', preis: 320, farbe: '#a45cff' },
    { name: 'Rauchglas', preis: 450, farbe: '#3a4552' }, { name: 'Prisma', preis: 700, farbe: '#ffffff', prisma: 1 },
  ];
  RAEDER[0].name = 'Koralle';

  function motorrad() {
    const alles = new T.Group(), lack = glas({ dichte: .95, alpha: .8, eigen: .85 }), hell = glas({ farbe: '#f4fbff', dichte: .75, eigen: .6 }), dunkel = glas({ farbe: '#1b2a38', dichte: .93 }),
      licht = glas({ leuchten: .85 }), rot = glas({ farbe: '#ff2b3d', leuchten: .95 }), scheibe = glas({ alpha: .45, dichte: .2, beide: true });
    const da = (g, m, x = 0, y = 0, z = 0) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); alles.add(k); return k; };
    const stab = (m, a, b, r, r2 = r) => {
      const u = new T.Vector3(...a), w = new T.Vector3(...b), l = u.distanceTo(w), k = da(new T.CapsuleGeometry(1, l / r, 5, 12), m);
      k.scale.set(r, r, r2); k.position.copy(u).add(w).multiplyScalar(.5);
      k.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(u).normalize());
      return k;
    };
    const koerper = (punkte, breite, m) => {
      const f = new T.Shape();
      punkte.forEach(([x, y], i) => (i ? f.lineTo(x, y) : f.moveTo(x, y)));
      const g = new T.ExtrudeGeometry(f, { depth: breite, bevelThickness: .08, bevelSize: .07, bevelSegments: 3, steps: 1 });
      g.translate(0, 0, -breite / 2);
      return da(g, m);
    };
    // Verkleidung, Tank, Heck
    koerper([[-.42, .2], [-.1, .4], [.2, .43], [.5, .36], [.98, .1], [.9, -.02], [.55, -.06], [.36, -.26], [-.24, -.24], [-.34, 0]], .26, lack);
    koerper([[-1.12, .5], [-.5, .24], [-.36, .26], [-.42, .14], [-.62, .12], [-1.02, .36]], .16, lack);
    koerper([[-.2, -.12], [.3, -.12], [.26, -.34], [-.16, -.34]], .3, dunkel);
    const f = koerper([[.42, .42], [.62, .62], [.68, .6], [.88, .22]], .18, scheibe); f.renderOrder = 3;
    const raeder = [[-.74, .15], [.76, .11]].map(([x, dick]) => {
      const r = new T.Group();
      r.position.set(x, -MITTE + .37, 0);
      const reifen = new T.Mesh(new T.TorusGeometry(.265, .105, 10, 28), dunkel); reifen.scale.z = dick / .09;
      const felge = new T.Mesh(new T.TorusGeometry(.19, .028, 8, 28), licht); felge.scale.z = 4.4 * dick / .11;
      r.add(reifen, felge);
      for (let i = 0; i < 3; i++) { const s = new T.Mesh(new T.BoxGeometry(.37, .035, .06), hell); s.rotation.z = i * Math.PI / 3; r.add(s); }
      alles.add(r);
      return r;
    });
    for (const e of [-1, 1]) {
      stab(hell, [.5, .3, e * .13], [.76, -.25, e * .15], .032);
      stab(hell, [-.18, -.16, e * .15], [-.74, -.25, e * .2], .04);
      stab(dunkel, [.44, .44, e * .1], [.4, .47, e * .36], .03);
      // Fahrer: Beine, Arme
      stab(hell, [-.42, .4, e * .13], [.02, .2, e * .25], .095);
      stab(hell, [.02, .2, e * .25], [-.3, -.14, e * .24], .07);
      stab(dunkel, [-.32, -.17, e * .24], [-.14, -.2, e * .25], .06);
      stab(hell, [.1, .84, e * .2], [.2, .56, e * .33], .065);
      stab(hell, [.2, .56, e * .33], [.41, .5, e * .32], .055);
      stab(dunkel, [.39, .5, e * .32], [.44, .5, e * .32], .062);
    }
    stab(hell, [-.38, .47, 0], [.06, .82, 0], .16, .22);
    stab(lack, [-.33, .58, 0], [-.04, .86, 0], .115, .15);        // Rückenplatte
    da(new T.SphereGeometry(.185, 20, 16), lack, .24, 1.04).scale.set(1.12, 1, .95);
    da(new T.SphereGeometry(.17, 18, 12), dunkel, .345, 1.035).scale.set(.75, .5, .9);
    da(new T.BoxGeometry(.05, .06, .24), rot, -1.13, .47);
    da(new T.SphereGeometry(.07, 10, 8), licht, .98, .1).scale.set(.6, .8, 1.6);
    alles.matrixAutoUpdate = false;
    return {
      alles, raeder,
      faerbe(r) { for (const m of [lack, licht]) { m.uniforms.uFarbe.value.set(r.farbe); m.uniforms.uPrisma.value = r.prisma || 0; } },
    };
  }

  // ------------------------------------------------------------ Aufbau

  return {
    RAEDER, FARBEN,
    starte(leinwand) {
      const zeichner = new T.WebGLRenderer({ canvas: leinwand, antialias: true, powerPreference: 'high-performance' });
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
        uniforms: U,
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
          gl_FragColor = vec4(mix(c, uHorizont, smoothstep(90., 420., w)), 1.); }`,
      }));
      wasser.position.y = WASSER; wasser.renderOrder = -1;
      szene.add(kugel, wasser);

      // Kristallsäulen: sechseckig, oben schräg geschliffen
      const saeule = new T.CylinderGeometry(.86, 1, 1, 6).toNonIndexed(); saeule.translate(0, .5, 0);
      const spitze = saeule.attributes.position;
      for (let i = 0; i < spitze.count; i++) if (spitze.getY(i) > .5) spitze.setY(i, 1 + spitze.getX(i) * .09);
      saeule.computeVertexNormals();
      const saeulen = viele(saeule, glas({ dichte: .55, fern: true }), 150, true);

      const steine = viele(new T.OctahedronGeometry(.34), glas({ farbe: '#ffd83d', dichte: .8, leuchten: .35, eigen: .9 }), 90);
      const scheiben = viele(new T.CylinderGeometry(1.75, 1.75, .1, 40).rotateZ(Math.PI / 2), glas({ alpha: .3, dichte: .2 }), 20);
      const ringe = viele(new T.TorusGeometry(1.8, .07, 8, 40).rotateY(Math.PI / 2), glas({ leuchten: .8 }), 20);
      const walzen = viele(new T.CylinderGeometry(1.15, 1.15, 2.5, 10).toNonIndexed().rotateX(Math.PI / 2), glas({ farbe: '#ff2440', dichte: .95, leuchten: .2, eigen: .9, alpha: .78 }), 12);
      walzen.geometry.computeVertexNormals();
      const pfosten = viele(new T.CylinderGeometry(.09, .09, 1, 8), glas({ farbe: '#ff9aa6', dichte: .7 }), 24);
      const scherben = viele(new T.CylinderGeometry(.5, .5, .06, 3).toNonIndexed(), glas({ dichte: .85, eigen: .6 }), 260, true);
      scherben.geometry.computeVertexNormals();
      const tor = new T.Mesh(new T.TorusGeometry(4.6, .32, 12, 56).rotateY(Math.PI / 2), glas({ dichte: .3 }));
      const torlicht = new T.Mesh(new T.TorusGeometry(4.2, .09, 8, 56).rotateY(Math.PI / 2), glas({ leuchten: .95 }));
      torlicht.material.uniforms.uFarbe = U.uAkzent;
      for (const k of [tor, torlicht]) { k.matrixAutoUpdate = false; k.visible = false; szene.add(k); }

      // Lichtfleck unter dem Motorrad: zeigt in der Luft, wo man landet
      const fleck = new T.Mesh(new T.PlaneGeometry(3.2, 1.7).rotateX(-Math.PI / 2), new T.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uFarbe: { value: farbe('#fff') }, uKraft: { value: 1 } },
        vertexShader: 'varying vec2 vU; void main() { vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `precision highp float; uniform vec3 uFarbe; uniform float uKraft; varying vec2 vU; void main() {
          float r = length(vU), ring = smoothstep(.25, .0, abs(r - .62));
          gl_FragColor = vec4(mix(uFarbe * .32, uFarbe + .35, ring * .7), smoothstep(1., .35, r) * .62 * uKraft); }`,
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
        fragmentShader: 'precision highp float; uniform vec3 uFarbe; varying float vA; void main() { gl_FragColor = vec4(uFarbe + .25, vA * vA * .7); }',
      }));
      spur.frustumCulled = false; spur.renderOrder = 2;
      szene.add(spur);
      let spurPunkte = [];

      const rad = motorrad();
      szene.add(rad.alles);

      const streifen = new Map(), flug = [];
      const bahnGlas = () => glas({ bahn: true, alpha: .62, farbe: '#f2fdff', dichte: .5, beide: true });
      const fest = bahnGlas(), schubGlas = glas({ leuchten: .9 });
      schubGlas.uniforms.uFarbe = U.uAkzent;
      let fahrt = null, zelle = NaN, radFarbe = farbe('#fff'), ziel = null, blick = null, neigung = 0, schwenk = 0, tieferPunkt = 0, wackeln = 0;

      function leere() {
        for (const k of streifen.values()) entferne(k);
        streifen.clear(); flug.length = 0; spurPunkte = []; blick = null; zelle = NaN; neigung = 0; wackeln = 0;
      }
      function entferne(k) { szene.remove(k); k.geometry.dispose(); if (k.material !== fest) k.material.dispose(); for (const c of k.children) c.geometry.dispose(); }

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
          ort(c * 7 + a * 7, WASSER - .5, seite * (weitWeg ? 34 + b * 48 : 13 + a * 16), O);
          saeulen.setMatrixAt(i, M.compose(O, Q, S));
          saeulen.setColorAt(i++, saeulenFarben[Math.floor(b * 2.999)]);
        }
        saeulen.count = i;
        saeulen.instanceMatrix.needsUpdate = saeulen.instanceColor.needsUpdate = true;
      }

      const saeulenFarben = [farbe('#fff'), farbe('#fff'), farbe('#fff')], hilf = farbe('#fff'), stand = [.5, .3];
      // Farbwelt i einstellen, anteil < 1 blendet dorthin über
      function welt(i, anteil = 1) {
        const w = FARBEN[i % FARBEN.length];
        for (const [u, k] of [['uOben', 'oben'], ['uMitte', 'mitte'], ['uHorizont', 'horizont'], ['uUnten', 'unten'], ['uSonne', 'sonne'], ['uAkzent', 'akzent']]) U[u].value.lerp(hilf.set(w[k]), anteil);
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
      for (const k of [steine, scheiben, ringe, walzen, pfosten]) k.count2 = k.instanceMatrix.count - 1;

      function zeichne(dt, zeit, modus) {
        const m = fahrt.rad, bau = fahrt.bau, x = m.x;
        U.uZeit.value = zeit;
        // ---- Bahnen
        for (let i = fahrt.nr; i < bau.bahnen.length; i++) {
          const b = bau.bahnen[i];
          if (b.x0 > x + SICHT) break;
          if (streifen.has(b) || b.weg || b.bis < x - 40) continue;
          const k = new T.Mesh(band(b), b.bruch ? bahnGlas() : fest);
          k.renderOrder = 1;
          if (b.schub) k.add(new T.Mesh(pfeile(b), schubGlas));
          szene.add(k);
          streifen.set(b, k);
        }
        for (const [b, k] of streifen) {
          if (b.weg || b.bis < x - 45) { entferne(k); streifen.delete(b); continue; }
          k.position.y = b.dy;
          if (b.bruch && b.beruehrt >= 0) { k.material.uniforms.uRiss.value = 1; k.position.y = b.dy + Math.sin(zeit * 90) * .02; }
        }
        stelleSaeulen(x);
        // ---- Dinge auf der Strecke
        const von = x - 25, bis = x + 180;
        reihe(steine, bau.steine, von, bis, (e, i) => { Q.setFromAxisAngle(Y.set(0, 1, 0), zeit * 2 + e.x); steine.setMatrixAt(i, M.compose(ort(e.x, e.y + Math.sin(zeit * 3 + e.x) * .08, 0, O), Q, eins)); return i + 1; });
        reihe(scheiben, bau.scheiben, von, bis, (e, i) => { lage(M, e.x, e.y, 0); scheiben.setMatrixAt(i, M); ringe.setMatrixAt(i, M); return i + 1; });
        ringe.count = scheiben.count; ringe.instanceMatrix.needsUpdate = true;
        reihe(walzen, bau.sperren, von, bis, (e, i) => { walzen.setMatrixAt(i, lage(M, e.x, fahrt.hoehe(e), 0, zeit * 1.5)); return i + 1; });
        reihe(pfosten, bau.sperren, von, bis, (e, i) => { S.set(1, 7.6, 1); for (const s of [-1.42, 1.42]) pfosten.setMatrixAt(i++, lage(M, e.x, e.y + .1, s, 0, 0, S)); return i; });
        tor.visible = torlicht.visible = bau.ziel - x < SICHT - 20;
        if (tor.visible) { lage(tor.matrix, bau.ziel, bau.y + 2.2, 0); torlicht.matrix.copy(tor.matrix); tor.matrixWorldNeedsUpdate = torlicht.matrixWorldNeedsUpdate = true; }

        // ---- Motorrad
        const kurve = (richtung(x + 3) - richtung(x - 3)) / 6;
        neigung += (klemme(kurve * m.v * 2.6, -.5, .5) * (m.boden ? 1 : 0) - neigung) * Math.min(1, dt * 5);
        rad.alles.visible = !fahrt.tot || fahrt.tot === 'tiefe';
        lage(rad.alles.matrix, x, m.y, m.z, m.w, neigung);
        rad.alles.matrixWorldNeedsUpdate = true;
        for (const r of rad.raeder) r.rotation.z -= Math.max(m.v, 6 * !m.boden) * dt / .37;
        const kreis = m.boden && fahrt.bahnen[m.bahn].punkte.length > 80 && fahrt.stelle(fahrt.bahnen[m.bahn], m.s).looping;
        const u = fahrt.unter(x, m.y + .5);
        fleck.visible = !!u && !kreis && rad.alles.visible;
        if (u) { const ab = Math.max(0, m.y - u.y - MITTE); S.setScalar(1 + ab * .05); lage(fleck.matrix, x, u.y + .05, u.z, u.h, 0, S); fleck.matrixWorldNeedsUpdate = true; fleck.material.uniforms.uKraft.value = 1 / (1 + ab * .06); }
        if (rad.alles.visible && dt) {
          O.set(-1.1, .42, 0).applyMatrix4(rad.alles.matrix); Y.setFromMatrixColumn(rad.alles.matrix, 1);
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
        const zurueck = (hoch ? 8 : 6.4) - schwenk * (hoch ? 1.6 : 2) + (m.boden ? 0 : 1.2) + (kreis ? 5 : 0), seite = (hoch ? 2.7 : 4) + (kreis ? 2.5 : 0) + schwenk * .6, ueber = (hoch ? 3.3 : 2.7) - schwenk * 1.3;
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
        zeichner.render(szene, kamera);
      }

      return {
        zeichne, welt, leere, zahlen: () => zeichner.info.render,
        neu(f) { leere(); fahrt = f; },
        faerbe(r) { rad.faerbe(r); radFarbe = farbe(r.farbe); fleck.material.uniforms.uFarbe.value.copy(radFarbe); spur.material.uniforms.uFarbe.value.copy(radFarbe); },
        groesse(b, h, dichte) { zeichner.setPixelRatio(dichte); zeichner.setSize(b, h, false); kamera.aspect = b / h; kamera.updateProjectionMatrix(); },
        ereignis(e) {
          const m = fahrt.rad;
          if (e.art === 'sturz' && e.grund !== 'tiefe') { splitter(m.x, m.y + .2, m.z, 70, { breit: 1.6, schnell: 7, vx: m.boden ? m.v * .5 : m.vx * .5, f: '#' + radFarbe.getHexString(), gross: .42 }); splitter(m.x, m.y, m.z, 30, { breit: 1.4, vx: 5, gross: .3 }); wackeln = 1; }
          if (e.art === 'scheibe') splitter(e.e.x, e.e.y, 0, 60, { breit: 2.6, schnell: 5, vx: 14, gross: .5 });
          if (e.art === 'bruch') { const p = e.bahn.punkte, q = p[p.length >> 1]; splitter(q.x, q.y + e.bahn.dy, 0, 26, { breit: 3, schnell: 2.5, vy: -2, gross: .75, f: '#e6fbff' }); }
          if (e.art === 'stein') splitter(e.e.x, e.e.y, 0, 7, { breit: .3, schnell: 4, vx: m.boden ? m.v : m.vx, gross: .16, f: '#ffe14d' });
          if (e.art === 'landung' && e.luft > .5) wackeln = Math.min(.5, e.luft * .3);
          if (e.art === 'ziel') for (const s of [-3, 0, 3]) splitter(m.x + 1, m.y + 2.5, s, 40, { breit: 3, schnell: 8, vx: 8, f: s ? '#ffffff' : '#ffe14d' });
        },
      };
    },
  };
})();
