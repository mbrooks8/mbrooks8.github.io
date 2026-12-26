// The Android app runs this same web game in a WebView and adds a small bridge,
// window.FencelineAndroid. Everything app-only goes through here; in a normal browser
// `native` is null and every helper falls back to the web APIs.

import { pause } from './testing.js';
import { kind } from './words.js';

export const native = (typeof window !== 'undefined' && window.FencelineAndroid) || null;
export const isApp = !!native;

function call(name, ...args) {
  if (!native || typeof native[name] !== 'function') return undefined;
  try { return native[name](...args); } catch (e) { console.error('bridge', name, e); return undefined; }
}

export function platform() { return isApp ? String(call('platform') || 'android') : 'web'; }
/** Ads are on only in the Play Store app (Alpha and production get the same build), unless Remote Config `ads_on` is 0 (the app decides, AdsSwitch.kt); never in the website APK. */
export function adsOn() { return isApp && call('ads') === true; }
/** Can this app play a video the player asks for (2x points)? Also after Remove ads, which only ends the ads nobody asked for. An app from before this says nothing. */
export function rewardsOn() { return isApp && call('adRewards') === true; }
/**
 * Milliseconds since the phone started, sleep included, which setting the phone's clock can't move (Bridge.bootMs:
 * SystemClock.elapsedRealtime). It starts again from 0 when the phone restarts. null off the app and in apps from before it.
 */
export function bootMs() { const v = Number(call('bootMs')); return isApp && Number.isFinite(v) && v >= 0 ? v : null; }
/** Google Play's own rating sheet (rating.js decides when; Play decides whether it shows). Older apps do nothing. */
export function askReview() { if (isApp) call('askReview'); }

const PREFIX = 'fenceline.';

// ---- a copy of the player's progress kept by the app itself, so it survives uninstalling ----
// The WebView's own storage is wiped when the app is uninstalled and is not in Android's backup. So every
// `fenceline.` entry is also handed to the app (Bridge.progressSave, a small file that Android's backup to the
// player's Google account includes, see res/xml/backup_rules.xml). A fresh install with empty storage
// takes it back before anything reads it. installId stays per install (seats in play together).
const NO_BACKUP = new Set([PREFIX + 'installId']);
function ownEntries() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX) && !NO_BACKUP.has(k)) o[k] = localStorage.getItem(k);
  }
  return o;
}
/** Every saved `fenceline.` entry except the per-install ones, as {key: value}. */
export const progressEntries = () => { try { return ownEntries(); } catch (e) { return {}; } };
const canBackUp = () => isApp && typeof native.progressSave === 'function';
function restore() {
  if (!isApp || typeof native.progressLoad !== 'function') return;
  try {
    for (let i = 0; i < localStorage.length; i++) if ((localStorage.key(i) || '').startsWith(PREFIX)) return; // not a fresh start
    let saved = {};
    try { saved = JSON.parse(call('progressLoad') || '{}') || {}; } catch (e) { saved = {}; }
    for (const [k, v] of Object.entries(saved)) {
      if (typeof k === 'string' && k.startsWith(PREFIX) && !NO_BACKUP.has(k) && typeof v === 'string') localStorage.setItem(k, v);
    }
  } catch (e) { /* storage blocked: nothing to put it back into */ }
}
/** Hands the app a copy of everything saved now. */
export function backupNow() {
  if (!canBackUp()) return;
  clearTimeout(backupTimer); backupTimer = 0;
  try { call('progressSave', JSON.stringify(ownEntries())); } catch (e) { /* storage blocked */ }
}
let backupTimer = 0, backupDue = 0;
/** A change is copied to the app this long after it is saved; a game in progress (saved with every tap) waits longer. */
export const BACKUP_MS = 1500, BACKUP_TAPS_MS = 20000;
/** The save slots' entries (store.js SLOT_KEYS: saved, savedDaily, savedLesson, savedPicture and their Mode, Tl, Taps, Guess, Tint, At). */
const TAP_KEY = /^(saved(Daily|Lesson|Picture)?(Mode|Tl|Taps|Guess|Tint|Made|At)?|tricks|tricksSeen|trickBoards|roomSketch|makeDraft|pictureStash)$/;
/**
 * True for an entry that only holds a game in progress: it changes with every tap, so its copies can wait.
 * (The tricks notebook too: a page turns up in the middle of play, and can wait with the board it came from.)
 */
