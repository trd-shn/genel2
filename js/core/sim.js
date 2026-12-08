// CrusherSim: runs one engine-based module (machine + arena + balls),
// applies the ball rules, bursts the arena and draws everything.
//
// BALL RULES
//  - A ball the machine crushes is removed and comes back as `split` new
//    balls (2-4), placed only in free space (never on top of another ball,
//    a wall or a machine part).
//  - A newborn ball can not be crushed during its cooldown.
//  - When there is no free space left for the copies, the arena is full:
//    it BURSTS. It can also burst at a chosen ball count or time.
//  - Ring rule (wallSpawn): every wall hit adds one ball in the middle.
//  - Grow rule: every wall hit makes the ball bigger until it fills the ring.

import { World } from './engine.js';
import { applyArena } from './arenas.js';
import { MACHINES } from './machines.js';
import { makeRng, randomSeed } from './rng.js';
import { Effects } from './effects.js';
import { sound } from './audio.js';
import { PALETTES, drawBall, drawBackground, drawArenaFloor, drawArenaWall } from './draw.js';

const TAU = Math.PI * 2;
export const WORLD_W = 1080, WORLD_H = 1920;
const STEP = 1 / 60;

export class CrusherSim {
  constructor(config) {
    this.config = config;
    this.settings = { ...config.defaults };
    this.effects = new Effects();
    this.seed = randomSeed();
    this.paused = false;
    this.reset();
  }

  get cx() { return WORLD_W / 2; }
  get cy() { return this.config.cy || 1010; }
  get R() { return this.config.R || 430; }

  reset(newSeed) {
    if (newSeed) this.seed = newSeed === true ? randomSeed() : newSeed;
    const S = this.settings;
    this.rnd = makeRng(this.seed);
    const w = (this.world = new World({ W: WORLD_W, H: WORLD_H, cap: 6000 }));
    const heap = this.config.mode === 'heap';
    w.gravity = heap ? S.gravity : 0;
    w.restitution = S.bounce;
    w.wallRestitution = heap ? Math.min(S.bounce, 0.6) : 1;
    w.wallFriction = heap ? 0.04 : 0;
    w.minSpeed = heap ? 0 : S.speed * 0.6;
    w.drag = heap ? 0.15 : 0;
    w.substeps = 8;
    w.reportWallHits = this.config.rule === 'wallSpawn' || this.config.rule === 'grow';
    applyArena(w, this.config.arenaFixed || S.arena || 'circle', this.cx, this.cy, this.R);
    const mid = this.config.machineFixed !== undefined ? this.config.machineFixed : S.machine;
    this.machine = mid && MACHINES[mid] ? MACHINES[mid].make({ cx: this.cx, cy: this.cy, R: this.R, style: S.ramStyle || 'steel', br: S.ballSize }) : null;
    w.bodies = this.machine ? this.machine.bodies : [];
    if (this.machine) { this.machine.pose(0); for (const b of w.bodies) b.snap(); this.machine.events.length = 0; }
    this.t = 0; this.tau = 0; this.acc = 0;
    this.state = 'run'; this.burstT = 0; this.doneT = 0;
    this.crushes = 0; this.peak = 0; this.kindCounter = 0; this.full = false;
    this.effects.clear();
    this.flash = 0;
    // starting balls
    const n = Math.max(1, S.startBalls | 0);
    const centre = this.config.rule === 'grow' || this.config.rule === 'wallSpawn';
    const heapStart = this.config.mode === 'heap';
    const spots = w.findSpots(centre || heapStart ? this.cx : null, heapStart ? this.cy - this.R * 0.55 : this.cy, S.ballSize, n, this.rnd, 200);
    for (const p of spots) this.addBall(p.x, p.y, S.ballSize, 0.3);
    this.peak = w.n;
  }

  nextKind() { return this.kindCounter++; }
  colorOf(kind) {
    const P = PALETTES[this.settings.palette] || PALETTES.rainbow;
    return P.hue(0, kind);
  }
  addBall(x, y, r, cool) {
    const w = this.world, S = this.settings;
    const heap = this.config.mode === 'heap';
    const a = this.rnd() * TAU;
    const sp = heap ? 80 + this.rnd() * 120 : S.speed * (0.85 + this.rnd() * 0.3);
    const kind = this.nextKind();
    return w.add(x, y, Math.cos(a) * sp, heap ? -Math.abs(Math.sin(a) * sp) : Math.sin(a) * sp, r, this.colorOf(kind), kind, cool);
  }

