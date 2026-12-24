// The Friends page (a tab of the Me card, and opened inside the Play together card or the room's lobby card with a back
// arrow) and the small
// notes when someone asks to be friends or a friend asks you to play (docs/friends.md). The page: asks to you, your
// friends (here now first, each with Invite, inviteToPlay; tap a name for their card, friend-card.js, which also has Remove friend), your own asks still waiting, and the people you played with, each with Add
// (not for someone who turned Friend requests off in Settings: their phone said so in the room, FKEY).
import { el, text, button, chip, pick, popNote, theme, closeAllDialogs } from './ui.js';
import { icon } from './icons.js';
import { pencilSwatch } from './sketch.js';
import { store, today, formatTime } from './store.js';
import { Mode } from './room.js';
import { openGame } from './app.js';
import { friends, onAsked, onInvited, onFriendsChange, lookForFriends, askFriend, answerFriend, inviteFriend, startFriends, friendsBusy, BUSY_NOTE } from './friends-net.js';
import { currentRoom } from './friends-room.js';
import { friendCard } from './friend-card.js';
import { shouldAskPush, answerPushAsk } from './invite-push.js';
import { shareRoom } from './play-cards.js';
import { playTogetherDialog } from './dialogs.js';
import { tune } from './config.js';
import * as stats from './stats.js';
import { playingText } from './playing-now.js';
import { puzzlesView } from './made-ui.js';
import { onMadeNews } from './made-net.js';
import { shownName } from './friends.js';
import { onOnlineAsk, muteAsker, startOnline } from './online.js';

/** "today", "yesterday", "3 days ago". */
export function whenText(at, now = Date.now()) {
  const day = t => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const n = Math.round((day(now) - day(at)) / 86400000);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 60 ? `${n} days ago` : 'a while ago';
}
/**
 * A friend's time on today's daily, "daily 4:12 · clean", or '' (Michael, 2026-12-02: friends' daily times). Only a time
 * for the same day's puzzle as mine shows; it is as of the last time both phones were on (their numbers, friends.js td).
 */
export function dailyText(f, day = today()) {
  const td = f && f.st && f.st.td;
  if (!td || td.d !== day) return '';
  const two = n => String(n).padStart(2, '0');
  const time = td.t >= 3600 ? `${Math.floor(td.t / 3600)}:${two(Math.floor(td.t / 60) % 60)}:${two(td.t % 60)}` : `${Math.floor(td.t / 60)}:${two(td.t % 60)}`;
  return `daily ${time}` + (td.c ? ' · clean' : '');
}
const games = g => (g === 1 ? '1 game' : `${g || 0} games`);
export const who = x => el('span', { class: 'pl frname' }, pencilSwatch(x.p || 0, theme.night), x.n);

/** Hosts a private co-op room on your home picks and invites friend [k] once it has a code. */
function hostFor(k) {
  const [w, h] = String(store.lastSize).split('x').map(Number);
  closeAllDialogs();
  openGame({ mode: 'mp', role: 'host', mpMode: Mode.COOP, w, h, d: store.lastDifficulty, shape: store.lastShape,
    rand: { tiling: store.randomTiling, outline: store.randomOutline }, via: 'online', open: false, invite: [k] });
}

/**
 * Invites friend [f] to play (Michael, 2026-12-01: "you can't invite your friends"): to the online room we're in, else
 * a new private co-op room on the home picks, whose lobby says how the invite went. In a room, [show](text, room)
 * says how it went; room is set when they couldn't be reached, so the page can offer the room's link instead.
 * [room]: the room to invite to when the caller knows it (invite-friends.js, in a game).
 */
export async function inviteToPlay(f, show, room = currentRoom()) {
  if (!room) { stats.track('friend_invited', { ok: 1, push: 0, fresh: 1 }); hostFor(f.k); return; }
  show('Inviting…', '');
  const res = await inviteFriend(f.k, room);
  show(res === 'here' ? 'Asked!' : res === 'sent' ? 'Sent to their phone' : 'Not on now', res ? '' : room);
  stats.track('friend_invited', { ok: res ? 1 : 0, push: res === 'sent' ? 1 : 0 });
}
/**
 * Watch friend [f]'s game (watch-game.js): a friend whose phone says its game can be watched (a room, or a solo board,
 * solo-watch.js), only while we are in no room ourselves, and today's daily only once we did ours.
 */
export const canWatch = f => !!(f && f.here && f.now && f.now.wa) && !currentRoom() && (f.now.m !== 'daily' || store.dailyDoneToday);
export function watchFriend(f) { stats.track('friend_watch', {}); closeAllDialogs(); openGame({ mode: 'watch', k: f.k, name: f.n, p: f.p }); }
/** Sends the room's link with the phone's share sheet (or copies it); [note] says when it was copied. */
export const sendLink = (room, note) => shareRoom(room, note);

/**
 * The Friends page, shown in place of a card's content (Michael, 2026-11-30: one card, not a second one on top).
 * [onBack] goes back to what the card showed (none on the Me card's Friends tab: no back arrow). Returns { el, stop }:
 * call stop when it goes away.
 */
