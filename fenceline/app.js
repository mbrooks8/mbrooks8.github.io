// Fenceline: start-up, the main menu, and moving between screens (menu <-> game, with the Back button).
// The game screen is game.js, play together is play.js, dialogs are dialogs.js, shared helpers are common.js.
// native.js comes first: inside the Android app it restores the player's progress copy before anything reads it.
import * as events from './events.js';
import './compat.js';
import { isApp, setBackHandler, onNative, parseLink } from './native.js';
import { report, crashKeys, breadcrumb } from './crash.js';
import { webScreen } from './firebase-web.js';
import { appReady, timedCard, track } from './stats.js';
import * as unlocks from './unlocks.js';
import { markNew } from './unlock-marks.js';
import { Shape, PuzzleCode, Game, Boards } from './core.js';
import { store, formatTime, SLOTS, today } from './store.js';
import { keepSame, lookOf } from './keep-dom.js';
import { applyTheme, onThemeChange, el, text, button, pick, iconButton, sk, dialog, closeTopDialog, closeAllDialogs, topDialog, onDialogsClosed, redrawBoxes, quickly, dropBoxes, theme } from './ui.js';
import { shapeRow, outlineRow } from './shapes.js';
import { rollBoard, cellsOf } from './random-board.js';
import { cleanCode } from './net.js';
import { isTodaysDaily, isIOS, standalone, cap, factory } from './common.js';
import { settingsDialog, playTogetherDialog, sizePicks } from './dialogs.js';
import { learnDialog, warmLearn } from './learn.js';
import { meDialog, shopDialog, goalsWaiting } from './shop.js';
import { warmShop } from './shop-keep.js';
import { idle } from './warm.js';
import { warmEventPics } from './event-pics.js';
import { freeCount, watchFree } from './shop-free.js';
import { bubble } from './shop-free-ui.js';
import { pointsChip } from './points-chip.js';
import { buyOn } from './purchases.js';
import { homeTickets, dailyTicket, homeEvents } from './home-tickets.js';
import { eventDialog } from './event-ui.js';
import { setPassOpener } from './shop-offer.js';
import { showGame } from './game.js';
import { closeTrickPop, clearTrickPop } from './trick-pop.js';
import { offerApp, tryApp } from './openapp.js';
import { startFriendNotes } from './friends-ui.js';
import './cloud.js';
import './cloud-note.js';
import { startAds } from './ads.js';
import { pause, signal } from './testing.js';
import { startReminders, reminderTapped } from './daily-remind.js';
import { noteVisit } from './visits.js';
import { letterButton } from './noticeboard.js';
import { welcomeBack } from './welcome.js';
import { startRefunds } from './refund-note.js';
import { newsCardOnHome } from './news-card.js';
import { remindOnHome } from './remind-ui.js';
import { hello } from './hello.js';
import { tourOnHome, tourOn, tourDueIfNew, tourNotNeeded } from './home-tour.js';
import { streakNote } from './streak-note.js';
import { startWidget, widgetTapped } from './widget.js';
import { readToken } from './made.js';
import { askPutAway, playedEnough } from './put-away.js';
import { modesDialog, modeNow } from './modes.js';
import { picturePanel, picturesDialog, pieceLeft } from './picture-page.js';
import { rateOnHome, rateOnStart } from './rating.js';
import './swipe.js';

const app = document.getElementById('app');

// ---- screens ----

let screen = null; // { name, dispose }

export function setScreen(name, node, dispose) {
  if (screen && screen.dispose) screen.dispose();
  closeAllDialogs();
  document.body.classList.remove('withbar'); // home puts it back (showMenu): cards then stop above the Shop / Events / Play / Together / Me bar
  app.replaceChildren(node);
  screen = { name, dispose };
  crashKeys({ screen: name }); breadcrumb('screen ' + name); webScreen(name);
  window.scrollTo(0, 0);
}

/**
 * Me on the bar: your numbers, Goals, History and Friends (Michael, 2026-12-19: Goals is one of Me's words). Its little
 * bubble counts the things waiting in Goals (finished tasks and achievements to collect, goals.js).
 */
function meButton(open) {
  const n = goalsWaiting(); // the same number is on Me's Goals word (shop.js); event tasks, gifts and pass levels wait on the event's own page and its ticket (Michael, 2026-12-09)
  const b = iconButton('me', 'Me', open);
  if (n) b.setAttribute('aria-description', `${n} to collect`); // the name stays Me; the count is said after it
  if (n) b.prepend(el('span', { class: 'mecount', 'aria-hidden': 'true', text: n > 9 ? '9+' : String(n) }));
  return b;
}

