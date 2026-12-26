// The monthly pass on screen (Michael, 2026-12-05; pass.js has the levels, events.js the points and rewards):
// - passShort(): the Pass word of the month's event page as it opens: Collect, the level, the next things to win, and
//   See all levels.
// - passTab(): the whole pass behind it: the level being filled with its bar and numbers, then every
//   level that has a reward. A reached level's rewards wait in its row with a Collect (Collect all for every one), and
//   are ticked once collected (Michael, 2026-12-09: nothing is given by itself). The page opens at the first row with
//   something to collect; a tap on a thing tries it on at the top of the page, a locked one too. The paid row shows beside it in dashed boxes, each with a small lock,
//   under a Pass button. While Play has no price for the pass (pass-buy.js passPrice: Michael has not made the
//   product yet, a tester's build, the month is over) the button is a lock and the word, and a tap only wobbles the
//   lock. With a price it shows the price, and a tap opens Play's sheet; a finished purchase makes the row yours, and
//   its locks drop off one after another down to the level reached.
//   `pass_paid` 0 hides the row and the button.
// - winPass(): the win card's row: the level, a bar whose darker part is where you were and whose lighter end is this
//   win's gain, and the next reward in a dashed box; when the win reaches a level the bar fills, the big show plays
//   over the board (the reward large, a "Level N" stamp) and the row starts the next level (Michael's pick of win card, 2026-12-05).
//   While the pass is for sale, a level whose paid thing isn't the player's shows that thing greyed with its lock beside.
// No explaining sentences: numbers, bars and pictures.
import { barFill } from './bar-grow.js';
import { el, button } from './ui.js';
import { listRow, rowScrap } from './list-row.js';
import { withRarity } from './rarity-mark.js';
import { icon } from './icons.js';
import { play } from './sound.js';
import { goodById } from './cosmetics.js';
import * as events from './events.js';
import { levelAt, rowsOf, nextReward, pointsTo, lastLevel } from './pass.js';
import { tune } from './config.js';
import { markPoints, markIcon } from './event-bits.js';
import * as winShow from './win-show.js';
import { picture } from './event-pics.js';
import { passPrice, buyPass } from './pass-buy.js';
import { fx } from './fx-pace.js';
import { winBar } from './win-ach.js';
import { collectButton } from './goals-ui.js';
import * as stats from './stats.js';
import { coinPile } from './buy-page.js';

const num = n => n.toLocaleString('en-US');
const pct = x => Math.round(100 * Math.max(0, Math.min(1, x))) + '%';

/** A reward said aloud: "Holly pencil", "150 Gift wrap points", "50 points". */
export function rewardWords(ev, r) {
  if (!r) return '';
  if (r.good) return goodById(r.good).name;
  return r.ev ? `${num(r.ev)} ${ev.name} points` : `${num(r.points)} points`;
}
/** A reward drawn: the thing's picture ([named]: with its name), the event's mark and a number, or a bare number. */
function rewardNode(ev, r, named = true) {
  if (r.good) { const g = goodById(r.good); return withRarity(el('span', { class: 'passgood' }, picture(g), named ? el('span', { class: 'gname', text: g.name }) : ''), g); }
  if (r.ev) return markPoints(ev.mark, r.ev, { size: 15, sign: true });
  return el('span', { class: 'passpts', text: `+${num(r.points)}` });
}
/** What waits after the last level: the same regular points every time. */
const after = () => ({ points: tune('pass_after_points') });


