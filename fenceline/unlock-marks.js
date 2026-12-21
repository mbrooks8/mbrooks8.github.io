// New marks on home (Michael, 2026-12-14: "keep that silent and when they return to the home page it should show the
// new stuff they unlocked and highlight it for them so they know whats new"). Nothing about an unlock is said during a
// game; on home, each thing a step of the new player's path opened (unlocks.js) wears a small accent "New" tag and a
// soft glow (style.css .isnew) until the player taps one of that step's things, or for unlocks.NEW_VISITS visits to home.
// The tag is drawn by CSS, so the buttons' names stay as they are for screen readers and tests.
import { newSteps, seenNew } from './unlocks.js';

const name = b => b.getAttribute('aria-label') || b.textContent.trim();

/** What each step opened on home, as a test on a button (or an event ticket). */
const TARGETS = {
  daily: b => b.classList.contains('daily'),
  shop: b => name(b) === 'Me' || (b.classList.contains('iconlink') && /^Shop\b/.test(name(b))),
  together: b => name(b) === 'Play together',
  goals: b => name(b) === 'Me', // Goals is one of Me's words since W1 (2026-12-19)
  // One tag for the step, on the event's ticket (audit 7 f11: with the pass, the letter and the bar's Events tagged too,
  // six tags stood on home at once and ran into the count bubbles).
  events: b => b.classList.contains('evticket') && b.classList.contains('event'),
};

/**
 * Puts the New marks on the buttons in [roots] (home's rows before they go on the page, or the bar), so that home's
 * "same look" check sees them come and go. A tap on a marked thing ends its step's marks (the tap still does its job).
 */
export function markNew(roots) {
  const steps = newSteps();
  if (!steps.length) return;
  const buttons = roots.flatMap(r => (r.matches('button') ? [r] : []).concat([...r.querySelectorAll('button')]));
  for (const step of steps) {
    const tagged = new Set();
    for (const b of buttons.filter(TARGETS[step] || (() => false))) {
      b.classList.add('isnew');
      // One tag for a row of picks (the big sizes, the outlines): the glow shows the rest. Buttons each get their own.
      const row = b.matches('.pick, .shapechip') ? b.parentNode : b;
      if (!tagged.has(row)) { b.classList.add('newtag'); tagged.add(row); }
      b.addEventListener('click', () => seenNew(step), { capture: true, once: true });
    }
  }
}
