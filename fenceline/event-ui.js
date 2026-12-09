// An event's own page (Michael, 2026-12-05: no Now tab in the Shop; each event has a page like other games' season
// menus), and the events' scraps on the Goals card. events.js has the rules.
// - On top the event's scene with its name lettered in (event-art.js), then its points with their mark and the days left.
// - The page opens on the player's own paper and pencil; only a tap on one of the event's papers or pencils on the shelf
//   puts that one on the whole page, like the Shop's try-on, and the player's look comes back when it closes
//   (Michael, 2026-12-07: "keep our normal background until someone actually clicks on it"; before, the page wore the
//   event's own paper and pencil from the start).
// - The points are a button with a ringed +: regular points buy more of them (event-trade.js; Michael, 2026-12-07).
// - Ringed words: Things (the shelf: tap one, yours or not, and its try-on takes the scene's place: the pencil draws a
//   little fence, a win animation plays, a paper's creatures move, with its name and what it is under it
//   (event-tryon.js; Michael, 2026-12-07); Buy is its own button under the shelf, and a look never spends or wears
//   anything), Tasks (the gifts along a bar, then every
//   task with its bar, its pay and a Collect when done) and, for a month with a pass, Pass (pass-ui.js).
// - No explaining sentences: marks, numbers and bars say it (Michael, 2026-12-05).
import { barFill } from './bar-grow.js';
import { el, text, button, chip, dialog, sk, theme, setPreviewPaper, setPreviewPencil } from './ui.js';
import { withRarity } from './rarity-mark.js';
import { icon } from './icons.js';
import { play } from './sound.js';
import { store } from './store.js';
import * as events from './events.js';
import * as stats from './stats.js';
import { sceneSvg } from './event-art.js';
import { markIcon, markPoints, coinPoints } from './event-bits.js';
import { goodById } from './cosmetics.js';
import { WIN_SLOTS } from './wins.js';
import { stickerNode } from './stickers.js';
import { picture, pencilOf } from './event-pics.js';
import { passTab } from './pass-ui.js';
import { tryOn, kindWord } from './event-tryon.js';
import { tradeCard } from './event-trade.js';
import { collectButton, group } from './goals-ui.js';
import { signal } from './testing.js';
import { pointsChip } from './points-chip.js';
import { buyOn } from './purchases.js';

const num = n => n.toLocaleString('en-US');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const daysWords = n => `${n} day${n === 1 ? '' : 's'}`;

/** The scene as an element ([small]: the cut for a ticket). */
export function sceneNode(ev, small = false) {
  const n = el('div', { class: 'evscenebox' + (small ? ' small' : '') });
  n.innerHTML = sceneSvg(ev.look, ev.name, theme.night, { small });
  return n;
}

/** A little mark and number that pops up from [from] and fades (a task's event points). */
function pop(from, mark, pts) {
  play('collect');
  if (calm() || !from || !from.isConnected) return;
  const r = from.getBoundingClientRect();
  const s = el('div', { class: 'goalpop', 'aria-hidden': 'true' }, markIcon(mark, 24), el('span', { text: pts > 1 ? `+${num(pts)}` : '' }));
  s.style.left = Math.round(r.left + r.width / 2) + 'px';
  s.style.top = Math.round(r.top) + 'px';
  document.body.append(s);
  s.addEventListener('animationend', () => s.remove());
}

/** What a thing costs, drawn: the event's mark and a number, or a bare number for regular points. */
const priceNode = (ev, t) => (t.pay === 'points' ? coinPoints(t.cost) : markPoints(ev.mark, t.cost, { size: 14 }));
const priceWords = (ev, t) => (t.pay === 'points' ? `${num(t.cost)} points` : `${num(t.cost)} ${ev.name} points`);

/** Wears what was just bought, as the Shop does. */
function wear(good) {
  const id = good.id, k = good.kind;
  store.setAnyLook(k === 'background' ? 'paper' : k, false);
  if (k === 'pencil') store.pencil = pencilOf(id);
  if (k === 'background') store.background = id.slice(3);
  if (k === 'sticker') store.sticker = id.slice(8);
  if (k === 'pings') store.pingPack = id.slice(6);
  if (WIN_SLOTS.some(w => w[0] === k)) store.setWin(k, id.slice(k.length + 1));
}

