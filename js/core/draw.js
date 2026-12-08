// Drawing helpers: ball sprites, industrial metal parts, arena, background.

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- palettes
export const PALETTES = {
  rainbow: { name: 'Gökkuşağı', hue: (g, k) => (k * 37 + g * 0) % 360, sat: 85, light: 56 },
  fire: { name: 'Ateş', hue: (g, k) => [0, 12, 24, 36, 48][k % 5], sat: 92, light: 54 },
  ocean: { name: 'Okyanus', hue: (g, k) => [185, 200, 215, 230, 170][k % 5], sat: 80, light: 54 },
  candy: { name: 'Şeker', hue: (g, k) => [320, 290, 200, 160, 50][k % 5], sat: 75, light: 68 },
  lime: { name: 'Asit', hue: (g, k) => [90, 110, 70, 140, 60][k % 5], sat: 90, light: 52 },
  mono: { name: 'Tek renk', hue: () => 205, sat: 85, light: 58 },
  white: { name: 'Beyaz', hue: () => 0, sat: 0, light: 92 },
};

// ---------------------------------------------------------------- ball sprites
const spriteCache = new Map();
let spriteCount = 0;

function mkCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function ballSprite(style, hue, sat, light, px) {
  const size = Math.max(4, Math.min(256, Math.round(px)));
  const hq = Math.round(hue / 6) * 6;
  const key = style + '|' + hq + '|' + sat + '|' + light + '|' + size;
  let s = spriteCache.get(key);
  if (s) return s;
  if (spriteCount > 1500) { spriteCache.clear(); spriteCount = 0; }
  const pad = style === 'neon' ? Math.ceil(size * 0.35) : 1;
  const W = size + pad * 2;
  const c = mkCanvas(W, W);
  const g = c.getContext('2d');
  const r = size / 2, cx = W / 2, cy = W / 2;
  const col = (l, a = 1, sa = sat) => `hsla(${hq},${sa}%,${Math.max(0, Math.min(100, l))}%,${a})`;
  if (style === 'glossy') {
    const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.05, cx, cy, r);
    gr.addColorStop(0, col(light + 34));
    gr.addColorStop(0.35, col(light + 4));
    gr.addColorStop(0.85, col(light - 16));
    gr.addColorStop(1, col(light - 30));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.beginPath(); g.ellipse(cx - r * 0.33, cy - r * 0.42, r * 0.26, r * 0.15, -0.6, 0, TAU); g.fill();
  } else if (style === 'flat') {
    g.fillStyle = col(light); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.lineWidth = Math.max(1, r * 0.12); g.strokeStyle = col(light - 22);
    g.beginPath(); g.arc(cx, cy, r - g.lineWidth / 2, 0, TAU); g.stroke();
  } else if (style === 'neon') {
    g.shadowColor = col(60, 1, 100); g.shadowBlur = pad * 1.4;
    g.lineWidth = Math.max(1.5, r * 0.22); g.strokeStyle = col(70, 1, 100);
    g.beginPath(); g.arc(cx, cy, r * 0.82, 0, TAU); g.stroke();
    g.shadowBlur = 0; g.fillStyle = col(50, 0.25, 100);
    g.beginPath(); g.arc(cx, cy, r * 0.7, 0, TAU); g.fill();
  } else if (style === 'marble') {
    const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r);
    gr.addColorStop(0, col(light + 28)); gr.addColorStop(1, col(light - 18));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
    g.strokeStyle = col(light + 38, 0.55); g.lineWidth = Math.max(1, r * 0.12);
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      const a0 = (hq + k * 120) * 0.0174;
      for (let t = -1; t <= 1.01; t += 0.1) {
        const xx = cx + t * r, yy = cy + Math.sin(t * 3 + a0) * r * 0.35 + (k - 1) * r * 0.45;
        t === -1 ? g.moveTo(xx, yy) : g.lineTo(xx, yy);
      }
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath(); g.arc(cx - r * 0.35, cy - r * 0.38, r * 0.16, 0, TAU); g.fill();
  } else if (style === 'glass') {
    const gr = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
    gr.addColorStop(0, col(light + 10, 0.18)); gr.addColorStop(0.8, col(light, 0.35)); gr.addColorStop(1, col(light + 25, 0.9));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = Math.max(1, r * 0.1);
    g.beginPath(); g.arc(cx, cy, r * 0.72, -2.6, -1.6); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath(); g.arc(cx + r * 0.38, cy + r * 0.4, r * 0.09, 0, TAU); g.fill();
  } else if (style === 'pixel') {
    const n = 8, cs = size / n;
    for (let iy = 0; iy < n; iy++) for (let ix = 0; ix < n; ix++) {
      const dx = (ix + 0.5) / n * 2 - 1, dy = (iy + 0.5) / n * 2 - 1;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      const l = d > 0.62 ? light - 22 : (dx < -0.2 && dy < -0.2 ? light + 26 : light);
      g.fillStyle = col(l);
      g.fillRect(pad + ix * cs, pad + iy * cs, Math.ceil(cs), Math.ceil(cs));
    }
  } else { // metal
    const gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    gr.addColorStop(0, '#f4f6f8'); gr.addColorStop(0.45, col(light - 10, 1, 25)); gr.addColorStop(1, '#2a2f36');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  }
  s = { c, pad, size };
  spriteCache.set(key, s); spriteCount++;
  return s;
}

