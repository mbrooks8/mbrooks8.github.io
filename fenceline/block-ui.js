// Report and Block on screen (docs/report-block.md; Michael, 2026-12-14): two quiet words, Report and Block, with the
// one line of rules under them, wherever a player's name can be tapped: a name in a room (the lobby's list, the game's
// names row), a friend's card, and a puzzle a player made (its row in From friends, and ⋯ while it is played).
// Report opens the phone's email app with a report already written to Michael (report.js). Block asks first, on the
// spot (Keep / Block), then keeps them out: no asks, invites, made puzzles or name from them, and no room you host.
import { el, text, button, chip, dialog, theme } from './ui.js';
import { pencilSwatch } from './sketch.js';
import { friends } from './friends-net.js';
import { RULES, reportUrl, makerId, makerBlocked } from './report.js';
import { made } from './made-book.js';
import { gameVersion } from './feedback.js';
import { TESTING, signal } from './testing.js';
import * as stats from './stats.js';

/** Hands mailto link [url] to the phone's email app (the app sends mailto: links out, WebRules.kt). Tests only note it. */
export function openMail(url) {
  if (TESTING) { window.__fencelineMail = url; signal('report-mail'); return; }
  const a = el('a', { href: url, target: '_blank', rel: 'noopener' });
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
}

/**
 * Report and Block for player [who] ({ n, id, where: 'room' | 'friend' | 'puzzle', room, puzzle }; id = their friend
 * key, or '#' and a maker tag). [onBlocked]() runs once they are blocked. Returns the element.
 */
export function safetyFoot(who, { onBlocked = null } = {}) {
  const foot = el('div', { class: 'col safety' });
  let said = '';
  const report = () => {
    stats.track('player_report', { where: who.where || '' });
    openMail(reportUrl(who, gameVersion()));
    said = 'Thank you. We read every report.';
    quiet();
  };
  const block = () => {
    if (who.id && !friends.block(who.id, who.n)) return;
    stats.track('player_block', { where: who.where || '' });
    foot.replaceChildren(text(`You blocked ${who.n}.`, { size: 16, cls: 'center safetysaid' }));
    if (onBlocked) onBlocked();
  };
  const ask = () => foot.replaceChildren(text(`Block ${who.n}?`, { size: 16, cls: 'center' }),
    el('div', { class: 'row gap14' }, button('Keep', quiet, { size: 16 }), button('Block', block, { size: 16 })));
  const quiet = () => foot.replaceChildren(
    ...(said ? [text(said, { size: 15, color: 'inkSoft', cls: 'center safetysaid' })] : []),
    el('div', { class: 'row safetybtns' },
      button('Report', report, { size: 15, kind: 'link', aria: `Report ${who.n}` }),
      who.id ? button('Block', ask, { size: 15, kind: 'link', aria: `Block ${who.n}` }) : null),
    text(RULES, { size: 14, color: 'inkSoft', cls: 'center safetyrule' }));
  if (who.id && friends.isBlocked(who.id)) foot.replaceChildren(text(`You blocked ${who.n}.`, { size: 16, cls: 'center safetysaid' }));
  else quiet();
  return foot;
}

/**
 * A small card for one player: their name in their pencil, then Report and Block ([who] as safetyFoot, with p: their
 * pencil). opts.top: nodes above them. Returns the dialog.
 */
export function playerCard(who, opts = {}) {
  const col = el('div', { class: 'col playercard', 'aria-label': `${who.n}` },
    el('div', { class: 'pcname' }, pencilSwatch(who.p || 0, theme.night), el('span', { text: who.n })),
    ...(who.sub ? [text(who.sub, { size: 14, color: 'inkSoft', cls: 'center' })] : []),
    ...(opts.top || []),
    safetyFoot(who, opts));
  return dialog(col);
}

/** The friend made puzzle [m] came from, when it came from one ('' otherwise). */
const fromOf = m => ((m && made.lists().got.find(x => x.id === m.id)) || {}).from || '';

/** Did this phone block whoever made puzzle [m]? Such a puzzle is never opened and leaves the lists. */
export const madeBlocked = m => makerBlocked(friends, m, fromOf(m));

/**
 * The card for the maker of made puzzle [m] (its row in From friends, or ⋯ while it is played). Blocking them deletes
 * their puzzles here; [onBlocked]() runs after.
 */
export function makerCard(m, onBlocked = () => {}) {
  const id = makerId(m, fromOf(m));
  return playerCard({ n: m.by || 'Player', id, where: 'puzzle', puzzle: m.name, sub: m.name }, {
    onBlocked: () => { for (const g of made.lists().got) if (madeBlocked(g)) made.remove(g.id); onBlocked(); },
  });
}

/** Settings' list of everyone blocked here, each with Unblock (they are not friends again: that needs a new ask). [onChange]() after one. */
export function blockedDialog(onChange = () => {}) {
  const col = el('div', { class: 'col frcol blockedcol' });
  const fill = () => {
    const list = friends.blockedList();
    col.replaceChildren(...(list.length ? list.map(b => el('div', { class: 'frrow' },
      el('div', { class: 'frwho' }, el('span', { class: 'pl frname', text: b.n })),
      el('div', { class: 'frbtns' }, chip('Unblock', false, () => { friends.unblock(b.id); fill(); onChange(); }, { size: 15 }))))
      : [text('Nobody is blocked.', { size: 15, color: 'inkSoft', cls: 'center' })]));
  };
  fill();
  return dialog(col);
}
