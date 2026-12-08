// Machine catalogue. Every machine is a set of kinematic bodies plus the
// industrial parts drawn around them (cylinders, frames, gears, gauges).
// pose(tau) is called every physics substep with the machine clock (seconds,
// already multiplied by the speed setting).

import { Body } from './engine.js';
import { drawBodyGeneric, drawCylinder, drawBeam, drawGauge, drawGear, drawHub, drawBar, drawPlate, bolt, roundRect } from './draw.js';

const TAU = Math.PI * 2;
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const fract = (x) => x - Math.floor(x);

// press stroke: close, hold, open, wait  -> 0..1 closing amount
function stroke(p, close = 0.42, hold = 0.12, open = 0.34) {
  p = fract(p);
  if (p < close) return smooth(p / close);
  p -= close;
  if (p < hold) return 1;
  p -= hold;
  if (p < open) return 1 - smooth(p / open);
  return 0;
}
// cam lift + free fall drop: 0 = down, 1 = up
function camDrop(p, lift = 0.6, top = 0.12, fall = 0.1) {
  p = fract(p);
  if (p < lift) return smooth(p / lift);
  p -= lift;
  if (p < top) return 1;
  p -= top;
  if (p < fall) { const f = p / fall; return 1 - f * f; }
  return 0;
}

function plate(body, x, y, hw, hh, a, face, label) {
  body.addBox(x, y, hw, hh, a, 4);
  const s = body.shapes[body.shapes.length - 1];
  s.face = face; s.label = label;
  return s;
}

class Machine {
  constructor(env) {
    this.env = env;
    this.bodies = [];
    this.events = [];
    this.load = 0;
    this._u = 0;
  }
  body(opts) { const b = new Body({ ...this.bodyDefaults, ...opts }); this.bodies.push(b); return b; }
  trackStroke(u) {
    if (this._u < 0.995 && u >= 0.995) this.events.push('slam');
    if (this._u <= 0.002 && u > 0.002) this.events.push('hiss');
    if (this._u >= 0.995 && u < 0.995) this.events.push('release');
    this._u = u;
    this.load = u;
  }
  drawBack() {}
  drawFront(ctx) { for (const b of this.bodies) if (!b.hidden) drawBodyGeneric(ctx, b, this.env.style); }
}

// ======================================================================
// ZERO-G MACHINES (balls float and bounce)
// ======================================================================

class TwinPress extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.hw = 44; this.hh = R * 0.36;
    this.open = R - this.hw - 30; this.closed = this.hw + 2;
    this.L = this.body(); plate(this.L, 0, 0, this.hw, this.hh, 0, 'r', '400T');
    this.Rr = this.body(); plate(this.Rr, 0, 0, this.hw, this.hh, 0, 'l', '400T');
    // piston rods are solid parts too: no ball passes through them
    for (const oy of [-this.hh * 0.5, this.hh * 0.5]) {
      this.L.addCap(-this.hw, oy, -this.hw - R, oy, 14);
      this.Rr.addCap(this.hw, oy, this.hw + R, oy, 14);
    }
    this.d = this.open;
  }
  pose(t) {
    const u = stroke(t / 2.6);
    this.trackStroke(u);
    const { cx, cy } = this.env;
    this.d = this.open + (this.closed - this.open) * u;
    this.L.setPose(cx - this.d, cy, 0);
    this.Rr.setPose(cx + this.d, cy, 0);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    const ax = R + 210;
    for (const s of [-1, 1]) {
      drawBeam(ctx, cx + s * ax, cy - this.hh - 60, cx + s * ax, cy + this.hh + 60, 46);
      drawBeam(ctx, cx + s * (ax + 30), cy - this.hh - 40, cx + s * (R - 40), cy - this.hh - 40, 22);
      drawBeam(ctx, cx + s * (ax + 30), cy + this.hh + 40, cx + s * (R - 40), cy + this.hh + 40, 22);
    }
    drawGauge(ctx, cx - R + 40, cy - R - 60, 44, this.load * 0.9 + 0.05, 'MPa');
    drawGauge(ctx, cx + R - 40, cy - R - 60, 44, this.load * 0.9 + 0.05, 'MPa');
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    for (const s of [-1, 1]) {
      const ram = cx + s * (this.d + this.hw);
      for (const oy of [-this.hh * 0.5, this.hh * 0.5])
        drawCylinder(ctx, cx + s * (R + 200), cy + oy, ram, cy + oy, 150, 30, 14, this.load);
    }
    super.drawFront(ctx);
  }
}

