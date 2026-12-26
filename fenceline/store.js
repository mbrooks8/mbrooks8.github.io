// Settings, stats, history and the saved game, kept in localStorage.
// Every access is guarded: private windows and blocked storage just behave like a fresh install.
import { Shape, Boards } from './core.js';
import { progressChanged, isApp, gamesEvent } from './native.js';
import { winLook } from './wins.js';
import { stickerInUse } from './stickers.js';
import { parseOwned, canBuy, goodById, ownedPencils, pingPackInUse, retiredRefund, family, GOODS, SHADE_GOODS, PRICE_WAS, priceCredit } from './cosmetics.js';
import { pencilBase, pencilShade, canShade, isPlain, colourRoot } from './pencils.js';
import { pingFrom } from './pings.js';
import { LOOK_KINDS, rollLook } from './any-look.js';
import { readLooks, writeLooks, lookWorn, rollSavedLook, freeLookName, LOOKS_MAX, LOOK_NAME_MAX } from './looks.js';
import { rude } from './words.js';
import { readDays, writeDays, markDay, dayOfWin, readTimes, writeTimes, timesWith } from './daily-days.js';
import { tune } from './config.js';
import { GIFT_ID } from './unlock.js';
import { parseSpends, takenSums, spendEntry, spendKey, SPEND_MAX } from './spend-log.js';

const P = 'fenceline.';
const mem = {};
function get(k, def) {
  try { const v = localStorage.getItem(P + k); if (v !== null) return v; } catch (e) { /* storage blocked */ }
  return k in mem ? mem[k] : def;
}
function set(k, v) {
  mem[k] = v === null ? undefined : String(v);
  try { if (v === null) localStorage.removeItem(P + k); else localStorage.setItem(P + k, String(v)); } catch (e) { /* storage blocked */ }
  progressChanged(k);
}
const bool = (k, def) => { const v = get(k, null); return v === null || v === undefined ? def : v === 'true'; };
/** 'pencilShade' as { pattern number: shade number }. */
const shadeMap = () => Object.fromEntries(String(get('pencilShade', '') || '').split(',').map(x => x.split(':').map(n => parseInt(n, 10))).filter(x => x.length === 2 && x.every(Number.isFinite)));
const int = (k, def) => { const v = parseInt(get(k, ''), 10); return Number.isFinite(v) ? v : def; };
/** The receipts for points spent and what of them was taken back (spend-log.js), worked out once per change. */
let spendMemo = null;
function spendSums() {
  const raw = get('spendLog', '') || '', taken = get('takenBack', '') || '';
  if (spendMemo && spendMemo.raw === raw && spendMemo.taken === taken) return spendMemo;
  const spends = parseSpends(raw), keys = taken.split(' ').filter(Boolean);
  return (spendMemo = { raw, taken, spends, keys, ...takenSums(spends, keys) });
}

export function dayString(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function today() { return dayString(new Date()); }
export function yesterday() { const d = new Date(); d.setDate(d.getDate() - 1); return dayString(d); }

export const HISTORY_MAX = 200;
/** How many paid puzzles are remembered (about 20 bytes each); the oldest are forgotten first. */
export const PAID_MAX = 500;
/** How many points purchases are remembered (to never count one twice). */
export const BUY_TOKENS_MAX = 200;
/** Tester builds (no -Pads) are topped up to this many points to spend, so every cosmetic can be tried. */
const DIFFS = ['EASY', 'MEDIUM', 'HARD'];
/** How many used unlock codes are remembered (unlock.js). */
export const UNLOCK_USED_MAX = 50;
/** Every good's id, sold shades too, worked out once (the lists never change while the game runs). */
let everyGood = null;
const EVERY_GOOD = () => everyGood || (everyGood = [...GOODS, ...SHADE_GOODS].map(g => g.id));
/** The last answer of `store.owned` and what it was made from. */
let ownedKey = null, ownedList = null;

/** Save slots (store.slot) and their keys. 'free' keeps the old single-save keys (saved, savedMode, savedTl, savedTaps). */
export const SLOTS = ['daily', 'free', 'lesson', 'picture'];
const SLOT_KEYS = { free: 'saved', daily: 'savedDaily', lesson: 'savedLesson', picture: 'savedPicture' };
/** Which slot a game in this mode saves to: a puzzle from a code, or a solo board turned co-op, counts as free. */
export const slotFor = mode => (mode === 'daily' ? 'daily' : mode === 'tutorial' ? 'lesson' : mode === 'picture' ? 'picture' : 'free');

/** A day 'YYYY-MM-DD' [n] days from today (negative: before). */
export function dayFrom(n) { const d = new Date(); d.setDate(d.getDate() + n); return dayString(d); }
/** Whole days from day [a] to day [b] (both 'YYYY-MM-DD'). */
export function daysBetween(a, b) {
  const t = s => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, (m || 1) - 1, d || 1); };
  return Math.round((t(b) - t(a)) / 86400000);
}
/** One rain day a week: a missed daily that keeps the streak going. */
export const RAIN_EVERY = 7;

/**
 * Pure: can the streak whose last daily was [dailyLast] still count on [day], and which rain days does that take?
 * The week's rain day ([rainDay]: the day one was last used, free again RAIN_EVERY days later) covers one missed day;
 * a saved-up one ([spare], earned by a full week of dailies, Michael 2026-12-02) covers one more, so two missed days
 * in a row need both. Returns { alive, missed (days in between), weekly, spare (which are used) }.
 */
export function rainPlan(day, dailyLast, rainDay, spare = 0) {
  const dead = { alive: false, missed: 0, weekly: false, spare: false };
  if (!dailyLast) return dead;
  const missed = daysBetween(dailyLast, day) - 1;
  // A daily up to a day ahead (played where the day had already turned, then flown west, DLY-31) still counts; one
  // further ahead is a clock that was wrong and never keeps a streak.
  if (missed <= 0) return { alive: missed >= -2, missed: 0, weekly: false, spare: false };
  const before = dayString((() => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d - 1); })());
  const weekly = !rainDay || daysBetween(rainDay, before) >= RAIN_EVERY;
  if (missed === 1) return weekly ? { alive: true, missed, weekly: true, spare: false } : spare > 0 ? { alive: true, missed, weekly: false, spare: true } : dead;
  if (missed === 2 && weekly && spare > 0) return { alive: true, missed, weekly: true, spare: true };
  return dead;
}

/**
 * The store (spending points on pencils, papers and pings) is in the Android app only (Michael, 2026-11-30): the web
 * version is just so iPhone players can play. Web players still earn and see points, but own nothing and use the
 * plain looks. (Node tests have no window and count as the app; browser tests of the store set __fencelineShopForTests.)
 */
export const shopOn = () => isApp || typeof window === 'undefined' || window.__fencelineShopForTests === true;

