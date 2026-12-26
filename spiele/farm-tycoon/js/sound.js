/* Kurze Klänge direkt aus dem Browser, ohne Tondateien */
(function () {
  'use strict';
  let ctx = null;
  const S = {
    on: true,
    start() {
      try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch { ctx = null; }
    },
    tone(freq, at, len, vol = 0.12, type = 'triangle', to = freq) {
      if (!S.on || !ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + 0.02);
    },
    // Leises Plopp, wird mit jedem Stück höher
    pop(n, down = false) { S.tone((down ? 300 : 340) * Math.pow(1.045, Math.min(24, n)), 0, 0.07, 0.07, 'sine'); },
    play(name) {
      const t = S.tone;
      ({
        sow: () => t(210, 0, 0.09, 0.14, 'sine', 120),
        harvest: () => { t(420, 0, 0.09); t(630, 0.06, 0.12); },
        collect: () => { t(520, 0, 0.1); t(780, 0.07, 0.14); },
        feed: () => { t(180, 0, 0.07, 0.12, 'square', 140); t(200, 0.1, 0.07, 0.1, 'square', 150); },
        sell: () => { t(990, 0, 0.08, 0.09); t(1320, 0.06, 0.2, 0.09); },
        coin: () => { t(1100, 0, 0.06, 0.05); t(1470, 0.05, 0.1, 0.05); },
        deliver: () => [523, 659, 784].forEach((f, i) => t(f, i * 0.08, 0.18)),
        upgrade: () => [392, 523, 659, 784].forEach((f, i) => t(f, i * 0.07, 0.2)),
        level: () => [523, 659, 784, 1047].forEach((f, i) => t(f, i * 0.11, 0.3, 0.13)),
        cast: () => t(900, 0, 0.35, 0.05, 'sine', 240),
        bite: () => { t(300, 0, 0.09, 0.2, 'sine', 700); t(300, 0.12, 0.09, 0.2, 'sine', 700); },
        fish: () => [440, 587, 880].forEach((f, i) => t(f, i * 0.09, 0.2)),
        lost: () => t(330, 0, 0.35, 0.1, 'triangle', 150),
        fail: () => t(170, 0, 0.14, 0.1, 'triangle', 130),
      }[name] || (() => {}))();
    },
  };
  window.Sound = S;
})();