/** One task row: words and bar, then its pay, a Collect, or a tick. */
function taskRow(ev, r, redraw) {
  const bar = el('div', { class: 'goalbar' }, barFill(`ev:${ev.id}:${r.task.id}`, r.n / r.target));
  const words = r.target > 1 && !r.done ? `${r.task.words} · ${num(r.n)}/${num(r.target)}` : r.task.words;
  const left = el('div', { class: 'goalwords' + (r.got ? ' got' : '') }, el('span', { text: words }), bar);
  let right;
  if (r.got) right = el('span', { class: 'goalpts', 'aria-label': 'Collected' }, icon('check', 18, 'var(--done)', 2.2));
  else if (r.done) {
    right = collectButton('Collect', () => { const p = events.collectTask(ev.id, r.task.id); if (p) { pop(right, ev.mark, p); redraw(); } });
    right.setAttribute('aria-label', `Collect ${r.reward} ${ev.name} points: ${r.task.words}`);
    right.querySelector('.lbl').append(markPoints(ev.mark, r.reward, { size: 14, sign: true }));
    right.classList.add('evcollect');
  } else right = el('span', { class: 'goalpts', 'aria-label': `${r.reward} ${ev.name} points` }, markPoints(ev.mark, r.reward, { size: 15, sign: true }));
  return el('div', { class: 'goalrow' }, left, right);
}
/** Tasks in the order a player wants them: ready to collect, then nearest done, then collected. */
const byNeed = rows => rows.slice().sort((a, b) => (a.got - b.got) || (b.done - a.done) || (b.n / b.target - a.n / a.target));

/** The gifts along one bar: how many tasks are collected, and each gift where it is earned. A ready one is tapped to take it. */
function giftBar(ev, redraw) {
  const p = events.progressOf(ev.id), gifts = events.giftsOf(ev, p), total = ev.tasks.length;
  const n = ev.tasks.filter(t => p.got.includes(t.id)).length;
  const bar = el('div', { class: 'evgiftbar' }, el('div', { class: 'goalbar' }, barFill(`evgifts:${ev.id}`, n / Math.max(1, total))));
  for (const g of gifts) {
    const pic = g.good ? (g.good.startsWith('sticker-') ? stickerNode(g.good.slice(8), theme.accent, 30, theme.night) : el('span', { class: 'evgiftpic' }, picture(goodById(g.good)))) || icon('bag', 22) : el('span', { class: 'evgiftpts', text: num(g.points) });
    const state = g.got ? 'got' : g.ready ? 'ready' : 'off';
    const b = el('button', { type: 'button', class: 'evgift ' + state, 'aria-label': `Gift for ${g.at} tasks${g.got ? ', yours' : g.ready ? ', ready to take' : ''}` },
      pic, g.got ? el('span', { class: 'evgifttick' }, icon('check', 14, 'var(--done)', 2.6)) : el('span', { class: 'evgiftat', text: String(g.at) }));
    b.style.left = (100 * g.at / Math.max(1, total)) + '%';
    b.disabled = !g.ready;
    b.addEventListener('click', () => { if (events.takeGift(ev.id, g.at)) { play('buy'); redraw(); } });
    bar.append(b);
  }
  return el('div', { class: 'evgifts' }, el('span', { class: 'evgiftn', text: `${n} of ${total} tasks` }), bar);
}

/**
 * The event's page. [tab]: 'things' | 'tasks' | 'pass'. [onDone] runs when it closes. Returns the dialog (null when the event
 * is not open any more).
 */
