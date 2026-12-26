// The card behind How the points add up on Play together's results: each player's points in parts, with small rows and one bar,
// no sentences (score-breakdown.js has the numbers). Co-op: right and wrong taps and the credit they make, a bar of
// that credit with a dotted mark at a fair share and a solid one where Carried the team starts, then a row for each
// way to earn. Versus: place, time, taps and % right, then the rows. Your own block comes first and also has the 2x
// video and the event points. The card can be drawn again while it is open (a friend's numbers came in).
import { el, dialog, button } from './ui.js';
import { icon } from './icons.js';
import { formatTime } from './store.js';
import { eventPoints } from './event-bits.js';
import { fmt } from './score-breakdown.js';
import { ordinal } from './race.js';

const num = n => n.toLocaleString('en-US');
const ptsNode = n => el('span', { class: 'bdpts' + (n ? '' : ' none'), text: n ? `+${num(n)}` : '–' });

const rowNode = r => el('div', { class: 'bdrow', 'data-row': r.key, 'data-pts': String(r.pts) },
  el('span', { class: 'bdlabel', text: r.label }), el('span', { class: 'bdnote', text: r.note || '' }), ptsNode(r.pts));

/** The credit bar: filled to this player's credit; a dotted mark at a fair share, a solid one at the carry bar. */
function creditBar(d) {
  const max = Math.max(d.credit, d.fair, d.bar || 0, 1) * 1.08;
  const pct = x => (100 * x / max).toFixed(1) + '%';
  const words = `Credit ${fmt(d.credit)}. A fair share is ${fmt(d.fair)}.${d.bar != null ? ` Carried the team starts at ${fmt(d.bar)}.` : ''}`;
  const bar = el('div', { class: 'bdbar', role: 'img', 'aria-label': words },
    el('i', { style: { width: pct(d.credit) } }),
    el('span', { class: 'bdtick fair', style: { left: pct(d.fair) } }),
    ...(d.bar != null ? [el('span', { class: 'bdtick carry', style: { left: pct(d.bar) } })] : []));
  const key = el('div', { class: 'bdkey', 'aria-hidden': 'true' },
    el('span', {}, el('span', { class: 'bdtick fair' }), `fair share ${fmt(d.fair)}`),
    ...(d.bar != null ? [el('span', {}, el('span', { class: 'bdtick carry' }), `carried the team ${fmt(d.bar)}`)] : []));
  return [bar, key];
}

/**
 * One player's block. o: head (the name with its pencil, a node), d (coopDetail or versusDetail), coop, me,
 * extra (your own: { video, events }), wait (their numbers are not in yet: the words to show instead).
 */
function block(o) {
  const { d } = o;
  const kids = [];
  const extra = o.extra || {};
  const total = (d ? d.total : 0) + (extra.video || 0);
  kids.push(el('div', { class: 'bdhead' }, o.head, d ? el('b', { class: 'bdtotal', text: `+${num(total)}` }) : ''));
  if (!d) kids.push(el('div', { class: 'bdline', text: o.wait || '' }));
  else if (o.coop) {
    kids.push(el('div', { class: 'bdline bdcredit' }, `${num(d.right)} right − ${num(d.wrong)} wrong = `, el('b', { text: num(d.credit) })));
    if (d.helpers >= 2 && d.sum > 0) kids.push(...creditBar(d));
  } else {
    const hints = d.hints === 0 ? 'no hints' : `${d.hints} hint${d.hints === 1 ? '' : 's'}`;
    kids.push(el('div', { class: 'bdline', text: [d.place > 0 ? ordinal(d.place) : '', formatTime(d.ms), hints].filter(Boolean).join(' · ') }));
    kids.push(el('div', { class: 'bdline', text: [d.taps ? `${num(d.taps)} tap${d.taps === 1 ? '' : 's'}` : 'no taps', d.pct == null ? '' : `${d.pct}% right`].filter(Boolean).join(' · ') }));
  }
  if (d) kids.push(...d.rows.map(rowNode));
  if (extra.video) kids.push(rowNode({ key: 'video', label: 'Video', pts: extra.video, note: '' }));
  const ev = extra.events && extra.events.length ? eventPoints(extra.events) : null;
  if (ev) kids.push(el('div', { class: 'bdrow bdevents', 'data-row': 'events' }, el('span', { class: 'bdlabel', text: 'Events' }), el('span', { class: 'bdnote' }), ev));
  return el('div', { class: 'bdp' + (o.me ? ' me' : ''), 'data-player': String(o.player) }, ...kids);
}

/** The small (i) for the solo win card (win-info.js). */
export function infoButton(onClick) {
  const b = el('button', { type: 'button', class: 'bdinfo', 'aria-label': 'Points in detail' }, icon('info', 22));
  b.addEventListener('click', onClick);
  return b;
}

/** The quiet link under the players on the results card. */
export const breakdownButton = onClick => el('div', { class: 'center' }, button('How the points add up', onClick, { size: 17, kind: 'link', cls: 'bdlink' }));

/**
 * Opens the card. blocks(): [{ player, head, d, coop, me, extra, wait }] as they are now. Returns { close(),
 * refresh() (draw again), open (still on screen) }. [onClose] when the player closes it.
 */
export function breakdownCard(blocks, onClose = null) {
  const col = el('div', { class: 'col bd' });
  const fill = () => col.replaceChildren(...blocks().map(block));
  fill();
  let open = true;
  const d = dialog(col, { onClose: () => { open = false; if (onClose) onClose(); } });
  return { close: () => d.close(), refresh: () => { if (open) fill(); }, get open() { return open; } };
}
