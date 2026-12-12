// The Android app's window runs under the status bar, the navigation bar and the camera cutout, and the page fills it
// all, so the paper is behind the bars (PLT-19). The app says how far they reach in on each side, and that becomes the
// same --sat / --sar / --sab / --sal the style sheet already keeps clear on an iPhone (env(safe-area-inset-*) there).
// The app is also told whether the paper is dark, so the bars' clock and icons can be read on it.
import { native, onNative } from './native.js';

const SIDES = { top: '--sat', right: '--sar', bottom: '--sab', left: '--sal' };

/** Keeps the page's buttons and words this many pixels in from each side: { top, right, bottom, left }. */
export function applyEdges(e) {
  if (!e || typeof document === 'undefined') return;
  for (const [side, name] of Object.entries(SIDES)) {
    const n = Number(e[side]);
    if (Number.isFinite(n) && n >= 0) document.documentElement.style.setProperty(name, Math.min(n, 400) + 'px');
  }
}

/** Tells the app the paper is dark (true) or light. */
export function barsFor(dark) {
  if (!native || typeof native.barsDark !== 'function') return;
  try { native.barsDark(!!dark); } catch (e) { console.error('bridge', 'barsDark', e); }
}

if (native && typeof native.edges === 'function') {
  try { applyEdges(JSON.parse(native.edges() || '{}')); } catch (e) { console.error('bridge', 'edges', e); }
}
onNative('edges', applyEdges);
