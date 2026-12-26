// Ads: this file decides when (all numbers in AD_RULES); a provider shows them.
// - Play Store app (every track, Alpha and production alike since 2026-12-14): AdMob through the bridge
//   (android/app/src/ads/.../Ads.kt). See ADMOB.md.
// - Website (browsers, iPhone, desktop): Google H5 Games Ads (ads-web.js), only once
//   ads-config.js has the publisher id. Never inside the Android app, so ads never double up. See docs/web-ads.md.
// - Tests and local play: pretend ads (ads-mock.js, localStorage 'fenceline.adsMock').
// The website APK and the web without an id get none: every function below does nothing there.
//
// No banner anywhere (Michael, 2026-12-07: while playing, only the ads a player opts into).
// - now and then a video between puzzles, when you tap Next puzzle
// - a video for each extra hint, after the free ones (Hint plays it with no question first)
// - an optional video on a solo win card that doubles that win's points (after every win; Remote Config can cap it a day;
//   after one that paid only the least, ads_double_min, the next small win waits ads_double_gap_min minutes)
// - an optional video in the Shop for more free points, once today's free ones are collected (shop-free.js)
// A video that isn't ready never blocks anything: the next puzzle just starts, and past the free hints the Play app's
// Hint button counts down a short cooldown instead (ADS-32, ADS-38; the website's hints are just given).
// "Watch" is only offered once a video is ready, and rewards only come from a video watched to the end.
import { native, isApp, adsOn as appAds, rewardsOn, onNative, bootMs } from './native.js';
import { waitLeft, mendAt } from './shop-free.js';
import { store } from './store.js';
import * as stats from './stats.js';
import { tune } from './config.js';
import { breadcrumb } from './crash.js';
import { signal, pause } from './testing.js';
import { adPause } from './sound.js';
import { WEB_ADS } from './ads-config.js';
import { createWebAds } from './ads-web.js';
import { createMockAds, mockMode } from './ads-mock.js';

/**
 * All the numbers in one place. All but waitMs come from config.js (defaults 2 / 0 / 4 / 10 / 0; Remote Config can tune them).
 * The video between puzzles is off at launch (videoEvery 0, Michael 2026-12-12, audit 6 a0): only the videos a player asks for.
 * Whether the Play Store app has ads at all is Remote Config `ads_on`, which the app reads (AdsSwitch.kt): on unless the
 * console says 0; off, the bridge says there are no ads and nothing below is ever asked.
 */
export const AD_RULES = Object.freeze({
  get freeHints() { return tune('ads_free_hints'); },         // free hints per puzzle; after that Hint offers a short video
  get hintWaitS() { return tune('ads_hint_wait_s'); },        // ...and when none can play, the hint comes after this many seconds (0 = at once)
  get videoEvery() { return tune('ads_video_every'); },       // a video between puzzles after every Nth finished puzzle...
  get videoGapMin() { return tune('ads_video_gap_min'); },    // ...and never two within this many minutes
  get graceSolves() { return tune('ads_grace_solves'); },     // ...and none at all until a new player has solved this many
  waitMs: 180000,                                             // give up on an ad that never says it's done
  get doublesPerDay() { return tune('ads_doubles_per_day'); }, // win-card videos for 2x points, per day (0 = no cap)
  get doubleMin() { return tune('ads_double_min'); },         // the least such a video adds
  get doubleGapMin() { return tune('ads_double_gap_min'); },  // ...and minutes after one that paid that least before the next (ADS-39)
});

// ---- the log: every ad event goes to listeners (an analytics layer can subscribe) and the crash breadcrumbs ----
const listeners = new Set();
/** Calls fn(name, info) for each ad event (ad_interstitial_shown, ad_offer, ad_reward_earned, ad_no_fill...). */
export function onAdEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function event(name, info = {}) {
  breadcrumb(`ads ${name}${info.name ? ' ' + info.name : ''}`);
  for (const fn of listeners) { try { fn(name, info); } catch (e) { console.error(e); } }
}

let playing = false;
/** True while a video is on screen (the game's timer doesn't run then). */
export const adPlaying = () => playing;
const hooks = { event, pause: on => { playing = !!on; adPause(on); }, soundOn: () => store.sound };