class QuadSmash extends Machine {
  constructor(env) {
    super(env);
    this.open = env.R - 52; this.closed = 34;
    this.plates = [];
    for (let k = 0; k < 4; k++) {
      const b = this.body(); plate(b, 0, 0, 30, env.R * 0.27, 0, 'l', '');
      b.addCap(30, 0, 30 + env.R, 0, 13);
      b.user.ang = Math.PI / 4 + (k * Math.PI) / 2;
      this.plates.push(b);
    }
    this.d = this.open;
  }
  pose(t) {
    const u = stroke(t / 2.8, 0.45, 0.1, 0.35);
    this.trackStroke(u);
    const { cx, cy } = this.env;
    this.d = this.open + (this.closed - this.open) * u;
    for (const b of this.plates) {
      const a = b.user.ang;
      b.setPose(cx + Math.cos(a) * this.d, cy + Math.sin(a) * this.d, a);
    }
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    for (const b of this.plates) {
      const a = b.user.ang, c = Math.cos(a), s = Math.sin(a);
      drawBeam(ctx, cx + c * (R + 230) - s * 90, cy + s * (R + 230) + c * 90, cx + c * (R + 230) + s * 90, cy + s * (R + 230) - c * 90, 40);
    }
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    for (const b of this.plates) {
      const a = b.user.ang, c = Math.cos(a), s = Math.sin(a);
      drawCylinder(ctx, cx + c * (R + 220), cy + s * (R + 220), cx + c * (this.d + 30), cy + s * (this.d + 30), 140, 28, 13, this.load);
    }
    super.drawFront(ctx);
  }
}

class BigPress extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.hw = R * 0.38; this.hh = 56;
    const floor = Math.sqrt(R * R - this.hw * this.hw);
    this.yOpen = -R + 40; this.yClosed = floor + 11 - this.hh;
    this.H = this.body(); plate(this.H, 0, 0, this.hw, this.hh, 0, 'b', '1200T');
    for (const ox of [-this.hw * 0.55, 0, this.hw * 0.55]) this.H.addCap(ox, -this.hh, ox, -this.hh - R * 1.4, ox ? 12 : 18);
    this.y = this.yOpen;
  }
  pose(t) {
    const u = stroke(t / 3.2, 0.5, 0.12, 0.3);
    this.trackStroke(u);
    this.y = this.yOpen + (this.yClosed - this.yOpen) * u;
    this.H.setPose(this.env.cx, this.env.cy + this.y, 0);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    const top = cy - R - 250;
    drawBeam(ctx, cx - this.hw - 110, top, cx - this.hw - 110, cy + R + 60, 54);
    drawBeam(ctx, cx + this.hw + 110, top, cx + this.hw + 110, cy + R + 60, 54);
    drawBeam(ctx, cx - this.hw - 150, top, cx + this.hw + 150, top, 70);
    drawBeam(ctx, cx - this.hw - 150, cy + R + 60, cx + this.hw + 150, cy + R + 60, 60);
    drawGauge(ctx, cx + this.hw + 110, top + 110, 44, this.load * 0.9 + 0.05, 'bar');
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    const top = cy - R - 250;
    for (const ox of [-this.hw * 0.55, 0, this.hw * 0.55])
      drawCylinder(ctx, cx + ox, top + 20, cx + ox, cy + this.y - this.hh, 170, ox ? 26 : 36, ox ? 12 : 18, this.load);
    super.drawFront(ctx);
  }
}

class Revolver extends Machine {
  constructor(env) {
    super(env);
    this.bodyDefaults = { pinch: true, restitution: 0.05 };
    const { R } = env;
    this.rotor = this.body();
    this.rotor.addCap(-R * 0.86, 0, R * 0.86, 0, 17);
    this.rotor.addCircle(0, 0, 46);
    this.sticks = this.body();
    this.stickAngles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
    for (const a of this.stickAngles) this.sticks.addCap(Math.cos(a) * R * 1.02, Math.sin(a) * R * 1.02, Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, 15);
    this.a = 0; this._q = 0;
  }
  pose(t) {
    this.a = t * 1.7;
    this.rotor.setPose(this.env.cx, this.env.cy, this.a);
    this.sticks.setPose(this.env.cx, this.env.cy, 0);
    const q = Math.floor(this.a / (Math.PI / 3));
    if (q !== this._q) { this._q = q; this.events.push('tick'); }
    this.load = 0.5 + 0.4 * Math.sin(this.a * 3);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    for (const a of this.stickAngles) {
      const c = Math.cos(a), s = Math.sin(a);
      ctx.save(); ctx.translate(cx + c * (R + 40), cy + s * (R + 40)); ctx.rotate(a);
      drawPlate(ctx, 36, 52, 'carbon', null, '');
      ctx.restore();
    }
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    for (const a of this.stickAngles) {
      const c = Math.cos(a), s = Math.sin(a);
      drawBar(ctx, cx + c * R * 1.02, cy + s * R * 1.02, cx + c * R * 0.58, cy + s * R * 0.58, 15, 'yellow');
    }
    const c = Math.cos(this.a), s = Math.sin(this.a);
    drawBar(ctx, cx - c * R * 0.86, cy - s * R * 0.86, cx + c * R * 0.86, cy + s * R * 0.86, 17, this.env.style);
    drawHub(ctx, cx, cy, 46, this.env.style);
  }
}

