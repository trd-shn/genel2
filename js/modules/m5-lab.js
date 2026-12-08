// Module 5 — Fizik Deney Lab
// Exact mechanics experiments, each opening with one question:
//  A) Can 1 kg lift 10 kg?   block and tackle with N ropes and pulley friction
//  B) 2 m vs 20 m fall        free fall, impact speed v = sqrt(2 g h)
//  C) 1 kg vs 10 kg drop      same fall time for both (no air)

import { sound } from '../core/audio.js';
import { WORLD_W, WORLD_H } from '../core/sim.js';
import { drawBackground, drawHub, drawPlate, drawBeam, roundRect, bolt } from '../core/draw.js';

const G = 9.81;
const TAU = Math.PI * 2;

class Lab {
  constructor() {
    this.settings = { exp: 'pulley', ropes: 12, eff: 1.0, m1: 1, m2: 10, h1: 2, h2: 20, title: '' };
    this.paused = false;
    this.seed = 1;
    this.reset();
  }
  reset() {
    this.t = 0; this.state = 'ready'; this.x = 0; this.v = 0; this.runT = 0;
    this.drop = { t: 0, y1: 0, y2: 0, v1: 0, v2: 0, hit1: null, hit2: null };
  }
  release() { if (this.state === 'ready') { this.state = 'run'; sound.whoosh(0.15); } else { this.reset(); } }

  // effective mechanical advantage with η per pulley: S = Σ η^k
  get S() { const { ropes, eff } = this.settings; let s = 0; for (let k = 0; k < ropes; k++) s += eff ** k; return s; }
  get netForce() { const { m1, m2 } = this.settings; return m1 * G * this.S - m2 * G; }
  get needed() {
    const { m1, m2, eff } = this.settings;
    let s = 0;
    for (let n = 1; n <= 60; n++) { s += eff ** (n - 1); if (m1 * s > m2 + 1e-9) return n; }
    return Infinity;
  }

  update(dt) {
    if (this.paused) return;
    dt = Math.min(dt, 0.05);
    this.t += dt;
    const S = this.settings;
    if (S.exp === 'pulley' && this.state === 'run') {
      const N = S.ropes, F = this.netForce;
      if (F <= 1e-9 && this.v <= 0) { this.state = 'stuck'; sound.clank(0.25); return; }
      const a = F / (S.m2 + S.m1 * N * N); // effort moves N× as far
      this.v += a * dt; this.x += this.v * dt; this.runT += dt;
      if (this.x >= 0.25) { this.x = 0.25; this.state = 'done'; sound.clank(0.4); }
    }
    if (S.exp !== 'pulley' && this.state === 'run') {
      const d = this.drop; d.t += dt;
      const hs = S.exp === 'drop' ? [S.h1, S.h2] : [S.h2, S.h2];
      for (const k of [1, 2]) {
        const h = hs[k - 1];
        const y = Math.min(h, 0.5 * G * d.t * d.t);
        d['y' + k] = y; d['v' + k] = Math.min(Math.sqrt(2 * G * h), G * d.t);
        if (y >= h && d['hit' + k] === null) { d['hit' + k] = Math.sqrt((2 * h) / G); sound.clank(k === 2 ? 0.8 : 0.4); }
      }
      if (d.hit1 !== null && d.hit2 !== null && d.t > Math.max(d.hit1, d.hit2) + 0.6) this.state = 'done';
    }
  }

  draw(ctx) {
    const S = this.settings;
    drawBackground(ctx, WORLD_W, WORLD_H, 'plate');
    if (S.exp === 'pulley') this.drawPulley(ctx); else this.drawDrop(ctx);
  }

  text(ctx, s, x, y, size, color = '#fff', align = 'center', weight = 800) {
    ctx.font = `${weight} ${size}px Rajdhani, "Arial Black", Arial, sans-serif`;
    ctx.textAlign = align; ctx.textBaseline = 'middle';
    ctx.lineWidth = size / 6; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(s, x, y);
    ctx.fillStyle = color; ctx.fillText(s, x, y);
  }

