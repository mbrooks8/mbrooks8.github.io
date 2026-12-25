// The moving parts of a picture (docs/pictures.md "What moves"; Michael, 2026-12-25: "it feels too flat we need more
// animations to make it feel like each piece you finish is contributing to the full art"): the wave that rolls through
// the solved pieces, the pieces turning over into the photo, and the bits of paper in the picture's own colours.
// Every painter here takes the moment 0..1 (or ms) and draws that frame, with nothing kept in between.
// picture-fly.js and picture-finale.js run them.
import { theme } from './ui.js';
import { pause } from './testing.js';

export const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = t => Math.max(0, Math.min(1, t));
export const easeOut = t => 1 - (1 - t) ** 3;
export const easeBoth = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const mid = q => [(q.r[0] + q.r[2]) / 2, (q.r[1] + q.r[3]) / 2];
/** How far every piece is from piece [from] (from the middle of the picture for -1), as 0..1 of the farthest. */
function reach(pic, from) {
  const [x, y] = from >= 0 ? mid(pic.pieces[from]) : [pic.w / 2, pic.h / 2];
  const far = pic.pieces.map(q => { const m = mid(q); return Math.hypot(m[0] - x, m[1] - y); }), most = Math.max(...far, 1);
  return far.map(d => d / most);
}

/** One part of the picture [im] (as wide as [w] on the page), drawn about its own middle: [sx], [sy] its size, [turn] in radians, [glint] how white. */
function part(x, im, pic, q, w, { sx = 1, sy = sx, turn = 0, glint = 0, lift = 0 }) {
  const k = w / pic.w, z = im.width / pic.w, [a, b, c, d] = q.r, [mx, my] = mid(q), pw = (c - a) * k, ph = (d - b) * k;
  x.save(); x.translate(mx * k, my * k - lift); x.rotate(turn); x.scale(sx, sy);
  if (lift > 0.5) { x.shadowColor = 'rgba(40,28,16,.45)'; x.shadowBlur = lift * 3; x.shadowOffsetY = lift * 2; }
  x.drawImage(im, a * z, b * z, (c - a) * z, (d - b) * z, -pw / 2, -ph / 2, pw, ph);
  x.shadowColor = 'transparent';
  if (glint > 0) { x.globalAlpha *= glint; x.fillStyle = '#FFF6DC'; x.fillRect(-pw / 2, -ph / 2, pw, ph); }
  x.restore();
}

/** How wide the wave is, as a part of the way it rolls. */
const BAND = 0.45;
/**
 * The wave at [t] 0..1: every piece [has](i) swells and lights up in turn, the nearest to [from] first. [im]: the
 * picture as it stands (a canvas), already drawn under it. [power]: 1 on a small picture, more for the big moment.
 */
export function drawWave(x, im, pic, w, has, from, t, power = 1) {
  if (t <= 0 || t >= 1) return;
  const far = reach(pic, from), moving = [];
  pic.pieces.forEach((q, i) => { const u = (t * (1 + BAND) - far[i]) / BAND; if (has(i) && u > 0 && u < 1) moving.push([Math.sin(Math.PI * u), q]); });
  for (const [b, q] of moving.sort((m, n) => m[0] - n[0])) { // a big piece swells as many px as a small one, so it doesn't swallow its neighbours
    const big = Math.max(q.r[2] - q.r[0], q.r[3] - q.r[1]) * w / pic.w, up = Math.min(0.2, 7 / big) * power * b;
    part(x, im, pic, q, w, { sx: 1 + up, turn: up * 0.35 * (q.r[0] % 2 ? 1 : -1), glint: 0.24 * b, lift: 2.5 * power * b });
  }
}

/** Turning over at [t] 0..1: each piece of [front] turns round its middle and is that part of [back] (the photo), the ones nearest to [from] first. */
export function drawTurn(x, front, back, pic, w, from, t) {
  const far = reach(pic, from), up = [];
  pic.pieces.forEach((q, i) => {
    const u = clamp((t * (1 + BAND) - far[i]) / BAND);
    if (u <= 0 || u >= 1) part(x, u >= 1 ? back : front, pic, q, w, {}); else up.push([u, q]);
  });
  for (const [, q] of up) { // the ones in the air last, over their neighbours; the empty place under each is paper
    const k = w / pic.w; x.fillStyle = theme.pal.paper; x.fillRect(q.r[0] * k, q.r[1] * k, (q.r[2] - q.r[0]) * k, (q.r[3] - q.r[1]) * k);
  }
  for (const [u, q] of up) { const e = easeBoth(u), b = Math.sin(Math.PI * u); part(x, e < 0.5 ? front : back, pic, q, w, { sx: Math.max(0.02, Math.abs(Math.cos(Math.PI * e))) * (1 + 0.18 * b), sy: 1 + 0.18 * b, glint: 0.18 * b, lift: 6 * b }); }
}