const SEEN = 'fenceline.passSeen';
/** The level the player last saw reached on event [id]'s Pass page (0: never). */
function seenLevel(id) { try { const o = JSON.parse(localStorage.getItem(SEEN) || '{}'); return Number(o && o[id]) || 0; } catch (e) { return 0; } }
function markSeen(id, level) {
  try { const o = JSON.parse(localStorage.getItem(SEEN) || '{}') || {}; o[id] = level; localStorage.setItem(SEEN, JSON.stringify(o)); } catch (e) { /* storage blocked */ }
}
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What collecting [got] (events.collectPass) looks like: things on the big show's scrap, points as a little pop. */
export function showCollected(ev, got, from) {
  const things = got.filter(r => r.reward.good), pts = got.filter(r => !r.reward.good);
  if (things.length) {
    const body = el('div', { class: 'passshow', role: 'img', 'aria-label': things.map(r => rewardWords(ev, r.reward)).join(', ') },
      el('div', { class: 'passshowgot' }, ...things.slice(-3).map(r => rewardNode(ev, r.reward))));
    const card = from && from.closest('.card');
    if (card) winShow.over(() => (card.isConnected ? winShow.showSpot(card, '.evhead') : null));
    winShow.push({ body, stamp: null, into: from && from.isConnected ? from : null, sound: 'buy' });
  } else play('collect');
  if (!pts.length || calm() || !from || !from.isConnected) return;
  const evPts = pts.reduce((n, r) => n + (r.reward.ev || 0), 0), regular = pts.reduce((n, r) => n + (r.reward.points || 0), 0);
  const b = from.getBoundingClientRect();
  const s = el('div', { class: 'goalpop', 'aria-hidden': 'true' }, ...(evPts ? [markPoints(ev.mark, evPts, { size: 22, sign: true })] : []), ...(regular ? [el('span', { class: 'ptscoin' }, coinPile([2])), el('span', { text: `+${num(regular)}` })] : [])); // regular points wear their coin
  s.style.left = Math.round(b.left + b.width / 2) + 'px';
  s.style.top = Math.round(b.top) + 'px';
  document.body.append(s);
  s.addEventListener('animationend', () => s.remove());
}

/** How many things to win next the short page shows. */
const NEXT = 3;
/**
 * The Pass word's page as it opens (Michael, 2026-12-26: 40 levels with two boxes each were too much to take in): one
 * Collect for everything that waits, the level with its bar and what comes next in words, the next few things to win,
 * and See all N levels ([showAll]()), which opens passTab, the whole pass. A tap on a thing tries it on ([onTry], [trying]).
 */
export function passShort(ev, { onTry, trying = '', redraw, showAll }) {
  const pts = events.passPoints(ev.id), at = levelAt(pts), mine = events.hasPass(ev.id), ready = events.passReady(ev);
  const coming = rowsOf(ev, pts).filter(r => !r.got).flatMap(r => [r.free, mine ? r.paid : null].filter(Boolean));
  const things = coming.filter(r => r.good), next = things[0] || coming[0] || null;
  const kids = [];
  if (ready.length) {
    const b = collectButton(`Collect ${ready.length} reward${ready.length === 1 ? '' : 's'}`, () => {
      const got = events.collectPass(ev.id, null);
      if (!got.length) return;
      stats.track('pass_collect', { event: ev.id, count: got.length });
      showCollected(ev, got, b);
      redraw();
    }, 22, 'passcollectall');
    kids.push(b);
  }
  const more = next ? pointsTo(pts, next.at) : 0;
  kids.push(rowScrap([el('div', { class: 'passon', text: at.full ? 'You reached the last level.' : `You are on level ${at.level}.` }),
    el('div', { class: 'goalbar passbar', role: 'img', 'aria-label': `${num(at.into)} of ${num(at.need)} points` }, barFill(`pass:${ev.id}:${at.level}`, at.into / at.need)),
    next ? el('div', { class: 'passmore', text: `${num(more)} more point${more === 1 ? '' : 's'} to ${rewardWords(ev, next)}` }) : ''].filter(Boolean), 'passnow'));
  const list = (things.length ? things : coming).slice(0, NEXT);
  if (list.length) kids.push(rowScrap(list.map(r => {
    const on = !!r.good && r.good === trying;
    const row = listRow(r.good ? el('span', { class: 'passgood' }, picture(goodById(r.good))) : null, rewardWords(ev, r), `Level ${r.at}`, r.good ? el('span', { class: 'lrnote', text: on ? 'trying on' : 'try on' }) : null,
      r.good ? { run: () => onTry(on ? '' : r.good), aria: `${rewardWords(ev, r)}, level ${r.at}, try on` } : {});
    if (r.good) row.setAttribute('aria-pressed', on ? 'true' : 'false');
    return row;
  }), 'passcoming'));
  kids.push(el('div', { class: 'gap12' }, button(`See all ${lastLevel()} levels`, showAll, { size: 20, kind: 'outline' })));
  const box = el('div', { class: 'col passshort' }, ...kids);
  box.dataset.level = String(at.level);
  return box;
}