/** What waits on one event's page: its tasks, gifts and pass levels, and today's points. */
const eventWaiting = ev => events.readyCount(ev) + (events.dailyWaits(ev) ? 1 : 0);

/** Events on the bar: its bubble counts what waits on the open events' pages (tasks, pass levels, today's points). */
function eventsButton(open) {
  const n = events.open().reduce((t, ev) => t + eventWaiting(ev), 0);
  const b = iconButton('flag', 'Events', open, { aria: n ? `Events, ${n} to collect` : 'Events' });
  if (n) b.prepend(bubble(n));
  return b;
}

/** Shop on the home row: its bubble counts today's free points still waiting there (shop-free.js; Michael, 2026-12-11). */
function shopButton(open) {
  const n = freeCount();
  const b = iconButton('bag', 'Shop', open, { aria: n ? `Shop, ${n} to collect` : 'Shop' });
  if (n) b.prepend(bubble(n));
  return b;
}


/** What home's [kids] show: their markup and the look they are drawn in. Left out: the boxes' drawn sizes, and the marks
 *  of something showing for the first time (a ticket sliding in, the daily's tick drawing itself), whose moment is over. */
const homeLook = kids => [theme.night, theme.accent, theme.pal.paper, ...kids.map(lookOf)].join('\n');

export function showMenu() {
  unlocks.homeVisit(); // the New marks of what the path opened stay for a few visits at most (unlock-marks.js)
  const col = el('div', { class: 'menu home' });
  // The bar is pinned to the bottom of the screen (Michael, 2026-12-08): only the part above it scrolls when home is
  // taller than the screen. Since 2026-12-19 (Michael's "W1 + W3") it holds five pages, Shop / Events / Play / Together /
  // Me: Play is home, and the others are the bar's cards made pages above it (.barpage), so a tap on another word swaps
  // the page. Continue and Start drawing sit fixed just above the bar, by the thumb.
  const foot = el('div', { class: 'homefoot', 'data-tour': 'bar' });
  const bar = el('div', { class: 'homebar' }, foot);
  const btns = el('div', { class: 'homebtns' });
  const scroll = el('div', { class: 'scroll' }, col);
  const wrap = el('div', { class: 'homewrap' }, scroll, btns, bar);
  // Under a page of the bar, Play's own rows can't be tapped or read out (they are hidden behind it).
  const under = on => { for (const n of [scroll, btns]) { n.inert = on; if (on) n.setAttribute('aria-hidden', 'true'); else n.removeAttribute('aria-hidden'); } };
  // A tap on the bar swaps cards. The card going away asks for home to be drawn again (its onDone): only the bar is,
  // at once (Goals' count), and the rest of home, hidden under the cards, once the last card is closed. Drawing all of
  // home behind the new card made every swap wait (speed, 2026-12-08).
  // The open card's icon is ringed in the accent colour, like a pick (audit 4 s8), until the last card closes.
  let swapping = false, owed = false, openTab = null;
  // A tap on the open card's own icon puts it away, with anything opened from it, and home is back (Michael, 2026-12-11).
  // A page of the bar: [open] puts its card up, made a page. A swap from one page to another is instant: no fade out,
  // no fade in (ui.js quickly); a page opened from Play still fades in.
  const page = (name, open) => timedCard(name, () => (topDialog() ? quickly : f => f())(() => {
    swapping = true;
    try { closeAllDialogs(); } finally { swapping = false; }
    openTab = name;
    under(true);
    barNow();
    const d = open();
    const top = (d && d.overlay ? d : null) || topDialog();
    if (top && top.overlay) top.overlay.classList.add('barpage');
  }));
  const tab = (name, open) => {
    const show = page(name, open);
    return () => {
      const top = topDialog(); if (top && !top.cancelable) return; // a card that must be answered first stays
      if (top && openTab === name) closeAllDialogs(); else show();
    };
  };
  // The Events page: the event's own page, with the open events' names as picks on top when there is more than one.
  const eventsPage = (id = '', t = 'things') => {
    const list = homeEvents();
    if (!list.length) return null;
    const ev = list.find(e => e.id === id) || list.find(e => e.kind === 'month' && events.isRunning(e)) || list[0];
    // Each event's name wears what waits on its page, counted as on the bar's Events (eventWaiting), so the bubble says
    // which; the event's page redraws them as things are collected (event-ui.js).
    const top = list.length > 1 ? el('div', { class: 'picks around evswitch' }) : null;
    if (top) (top.redraw = () => top.replaceChildren(...list.map(e => {
      const n = eventWaiting(e);
      const b = pick(e.name, e.id === ev.id, () => { if (e.id !== ev.id) page('events', () => eventsPage(e.id))(); });
      if (n) { b.setAttribute('aria-description', `${n} to collect`); b.append(bubble(n)); }
      return b;
    })))();
    return eventDialog(ev.id, build, t, { top });
  };
  const openEvent = (id, t) => page('events', () => eventsPage(id, t))();
  setPassOpener(id => openEvent(id, 'pass')); // the Shop's pass offer opens the Pass page on Events (shop-offer.js)
  const allClosed = () => {
    if (swapping) return;
    const was = openTab; openTab = null;
    under(false);
    if (owed && col.isConnected) build(); else if (was && col.isConnected) barNow();
    if (col.isConnected) warm();
  };
  // In quiet moments on home, what the bar's cards open with is made ahead, so they open at once (warm.js); again each
  // time the last card closes (a card open on top waits: the Shop is built ahead only with nothing on show over home).
  const warm = () => idle(() => { if (col.isConnected && !topDialog()) { warmLearn(); if (unlocks.isOpen('shop')) warmShop(); if (unlocks.isOpen('events')) warmEventPics(); } });
  onDialogsClosed.add(allClosed);
  let showAll = false; // "more" sizes open
  let nextRandom = null; // with a die picked: the board Start drawing opens (rolled each time home is drawn, and warmed up)
  // Picture mode's picture, one for as long as home is up; a tap on it changes only what depends on the pick.
  let panel = null;
  const playPiece = (withFriends = false) => {
    const s = panel.state();
    if (!s) { panel.start(); return; } // it didn't load: once more
    if (s.piece >= 0 && !withFriends) panel.comeOut();
    if (s.piece >= 0) openGame({ mode: 'picture', pic: s.id, piece: s.piece, d: store.lastDifficulty, withFriends });
    else panel.onward().then(more => { if (!more) picturesDialog(id => panel.show(id), s.id); });
  };
  const newPanel = () => picturePanel({ changed: () => { if (col.isConnected && modeNow().id === 'picture') build(); }, invite: unlocks.isOpen('together') ? () => playPiece(true) : null });
  /** The picture is as tall as the room home has left for it, so nothing scrolls. */
  const fitPicture = () => {
    if (!panel || !panel.node.isConnected) return;
    const row = panel.node.lastElementChild.offsetHeight, side = innerWidth > innerHeight && innerHeight <= 500; // (style.css: the picture beside the rest)
    const pad = getComputedStyle(col), rest = [...col.children].filter(n => n !== panel.node && (!side || n.classList.contains('titlerow')))
      .reduce((n, k) => n + k.offsetHeight + parseFloat(getComputedStyle(k).marginTop || 0), 0);
    panel.fit(Math.floor(scroll.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom) - rest - row - (innerHeight <= 600 || side ? 10 : 26)));
  };
  // While a card is open, home is under it: it is drawn again once the last card closes, not behind each card (a
  // try-on in the Shop, a goal collected...); only the bar follows at once, for its counts (speed, 2026-12-13).
  const build = () => {
    if (swapping || topDialog()) { owed = true; if (!swapping) barNow(); return; }
    owed = false; buildNow();
  };
  const ringOpen = (name, b) => {
    if (openTab !== name) return b;
    b.classList.add('open'); b.setAttribute('aria-current', 'page');
    return sk(b, { kind: 'ring', stroke: 'accent' });
  };
  // A new player's path (unlocks.js): Me and Shop come with the 3rd solve, Goals with the 8th; each drops in once (audit 6 u1).
  let opened = new Set();
  const drop = (step, node) => { if (opened.has(step)) node.classList.add('unlocknew'); return node; };
  const barNow = () => {
    const evs = unlocks.isOpen('events') && homeEvents().length > 0;
    const play = iconButton('hash', 'Play', () => { const top = topDialog(); if (top && !top.cancelable) return; closeAllDialogs(); });
    foot.replaceChildren(
      ...(unlocks.isOpen('shop') ? [drop('shop', ringOpen('shop', shopButton(tab('shop', () => shopDialog(build)))))] : []),
      ...(evs ? [drop('events', ringOpen('events', eventsButton(tab('events', () => eventsPage()))))] : []),
      openTab ? play : (() => { play.classList.add('open'); play.setAttribute('aria-current', 'page'); return sk(play, { kind: 'ring', stroke: 'accent' }); })(),
      ...(unlocks.isOpen('together') ? [drop('together', ringOpen('together', tour('together', iconButton('people', 'Together', tab('together', () => playTogetherDialog()), { aria: 'Play together' }))))] : []),
      ...(unlocks.isOpen('shop') ? [drop('shop', ringOpen('me', meButton(tab('me', () => meDialog(build)))))] : []));
    // A bar with no page but Play is left off (audit 7 f9: a new player's first three puzzles): Play is home itself.
    bar.classList.toggle('onlyplay', foot.children.length < 2);
    markNew([foot]);
  };
  watchFree(() => { if (foot.isConnected) barNow(); }); // a coin taken in the Shop: the bag's count follows at once
  let builtDay = '', shownLook = '', shownTheme = '';
  const tour = (key, node) => { node.dataset.tour = key; return node; }; // what home's walkthrough points at (home-tour.js)
  const buildNow = () => {
    builtDay = today();
    opened = unlocks.fresh(step => track('unlock_step', { step, solved: unlocks.solvedCount() })); // (unlocks.js)
    const kids = [];
    // Settings is a small gear beside the name (the home row keeps room for more).
    // Beside it, while there is an event, something to collect or news: a letter that opens the Noticeboard (noticeboard.js).
    // On a new player's path the events come last (unlocks.js).
    // Your points take the name's place where they can be bought, with the + that opens the Buy page (Michael's W3,
    // 2026-12-19); Learn is a book beside the letter and the gear.
    const letter = unlocks.isOpen('events') ? letterButton(build) : null;
    const head = unlocks.isOpen('shop') && buyOn() ? pointsChip(store.balance, page('shop', () => meDialog(build, 'buy'))) : el('h1', { class: 'title', text: 'Fenceline' });
    kids.push(el('div', { class: 'titlerow' }, head,
      el('span', { class: 'titleicons' }, iconButton('book', '', timedCard('learn', () => learnDialog()), { aria: 'Learn', size: 24, cls: 'titlegear' }),
        ...(letter ? [letter] : []),
        iconButton('gear', '', timedCard('settings', () => settingsDialog(build)), { aria: 'Settings', size: 24, cls: 'titlegear' }))));

    // The Daily, the month's event and its pass as three tickets of one shape (home-tickets.js; Michael, 2026-12-19).
    // The Daily comes with the first solve on a new player's path, the events with the 15th (unlocks.js).
    const daily = unlocks.isOpen('daily') ? drop('daily', tour('daily', dailyTicket(() => openGame({ mode: 'daily' }), () => { if (store.dailyStreak > 0) streakNote(); }))) : null;
    const tickets = homeTickets(daily, unlocks.isOpen('events'), openEvent);
    if (tickets) { [...tickets.children].forEach(t => { if (t !== daily) drop('events', t); }); kids.push(tickets); }

    // New puzzle: shape, size, difficulty. No headings; the picks speak for themselves. Every board is open from the
    // first launch (Michael, 2026-12-14; unlocks.js).
    const cur = store.lastShape;
    // Picture mode: the picture itself takes the room of the shape, outline and size picks (its pieces bring their own);
    // the level still counts (picture-page.js; Michael, 2026-12-25).
    const inPicture = modeNow().id === 'picture';
    if (inPicture) { if (!panel) { panel = newPanel(); panel.start(); } else panel.redraw(); }
    // The dice: a different shape / outline each game (Start drawing and Next puzzle), about the picked size.
    const shapes = shapeRow(cur, store.randomTiling, sh => { store.lastShape = Shape.with(sh, store.lastShape.outline); store.randomTiling = false; build(); },
      () => { store.randomTiling = !store.randomTiling; build(); });
    shapes.dataset.tour = 'shapes'; // what home's walkthrough points at (home-tour.js)
    kids.push(shapes);
    // A new outline keeps the board about as big as it was (audit 7 f15: a 3x3 with a heart picked jumped to 10x10):
    // the nearest of the outline's sizes, unless the player has picked a size for that board before.
    const toOutline = o => {
      const was = store.lastShape, [w, h] = store.lastSize.split('x').map(Number), cells = cellsOf(was, w, h);
      store.lastShape = Shape.with(was.tiling, o);
      if (store.lastSizeKept) return;
      const near = Boards.sizes(store.lastShape).map(s => { const [a, b] = s.split('x').map(Number); return [Math.abs(cellsOf(store.lastShape, a, b) - cells), s]; }).sort((x, y) => x[0] - y[0])[0];
      if (near) store.lastSize = near[1];
    };
    kids.push(tour('outlines', outlineRow(cur.outline, o => { toOutline(o); store.randomOutline = false; build(); },
      store.randomOutline, () => { store.randomOutline = !store.randomOutline; build(); })));
    kids.push(...sizePicks(Boards.sizes(store.lastShape), store.lastSize, s => { store.lastSize = s; build(); },
      () => showAll, v => { showAll = v; build(); }).map(n => tour('sizes', n)));
    kids.push(el('div', { class: 'picks around gap16', 'data-tour': 'levels' }, ...['EASY', 'MEDIUM', 'HARD'].map(d =>
      pick(cap(d), store.lastDifficulty === d, () => { store.lastDifficulty = d; build(); }))));
    if (inPicture) kids.splice(0, kids.length, ...kids.filter(n => !['shapes', 'outlines', 'sizes'].includes(n.dataset.tour)));
    if (inPicture) kids.splice(kids.length - 1, 0, panel.node);
    col.classList.toggle('inpicture', inPicture);
    // A new board in home's shape and size (dice too), in the mode picked on the Modes card (a puzzle, or a doodle).
    const startNew = () => {
      const [w, h] = store.lastSize.split('x').map(Number);
      const b = nextRandom || { shape: store.lastShape, w, h };
      if (nextRandom) lastRolled = nextRandom.shape;
      openGame({ mode: modeNow().game, w: b.w, h: b.h, d: store.lastDifficulty, shape: b.shape });
    };
    const keepSaved = () => openGame({ mode: 'continue', slot: 'free' });
    // Continue, the main button while a game is saved (Michael, 2026-12-04: as a quiet line under the daily, people didn't
    // see it): the newest of the saved games (the daily, a free puzzle, a lesson), with what it is and its time in small
    // words. Start drawing then sits right under it as the quieter, outlined button. Nothing saved: Start drawing is the main one.
    const buttons = [];
    // In Picture mode the piece played last is already picked on the picture, so its button is the one that goes on with it.
    const saved = newestSave(), last = inPicture && saved && saved.mode === 'picture' ? null : saved;
    if (last) {
      const p = last.game.puzzle;
      const label = last.mode === 'daily' && isTodaysDaily(p) ? 'daily' : last.mode === 'tutorial' ? 'lesson' : last.mode === 'picture' ? 'picture'
        : `${Boards.label(p.shape, p.width, p.height)}${last.mode === 'doodle' ? ' doodle' : ''}`;
      const cont = button('Continue', () => openGame({ mode: 'continue', slot: last.slot }),
        { size: 23, kind: 'primary', cls: 'continue', aria: `Continue ${label}` });
      cont.querySelector('.lbl').append(el('span', { class: 'what', text: `${label} · ${formatTime(last.game.elapsedMs)}` }));
      buttons.push(el('div', {}, cont));
    }
    // The mode button sits left of Start drawing (Michael, 2026-12-20: Doodle off the level row, "we will eventually have
    // more different single player modes"; 2026-12-24: "start should be in the right"): it shows the mode in use and opens
    // the Modes card (modes.js); Start drawing names the mode ("Start doodle").
    const mode = modeNow();
    const modeBtn = button(mode.name, () => modesDialog(build), { size: 21, kind: 'outline', cls: 'modesbtn', aria: `Mode: ${mode.name}` });
    modeBtn.querySelector('.lbl').prepend(el('span', { class: 'modepic', 'aria-hidden': 'true' }, mode.pic(22)));
    const at = inPicture ? panel.state() : null;
    // A half drawn piece keeps its own level and a finished picture needs none: the level row leaves its place empty.
    if (at && (at.done || at.started)) kids.find(n => n.dataset.tour === 'levels').style.visibility = 'hidden';
    const startWord = !at ? mode.start : at.done ? 'Next picture' : at.started ? 'Continue piece' : mode.start;
    buttons.push(el('div', { class: 'startrow' }, modeBtn,
      el('div', { 'data-tour': 'start' }, button(startWord, () => (modeNow().id === 'picture' ? playPiece() : askPutAway(startNew, keepSaved) || startNew()),
        { size: 23, kind: last ? 'outline' : 'primary' }))));
    if (isIOS && !standalone) {
      kids.push(el('p', { class: 'tip' }, 'Tip: tap Share, then “Add to Home Screen” to keep Fenceline on your phone.'));
    }
    col.classList.toggle('hastickets', !!tickets);
    wrap.classList.toggle('hastickets', !!tickets);
    barNow();
    col.classList.toggle('resume', !!last); // three big buttons: a very short screen makes them a little lower (style.css)
    // A build that would put the very same home on the page (a card closed and nothing it shows changed) leaves the page
    // as it is: no new boxes to draw, nothing laid out again (speed, 2026-12-13).
    markNew(kids); // what the path opened wears a New mark until it is tapped (unlock-marks.js)
    const look = homeLook([...kids, ...buttons]);
    // A new pick (shape, outline, size, level...) changes only what differs (keep-dom.js): the other rows, boxes and
    // doodles stay on the page as they are drawn, so a tap does not redraw the whole screen (Michael, 2026-12-15).
    // A new day or night look, or paper, draws everything anew.
    const lookNow = [theme.night, theme.accent, theme.pal.paper].join('\n');
    if (look === shownLook && col.firstChild) { dropBoxes(kids); dropBoxes(buttons); }
    else if (col.firstChild && lookNow === shownTheme) { keepSame(col, kids); keepSame(btns, buttons); }
    else { col.replaceChildren(...kids); btns.replaceChildren(...buttons); }
    shownLook = look; shownTheme = lookNow;
    fitPicture();
    // Warm up a puzzle for the selected settings so Start is instant.
    const [w, h] = store.lastSize.split('x').map(Number);
    const level = store.lastDifficulty;
    nextRandom = soloBoard(null, level);
    if (nextRandom) factory.prefetch(nextRandom.w, nextRandom.h, level, nextRandom.shape);
    else factory.prefetch(w, h, level, store.lastShape);
  };
  const onTheme = () => build();
  onThemeChange.add(onTheme);
  const barSize = new ResizeObserver(() => document.body.style.setProperty('--barh', bar.offsetHeight + 'px'));
  barSize.observe(bar);
  const roomSize = new ResizeObserver(fitPicture);
  roomSize.observe(scroll);
  // A new day while home is open (Android keeps it open for days, audit 6 b1): the daily row, the Shop's bag and the
  // tickets' days are drawn again, when the game comes back to the front and at the turn of the day while it is in view.
  const newDay = () => { if (document.visibilityState === 'visible' && col.isConnected && today() !== builtDay) build(); };
  document.addEventListener('visibilitychange', newDay);
  const dayTick = setInterval(newDay, 30000);
  setScreen('menu', wrap, () => { onThemeChange.delete(onTheme); onDialogsClosed.delete(allClosed); barSize.disconnect(); roomSize.disconnect(); document.removeEventListener('visibilitychange', newDay); clearInterval(dayTick); });
  document.body.classList.add('withbar');
  // Drawn once setScreen has closed any card that was up (a first-launch card when Play Games brought progress back):
  // drawn before, it waited for a card to close and home stayed blank under the bar (Michael, 2026-12-14, SAV-15).
  if (pieceLeft()) store.mode = 'picture'; // a piece of a picture was just left: its picture is on home
  build();
  requestAnimationFrame(() => appReady()); // the app's start trace ends once the menu is drawn
  warm();
  // Back from the first daily (Android app): the one-time daily reminder ask, on its own small card (remind-ui.js).
  // A new player's first look at home: the walkthrough of its picks (home-tour.js), once the rows have dropped in. It
  // comes first: the reminder and rating asks and the news pages wait for another visit home.
  const onHome = () => !!(screen && screen.name === 'menu' && app.contains(col));
  if (store.tourDue) setTimeout(() => { if (!topDialog()) tourOnHome(wrap, onHome); }, pause(700));
  requestAnimationFrame(() => { if (!store.tourDue && !tourOn() && onHome()) { remindOnHome(); rateOnHome(); } }); // and the rating ask (rating.js)
  // News the player has not had yet (an event started or ends soon...): big picture pages, once a line (news-card.js).
  requestAnimationFrame(() => requestAnimationFrame(() => { if (!store.tourDue && !tourOn() && onHome() && unlocks.isOpen('events')) newsCardOnHome(build, () => !!(screen && screen.name === 'menu' && app.contains(col))); }));
}