export function eventDialog(id, onDone, tab = 'things') {
  const ev = events.eventById(id);
  if (!ev || !events.eventsOn() || !events.isOpen(ev)) return null;
  if (tab === 'pass' && !ev.pass) tab = 'things';
  if (tab === 'things' && !ev.things.length) tab = 'tasks'; else if (tab === 'tasks' && !ev.tasks.length) tab = 'things';
  let selected = '', tried = null; // tried: the try-on on show, { id, node, stop }
  const sceneBox = el('div', {});
  const head = el('div', { class: 'evhead' });
  const tabs = el('div', { class: 'subtabs evtabs' });
  const shelfBox = el('div', { class: 'shelfbox' });
  const foot = el('div', { class: 'col shopfoot' });
  const col = el('div', { class: 'col shopcol eventpage' }, sceneBox, head, tabs, shelfBox, foot);
  col.dataset.event = ev.id;
  stats.track('event_opened', { event: ev.id, tab });

  /** The player's own look ('' / null), or the paper or pencil picked on the shelf. */
  const dress = () => {
    const t = selected && tab === 'things' ? events.thingsOf(ev).find(x => x.id === selected) : null;
    setPreviewPaper(t && t.good.kind === 'background' ? t.id.slice(3) : '');
    setPreviewPencil(t && t.good.kind === 'pencil' ? pencilOf(t.id) : null);
  };
  /** The event's points; while regular points can buy more (a season's, never a month's), a button with a ringed + that opens the card for it. */
  const wallet = () => {
    const have = events.wallet(ev.id), pts = markPoints(ev.mark, have, { size: 20 });
    if (!events.tradable(ev)) return el('span', { class: 'evwallet', 'aria-label': `${num(have)} ${ev.name} points` }, pts);
    const b = el('button', { type: 'button', class: 'evwallet evmore', 'aria-label': `${num(have)} ${ev.name} points, buy more` }, pts, el('span', { class: 'evplus', 'aria-hidden': 'true', text: '+' }));
    b.addEventListener('click', () => trade(0));
    return b;
  };
  /** The card that buys event points with regular points; [need]: what the thing being tried on still lacks. */
  const trade = need => tradeCard(ev, { need, onDone: fill });
  const fillHead = () => {
    const running = events.isRunning(ev), left = events.daysLeft(ev);
    head.replaceChildren(
      wallet(),
      el('span', { class: 'evdays', 'aria-label': running ? `${daysWords(left)} left` : `Over: ${daysWords(left)} left to spend` }, running ? '' : icon('bag', 16), daysWords(left)));
  };
  const fillTabs = () => {
    const list = [...(ev.things.length ? [['things', 'Things']] : []), ...(ev.tasks.length ? [['tasks', 'Tasks']] : []), ...(ev.pass ? [['pass', 'Pass']] : [])];
    const ready = events.readyCount(ev);
    tabs.hidden = list.length < 2;
    tabs.replaceChildren(...list.map(([k, word]) => {
      const c = chip(word, tab === k, () => { if (tab === k) return; tab = k; selected = ''; fill(); }, { size: 18 });
      c.setAttribute('aria-pressed', tab === k ? 'true' : 'false');
      if (k === 'tasks' && ready) { c.setAttribute('aria-label', `Tasks, ${ready} to collect`); c.append(el('span', { class: 'mecount', 'aria-hidden': 'true', text: ready > 9 ? '9+' : String(ready) })); }
      return c;
    }));
  };
  const fillThings = () => {
    const shelf = el('div', { class: 'shelf' });
    events.thingsOf(ev).forEach((t, i) => {
      const trying = t.id === selected;
      const b = el('button', { type: 'button', class: 'good' + (trying ? ' trying' : ''), 'aria-pressed': trying ? 'true' : 'false',
        'aria-label': `${t.good.name}, ${kindWord(t.good).toLowerCase()}, ${t.owned ? 'yours' : priceWords(ev, t)}${trying ? ', trying on' : ''}` },
        picture(t.good), el('span', { class: 'gname', text: t.good.name }), el('span', { class: 'gprice' }, t.owned ? 'yours' : priceNode(ev, t)));
      sk(b, { kind: trying ? 'wash' : 'none', seed: 3 + i });
      withRarity(b, t.good, 3 + i);
      b.addEventListener('click', () => { selected = trying ? '' : t.id; fill(); });
      shelf.append(b);
    });
    shelfBox.replaceChildren(shelf);
    const kids = [];
    const t = selected ? events.thingsOf(ev).find(x => x.id === selected) : null;
    if (t && !t.owned) {
      const can = events.canBuy(ev.id, t.id);
      const buy = button(`Buy ${t.good.name} ·`, () => {
        if (!events.buy(ev.id, t.id)) {
          // Short of the event's points: the card that buys them, with what is missing picked.
          const c = events.canBuy(ev.id, t.id);
          if (c.why === 'short' && t.pay === 'event' && events.tradable(ev)) trade(c.need);
          return;
        }
        play('buy');
        stats.track('spend_virtual_currency', { virtual_currency_name: t.pay === 'points' ? 'points' : 'event_points', value: t.cost, item_name: t.id, event: ev.id });
        wear(t.good);
        selected = '';
        fill();
      }, { size: 19, kind: 'primary', aria: `Buy ${t.good.name}, ${priceWords(ev, t)}` });
      buy.querySelector('.lbl').append(priceNode(ev, t));
      buy.classList.add('evbuy');
      buy.classList.toggle('dim', !can.ok);
      kids.push(el('div', { class: 'gap8' }, buy));
    }
    // The one thing here that takes regular points: what there is to spend, as on the Shop's shelves (where points can be
    // bought, the coin chip at the card's top left says it instead: audit 4 s9, Michael's pick 2026-12-09).
    if (!buyOn() && events.thingsOf(ev).some(x => x.pay === 'points' && !x.owned)) kids.push(text(`You have ${num(store.balance)} points`, { size: 14, color: 'inkSoft', cls: 'center havepts' }));
    foot.replaceChildren(...kids);
  };
  const fillTasks = () => {
    const rows = byNeed(events.tasksOf(ev));
    shelfBox.replaceChildren(el('div', { class: 'col evtasks' }, ...(ev.gifts.length ? [giftBar(ev, fill)] : []), ...rows.map(r => taskRow(ev, r, fill))));
    foot.replaceChildren();
  };
  // Points to spend with a + for the Buy page, at the card's top left as on the Shop and Me cards (Play Store app only).
  const chipBox = el('div', { class: 'ptsbox' });
  const fillChip = () => {
    if (!buyOn()) return;
    chipBox.replaceChildren(pointsChip(store.balance, () => import('./shop.js').then(m => m.meDialog(fill, 'buy'))));
  };
  function fill() {
    dress();
    fillChip();
    // The scene, or in its place the try-on of the thing picked (kept while it stays picked, so it plays on).
    const t = selected && tab === 'things' ? events.thingsOf(ev).find(x => x.id === selected) : null;
    if (tried && (!t || tried.id !== t.id)) { tried.stop(); tried = null; }
    if (t && !tried) tried = { id: t.id, ...tryOn(t.good) };
    sceneBox.replaceChildren(tried ? tried.node : sceneNode(ev));
    fillHead(); fillTabs();
    if (tab === 'pass') { shelfBox.replaceChildren(passTab(ev)); foot.replaceChildren(); fillHead(); } else if (tab === 'tasks') fillTasks(); else fillThings();
    signal('event-page');
  }
  const d = dialog(col, { onClose: () => { if (tried) tried.stop(); setPreviewPaper(''); setPreviewPencil(null); if (onDone) onDone(); } });
  const card = col.closest('.card');
  if (card) {
    card.classList.add('shopcard', 'eventcard');
    if (buyOn()) { card.append(chipBox); card.classList.add('withpts'); }
  }
  fill();
  return d;
}

/**
 * The Goals card's scraps for the open events, one each (Michael's pick, 2026-12-05): the event's mark and name (a tap
 * opens its page), how many tasks are collected, and its three nearest tasks. [redraw] runs after a Collect.
 */
export function eventScraps(redraw) {
  return events.open().filter(ev => ev.tasks.length).map(ev => {
    const p = events.progressOf(ev.id), all = events.tasksOf(ev, p);
    const rows = byNeed(all).filter(r => !r.got).slice(0, 3);
    const open = el('button', { type: 'button', class: 'evscrapname', 'aria-label': `${ev.name}, open` }, markIcon(ev.mark, 18), el('span', { text: ev.name }), icon('arrow', 16, 'var(--inkSoft)'));
    open.addEventListener('click', () => eventDialog(ev.id, redraw, 'tasks'));
    const g = group('', rows.map(r => taskRow(ev, r, redraw)), { cls: 'evscrap', side: el('i', { text: `${all.filter(r => r.got).length} of ${all.length} tasks` }) });
    g.dataset.event = ev.id;
    g.querySelector('.goalhead > span').replaceWith(open);
    return g;
  });
}
