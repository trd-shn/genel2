// Module 4 — Video Stüdyosu
// Ready-made satisfying programs: ring doubler, growing ball, spinning blades,
// swinging crusher and colour takeover. Every run has a seed and can be
// recorded as a vertical video.

import { crusherInstance, LOOK, ENDING, BALL_STYLES, THEMES } from './common.js';
import { makeRng, randomSeed } from '../core/rng.js';
import { sound } from '../core/audio.js';
import { drawBackground, drawBall, roundRect } from '../core/draw.js';
import { WORLD_W, WORLD_H, fmt } from '../core/sim.js';

const PROGRAMS = [
  ['ring', 'Halka Çoğaltıcı'],
  ['grow', 'Büyüyen Top'],
  ['blades', 'Dönen Bıçaklar'],
  ['swing', 'Sallanan Ezici'],
  ['takeover', 'Renk İstilası'],
];

const base = {
  arena: 'circle', split: 2, ballSize: 14, startBalls: 1, speed: 620, gravity: 0, bounce: 1, machineSpeed: 1,
  speedUp: false, cooldown: 0.4, ballStyle: 'glossy', palette: 'rainbow', ramStyle: 'steel', theme: 'black',
  effect: 'shock', popSound: 'pop', burstMode: 'full', burstCount: 1024, burstTime: 60, maxFill: 0.5, loop: true,
  showCounter: true, growStep: 5,
};

const PRESETS = {
  ring: { title: '1024 topa ulaşır mı?', machine: null, rule: 'wallSpawn', burstMode: 'count', burstCount: 1024, ballSize: 9, speed: 560, effect: 'none' },
  grow: { title: 'Halkayı doldurabilir mi?', machine: null, rule: 'grow', ballSize: 14, growStep: 5, speed: 700, effect: 'shock', ballStyle: 'neon' },
  blades: { title: 'Bıçaklar kaç topa böler?', machine: 'blades', rule: 'crush', startBalls: 4, ballSize: 14, speed: 600, effect: 'sparks' },
  swing: { title: 'Yıkım topu halkayı yıkar mı?', machine: 'swing', rule: 'crush', mode: 'heap', gravity: 1500, bounce: 0.5, startBalls: 8, ballSize: 15, speed: 600, ramStyle: 'red', effect: 'dust', theme: 'plate' },
};

const ringSchema = [
  { group: 'Program' },
  { key: 'program', label: 'Program', type: 'select', options: PROGRAMS, rebuild: true },
  { group: 'Toplar' },
  { key: 'startBalls', label: 'Başlangıç topu', type: 'range', min: 1, max: 20, step: 1, reset: true },
  { key: 'ballSize', label: 'Top boyu', type: 'range', min: 6, max: 30, step: 1, reset: true },
  { key: 'speed', label: 'Top hızı', type: 'range', min: 200, max: 1200, step: 10, reset: true },
  { key: 'growStep', label: 'Büyüme (px/vuruş)', type: 'range', min: 1, max: 20, step: 1, only: 'grow' },
  { key: 'split', label: 'Her bölünme', type: 'select', options: [[2, '2 top'], [3, '3 top'], [4, '4 top']], num: true, only: 'blades swing' },
  { key: 'machineSpeed', label: 'Makine hızı', type: 'range', min: 0.3, max: 2.5, step: 0.05, only: 'blades swing' },
  ...LOOK,
  ...ENDING,
];

function makeEngineProgram(program) {
  const p = { ...base, ...PRESETS[program], program };
  const inst = crusherInstance({ mode: p.mode || 'float', rule: p.rule, machineFixed: p.machine, defaults: p }, ringSchema.filter((s) => !s.only || s.only.split(' ').includes(program)));
  return inst;
}

// ---------------------------------------------------------------- takeover
const TK_COLORS = [[4, 'Kırmızı'], [48, 'Sarı'], [150, 'Yeşil'], [212, 'Mavi']];

