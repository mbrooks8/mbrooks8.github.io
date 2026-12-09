// Someone wants into a game in progress: a small taped note at the top right (it floats, so the board
// never moves and nobody's race or drawing is in the way). The host always sees it; in co-op everyone
// playing does, and any one "Let in" lets them in (room.js: KNOCK / LETIN / KNOCKED). "Not now" from the
// host turns them down; from anyone else it only hides that player's own note.
// It sits under the names row (liveux u3: never over who is playing, or the race row in versus). On a small screen
// with a vote card up, each ask becomes one line under the vote card, so the two never hide half the board (u2).
import { el, chip, popNote } from './ui.js';

/** Up to this width there is no room beside a vote card: the ask goes under it as one line. */
const NARROW = 520;

/**
 * ctx: { root, getRoom(), under(): the elements the notes sit under (top bar, names row) }.
 * Returns { add(id, name, returning), remove(id), clear() }.
 */
export function createKnocks({ root, getRoom, under = () => [] }) {
  const cards = new Map(); // ask number -> note element
  let box = null, watch = null;

  /** Puts the notes under the names row, or as one line each under a vote card on a small screen. */
  const layout = () => {
    if (!box) return;
    const vote = root.querySelector('.votecard');
    const line = !!vote && root.clientWidth <= NARROW;
    box.classList.toggle('line', line);
    if (root.classList.contains('inlobby')) { box.style.top = ''; return; } // over the lobby card (style.css)
    const r = root.getBoundingClientRect();
    let top = 0;
    for (const e of [...under(), line ? vote : null]) {
      if (!e || e.hidden || !e.isConnected) continue;
      const b = e.getBoundingClientRect();
      if (b.height) top = Math.max(top, b.bottom - r.top);
    }
    box.style.top = top ? `${Math.round(top + 4)}px` : '';
  };

  const place = () => {
    if (cards.size && !box) {
      box = el('div', { class: 'knocks' }); root.append(box);
      // A vote card coming or going, or the names row changing, moves the notes.
      watch = new MutationObserver(layout);
      watch.observe(root, { attributes: true, attributeFilter: ['class'] });
      for (const e of under()) if (e) watch.observe(e, { childList: true, attributes: true, attributeFilter: ['hidden'] });
      window.addEventListener('resize', layout);
    }
    if (!cards.size && box) { box.remove(); box = null; watch.disconnect(); watch = null; window.removeEventListener('resize', layout); }
    root.classList.toggle('knocking', !!cards.size); // on a narrow screen a floating note drops below
    layout();
  };

  const remove = (id) => {
    const c = cards.get(id);
    if (!c) return;
    c.remove(); cards.delete(id);
    place();
  };

  const add = (id, name, returning) => {
    if (cards.has(id)) return;
    const answer = (yes) => {
      const room = getRoom();
      remove(id);
      if (room) room.answerKnock(id, yes);
    };
    const card = popNote(el('div', { class: 'knockcard', role: 'status' },
      el('div', { class: 'knocktitle', text: returning ? `${name} is back!` : `${name} wants to join.` }),
      el('div', { class: 'row gap6 voterow' },
        chip('Not now', false, () => answer(false), { size: 15 }),
        chip('Let in', false, () => answer(true), { size: 15 }))));
    cards.set(id, card);
    place();
    box.append(card);
  };

  const clear = () => { for (const id of [...cards.keys()]) remove(id); };

  return { add, remove, clear, get open() { return [...cards.keys()]; } };
}
