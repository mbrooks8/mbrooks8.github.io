// Soft pencil-and-paper sounds, all made on the fly with Web Audio (no sound files; the music is music.js's one file).
// Scratches are filtered noise with a grainy envelope; chimes are little wooden/marimba tones.
// Nothing plays until the first tap (browsers need one), and nothing at all with Sound off.
import { store } from './store.js';
import { EV_WINFX } from './event-packs.js';
import { startMusic, syncMusic, musicQuiet } from './music.js';
import { signal } from './testing.js';

let ctx = null, out = null, noise = null, musicBus = null;
// Where the sound being built right now goes: its own level control (LOUD below), or straight to [out].
let bus = null;
let lastAt = {};

function audio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  try {
    // iPhone: mix with the person's music instead of stopping it.
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch (e) { /* not supported */ }
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return null; }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 4;
  out = ctx.createGain();
  musicBus = ctx.createGain();
  out.connect(comp); musicBus.connect(comp); comp.connect(ctx.destination);
  applyVolumes();
  // One second of soft (pinkish) noise, reused by every scratch.
  const n = ctx.sampleRate;
  noise = ctx.createBuffer(1, n, n);
  const d = noise.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + 0.029 * w; b1 = 0.985 * b1 + 0.032 * w; b2 = 0.95 * b2 + 0.048 * w;
    d[i] = (b0 + b1 + b2 + w * 0.18) * 0.55;
  }
  return ctx;
}

// The sliders: each one's loudest (at 100). Half way (50, where both start) is a quarter of it, the levels Michael picked
// on 2026-12-02; the top is 12 dB above that. The music's top stays well under the effects' top.
export const SFX_TOP = 0.7, MUSIC_TOP = 0.16;

/** Sets the sound-effects and music levels from Settings (call again whenever a slider moves). */
export function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  out.gain.setTargetAtTime(SFX_TOP * (store.sfxVolume / 100) ** 2, t, 0.02);
  musicBus.gain.setTargetAtTime(store.sound ? MUSIC_TOP * (store.musicVolume / 100) ** 2 : 0, t, 0.05);
  syncMusic();
}

/** For music.js: the shared audio context and the music level control (null if audio isn't available). */
export function musicAudio() {
  const c = audio();
  return c ? { ctx: c, bus: musicBus, note, noise } : null;
}

/** Call from a tap: wakes the audio up (browsers only allow it after a gesture). */
export function unlockSound() {
  if (!store.sound) return;
  const c = audio();
  if (c && c.state !== 'running') c.resume().catch(() => {});
  startMusic();
}

function ready() {
  if (!store.sound) return null;
  const c = audio();
  if (!c) return null;
  if (c.state === 'closed') return null;
  // Still waking up: sounds queue and play the moment it does.
  if (c.state !== 'running') c.resume().catch(() => {});
  return c;
}

/** A pencil-ish scratch: band-passed noise with a grainy, uneven envelope. */
function scratch(c, t, { dur = 0.12, freq = 3000, q = 1, gain = 0.5, sweep = 1, grain = 10, hp = 700 } = {}) {
  const src = c.createBufferSource();
  src.buffer = noise;
  src.playbackRate.value = 0.9 + Math.random() * 0.2;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass'; bp.Q.value = q;
  bp.frequency.setValueAtTime(freq * (0.92 + Math.random() * 0.16), t);
  bp.frequency.linearRampToValueAtTime(freq * sweep, t + dur);
  const hpf = c.createBiquadFilter();
  hpf.type = 'highpass'; hpf.frequency.value = hp;
  const g = c.createGain();
  // Grain: graphite catching on paper fibres.
  const steps = 32, curve = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const x = i / (steps - 1);
    const shape = Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 0.7;
    const bumps = 0.65 + 0.35 * Math.abs(Math.sin(x * grain * Math.PI + Math.random()));
    curve[i] = Math.max(0, shape * bumps * gain * 2.5 * (0.85 + Math.random() * 0.3));
  }
  curve[steps - 1] = 0;
  g.gain.setValueAtTime(0, t);
  g.gain.setValueCurveAtTime(curve, t + 0.002, dur);
  src.connect(bp); bp.connect(hpf); hpf.connect(g); g.connect(bus || out);
  src.start(t, Math.random() * 0.7, dur + 0.05);
}

