// Ball physics engine.
//
// Rules that keep it stable (no ball "explosions", no jams, no tunnelling):
//  1. Fixed time step with many substeps: a ball never moves more than a
//     fraction of its radius per substep (speed is capped).
//  2. Overlaps are fixed by moving positions only, never by adding speed,
//     and each push is capped. A crowded pile can not throw balls out.
//  3. Machine parts are kinematic (infinite mass). They always win.
//     A ball they press into a wall, another part or a packed pile is
//     CRUSHED (removed) instead of being squeezed through geometry.
//  4. A ball touching a wall or a part is "pinned" for the next ball pass:
//     its neighbours take the whole correction, so piles move away from
//     rams and walls instead of sinking into them.
//  5. Walls get the last word every substep; a ball that still ends up
//     outside the arena is put back inside. Balls can not escape.
//  6. New balls are only placed in free space. When no free space is left
//     the arena is full and the sim bursts it.

const TAU = Math.PI * 2;

export class Body {
  constructor(opts = {}) {
    this.x = 0; this.y = 0; this.a = 0;
    this.px = 0; this.py = 0; this.pa = 0;
    this.shapes = [];
    this.crush = opts.crush !== undefined ? opts.crush : true; // can crush balls
    this.cut = !!opts.cut; // any touch splits the ball (blades)
    this.pinch = !!opts.pinch; // blade-like: a ball touching it and an opposing surface is crushed at once
    this.restitution = opts.restitution !== undefined ? opts.restitution : 0.5;
    this.active = true;
    this.tag = opts.tag || '';
    this.user = opts.user || {};
  }
  setPose(x, y, a = 0) { this.x = x; this.y = y; this.a = a; }
  commitPrev() { this.px = this.x; this.py = this.y; this.pa = this.a; }
  snap() { this.commitPrev(); this.updateShapes(); }
  addBox(x, y, hw, hh, a = 0, rr = 0) {
    this.shapes.push({ type: 0, x, y, a, hw, hh, rr: Math.min(rr, hw, hh), bound: Math.hypot(hw, hh), wx: 0, wy: 0, wc: 1, ws: 0 });
    return this;
  }
  addCap(ax, ay, bx, by, r) {
    const cx = (ax + bx) / 2, cy = (ay + by) / 2;
    const a = Math.atan2(by - ay, bx - ax);
    const hl = Math.hypot(bx - ax, by - ay) / 2;
    this.shapes.push({ type: 1, x: cx, y: cy, a, hl, r, bound: hl + r, wx: 0, wy: 0, wc: 1, ws: 0 });
    return this;
  }
  addCircle(x, y, r) {
    this.shapes.push({ type: 2, x, y, a: 0, r, bound: r, wx: 0, wy: 0, wc: 1, ws: 0 });
    return this;
  }
  updateShapes() {
    const c = Math.cos(this.a), s = Math.sin(this.a);
    for (const sh of this.shapes) {
      sh.wx = this.x + c * sh.x - s * sh.y;
      sh.wy = this.y + s * sh.x + c * sh.y;
      const wa = this.a + sh.a;
      sh.wc = Math.cos(wa); sh.ws = Math.sin(wa);
    }
  }
}

