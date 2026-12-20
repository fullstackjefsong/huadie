/**
 * Synthesized guqin music and sound effects, built entirely with the Web Audio API.
 * Plucked strings use Karplus–Strong; harmonics (泛音) are soft sine bells; slides (吟猱) bend playbackRate.
 */

export type Mood = 'title' | 'infancy' | 'study' | 'stand' | 'clear' | 'mandate' | 'ear' | 'free' | 'choice' | 'silent';

interface MoodSpec {
  notes: [number, number];
  gap: [number, number];
  rest: [number, number];
  low: number;
  span: number;
  harmonics: number;
  slides: number;
  drone: number;
  arpeggio?: boolean;
}

const MOODS: Record<Exclude<Mood, 'silent'>, MoodSpec> = {
  title: { notes: [2, 4], gap: [0.7, 1.2], rest: [4.5, 7.5], low: 3, span: 6, harmonics: 0.3, slides: 0.6, drone: 0.6 },
  infancy: { notes: [3, 5], gap: [0.6, 0.9], rest: [3, 5], low: 7, span: 6, harmonics: 0.85, slides: 0.2, drone: 0.15 },
  study: { notes: [3, 5], gap: [0.45, 0.75], rest: [3.5, 5.5], low: 4, span: 7, harmonics: 0.2, slides: 0.5, drone: 0.3 },
  stand: { notes: [4, 6], gap: [0.36, 0.56], rest: [2.6, 4.2], low: 3, span: 7, harmonics: 0.2, slides: 0.45, drone: 0.4 },
  clear: { notes: [4, 7], gap: [0.3, 0.48], rest: [2.2, 3.6], low: 3, span: 8, harmonics: 0.25, slides: 0.3, drone: 0.5 },
  mandate: { notes: [4, 6], gap: [0.4, 0.62], rest: [2.6, 4], low: 4, span: 8, harmonics: 0.35, slides: 0.4, drone: 0.45 },
  ear: { notes: [3, 4], gap: [0.75, 1.15], rest: [4, 6.5], low: 4, span: 7, harmonics: 0.5, slides: 0.6, drone: 0.4 },
  free: { notes: [5, 8], gap: [0.2, 0.32], rest: [1.4, 2.4], low: 5, span: 10, harmonics: 0.6, slides: 0.3, drone: 0.8, arpeggio: true },
  choice: { notes: [1, 2], gap: [1.2, 1.8], rest: [6, 9], low: 3, span: 6, harmonics: 0.4, slides: 0.7, drone: 0 },
};