/**
 * The whole pass of month event [ev], behind See all levels. Nothing is given by itself (Michael, 2026-12-09): a reached level's
 * rewards wait in its row with a Collect, and Collect all takes every one. [onTry](goodId): a tap on a thing, the
 * paid row's locked ones too, tries it on at the top of the page (Michael's pick, 2026-12-07); [trying]: the one on.
 * [redraw]: draws the page again after a collect or a purchase ([how]: 'unlock' after one). [unlocking]: the paid
 * row has just become the player's, so its locks drop one after another down to the level reached.
 * [showLess](): back to the short page.
 * The page's `focusRow` is the row to bring into view as it opens: the first with something not collected, else the level being filled.
 */
export function passTab(ev, { onTry = null, trying = '', redraw = null, unlocking = false, showLess = null } = {}) {
  const pts = events.passPoints(ev.id), at = levelAt(pts);
  const head = el('div', { class: 'passhead', role: 'img', 'aria-label': `Level ${at.level}, ${num(at.into)} of ${num(at.need)}` },
    el('span', { class: 'passlevel', text: `Level ${at.level}` }), el('span', { class: 'passnums', text: `${num(at.into)} / ${num(at.need)} points` }));
  const bar = el('div', { class: 'goalbar passbar' }, barFill(`pass:${ev.id}:${at.level}`, at.into / at.need));
  const rows = rowsOf(ev, pts), paid = rows.some(r => r.paid), mine = paid && events.hasPass(ev.id);
  const ready = events.passReady(ev), readyAt = new Set(ready.map(r => r.at));
  const was = seenLevel(ev.id);
  markSeen(ev.id, at.reached);
  const again = () => { if (redraw) redraw(); };
  const collect = (level, from) => {
    const got = events.collectPass(ev.id, level);
    if (!got.length) return;
    stats.track('pass_collect', { event: ev.id, count: got.length });
    showCollected(ev, got, from);
    again();
  };
  let fresh = 0, unlock = 0;
  const list = rows.map(r => {
    const lock = (x, cls) => (x && cls === 'paid' && !mine ? el('span', { class: 'passlock' }, icon('lock', 14, 'var(--inkSoft)', 1.8)) : '');
    const has = (x, cls) => (cls === 'free' ? ev.pass.free : ev.pass.paid).find(q => q.at === r.at) && ready.some(q => q.at === r.at && q.row === cls);
    const cell = (x, cls) => {
      const c = el(x && x.good && onTry ? 'button' : 'div', { class: 'passcell ' + cls + (cls === 'paid' && mine ? ' mine' : '') + (x ? '' : ' none') + (x && has(x, cls) ? ' ready' : '') + (x && x.good && x.good === trying ? ' trying' : '') },
        x ? rewardNode(ev, x) : '', lock(x, cls));
      if (c.tagName === 'BUTTON') {
        c.type = 'button';
        c.setAttribute('aria-label', `${rewardWords(ev, x)}, try on${cls === 'paid' && !mine ? ', locked' : ''}`);
        c.setAttribute('aria-pressed', x.good === trying ? 'true' : 'false');
        c.addEventListener('click', () => onTry(x.good === trying ? '' : x.good));
      }
      // The paid row just bought: its locks fall off one after another, down to the level reached.
      if (unlocking && cls === 'paid' && x && r.got && !calm()) {
        const fall = el('span', { class: 'passlock falling', 'aria-hidden': 'true' }, icon('lock', 14, 'var(--inkSoft)', 1.8));
        fall.style.animationDelay = (unlock++ * 0.22).toFixed(2) + 's';
        c.append(fall);
      }
      return c;
    };
    let side;
    if (readyAt.has(r.at)) {
      side = collectButton('Collect', () => collect(r.at, side), 15, 'passcollect');
      side.setAttribute('aria-label', `Collect level ${r.at}`);
      if (r.at > was && was > 0 && !calm()) { side.classList.add('fresh'); side.style.animationDelay = (fresh++ * 0.25).toFixed(2) + 's'; }
    } else side = r.got && (r.free || mine) ? el('span', { class: 'passtick' }, icon('check', 16, 'var(--done)', 2.4)) : el('span', { class: 'passtick' });
    const row = el('div', { class: 'passrow' + (r.got ? ' got' : '') + (readyAt.has(r.at) ? ' ready' : '') + (r.at === at.level && !at.full ? ' now' : '') },
      el('span', { class: 'passat', 'aria-label': `Level ${r.at}`, text: String(r.at) }), cell(r.free, 'free'), side);
    if (paid) row.append(cell(r.paid, 'paid'));
    row.dataset.level = String(r.at);
    return row;
  });
  // Past the last level: what its payouts have put by, to collect like a level.
  const afterReady = ready.find(r => r.row === 'after');
  if (afterReady) {
    const side = collectButton('Collect', () => collect(0, side), 15, 'passcollect');
    side.setAttribute('aria-label', `Collect ${num(afterReady.reward.points)} points`);
    const row = el('div', { class: 'passrow ready after' }, el('span', { class: 'passat', text: `${at.reached}+` }),
      el('div', { class: 'passcell free' }, el('span', { class: 'passpts', text: `+${num(afterReady.reward.points)}` })), side);
    if (paid) row.append(el('div', { class: 'passcell paid none' }));
    row.dataset.level = '0';
    list.push(row);
  }
  // The paid row's own button. No price from Play: a lock and the word, and a tap only wobbles the lock.
  // With a price: the word and the price, and a tap opens Play's sheet (one tap, as on the Buy page).
  let buy = '';
  const price = paid && !mine ? passPrice(ev) : '';
  if (price) {
    buy = el('button', { class: 'passbuy forsale', type: 'button', 'aria-label': `Pass, ${price}` }, el('span', { text: 'Pass' }), el('span', { class: 'passprice', text: price }));
    buy.addEventListener('click', async () => {
      buy.disabled = true;
      await buyPass();
      if (!box.isConnected) return;
      if (events.hasPass(ev.id)) { if (redraw) redraw('unlock'); else box.replaceWith(passTab(ev, { onTry, trying, unlocking: true })); } // yours now: the locks drop
      else buy.disabled = false;
    });
  } else if (paid && !mine) {
    buy = el('button', { class: 'passbuy', type: 'button', 'aria-label': 'Pass, locked' }, icon('lock', 18, 'currentColor', 2), el('span', { text: 'Pass' }));
    buy.addEventListener('click', () => { buy.classList.remove('nudge'); void buy.offsetWidth; buy.classList.add('nudge'); });
  }
  // Collect all: every reached level at once, while two or more wait.
  const levels = new Set(ready.map(r => r.at)).size;
  let all = '';
  if (levels > 1) {
    all = collectButton(`Collect all · ${levels}`, () => collect(null, all), 16, 'passcollectall');
    all.setAttribute('aria-label', `Collect all, ${levels} levels`);
    if (unlocking && !calm()) all.classList.add('glow');
  }
  const box = el('div', { class: 'col passpage' + (paid ? ' two' : '') }, showLess ? el('div', { class: 'center' }, button('Show less', showLess, { size: 17, kind: 'link' })) : '', head, bar, all ? el('div', { class: 'passall' }, all) : '', paid ? el('div', { class: 'passtop' }, el('span'), el('span'), el('span'), buy) : '', ...list);
  box.dataset.level = String(at.level);
  box.focusRow = list.find(n => n.classList.contains('ready')) || list.find(n => n.classList.contains('now')) || null;
  return box;
}