function sHook(rho, segs = 8) {
  // S curve through the origin made of two arcs
  const pts = [];
  for (let k = 0; k <= segs; k++) { const a = Math.PI / 2 - (k / segs) * Math.PI * 1.3; pts.push([Math.cos(a) * rho, -rho + Math.sin(a) * rho]); }
  const pts2 = [];
  for (let k = 0; k <= segs; k++) { const a = -Math.PI / 2 - (k / segs) * Math.PI * 1.3; pts2.push([Math.cos(a) * rho, rho + Math.sin(a) * rho]); }
  return [pts, pts2];
}

class HookCrush extends Machine {
  constructor(env) {
    super(env);
    this.bodyDefaults = { pinch: true, restitution: 0.05 };
    const { R } = env;
    // both hooks turn on the centre pivot, against each other: they cross
    // everywhere in the ring, so nothing can hide from them
    this.rho = (R - 22) / 2; this.off = 0; this.rr = 14;
    this.chains = sHook(this.rho);
    this.hooks = [this.body(), this.body()];
    for (const h of this.hooks) {
      for (const ch of this.chains) for (let k = 0; k < ch.length - 1; k++) h.addCap(ch[k][0], ch[k][1], ch[k + 1][0], ch[k + 1][1], this.rr);
      h.addCircle(0, 0, 26);
    }
    this._q = 0;
  }
  pose(t) {
    const { cx, cy } = this.env;
    const a = t * 0.75;
    this.hooks[0].setPose(cx, cy, a);
    this.hooks[1].setPose(cx, cy, -a + Math.PI / 2);
    const q = Math.floor(a / Math.PI);
    if (q !== this._q) { this._q = q; this.events.push('slam'); }
    this.load = Math.abs(Math.sin(a));
  }
  drawFront(ctx) {
    for (const h of this.hooks) {
      ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.a);
      for (const ch of this.chains) {
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ch.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.strokeStyle = '#1b1f24'; ctx.lineWidth = this.rr * 2 + 4; ctx.stroke();
        ctx.strokeStyle = '#8d97a3'; ctx.lineWidth = this.rr * 2; ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = this.rr * 0.5; ctx.stroke();
        const [tx, ty] = ch[ch.length - 1];
        ctx.fillStyle = '#f2c200'; ctx.beginPath(); ctx.arc(tx, ty, this.rr * 0.9, 0, TAU); ctx.fill();
      }
      ctx.restore();
      drawHub(ctx, h.x, h.y, 30, this.env.style);
    }
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    drawBeam(ctx, cx - R - 120, cy, cx + R + 120, cy, 30);
  }
}

class Chevrons extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.a = R * 0.4; this.b = R * 0.42; this.rr = 15;
    // left V opens to the right, right V opens to the left: the pockets
    // face each other and collapse into one line
    this.V1 = this.body(); this.V1.addCap(this.a, -this.b, 0, 0, this.rr); this.V1.addCap(0, 0, this.a, this.b, this.rr); this.V1.addCircle(0, 0, 22);
    this.V2 = this.body(); this.V2.addCap(-this.a, -this.b, 0, 0, this.rr); this.V2.addCap(0, 0, -this.a, this.b, this.rr); this.V2.addCircle(0, 0, 22);
    this.V1.addCap(0, 0, -R * 1.4, 0, 14);
    this.V2.addCap(0, 0, R * 1.4, 0, 14);
    this.xo = R - 30; this.xc = 4; this.x = this.xo;
  }
  pose(t) {
    const u = stroke(t / 3.0, 0.45, 0.1, 0.38);
    this.trackStroke(u);
    const { cx, cy } = this.env;
    this.x = this.xo + (this.xc - this.xo) * u;
    this.V1.setPose(cx - this.x, cy, 0);
    this.V2.setPose(cx + this.x, cy, 0);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    drawBeam(ctx, cx - R - 220, cy - 80, cx + R + 220, cy - 80, 18);
    drawBeam(ctx, cx - R - 220, cy + 80, cx + R + 220, cy + 80, 18);
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    drawCylinder(ctx, cx - R - 230, cy, cx - this.x - 22, cy, 170, 30, 14, this.load);
    drawCylinder(ctx, cx + R + 230, cy, cx + this.x + 22, cy, 170, 30, 14, this.load);
    for (const [V, s] of [[this.V1, 1], [this.V2, -1]]) {
      drawBar(ctx, V.x + s * this.a, V.y - this.b, V.x, V.y, this.rr, this.env.style);
      drawBar(ctx, V.x, V.y, V.x + s * this.a, V.y + this.b, this.rr, this.env.style);
      drawHub(ctx, V.x, V.y, 24, 'yellow');
    }
  }
}

