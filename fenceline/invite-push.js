// Game invites that ring a friend's phone with the game closed (docs/invite-push.md). Android app only for getting
// them; any player (web too) can send one. Only invites a friend sends on purpose: never reminders or news.
//
// - This phone asks the app for its Firebase Messaging token, has the invite worker (Remote Config push_url,
//   push/worker.js) seal it, and keeps the sealed "push address" (store.pushHandle). friends.js hands that address to
//   friends only, in the hi they swap when both are on; it is never shown, logged or put in the cloud save.
// - It also leaves that address at the worker in a box for each friend (fillBoxes, POST /box): the box id comes from
//   the secret only this phone and that friend share (friends-seal.js pushBox). So a friend can ring this phone even
//   if both games were never on together since the address was made (Michael, 2026-12-20: "the invites aren't working").
// - Inviting a friend who isn't on sends the worker {to: their address, k: my friend key, r: room code}, or, with no
//   address from them (or a dead one), {box: their box for me, k, r}.
// - The app shows an invite only from a key still on its friends list (we hand it the list, `pushFriends`), and
//   Settings' Game invites off drops the address, empties the app's friends list and tells friends the address is gone.
//   (The app keeps its token: console messages use it, InvitePush.kt.)
import { native, isApp, onNative, copyText } from './native.js';
import { el, dialog, text, button } from './ui.js';
import { store } from './store.js';
import { tune, onConfig } from './config.js';
import { validHandle } from './friends.js';
import { pushBox } from './friends-seal.js';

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

/**
 * Sends friend [f] an invite through the box they left their address in for me ([secret] = friends.js secret(f.k)).
 * Resolves 'sent', or '' (no box, nothing in it, no worker, offline, too many).
 */
export async function sendBoxInvite(f, secret, myKey, room) {
  if (!f || !secret || !/^[a-z0-9]{4}$/.test(room)) return '';
  let box = '';
  try { box = await pushBox(secret, f.k); } catch (_) { return ''; }
  const res = await post('/invite', { box, k: myKey, r: room });
  return res && res.ok ? 'sent' : '';
}

/** Boxes renewed this often even when nothing changed (the worker empties a box left alone for 60 days). */
export const BOX_RENEW_MS = 7 * 24 * 3600 * 1000;
/** After a failed /box, wait this long before trying again (an older worker has no boxes). */
const BOX_RETRY_MS = 10 * 60 * 1000;
let filling = false, again = false, boxFailedAt = 0;
/**
 * Leaves this phone's push address in a box for every friend we share a secret with, and empties the boxes of
 * friends who are gone or when the address is gone (Game invites off). Only when something changed, or once a week.
 */
export async function fillBoxes() {
  if (!started || !book || !pushUrl()) return;
  if (filling) { again = true; return; }
  const ph = store.pushHandle, keys = book.friendKeys().filter(k => book.secret(k)).sort();
  const was = store.pushBoxed;
  const want = ph ? ph + '|' + keys.join(',') : '';
  if (was ? was.s === want && Date.now() - (+was.at || 0) < BOX_RENEW_MS : !want) return;
  if (Date.now() - boxFailedAt < BOX_RETRY_MS) return;
  filling = true;
  try {
    const items = [];
    const me = book.key;
    for (const k of keys) if (ph) items.push({ id: await pushBox(book.secret(k), me), ph });
    // What was left before and is no longer wanted: emptied (a friend removed, or no address any more).
    const before = was && was.s ? was.s.slice(was.s.indexOf('|') + 1).split(',').filter(Boolean) : [];
    for (const k of before) if (!ph || !keys.includes(k)) { const sec = book.secret(k); if (sec) items.push({ id: await pushBox(sec, me), ph: '-' }); }
    for (let i = 0; i < items.length; i += 20) {
      const res = await post('/box', { items: items.slice(i, i + 20) });
      if (!res || !res.ok) { boxFailedAt = Date.now(); return; }
    }
    store.pushBoxed = want ? { s: want, at: Date.now() } : null;
  } catch (_) { boxFailedAt = Date.now(); } finally {
    filling = false;
    if (again) { again = false; fillBoxes(); }
  }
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
  fillBoxes();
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
    if (isApp && !store.gameInvites) call('pushStop'); // older apps forgot the token here; now it stays for console messages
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
  book.onChange(() => { tellApp(); if (book.friendKeys().length && !store.pushHandle) syncPush(); fillBoxes(); });
  onConfig(() => { syncPush(); fillBoxes(); });
  syncPush();
  fillBoxes();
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

/**
 * Settings, hold Game invites: this phone's Messaging token, to paste into the Firebase console's "Send test message".
 * Only this player sees it (never logged or sent anywhere but the invite worker). Asks Android first when needed.
 */
export function pushTokenDialog() {
  if (!isApp) return null;
  const shown = el('p', { class: 'center', style: 'word-break:break-all;font-size:13px;user-select:text;-webkit-user-select:text' }, 'Getting this phone’s token…');
  let token = '';
  const note = text(pushAllowed() ? '' : 'Notifications are off for Fenceline, so nothing will show.', { size: 15, cls: 'center' });
  const copy = button('Copy', async () => { if (token && await copyText(token)) note.textContent = 'Copied.'; }, { size: 18, kind: 'primary' });
  copy.hidden = true;
  const off = onNative('push-token', p => {
    if (!p || typeof p.token !== 'string' || !p.token) return;
    token = p.token; shown.textContent = token; copy.hidden = false;
  });
  const offAllowed = onNative('push-allowed', p => { if (p && p.allowed) note.textContent = ''; });
  if (!pushAllowed()) call('pushAsk');
  call('pushStart');
  return dialog(el('div', { class: 'col gap12' }, shown, copy, note), { onClose: () => { off(); offAllowed(); } });
}

/** Tests. */
export function _resetPush() { started = false; book = null; busy = false; filling = false; again = false; boxFailedAt = 0; }
