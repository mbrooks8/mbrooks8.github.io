// A race's place stamp (Michael, 2026-12-06, animation audit: coming first had no moment of its own): when your loop
// closes in versus and your place is known, it is stamped on the top left corner of the results card (the Clean stamp
// has the right one). "1st" lands like the Clean stamp: the teacher's slam, the thunk, the card's jolt. "2nd" and
// "3rd" are smaller and simply appear. Once per results card (again only if the place changes); nothing to tap. Reduce motion: it just appears.
import { el } from './ui.js';
import { play } from './sound.js';
import { pause, signal } from './testing.js';

const WORDS = ['1st', '2nd', '3rd'];
/** When the slam lands (the cleanslam keyframes' 76% of .68 s, as clean.js). */
const IMPACT = 517;

/** Stamps [place] (1-3) on [card], once. [buzz](ms): the phone's buzz when "1st" lands. */
export function stampPlace(place, card, buzz = null) {
  const old = card ? card.querySelector('.placestamp') : null;
  if (old && old.textContent !== (WORDS[place - 1] || '')) old.remove(); // the place changed (a friend's earlier finish reached the host late, race-finish.js)
  else if (old) return null;
  if (!card || !(place >= 1 && place <= 3)) return null;
  const first = place === 1;
  const stamp = el('div', { class: 'cleanstamp oncard placestamp' + (first ? '' : ' small'), role: 'img', 'aria-label': `You came ${WORDS[place - 1]}.` },
    el('span', { text: WORDS[place - 1] }));
  card.append(stamp);
  signal('place-stamp');
  if (!first) return stamp;
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    if (!stamp.isConnected) return;
    play('stamp');
    if (buzz) buzz(35);
    if (!reduce && typeof card.animate === 'function') card.animate([{ transform: 'none' }, { transform: 'translate(-3px,5px)' }, { transform: 'translate(3px,-3px)' }, { transform: 'translate(-2px,2px)' }, { transform: 'none' }], { duration: pause(220), easing: 'ease-out' });
  }, reduce ? 0 : pause(IMPACT));
  return stamp;
}