/** The paper bits' colours: the picture's own lively ones (or piece [i]'s two), with the accent and the gold. */
export function bitColours(pic, i = -1) {
  const css = c => `rgb(${c.join(',')})`, lively = c => Math.max(...c) - Math.min(...c);
  if (i >= 0) return [css(pic.pieces[i].in), css(pic.pieces[i].out), theme.pal.hint];
  const all = pic.pieces.flatMap(q => [q.in, q.out]).sort((a, b) => lively(b) - lively(a));
  return [0, 5, 11, 18, 26].map(n => css(all[Math.min(n, all.length - 1)])).concat(theme.accent, theme.pal.hint);
}

/** [n] bits of paper thrown from [x], [y] towards [angle] (radians, 0 is right), [spread] wide, [speed] px a second. */
export function throwBits(n, x, y, colours, { angle = -Math.PI / 2, spread = Math.PI * 2, speed = 260, at = 0, size = 7, life = 900, fall = 520 } = {}) {
  return Array.from({ length: n }, (_, i) => {
    const a = angle + (Math.random() - 0.5) * spread, v = speed * (0.45 + Math.random() * 0.75);
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, c: colours[i % colours.length], s: size * (0.6 + Math.random() * 0.8), at: at + Math.random() * 70, life: life * (0.75 + Math.random() * 0.5), fall, spin: (Math.random() - 0.5) * 14, tip: Math.random() * 6, round: i % 4 === 3 };
  });
}
/** The [bits] at [ms]. Returns whether any is still to come or in the air. */
export function drawBits(x, bits, ms) {
  let more = false;
  for (const b of bits) {
    const s = (ms - b.at) / 1000, end = b.life / 1000;
    if (s >= end) continue;
    more = true;
    if (s < 0) continue;
    const drag = (1 - Math.exp(-2.6 * s)) / 2.6; // thrown hard, then it floats down
    x.save(); x.globalAlpha *= Math.min(1, (end - s) / 0.3);
    x.translate(b.x + b.vx * drag + Math.sin(s * 5 + b.tip) * 5, b.y + b.vy * drag + b.fall * s * s / 2 * 0.5); x.rotate(b.tip + b.spin * s); x.scale(1, Math.max(0.15, Math.abs(Math.cos(b.tip + s * 7))));
    x.fillStyle = b.c;
    if (b.round) { x.beginPath(); x.arc(0, 0, b.s * 0.5, 0, 7); x.fill(); } else x.fillRect(-b.s / 2, -b.s * 0.35, b.s, b.s * 0.7);
    x.restore();
  }
  return more;
}

const FASTER = 1000 / pause(1000); // (tests: about 20 times quicker)
/**
 * Runs [frame](ms) every screen frame until it returns false. The time stands still while the phone is stuck, so
 * nothing jumps. Returns { stop(), to(ms) (jumps ahead) }.
 */
export function run(frame) {
  let ms = 0, last = 0, going = true;
  const step = now => {
    if (!going) return;
    if (last) ms += Math.min(50, now - last) * FASTER;
    last = now;
    if (frame(ms) === false) going = false; else requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return { stop() { going = false; }, to(at) { ms = Math.max(ms, at); }, get ms() { return ms; } };
}

/** A see-through canvas over the whole screen that takes no taps: { node, x, clear(), remove() }. */
export function overScreen(cls = 'picfly') {
  const node = document.createElement('canvas'), d = Math.min(2, window.devicePixelRatio || 1), x = node.getContext('2d');
  node.className = cls; node.setAttribute('aria-hidden', 'true');
  const size = () => { node.width = Math.round(innerWidth * d); node.height = Math.round(innerHeight * d); x.setTransform(d, 0, 0, d, 0, 0); };
  size();
  window.addEventListener('resize', size);
  return { node, x, clear() { x.clearRect(0, 0, innerWidth, innerHeight); }, remove() { window.removeEventListener('resize', size); node.remove(); } };
}