/** With a die picked on home: the next solo board ({ shape, w, h }, never [prev] again), about the picked size. Else null. */
export function soloBoard(prev, diff = store.lastDifficulty) {
  if (!store.randomTiling && !store.randomOutline) return null;
  const base = store.lastShape, [w, h] = store.lastSize.split('x').map(Number);
  return rollBoard({ base, tiling: store.randomTiling, outline: store.randomOutline, cells: cellsOf(base, w, h), diff, prev: prev || lastRolled });
}
let lastRolled = null; // the last random solo board, so Start drawing doesn't repeat it either
/**
 * The solo board that comes after puzzle [p] (⋯ New puzzle, the win card's Next puzzle): { w, h, d, shape, rolled }.
 * With a die picked on home a different board each time (rolled), else one like [p]; no [p] (after the daily): home's picks.
 */
export function nextSoloBoard(p) {
  const b = soloBoard(p ? p.shape : null, p ? p.difficulty || 'EASY' : store.lastDifficulty), [w, h] = p ? [p.width, p.height] : store.lastSize.split('x').map(Number);
  return { w: b ? b.w : w, h: b ? b.h : h, d: p ? p.difficulty || 'EASY' : store.lastDifficulty, shape: b ? b.shape : p ? p.shape : store.lastShape, rolled: !!b };
}