export function drawBall(ctx, x, y, r, style, hue, sat, light, scalePx) {
  const s = ballSprite(style, hue, sat, light, r * 2 * scalePx);
  const k = (r * 2) / s.size;
  ctx.drawImage(s.c, x - r - s.pad * k, y - r - s.pad * k, (s.size + s.pad * 2) * k, (s.size + s.pad * 2) * k);
}

// ---------------------------------------------------------------- metal
export const RAM_STYLES = {
  steel: { name: 'Çelik', base: [205, 8, 52], face: 'hazard' },
  yellow: { name: 'Endüstri sarısı', base: [46, 92, 50], face: 'steel' },
  red: { name: 'Pres kırmızısı', base: [2, 70, 44], face: 'hazard' },
  carbon: { name: 'Karbon', base: [220, 10, 18], face: 'hazard' },
  copper: { name: 'Bakır', base: [24, 62, 46], face: 'steel' },
  green: { name: 'Makine yeşili', base: [150, 30, 36], face: 'hazard' },
};

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${Math.max(0, Math.min(100, l))}%,${a})`;

function metalGrad(ctx, x0, y0, x1, y1, base) {
  const [h, s, l] = base;
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, hsl(h, s, l - 22));
  g.addColorStop(0.18, hsl(h, s, l + 18));
  g.addColorStop(0.32, hsl(h, s, l + 4));
  g.addColorStop(0.7, hsl(h, s, l - 6));
  g.addColorStop(1, hsl(h, s, l - 26));
  return g;
}

export function bolt(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
  g.addColorStop(0, '#f3f5f7'); g.addColorStop(0.6, '#8b939c'); g.addColorStop(1, '#3a4048');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = r * 0.25;
  ctx.beginPath(); ctx.moveTo(x - r * 0.5, y); ctx.lineTo(x + r * 0.5, y); ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };

function hazard(ctx, x, y, w, h, vertical) {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#f2c200'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#16181b';
  const step = vertical ? w * 1.4 + 8 : h * 1.4 + 8;
  const L = Math.max(w, h) + Math.min(w, h) * 2;
  for (let s = -Math.min(w, h) * 2; s < L; s += step * 2) {
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(x, y + s); ctx.lineTo(x + w, y + s - w); ctx.lineTo(x + w, y + s - w + step); ctx.lineTo(x, y + s + step);
    } else {
      ctx.moveTo(x + s, y); ctx.lineTo(x + s + h, y + h); ctx.lineTo(x + s + h + step, y + h); ctx.lineTo(x + s + step, y);
    }
    ctx.fill();
  }
  ctx.restore();
}

// Box in its own frame centred at 0,0. face: 'l','r','t','b' gets the
// striking plate.
export function drawPlate(ctx, hw, hh, style, face, label) {
  const st = RAM_STYLES[style] || RAM_STYLES.steel;
  const horiz = hw > hh;
  ctx.fillStyle = horiz ? metalGrad(ctx, 0, -hh, 0, hh, st.base) : metalGrad(ctx, -hw, 0, hw, 0, st.base);
  roundRect(ctx, -hw, -hh, hw * 2, hh * 2, Math.min(hw, hh) * 0.12);
  ctx.fill();
  // bevel
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.moveTo(-hw + 3, hh - 3); ctx.lineTo(-hw + 3, -hh + 3); ctx.lineTo(hw - 3, -hh + 3); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath(); ctx.moveTo(hw - 2, -hh + 3); ctx.lineTo(hw - 2, hh - 2); ctx.lineTo(-hw + 3, hh - 2); ctx.stroke();
  // ribs
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3;
  const ribs = Math.max(1, Math.floor((horiz ? hw : hh) / 45));
  for (let k = 1; k < ribs; k++) {
    const t = -1 + (2 * k) / ribs;
    ctx.beginPath();
    if (horiz) { ctx.moveTo(t * hw, -hh * 0.55); ctx.lineTo(t * hw, hh * 0.55); }
    else { ctx.moveTo(-hw * 0.55, t * hh); ctx.lineTo(hw * 0.55, t * hh); }
    ctx.stroke();
  }
  // striking face
  const fs = Math.min(hw, hh) * 0.34;
  if (face) {
    if (st.face === 'hazard') {
      if (face === 'l') hazard(ctx, -hw, -hh, fs, hh * 2, true);
      if (face === 'r') hazard(ctx, hw - fs, -hh, fs, hh * 2, true);
      if (face === 't') hazard(ctx, -hw, -hh, hw * 2, fs, false);
      if (face === 'b') hazard(ctx, -hw, hh - fs, hw * 2, fs, false);
    } else {
      ctx.fillStyle = metalGrad(ctx, -hw, -hh, hw, hh, [210, 6, 70]);
      if (face === 'l') ctx.fillRect(-hw, -hh, fs, hh * 2);
      if (face === 'r') ctx.fillRect(hw - fs, -hh, fs, hh * 2);
      if (face === 't') ctx.fillRect(-hw, -hh, hw * 2, fs);
      if (face === 'b') ctx.fillRect(-hw, hh - fs, hw * 2, fs);
    }
  }
  // bolts
  const br = Math.max(3, Math.min(hw, hh) * 0.11);
  const bx = hw - br * 2.6, by = hh - br * 2.6;
  if (bx > br && by > br) { bolt(ctx, -bx, -by, br); bolt(ctx, bx, -by, br); bolt(ctx, -bx, by, br); bolt(ctx, bx, by, br); }
  if (label && Math.min(hw, hh) > 22) {
    ctx.save();
    if (!horiz) ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(20,22,26,0.75)';
    const lw = Math.min(Math.max(hw, hh) * 0.7, 120), lh = Math.min(hw, hh) * 0.55;
    roundRect(ctx, -lw / 2, -lh / 2, lw, lh, 4); ctx.fill();
    ctx.fillStyle = '#e8edf2'; ctx.font = `700 ${Math.round(lh * 0.62)}px Rajdhani, Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 1);
    ctx.restore();
  }
}

