// Ads, only in the Play Store production app (adsOn() in native.js). The web, testers and the website APK never
// get here: every function below does nothing there. The Android side (android/app/src/ads/.../Ads.kt) loads
// and plays them; this file decides when. See ADMOB.md.
//
// - a banner under the game screen (never on the main menu, in lessons or in Play together)
// - now and then a video between puzzles, when you tap Next puzzle
// - an optional video for an extra hint, after the free ones
// - an optional video on a solo win card that doubles that win's points (a few a day)
// A video that isn't ready never blocks anything: the hint is just given, the next puzzle just starts.
import { native, adsOn, onNative } from './native.js';
import { store } from './store.js';
import * as stats from './stats.js';
import { el, dialog, text, button } from './ui.js';
import { tune } from './config.js';

/** All the numbers in one place. All but waitMs come from config.js (defaults 3 / 3 / 4 / 5; Remote Config can tune them). */
export const AD_RULES = Object.freeze({
  get freeHints() { return tune('ads_free_hints'); },         // free hints per puzzle; after that Hint offers a short video
  get videoEvery() { return tune('ads_video_every'); },       // a video between puzzles after every Nth finished puzzle...
  get videoGapMin() { return tune('ads_video_gap_min'); },    // ...and never two within this many minutes
  waitMs: 180000,                                             // give up on an ad that never says it's done
  get doublesPerDay() { return tune('ads_doubles_per_day'); }, // win-card videos for 2x points, per day
});

function call(name, ...args) {
  if (!adsOn() || !native || typeof native[name] !== 'function') return undefined;
  try { return native[name](...args); } catch (e) { console.error('ads', name, e); return undefined; }
}
const ready = kind => call('adReady', kind) === true;

let playing = false;
/** True while a video is on screen (the game's timer doesn't run then). */
export const adPlaying = () => playing;

/** Plays a video; resolves with {shown, earned} once it's closed. */
function play(kind, why = '') {
  return new Promise(resolve => {
    let off = null, timer = 0;
    const finish = r => {
      if (!off) return; off(); off = null; clearTimeout(timer); playing = false;
      stats.track('ad_result', { ad_type: why || kind, shown: r.shown, earned: r.earned, result: r.earned ? 'completed' : r.shown ? 'closed_early' : 'failed' });
      resolve(r);
    };
    off = onNative('ad-done', r => { if (r.kind === kind) finish({ shown: !!r.shown, earned: !!r.earned }); });
    timer = setTimeout(() => finish({ shown: false, earned: false }), AD_RULES.waitMs);
    playing = true;
    stats.track('ad_request', { ad_type: why || kind });
    call('adShow', kind);
  });
}

/** The banner under the game screen. */
export function banner(show) { if (adsOn()) call('adBanner', !!show); }

/** A puzzle was finished (not a lesson, not Play together). */
export function noteWin() { if (adsOn()) store.adWins = store.adWins + 1; }

/** Before the next puzzle: maybe a video. Resolves when it's time to go on. */
export async function betweenPuzzles() {
  if (!adsOn()) return;
  const gapOk = Date.now() - store.adLast >= AD_RULES.videoGapMin * 60000;
  if (store.adWins < AD_RULES.videoEvery || !gapOk || !ready('video')) return;
  const r = await play('video', 'between_puzzles');
  if (r.shown) { store.adWins = 0; store.adLast = Date.now(); }
}

/** Is this hint free? used = hints taken on this puzzle, earned = videos watched for it. */
export const hintFree = (used, earned) => !adsOn() || used < AD_RULES.freeHints + earned;

/**
 * After the free hints: asks whether to watch a video for one more.
 * Resolves 'earned' (watched it), 'none' (no video ready, so the hint is free) or 'no' (said no or closed it early).
 */
export function offerHintVideo() {
  if (!adsOn() || !ready('reward')) return Promise.resolve('none');
  return new Promise(resolve => {
    let d, answered = false;
    const answer = v => { if (answered) return; answered = true; d.close(); resolve(v); };
    d = dialog(el('div', { class: 'col' },
      text('Watch a short video for another hint?', { size: 20, cls: 'center' }),
      el('div', { class: 'row gap14' },
        button('Not now', () => answer('no'), { size: 17 }),
        button('Watch', async () => {
          answered = true; d.close();
          const r = await play('reward', 'hint');
          resolve(r.earned ? 'earned' : r.shown ? 'no' : 'none');
        }, { size: 17, kind: 'primary' })),
    ), { closeX: false, onClose: () => { if (!answered) { answered = true; resolve('no'); } } });
  });
}

const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };

/** Can this win card offer a video for 2x points? Only with points to double, a video ready and doubles left today. */
export function canDouble(earned) {
  if (!adsOn() || !(earned > 0) || !ready('reward')) return false;
  const cap = AD_RULES.doublesPerDay;
  return cap > 0 && (store.adDoubleDay !== today() || store.adDoubles < cap);
}

/**
 * Plays the 2x points video. Resolves true when it was watched to the end (the caller adds the points).
 * A watched video also counts as the between-puzzles one, so Next puzzle doesn't play another right after.
 */
export async function watchForDouble() {
  if (!adsOn()) return false;
  const r = await play('reward', 'double_points');
  if (r.shown) { store.adWins = 0; store.adLast = Date.now(); }
  if (!r.earned) return false;
  const d = today();
  store.adDoubles = store.adDoubleDay === d ? store.adDoubles + 1 : 1;
  store.adDoubleDay = d;
  return true;
}

/** EU/UK: a way to change the ad consent later (Settings shows it only when Google says it's needed). */
export const privacyChoicesNeeded = () => call('adPrivacyRequired') === true;
export function privacyChoices() { call('adPrivacyOptions'); }
