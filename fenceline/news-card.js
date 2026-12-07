// Home's news card (Michael, 2026-12-07: "most apps when they open and have running events they show news updates"):
// the first time home is up with news the player has not had yet (an event started, ends in a few days, is over with
// points left to spend, or a line Michael wrote in Remote Config's `news`; news.js), one small taped scrap floats under
// the title with those lines, the event's scene on top when the newest is an event's. Each line comes once: after that
// it lives in the Noticeboard's News (noticeboard.js), already seen. It never blocks play: a tap anywhere else, ×, or
// Open puts it away, and it goes with home. App only, like the events. Never a notification (CLAUDE.md, Notifications).
import { el, button, theme, topDialog } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';
import { newsOn } from './news.js';
import * as events from './events.js';
import * as stats from './stats.js';
import { sceneSvg } from './event-art.js';
import { markIcon } from './event-bits.js';
import { eventDialog } from './event-ui.js';
import { markNewsSeen } from './noticeboard.js';
import { signal, NEWS_CARD } from './testing.js';

const SHOWN = 'fenceline.newsShown';
/** Lines on the card at most; any more are on the Noticeboard. */
export const CARD_MAX = 3;

function shown() { try { const l = JSON.parse(localStorage.getItem(SHOWN) || '[]'); return Array.isArray(l) ? l.filter(x => typeof x === 'string') : []; } catch (e) { return []; } }
function markShown(ids) { try { localStorage.setItem(SHOWN, JSON.stringify([...new Set([...ids, ...shown()])].slice(0, 80))); } catch (e) { /* storage blocked */ } }

/** Pure enough: the news lines the card has not shown yet, newest first. */
export function freshNews(day) {
  if (!events.eventsOn()) return [];
  const s = shown();
  return newsOn(day).filter(n => !s.includes(n.id));
}

/**
 * Shows the card on home ([host]: home's scroll box, so the card goes with home) when there is fresh news, nothing
 * else is open and the welcome note is not up. [rebuild] redraws home (the letter's count). Returns the card or null.
 */
export function newsCardOnHome(host, rebuild) {
  if (!NEWS_CARD || !host || !store.seenIntro || topDialog() || host.querySelector('.newscard') || document.querySelector('.welcomenote')) return null;
  const fresh = freshNews();
  if (!fresh.length) return null;
  const ids = fresh.map(n => n.id);
  markShown(ids);
  markNewsSeen(ids);
  stats.track('news_card', { count: fresh.length });

  let card = null;
  const done = () => { if (!card) return; card.remove(); card = null; document.removeEventListener('pointerdown', outside, true); };
  const outside = e => { if (card && !card.contains(e.target)) done(); }; // the tap still does what it does
  const lines = fresh.slice(0, CARD_MAX);
  const top = lines[0].event && events.eventById(lines[0].event);
  const pic = top ? el('span', { class: 'evscenebox' }) : null;
  if (pic) pic.innerHTML = sceneSvg(top.look, top.name, theme.night);
  const rows = lines.map(n => {
    const ev = n.event && events.eventById(n.event);
    const open = ev && events.isOpen(ev) ? button('Open', () => { done(); eventDialog(ev.id, rebuild); }, { size: 16, aria: `Open ${ev.name}` }) : '';
    const r = el('div', { class: 'newsline' }, el('span', { class: 'noticepic' }, ev ? markIcon(ev.mark, 22) : icon('letter', 20)), el('span', { class: 'newswords', text: n.words }), open);
    r.dataset.news = n.id;
    return r;
  });
  const x = el('button', { type: 'button', class: 'closex', 'aria-label': 'Close' }, icon('x', 18));
  x.addEventListener('click', done);
  card = el('div', { class: 'newscard scrap', role: 'status' }, el('span', { class: 'tape', 'aria-hidden': 'true' }), ...(pic ? [pic] : []), ...rows, x);
  host.append(card);
  document.addEventListener('pointerdown', outside, true);
  if (rebuild) rebuild(); // the letter no longer counts these
  signal('news-card');
  return card;
}