// D 宫 pentatonic: 宫 商 角 徵 羽.
const PENTATONIC = [0, 2, 4, 7, 9];
const BASE_HZ = 73.42; // D2, the guqin's low open-string register
const STORAGE_KEY = 'huadie:muted';
const LOOKAHEAD = 0.4;
const MASTER_LEVEL = 0.9;

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Frequency of a pentatonic degree counted upward from D2. */
function degreeHz(degree: number): number {
  const octave = Math.floor(degree / 5);
  const step = PENTATONIC[((degree % 5) + 5) % 5];
  return BASE_HZ * 2 ** (octave + step / 12);
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private reverb!: ConvolverNode;
  private readonly strings = new Map<string, AudioBuffer>();
  private noise!: AudioBuffer;
  private mood: Mood = 'silent';
  private bright = false;
  private nextPhrase = 0;
  private lastDegree = 5;
  private airNote = 0;
  private notes = 0;
  muted = false;
  private readonly listeners = new Set<(muted: boolean) => void>();

  constructor() {
    try {
      this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    if (typeof window === 'undefined') return;
    // Browsers only allow audio after a gesture, so the context starts on the first press or touch.
    const unlock = () => this.unlock();
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => window.addEventListener(type, unlock, { capture: true }));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.build(this.ctx);
      window.setInterval(() => this.schedule(), 120);
    }
    if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume();
  }

  private build(ctx: AudioContext): void {
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MASTER_LEVEL;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 3;
    this.master.connect(compressor).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(ctx, 4.2);
    const wet = ctx.createGain();
    wet.gain.value = 0.42;
    this.reverb.connect(wet).connect(this.master);

    this.music = ctx.createGain();
    this.music.gain.value = 0.55;
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.7;
    [this.music, this.sfx].forEach((bus) => {
      bus.connect(this.master);
      bus.connect(this.reverb);
    });

    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.nextPhrase = ctx.currentTime + 0.6;
  }

  /** A long, dark hall: decaying stereo noise, smoothed so the tail stays soft. */
  private impulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        smooth = smooth * 0.55 + (Math.random() * 2 - 1) * 0.45;
        data[i] = smooth * (1 - t) ** 3.2;
      }
    }
    return buffer;
  }

  /** Karplus–Strong string, rendered once per pitch and brightness, then reused. */
  private string(hz: number, bright: number): AudioBuffer {
    const ctx = this.ctx!;
    const key = `${hz.toFixed(2)}:${bright}`;
    const cached = this.strings.get(key);
    if (cached) return cached;
    const rate = ctx.sampleRate;
    const seconds = hz < 120 ? 6 : hz < 300 ? 4.5 : 3;
    const length = Math.floor(rate * seconds);
    const buffer = ctx.createBuffer(1, length, rate);
    const out = buffer.getChannelData(0);
    const period = Math.max(2, Math.round(rate / hz));
    const ring = new Float32Array(period);
    // A softened excitation gives the warm, silk-string attack rather than a bright pick.
    let prev = 0;
    for (let i = 0; i < period; i++) {
      prev += (Math.random() * 2 - 1 - prev) * bright;
      ring[i] = prev;
    }
    const decay = hz < 120 ? 0.9985 : hz < 300 ? 0.9978 : 0.9965;
    let index = 0;
    for (let i = 0; i < length; i++) {
      const next = (index + 1) % period;
      const value = ring[index];
      out[i] = value;
      ring[index] = decay * 0.5 * (value + ring[next]);
      index = next;
    }
    let peak = 0;
    for (let i = 0; i < Math.min(length, rate); i++) peak = Math.max(peak, Math.abs(out[i]));
    if (peak > 0) for (let i = 0; i < length; i++) out[i] /= peak;
    this.strings.set(key, buffer);
    return buffer;
  }

  private get ready(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  // ─── voices ──────────────────────────────────────────────────────────────

  /** A plucked string. `slide` is in semitones: positive slides up into the note, negative falls away after it. */
  private pluck(hz: number, at: number, gain: number, bus: GainNode, options: { slide?: number; vibrato?: boolean; bright?: number; length?: number } = {}): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.string(hz, options.bright ?? 0.5);
    const rate = source.playbackRate;
    if (options.slide && options.slide > 0) {
      rate.setValueAtTime(2 ** (-options.slide / 12), at);
      rate.setValueAtTime(2 ** (-options.slide / 12), at + 0.06);
      rate.exponentialRampToValueAtTime(1, at + 0.32);
    } else if (options.slide && options.slide < 0) {
      rate.setValueAtTime(1, at + 0.5);
      rate.exponentialRampToValueAtTime(2 ** (options.slide / 12), at + 1.3);
    }
    if (options.vibrato) {
      // 吟: a slow, narrowing waver after the note has spoken.
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 4.6;
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(0.009, at + 0.5);
      depth.gain.linearRampToValueAtTime(0, at + 2.4);
      lfo.connect(depth).connect(rate);
      lfo.start(at);
      lfo.stop(at + 2.5);
    }
    const body = ctx.createBiquadFilter();
    body.type = 'lowpass';
    body.frequency.value = Math.min(4200, hz * 9);
    body.Q.value = 0.4;
    const amp = ctx.createGain();
    const length = Math.min(options.length ?? source.buffer.duration, source.buffer.duration);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.setValueAtTime(gain, at + Math.max(0.05, length - 0.35));
    amp.gain.linearRampToValueAtTime(0, at + length);
    source.connect(body).connect(amp).connect(bus);
    source.start(at);
    source.stop(at + length + 0.05);
    this.notes++;
  }

  /** A harmonic (泛音): a pure, bell-like tone touched lightly on the string. */
  private harmonic(hz: number, at: number, gain: number, bus: GainNode, length = 2.6): void {
    const ctx = this.ctx!;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(gain, at + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0008, at + length);
    amp.connect(bus);
    [1, 2, 3].forEach((partial, index) => {
      const osc = ctx.createOscillator();
      const level = ctx.createGain();
      osc.frequency.value = hz * partial;
      level.gain.value = [1, 0.22, 0.06][index];
      osc.connect(level).connect(amp);
      osc.start(at);
      osc.stop(at + length + 0.05);
    });
    this.notes++;
  }

  /** A stone chime (磬): inharmonic partials that ring when a station is reached. */
  private chime(hz: number, at: number, gain: number): void {
    const ctx = this.ctx!;
    [1, 2.76, 5.4, 8.93].forEach((ratio, index) => {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.frequency.value = hz * ratio;
      const length = [5, 3.2, 1.8, 1.1][index];
      amp.gain.setValueAtTime(0, at);
      amp.gain.linearRampToValueAtTime(gain * [1, 0.45, 0.22, 0.1][index], at + 0.004);
      amp.gain.exponentialRampToValueAtTime(0.0006, at + length);
      osc.connect(amp).connect(this.sfx);
      osc.start(at);
      osc.stop(at + length + 0.05);
    });
    this.notes++;
  }

  /** Filtered noise for breath, mist and wood: a band sweeping from one frequency to another. */
  private breath(at: number, length: number, gain: number, from: number, to: number, q = 1.2, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(gain, at + Math.min(0.04, length * 0.3));
    amp.gain.exponentialRampToValueAtTime(0.0005, at + length);
    source.connect(filter).connect(amp).connect(this.sfx);
    source.start(at, Math.random() * 0.5);
    source.stop(at + length + 0.05);
  }

  private thump(at: number, gain: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.frequency.setValueAtTime(120, at);
    osc.frequency.exponentialRampToValueAtTime(55, at + 0.12);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0005, at + 0.16);
    osc.connect(amp).connect(this.sfx);
    osc.start(at);
    osc.stop(at + 0.2);
  }

  // ─── generative music ────────────────────────────────────────────────────

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    // A new stretch of life begins after a short breath of silence.
    if (this.ctx) this.nextPhrase = this.ctx.currentTime + (mood === 'choice' ? 2.5 : 1.2);
  }

  /** The other path sounds brighter and busier: higher, quicker phrases with more shimmer. */
  setBright(bright: boolean): void {
    this.bright = bright;
  }

  private schedule(): void {
    if (!this.ready || this.mood === 'silent') return;
    const now = this.ctx!.currentTime;
    if (this.nextPhrase - now > LOOKAHEAD) return;
    const base = MOODS[this.mood];
    const spec: MoodSpec = this.bright && this.mood !== 'choice'
      ? {
        ...base,
        low: base.low + 2,
        gap: [base.gap[0] * 0.8, base.gap[1] * 0.8],
        rest: [base.rest[0] * 0.7, base.rest[1] * 0.7],
        harmonics: Math.min(1, base.harmonics + 0.2),
      }
      : base;
    this.nextPhrase = this.phrase(spec, Math.max(this.nextPhrase, now + 0.05));
  }

  /** Schedules one phrase starting at `at` and returns when the next should begin. */
  private phrase(spec: MoodSpec, at: number): number {
    const count = Math.round(rand(spec.notes[0], spec.notes[1]));
    const top = spec.low + spec.span;
    let t = at;
    if (Math.random() < spec.drone) {
      // 散音: an open low string under the phrase, sometimes with its fifth.
      this.pluck(degreeHz(0), t, 0.22, this.music, { bright: 0.3 });
      if (spec.arpeggio) this.pluck(degreeHz(3), t + 0.04, 0.12, this.music, { bright: 0.3 });
    }
    let degree = clamp(this.lastDegree, spec.low, top);
    const rising = spec.arpeggio && Math.random() < 0.65;
    for (let i = 0; i < count; i++) {
      const last = i === count - 1;
      degree += rising ? pick([1, 1, 2]) : pick([-2, -1, -1, 0, 1, 1, 2]);
      if (degree < spec.low) degree = spec.low + 1;
      if (degree > top) degree = rising ? spec.low + 1 : top - 1;
      // Phrases come home to 宫 or 徵.
      if (last && !rising) {
        const homes = [0, 3].map((step) => Math.round((degree - step) / 5) * 5 + step);
        degree = clamp(Math.abs(homes[0] - degree) <= Math.abs(homes[1] - degree) ? homes[0] : homes[1], spec.low, top);
      }
      const hz = degreeHz(degree);
      if (Math.random() < spec.harmonics) {
        this.harmonic(hz < 220 ? hz * 2 : hz, t, last ? 0.13 : 0.1, this.music, last ? 3.4 : 2.4);
      } else {
        const slide = Math.random() < spec.slides ? (last && Math.random() < 0.5 ? -1 : 2) : 0;
        this.pluck(hz, t, last ? 0.42 : 0.34, this.music, { slide, vibrato: last && Math.random() < 0.7, bright: 0.45 });
      }
      t += rand(spec.gap[0], spec.gap[1]) * (i % 3 === 2 ? 1.5 : 1);
    }
    this.lastDegree = degree;
    return t + rand(spec.rest[0], spec.rest[1]);
  }

  // ─── effects ─────────────────────────────────────────────────────────────

  private now(): number | null {
    return this.ready ? this.ctx!.currentTime + 0.005 : null;
  }

  jump(air = false): void {
    const t = this.now();
    if (t === null) return;
    if (air) {
      // In the free years each mid-air leap sounds the next note of a rising scale.
      this.airNote = (this.airNote + 1) % 8;
      this.harmonic(degreeHz(10 + this.airNote), t, 0.09, this.sfx, 1.6);
      this.breath(t, 0.22, 0.05, 900, 2600);
      return;
    }
    this.airNote = 0;
    this.breath(t, 0.2, 0.07, 500, 1500, 1.4);
    this.harmonic(degreeHz(13), t + 0.01, 0.035, this.sfx, 0.7);
  }

  land(soft = false): void {
    const t = this.now();
    if (t === null) return;
    this.thump(t, soft ? 0.08 : 0.16);
    this.breath(t, 0.12, soft ? 0.03 : 0.05, 900, 300, 0.8, 'lowpass');
  }

  stumble(): void {
    const t = this.now();
    if (t === null) return;
    this.breath(t, 0.09, 0.12, 380, 260, 4);
    this.pluck(degreeHz(1), t + 0.02, 0.3, this.sfx, { slide: -2, bright: 0.25, length: 1.2 });
  }

  /** A software fault: a dry, buzzing string. */
  glitch(): void {
    const t = this.now();
    if (t === null) return;
    this.breath(t + 0.05, 0.05, 0.07, 2600, 2400, 9);
    this.breath(t + 0.12, 0.04, 0.05, 1700, 1600, 9);
  }

  /** The charge runs out: a low open string, left to ring into silence. */
  fade(): void {
    const t = this.now();
    if (t === null) return;
    this.pluck(degreeHz(0), t, 0.35, this.sfx, { slide: -1, vibrato: true, bright: 0.2 });
    this.harmonic(degreeHz(5), t + 1.6, 0.06, this.sfx, 3.6);
  }

  dissolve(): void {
    const t = this.now();
    if (t === null) return;
    this.breath(t, 0.9, 0.05, 700, 5200, 0.7, 'highpass');
    this.harmonic(degreeHz(12), t + 0.15, 0.05, this.sfx, 2);
  }

  wordsToMusic(): void {
    const t = this.now();
    if (t === null) return;
    [10, 12, 13].forEach((degree, i) => this.harmonic(degreeHz(degree), t + i * 0.11, 0.07, this.sfx, 1.8));
  }

  blossom(count: number): void {
    const t = this.now();
    if (t === null) return;
    this.harmonic(degreeHz(10 + (count % 9)), t, 0.1, this.sfx, 2.2);
    this.breath(t, 0.3, 0.025, 3000, 6000, 0.8, 'highpass');
  }

  carried(): void {
    const t = this.now();
    if (t === null) return;
    [12, 14, 15, 17].forEach((degree, i) => this.harmonic(degreeHz(degree), t + i * 0.18, 0.05, this.sfx, 2.4));
  }

  hover(): void {
    const t = this.now();
    if (t === null) return;
    this.breath(t, 0.05, 0.06, 1800, 1500, 6);
  }

  choose(): void {
    const t = this.now();
    if (t === null) return;
    this.pluck(degreeHz(5), t, 0.4, this.sfx, { slide: 2, vibrato: true });
  }

  update(): void {
    const t = this.now();
    if (t === null) return;
    this.harmonic(degreeHz(8), t, 0.1, this.sfx, 2.8);
    this.harmonic(degreeHz(10), t + 0.28, 0.12, this.sfx, 3.4);
  }

  /** The other path: a calm low open string, never a penalty sound. */
  otherPath(): void {
    const t = this.now();
    if (t === null) return;
    this.pluck(degreeHz(0), t, 0.4, this.sfx, { vibrato: true, bright: 0.3 });
    this.pluck(degreeHz(4), t + 0.9, 0.22, this.sfx, { slide: -1, bright: 0.35 });
  }

  station(): void {
    const t = this.now();
    if (t === null) return;
    this.chime(degreeHz(8), t, 0.14);
  }

  begin(): void {
    const t = this.now();
    if (t === null) return;
    this.pluck(degreeHz(3), t, 0.45, this.sfx, { slide: 3, vibrato: true });
    this.harmonic(degreeHz(10), t + 0.5, 0.08, this.sfx, 3);
  }

  /** The butterfly rises: harmonics climb the scale, then the open strings ring together. */
  transcend(): void {
    this.setMood('silent');
    const t = this.now();
    if (t === null) return;
    for (let i = 0; i < 14; i++) this.harmonic(degreeHz(8 + i), t + i * 0.21, 0.07 + i * 0.004, this.sfx, 3);
    const chord = t + 14 * 0.21 + 0.3;
    [0, 3, 5, 8].forEach((degree, i) => this.pluck(degreeHz(degree), chord + i * 0.06, 0.3, this.sfx, { vibrato: i === 0, bright: 0.35 }));
    this.chime(degreeHz(10), chord + 0.4, 0.08);
  }

  // ─── mute ────────────────────────────────────────────────────────────────

  toggleMute(): void {
    this.muted = !this.muted;
    try {
      localStorage.setItem(STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Storage may be unavailable in private modes; muting still works for this session.
    }
    if (this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : MASTER_LEVEL, now, 0.08);
    }
    this.listeners.forEach((listener) => listener(this.muted));
  }

  onMute(listener: (muted: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Development inspection only. */
  get debug(): { state: string; mood: Mood; muted: boolean; notes: number; strings: number } {
    return { state: this.ctx?.state ?? 'none', mood: this.mood, muted: this.muted, notes: this.notes, strings: this.strings.size };
  }
}

export const sound = new SoundEngine();
