// Home's event tickets, the letter beside the gear, and the Noticeboard it opens (Michael's pick of home design,
// 2026-12-05/06: picture tickets and a letter).
// - eventTickets(): one small taped picture per open event above home's icon row: the event's scene with its name, a
//   bar of how many of its things are the player's, and the days left. A tap opens the event's page. A count on its
//   corner says how much waits to be collected there (Michael, 2026-12-09: event rewards are collected only on the
//   event's page). In the last three days its days are ringed in red pencil; in the week to spend, while its points can
//   still buy something, they take the bar's place with a bag. The first look at home after an event starts, its ticket
//   drops into place and its tape lands (Michael's picks, 2026-12-07).
// - letterButton(): a letter with a count, only while the Noticeboard has something on it.
// - noticeboardDialog(): one card with three groups, each left out when empty: Happening now (the open events), For
//   you (things that wait for a tap: event tasks and gifts, friend requests; Goals keeps its own count on the icon row) and News (lines Michael
//   writes in Remote Config's `news`, and "X has started" for a fortnight after an event's first day).
// Nothing here rings or sends a notification. Each news line is shown once on home's news card when it is new
// (news-card.js, Michael 2026-12-07), and stays on the board after that.
// The count is the For you rows plus the news lines not seen yet; opening the board marks the news as seen.
import { el, button, dialog, iconButton, theme } from './ui.js';
import { icon } from './icons.js';
import { today } from './store.js';
import { newsOn, dateWords } from './news.js';
import * as events from './events.js';
import * as stats from './stats.js';
import { friends } from './friends-net.js';
import { shownName } from './friends.js';
import { sceneSvg } from './event-art.js';
import { markIcon, markPoints } from './event-bits.js';
import { eventDialog, daysNode, firstLook } from './event-ui.js';
import { meDialog } from './shop.js';
import { signal } from './testing.js';

const SEEN = 'fenceline.noticeSeen';
const daysWords = n => `${n} day${n === 1 ? '' : 's'}`;

function seen() { try { const l = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch (e) { return []; } }
function markSeen(list) { try { localStorage.setItem(SEEN, JSON.stringify(list.map(n => n.id).slice(0, 40))); } catch (e) { /* storage blocked */ } }
/** News lines with these ids count as seen (home's news card showed them): the letter stops counting them. */
export function markNewsSeen(ids) { try { localStorage.setItem(SEEN, JSON.stringify([...new Set([...ids, ...seen()])].slice(0, 40))); } catch (e) { /* storage blocked */ } }

/** The For you rows: [{ key, pic, words, sub, open(redraw) }]. */
function forYou(day = today()) {
  const rows = [];
  for (const ev of events.open(day)) {
    const n = events.readyCount(ev, day);
    const where = events.readyParts(ev, day).tasks ? 'tasks' : 'pass'; // the page opens on the word where things wait
    if (n) rows.push({ key: 'event:' + ev.id, pic: () => markIcon(ev.mark, 24), words: ev.name, sub: String(n), act: 'Collect', open: redraw => eventDialog(ev.id, redraw, where) });
  }
  let asks = [];
  try { asks = friends.lists().asks; } catch (e) { asks = []; }
  if (asks.length) rows.push({ key: 'asks', pic: () => icon('people', 24), words: asks.length === 1 ? shownName(asks[0].name) : `${asks.length} friend requests`, sub: asks.length === 1 ? 'Friend request' : '', act: 'Open', open: redraw => meDialog(redraw, 'friends') });
  return rows;
}

/** Is there anything for the board to show (so the letter is worth drawing)? */
export const hasNotices = (day = today()) => events.eventsOn() && (events.open(day).length > 0 || forYou(day).length > 0 || newsOn(day).length > 0);
/** The letter's count: things that wait for a tap, and news not seen yet. */
export function noticeCount(day = today()) {
  if (!events.eventsOn()) return 0;
  const s = seen();
  return forYou(day).length + newsOn(day).filter(n => !s.includes(n.id)).length;
}

/** The letter beside home's gear (null when the board would be empty). [rebuild] redraws home after the board closes. */
export function letterButton(rebuild) {
  if (!hasNotices()) return null;
  const n = noticeCount();
  const b = iconButton('letter', '', () => noticeboardDialog(rebuild), { aria: n ? `Noticeboard, ${n} new` : 'Noticeboard', size: 24, cls: 'titlegear titleletter' });
  if (n) b.append(el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) }));
  return b;
}

const thingsBar = ev => { const [own, all] = events.thingsCount(ev); return { own, all, bar: el('div', { class: 'goalbar' }, el('i', { style: { width: Math.round(100 * own / Math.max(1, all)) + '%' } })) }; };

/** In an event's week to spend: its points, while they can still buy one of its things the player hasn't got (else 0). */
function spendable(ev) {
  if (events.isRunning(ev)) return 0;
  const have = events.wallet(ev.id);
  return events.thingsOf(ev).some(t => !t.owned && t.pay === 'event' && t.cost <= have) ? have : 0;
}

