// Home's news on opening (Michael, 2026-12-07: "most apps when they open and have running events they show news
// updates", then, with a Brawl Stars picture: "practically full screen with out text announcing the event"). The
// first time home is up with news the player has not had yet (news.js), a page almost as big as the screen shows it as
// a picture, laid out like the packs in other games Michael showed (2026-12-07: Brawl Stars, then a Capybara Go pack):
// the event's big scene breaking out over the page's top with its marks around it (its name is lettered in it), a
// ribbon across with a clock and the days left (red in its last days), a framed box of its things with what each takes (a tick on the player's own), a box of its tasks' gifts with
// how many tasks each needs, one shaded Open, and a round × under the page. No sentence: the
// sentences are on the Noticeboard's News (noticeboard.js), where every line goes, already seen. A line Michael wrote in
// Remote Config's `news` has no picture, so its page is a big letter with his words. One page per event (its newest
// line), 3 pages at most, one after another: the × or a tap beside the page goes on to the next, Open takes the player to
// the event and leaves the rest on the Noticeboard. Each line comes once. App only, like the events. Never a
// notification (CLAUDE.md, Notifications).
import { el, button, dialog, topDialog, sk } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';
import { newsOn } from './news.js';
import * as events from './events.js';
import * as stats from './stats.js';
import { markPoints, markIcon, coinPoints } from './event-bits.js';
import { goodById } from './cosmetics.js';
import { eventDialog, sceneNode } from './event-ui.js';
import { picture } from './event-pics.js';
import { markNewsSeen } from './noticeboard.js';
import { signal, NEWS_CARD } from './testing.js';

const SHOWN = 'fenceline.newsShown';
/** Pages at most; any more news is on the Noticeboard. */
export const PAGES_MAX = 3;
/** Things on a page's row at most. */
const THINGS_MAX = 6;
const daysWords = n => `${n} day${n === 1 ? '' : 's'}`;