// ---- game screen ----

let inGameHistory = false;

/** The newest unfinished saved game, {slot, mode, game}, or null. A daily already done today doesn't count. */
export function newestSave() {
  let best = null;
  for (const slot of SLOTS) {
    const s = store.slot(slot);
    if (!s) continue;
    let g = null;
    try { g = Game.load(s.game); } catch (e) { g = null; }
    if (!g || g.isSolved() || !playedEnough(g)) continue; // under 5 s of play: no Continue
    if (slot === 'daily' && isTodaysDaily(g.puzzle) && store.dailyDoneToday) continue;
    if (!best || s.at > best.at) best = { slot, mode: s.mode, game: g, at: s.at };
  }
  return best;
}

export function openGame(opts) {
  if (!inGameHistory) {
    try { history.pushState({ fl: 'game' }, ''); inGameHistory = true; } catch (e) { /* ignore */ }
  }
  try { showGame(opts); } catch (e) { cantOpen(e); }
}

/**
 * The game screen failed to open: say so on the menu instead of quietly showing it again
 * (a Host tap used to land straight back on the menu with no word why). On the web a small line helps find the cause.
 */
function cantOpen(e) {
  console.error('game screen', e);
  report('game.open', e);
  const say = () => {
    let d;
    d = dialog(el('div', { class: 'col' },
      text("That didn't open", { size: 22, bold: true }),
      text('Something went wrong. Try again in a moment.', { size: 16, color: 'inkSoft' }),
      // The app sends it to Crashlytics; only the website shows the small line, to help find the cause.
      ...(isApp ? [] : [text(String((e && (e.stack || e.message)) || e).split('\n').slice(0, 2).join(' '), { size: 12, color: 'inkSoft', cls: 'errline' })]),
      el('div', { class: 'gap14' }, button('OK', () => d.close(), { size: 17 }))));
  };
  if (screen && screen.name === 'game') { leaveGame(); setTimeout(say, 250); } else say();
}