/** Home's tickets, one per open event (null when there is none). */
export function eventTickets(rebuild) {
  // Running events, and one in its week to spend only while it still has something for the player (points that buy a
  // thing, or rewards to collect): then three tickets share the row, since the next month or season has already begun.
  const list = events.open().filter(ev => events.isRunning(ev) || spendable(ev) || events.readyCount(ev)).slice(0, 3);
  if (!list.length) return null;
  return el('div', { class: 'evtickets' + (list.length === 1 ? ' one' : list.length === 3 ? ' three' : '') }, ...list.map(ev => {
    const { own, all, bar } = thingsBar(ev), left = events.daysLeft(ev), waits = events.readyCount(ev), ready = waits + (events.dailyWaits(ev) ? 1 : 0), spend = spendable(ev); // today's points wait on the page too
    const pic = el('span', { class: 'evscenebox' });
    pic.innerHTML = sceneSvg(ev.look, ev.name, theme.night);
    // In the week to spend the points left take the bar's place (the days under them have the bag).
    const mid = spend ? [el('span', { class: 'evticketspend' }, markPoints(ev.mark, spend, { size: 15 }))]
      : [bar, el('span', { class: 'evticketthings', text: `${own} of ${all} things` })];
    const words = [`${ev.name}, ${daysWords(left)} left`, spend ? `${spend} points to spend` : `${own} of ${all} things`, ready ? `${ready} to collect` : ''].filter(Boolean).join(', ');
    const b = el('button', { type: 'button', class: 'evticket scrap', 'aria-label': words },
      el('span', { class: 'tape', 'aria-hidden': 'true' }), pic, mid[0],
      el('span', { class: 'evticketrow' }, ...(spend ? [] : [mid[1]]), daysNode(ev, 'evticketdays')));
    if (ready) b.append(el('span', { class: 'mecount', 'aria-hidden': 'true', text: ready > 9 ? '9+' : String(ready) }));
    // A new event's first look at home: its ticket drops in and its tape lands, once.
    if (firstLook('ticketSeen', ev.id) && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) b.classList.add('arrive');
    b.dataset.event = ev.id;
    b.addEventListener('click', () => { stats.track('event_ticket', { event: ev.id }); eventDialog(ev.id, rebuild, waits && !events.readyParts(ev).tasks ? 'pass' : waits ? 'tasks' : 'things'); });
    return b;
  }));
}

/** The Noticeboard card. [onDone] runs when it closes. */
export function noticeboardDialog(onDone) {
  const col = el('div', { class: 'col noticeboard' });
  const news = newsOn();
  const fresh = new Set(news.filter(n => !seen().includes(n.id)).map(n => n.id));
  markSeen(news);
  stats.track('noticeboard_opened', { count: fresh.size });
  const row = (pic, words, sub, right, cls = '') => el('div', { class: 'noticerow ' + cls }, el('span', { class: 'noticepic' }, pic),
    el('div', { class: 'noticewords' }, el('span', { text: words }), ...(sub ? [sub] : [])), right || '');
  const small = t => el('span', { class: 'noticesub', text: t });
  const head = t => el('div', { class: 'noticehead', text: t });
  function fill() {
    const kids = [];
    // The running events first; one that is over (its week to spend) comes after them and says so, with the bag its
    // ticket shows (audit 7 f22: "1 day" read as if it still ran).
    const evs = [...events.open()].sort((a, b) => Number(!events.isRunning(a)) - Number(!events.isRunning(b)));
    if (evs.length) kids.push(head('Happening now'), ...evs.map(ev => {
      const { own, all, bar } = thingsBar(ev), left = events.daysLeft(ev), over = !events.isRunning(ev);
      const r = row(markIcon(ev.mark, 26), ev.name, el('span', { class: 'noticesub' + (over ? ' over' : '') }, ...(over ? [icon('bag', 15, 'var(--inkSoft)')] : []), `${daysWords(left)}${over ? ' to spend' : ''} · ${own} of ${all} things`, bar),
        button('Open', () => eventDialog(ev.id, fill), { size: 17, aria: `Open ${ev.name}` }));
      r.dataset.event = ev.id;
      return r;
    }));
    const mine = forYou();
    if (mine.length) kids.push(head('For you'), ...mine.map(m => {
      const r = row(m.pic(), m.words, m.sub ? small(m.sub) : null, button(m.act, () => m.open(fill), { size: 17, kind: m.act === 'Collect' ? 'primary' : 'box', aria: `${m.act}: ${m.words}` }));
      r.dataset.row = m.key;
      return r;
    }));
    if (news.length) kids.push(head('News'), ...news.map(n => row(icon('letter', 22), n.words, small(dateWords(n.day)), null, fresh.has(n.id) ? 'fresh' : '')));
    col.replaceChildren(...kids);
    signal('noticeboard');
  }
  fill();
  return dialog(col, { onClose: () => { if (onDone) onDone(); } });
}
