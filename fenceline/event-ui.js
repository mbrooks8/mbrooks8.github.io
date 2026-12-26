// An event's own page (Michael, 2026-12-05: no Now tab in the Shop; each event has a page like other games' season
// menus). events.js has the rules. Everything an event gives is collected here (Michael, 2026-12-09: event tasks left
// the Goals card, and pass levels are no longer given by themselves).
// - At the card's top left, where the Shop has the regular points, the event's own points with their mark (Michael,
//   2026-12-20); on top the event's scene with its name lettered in (event-art.js), then today's points and the days left.
// - The page opens on the player's own paper and pencil; only a tap on one of the event's papers or pencils on the shelf
//   puts that one on the whole page, like the Shop's try-on, and the player's look comes back when it closes
//   (Michael, 2026-12-07: "keep our normal background until someone actually clicks on it"; before, the page wore the
//   event's own paper and pencil from the start).
// - A season's points chip has a shaded +: regular points buy more of them (event-trade.js; Michael, 2026-12-07); a month's has none.
// - Ringed words: Things (the shelf: tap one, yours or not, and its try-on takes the scene's place: the pencil draws a
//   little fence, a win animation plays, a paper's creatures move, with its name and what it is under it
//   (event-tryon.js; Michael, 2026-12-07); Buy is its own button under the shelf, and a look never spends or wears
//   anything), Tasks (the gifts along a bar, then every
//   task with its bar, its pay and a Collect when done; a season's tasks not open yet are blank rows with the day they
//   open) and, for a month with a pass, Pass (pass-ui.js: its things try on here the same way). Each word has a count of
//   what waits there.
// - The first time an event's page is opened its scene draws itself in; in its last three days the days are ringed in
//   red pencil (Michael's picks, 2026-12-07). A gift taken plays the big show with the gift on its scrap.
// - No explaining sentences: marks, numbers and bars say it (Michael, 2026-12-05).
import { barFill } from './bar-grow.js';
import { el, text, button, chip, dialog, sk, theme, setPreviewPaper, setPreviewPencil } from './ui.js';
import { rarityOf, tierLine } from './rarity-mark.js';
import { RARITIES } from './config.js';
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
import { passTab, passShort } from './pass-ui.js';
import { rowScrap } from './list-row.js';
import { tryOn, kindWord } from './event-tryon.js';
import { tradeCard } from './event-trade.js';
import { collectButton } from './goals-ui.js';
import * as winShow from './win-show.js';
import { signal } from './testing.js';

const num = n => n.toLocaleString('en-US');
const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const daysWords = n => `${n} day${n === 1 ? '' : 's'}`;

/** The scene as an element ([small]: the cut for a ticket; [drawIn]: it draws itself in, left to right). */
export function sceneNode(ev, small = false, drawIn = false) {
  const n = el('div', { class: 'evscenebox' + (small ? ' small' : '') + (drawIn && !calm() ? ' drawin' : '') });
  n.innerHTML = sceneSvg(ev.look, ev.name, theme.night, { small });
  return n;
}
/** Is this the first time [key] is seen for event [id]? (Marks it seen.) */
export function firstLook(key, id) {
  const k = 'fenceline.' + key;
  try {
    const l = JSON.parse(localStorage.getItem(k) || '[]');
    const list = Array.isArray(l) ? l.filter(x => typeof x === 'string') : [];
    if (list.includes(id)) return false;
    localStorage.setItem(k, JSON.stringify([id, ...list].slice(0, 24)));
    return true;
  } catch (e) { return false; }
}
/** The days left in words, ringed in red pencil in an event's last three days (drawn in once; [ring]: draw it). */
export function daysNode(ev, cls, { ring = true } = {}) {
  const running = events.isRunning(ev), left = events.daysLeft(ev);
  const n = el('span', { class: cls + (running && left <= 3 && ring ? ' ending' : ''), 'aria-label': running ? `${daysWords(left)} left` : `Over: ${daysWords(left)} left to spend` },
    running ? '' : icon('bag', 16), daysWords(left));
  if (running && left <= 3 && ring) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'evring'); svg.setAttribute('viewBox', '0 0 100 40'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path pathLength="100" d="M18 6 C 46 -2, 94 4, 96 19 C 98 34, 52 39, 26 36 C 4 33, 0 17, 12 9 C 18 5, 26 4, 32 5"/>';
    n.append(svg);
  }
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

const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A day as "Jan 1". */
const dayShort = d => { const [, m, dd] = d.split('-').map(Number); return `${SHORT[m - 1]} ${dd}`; };