export function leaveGame() {
  closeAllDialogs();
  clearTrickPop(); // or the step back below would only close it
  if (inGameHistory) { history.back(); return; } // popstate shows the menu
  showMenu();
}

window.addEventListener('popstate', () => {
  if (closeTopDialog() || closeTrickPop()) {
    // Back closed a dialog: stay on this screen.
    if (screen && screen.name === 'game') { try { history.pushState({ fl: 'game' }, ''); } catch (e) { /* ignore */ } }
    return;
  }
  inGameHistory = false;
  if (screen && screen.name === 'game') showMenu();
});

// ---- start up ----

let restoredAtStart = false; // Play Games brought progress back since the app started (cloud.js)

function boot() {
  applyTheme();
  try { events.sweep(); } catch (e) { /* an event never stops a start */ } // events that closed while away give what they still held
  // iOS: stop page-level pinch zoom; the board has its own.
  document.addEventListener('gesturestart', e => e.preventDefault());
  const params = new URLSearchParams(location.search);
  const hasLink = params.has('p') || params.has('code') || params.has('join') || params.has('daily') || params.has('m');
  const startUrl = location.href;
  if (hasLink) {
    // Keep the address clean, so a reload or a home-screen launch opens the menu.
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* ignore */ }
    // Android: the link did not open the app by itself, so try it once and offer it (daily links too, Michael 2026-12-04).
    offerApp(startUrl); tryApp(startUrl);
  } else if (!location.search && !location.hash) tryApp(startUrl); // the plain address: one quiet try, no strip over the menu
  // A first launch: home's picks start on the smallest square, 3x3 Easy (Michael, 2026-12-14; HOM-38).
  if (!store.seenIntro) { store.lastShape = Shape.SQUARE; store.lastSize = '3x3'; store.lastDifficulty = 'EASY'; }
  unlocks.startLadderIfNew(); // a first launch with nothing solved: the unlock path (unlocks.js), before a link or the lessons
  tourDueIfNew(unlocks.solvedCount()); // and home's walkthrough on their first look at home (home-tour.js)
  showMenu();
  // Website with ads on: Google's ad script loads a few seconds after the menu is up, never before it.
  setTimeout(() => { startAds(); signal('ads-started'); }, pause(3000));
  if (!(hasLink && openLinkUrl(startUrl)) && !store.seenIntro) {
    store.seenIntro = true;
    // Progress brought back by Play Games while these cards are up (a reinstall): no lessons, home is shown (SAV-15).
    hello(() => { if (!restoredAtStart) openGame({ mode: 'tutorial', step: 0 }); }); // first what they go by, and notifications in the app (hello.js)
  }
  const away = noteVisit(); // stats: a visit, a return after days away, a streak found lost (visits.js)
  if (screen && screen.name === 'menu') welcomeBack(away); // a week or more away: a small note with a few points (welcome.js)
  rateOnStart(); // the rating ask that waited for the next start (rating.js)
  startReminders(); // the daily reminder, if the player turned it on (Android app; daily-remind.js)
  startWidget(); // the home screen widget's flame and tick (Android app; widget.js)
  startRefunds(() => !!screen && screen.name === 'menu' && !topDialog()); // refunded packs and passes taken back, with a note on home (refund-note.js)
  setTimeout(() => startFriendNotes(), pause(2000)); // friends (friends-ui.js): only goes online after games together
  // Progress came back from Play Games (cloud.js): show it, unless a game is being played.
  window.addEventListener('fenceline-restored', () => { restoredAtStart = true; tourNotNeeded(); applyTheme(); if (screen && screen.name === 'menu') showMenu(); });
  if (isApp) {
    // Android app: links tapped while it's open, and the back button.
    onNative('open-url', e => { if (e && e.url) openLinkUrl(e.url); });
    setBackHandler(() => {
      const d = topDialog();
      if (d && d.cancelable) { d.close(); return true; }
      if (!d && closeTrickPop()) return true; // a found trick's page
      if (screen && screen.name === 'game') { leaveGame(); return true; } // also leaves a lobby or a finished game
      if (d) { closeAllDialogs(); return true; }
      return false;
    });
  } else if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // The app has its files on the phone already; the website keeps a copy for offline play.
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

