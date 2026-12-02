// Error reports (Android app only): the page's own errors go to Firebase Crashlytics through the app (Crash.kt),
// as "non-fatal" reports with a few keys (screen, board, the step that failed) and the last breadcrumbs.
// In a browser they become `app_error` Analytics events (firebase-web.js); an app built without Firebase only writes
// to the console. The player can turn it off in Settings ("Send crash reports and stats"; the app keeps that switch,
// the web keeps store.webStats). Nothing personal goes in: no names, no codes the
// player typed, only where it failed and the error itself (the app also strips emails and link queries).
import { native, isApp } from './native.js';
import { webError } from './firebase-web.js';

const has = (name) => isApp && !!native && typeof native[name] === 'function';
function call(name, ...args) {
  if (!has(name)) return undefined;
  try { return native[name](...args); } catch (e) { return undefined; }
}

/** This app sends reports (an app built with Firebase). False on the web and in older apps. */
export function crashOn() { return call('crashOn') === true; }
/** The Settings switch (on unless turned off). */
export function crashEnabled() { return crashOn() && call('crashEnabled') !== false; }
export function setCrashEnabled(on) { call('crashSetEnabled', !!on); }

/** Keys shown with later reports: crashKeys({ screen: 'game', shape: 'HEX' }). */
export function crashKeys(keys) {
  for (const [k, v] of Object.entries(keys || {})) if (v !== undefined && v !== null) call('crashKey', String(k), String(v));
}

/** A breadcrumb: the last few go with the next report. */
export function breadcrumb(text) { call('crashLog', String(text).slice(0, 300)); }

const sent = new Set();
const MAX = 15;
/** Text of an error, an event's reason or anything thrown. */
function describe(err) {
  if (err == null) return { message: 'unknown', stack: '' };
  if (typeof err === 'string') return { message: err, stack: '' };
  const message = String(err.message || err.type || err.name || err).slice(0, 300);
  return { message: err.name && err.message && err.name !== 'Error' ? `${err.name}: ${message}` : message, stack: String(err.stack || '') };
}

/**
 * Something went wrong without stopping the game, at [where] ("room.join"): reported once per place and message,
 * at most 15 a run. [extra] adds keys first ({ code: 26508 }). Returns true when it went to the app.
 */
export function report(where, err, extra) {
  const { message, stack } = describe(err);
  console.warn('problem', where, message);
  const id = where + '|' + message.slice(0, 80);
  if (!isApp) { // the web build: an app_error event (firebase-web.js; nothing without its config or with the switch off)
    if (sent.has(id) || sent.size >= MAX) return false;
    sent.add(id);
    webError(where, message, stack);
    return false;
  }
  if (!crashOn()) return false;
  if (sent.has(id) || sent.size >= MAX) return false;
  sent.add(id);
  if (extra) crashKeys(extra);
  call('crashReport', String(where), message, stack.slice(0, 4000));
  return true;
}

// Uncaught errors and promise rejections. "Script error." (another site's script) and the harmless
// ResizeObserver note carry nothing to go on.
const IGNORE = /^(Script error\.?|ResizeObserver loop)/;
if (typeof window !== 'undefined' && window.addEventListener) {
  // A script the page's rule refused (index.html Content-Security-Policy): worth knowing, it is either a mistake of ours or someone trying.
  window.addEventListener('securitypolicyviolation', (ev) => {
    report('blocked', { message: `${ev.effectiveDirective || ev.violatedDirective}: ${String(ev.blockedURI || 'inline').slice(0, 120)}` });
  });
  window.addEventListener('error', (ev) => {
    const msg = String((ev && ev.message) || '');
    if (!ev || IGNORE.test(msg) || (!ev.error && !ev.filename)) return;
    report('uncaught', ev.error || { message: msg, stack: `    at ${ev.filename}:${ev.lineno || 0}:${ev.colno || 0}` });
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev && ev.reason;
    if (r && IGNORE.test(String(r.message || r))) return;
    report('promise', r);
  });
}