/** The soft tap of a pencil tip touching the paper. */
function tap(c, t, { gain = 0.35, freq = 900 } = {}) {
  const src = c.createBufferSource();
  src.buffer = noise;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(gain * 2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
  src.connect(lp); lp.connect(g); g.connect(bus || out);
  src.start(t, Math.random() * 0.8, 0.05);
}

/** A little wooden note (marimba-ish): a sine with a quick, quiet overtone. */
export function note(c, t, f, { gain = 0.22, dur = 0.55, bright = 0.25, dest } = {}) {
  const g = c.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  const o1 = c.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
  const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 4.01;
  const g2 = c.createGain();
  g2.gain.setValueAtTime(bright, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + Math.min(0.12, dur));
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(dest || bus || out);
  o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
}

/** A soft sliding blip (a water drop, a pop): a sine that glides from [f1] to [f2]. */
function bend(c, t, f1, f2, { gain = 0.1, dur = 0.1 } = {}) {
  const o = c.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.8);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g); g.connect(bus || out); o.start(t); o.stop(t + dur + 0.03);
}

// A gentle scale (major pentatonic), so any run of notes sounds friendly.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];

// How loud each sound is, next to drawing a fence (Michael, 2026-12-02: "everything should be relative to the draw sound").
// DRAW is the one number that moves them all together; LOUD is each sound as a share of the draw sound's loudness
// (1 = as loud as drawing, 0.5 = half). EVEN only makes the recipes below equally loud to begin with: it is measured,
// not chosen (`node tools/sound-levels.mjs` prints it), and changes only when a recipe does. The win's own sounds
// (Trace, Fill, Show, further down) are not in this table.
export const DRAW = 1;
export const LOUD = {
  fence: 1, friend: 1, // drawing, yours and a friend's
  erase: 0.7, cross: 0.75, flick: 0.55, // a little under drawing (erase was 1.45 until 2026-12-02)
  collect: 0.8, leave: 0.9, oops: 0.95,
  ping: 1.3, streak: 1.45, stamp: 1.45, join: 1.5, hint: 1.75,
  buy: 1.95, done: 1.95, tick: 2.45, go: 3.2, // the big moments, and the versus countdown
  rustle: 0.5,
  place: 1.5, turn: 1.2, cheer: 2, // a picture's piece lands, its pieces turn over, the image is whole
};
export const EVEN = {
  fence: 1, friend: 1, erase: 0.64, cross: 1.3, flick: 1.83, collect: 1.23, leave: 1.12, oops: 1.04, ping: 0.78, streak: 0.69, stamp: 0.69,
  join: 0.67, hint: 0.57, buy: 0.51, done: 0.52, tick: 0.41, go: 0.31, rustle: 1.9, place: 0.87, turn: 1.24, cheer: 0.4,
};