/** Opens a shared puzzle or a room invite. Returns false when the link holds neither. */
function openLinkUrl(url) {
  const l = parseLink(url);
  if (!l) return false;
  const code = l.code ? PuzzleCode.find(String(l.code).replace(/\s+/g, '')) : null;
  const joinCode = l.join ? cleanCode(l.join) : '';
  if (code) {
    store.seenIntro = true; // a friend's puzzle comes first; the lessons stay under Learn
    closeAllDialogs();
    document.title = 'Fenceline puzzle ' + code;
    openGame({ mode: 'code', code: code.toString() });
    setTimeout(() => { document.title = 'Fenceline'; }, 4000);
    return true;
  }
  const mine = l.made ? readToken(l.made) : null;
  if (mine) {
    // A puzzle a friend made (made.js): the whole puzzle is in the link.
    store.seenIntro = true;
    const show = () => { closeAllDialogs(); openGame({ mode: 'made', made: mine }); };
    if (screen && screen.name === 'game') { leaveGame(); setTimeout(show, 250); } else show();
    return true;
  }
  if (l.daily) {
    // A fenceline://daily link: today's daily, unless it's solved already or a game is open (that game stays).
    store.seenIntro = true;
    if (l.daily === 'reminder') reminderTapped(); // the daily reminder was answered (daily-remind.js)
    if (l.daily === 'widget') widgetTapped(); // the home screen widget was tapped (widget.js)
    if (screen && screen.name === 'game') return true;
    closeAllDialogs();
    if (!store.dailyDoneToday) openGame({ mode: 'daily' });
    return true;
  }
  if (joinCode) {
    store.seenIntro = true;
    // Straight into the room (audit 3): a "Joining Hana’s room…" card with Cancel, no Join card first.
    const show = () => { closeAllDialogs(); openGame({ mode: 'mp', role: 'join', code: joinCode, byLink: true, hostName: l.by || '', pass: l.k || '' }); };
    // Leaving a game goes back through history, which lands a moment later.
    if (screen && screen.name === 'game') { leaveGame(); setTimeout(show, 250); } else show();
    return true;
  }
  // A puzzle or room link that's been cut short or mangled: say so instead of quietly showing the menu.
  store.seenIntro = true;
  closeAllDialogs();
  let d;
  d = dialog(el('div', { class: 'col' },
    text("That link didn't work", { size: 22, bold: true }),
    text(l.join != null ? 'Room codes have 4 letters. Ask your friend for the code, then tap Code.'
      : l.made != null ? 'The puzzle in it looks cut off. Ask your friend to send it again.'
      : 'The puzzle code in it looks cut off. Ask your friend for the code, then tap Code.', { size: 16, color: 'inkSoft' }),
    el('div', { class: 'gap14' }, button('OK', () => d.close(), { size: 17 }))));
  return true;
}

// Test hook (used by the automated checks only). Set before boot: a link can open a game (and a room) during boot,
// and those add their board and link to it.
window.__fenceline = { factory, store, closeAllDialogs }; // closeAllDialogs: the phone smoke test (SmokeTest.kt) can't import() from evaluateJavascript

// The menu shows at once, without waiting for the handwriting font (it used to wait up to 0.6 s).
// The menu's words switch to it by themselves when it arrives; the pencil boxes and the board are redrawn.
boot();
if (document.fonts && document.fonts.load) document.fonts.load('20px "Coming Soon"').then(() => redrawBoxes(), () => {});