export const tapKey = k => TAP_KEY.test(String(k || ''));
const changeListeners = new Set();
/** Calls [fn](taps) whenever something is saved (cloud.js copies it to Play Games); taps: only a game in progress changed. */
export function onProgressChanged(fn) { changeListeners.add(fn); }
/**
 * Entry [key] was saved: copy everything to the app soon (many saves in a row make one copy). While a puzzle is
 * played every tap saves the board, so those copies come at most every BACKUP_TAPS_MS (the whole progress was
 * rewritten every 1.5 s of play before, 2026-12-02 speed audit); anything else (points, a win, a setting) still
 * goes after BACKUP_MS, and everything goes at once when the app leaves the screen.
 */
export function progressChanged(key = '') {
  const taps = tapKey(key);
  for (const fn of changeListeners) { try { fn(taps); } catch (e) { console.error(e); } }
  if (!canBackUp()) return;
  const due = Date.now() + pause(taps ? BACKUP_TAPS_MS : BACKUP_MS);
  if (backupTimer && backupDue <= due) return;
  clearTimeout(backupTimer);
  backupDue = due;
  backupTimer = setTimeout(backupNow, due - Date.now());
}

restore();
if (canBackUp()) {
  backupNow(); // players updating from an older app get their copy right away
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') backupNow(); });
  window.addEventListener('pagehide', backupNow);
}

// ---- small helpers ----

/** Shares text: the app's share sheet, else the browser's, else copies it. Returns 'shared' | 'copied' | 'failed'. */
export async function share(text, title = 'Fenceline') {
  if (isApp) { call('share', text, title); return 'shared'; }
  if (navigator.share) {
    try { await navigator.share({ text }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'shared'; }
  }
  return (await copyText(text)) ? 'copied' : 'failed';
}

export async function copyText(s) {
  if (isApp) { call('copyText', s); return true; }
  try { await navigator.clipboard.writeText(s); return true; } catch (e) { /* fall back */ }
  const t = document.createElement('textarea');
  t.value = s; t.style.position = 'fixed'; t.style.opacity = '0';
  document.body.append(t); t.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ }
  t.remove();
  return ok;
}

/** Clipboard text, or null when it can't be read. */
export async function readClipboard() {
  if (isApp) { const t = call('readClipboard'); return t == null ? null : String(t); }
  if (navigator.clipboard && navigator.clipboard.readText) {
    try { return await navigator.clipboard.readText(); } catch (e) { return null; }
  }
  return null;
}
export const canReadClipboard = () => isApp || !!(navigator.clipboard && navigator.clipboard.readText);

export const canVibrate = () => isApp || !!navigator.vibrate;
export function vibrate(ms) {
  if (isApp) { call('vibrate', ms); return; }
  if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
}

export const canKeepAwake = () => isApp || !!navigator.wakeLock;
let wakeLock = null;
export async function keepScreenOn(on) {
  if (isApp) { call('keepScreenOn', !!on); return; }
  try {
    if (on && !wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}

// ---- Google Play Games leaderboards (Android app only; the web has none) ----

/** True when this app build has leaderboards switched on (Play Games ids filled in). */
export function gamesOn() { return isApp && call('gamesOn') === true; }
/** Sends a score to one board (key from points.js). Fire and forget; Play keeps the best. */
export function gamesSubmit(key, score) { if (gamesOn()) call('gamesSubmit', String(key), String(Math.round(score))); }
/** Signed in to Play Games right now (Play tries by itself when the app starts). Changes come as 'games-auth'. */
export function gamesSignedIn() { return gamesOn() && call('gamesSignedIn') === true; }
/** The player opts back in: Play shows its sign-in. The answer comes as 'games-auth' {signedIn}. */
export function gamesSignIn() { call('gamesSignIn'); }
/** Opens Play's own board screen: one board, or all of them when key is empty. Only when signed in. */
export function gamesShow(key = '') { call('gamesShow', String(key)); }
/** One Game Stats event for the player's Play Games profile (play-stats.js): its name and properties (numbers, words, true/false). */
export function gamesStat(name, props) { if (gamesOn()) call('gamesStat', String(name), JSON.stringify(props || {})); }
/** Adds n to a Play Games event counter (key "puzzle_solved" = ev_puzzle_solved in games.xml). */
export function gamesEvent(key, n = 1) { if (gamesOn() && n > 0) call('gamesEvent', String(key), String(Math.round(n))); }

/** Can this app save a file to the phone (video from the replay)? Older app builds can't. */
export const canSaveFile = () => isApp && !!native && typeof native.saveStart === 'function';

/**
 * Saves [blob] as [name] on the phone (a video to Movies/Fenceline, a PNG picture to Pictures/Fenceline), in pieces
 * so a long video never sits in one huge string. Returns where it went ("Movies/Fenceline"), or '' when it didn't work.
 */
export async function saveFile(blob, name) {
  if (!canSaveFile()) return '';
  const type = (blob.type || 'video/mp4').split(';')[0];
  if (call('saveStart', name, type) !== true) return '';
  const CHUNK = 192 * 1024;
  for (let at = 0; at < blob.size; at += CHUNK) {
    const text = await new Promise(res => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => res('');
      r.readAsDataURL(blob.slice(at, at + CHUNK));
    });
    const b64 = text.slice(text.indexOf(',') + 1);
    if (!b64 || call('saveChunk', b64) !== true) { call('saveAbort'); return ''; }
  }
  return String(call('saveEnd') || '');
}

/** Can the app hand the video it just saved to the share sheet? Older app builds can't. */
export const canShareSaved = () => canSaveFile() && typeof native.shareSaved === 'function';
/** Opens the share sheet for the video saveFile just wrote, with [text] along with it. Returns true when it opened. */
export function shareSaved(text = '') { return canShareSaved() && (text ? call('shareSaved', text) : call('shareSaved')) === true; }

// ---- events from the app ----

const handlers = new Map();
/** Listens for a bridge event ('nearby-message', 'open-url', ...). Returns an unsubscribe function. */
export function onNative(type, fn) {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type).add(fn);
  return () => handlers.get(type).delete(fn);
}
const win = typeof window !== 'undefined' ? window : {}; // store.js loads this file in Node tests too
win.fencelineNative = (type, payload) => {
  let p = payload;
  if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { /* keep as is */ } }
  const set = handlers.get(type);
  if (set) for (const fn of [...set]) { try { fn(p || {}); } catch (e) { console.error(e); } }
};

