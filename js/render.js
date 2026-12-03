// Drawing. The static layer (grass, fairway, sand, scenery, walls) is drawn once per hole;
// moving things are drawn every frame on top.
(function () {
  const { W, H, CELL, COLS, ROWS, OX, OY } = Level;
  const P = Physics;

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }

  function fairwayPath(L) {
    const p = new Path2D();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (L.grid[r][c]) p.rect(OX + c * CELL, OY + r * CELL, CELL, CELL);
    }
    return p;
  }

  function strokeWalls(ctx, L, color, width, dx, dy) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const w of L.walls) { ctx.moveTo(w.x1 + dx, w.y1 + dy); ctx.lineTo(w.x2 + dx, w.y2 + dy); }
    ctx.stroke();
  }

  function drawSand(ctx, s) {
    ctx.fillStyle = '#d9b862';
    for (const b of s.blobs) { circle(ctx, b.x, b.y, b.r + 2); ctx.fill(); }
    ctx.fillStyle = '#f3d98f';
    for (const b of s.blobs) { circle(ctx, b.x, b.y, b.r); ctx.fill(); }
    ctx.fillStyle = 'rgba(160,120,50,0.35)';
    for (const d of s.dots) { circle(ctx, d.x, d.y, 1.3); ctx.fill(); }
  }

  function drawDeco(ctx, d) {
    const s = d.s;
    if (d.kind === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath(); ctx.ellipse(d.x + 6 * s, d.y + 8 * s, 20 * s, 12 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f7d32'; circle(ctx, d.x, d.y, 19 * s); ctx.fill();
      ctx.fillStyle = '#3d9a3f'; circle(ctx, d.x - 4 * s, d.y - 4 * s, 14 * s); ctx.fill();
      ctx.fillStyle = '#56b956'; circle(ctx, d.x - 7 * s, d.y - 7 * s, 7 * s); ctx.fill();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = d.color;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        circle(ctx, d.x + Math.cos(a) * 3 * s, d.y + Math.sin(a) * 3 * s, 2.2 * s); ctx.fill();
      }
      ctx.fillStyle = '#ffe066'; circle(ctx, d.x, d.y, 1.8 * s); ctx.fill();
    } else if (d.kind === 'tuft') {
      ctx.strokeStyle = '#3f8f33'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(d.x - 3 * s, d.y); ctx.lineTo(d.x - 5 * s, d.y - 6 * s);
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y - 8 * s);
      ctx.moveTo(d.x + 3 * s, d.y); ctx.lineTo(d.x + 5 * s, d.y - 6 * s);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      ctx.beginPath(); ctx.ellipse(d.x + 2, d.y + 3, 7 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9aa0a6';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 7 * s, 5 * s, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c2c7cc';
      ctx.beginPath(); ctx.ellipse(d.x - 2 * s, d.y - 1.5 * s, 3 * s, 2 * s, 0.3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawStatic(ctx, L) {
    ctx.fillStyle = '#57a845';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#51a040';
    for (let y = 0; y < H; y += 40) for (let x = ((y / 40) % 2) * 40; x < W; x += 80) ctx.fillRect(x, y, 40, 40);

    const fp = fairwayPath(L);
    ctx.save(); ctx.translate(0, 7); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fill(fp); ctx.restore();

    ctx.save();
    ctx.clip(fp);
    ctx.fillStyle = L.theme.fair;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = L.theme.stripe;
    for (let i = -H; i < W; i += 36) {
      ctx.beginPath();
      ctx.moveTo(i, 0); ctx.lineTo(i + 18, 0); ctx.lineTo(i + 18 + H, H); ctx.lineTo(i + H, H);
      ctx.closePath(); ctx.fill();
    }
    for (const s of L.sand) drawSand(ctx, s);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, L.tee.x - 17, L.tee.y - 17, 34, 34, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();

    for (const d of L.deco) drawDeco(ctx, d);

    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    strokeWalls(ctx, L, 'rgba(0,0,0,0.25)', P.WALL_R * 2, 3, 5);
    strokeWalls(ctx, L, '#7d4a28', P.WALL_R * 2 + 2, 0, 0);
    strokeWalls(ctx, L, '#c88a52', P.WALL_R * 2 - 3, 0, -1);
    strokeWalls(ctx, L, 'rgba(255,255,255,0.3)', 2, 0, -2.5);
  }

  function drawWater(ctx, w, t) {
    ctx.fillStyle = '#8d9699'; circle(ctx, w.x, w.y, w.r + 4); ctx.fill();
    ctx.fillStyle = '#b5bcbf'; circle(ctx, w.x - 1, w.y - 1, w.r + 2); ctx.fill();
    const g = ctx.createRadialGradient(w.x - 6, w.y - 6, 2, w.x, w.y, w.r);
    g.addColorStop(0, '#6cc4ff'); g.addColorStop(1, '#2f86d1');
    ctx.fillStyle = g; circle(ctx, w.x, w.y, w.r); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) {
      const rr = ((t * 9 + k * (w.r / 2)) % (w.r - 3));
      ctx.globalAlpha = 1 - rr / w.r;
      circle(ctx, w.x + 3, w.y + 2, rr); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (w.lily !== null) {
      const a = w.lily + Math.sin(t * 0.6) * 0.15;
      const lx = w.x + Math.cos(a) * w.r * 0.45, ly = w.y + Math.sin(a) * w.r * 0.45;
      ctx.fillStyle = '#3fae49';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, 6, a + 0.4, a + Math.PI * 2 - 0.4); ctx.closePath(); ctx.fill();
    }
  }

  function drawBoost(ctx, p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.dy, p.dx));
    roundRect(ctx, -p.hw, -p.hh, p.hw * 2, p.hh * 2, 6);
    ctx.fillStyle = 'rgba(255, 196, 0, 0.85)'; ctx.fill();
    ctx.strokeStyle = '#e67e22'; ctx.lineWidth = 2; ctx.stroke();
    ctx.clip();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const off = (t * 40) % 14;
    for (let x = -p.hw - 14 + off; x < p.hw + 10; x += 14) {
      ctx.beginPath(); ctx.moveTo(x - 4, -7); ctx.lineTo(x + 3, 0); ctx.lineTo(x - 4, 7); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBumper(ctx, b, t) {
    const pop = t - b.hitT < 0.15 ? 1.18 : 1;
    const r = b.r * pop;
    ctx.fillStyle = 'rgba(0,0,0,0.22)'; circle(ctx, b.x + 3, b.y + 4, r); ctx.fill();
    ctx.fillStyle = '#e8414c'; circle(ctx, b.x, b.y, r); ctx.fill();
    ctx.fillStyle = '#fff'; circle(ctx, b.x, b.y, r * 0.62); ctx.fill();
    ctx.fillStyle = '#e8414c'; circle(ctx, b.x, b.y, r * 0.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; circle(ctx, b.x - r * 0.4, b.y - r * 0.45, r * 0.22); ctx.fill();
  }

  function drawSpinner(ctx, s, t) {
    const a = s.a0 + s.w * t;
    const len = (s.half + s.thick) * 2;
    ctx.save();
    ctx.translate(s.x + 3, s.y + 4); ctx.rotate(a);
    roundRect(ctx, -len / 2, -s.thick, len, s.thick * 2, s.thick);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(a);
    roundRect(ctx, -len / 2, -s.thick, len, s.thick * 2, s.thick);
    ctx.fillStyle = '#6c5ce7'; ctx.fill();
    ctx.fillStyle = '#a29bfe';
    roundRect(ctx, -len / 2 + 2, -s.thick + 1.5, len - 4, s.thick * 0.8, s.thick * 0.4); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffeaa7'; circle(ctx, s.x, s.y, 4.5); ctx.fill();
    ctx.fillStyle = '#e17055'; circle(ctx, s.x, s.y, 2); ctx.fill();
  }

  function drawCup(ctx, h) {
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; circle(ctx, h.x, h.y, P.HOLE_R + 2); ctx.fill();
    ctx.fillStyle = '#16210f'; circle(ctx, h.x, h.y, P.HOLE_R); ctx.fill();
    ctx.fillStyle = '#2c3d22';
    ctx.beginPath(); ctx.arc(h.x, h.y, P.HOLE_R - 1, Math.PI * 0.1, Math.PI * 0.9); ctx.fill();
  }

  function drawFlag(ctx, h, t, color, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + 16, h.y - 8); ctx.stroke();
    ctx.strokeStyle = '#f5f5f5'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x, h.y - 46); ctx.stroke();
    const wave = Math.sin(t * 4) * 3;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(h.x + 1, h.y - 46);
    ctx.quadraticCurveTo(h.x + 12, h.y - 44 + wave, h.x + 24, h.y - 40 + wave * 0.5);
    ctx.quadraticCurveTo(h.x + 12, h.y - 36 + wave, h.x + 1, h.y - 33);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBall(ctx, b) {
    if (b.scale <= 0) return;
    const r = P.BALL_R * b.scale;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(b.x + 2.5, b.y + 3.5, r, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(b.x - r * 0.4, b.y - r * 0.4, r * 0.1, b.x, b.y, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#d6dde3');
    ctx.fillStyle = g; circle(ctx, b.x, b.y, r); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  }

  function powerColor(p) {
    const hue = 120 - p * 120; // green -> yellow -> red
    return `hsl(${hue}, 85%, 50%)`;
  }

  function drawAim(ctx, b, aim, preview) {
    if (!aim || aim.power < 0.04) return;
    const col = powerColor(aim.power);
    if (preview) {
      for (let i = 0; i < preview.length; i += 2) {
        const f = 1 - i / preview.length;
        ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.7 * f})`;
        circle(ctx, preview[i], preview[i + 1], 2.2); ctx.fill();
      }
    }
    const len = 26 + aim.power * 80;
    const ex = b.x + aim.dx * len, ey = b.y + aim.dy * len;
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(b.x + 1, b.y + 3); ctx.lineTo(ex + 1, ey + 3); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
    const a = Math.atan2(aim.dy, aim.dx);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(a) * 10, ey + Math.sin(a) * 10);
    ctx.lineTo(ex + Math.cos(a + 2.4) * 10, ey + Math.sin(a + 2.4) * 10);
    ctx.lineTo(ex + Math.cos(a - 2.4) * 10, ey + Math.sin(a - 2.4) * 10);
    ctx.closePath(); ctx.fill();
    // Power ring around the ball
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4;
    circle(ctx, b.x, b.y, 16); ctx.stroke();
    ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(b.x, b.y, 16, -Math.PI / 2, -Math.PI / 2 + aim.power * Math.PI * 2); ctx.stroke();
  }

  function drawParticles(ctx, parts) {
    for (const p of parts) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      if (p.kind === 'confetti') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        circle(ctx, p.x, p.y, p.size); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawDynamic(ctx, L, t, G, preview) {
    for (const w of L.water) drawWater(ctx, w, t);
    for (const p of L.boosts) drawBoost(ctx, p, t);
    drawCup(ctx, L.hole);
    for (const b of L.bumpers) drawBumper(ctx, b, t);
    if (G.state === 'aim') drawAim(ctx, G.ball, G.aim, preview);
    drawBall(ctx, G.ball);
    for (const s of L.spinners) drawSpinner(ctx, s, t);
    const near = Math.hypot(G.ball.x - L.hole.x, G.ball.y - L.hole.y) < 60;
    drawFlag(ctx, L.hole, t, L.theme.flag, near ? 0.35 : 1);
    drawParticles(ctx, G.particles);
  }

  window.Render = { drawStatic, drawDynamic };
})();
