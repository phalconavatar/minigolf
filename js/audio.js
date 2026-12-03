// Tiny synthesized sound effects (no audio files needed).
(function () {
  let ctx = null, master = null, enabled = true;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, cutoff, delay = 0) {
    if (!enabled) return;
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  window.Sound = {
    unlock: ensure,
    get enabled() { return enabled; },
    set enabled(v) { enabled = !!v; },
    hit(p) { tone(260 + p * 220, 0.09, 'triangle', 0.35); noise(0.04, 0.25, 3500); },
    wall(v) { const vol = Math.min(0.22, v / 2200); tone(170, 0.05, 'square', vol * 0.5); noise(0.03, vol, 1600); },
    bump() { tone(220, 0.18, 'sine', 0.35, 700); tone(700, 0.15, 'triangle', 0.15, 350, 0.1); },
    boost() { tone(380, 0.28, 'sawtooth', 0.1, 1300); },
    splash() { noise(0.55, 0.45, 900); tone(520, 0.25, 'sine', 0.15, 140); },
    sink() { [0, 0.06, 0.12].forEach((d) => tone(1150, 0.05, 'triangle', 0.18, null, d)); tone(320, 0.25, 'sine', 0.35, 160, 0.16); },
    cheer() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.22, null, 0.25 + i * 0.1)); },
    pickup() { [392, 349, 311].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.15)); },
  };
})();
