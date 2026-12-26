// Two cards built the same way, each one row of ringed words on top (Michael, 2026-12-01: Goals and Shop take the two
// free home slots, so less sits inside Me):
// - Me (the Me icon): Me · History · Friends. Me: a name tag (your name, solved, streak, points to spend), the other
//   numbers on taped scraps (me-stats.js) and Leaderboards. History (history.js). Friends (friends-ui.js, the same page as Play together's).
// - Shop (the Shop icon): Pencils · Paper · Wins · Pings, each its own shelf, with the saved looks on top (shop-looks.js). Wins holds the win's Trace, Fill and Show
//   behind small words under the try-on (shop-win.js); the web has no Wins (only free goods there, and the win has one).
// The shelves are the store and the wardrobe in one: spend points on paper, ping feelings and pencils, and tap one you
// own to use it. Solo and co-op use your pencil; co-op uses the host's paper; versus your own.
// The tasks and achievements are Me's Goals word (goals-ui.js goalsSection; Michael, 2026-12-19).
// In the Play Store app only, the points with a + at the top left of both cards, beside the × (points-chip.js; Michael,
// 2026-12-08: "front and center"), open the Buy page (points packs and Remove ads through Google Play, purchases.js);
// it has no word of its own in the row (a fifth won't fit a small phone with large text).
// Everywhere else (web, iPhone, testers) it doesn't show.
import { el, text, button, chip, sk, dialog, theme, applyTheme, onThemeChange, setPreviewPaper, myLook, nameField } from './ui.js';
import { defaultName } from './common.js';
import { icon } from './icons.js';
import { historyRows } from './history.js';
import { looksRow } from './shop-looks.js';
import { leaderboardsOn, showLeaderboards, signInToGames, watchGamesAuth } from './leaderboards.js';
import { store, shopOn } from './store.js';
import * as stats from './stats.js';
import { pencilSample, stickerSample, fenceStage, paperSample, shelfPencil } from './shop-samples.js';
import { BACKGROUNDS, PING_PACKS, PENCIL_GOODS, canBuy, goodById, shelfRank, ownedPencils, ownsPencil, pencilGood, family, pencilColours, backgroundById } from './cosmetics.js';
import { pencilBase, isPlain, canShade, colourRoot, colourName } from './pencils.js';
import { shadeRow } from './shop-shades.js';
import { kinRoot, kinOf, kinGood, kinFromGood, kinHas, kinShown, kinTotal, kinName, kinItem } from './kin.js';
import { WIN_SLOTS } from './wins.js';
import { STICKERS, stickerNode } from './stickers.js';
import { canRoll, favChoices, LOOK_WORDS } from './any-look.js';
import { winSample, winStage } from './shop-win.js';
import { MOTIFS } from './stationery.js';
import { pingMark, pingHolder } from './ping-art.js';
import { REMOVE_ADS, buyOn, canRemoveAds, prices, packFor, buy as buyFromPlay, restore, restoreNote, onPurchase } from './purchases.js';
import { buyPage } from './buy-page.js';
import { pointsChip } from './points-chip.js';
import { shortCard } from './points-short.js';
import { freeRow, bubble } from './shop-free-ui.js';
import { tune } from './config.js';
import { isOpen } from './unlocks.js';
import { paperFxOnCard } from './paperfx.js';
import { play } from './sound.js';
import { puzzlesView } from './made-ui.js';
import { myStats } from './me-stats.js';
import { monthCard } from './month-card.js';
import { goalsSection } from './goals-ui.js';
import { passOffer } from './shop-offer.js';
import { lazyPics } from './lazy-pic.js';
import { keepShop, takeShop, shopStamp } from './shop-keep.js';
import { shelfPages } from './shop-pages.js';
import { tierLine, tierRank } from './rarity-mark.js';
import { daysWords } from './streak.js';
import { streakNote } from './streak-note.js';
import * as goals from './goals.js';

export { pencilSample, fenceStage, paperSample }; // (where other cards still take them from)

const num = n => n.toLocaleString('en-US');
/** How many of a shelf's first pictures are drawn at once (the rest when they come near the screen, lazy-pic.js): a
 *  phone shows at most 14 tiles of a shelf. A ping set's seven drawings are many more pictures, and five sets fill a screen. */
export const FIRST = 16, FIRST_PINGS = 5;

/** Which card a tab lives on, and each card's words. */
// Goals is one of Me's words (Michael, 2026-12-19, "W1 + W3": the bar has no Goals of its own any more).
/** What waits in Goals for a tap: the number on the bar's Me and on Me's Goals word (none before Goals opens). */
export const goalsWaiting = () => (isOpen('goals') ? goals.readyCount() : 0);
const ME_TABS = [['me', 'Me'], ['goals', 'Goals'], ['history', 'History'], ['puzzles', 'Puzzles']];
const shopTabs = () => [['pencils', 'Pencils'], ['paper', 'Paper'], ...(shopOn() ? [['wins', 'Wins']] : []), ['pings', 'Pings']];
/** The Wins tab's shelves: the win's three parts, then the sticker for your win card and friend card (stickers.js). */
const WIN_SHELVES = [...WIN_SLOTS, ['sticker', 'Sticker', STICKERS]];
const SHOP_TABS = ['pencils', 'paper', 'wins', 'pings', ...WIN_SHELVES.map(w => w[0])];

/** The Shop card, on [tab] (default Pencils). */
export const shopDialog = (onDone, tab = 'pencils') => meDialog(onDone, SHOP_TABS.includes(tab) ? tab : 'pencils');

/**
 * [tab]: 'me' (default), 'goals', 'history', 'puzzles' or 'buy' (Play Store app only) open the Me card; 'pencils', 'paper',
 * 'wins' or 'pings' the Shop card, and 'trace', 'fill' or 'show' Wins on that shelf (store only: the web has just the
 * free ones, so no Wins tab).
 * Shelves hold still pictures. Tapping something you don't own tries it on: paper covers the whole screen (this card
 * too), a pencil draws the little fence at the top (moving, if it is a moving line), a ping set shows its feelings
 * there. What you use is ringed; what you are trying on is shaded. Trying on never changes what you use: closing,
 * another tab or another pick puts yours back. Buying something starts using it. A pick only changes the marks.
 */
