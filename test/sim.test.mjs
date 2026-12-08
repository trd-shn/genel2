// Headless physics check: runs every machine for a while and verifies the
// ball rules. Run: node test/sim.test.mjs
import { CrusherSim } from '../js/core/sim.js';
import { FLOAT_MACHINES, HEAP_MACHINES } from '../js/core/machines.js';
import { pointInPoly } from '../js/core/engine.js';

const base = {
  split: 2, ballSize: 16, startBalls: Number(process.env.SB || 5), speed: 520, gravity: 1400, bounce: 0.75,
  machineSpeed: 1, speedUp: false, cooldown: 0.3, ballStyle: 'glossy', palette: 'rainbow',
  effect: 'sparks', popSound: 'pop', burstMode: 'full', burstCount: 2000, burstTime: 60,
  title: '', showCounter: true, ramStyle: 'steel', theme: 'dark', loop: false, arena: 'circle', growStep: 6,
};

function check(sim) {
  const w = sim.world, A = w.arena;
  let maxOver = 0, outside = 0, nan = 0;
  for (let i = 0; i < w.n; i++) {
    if (!Number.isFinite(w.x[i]) || !Number.isFinite(w.y[i])) nan++;
    if (A.type === 'circle') { if (Math.hypot(w.x[i] - A.cx, w.y[i] - A.cy) > A.R - w.r[i] + 1.5) outside++; }
    else if (!pointInPoly(A.pts, w.x[i], w.y[i])) outside++;
    for (let j = i + 1; j < w.n; j++) {
      const d = Math.hypot(w.x[j] - w.x[i], w.y[j] - w.y[i]);
      const o = (w.r[i] + w.r[j] - d) / Math.min(w.r[i], w.r[j]);
      if (o > maxOver) maxOver = o;
    }
  }
  return { maxOver, outside, nan };
}

let fail = 0;
function run(id, mode, rule, extra = {}) {
  const sim = new CrusherSim({ mode, rule, defaults: { ...base, machine: id, ...extra } });
  sim.reset(12345);
  let worstOver = 0, worstOut = 0, nan = 0, burstAt = null;
  const t0 = Date.now();
  for (let f = 0; f < 60 * 90; f++) {
    sim.stepOnce(1 / 60);
    if (f % 30 === 0 && sim.state === 'run') {
      const c = check(sim);
      worstOver = Math.max(worstOver, c.maxOver); worstOut = Math.max(worstOut, c.outside); nan += c.nan;
    }
    if (sim.state !== 'run' && burstAt === null) { burstAt = sim.t; break; }
  }
  const ms = Date.now() - t0;
  const grew = rule === 'crush' ? sim.crushes > 0 : sim.peak > 1 || rule === 'grow';
  const ok = nan === 0 && worstOut === 0 && worstOver < 0.6 && grew;
  if (!ok) fail++;
  console.log(`${ok ? 'OK ' : 'BAD'} ${mode}/${id || rule} ${extra.arena || ''} crushes=${sim.crushes} peak=${sim.peak} burst=${burstAt === null ? '-' : burstAt.toFixed(1) + 's'} maxOverlap=${worstOver.toFixed(2)}r outside=${worstOut} nan=${nan} fill=${sim.world.fillRatio().toFixed(2)} cpu=${ms}ms`);
}

const only = process.argv[2];
const jobs = [
  ...FLOAT_MACHINES.map((id) => [id, 'float', 'crush']),
  ...['square', 'star', 'heart', 'cross'].map((a) => ['twinPress', 'float', 'crush', { arena: a }]),
  ...HEAP_MACHINES.map((id) => [id, 'heap', 'crush']),
  ['blades', 'float', 'crush'],
  ['swing', 'heap', 'crush'],
  [null, 'float', 'wallSpawn', { startBalls: 1 }],
  [null, 'float', 'grow', { startBalls: 1 }],
];
for (const j of jobs) if (!only || String(j[0]) === only || j[2] === only) run(...j);
console.log(fail ? `${fail} FAILED` : 'ALL OK');
process.exit(fail ? 1 : 0);
