/**
 * All audio is synthesized with the Web Audio API: a gentle generative
 * soundtrack per world plus soft UI / placement sound effects.
 */
import type { Settings } from '../state/save';

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let delay: DelayNode;
let delayFb: GainNode;
let noiseBuf: AudioBuffer;
let settings: Settings | null = null;

function ensure(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
  } catch {
    /* ignore */
  }
  ctx = new AC();
  master = ctx.createGain();
  master.connect(ctx.destination);
  musicBus = ctx.createGain();
  sfxBus = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 5200;
  musicBus.connect(lp).connect(master);
  sfxBus.connect(master);
  delay = ctx.createDelay(1);
  delay.delayTime.value = 0.36;
  delayFb = ctx.createGain();
  delayFb.gain.value = 0.32;
  const dl = ctx.createBiquadFilter();
  dl.type = 'lowpass';
  dl.frequency.value = 2400;
  delay.connect(dl).connect(delayFb).connect(delay);
  dl.connect(musicBus);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applySettings();
  return ctx;
}

function applySettings() {
  if (!ctx || !settings) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(settings.muted ? 0 : 1, t, 0.05);
  musicBus.gain.setTargetAtTime(settings.music * 0.55, t, 0.1);
  sfxBus.gain.setTargetAtTime(settings.sfx * 0.9, t, 0.05);
}

export function setAudioSettings(s: Settings) {
  settings = s;
  applySettings();
}

/** Must be called from a user gesture (iOS requirement). */
export function unlockAudio() {
  const c = ensure();
  if (!c) return;
  if (c.state !== 'running') void c.resume();
  // a silent buffer kick for older iOS versions
  const b = c.createBufferSource();
  b.buffer = c.createBuffer(1, 1, 22050);
  b.connect(c.destination);
  b.start(0);
  if (wantMusic !== null && !timer) startScheduler();
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function tone(freq: number, start: number, dur: number, opts: { type?: OscillatorType; gain?: number; attack?: number; bus?: AudioNode; detune?: number; slide?: number; send?: number } = {}) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = opts.type ?? 'sine';
  o.frequency.setValueAtTime(freq, start);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(freq * opts.slide, start + dur);
  if (opts.detune) o.detune.value = opts.detune;
  const peak = opts.gain ?? 0.2;
  const a = opts.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + a);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(opts.bus ?? sfxBus);
  if (opts.send) {
    const s = ctx.createGain();
    s.gain.value = opts.send;
    g.connect(s).connect(delay);
  }
  o.start(start);
  o.stop(start + dur + 0.05);
}

function noise(start: number, dur: number, freq: number, gain: number, q = 1) {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  s.connect(f).connect(g).connect(sfxBus);
  s.start(start);
  s.stop(start + dur + 0.02);
}

// ---------------------------------------------------------------- SFX -------
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
let combo = 0;
let lastPlace = 0;

export const sfx = {
  tap() {
    const c = ensure();
    if (!c) return;
    tone(1250, c.currentTime, 0.05, { type: 'sine', gain: 0.08 });
  },
  pick() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(620, t, 0.08, { type: 'triangle', gain: 0.12, slide: 1.5 });
  },
  place() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const now = performance.now();
    combo = now - lastPlace < 2600 ? Math.min(combo + 1, PENTA.length - 1) : 0;
    lastPlace = now;
    const base = 72 + PENTA[combo];
    noise(t, 0.05, 2400, 0.25, 0.8);
    tone(mtof(base - 12) * 1.0, t, 0.12, { type: 'sine', gain: 0.25, slide: 0.5 });
    tone(mtof(base), t + 0.01, 0.35, { type: 'triangle', gain: 0.14 });
    tone(mtof(base + 12), t + 0.01, 0.25, { type: 'sine', gain: 0.06 });
  },
  wrong() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(260, t, 0.18, { type: 'triangle', gain: 0.14, slide: 0.65 });
    tone(196, t + 0.08, 0.18, { type: 'sine', gain: 0.1, slide: 0.8 });
  },
  undo() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    tone(700, t, 0.1, { type: 'sine', gain: 0.12, slide: 0.6 });
  },
  phase() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    [79, 84, 88].forEach((m, i) => tone(mtof(m), t + i * 0.08, 0.5, { type: 'sine', gain: 0.09 }));
  },
  complete() {
    const c = ensure();
    if (!c) return;
    const t = c.currentTime + 0.05;
    const notes = [72, 76, 79, 84, 88, 91];
    notes.forEach((m, i) => {
      tone(mtof(m), t + i * 0.09, 0.9, { type: 'triangle', gain: 0.13 });
      tone(mtof(m + 12), t + i * 0.09, 0.6, { type: 'sine', gain: 0.05 });
    });
    [60, 64, 67, 72].forEach((m) => tone(mtof(m), t + 0.55, 1.8, { type: 'sine', gain: 0.07, attack: 0.05 }));
    for (let i = 0; i < 10; i++) noise(t + 0.6 + i * 0.07, 0.15, 6000 + Math.random() * 3000, 0.05, 6);
  },
};