const SOUNDS = {
  // The sounds marked "picked" are Michael's picks from the sound tryout (2026-12-01).
  // A quick, crisp pencil stroke (picked).
  fence(c, t) { tap(c, t, { gain: 0.28, freq: 1200 }); scratch(c, t + 0.006, { dur: 0.07, freq: 3400, sweep: 1.3, gain: 0.45, grain: 5 }); },
  cross(c, t) {
    scratch(c, t, { dur: 0.055, freq: 3800, q: 1.3, gain: 0.42, grain: 4 });
    scratch(c, t + 0.085, { dur: 0.055, freq: 3500, q: 1.3, gain: 0.42, grain: 4 });
  },
  // A rubber eraser: lower, softer, back and forth.
  erase(c, t) {
    scratch(c, t, { dur: 0.09, freq: 900, q: 0.8, gain: 0.5, sweep: 1.25, grain: 3, hp: 250 });
    scratch(c, t + 0.1, { dur: 0.08, freq: 1050, q: 0.8, gain: 0.38, sweep: 0.85, grain: 3, hp: 250 });
  },
  // Someone else's pencil on the shared co-op board: the same quick stroke as your own (picked).
  friend(c, t) { SOUNDS.fence(c, t); },
  // Undo / redo: a quick paper flick.
  flick(c, t) { scratch(c, t, { dur: 0.05, freq: 5200, q: 0.6, gain: 0.25, grain: 2, hp: 2000 }); },
  hint(c, t) { note(c, t, 1318.51, { gain: 0.1, dur: 0.5, bright: 0.4 }); note(c, t + 0.09, 1567.98, { gain: 0.09, dur: 0.6, bright: 0.4 }); },
  oops(c, t) { note(c, t, 392, { gain: 0.14, dur: 0.3, bright: 0.1 }); note(c, t + 0.12, 349.23, { gain: 0.12, dur: 0.35, bright: 0.1 }); },
  // A water drop: one round plip (picked).
  ping(c, t) { bend(c, t, 1100, 1750, { gain: 0.16, dur: 0.11 }); note(c, t + 0.07, 1567.98, { gain: 0.04, dur: 0.3, bright: 0 }); },
  // A warm hello: three notes climbing gently (picked).
  join(c, t) { [0, 2, 3].forEach((s, i) => note(c, t + i * 0.1, SCALE[s], { gain: 0.11, dur: 0.5, bright: 0.15 })); },
  // A small, quiet step down (picked).
  leave(c, t) { note(c, t, 659.25, { gain: 0.08, dur: 0.4, bright: 0.1 }); note(c, t + 0.14, 523.25, { gain: 0.08, dur: 0.55, bright: 0.1 }); },
  // Collect on a task or achievement: a round little pop (picked; it used to borrow the stamp's thunk).
  collect(c, t) { bend(c, t, 480, 900, { gain: 0.16, dur: 0.09 }); note(c, t + 0.05, SCALE[5], { gain: 0.05, dur: 0.4, bright: 0.1 }); },
  // Bought in the Shop, "yours now": three notes up, the last one rings (picked).
  buy(c, t) { note(c, t, SCALE[2], { gain: 0.1, dur: 0.3 }); note(c, t + 0.09, SCALE[3], { gain: 0.1, dur: 0.3 }); note(c, t + 0.18, SCALE[5], { gain: 0.12, dur: 0.9 }); },
  // The daily streak grew: a soft chord with one high sparkle (picked).
  streak(c, t) { [0, 2, 3].forEach((s, i) => note(c, t + i * 0.04, SCALE[s], { gain: 0.07, dur: 1.3, bright: 0.08 })); note(c, t + 0.3, SCALE[8], { gain: 0.04, dur: 0.6, bright: 0.5 }); },
  tick(c, t) { note(c, t, 523.25, { gain: 0.3, dur: 0.25, bright: 0.35 }); },
  go(c, t) { note(c, t, 1046.5, { gain: 0.2, dur: 0.5, bright: 0.35 }); note(c, t, 659.25, { gain: 0.12, dur: 0.5 }); },
  // Someone else won the race: a kind little "well played".
  done(c, t) { note(c, t, 783.99, { gain: 0.14, dur: 0.45 }); note(c, t + 0.15, 659.25, { gain: 0.14, dur: 0.45 }); note(c, t + 0.3, 783.99, { gain: 0.14, dur: 0.7 }); },
  // Paper confetti.
  // The Clean stamp landing (clean.js): a low wooden thunk with a papery slap.
  stamp(c, t) {
    const o = c.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.14);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(bus || out); o.start(t); o.stop(t + 0.25);
    tap(c, t, { gain: 0.55, freq: 520 });
    scratch(c, t + 0.004, { dur: 0.06, freq: 1400, q: 0.8, gain: 0.3, grain: 2, hp: 300 });
  },
  // A piece of a picture lands in its place: a cardboard knock and two notes up.
  place(c, t) {
    bend(c, t, 210, 85, { gain: 0.45, dur: 0.12 }); tap(c, t, { gain: 0.4, freq: 900 });
    note(c, t + 0.05, SCALE[3], { gain: 0.07, dur: 0.4, bright: 0.15 }); note(c, t + 0.14, SCALE[5], { gain: 0.07, dur: 0.6, bright: 0.15 });
  },
  // Its pieces turn over one by one into the image (2 s): paper flicks, and notes that climb.
  turn(c, t) {
    for (let i = 0; i < 22; i++) scratch(c, t + 0.1 + i * 0.08 + Math.random() * 0.03, { dur: 0.05, freq: 3600 + Math.random() * 1800, q: 0.6, gain: 0.12, grain: 2, hp: 1800 });
    for (let i = 0; i < 9; i++) note(c, t + 0.1 + i * 0.2, SCALE[i], { gain: 0.05, dur: 0.6, bright: 0.12 });
  },
  // The image is whole: a full chord with bells over it.
  cheer(c, t) {
    [SCALE[0] / 2, SCALE[0], SCALE[2], SCALE[3], SCALE[5]].forEach((f, i) => note(c, t + i * 0.03, f, { gain: 0.09, dur: 1.9, bright: 0.12 }));
    [5, 7, 8].forEach((s, i) => note(c, t + 0.22 + i * 0.12, SCALE[s], { gain: 0.05, dur: 0.9, bright: 0.35 }));
  },
  rustle(c, t) {
    for (let i = 0; i < 6; i++) scratch(c, t + i * 0.05 + Math.random() * 0.03, { dur: 0.07, freq: 1800 + Math.random() * 2400, q: 0.7, gain: 0.16, grain: 2, hp: 900 });
  },
};

