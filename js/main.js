// Game flow: input, the fixed-step loop, scoring, and the overlays.
(function () {
  const { W, H, HOLES_PER_ROUND } = Level;
  const STEP = Physics.STEP;
  const MAX_STROKES = 10;

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const stage = document.getElementById('stage');
  const overlay = document.getElementById('overlay');
  const panel = document.getElementById('panel');
  const toastEl = document.getElementById('toast');
  const staticCanvas = document.createElement('canvas');
  const sctx = staticCanvas.getContext('2d');
  let scale = 1;

  const settings = Object.assign({ aimHelper: true, sound: true },
    JSON.parse(localStorage.getItem('minigolf.settings') || '{}'));
  const saveSettings = () => localStorage.setItem('minigolf.settings', JSON.stringify(settings));
  Sound.enabled = settings.sound;

  const G = {
    seed: '', hole: 0, level: null, ball: null, strokes: 0, scores: [], pars: [],
    state: 'aim', lastPos: null, simTime: 0, acc: 0, aim: null, timer: 0,
    particles: [], sinkAnim: 0, rollTime: 0, lastWallSnd: 0,
  };

  // ---------- Course / hole setup ----------
  const newSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();
  function seedFromHash() {
    const m = location.hash.match(/course=([A-Za-z0-9]+)/);
    return m ? m[1].toUpperCase() : null;
  }

  function startCourse(seed) {
    G.seed = seed;
    history.replaceState(null, '', '#course=' + seed);
    G.hole = 0; G.scores = []; G.pars = [];
    hideOverlay();
    loadHole();
  }

  function loadHole() {
    G.level = Level.generate(G.seed, G.hole);
    G.pars[G.hole] = G.level.par;
    G.cam = computeCamera(G.level);
    G.ball = { x: G.level.tee.x, y: G.level.tee.y, vx: 0, vy: 0, scale: 1 };
    G.lastPos = { x: G.ball.x, y: G.ball.y };
    G.strokes = 0; G.state = 'aim'; G.aim = null; G.particles = [];
    buildStatic();
    updateHUD();
    toast(`Hole ${G.hole + 1} &middot; Par ${G.level.par}`);
  }

  // ---------- Layout ----------
  function resize() {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    const s = Math.min(sw / W, sh / H);
    const cssW = Math.floor(W * s), cssH = Math.floor(H * s);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(cssW * dpr));
    canvas.height = Math.max(1, Math.round(cssH * dpr));
    scale = canvas.width / W;
    buildStatic();
  }

  // Zoom in on the hole so short holes fill the screen, staying inside the 960x640 world.
  function computeCamera(L) {
    const { CELL, OX, OY, COLS, ROWS } = Level;
    let c0 = COLS, c1 = -1, r0 = ROWS, r1 = -1;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!L.grid[r][c]) continue;
      c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r);
    }
    const pad = CELL * 0.6;
    const x0 = OX + c0 * CELL - pad, x1 = OX + (c1 + 1) * CELL + pad;
    const y0 = OY + r0 * CELL - pad, y1 = OY + (r1 + 1) * CELL + pad;
    const s = Math.max(1, Math.min(1.8, W / (x1 - x0), H / (y1 - y0)));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let tx = W / 2 - cx * s, ty = H / 2 - cy * s;
    tx = Math.min(0, Math.max(W - W * s, tx));
    ty = Math.min(0, Math.max(H - H * s, ty));
    return { s, tx, ty };
  }

  function setWorldTransform(c) {
    const cam = G.cam;
    c.setTransform(scale * cam.s, 0, 0, scale * cam.s, scale * cam.tx, scale * cam.ty);
  }

  function buildStatic() {
    if (!G.level) return;
    staticCanvas.width = canvas.width;
    staticCanvas.height = canvas.height;
    setWorldTransform(sctx);
    Render.drawStatic(sctx, G.level);
  }

  // ---------- HUD and overlays ----------
  const $ = (id) => document.getElementById(id);
  const fmtRel = (n) => (n === 0 ? 'E' : n > 0 ? '+' + n : String(n));
  function totals() {
    let strokes = 0, par = 0;
    G.scores.forEach((s, i) => { if (s != null) { strokes += s; par += G.pars[i]; } });
    return { strokes, par, rel: strokes - par };
  }

  function updateHUD() {
    $('hud-hole').textContent = `${G.hole + 1}/${HOLES_PER_ROUND}`;
    $('hud-par').textContent = G.level.par;
    $('hud-strokes').textContent = G.strokes;
    $('hud-total').textContent = fmtRel(totals().rel);
    $('btn-aim').classList.toggle('off', !settings.aimHelper);
    $('btn-sound').querySelector('.icon').textContent = settings.sound ? '🔊' : '🔇';
    $('btn-sound').querySelector('.blabel').textContent = settings.sound ? 'Sound' : 'Muted';
    $('btn-aim').querySelector('.blabel').textContent = settings.aimHelper ? 'Aim help' : 'Aim off';
  }

  let toastTimer = 0;
  function toast(html, ms = 1600) {
    toastEl.innerHTML = html;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  const overlayOpen = () => !overlay.classList.contains('hidden');
  function showOverlay(html, buttons) {
    panel.innerHTML = html;
    const row = document.createElement('div');
    row.className = 'btn-row';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.className = 'big-btn' + (b.secondary ? ' secondary' : '');
      el.textContent = b.label;
      el.addEventListener('click', () => { Sound.unlock(); b.onClick(); });
      row.appendChild(el);
    }
    panel.appendChild(row);
    overlay.classList.remove('hidden');
  }
  function hideOverlay() { overlay.classList.add('hidden'); }

  function scoreName(strokes, diff) {
    if (strokes === 1) return { emoji: '🏆', text: 'HOLE IN ONE!' };
    if (diff <= -3) return { emoji: '🦅', text: 'Albatross!' };
    if (diff === -2) return { emoji: '🦅', text: 'Eagle!' };
    if (diff === -1) return { emoji: '🐦', text: 'Birdie!' };
    if (diff === 0) return { emoji: '⭐', text: 'Par!' };
    if (diff === 1) return { emoji: '👍', text: 'Bogey' };
    if (diff === 2) return { emoji: '👌', text: 'Double bogey' };
    return { emoji: '✅', text: 'Got it!' };
  }

  function scorecardHTML() {
    let head = '<th>Hole</th>', parRow = '<th>Par</th>', youRow = '<th>You</th>';
    for (let i = 0; i < HOLES_PER_ROUND; i++) {
      const s = G.scores[i], p = G.pars[i];
      let cls = '';
      if (s != null) cls = s < p ? 'under' : s === p ? 'even' : 'over';
      if (s === 1) cls = 'ace';
      head += `<th>${i + 1}</th>`;
      parRow += `<td>${p ?? '–'}</td>`;
      youRow += `<td class="${cls}">${s ?? '–'}</td>`;
    }
    const tot = totals();
    head += '<th>Tot</th>';
    parRow += `<td>${tot.par}</td>`;
    youRow += `<td><b>${tot.strokes}</b></td>`;
    return `<div class="card-wrap"><table class="scorecard"><tr>${head}</tr><tr>${parRow}</tr><tr>${youRow}</tr></table></div>`;
  }

  function nextHole() {
    hideOverlay();
    if (G.hole + 1 >= HOLES_PER_ROUND) { showFinal(); return; }
    G.hole++;
    loadHole();
  }

  function showHoleDone(title, sub) {
    const last = G.hole + 1 >= HOLES_PER_ROUND;
    showOverlay(
      `<div class="big-emoji">${title.emoji}</div><h2>${title.text}</h2><p>${sub}</p>${scorecardHTML()}`,
      [{ label: last ? 'See final score 🏁' : 'Next hole ▶', onClick: nextHole }]
    );
  }

  function showFinal() {
    G.state = 'done';
    const tot = totals();
    const bestKey = 'minigolf.best';
    const best = localStorage.getItem(bestKey);
    let bestLine = '';
    if (best === null || tot.rel < Number(best)) {
      localStorage.setItem(bestKey, String(tot.rel));
      bestLine = best === null ? '' : '<p class="best">🎉 New personal best!</p>';
    } else {
      bestLine = `<p class="best">Best ever: ${fmtRel(Number(best))}</p>`;
    }
    const msg = tot.rel < 0 ? 'Amazing round!' : tot.rel === 0 ? 'Right on par!' : tot.rel <= 9 ? 'Great round!' : 'You finished the course!';
    showOverlay(
      `<div class="big-emoji">🏁</div><h2>${msg}</h2><p>${tot.strokes} strokes &middot; ${fmtRel(tot.rel)} to par</p>${bestLine}${scorecardHTML()}<p class="small">Course code: <b>${G.seed}</b></p>`,
      [
        { label: 'New course 🎲', onClick: () => startCourse(newSeed()) },
        { label: 'Replay this course', secondary: true, onClick: () => startCourse(G.seed) },
      ]
    );
  }

  // ---------- Shots and outcomes ----------
  function shoot() {
    const a = G.aim;
    const speed = Physics.MAX_SPEED * a.power;
    G.ball.vx = a.dx * speed; G.ball.vy = a.dy * speed;
    G.lastPos = { x: G.ball.x, y: G.ball.y };
    G.strokes++; G.rollTime = 0;
    G.state = 'rolling';
    Sound.hit(a.power);
    updateHUD();
  }

  function afterRest() {
    if (G.strokes >= MAX_STROKES) {
      G.state = 'between';
      G.scores[G.hole] = MAX_STROKES;
      Sound.pickup();
      updateHUD();
      setTimeout(() => showHoleDone({ emoji: '🙂', text: 'Tricky one!' }, `That's the max of ${MAX_STROKES} strokes. On to the next hole!`), 500);
    } else {
      G.state = 'aim';
    }
  }

  function splash() {
    G.strokes++;
    updateHUD();
    Sound.splash();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 120;
      G.particles.push({ kind: 'drop', x: G.ball.x, y: G.ball.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.6, max: 0.6, size: 2 + Math.random() * 2, color: '#bfe6ff' });
    }
    G.ball.scale = 0;
    G.state = 'splash'; G.timer = 0.9;
    toast('💦 Splash! +1 stroke');
  }

  function confetti(x, y, n) {
    const colors = ['#ff4757', '#ffa502', '#2ed573', '#1e90ff', '#a55eea', '#ffd32a'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 320;
      G.particles.push({ kind: 'confetti', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.6, max: 1.6, size: 6 + Math.random() * 5, color: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12 });
    }
  }

  function holeComplete() {
    G.state = 'between';
    G.scores[G.hole] = G.strokes;
    const diff = G.strokes - G.level.par;
    const title = scoreName(G.strokes, diff);
    confetti(G.level.hole.x, G.level.hole.y, G.strokes === 1 ? 180 : diff < 0 ? 110 : 60);
    if (diff <= 0) Sound.cheer();
    updateHUD();
    const sub = `${G.strokes} stroke${G.strokes === 1 ? '' : 's'} on a par ${G.level.par}`;
    setTimeout(() => showHoleDone(title, sub), 1100);
  }

  function handleEvent(e) {
    if (e.type === 'wall' || e.type === 'spin') {
      if (e.v > 60 && G.simTime - G.lastWallSnd > 0.06) { Sound.wall(e.v); G.lastWallSnd = G.simTime; }
    } else if (e.type === 'bump') {
      e.obj.hitT = G.simTime; Sound.bump();
    } else if (e.type === 'boost') {
      Sound.boost();
    }
  }

  function rollStep() {
    const ev = [];
    const res = Physics.step(G.ball, G.level, G.simTime, ev);
    for (const e of ev) handleEvent(e);
    G.rollTime += STEP;
    if (res === 'water') { splash(); return; }
    if (res === 'sink') { G.state = 'sinking'; G.sinkAnim = 0; Sound.sink(); return; }
    if (!Level.isFairway(G.level, G.ball.x, G.ball.y)) {
      // Safety net: should never happen, but never lose the ball.
      Object.assign(G.ball, { x: G.lastPos.x, y: G.lastPos.y, vx: 0, vy: 0 });
      toast('Oops! Back to your last spot');
      afterRest();
      return;
    }
    if (res === 'stop' || G.rollTime > 20) { G.ball.vx = G.ball.vy = 0; afterRest(); }
  }

  // ---------- Aiming ----------
  function previewPoints() {
    const a = G.aim;
    if (!settings.aimHelper || !a || a.power < 0.04) return null;
    const speed = Physics.MAX_SPEED * a.power;
    const b = { x: G.ball.x, y: G.ball.y, vx: a.dx * speed, vy: a.dy * speed };
    const pts = [];
    let t = G.simTime;
    for (let i = 0; i < 300; i++) {
      t += STEP;
      const r = Physics.step(b, G.level, t, null);
      if (i % 8 === 0) pts.push(b.x, b.y);
      if (r) break;
    }
    return pts;
  }

  function updateAim(e) {
    const rect = canvas.getBoundingClientRect();
    const maxDrag = Math.max(90, Math.min(220, Math.min(rect.width, rect.height) * 0.32));
    const dx = G.aim.sx - e.clientX, dy = G.aim.sy - e.clientY;
    const len = Math.hypot(dx, dy);
    G.aim.power = Math.min(1, len / maxDrag);
    if (len > 0) { G.aim.dx = dx / len; G.aim.dy = dy / len; }
  }

  stage.addEventListener('pointerdown', (e) => {
    Sound.unlock();
    if (G.state !== 'aim' || overlayOpen()) return;
    G.aim = { id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: 1, dy: 0, power: 0 };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { /* keep aiming without capture */ }
  });
  stage.addEventListener('pointermove', (e) => {
    if (G.aim && e.pointerId === G.aim.id) updateAim(e);
  });
  stage.addEventListener('pointerup', (e) => {
    if (!G.aim || e.pointerId !== G.aim.id) return;
    updateAim(e);
    if (G.state === 'aim' && G.aim.power >= 0.04) shoot();
    G.aim = null;
  });
  stage.addEventListener('pointercancel', () => { G.aim = null; });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') G.aim = null; });

  // ---------- Buttons ----------
  $('btn-aim').addEventListener('click', () => {
    settings.aimHelper = !settings.aimHelper; saveSettings(); updateHUD();
    toast(settings.aimHelper ? '🎯 Aim helper on' : 'Aim helper off');
  });
  $('btn-sound').addEventListener('click', () => {
    settings.sound = !settings.sound; Sound.enabled = settings.sound; saveSettings(); updateHUD();
  });
  $('btn-card').addEventListener('click', () => {
    if (overlayOpen()) return;
    showOverlay(`<h2>Scorecard</h2>${scorecardHTML()}<p class="small">Course code: <b>${G.seed}</b></p>`,
      [{ label: 'Back to the game', onClick: hideOverlay }]);
  });
  $('btn-new').addEventListener('click', () => {
    if (overlayOpen() && G.state !== 'done') return;
    showOverlay('<div class="big-emoji">🎲</div><h2>Start a new course?</h2><p>Your current score will be lost.</p>', [
      { label: 'Yes, new course', onClick: () => startCourse(newSeed()) },
      { label: 'Keep playing', secondary: true, onClick: () => (G.state === 'done' ? showFinal() : hideOverlay()) },
    ]);
  });

  // ---------- Main loop ----------
  function update(dt) {
    G.acc += dt;
    let steps = 0;
    while (G.acc >= STEP && steps < 400) {
      G.acc -= STEP; steps++;
      G.simTime += STEP;
      if (G.state === 'rolling') rollStep();
    }
    if (steps >= 400) G.acc = 0;

    if (G.state === 'splash') {
      G.timer -= dt;
      if (G.timer <= 0) {
        Object.assign(G.ball, { x: G.lastPos.x, y: G.lastPos.y, vx: 0, vy: 0, scale: 1 });
        afterRest();
      }
    } else if (G.state === 'sinking') {
      G.sinkAnim += dt;
      const h = G.level.hole;
      G.ball.x += (h.x - G.ball.x) * Math.min(1, dt * 18);
      G.ball.y += (h.y - G.ball.y) * Math.min(1, dt * 18);
      G.ball.scale = Math.max(0, 1 - G.sinkAnim / 0.3);
      if (G.sinkAnim > 0.35) holeComplete();
    }

    for (const p of G.particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const drag = Math.exp(-3 * dt);
      p.vx *= drag; p.vy *= drag;
      if (p.rot !== undefined) p.rot += p.vr * dt;
    }
    G.particles = G.particles.filter((p) => p.life > 0);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(staticCanvas, 0, 0);
    setWorldTransform(ctx);
    Render.drawDynamic(ctx, G.level, G.simTime, G, G.state === 'aim' ? previewPoints() : null);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  startCourse(seedFromHash() || newSeed());
  resize();
  requestAnimationFrame(frame);

  // Handy for debugging in the console.
  window.__golf = G;
})();
