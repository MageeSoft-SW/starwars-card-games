// Procedural sound effects built with the Web Audio API.
// Every sound is synthesised at play time (oscillators + filtered noise), so the app ships
// no third-party audio and each game event can have its own short, consistent "holo-tech" cue.

type Wave = OscillatorType;

interface ToneOpts {
  freq: number;
  to?: number;
  dur: number;
  type?: Wave;
  gain?: number;
  delay?: number;
  attack?: number;
  /** Optional low-pass cutoff */
  lowpass?: number;
  vibrato?: { rate: number; depth: number };
}

interface NoiseOpts {
  dur: number;
  delay?: number;
  gain?: number;
  /** Band-pass centre frequency, optionally sweeping to `to` */
  freq: number;
  to?: number;
  q?: number;
  type?: BiquadFilterType;
}

export interface SfxSettings {
  volume: number;
  muted: boolean;
}

const STORAGE_KEY = 'swcg.sfx';

const loadSettings = (): SfxSettings => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<SfxSettings>;
      return { volume: typeof v.volume === 'number' ? v.volume : 0.6, muted: Boolean(v.muted) };
    }
  } catch { /* storage unavailable */ }
  return { volume: 0.6, muted: false };
};

class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: SfxSettings = typeof window === 'undefined' ? { volume: 0.6, muted: false } : loadSettings();
  private listeners = new Set<(s: SfxSettings) => void>();

  getSettings(): SfxSettings {
    return this.settings;
  }

  setSettings(next: Partial<SfxSettings>) {
    this.settings = { ...this.settings, ...next };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings)); } catch { /* ignore */ }
    if (this.master) this.master.gain.value = this.settings.muted ? 0 : this.settings.volume;
    this.listeners.forEach(l => l(this.settings));
  }

  subscribe(listener: (s: SfxSettings) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Lazily create the audio graph; browsers only allow this after a user gesture. */
  private ensure(): AudioContext | null {
    if (typeof window === 'undefined' || this.settings.muted) return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.settings.volume;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private tone({ freq, to, dur, type = 'sine', gain = 0.3, delay = 0, attack = 0.005, lowpass, vibrato }: ToneOpts) {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node: AudioNode = osc;
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node.connect(f);
      node = f;
    }
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = vibrato.rate;
      depth.gain.value = vibrato.depth;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.05);
    }
    node.connect(g).connect(this.master!);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private noise({ dur, delay = 0, gain = 0.25, freq, to, q = 1, type = 'bandpass' }: NoiseOpts) {
    const ctx = this.ctx!;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t0);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.05);
  }

  private play(build: () => void) {
    if (!this.ensure()) return;
    try { build(); } catch { /* audio failures must never break the game */ }
  }

  // ---------- the sound palette ----------

  /** Card slides off the deck. */
  cardDraw() {
    this.play(() => {
      this.noise({ dur: 0.14, freq: 1800, to: 6500, q: 0.8, gain: 0.22 });
      this.tone({ freq: 2200, dur: 0.03, type: 'triangle', gain: 0.06, delay: 0.1 });
    });
  }

  /** Card set down on the table. */
  cardPlace() {
    this.play(() => {
      this.tone({ freq: 160, to: 70, dur: 0.09, gain: 0.35 });
      this.noise({ dur: 0.04, freq: 3500, q: 0.7, gain: 0.12, type: 'highpass' });
    });
  }

  /** Side card: rising holo chirp. */
  sideCard() {
    this.play(() => {
      this.tone({ freq: 520, to: 1400, dur: 0.16, type: 'sine', gain: 0.2, vibrato: { rate: 30, depth: 18 } });
      this.tone({ freq: 780, to: 2100, dur: 0.14, type: 'triangle', gain: 0.1, delay: 0.04 });
      this.noise({ dur: 0.18, freq: 4000, to: 9000, q: 4, gain: 0.05 });
    });
  }

  /** Stand: two-note confirm. */
  stand() {
    this.play(() => {
      this.tone({ freq: 660, dur: 0.08, type: 'square', gain: 0.08, lowpass: 2400 });
      this.tone({ freq: 990, dur: 0.12, type: 'square', gain: 0.08, lowpass: 2400, delay: 0.08 });
    });
  }

  /** End turn: soft descending blip. */
  endTurn() {
    this.play(() => this.tone({ freq: 1000, to: 560, dur: 0.12, type: 'triangle', gain: 0.14 }));
  }

  /** Bust: falling sawtooth with crackle. */
  bust() {
    this.play(() => {
      this.tone({ freq: 240, to: 50, dur: 0.5, type: 'sawtooth', gain: 0.16, lowpass: 900 });
      this.noise({ dur: 0.35, freq: 600, to: 120, q: 1.5, gain: 0.18 });
    });
  }

  /** Exactly 20 / perfect hand: bright triad sparkle. */
  perfect() {
    this.play(() => {
      [784, 988, 1319].forEach((f, i) => this.tone({ freq: f, dur: 0.35, type: 'sine', gain: 0.12, delay: i * 0.05 }));
      this.noise({ dur: 0.4, freq: 7000, q: 6, gain: 0.03, delay: 0.1 });
    });
  }

  /** Round / hand won: rising arpeggio with a bell tail. */
  win() {
    this.play(() => {
      [523, 659, 784, 1047].forEach((f, i) => this.tone({ freq: f, dur: 0.28, type: 'triangle', gain: 0.14, delay: i * 0.085 }));
      this.tone({ freq: 2093, dur: 0.9, type: 'sine', gain: 0.05, delay: 0.34 });
    });
  }

  /** Round / hand lost: slow falling minor figure. */
  lose() {
    this.play(() => {
      [440, 349, 262].forEach((f, i) => this.tone({ freq: f, dur: 0.32, type: 'triangle', gain: 0.12, delay: i * 0.16 }));
    });
  }

  /** Void / tie: wobbling neutral tone. */
  voided() {
    this.play(() => this.tone({ freq: 520, to: 430, dur: 0.45, type: 'sine', gain: 0.14, vibrato: { rate: 9, depth: 22 } }));
  }

  /** Riffle shuffle: a burst of short paper ticks. */
  shuffle() {
    this.play(() => {
      for (let i = 0; i < 14; i++) {
        this.noise({ dur: 0.035, freq: 2500 + Math.random() * 3000, q: 1.2, gain: 0.1 + Math.random() * 0.08, delay: i * 0.03 + Math.random() * 0.012 });
      }
    });
  }

  /** Credit chips clinking. */
  chips(count = 3) {
    this.play(() => {
      for (let i = 0; i < count; i++) {
        const d = i * 0.07 + Math.random() * 0.02;
        [2400, 3750, 5200].forEach((f, k) => this.tone({ freq: f * (0.97 + Math.random() * 0.06), dur: 0.16 - k * 0.03, type: 'sine', gain: 0.06, delay: d }));
      }
    });
  }

  /** Spike dice rattling and landing. */
  dice() {
    this.play(() => {
      for (let i = 0; i < 7; i++) {
        this.noise({ dur: 0.03, freq: 1200 + Math.random() * 1800, q: 3, gain: 0.14, delay: i * 0.05 + Math.random() * 0.02 });
      }
      this.tone({ freq: 180, to: 110, dur: 0.08, gain: 0.25, delay: 0.38 });
    });
  }

  /** Sabacc shift: swirling sweep. */
  shift() {
    this.play(() => {
      this.noise({ dur: 0.9, freq: 300, to: 5000, q: 3, gain: 0.16 });
      this.tone({ freq: 90, to: 360, dur: 0.9, type: 'sine', gain: 0.18, vibrato: { rate: 6, depth: 30 } });
    });
  }

  /** It's your turn: gentle ping. */
  yourTurn() {
    this.play(() => this.tone({ freq: 1320, dur: 0.3, type: 'sine', gain: 0.09 }));
  }

  /** Short droid chatter for AI moves (original random warble, never the same twice). */
  droid() {
    this.play(() => {
      const n = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n; i++) {
        const f = 900 + Math.random() * 1700;
        this.tone({ freq: f, to: f * (0.7 + Math.random() * 0.8), dur: 0.05 + Math.random() * 0.04, type: 'square', gain: 0.035, lowpass: 3200, delay: i * 0.065 });
      }
    });
  }

  /** Subtle UI tick. */
  click() {
    this.play(() => this.tone({ freq: 1800, dur: 0.025, type: 'triangle', gain: 0.06 }));
  }
}

export const sfx = new SfxEngine();
export type SfxName = 'cardDraw' | 'cardPlace' | 'sideCard' | 'stand' | 'endTurn' | 'bust' | 'perfect' | 'win' | 'lose' | 'voided' | 'shuffle' | 'chips' | 'dice' | 'shift' | 'yourTurn' | 'droid' | 'click';