let memInstallId = null;
export const store = {
  get autoCross() { return bool('autoCross', false); }, set autoCross(v) { set('autoCross', v); },
  get showErrors() { return bool('showErrors', true); }, set showErrors(v) { set('showErrors', v); },
  get showTimer() { return bool('showTimer', true); }, set showTimer(v) { set('showTimer', v); },
  /** The month ("2026-11") whose Your month card on Me was put away with its × (month-card.js). */
  get monthPutAway() { return get('monthPutAway', ''); }, set monthPutAway(v) { set('monthPutAway', v); },
  get sound() { return bool('sound', true); }, set sound(v) { set('sound', v); },
  /** Volume sliders, 0-100: sound effects and the background music. Unset means 50 on both, the levels Michael picked
   *  (2026-12-02; sound.js turns a slider into loudness); only a moved slider is saved. */
  get sfxVolume() { return Math.max(0, Math.min(100, int('sfxVolume', 50))); }, set sfxVolume(v) { set('sfxVolume', Math.round(v)); },
  /** Saved as 'musicLevel'. */
  get musicVolume() { return Math.max(0, Math.min(100, int('musicLevel', 50))); },
  set musicVolume(v) { set('musicLevel', Math.round(v)); },
  get haptics() { return bool('haptics', true); }, set haptics(v) { set('haptics', v); },
  /** Web only: send stats, page speed and errors to Firebase (firebase-web.js). Off to start if the browser sends Global Privacy Control. */
  get webStats() { return bool('webStats', !(typeof navigator !== 'undefined' && navigator.globalPrivacyControl)); }, set webStats(v) { set('webStats', v); },
  get keepAwake() { return bool('keepAwake', true); }, set keepAwake(v) { set('keepAwake', v); },
  get noHints() { return bool('noHints', false); }, set noHints(v) { set('noHints', v); },
  /** Bigger, darker words everywhere (Settings; on to start, Michael 2026-12-26; ui.js applyTheme). */
  get bigWords() { return bool('bigWords', true); }, set bigWords(v) { set('bigWords', v); },
  get plainNumbers() { return bool('plainNumbers', false); }, set plainNumbers(v) { set('plainNumbers', v); },
  /** The pencil in use: a number, a pattern's shade in it (pencils.js). A shade that isn't yours reads as the pattern's own colour. */
  get pencil() { const p = int('pencil', 0), mine = p < 100 ? [] : ownedPencils(this.owned); return p < 100 || mine.includes(p) ? p : mine.includes(pencilBase(p)) ? pencilBase(p) : 0; },
  set pencil(v) {
    set('pencil', v);
    const base = pencilBase(v);
    const root = colourRoot(base), m = shadeMap(), keep = () => set('pencilShade', Object.entries(m).map(([b, s]) => b + ':' + s).join(','));
    // (A month's pencil in a pass colour is remembered by that colour's own number, 500 and up; a shade's number is under 100.)
    if (canShade(base)) { m[base] = pencilShade(v); if (root !== base) m[root] = v; keep(); } else if (isPlain(base)) set('pencilPlain', base); // (Starry, a colour of Glimmer with shades of its own, is remembered on Glimmer's tile by its whole number)
    else if (root !== base || m[base]) { m[root] = root === base ? 0 : base; keep(); }
  },
  /**
   * Pattern [base] in the shade it last wore (saved as 'pencilShade', "130:6,117:2"), if that shade is still yours.
   * A month's pencil comes in the pass colour it last wore ("300:501"), or in the first colour of it that is yours.
   */
  shadeOn(base) {
    const s = shadeMap()[base] || 0, n = s >= 100 ? s : base + 1000 * s, mine = ownedPencils(this.owned);
    const kin = family(base, this.owned);
    return mine.includes(n) && colourRoot(n) === base ? n : mine.includes(base) ? base : kin.find(m => mine.includes(m)) || kin[0];
  },
  /** The plain pencil last worn (saved as 'pencilPlain'), for the Shop's Plain tile. */
  get plainPencil() { const p = int('pencilPlain', 0); return ownedPencils(this.owned).includes(p) && isPlain(p) ? p : 0; },
  /** The ping feeling your next ping carries ('' = plain rings); only one you own counts. */
  /** The set of pings brought to a game (picked in the store), and the one last sent from it. */
  get pingPack() { return pingPackInUse(this.owned, get('pingPack', 'basic')).id; }, set pingPack(v) { set('pingPack', v); },
  get pingKind() { return pingFrom(get('pingKind', '')).kind; }, set pingKind(v) { set('pingKind', v); }, // every set has every feeling; an old drawing's key reads as its feeling
  /** The Guess and Tint sketch on the room board being played ({ k, g, t } as text, game.js): this phone's only. */
  get roomSketch() { return get('roomSketch', '') || ''; }, set roomSketch(v) { set('roomSketch', v || null); },
  get doodleTipSeen() { return bool('doodleTipSeen', false); }, set doodleTipSeen(v) { set('doodleTipSeen', v); },
  get makeTipSeen() { return bool('makeTipSeen', false); }, set makeTipSeen(v) { set('makeTipSeen', v); },
  get pingTipSeen() { return bool('pingTipSeen', false); }, set pingTipSeen(v) { set('pingTipSeen', v); },
  /** The win's three parts in use (wins.js): { trace, fill, show }; only what you own counts, else the free one. */
  get win() { return winLook(this.owned, { trace: get('winTrace', ''), fill: get('winFill', ''), show: get('winShow', '') }); },
  /** Picks one part: [slot] is 'trace', 'fill' or 'show'. */
  setWin(slot, id) { if (['trace', 'fill', 'show'].includes(slot)) set('win' + slot[0].toUpperCase() + slot.slice(1), id); },
  /** The sticker on your win card and friend card (stickers.js): its id, or 'none'; only one you own counts. */
  get sticker() { return stickerInUse(this.owned, get('sticker', 'none')).id; }, set sticker(v) { set('sticker', v); },
  /** The Shop's dice that are on (any-look.js): the kinds of look that change with each new board, e.g. ['pencil', 'paper']. */
  get anyLook() { return get('anyLook', '').split(',').filter(k => LOOK_KINDS.includes(k)); },
  // (Any single die, on or off, or a thing picked by hand, which turns its die off, also turns Any look off.)
  setAnyLook(kind, on) { if (LOOK_KINDS.includes(kind)) { set('anyLook', LOOK_KINDS.filter(k => (k === kind ? on : this.anyLook.includes(k))).join(',')); this.anyLooks = false; } },
  /** The hearted looks (the Shop's hearts): { kind: [values as text] }, e.g. { pencil: ['3', '104'], paper: ['mint'] }.
   *  Saved as "pencil:3,pencil:104,paper:mint"; a die that is on rolls among a kind's hearts when it has any (any-look.js). */
  get favLook() {
    const out = {};
    for (const f of get('favLook', '').split(',')) { const i = f.indexOf(':'), k = f.slice(0, i), v = f.slice(i + 1); if (i > 0 && v && LOOK_KINDS.includes(k)) (out[k] ||= []).push(v); }
    return out;
  },
  /** Hearts all of [values] (on) or none of them. */
  setFavs(kind, values, on) { for (const v of values) if (this.isFav(kind, v) !== on) this.toggleFav(kind, v); },
  isFav(kind, value) { return (this.favLook[kind] || []).includes(String(value)); },
  /** Hearts or un-hearts one look. Returns true when it is a favourite now. */
  toggleFav(kind, value) {
    if (!LOOK_KINDS.includes(kind) || /[,:]/.test(String(value))) return false;
    const favs = this.favLook, v = String(value), on = !(favs[kind] || []).includes(v);
    favs[kind] = on ? [...(favs[kind] || []), v] : favs[kind].filter(x => x !== v);
    set('favLook', LOOK_KINDS.flatMap(k => (favs[k] || []).map(x => k + ':' + x)).join(','));
    return on;
  },
  /** Everything worn now, by kind (looks.js). */
  get wearing() { return { pencil: this.pencil, paper: this.background, ...this.win, sticker: this.sticker, pings: this.pingPack }; },
  /** The saved looks (the Shop's looks row, shop-looks.js; looks.js): [{ n: name, pencil, paper, trace, fill, show, sticker, pings }], six at most. */
  get looks() { return readLooks(get('looks', '')); },
  /** Which saved look is worn now, or -1. */
  get lookWorn() { return lookWorn(this.looks, this.wearing); },
  /** A name fit for a look: trimmed and short; '' when it has a rude word. An empty name becomes "Look N". */
  lookName(name) { const n = String(name || '').trim().slice(0, LOOK_NAME_MAX); return rude(n) ? '' : n || freeLookName(this.looks); },
  /** Keeps what is worn as a look: a new one called [name], or over look [at] (its name stays unless [name] is given). False when it can't. */
  saveLook(name, at = -1) {
    const looks = this.looks, n = at >= 0 && !name ? looks[at]?.n : this.lookName(name);
    if (!n || (at < 0 ? looks.length >= LOOKS_MAX : !looks[at])) return false;
    const look = { n, ...this.wearing };
    if (at < 0) looks.push(look); else looks[at] = look;
    set('looks', writeLooks(looks));
    return true;
  },
  renameLook(at, name) { const looks = this.looks, n = this.lookName(name); if (!looks[at] || !n) return false; looks[at].n = n; set('looks', writeLooks(looks)); return true; },
  removeLook(at) { const looks = this.looks; if (!looks[at]) return false; looks.splice(at, 1); set('looks', writeLooks(looks)); if (looks.length < 2) this.anyLooks = false; return true; },
  /** Puts on every part of saved look [at]. A part that is no longer yours falls back to the plain one, as always. */
  wearLook(at) {
    const l = this.looks[at];
    if (!l) return false;
    this.pencil = l.pencil; this.background = l.paper; this.sticker = l.sticker; this.pingPack = l.pings;
    for (const k of ['trace', 'fill', 'show']) this.setWin(k, l[k]);
    return true;
  },
  /** Any look (the die on the Shop's looks row): each new board wears another saved look. Needs two looks. */
  get anyLooks() { return bool('anyLooks', false); }, set anyLooks(v) { set('anyLooks', !!v); },
  /** A new board: puts on another look of yours for every die that is on (not the kinds in [skip], and not a value in
   *  [taken], e.g. { pencil: [3, 104] }, while another is free). True when something changed. */
  rollLook(skip = [], taken = {}) {
    // Any look takes over from the single dice: a whole saved look, all at once. (A room's first board comes with
    // [skip]: the look was rolled on the way in, so it stays.)
    if (this.anyLooks && this.looks.length > 1) {
      if (skip.length) return false;
      return this.wearLook(rollSavedLook(this.looks, this.wearing, Math.random, taken.pencil || []));
    }
    const kinds = this.anyLook.filter(k => !skip.includes(k));
    if (!kinds.length) return false;
    const got = rollLook(kinds, this.owned, { pencil: this.pencil, paper: this.background, ...this.win, sticker: this.sticker, pings: this.pingPack }, Math.random, taken, this.favLook);
    for (const [k, v] of Object.entries(got)) {
      if (k === 'pencil') this.pencil = v; else if (k === 'paper') this.background = v; else if (k === 'sticker') this.sticker = v;
      else if (k === 'pings') this.pingPack = v; else this.setWin(k, v);
    }
    return Object.keys(got).length > 0;
  },
  /** 'system' | 'day' | 'night' */
  get theme() { const t = get('theme', 'system'); return ['system', 'day', 'night'].includes(t) ? t : 'system'; },
  set theme(v) { set('theme', v); },
  get lastShape() { return Shape.fromName(get('lastShape', 'SQUARE')); },
  set lastShape(v) { set('lastShape', v.name); },
  /** Play again with a random tile shape / outline (the dice picks on home). lastShape + lastSize stay the size to aim for. */
  get randomTiling() { return bool('randTiling', false); }, set randomTiling(v) { set('randTiling', v); },
  get randomOutline() { return bool('randOutline', false); }, set randomOutline(v) { set('randOutline', v); },
  get lastSize() {
    const sh = this.lastShape;
    const k = sh === Shape.SQUARE ? 'lastSize' : 'lastSize_' + sh.name;
    const v = get(k, null);
    const sizes = Boards.sizes(sh);
    return sizes.includes(v) ? v : (Boards.defaultSize ? Boards.defaultSize(sh) : sizes[1]);
  },
  /** Has the player picked a size for the shape picked now? (Else lastSize is the shape's usual one.) */
  get lastSizeKept() { const sh = this.lastShape; return Boards.sizes(sh).includes(get(sh === Shape.SQUARE ? 'lastSize' : 'lastSize_' + sh.name, null)); },
  set lastSize(v) { const sh = this.lastShape; set(sh === Shape.SQUARE ? 'lastSize' : 'lastSize_' + sh.name, v); },
  /** The single-player mode Start drawing plays (modes.js: 'puzzle', 'doodle', 'picture'). A phone that had home's old Doodle word
   *  on (2026-12-16 to 12-24, the 'doodle' key) starts in Doodle. */
  get mode() { return get('mode', null) || (bool('doodle', false) ? 'doodle' : 'puzzle'); }, set mode(v) { set('mode', v); },
  get lastDifficulty() { const d = get('lastDiff', 'EASY'); return DIFFS.includes(d) ? d : 'EASY'; },
  set lastDifficulty(v) { set('lastDiff', v); },
  get tutorialStep() { return int('tutorialStep', 0); }, set tutorialStep(v) { set('tutorialStep', v); },
  /** Lessons finished, as a bit per lesson. */
  lessonDone(i) { return (int('lessonsDone', 0) >> i) & 1; },
  markLessonDone(i) { set('lessonsDone', int('lessonsDone', 0) | (1 << i)); },
  /** The tricks notebook (tricks.js): the ids of the pages found, and of the ones already looked at in Learn. */
  tricks() { return String(get('tricks', '') || '').split(',').filter(Boolean); },
  addTricks(ids) { set('tricks', [...this.tricks(), ...ids].join(',')); },
  /** The last boards that added a page (short names, tricks.js): a board adds one at most, also when it is continued. */
  trickBoards() { return String(get('trickBoards', '') || '').split(',').filter(Boolean); },
  addTrickBoard(key) { set('trickBoards', [...this.trickBoards().filter(k => k !== key), key].slice(-20).join(',')); },
  tricksSeen() { return String(get('tricksSeen', '') || '').split(',').filter(Boolean); },
  markTricksSeen(ids) { const seen = this.tricksSeen(), now = ids.filter(id => !seen.includes(id)); if (now.length) set('tricksSeen', [...seen, ...now].join(',')); },
  /** Said no to Play Games' sign-in when the app offered it: not offered again at start (the Me card still can). */
  get gamesDeclined() { return bool('gamesDeclined', false); }, set gamesDeclined(v) { set('gamesDeclined', v); },
  /** Play's sign-in has been opened by itself at start once already (on this phone): never again, yes or no. */
  get gamesOffered() { return bool('gamesOffered', false); }, set gamesOffered(v) { set('gamesOffered', v); },
  get seenIntro() { return bool('seenIntro', false); }, set seenIntro(v) { set('seenIntro', v); },
  /** Home's walkthrough (home-tour.js): due from a first launch with nothing solved, and done once it has shown. */
  get tourDue() { return bool('tourDue', false); }, set tourDue(v) { set('tourDue', v); },
  get tourDone() { return bool('tourDone', false); }, set tourDone(v) { set('tourDone', v); },

  /** Ads (production app only, ads.js): puzzles finished since the last video, and when that video played (ms). */
  /** How far a new player's Next puzzle has stepped up (step-up.js): 0, 1, then 2 = done. */
  get stepUp() { return int('stepUp', 0); }, set stepUp(v) { set('stepUp', v); },
  get adWins() { return int('adWins', 0); }, set adWins(v) { set('adWins', v); },
  get adLast() { return int('adLast', 0); }, set adLast(v) { set('adLast', v); },
  get adDoubles() { return int('adDoubles', 0); }, set adDoubles(v) { set('adDoubles', v); }, // 2x points videos on adDoubleDay
  get adDoubleDay() { return int('adDoubleDay', 0); }, set adDoubleDay(v) { set('adDoubleDay', v); },
  /** When the last 2x video that paid the least (ads_double_min) was watched, as freeVideoAt: the phone's clock and bootMs (or -1). */
  get adDoubleAt() { const [w, b] = (get('adDoubleAt', '') || '').split(','); return { wall: Number(w) || 0, boot: b == null || b === '' ? -1 : Number(b) }; },
  set adDoubleAt(v) { set('adDoubleAt', `${Math.round(v.wall || 0)},${v.boot == null || v.boot < 0 ? -1 : Math.round(v.boot)}`); },
  /** The 3x3 wins that paid in the last hour (tiny-cap.js), each as adDoubleAt: "wall,boot;wall,boot", oldest first. */
  get tinyPaid() { return (get('tinyPaid', '') || '').split(';').filter(Boolean).map(x => { const [w, b] = x.split(','); return { wall: Number(w) || 0, boot: b == null || b === '' ? -1 : Number(b) }; }); },
  set tinyPaid(v) { set('tinyPaid', v.map(t => `${Math.round(t.wall || 0)},${t.boot == null || t.boot < 0 ? -1 : Math.round(t.boot)}`).join(';')); },

  /** Android app: how Play together connects, 'online' or 'nearby'. */
  /** Online rooms you host: shown in everyone's open-rooms list (default) or private (code only). */
  get mpOpen() { return get('mpOpen', 'true') !== 'false'; }, set mpOpen(v) { set('mpOpen', v ? 'true' : 'false'); },
  get mpVia() { return get('mpVia', 'online') === 'nearby' ? 'nearby' : 'online'; }, set mpVia(v) { set('mpVia', v === 'nearby' ? 'nearby' : 'online'); },
  // A name with a rude word in it is never kept (words.js); the name field says "Try another name."
  get playerName() { const n = (get('playerName', '') || '').slice(0, 20); return rude(n) ? '' : n; }, set playerName(v) { const n = String(v || '').slice(0, 20); if (!rude(n)) set('playerName', n); },
  /** Friends, asks and people you played with (friends.js keeps it; JSON). */
  /** Puzzles players make (made.js): this phone's book of them, and the loop being drawn on the maker's board. */
  get madeRaw() { return get('made', '') || ''; }, set madeRaw(v) { set('made', v); },
  get makeDraft() { return get('makeDraft', '') || ''; }, set makeDraft(v) { set('makeDraft', v || null); },
  get friendsRaw() { return get('friends', '') || ''; }, set friendsRaw(v) { set('friends', v); },
  /** Settings' Friend requests: off = asks to be friends aren't shown and players here get no Add for you (friends.js). */
  get friendAsks() { return bool('friendAsks', true); }, set friendAsks(v) { set('friendAsks', v); },
  /** Settings' Show my numbers to friends: off = friends get no numbers (they forget the ones they had; friends.js). */
  get shareStats() { return bool('shareStats', true); }, set shareStats(v) { set('shareStats', v); },
  /** Friends who are on see what I am playing now (playing-now.js). Off: only "here". */
  get sharePlaying() { return bool('sharePlaying', true); }, set sharePlaying(v) { set('sharePlaying', v); },
  /** Settings' Show me in Online now (online.js): off = counted in "N players are on now" but not listed, and asked by nobody. */
  get showOnline() { return bool('showOnline', true); }, set showOnline(v) { set('showOnline', v); },
  /** Settings' Invites from anyone: people on Online now may ask this player to play (online.js). */
  get strangerAsks() { return bool('strangerAsks', true); }, set strangerAsks(v) { set('strangerAsks', v); },
  /** Settings' Game invites (Android): friends' invites ring this phone with the game closed (invite-push.js). */
  get gameInvites() { return bool('gameInvites', true); }, set gameInvites(v) { set('gameInvites', v); },
  /** Pictures (picture-book.js): which pieces are solved, and the pieces left half drawn besides the slot's (this phone's own). */
  get pictureNow() { return get('pictureNow', '') || ''; }, set pictureNow(v) { set('pictureNow', v || null); }, // the picture on home (picture-page.js)
  get picturesRaw() { return get('pictures', '') || ''; }, set picturesRaw(v) { set('pictures', v); },
  get pictureStash() { return get('pictureStash', '') || ''; }, set pictureStash(v) { set('pictureStash', v || null); },
  /** This phone's sealed push address (given to friends only) and a short hash of the token it was made for. Per phone. */
  get pushHandle() { return get('pushHandle', '') || ''; }, set pushHandle(v) { set('pushHandle', v || null); },
  get pushFor() { return get('pushFor', '') || ''; }, set pushFor(v) { set('pushFor', v || null); },
  /** What this phone last left in its friends' push boxes (invite-push.js fillBoxes): { s: address + friend keys, at }. Per phone. */
  get pushBoxed() { try { return JSON.parse(get('pushBoxed', 'null')) || null; } catch (_) { return null; } }, set pushBoxed(v) { set('pushBoxed', v ? JSON.stringify(v) : null); },
  /** The Friends page asked once whether invites may ring the phone. */
  get pushAsked() { return bool('pushAsked', false); }, set pushAsked(v) { set('pushAsked', v); },
  /**
   * The daily reminder (daily-remind.js, Android app), all per phone (cloud.js NOT_IN_CLOUD): on (only after a yes),
   * the hour picked in Settings ('' = when they usually play), asked once on a win card, the last daily solve hours,
   * reminders let pass in a row, when they were last counted (ms), the last day one was tapped, the plan handed to the app, and "turned itself off".
   * (Different keys from the reminders removed in PR #114, so those players start with it off.)
   */
  get dailyRemind() { return bool('dailyRemind', false); }, set dailyRemind(v) { set('dailyRemind', v); },
  get dailyRemindHour() { return get('dailyRemindHour', '') || ''; }, set dailyRemindHour(v) { set('dailyRemindHour', v === '' || v == null ? null : v); },
  get dailyRemindAsked() { return bool('dailyRemindAsked', false); }, set dailyRemindAsked(v) { set('dailyRemindAsked', v); },
  get dailyHours() { try { const a = JSON.parse(get('dailyHours', '[]')); return Array.isArray(a) ? a.filter(Number.isInteger).slice(-7) : []; } catch (e) { return []; } },
  set dailyHours(v) { set('dailyHours', JSON.stringify(v)); },
  get dailyRemindIgnored() { return Math.max(0, int('dailyRemindIgnored', 0)); }, set dailyRemindIgnored(v) { set('dailyRemindIgnored', v); },
  get dailyRemindSeen() { return Math.max(0, int('dailyRemindSeen', 0)); }, set dailyRemindSeen(v) { set('dailyRemindSeen', v); },
  get dailyRemindPlan() { try { const a = JSON.parse(get('dailyRemindPlan', '[]')); return Array.isArray(a) ? a.slice(0, 31) : []; } catch (e) { return []; } },
  set dailyRemindPlan(v) { set('dailyRemindPlan', JSON.stringify(v)); },
  get dailyRemindTapped() { return get('dailyRemindTapped', '') || ''; }, set dailyRemindTapped(v) { set('dailyRemindTapped', v); },
  get dailyRemindQuiet() { return bool('dailyRemindQuiet', false); }, set dailyRemindQuiet(v) { set('dailyRemindQuiet', v); },
  /** Random id for this browser, so a host can give a returning player their seat back. */
  get installId() {
    // Kept in memory too, so it stays the same for this visit even where storage is blocked.
    let id = memInstallId || get('installId', null);
    if (!id) { id = Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 8); set('installId', id); }
    memInstallId = id;
    return id;
  },

  /**
   * Unfinished games, one per slot (SLOTS: today's daily, the last free puzzle, the last lesson, the last piece of a picture), so starting one
   * never wipes another. Each slot: game (Game.saveString), mode, tl (timelapse so far), taps (taps.js packTaps),
   * guess (the Guess pen's sketch), tint (the Tint pen's shaded squares, tint.js), made (a player-made puzzle's token, made.js; or a picture's piece, pictures.js pieceKey),
   * at (ms, when last saved).
   */
  slot(name) {
    const k = SLOT_KEYS[name];
    if (!k) return null;
    const game = get(k, null) || null;
    if (!game) return null;
    return { game, mode: get(k + 'Mode', name === 'free' ? 'free' : name === 'lesson' ? 'tutorial' : name) || 'free',
      tl: get(k + 'Tl', null) || null, taps: get(k + 'Taps', null) || null, guess: get(k + 'Guess', null) || '', tint: get(k + 'Tint', null) || '', made: get(k + 'Made', null) || '', at: int(k + 'At', 0) };
  },
  writeSlot(name, { game, mode, tl = null, taps = null, guess = '', tint = '', made = '' }) {
    const k = SLOT_KEYS[name];
    if (!k) return;
    set(k, game); set(k + 'Mode', mode); set(k + 'Tl', tl); set(k + 'Taps', taps); set(k + 'Guess', guess || null); set(k + 'Tint', tint || null); set(k + 'Made', made || null); set(k + 'At', Date.now());
  },
  clearSlot(name) {
    const k = SLOT_KEYS[name];
    if (!k) return;
    for (const f of ['', 'Mode', 'Tl', 'Taps', 'Guess', 'Tint', 'Made', 'At']) set(k + f, null);
  },
  /** Clears every slot holding this puzzle (its code with the shape, encode(true)): a solved game is done everywhere. */
  clearSlotsFor(code) {
    for (const name of SLOTS) { const s = get(SLOT_KEYS[name], null); if (s && s.startsWith(code)) this.clearSlot(name); }
  },
  get timelapses() { return get('timelapses', '') || ''; }, set timelapses(v) { set('timelapses', v); },

  solved(d) { return int('solved_' + d, 0); },
  best(size, d) { return int(`best_${size}_${d}`, 0); },
  totalTime(d) { return int('time_' + d, 0); },
  get dailyStreak() { return this.rainUse.alive ? int('dailyStreak', 0) : 0; },
  /** The day a rain day last kept the streak ('' if never). */
  get rainDay() { return get('rainDay', '') || ''; },
  /** Is a rain day free for [day] (none used in the week before it)? */
  rainReady(day = today()) { const r = this.rainDay; return !r || daysBetween(r, day) >= RAIN_EVERY; },
  /** Saved-up rain days (one at most by default, `rain_spare_max`): earned by a full week of dailies in a row. */
  get rainSpare() { return Math.min(int('rainSpare', 0), tune('rain_spare_max')); },
  /** What keeps the streak today (rainPlan): { alive, missed, weekly, spare }. */
  get rainUse() { return rainPlan(today(), get('dailyLast', '') || '', this.rainDay, this.rainSpare); },
  /** Rain days free to use from today on: the week's one and the saved-up ones. */
  get rainHeld() { return (this.rainReady() ? 1 : 0) + this.rainSpare; },
  /** One or two dailies were missed and rain days cover them: the streak lives on. */
  get rainCovers() { const u = this.rainUse; return u.alive && u.missed > 0; },
  get bestStreak() { return int('bestStreak', 0); },
  /** The streak as saved, even when it no longer counts (visits.js tells the stats when one was lost). */
  get savedStreak() { return int('dailyStreak', 0); },
  // Visits (visits.js), this phone only: the last day the game was opened, how many days it was opened on, and the
  // dailyLast a lost streak was already reported for.
  get lastOpen() { return get('lastOpen', '') || ''; }, set lastOpen(v) { set('lastOpen', v); },
  get daysPlayed() { return int('daysPlayed', 0); }, set daysPlayed(v) { set('daysPlayed', v); },
  /** The day of the last Welcome back gift (welcome.js). */
  get welcomeLast() { return get('welcomeLast', '') || ''; }, set welcomeLast(v) { set('welcomeLast', v); },
  get streakLostFor() { return get('streakLostFor', '') || ''; }, set streakLostFor(v) { set('streakLostFor', v); },
  /** Today's daily is done: the last one was today, or tomorrow where the phone was then (a flight west, DLY-31). */
  get dailyDoneToday() { const l = get('dailyLast', '') || '', t = today(); return l === t || (!!l && daysBetween(t, l) === 1); },
  /** The day the last daily was solved ('YYYY-MM-DD', '' if never). */
  get dailyLastDay() { return get('dailyLast', '') || ''; },
  get noHintWins() { return int('noHintWins', 0); },
  /** Points earned so far (see points.js). */
  get points() { return int('points', 0); },
  addPoints(n) {
    const add = Math.max(0, Math.round(n));
    set('points', this.points + add);
    if (add) gamesEvent('points_earned', add); // Play Games' Points earned counter (play-stats.js)
    return this.points;
  },

  /** Puzzles already paid for (their share codes, oldest first). A puzzle pays once per device, so replays never earn again. */
  get paid() { return (get('paid', '') || '').split(' ').filter(Boolean); },
  isPaid(code) { return !!code && this.paid.includes(String(code)); },
  /**
   * Play together boards this phone finished (co-op won, or this phone's own loop closed in versus), once per puzzle:
   * they count toward the unlock path (unlocks.js) but not the numbers on Me. `roomCounted` keeps their codes.
   */
  get roomSolved() { return int('roomSolved', 0); },
  noteRoomSolve(code) {
    if (!code) return false;
    const done = (get('roomCounted', '') || '').split(' ').filter(Boolean);
    if (done.includes(String(code))) return false;
    set('roomCounted', [...done, String(code)].slice(-PAID_MAX).join(' '));
    set('roomSolved', this.roomSolved + 1);
    return true;
  },
  markPaid(code) {
    if (!code) return;
    const rest = this.paid.filter(c => c !== String(code));
    set('paid', [...rest, String(code)].slice(-PAID_MAX).join(' '));
  },

  // The store (cosmetics.js). `points` only ever goes up (it is the leaderboard total); what is spent is kept apart,
  // and so are points bought from Google Play (purchases.js): they can be spent but never count towards the total.
  get spent() { return int('spent', 0); },
  /** Points to spend: earned plus bought, less spent. */
  get balance() { return Math.max(0, this.rawBalance); },
  /** The balance before it is shown: below 0 when a refund took back points that were already spent (refunds.js). */
  get rawBalance() { return this.points + this.boughtPoints + this.freePoints + this.testPoints + this.priceBack + spendSums().points + this.forgivenPoints - this.spent; },
  /**
   * What a refund left owing that nothing could be taken back for (buys from before the receipts) is forgiven, once per
   * refunded purchase (Michael, 2026-12-25, after a test chargeback left him stuck at 0: "Forgive what can't be taken
   * back"; ADS-46, docs/refunds.md). Kept as token=points; the saved game joins both phones' lists, the larger per token.
   */
  get forgiven() {
    const out = {};
    for (const x of String(get('forgiven', '') || '').split(' ')) { const i = x.lastIndexOf('='); if (i > 0) { const t = x.slice(0, i), n = +x.slice(i + 1) || 0; out[t] = Math.max(out[t] || 0, n); } }
    return out;
  },
  get forgivenPoints() { return Object.values(this.forgiven).reduce((n, v) => n + v, 0); },
  forgive(token, n) {
    n = Math.round(n);
    if (!token || /[\s=]/.test(token) || n <= 0 || token in this.forgiven) return false;
    set('forgiven', [...Object.entries(this.forgiven).map(([t, v]) => `${t}=${v}`), `${token}=${n}`].join(' '));
    return true;
  },
  /**
   * Receipts for what points bought, oldest first ({ k, t, id, more, c }; spend-log.js), and the keys of those taken
   * back after a refund (take-back.js). A thing taken back is no longer owned, and its price is given back.
   */
  get spends() { return spendSums().spends; },
  get takenBack() { return spendSums().keys; },
  logSpend(t, id, more, c) {
    const e = spendEntry({ k: spendKey(), t, id, more, c });
    if (e) set('spendLog', [...String(get('spendLog', '') || '').split(' ').filter(Boolean), e].slice(-SPEND_MAX).join(' '));
  },
  takeBackSpend(k) { if (k && !/\s/.test(k) && !this.takenBack.includes(k)) set('takenBack', [...this.takenBack, k].join(' ')); },
  /** Event points taken back from event [id] after a refund, less the event points its taken-back things gave back. */
  eventTakenBack(id) { const t = spendSums(); return (t.trades[id] || 0) - (t.things[id] || 0); },
  /**
   * Points back for things bought before their price went down (cosmetics.js PRICE_WAS; Michael, 2026-12-10): worked
   * out from what was bought, so it is right on every phone and after a restore, and never given twice. `paidNow`
   * lists the ones bought since, at today's price.
   */
  get priceBack() { return shopOn() ? priceCredit(this.bought, this.paidNow) : 0; },
  get paidNow() { return (get('paidNow', '') || '').split(',').filter(Boolean); },
  /**
   * The Shop's free points (shop-free.js): spendable, never part of the total. What was collected today is `freeDay`,
   * 'YYYY-MM-DD:track' (the day's one collect; the name is from the 7 day track it was until 2026-12-15, and before that
   * the shelves' names: 'YYYY-MM-DD:pencils,buy'); `freeVisits` counts those collects in all (it was the track's place).
   */
  get freePoints() { return int('freePoints', 0); },
  get freeVisits() { return int('freeVisits', 0); },
  get freeTaken() { const [d, s] = (get('freeDay', '') || '').split(':'); return d === today() ? (s || '').split(',').filter(Boolean) : []; },
  takeFree(spot, n) {
    const got = this.freeTaken;
    if (got.includes(spot) || !(n > 0)) return false;
    set('freeDay', today() + ':' + [...got, spot].join(','));
    set('freePoints', this.freePoints + Math.round(n));
    if (spot === 'track') set('freeVisits', this.freeVisits + 1);
    return true;
  },
  /** More free points for a video (shop-free.js): added to the free points, any number of times a day. */
  addFreePoints(n) { if (n > 0) set('freePoints', this.freePoints + Math.round(n)); },
  /** When the last free-points video was watched: the phone's clock (ms) and the time since the phone started (bootMs, or -1). */
  get freeVideoAt() { const [w, b] = (get('freeVideoAt', '') || '').split(','); return { wall: Number(w) || 0, boot: b == null || b === '' ? -1 : Number(b) }; },
  set freeVideoAt(v) { set('freeVideoAt', `${Math.round(v.wall || 0)},${v.boot == null || v.boot < 0 ? -1 : Math.round(v.boot)}`); },
  /**
   * Free points tester builds once gave (up to 10,000): spendable, never part of the leaderboard total. Nothing gives
   * them any more (Michael, 2026-12-12, audit 6 e3); what a tester still holds stays.
   */
  get testPoints() { return int('testPoints', 0); },
  /** Points bought from Google Play (Play Store app only). */
  /**
   * Points bought from Google Play (Play Store app only): the sum of the receipt list (buyLog), plus what was bought
   * before the list existed (boughtBefore). The saved game joins both phones' lists, so packs bought on two phones
   * add up (ADS-37). Never less than the plain counter 'boughtPoints', which is still written for older releases.
   */
  get boughtPoints() { return Math.max(0, this.boughtGross - this.buyLog.filter(r => this.voided.includes(r.token)).reduce((n, r) => n + r.points, 0)); },
  /** Every pack ever paid for, refunded ones too: what the plain counter keeps, so a phone on an older release adds no refund back. */
  get boughtGross() {
    const before = int('boughtBefore', null);
    const fromLog = before === null ? 0 : before + this.buyLog.reduce((n, r) => n + r.points, 0);
    return Math.max(int('boughtPoints', 0), fromLog);
  },
  /**
   * Purchase tokens Google Play refunded or charged back (refunds.js, docs/refunds.md): their packs no longer count, and
   * a pass bought with one is no longer the player's. The saved game joins both phones' lists, so it stays taken back.
   */
  get voided() { return (get('voided', '') || '').split(' ').filter(Boolean); },
  voidToken(token) {
    token = String(token || '');
    if (!token || /\s/.test(token) || this.voided.includes(token)) return false;
    set('voided', [...this.voided, token].join(' '));
    return true;
  },
  /** The month passes bought from Play: [{ token, ev }] (pass-buy.js), so a refund knows whose pass it was. */
  get passLog() {
    return String(get('passLog', '') || '').split(' ').map(x => { const i = x.lastIndexOf('='); return i > 0 ? { token: x.slice(0, i), ev: x.slice(i + 1) } : null; }).filter(Boolean);
  },
  logPass(token, ev) { if (token && ev && !/[\s=]/.test(token + ev) && !this.passLog.some(r => r.token === token)) set('passLog', [...this.passLog.map(r => `${r.token}=${r.ev}`), `${token}=${ev}`].join(' ')); },
  /** The receipt list: one {token, points} for each pack Play sold this player, on any of their phones. */
  get buyLog() {
    const out = [], seen = new Set();
    for (const x of String(get('buyLog', '') || '').split(' ')) {
      const i = x.lastIndexOf('=');
      const token = x.slice(0, i), points = parseInt(x.slice(i + 1), 10);
      if (i > 0 && points > 0 && !seen.has(token)) { seen.add(token); out.push({ token, points }); }
    }
    return out;
  },
  /** Play purchase tokens already turned into points, so a purchase Play sends twice only counts once. */
  get buyTokens() { return (get('buyTokens', '') || '').split(' ').filter(Boolean); },
  /** Adds [n] bought points for Play purchase [token]. Returns false when that purchase was already counted. */
  grantPoints(token, n) {
    token = String(token || '');
    if (!(n > 0) || this.voided.includes(token) || this.buyLog.some(r => r.token === token) || !this.useToken(token)) return false;
    if (int('boughtBefore', null) === null) set('boughtBefore', this.boughtGross); // the first receipt: keep what came before it
    set('buyLog', [...this.buyLog.map(r => `${r.token}=${r.points}`), `${token}=${Math.round(n)}`].join(' '));
    set('boughtPoints', this.boughtGross);
    return true;
  },
  /** Notes Play purchase [token] as used. Returns false when it was used before (or is no token at all). */
  useToken(token) {
    token = String(token || '');
    if (!token || /\s/.test(token) || this.buyTokens.includes(token)) return false;
    set('buyTokens', [...this.buyTokens, token].slice(-BUY_TOKENS_MAX).join(' '));
    return true;
  },
  /** Ids of the goods bought or given, in the order they came. */
  get bought() {
    if (!shopOn()) return []; // the web: kept in storage, never used
    const raw = get('owned', '');
    // A pack the store no longer sells (the old emoji pings): its points go back to the player, once.
    const back = retiredRefund(raw);
    if (back) { set('spent', Math.max(0, this.spent - back)); set('owned', parseOwned(raw).join(',')); }
    const gone = spendSums().gone; // taken back after a refund (take-back.js)
    return gone.size ? parseOwned(raw).filter(id => !gone.has(id)) : parseOwned(raw);
  },
  /**
   * Ids of the goods this player can wear: the bought ones, then what gift codes gave (`gifts`), then with Michael's
   * unlock on everything the Shop knows, gifts and event things too, whatever a later version adds (unlock.js). Codes
   * never write to the bought list, so nothing they give is paid or counted (goals.js counts `bought`).
   */
  get owned() {
    const mine = this.bought;
    if (!shopOn()) return mine;
    const given = this.gifts, all = this.unlockAll || given.includes('*');
    // The same list as long as nothing changed (the Shop asks for it for every tile): with everything unlocked it is
    // over a thousand ids, and building it again each time made the Shop crawl. Nobody changes the list they are given.
    const key = (all ? '*' : given.join(',')) + '|' + mine.join(',');
    if (ownedKey === key) return ownedList;
    const more = all ? EVERY_GOOD() : given.filter(id => goodById(id)), have = new Set(mine);
    ownedKey = key; ownedList = Object.freeze([...mine, ...more.filter(id => !have.has(id))]);
    return ownedList;
  },
  /** Michael's unlock code is on (this phone only: the key is not in the cloud save, cloud.js NOT_IN_CLOUD). */
  get unlockAll() { return bool('unlockAll', false); },
  /**
   * What gift codes gave: good ids, or '*' for everything. Kept for good and in the cloud save. An id this version
   * doesn't know is kept too (a newer release's good), so it shows once the app knows it.
   */
  get gifts() { return (get('gifts', '') || '').split(',').filter(id => id === '*' || GIFT_ID.test(id)); },
  /** Ids of the codes used on this phone, so each works once (the last UNLOCK_USED_MAX). */
  get unlockUsed() { return (get('unlockUsed', '') || '').split(' ').filter(Boolean); },
  /** Marks code [id] used here. False when it was used before (or isn't a code id). */
  useCode(id) {
    id = String(id || '');
    if (!/^[A-Z2-9]{10}$/.test(id) || this.unlockUsed.includes(id)) return false;
    set('unlockUsed', [...this.unlockUsed, id].slice(-UNLOCK_USED_MAX).join(' '));
    return true;
  },
  /** Turns the unlock on with code [id] (checked by unlock.js readCode first). False when that code was used before. */
  unlockWith(id) {
    if (!this.useCode(id)) return false;
    set('unlockAll', true);
    return true;
  },
  /** Keeps what gift code [id] gives ([ids], or ['*']). False when that code was used before. */
  giftWith(id, ids) {
    ids = (ids || []).filter(g => g === '*' || GIFT_ID.test(g));
    if (!ids.length || !this.useCode(id)) return false;
    const now = this.gifts;
    set('gifts', [...now, ...ids.filter(g => !now.includes(g))].join(','));
    return true;
  },
  /** Turns the unlock off again: back to what was bought and given. Used codes stay used. */
  lockAgain() { set('unlockAll', null); },
  /** Gives a good for free (an achievement's gift, goals.js). */
  grant(id) {
    if (!id || !goodById(id)) return false;
    const owned = parseOwned(get('owned', ''));
    if (!owned.includes(id)) set('owned', [...owned, id].join(','));
    return true;
  },
  /** Buys a good at [price] regular points, whatever the Shop asks (an event's legendary, events.js). Returns true when bought. */
  buyFor(id, price) {
    if (!shopOn() || !goodById(id) || !(price > 0)) return false;
    if (this.owned.includes(id) || this.balance < price) return false;
    set('spent', this.spent + Math.round(price));
    gamesEvent('points_spent', Math.round(price));
    this.logSpend('good', id, '', price);
    set('owned', [...parseOwned(get('owned', '')).filter(x => x !== id), id].join(','));
    return true;
  },
  /** Spends [n] regular points on something that is not a good (an event's points, events.js trade). Returns true when paid. */
  spendPoints(n) {
    if (!shopOn() || !Number.isInteger(n) || n <= 0 || this.balance < n) return false;
    set('spent', this.spent + n);
    gamesEvent('points_spent', n);
    return true;
  },
  /** Something saved outside these keys changed (goals.js): back it up and send it to the cloud. */
  touch() { progressChanged(); },
  /** Buys a good with points. Returns true when bought. */
  buy(id) {
    if (!shopOn()) return false;
    if (!canBuy(id, this.balance, this.owned).ok) return false;
    set('spent', this.spent + goodById(id).price);
    gamesEvent('points_spent', goodById(id).price);
    if (PRICE_WAS[id] && !this.paidNow.includes(id)) set('paidNow', [...this.paidNow, id].join(','));
    this.logSpend('good', id, '', goodById(id).price);
    set('owned', [...parseOwned(get('owned', '')).filter(x => x !== id), id].join(','));
    return true;
  },

  /** The paper in use (an id from cosmetics.js BACKGROUNDS; the plain 'cream' if it is not owned). */
  get background() { const b = get('background', 'cream'); return b === 'cream' || this.owned.includes('bg-' + b) ? b : 'cream'; },
  set background(v) { set('background', v); },

  /** Records a win; returns true when it beats an earlier best time (a first time for the board kind is kept, not a "new best"). */
  recordWin(size, d, ms, hints, daily, repeat = false) {
    if (!repeat) { // a puzzle solved before does not count again (its best time and the daily streak still can)
      set('solved_' + d, this.solved(d) + 1);
      set('time_' + d, this.totalTime(d) + ms);
      if (hints === 0) set('noHintWins', this.noHintWins + 1);
    }
    const prev = this.best(size, d);
    const isBest = hints === 0 && (prev === 0 || ms < prev);
    if (isBest) set(`best_${size}_${d}`, ms);
    if (daily && !this.dailyDoneToday) {
      const use = this.rainUse, was = this.dailyStreak, saved = int('dailyStreak', 0);
      const streak = was + 1;
      let spare = this.rainSpare;
      if (use.weekly && streak > 1) set('rainDay', yesterday()); // yesterday was a rain day
      if (use.spare && streak > 1) spare -= 1; // a saved-up one covered a day too
      // A full week of dailies in a row saves one up (never more than rain_spare_max).
      const earned = tune('rain_spare_every') > 0 && streak % tune('rain_spare_every') === 0 && spare < tune('rain_spare_max');
      if (earned) spare += 1;
      set('rainSpare', spare);
      set('dailyStreak', streak);
      set('dailyLast', today());
      if (streak > this.bestStreak) set('bestStreak', streak);
      // For the win card: rain days used, one saved up, or a new start after a streak ended (its length).
      this.lastDaily = { rainDays: streak > 1 ? use.missed : 0, spareEarned: earned, restartedFrom: was === 0 && saved > 1 ? saved : 0 };
    }
    return isBest && prev > 0;
  },

  /**
   * Solved puzzles, newest first: {code, ms, hints, date, kind, tl, clean} (tl: the timelapse id, if kept; clean: the
   * win got the Clean stamp, saved since 2026-11-30, so older rows are never clean). A line is
   * code|ms|hints|date|kind[|tl[|c]].
   */
  get history() {
    return (get('history', '') || '').split('\n').map(line => {
      const f = line.split('|');
      if (f.length < 5) return null;
      return { code: f[0], ms: +f[1] || 0, hints: +f[2] || 0, date: f[3], kind: f[4], tl: f[5] || '', clean: f[6] === 'c' };
    }).filter(Boolean);
  },
  addHistory(code, ms, hints, kind, tl = '', clean = false) {
    const line = `${code}|${ms}|${hints}|${today()}|${kind}` + (tl || clean ? `|${tl}` : '') + (clean ? '|c' : '');
    const rest = (get('history', '') || '').split('\n').filter(l => l.trim()).slice(0, HISTORY_MAX - 1);
    set('history', [line, ...rest].join('\n'));
    set('dailyDays', writeDays(this.dailyDays)); // the calendar keeps its days when History's oldest rows drop off
    set('dailyTimes', writeTimes(this.dailyTimes)); // and each day's time
  },
  /**
   * The calendar's days (daily-days.js): a Map of 'YYYY-MM-DD' -> mark, for every daily solved on its day or played
   * later. The saved ones, plus whatever History still shows (so dailies from before the calendar are there too).
   */
  get dailyDays() {
    const days = readDays(get('dailyDays', ''));
    for (const h of this.history) { const w = dayOfWin(h); if (w) markDay(days, w.day, w.mark); }
    return days;
  },
  /** Each daily's time for the calendar: a Map of 'YYYY-MM-DD' -> seconds (the first finish; daily-days.js). */
  get dailyTimes() { return timesWith(readTimes(get('dailyTimes', '')), this.history); },
};

export function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  const two = n => String(n).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
}