// Steel bar (capsule) from (ax,ay) to (bx,by) with radius r.
export function drawBar(ctx, ax, ay, bx, by, r, style) {
  const st = RAM_STYLES[style] || RAM_STYLES.steel;
  const L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(a);
  ctx.fillStyle = metalGrad(ctx, 0, -r, 0, r, st.base);
  roundRect(ctx, -r, -r, L + 2 * r, 2 * r, r); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.restore();
}

export function drawHub(ctx, x, y, r, style) {
  const st = RAM_STYLES[style] || RAM_STYLES.steel;
  const [h, s, l] = st.base;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, hsl(h, s, l + 25)); g.addColorStop(0.7, hsl(h, s, l - 5)); g.addColorStop(1, hsl(h, s, l - 28));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  const n = r > 30 ? 6 : 4;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    bolt(ctx, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, Math.max(2.5, r * 0.11));
  }
  ctx.fillStyle = '#1b1f24'; ctx.beginPath(); ctx.arc(x, y, r * 0.22, 0, TAU); ctx.fill();
}

// Gear in its own frame.
export function drawGear(ctx, R, teeth, toothH, style) {
  const st = RAM_STYLES[style] || RAM_STYLES.steel;
  const [h, s, l] = st.base;
  ctx.beginPath();
  for (let k = 0; k < teeth; k++) {
    const a0 = (k / teeth) * TAU, aw = TAU / teeth;
    const p = [
      [a0, R], [a0 + aw * 0.12, R + toothH], [a0 + aw * 0.42, R + toothH], [a0 + aw * 0.54, R], [a0 + aw, R],
    ];
    for (const [a, rr] of p) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  const g = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R + toothH);
  g.addColorStop(0, hsl(h, s, l + 22)); g.addColorStop(0.75, hsl(h, s, l - 4)); g.addColorStop(1, hsl(h, s, l - 24));
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  // web cut-outs
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    ctx.beginPath(); ctx.arc(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55, R * 0.16, 0, TAU); ctx.fill();
  }
  drawHub(ctx, 0, 0, R * 0.32, style);
}