class Takeover {
  constructor(settings) {
    this.settings = settings;
    this.seed = randomSeed();
    this.paused = false;
    this.reset();
  }
  reset(seed) {
    if (seed) this.seed = seed === true ? randomSeed() : seed;
    const S = this.settings;
    this.rnd = makeRng(this.seed);
    this.N = S.grid; this.size = 900; this.x0 = (WORLD_W - this.size) / 2; this.y0 = 560;
    this.cs = this.size / this.N;
    this.cells = new Uint8Array(this.N * this.N);
    const h = this.N / 2;
    for (let y = 0; y < this.N; y++) for (let x = 0; x < this.N; x++) this.cells[y * this.N + x] = (y < h ? 0 : 2) + (x < h ? 0 : 1);
    this.balls = [];
    const corners = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
    for (let c = 0; c < 4; c++) for (let k = 0; k < S.perColor; k++) {
      const a = this.rnd() * Math.PI * 2;
      this.balls.push({
        c, x: this.x0 + corners[c][0] * this.size + (this.rnd() - 0.5) * 80, y: this.y0 + corners[c][1] * this.size + (this.rnd() - 0.5) * 80,
        vx: Math.cos(a) * S.speed, vy: Math.sin(a) * S.speed, r: 13,
      });
    }
    this.t = 0; this.acc = 0; this.done = false; this.flips = 0;
  }
  count() { const n = [0, 0, 0, 0]; for (const v of this.cells) n[v]++; return n; }
  update(dt) {
    if (this.paused || this.done) return;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= 1 / 60) { this.step(1 / 60); this.acc -= 1 / 60; }
  }
  step(h) {
    const S = this.settings, sub = 6, hs = h / sub, N = this.N, cs = this.cs;
    for (let s = 0; s < sub; s++) {
      for (const b of this.balls) {
        b.x += b.vx * hs; b.y += b.vy * hs;
        // walls
        if (b.x - b.r < this.x0) { b.x = this.x0 + b.r; b.vx = Math.abs(b.vx); }
        if (b.x + b.r > this.x0 + this.size) { b.x = this.x0 + this.size - b.r; b.vx = -Math.abs(b.vx); }
        if (b.y - b.r < this.y0) { b.y = this.y0 + b.r; b.vy = Math.abs(b.vy); }
        if (b.y + b.r > this.y0 + this.size) { b.y = this.y0 + this.size - b.r; b.vy = -Math.abs(b.vy); }
        // probe the four sides; a foreign cell turns to this colour and bounces the ball
        const probes = [[b.r, 0, 'x', 1], [-b.r, 0, 'x', -1], [0, b.r, 'y', 1], [0, -b.r, 'y', -1]];
        for (const [ox, oy, ax, sg] of probes) {
          const gx = Math.floor((b.x + ox - this.x0) / cs), gy = Math.floor((b.y + oy - this.y0) / cs);
          if (gx < 0 || gy < 0 || gx >= N || gy >= N) continue;
          const id = gy * N + gx;
          if (this.cells[id] !== b.c) {
            this.cells[id] = b.c; this.flips++;
            if (ax === 'x' && Math.sign(b.vx) === sg) b.vx = -b.vx;
            if (ax === 'y' && Math.sign(b.vy) === sg) b.vy = -b.vy;
            sound.note([262, 330, 392, 523][b.c] * (1 + (gy % 4) * 0.125), 0.08);
          }
        }
      }
    }
    // keep speed constant with a tiny random turn so the game never loops
    for (const b of this.balls) {
      const a = Math.atan2(b.vy, b.vx) + (this.rnd() - 0.5) * 0.002;
      b.vx = Math.cos(a) * S.speed; b.vy = Math.sin(a) * S.speed;
    }
    this.t += h;
    const n = this.count();
    if (S.timeLimit > 0 && this.t >= S.timeLimit) this.finish();
    if (n.filter((v) => v > 0).length === 1) this.finish();
  }
  finish() { if (!this.done) { this.done = true; sound.boom(); } }
  draw(ctx, view) {
    const S = this.settings;
    drawBackground(ctx, WORLD_W, WORLD_H, S.theme);
    const N = this.N, cs = this.cs;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const c = this.cells[y * N + x];
      ctx.fillStyle = `hsl(${TK_COLORS[c][0]},${S.theme === 'light' ? 70 : 55}%,${S.theme === 'light' ? 70 : 32}%)`;
      ctx.fillRect(this.x0 + x * cs, this.y0 + y * cs, cs + 0.5, cs + 0.5);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k <= N; k++) { ctx.moveTo(this.x0 + k * cs, this.y0); ctx.lineTo(this.x0 + k * cs, this.y0 + this.size); ctx.moveTo(this.x0, this.y0 + k * cs); ctx.lineTo(this.x0 + this.size, this.y0 + k * cs); }
    ctx.stroke();
    ctx.strokeStyle = '#d3d9e0'; ctx.lineWidth = 10; ctx.strokeRect(this.x0 - 5, this.y0 - 5, this.size + 10, this.size + 10);
    for (const b of this.balls) drawBall(ctx, b.x, b.y, b.r, S.ballStyle, TK_COLORS[b.c][0], 90, 62, view.scale);
    // score bars
    const n = this.count(), tot = N * N;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 64px Rajdhani, "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    if (S.title) { ctx.strokeText(S.title, WORLD_W / 2, 300); ctx.fillStyle = '#fff'; ctx.fillText(S.title, WORLD_W / 2, 300); }
    let x = this.x0;
    for (let c = 0; c < 4; c++) {
      const w = (n[c] / tot) * this.size;
      ctx.fillStyle = `hsl(${TK_COLORS[c][0]},80%,55%)`; ctx.fillRect(x, 440, w, 50); x += w;
    }
    ctx.font = '700 34px Rajdhani, Arial, sans-serif';
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = `hsl(${TK_COLORS[c][0]},85%,65%)`;
      ctx.fillText(`${TK_COLORS[c][1]} ${n[c]}`, this.x0 + this.size * (c + 0.5) / 4, 1540);
    }
    ctx.font = '600 28px "JetBrains Mono", Consolas, monospace'; ctx.fillStyle = '#6f7c89';
    ctx.textAlign = 'left'; ctx.fillText(`${this.t.toFixed(1)} s`, 40, 1860);
    ctx.textAlign = 'right'; ctx.fillText(`seed ${this.seed}`, WORLD_W - 40, 1860);
    if (this.done) {
      let best = 0; for (let c = 1; c < 4; c++) if (n[c] > n[best]) best = c;
      ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 900, WORLD_W, 220);
      ctx.font = '900 110px Rajdhani, "Arial Black", Arial, sans-serif'; ctx.fillStyle = `hsl(${TK_COLORS[best][0]},85%,60%)`;
      ctx.fillText(`${TK_COLORS[best][1].toUpperCase()} KAZANDI`, WORLD_W / 2, 1010);
    }
  }
}

