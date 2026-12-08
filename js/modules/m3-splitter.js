// Module 3 — Bölünme Atölyesi
// Gravity machines: balls pile up in a ring, the machine crushes them, each
// crushed ball splits and drops back in from the top until the ring gives way.

import { HEAP_MACHINES } from '../core/machines.js';
import { crusherInstance, machineOptions, LOOK, ENDING } from './common.js';

const defaults = {
  machine: 'hydraulic', arena: 'circle', mode: 'heap', split: 2, ballSize: 15, startBalls: 6, speed: 520,
  gravity: 1500, bounce: 0.55, machineSpeed: 1, speedUp: true, cooldown: 0.25,
  ballStyle: 'glossy', palette: 'fire', ramStyle: 'yellow', theme: 'plate', effect: 'dust', popSound: 'pop',
  burstMode: 'full', burstCount: 2000, burstTime: 60, maxFill: 0.5, loop: true,
  title: 'Halka kaç topta dayanamaz?', showCounter: true,
};

const schema = [
  { group: 'Makine' },
  { key: 'machine', label: 'Makine', type: 'select', options: machineOptions(HEAP_MACHINES), reset: true },
  { key: 'machineSpeed', label: 'Makine hızı', type: 'range', min: 0.3, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) + '×' },
  { key: 'speedUp', label: 'Zamanla hızlansın', type: 'toggle' },
  { group: 'Fizik' },
  { key: 'mode', label: 'Top modu', type: 'select', options: [['heap', 'Yığın (yerçekimi)'], ['float', 'Süzülme (yerçekimsiz)']], reset: true },
  { key: 'gravity', label: 'Yerçekimi', type: 'range', min: 300, max: 3000, step: 50, reset: true },
  { key: 'bounce', label: 'Sekme', type: 'range', min: 0.1, max: 0.95, step: 0.01, reset: true },
  { group: 'Toplar' },
  { key: 'split', label: 'Her ezilme', type: 'select', options: [[2, '2 top'], [3, '3 top'], [4, '4 top']], num: true },
  { key: 'startBalls', label: 'Başlangıç topu', type: 'range', min: 1, max: 40, step: 1, reset: true },
  { key: 'ballSize', label: 'Top boyu', type: 'range', min: 8, max: 28, step: 1, reset: true },
  { key: 'cooldown', label: 'Yeni top koruması (s)', type: 'range', min: 0.1, max: 2, step: 0.05 },
  ...LOOK,
  ...ENDING,
];

export default {
  id: 'splitter',
  title: 'Bölünme Atölyesi',
  short: 'Bölünme',
  icon: '⛓',
  desc: 'Yerçekimli halka. Toplar dibe yığılır, sanayi makinesi ezer, her top 2-4 kopyaya bölünüp yukarıdan düşer. Halka sığdıramayınca patlar. 7 makine.',
  create: () => crusherInstance({ mode: 'heap', rule: 'crush', defaults }, schema),
};
