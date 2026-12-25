// Play Games cloud save (Android app only): when the player is signed in to Play Games, their whole progress
// (points, what they own, stats, history, lessons, settings, the game in progress) is kept in one Saved Games
// snapshot, so a new phone or a reinstall gets it back. Signed out, nothing here runs: the local copy and
// Android's backup (native.js) still apply.
//
// At start (or as soon as Play signs the player in) the snapshot is read once and merged with what this phone has
// (mergeProgress: counters keep the higher number, what is owned or bought is joined, the rest comes from the copy
// with more progress), so a smaller save never wipes a bigger one. Only after that does this phone write: a few
// seconds after each change, and when the app goes to the background. The app keeps the higher-progress snapshot
// when two phones write at once (CloudSave.kt).
//
// Every entry read from the cloud is checked first (cloud-check.js): a bad one is left out and this phone's copy kept,
// a save that can't be read counts as empty, and if merging still fails this phone keeps playing on its own copy and
// writes nothing. A restore shows a short note (cloud-note.js). There is no question to answer: two phones' progress
// is joined, so nothing either phone earned is ever lost.
import * as stats from './stats.js';
import { native, isApp, gamesSignedIn, onNative, progressEntries, onProgressChanged, backupNow } from './native.js';
import { pause, signal } from './testing.js';
import { merge as mergeFriends } from './friends.js';
import { mergeGoals } from './goals.js';
import { mergeEvents } from './events.js';
import { mergeDays, mergeTimes } from './daily-days.js';
import { mergeMade } from './made.js';
import { mergePictures } from './pictures.js';
import { readCloud, fitCloud, REAL_PROGRESS } from './cloud-check.js';
import { report } from './crash.js';

const P = 'fenceline.';
/** Never in the cloud: each install's own id, and the free points of tester builds. */
// The push address belongs to one phone's Firebase token (invite-push.js): another phone must make its own.
// The 2x video's wait (adDoubleAt) and the 3x3 cap (tinyPaid) are timed by this phone's own start time. The daily reminder (daily-remind.js) is asked for and set up on each phone: none of it travels. Nor do a phone's visits (visits.js).
export const NOT_IN_CLOUD = new Set([P + 'installId', P + 'testPoints', P + 'rateAsked', P + 'rateDue', P + 'rateTogether', P + 'ladder', P + 'unlockSeen', P + 'pushHandle', P + 'pushFor', P + 'pushBoxed',
  ...['dailyRemind', 'dailyRemindHour', 'dailyRemindAsked', 'dailyHours', 'dailyRemindIgnored', 'dailyRemindSeen', 'dailyRemindPlan', 'dailyRemindTapped', 'dailyRemindQuiet', 'lastOpen', 'daysPlayed', 'streakLostFor', 'welcomeLast', 'roomSketch', 'makeDraft', 'pictureStash', 'pictureNow', 'unlockAll', 'unlockUsed', 'adDoubleAt', 'tinyPaid'].map(k => P + k)]);
/** Taken from the copy with more progress, even when it doesn't have them (a finished game stays finished). */
const WINNER_ONLY = new Set(['saved', 'savedMode', 'savedTl', 'savedTaps', 'savedGuess', 'savedTint', 'savedMade', 'savedAt']
  .flatMap(k => [k, k.replace('saved', 'savedDaily'), k.replace('saved', 'savedLesson'), k.replace('saved', 'savedPicture')]));
const MAX = new Set(['points', 'boughtPoints', 'boughtBefore', 'freePoints', 'freeVisits', 'spent', 'noHintWins', 'bestStreak', 'adWins', 'adLast', 'tutorialStep', 'stepUp', 'roomSolved']);
const HISTORY_MAX = 200, PAID_MAX = 500, BUY_TOKENS_MAX = 200;

const int = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };

/** How far along a copy is: points earned and bought, plus puzzles solved (Play together's too). These only ever go up. */
export function progressScore(entries) {
  let n = int(entries[P + 'points']) + int(entries[P + 'boughtPoints']);
  for (const [k, v] of Object.entries(entries)) if (k.startsWith(P + 'solved_')) n += int(v);
  return n + int(entries[P + 'roomSolved']);
}

const joinList = (a, b, sep, max) => {
  const out = [];
  for (const x of [...String(a || '').split(sep), ...String(b || '').split(sep)]) if (x.trim() && !out.includes(x)) out.push(x);
  return max ? out.slice(-max) : out;
};

/**
 * One copy from two: [local] (this phone) and [cloud] (the snapshot), both {`fenceline.key`: string}. Nothing that only
 * grows ever goes down, owned and bought things are kept from both, and everything else comes from the copy with more
 * progress (this phone on a tie). The per-install keys are left out.
 */
