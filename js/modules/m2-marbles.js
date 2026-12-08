// Module 2 — Mermer Döngüsü
// Thousands of marbles fly true parabolas under g = 9.81 m/s². They all hop
// with the same height; only their launch time differs, and that timing
// draws the shape (cone, dome, galaxy...). Every landing plays a note.

import { sound } from '../core/audio.js';
import { WORLD_W, WORLD_H } from '../core/sim.js';
import { ballSprite } from '../core/draw.js';
import { randomSeed, makeRng } from '../core/rng.js';

const G = 9.81;
const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const SHAPES = {
  cone: { name: 'Koni', phase: (r, a) => 0.5 * r },
  dome: { name: 'Kubbe', phase: (r, a) => 0.5 * r * r },
  galaxy: { name: 'Galaksi', phase: (r, a) => ((2 * a) / TAU + 0.9 * r) % 1 },
  spiral: { name: 'Sarmal', phase: (r, a) => (a / TAU) % 1 },
  wave: { name: 'Dalga', phase: (r, a, x) => 0.5 * (x + 1) * 0.8 },
  ripple: { name: 'Halka dalgası', phase: (r) => (1.6 * r) % 1 },
  bloom: { name: 'Çiçek', phase: (r, a) => (0.35 * r + 0.15 * Math.cos(5 * a) + 1) % 1 },
};

const PALETTES = {
  ember: { name: 'Kor', col: (r, a, h) => [12 + 30 * r + 10 * h, 95, 52 + 18 * h] },
  tide: { name: 'Gelgit', col: (r, a, h) => [180 + 40 * r, 85, 48 + 22 * h] },
  prism: { name: 'Prizma', col: (r, a, h) => [((a / TAU) * 360 + 360) % 360, 85, 55 + 15 * h] },
  night: { name: 'Gece', col: (r, a, h) => [230 + 50 * r, 70, 45 + 35 * h] },
  gold: { name: 'Altın', col: (r, a, h) => [42 + 8 * r, 90, 45 + 25 * h] },
};

const NOTES = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

class Marbles {
  constructor() {
    this.settings = { shape: 'cone', count: 1600, height: 1.5, tilt: 0.55, spin: 0.08, palette: 'ember', trails: true, shadows: true, notes: true, size: 1, title: 'Gerçek yerçekimi. Gerçek ses.' };
    this.seed = randomSeed();
    this.paused = false;
    this.reset();
  }
  reset(seed) {
    if (seed) this.seed = seed === true ? randomSeed() : seed;
    const S = this.settings, n = S.count;
    const rnd = makeRng(this.seed);
    this.Rd = 2.2; // disc radius (m)
    this.m = [];
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt((i + 0.5) / n), a = i * GOLDEN + rnd() * 0.02;
      this.m.push({ r, a, x: r * Math.cos(a), y: r * Math.sin(a), ph: 0, last: 0 });
    }
    this.applyShape();
    this.t = 0; this.cam = 0; this.landed = 0;
  }
  applyShape() {
    const sh = SHAPES[this.settings.shape] || SHAPES.cone;
    for (const p of this.m) p.ph = ((sh.phase(p.r, ((p.a % TAU) + TAU) % TAU, p.x) % 1) + 1) % 1;
  }
  get v0() { return Math.sqrt(2 * G * this.settings.height); }
  get T() { return (2 * this.v0) / G; }
  update(dt) {
    if (this.paused) return;
    dt = Math.min(dt, 0.05);
    const T = this.T, prev = this.t;
    this.t += dt;
    this.cam += dt * this.settings.spin;
    // landings: a marble lands when its own clock wraps past T
    const bins = new Array(NOTES.length).fill(0);
    for (const p of this.m) {
      const a = Math.floor((prev / T) - p.ph), b = Math.floor((this.t / T) - p.ph);
      if (b > a) { bins[Math.min(NOTES.length - 1, Math.floor(p.r * NOTES.length))]++; this.landed++; }
    }
    if (this.settings.notes) for (let k = 0; k < bins.length; k++) if (bins[k]) sound.note(NOTES[k], Math.min(0.22, 0.04 + bins[k] * 0.004));
  }
  height(p) {
    const T = this.T, s = (((this.t / T - p.ph) % 1) + 1) % 1, tau = s * T;
    return this.v0 * tau - 0.5 * G * tau * tau; // true parabola
  }
  draw(ctx, view) {
    const S = this.settings;
    // background (with motion-blur trails)
    if (S.trails && !view.recordingFirst) { ctx.fillStyle = 'rgba(4,5,9,0.42)'; ctx.fillRect(0, 0, WORLD_W, WORLD_H); }
    else { ctx.fillStyle = '#04050a'; ctx.fillRect(0, 0, WORLD_W, WORLD_H); }
    const cx = WORLD_W / 2, cy = 1150, scale = 205, D = 9;
    const ce = Math.cos(S.tilt), se = Math.sin(S.tilt), cr = Math.cos(this.cam), sr = Math.sin(this.cam);
    const proj = (x, y, z) => {
      const xr = x * cr - y * sr, yr = x * sr + y * cr;
      const depth = yr * ce + z * se;
      const f = D / (D + depth);
      return [cx + xr * scale * f, cy - (z * ce - yr * se) * scale * f, depth, f];
    };
    // floor glow
    const fg = ctx.createRadialGradient(cx, cy, 10, cx, cy, this.Rd * scale * 1.2);
    fg.addColorStop(0, 'rgba(255,140,60,0.10)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(cx, cy); ctx.scale(1, se); ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, this.Rd * scale * 1.25, 0, TAU); ctx.fill(); ctx.restore();
    const P = PALETTES[S.palette] || PALETTES.ember;
    const list = [];
    const H = S.height;
    for (const p of this.m) {
      const z = this.height(p);
      const q = proj(p.x * this.Rd, p.y * this.Rd, z);
      list.push([q[2], q[0], q[1], q[3], p, z]);
      if (S.shadows) {
        const s = proj(p.x * this.Rd, p.y * this.Rd, 0);
        const k = 1 - Math.min(1, z / (H * 1.2));
        ctx.fillStyle = `rgba(0,0,0,${0.35 * k})`;
        ctx.beginPath(); ctx.ellipse(s[0], s[1], 7 * s[3] * S.size, 3 * s[3] * S.size, 0, 0, TAU); ctx.fill();
      }
    }
    list.sort((a, b) => b[0] - a[0]);
    const rad = 9 * S.size;
    for (const [, x, y, f, p, z] of list) {
      const h = Math.min(1, z / H);
      const [hu, sa, li] = P.col(p.r, ((p.a % TAU) + TAU) % TAU, h);
      const r = rad * f;
      const sp = ballSprite('glossy', Math.round(hu / 6) * 6, sa, Math.round(li / 6) * 6, 40); // one sprite size, scaled
      ctx.drawImage(sp.c, x - r, y - r, r * 2, r * 2);
    }
    // HUD
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (S.title) {
      ctx.font = '800 62px Rajdhani, "Arial Black", Arial, sans-serif';
      ctx.fillStyle = '#fff'; ctx.fillText(S.title, WORLD_W / 2, 260);
    }
    ctx.font = '600 34px Rajdhani, Arial, sans-serif'; ctx.fillStyle = '#ffb27a';
    ctx.fillText(`${this.m.length.toLocaleString('tr-TR')} bilye · g = 9,81 m/s² · h = ${S.height.toFixed(2)} m · T = ${this.T.toFixed(3)} s`, WORLD_W / 2, 340);
    ctx.font = '800 54px Rajdhani, Arial, sans-serif'; ctx.fillStyle = '#ffffff';
    ctx.fillText((SHAPES[S.shape] || SHAPES.cone).name.toUpperCase(), WORLD_W / 2, 1640);
    ctx.font = '600 28px "JetBrains Mono", Consolas, monospace'; ctx.fillStyle = '#6f7c89';
    ctx.textAlign = 'left'; ctx.fillText(`${this.t.toFixed(1)} s · ${this.landed.toLocaleString('tr-TR')} iniş`, 40, 1860);
    ctx.textAlign = 'right'; ctx.fillText(`seed ${this.seed}`, WORLD_W - 40, 1860);
  }
}