/** Plays a sound by name. Rapid repeats of the same sound are thinned out. */
export function play(name) {
  if (!store.sound || !SOUNDS[name]) return;
  signal('sound:' + name);
  const c = ready();
  if (!c) return;
  const now = c.currentTime;
  if (lastAt[name] && now - lastAt[name] < 0.04) return;
  lastAt[name] = now;
  try { playAt(name, now + 0.005); } catch (e) { signal('sound-error:' + name); /* never let a sound break the game */ }
}

const levels = {};
/** Builds the sound [name] to start at [t], at its level from LOUD (play() is this, now; tools/sound-levels.mjs measures with it). */
export function playAt(name, t) {
  const c = audio();
  if (!c || !SOUNDS[name]) return;
  if (!levels[name]) { levels[name] = c.createGain(); levels[name].gain.value = DRAW * (LOUD[name] ?? 1) * (EVEN[name] ?? 1); levels[name].connect(out); }
  bus = levels[name];
  try { SOUNDS[name](c, t); } finally { bus = null; }
}

/** Every sound play() knows (tests check each play('…') in the app names one). */
export const SOUND_NAMES = Object.keys(SOUNDS);

// The win's sounds belong to the parts the player picked (wins.js): the Trace is the tune (its notes, then its chord),
// the Fill adds one soft sound as it starts, the Show one as it starts. Three sounds at three moments.
/** A Trace's voice: how its notes ring ([mul] moves them up an octave). */
const TRACE_VOICE = {
  glow: { gain: 0.15, dur: 0.5 },
  moon: { gain: 0.1, dur: 1.1, bright: 0.5 }, // small soft bells
  rose: { gain: 0.085, dur: 0.75, bright: 0.12, mul: 2 }, // a music box
  sparkler: { gain: 0.055, dur: 0.16, bright: 0.9, mul: 2, also(c, t, span) { for (let i = 0; i < span * 14; i++) scratch(c, t + i / 14 + Math.random() * 0.05, { dur: 0.04, freq: 4200 + Math.random() * 2500, q: 2, gain: 0.05, grain: 3, hp: 2500 }); } }, // crackle
  beads: { gain: 0.12, dur: 0.2, bright: 0.4, also(c, t, span) { for (let i = 0; i < span * 6; i++) tap(c, t + i / 6, { gain: 0.05, freq: 2400 }); } }, // clicks on a string
  comet: { gain: 0.08, dur: 1.5, bright: 0.3, also(c, t, span) { scratch(c, t, { dur: span, freq: 700, q: 0.7, gain: 0.05, sweep: 2.4, grain: 1, hp: 300 }); } }, // a long whoosh under the bells
  stitch: { gain: 0.1, dur: 0.14, bright: 0.6, also(c, t, span) { for (let i = 0; i < span * 5; i++) scratch(c, t + i / 5, { dur: 0.07, freq: 1900, q: 1.5, gain: 0.07, grain: 2, sweep: 1.4 }); } }, // thread pulled through
  mushroom: { gain: 0.13, dur: 0.3, bright: 0.04, mul: 0.5 }, // soft low pops
  vine: { gain: 0.1, dur: 0.6, bright: 0.1, also(c, t, span) { for (let i = 0; i < span * 4; i++) scratch(c, t + i / 4 + Math.random() * 0.08, { dur: 0.12, freq: 2100, q: 0.6, gain: 0.05, grain: 5, hp: 900 }); } }, // leaves opening
  ribbon: { gain: 0.085, dur: 0.9, bright: 0.2, mul: 2, also(c, t, span) { scratch(c, t, { dur: span, freq: 1500, q: 0.4, gain: 0.04, grain: 1, sweep: 1.5, hp: 600 }); } }, // silk
  rocket: { gain: 0.08, dur: 0.3, bright: 0.5, also(c, t, span) { scratch(c, t, { dur: span, freq: 300, q: 0.9, gain: 0.09, sweep: 5, grain: 1, hp: 120 }); } }, // climbing roar
  fish: { gain: 0.1, dur: 0.22, bright: 0, mul: 2, also(c, t, span) { for (let i = 0; i < span * 5; i++) note(c, t + i / 5 + Math.random() * 0.1, 900 + Math.random() * 900, { gain: 0.02, dur: 0.06, bright: 0 }); } }, // bubbles
  gold: { gain: 0.12, dur: 1.3, bright: 0.6, mul: 2 }, // bright bells
  train: { gain: 0.1, dur: 0.25, bright: 0.3, also(c, t, span) { for (let i = 0; i < span * 6; i++) scratch(c, t + i / 6, { dur: 0.09, freq: i % 2 ? 900 : 1300, q: 0.7, gain: 0.09, grain: 2, hp: 300 }); note(c, t + span * 0.85, 698, { gain: 0.07, dur: 0.5, bright: 0 }); note(c, t + span * 0.85, 880, { gain: 0.07, dur: 0.5, bright: 0 }); } }, // chuff chuff, toot
  catwalk: { gain: 0.11, dur: 0.18, bright: 0.02, also(c, t, span) { note(c, t + span, SCALE[4] * 2, { gain: 0.04, dur: 0.16, bright: 0.02 }); note(c, t + span + 0.11, SCALE[6] * 2, { gain: 0.045, dur: 0.2, bright: 0.02 }); note(c, t + span + 0.24, SCALE[5] * 2, { gain: 0.035, dur: 0.3, bright: 0.02 }); } }, // soft steps, then a mew
  chase: { gain: 0.1, dur: 0.45, bright: 0.45, mul: 2, also(c, t, span) { for (let i = 0; i < 8; i++) note(c, t + span + 0.15 + i * 0.07, SCALE[i % 6 + 2] * 2, { gain: 0.03, dur: 0.25, bright: 0.4 }); } }, // a run of bells after
};
const FILL_SOUND = {
  hatch(c, t) { scratch(c, t, { dur: 0.3, freq: 2500, gain: 0.1, grain: 14 }); },
  cross(c, t) { scratch(c, t, { dur: 0.16, freq: 2700, gain: 0.13, grain: 7 }); scratch(c, t + 0.2, { dur: 0.16, freq: 2300, gain: 0.13, grain: 7, sweep: 0.9 }); },
  dots(c, t) { for (let i = 0; i < 9; i++) tap(c, t + i * 0.055 + Math.random() * 0.03, { gain: 0.07 + Math.random() * 0.05, freq: 1400 }); },
  wash(c, t) { scratch(c, t, { dur: 0.7, freq: 900, q: 0.4, gain: 0.09, grain: 1, hp: 300, sweep: 0.8 }); }, // a wet brush
  gingham(c, t) { scratch(c, t, { dur: 0.22, freq: 1500, q: 0.6, gain: 0.1, grain: 2 }); scratch(c, t + 0.26, { dur: 0.22, freq: 1100, q: 0.6, gain: 0.1, grain: 2 }); },
  bloom(c, t) { note(c, t, SCALE[0] / 2, { gain: 0.07, dur: 1.3, bright: 0 }); note(c, t + 0.12, SCALE[2] / 2, { gain: 0.05, dur: 1.2, bright: 0 }); }, // a drop spreading
  mosaic(c, t) { for (let i = 0; i < 7; i++) tap(c, t + i * 0.07 + Math.random() * 0.02, { gain: 0.09, freq: 2800 }); }, // tiles set down
  meadow(c, t) { for (let i = 0; i < 6; i++) scratch(c, t + i * 0.07 + Math.random() * 0.03, { dur: 0.07, freq: 2600 + Math.random() * 900, q: 0.8, gain: 0.07, grain: 3, hp: 1200 }); }, // grass
  pond(c, t) { for (let i = 0; i < 3; i++) { note(c, t + i * 0.22, 1300 - i * 180, { gain: 0.06, dur: 0.07, bright: 0 }); note(c, t + i * 0.22 + 0.05, 1900 - i * 180, { gain: 0.05, dur: 0.09, bright: 0 }); } }, // drips
  pine(c, t) { scratch(c, t, { dur: 0.8, freq: 700, q: 0.4, gain: 0.07, grain: 1, hp: 250 }); for (let i = 0; i < 3; i++) tap(c, t + 0.15 + i * 0.16, { gain: 0.1, freq: 600 }); }, // wind and a woodpecker
  nightsky(c, t) { for (let i = 0; i < 5; i++) note(c, t + i * 0.22 + Math.random() * 0.1, SCALE[[7, 4, 8, 5, 6][i]] * 2, { gain: 0.028, dur: 0.9, bright: 0.5 }); }, // far little bells
  goldfish(c, t) { for (let i = 0; i < 4; i++) note(c, t + i * 0.17 + Math.random() * 0.06, 700 + Math.random() * 900, { gain: 0.05, dur: 0.07, bright: 0 }); scratch(c, t, { dur: 0.5, freq: 900, q: 0.4, gain: 0.05, grain: 1, hp: 300 }); }, // bloops in water
  sunbeam(c, t) { [SCALE[0], SCALE[2], SCALE[4], SCALE[5]].forEach((f, i) => note(c, t + i * 0.05, f, { gain: 0.04, dur: 1.8, bright: 0.05 })); }, // a warm chord opening
  yarn(c, t) { for (let i = 0; i < 4; i++) scratch(c, t + i * 0.13, { dur: 0.1, freq: 1200, q: 0.8, gain: 0.08, grain: 1, sweep: 1.3 }); },
};
const SHOW_SOUND = {
  starshower(c, t) { for (let i = 0; i < 10; i++) note(c, t + 0.2 + i * 0.22 + Math.random() * 0.08, SCALE[4 + (i * 3) % 5] * 2, { gain: 0.035, dur: 0.6, bright: 0.6 }); },
  confetti(c, t) { SOUNDS.rustle(c, t); },
  hearts(c, t) { for (let i = 0; i < 5; i++) scratch(c, t + i * 0.07 + Math.random() * 0.03, { dur: 0.08, freq: 1500 + Math.random() * 1400, q: 0.7, gain: 0.1, grain: 2, hp: 700 }); },
  stars(c, t) { for (let i = 0; i < 6; i++) note(c, t + 0.5 + i * 0.3 + Math.random() * 0.12, SCALE[5 + (i * 2) % 4] * 2, { gain: 0.035, dur: 0.5, bright: 0.5 }); },
  snow(c, t) { scratch(c, t, { dur: 1.1, freq: 1100, q: 0.5, gain: 0.07, grain: 1, hp: 500 }); },
  bubbles(c, t) { for (let i = 0; i < 7; i++) note(c, t + i * 0.16 + Math.random() * 0.08, SCALE[(i * 3) % 7] * 2, { gain: 0.04, dur: 0.09, bright: 0 }); }, // blips
  leaves(c, t) { SOUNDS.rustle(c, t); scratch(c, t + 0.25, { dur: 0.9, freq: 1800, q: 0.5, gain: 0.05, grain: 4, hp: 900 }); },
  balloons(c, t) { for (let i = 0; i < 4; i++) tap(c, t + i * 0.22 + Math.random() * 0.05, { gain: 0.16, freq: 420 + i * 60 }); }, // soft bumps
  planes(c, t) { for (let i = 0; i < 2; i++) scratch(c, t + i * 0.7, { dur: 0.55, freq: 800, q: 0.8, gain: 0.07, grain: 1, sweep: 2.4, hp: 300 }); }, // whoosh
  dandelion(c, t) { scratch(c, t, { dur: 0.9, freq: 2600, q: 0.3, gain: 0.06, grain: 1, hp: 1400, sweep: 0.7 }); }, // one breath
  stickers(c, t) { for (let i = 0; i < 5; i++) tap(c, t + i * 0.3 + Math.random() * 0.06, { gain: 0.13, freq: 1700 }); }, // pressed on, one by one
  shooting(c, t) { for (let i = 0; i < 3; i++) { scratch(c, t + i * 0.8, { dur: 0.4, freq: 2200, q: 1, gain: 0.04, grain: 1, sweep: 0.5, hp: 900 }); note(c, t + i * 0.8, SCALE[7 - i] * 2, { gain: 0.03, dur: 0.7, bright: 0.5 }); } },
  flowers(c, t) { for (let i = 0; i < 7; i++) note(c, t + 0.2 + i * 0.2, SCALE[i], { gain: 0.045, dur: 0.6, bright: 0.1 }); }, // growing up the scale
  rainbow(c, t) { for (let i = 0; i < 6; i++) note(c, t + i * 0.17, SCALE[i + 1], { gain: 0.05, dur: 1.6, bright: 0.2 }); }, // one note a band, all left ringing
  fireworks(c, t) { for (let i = 0; i < 4; i++) { const at = t + i * 0.85 + Math.random() * 0.2; scratch(c, at, { dur: 0.45, freq: 900, q: 1.2, gain: 0.04, sweep: 3, grain: 1 }); tap(c, at + 0.55, { gain: 0.3, freq: 300 }); for (let k = 0; k < 8; k++) scratch(c, at + 0.6 + k * 0.05 + Math.random() * 0.03, { dur: 0.03, freq: 4500, q: 2, gain: 0.04, grain: 2, hp: 2500 }); } },
  fishjump(c, t) { for (let i = 0; i < 3; i++) { const at = t + 0.2 + i * 1.1; scratch(c, at, { dur: 0.25, freq: 1500, q: 0.4, gain: 0.1, grain: 2, hp: 500, sweep: 0.6 }); note(c, at + 0.08, 700, { gain: 0.04, dur: 0.08, bright: 0 }); } }, // splashes
  cats(c, t) { for (let i = 0; i < 2; i++) { const at = t + 0.5 + i * 1.3; note(c, at, SCALE[4] * 2, { gain: 0.04, dur: 0.16, bright: 0.02 }); note(c, at + 0.11, SCALE[6] * 2, { gain: 0.045, dur: 0.2, bright: 0.02 }); note(c, at + 0.24, SCALE[5] * 2, { gain: 0.035, dur: 0.3, bright: 0.02 }); } }, // mew
  hands(c, t) { for (let i = 0; i < 6; i++) tap(c, t + i * 0.12, { gain: 0.1, freq: 1900 }); [SCALE[0], SCALE[2], SCALE[4]].forEach((f, i) => note(c, t + 0.8 + i * 0.03, f, { gain: 0.06, dur: 1.2, bright: 0.1 })); }, // unfolding, then together
  finish(c, t) { tap(c, t + 0.5, { gain: 0.35, freq: 2200 }); SOUNDS.rustle(c, t + 0.52); [SCALE[2], SCALE[4], SCALE[7]].forEach((f, i) => note(c, t + 0.7 + i * 0.13, f, { gain: 0.07, dur: 0.5, bright: 0.4 })); }, // snap, and a little fanfare
  lanterns(c, t) { for (let i = 0; i < 5; i++) note(c, t + 0.3 + i * 0.55, SCALE[[0, 2, 4, 2, 5][i]] / 2, { gain: 0.07, dur: 1.8, bright: 0.02 }); }, // slow, low and warm
  fireflies(c, t) { for (let i = 0; i < 12; i++) note(c, t + 0.2 + i * 0.28 + Math.random() * 0.15, SCALE[(i * 5) % 9] * 2, { gain: 0.018, dur: 0.35, bright: 0.2 }); }, // tiny lights
  birds(c, t) { for (let i = 0; i < 7; i++) { const at = t + 0.3 + i * 0.35 + Math.random() * 0.15, f = 2200 + Math.random() * 900; note(c, at, f, { gain: 0.025, dur: 0.07, bright: 0 }); note(c, at + 0.06, f * 1.25, { gain: 0.025, dur: 0.09, bright: 0 }); } }, // chirps
  sunrise(c, t) { [0, 2, 4, 5, 7].forEach((s, i) => note(c, t + i * 0.42, SCALE[s], { gain: 0.07, dur: 2.6, bright: 0.12 })); [SCALE[0] / 2, SCALE[4] / 2].forEach(f => note(c, t + 2.2, f, { gain: 0.07, dur: 3, bright: 0.02 })); }, // rising, then full
  butterfly(c, t) { for (let i = 0; i < 10; i++) scratch(c, t + i * 0.06 + Math.random() * 0.02, { dur: 0.03, freq: 3000, q: 1, gain: 0.05, grain: 1, hp: 1500 }); }, // wings
};
// An event's win parts each borrow the sound of the Shop part they name ([sound] in event-packs.js EV_WINFX).
for (const [slot, table, plain] of [['trace', TRACE_VOICE, 'glow'], ['fill', FILL_SOUND, 'hatch'], ['show', SHOW_SOUND, 'confetti']]) {
  for (const [id, S] of Object.entries(EV_WINFX[slot])) table[id] = table[S.sound] || table[plain];
}
/** The parts that have a sound of their own (tests check every part in wins.js is here). */
export const WIN_SOUNDS = { trace: Object.keys(TRACE_VOICE), fill: Object.keys(FILL_SOUND), show: Object.keys(SHOW_SOUND) };

