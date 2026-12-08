// Module 1 — Ezici Laboratuvarı
// Zero-gravity ball crushing: pick a machine, drop it in an arena, every
// crushed ball comes back as copies until the arena bursts.

import { FLOAT_MACHINES } from '../core/machines.js';
import { crusherInstance, machineOptions, opt, ARENAS, LOOK, ENDING } from './common.js';

const defaults = {
  machine: 'twinPress', arena: 'circle', split: 2, ballSize: 16, startBalls: 6, speed: 560,
  gravity: 0, bounce: 0.95, machineSpeed: 1, speedUp: true, cooldown: 0.25,
  ballStyle: 'glossy', palette: 'rainbow', ramStyle: 'steel', theme: 'dark', effect: 'sparks', popSound: 'pop',
  burstMode: 'full', burstCount: 1000, burstTime: 60, maxFill: 0.5, loop: true,
  title: 'Halka kaç topta patlar?', showCounter: true,
};

const schema = [
  { group: 'Makine' },
  { key: 'machine', label: 'Makine', type: 'select', options: machineOptions(FLOAT_MACHINES), reset: true },
  { key: 'arena', label: 'Arena', type: 'select', options: opt(ARENAS), reset: true },
  { key: 'machineSpeed', label: 'Makine hızı', type: 'range', min: 0.3, max: 2.5, step: 0.05, fmt: (v) => v.toFixed(2) + '×' },
  { key: 'speedUp', label: 'Zamanla hızlansın', type: 'toggle' },
  { group: 'Toplar' },
  { key: 'split', label: 'Her ezilme', type: 'select', options: [[2, '2 top'], [3, '3 top'], [4, '4 top']], num: true },
  { key: 'startBalls', label: 'Başlangıç topu', type: 'range', min: 1, max: 30, step: 1, reset: true },
  { key: 'ballSize', label: 'Top boyu', type: 'range', min: 8, max: 30, step: 1, reset: true },
  { key: 'speed', label: 'Top hızı', type: 'range', min: 200, max: 1200, step: 10, reset: true },
  { key: 'bounce', label: 'Sekme', type: 'range', min: 0.5, max: 1, step: 0.01, reset: true },
  { key: 'cooldown', label: 'Yeni top koruması (s)', type: 'range', min: 0.1, max: 2, step: 0.05 },
  ...LOOK,
  ...ENDING,
];

export default {
  id: 'crusher',
  title: 'Ezici Laboratuvarı',
  short: 'Ezici',
  icon: '⚙',
  desc: 'Yerçekimsiz arenada toplar uçar. Makine yakaladığı her topu ezer, ezilen top kopyalara bölünür. Arena dolunca patlar. 8 makine, 10 arena.',
  create: () => crusherInstance({ mode: 'float', rule: 'crush', defaults }, schema),
};