  // ---------------------------------------------------------------- update
  update(dt) {
    if (this.paused) return;
    this.acc += Math.min(dt, 0.1);
    let k = 0;
    while (this.acc >= STEP && k < 3) { this.stepOnce(STEP); this.acc -= STEP; k++; }
    if (k === 3) this.acc = 0; // device too slow: slow motion instead of a spiral
    this.effects.update(Math.min(dt, 0.05));
    if (this.flash > 0) this.flash -= dt * 2;
  }

  stepOnce(h) {
    const w = this.world, S = this.settings;
    if (this.state === 'run') {
      const speed = Math.min(3.5, S.machineSpeed * (S.speedUp ? 1 + this.t * 0.025 : 1));
      const t0 = this.t, tau0 = this.tau, m = this.machine;
      w.step(h, m ? (tt) => m.pose(tau0 + (tt - t0) * speed) : null, t0);
      this.tau += h * speed; this.t += h;
      this.handleEvents();
      this.handleRule(h);
      this.machineSounds();
      this.peak = Math.max(this.peak, w.n);
      this.checkBurst();
    } else {
      const m = this.machine;
      const t0 = this.t, tau0 = this.tau;
      w.step(h, m ? (tt) => m.pose(tau0 + (tt - t0) * 0.3) : null, t0);
      this.tau += h * 0.3; this.t += h;
      w.events.length = 0;
      if (m) m.events.length = 0;
      if (this.state === 'burst') { this.burstT += h; if (this.burstT > 3.2) this.state = 'done'; }
      else if (this.state === 'done') {
        this.doneT += h;
        if (S.loop && this.doneT > 2.5) this.reset(true);
      }
    }
  }

  handleEvents() {
    const w = this.world, S = this.settings;
    if (!w.events.length) return;
    const heap = this.config.mode === 'heap';
    for (const e of w.events) {
      if (e.type === 'wall') continue;
      this.crushes++;
      this.effects.emit(S.effect, e.x, e.y, e.r, e.hue, this.rnd);
      const n = Math.max(1, S.split | 0);
      if (w.n + n > w.cap - 10) { this.full = true; break; }
      // zero-g: copies appear around the crush point and fly away.
      // gravity: copies drop in from the top so the machine keeps getting fed.
      const spots = heap
        ? w.findSpots(this.cx + (this.rnd() - 0.5) * this.R * 0.9, this.cy - this.R * 0.62, e.r, n, this.rnd, 50)
        : w.findSpots(e.x, e.y, e.r, n, this.rnd, 50);
      if (spots.length < n) this.full = true;
      for (const p of spots) {
        const i = this.addBall(p.x, p.y, e.r, Math.max(heap ? 0.25 : 0.2, S.cooldown));
        if (i >= 0 && !heap) {
          // copies fly away from the crush point
          let dx = p.x - e.x, dy = p.y - e.y; const l = Math.hypot(dx, dy) || 1;
          const sp = S.speed * (0.9 + this.rnd() * 0.2);
          w.vx[i] = (dx / l) * sp; w.vy[i] = (dy / l) * sp;
        }
      }
      sound.pop(0.8 + Math.min(1.2, Math.log10(1 + w.n) * 0.35), S.popSound);
    }
    w.events.length = 0;
  }