// Hydraulic cylinder: barrel fixed at (ax,ay) pointing to (bx,by) where the
// rod meets the ram. barrelLen is fixed; rod fills the rest.
export function drawCylinder(ctx, ax, ay, bx, by, barrelLen, barrelR, rodR, pressure = 0) {
  const L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
  ctx.save();
  ctx.translate(ax, ay); ctx.rotate(a);
  // rod (chrome)
  const rg = ctx.createLinearGradient(0, -rodR, 0, rodR);
  rg.addColorStop(0, '#5d646c'); rg.addColorStop(0.25, '#ffffff'); rg.addColorStop(0.45, '#c9d0d6'); rg.addColorStop(0.8, '#7b838b'); rg.addColorStop(1, '#3d4349');
  ctx.fillStyle = rg; ctx.fillRect(barrelLen - 4, -rodR, Math.max(0, L - barrelLen + 4), rodR * 2);
  // rod end clevis
  ctx.fillStyle = '#4a5058'; roundRect(ctx, L - rodR * 1.6, -rodR * 1.35, rodR * 1.6, rodR * 2.7, 3); ctx.fill();
  // barrel
  ctx.fillStyle = metalGrad(ctx, 0, -barrelR, 0, barrelR, [210, 10, 30]);
  roundRect(ctx, 0, -barrelR, barrelLen, barrelR * 2, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  // end caps + tie rods
  ctx.fillStyle = metalGrad(ctx, 0, -barrelR * 1.18, 0, barrelR * 1.18, [210, 8, 42]);
  ctx.fillRect(0, -barrelR * 1.18, barrelR * 0.5, barrelR * 2.36);
  ctx.fillRect(barrelLen - barrelR * 0.5, -barrelR * 1.18, barrelR * 0.5, barrelR * 2.36);
  ctx.strokeStyle = 'rgba(200,205,210,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -barrelR * 0.92); ctx.lineTo(barrelLen, -barrelR * 0.92);
  ctx.moveTo(0, barrelR * 0.92); ctx.lineTo(barrelLen, barrelR * 0.92); ctx.stroke();
  bolt(ctx, barrelR * 0.25, -barrelR * 0.92, 3.5); bolt(ctx, barrelR * 0.25, barrelR * 0.92, 3.5);
  bolt(ctx, barrelLen - barrelR * 0.25, -barrelR * 0.92, 3.5); bolt(ctx, barrelLen - barrelR * 0.25, barrelR * 0.92, 3.5);
  // warning label
  ctx.fillStyle = '#f2c200'; ctx.fillRect(barrelLen * 0.4, -barrelR * 0.45, barrelLen * 0.22, barrelR * 0.9);
  ctx.fillStyle = '#111'; ctx.font = `800 ${Math.round(barrelR * 0.5)}px Arial`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('!', barrelLen * 0.51, 1);
  // hoses
  ctx.strokeStyle = '#111418'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(barrelR * 0.9, -barrelR * 1.1); ctx.bezierCurveTo(barrelR * 0.9, -barrelR * 2.6, barrelLen * 0.6, -barrelR * 2.8, barrelLen - barrelR, -barrelR * 1.1); ctx.stroke();
  ctx.strokeStyle = pressure > 0.5 ? '#ff5a3c' : '#2a2f36'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(barrelR * 0.9, -barrelR * 1.1); ctx.bezierCurveTo(barrelR * 0.9, -barrelR * 2.6, barrelLen * 0.6, -barrelR * 2.8, barrelLen - barrelR, -barrelR * 1.1); ctx.stroke();
  ctx.restore();
}

// Steel I-beam column between two points.
export function drawBeam(ctx, ax, ay, bx, by, w) {
  const L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
  ctx.save(); ctx.translate(ax, ay); ctx.rotate(a);
  ctx.fillStyle = metalGrad(ctx, 0, -w / 2, 0, w / 2, [212, 12, 26]);
  ctx.fillRect(0, -w / 2, L, w);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, -w * 0.18, L, w * 0.36);
  ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(0, -w / 2, L, 2);
  for (let s = w * 0.4; s < L - 4; s += w * 1.1) { bolt(ctx, s, -w * 0.34, 2.6); bolt(ctx, s, w * 0.34, 2.6); }
  ctx.restore();
}