// ---- the Play Store app: AdMob through the bridge ----
function call(name, ...args) {
  if (!native || typeof native[name] !== 'function') return undefined;
  try { return native[name](...args); } catch (e) { console.error('ads', name, e); return undefined; }
}
const appReady = kind => call('adReady', kind) === true;
/** Plays a video; resolves with {shown, earned} once it's closed. */
function appPlay(kind) {
  return new Promise(resolve => {
    let off = null, timer = 0;
    const finish = r => {
      if (!off) return; off(); off = null; clearTimeout(timer); playing = false;
      resolve(r);
    };
    off = onNative('ad-done', r => { if (r.kind === kind) finish({ shown: !!r.shown, earned: !!r.earned }); });
    timer = setTimeout(() => finish({ shown: false, earned: false }), AD_RULES.waitMs);
    playing = true;
    call('adShow', kind);
  });
}
const appProvider = {
  name: 'app',
  start() {},
  ready: appReady,
  interstitial: () => appReady('video') ? appPlay('video') : Promise.resolve({ shown: false }),
  offer: () => Promise.resolve(appReady('reward') ? { again: true, show: () => appPlay('reward') } : null),
  sound() {},
  privacyNeeded: () => call('adPrivacyRequired') === true,
  privacyOptions: () => call('adPrivacyOptions'),
};

// ---- which one ----
let chosen; // undefined = not picked yet, null = no ads here
function provider() {
  if (chosen !== undefined) return chosen;
  if (isApp) chosen = appAds() ? appProvider : null; // the app never loads web ads
  else if (mockMode()) chosen = createMockAds(mockMode(), hooks);
  else if (/^ca-pub-\d{10,20}$/.test(WEB_ADS.client)) chosen = createWebAds(WEB_ADS, hooks);
  else chosen = null;
  return chosen;
}
/** The app asks again each time (Remove ads can switch it off); the web picks once. */
const live = () => { if (isApp) chosen = undefined; return provider(); };
/**
 * Who plays a video the player asked for (the 2x points video). After Remove ads the app still has these
 * (Michael, 2026-12-06: paying must not take away the video players want); nothing else is shown then.
 */
const chosenVideo = () => live() || (isApp && rewardsOn() ? appProvider : null);
/** Does this player see ads at all? */
export const adsOn = () => !!live();
/** Website: loads Google's script once the game is up (app.js calls this a moment after start). */
export function startAds() { live()?.start(); }
/** Settings changed the sound: web videos follow it. */
export function adSound(on) { live()?.sound(on); }

/** A puzzle was finished (not a lesson, not Play together). */
export function noteWin() { if (adsOn()) store.adWins = store.adWins + 1; }

/** Usage stats (stats.js): what was asked for and how it ended, the same names on the web and in the app. */
async function tracked(why, run) {
  stats.track('ad_request', { ad_type: why });
  const r = await run();
  stats.track('ad_result', { ad_type: why, shown: !!r.shown, earned: !!r.earned, result: r.earned ? 'completed' : r.shown ? 'closed_early' : 'failed' });
  return r;
}
const markVideo = () => { store.adWins = 0; store.adLast = Date.now(); };

/** May a video between puzzles play now, the count aside? (ads here, past a new player's first puzzles, the gap, one ready) */
function videoOk() {
  const p = live();
  if (!p) return null;
  const gapOk = Date.now() - store.adLast >= AD_RULES.videoGapMin * 60000;
  // A new player's first puzzles have no video between them (Michael, 2026-12-02, retention audit; ADS-08).
  const solved = store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');
  if (solved < AD_RULES.graceSolves) return null;
  if (AD_RULES.videoEvery < 1) return null; // 0: no video between puzzles, only the ones a player asks for
  return gapOk && p.ready('video') ? p : null;
}
async function playBetween(p, why) {
  playing = true;
  try {
    const r = await tracked(why, () => p.interstitial());
    if (r.shown) markVideo();
  } finally { playing = false; signal('ad-between'); }
}

/** Before the next puzzle: maybe a video. Resolves when it's time to go on. */
export async function betweenPuzzles() {
  const p = videoOk();
  if (!p || store.adWins < AD_RULES.videoEvery) return;
  await playBetween(p, 'between_puzzles');
}

// ---- Play together (room-ads.js says who watches and when; ADS-21, ADS-22) ----
/** Is the room's video between rounds due after round [n]? Every phone works it out from the room's round number, so all agree. */
export const breakRound = n => AD_RULES.videoEvery >= 1 && n > 0 && n % AD_RULES.videoEvery === 0;
/** Would this phone play it now? (never with Remove ads, in a new player's first puzzles, or within the gap) */
export const roundVideoDue = n => breakRound(n) && !!videoOk();
/** The room's video between rounds, on this phone. */
export async function betweenRounds() {
  const p = videoOk();
  if (p) await playBetween(p, 'between_rounds');
}
/** Co-op: has the team had its free hints on this board? [used]: hints and Clear mistakes anyone took. */
export const teamHintsOut = used => used >= AD_RULES.freeHints;
/**
 * Co-op, past the team's free hints: the hint video with no question (the team's vote was the question).
 * Resolves 'earned', 'none' (no ads on this phone, or no video ready on a phone that only watches along), 'waited'
 * (the asker's phone had no video and its cooldown was over: ADS-32) or 'no' (closed early, or the cooldown still running).
 */
