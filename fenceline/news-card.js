// Home's news on opening (Michael, 2026-12-07: "most apps when they open and have running events they show news
// updates", then, with a Brawl Stars picture: "practically full screen with out text announcing the event"). The
// first time home is up with news the player has not had yet (news.js), a page almost as big as the screen shows it as
// a picture: the event's big scene (its name is lettered in it), its things on a row, a clock with the days left (red
// in its last days; a bag and the points still to spend once it is over), and one shaded Open. No sentence: the
// sentences are on the Noticeboard's News (noticeboard.js), where every line goes, already seen. A line Michael wrote in
// Remote Config's `news` has no picture, so its page is a big letter with his words. One page per event (its newest
// line), 3 pages at most, one after another: × or a tap beside the page goes on to the next, Open takes the player to
// the event and leaves the rest on the Noticeboard. Each line comes once. App only, like the events. Never a
// notification (CLAUDE.md, Notifications).
import { el, button, dialog, topDialog, sk } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';
import { newsOn } from './news.js';
import * as events from './events.js';
import * as stats from './stats.js';
import { markPoints } from './event-bits.js';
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

/** One page's picture for line [n]. */
function pageBody(n, openEvent) {
  const ev = n.event && events.eventById(n.event);
  const kind = n.id.split(':')[0];
  if (!ev || !events.isOpen(ev)) {
    return el('div', { class: 'newspage col' }, el('div', { class: 'newsletter' }, icon('letter', 84)), el('p', { class: 'newsnote', text: n.words }),
      el('div', { class: 'newsgo' }, button('OK', null, { size: 24, kind: 'primary', cls: 'newsok' })));
  }
  const things = events.thingsOf(ev).slice(0, THINGS_MAX).map((t, i) => sk(el('span', { class: 'newsthing' + (t.owned ? ' owned' : '') },
    el('span', { class: 'newspic' }, picture(t.good)), t.owned ? el('span', { class: 'newstick' }, icon('check', 16)) : ''), { kind: 'none', seed: 7 + i }));
  const left = events.daysLeft(ev);
  const when = kind === 'over'
    ? el('div', { class: 'newswhen' }, markPoints(ev.mark, events.wallet(ev.id), { size: 32 }), el('span', { class: 'newsdays' }, icon('bag', 30), daysWords(left)))
    : el('div', { class: 'newswhen' }, el('span', { class: 'newsdays' + (kind === 'ends' ? ' soon' : '') }, icon('clock', 30), daysWords(left)));
  const go = button('Open', openEvent, { size: 26, kind: 'primary', aria: `Open ${ev.name}` });
  const page = el('div', { class: 'newspage col' }, sceneNode(ev), el('div', { class: 'newsthings' }, ...things), when, el('div', { class: 'newsgo' }, go));
  page.dataset.event = ev.id;
  return page;
}

/**
 * Shows the news pages on home when there is fresh news and nothing else is open (the first-launch cards, the daily
 * reminder ask) or up (the Welcome back note). [rebuild] redraws home (the letter's count); [onHome] says whether home
 * is still the screen (a page closed by leaving home brings no next one). Returns the number of pages.
 */
export function newsCardOnHome(rebuild, onHome = () => true) {
  if (!NEWS_CARD || !store.seenIntro || topDialog() || document.querySelector('.welcomenote')) return 0;
  const fresh = freshNews();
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
    const body = pageBody(n, () => { stop = true; d.close(); eventDialog(n.event, rebuild); });
    const ok = body.querySelector('.newsok');
    if (ok) ok.addEventListener('click', () => d.close());
    body.setAttribute('aria-label', n.words);
    body.dataset.news = n.id;
    d = dialog(body, { place: 'splash', onClose: next });
    signal('news-card');
  };
  next();
  return pages.length;
}
