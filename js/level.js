// Random hole generator.
// A hole is a winding corridor of grid cells (a self-avoiding random walk)
// from tee to cup, with a few side pockets, then sprinkled with obstacles.
// Difficulty ramps up from hole 1 to hole 9.
(function () {
  const W = 960, H = 640;
  const CELL = 72, COLS = 12, ROWS = 8;
  const OX = (W - COLS * CELL) / 2, OY = (H - ROWS * CELL) / 2;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const HOLES_PER_ROUND = 9;

  const THEMES = [
    { fair: '#7fd35a', stripe: '#76c94f', flag: '#ff4757' },
    { fair: '#86d65e', stripe: '#7bcb53', flag: '#ffa502' },
    { fair: '#78cf63', stripe: '#6ec458', flag: '#a55eea' },
    { fair: '#8bd85a', stripe: '#80cd4f', flag: '#1e90ff' },
  ];

  const inBounds = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS;
  const key = (c, r) => r * COLS + c;
  const center = (c, r) => ({ x: OX + c * CELL + CELL / 2, y: OY + r * CELL + CELL / 2 });

  function tryPath(rng, L) {
    const start = [rng.int(0, COLS - 1), rng.int(0, ROWS - 1)];
    const inPath = new Set([key(start[0], start[1])]);
    const path = [start];
    let budget = 4000;

    // A new cell may only touch the cell we came from, so corridors never merge.
    function ok(c, r, fromC, fromR) {
      if (!inBounds(c, r) || inPath.has(key(c, r))) return false;
      for (const [dx, dy] of DIRS) {
        const nc = c + dx, nr = r + dy;
        if (!inBounds(nc, nr) || (nc === fromC && nr === fromR)) continue;
        if (inPath.has(key(nc, nr))) return false;
      }
      return true;
    }

    function dfs() {
      if (path.length >= L) return true;
      if (--budget < 0) return false;
      const [c, r] = path[path.length - 1];
      const dirs = rng.shuffle(DIRS.slice());
      if (path.length >= 2 && rng.chance(0.45)) {
        // Sometimes prefer going straight, for nice long fairways.
        const [pc, pr] = path[path.length - 2];
        const sx = c - pc, sy = r - pr;
        dirs.sort((a, b) => (b[0] === sx && b[1] === sy) - (a[0] === sx && a[1] === sy));
      }
      for (const [dx, dy] of dirs) {
        const nc = c + dx, nr = r + dy;
        if (!ok(nc, nr, c, r)) continue;
        inPath.add(key(nc, nr));
        path.push([nc, nr]);
        if (dfs()) return true;
        path.pop();
        inPath.delete(key(nc, nr));
      }
      return false;
    }

    if (!dfs()) return null;
    const [ec, er] = path[path.length - 1];
    if (Math.abs(ec - start[0]) + Math.abs(er - start[1]) < Math.min(L - 1, 3)) return null;
    return path;
  }

  function buildWalls(grid) {
    const isF = (c, r) => inBounds(c, r) && grid[r][c] > 0;
    const h = new Map(), v = new Map();
    const add = (m, k, s) => { if (!m.has(k)) m.set(k, []); m.get(k).push(s); };
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (!grid[r][c]) continue;
        const x = OX + c * CELL, y = OY + r * CELL;
        if (!isF(c, r - 1)) add(h, y, x);
        if (!isF(c, r + 1)) add(h, y + CELL, x);
        if (!isF(c - 1, r)) add(v, x, y);
        if (!isF(c + 1, r)) add(v, x + CELL, y);
      }
    }
    const walls = [];
    const merge = (m, horizontal) => {
      for (const [k, starts] of m) {
        starts.sort((a, b) => a - b);
        let s = starts[0], e = s + CELL;
        const flush = () => walls.push(horizontal
          ? { x1: s, y1: k, x2: e, y2: k }
          : { x1: k, y1: s, x2: k, y2: e });
        for (let i = 1; i < starts.length; i++) {
          if (starts[i] === e) e += CELL;
          else { flush(); s = starts[i]; e = s + CELL; }
        }
        flush();
      }
    };
    merge(h, true);
    merge(v, false);
    return walls;
  }

  function isFairway(L, x, y) {
    const c = Math.floor((x - OX) / CELL), r = Math.floor((y - OY) / CELL);
    return inBounds(c, r) && L.grid[r][c] > 0;
  }

  function generate(courseSeed, holeIndex) {
    const rng = new RNG(hashString(courseSeed + ':' + holeIndex));
    const t = holeIndex / (HOLES_PER_ROUND - 1); // 0 on hole 1 .. 1 on hole 9
    const L = Math.max(3, Math.round(4 + t * 9) + rng.int(-1, 1));

    let path = null;
    for (let i = 0; i < 300 && !path; i++) path = tryPath(rng, L);
    if (!path) { path = []; for (let c = 2; c < Math.min(COLS, 2 + L); c++) path.push([c, 3]); }

    const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
    for (const [c, r] of path) grid[r][c] = 1;

    // Side pockets: open areas off the main corridor.
    const extras = [];
    const nExtra = rng.int(0, 2 + Math.round(t * 4));
    for (let i = 0; i < nExtra * 4 && extras.length < nExtra; i++) {
      const [c, r] = path[rng.int(1, path.length - 1)];
      const [dx, dy] = rng.pick(DIRS);
      const nc = c + dx, nr = r + dy;
      if (inBounds(nc, nr) && grid[nr][nc] === 0) { grid[nr][nc] = 2; extras.push([nc, nr]); }
    }

    const walls = buildWalls(grid);
    const tee = center(path[0][0], path[0][1]);
    const hc = center(path[path.length - 1][0], path[path.length - 1][1]);
    const hole = { x: hc.x + rng.float(-12, 12), y: hc.y + rng.float(-12, 12) };

    // Middle-of-path cells get at most one obstacle each.
    const free = [];
    for (let i = 1; i < path.length - 1; i++) free.push(i);
    rng.shuffle(free);
    const takeWhere = (pred) => {
      const k = free.findIndex(pred);
      return k < 0 ? null : free.splice(k, 1)[0];
    };

    const spinners = [], boosts = [], bumpers = [], sand = [], water = [];

    const nSpin = t > 0.3 ? rng.int(0, t > 0.65 ? 2 : 1) : 0;
    for (let i = 0; i < nSpin; i++) {
      const idx = takeWhere((j) => j >= 2 && j <= path.length - 3);
      if (idx === null) break;
      const p = center(path[idx][0], path[idx][1]);
      spinners.push({ x: p.x, y: p.y, half: 27, thick: 5, a0: rng.float(0, Math.PI), w: rng.pick([-1, 1]) * rng.float(1.1, 1.9) });
    }

    if (rng.chance(0.35 + t * 0.3)) {
      const straight = (j) => {
        const [ac, ar] = path[j - 1], [bc, br] = path[j], [cc, cr] = path[j + 1];
        return bc - ac === cc - bc && br - ar === cr - br;
      };
      const idx = takeWhere(straight);
      if (idx !== null) {
        const p = center(path[idx][0], path[idx][1]);
        const dx = path[idx + 1][0] - path[idx][0], dy = path[idx + 1][1] - path[idx][1];
        boosts.push({ x: p.x, y: p.y, dx, dy, hw: 20, hh: 14 });
      }
    }

    const nBump = rng.int(0, 1 + Math.round(t * 3));
    for (let i = 0; i < nBump; i++) {
      const idx = takeWhere(() => true);
      if (idx === null) break;
      const p = center(path[idx][0], path[idx][1]);
      bumpers.push({ x: p.x + rng.float(-6, 6), y: p.y + rng.float(-6, 6), r: rng.float(11, 14), hitT: -1 });
    }

    const nSand = rng.int(0, 1 + Math.round(t * 2));
    for (let i = 0; i < nSand; i++) {
      const idx = takeWhere(() => true);
      if (idx === null) break;
      const p = center(path[idx][0], path[idx][1]);
      const blobs = [];
      const n = rng.int(3, 5);
      for (let k = 0; k < n; k++) blobs.push({ x: p.x + rng.float(-14, 14), y: p.y + rng.float(-14, 14), r: rng.float(14, 22) });
      const dots = [];
      for (let k = 0; k < 18; k++) {
        const b = rng.pick(blobs), a = rng.float(0, Math.PI * 2), d = rng.float(0, b.r - 3);
        dots.push({ x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d });
      }
      sand.push({ blobs, dots });
    }

    for (const [c, r] of extras) {
      const p = center(c, r);
      if (rng.chance(0.25 + t * 0.45)) water.push({ x: p.x, y: p.y, r: rng.float(21, 27), lily: rng.chance(0.5) ? rng.float(0, Math.PI * 2) : null });
      else if (rng.chance(0.35)) bumpers.push({ x: p.x, y: p.y, r: rng.float(11, 14), hitT: -1 });
    }

    let turns = 0;
    for (let i = 1; i < path.length - 1; i++) {
      const [ac, ar] = path[i - 1], [bc, br] = path[i], [cc, cr] = path[i + 1];
      if (bc - ac !== cc - bc || br - ar !== cr - br) turns++;
    }
    let par = 2 + Math.floor(path.length / 5) + (turns >= 4 ? 1 : 0) + (spinners.length + water.length >= 3 ? 1 : 0);
    par = Math.max(2, Math.min(5, par));

    const level = {
      holeIndex, grid, path, extras, walls, tee, hole,
      spinners, boosts, bumpers, sand, water, par,
      theme: THEMES[holeIndex % THEMES.length],
      deco: [],
    };

    // Scenery off the course: trees, flowers and tufts of grass.
    const drng = new RNG(hashString(courseSeed + ':deco:' + holeIndex));
    const clear = (x, y, pad) => {
      for (const [dx, dy] of [[-pad, -pad], [pad, -pad], [-pad, pad], [pad, pad], [0, 0]]) {
        if (isFairway(level, x + dx, y + dy)) return false;
      }
      return true;
    };
    for (let i = 0; i < 90; i++) {
      const x = drng.float(0, W), y = drng.float(0, H);
      const roll = drng.next();
      const kind = roll < 0.28 ? 'tree' : roll < 0.62 ? 'flower' : roll < 0.9 ? 'tuft' : 'rock';
      const pad = kind === 'tree' ? 30 : 12;
      if (!clear(x, y, pad)) continue;
      level.deco.push({
        kind, x, y, s: drng.float(0.75, 1.3),
        color: drng.pick(['#ff6b81', '#ffd32a', '#ffffff', '#70a1ff', '#ff9f43', '#e056fd']),
      });
    }
    level.deco.sort((a, b) => a.y - b.y);
    return level;
  }

  window.Level = { W, H, CELL, COLS, ROWS, OX, OY, HOLES_PER_ROUND, generate, isFairway };
})();