export function drawGauge(ctx, x, y, r, value, label) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#1a1d22'; ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
  g.addColorStop(0, '#fbfbf6'); g.addColorStop(1, '#cfd2cb');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = r * 0.12;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.78, -Math.PI * 0.05 - 0.6, -Math.PI * 0.05 + 0.15 + 0.6 * 0); ctx.stroke();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1.5;
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); ctx.lineTo(Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66); ctx.stroke();
  }
  const a = Math.PI * 0.75 + Math.max(0, Math.min(1, value)) * Math.PI * 1.5;
  ctx.strokeStyle = '#b3201a'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, TAU); ctx.fill();
  if (label) { ctx.fillStyle = '#333'; ctx.font = `700 ${Math.round(r * 0.26)}px Arial`; ctx.textAlign = 'center'; ctx.fillText(label, 0, r * 0.5); }
  ctx.restore();
}

// ---------------------------------------------------------------- scene
export function drawBackground(ctx, W, H, theme = 'dark') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (theme === 'light') { g.addColorStop(0, '#e9edf2'); g.addColorStop(1, '#c9d0d8'); }
  else if (theme === 'black') { g.addColorStop(0, '#000'); g.addColorStop(1, '#000'); }
  else if (theme === 'plate') { g.addColorStop(0, '#20252c'); g.addColorStop(1, '#0d1014'); }
  else { g.addColorStop(0, '#0d1118'); g.addColorStop(1, '#05070a'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (theme === 'plate') {
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < H; y += 46) for (let x = (y / 46) % 2 ? 23 : 0; x < W; x += 46) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(0.6); ctx.fillRect(-12, -3, 24, 6); ctx.restore();
    }
  } else if (theme !== 'black') {
    ctx.strokeStyle = theme === 'light' ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.025)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += 60) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  }
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, theme === 'light' ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

export function arenaPath(ctx, A) {
  ctx.beginPath();
  if (A.type === 'circle') ctx.arc(A.cx, A.cy, A.R, 0, TAU);
  else {
    const p = A.pts;
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.closePath();
  }
}

export function drawArenaFloor(ctx, A, theme) {
  ctx.save();
  arenaPath(ctx, A);
  const g = ctx.createRadialGradient(A.cx, A.cy, 10, A.cx, A.cy, Math.max(A.maxX - A.minX, A.maxY - A.minY) * 0.6);
  if (theme === 'light') { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#dfe4ea'); }
  else { g.addColorStop(0, '#171c24'); g.addColorStop(1, '#0b0e13'); }
  ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}

export function drawArenaWall(ctx, A, opts = {}) {
  const w = opts.width || 16;
  ctx.save();
  ctx.lineJoin = 'round';
  arenaPath(ctx, A);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = w + 8; ctx.stroke();
  const col = opts.color || '#c9d1da';
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
  ctx.stroke();
  if (opts.danger > 0) {
    ctx.strokeStyle = `rgba(255,60,40,${Math.min(0.9, opts.danger)})`; ctx.lineWidth = w * 0.6;
    ctx.shadowColor = '#ff3b2f'; ctx.shadowBlur = 20 * opts.danger;
    arenaPath(ctx, A); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  // bolts along the rim
  if (A.type === 'circle' && !opts.noBolts) {
    const n = Math.round(A.R / 14);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      bolt(ctx, A.cx + Math.cos(a) * (A.R + w * 0.05), A.cy + Math.sin(a) * (A.R + w * 0.05), 2.6);
    }
  }
  ctx.restore();
}

// Generic body renderer (used when a machine does not draw itself).
export function drawBodyGeneric(ctx, B, style) {
  for (const sh of B.shapes) {
    ctx.save();
    ctx.translate(sh.wx, sh.wy);
    ctx.rotate(Math.atan2(sh.ws, sh.wc));
    if (sh.type === 0) drawPlate(ctx, sh.hw, sh.hh, style, sh.face, sh.label);
    else if (sh.type === 1) drawBar(ctx, -sh.hl, 0, sh.hl, 0, sh.r, style);
    else drawHub(ctx, 0, 0, sh.r, style);
    ctx.restore();
  }
}