class CornerHooks extends Machine {
  constructor(env) {
    super(env);
    this.bodyDefaults = { pinch: true, restitution: 0.05 };
    const { R } = env;
    // four straight arms on pivots near the wall; they all swing into the
    // middle at the same moment and meet there
    this.len = R * 0.56; this.rr = 14;
    this.arms = [];
    for (let k = 0; k < 4; k++) {
      const b = this.body();
      b.addCap(0, 0, this.len, 0, this.rr);
      b.addCircle(0, 0, 24);
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      b.user.px = Math.cos(a) * R * 0.4; b.user.py = Math.sin(a) * R * 0.4; b.user.ph = a + Math.PI; b.user.dir = k % 2 ? -1 : 1;
      this.arms.push(b);
    }
    this._q = 0;
  }
  pose(t) {
    const { cx, cy } = this.env;
    const w = 2.3;
    for (const b of this.arms) b.setPose(cx + b.user.px, cy + b.user.py, b.user.dir * t * w + b.user.ph);
    const q = Math.floor((t * w) / TAU);
    if (q !== this._q) { this._q = q; this.events.push('slam'); }
    this.load = 0.5 + 0.5 * Math.cos(t * w);
  }
  drawFront(ctx) {
    for (const b of this.arms) {
      const c = Math.cos(b.a), s = Math.sin(b.a);
      const ex = b.x + c * this.len, ey = b.y + s * this.len;
      drawBar(ctx, b.x, b.y, ex, ey, this.rr, this.env.style);
      ctx.fillStyle = '#f2c200'; ctx.beginPath(); ctx.arc(ex, ey, this.rr * 0.85, 0, TAU); ctx.fill();
      drawHub(ctx, b.x, b.y, 28, this.env.style);
    }
  }
}

class PipeFork extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.bodyDefaults = { restitution: 0.05 };
    this.ph = 66; this.pl = R * 0.55;
    this.fork = this.body();
    const fx = R * 0.6, gap = this.ph + 4 + 14;
    this.fx = fx; this.gap = gap;
    this.fork.addCap(R * 0.02, -gap, fx, -gap, 14);
    this.fork.addCap(R * 0.02, gap, fx, gap, 14);
    this.fork.addCap(fx, -gap, fx, gap, 16);
    this.fork.addCap(fx, 0, R * 1.05, 0, 22);
    this.pipe = this.body(); plate(this.pipe, 0, 0, this.pl, this.ph, 0, 'r', 'Ø180');
    this.pipe.addCap(-this.pl, 0, -this.pl - R, 0, 16);
    this.xo = -R * 0.98; this.xc = fx - 16 - 4 - this.pl; this.x = this.xo;
  }
  pose(t) {
    const u = stroke(t / 2.7, 0.45, 0.12, 0.33);
    this.trackStroke(u);
    const { cx, cy } = this.env;
    this.x = this.xo + (this.xc - this.xo) * u;
    this.pipe.setPose(cx + this.x, cy, 0);
    this.fork.setPose(cx, cy, 0);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    drawBeam(ctx, cx - R - 280, cy - 120, cx - R - 280, cy + 120, 44);
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    drawCylinder(ctx, cx - R - 270, cy, cx + this.x - this.pl, cy, 150, 34, 16, this.load);
    super.drawFront(ctx);
  }
}

// ======================================================================
// GRAVITY MACHINES (balls pile up in a ring)
// ======================================================================

class HydraulicPress extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.hw = R * 0.34; this.hh = 55;
    this.yOpen = -R + 40; this.yClosed = R - 22 - this.hh;
    this.H = this.body(); plate(this.H, 0, 0, this.hw, this.hh, 0, 'b', '800T');
    this.H.addCap(0, -this.hh, 0, -this.hh - R * 2, 24);
    for (const sx of [-1, 1]) this.H.addCap(sx * (this.hw - 20), -this.hh, sx * (this.hw - 20), -this.hh - R * 2, 8);
    this.y = this.yOpen;
  }
  pose(t) {
    const u = stroke(t / 3.0, 0.5, 0.1, 0.3);
    this.trackStroke(u);
    this.y = this.yOpen + (this.yClosed - this.yOpen) * u;
    this.H.setPose(this.env.cx, this.env.cy + this.y, 0);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    const top = cy - R - 260;
    drawBeam(ctx, cx - R - 60, top, cx - R - 60, cy + R + 80, 60);
    drawBeam(ctx, cx + R + 60, top, cx + R + 60, cy + R + 80, 60);
    drawBeam(ctx, cx - R - 100, top, cx + R + 100, top, 80);
    drawBeam(ctx, cx - R - 100, cy + R + 80, cx + R + 100, cy + R + 80, 70);
    drawGauge(ctx, cx - R - 60, top + 120, 44, this.load * 0.9 + 0.05, 'MPa');
  }
  drawFront(ctx) {
    const { cx, cy } = this.env;
    const top = cy - this.env.R - 260;
    drawCylinder(ctx, cx, top + 30, cx, cy + this.y - this.hh, 150, 48, 24, this.load);
    for (const s of [-1, 1]) drawBar(ctx, cx + s * (this.hw - 20), top + 40, cx + s * (this.hw - 20), cy + this.y - this.hh, 8, 'steel');
    super.drawFront(ctx);
  }
}