const takeoverSchema = [
  { group: 'Program' },
  { key: 'program', label: 'Program', type: 'select', options: PROGRAMS, rebuild: true },
  { group: 'Oyun' },
  { key: 'perColor', label: 'Renk başına top', type: 'range', min: 1, max: 4, step: 1, reset: true },
  { key: 'speed', label: 'Top hızı', type: 'range', min: 200, max: 1400, step: 10 },
  { key: 'grid', label: 'Izgara', type: 'range', min: 8, max: 40, step: 2, reset: true },
  { key: 'timeLimit', label: 'Süre sınırı (0 = yok)', type: 'range', min: 0, max: 300, step: 5 },
  { group: 'Görünüm' },
  { key: 'ballStyle', label: 'Top stili', type: 'select', options: BALL_STYLES },
  { key: 'theme', label: 'Arka plan', type: 'select', options: THEMES },
  { key: 'title', label: 'Başlık', type: 'text' },
];

function makeTakeover() {
  const S = { program: 'takeover', perColor: 1, speed: 700, grid: 20, timeLimit: 90, ballStyle: 'glossy', theme: 'black', title: 'Hangi renk kazanır?' };
  const g = new Takeover(S);
  return {
    schema: takeoverSchema,
    get settings() { return g.settings; },
    set(key, value, reset) { g.settings[key] = value; if (reset) g.reset(); },
    update: (dt) => g.update(dt),
    draw: (ctx, view) => g.draw(ctx, view),
    reset: (seed) => g.reset(seed),
    pointer: () => {},
    pause: (p) => { g.paused = p; },
    get paused() { return g.paused; },
    get seed() { return g.seed; },
    stats: () => { const n = g.count(); return `K ${n[0]} · S ${n[1]} · Y ${n[2]} · M ${n[3]} · ${g.flips.toLocaleString('tr-TR')} çevirme · ${g.t.toFixed(1)} s`; },
  };
}

// The module instance delegates to the active program and swaps it when the
// "program" setting changes.
export default {
  id: 'studio',
  title: 'Video Stüdyosu',
  short: 'Stüdyo',
  icon: '🎬',
  desc: 'Hazır programlar: Halka Çoğaltıcı, Büyüyen Top, Dönen Bıçaklar, Sallanan Ezici, Renk İstilası. Her koşu bir seed ile tekrar edilebilir, dikey video olarak kaydedilir.',
  create: () => {
    let cur = makeEngineProgram('ring');
    const self = {
      get schema() { return cur.schema; },
      get settings() { return cur.settings; },
      set(key, value, reset) {
        if (key === 'program') {
          const paused = cur.paused;
          cur = value === 'takeover' ? makeTakeover() : makeEngineProgram(value);
          cur.pause(paused);
          self.rebuilt = true;
          return;
        }
        cur.set(key, value, reset);
      },
      update: (dt) => cur.update(dt),
      draw: (ctx, view) => cur.draw(ctx, view),
      reset: (seed) => cur.reset(seed),
      pointer: (x, y) => cur.pointer(x, y),
      pause: (p) => cur.pause(p),
      get paused() { return cur.paused; },
      get seed() { return cur.seed; },
      stats: () => cur.stats(),
    };
    return self;
  },
};

export { fmt, roundRect };
