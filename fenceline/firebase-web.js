// Firebase for web players only (a browser, or the iPhone home-screen app): usage stats (Google Analytics for
// Firebase), page speed (Performance Monitoring), Remote Config, and the page's errors as `app_error` events
// (Crashlytics has no web version). Inside the Android app none of this runs: the app's own Firebase reports
// through the bridge, so no one is counted twice.
//
// Kept light: nothing loads until the page is idle (and never offline or with the switch off), then the
// Firebase JS SDK comes from Google's CDN as plain ES modules. Events sent before that wait in a short queue.
// Nothing personal: no names, no typed codes, links lose their ?p= / ?join= part, no ad signals.
// Settings "Send crash reports and stats" turns it all off (store.webStats). Browsers that send Global Privacy
// Control start with it off. In European time zones Analytics stores nothing on the device (cookieless pings).
import { isApp } from './native.js';
import { store } from './store.js';
import { useValues, defaults as configDefaults } from './config.js';
import { pause, signal } from './testing.js';

/** The web app's config from the Firebase console (project fenceline-33184; public identifiers, safe to publish). Empty = off. */
export const FIREBASE_WEB = {
  apiKey: 'AIzaSyACCcYNc4YCNHsFiKUTvt01SaQ1koK2WeU',
  authDomain: 'fenceline-33184.firebaseapp.com',
  projectId: 'fenceline-33184',
  storageBucket: 'fenceline-33184.firebasestorage.app',
  messagingSenderId: '1095800006816',
  appId: '1:1095800006816:web:f93a89a401330e51ef01c5',
  measurementId: 'G-BQFZGCEE2G',
};
export const SDK_VERSION = '12.18.0';
const CDN = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/`;
const QUEUE_MAX = 40;

// Tests set window.__fencelineFirebaseConfig ({} = none). A local copy (npm run serve, the tests) sends nothing.
const LOCAL = /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/;
const config = () => {
  if (typeof window === 'undefined') return {};
  if (window.__fencelineFirebaseConfig) return window.__fencelineFirebaseConfig;
  return LOCAL.test(location.hostname) ? {} : FIREBASE_WEB;
};

/** This build can send web stats: a browser (not the app) with a Firebase web config. */
export function webStatsOn() { const c = config(); return !isApp && !!(c.apiKey && c.appId); }
/** The Settings switch, on unless turned off (or the browser asks not to be tracked). */
export function webStatsEnabled() { return webStatsOn() && store.webStats; }
export function setWebStatsEnabled(on) {
  store.webStats = !!on;
  if (!fb) { if (on) start(); return; }
  try { fb.analytics.setAnalyticsCollectionEnabled(fb.a, !!on); } catch (e) { /* not loaded */ }
  if (fb.perf) { fb.perf.dataCollectionEnabled = !!on; fb.perf.instrumentationEnabled = !!on; }
}

/** Europe and nearby, guessed from the time zone: Analytics then keeps nothing on the device. */
export function strictRegion(tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '') {
  return /^(Europe\/|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe)$)/.test(tz); // the same list as the app's StatsText.europe
}

/** The page's address without its query (?p=CODE, ?join=ROOM) or #. */
const bare = (u) => { try { const x = new URL(u); return x.origin + x.pathname; } catch (e) { return ''; } };

let fb = null;        // { app, a, analytics, perf, perfMod, rc, rcMod } once loaded
let loading = null;
const queue = [];

function load() {
  if (loading) return loading;
  const imp = (m) => import(/* @vite-ignore */ CDN + `firebase-${m}.js`);
  loading = (async () => {
    const [appMod, analytics] = await Promise.all([imp('app'), imp('analytics')]);
    const app = appMod.initializeApp(config());
    const strict = strictRegion();
    analytics.setConsent({
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      analytics_storage: strict ? 'denied' : 'granted',
    });
    const a = analytics.initializeAnalytics(app, {
      config: {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: bare(location.href), page_referrer: document.referrer ? bare(document.referrer) : '',
      },
    });
    fb = { app, a, analytics };
    for (const [kind, x, y] of queue.splice(0)) send(kind, x, y);
    // Page speed and Remote Config are extras: a failure there never stops stats.
    try {
      if (!strict) {
        const perfMod = await imp('performance');
        fb.perfMod = perfMod; fb.perf = perfMod.getPerformance(app);
      }
    } catch (e) { /* blocked */ }
    return fb;
  })().catch((e) => { console.warn('firebase web', e && e.message); loading = null; return null; });
  return loading;
}

function send(kind, x, y) {
  try {
    if (kind === 'event') fb.analytics.logEvent(fb.a, x, y);
    else if (kind === 'prop') fb.analytics.setUserProperties(fb.a, { [x]: y });
  } catch (e) { /* never let stats break the game */ }
}

function push(kind, x, y) {
  if (!webStatsEnabled()) return false;
  if (fb) { send(kind, x, y); return true; }
  if (queue.length >= QUEUE_MAX) return false;
  queue.push([kind, x, y]);
  return true;
}

/** One Analytics event, the same names as the Android app's (web/stats.js passes them on). */
export function webLogEvent(name, params) { return push('event', String(name), params || {}); }
/** A user property (build, solved, ...). */
export function webUserProp(name, value) { push('prop', String(name), value == null ? null : String(value).slice(0, 36)); }
/** A screen, as Analytics' screen_view. */
export function webScreen(name) { webLogEvent('screen_view', { screen_name: String(name), firebase_screen: String(name) }); }

/** The page's own errors: one `app_error` event each (place, short message, file:line), like crash.js does for the app. */
export function webError(where, message, stack) {
  const at = /([\w-]+\.js):(\d+)/.exec(String(stack || ''));
  webLogEvent('app_error', {
    where: String(where).slice(0, 40),
    message: String(message || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/\?\S*/g, '').slice(0, 100),
    at: at ? `${at[1]}:${at[2]}` : '',
  });
}

/**
 * A timed step for Performance Monitoring: const t = webTrace('generate', { shape: 'HEX' }); ... t.stop({ cells: 90 }).
 * Returns a no-op when Performance is off or not loaded yet.
 */
export function webTrace(name, attrs) {
  const t0 = performance.now();
  let tr = null;
  try {
    if (fb && fb.perf && webStatsEnabled()) {
      tr = fb.perfMod.trace(fb.perf, String(name).slice(0, 100));
      for (const [k, v] of Object.entries(attrs || {})) if (v != null) tr.putAttribute(k, String(v).slice(0, 100));
      tr.start();
    }
  } catch (e) { tr = null; }
  return {
    attr(more) { try { for (const [k, v] of Object.entries(more || {})) if (tr && v != null) tr.putAttribute(k, String(v).slice(0, 100)); } catch (e) { /* ignore */ } },
    stop(metrics) {
      try { if (tr) { for (const [k, v] of Object.entries(metrics || {})) tr.putMetric(k, Math.round(Number(v) || 0)); tr.stop(); } } catch (e) { /* ignore */ }
      tr = null;
    },
    ms: () => performance.now() - t0,
  };
}

/**
 * Remote Config values for the web, the same template as the app's: { key: string }. [defaults] are used while
 * offline, with the switch off (Remote Config keeps an install ID too), or before the first fetch. Fetched at most every 12 hours.
 */
export async function webRemoteValues(defaults = {}) {
  if (!webStatsEnabled()) return { ...defaults };
  try {
    const f = await load();
    if (!f) return { ...defaults };
    if (!f.rc) {
      f.rcMod = await import(/* @vite-ignore */ CDN + 'firebase-remote-config.js');
      f.rc = f.rcMod.getRemoteConfig(f.app);
      f.rc.settings.minimumFetchIntervalMillis = 12 * 3600 * 1000;
      f.rc.defaultConfig = Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, String(v)]));
      await f.rcMod.fetchAndActivate(f.rc);
    }
    const all = f.rcMod.getAll(f.rc);
    return { ...defaults, ...Object.fromEntries(Object.entries(all).map(([k, v]) => [k, v.asString()])) };
  } catch (e) { return { ...defaults }; }
}

// Remote Config on the web, like the app: the values fetched last time are used from start-up, new ones from
// the next start (so prices never change while the Me card is open). The very first visit uses them at once.
const RC_KEY = 'fencelineRemoteConfig'; // not 'fenceline.': it is not progress (no cloud copy)
function cachedValues() { try { return localStorage.getItem(RC_KEY); } catch (e) { return null; } }
async function refreshValues() {
  if (!webStatsEnabled()) return;
  const had = cachedValues();
  const v = await webRemoteValues(configDefaults());
  if (!fb || !fb.rc) return; // not fetched (offline, blocked): keep what we had
  const text = JSON.stringify(v);
  try { localStorage.setItem(RC_KEY, text); } catch (e) { /* storage blocked */ }
  if (!had) useValues(v);
}

function start() {
  if (!webStatsEnabled() || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
  load().then((f) => { if (f) refreshValues(); });
}

// Start once the page has settled, so the first board never waits for it.
if (typeof window !== 'undefined' && webStatsOn()) {
  if (webStatsEnabled()) { const c = cachedValues(); if (c) useValues(c); }
  const later = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: pause(4000) }) : setTimeout(start, pause(2000)));
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  window.addEventListener('online', start);
} else if (typeof window !== 'undefined') signal('firebase-web-off'); // tests: decided, it never loads