class GearCrusher extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.rg = 58; this.th = 14; this.teeth = 12;
    this.sep = this.rg * 2 + this.th;
    // low enough that the teeth sweep the floor: no ball can sit under them
    this.gy = Math.sqrt(R * R - (this.sep / 2) ** 2) - (this.rg + this.th) - 3;
    this.g1 = this.body(); this.g2 = this.body();
    for (const g of [this.g1, this.g2]) {
      g.addCircle(0, 0, this.rg);
      for (let k = 0; k < this.teeth; k++) {
        const a = ((k + 0.27) / this.teeth) * TAU;
        g.addBox(Math.cos(a) * (this.rg + this.th / 2 - 1), Math.sin(a) * (this.rg + this.th / 2 - 1), this.th / 2 + 1, 6.5, a, 2);
      }
    }
    this._q = 0; this.a = 0;
  }
  pose(t) {
    const { cx, cy } = this.env;
    this.a = t * 2.2;
    this.g1.setPose(cx - this.sep / 2, cy + this.gy, this.a);
    this.g2.setPose(cx + this.sep / 2, cy + this.gy, -this.a + Math.PI / this.teeth);
    const q = Math.floor(this.a / (TAU / this.teeth));
    if (q !== this._q) { this._q = q; this.events.push('tick'); }
    this.load = 0.6;
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    // motor and belt outside the ring
    const mx = cx + R + 150, my = cy + this.gy + 160;
    ctx.strokeStyle = '#0e1013'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(cx + this.sep / 2, cy + this.gy - 26); ctx.lineTo(mx, my - 40); ctx.moveTo(cx + this.sep / 2, cy + this.gy + 26); ctx.lineTo(mx, my + 40); ctx.stroke();
    ctx.save(); ctx.translate(mx, my); drawPlate(ctx, 90, 70, 'green', null, '75 kW'); ctx.restore();
    drawHub(ctx, mx, my, 40, 'steel');
  }
  drawFront(ctx) {
    for (const g of [this.g1, this.g2]) {
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a + (0.27 / this.teeth) * TAU - (0.12 / this.teeth) * TAU);
      drawGear(ctx, this.rg, this.teeth, this.th, this.env.style);
      ctx.restore();
    }
  }
}

class Guillotine extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.hw = R * 0.3; this.hh = 34; this.tilt = 0.1;
    const floor = Math.sqrt(R * R - (this.hw + 4) ** 2);
    this.yOpen = -R * 0.55; this.yClosed = floor - this.hh - Math.sin(this.tilt) * this.hw + 6;
    this.B = this.body(); plate(this.B, 0, 0, this.hw, this.hh, 0, 'b', '');
    this.B.addBox(0, -70, this.hw * 0.6, 34, 0, 4); // drop weight
    this.B.addCap(0, -104, 0, -104 - R * 2, 5);       // hoist chain
    this.y = this.yOpen;
  }
  pose(t) {
    const p = fract(t / 2.6);
    let u;
    if (p < 0.55) u = 1 - smooth(p / 0.55);          // slow lift (u = 1 means down)
    else if (p < 0.7) u = 0;                         // hang at top
    else if (p < 0.8) { const f = (p - 0.7) / 0.1; u = f * f; } // drop
    else u = 1;                                      // rest on the block
    this.trackStroke(u);
    this.y = this.yOpen + (this.yClosed - this.yOpen) * u;
    this.B.setPose(this.env.cx, this.env.cy + this.y, this.tilt);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    for (const s of [-1, 1]) drawBeam(ctx, cx + s * (this.hw + 40), cy - R - 230, cx + s * (this.hw + 40), cy + R + 40, 36);
    drawBeam(ctx, cx - this.hw - 80, cy - R - 230, cx + this.hw + 80, cy - R - 230, 60);
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    ctx.save(); ctx.translate(cx, cy + this.y); ctx.rotate(this.tilt);
    // hoist chain + drop weight
    ctx.strokeStyle = '#9aa3ad'; ctx.lineWidth = 6; ctx.setLineDash([12, 6]);
    ctx.beginPath(); ctx.moveTo(0, -104); ctx.lineTo(0, -104 - R * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(0, -70); drawPlate(ctx, this.hw * 0.6, 34, 'carbon', null, '2 t'); ctx.restore();
    drawPlate(ctx, this.hw, this.hh, 'steel', null, '');
    const g = ctx.createLinearGradient(0, this.hh - 14, 0, this.hh);
    g.addColorStop(0, '#9aa4ae'); g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g; ctx.fillRect(-this.hw, this.hh - 14, this.hw * 2, 14);
    ctx.restore();
  }
}