/** One task row: words and bar, then its pay, a Collect, or a tick. A task not open yet is a blank row with its day. */
function taskRow(ev, r, redraw) {
  if (!r.open) return el('div', { class: 'goalrow evlater', 'aria-label': `More tasks on ${dayShort(r.opens)}` }, el('div', { class: 'goalwords' }, el('span', { class: 'evlaterbar', 'aria-hidden': 'true' }), el('div', { class: 'goalbar' })),
    el('span', { class: 'goalpts evlaterday' }, icon('clock', 16, 'var(--inkSoft)', 1.8), dayShort(r.opens)));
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
/** How many tasks still to do the Tasks word shows before See all. */
const NEXT_TASKS = 3;
/** Tasks in the order a player wants them: ready to collect, then nearest done, then collected, then those not open yet (soonest first). */
const byNeed = rows => rows.slice().sort((a, b) => (b.open - a.open) || (a.opens < b.opens ? -1 : a.opens > b.opens ? 1 : 0) || (a.got - b.got) || (b.done - a.done) || (b.n / b.target - a.n / a.target));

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
    b.addEventListener('click', () => {
      const took = events.takeGift(ev.id, g.at);
      if (!took) return;
      // The gift on the big show's scrap, a stamp with the tasks it took (Michael's pick, 2026-12-07); then the page again.
      const card = b.closest('.card');
      if (card) winShow.over(() => (card.isConnected ? winShow.showSpot(card, '.evhead') : null));
      const big = took.good ? (took.good.startsWith('sticker-') ? stickerNode(took.good.slice(8), theme.accent, 64, theme.night) : el('span', { class: 'passgood' }, picture(goodById(took.good)), el('span', { class: 'gname', text: goodById(took.good).name }))) : el('span', { class: 'passpts', text: `+${num(took.points)}` });
      winShow.push({ body: el('div', { class: 'passshow', role: 'img', 'aria-label': took.good ? goodById(took.good).name : `${num(took.points)} points` }, el('div', { class: 'passshowgot' }, big)), stamp: `${g.at} tasks`, sound: 'buy', into: null });
      redraw();
    });
    bar.append(b);
  }
  return el('div', { class: 'evgifts' }, el('span', { class: 'evgiftn', text: `${n} of ${total} tasks` }), bar);
}

/**
 * The event's page. [tab]: 'things' | 'tasks' | 'pass'. [onDone] runs when it closes. Returns the dialog (null when the event
 * is not open any more). [levels]: the Pass word opens on the whole pass (the Shop's strip, which sells its paid row).
 */
