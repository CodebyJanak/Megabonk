import type { Settings } from '../core/save';
import type { GameEvent, SoundCue } from '../sim/events';

export interface Sfx {
  unlock(): void;
  setVolumes(settings: Pick<Settings, 'masterVolume' | 'sfxVolume'>): void;
  playEvents(events: readonly GameEvent[]): void;
  dispose(): void;
}

export function sfxKeyForEvent(event: GameEvent): SoundCue | null {
  switch (event.type) {
    case 'damage':
      return event.target === 'player' ? 'hurt' : 'hit';
    case 'pickup':
      return 'pickup';
    case 'levelup':
      return 'levelup';
    case 'cue':
      return event.cue;
    case 'win':
      return 'win';
    case 'lose':
      return 'lose';
    default:
      return null;
  }
}

const MIN_GAP: Record<SoundCue, number> = {
  hit: 0.045,
  hurt: 0.11,
  pickup: 0.05,
  levelup: 0.2,
  boss: 0.6,
  win: 0.5,
  lose: 0.5,
};

class Synth {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volumes: Pick<Settings, 'masterVolume' | 'sfxVolume'>;
  private lastPlayed = new Map<SoundCue, number>();

  constructor(volumes: Pick<Settings, 'masterVolume' | 'sfxVolume'>) {
    this.volumes = { ...volumes };
  }

  unlock(): void {
    if (this.context) {
      void this.context.resume();
      return;
    }
    const ctor: typeof AudioContext | undefined =
      typeof AudioContext !== 'undefined'
        ? AudioContext
        : (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!ctor) {
      return;
    }
    const context = new ctor();
    const master = context.createGain();
    master.gain.value = this.volumes.masterVolume;
    master.connect(context.destination);
    const bus = context.createGain();
    bus.gain.value = this.volumes.sfxVolume;
    bus.connect(master);
    this.context = context;
    this.master = master;
    this.bus = bus;
    void context.resume();

    const frames = Math.floor(context.sampleRate * 0.2);
    const buffer = context.createBuffer(1, frames, context.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 0x2f6e2b1;
    for (let i = 0; i < frames; i += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x3fffffff - 1) * 0.6;
    }
    this.noise = buffer;
  }

  setVolumes(settings: Pick<Settings, 'masterVolume' | 'sfxVolume'>): void {
    this.volumes = { ...settings };
    if (this.master) {
      this.master.gain.value = settings.masterVolume;
    }
    if (this.bus) {
      this.bus.gain.value = settings.sfxVolume;
    }
  }

  playEvents(events: readonly GameEvent[]): void {
    if (!this.context || this.context.state === 'closed') {
      return;
    }
    for (const event of events) {
      const cue = sfxKeyForEvent(event);
      if (cue) {
        this.play(cue);
      }
    }
  }

  private play(cue: SoundCue): void {
    const context = this.context;
    if (!context) {
      return;
    }
    const now = context.currentTime;
    const last = this.lastPlayed.get(cue) ?? Number.NEGATIVE_INFINITY;
    if (now - last < MIN_GAP[cue]) {
      return;
    }
    this.lastPlayed.set(cue, now);

    switch (cue) {
      case 'hit':
        this.tone(190, 90, 0.05, 'triangle', 0.05);
        break;
      case 'hurt':
        this.tone(120, 55, 0.22, 'sawtooth', 0.12);
        this.noiseBurst(0.14, 0.09, 480);
        break;
      case 'pickup':
        this.tone(660, 940, 0.07, 'sine', 0.055);
        break;
      case 'levelup':
        this.tone(440, 440, 0.16, 'sine', 0.08);
        this.tone(554.37, 554.37, 0.16, 'sine', 0.07, 0.09);
        this.tone(659.25, 659.25, 0.26, 'sine', 0.07, 0.18);
        break;
      case 'boss':
        this.tone(58, 42, 1.1, 'sawtooth', 0.13);
        this.tone(87, 62, 1.0, 'square', 0.05, 0.05);
        this.noiseBurst(0.5, 0.05, 120);
        break;
      case 'win':
        this.tone(392, 392, 0.2, 'triangle', 0.08);
        this.tone(523.25, 523.25, 0.2, 'triangle', 0.08, 0.16);
        this.tone(659.25, 659.25, 0.24, 'triangle', 0.08, 0.32);
        this.tone(783.99, 783.99, 0.5, 'triangle', 0.08, 0.48);
        break;
      case 'lose':
        this.tone(220, 196, 0.35, 'sawtooth', 0.07);
        this.tone(174.61, 146.83, 0.45, 'sawtooth', 0.07, 0.24);
        this.tone(130.81, 98, 0.7, 'sine', 0.09, 0.5);
        break;
      default:
        break;
    }
  }

  private tone(
    frequency: number,
    endFrequency: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const context = this.context;
    const bus = this.bus;
    if (!context || !bus) {
      return;
    }
    const start = context.currentTime + delay;
    const end = start + duration;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), end);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain);
    gain.connect(bus);
    oscillator.start(start);
    oscillator.stop(end + 0.02);
  }

  private noiseBurst(duration: number, volume: number, cutoff: number): void {
    const context = this.context;
    const bus = this.bus;
    const buffer = this.noise;
    if (!context || !bus || !buffer) {
      return;
    }
    const start = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  dispose(): void {
    if (this.context) {
      void this.context.close();
      this.context = null;
      this.master = null;
      this.bus = null;
      this.noise = null;
    }
  }
}

export function createSfx(settings: Pick<Settings, 'masterVolume' | 'sfxVolume'>): Sfx {
  const synth = new Synth(settings);
  return {
    unlock: () => synth.unlock(),
    setVolumes: (next) => synth.setVolumes(next),
    playEvents: (events) => synth.playEvents(events),
    dispose: () => synth.dispose(),
  };
}