export function mergeProgress(local, cloud) {
  const cloudWins = progressScore(cloud) > progressScore(local);
  const win = cloudWins ? cloud : local, lose = cloudWins ? local : cloud;
  const out = {};
  const keys = new Set([...Object.keys(win), ...Object.keys(lose)]);
  for (const key of keys) {
    if (!key.startsWith(P) || NOT_IN_CLOUD.has(key)) continue;
    const k = key.slice(P.length), a = win[key], b = lose[key];
    const has = (v) => typeof v === 'string';
    let v;
    if (WINNER_ONLY.has(k)) v = a;
    else if (!has(a) || !has(b)) v = has(a) ? a : b;
    else if (MAX.has(k) || k.startsWith('solved_') || k.startsWith('time_')) v = String(Math.max(int(a), int(b)));
    else if (k.startsWith('best_')) v = String(int(a) > 0 && int(b) > 0 ? Math.min(int(a), int(b)) : Math.max(int(a), int(b)));
    else if (k === 'lessonsDone') v = String(int(a) | int(b));
    else if (k === 'owned' || k === 'gifts' || k === 'paidNow') v = joinList(a, b, ',').join(',');
    else if (k === 'tricks' || k === 'tricksSeen') v = joinList(a, b, ',').join(',');
    else if (k === 'roomCounted') v = joinList(b, a, ' ', PAID_MAX).join(' ');
    else if (k === 'paid') v = joinList(b, a, ' ', PAID_MAX).join(' ');
    else if (k === 'buyLog') v = joinList(a, b, ' ').join(' '); // every receipt from both phones (ADS-37)
    else if (k === 'voided' || k === 'passLog' || k === 'spendLog' || k === 'takenBack' || k === 'forgiven') v = joinList(a, b, ' ').join(' '); // refunds (docs/refunds.md): taken back on every phone
    else if (k === 'buyTokens') v = joinList(b, a, ' ', BUY_TOKENS_MAX).join(' ');
    else if (k === 'history') v = mergeHistory(a, b);
    else if (k === 'friends') v = safely(() => mergeFriends(a, b), a);
    else if (k === 'goals') v = safely(() => mergeGoals(a, b), a);
    else if (k === 'events') v = safely(() => mergeEvents(a, b), a);
    else if (k === 'made') v = safely(() => mergeMade(a, b), a); // puzzles players make: both phones' lists
    else if (k === 'pictures') v = safely(() => mergePictures(a, b), a); // pieces solved on either phone
    else if (k === 'dailyDays') v = safely(() => mergeDays(a, b), a); // the calendar: every day either phone solved
    else if (k === 'dailyTimes') v = safely(() => mergeTimes(a, b), a); // and each day's time
    else if (k === 'dailyStreak' || k === 'dailyLast' || k === 'rainDay' || k === 'rainSpare') v = (String(lose[P + 'dailyLast'] || '') > String(win[P + 'dailyLast'] || '') ? lose : win)[key];
    else v = a;
    if (has(v)) out[key] = v;
  }
  return out;
}

/** [fn]'s answer, or [fallback] when it throws (a damaged copy must never stop the rest of the merge). */
function safely(fn, fallback) { try { const v = fn(); return typeof v === 'string' ? v : fallback; } catch (e) { return fallback; } }

/** Both histories, newest first (by date, then the winner's order), each solve once. */
function mergeHistory(a, b) {
  const seen = new Set(), rows = [];
  for (const line of [...a.split('\n'), ...b.split('\n')]) {
    const f = line.split('|');
    if (f.length < 5) continue;
    const id = f.slice(0, 5).join('|');
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({ line, date: f[3], at: rows.length });
  }
  rows.sort((x, y) => (x.date < y.date ? 1 : x.date > y.date ? -1 : x.at - y.at));
  return rows.slice(0, HISTORY_MAX).map((r) => r.line).join('\n');
}

// ---- talking to the app ----

const canCloud = () => isApp && typeof native.cloudLoad === 'function' && typeof native.cloudSave === 'function';
const cloudEntries = () => {
  const o = {};
  const all = progressEntries();
  for (const k of Object.keys(all).sort()) if (!NOT_IN_CLOUD.has(k)) o[k] = all[k];
  return o;
};

let loading = false, loaded = false, lastSent = '', timer = 0;
// How long Play Games takes to read and write the progress (Firebase Performance, app only).
let loadTrace = null, saveTrace = null;
/** A change goes to Play Games this long after it is saved; a game in progress (saved with every tap) waits longer. */
const SAVE_AFTER = 8000, SAVE_TAPS_AFTER = 60000;

