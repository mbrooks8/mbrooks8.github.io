// Report and block (docs/report-block.md; Michael, 2026-12-14, for Google Play's rules on what players write): the
// words and the report email, with no screen in them (block-ui.js draws the card). A report goes to Michael from the
// player's own email app: a written email with who, where and the game's version, and a line left for what happened.
// No server keeps anything. Blocks are kept in the friends book (friends.js block), so the cloud save keeps them too.
import { tune } from './config.js';
import { makerTag } from './made.js';

/** The one line of rules, shown wherever Report and Block are (kept in words.js, beside the name filter). */
export { RULES } from './words.js';

/** Where reports go: Remote Config `report_to`, else Michael's address (the one on the privacy page). */
export const reportTo = (v = tune('report_to')) => (/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(String(v || '').trim()) ? String(v).trim() : 'michael@afropenguin.net');

/** Where a player was seen, as the email says it: { where: 'room' | 'friend' | 'puzzle', room, puzzle }. */
export function whereWords({ where, room = '', puzzle = '' } = {}) {
  if (where === 'room') return room ? `In a room (${String(room).toUpperCase()})` : 'In a room';
  if (where === 'puzzle') return puzzle ? `A puzzle they made, “${puzzle}”` : 'A puzzle they made';
  return 'My friends list';
}

/**
 * The report email for player [who] ({ n, id, where, room, puzzle }) from a phone on [version]: a mailto: link the
 * phone hands to its email app. The player writes what happened under the last line.
 */
export function reportUrl(who, version = '') {
  const body = [
    `Player: ${who.n || 'Player'}`,
    `Where: ${whereWords(who)}`,
    ...(who.id ? [`Player id: ${who.id}`] : []),
    ...(version ? [`Game version: ${version}`] : []),
    '',
    'What happened:',
    '',
  ].join('\n');
  return `mailto:${reportTo()}?subject=${encodeURIComponent(`Fenceline report: ${who.n || 'a player'}`)}&body=${encodeURIComponent(body)}`;
}

/**
 * The block id for the maker of made puzzle [m] (made.js readToken): the friend it came from ([from]), else '#' and
 * its maker tag, else ''.
 */
export const makerId = (m, from = '') => from || (m && m.tag ? '#' + m.tag : '');

/** Is the maker of made puzzle [m] blocked in friends book [book]? By the friend it came from, its tag, or a blocked friend key whose tag it carries. */
export function makerBlocked(book, m, from = '') {
  if (!m) return false;
  if (from && book.isBlocked(from)) return true;
  if (!m.tag) return false;
  if (book.isBlocked('#' + m.tag)) return true;
  return book.blockedList().some(b => !b.id.startsWith('#') && makerTag(b.id) === m.tag);
}
