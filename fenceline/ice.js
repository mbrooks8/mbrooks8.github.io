// The relay servers for play together (docs/relay.md). Two phones on different networks talk over WebRTC: most home
// Wi-Fi lets them reach each other directly, but mobile data usually needs a relay (TURN) in between. PeerJS's own free
// relays (eu-0 / us-0.turn.peerjs.com) are gone (their names stopped resolving by 2026-12-23), so the invite worker
// (push/worker.js /ice, Remote Config push_url) hands out short-lived Cloudflare TURN logins. They are kept here until
// shortly before they run out; without any (no worker, no network, tests), phones still try direct lines through STUN.
// Everything that opens a Peer (peer-open.js, openrooms.js) takes its options from peerOptions() below.
import { tune } from './config.js';

/** Direct lines only: what the phone finds out about its own address. Always given, relay or not. */
export const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const KEY = 'fenceline_ice';
/** Fetch fresh logins once less than this is left on the kept ones (a room can last a few hours). */
const RENEW_MS = 6 * 3600 * 1000;
/** How long to wait for the worker before going on without a relay, and how soon to ask again after it failed. */
export const ICE_WAIT_MS = 4000;
const RETRY_MS = 60 * 1000;

const hasWindow = () => typeof window !== 'undefined';
let kept = null, asking = null, failedAt = 0;

function read() {
  if (kept) return kept;
  try { const o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && Array.isArray(o.s) && o.until > 0) kept = o; } catch (_) {}
  return kept;
}

/** The relay servers to use now ([] when there are none, or only a few minutes are left on them). */
export function relays(now = Date.now()) {
  const o = read();
  return o && o.until - now > 5 * 60 * 1000 ? o.s : [];
}

/** Options for new Peer(): window.FENCELINE_PEER (e.g. a local test server) wins; else the public cloud with our relays. */
export function peerOptions() {
  const test = hasWindow() && window.FENCELINE_PEER;
  if (test) return Object.assign({ debug: 0 }, test);
  return { debug: 0, config: { iceServers: [...STUN, ...relays()] } };
}

/** Only servers a browser can use: turn/turns/stun urls, short strings. Anything else from the network is dropped. */
export function cleanServers(list) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 6).map((s) => {
    if (!s || typeof s !== 'object') return null;
    const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => typeof u === 'string' && u.length < 200 && /^(turns?|stun):[a-z0-9.-]+(:\d+)?(\?transport=(udp|tcp))?$/i.test(u)).slice(0, 8);
    if (!urls.length) return null;
    const out = { urls };
    if (s.username !== undefined) { out.username = String(s.username).slice(0, 300); out.credential = String(s.credential || '').slice(0, 300); }
    return out;
  }).filter(Boolean);
}

function workerUrl() {
  const u = String(tune('push_url') || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~/-]*)?$/i.test(u) || /^http:\/\/localhost(:\d+)?(\/|$)/.test(u) ? u : '';
}

/**
 * Makes sure relay logins are kept, fetching them when there are none or they are running out. Resolves when there are
 * fresh ones, or after ICE_WAIT_MS at most (then the game goes on with what it has). Never rejects.
 */
export function readyIce(now = Date.now(), f = hasWindow() ? window.fetch.bind(window) : null) {
  if (!hasWindow() || window.FENCELINE_PEER) return Promise.resolve();
  const o = read();
  if (o && o.until - now > RENEW_MS) return Promise.resolve();
  const url = workerUrl();
  if (!url || !f || now - failedAt < RETRY_MS) return Promise.resolve();
  if (!asking) {
    const mine = asking = f(url + '/ice').then((r) => r.json()).then((j) => {
      const s = cleanServers(j && j.ok ? j.iceServers : null);
      const until = j && Number.isFinite(j.until) ? j.until : 0;
      if (!s.length || until <= Date.now()) throw new Error('no relay');
      kept = { s, until };
      try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch (_) {}
    }).catch(() => { failedAt = Date.now(); }).finally(() => { if (asking === mine) asking = null; });
  }
  // Logins still good for a while: use them now and let the fresh ones come in behind.
  if (o && relays(now).length) return Promise.resolve();
  let timer = 0;
  return Promise.race([asking, new Promise((res) => { timer = setTimeout(res, ICE_WAIT_MS); })]).finally(() => clearTimeout(timer));
}

/** Tests: forget what is kept. */
export function _resetIce() { kept = null; asking = null; failedAt = 0; try { localStorage.removeItem(KEY); } catch (_) {} }