// Signed distance from point (px,py) to a shape (world space). Writes the
// outward normal into out[0], out[1] and returns the distance.
function shapeSdf(sh, px, py, out) {
  const dx = px - sh.wx, dy = py - sh.wy;
  // rotate into shape frame
  const lx = sh.wc * dx + sh.ws * dy;
  const ly = -sh.ws * dx + sh.wc * dy;
  let nx, ny, d;
  if (sh.type === 0) {
    const hw = sh.hw - sh.rr, hh = sh.hh - sh.rr;
    const ax = Math.abs(lx), ay = Math.abs(ly);
    const qx = ax - hw, qy = ay - hh;
    if (qx > 0 || qy > 0) {
      const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0;
      const l = Math.hypot(ox, oy) || 1e-9;
      nx = (lx < 0 ? -ox : ox) / l; ny = (ly < 0 ? -oy : oy) / l;
      d = l - sh.rr;
    } else if (qx > qy) {
      nx = lx < 0 ? -1 : 1; ny = 0; d = qx - sh.rr;
    } else {
      nx = 0; ny = ly < 0 ? -1 : 1; d = qy - sh.rr;
    }
  } else if (sh.type === 1) {
    let cx = lx;
    if (cx > sh.hl) cx = sh.hl; else if (cx < -sh.hl) cx = -sh.hl;
    const ex = lx - cx, ey = ly;
    const l = Math.hypot(ex, ey);
    if (l < 1e-9) { nx = 0; ny = 1; d = -sh.r; }
    else { nx = ex / l; ny = ey / l; d = l - sh.r; }
  } else {
    const l = Math.hypot(lx, ly);
    if (l < 1e-9) { nx = 0; ny = -1; d = -sh.r; }
    else { nx = lx / l; ny = ly / l; d = l - sh.r; }
  }
  // back to world
  out[0] = sh.wc * nx - sh.ws * ny;
  out[1] = sh.ws * nx + sh.wc * ny;
  return d;
}

export function pointInPoly(pts, x, y) {
  let inside = false;
  const n = pts.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i * 2], yi = pts[i * 2 + 1], xj = pts[j * 2], yj = pts[j * 2 + 1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function polyArea(pts) {
  let a = 0;
  const n = pts.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) a += pts[j * 2] * pts[i * 2 + 1] - pts[i * 2] * pts[j * 2 + 1];
  return Math.abs(a) / 2;
}

const MAXC = 8; // contacts kept per ball per substep

export class World {
  constructor(opts = {}) {
    const cap = (this.cap = opts.cap || 6000);
    this.x = new Float64Array(cap); this.y = new Float64Array(cap);
    this.vx = new Float64Array(cap); this.vy = new Float64Array(cap);
    this.r = new Float64Array(cap);
    this.hue = new Float32Array(cap);
    this.kind = new Int32Array(cap);
    this.cool = new Float32Array(cap);
    this.press = new Float32Array(cap);
    this.bd = new Float32Array(cap);
    this.pinned = new Uint8Array(cap);
    this.dead = new Uint8Array(cap);
    this.hit = new Float32Array(cap); // time since last wall hit (for glow)
    this.n = 0;

    this.W = opts.W || 1080; this.H = opts.H || 1920;
    this.gravity = 0;
    this.restitution = 0.9; // ball-ball
    this.wallRestitution = 0.9;
    this.wallFriction = 0.02;
    this.maxSpeed = 2600;
    this.minSpeed = 0; // keeps balls moving in zero-g arenas
    this.drag = 0;
    this.substeps = 8;
    this.crushTol = 0.38; // squeeze (fraction of r) that crushes a ball between two surfaces
    this.pressLimit = 2.2; // accumulated pile pressure that crushes a ball at a moving part
    this.packLimit = 0.55; // total overlap with neighbours (fraction of r) that crushes a packed ball
    this.iterations = 2;
    this.contained = true;
    this.arena = null;
    this.bodies = [];
    this.events = [];
    this.wallHits = 0;

    // grid
    this.cell = 40; this.cols = 1; this.rows = 1;
    this.head = new Int32Array(1); this.next = new Int32Array(cap);
    this._n = [0, 0];
    this._cn = new Float64Array(MAXC * 2); this._cd = new Float64Array(MAXC);
    this._cvx = new Float64Array(MAXC); this._cvy = new Float64Array(MAXC);
    this._cb = new Int32Array(MAXC); // body index or -1 wall
  }

  clear() { this.n = 0; this.events.length = 0; }

