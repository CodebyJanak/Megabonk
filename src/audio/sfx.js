import { prefs } from '../core/prefs.js';

/** Fully synthesized audio (WebAudio). No audio files, so nothing to license. */
export class Sfx {
  constructor() {
    this.ctx = null;
    this.last = {};
    this.combo = 0;
    this.lastPickup = 0;
    this.musicTimer = null;
    this.noiseBuf = null;
  }

  /** Call from a user gesture (the Play click). */
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain.connect(this.ctx.destination);
    this.musicGain.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    this.startMusic();
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.sfxGain.gain.value = prefs.sfx;
    this.musicGain.gain.value = prefs.music * 0.5;
  }

  ok(name, gap) {
    if (!this.ctx) return false;
    const now = performance.now();
    if (now - (this.last[name] || 0) < gap) return false;
    this.last[name] = now;
    return true;
  }

  tone({ f, end = f, dur = 0.1, type = 'square', vol = 0.2, delay = 0, bus }) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus || this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol, freq) {
    const c = this.ctx, t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfxGain);
    s.start(t);
    s.stop(t + dur);
  }

  shoot() { if (this.ok('shoot', 40)) this.tone({ f: 760, end: 300, dur: 0.08, vol: 0.12 }); }
  hit() { if (this.ok('hit', 35)) this.tone({ f: 210, end: 90, dur: 0.06, type: 'triangle', vol: 0.2 }); }
  kill() { if (this.ok('kill', 45)) this.tone({ f: 340, end: 110, dur: 0.12, type: 'sawtooth', vol: 0.1 }); }
  hurt() { if (this.ok('hurt', 150)) { this.tone({ f: 160, end: 55, dur: 0.22, type: 'sawtooth', vol: 0.3 }); this.noise(0.12, 0.15, 400); } }
  ring() { if (this.ok('ring', 100)) { this.noise(0.25, 0.22, 600); this.tone({ f: 180, end: 60, dur: 0.25, type: 'sine', vol: 0.3 }); } }

  pickup() {
    if (!this.ok('pickup', 30)) return;
    const now = performance.now();
    this.combo = now - this.lastPickup < 350 ? Math.min(14, this.combo + 1) : 0;
    this.lastPickup = now;
    const f = 520 * 2 ** (this.combo / 12);
    this.tone({ f, end: f * 1.5, dur: 0.08, type: 'sine', vol: 0.16 });
  }

  levelUp() {
    if (!this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone({ f, dur: 0.14, vol: 0.14, delay: i * 0.07 }));
  }

  boss() {
    if (!this.ctx) return;
    this.tone({ f: 90, end: 45, dur: 0.8, type: 'sawtooth', vol: 0.35 });
    this.tone({ f: 85, end: 40, dur: 0.8, type: 'sawtooth', vol: 0.3, delay: 0.45 });
  }

  win() { if (this.ctx) [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone({ f, dur: 0.25, vol: 0.16, delay: i * 0.12 })); }
  lose() { if (this.ctx) this.tone({ f: 320, end: 50, dur: 1.1, type: 'sawtooth', vol: 0.3 }); }

  startMusic() {
    if (this.musicTimer || !this.ctx) return;
    const c = this.ctx;
    const roots = [110, 87.31, 98, 82.41];
    const arp = [0, 7, 12, 7, 3, 10, 15, 10];
    const dur = 0.26;
    let step = 0;
    let next = c.currentTime + 0.1;
    this.musicTimer = setInterval(() => {
      while (next < c.currentTime + 0.25) {
        const root = roots[Math.floor(step / 16) % 4];
        const delay = next - c.currentTime;
        this.tone({ f: root * 2 * 2 ** (arp[step % 8] / 12), dur: dur * 0.9, vol: 0.06, delay, bus: this.musicGain });
        if (step % 2 === 0) this.tone({ f: root, dur: dur * 1.8, type: 'triangle', vol: 0.18, delay, bus: this.musicGain });
        next += dur;
        step++;
      }
    }, 80);
  }

  stopMusic() {
    clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
}