// -------------------------------------------------------------- MUSIC -------
interface Mood {
  bpm: number;
  root: number;
  chords: number[][]; // semitone offsets from root
  scale: number[];
  wave: OscillatorType;
  density: number;
}

const MOODS: Mood[] = [
  // countryside: warm & folky
  { bpm: 84, root: 60, chords: [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]], scale: [0, 2, 4, 7, 9], wave: 'triangle', density: 0.55 },
  // city: jazzy sevenths
  { bpm: 78, root: 58, chords: [[0, 4, 7, 11], [-1, 2, 7, 9], [-3, 0, 5, 7], [-5, -1, 2, 5]], scale: [0, 2, 4, 7, 9, 11], wave: 'sine', density: 0.5 },
  // recreation: bright & bouncy
  { bpm: 100, root: 62, chords: [[0, 4, 7], [-5, -1, 2], [-3, 0, 4], [-7, -3, 0]], scale: [0, 2, 4, 7, 9], wave: 'triangle', density: 0.65 },
  // coastal: breezy
  { bpm: 72, root: 57, chords: [[0, 4, 7, 14], [-3, 0, 4, 11], [-7, -3, 2, 7], [-5, -1, 2, 9]], scale: [0, 2, 4, 7, 9], wave: 'sine', density: 0.45 },
];

let wantMusic: number | null = null;
let timer: number | undefined;
let nextBeat = 0;
let beat = 0;
let melodyPos = 2;

function startScheduler() {
  if (!ctx) return;
  window.clearInterval(timer);
  nextBeat = ctx.currentTime + 0.1;
  beat = 0;
  timer = window.setInterval(schedule, 60);
}

function schedule() {
  if (!ctx || wantMusic === null) return;
  if (ctx.state !== 'running') return;
  const mood = MOODS[wantMusic % MOODS.length];
  const spb = 60 / mood.bpm / 2; // eighth notes
  while (nextBeat < ctx.currentTime + 0.4) {
    const bar = Math.floor(beat / 8);
    const chord = mood.chords[bar % mood.chords.length];
    const t = nextBeat;
    const inBar = beat % 8;
    if (inBar === 0) {
      // pad chord
      for (const n of chord) {
        tone(mtof(mood.root + n), t, spb * 8.4, { type: 'sine', gain: 0.045, attack: 0.5, bus: musicBus });
        tone(mtof(mood.root + n), t, spb * 8.4, { type: mood.wave, gain: 0.022, attack: 0.7, bus: musicBus, detune: 7 });
      }
      tone(mtof(mood.root + chord[0] - 24), t, spb * 6, { type: 'sine', gain: 0.09, attack: 0.04, bus: musicBus });
    }
    if (inBar === 4) tone(mtof(mood.root + chord[0] - 17), t, spb * 3, { type: 'sine', gain: 0.06, attack: 0.04, bus: musicBus });
    // melody
    const strong = inBar % 2 === 0;
    if (Math.random() < (strong ? mood.density : mood.density * 0.35)) {
      melodyPos += Math.round((Math.random() - 0.5) * 3);
      melodyPos = Math.max(0, Math.min(mood.scale.length * 2 - 1, melodyPos));
      const oct = Math.floor(melodyPos / mood.scale.length);
      let note = mood.root + 12 + oct * 12 + mood.scale[melodyPos % mood.scale.length];
      // gravitate toward chord tones on strong beats
      if (strong && Math.random() < 0.5) note = mood.root + 12 + chord[Math.floor(Math.random() * chord.length)] + (oct ? 12 : 0);
      tone(mtof(note), t, spb * 2.2, { type: 'triangle', gain: 0.05, bus: musicBus, send: 0.45 });
      tone(mtof(note + 12), t, spb * 0.8, { type: 'sine', gain: 0.012, bus: musicBus });
    }
    // soft shaker
    if (mood.bpm > 80 && inBar % 2 === 1) noiseMusic(t, 0.04, 7000, 0.012);
    nextBeat += spb;
    beat++;
  }
}

function noiseMusic(start: number, dur: number, freq: number, gain: number) {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  s.connect(f).connect(g).connect(musicBus);
  s.start(start);
  s.stop(start + dur + 0.02);
}

export function playMusic(mood: number) {
  if (wantMusic === mood && timer) return;
  wantMusic = mood;
  if (ctx) {
    // gentle crossfade by dipping the music bus
    if (settings) {
      const t = ctx.currentTime;
      musicBus.gain.cancelScheduledValues(t);
      musicBus.gain.setValueAtTime(musicBus.gain.value, t);
      musicBus.gain.linearRampToValueAtTime(0.0001, t + 0.4);
      musicBus.gain.linearRampToValueAtTime(settings.music * 0.55, t + 1.6);
    }
    startScheduler();
  }
}

/** Pause audio when the app is hidden (saves battery, iOS etiquette). */
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) void ctx.suspend();
  else void ctx.resume();
});
