// Shared settings schema pieces and the wrapper that turns a CrusherSim into
// a panel module.

import { CrusherSim } from '../core/sim.js';
import { MACHINES } from '../core/machines.js';
import { ARENAS } from '../core/arenas.js';
import { PALETTES, RAM_STYLES } from '../core/draw.js';
import { EFFECTS } from '../core/effects.js';

export const opt = (obj) => Object.entries(obj).map(([k, v]) => [k, typeof v === 'string' ? v : v.name]);

export const BALL_STYLES = [['glossy', 'Parlak'], ['flat', 'Düz'], ['neon', 'Neon'], ['marble', 'Mermer'], ['glass', 'Cam'], ['pixel', 'Piksel'], ['metal', 'Metal']];
export const POP_SOUNDS = [['pop', 'Pop'], ['cork', 'Mantar'], ['glass', 'Cam'], ['bubble', 'Baloncuk'], ['crack', 'Çatlak'], ['click', 'Tık']];
export const THEMES = [['dark', 'Gece'], ['plate', 'Sac zemin'], ['black', 'Siyah'], ['light', 'Açık']];

export function machineOptions(ids) { return ids.map((id) => [id, MACHINES[id].name]); }

export const LOOK = [
  { group: 'Görünüm' },
  { key: 'ballStyle', label: 'Top stili', type: 'select', options: BALL_STYLES },
  { key: 'palette', label: 'Renkler', type: 'select', options: opt(PALETTES), reset: true },
  { key: 'ramStyle', label: 'Makine kaplaması', type: 'select', options: opt(RAM_STYLES), reset: true },
  { key: 'theme', label: 'Arka plan', type: 'select', options: THEMES },
  { key: 'effect', label: 'Ezilme efekti', type: 'select', options: opt(EFFECTS) },
  { key: 'popSound', label: 'Pop sesi', type: 'select', options: POP_SOUNDS },
];

export const ENDING = [
  { group: 'Final' },
  { key: 'burstMode', label: 'Patlama', type: 'select', options: [['full', 'Sığmayınca (dolunca)'], ['count', 'Top sayısında'], ['time', 'Sürede']] },
  { key: 'burstCount', label: 'Top sayısı', type: 'range', min: 50, max: 2500, step: 10 },
  { key: 'burstTime', label: 'Süre (s)', type: 'range', min: 10, max: 180, step: 1 },
  { key: 'maxFill', label: 'Doluluk sınırı', type: 'range', min: 0.3, max: 0.58, step: 0.01, fmt: (v) => Math.round(v * 100) + '%' },
  { key: 'loop', label: 'Patlayınca yeniden başla', type: 'toggle' },
  { group: 'Yazı' },
  { key: 'title', label: 'Soru başlığı', type: 'text' },
  { key: 'showCounter', label: 'Sayaç', type: 'toggle' },
];

export { ARENAS };

// Wrap a CrusherSim as a module instance.
export function crusherInstance(config, schema) {
  const sim = new CrusherSim(config);
  return {
    sim,
    schema,
    get settings() { return sim.settings; },
    set(key, value, reset) {
      sim.settings[key] = value;
      if (key === 'mode') sim.config.mode = value;
      if (reset) sim.reset();
    },
    update: (dt) => sim.update(dt),
    draw: (ctx, view) => sim.draw(ctx, view),
    reset: (seed) => sim.reset(seed),
    pointer: (x, y) => sim.pointer(x, y),
    pause: (p) => { sim.paused = p; },
    get paused() { return sim.paused; },
    get seed() { return sim.seed; },
    stats: () => {
      const s = sim.stats();
      return `${s.balls.toLocaleString('tr-TR')} top · ${s.crushes.toLocaleString('tr-TR')} ezilme · doluluk %${Math.round(s.fill * 100)} · ${s.t.toFixed(1)} s`;
    },
  };
}