/**
 * The win card's pass row for month event [ev], whose pass points went from [was] to [now] with this win. When a
 * level was reached the bar fills and the big show plays over the board. [buzz](ms): the phone's buzz at the slam.
 */
export function winPass(ev, was, now, { buzz = null } = {}) {
  const a = levelAt(was), b = levelAt(now), up = b.reached > a.reached;
  const nextOf = (pts, at) => (at.full ? after() : nextReward(ev, pts));
  const words = at => `Pass level ${at.level}, ${num(at.into)} of ${num(at.need)}`;
  const n = el('span', { class: 'passat', text: String(a.level) });
  const dark = el('i', { style: `width:${pct(a.into / a.need)}` }), gain = el('i', { class: 'gain', style: 'width:0%' });
  const box = el('span', { class: 'passnext' });
  const show = r => box.replaceChildren(r ? rewardNode(ev, r, false) : '');
  show(nextOf(was, a));
  // The bar's words: "Pass level 9" and how far into the level ("62 / 115"); the month's mark says whose pass it is.
  const numsOf = at => `${num(at.into)} / ${num(at.need)}`;
  const bar = winBar(el('div', { class: 'goalbar' }, dark, gain), ['Pass level ', n], numsOf(up ? { into: a.need, need: a.need } : b));
  const row = el('div', { class: 'winmark winpass', role: 'img', 'aria-label': words(b), 'data-level': String(a.level), 'data-event': ev.id },
    el('span', { class: 'winpassmark', 'aria-hidden': 'true' }, markIcon(ev.mark, 20)), bar.box, box);
  const flip = () => {
    n.textContent = String(b.level);
    bar.set(['Pass level ', n], numsOf(b));
    gain.style.transition = 'none';
    gain.style.width = '0%'; dark.style.width = pct(b.into / b.need);
    show(nextOf(now, b));
    row.dataset.level = String(b.level);
    row.classList.add('leveled');
  };
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!up && !(b.extra > a.extra)) { gain.style.width = pct((b.into - a.into) / b.need); return; }
    gain.style.width = pct(1 - a.into / a.need);
    let done = false;
    const go = () => {
      if (done || !row.isConnected) return;
      done = true;
      if (!up) { play('buy'); flip(); return; } // a payout after the last level: the bar just starts again
      // The big show over the board (win-show.js, shared with achievements and marks; Michael, 2026-12-05: "i like this,
      // lets do this"): what the levels gave, large, and a "Level N" stamp slams on; then it drops back into the row.
      // The rewards wait on the event's Pass page to be collected (Michael, 2026-12-09): the show is what is ready there.
      const got = ev.pass.free.filter(r => r.at > a.reached && r.at <= b.reached);
      // A level whose paid thing the player doesn't own, while the pass is for sale: that thing peeks in beside, greyed,
      // with its lock (Michael's pick, 2026-12-07). No words, no button.
      const peek = passPrice(ev) && !events.hasPass(ev.id) ? ev.pass.paid.filter(r => r.good && r.at > a.reached && r.at <= b.reached).slice(-1) : [];
      const body = el('div', { class: 'passshow', role: 'img', 'aria-label': [`Pass level ${b.reached}`, ...got.map(r => rewardWords(ev, r))].join(', ') },
        el('div', { class: 'passshowgot' }, ...(got.length ? got.slice(-3).map(r => rewardNode(ev, r)) : [markIcon(ev.mark, 40)]),
          ...peek.map(r => el('span', { class: 'passpeek', 'aria-hidden': 'true' }, rewardNode(ev, r, false), el('span', { class: 'passlock' }, icon('lock', 16, 'var(--inkSoft)', 1.8))))),
        el('span', { class: 'winachname', text: `Pass level ${b.reached}` })); // what it is: a "+100" alone said nothing (Michael, 2026-12-09)
      winShow.push({ body, stamp: `Level ${b.reached}`, into: box, buzz, onEnd: flip });
    };
    gain.addEventListener('transitionend', go, { once: true });
    // No transition (reduced motion, a hidden page): the level still lands. A card not on the page yet is waited for.
    const later = (n = 0) => { if (done) return; if (row.isConnected) go(); else if (n < 200) requestAnimationFrame(() => later(n + 1)); };
    setTimeout(later, fx('barWait'));
  }));
  return row;
}
