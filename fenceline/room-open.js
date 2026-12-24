// Open or Private while a room runs (Michael, 2026-12-24: "there's also no way to make sure the room is public or
// private"). The host sees the same two ringed words as on Together's page, with its line under them, on the waiting
// page and in the game's ⋯ menu, and can switch at any time (net.js setOpen: everyone hears it, the next host keeps
// it, an Open room goes on the open-rooms list and a Private one leaves it). Everyone else sees one quiet line.
import { el, pick, text } from './ui.js';

/** What each pick does, under the picks (here and on Together's page, dialogs.js). */
export const OPEN_TEXT = 'Anyone can find and join it.';
export const PRIVATE_TEXT = 'Your link lets friends in. A typed code asks you first.';

/** What a player who isn't hosting reads. */
export const roomKind = open => (open ? 'Open room: anyone can find and join it.' : 'Private room: friends join with your invite.');

/**
 * The picks for [room] (online only), or one quiet line when this phone doesn't host. [setOpen](open) switches it;
 * [redraw]() draws the card again after a switch. [line]: the line saying what the pick means, under the picks.
 */
export function openPicks(room, setOpen, redraw, { line = true } = {}) {
  if (!room) return [];
  if (!room.isHost) return [text(roomKind(room.open !== false), { size: 14, color: 'inkSoft', cls: 'center roomwhat' })];
  const open = room.open !== false;
  const go = v => { if (setOpen(v)) redraw(); };
  return [
    el('div', { class: 'picks around roomopen' },
      pick('Open room', open, () => go(true), { size: 16 }),
      pick('Private', !open, () => go(false), { size: 16 })),
    ...(line ? [text(open ? OPEN_TEXT : PRIVATE_TEXT, { size: 14, color: 'inkSoft', cls: 'center roomwhat' })] : []),
  ];
}