  // ---- arena ----
  setCircleArena(cx, cy, R) {
    this.arena = { type: 'circle', cx, cy, R, area: Math.PI * R * R, minX: cx - R, maxX: cx + R, minY: cy - R, maxY: cy + R };
  }
  setPolyArena(pts) {
    // make CCW in screen coords is irrelevant: walls are two-sided + containment
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, cx = 0, cy = 0;
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) {
      const x = pts[i * 2], y = pts[i * 2 + 1];
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      cx += x; cy += y;
    }
    const edges = [];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ax = pts[i * 2], ay = pts[i * 2 + 1], bx = pts[j * 2], by = pts[j * 2 + 1];
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
      edges.push({ ax, ay, bx, by, dx: dx / len, dy: dy / len, len });
    }
    this.arena = { type: 'poly', pts, edges, area: polyArea(pts), cx: cx / n, cy: cy / n, minX, maxX, minY, maxY };
  }

  // ---- balls ----
  add(x, y, vx, vy, r, hue = 0, kind = 0, cool = 0) {
    if (this.n >= this.cap) return -1;
    const i = this.n++;
    this.x[i] = x; this.y[i] = y; this.vx[i] = vx; this.vy[i] = vy; this.r[i] = r;
    this.hue[i] = hue; this.kind[i] = kind; this.cool[i] = cool; this.press[i] = 0;
    this.pinned[i] = 0; this.dead[i] = 0; this.hit[i] = 9;
    return i;
  }
  remove(i) {
    const l = --this.n;
    if (i !== l) {
      this.x[i] = this.x[l]; this.y[i] = this.y[l]; this.vx[i] = this.vx[l]; this.vy[i] = this.vy[l];
      this.r[i] = this.r[l]; this.hue[i] = this.hue[l]; this.kind[i] = this.kind[l]; this.cool[i] = this.cool[l];
      this.press[i] = this.press[l]; this.pinned[i] = this.pinned[l]; this.dead[i] = this.dead[l]; this.hit[i] = this.hit[l];
    }
  }

  ballArea() {
    let a = 0;
    for (let i = 0; i < this.n; i++) a += this.r[i] * this.r[i];
    return a * Math.PI;
  }
  fillRatio() { return this.arena ? this.ballArea() / this.arena.area : 0; }

  // ---- step ----
  step(dt, poseFn, t0 = 0) {
    const S = this.substeps, h = dt / S;
    for (let s = 0; s < S; s++) {
      for (const b of this.bodies) b.commitPrev();
      if (poseFn) poseFn(t0 + (s + 1) * h);
      for (const b of this.bodies) b.updateShapes();
      this.integrate(h);
      this.buildGrid();
      for (let it = 0; it < this.iterations; it++) this.solveBalls();
      this.solveSurfaces(h);
      this.removeDead();
    }
  }

  integrate(h) {
    const g = this.gravity, max = this.maxSpeed, max2 = max * max, min = this.minSpeed;
    const damp = this.drag > 0 ? Math.max(0, 1 - this.drag * h) : 1;
    for (let i = 0; i < this.n; i++) {
      let vx = this.vx[i] * damp, vy = this.vy[i] * damp + g * h;
      const s2 = vx * vx + vy * vy;
      if (s2 > max2) { const k = max / Math.sqrt(s2); vx *= k; vy *= k; }
      else if (min > 0 && s2 < min * min) {
        const s = Math.sqrt(s2);
        if (s > 1) { const k = Math.min(min / s, 1 + 2 * h); vx *= k; vy *= k; }
      }
      this.vx[i] = vx; this.vy[i] = vy;
      this.x[i] += vx * h; this.y[i] += vy * h;
      if (this.cool[i] > 0) this.cool[i] -= h;
      this.hit[i] += h;
      this.press[i] *= 0.88;
    }
  }

  buildGrid() {
    let maxR = 4;
    for (let i = 0; i < this.n; i++) if (this.r[i] > maxR) maxR = this.r[i];
    const cell = (this.cell = Math.max(8, maxR * 2));
    const cols = (this.cols = Math.ceil(this.W / cell) + 2);
    const rows = (this.rows = Math.ceil(this.H / cell) + 2);
    if (this.head.length < cols * rows) this.head = new Int32Array(cols * rows);
    this.head.fill(-1, 0, cols * rows);
    for (let i = 0; i < this.n; i++) {
      const c = this.cellOf(this.x[i], this.y[i]);
      this.next[i] = this.head[c];
      this.head[c] = i;
    }
  }
  cellOf(x, y) {
    let cx = Math.floor(x / this.cell) + 1, cy = Math.floor(y / this.cell) + 1;
    if (cx < 0) cx = 0; else if (cx >= this.cols) cx = this.cols - 1;
    if (cy < 0) cy = 0; else if (cy >= this.rows) cy = this.rows - 1;
    return cy * this.cols + cx;
  }

  solveBalls() {
    const { x, y, vx, vy, r, bd, pinned, head, next, cols, rows, cell } = this;
    const e = this.restitution;
    for (let i = 0; i < this.n; i++) bd[i] = 0;
    for (let i = 0; i < this.n; i++) {
      let cx = Math.floor(x[i] / cell) + 1, cy = Math.floor(y[i] / cell) + 1;
      if (cx < 0) cx = 0; else if (cx >= cols) cx = cols - 1;
      if (cy < 0) cy = 0; else if (cy >= rows) cy = rows - 1;
      for (let oy = -1; oy <= 1; oy++) {
        const gy = cy + oy;
        if (gy < 0 || gy >= rows) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const gx = cx + ox;
          if (gx < 0 || gx >= cols) continue;
          for (let j = head[gy * cols + gx]; j !== -1; j = next[j]) {
            if (j <= i) continue;
            const dx = x[j] - x[i], dy = y[j] - y[i];
            const rs = r[i] + r[j];
            const d2 = dx * dx + dy * dy;
            if (d2 >= rs * rs) continue;
            let d = Math.sqrt(d2), nx, ny;
            if (d < 1e-6) { nx = Math.cos(i * 2.4); ny = Math.sin(i * 2.4); d = 0; }
            else { nx = dx / d; ny = dy / d; }
            const over = rs - d;
            bd[i] += over; bd[j] += over;
            // inverse masses (mass ~ area); pinned balls do not give way
            let wi = 1 / (r[i] * r[i]), wj = 1 / (r[j] * r[j]);
            if (pinned[i] && !pinned[j]) wi = 0;
            else if (pinned[j] && !pinned[i]) wj = 0;
            const wsum = wi + wj;
            let corr = over * 0.8;
            const cap = 0.45 * Math.min(r[i], r[j]);
            if (corr > cap) corr = cap;
            x[i] -= nx * corr * wi / wsum; y[i] -= ny * corr * wi / wsum;
            x[j] += nx * corr * wj / wsum; y[j] += ny * corr * wj / wsum;
            const rel = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
            if (rel < 0) {
              const imp = (-(1 + e) * rel) / wsum;
              vx[i] -= imp * wi * nx; vy[i] -= imp * wi * ny;
              vx[j] += imp * wj * nx; vy[j] += imp * wj * ny;
            }
          }
        }
      }
    }
  }

  solveSurfaces(h) {
    const { x, y, vx, vy, r } = this;
    const A = this.arena, bodies = this.bodies;
    const N = this._n, cn = this._cn, cd = this._cd, cvx = this._cvx, cvy = this._cvy, cb = this._cb;
    const ew = this.wallRestitution, fw = this.wallFriction;
    for (let i = 0; i < this.n; i++) {
      if (this.dead[i]) continue;
      const ri = r[i];
      let px = x[i], py = y[i];
      let nc = 0;
      // --- arena walls (inward normals) ---
      if (A && this.contained) {
        if (A.type === 'circle') {
          const dx = px - A.cx, dy = py - A.cy, d = Math.hypot(dx, dy);
          const lim = A.R - ri;
          if (d > lim && d > 1e-9) {
            cn[0] = -dx / d; cn[1] = -dy / d; cd[0] = d - lim; cvx[0] = 0; cvy[0] = 0; cb[0] = -1; nc = 1;
          }
        } else if (px > A.minX - ri && px < A.maxX + ri && py > A.minY - ri && py < A.maxY + ri) {
          for (const E of A.edges) {
            const qx = px - E.ax, qy = py - E.ay;
            let t = qx * E.dx + qy * E.dy;
            if (t < 0) t = 0; else if (t > E.len) t = E.len;
            const ex = qx - E.dx * t, ey = qy - E.dy * t;
            const d2 = ex * ex + ey * ey;
            if (d2 < ri * ri && nc < MAXC) {
              const d = Math.sqrt(d2);
              if (d < 1e-9) continue;
              cn[nc * 2] = ex / d; cn[nc * 2 + 1] = ey / d; cd[nc] = ri - d; cvx[nc] = 0; cvy[nc] = 0; cb[nc] = -1; nc++;
            }
          }
        }
      }
      // --- machine parts ---
      for (let bi = 0; bi < bodies.length; bi++) {
        const B = bodies[bi];
        if (!B.active) continue;
        for (const sh of B.shapes) {
          const ddx = px - sh.wx, ddy = py - sh.wy, lim = sh.bound + ri;
          if (ddx * ddx + ddy * ddy > lim * lim) continue;
          const d = shapeSdf(sh, px, py, N);
          if (d >= ri || nc >= MAXC) continue;
          cn[nc * 2] = N[0]; cn[nc * 2 + 1] = N[1]; cd[nc] = ri - d;
          // velocity of the part's material point under the ball centre
          const c = Math.cos(B.a), s = Math.sin(B.a);
          const lx = c * (px - B.x) + s * (py - B.y), ly = -s * (px - B.x) + c * (py - B.y);
          const pc = Math.cos(B.pa), ps = Math.sin(B.pa);
          const ox = B.px + pc * lx - ps * ly, oy = B.py + ps * lx + pc * ly;
          cvx[nc] = (px - ox) / h; cvy[nc] = (py - oy) / h;
          cb[nc] = bi; nc++;
        }
      }
      this.pinned[i] = nc > 0 ? 1 : 0;
      if (nc === 0) {
        if (bodies.length && this.bd[i] > this.packLimit * 1.3 * ri && this.cool[i] <= 0) {
          this.dead[i] = 1;
          this.events.push({ type: 'crush', x: px, y: py, r: ri, hue: this.hue[i], kind: this.kind[i], vx: vx[i], vy: vy[i] });
          continue;
        }
        this.containCheck(i); continue;
      }

      // --- crush rules ---
      let crushed = false, cut = false, movingDepth = 0, onPart = false;
      for (let a = 0; a < nc && !crushed; a++) {
        const ba = cb[a] >= 0 ? bodies[cb[a]] : null;
        if (ba && ba.cut) cut = true;
        if (ba && ba.crush) {
          onPart = true;
          if (cd[a] > 1.15 * ri) crushed = true; // ended up deep inside a part
          const vn = cvx[a] * cn[a * 2] + cvy[a] * cn[a * 2 + 1];
          if (vn > 15) movingDepth += cd[a];
        }
        for (let b = a + 1; b < nc && !crushed; b++) {
          const bb = cb[b] >= 0 ? bodies[cb[b]] : null;
          if (!((ba && ba.crush) || (bb && bb.crush))) continue;
          const dot = cn[a * 2] * cn[b * 2] + cn[a * 2 + 1] * cn[b * 2 + 1];
          if (dot < -0.35 && cd[a] + cd[b] > this.crushTol * ri) { crushed = true; break; }
          // the two surfaces close in on the ball: a machine can not be
          // stopped, so the ball is crushed (blades/hooks pinch at wider angles)
          const pinch = (ba && ba.pinch) || (bb && bb.pinch);
          // caught between two different blades/hooks: cut
          if (ba && bb && ba !== bb && ba.pinch && bb.pinch && dot < -0.2) { crushed = true; break; }
          const va = cvx[a] * cn[a * 2] + cvy[a] * cn[a * 2 + 1];
          const vb = cvx[b] * cn[b * 2] + cvy[b] * cn[b * 2 + 1];
          if (dot < (pinch ? -0.2 : -0.5) && va + vb > 12) crushed = true;
        }
      }
      // a ball packed so hard it overlaps its neighbours by more than packLimit
      if (!crushed && onPart && this.bd[i] > this.packLimit * ri) crushed = true;
      if (!crushed && movingDepth > 0) {
        this.press[i] += (movingDepth + 0.5 * this.bd[i]) / ri;
        if (this.press[i] > this.pressLimit) crushed = true;
      }
      if ((crushed || cut) && this.cool[i] <= 0) {
        this.dead[i] = 1;
        this.events.push({ type: cut && !crushed ? 'cut' : 'crush', x: px, y: py, r: ri, hue: this.hue[i], kind: this.kind[i], vx: vx[i], vy: vy[i] });
        continue;
      }

      // --- resolve: push out along each normal, bounce relative to surface ---
      let sx = 0, sy = 0;
      for (let a = 0; a < nc; a++) {
        const nx = cn[a * 2], ny = cn[a * 2 + 1];
        const dn = cd[a] - (sx * nx + sy * ny);
        if (dn > 0) { sx += nx * dn; sy += ny * dn; }
        const e = cb[a] >= 0 ? bodies[cb[a]].restitution : ew;
        const rvx = vx[i] - cvx[a], rvy = vy[i] - cvy[a];
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          let tx = rvx - vn * nx, ty = rvy - vn * ny;
          tx *= 1 - fw; ty *= 1 - fw;
          vx[i] = cvx[a] + tx - e * vn * nx;
          vy[i] = cvy[a] + ty - e * vn * ny;
          if (cb[a] < 0 && vn < -60) { this.hit[i] = 0; this.wallHits++; }
        }
      }
      // cap the push so a part moving through can not fling a ball
      const sl = Math.hypot(sx, sy), capP = 1.2 * ri;
      if (sl > capP) { sx *= capP / sl; sy *= capP / sl; }
      x[i] = px + sx; y[i] = py + sy;
      this.containCheck(i);
    }
  }

  // Walls always win: a ball outside the arena is put back inside.
  containCheck(i) {
    const A = this.arena;
    if (!A || !this.contained) return;
    const ri = this.r[i];
    if (A.type === 'circle') {
      const dx = this.x[i] - A.cx, dy = this.y[i] - A.cy, d = Math.hypot(dx, dy), lim = Math.max(1, A.R - ri);
      if (d > lim) {
        this.x[i] = A.cx + (dx / d) * lim; this.y[i] = A.cy + (dy / d) * lim;
        const vn = (this.vx[i] * dx + this.vy[i] * dy) / d;
        if (vn > 0) { this.vx[i] -= (1 + this.wallRestitution) * vn * dx / d; this.vy[i] -= (1 + this.wallRestitution) * vn * dy / d; }
      }
    } else if (!pointInPoly(A.pts, this.x[i], this.y[i])) {
      // project onto nearest edge, then step inside
      let best = 1e18, bx = 0, by = 0;
      for (const E of A.edges) {
        const qx = this.x[i] - E.ax, qy = this.y[i] - E.ay;
        let t = qx * E.dx + qy * E.dy;
        if (t < 0) t = 0; else if (t > E.len) t = E.len;
        const cx = E.ax + E.dx * t, cy = E.ay + E.dy * t;
        const d2 = (this.x[i] - cx) ** 2 + (this.y[i] - cy) ** 2;
        if (d2 < best) { best = d2; bx = cx; by = cy; }
      }
      let ix = A.cx - bx, iy = A.cy - by;
      const il = Math.hypot(ix, iy) || 1;
      ix /= il; iy /= il;
      this.x[i] = bx + ix * (ri + 1); this.y[i] = by + iy * (ri + 1);
      const vn = this.vx[i] * ix + this.vy[i] * iy;
      if (vn < 0) { this.vx[i] -= 2 * vn * ix; this.vy[i] -= 2 * vn * iy; }
    }
  }

  removeDead() {
    for (let i = this.n - 1; i >= 0; i--) if (this.dead[i]) this.remove(i);
  }

  // ---- free space queries ----
  insideArena(x, y, margin) {
    const A = this.arena;
    if (!A) return true;
    if (A.type === 'circle') return Math.hypot(x - A.cx, y - A.cy) < A.R - margin;
    if (!pointInPoly(A.pts, x, y)) return false;
    for (const E of A.edges) {
      const qx = x - E.ax, qy = y - E.ay;
      let t = qx * E.dx + qy * E.dy;
      if (t < 0) t = 0; else if (t > E.len) t = E.len;
      const ex = qx - E.dx * t, ey = qy - E.dy * t;
      if (ex * ex + ey * ey < margin * margin) return false;
    }
    return true;
  }
  partDistance(x, y) {
    let best = 1e9;
    for (const B of this.bodies) {
      if (!B.active) continue;
      for (const sh of B.shapes) {
        const d0 = Math.hypot(x - sh.wx, y - sh.wy) - sh.bound;
        if (d0 > best) continue;
        const d = shapeSdf(sh, x, y, this._n);
        if (d < best) best = d;
      }
    }
    return best;
  }
  ballFree(x, y, r, gap = 1) {
    const cell = this.cell, cols = this.cols, rows = this.rows;
    const reach = Math.ceil((r + cell) / cell);
    const cx = Math.floor(x / cell) + 1, cy = Math.floor(y / cell) + 1;
    for (let gy = cy - reach; gy <= cy + reach; gy++) {
      if (gy < 0 || gy >= rows) continue;
      for (let gx = cx - reach; gx <= cx + reach; gx++) {
        if (gx < 0 || gx >= cols) continue;
        for (let j = this.head[gy * cols + gx]; j !== -1; j = this.next[j]) {
          if (j >= this.n) continue;
          const rs = r + this.r[j] + gap;
          if ((this.x[j] - x) ** 2 + (this.y[j] - y) ** 2 < rs * rs) return false;
        }
      }
    }
    return true;
  }
  isFree(x, y, r, extra) {
    if (!this.insideArena(x, y, r + 2)) return false;
    if (this.partDistance(x, y) < r + 4) return false;
    if (!this.ballFree(x, y, r)) return false;
    if (extra) for (const p of extra) if ((p.x - x) ** 2 + (p.y - y) ** 2 < (p.r + r + 1) ** 2) return false;
    return true;
  }
  // Exhaustive lattice scan (random start): finds a hole if one exists.
  scanFree(r, extra, rnd) {
    const A = this.arena;
    if (!A) return null;
    const step = r * 0.8;
    const nx = Math.ceil((A.maxX - A.minX) / step), ny = Math.ceil((A.maxY - A.minY) / step);
    const total = nx * ny, start = Math.floor(rnd() * total), stride = 7919 % total || 1;
    let idx = start;
    for (let k = 0; k < total; k++) {
      idx = (idx + stride) % total;
      const px = A.minX + (idx % nx + 0.5) * step, py = A.minY + (Math.floor(idx / nx) + 0.5) * step;
      if (this.isFree(px, py, r, extra)) return { x: px, y: py, r };
    }
    return null;
  }

  // Find up to `count` free spots for balls of radius r, first near (x,y),
  // then anywhere in the arena. Returns the spots found.
  findSpots(x, y, r, count, rnd, tries = 40) {
    this.buildGrid();
    const out = [];
    const A = this.arena;
    for (let k = 0; k < count; k++) {
      let found = null;
      for (let t = 0; t < tries && !found; t++) {
        let px, py;
        if (t < tries / 2 && x !== null) {
          const ang = rnd() * TAU, dist = r * (1.5 + t * 0.35);
          px = x + Math.cos(ang) * dist; py = y + Math.sin(ang) * dist;
        } else if (A) {
          px = A.minX + rnd() * (A.maxX - A.minX); py = A.minY + rnd() * (A.maxY - A.minY);
        } else { px = rnd() * this.W; py = rnd() * this.H; }
        if (this.isFree(px, py, r, out)) found = { x: px, y: py, r };
      }
      if (!found) found = this.scanFree(r, out, rnd);
      if (!found) break;
      out.push(found);
    }
    return out;
  }
}
