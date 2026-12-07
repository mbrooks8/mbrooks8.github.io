// An event paper that answers your fences (paper-engines.js) on the live page: finds the board on screen, reads its
// fences (board.js fenceSegments) and draws the paper's engine with the paper's own drawings, made once into sprites.
// - A living (legendary) paper draws it on its own canvas, in the same picture as its creatures (paperfx.js calls
//   paintAnswer on every frame it draws anyway; nothing is slowed down).
// - Any other event paper gets a canvas of its own that asks for frames only while something moves (a fall, a walk,
//   a glow, a ground answer): it wakes on a tap, a key, the wheel or a moving finger, and looks for fences that came
//   from elsewhere (a friend in a room, a hint) a few times a second without drawing; with nothing happening it draws
//   nothing and asks for no frames at all.
// With less motion: a still picture with things resting on the fences. No board on screen (menus): nothing.
import { paperEngine } from './event-paper-engines.js';
import { makeAnswer } from './paper-engines.js';
import { drawGlyph } from './event-canvas.js';
import { EV_MOTIFS, EV_LIVE } from './event-packs.js';
import { quietness } from './paperfx.js'; // (used only while drawing, so the two files may import each other)

const sprites = {};
function sprite(key, size, draw) {
  if (sprites[key]) return sprites[key];
  let c;
  if (typeof OffscreenCanvas === 'function') c = new OffscreenCanvas(size * 2, size * 2);
  else { c = document.createElement('canvas'); c.width = c.height = size * 2; }
  const ctx = c.getContext('2d');
  ctx.scale(2, 2); ctx.translate(size / 2, size / 2);
  draw(ctx, size);
  return (sprites[key] = c);
}
const soft = (key, size, color) => sprite(key, size, ctx => {
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size / 2);
  g.addColorStop(0, color); g.addColorStop(0.2, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, size / 2, 0, Math.PI * 2); ctx.fill();
});

/** The paper's pictures for its engine, day or night: its drawings in its own colours (a living layer's, where it has the drawing). */
export function answerLook(motif, spec, night) {
  const m = EV_MOTIFS[motif] || { day: ['#7A6A5A', '#E8D8C0'], night: ['#E8D8C0', '#5A4A3A'] }, [stroke, fill] = night ? m.night : m.day, n = night ? 'n' : 'd';
  const cols = g => { const l = (EV_LIVE[motif] || []).find(x => x.g === g); return l ? l.cols[night ? 'night' : 'day'] : [fill, stroke]; };
  const imgs = spec.glyphs.map(g => sprite(`pa${motif}${g}${n}`, 48, c => {
    if (g === '*snow') { c.fillStyle = '#FFFFFF'; c.strokeStyle = night ? '#DDE7F6' : '#6F8FBA'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.fill(); c.stroke(); return; }
    const [f, e] = cols(g); drawGlyph(c, g, 42, f, e, 1.6);
  }));
  return {
    img: i => imgs[i % imgs.length] || null, ink: stroke, honey: night ? '#C98A2A' : '#F0B840',
    light: soft('palight' + n, 64, night ? 'rgba(255,214,120,.85)' : 'rgba(255,186,70,.6)'),
    dot: soft('padot' + n, 16, night ? 'rgba(255,246,200,1)' : 'rgba(214,150,40,.95)'),
  };
}

