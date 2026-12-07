// Progress bars that show what changed since you last looked (Michael, 2026-12-06, animation audit): a bar on Goals,
// an event's page or the pass starts where it was the last time this player saw it and grows to where it is now, in
// the time the win card's bars take. A bar seen for the first time, or one that went back (a new day's task), is just
// drawn. What was seen is kept on this phone only (its own small key: never synced, never part of a save).
import { el } from './ui.js';
import './fx-pace.js'; // sets the bars' time (--barfill)

const KEY = 'fl.barsSeen';
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen = null, saving = 0;

const load = () => {
  if (seen) return seen;
  try { seen = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { seen = {}; }
  return seen;
};
const save = () => {
  if (saving) return;
  saving = setTimeout(() => { saving = 0; try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) { /* storage blocked */ } }, 0);
};

/**
 * The filled part of a bar (the <i> inside a .goalbar) for [frac] (0-1). [key] names what the bar counts
 * ("task:day:solve3", "ach:first", "pass:2026-12"): with it the bar grows from where it was last seen.
 */
export function barFill(key, frac) {
  const now = Math.round(100 * Math.max(0, Math.min(1, frac || 0)));
  const i = el('i', { style: { width: now + '%' } });
  if (!key || typeof localStorage === 'undefined') return i;
  const s = load(), was = s[key];
  if (was !== now) { s[key] = now; save(); }
  if (was == null || was >= now || calm() || typeof requestAnimationFrame !== 'function') return i;
  i.style.width = was + '%';
  i.classList.add('grows');
  i.dataset.from = String(was);
  requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = now + '%'; }));
  return i;
}