/** Up to [max] of [times] (0..1), spread evenly through the list and never closer together than [gap]. */
export function pickNotes(times, max = 8, gap = 0.06) {
  if (!times || times.length < 3) return null;
  const out = [];
  for (let i = 0; i < Math.min(max, times.length); i++) {
    const t = times[Math.round(i * (times.length - 1) / Math.max(1, Math.min(max, times.length) - 1))];
    if (!out.length || t - out[out.length - 1] >= gap) out.push(t);
  }
  return out.length >= 3 ? out : null;
}

/**
 * The win. The Trace's notes climb while the loop is traced (over [ms]), one on each corner it turns ([corners]: the
 * moments as 0..1 of that time; without them, six evenly spaced), then its chord. The Fill's sound comes [fillAt]
 * (0..1) of the way through, the Show's at the end.
 */
export function playWin(ms = 1200, { trace = 'glow', fill = 'hatch', show = 'confetti', corners = null, fillAt = 0.7 } = {}) {
  const c = ready();
  if (!c) return;
  try {
    const t0 = c.currentTime + 0.02, span = Math.max(0.5, ms / 1000);
    const v = TRACE_VOICE[trace] || TRACE_VOICE.glow, mul = v.mul || 1;
    const times = pickNotes(corners) || [0, 1, 2, 3, 4, 5].map(i => i / 6);
    // Always a climb from the bottom of the scale to its seventh step, however many notes there are.
    const RUN = [0, 2, 3, 4, 5, 7];
    times.forEach((at, i) => note(c, t0 + span * at, SCALE[times.length === 6 ? RUN[i] : Math.round(i * 7 / (times.length - 1))] * mul, { gain: v.gain, dur: v.dur, bright: v.bright }));
    const end = t0 + span;
    [SCALE[0], SCALE[2], SCALE[3], SCALE[5]].forEach((f, i) => note(c, end + i * 0.025, f * mul, { gain: v.gain * 0.8, dur: Math.max(1.4, v.dur), bright: 0.18 }));
    if (v.also) v.also(c, t0, span);
    (FILL_SOUND[fill] || FILL_SOUND.hatch)(c, t0 + span * fillAt);
    (SHOW_SOUND[show] || SHOW_SOUND.confetti)(c, end + 0.05);
  } catch (e) { /* ignore */ }
}

/** Stops audio while the page is hidden, so it never plays in someone's pocket. */
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    syncMusic();
    if (!ctx) return;
    if (document.visibilityState === 'hidden') ctx.suspend().catch(() => {});
    else if (store.sound) ctx.resume().catch(() => {});
  });
  // The first touch anywhere wakes the audio up.
  const wake = () => unlockSound();
  document.addEventListener('pointerdown', wake, { capture: true, passive: true });
  // Phones only count a touch as a tap when the finger lifts: that is when the music may start.
  document.addEventListener('pointerup', wake, { capture: true, passive: true });
  document.addEventListener('keydown', wake, { capture: true });
}

/** Quiet while a web ad plays (Google asks games to pause their sound), back afterwards. */
export function adPause(on) {
  musicQuiet(on);
  if (!ctx) return;
  if (on) ctx.suspend().catch(() => {});
  else if (store.sound && document.visibilityState !== 'hidden') ctx.resume().catch(() => {});
}
