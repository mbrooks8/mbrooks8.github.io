// Game invites that ring a friend's phone with the game closed (docs/invite-push.md). Android app only for getting
// them; any player (web too) can send one. Only invites a friend sends on purpose: never reminders or news.
//
// - This phone asks the app for its Firebase Messaging token, has the invite worker (Remote Config push_url,
//   push/worker.js) seal it, and keeps the sealed "push address" (store.pushHandle). friends.js hands that address to
//   friends only, in the hi they swap when both are on; it is never shown, logged or put in the cloud save.
// - Inviting a friend who isn't on sends the worker {to: their address, k: my friend key, r: room code}.
// - The app shows an invite only from a key still on its friends list (we hand it the list, `pushFriends`), and
//   Settings' Game invites off forgets the token and tells friends the address is gone.
import { native, isApp, onNative } from './native.js';
import { store } from './store.js';
import { tune, onConfig } from './config.js';
import { validHandle } from './friends.js';

const call = (name, ...args) => { try { return native && typeof native[name] === 'function' ? native[name](...args) : undefined; } catch (_) { return undefined; } };

/** The worker's address from Remote Config, or '' (push off). */
export function pushUrl() {
  const u = String(tune('push_url') || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+(:\d+)?(\/[A-Za-z0-9._~/-]*)?$/i.test(u) || /^http:\/\/localhost(:\d+)?(\/|$)/.test(u) ? u : '';
}
/** Can this phone get invites with the game closed? (Android app with Firebase, and a worker to send through.) */
export const canGetPush = () => isApp && call('pushOn') === true && !!pushUrl();
/** Has Android let the app show notifications? */
export const pushAllowed = () => call('pushAllowed') === true;

async function post(path, body) {
  const url = pushUrl();
  if (!url) return null;
  try {
    const r = await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const o = await r.json().catch(() => ({}));
    return { status: r.status, ...o };
  } catch (_) { return null; }
}

/**
 * Sends friend [f] ({k, ph}) an invite to room [room] from me ([myKey]). Resolves 'sent', 'gone' (their address is dead:
 * forget it) or '' (no address, no worker, offline, too many).
 */
export async function sendPushInvite(f, myKey, room) {
  if (!f || !validHandle(f.ph) || !/^[a-z0-9]{4}$/.test(room)) return '';
  const res = await post('/invite', { to: f.ph, k: myKey, r: room });
  return !res ? '' : res.ok ? 'sent' : res.gone ? 'gone' : '';
}

/** A short hash of the token, so a new token (Firebase changes them now and then) gets a new address. */
async function short(token) {
  try {
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    return [...new Uint8Array(h).slice(0, 8)].map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (_) { return String(token.length); }
}

let book = null, started = false, busy = false;

function setHandle(ph, forToken = '') {
  if (store.pushHandle === ph && store.pushFor === forToken) return;
  const changed = store.pushHandle !== ph;
  store.pushHandle = ph; store.pushFor = forToken;
  if (changed && book) book.handleChanged();
}

/** Friends the app may show invites from: {key: name}. Names are ours (as saved here), never what an invite says. */
function tellApp() {
  if (!isApp || typeof (native && native.pushFriends) !== 'function') return;
  const list = {};
  if (book && store.gameInvites) for (const f of book.lists().friends) list[f.k] = f.n;
  call('pushFriends', JSON.stringify(list));
}

/** Brings everything in line with the setting, the friends list and Android's permission. */
export function syncPush() {
  if (!started) return;
  tellApp();
  const want = canGetPush() && store.gameInvites && book && book.friendKeys().length > 0 && pushAllowed();
  if (!want) {
    if (store.pushHandle) setHandle('');
    if (isApp && !store.gameInvites) call('pushStop'); // forget the token too
    return;
  }
  call('pushStart'); // the token comes back as 'push-token'
}

async function gotToken(token) {
  if (!started || busy || typeof token !== 'string' || !token) return;
  if (!(canGetPush() && store.gameInvites && pushAllowed())) return;
  const h = await short(token);
  if (store.pushHandle && store.pushFor === h) return;
  busy = true;
  try {
    const res = await post('/seal', { token });
    if (res && res.ok && validHandle(res.ph)) setHandle(res.ph, h);
  } finally { busy = false; }
}

/**
 * Start once (friends-net.js startFriends). [friendsBook]: friends.js book. [onInvite](k, room): an invite that came
 * by push while the game is open (the app hands it over instead of showing a notification).
 */
export function startInvitePush(friendsBook, onInvite) {
  if (started) return;
  started = true;
  book = friendsBook;
  onNative('push-token', p => { gotToken(p && p.token); });
  onNative('push-allowed', () => syncPush());
  onNative('friend-invite', p => {
    const k = p && p.k, r = String((p && p.r) || '');
    if (book && book.isFriend(k) && /^[a-z0-9]{4}$/.test(r) && store.gameInvites) onInvite(k, r);
  });
  book.onChange(() => { tellApp(); if (book.friendKeys().length && !store.pushHandle) syncPush(); });
  onConfig(() => syncPush());
  syncPush();
}

/** Settings' Game invites switch. On asks Android for permission when needed. */
export function setGameInvites(on) {
  store.gameInvites = !!on;
  if (on && canGetPush() && !pushAllowed()) call('pushAsk'); // the answer comes as 'push-allowed'
  syncPush();
}

/** The Friends page's one-time question: should friends' invites ring this phone? */
export const shouldAskPush = () => canGetPush() && store.gameInvites && !store.pushAsked && !pushAllowed() && !!book && book.friendKeys().length > 0;
export function answerPushAsk(yes) {
  store.pushAsked = true;
  if (yes) { if (!pushAllowed()) call('pushAsk'); syncPush(); } else setGameInvites(false);
}

/** Tests. */
export function _resetPush() { started = false; book = null; busy = false; }