  handleRule(h) {
    const rule = this.config.rule, w = this.world, S = this.settings;
    if (rule !== 'wallSpawn' && rule !== 'grow') return;
    const A = w.arena;
    for (let i = 0, n = w.n; i < n; i++) {
      if (w.hit[i] > h * 0.99 || w.cool[i] > 0) continue;
      w.cool[i] = 0.08;
      if (rule === 'grow') {
        const lim = (A.type === 'circle' ? A.R : Math.min(A.maxX - A.minX, A.maxY - A.minY) / 2) * 0.97;
        w.r[i] = Math.min(lim, w.r[i] + S.growStep);
        w.hue[i] = (w.hue[i] + 9) % 360;
        sound.pop(Math.max(0.3, 1.6 - w.r[i] / 300), S.popSound);
        this.effects.emit(S.effect, w.x[i], w.y[i], 10, w.hue[i], this.rnd);
        w.containCheck(i);
        if (w.r[i] >= lim - 0.5) this.full = true;
      } else {
        const spots = w.findSpots(A.cx, A.cy, S.ballSize, 1, this.rnd, 60);
        if (!spots.length) { this.full = true; continue; }
        const j = this.addBall(spots[0].x, spots[0].y, S.ballSize, 0.1);
        if (j >= 0) {
          // heading a bit turned from its parent
          const a = Math.atan2(w.vy[i], w.vx[i]) + 0.4, sp = Math.hypot(w.vx[i], w.vy[i]);
          w.vx[j] = Math.cos(a) * sp; w.vy[j] = Math.sin(a) * sp;
        }
        sound.pop(0.7 + Math.min(1.3, w.n / 300), S.popSound);
      }
    }
  }

  machineSounds() {
    const m = this.machine;
    if (!m || !m.events.length) return;
    for (const ev of m.events) {
      if (ev === 'slam') { sound.clank(0.55); this.flash = Math.max(this.flash, 0.25); }
      else if (ev === 'hiss') sound.hiss(0.5, 0.12);
      else if (ev === 'tick') sound.tick(0.12);
    }
    m.events.length = 0;
  }

  checkBurst() {
    const S = this.settings, w = this.world;
    let go = false;
    if (S.burstMode === 'count' && w.n >= S.burstCount) go = true;
    if (S.burstMode === 'time' && this.t >= S.burstTime) go = true;
    if (w.fillRatio() > (S.maxFill || 0.5)) this.full = true;
    if (this.full) go = true; // no room left: always bursts
    if (w.n === 0) go = true;
    if (go) this.burst();
  }

  burst() {
    if (this.state !== 'run') return;
    this.state = 'burst'; this.burstT = 0;
    const w = this.world, A = w.arena;
    sound.boom();
    this.flash = 1;
    w.contained = false; w.minSpeed = 0; w.gravity = 1500; w.drag = 0;
    for (const b of w.bodies) b.active = false;
    for (let i = 0; i < w.n; i++) {
      let dx = w.x[i] - A.cx, dy = w.y[i] - A.cy; const l = Math.hypot(dx, dy) || 1;
      const s = 500 + this.rnd() * 1100;
      w.vx[i] += (dx / l) * s; w.vy[i] += (dy / l) * s - 300;
    }
    // wall fragments
    const pieces = 28;
    for (let k = 0; k < pieces; k++) {
      let x, y, nx, ny, len;
      if (A.type === 'circle') {
        const a = ((k + 0.5) / pieces) * TAU;
        nx = Math.cos(a); ny = Math.sin(a); x = A.cx + nx * A.R; y = A.cy + ny * A.R; len = (TAU * A.R) / pieces;
      } else {
        const E = A.edges[k % A.edges.length];
        const f = this.rnd();
        x = E.ax + E.dx * E.len * f; y = E.ay + E.dy * E.len * f;
        const dx = x - A.cx, dy = y - A.cy, l = Math.hypot(dx, dy) || 1; nx = dx / l; ny = dy / l; len = Math.min(E.len, 70);
      }
      const s = 700 + this.rnd() * 900;
      this.effects.debris(x, y, nx * s, ny * s - 400, len * 0.9, 0);
    }
    for (let k = 0; k < 6; k++) this.effects.emit('confetti', A.cx, A.cy, 40, 0, this.rnd);
  }

  danger() {
    const S = this.settings, w = this.world;
    if (this.state !== 'run') return 0;
    let d = (w.fillRatio() - 0.32) / 0.18;
    if (S.burstMode === 'count') d = Math.max(d, (w.n / S.burstCount - 0.75) * 4);
    if (S.burstMode === 'time') d = Math.max(d, (this.t / S.burstTime - 0.8) * 5);
    return Math.max(0, Math.min(1, d));
  }

  pointer(x, y) {
    if (this.state !== 'run') return;
    const w = this.world, r = this.settings.ballSize;
    w.buildGrid();
    if (w.isFree(x, y, r)) { this.addBall(x, y, r, 0.3); sound.pop(1.2, this.settings.popSound); }
  }