function shown() { try { const l = JSON.parse(localStorage.getItem(SHOWN) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch (e) { return []; } }
function markShown(ids) { try { localStorage.setItem(SHOWN, JSON.stringify([...new Set([...ids, ...shown()])].slice(0, 80))); } catch (e) { /* storage blocked */ } }

/** The news lines not had yet, newest first. */
export function freshNews(day) {
  if (!events.eventsOn()) return [];
  const s = shown();
  return newsOn(day).filter(n => !s.includes(n.id));
}

/** The pages for these lines: one per event (its newest line), one per line of Michael's. */
export function pagesOf(lines) {
  const out = [], seen = new Set();
  for (const n of lines) {
    if (n.event && seen.has(n.event)) continue;
    if (n.event) seen.add(n.event);
    out.push(n);
  }
  return out.slice(0, PAGES_MAX);
}

/** A framed tile: a thing's picture with what it takes under it (or a tick when it is the player's). */
function tile(pic, under, owned, seed) {
  return sk(el('span', { class: 'newsthing' + (owned ? ' owned' : '') }, el('span', { class: 'newspic' }, pic),
    owned ? el('span', { class: 'newstick' }, icon('check', 16)) : el('span', { class: 'newscount' }, under)), { kind: 'none', seed });
}
/** A box of tiles under a coloured strip with one small icon in it (no words: the bag is the shelf, the tick its tasks' gifts). */
const tileBox = (ic, tiles, cls = '') => el('div', { class: 'newsbox ' + cls }, el('div', { class: 'newsboxhead' }, icon(ic, 20)), el('div', { class: 'newstiles' }, ...tiles));

/** One page for line [n]: { body, art } ([art]: the picture that breaks out over the page's top, or null). */
function pageBody(n, openEvent) {
  const ev = n.event && events.eventById(n.event);
  const kind = n.id.split(':')[0];
  if (!ev || !events.isOpen(ev)) {
    return { art: null, body: el('div', { class: 'newspage col' }, el('div', { class: 'newsletter' }, icon('letter', 84)), el('p', { class: 'newsnote', text: n.words }),
      el('div', { class: 'newsgo' }, button('OK', null, { size: 24, kind: 'primary', cls: 'newsok' }))) };
  }
  // The days on a ribbon across the page's top: a clock (red and dashed in the last days).
  const left = events.daysLeft(ev);
  const ribbon = el('div', { class: 'newsribbon' + (kind === 'ends' ? ' soon' : '') },
    icon('clock', 26), el('span', { class: 'newsdays', text: daysWords(left) }));
  const shelf = events.thingsOf(ev).slice(0, THINGS_MAX).map((t, i) => tile(picture(t.good), t.pay === 'points' ? coinPoints(t.cost, 13) : markPoints(ev.mark, t.cost, { size: 13 }), t.owned, 7 + i));
  const gifts = events.giftsOf(ev).map((g, i) => tile(g.good ? picture(goodById(g.good)) : el('span', { class: 'newsgiftpts', text: g.points.toLocaleString('en-US') }),
    el('span', { 'aria-label': `after ${g.at} tasks` }, icon('check', 13), String(g.at)), g.got, 21 + i));
  const go = button('Open', openEvent, { size: 26, kind: 'primary', aria: `Open ${ev.name}` });
  const mid = el('div', { class: 'newsmid col' }, tileBox('bag', shelf), ...(gifts.length ? [tileBox('check', gifts, 'gifts')] : [])); // scrolls on a small phone; Open stays
  const body = el('div', { class: 'newspage col' }, ribbon, mid, el('div', { class: 'newsgo' }, go));
  body.dataset.event = ev.id;
  const art = el('div', { class: 'newsart', 'aria-hidden': 'true' }, sceneNode(ev), ...[0, 1, 2, 3].map(k => el('span', { class: 'newsspark s' + k }, markIcon(ev.mark, 18 + (k % 2) * 6))));
  return { body, art };
}

/**
 * Shows the news pages on home when there is fresh news and nothing else is open (the first-launch cards, the daily
 * reminder ask) or up (the Welcome back note). [rebuild] redraws home (the letter's count); [onHome] says whether home
 * is still the screen (a page closed by leaving home brings no next one). Returns the number of pages.
 */
export function newsCardOnHome(rebuild, onHome = () => true) {
  if (!NEWS_CARD || !store.seenIntro || topDialog() || document.querySelector('.welcomenote')) return 0;
  // A season's new tasks and an event that is over are quiet lines: Noticeboard only, no page. An ended event's page came
  // up as the next one began, so a player opening the game on Winter's first day was greeted by Autumn (Michael,
  // 2026-12-15: "it shows me autumn in the popup announcement when the game opened"); its leftover points are on its ticket.
  const fresh = freshNews().filter(n => !n.id.startsWith('tasks:') && !n.id.startsWith('over:'));
  if (!fresh.length) return 0;
  const ids = fresh.map(n => n.id);
  markShown(ids);
  markNewsSeen(ids);
  const pages = pagesOf(fresh);
  stats.track('news_card', { count: fresh.length, pages: pages.length });
  if (rebuild) rebuild(); // the letter no longer counts these
  let i = 0, stop = false;
  const next = () => {
    if (stop || i >= pages.length || !onHome()) { signal('news-card-done'); return; } // home was left: the rest stay on the Noticeboard
    const n = pages[i++];
    let d = null;
    const { body, art } = pageBody(n, () => { stop = true; d.close(); eventDialog(n.event, rebuild); });
    const ok = body.querySelector('.newsok');
    if (ok) ok.addEventListener('click', () => d.close());
    body.setAttribute('aria-label', n.words);
    body.dataset.news = n.id;
    d = dialog(body, { place: 'splash', onClose: next, closeX: false });
    // The picture breaks out over the page's top, and the × is a round button under the page.
    const card = body.closest('.card'), overlay = body.closest('.overlay');
    if (art) { card.prepend(art); card.classList.add('withart'); }
    const x = el('button', { type: 'button', class: 'newsx', 'aria-label': 'Close' }, icon('x', 26));
    x.addEventListener('click', () => d.close());
    overlay.append(el('div', { class: 'newsstack' }, card, x));
    signal('news-card');
  };
  next();
  return pages.length;
}