class TripHammer extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.px = R * 0.95; this.py = R * 0.12;
    const headH = 46, headW = 64, hx = -R * 0.04;
    const floorAt = (x) => Math.sqrt(R * R - x * x);
    const bottom = Math.min(floorAt(hx - headW), floorAt(hx + headW)) - 3;
    const hy = bottom - headH;
    this.L = Math.hypot(hx - this.px, hy - this.py);
    this.down = Math.atan2(hy - this.py, hx - this.px);
    this.up = this.down + 0.85;
    this.arm = this.body();
    this.arm.addCap(0, 0, this.L - headW * 0.4, 0, 16);
    this.arm.addBox(this.L, 0, headW, headH, -this.down + Math.PI, 4);
    this.headW = headW; this.headH = headH;
    this.ang = this.down;
  }
  pose(t) {
    const u = camDrop(t / 2.0, 0.6, 0.1, 0.09);
    this.trackStroke(1 - u);
    const { cx, cy } = this.env;
    this.ang = this.down + (this.up - this.down) * u;
    this.arm.setPose(cx + this.px, cy + this.py, this.ang);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    drawBeam(ctx, cx + this.px, cy + this.py, cx + this.px + 40, cy + R + 120, 60);
    drawBeam(ctx, cx + this.px - 120, cy + R + 120, cx + this.px + 160, cy + R + 120, 50);
    ctx.save(); ctx.translate(cx + this.px + 40, cy + this.py - 150); ctx.rotate(this.ang * 3);
    drawGear(ctx, 46, 10, 10, 'steel'); ctx.restore();
    ctx.save(); ctx.translate(cx - R * 0.04, cy + R + 70); drawPlate(ctx, 120, 40, 'carbon', null, 'ÖRS'); ctx.restore();
  }
  drawFront(ctx) {
    const a = this.arm;
    const c = Math.cos(a.a), s = Math.sin(a.a);
    drawBar(ctx, a.x, a.y, a.x + c * (this.L - this.headW * 0.4), a.y + s * (this.L - this.headW * 0.4), 16, 'carbon');
    ctx.save(); ctx.translate(a.x + c * this.L, a.y + s * this.L); ctx.rotate(a.a - this.down + Math.PI);
    drawPlate(ctx, this.headW, this.headH, this.env.style, 'b', '');
    ctx.restore();
    drawHub(ctx, a.x, a.y, 40, this.env.style);
  }
}

class Scissors extends Machine {
  constructor(env) {
    super(env);
    this.bodyDefaults = { pinch: true, restitution: 0.05 };
    const { R } = env;
    // two long blades on one pivot turning against each other: wherever they
    // cross, whatever is between them is cut. They sweep the whole ring, so
    // no ball can hide from them.
    this.len = R - 40; this.rr = 13;
    this.b1 = this.body(); this.b1.addCap(-this.len * 0.28, 0, this.len, 0, this.rr);
    this.b2 = this.body(); this.b2.addCap(-this.len * 0.28, 0, this.len, 0, this.rr);
    this.hub = this.body(); this.hub.addCircle(0, 0, 34);
    this.a1 = 0; this.a2 = 0; this._q = 0;
  }
  pose(t) {
    const { cx, cy } = this.env;
    const w = 1.25;
    this.a1 = Math.PI / 2 + w * t;
    this.a2 = Math.PI / 2 - w * t;
    this.b1.setPose(cx, cy, this.a1);
    this.b2.setPose(cx, cy, this.a2);
    this.hub.setPose(cx, cy, 0);
    const q = Math.floor((w * t) / (Math.PI / 2));
    if (q !== this._q) { this._q = q; if (q % 2 === 0) this.events.push('slam'); }
    this.load = Math.abs(Math.cos(w * t));
  }
  drawFront(ctx) {
    for (const [b, s] of [[this.b2, -1], [this.b1, 1]]) {
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
      ctx.beginPath();
      ctx.moveTo(-this.len * 0.28, -this.rr - 6); ctx.lineTo(this.len + this.rr, -s * this.rr * 0.15); ctx.lineTo(this.len + this.rr, s * this.rr); ctx.lineTo(-this.len * 0.28, this.rr + 6); ctx.closePath();
      const g = ctx.createLinearGradient(0, -this.rr, 0, this.rr);
      g.addColorStop(0, s > 0 ? '#eef2f5' : '#69727b'); g.addColorStop(0.5, '#aeb7c0'); g.addColorStop(1, s > 0 ? '#5e666e' : '#f3f6f8');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      // sharpened edge
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, s * (this.rr - 2)); ctx.lineTo(this.len + this.rr, s * (this.rr - 1)); ctx.stroke();
      ctx.restore();
    }
    drawHub(ctx, this.hub.x, this.hub.y, 36, this.env.style);
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    ctx.save(); ctx.translate(cx, cy + R + 80); drawPlate(ctx, 170, 44, 'carbon', null, 'MAKAS 90T'); ctx.restore();
    drawBeam(ctx, cx, cy, cx, cy + R + 60, 50);
  }
}

