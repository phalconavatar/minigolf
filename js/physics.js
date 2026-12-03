// Ball physics: rolling friction, sand, walls, bumpers, spinners, boost pads, water and the cup.
(function () {
  const BALL_R = 7, WALL_R = 5, HOLE_R = 11;
  const MAX_SPEED = 1100, SINK_SPEED = 420;
  const STEP = 1 / 360;

  function closest(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy;
    let u = len2 ? ((px - x1) * dx + (py - y1) * dy) / len2 : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    return [x1 + dx * u, y1 + dy * u];
  }

  function spinnerEnds(s, t) {
    const a = s.a0 + s.w * t;
    const cx = Math.cos(a) * s.half, cy = Math.sin(a) * s.half;
    return [s.x - cx, s.y - cy, s.x + cx, s.y + cy, a];
  }

  function onSand(L, x, y) {
    for (const s of L.sand) for (const b of s.blobs) {
      const dx = x - b.x, dy = y - b.y;
      if (dx * dx + dy * dy < b.r * b.r) return true;
    }
    return false;
  }

  // Advance one fixed step. Returns 'stop' | 'sink' | 'water' | null.
  // `out` (optional) collects events for sounds and effects.
  function step(b, L, t, out) {
    const emit = (e) => { if (out) out.push(e); };

    let speed = Math.hypot(b.vx, b.vy);
    if (speed > 0) {
      const sandy = onSand(L, b.x, b.y);
      const decel = sandy ? 1000 + speed * 2.2 : 150 + speed * 0.55;
      const ns = Math.max(0, speed - decel * STEP);
      const k = ns / speed;
      b.vx *= k; b.vy *= k;
    }

    let inBoost = false;
    for (const p of L.boosts) {
      const rx = b.x - p.x, ry = b.y - p.y;
      const lx = rx * p.dx + ry * p.dy, ly = -rx * p.dy + ry * p.dx;
      if (Math.abs(lx) < p.hw && Math.abs(ly) < p.hh) {
        inBoost = true;
        b.vx += p.dx * 2600 * STEP;
        b.vy += p.dy * 2600 * STEP;
        if (!b.inBoost) emit({ type: 'boost' });
      }
    }
    b.inBoost = inBoost;

    speed = Math.hypot(b.vx, b.vy);
    if (speed > MAX_SPEED * 1.15) { const k = (MAX_SPEED * 1.15) / speed; b.vx *= k; b.vy *= k; }

    b.x += b.vx * STEP;
    b.y += b.vy * STEP;

    // Walls
    const RW = BALL_R + WALL_R;
    for (const w of L.walls) {
      const [qx, qy] = closest(b.x, b.y, w.x1, w.y1, w.x2, w.y2);
      let dx = b.x - qx, dy = b.y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= RW * RW) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = qx + nx * RW; b.y = qy + ny * RW;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny;
        emit({ type: 'wall', v: -vn });
      }
    }

    // Bumpers: bouncy, and give a little "boing" kick.
    for (const bp of L.bumpers) {
      const R = BALL_R + bp.r;
      let dx = b.x - bp.x, dy = b.y - bp.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = bp.x + nx * R; b.y = bp.y + ny * R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < -20) {
        // Springier than a wall (1.2x), but a wall bounce loses more, so it always settles.
        b.vx -= 2.2 * vn * nx; b.vy -= 2.2 * vn * ny;
        emit({ type: 'bump', obj: bp });
      }
    }

    // Spinning planks: moving surfaces, so bounce relative to the plank's own speed.
    for (const s of L.spinners) {
      const [x1, y1, x2, y2] = spinnerEnds(s, t);
      const [qx, qy] = closest(b.x, b.y, x1, y1, x2, y2);
      const R = BALL_R + s.thick;
      let dx = b.x - qx, dy = b.y - qy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
      const nx = dx / d, ny = dy / d;
      b.x = qx + nx * R; b.y = qy + ny * R;
      const svx = -s.w * (qy - s.y), svy = s.w * (qx - s.x);
      const rvx = b.vx - svx, rvy = b.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny;
        emit({ type: 'spin', v: -vn });
      }
    }

    // Water
    for (const w of L.water) {
      const dx = b.x - w.x, dy = b.y - w.y;
      if (dx * dx + dy * dy < (w.r - 3) * (w.r - 3)) { emit({ type: 'water' }); return 'water'; }
    }

    // The cup: slow balls drop in, fast ones get tugged and may lip out.
    const hx = L.hole.x - b.x, hy = L.hole.y - b.y;
    const hd = Math.hypot(hx, hy);
    speed = Math.hypot(b.vx, b.vy);
    if (hd < HOLE_R) {
      if (speed < SINK_SPEED && hd < HOLE_R - 2) return 'sink';
      if (hd > 1e-3) { b.vx += (hx / hd) * 1700 * STEP; b.vy += (hy / hd) * 1700 * STEP; }
    }

    if (speed < 5 && hd >= HOLE_R && !inBoost && !insideSpinnerSweep(L, b)) {
      b.vx = 0; b.vy = 0;
      return 'stop';
    }
    return null;
  }

  // A ball resting inside a spinner's sweep would get stuck under it; keep it live so the plank bats it away.
  function insideSpinnerSweep(L, b) {
    for (const s of L.spinners) {
      const R = s.half + s.thick + BALL_R - 1.5;
      const dx = b.x - s.x, dy = b.y - s.y;
      if (dx * dx + dy * dy < R * R) return true;
    }
    return false;
  }

  window.Physics = { BALL_R, WALL_R, HOLE_R, MAX_SPEED, STEP, step, spinnerEnds };
})();