export function meDialog(onDone, tab = 'me', { early = false, pack = '' } = {}) {
  let d, selected = '', busy = false, note = '', restored = false;
  const refreshTheme = () => { applyTheme(); onThemeChange.forEach(f => f()); };
  const canBuyPoints = buyOn();
  if (tab === 'buy' && !canBuyPoints) tab = 'me';
  // The Wins tab holds three shelves, one on show: the win's Trace, Fill and Show (wins.js).
  let sub = WIN_SLOTS[0][0];
  if (WIN_SHELVES.some(w => w[0] === tab)) { sub = tab; tab = 'wins'; }
  if (tab === 'wins' && !shopOn()) tab = 'pencils';
  const cardKind = SHOP_TABS.includes(tab) ? 'shop' : 'me'; // which card
  // The Shop kept from its last opening (or built ahead on home), when nothing it shows has changed: back on the page at once.
  const keptCard = cardKind === 'shop' && !early ? takeShop() : null;
  if (keptCard) return keptCard.show(onDone, tab, sub);
  let fv = null; // the Puzzles page while it is on show
  const tabsRow = el('div', { class: 'tabsrow' });
  const stageBox = el('div', { class: 'stagebox' });
  const shadeBox = el('div', { class: 'shadebox', hidden: true }); // Pencils: the dots of the pencil on show (shop-shades.js)
  let trialPencil = null; // the pencil number being tried on (a pattern, or one of its shades)
  const subRow = el('div', { class: 'subtabs', hidden: true });
  const shelfBox = el('div', { class: 'shelfbox' });
  const foot = el('div', { class: 'col shopfoot' });
  // The Shop's free points, above its words on every shelf (shop-free.js: today's, then more for a video); not on the Buy page.
  const trackRow = cardKind === 'shop' ? freeRow(() => update()) : null;
  const col = el('div', { class: 'col shopcol' }, ...(trackRow ? [trackRow] : []), tabsRow, stageBox, shadeBox, subRow, shelfBox, foot);
  let items = []; // { id, g, name, inUse(), node, price, trial } for the shelves on show
  let stage = null, glyphs = null, winBoard = null;
  // The shelf's pictures are drawn only near the screen (lazy-pic.js): with everything owned a shelf has over 200.
  const loose = lazyPics(() => shelfBox); // for the pages that are built each time (Buy)
  let pics = loose, made = 0, drawnAs = '';
  let looks = null; // the saved looks row on top of a Shop shelf (shop-looks.js)
  // A Shop shelf is built once while the card is open and kept (shop-pages.js), so going back to it, by a tap or a swipe,
  // only puts it on the page again; the other shelves are built ahead in quiet moments (Michael, 2026-12-11).
  const pages = shelfPages();
  const pic = (make, w, h, opts = {}) => pics.pic(make, w, h, made++ < (opts.first || FIRST), opts);
  /** What the shelf's pictures were drawn in: day or night, and on Wins the pencil's colour too. */
  const lookKey = () => (theme.night ? 'n' : 'd') + (tab === 'wins' ? theme.accent : '');

  /** One thing on a shelf: its picture, its name, and what it costs (or "yours"). Marks are set by update(). */
  const good = (id, picture, name, { inUse = () => false, onUse = null, trial = null, seed = 1, showName = true, die = false, fav = null, members = null, total = 0, kin = null } = {}) => {
    const g = goodById(id);
    const price = el('span', { class: 'gprice' });
    const b = el('button', { type: 'button', class: 'good' + (die ? ' anygood' : '') }, picture, ...(showName ? [el('span', { class: 'gname', text: name })] : []), price);
    sk(b, { kind: 'none', seed });
    // The heart on one of yours (update() shows it where the shelf has a die): a favourite, which narrows the die to your favourites.
    const heart = fav ? el('button', { type: 'button', class: 'favheart', hidden: true }, icon('heart', 18)) : null;
    // (A pencil tile's heart is for every colour of it you own: off when any is hearted, else all of them on.)
    if (heart) heart.addEventListener('click', e => { e.stopPropagation(); const on = !fav.values().some(v => store.isFav(fav.kind, v)); store.setFavs(fav.kind, fav.values(), on); stats.track('setting_changed', { setting: 'fav_' + fav.kind, on }); update(); });
    items.push({ id, g, name, inUse, node: b, price, trial, die, fav, heart, members, total, kin });
    b.addEventListener('click', () => {
      note = '';
      const owned = kin ? kin.mine().length > 0 : !g || store.owned.includes(id); // a tile of look-alikes is yours when any of them is
      if (die) { selected = ''; const kind = dieKind(); stats.track('setting_changed', { setting: 'any_' + kind, on: !inUse() }); store.setAnyLook(kind, !inUse()); }
      else if (owned) { selected = ''; if (onUse && !inUse()) onUse(); } else {
        selected = id === selected && (!trial || trial.pencil == null || trial.pencil === trialPencil) ? '' : id;
        if (selected && g) stats.track('item_previewed', { ...stats.goodParams(g), can_buy: store.balance >= g.price });
      }
      trialPencil = selected && trial && trial.pencil != null ? trial.pencil : null;
      update();
    });
    return heart ? el('span', { class: 'goodbox' }, b, heart) : b;
  };

  /**
   * A shelf's order (Michael, 2026-12-02): yours first (free ones, then cheapest kind first, cosmetics.js shelfRank, whatever is
   * owned or worn: Michael, 2026-12-07; an achievement's gift among them once you have it;
   * a gift you haven't got yet is not on the shelf at all), then the rest by tier, cheapest first. A dashed line with that
   * tier's gems runs across where each tier begins (Michael, 2026-12-26; tierLine), and the things to buy start on a new row. [list]: [good id or '', () => its button]. Worked out when the shelf is opened,
   * so nothing jumps when you buy.
   */
  const arrange = list => {
    const rank = id => { const g = goodById(id); return !g || store.owned.includes(id) ? [0, shelfRank(g)] : g.earned ? [2, 0] : [1, tierRank(g) * 1e6 + g.price]; };
    const sorted = list.map(([id, make], k) => ({ make, r: rank(id), k, g: goodById(id) })).filter(x => x.r[0] !== 2).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.k - b.k);
    return sorted.flatMap((x, n) => {
      const line = x.r[0] ? tierLine(x.g, n && sorted[n - 1].r[0] ? sorted[n - 1].g : null, n) : null; // (yours have none)
      const gap = !line && n && x.r[0] && !sorted[n - 1].r[0] ? el('span', { class: 'shelfgap', 'aria-hidden': 'true' }) : null;
      return [...(line ? [line] : gap ? [gap] : []), x.make()];
    });
  };
  const usePencil = i => () => { store.pencil = i; refreshTheme(); };
  /**
   * The die at the start of a shelf (any-look.js; Michael, 2026-12-04): "Any pencil" puts another one of yours on with
   * each new board. Only with two or more to pick from. Ringed while it is on; tapping it again, or picking one
   * yourself, turns it off (what you wear then stays). [kind]: 'pencil' | 'paper' | 'trace' | 'fill' | 'show' | 'sticker' | 'pings'.
   */
  const dieKind = () => (tab === 'wins' ? sub : tab === 'pencils' ? 'pencil' : tab);
  const any = kind => store.anyLook.includes(kind);
  const die = (kind, showName = true) => (!canRoll(kind, store.owned) ? [] : [['', () => good('', el('span', { class: 'anydie', 'aria-hidden': 'true' }, icon('dice', 26)), 'Any ' + LOOK_WORDS[kind],
    { inUse: () => any(kind), die: true, showName, seed: 900 + kind.length })]]);
  /** One of yours on a shelf of [kind]: in use only while the die is off, and picking it turns the die off. */
  const worn = (kind, value, inUse, onUse) => ({ fav: { kind, values: () => [value] }, inUse: () => !any(kind) && inUse(), onUse: () => { store.setAnyLook(kind, false); onUse(); } });
  /**
   * Paper, the win's three parts and stickers: how each kind is pictured, worn and tried on. Look-alikes share a tile
   * (kin.js; Michael, 2026-12-10): plain papers, a month's paper with its pass colours ("Library in green", Michael,
   * 2026-12-07), the glows, twin stickers. The tile has the set's name, is yours when any of them is, shows the one in
   * use (or the first of yours), and its dots under the try-on hold yours and the ones points can buy.
   */
  const KIN = {
    paper: { list: () => BACKGROUNDS.filter(b => shopOn() || !b.price), sample: id => paperSample(backgroundById(id)), worn: () => store.background, wear: id => { store.background = id; refreshTheme(); }, trial: id => ({ paper: id }), seed: 300 },
    sticker: { list: () => STICKERS, sample: id => stickerSample(id), worn: () => store.sticker, wear: id => { store.sticker = id; }, trial: id => ({ sticker: id }), seed: 760 },
  };
  const kinCfg = kind => KIN[kind] || { list: () => WIN_SLOTS.find(w => w[0] === kind)[2], sample: id => winSample(kind, id), worn: () => store.win[kind], wear: id => store.setWin(kind, id), trial: id => ({ win: { [kind]: id } }), seed: 700 };
  const kinTiles = kind => {
    const o = kinCfg(kind);
    return o.list().filter(x => kinRoot(kind, x.id) === x.id).map((x, k) => {
      const set = shopOn() ? kinOf(kind, x.id) : [x.id]; // (the web has only the free ones, each alone)
      const mine = () => set.filter(m => kinHas(kind, m, store.owned)), shown = () => (set.length > 1 ? kinShown(kind, x.id, store.owned) : set);
      const one = () => { const w = o.worn(); return mine().includes(w) ? w : mine()[0] || shown()[0] || x.id; };
      const first = one(), id = kinGood(kind, first);
      return [id, () => good(id, pic(() => o.sample(first), 44, 30), set.length > 1 ? kinName(kind, x.id) : x.name, { fav: { kind, values: mine },
        inUse: () => !any(kind) && set.includes(o.worn()), onUse: () => { store.setAnyLook(kind, false); o.wear(one()); }, trial: o.trial(first), seed: o.seed + k,
        ...(set.length > 1 ? { kin: { kind, root: x.id, mine, total: () => kinTotal(kind, x.id, store.owned) } } : {}) })];
    });
  };
  // The web has no store (store.js shopOn): its shelves show only the free pencils, paper and pings.
  const shelf = () => {
    if (tab === 'wins') return el('div', { class: 'shelf' }, ...arrange([...die(sub), ...kinTiles(sub)]));
    if (tab === 'pencils' && shopOn()) {
      // One tile per pattern, its shades on the dots under the try-on, and one Plain tile for every plain colour (Michael, 2026-12-05).
      const wear = n => () => { store.setAnyLook('pencil', false); usePencil(n)(); };
      // [n]: the pencil on the tile's picture; a tap wears the tile's pencil as it was last worn (its shade, or the plain colour).
      // A month's pencil and its pass colours ("Teabag in teal") are one tile too (Michael, 2026-12-07), under the pencil's own name:
      // the tile is yours when any colour of it is, and its dots are the colours you have.
      const tile = (id, n, name, same, total) => { const root = colourRoot(n), members = () => family(n, store.owned); return [id, () => good(id, pic(() => shelfPencil(n), 56, 30), name, { inUse: () => !any('pencil') && same(pencilBase(store.pencil)),
        onUse: () => wear(id ? store.shadeOn(root) : store.plainPencil)(), trial: { pencil: pencilBase(n) }, seed: 7 + root, members, total, fav: { kind: 'pencil', values: () => members().filter(m => ownsPencil(store.owned, m)) } })]; };
      return el('div', { class: 'shelf' }, ...arrange([...die('pencil'), tile('', store.plainPencil, 'Plain', isPlain),
        ...PENCIL_GOODS.filter(p => !isPlain(p.pencil) && colourRoot(p.pencil) === p.pencil).map(p => { const kin = pencilColours(p.pencil), n = store.shadeOn(p.pencil);
          return tile(kin.length > 1 ? pencilGood(n).id : p.id, n, p.name, b => colourRoot(b) === p.pencil, kin.length > 1 && !canShade(p.pencil) ? kin.length : 0); })]));
    }
    if (tab === 'pencils') { // the web has only the five plain pencils: a tile each
      const plain = [0, 1, 2, 3, 4];
      return el('div', { class: 'shelf' }, ...arrange([...die('pencil'),
        ...plain.map(i => ['', () => good('', pic(() => shelfPencil(i), 56, 30), ['Terracotta', 'Indigo', 'Ochre', 'Rose', 'Graphite'][i], { ...worn('pencil', i, () => store.pencil === i, usePencil(i)), trial: { pencil: i }, seed: 7 + i })]),
        ...(shopOn() ? PENCIL_GOODS : []).map(p => [p.id, () => good(p.id, pic(() => shelfPencil(p.pencil), 56, 30), p.name, { ...worn('pencil', p.pencil, () => store.pencil === p.pencil, usePencil(p.pencil)), trial: { pencil: p.pencil }, seed: 7 + p.pencil })])]));
    }
    if (tab === 'buy') return packShelf();
    return el('div', { class: 'shelf' }, ...arrange([...die('paper'), ...kinTiles('paper')]));
  };
  /** A ping set's seven feelings. Its drawings are pictures of their own, slow to make (about a hundred on the shelf), so
   *  they too wait until they come near the screen, in boxes of their size (speed, 2026-12-08). */
  const setPics = p => {
    const glyphs = mark => el('span', { class: 'glyphs', 'aria-hidden': 'true' }, ...p.kinds.map(x => mark(x.key, myLook(), 46, p.id)));
    return pic(() => glyphs(pingMark), 0, 0, { holder: () => glyphs(pingHolder), weight: p.kinds.length, first: FIRST_PINGS });
  };
  const pingShelf = () => {
    // A ping set's name sits under its seven feelings, beside its word, so you know which one you bring to a game
    // (Michael, 2026-12-07: "I want the name of the thing so I can know what ping I'm using").
    return el('div', { class: 'shelf pings' }, ...arrange([...die('pings', false), ...PING_PACKS.filter(p => shopOn() || !p.price).map((p, k) => [p.price ? 'pings-' + p.id : '', () => good(p.price ? 'pings-' + p.id : '',
      setPics(p), p.name,
      { ...worn('pings', p.id, () => store.pingPack === p.id, () => { store.pingPack = p.id; }), trial: { pings: p }, seed: 500 + k })])]));
  };

  /** Buy tab (buy-page.js): Remove ads and the five points packs as cards; a tap on one opens Play's sheet. */
  const packShelf = () => buyPage({ price: prices(), removeAds: canRemoveAds(), busy, onBuy: fromPlay, pick: pickPack });
  // Short of points for a thing (Michael, 2026-12-08): "Buy 35 more points" opens this page with the least pack that
  // covers it marked, and a purchase goes back to the thing, still picked, so its Buy is one tap away.
  let pickPack = tab === 'buy' ? pack : '', back = null, short = null; // [pack]: marked when the Buy page opens from another card's "N more points"
  // "Buy 35 more points": a small card with that pack (a tap opens Play; the card goes once it is paid, and the thing is
  // still picked) and All packs, which opens this page with the pack marked.
  const shortFor = need => {
    const pack = packFor(need);
    short = shortCard({ need, pack, price: prices()[pack.id], onBuy: fromPlay, onAll: () => buyFor(need) });
  };
  const buyFor = need => {
    const pack = packFor(need);
    back = { tab, selected, trialPencil };
    pickPack = pack ? pack.id : '';
    openTab('buy', true);
    const card = shelfBox.querySelector('.pack.picked');
    if (card) card.scrollIntoView({ block: 'nearest' });
  };

  /** Play's sheet for a pack or Remove ads. The points arrive by themselves (purchases.js), then the card updates. */
  const fromPlay = async id => {
    if (busy) return;
    busy = true; if (tab === 'buy') fill(); else update();
    const kind = id === REMOVE_ADS ? 'remove_ads' : 'points';
    stats.track('begin_checkout', { item_id: id, kind });
    const r = await buyFromPlay(id);
    stats.track('checkout_result', { item_id: id, kind, result: r });
    busy = false;
    if (r === 'ok' && tab === 'buy') selected = '';
    if (short && r !== 'cancelled') { short.close(); short = null; } // Play's sheet put away: the card stays for another go
    if (r === 'ok' && back && id !== REMOVE_ADS) { const b = back; openTab(b.tab); selected = b.selected; trialPencil = b.trialPencil; update(); return; }
    note = r === 'pending' ? 'Waiting for the payment to go through.' : r === 'error' ? 'That didn\'t work. Try again in a moment.' : '';
    if (tab === 'buy') fill(); else update();
  };


  /** What you can spend (the web has no store, so there it is simply what you earned). */
  const spendable = () => (shopOn() ? store.balance : store.points);
  /** Has this player solved anything yet (solo, daily or together)? */
  const solvedAny = () => store.history.length > 0 || ['EASY', 'MEDIUM', 'HARD'].some(dd => store.solved(dd) > 0);
  /** The name tag's three numbers: solved, the daily streak, and points to spend (the scraps under it hold the rest). */
  const stat = (n, k) => el('div', {}, el('div', { class: 'n' }, n), el('div', { class: 'k', text: k }));
  /** The streak: its flame and days; a tap says what it is (streak-note.js). */
  const streakStat = () => {
    const b = el('button', { type: 'button', class: 'streakstat', 'aria-label': `Streak, ${daysWords(store.dailyStreak)} in a row` },
      el('div', { class: 'n' }, icon('flame', 22, 'var(--hint)'), String(store.dailyStreak)), el('div', { class: 'k', text: store.dailyStreak === 1 ? 'day in a row' : 'days in a row' }));
    b.addEventListener('click', () => streakNote());
    return b;
  };
  const numbers = () => el('div', { class: 'stat3' },
    stat(num(['EASY', 'MEDIUM', 'HARD'].reduce((n, dd) => n + store.solved(dd), 0)), 'solved'),
    streakStat(),
    stat(num(spendable()), spendable() === 1 ? 'point' : 'points'));
  // Leaderboards (Google Play Games, Android app only).
  // Signed in: the Leaderboards button, the first thing on the Me tab (Michael, 2026-12-11). Not signed in (said no, or
  // it failed): a quiet way to opt back in, under the numbers, so the top of Me never starts with a sign-in line.
  const lbTop = el('div', { class: 'col lbtop' }), lb = el('div', { class: 'gap8' });
  if (leaderboardsOn()) watchGamesAuth((on, asking, note, opening, showNote) => {
    lbTop.replaceChildren(); lb.replaceChildren();
    lbTop.hidden = !on; lb.hidden = on;
    if (on) lbTop.append(button(opening ? 'Opening…' : 'Leaderboards', () => showLeaderboards(), { size: 18, kind: 'outline', icon: 'chart' }));
    else lb.append(button(asking ? 'Signing in…' : 'Sign in to Play Games', () => { if (!asking) signInToGames(); }, { size: 17, kind: 'link' }));
    // Only after a tap that didn't work: one plain line (Play's reason goes to the crash log).
    if (on && showNote) lbTop.append(text(showNote, { size: 13, color: 'inkSoft' }));
    else if (!on && note) lb.append(text(note, { size: 13, color: 'inkSoft' }));
    // Otherwise one plain line on what signing in keeps safe (signed out, progress lives on this phone only).
    else if (!on) lb.append(text('Keeps your progress if you reinstall or get a new phone.', { size: 13, color: 'inkSoft' }));
  });

  /** The top of the card: the fence in the pencil being tried (or yours), or the ping set being tried. */
  const showStage = trial => {
    // Nothing to try on on the Me card or the Buy page (audit 6 e1: the packs show at once).
    if (cardKind === 'me' || tab === 'buy') { if (stage) stage.live(false); if (winBoard) winBoard.live(false); stage = null; glyphs = null; winBoard = null; stageBox.replaceChildren(); stageBox.hidden = true; return; }
    stageBox.hidden = false;
    if (tab === 'pings' && !trial) trial = { pings: PING_PACKS.find(p => p.id === store.pingPack) || PING_PACKS[0] }; // your set
    if (tab === 'wins' && sub === 'sticker') { // a small card with the sticker on its corner, as the win card wears it
      if (stage) stage.live(false); if (winBoard) winBoard.live(false);
      stage = null; glyphs = null; winBoard = null;
      const id = trial && trial.sticker ? trial.sticker : store.sticker;
      stageBox.replaceChildren(el('div', { class: 'stage stickerstage', 'aria-hidden': 'true' }, el('span', { text: 'Lovely loop!' }), ...[stickerNode(id, theme.accent, 46, theme.night)].filter(Boolean)));
      return;
    }
    if (tab === 'wins') { // the win's shelves: a little loop plays the whole win, with the one being tried
      const look = { ...store.win, ...(trial && trial.win) };
      if (!winBoard) { if (stage) stage.live(false); winBoard = winStage(look); stageBox.replaceChildren(winBoard); stage = null; glyphs = null; winBoard.live(true); }
      winBoard.setLook(look);
      return;
    }
    if (winBoard) { winBoard.live(false); winBoard = null; }
    if (trial && trial.pings) {
      const pack = trial.pings;
      if (!glyphs) { glyphs = el('div', { class: 'stage pingstage live', 'aria-hidden': 'true' }); if (stage) stage.live(false); stageBox.replaceChildren(glyphs); stage = null; }
      if (glyphs.dataset.pack !== pack.id) {
        glyphs.dataset.pack = pack.id;
        glyphs.replaceChildren(...pack.kinds.map((k, n) => el('span', { style: { animationDelay: n * 0.35 + 's' } }, pingMark(k.key, myLook(), 40, pack.id))));
      }
      return;
    }
    const p = trial && trial.pencil != null ? trial.pencil : store.pencil;
    if (!stage) { stage = fenceStage(p); stageBox.replaceChildren(stage); glyphs = null; }
    // Moving pencils move here whether you are trying one on or it is yours (Michael, 2026-12-02); the shelf stays still.
    stage.setPencil(p).live(true);
  };

  /** One quiet line about the shelf's hearts while its die is on: what the die does with them
   *  (nothing without a heart, and nothing while the die is off: Michael, 2026-12-11). */
  const favNote = () => {
    const kind = dieKind(), n = favChoices(kind, store.owned, store.favLook).length;
    if (!n || !canRoll(kind, store.owned) || !any(kind)) return '';
    return n === 1 ? 'The die always picks your one favorite.' : `The die picks from your ${n} favorites.`;
  };

  // Points to spend with a + for the Buy page, at the card's top left beside the × (Play Store app only).
  const chipBox = el('div', { class: 'ptsbox' });
  // Beside the points on the Shop's shelves, the month's pass while it is not yours (shop-offer.js, Michael's W3).
  const fillChip = () => { if (canBuyPoints) { const offer = cardKind === 'shop' ? passOffer() : null; chipBox.replaceChildren(pointsChip(spendable(), () => { if (tab !== 'buy') openTab('buy'); }), ...(offer ? [offer] : [])); } };
  const fillFoot = g => {
    fillChip();
    const kids = [];
    // On the shelves of the Play Store app, a quiet line with what you can spend.
    // (Where points can be bought, the points with a + at the top say it instead.)
    if (shopOn() && (cardKind === 'shop' || tab === 'buy') && !canBuyPoints) kids.push(text(`You have ${num(spendable())} points`, { size: 14, color: 'inkSoft', cls: 'center havepts' }));
    if (cardKind === 'me' && tab !== 'buy') { /* nothing */ } else if (tab === 'buy') {
      // Under the packs only a quiet Restore purchases link (Michael, 2026-12-24: "do we need all this text at the bottom?").
      // After a tap its one-line answer takes the link's place, so the packs above never move; Play not answering keeps
      // the link under it, to try again.
      if (note && note !== 'Asking Google Play…') kids.push(text(note, { size: 14, color: 'inkSoft', cls: 'center restorenote' }));
      else if (tune('buy_note')) kids.push(text(tune('buy_note'), { size: 14, color: 'inkSoft', cls: 'center' }));
      if (!restored) kids.push(el('div', { class: 'center' }, button(note === 'Asking Google Play…' ? note : 'Restore purchases', () => {
        if (note === 'Asking Google Play…') return;
        note = 'Asking Google Play…'; update();
        restore().then(r => { note = restoreNote(r); restored = !!(r && r.ok); if (col.isConnected) update(); });
      }, { size: 14, kind: 'link' })));
    } else if (g) {
      const can = canBuy(g.id, store.balance, store.owned);
      const buy = button(g.kind === 'pings' ? `Buy · ${g.price}` : `Buy ${g.name} · ${g.price}`, () => {
        if (!store.buy(g.id)) return;
        play('buy');
        stats.track('spend_virtual_currency', { virtual_currency_name: 'points', value: g.price, item_name: g.id, ...stats.goodParams(g) });
        stats.userProp('points_to_spend', stats.pointsBucket(store.balance));
        selected = '';
        store.setAnyLook(g.kind === 'background' ? 'paper' : g.kind, false); // what you just bought is what you wear
        if (g.kind === 'pencil') {
          store.pencil = pencilOf(g);
          // Bought a pattern while one of its shades was on the fence: that shade stays tried on, and Buy now offers it.
          if (trialPencil != null && trialPencil !== store.pencil && pencilBase(trialPencil) === store.pencil) selected = pencilGood(trialPencil).id; else trialPencil = null;
        }
        if (g.kind === 'background') store.background = g.id.slice(3);
        if (g.kind === 'pings') store.pingPack = g.id.slice(6);
        if (WIN_SLOTS.some(w => w[0] === g.kind)) store.setWin(g.kind, g.id.slice(g.kind.length + 1));
        if (g.kind === 'sticker') store.sticker = g.id.slice(8);
        setPreviewPaper('');
        refreshTheme(); update();
      }, { size: 19, kind: 'primary' });
      buy.classList.toggle('dim', !can.ok);
      // Short of points where points can be bought (Michael, 2026-12-08): instead of a faint Buy, "Buy 35 more points",
      // which opens the Buy page on the least pack that covers it (buyFor).
      if (!can.ok && can.why === 'short' && canBuyPoints && packFor(can.need)) {
        kids.push(el('div', { class: 'gap8' }, button(`Buy ${num(can.need)} more points`, () => shortFor(can.need), { size: 19, kind: 'primary' })));
        kids.push(text('Or finish a puzzle to earn them.', { size: 15, color: 'inkSoft', cls: 'center' }));
      } else {
        kids.push(el('div', { class: 'gap8' }, buy));
        if (!can.ok && can.why === 'short') kids.push(text(`${num(can.need)} more points. Finish a puzzle to earn them.`, { size: 15, color: 'inkSoft', cls: 'center' }));
      }
    } else if (favNote()) kids.push(text(favNote(), { size: 14, color: 'inkSoft', cls: 'center favnote' })); // nothing picked: no line but the favourites' (audit 3, finding 7: the shelf gets the room; tapping one of yours uses it)
    foot.replaceChildren(...kids);
  };

  /** The pencil number good [g] gives: a pattern or plain pencil, or a shade of one. */
  const pencilOf = g => (goodById(g.id).pencil != null ? goodById(g.id).pencil : PENCIL_GOODS.find(p => p.id === g.id).pencil);
  /** A dot of the shade row: one of yours is put on, another is tried on (its pattern comes first, so that is what Buy offers until it is yours). */
  const pickDot = n => {
    if (ownedPencils(store.owned).includes(n)) { selected = ''; trialPencil = null; store.setAnyLook('pencil', false); usePencil(n)(); return update(); }
    // (A colour of another pattern, Starry on Glimmer's tile, comes after that pattern too.)
    const need = [pencilGood(colourRoot(n)), pencilGood(pencilBase(n))].find(x => x && !store.owned.includes(x.id)), g = need || pencilGood(n);
    if (trialPencil === n) { selected = ''; trialPencil = null; } else { selected = g.id; trialPencil = n; stats.track('item_previewed', { ...stats.goodParams(g), can_buy: store.balance >= g.price }); }
    update();
  };
  /** The dots of a tile of look-alikes: a paper's colour (its doodles' ink, or a plain paper's lines), a small picture for a win or a sticker. */
  const kinDots = kind => ({ mine: id => kinHas(kind, id, store.owned), price: id => (goodById(kinGood(kind, id)) || {}).price,
    name: id => { const x = kinItem(kind, id); return x.colour ? colourName(x) : x.name; },
    ...(kind === 'paper' ? { colour: id => { const b = backgroundById(id), m = b.motif && MOTIFS[b.motif], ink = m && (theme.night ? m.night : m.day), pal = (theme.night ? b.night : b.day) || {};
      return (Array.isArray(ink) ? ink[0] : ink) || String(pal.ruling || theme.pal.ruling).replace(/[\d.]+\)$/, '0.85)') || pal.paper || theme.pal.paper; } } : { pic: id => kinCfg(kind).sample(id) }) });
  const showShades = () => {
    const kind = tab === 'paper' ? 'paper' : tab === 'wins' ? sub : '';
    if (kind && shopOn()) { // the tile in use, or being tried on, when it holds two or more that are yours or for sale
      const o = kinCfg(kind), picked = selected ? kinFromGood(kind, selected) : '', on = picked || o.worn();
      const shown = kinOf(kind, on).length > 1 ? kinShown(kind, on, store.owned) : [];
      // (One alone still gets its dot when it is not the one the tile is named after: "Teacup fill" on Steam's tile.)
      shadeBox.hidden = shown.length < 2 && !(shown.length === 1 && shown[0] !== kinRoot(kind, on));
      return shadeBox.replaceChildren(...(shadeBox.hidden ? [] : [shadeRow(shown, store.owned, { inUse: any(kind) ? null : o.worn(), trying: picked || null, favs: canRoll(kind, store.owned) },
        { pick: id => {
          if (kinHas(kind, id, store.owned)) { selected = ''; store.setAnyLook(kind, false); o.wear(id); } else {
            const g = goodById(kinGood(kind, id));
            selected = selected === g.id ? '' : g.id;
            if (selected) stats.track('item_previewed', { ...stats.goodParams(g), can_buy: store.balance >= g.price });
          }
          update();
        }, isFav: id => store.isFav(kind, id), heart: id => { stats.track('setting_changed', { setting: 'fav_' + kind, on: store.toggleFav(kind, id) }); update(); } }, kinDots(kind))]));
    }
    shadeBox.hidden = !(tab === 'pencils' && shopOn());
    if (shadeBox.hidden) return shadeBox.replaceChildren();
    const on = trialPencil != null ? trialPencil : store.pencil;
    shadeBox.replaceChildren(shadeRow(family(on, store.owned), store.owned, { inUse: any('pencil') ? null : store.pencil, trying: trialPencil, favs: canRoll('pencil', store.owned) },
      { pick: pickDot, isFav: n => store.isFav('pencil', n), heart: n => { stats.track('setting_changed', { setting: 'fav_pencil', on: store.toggleFav('pencil', n) }); update(); } }));
  };

  /** Marks what you use (ring) and what you are trying on (shading), tries it on, and offers it. Nothing else redraws. */
  const update = () => {
    let trial = null;
    for (const it of items) {
      const fam = it.members ? it.members() : null, pen = !!fam, kin = it.kin; // a pencil tile: the pencils it holds; [kin]: a tile of look-alikes
      const mine = kin ? kin.mine() : null, picked = kin && selected ? kinFromGood(kin.kind, selected) : '';
      const owned = kin ? mine.length > 0 : !it.g || store.owned.includes(it.id), use = it.inUse();
      const trying = pen ? trialPencil != null && fam.includes(trialPencil) : kin ? !!picked && kinRoot(kin.kind, picked) === kin.root : !!it.id && it.id === selected;
      if (trying) trial = pen ? { pencil: trialPencil } : kin ? kinCfg(kin.kind).trial(picked) : it.trial;
      const kind = use ? 'ring' : trying ? 'wash' : 'none';
      if (it.node._sk.kind !== kind) sk(it.node, { kind, stroke: kind === 'ring' ? 'accent' : null, seed: it.node._sk.seed });
      it.node.classList.toggle('sel', use);
      it.node.classList.toggle('trying', trying);
      it.node.setAttribute('aria-pressed', use || trying ? 'true' : 'false');
      if (it.die) { it.node.setAttribute('aria-label', `${it.name}, a different one of yours each puzzle${use ? ', in use' : ''}`); it.price.textContent = tab === 'pings' ? 'a different set each puzzle' : 'each puzzle'; continue; }
      if (it.heart) {
        const on = it.fav.values().some(v => store.isFav(it.fav.kind, v));
        it.heart.hidden = !(owned && canRoll(it.fav.kind, store.owned)); // hearts are for the die, so only where there is one
        it.heart.classList.toggle('on', on);
        it.heart.setAttribute('aria-pressed', on ? 'true' : 'false');
        it.heart.setAttribute('aria-label', `Favorite: ${it.name}`); // (pressed says whether it is one)
      }
      it.node.setAttribute('aria-label', `${it.name}, ${owned ? (use ? 'in use' : 'yours') : it.g.earned === 'event' ? 'from an event' : it.g.earned ? (it.g.earned.startsWith('marks_') ? 'from your marks' : 'from an achievement') : it.g.price + ' points'}${trying ? ', trying on' : ''}`);
      it.price.textContent = owned ? (use ? 'in use' : 'yours') : it.g.earned ? '★' : String(it.g.price);
      const several = kin ? kin.total() : fam ? it.total || fam.length : 0;
      if (several > 1 && owned) { // a tile of several: how many are yours ([total]: a month's pencil in all its colours)
        const all = several, n = kin ? mine.length : fam.filter(m => ownsPencil(store.owned, m)).length;
        it.price.textContent = `${n} of ${all}`;
        it.node.setAttribute('aria-label', `${it.name}, ${use ? 'in use' : 'yours'}, ${n} of ${all}${trying ? ', trying on' : ''}`);
      }
    }
    setPreviewPaper(trial && trial.paper ? trial.paper : '');
    // Day turned to night (a dark paper), or on Wins the pencil's colour changed: the pictures near the screen are drawn again in it.
    if (lookKey() !== drawnAs) { drawnAs = lookKey(); pics.redraw(); }
    showStage(trial);
    showShades();
    col.classList.toggle('shades', !shadeBox.hidden); // a short phone: the dots go beside the try-on (style.css)
    col.classList.toggle('tryon', !stageBox.hidden); // a phone on its side: the try-on goes left of the shelf (style.css)
    fillFoot(selected ? goodById(selected) : null);
    if (looks) looks.update();
  };

  /** The shelf on show as a kept page: the tab, and on Wins its shelf. */
  const pageKey = () => (tab === 'wins' ? 'wins:' + sub : tab);
  /** Builds the shelf of [tab] (and [sub]) as a page to keep: { nodes, items, looks, pics, drawnAs }. */
  const build = (own = lazyPics(() => shelfBox)) => {
    const mine = { items: [], pics: own, drawnAs: lookKey() }, was = { items, pics, made, looks };
    items = mine.items; pics = mine.pics; made = 0;
    try {
      // Every Shop shelf starts with the saved looks (Michael, 2026-12-08), then the shelf itself; the Buy page has
      // nothing to wear, so no looks row (Michael, 2026-12-12, audit 6 e1).
      mine.looks = tab === 'buy' ? null : looksRow({ pencilSample, paperSample }, { onWear: () => { selected = ''; trialPencil = null; refreshTheme(); update(); }, onChange: () => update() });
      const shelves = tab === 'pings' ? pingShelf() : shelf();
      mine.nodes = mine.looks ? [mine.looks.el, shelves] : [shelves];
    } finally { ({ items, pics, made, looks } = was); }
    return mine;
  };
  /** In quiet moments, the Shop's other shelves are built too, one at a time, so the first look at each is as quick. */
  let ahead = 0;
  const aheadSoon = () => {
    if (ahead || cardKind !== 'shop') return;
    const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
    const step = () => {
      ahead = 0;
      if (!col.isConnected && !parked) return; // (kept off the page between openings, it goes on building: shop-keep.js)
      const next = shopTabs().flatMap(([k]) => (k === 'wins' ? [sub, ...WIN_SHELVES.map(w => w[0]).filter(w => w !== sub)].map(w => 'wins:' + w) : [k])).find(k => !pages.has(k)); // (every Wins shelf, the one on show first)
      if (!next) return;
      const was = { tab, sub };
      [tab, sub] = next.startsWith('wins:') ? ['wins', next.slice(5)] : [next, sub];
      try { pages.get(next, build, false); } finally { ({ tab, sub } = was); }
      ahead = idle(step);
    };
    ahead = idle(step);
  };

  /** Fills the scrolling part for the tab on show (only on a tab change, or the Buy tab's own picks). */
  const fill = () => {
    pages.leave({ drawnAs });
    items = []; looks = null;
    loose.stop(); pics = loose; made = 0; drawnAs = lookKey();
    if (fv) { fv.stop(); fv = null; }
    if (tab === 'me') shelfBox.replaceChildren(...meTab());
    else if (tab === 'goals') shelfBox.replaceChildren(el('div', { class: 'col metab' }, goalsSection(() => { drawTabs(); if (done) done(); })));
    else if (tab === 'history') shelfBox.replaceChildren(...historyRows(() => d.close()));
    else if (tab === 'puzzles') { fv = puzzlesView(); shelfBox.replaceChildren(fv.el); }
    else if (tab === 'buy') { const pg = build(loose); ({ items, looks } = pg); shelfBox.replaceChildren(...pg.nodes); } // built each time: its cards change
    else {
      const pg = pages.get(pageKey(), build);
      ({ items, looks, pics, drawnAs } = pg);
      shelfBox.replaceChildren(...pg.nodes);
      aheadSoon();
    }
    // Wins: small ringed words under the try-on pick the shelf (store only).
    subRow.hidden = tab !== 'wins';
    if (!subRow.hidden) subRow.replaceChildren(...WIN_SHELVES.map(([key, label]) => {
      const c = chip(label, sub === key, () => { if (sub !== key) { sub = key; selected = ''; fill(); shelfBox.scrollTop = 0; } }, { size: 14 });
      c.setAttribute('aria-pressed', sub === key ? 'true' : 'false');
      return c;
    }));
    update();
  };

  /**
   * The Me tab (Michael's pick, 2026-12-04, "Taped scraps"): Leaderboards first (Android, signed in to Play Games;
   * Michael, 2026-12-11), a shaded name tag with solved, streak and points, three big rows, and behind All my numbers the
   * rest on scraps of paper (me-stats.js; Michael, 2026-12-26), the quiet Play Games sign-in when signed out, and a quiet line that opens Goals.
   */
  let allNumbers = false; // All my numbers was tapped: every scrap shows until the card closes
  const meTab = () => {
    const tag = sk(el('div', { class: 'col metag' }, nameField(defaultName()), el('div', { class: 'metabnums' }, numbers())), { fill: 'accentTint', stroke: 'inkSoft', width: 1.6 });
    const month = monthCard(); // from the 1st: the month before, as a picture (month-card.js)
    // Before the first solve, one line instead of a page of zeros (audit 3, finding 8).
    const more = solvedAny() ? myStats(month, allNumbers, () => { allNumbers = true; fill(); }) : text('Solve a puzzle, and your numbers will start to show up here.', { size: 16, color: 'inkSoft', cls: 'center gap14 menew' });
    const all = goals.achievements(), done = all.filter(r => r.done).length;
    const badges = button(`${done} of ${all.length} achievements`, () => openTab('goals'), { size: 15, kind: 'link' });
    return [el('div', { class: 'col metab' }, ...(leaderboardsOn() ? [lbTop] : []), tag, more, ...(!solvedAny() && month ? [month] : []), ...(leaderboardsOn() ? [lb] : []),
    el('div', { class: 'center megoals' }, badges))];
  };
  // Ringed words; the Buy page counts as Me (you get there from Me).
  const drawTabs = () => {
    const on = tab === 'buy' ? 'me' : tab;
    // Puzzles (sent between friends) comes with Play together on a new player's path, Goals with the 8th solve (unlocks.js).
    const tabs = cardKind === 'me' ? ME_TABS.filter(([k]) => (k !== 'puzzles' || tab === 'puzzles' || isOpen('together')) && (k !== 'goals' || tab === 'goals' || isOpen('goals'))) : shopTabs();
    tabsRow.replaceChildren(el('div', { class: 'metabs' + (tabs.length > 3 ? ' four' : '') }, ...tabs.map(([key, label]) => {
      const c = chip(label, on === key, () => { if (tab !== key) openTab(key); }, { size: 15 });
      c.setAttribute('aria-pressed', on === key ? 'true' : 'false');
      // Goals wears the bar's Me bubble, counted the same way (app.js meButton), so the player sees which word it is about.
      const n = key === 'goals' ? goalsWaiting() : 0;
      if (n) { c.setAttribute('aria-description', `${n} to collect`); c.append(bubble(n)); } // the name stays Goals, as Me's on the bar
      return c;
    })));
  };
  const openTab = (k, keepBack = false) => {
    tab = k; selected = ''; note = ''; restored = false; trialPencil = null;
    if (!keepBack) { back = null; pickPack = ''; }
    if (trackRow) trackRow.classList.toggle('off', k === 'buy');
    drawTabs();
    fill();
    shelfBox.scrollTop = 0;
  };
  let off = () => {}, done = onDone, parked = false;
  const still = () => { if (stage) stage.live(false); if (winBoard) winBoard.live(false); };
  /** The Shop is kept when it closes (shop-keep.js), with its shelves, for the next opening. */
  const keep = () => { parked = true; keepShop({ at: shopStamp(), show, drop: () => { parked = false; pages.stop(); } }); };
  /** Puts the card on the page on [t] (and Wins' [s]); [whenDone]: called when it closes. */
  const show = (whenDone, t, s) => {
    done = whenDone; sub = s; parked = false;
    stats.track('store_opened', { tab: t, points: stats.pointsBucket(store.balance) });
    stats.userProp('points_to_spend', stats.pointsBucket(store.balance));
    if (trackRow && trackRow.redraw) trackRow.redraw();
    openTab(t, t === 'buy' && !!pickPack); // a pack marked by the card that opened this page stays marked
    off = onPurchase(() => { if (col.isConnected) { if (tab === 'buy' || tab === 'me') fill(); else update(); } });
    // Closing puts your own paper back.
    d = dialog(col, { onClose: () => { off(); loose.stop(); if (fv) fv.stop(); still(); setPreviewPaper(''); if (cardKind === 'shop') keep(); else pages.stop(); if (done) done(); } });
    const card = col.closest('.card');
    if (card) { card.classList.add('shopcard'); card.prepend(paperFxOnCard()); card.append(chipBox); if (canBuyPoints) card.classList.add('withpts'); } // the card wears the paper (yours, or the one being tried), living ones moving
    return d;
  };
  if (early) { keep(); openTab(tab); still(); setPreviewPaper(''); return null; } // built ahead on home, off the page, with its other shelves after it
  return show(onDone, tab, sub);
}