  // ---------------------------------------------------------------- draw
  draw(ctx, view) {
    const S = this.settings, w = this.world, A = w.arena;
    drawBackground(ctx, WORLD_W, WORLD_H, S.theme);
    const m = this.machine;
    if (m) m.drawBack(ctx);
    if (this.state === 'run') drawArenaFloor(ctx, A, S.theme);
    else if (this.state === 'burst') { ctx.globalAlpha = Math.max(0, 1 - this.burstT * 1.5); drawArenaFloor(ctx, A, S.theme); ctx.globalAlpha = 1; }
    // balls
    const P = PALETTES[S.palette] || PALETTES.rainbow;
    const style = S.ballStyle, sc = view.scale;
    for (let i = 0; i < w.n; i++) {
      drawBall(ctx, w.x[i], w.y[i], w.r[i], style, w.hue[i], P.sat, P.light, sc);
    }
    if (this.state === 'run') drawArenaWall(ctx, A, { danger: this.danger(), color: S.theme === 'light' ? '#3a4048' : '#cfd6de' });
    if (m) m.drawFront(ctx);
    this.effects.draw(ctx);
    this.drawHud(ctx);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.6, this.flash * 0.5)})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }
  }

  drawHud(ctx) {
    const S = this.settings, w = this.world;
    const light = S.theme === 'light';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (S.title) {
      const txt = S.title.replace('{n}', fmt(S.burstCount)).replace('{t}', S.burstTime);
      ctx.font = '800 66px Rajdhani, "Arial Black", Arial, sans-serif';
      wrap(ctx, txt, WORLD_W / 2, 250, 940, 74, light);
    }
    if (S.showCounter) {
      ctx.font = '800 120px Rajdhani, "Arial Black", Arial, sans-serif';
      ctx.lineWidth = 12; ctx.strokeStyle = light ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)';
      const n = fmt(this.config.rule === 'grow' ? Math.round(w.n ? w.r[0] : 0) : w.n);
      ctx.strokeText(n, WORLD_W / 2, 1640); ctx.fillStyle = light ? '#111' : '#fff'; ctx.fillText(n, WORLD_W / 2, 1640);
      ctx.font = '700 34px Rajdhani, Arial, sans-serif'; ctx.fillStyle = light ? '#444' : '#9aa6b2';
      ctx.fillText(this.config.rule === 'grow' ? 'YARIÇAP' : 'TOP', WORLD_W / 2, 1722);
    }
    ctx.font = '600 28px "JetBrains Mono", Consolas, monospace'; ctx.fillStyle = light ? '#555' : '#6f7c89';
    ctx.textAlign = 'left'; ctx.fillText(`${this.t.toFixed(1)} s`, 40, 1860);
    ctx.textAlign = 'right'; ctx.fillText(`seed ${this.seed}`, WORLD_W - 40, 1860);
    if (this.state === 'done' || (this.state === 'burst' && this.burstT > 1.2)) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 820, WORLD_W, 300);
      ctx.font = '900 130px Rajdhani, "Arial Black", Arial, sans-serif';
      ctx.fillStyle = '#ff4a3a'; ctx.fillText('PATLADI!', WORLD_W / 2, 930);
      ctx.font = '700 46px Rajdhani, Arial, sans-serif'; ctx.fillStyle = '#fff';
      ctx.fillText(`${fmt(this.peak)} top · ${this.t.toFixed(1)} s · ${fmt(this.crushes)} ezilme`, WORLD_W / 2, 1040);
    }
  }

  stats() {
    return { balls: this.world.n, t: this.t, crushes: this.crushes, fill: this.world.fillRatio(), state: this.state, seed: this.seed };
  }
}

export function fmt(n) { return Math.round(n).toLocaleString('tr-TR'); }

function wrap(ctx, text, x, y, maxW, lh, light) {
  const words = text.split(' ');
  const lines = []; let cur = '';
  for (const wd of words) {
    const t = cur ? cur + ' ' + wd : wd;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t;
  }
  if (cur) lines.push(cur);
  const y0 = y - ((lines.length - 1) * lh) / 2;
  ctx.lineWidth = 10; ctx.strokeStyle = light ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round';
  lines.forEach((l, i) => { ctx.strokeText(l, x, y0 + i * lh); ctx.fillStyle = light ? '#111' : '#fff'; ctx.fillText(l, x, y0 + i * lh); });
}