export async function teamHintVideo(asker = false) {
  const p = live();
  const offer = p ? await p.offer('extra-hint') : null;
  if (!offer) return asker && isApp && hintsLimited() ? noVideo() : 'none';
  const r = await watch(offer, 'team_hint');
  return r.earned ? 'earned' : r.shown ? 'no' : asker ? noVideo() : 'none';
}

/**
 * Are hints limited to the free ones (then a video, or the wait)? With ads on, and also after Remove ads in the Play app
 * (Michael, 2026-12-15: "it also applies to the people who bought the no ads pack so they can spam abuse the hint"):
 * those players never see a video, so past the free hints they always wait (ADS-33). The website and ads_on 0 don't.
 */
export const hintsLimited = () => adsOn() || (isApp && rewardsOn());
/** Is this hint free? used = hints taken on this puzzle, earned = videos watched for it. */
export const hintFree = (used, earned) => !hintsLimited() || used < AD_RULES.freeHints + earned;

async function watch(offer, name) {
  playing = true;
  try {
    const r = await tracked(name, () => offer.show());
    if (r.shown) markVideo(); // counts as the between-puzzles video, so Next puzzle doesn't play another right after
    event(r.earned ? 'ad_reward_earned' : 'ad_reward_dismissed', { name });
    return r;
  } finally { playing = false; signal('ad-watched'); }
}

/**
 * After the free hints: Hint plays a video for one more, with no question first (Michael, 2026-12-14: "get rid of that
 * confirm popup to watch the ad for a hint"; the Hint button's play mark already says a video comes).
 * Resolves 'earned' (watched to the end), 'waited' (no video could play, and the cooldown was over: ADS-32)
 * or 'no' (closed early, or the cooldown still running: the Hint button shows it, ADS-38).
 */
export async function hintVideo() {
  const p = live();
  const offer = p ? await p.offer('extra-hint') : null;
  if (!offer) return noVideo();
  event('ad_offer', { name: 'extra-hint' });
  const r = await watch(offer, 'hint');
  return r.earned ? 'earned' : r.shown ? 'no' : noVideo();
}
/** No video could play: in the Play app the hint comes only once the cooldown is over (ADS-32, ADS-33); the website's hints are just given, as before (ADS-02). */
const noVideo = () => {
  if (!isApp) return 'none';
  if (hintWaitLeft() > 0) { signal('hint-wait'); return 'no'; } // the Hint button shows the count (ADS-38)
  event('ad_hint_wait', { name: 'extra-hint' });
  return 'waited';
};

/**
 * The hint cooldown (Michael, 2026-12-15: "if they can't get ads then do the 60 second cooldown"; 2026-12-16: "instead of
 * having the popup let's just put the timer straight there"): past the free hints with no video to be had, a hint comes
 * only ads_hint_wait_s after the last hint this phone took, and until then the game bar's Hint button counts down in place of
 * its word (ADS-38). Nothing a player taps starts it again: it runs from the last hint, on the page's own clock
 * (not the phone's, which can be set), so hints can't be tapped through a board. 0 seconds: no cooldown.
 */
let lastHint = -Infinity;
/** A hint was taken on this phone (free, after a video, or after the cooldown): the cooldown runs from now. */
export function noteHint() { lastHint = performance.now(); }
/** Seconds left of the cooldown (0 = none); quicker in fast tests, like every pause. */
export function hintWaitLeft() {
  const secs = AD_RULES.hintWaitS;
  if (!(secs > 0)) return 0;
  const left = lastHint + pause(secs * 1000) - performance.now();
  return left > 0 ? Math.ceil(left / pause(1000)) : 0;
}
/** Is a video ready to play this moment? The app knows (the bridge's adReady: AdMob loads one ahead); elsewhere only by asking. */
const hintVideoReady = () => { const p = live(); return !!p && p.ready('reward'); };
/**
 * Should the Hint button show the cooldown now? [nextFree]: the next hint is a free one. Only in the Play app, where hints
 * are limited, when no video is loaded and the cooldown is still running.
 */
export const hintWaitShown = nextFree => isApp && hintsLimited() && !nextFree && !hintVideoReady() && hintWaitLeft() > 0;

const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
/** Any 2x videos left today? No cap at launch (0; Michael, 2026-12-14: one after every win); Remote Config can set one. */
export const doublesLeft = () => {
  const cap = AD_RULES.doublesPerDay;
  return !(cap > 0) || store.adDoubleDay !== today() || store.adDoubles < cap;
};