  weight(ctx, x, y, w, h, label, color) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-w * 0.35, -h / 2); ctx.lineTo(w * 0.35, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath(); ctx.fill();
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(0.3, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, -h / 2 - 12, 12, Math.PI, 0); ctx.stroke();
    ctx.restore();
    this.text(ctx, label, x, y + 6, Math.min(56, h * 0.5));
  }

  drawPulley(ctx) {
    const S = this.settings, N = S.ropes;
    const top = 470, pxm = 900; // px per metre for the lift
    const loadY0 = 1310, lift = this.x * pxm;
    const blockTopY = top + 90, blockBotY = loadY0 - 150 - lift;
    const nTop = Math.ceil(N / 2), nBot = Math.floor(N / 2);
    const cx = 440, sp = 34;
    this.text(ctx, S.title || `${S.m1} kg, ${S.m2} kg'ı kaldırabilir mi?`, WORLD_W / 2, 230, 70);
    this.text(ctx, `${N} ip · makara verimi %${(S.eff * 100).toFixed(1)}`, WORLD_W / 2, 320, 38, '#ffd166', 'center', 700);
    // ceiling
    drawBeam(ctx, 80, top, 1000, top, 60);
    for (let x = 100; x < 1000; x += 40) { ctx.strokeStyle = '#3b434c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, top - 30); ctx.lineTo(x + 20, top - 50); ctx.stroke(); }
    // rope segments between blocks
    const xs = [];
    for (let k = 0; k < N; k++) xs.push(cx + (k - (N - 1) / 2) * sp);
    ctx.strokeStyle = '#e9d8a6'; ctx.lineWidth = 5;
    for (let k = 0; k < N; k++) {
      const yTop = blockTopY + 30, yBot = k === N - 1 && N % 2 === 1 ? blockBotY - 30 : blockBotY - 30;
      ctx.beginPath(); ctx.moveTo(xs[k], yTop); ctx.lineTo(xs[k], yBot); ctx.stroke();
    }
    // effort rope from the last top sheave to the 1 kg
    const effX = 900, effY = 700 + this.x * N * 140;
    ctx.beginPath(); ctx.moveTo(xs[N - 1], blockTopY - 10); ctx.quadraticCurveTo(effX, blockTopY - 40, effX, blockTopY + 20); ctx.lineTo(effX, effY - 50); ctx.stroke();
    // top block
    ctx.save(); ctx.translate(cx, blockTopY); drawPlate(ctx, Math.max(60, (N * sp) / 2 + 26), 34, 'steel', null, ''); ctx.restore();
    for (let k = 0; k < nTop; k++) drawHub(ctx, cx + (k * 2 + 0.5 - (N - 1) / 2) * sp, blockTopY, 22, 'yellow');
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(cx, top + 30); ctx.lineTo(cx, blockTopY - 34); ctx.stroke();
    // bottom block
    ctx.save(); ctx.translate(cx, blockBotY); drawPlate(ctx, Math.max(60, (N * sp) / 2 + 26), 34, 'steel', null, ''); ctx.restore();
    for (let k = 0; k < nBot; k++) drawHub(ctx, cx + (k * 2 + 1.5 - (N - 1) / 2) * sp, blockBotY, 22, 'yellow');
    ctx.beginPath(); ctx.moveTo(cx, blockBotY + 34); ctx.lineTo(cx, loadY0 - lift - 90); ctx.stroke();
    // masses
    this.weight(ctx, cx, loadY0 - lift, 260, 170, `${S.m2} kg`, '#4a5561');
    this.weight(ctx, effX, effY, 110, 90, `${S.m1} kg`, '#b8442f');
    // floor + ruler
    ctx.fillStyle = '#1b1f24'; ctx.fillRect(0, loadY0 + 85, WORLD_W, 40);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.font = '600 22px Rajdhani, Arial'; ctx.fillStyle = '#ffd166'; ctx.textAlign = 'left';
    for (let k = 0; k <= 5; k++) {
      const y = loadY0 + 85 - k * 0.05 * pxm;
      ctx.beginPath(); ctx.moveTo(130, y); ctx.lineTo(160, y); ctx.stroke(); ctx.fillText(`${k * 5} cm`, 60, y);
    }
    // numbers
    const F = this.netForce;
    const rows = [
      [`Yük ağırlığı`, `${(S.m2 * G).toFixed(2)} N`],
      [`Çekiş × ip etkisi`, `${(S.m1 * G).toFixed(2)} N × ${this.S.toFixed(3)} = ${(S.m1 * G * this.S).toFixed(2)} N`],
      [`Net kuvvet`, `${F >= 0 ? '+' : ''}${F.toFixed(2)} N`],
      [`Kaldırmak için gereken ip`, this.needed === Infinity ? 'kaldıramaz' : `${this.needed}`],
    ];
    rows.forEach(([a, b], i) => {
      this.text(ctx, a, 80, 1500 + i * 52, 34, '#9aa6b2', 'left', 600);
      this.text(ctx, b, 1000, 1500 + i * 52, 36, i === 2 ? (F > 0 ? '#5fe08b' : '#ff6b5b') : '#fff', 'right', 700);
    });
    let msg = 'Bırakmak için tıkla';
    if (this.state === 'stuck') msg = Math.abs(F) < 1e-6 ? 'DENGEDE — ama kalkmıyor' : 'KALKMIYOR';
    if (this.state === 'run') msg = `Kalkıyor… ${(this.x * 100).toFixed(1)} cm`;
    if (this.state === 'done') msg = `KALKTI: 25 cm, ${this.runT.toFixed(2)} s`;
    this.text(ctx, msg, WORLD_W / 2, 1760, 58, this.state === 'done' ? '#5fe08b' : this.state === 'stuck' ? '#ff6b5b' : '#fff');
    this.text(ctx, `1 kg, yükün ${N} katı yol alır · ip ve makara kütlesiz`, WORLD_W / 2, 1840, 28, '#6f7c89', 'center', 600);
  }

  drawDrop(ctx) {
    const S = this.settings, d = this.drop;
    const same = S.exp === 'mass';
    const hs = same ? [S.h2, S.h2] : [S.h1, S.h2];
    this.text(ctx, S.title || (same ? `${S.m1} kg mı ${S.m2} kg mı önce düşer?` : `${S.h1} m mi ${S.h2} m mi?`), WORLD_W / 2, 230, 70);
    const top = 420, bottom = 1480, H = bottom - top;
    const cols = [300, 780];
    for (let k = 0; k < 2; k++) {
      const h = hs[k], x = cols[k], ppm = H / Math.max(hs[0], hs[1]) * (same ? 1 : 1);
      const scale = same ? H / h : H / Math.max(...hs);
      const y0 = bottom - h * scale;
      // tower
      ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x - 70, y0, 140, h * scale);
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.font = '600 22px Rajdhani, Arial'; ctx.fillStyle = '#ffd166'; ctx.textAlign = 'right';
      const stepM = h > 10 ? 5 : h > 4 ? 1 : 0.5;
      for (let m = 0; m <= h + 1e-6; m += stepM) {
        const y = bottom - m * scale;
        ctx.beginPath(); ctx.moveTo(x - 90, y); ctx.lineTo(x - 70, y); ctx.stroke(); ctx.fillText(`${m} m`, x - 96, y);
      }
      drawBeam(ctx, x - 90, y0 - 10, x + 90, y0 - 10, 20);
      const y = y0 + (d['y' + (k + 1)] || 0) * scale;
      const mass = same ? (k ? S.m2 : S.m1) : 1;
      const r = same ? 30 + mass * 2.5 : 34;
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 1.3, 4, x, y - r, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, k ? '#4fa3ff' : '#ff7a4f'); g.addColorStop(1, '#14181d');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - r, r, 0, TAU); ctx.fill();
      if (same) this.text(ctx, `${mass} kg`, x, y - r, 26);
      const hit = d['hit' + (k + 1)];
      const v = d['v' + (k + 1)] || 0;
      this.text(ctx, `${(v * 3.6).toFixed(1)} km/s`.replace('km/s', 'km/sa'), x, 1560, 46, '#fff');
      this.text(ctx, `${v.toFixed(2)} m/s`, x, 1615, 32, '#9aa6b2', 'center', 600);
      if (hit !== null) {
        this.text(ctx, `${hit.toFixed(3)} s`, x, 1680, 40, '#5fe08b');
        if (d.t - hit < 0.25) { ctx.strokeStyle = `rgba(255,220,120,${1 - (d.t - hit) * 4})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x, bottom, 40 + (d.t - hit) * 400, Math.PI, 0); ctx.stroke(); }
      }
      if (!same) this.text(ctx, `${h} m`, x, y0 - 60, 40, '#ffd166');
    }
    ctx.fillStyle = '#1b1f24'; ctx.fillRect(0, bottom, WORLD_W, 30);
    const note = same
      ? 'Hava direnci yok: düşme süresi kütleden bağımsız, t = √(2h/g)'
      : `Hız sadece √10 ≈ 3,16 kat artar; durma enerjisi 10 kat`;
    this.text(ctx, this.state === 'ready' ? 'Bırakmak için tıkla' : note, WORLD_W / 2, 1780, 36, '#fff', 'center', 700);
    this.text(ctx, `v = √(2gh) · g = 9,81 m/s²`, WORLD_W / 2, 1845, 28, '#6f7c89', 'center', 600);
  }
}

const schema = [
  { group: 'Deney' },
  { key: 'exp', label: 'Deney', type: 'select', options: [['pulley', '1 kg 10 kg\'ı kaldırır mı?'], ['drop', '2 m mi 20 m mi?'], ['mass', 'Hafif mi ağır mı önce düşer?']], reset: true },
  { group: 'Makara', only: 'pulley' },
  { key: 'ropes', label: 'İp sayısı', type: 'range', min: 1, max: 14, step: 1, reset: true, only: 'pulley' },
  { key: 'eff', label: 'Makara verimi', type: 'range', min: 0.9, max: 1, step: 0.005, reset: true, fmt: (v) => (v * 100).toFixed(1) + '%', only: 'pulley' },
  { key: 'm1', label: 'Çeken kütle (kg)', type: 'range', min: 0.5, max: 5, step: 0.5, reset: true },
  { key: 'm2', label: 'Yük (kg)', type: 'range', min: 1, max: 50, step: 1, reset: true },
  { group: 'Düşme', only: 'drop mass' },
  { key: 'h1', label: 'Alçak (m)', type: 'range', min: 0.5, max: 10, step: 0.5, reset: true, only: 'drop' },
  { key: 'h2', label: 'Yüksek (m)', type: 'range', min: 2, max: 50, step: 1, reset: true, only: 'drop mass' },
  { group: 'Yazı' },
  { key: 'title', label: 'Başlık (boş = otomatik)', type: 'text' },
  { key: '_release', label: '▶ Bırak / Sıfırla', type: 'button' },
];

export default {
  id: 'lab',
  title: 'Fizik Deney Lab',
  short: 'Deney',
  icon: '⚖',
  desc: 'Tek soruyla açılan kesin mekanik deneyleri: 1 kg makaralarla 10 kg\'ı kaldırabilir mi (sürtünmeli), 2 m ve 20 m düşüşte çarpma hızı, kütle ve düşme süresi.',
  create: () => {
    const g = new Lab();
    return {
      get schema() { return schema.filter((s) => !s.only || s.only.split(' ').includes(g.settings.exp)); },
      get settings() { return g.settings; },
      set(key, value, reset) {
        if (key === '_release') { g.release(); return; }
        g.settings[key] = value;
        if (reset) g.reset();
        if (key === 'exp') this.rebuilt = true;
      },
      update: (dt) => g.update(dt),
      draw: (ctx, view) => g.draw(ctx, view),
      reset: () => g.reset(),
      pointer: () => g.release(),
      pause: (p) => { g.paused = p; },
      get paused() { return g.paused; },
      get seed() { return '—'; },
      stats: () => (g.settings.exp === 'pulley' ? `S = Σηᵏ = ${g.S.toFixed(3)} · net ${g.netForce.toFixed(2)} N · gereken ip ${g.needed}` : `t₁ = ${Math.sqrt((2 * (g.settings.exp === 'mass' ? g.settings.h2 : g.settings.h1)) / G).toFixed(3)} s · t₂ = ${Math.sqrt((2 * g.settings.h2) / G).toFixed(3)} s`),
    };
  },
};
