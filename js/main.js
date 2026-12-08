// FizikLab 5 — one panel, five modules.

import crusher from './modules/m1-crusher.js';
import marbles from './modules/m2-marbles.js';
import splitter from './modules/m3-splitter.js';
import studio from './modules/m4-studio.js';
import lab from './modules/m5-lab.js';
import { sound } from './core/audio.js';
import { WORLD_W, WORLD_H } from './core/sim.js';

const MODULES = [crusher, marbles, splitter, studio, lab];

const $ = (id) => document.getElementById(id);
const canvas = $('view');
const ctx = canvas.getContext('2d', { alpha: false });
const instances = new Map();
let active = null, activeMod = null;
let recording = null;

// ------------------------------------------------------------ tabs
function buildTabs() {
  const nav = $('tabs');
  nav.innerHTML = '';
  MODULES.forEach((m, i) => {
    const b = document.createElement('button');
    b.className = 'tab'; b.setAttribute('role', 'tab'); b.dataset.id = m.id;
    b.innerHTML = `<span>${m.icon}</span><span>${m.title}</span><span class="n">${i + 1}</span>`;
    b.onclick = () => select(m.id);
    nav.appendChild(b);
  });
}

function select(id) {
  if (recording) stopRecording();
  const mod = MODULES.find((m) => m.id === id) || MODULES[0];
  if (active) active.pause(true);
  if (!instances.has(mod.id)) instances.set(mod.id, mod.create());
  activeMod = mod;
  active = instances.get(mod.id);
  active.pause(false);
  $('bPlay').textContent = '⏸';
  for (const b of document.querySelectorAll('.tab')) b.setAttribute('aria-selected', b.dataset.id === mod.id ? 'true' : 'false');
  $('modTitle').textContent = `${mod.icon} ${mod.title}`;
  $('modDesc').textContent = mod.desc;
  if (location.hash !== '#' + mod.id) history.replaceState(null, '', '#' + mod.id);
  buildControls();
  syncSeed();
  // marbles keep a motion-blur trail: start from a clean frame
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function syncSeed() { $('seedIn').value = typeof active.seed === 'number' ? active.seed : ''; }

// ------------------------------------------------------------ controls
function buildControls() {
  const form = $('controls');
  form.innerHTML = '';
  const S = active.settings;
  for (const item of active.schema) {
    if (item.group) {
      const h = document.createElement('h3'); h.textContent = item.group; form.appendChild(h);
      continue;
    }
    const row = document.createElement('div');
    row.className = 'row';
    const id = 'c_' + item.key;
    if (item.type === 'button') {
      row.className = 'row full';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = item.label;
      b.onclick = () => { sound.ensure(); active.set(item.key); };
      row.appendChild(b); form.appendChild(row);
      continue;
    }
    const lab = document.createElement('label'); lab.htmlFor = id; lab.textContent = item.label;
    row.appendChild(lab);
    let input;
    if (item.type === 'select') {
      input = document.createElement('select');
      for (const [v, t] of item.options) {
        const o = document.createElement('option'); o.value = String(v); o.textContent = t;
        if (String(S[item.key]) === String(v)) o.selected = true;
        input.appendChild(o);
      }
      input.onchange = () => apply(item, item.num ? Number(input.value) : input.value);
      row.appendChild(input);
    } else if (item.type === 'range') {
      const wrap = document.createElement('div'); wrap.className = 'rng';
      input = document.createElement('input'); input.type = 'range';
      input.min = item.min; input.max = item.max; input.step = item.step; input.value = S[item.key];
      const out = document.createElement('output');
      const show = () => { out.textContent = item.fmt ? item.fmt(Number(input.value)) : String(Number(input.value)); };
      show();
      input.oninput = () => { show(); if (!item.reset) apply(item, Number(input.value)); };
      input.onchange = () => { if (item.reset) apply(item, Number(input.value)); };
      wrap.append(input, out); row.appendChild(wrap);
    } else if (item.type === 'toggle') {
      input = document.createElement('input'); input.type = 'checkbox'; input.checked = !!S[item.key];
      input.onchange = () => apply(item, input.checked);
      row.appendChild(input);
    } else if (item.type === 'text') {
      input = document.createElement('input'); input.type = 'text'; input.value = S[item.key] || ''; input.maxLength = 80;
      input.oninput = () => apply(item, input.value);
      row.appendChild(input);
    }
    if (input) input.id = id;
    form.appendChild(row);
  }
}

function apply(item, value) {
  active.set(item.key, value, !!item.reset);
  if (item.rebuild || active.rebuilt) { active.rebuilt = false; buildControls(); syncSeed(); }
  else if (item.reset) syncSeed();
}

// ------------------------------------------------------------ canvas size
function fit() {
  if (recording) return;
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(270, Math.round(r.width * dpr)), h = Math.round((w * WORLD_H) / WORLD_W);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}
new ResizeObserver(fit).observe($('stage'));
window.addEventListener('resize', fit);

// ------------------------------------------------------------ loop
let last = performance.now(), fpsT = 0, frames = 0, statT = 0;
function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  if (active) {
    active.update(dt);
    const scale = canvas.width / WORLD_W;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    active.draw(ctx, { scale });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  frames++; fpsT += dt; statT += dt;
  if (fpsT >= 1) { $('fps').textContent = `${Math.round(frames / fpsT)} fps`; frames = 0; fpsT = 0; }
  if (statT > 0.25 && active) { $('stats').textContent = active.stats(); statT = 0; }
  if (recording) {
    $('recTime').textContent = ((now - recording.t0) / 1000).toFixed(1);
    const st = active.sim && active.sim.state;
    if (st === 'done') { recording.doneT = recording.doneT || now; if (now - recording.doneT > 1500) stopRecording(); }
  }
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------ recording
function pickMime() {
  const c = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  return c.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
}
function startRecording() {
  if (!window.MediaRecorder || !canvas.captureStream) { alert('Bu tarayıcı video kaydını desteklemiyor. Güncel Chrome, Edge veya Safari kullanın.'); return; }
  sound.ensure();
  canvas.width = WORLD_W; canvas.height = WORLD_H; // full 1080×1920
  const stream = canvas.captureStream(60);
  const audio = sound.stream();
  if (audio) for (const t of audio.getAudioTracks()) stream.addTrack(t);
  const mimeType = pickMime();
  let rec;
  try { rec = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 12_000_000 } : { videoBitsPerSecond: 12_000_000 }); }
  catch (err) { alert('Kayıt başlatılamadı: ' + err.message); fit(); return; }
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const name = `fiziklab-${activeMod.id}-${active.seed}`;
  rec.onstop = () => {
    const type = rec.mimeType || mimeType || 'video/webm';
    const blob = new Blob(chunks, { type });
    const ext = type.includes('mp4') ? 'mp4' : 'webm';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.${ext}`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  // restart the run so the clip has the whole story
  active.reset(typeof active.seed === 'number' ? active.seed : undefined);
  active.pause(false); $('bPlay').textContent = '⏸';
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  rec.start(250);
  recording = { rec, t0: performance.now() };
  $('recBadge').hidden = false; $('bRec').classList.add('on'); $('bRec').textContent = '⏹ Durdur';
}
function stopRecording() {
  if (!recording) return;
  recording.rec.stop();
  recording = null;
  $('recBadge').hidden = true; $('bRec').classList.remove('on'); $('bRec').textContent = '⏺ Kaydet';
  fit();
}

// ------------------------------------------------------------ buttons & input
function togglePlay() { active.pause(!active.paused); $('bPlay').textContent = active.paused ? '▶' : '⏸'; }
function restart() { active.reset(typeof active.seed === 'number' ? active.seed : undefined); }
function newSeed() { active.reset(true); syncSeed(); }
function toggleSound() { sound.ensure(); sound.enabled = !sound.enabled; $('bSound').textContent = sound.enabled ? '🔊' : '🔇'; }

$('bPlay').onclick = togglePlay;
$('bRestart').onclick = restart;
$('bSeed').onclick = newSeed;
$('bSound').onclick = toggleSound;
$('bRec').onclick = () => (recording ? stopRecording() : startRecording());
$('bFull').onclick = () => { const s = $('stage'); if (document.fullscreenElement) document.exitFullscreen(); else if (s.requestFullscreen) s.requestFullscreen(); };
$('bSet').onclick = () => { $('panel').classList.add('open'); document.body.classList.add('no-scroll'); };
$('bSetClose').onclick = () => { $('panel').classList.remove('open'); document.body.classList.remove('no-scroll'); };
$('bSeedGo').onclick = () => { const v = parseInt($('seedIn').value, 10); if (v > 0) { active.reset(v); syncSeed(); } };
$('vol').oninput = (e) => sound.setVolume(Number(e.target.value));

canvas.addEventListener('pointerdown', (e) => {
  sound.ensure();
  $('tapHint').classList.add('hide');
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * WORLD_W, y = ((e.clientY - r.top) / r.height) * WORLD_H;
  active.pointer(x, y);
});
document.addEventListener('pointerdown', () => sound.ensure(), { once: true });
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input[type=text], input[type=number], select')) return;
  if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
  else if (e.key === 'r' || e.key === 'R') restart();
  else if (e.key === 'n' || e.key === 'N') newSeed();
  else if (e.key === 'm' || e.key === 'M') toggleSound();
  else if (e.key === 'f' || e.key === 'F') $('bFull').click();
  else if (/^[1-5]$/.test(e.key)) select(MODULES[Number(e.key) - 1].id);
});
window.addEventListener('hashchange', () => select(location.hash.slice(1)));
document.addEventListener('visibilitychange', () => { last = performance.now(); });

buildTabs();
select(location.hash.slice(1) || MODULES[0].id);
fit();
requestAnimationFrame(frame);