// The board on screen, looked for twice a second (cheap: its fences are asked for every frame).
let view = null, viewAt = -1e9;
function fences(now) {
  if (now - viewAt > 500 || (view && !view.canvas.isConnected)) {
    viewAt = now;
    const c = typeof document !== 'undefined' && document.querySelector('canvas.board'), v = c && c._view;
    view = v && v.fenceSegments && v.contentRect() ? v : null;
  }
  return view ? view.fenceSegments() : null;
}
const reduced = () => !!(typeof window !== 'undefined' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** The answer for paper [motif] ([live]: a legendary paper's own canvas draws it), or null. */
export function answerFor(motif, live) {
  const spec = paperEngine(motif), eng = spec && makeAnswer(spec, { live });
  return eng ? { motif, spec, eng, looks: {}, stillV: null } : null;
}

/** Moves [a] on to [now] (ms) and draws it on [ctx] (one CSS px = [k] canvas px); [rect]: the board, kept quiet over. */
export function paintAnswer(a, ctx, now, { night = false, k = 1, rect = null, w = 400, h = 800, still = false } = {}) {
  const fs = fences(now), t = now / 1000;
  if (still) { const v = fs ? fs.v : -1; if (v !== a.stillV) { a.stillV = v; a.eng.still(fs, w, h); } } else { a.stillV = null; a.eng.update(fs, t, w, h); a.eng.step(t); }
  const look = a.looks[night] || (a.looks[night] = answerLook(a.motif, a.spec, night));
  ctx.save(); ctx._k = k; ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalCompositeOperation = 'source-over';
  a.eng.draw(ctx, t, look, quietness(rect));
  ctx.restore();
  return fs;
}
/** Has the board's fences changed since [a] last drew them still? (less motion: paperfx.js draws the still picture again) */
export const answerStale = a => { const fs = fences(performance.now()); return (fs ? fs.v : -1) !== a.stillV; };

// ---- a quiet layer of its own, for an event paper that isn't living ----

let layer = null;
/** Shows paper [motif]'s answer on a canvas of its own, or takes the last one away (null: none). Called by paperfx.js. */
export function showPaperAnswer(motif, night) {
  if (layer && layer.motif === motif && layer.night === night) return;
  if (layer) layer.stop();
  layer = null;
  const a = motif && typeof document !== 'undefined' ? answerFor(motif, false) : null;
  if (!a) return;
  const c = document.createElement('canvas');
  c.id = 'paperanswer'; c.className = 'paperlive'; c.setAttribute('aria-hidden', 'true'); c.dataset.engine = a.spec.engine;
  c.dataset.frames = 0; c.dataset.paints = 0; c._answer = a; // (tests look at the engine)
  document.body.prepend(c);
  const ctx = c.getContext('2d');
  let dpr = 1, raf = 0, stopped = false, paintedV = null, wasBusy = false, down = 0, rect = null;
  const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr); paintedV = null; };
  const paint = (now, still) => {
    rect = view ? view.contentRect() : null;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, c.width, c.height);
    const fs = paintAnswer(a, ctx, now, { night, k: dpr, rect, w: innerWidth, h: innerHeight, still });
    paintedV = fs ? fs.v : -1; c.dataset.paints = +c.dataset.paints + 1; c.dataset.board = fs ? 'yes' : 'no';
  };
  const frame = now => {
    raf = 0;
    if (stopped || document.hidden) { c.dataset.awake = 'no'; return; }
    c.dataset.frames = +c.dataset.frames + 1;
    if (reduced()) { if (answerStale(a) || paintedV == null) paint(now, true); c.dataset.awake = 'no'; return; }
    const fs = fences(now), t = now / 1000;
    a.eng.update(fs, t, innerWidth, innerHeight);
    const busy = a.eng.busy(t);
    // Draw while something moves, once more when it stops, and when the board moved under what rests on it.
    if (busy || wasBusy || (fs ? fs.v : -1) !== paintedV) paint(now, false);
    wasBusy = busy;
    if (busy || down) raf = requestAnimationFrame(frame);
    c.dataset.awake = raf ? 'yes' : 'no';
  };
  const wake = () => { if (!raf && !stopped && !document.hidden) { raf = requestAnimationFrame(frame); c.dataset.awake = 'yes'; } };
  const onDown = () => { down++; wake(); }, onUp = () => { down = Math.max(0, down - 1); wake(); }, onMove = () => { if (down) wake(); };
  const onResize = () => { size(); wake(); };
  const on = [['pointerdown', onDown], ['pointerup', onUp], ['pointercancel', onUp], ['pointermove', onMove], ['keyup', wake], ['wheel', wake], ['resize', onResize]];
  for (const [ev, f] of on) window.addEventListener(ev, f, { passive: true });
  document.addEventListener('visibilitychange', wake);
  // Fences from elsewhere (a friend, a hint, Undo by key): a look a few times a second, drawing nothing unless they changed.
  const poll = setInterval(() => { if (!document.hidden && !raf) { const fs = fences(performance.now()); if ((fs ? fs.v : -1) !== paintedV) wake(); } }, 300);
  size(); wake();
  layer = {
    motif, night,
    stop() {
      stopped = true; if (raf) cancelAnimationFrame(raf); clearInterval(poll);
      for (const [ev, f] of on) window.removeEventListener(ev, f);
      document.removeEventListener('visibilitychange', wake);
      c.remove();
    },
  };
}
