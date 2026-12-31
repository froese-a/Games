// Läuft im Browser (bilder.mjs): rendert die Fahrzeuge mit dem Glas aus ../rider-3d/welt.js.
// Klinge ist das Motorrad aus Rider 3D, Kreuzer und Käfer sind neu und aus denselben Bausteinen gebaut.
(() => {
  const T = THREE, { glas, schliff, facetten, motorrad, U, FARBEN } = RiderWelt, MITTE = Rider3D.MITTE;
  function werkstatt() {
    const alles = new T.Group(), kantig = true;
    const m = {
      lack: glas({ dichte: .96, alpha: .88, eigen: 1, kantig, woelbung: .3 }), dunkel: glas({ farbe: '#141a2c', dichte: .95, eigen: 1, kantig, woelbung: .2, schliff: .25 }), chrom: glas({ farbe: '#dfe9ff', dichte: .8, eigen: 1, kantig }),
      licht: glas({ leuchten: 1 }), kern: glas({ leuchten: .8 }), rot: glas({ farbe: '#ff2440', leuchten: 1 }), scheibe: glas({ farbe: '#cfe6ff', alpha: .4, dichte: .5, eigen: .5, kantig }),
    };
    const da = (g, mat, x = 0, y = 0, z = 0) => { const k = new T.Mesh(g, mat); k.position.set(x, y, z); alles.add(k); return k; };
    const okta = facetten(new T.OctahedronGeometry(1)), rohr = facetten(new T.CylinderGeometry(1, 1, 1, 6));
    return {
      alles, m, da,
      klinge(mat, x, y, z, a, b, c, d = 0) { const k = da(okta, mat, x, y, z); k.scale.set(a, b, c); k.rotation.z = d; },
      stab(mat, a, b, r) { const u = new T.Vector3(...a), w = new T.Vector3(...b), k = da(rohr, mat); k.scale.set(r, u.distanceTo(w), r); k.position.copy(u).add(w).multiplyScalar(.5); k.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), w.sub(u).normalize()); },
      reifen(x, z, r, dick, breit) {
        const g = new T.Group(); g.position.set(x, -MITTE + r, z); alles.add(g);
        const t = (geo, mat, s, dz = 0) => { const k = new T.Mesh(geo, mat); k.scale.z = s; k.position.z = dz; g.add(k); return k; };
        t(facetten(new T.TorusGeometry(r - dick, dick, 6, 18)), m.dunkel, breit);
        for (const e of [-1, 1]) t(new T.TorusGeometry(r * .56, .018, 6, 36), m.licht, 1, e * dick * breit * .92);
        for (let i = 0; i < 5; i++) { const w = i * Math.PI * .4, k = t(okta, m.chrom, .06); k.position.set(Math.cos(w) * r * .28, Math.sin(w) * r * .28, 0); k.scale.set(r * .32, .04, .07); k.rotation.z = w + .3; }
      },
    };
  }
  const farbe = (mat) => { for (const k of [mat.lack, mat.licht, mat.kern]) k.uniforms.uFarbe.value.set('#2fd8ff'); };
  // Lang und tief, mit hohem Lenker und schräger Gabel
  function kreuzer() {
    const { alles, m, da, klinge, stab, reifen } = werkstatt();
    da(schliff([
      [-.62, [.02, 0], [0, .1], [-.05, .14], [-.12, .1], [-.16, 0]], [-.3, [.12, 0], [.08, .17], [-.02, .22], [-.22, .16], [-.3, 0]],
      [.05, [.3, 0], [.24, .16], [.1, .25], [-.2, .18], [-.32, 0]], [.36, [.38, 0], [.3, .15], [.18, .21], [-.05, .13], [-.12, 0]], [.66, [.34, 0], [.3, .05], [.25, .07], [.2, .05], [.16, 0]],
    ]), m.lack);
    da(schliff([[-1.3, [.02, 0], [0, .1], [-.05, .13], [-.1, .1], [-.12, 0]], [-1, [.18, 0], [.14, .17], [.06, .2], [.02, .16], [0, 0]], [-.62, [.2, 0], [.16, .18], [.08, .21], [.02, .16], [0, 0]], [-.4, [.08, 0], [.06, .1], [.02, .12], [-.02, .1], [-.04, 0]]]), m.lack);
    da(schliff([[-.78, [.42, 0], [.38, .1], [.3, .13], [.22, .12], [.2, 0]], [-.45, [.22, 0], [.19, .19], [.12, .2], [.08, .12], [.08, 0]], [-.12, [.26, 0], [.23, .13], [.16, .15], [.1, .1], [.1, 0]]]), m.dunkel);
    klinge(m.kern, .02, -.06, 0, .4, .1, .1); klinge(m.dunkel, .05, -.28, 0, .42, .16, .26);
    reifen(-.78, 0, .4, .13, 1.7); reifen(.98, 0, .37, .075, 1.1);
    for (const e of [-1, 1]) {
      stab(m.chrom, [.42, .52, e * .1], [.98, -.25, e * .13], .032); stab(m.chrom, [.42, .5, e * .1], [.3, .82, e * .3], .026); stab(m.dunkel, [.3, .82, e * .3], [.14, .8, e * .52], .036);
      stab(m.chrom, [.1, -.34, e * .24], [-1.1, -.3, e * .3], .055); stab(m.rot, [-1.1, -.3, e * .3], [-1.14, -.3, e * .3], .042); stab(m.chrom, [-.1, -.42, e * .22], [-1, -.44, e * .26], .04);
      klinge(m.licht, .12, .1, e * .25, .32, .014, .012, .14); klinge(m.lack, .06, -.2, e * .27, .3, .12, .03, .1); klinge(m.licht, -.95, .1, e * .2, .22, .013, .012, .1);
    }
    klinge(m.licht, .6, .42, 0, .09, .1, .1); klinge(m.rot, -1.3, -.02, 0, .04, .04, .12);
    farbe(m); return alles;
  }
  // Kleiner Strandbuggy mit vier dicken Rädern und Überrollbügel
  function kaefer() {
    const { alles, m, da, klinge, stab, reifen } = werkstatt();
    da(schliff([
      [-1.02, [.06, 0], [.04, .22], [-.04, .3], [-.12, .24], [-.16, 0]], [-.6, [.2, 0], [.16, .34], [.02, .42], [-.18, .34], [-.24, 0]],
      [0, [.08, 0], [.06, .38], [-.02, .46], [-.22, .36], [-.28, 0]], [.55, [.14, 0], [.09, .32], [0, .4], [-.18, .3], [-.24, 0]], [1.08, [-.04, 0], [-.05, .16], [-.09, .2], [-.13, .15], [-.15, 0]],
    ]), m.lack);
    da(schliff([[.1, [.52, 0], [.5, .24], [.44, .3], [.12, .32], [.1, 0]], [.42, [.32, 0], [.3, .26], [.24, .3], [.1, .3], [.08, 0]], [.72, [.14, 0], [.13, .2], [.11, .24], [.08, .2], [.06, 0]]]), m.scheibe).renderOrder = 3;
    for (const e of [-1, 1]) {
      reifen(-.74, e * .55, .41, .15, 1.5); reifen(.76, e * .52, .35, .12, 1.3);
      stab(m.licht, [.16, .1, e * .36], [-.04, .66, e * .27], .034); stab(m.licht, [-.04, .66, e * .27], [-.5, .62, e * .27], .034); stab(m.licht, [-.5, .62, e * .27], [-.86, .08, e * .3], .034);
      stab(m.chrom, [-.74, -.21, e * .5], [-.5, -.05, e * .2], .05); stab(m.chrom, [.76, -.27, e * .46], [.6, -.08, e * .2], .045);
      stab(m.chrom, [-.7, .02, e * .16], [-1.16, .14, e * .2], .05); stab(m.rot, [-1.16, .14, e * .2], [-1.2, .15, e * .2], .038);
      da(schliff([[-.36, [.4, 0], [.38, .08], [.3, .11], [.05, .1], [0, 0]], [-.16, [.14, 0], [.13, .1], [.08, .12], [0, .1], [-.04, 0]], [.06, [.08, 0], [.07, .09], [.04, .1], [-.02, .08], [-.04, 0]]]), m.dunkel, 0, 0, e * .15);
      klinge(m.licht, .1, -.1, e * .46, .5, .016, .012); klinge(m.licht, 1, -.04, e * .15, .07, .05, .05); klinge(m.rot, -1.02, .02, e * .2, .03, .05, .07);
    }
    stab(m.licht, [-.04, .66, -.27], [-.04, .66, .27], .034); stab(m.licht, [-.5, .62, -.27], [-.5, .62, .27], .034);
    klinge(m.kern, -.55, .1, 0, .3, .12, .16); klinge(m.dunkel, 0, -.26, 0, .8, .1, .3);
    farbe(m); return alles;
  }
  // Gibt je Winkel ein PNG und die Lage seiner Mitte zurück. Kamera wie im Spiel: 5.9 zurück, 3.6 rechts, 2.5 darüber
  globalThis.rendereFahrzeuge = (winkel, dichte) => {
    const GROSS = 1.62, n = Math.ceil(GROSS * 2 * 52.4 * dichte), aa = 3;
    const z = new T.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
    z.setPixelRatio(1); z.setSize(n * aa, n * aa, false); z.setClearColor(0, 0);
    const s = new T.Scene(), ort = new T.Vector3(-5.9, 2.5, 3.6), abstand = ort.length();
    const k = new T.PerspectiveCamera(2 * Math.atan(GROSS / abstand) * 180 / Math.PI, 1, .1, 50); k.position.copy(ort); k.lookAt(0, 0, 0);
    const w = FARBEN[0];
    for (const [u, f] of [['uOben', 'oben'], ['uMitte', 'mitte'], ['uHorizont', 'horizont'], ['uUnten', 'unten'], ['uSonne', 'sonne'], ['uAkzent', 'akzent'], ['uZweit', 'zweit']]) U[u].value.set(w[f]);
    U.uRichtung.value.set(.85, .35, .4).normalize();
    const r = motorrad(); r.faerbe({ farbe: '#2fd8ff' }); r.alles.matrixAutoUpdate = true;
    const aus = [];
    for (const g of [r.alles, kreuzer(), kaefer()]) {
      s.add(g);
      for (const grad of winkel) {
        g.rotation.z = grad * Math.PI / 180; g.updateMatrixWorld(true); z.render(s, k);
        const l = document.createElement('canvas'); l.width = l.height = n; const c = l.getContext('2d', { willReadFrequently: true });
        c.imageSmoothingQuality = 'high'; c.filter = 'blur(5px) brightness(1.5)'; c.globalAlpha = .38; c.drawImage(z.domElement, 0, 0, n, n);      // Neonschein
        c.filter = 'brightness(1.4) saturate(1.15)'; c.globalAlpha = 1; c.drawImage(z.domElement, 0, 0, n, n); c.filter = 'none';
        const d = c.getImageData(0, 0, n, n).data; let x0 = n, x1 = 0, y0 = n, y1 = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] > 6) { const p = (i - 3) / 4, x = p % n, y = (p - x) / n; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const e = document.createElement('canvas'); e.width = x1 - x0 + 1; e.height = y1 - y0 + 1; e.getContext('2d').drawImage(l, -x0, -y0);
        aus.push({ png: e.toDataURL('image/png').split(',')[1], x: n / 2 - x0, y: n / 2 - y0 });
      }
      s.remove(g);
    }
    return aus;
  };
})();
