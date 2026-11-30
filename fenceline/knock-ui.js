// Someone wants into a game in progress: a small taped note at the top right (it floats, so the board
// never moves and nobody's race or drawing is in the way). The host always sees it; in co-op everyone
// playing does, and any one "Let in" lets them in (room.js: KNOCK / LETIN / KNOCKED). "Not now" from the
// host turns them down; from anyone else it only hides that player's own note.
import { el, chip, sk } from './ui.js';

/** ctx: { root, getRoom() }. Returns { add(id, name, returning), remove(id), clear() }. */
export function createKnocks({ root, getRoom }) {
  const cards = new Map(); // ask number -> note element
  let box = null;

  const place = () => {
    if (cards.size && !box) { box = el('div', { class: 'knocks' }); root.append(box); }
    if (!cards.size && box) { box.remove(); box = null; }
    root.classList.toggle('knocking', !!cards.size); // on a narrow screen a floating note drops below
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
    const card = sk(el('div', { class: 'knockcard', role: 'status' },
      el('div', { class: 'knocktitle', text: returning ? `${name} is back!` : `${name} wants to join.` }),
      el('div', { class: 'row gap6 voterow' },
        chip('Not now', false, () => answer(false), { size: 15 }),
        chip('Let in', false, () => answer(true), { size: 15 }))), { stroke: 'inkSoft', width: 1.6 });
    cards.set(id, card);
    place();
    box.append(card);
  };

  const clear = () => { for (const id of [...cards.keys()]) remove(id); };

  return { add, remove, clear, get open() { return [...cards.keys()]; } };
}