/** Reads the snapshot once per start, when signed in. */
function load() {
  if (!canCloud() || loaded || loading || !gamesSignedIn()) return;
  loading = true;
  loadTrace = stats.startTrace('cloud_load');
  try { native.cloudLoad(); } catch (e) { loading = false; }
}

/** The snapshot arrived: merge it in, tell the screens, and write back what this phone added. */
function loadedCloud(r) {
  loading = false;
  if (loadTrace) { loadTrace.attr({ ok: !!(r && r.ok) }); loadTrace.stop({ kb: Math.round(String((r && r.data) || '').length / 1024) }); loadTrace = null; }
  if (!r || !r.ok) { stats.track('cloud_restore', { result: 'failed' }); return; } // Saved Games off or unreachable: never write over a snapshot we could not read
  const read = readCloud(r.data, NOT_IN_CLOUD);
  if (read.state === 'damaged' || read.state === 'fixed') report('cloud.read', new Error(`cloud save ${read.state}`), { dropped: read.dropped.slice(0, 5).join(' ') });
  const cloud = read.entries;
  const local = cloudEntries();
  let merged;
  try { merged = mergeProgress(local, cloud); } catch (e) {
    // Keep playing on this phone's copy, and never write over a save this phone could not merge.
    report('cloud.merge', e);
    stats.track('cloud_restore', { result: 'merge_failed' });
    return;
  }
  loaded = true;
  let changed = false;
  try {
    for (const [k, v] of Object.entries(merged)) if (local[k] !== v) { localStorage.setItem(k, v); changed = true; }
    for (const k of Object.keys(local)) if (!(k in merged)) { localStorage.removeItem(k); changed = true; }
  } catch (e) { /* storage blocked */ }
  const before = progressScore(local), after = progressScore(merged);
  // 'back': a new phone or a reinstall got its progress; 'joined': this phone had its own and the cloud added more.
  const kind = !changed || progressScore(cloud) < REAL_PROGRESS || after <= before ? '' : before < REAL_PROGRESS ? 'back' : 'joined';
  stats.track('cloud_restore', { result: read.state === 'damaged' ? 'damaged' : changed ? 'restored' : Object.keys(cloud).length ? 'same' : 'empty' });
  if (changed) {
    backupNow();
    try { window.dispatchEvent(new CustomEvent('fenceline-restored', { detail: { kind, points: int(merged[P + 'points']) } })); } catch (e) { /* ignore */ }
  }
  // A damaged save is written over with this phone's copy straight away; a good one only when something differs.
  lastSent = read.state === 'damaged' ? '' : JSON.stringify(Object.keys(cloud).sort().reduce((o, k) => { o[k] = cloud[k]; return o; }, {}));
  saveNow();
}

/** Writes the snapshot now, if anything changed since the last write. */
export function saveNow() {
  clearTimeout(timer); timer = 0;
  if (!canCloud() || !loaded || !gamesSignedIn()) return;
  const entries = cloudEntries();
  const json = JSON.stringify(entries);
  if (json === lastSent) return;
  const text = fitCloud(entries); // at most Play's size: the oldest timelapses stay on this phone only
  lastSent = json;
  if (saveTrace) saveTrace.stop(); // an older write that never answered
  saveTrace = stats.startTrace('cloud_save');
  saveTrace.kb = Math.round(text.length / 1024);
  try { native.cloudSave(text, String(progressScore(entries))); } catch (e) { /* older app */ }
}

/**
 * Something was saved: write the snapshot soon. [taps]: only a game in progress changed (every tap saves the board),
 * so the write can wait a minute: a snapshot every 8 s of play kept Play Games (and the phone's radio) busy for a
 * whole puzzle. Points, wins and settings still go after 8 s, and everything goes at once when the app leaves the screen.
 */
let due = 0;
function saveSoon(taps = false) {
  if (!loaded) return;
  const at = Date.now() + pause(taps ? SAVE_TAPS_AFTER : SAVE_AFTER);
  if (timer && due <= at) return;
  clearTimeout(timer);
  due = at;
  timer = setTimeout(saveNow, at - Date.now());
}

if (canCloud()) {
  onNative('cloud-load', (r) => { loadedCloud(r); signal('cloud-loaded'); });
  onNative('cloud-saved', (r) => {
    if (saveTrace) { saveTrace.attr({ ok: !!(r && r.ok) }); saveTrace.stop({ kb: saveTrace.kb }); saveTrace = null; }
    if (r && !r.ok) lastSent = ''; // try again with the next change
  });
  onNative('games-auth', (r) => { if (r && r.signedIn) load(); });
  onProgressChanged(saveSoon);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow(); else load(); });
  window.addEventListener('pagehide', saveNow);
  load();
}
