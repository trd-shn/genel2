// Particle effects for crushes and bursts. Pure visuals: they never touch
// the physics.

const TAU = Math.PI * 2;

export const EFFECTS = {
  sparks: 'Kıvılcım',
  confetti: 'Konfeti',
  shock: 'Şok dalgası',
  bubbles: 'Baloncuk',
  dust: 'Toz',
  none: 'Yok',
};

export class Effects {
  constructor() { this.p = []; this.rings = []; this.max = 1600; }
  clear() { this.p.length = 0; this.rings.length = 0; }
  emit(kind, x, y, r, hue, rnd) {
    if (kind === 'none') return;
    if (kind === 'shock') { this.rings.push({ x, y, r: r * 0.6, R: r * 3.2, t: 0, life: 0.35, hue }); return; }
    const n = kind === 'confetti' ? 10 : kind === 'bubbles' ? 5 : kind === 'dust' ? 7 : 9;
    for (let k = 0; k < n && this.p.length < this.max; k++) {
      const a = rnd() * TAU, s = (kind === 'bubbles' ? 40 : 160) + rnd() * (kind === 'sparks' ? 520 : 260);
      this.p.push({
        kind, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (kind === 'bubbles' ? 60 : 0),
        t: 0, life: kind === 'sparks' ? 0.25 + rnd() * 0.25 : 0.5 + rnd() * 0.5,
        size: kind === 'confetti' ? 4 + rnd() * 5 : kind === 'bubbles' ? 3 + rnd() * 6 : kind === 'dust' ? 5 + rnd() * 8 : 2 + rnd() * 2,
        hue: kind === 'sparks' ? 30 + rnd() * 25 : kind === 'confetti' ? rnd() * 360 : hue,
        rot: rnd() * TAU, vr: (rnd() - 0.5) * 18,
      });
    }
  }
  debris(x, y, vx, vy, len, hue) {
    this.p.push({ kind: 'debris', x, y, vx, vy, t: 0, life: 3.5, size: len, hue, rot: Math.atan2(vy, vx), vr: (Math.random() - 0.5) * 10 });
  }
  update(dt) {
    const p = this.p;
    for (let i = p.length - 1; i >= 0; i--) {
      const q = p[i];
      q.t += dt;
      if (q.t > q.life) { p[i] = p[p.length - 1]; p.pop(); continue; }
      const drag = q.kind === 'confetti' ? 2.5 : q.kind === 'dust' ? 3.5 : 1.2;
      q.vx -= q.vx * drag * dt; q.vy -= q.vy * drag * dt;
      if (q.kind === 'confetti' || q.kind === 'debris') q.vy += (q.kind === 'debris' ? 1400 : 300) * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t += dt; if (r.t > r.life) this.rings.splice(i, 1); }
  }
  draw(ctx) {
    for (const r of this.rings) {
      const k = r.t / r.life;
      ctx.strokeStyle = `hsla(${r.hue},90%,70%,${1 - k})`; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r + (r.R - r.r) * k, 0, TAU); ctx.stroke();
    }
    for (const q of this.p) {
      const k = 1 - q.t / q.life;
      if (q.kind === 'sparks') {
        ctx.strokeStyle = `hsla(${q.hue},100%,${60 + 30 * k}%,${k})`; ctx.lineWidth = q.size;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); ctx.stroke();
      } else if (q.kind === 'confetti') {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        ctx.fillStyle = `hsla(${q.hue},90%,60%,${k})`; ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
        ctx.restore();
      } else if (q.kind === 'bubbles') {
        ctx.strokeStyle = `hsla(${q.hue},80%,80%,${k})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1.5 - k * 0.5), 0, TAU); ctx.stroke();
      } else if (q.kind === 'dust') {
        ctx.fillStyle = `hsla(${q.hue},20%,70%,${k * 0.35})`;
        ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (2 - k), 0, TAU); ctx.fill();
      } else if (q.kind === 'debris') {
        ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
        ctx.fillStyle = '#c9d1da'; ctx.fillRect(-q.size / 2, -7, q.size, 14);
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(-q.size / 2, 3, q.size, 4);
        ctx.restore();
      }
    }
  }
}