class StampMill extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.hw = 40; this.hh = 38; this.lift = 250;
    this.stamps = [];
    for (const [k, ox] of [[0, -R * 0.32], [1, 0], [2, R * 0.32]].map(([k, o]) => [k, o])) {
      const b = this.body();
      b.addBox(0, 0, this.hw, this.hh, 0, 3);
      b.shapes[0].face = 'b';
      b.addCap(0, -this.hh, 0, -this.hh - 760, 12);
      const floor = Math.sqrt(R * R - (Math.abs(ox) + this.hw) ** 2);
      b.user = { ox, k, yDown: floor - 2 - this.hh, y: 0 };
      this.stamps.push(b);
    }
  }
  pose(t) {
    const { cx, cy } = this.env;
    let any = 0;
    for (const b of this.stamps) {
      const u = camDrop(t / 2.1 + b.user.k / 3, 0.55, 0.12, 0.08);
      b.user.y = b.user.yDown - u * this.lift;
      b.setPose(cx + b.user.ox, cy + b.user.y, 0);
      const was = b.user.u || 0;
      if (was > 0.02 && u <= 0.02) this.events.push('slam');
      b.user.u = u; any = Math.max(any, u);
    }
    this.load = any;
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    const top = cy - R - 200;
    drawBeam(ctx, cx - R * 0.7, top, cx - R * 0.7, cy - R * 0.6, 40);
    drawBeam(ctx, cx + R * 0.7, top, cx + R * 0.7, cy - R * 0.6, 40);
    drawBeam(ctx, cx - R * 0.8, top, cx + R * 0.8, top, 46);
  }
  drawFront(ctx) {
    const { cx, cy, R } = this.env;
    const camY = cy - R - 120;
    drawBar(ctx, cx - R * 0.7, camY, cx + R * 0.7, camY, 10, 'steel');
    for (const b of this.stamps) {
      drawBar(ctx, b.x, b.y - this.hh, b.x, b.y - this.hh - 760, 12, 'steel');
      ctx.save(); ctx.translate(b.x, b.y - this.hh - 140); drawPlate(ctx, 22, 16, 'yellow', null, ''); ctx.restore();
      ctx.save(); ctx.translate(b.x, b.y); drawPlate(ctx, this.hw, this.hh, this.env.style, 'b', ''); ctx.restore();
      ctx.save(); ctx.translate(b.x + 34, camY); ctx.rotate(-(b.user.u || 0) * 2.2);
      ctx.fillStyle = '#5b636c'; ctx.beginPath(); ctx.ellipse(18, 0, 30, 12, 0, 0, TAU); ctx.fill(); ctx.restore();
      drawHub(ctx, b.x + 34, camY, 14, 'steel');
    }
  }
}

class Metronome extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.py = R - 36; this.len = R * 0.8; this.amp = 1.32;
    this.arm = this.body();
    this.arm.addCap(0, 0, 0, -this.len, 16);
    this.arm.addBox(0, -this.len * 0.62, 44, 28, 0, 4);
    this.arm.addCircle(0, 0, 34);
    this.ang = 0; this._s = 0;
  }
  pose(t) {
    const w = TAU / 2.8;
    this.ang = this.amp * Math.sin(w * t);
    const { cx, cy } = this.env;
    this.arm.setPose(cx, cy + this.py, this.ang);
    const s = Math.sign(Math.cos(w * t));
    if (s !== this._s) { this._s = s; this.events.push('slam'); }
    this.load = Math.abs(Math.sin(w * t));
  }
  drawFront(ctx) {
    const a = this.arm, c = Math.cos(a.a), s = Math.sin(a.a);
    const tx = a.x + s * this.len, ty = a.y - c * this.len;
    drawBar(ctx, a.x, a.y, tx, ty, 16, this.env.style);
    ctx.save(); ctx.translate(a.x + s * this.len * 0.62, a.y - c * this.len * 0.62); ctx.rotate(a.a);
    drawPlate(ctx, 44, 28, 'yellow', null, '50kg'); ctx.restore();
    drawHub(ctx, a.x, a.y, 36, 'steel');
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    ctx.save(); ctx.translate(cx, cy + R + 70); drawPlate(ctx, 160, 46, 'carbon', null, 'SARKAÇ'); ctx.restore();
  }
}

// ======================================================================
// STUDIO MACHINES
// ======================================================================

class SpinBlades extends Machine {
  constructor(env) {
    super(env);
    const { R } = env;
    this.len = R * 0.78;
    this.rot = this.body({ crush: false, cut: true });
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; this.rot.addCap(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * this.len, Math.sin(a) * this.len, 9); }
    this.rot.addCircle(0, 0, 34);
    this.a = 0;
  }
  pose(t) { this.a = t * 1.3; this.rot.setPose(this.env.cx, this.env.cy, this.a); this.load = 0.5; }
  drawFront(ctx) {
    const b = this.rot;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
    for (let k = 0; k < 3; k++) {
      ctx.save(); ctx.rotate((k / 3) * TAU);
      ctx.beginPath(); ctx.moveTo(20, -14); ctx.lineTo(this.len + 6, -3); ctx.lineTo(this.len + 10, 4); ctx.lineTo(20, 14); ctx.closePath();
      const g = ctx.createLinearGradient(0, -14, 0, 14); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#9aa5b0'); g.addColorStop(1, '#4b535b');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    drawHub(ctx, b.x, b.y, 36, this.env.style);
  }
}