export function friendsView(onBack) {
  startFriends();
  const col = el('div', { class: 'col frcol' });
  // On the Me card the page has two words, Friends and Puzzles (made-ui.js: puzzles players make).
  let page = 'friends', pz = null;
  const words = () => el('div', { class: 'picks around frwords' }, ...[['friends', 'Friends'], ['puzzles', 'Puzzles']].map(([id, label]) =>
    pick(label, page === id, () => { if (page !== id) { page = id; fill(); } }, { size: 17 })));
  const back = el('button', { type: 'button', class: 'cardback', 'aria-label': 'Back' }, icon('back', 22));
  back.addEventListener('click', () => onBack && onBack());
  const sent = new Map(); // friend key -> { t: 'Asked!' / 'Not on now', room: set when Send link is offered } after Invite
  const fill = () => {
    if (pz) { pz.stop(); pz = null; }
    if (!onBack && page === 'puzzles') { pz = puzzlesView(); col.replaceChildren(words(), pz.el); return; }
    const { friends: fs, asks, asked, met } = friends.lists();
    const kids = onBack ? [] : [words()];
    // Once, on Android with a friend: may friends' invites ring this phone? (Yes asks Android's own permission.)
    if (shouldAskPush()) kids.push(el('div', { class: 'frrow' }, text('Get friends’ invites with the game closed?', { size: 15 }),
      el('div', { class: 'frbtns' }, chip('Not now', false, () => { answerPushAsk(false); fill(); }, { size: 15 }), chip('Yes', false, () => { answerPushAsk(true); fill(); }, { size: 15 }))));
    // Someone else holds this phone's friend key id (a second tab, or a stranger): asks can't come in (friends-net.js).
    if (friendsBusy()) kids.push(text(BUSY_NOTE, { size: 14, color: 'inkSoft', cls: 'center' }));
    for (const a of asks) kids.push(el('div', { class: 'frrow' }, el('div', { class: 'frwho' }, who(a), text('wants to be friends', { size: 14, color: 'inkSoft' })),
      el('div', { class: 'frbtns' }, chip('Not now', false, () => answerFriend(a.k, false), { size: 15 }), chip('Yes', false, () => answerFriend(a.k, true), { size: 15 }))));
    for (const f of fs) {
      const note = sent.get(f.k);
      const daily = dailyText(f);
      const now = playingText(f.now); // what they are playing, when their phone says (playing-now.js)
      const right = [];
      // Invite always shows: a friend who's here gets a note, one with the app closed a push, else you send the link.
      if (note) right.push(note.room ? chip('Send link', false, () => sendLink(note.room, t => { sent.set(f.k, { t }); fill(); }), { size: 15 }) : text(note.t, { size: 14, color: 'inkSoft' }));
      else right.push(chip('Invite', false, () => invite(f), { size: 15 }));
      if (canWatch(f)) right.unshift(chip('Watch', true, () => watchFriend(f), { size: 15 }));
      // Tap the name: their card, in their paper and pencil, and the one place a friend is removed (friend-card.js; Michael, 2026-12-04).
      kids.push(el('div', { class: 'frrow' + (f.here ? ' here' : '') },
        el('button', { type: 'button', class: 'frwho frtap', 'aria-label': `${f.n}${now ? `, ${now.head}` : ''}${daily ? `, today’s ${daily}` : ''}: see their card`, onclick: () => { friendCard(f, inviteToPlay, () => friends.remove(f.k)); stats.track('friend_card', {}); } },
          who(f), f.here ? el('span', { class: 'frhere' }, now ? `● ${now.head}` : '● here') : text(note && note.room ? 'not on now' : f.at ? `played ${whenText(f.at)}` : '', { size: 14, color: 'inkSoft' }),
          now && now.sub ? text(now.sub, { size: 14, color: 'inkSoft', cls: 'frboard' }) : null,
          daily ? el('span', { class: 'frdaily' }, icon('check', 15), daily) : null),
        el('div', { class: 'frbtns' }, ...right)));
    }
    for (const a of asked) kids.push(el('div', { class: 'frrow' }, el('div', { class: 'frwho' }, who(a), text('asked', { size: 14, color: 'inkSoft' })),
      el('div', { class: 'frbtns' }, el('button', { type: 'button', class: 'plx', 'aria-label': `Take back the ask to ${a.n}`, onclick: () => friends.cancel(a.k) }, '×'))));
    if (!fs.length && !asks.length && !asked.length) kids.push(text(met.length ? 'Add the people you have played with. They will be asked the next time you are both on.' : 'Play a game together, and then you can add your friends here.', { size: 15, color: 'inkSoft', cls: 'center' }));
    // No one yet, on the Me card: a way to go and play together (audit 3, finding 9). The Play together card has its own.
    if (!fs.length && !asks.length && !asked.length && !met.length && !onBack) {
      kids.push(el('div', { class: 'gap14 frplay' }, button('Play together', () => { closeAllDialogs(); playTogetherDialog(); }, { size: 19, kind: 'outline', icon: 'people' })));
    }
    if (met.length) {
      kids.push(el('hr', { class: 'divider' }), text('Played with', { size: 14, color: 'inkSoft' }));
      const full = fs.length + asked.length >= tune('friends_max');
      for (const m of met.slice(0, 20)) kids.push(el('div', { class: 'frrow' }, el('div', { class: 'frwho' }, who(m), text(`${games(m.g)} · ${whenText(m.at)}`, { size: 14, color: 'inkSoft' })),
        el('div', { class: 'frbtns' }, full || m.shy ? null : chip('Add', false, () => { if (askFriend(m.k)) stats.track('friend_asked', {}); }, { size: 15 }))));
    }
    col.replaceChildren(...(onBack ? [back] : []), ...kids);
  };
  const invite = f => inviteToPlay(f, (t, room) => { sent.set(f.k, { t, room }); fill(); });
  const off = onFriendsChange(fill);
  const stopLooking = lookForFriends();
  fill();
  let stopped = false;
  return { el: col, stop() { if (stopped) return; stopped = true; off(); stopLooking(); if (pz) pz.stop(); } };
}

