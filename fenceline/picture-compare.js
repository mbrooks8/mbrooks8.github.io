// The finished picture with its slider (Michael, 2026-12-25: "there should also be a slider afterwards so you can slide
// back and forth between the puzzle and picture"): the puzzle with every fence on the left of the line, the real
// image on the right. Drag anywhere on it, tap a spot, or use the arrow keys. At rest it is all image, with
// the knob at the left edge.
import { el } from './ui.js';
import { icon } from './icons.js';
import { pause } from './testing.js';
import { easeBoth, clamp, calm } from './picture-fx.js';

/** [under]: the puzzle's canvas, [img]: the image. Returns { node, set(share of the puzzle, 0..1), sweep(), get value }. */
export function compare(under, img, name = '') {
  const knob = el('span', { class: 'cmpknob', 'aria-hidden': 'true' }, icon('back', 15, 'currentColor', 2.6), icon('next', 15, 'currentColor', 2.6));
  const node = el('div', { class: 'cmp', role: 'slider', tabindex: '0', 'aria-label': `${name || 'The picture'}: slide between the puzzle and the picture`, 'aria-valuemin': '0', 'aria-valuemax': '100' },
    under, img, el('span', { class: 'cmpline', 'aria-hidden': 'true' }), knob);
  let v = 0, moving = 0;
  const set = (x) => {
    v = clamp(x);
    node.style.setProperty('--cut', (v * 100).toFixed(2) + '%');
    node.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    node.setAttribute('aria-valuetext', v < 0.02 ? 'The picture' : v > 0.98 ? 'The puzzle' : `${Math.round(v * 100)}% puzzle`);
  };
  /** Goes to each of [stops] ([share, ms]) in turn. */
  const glide = (stops) => {
    const mine = ++moving;
    let from = v, t0 = 0, i = 0;
    const step = now => {
      if (mine !== moving || (t0 && !node.isConnected)) return;
      if (!t0) t0 = now;
      const t = clamp((now - t0) / pause(stops[i][1]));
      set(from + (stops[i][0] - from) * easeBoth(t));
      if (t >= 1) { from = stops[i][0]; t0 = now; if (++i >= stops.length) return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const at = e => { const r = node.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  let held = null; // the finger on it: { id, from (where), off (how far beside the line it took hold), moved }
  node.addEventListener('pointerdown', e => {
    if (held || (e.pointerType === 'mouse' && e.button)) return;
    moving++;
    const r = node.getBoundingClientRect(), k = knob.getBoundingClientRect(), near = Math.abs(e.clientX - (k.left + k.width / 2)) < 36;
    held = { id: e.pointerId, from: e.clientX, off: near ? v - at(e) : 0, near, moved: false, w: r.width };
    try { node.setPointerCapture(e.pointerId); } catch (_) { /* a finger already gone */ }
  });
  node.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return;
    if (!held.moved && Math.abs(e.clientX - held.from) < 4) return;
    held.moved = true;
    set(at(e) + held.off);
  });
  const up = e => {
    if (!held || e.pointerId !== held.id) return;
    const h = held; held = null;
    if (!h.moved && e.type === 'pointerup' && !h.near) glide([[at(e), calm() ? 1 : 260]]); // a tap: the line comes to the finger
  };
  node.addEventListener('pointerup', up); node.addEventListener('pointercancel', up);
  node.addEventListener('keydown', e => {
    const by = { ArrowRight: 0.1, ArrowUp: 0.1, ArrowLeft: -0.1, ArrowDown: -0.1 }[e.key], to = by ? v + by : { Home: 0, End: 1 }[e.key];
    if (to == null) return;
    e.preventDefault(); moving++; set(to);
  });
  set(0);
  return { node, set, get value() { return v; },
    /** Shows by itself that it slides: over to the puzzle and back, once. */
    sweep() { if (!calm()) glide([[0.72, 900], [0.72, 250], [0, 900]]); } };
}