class SwingCrush extends Machine {
  constructor(env) {
    super(env);
    this.bodyDefaults = { pinch: true, restitution: 0.2 };
    const { R } = env;
    // a wrecking ball on an arm from the centre. Its path runs 8 px from the
    // wall, so every ball it meets near the wall is crushed against it.
    this.br = 74; this.L = R - this.br - 8;
    this.arm = this.body();
    this.arm.addCap(0, 0, 0, this.L - this.br, 15);
    this.arm.addCircle(0, this.L, this.br);
    this.arm.addCircle(0, 0, 30);
    this.ang = 0; this._s = 0; this.amp = 1.35;
  }
  pose(t) {
    const w = TAU / 3.2;
    this.ang = -this.amp * Math.sin(w * t);
    const { cx, cy } = this.env;
    this.arm.setPose(cx, cy, this.ang);
    const s = Math.sign(Math.cos(w * t));
    if (s !== this._s) { this._s = s; this.events.push('slam'); }
    this.load = Math.abs(Math.cos(w * t));
  }
  drawBack(ctx) {
    const { cx, cy, R } = this.env;
    drawBeam(ctx, cx, cy - R - 120, cx, cy, 40);
    drawBeam(ctx, cx - 200, cy - R - 120, cx + 200, cy - R - 120, 50);
  }
  drawFront(ctx) {
    const a = this.arm, c = Math.cos(a.a), s = Math.sin(a.a);
    const bx = a.x - s * this.L, by = a.y + c * this.L;
    drawBar(ctx, a.x, a.y, bx, by, 15, 'carbon');
    const g = ctx.createRadialGradient(bx - this.br * 0.35, by - this.br * 0.35, this.br * 0.1, bx, by, this.br);
    g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.35, '#8a939c'); g.addColorStop(1, '#1d2126');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, this.br, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#f2c200'; ctx.beginPath(); ctx.arc(bx, by, this.br * 0.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#16181b'; ctx.font = '800 22px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('5t', bx, by + 1);
    drawHub(ctx, a.x, a.y, 34, this.env.style);
  }
}

export const MACHINES = {
  // zero gravity
  twinPress: { name: 'Çift Pres', desc: 'İki hidrolik koç ortada çarpışır', make: (e) => new TwinPress(e) },
  quadSmash: { name: 'Dörtlü Kapan', desc: 'Dört plaka köşelerden kapanır', make: (e) => new QuadSmash(e) },
  bigPress: { name: 'Dev Pres', desc: 'Tek dev pres kafası aşağı iner', make: (e) => new BigPress(e) },
  revolver: { name: 'Döner Kol', desc: 'Dönen kol topları sabit çubuklara sıkıştırır', make: (e) => new Revolver(e) },
  hookCrush: { name: 'Kanca Çarkı', desc: 'İki S kanca birbirinin içinden geçer', make: (e) => new HookCrush(e) },
  chevrons: { name: 'Şevron', desc: 'İki V gövde süpürüp kesişir', make: (e) => new Chevrons(e) },
  cornerHooks: { name: 'Köşe Kolları', desc: 'Dört kol köşelerden dönüp ortada buluşur', make: (e) => new CornerHooks(e) },
  pipeFork: { name: 'Boru & Çatal', desc: 'Boru çatalın içine kayar', make: (e) => new PipeFork(e) },
  // gravity
  hydraulic: { name: 'Hidrolik Pres', desc: 'Üstten inen 800 tonluk pres', make: (e) => new HydraulicPress(e) },
  gears: { name: 'Dişli Kırıcı', desc: 'Birbirine dönen iki dişli', make: (e) => new GearCrusher(e) },
  guillotine: { name: 'Giyotin', desc: 'Yavaş kalkar, serbest düşer', make: (e) => new Guillotine(e) },
  tripHammer: { name: 'Şahmerdan', desc: 'Kam kaldırır, çekiç örse düşer', make: (e) => new TripHammer(e) },
  scissors: { name: 'Dev Makas', desc: 'İki bıçak kapanır', make: (e) => new Scissors(e) },
  stampMill: { name: 'Tokmak Değirmeni', desc: 'Üç tokmak sırayla düşer', make: (e) => new StampMill(e) },
  metronome: { name: 'Sarkaç', desc: 'Ters sarkaç zemini süpürür', make: (e) => new Metronome(e) },
  // studio
  blades: { name: 'Dönen Bıçaklar', desc: 'Bıçağa değen top ikiye bölünür', make: (e) => new SpinBlades(e) },
  swing: { name: 'Sallanan Ezici', desc: 'Sarkaç çekiç duvara vurur', make: (e) => new SwingCrush(e) },
};

export const FLOAT_MACHINES = ['twinPress', 'quadSmash', 'bigPress', 'revolver', 'hookCrush', 'chevrons', 'cornerHooks', 'pipeFork'];
export const HEAP_MACHINES = ['hydraulic', 'gears', 'guillotine', 'tripHammer', 'scissors', 'stampMill', 'metronome'];
