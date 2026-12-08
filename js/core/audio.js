// Synthesised sound (WebAudio). No audio files needed.
// Every sound has a cause on screen; bursts of events are rate limited so a
// hundred crushes never turn into noise.

class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.volume = 0.7;
    this.recordDest = null;
    this.budget = 0; this.budgetT = 0;
    this.noiseBuf = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6;
    this.master.connect(comp); comp.connect(this.ctx.destination);
    this.out = comp;
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  stream() {
    if (!this.ensure()) return null;
    if (!this.recordDest) { this.recordDest = this.ctx.createMediaStreamDestination(); this.out.connect(this.recordDest); }
    return this.recordDest.stream;
  }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; }
  ok(cost = 1) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return false;
    const now = this.ctx.currentTime;
    if (now - this.budgetT > 0.05) { this.budgetT = now; this.budget = 0; }
    if (this.budget + cost > 5) return false;
    this.budget += cost;
    return true;
  }
  env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  noise(t, dur, type, freq, q, peak) {
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain();
    this.env(g, t, 0.004, peak, dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
    return f;
  }
  tone(t, type, f0, f1, dur, peak) {
    const o = this.ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    this.env(g, t, 0.003, peak, dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // --- named sounds ---
  pop(pitch = 1, kind = 'pop') {
    if (!this.ok(1)) return;
    const t = this.ctx.currentTime;
    const p = pitch * (0.92 + Math.random() * 0.16);
    if (kind === 'pop') { this.tone(t, 'sine', 900 * p, 180 * p, 0.09, 0.35); this.noise(t, 0.03, 'highpass', 2500, 0.7, 0.08); }
    else if (kind === 'glass') { this.tone(t, 'triangle', 2400 * p, 2100 * p, 0.25, 0.12); this.tone(t, 'sine', 3600 * p, 3500 * p, 0.18, 0.06); }
    else if (kind === 'cork') { this.tone(t, 'square', 420 * p, 120 * p, 0.05, 0.12); this.noise(t, 0.05, 'bandpass', 1200, 2, 0.2); }
    else if (kind === 'bubble') { this.tone(t, 'sine', 300 * p, 1200 * p, 0.08, 0.25); }
    else if (kind === 'crack') { this.noise(t, 0.08, 'bandpass', 1800, 1.2, 0.4); this.tone(t, 'triangle', 600 * p, 200 * p, 0.05, 0.1); }
    else if (kind === 'click') { this.noise(t, 0.015, 'highpass', 4000, 1, 0.3); }
  }
  note(freq, vol = 0.18) {
    if (!this.ok(0.5)) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sine', freq, freq * 0.995, 0.5, vol);
    this.tone(t, 'triangle', freq * 2, freq * 2, 0.15, vol * 0.25);
  }
  clank(vol = 0.6) {
    if (!this.ok(2)) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sine', 120, 45, 0.25, vol * 0.8);
    this.noise(t, 0.18, 'bandpass', 420, 3, vol * 0.7);
    this.noise(t, 0.35, 'bandpass', 1900, 12, vol * 0.25);
    this.tone(t, 'triangle', 1210, 1190, 0.4, vol * 0.05);
  }
  hiss(dur = 0.6, vol = 0.18) {
    if (!this.ok(1)) return;
    const t = this.ctx.currentTime;
    const f = this.noise(t, dur, 'bandpass', 5200, 0.8, vol);
    f.frequency.linearRampToValueAtTime(3000, t + dur);
  }
  tick(vol = 0.2) {
    if (!this.ok(0.5)) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.03, 'bandpass', 2600, 5, vol);
    this.tone(t, 'square', 180, 90, 0.03, vol * 0.25);
  }
  whoosh(vol = 0.2) {
    if (!this.ok(1)) return;
    const t = this.ctx.currentTime;
    const f = this.noise(t, 0.35, 'bandpass', 600, 1.5, vol);
    f.frequency.exponentialRampToValueAtTime(2400, t + 0.3);
  }
  boom() {
    if (!this.ensure() || !this.enabled) return;
    const t = this.ctx.currentTime;
    this.tone(t, 'sine', 90, 28, 1.4, 0.9);
    this.noise(t, 1.2, 'lowpass', 900, 0.7, 0.8);
    this.noise(t, 0.6, 'bandpass', 2400, 0.8, 0.35);
    for (let k = 0; k < 6; k++) this.noise(t + 0.05 + Math.random() * 0.4, 0.12, 'bandpass', 1500 + Math.random() * 3000, 4, 0.2);
  }
}

export const sound = new Sound();