/** The Friends button on the Play together card: says how many are here, or that someone asked. onOpen() shows the page. */
export function friendsButton(onOpen) {
  const label = () => {
    const asks = friends.lists().asks.length, here = friends.hereCount();
    return asks ? `Friends (${asks} new)` : here ? `Friends (${here} here)` : 'Friends';
  };
  const b = button(label(), () => onOpen(), { size: 17, kind: 'link' });
  const off = onFriendsChange(() => { if (!b.isConnected) { off(); return; } b.querySelector('.lbltext').textContent = label(); });
  return b;
}

// ---- notes: someone asks to be friends, or a friend asks you to play ----

let box = null;
const notes = new Map();
function note(id, title, no, yes, yesLabel, ms = 0, gone = () => {}) {
  if (notes.has(id)) { gone(); return; }
  if (!box) { box = el('div', { class: 'knocks frnotes' }); document.body.append(box); }
  const done = () => { const c = notes.get(id); if (c) { c.remove(); notes.delete(id); } if (!notes.size && box) { box.remove(); box = null; } };
  const card = el('div', { class: 'knockcard', role: 'status' },
    el('div', { class: 'knocktitle', text: title }),
    yesLabel ? el('div', { class: 'row gap6 voterow' },
      chip('Not now', false, () => { done(); no(); }, { size: 15 }),
      chip(yesLabel, false, () => { done(); yes(); }, { size: 15 })) : null);
  popNote(card); // a yellow sticky note, like the game's notes
  if (!yesLabel) card.addEventListener('click', done); // only news: a tap puts it away
  notes.set(id, card);
  box.append(card);
  if (ms) setTimeout(() => { if (notes.get(id) === card) gone(); done(); }, ms);
}

/** At app start: notes for asks and invites that come in while the game is open. */
export function startFriendNotes() {
  onAsked(p => note('ask:' + p.k, `${p.n} wants to be friends.`, () => answerFriend(p.k, false), () => answerFriend(p.k, true), 'Yes'));
  onInvited((p, code) => note('inv:' + p.k + code, `${p.n} asks you to play.`, () => {}, () => {
    if (currentRoom() === code) return;
    closeAllDialogs();
    stats.track('friend_joined', {});
    openGame({ mode: 'mp', role: 'join', code });
  }, 'Join', 120000));
  // Someone on Online now asks you to play (online.js): Not now mutes them for a day; Join goes in as an invite link does.
  onOnlineAsk((a, done) => note('oask:' + a.k, `${a.n} asks you to play.`, () => { muteAsker(a.k); done(); }, () => {
    done();
    if (currentRoom() === a.r) return;
    closeAllDialogs();
    stats.track('online_joined', {});
    openGame({ mode: 'mp', role: 'join', code: a.r, byLink: true, hostName: a.n, pass: a.ps });
  }, 'Join', 60000, done));
  // A friend sent a puzzle they made, or solved one of yours (made-net.js).
  onMadeNews(ev => {
    if (!ev) return;
    const f = friends.lists().friends.find(x => x.k === ev.k), n = shownName(f && f.n);
    for (const m of ev.got) note('made:' + m.id, `${n} made you a puzzle.`, () => {}, () => { closeAllDialogs(); openGame({ mode: 'made', made: m }); }, 'Play', 120000);
    for (const s of ev.solved) note('msolved:' + ev.k + s.name, `${n} solved ${s.name} in ${formatTime(s.secs * 1000)}.${ev.points ? ` +${Math.round(ev.points / ev.solved.length)}` : ''}`, () => {}, () => {}, '', 12000);
  });
  // An ask answered on the Friends card (or on another phone's merge) loses its note.
  onFriendsChange(() => {
    const open = new Set(friends.lists().asks.map(a => 'ask:' + a.k));
    for (const [id, c] of [...notes]) if (id.startsWith('ask:') && !open.has(id)) { c.remove(); notes.delete(id); }
    if (!notes.size && box) { box.remove(); box = null; }
  });
  startFriends();
  startOnline();
}