// ---- Android back button ----

let backHandler = null;
/** The app's back handler: return true when it did something (closed a dialog, left a game). */
export function setBackHandler(fn) { backHandler = fn; }
win.fencelineBack = () => {
  try { return !!(backHandler && backHandler()); } catch (e) { console.error(e); return false; }
};
// ---- going to the background (MainActivity.onStop) ----

const liveRooms = new Set();
/** A play-together link is open (on) or closed (off). While one is open the app keeps running a while in the background. */
export function roomOpen(link, on) { if (on) liveRooms.add(link); else liveRooms.delete(link); }
/** Asked by the app when it leaves the screen: true keeps the page's timers going for a few minutes, so a short
 *  trip to another app doesn't drop a game with friends; otherwise everything pauses at once (battery). */
win.fencelineBusy = () => liveRooms.size > 0;

// ---- links ----

/**
 * What a link asks for: { code } for a shared puzzle, { join } for a room invite, { daily } for today's daily, or null.
 * Understands ?p=CODE, ?join=CODE (&by=NAME), /fenceline/p/CODE and fenceline://p/CODE.
 */
/** A name from a link: printable characters only, trimmed, at most 20 ('' when there is none). */
export const plainName = (v) => [...String(v == null ? '' : v)].filter((ch) => { const k = ch.charCodeAt(0); return k >= 32 && k !== 127 && k !== 0x2028 && k !== 0x2029; }).join('').trim().slice(0, 20).trim();

export function parseLink(url) {
  const s = String(url || '');
  let q = '';
  try { q = new URL(s, 'https://penguinsoftware.dev/fenceline/').search; } catch (e) { q = ''; }
  const params = new URLSearchParams(q);
  // An invite link may carry the host's name (&by=Hana) for the "Joining Hana’s room…" card; plain characters, 20 at most.
  // and the room's pass (&k=...), which lets the link straight into a private room (room-pass.js).
  if (params.get('join')) return { join: params.get('join'), by: kind(plainName(params.get('by')), ''), k: /^[a-z0-9]{8}$/.test(params.get('k') || '') ? params.get('k') : '' };
  if (params.has('daily') || /^fenceline:\/\/daily/i.test(s)) return { daily: params.get('daily') || params.get('from') || 'daily' }; // fenceline://daily
  // A puzzle a player made rides whole in the link (?m=M1-..., made.js).
  if (params.get('m')) return { made: params.get('m') };
  if (params.get('p') || params.get('code')) return { code: params.get('p') || params.get('code') };
  const m = s.match(/(?:\/p\/|fenceline:\/\/p\/)([^?#\s]+)/i);
  if (m) { try { return { code: decodeURIComponent(m[1]) }; } catch (e) { return { code: m[1] }; } }
  if (/F[12]-/i.test(s)) return { code: s };
  return null;
}
