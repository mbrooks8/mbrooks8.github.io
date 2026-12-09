// The monthly pass on screen (Michael, 2026-12-05; pass.js has the levels, events.js the points and rewards):
// - passTab(): the Pass word of the month's event page: the level being filled with its bar and numbers, then every
//   level that has a reward, ticked once reached. The paid row shows beside it in dashed boxes, each with a small lock,
//   under a Pass button. While Play has no price for the pass (pass-buy.js passPrice: Michael has not made the
//   product yet, a tester's build, the month is over) the button is a lock and the word, and a tap only wobbles the
//   lock. With a price it shows the price, and a tap opens Play's sheet; a finished purchase makes the row yours.
//   `pass_paid` 0 hides the row and the button.
// - winPass(): the win card's row: the level, a bar whose darker part is where you were and whose lighter end is this
//   win's gain, and the next reward in a dashed box; when the win reaches a level the bar fills, the big show plays
//   over the board (the reward large, a "Level N" stamp) and the row starts the next level (Michael's pick of win card, 2026-12-05).
// No explaining sentences: numbers, bars and pictures.
import { barFill } from './bar-grow.js';
import { el } from './ui.js';
import { withRarity } from './rarity-mark.js';
import { icon } from './icons.js';
import { play } from './sound.js';
import { goodById } from './cosmetics.js';
import * as events from './events.js';
import { levelAt, rowsOf, nextReward } from './pass.js';
import { tune } from './config.js';
import { markPoints, markIcon } from './event-bits.js';
import * as winShow from './win-show.js';
import { picture } from './event-pics.js';
import { passPrice, buyPass } from './pass-buy.js';
import { fx } from './fx-pace.js';
import { winBar } from './win-ach.js';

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

/** The Pass word's page for month event [ev]. */
export function passTab(ev) {
  events.settlePass(ev.id);
  const pts = events.passPoints(ev.id), at = levelAt(pts);
  const head = el('div', { class: 'passhead', role: 'img', 'aria-label': `Level ${at.level}, ${num(at.into)} of ${num(at.need)}` },
    el('span', { class: 'passlevel', text: `Level ${at.level}` }), el('span', { class: 'passnums', text: `${num(at.into)} / ${num(at.need)} points` }));
  const bar = el('div', { class: 'goalbar passbar' }, barFill(`pass:${ev.id}:${at.level}`, at.into / at.need));
  const rows = rowsOf(ev, pts), paid = rows.some(r => r.paid), mine = paid && events.hasPass(ev.id);
  const list = rows.map(r => {
    const lock = (x, cls) => (x && cls === 'paid' && !mine ? el('span', { class: 'passlock' }, icon('lock', 14, 'var(--inkSoft)', 1.8)) : '');
    const cell = (x, cls) => el('div', { class: 'passcell ' + cls + (cls === 'paid' && mine ? ' mine' : '') + (x ? '' : ' none') }, x ? rewardNode(ev, x) : '', lock(x, cls));
    const row = el('div', { class: 'passrow' + (r.got ? ' got' : '') + (r.at === at.level && !at.full ? ' now' : ''), role: 'img',
      'aria-label': `Level ${r.at}: ${r.free ? rewardWords(ev, r.free) + (r.got ? ', yours' : '') : ''}${r.free && r.paid ? '; ' : ''}${r.paid ? rewardWords(ev, r.paid) + (mine ? (r.got ? ', yours' : '') : ', locked') : ''}` },
      el('span', { class: 'passat', text: String(r.at) }), cell(r.free, 'free'),
      r.got && r.free ? el('span', { class: 'passtick' }, icon('check', 16, 'var(--done)', 2.4)) : el('span', { class: 'passtick' }));
    if (paid) row.append(cell(r.paid, 'paid'));
    row.dataset.level = String(r.at);
    return row;
  });
  // The paid row's own button. No price from Play: a lock and the word, and a tap only wobbles the lock.
  // With a price: the word and the price, and a tap opens Play's sheet (one tap, as on the Buy page).
  let buy = '';
  const price = paid && !mine ? passPrice(ev) : '';
  if (price) {
    buy = el('button', { class: 'passbuy forsale', type: 'button', 'aria-label': `Pass, ${price}` }, el('span', { text: 'Pass' }), el('span', { class: 'passprice', text: price }));
    buy.addEventListener('click', async () => {
      buy.disabled = true;
      await buyPass();
      if (box.isConnected) box.replaceWith(passTab(ev)); // yours now, or as it was
    });
  } else if (paid && !mine) {
    buy = el('button', { class: 'passbuy', type: 'button', 'aria-label': 'Pass, locked' }, icon('lock', 18, 'currentColor', 2), el('span', { text: 'Pass' }));
    buy.addEventListener('click', () => { buy.classList.remove('nudge'); void buy.offsetWidth; buy.classList.add('nudge'); });
  }
  const box = el('div', { class: 'col passpage' + (paid ? ' two' : '') }, head, bar, paid ? el('div', { class: 'passtop' }, el('span'), el('span'), el('span'), buy) : '', ...list);
  box.dataset.level = String(at.level);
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
      const got = ev.pass.free.filter(r => r.at > a.reached && r.at <= b.reached);
      const body = el('div', { class: 'passshow', role: 'img', 'aria-label': [`Pass level ${b.reached}`, ...got.map(r => rewardWords(ev, r))].join(', ') },
        el('div', { class: 'passshowgot' }, ...(got.length ? got.slice(-3).map(r => rewardNode(ev, r)) : [markIcon(ev.mark, 40)])),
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