const schema = [
  { group: 'Şekil' },
  { key: 'shape', label: 'Zamanlama şekli', type: 'select', options: Object.entries(SHAPES).map(([k, v]) => [k, v.name]), apply: true },
  { key: 'count', label: 'Bilye sayısı', type: 'range', min: 200, max: 3000, step: 50, reset: true },
  { key: 'height', label: 'Zıplama yüksekliği (m)', type: 'range', min: 0.3, max: 4, step: 0.05 },
  { group: 'Kamera' },
  { key: 'tilt', label: 'Eğim', type: 'range', min: 0.15, max: 1.3, step: 0.01 },
  { key: 'spin', label: 'Dönüş hızı', type: 'range', min: -0.5, max: 0.5, step: 0.01 },
  { group: 'Görünüm' },
  { key: 'palette', label: 'Renk', type: 'select', options: Object.entries(PALETTES).map(([k, v]) => [k, v.name]) },
  { key: 'size', label: 'Bilye boyu', type: 'range', min: 0.4, max: 2, step: 0.05 },
  { key: 'trails', label: 'Hareket izi', type: 'toggle' },
  { key: 'shadows', label: 'Gölgeler', type: 'toggle' },
  { key: 'notes', label: 'İniş notaları', type: 'toggle' },
  { key: 'title', label: 'Başlık', type: 'text' },
];

export default {
  id: 'marbles',
  title: 'Mermer Döngüsü',
  short: 'Mermer',
  icon: '◉',
  desc: 'Binlerce bilye gerçek yerçekimiyle (9,81 m/s²) parabol çizer. Hepsi aynı yüksekliğe zıplar; sadece fırlatma zamanı farklıdır ve zamanlama şekli çizer. Her iniş bir nota çalar.',
  create: () => {
    const g = new Marbles();
    return {
      schema,
      get settings() { return g.settings; },
      set(key, value, reset) {
        g.settings[key] = value;
        if (reset) g.reset();
        else if (key === 'shape') g.applyShape();
      },
      update: (dt) => g.update(dt),
      draw: (ctx, view) => g.draw(ctx, view),
      reset: (seed) => g.reset(seed),
      pointer: () => { g.settings.shape = Object.keys(SHAPES)[(Object.keys(SHAPES).indexOf(g.settings.shape) + 1) % Object.keys(SHAPES).length]; g.applyShape(); },
      pause: (p) => { g.paused = p; },
      get paused() { return g.paused; },
      get seed() { return g.seed; },
      stats: () => `${g.m.length} bilye · T=${g.T.toFixed(3)} s · v₀=${g.v0.toFixed(2)} m/s · ${g.landed.toLocaleString('tr-TR')} iniş`,
    };
  },
};