/**
 * Can this win card offer a video for 2x points? Only with points to double (and doubles left today, if Remote Config caps them), once a video
 * is ready. Resolves the offer to pass to watchForDouble, or null (then no button).
 */
export async function doubleOffer(earned) {
  const offer = await findDouble(earned);
  signal('double-offer'); // tests: the win card knows now whether it shows the button
  return offer;
}
/** What the 2x video adds to a win that paid [earned]: as much again, and never less than ads_double_min. */
export const doubleGain = earned => (earned > 0 ? Math.max(Math.round(earned), AD_RULES.doubleMin) : 0);
/** The button's words: to double it, or "+10 points" when the win was too small for 2x to be worth a video. */
export const doubleWords = (earned, free = false) => (free
  ? (doubleGain(earned) > earned ? `Get +${doubleGain(earned)} points` : 'Double your points')
  : (doubleGain(earned) > earned ? `Watch a video for +${doubleGain(earned)}` : 'Watch a video to double it'));
/**
 * Remove ads bought (the Play app, ads switch on): the 2x button stays, and a tap pays at once with no video
 * (Michael, 2026-12-15: "I want the 2x button visible to remove ads players they just don't need to watch the ad to get
 * the points"; ADS-34). The same daily cap, if Remote Config sets one.
 */
export const doubleFree = () => isApp && rewardsOn() && call('billingAdsRemoved') === true;
const FREE_DOUBLE = Object.freeze({ again: true, free: true, show: () => Promise.resolve({ shown: false, earned: true }) });
async function findDouble(earned) {
  if (!(earned > 0) || !doublesLeft()) return null;
  if (doubleFree()) return FREE_DOUBLE;
  const p = chosenVideo();
  if (!p) return null;
  const offer = await p.offer('double-points');
  if (offer) event('ad_offer', { name: 'double-points' });
  return offer;
}

/**
 * The wait between small 2x videos (Michael, 2026-12-16: "a cooldown on the 2x points so that you can't spam 3x3 maps
 * for 13 points each"; ADS-39). Only a win too small to double (it pays less than ads_double_min, so the video tops it
 * up) waits, and only a video that topped one up starts the wait: a bigger board's real 2x was earned by playing it,
 * so it never waits and never makes the next one wait. Timed like the Shop's free video (shop-free.js): the time since
 * the phone started where the app has it, so setting the clock gains nothing. Ms left for a win that paid [earned].
 */
export function doubleWaitLeft(earned) {
  const gapMs = AD_RULES.doubleGapMin * 60000;
  if (!(gapMs > 0) || !(earned > 0) || doubleGain(earned) <= earned) return 0;
  const wall = Date.now(), boot = bootMs(), m = mendAt(store.adDoubleAt, wall, boot);
  if (m) store.adDoubleAt = m;
  return waitLeft(store.adDoubleAt, wall, boot, gapMs);
}

/** Plays the 2x points video for a win that paid [earned]. Resolves true when it was watched to the end (the caller adds the points). */
export async function watchForDouble(offer, earned = 0) {
  if (!offer || doubleWaitLeft(earned) > 0) return false;
  const r = offer.free ? await offer.show() : await watch(offer, 'double_points'); // Remove ads: no video (ADS-34)
  if (!r.earned) return false;
  const d = today();
  store.adDoubles = store.adDoubleDay === d ? store.adDoubles + 1 : 1;
  store.adDoubleDay = d;
  if (doubleGain(earned) > earned) store.adDoubleAt = { wall: Date.now(), boot: bootMs() ?? -1 }; // a top-up: the wait starts (ADS-39)
  return true;
}

/**
 * The Shop's video for more free points (shop-free.js says when): resolves the offer, or null when no video can play here
 * (then no button). The same players as the 2x video; after Remove ads the offer pays at once with no video (ADS-34).
 */
export async function freeOffer() {
  if (doubleFree()) { signal('free-offer'); return FREE_DOUBLE; } // Remove ads: pays at once with no video (ADS-34)
  const p = chosenVideo();
  const offer = p ? await p.offer('free-points') : null;
  if (offer) event('ad_offer', { name: 'free-points' });
  signal('free-offer'); // tests: the Shop knows now whether it shows the button
  return offer;
}
/** Plays it. Resolves true when it was watched to the end (shop-free.js gives the points). */
export async function watchForFree(offer) {
  if (!offer) return false;
  return !!(offer.free ? await offer.show() : await watch(offer, 'free_points')).earned;
}

/** EU/UK: a way to change the ad consent later (Settings shows it only when Google says it's needed). */
export const privacyChoicesNeeded = () => chosenVideo()?.privacyNeeded() === true;
export function privacyChoices() { chosenVideo()?.privacyOptions(); }
