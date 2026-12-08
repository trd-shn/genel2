// Arena shapes. Every shape is centred on (cx,cy) and sized so its area is
// close to a circle of radius R.

const TAU = Math.PI * 2;

function regular(cx, cy, R, n, rot = -Math.PI / 2) {
  // circumradius chosen so area matches circle R
  const Rc = R * Math.sqrt((Math.PI) / ((n / 2) * Math.sin(TAU / n)));
  const p = [];
  for (let k = 0; k < n; k++) {
    const a = rot + (k / n) * TAU;
    p.push(cx + Math.cos(a) * Rc, cy + Math.sin(a) * Rc);
  }
  return p;
}

export const ARENAS = {
  circle: { name: 'Halka', make: (cx, cy, R) => ({ type: 'circle', cx, cy, R }) },
  square: { name: 'Kare', make: (cx, cy, R) => ({ type: 'poly', pts: regular(cx, cy, R, 4, -Math.PI / 4) }) },
  diamond: { name: 'Karo', make: (cx, cy, R) => ({ type: 'poly', pts: regular(cx, cy, R, 4, -Math.PI / 2) }) },
  triangle: { name: 'Üçgen', make: (cx, cy, R) => ({ type: 'poly', pts: regular(cx, cy, R * 0.95, 3, -Math.PI / 2).map((v, i) => (i % 2 ? v + R * 0.12 : v)) }) },
  hexagon: { name: 'Altıgen', make: (cx, cy, R) => ({ type: 'poly', pts: regular(cx, cy, R, 6, 0) }) },
  octagon: { name: 'Sekizgen', make: (cx, cy, R) => ({ type: 'poly', pts: regular(cx, cy, R, 8, Math.PI / 8) }) },
  star: {
    name: 'Yıldız',
    make: (cx, cy, R) => {
      const p = [], Ro = R * 1.32, Ri = R * 0.72;
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k / 10) * TAU, rr = k % 2 ? Ri : Ro;
        p.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      return { type: 'poly', pts: p };
    },
  },
  heart: {
    name: 'Kalp',
    make: (cx, cy, R) => {
      const p = [], n = 56, s = R / 15.5;
      for (let k = 0; k < n; k++) {
        const t = (k / n) * TAU;
        const x = 16 * Math.sin(t) ** 3;
        const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        p.push(cx + x * s, cy - y * s - R * 0.1);
      }
      return { type: 'poly', pts: p };
    },
  },
  cross: {
    name: 'Artı',
    make: (cx, cy, R) => {
      const a = R * 1.08, b = R * 0.42;
      const q = [[-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b]];
      return { type: 'poly', pts: q.flatMap(([x, y]) => [cx + x, cy + y]) };
    },
  },
  stadium: {
    name: 'Kapsül',
    make: (cx, cy, R) => {
      const p = [], w = R * 0.72, h = R * 0.62, n = 16;
      for (let k = 0; k <= n; k++) { const a = Math.PI + (k / n) * Math.PI; p.push(cx + Math.cos(a) * w, cy - h + Math.sin(a) * w); }
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI; p.push(cx + Math.cos(a) * w, cy + h + Math.sin(a) * w); }
      return { type: 'poly', pts: p };
    },
  },
};

export function applyArena(world, id, cx, cy, R) {
  const def = (ARENAS[id] || ARENAS.circle).make(cx, cy, R);
  if (def.type === 'circle') world.setCircleArena(def.cx, def.cy, def.R);
  else world.setPolyArena(def.pts);
  return world.arena;
}