export function eventDialog(id, onDone, tab = 'things', { top = null, levels = false } = {}) {
  const ev = events.eventById(id);
  if (!ev || !events.eventsOn() || !events.isOpen(ev)) return null;
  if (tab === 'pass' && !ev.pass) tab = 'things';
  if (tab === 'things' && !ev.things.length) tab = 'tasks'; else if (tab === 'tasks' && !ev.tasks.length) tab = 'things';
  let selected = '', tried = null; // tried: the try-on on show, { id, node, stop }; selected: a good id picked on Things or Pass
  let passFirst = true, passHow = ''; // the Pass word: bring its first row to collect into view once; 'unlock' just after the pass is bought
  let allLevels = levels, allTasks = false; // See all levels / See all tasks was tapped
  const drawIn = firstLook('sceneSeen', ev.id); // the first time this event's page opens, its scene draws itself in
  const sceneBox = el('div', {});
  const head = el('div', { class: 'evhead' });
  const tabs = el('div', { class: 'subtabs evtabs' });
  const shelfBox = el('div', { class: 'shelfbox' });
  const foot = el('div', { class: 'col shopfoot' });
  // [top]: the Events page's picks between the open events (app.js), above the scene.
  const col = el('div', { class: 'col shopcol eventpage' }, ...(top ? [top] : []), sceneBox, head, tabs, shelfBox, foot);
  col.dataset.event = ev.id;
  stats.track('event_opened', { event: ev.id, tab });

  /** The good picked on the shelf or the pass, or null. */
  const pickedGood = () => (selected && (tab === 'things' || tab === 'pass') ? goodById(selected) : null);
  /** The player's own look ('' / null), or the paper or pencil picked on the shelf or the pass. */
  const dress = () => {
    const g = pickedGood();
    setPreviewPaper(g && g.kind === 'background' ? g.id.slice(3) : '');
    setPreviewPencil(g && g.kind === 'pencil' ? pencilOf(g.id) : null);
  };
  /** The event's points in the card's top-left chip, where the Shop has the regular points (Michael, 2026-12-20): the event's mark,
   * the number, and while regular points can buy more (a season's, never a month's) a shaded + that opens the card for it. */
  const wallet = () => {
    const have = events.wallet(ev.id), pts = markPoints(ev.mark, have, { size: 22 });
    if (!events.tradable(ev)) return sk(el('span', { class: 'ptschip evwallet', role: 'img', 'aria-label': `${num(have)} ${ev.name} points` }, pts), { stroke: 'inkSoft', fill: 'card', width: 1.5, seed: 917 });
    const plus = sk(el('span', { class: 'ptsplus evplus', 'aria-hidden': 'true', text: '+' }), { kind: 'shaded', fill: 'accent', stroke: 'accent' });
    const b = el('button', { type: 'button', class: 'ptschip evwallet evmore', 'aria-label': `${num(have)} ${ev.name} points, buy more` }, pts, plus);
    b.addEventListener('click', () => trade(0));
    return sk(b, { stroke: 'inkSoft', fill: 'card', width: 1.5, seed: 917 });
  };
  /** Today's points of the event, ringed, beside its days while they wait: a tap collects them. */
  const daily = () => {
    const n = events.dailyPoints(ev);
    const b = el('button', { type: 'button', class: 'evdaily', 'aria-label': `Collect ${num(n)} ${ev.name} points` }, markPoints(ev.mark, n, { size: 18, sign: true }));
    b.addEventListener('click', () => {
      const got = events.collectDaily(ev.id);
      if (!got) return;
      stats.track('event_daily', { event: ev.id, points: got });
      pop(b, ev.mark, got);
      fill();
    });
    return sk(b, { kind: 'ring', stroke: 'accent', width: 2, seed: 713 });
  };
  /** The card that buys event points with regular points; [need]: what the thing being tried on still lacks. */
  const trade = need => tradeCard(ev, { need, onDone: fill });
  let ringDrawn = false; // the red ring draws itself in once; redraws show it drawn
  const fillHead = () => {
    const days = daysNode(ev, 'evdays');
    if (ringDrawn) days.classList.add('drawn');
    if (days.classList.contains('ending')) ringDrawn = true;
    head.replaceChildren(...(events.dailyWaits(ev) ? [daily()] : []), days);
  };
  const fillTabs = () => {
    const list = [...(ev.things.length ? [['things', 'Things']] : []), ...(ev.tasks.length ? [['tasks', 'Tasks']] : []), ...(ev.pass ? [['pass', 'Pass']] : [])];
    const ready = events.readyParts(ev);
    tabs.hidden = list.length < 2;
    tabs.replaceChildren(...list.map(([k, word]) => {
      const c = chip(word, tab === k, () => { if (tab === k) return; tab = k; selected = ''; passFirst = true; allLevels = allTasks = false; fill(); }, { size: 18 });
      c.setAttribute('aria-pressed', tab === k ? 'true' : 'false');
      const n = k === 'tasks' ? ready.tasks : k === 'pass' ? ready.pass : 0;
      if (n) { c.setAttribute('aria-label', `${word}, ${n} to collect`); c.append(el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) })); }
      return c;
    }));
  };
  const fillThings = () => {
    const shelf = el('div', { class: 'shelf' });
    // In order of rarity, with a line across where each begins, as on the Shop's shelves (Michael, 2026-12-26).
    const tier = t => RARITIES.indexOf(rarityOf(t.good));
    const list = events.thingsOf(ev).map((t, i) => ({ t, i })).sort((a, b) => tier(a.t) - tier(b.t) || a.i - b.i);
    list.forEach(({ t, i }, n) => {
      const line = tierLine(t.good, n ? list[n - 1].t.good : null, i);
      if (line) shelf.append(line);
      const trying = t.id === selected;
      const b = el('button', { type: 'button', class: 'good' + (trying ? ' trying' : ''), 'aria-pressed': trying ? 'true' : 'false',
        'aria-label': `${t.good.name}, ${kindWord(t.good).toLowerCase()}, ${t.owned ? 'yours' : priceWords(ev, t)}${trying ? ', trying on' : ''}` },
        picture(t.good), el('span', { class: 'gname', text: t.good.name }), el('span', { class: 'gprice' }, t.owned ? 'yours' : priceNode(ev, t)));
      sk(b, { kind: trying ? 'wash' : 'none', seed: 3 + i });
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
    // The one thing here that takes regular points: what there is to spend, as on the Shop's shelves (the chip at the card's
    // top left holds the event's own points: Michael, 2026-12-20).
    if (events.thingsOf(ev).some(x => x.pay === 'points' && !x.owned)) kids.push(text(`You have ${num(store.balance)} points`, { size: 14, color: 'inkSoft', cls: 'center havepts' }));
    foot.replaceChildren(...kids);
  };
  // Tasks and Pass open short: what to do or win next, and one button for the rest (Michael, 2026-12-26).
  const fillTasks = () => {
    const rows = byNeed(events.tasksOf(ev)), n = rows.length;
    const short = rows.filter(r => r.done && !r.got).concat(rows.filter(r => r.open && !r.done).slice(0, NEXT_TASKS));
    foot.replaceChildren();
    const all = allTasks || n <= NEXT_TASKS || !short.length;
    if (all) {
      shelfBox.replaceChildren(el('div', { class: 'col evtasks' }, ...(allTasks ? [el('div', { class: 'center' }, button('Show less', () => { allTasks = false; fill(); }, { size: 17, kind: 'link' }))] : []),
        ...(ev.gifts.length ? [giftBar(ev, fill)] : []), ...rows.map(r => taskRow(ev, r, fill))));
      return;
    }
    const gifts = events.giftsOf(ev, events.progressOf(ev.id)), next = gifts.find(g => !g.got);
    shelfBox.replaceChildren(el('div', { class: 'col evtasks' }, ...(gifts.some(g => g.ready) ? [giftBar(ev, fill)] : []),
      rowScrap([el('div', { class: 'evnext', text: 'Do these next' }), ...short.map(r => taskRow(ev, r, fill))]),
      el('div', { class: 'gap12' }, button(`See all ${n} tasks`, () => { allTasks = true; fill(); }, { size: 20, kind: 'outline' })),
      ...(next && !next.ready ? [text(next.at >= n ? `Finish all ${n} for a gift.` : `Finish ${next.at} tasks for a gift.`, { size: 18, color: 'inkSoft', cls: 'center gap8' })] : [])));
  };
  const fillPass = () => {
    const scroller = col.closest('.card');
    const keep = scroller ? scroller.scrollTop : 0;
    const how = passHow; passHow = '';
    const onTry = g => { selected = g; fill(); };
    const page = allLevels ? passTab(ev, { trying: selected, onTry, redraw: w => { passHow = w || ''; fill(); }, unlocking: how === 'unlock', showLess: () => { allLevels = false; selected = ''; fill(); } })
      : passShort(ev, { trying: selected, onTry, redraw: fill, showAll: () => { allLevels = true; passFirst = true; selected = ''; fill(); } });
    shelfBox.replaceChildren(page);
    foot.replaceChildren();
    // The whole pass opens with its first row to collect in view, a little above the middle (Michael, 2026-12-09).
    if (passFirst && page.focusRow) { passFirst = false; requestAnimationFrame(() => { if (page.isConnected && page.focusRow) page.focusRow.scrollIntoView({ block: 'center' }); }); } else if (scroller) scroller.scrollTop = keep;
  };
  // The event's points at the card's top left, where the Shop and Me cards have the regular points (Michael, 2026-12-20).
  const chipBox = el('div', { class: 'ptsbox' });
  const fillChip = () => chipBox.replaceChildren(wallet());
  function fill() {
    dress();
    fillChip();
    // The scene, or in its place the try-on of the thing picked (kept while it stays picked, so it plays on).
    const g = pickedGood();
    if (tried && (!g || tried.id !== g.id)) { tried.stop(); tried = null; }
    if (g && !tried) tried = { id: g.id, ...tryOn(g) };
    sceneBox.replaceChildren(tried ? tried.node : sceneNode(ev, false, drawIn && !sceneBox.dataset.drawn));
    sceneBox.dataset.drawn = '1';
    fillHead(); fillTabs();
    if (top && top.redraw) top.redraw(); // the Events page's picks: their counts follow what was just collected
    if (tab === 'pass') fillPass(); else if (tab === 'tasks') fillTasks(); else fillThings();
    signal('event-page');
  }
  const d = dialog(col, { onClose: () => { if (tried) tried.stop(); setPreviewPaper(''); setPreviewPencil(null); if (onDone) onDone(); } });
  const card = col.closest('.card');
  if (card) {
    card.classList.add('shopcard', 'eventcard');
    card.append(chipBox); card.classList.add('withpts');
  }
  fill();
  return d;
}
