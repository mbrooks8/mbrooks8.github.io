// Cards opened from the main menu and the game: settings, enter a code,
// play together and join a game. Stats, history and the store are the Me card (shop.js). Learn (with the rules) is learn.js.
// They are taped paper cards with no titles: you tapped the button, so you know where you are.
import { privacyChoicesNeeded, privacyChoices, adSound } from './ads.js';
import { isApp, canKeepAwake, canVibrate, canReadClipboard, readClipboard } from './native.js';
import { crashOn, crashEnabled, setCrashEnabled } from './crash.js';
import { webStatsOn, webStatsEnabled, setWebStatsEnabled } from './firebase-web.js';
import { PuzzleCode } from './core.js';
import { OPEN_TEXT, PRIVATE_TEXT } from './room-open.js';
import { store, shopOn } from './store.js';
import { unlockDialog } from './unlock-ui.js';
import { el, onThemeChange, dialog, theme, text, button, pick, applyTheme, sk, volumeSlider, nameField, needsName, rulesLine } from './ui.js';
import { pencilLine, drawBox } from './sketch.js';
import { icon } from './icons.js';
import { applyVolumes, unlockSound } from './sound.js';
import { Mode } from './room.js';
import { cleanCode, Link, warmUp } from './net.js';
import { defaultName, privacyUrl, termsUrl } from './common.js';
import { sizePicks, choice } from './board-picks.js';
import { meDialog } from './shop.js';
import { canRemoveAds } from './purchases.js';
import { openGame } from './app.js';
import { friendsButton, friendsView } from './friends-ui.js';
import { onlineView } from './online-ui.js';
import { onlineOn, onlineSettingsChanged } from './online.js';
import { canGetPush, setGameInvites, pushTokenDialog } from './invite-push.js';
import { remindRows } from './remind-ui.js';
import * as stats from './stats.js';
import { rude } from './words.js';
import { feedbackUrl, gameVersion } from './feedback.js';
import { friends } from './friends-net.js';
import { blockedDialog } from './block-ui.js';
import { still } from './still-pic.js';

/** A hand-drawn tick box. */
function tickBox(on) {
  const c = el('canvas', { 'aria-hidden': 'true' });
  requestAnimationFrame(() => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(24 * dpr);
    queueMicrotask(() => still(c)); // drawn just below, then a picture (still-pic.js)
    const ctx = c.getContext('2d');
    drawBox(ctx, 24, 24, { fill: 'rgba(0,0,0,0)', stroke: theme.pal.inkSoft, width: 1.5, corner: 3, seed: 5, dpr });
    if (on) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pencilLine(ctx, 5, 12, 10, 18, theme.accent, 2.6, 3, 2);
      pencilLine(ctx, 10, 18, 21, 3, theme.accent, 2.6, 4, 2);
    }
  });
  return c;
}

export { sizePicks };

/** A long press on [b] (about half a second) runs [fn] instead of the button's tap. */
function onHold(b, fn) {
  let timer = 0, held = false;
  const cancel = () => { clearTimeout(timer); timer = 0; };
  b.addEventListener('pointerdown', () => { held = false; cancel(); timer = setTimeout(() => { held = true; timer = 0; fn(); }, 550); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, cancel);
  b.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  b.addEventListener('contextmenu', e => e.preventDefault());
  return b;
}

export function settingsDialog(onDone) {
  const col = el('div', { class: 'col settings', style: 'gap:0' });
  let d;
  // [flip]: the tick shows the opposite of the saved setting ("Fade finished numbers" is ticked while plainNumbers is off).
  // [get]/[put]: a switch kept somewhere else than store (crash reports: the app keeps it).
  const toggle = (label, key, flip = false, get = () => store[key], put = v => { store[key] = v; }) => {
    const on = get() !== flip;
    const t = el('button', { type: 'button', class: 'tick' + (on ? '' : ' off'), role: 'switch', 'aria-checked': on ? 'true' : 'false' });
    t.append(tickBox(on), el('span', { text: label }));
    t.addEventListener('click', () => { stats.track('setting_changed', { setting: key, on: get() === flip }); put(!get()); if (key === 'sound') { applyVolumes(); unlockSound(); adSound(store.sound); } build(); });
    return t;
  };
  // Taped scraps as on Me, with no headings (Michael's tick, audit 4 r5): the board, sound, friends, the reminder, the
  // look; the rest (stats, privacy, codes) as quiet lines at the foot. A scrap with nothing in it is left out.
  const scrap = (...kids) => (kids.length ? [el('div', { class: 'scrap setscrap' }, el('div', { class: 'tape', 'aria-hidden': 'true' }), ...kids)] : []);
  const build = () => {
    col.replaceChildren(
      ...scrap(
        toggle('Show mistakes', 'showErrors'),
        toggle('Cross out spare gaps', 'autoCross'),
        toggle('Timer', 'showTimer'),
        toggle('Fade finished numbers', 'plainNumbers', true),
        toggle('No hints', 'noHints'),
        ...(canKeepAwake() ? [toggle('Keep screen on', 'keepAwake')] : [])),
      ...scrap(
        toggle('Sound', 'sound'),
        ...(store.sound ? [volumeSlider('Effects', 'sfxVolume', 'fence'), volumeSlider('Music', 'musicVolume')] : []),
        ...(canVibrate() ? [toggle('Vibrate', 'haptics')] : [])),
      ...scrap(
        // Off: asks to be friends are quietly not shown, and people you play with get no Add for you (friends.js).
        toggle('Friend requests', 'friendAsks'),
        // Off: friends who tap your name see your paper and pencil but no numbers (friend-card.js).
        toggle('Show my numbers to friends', 'shareStats'),
        // Off: friends who are on see only that you are here, not what you are playing (playing-now.js).
        toggle('Show friends what I’m playing', 'sharePlaying'),
        // Online now (online.js, docs/online.md): off = counted but not listed, and nobody can ask you to play from it.
        ...(onlineOn() ? [toggle('Show me in Online now', 'showOnline', false, () => store.showOnline, v => { store.showOnline = v; onlineSettingsChanged(); }),
          toggle('Invites from anyone', 'strangerAsks', false, () => store.strangerAsks, v => { store.strangerAsks = v; onlineSettingsChanged(); })] : []),
        // Android app with a push worker: friends' game invites ring the phone with the game closed (invite-push.js).
        // Holding it shows this phone's Messaging token, for the Firebase console's "Send test message" (Michael, 2026-12-01).
        ...(canGetPush() ? [onHold(toggle('Game invites', 'gameInvites', false, () => store.gameInvites, setGameInvites), pushTokenDialog)] : []),
        // Players blocked from a name, a friend's card or a made puzzle (block-ui.js), only once there are any: Unblock is here.
        ...(friends.blockedList().length ? [el('div', { class: 'gap8 center' }, button(`Blocked (${friends.blockedList().length})`, () => blockedDialog(build), { size: 16, kind: 'link' }))] : [])),
      // Android app: the opt-in daily reminder and its time (remind-ui.js, daily-remind.js).
      ...scrap(...remindRows(toggle, () => build())),
      ...scrap(el('div', { class: 'picks around' }, ...[['system', 'Auto'], ['day', 'Day'], ['night', 'Night']].map(([k, label]) =>
        pick(label, store.theme === k, () => { stats.track('setting_changed', { setting: 'theme', value: k }); store.theme = k; applyTheme(); onThemeChange.forEach(f => f()); build(); })))),
      // Android app built with Firebase only: errors and usage stats go to the developer, with nothing personal in them.
      ...(crashOn() ? [toggle('Send crash reports and stats', 'crash', false, crashEnabled, setCrashEnabled)] : []),
      // The web build with a Firebase web config (firebase-web.js): the same switch for its stats, page speed and errors.
      ...(webStatsOn() ? [toggle('Send crash reports and stats', 'webStats', false, webStatsEnabled, setWebStatsEnabled)] : []),
      // EU/UK players can change their ad consent (wherever there are ads; Google says when it's needed).
      ...(privacyChoicesNeeded() ? [el('div', { class: 'gap12 center' }, button('Privacy choices', () => { d.close(); privacyChoices(); }, { size: 17, kind: 'link' }))] : []),
      // Play Store app only, once Play sells it: opens the store's Buy tab.
      ...(canRemoveAds() ? [el('div', { class: 'gap12 center' }, button('Remove ads', () => meDialog(build, 'buy'), { size: 17, kind: 'link' }))] : []),
      ...(isApp ? [] : [el('p', { class: 'about gap16' },
        'Playing on Android? ', el('a', { href: './Fenceline.apk', download: '' }, 'Download the app'), '.')]),
      // Android app (where the Shop is): the box for Michael's codes and gift codes, in plain sight (Michael, 2026-12-08).
      ...(shopOn() ? [el('div', { class: 'gap12 center' }, button('Redeem code', () => { d.close(); unlockDialog(); }, { size: 17, kind: 'link' }))] : []),
      // The privacy policy, always one tap away (Google Play asks for it inside the app too). The app opens it in the browser.
      // The terms of service sit beside it.
      el('p', { class: 'about gap12' }, el('a', { href: privacyUrl(isApp), target: '_blank', rel: 'noopener' }, 'Privacy'), ' · ',
        el('a', { href: termsUrl(isApp), target: '_blank', rel: 'noopener' }, 'Terms')),
      // A way to reach Michael (his Google Form, Remote Config feedback_url) and which version this is (audit 6 l1).
      ...(feedbackUrl() ? [el('p', { class: 'about gap8' }, el('a', { href: feedbackUrl(), target: '_blank', rel: 'noopener', onclick: () => stats.track('feedback_opened', {}) }, 'Send feedback'))] : []),
      ...(isApp ? [el('p', { class: 'about version', text: `Version ${gameVersion()}` })] : []),
    );
  };
  build();
  d = dialog(col, { onClose: onDone });
  return d;
}

/**
 * One box for any code a friend sent (Play together's Join; home has no Code button, puzzles arrive as links): a puzzle code (F1-…) opens that puzzle, a 4-letter room code joins that game
 * (then your name shows too, and the button says Join). [rooms]: also list the open rooms (Play together's Join).
 */
export function codeDialog(prefill = '', { rooms: withRooms = false, sheet = false } = {}) {
  let d;
  const input = el('input', { class: 'codein', type: 'text', placeholder: 'Code', 'aria-label': 'Code from a friend', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  input.style.textAlign = 'center'; input.style.fontSize = '22px';
  input.value = String(prefill || '').toUpperCase();
  const name = el('input', { class: 'codein namein', type: 'text', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: '20', autocomplete: 'nickname', spellcheck: 'false' });
  name.value = defaultName();
  const askName = needsName(); // the name lives on the Me tab; asked here only until one is set
  const nameRow = el('div', { class: 'gap8' }, sk(el('div', { class: 'field' }, name), { kind: 'under', stroke: 'inkSoft' }), rulesLine());
  const error = text('', { size: 15, color: 'error', cls: 'center' });
  /** A room code: exactly 4 letters or digits and not a puzzle code. */
  const roomCode = () => (!PuzzleCode.find(input.value) && input.value.replace(/[^a-z0-9]/gi, '').length === 4 ? cleanCode(input.value) : '');
  const stop = new AbortController();
  const join = (code, fromList = false, term = 0) => {
    if (askName && rude(name.value)) { error.textContent = 'Try another name.'; return; }
    if (askName) store.playerName = name.value.trim();
    stop.abort(); d.close();
    openGame({ mode: 'mp', role: 'join', code, ...(fromList ? { fromList: true, term } : {}) });
  };
  const go = () => {
    const puzzle = PuzzleCode.find(input.value), room = roomCode();
    if (puzzle) { stop.abort(); d.close(); openGame({ mode: 'code', code: puzzle.toString() }); }
    else if (room) join(room);
    else error.textContent = "Hmm, that's not a code. Room codes have 4 letters; puzzle codes start with F1.";
  };
  const goBtn = button('Play', go, { size: 22, kind: 'primary' });
  const shape = () => {
    const room = !!roomCode();
    if (room) warmUp(); // reach the play-together service while the name is typed, so Join starts at once
    nameRow.hidden = !room || !askName;
    goBtn.querySelector('.lbltext').textContent = room ? 'Join' : 'Play';
    error.textContent = '';
  };
  input.addEventListener('input', shape);
  for (const i of [input, name]) i.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  const kids = [sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'ink' }), nameRow, error];
  if (canReadClipboard()) {
    const paste = el('button', { type: 'button', class: 'pick', style: 'padding:8px 16px;font-size:16px;color:var(--ink)' },
      el('span', { class: 'lbl', style: 'display:inline-flex;gap:8px;align-items:center' }, icon('paste', 18), 'Paste'));
    paste.addEventListener('click', async () => {
      const t = await readClipboard();
      if (t == null) return;
      const c = PuzzleCode.find(t || ''); input.value = c ? c.toString() : (t || '').trim();
      shape();
    });
    kids.push(el('div', { class: 'center' }, sk(paste, { kind: 'wash', fill: 'paperShade' })));
  }
  kids.push(el('div', { class: 'gap14' }, goBtn));
  if (withRooms) {
    warmUp(); // the Join card (or an invite link): get connected now, for the list and for Join
    kids.push(el('hr', { class: 'divider' }), roomList(r => join(r.code, true, r.term), stop.signal));
  }
  d = dialog(el('div', { class: 'col' }, ...kids), { onClose: () => stop.abort() });
  if (sheet) d.overlay.classList.add('sheet'); // Together's Join: at the bottom of the screen, by the thumb (Michael, 2026-12-19)
  shape();
  // Join (rooms) doesn't pop the keyboard up: most people pick an open room or paste a link (Michael 2026-11-30).
  if (!withRooms && !sheet) setTimeout(() => (roomCode() ? name : input).focus(), 50);
}

/**
 * The open rooms (hosts who left "Open room" on; private rooms never show), found as they answer, with Look again at the
 * end. [onJoin](room) joins one; [signal] stops the looking (the card closed).
 */
function roomList(onJoin, signal) {
  const list = el('div', { class: 'col roomlist' });
  let scanning = false;
  const roomButton = r => button(`${r.coop ? 'Co-op' : 'Versus'} · ${r.board} · ${r.host} (${r.players}${r.playing ? ', playing' : ''})`, () => onJoin(r), { size: 16, kind: 'outline' });
  const look = () => {
    if (scanning) return;
    scanning = true;
    const found = [];
    const note = text('Looking for open rooms…', { size: 15, color: 'inkSoft', cls: 'center' });
    const draw = () => list.replaceChildren(...found.map(roomButton), note);
    draw();
    Link.findOpen({ signal, onRoom: r => { if (!signal.aborted) { found.push(r); draw(); } } }).then(() => {
      note.textContent = found.length ? '' : 'No open rooms right now.';
    }, e => { note.textContent = (e && e.message) || "Couldn't look for rooms."; }).finally(() => {
      scanning = false;
      if (signal.aborted) return;
      note.after(button('Look again', look, { size: 15, kind: 'outline' }));
    });
  };
  look();
  return list;
}

/** Joining a game (Play together's Join): the code box with the open rooms under it. (Invite links go straight into the room.) */
export const joinDialog = prefill => codeDialog(prefill, { rooms: true });

// ---- play together ----

/** What Open room and Private do, under the pick (here and on ⋯ Invite friends). */

export function playTogetherDialog() {
  let d;
  const col = el('div', { class: 'col togetherpage' });
  let open = store.mpOpen;
  let fv = null; // the Friends page, while it shows in this card
  let looking = null; // stops the open rooms' looking when the pick changes or the card closes
  let ov = null; // Online now (online-ui.js): who else is on, under the open rooms
  // In the Android app, also offer same-room play over Nearby (no internet).
  let via = isApp ? store.mpVia : 'online';
  // The name lives on the Me tab; asked here only until one is set (what's shown at first is kept on close).
  const nameRow = needsName() ? nameField(defaultName()) : null;
  const saveName = () => { if (nameRow && !store.playerName) store.playerName = defaultName(); };
  // Friends shows in this same card; its back arrow comes back here (× closes it all).
  const showFriends = () => { saveName(); stopLooking(); fv = friendsView(() => { fv.stop(); fv = null; fill(); }); col.replaceChildren(fv.el); };
  const stopLooking = () => { if (looking) looking.abort(); looking = null; if (ov) ov.stop(); ov = null; };
  const fill = () => {
    stopLooking();
    const kids = [];
    if (isApp) {
      kids.push(el('div', { class: 'choices' },
        choice('Online', 'friends anywhere', 'people', via === 'online', () => { via = 'online'; store.mpVia = via; fill(); }),
        choice('Same room', 'phones nearby', 'ping', via === 'nearby', () => { via = 'nearby'; store.mpVia = via; fill(); })));
    }
    // Co-op / Versus and the board are picked on the waiting page, once the room is made (Michael 2026-11-30): joiners never see them.
    if (nameRow) kids.push(nameRow);
    // Online rooms can be open (listed for anyone to join) or private (code only). Same-room play is always visible to phones nearby.
    if (via === 'online') kids.push(el('div', { class: 'picks around gap12' },
      pick('Open room', open, () => { open = true; store.mpOpen = true; fill(); }),
      pick('Private', !open, () => { open = false; store.mpOpen = false; fill(); })),
      // What the pick does, always shown (audit 2026-11-30).
      text(open ? OPEN_TEXT : PRIVATE_TEXT, { size: 14, color: 'inkSoft', cls: 'center roomwhat' }));
    // With Open room picked, the open rooms are right here, and a tap joins one (Michael, 2026-12-19: "if we are in open
    // room it should by default just show the open rooms"); Join is then only the code box.
    if (via === 'online' && open) {
      warmUp();
      looking = new AbortController();
      kids.push(roomList(r => { saveName(); stopLooking(); d.close(); openGame({ mode: 'mp', role: 'join', code: r.code, fromList: true, term: r.term }); }, looking.signal));
    }
    // Everyone else who has the game open, friends and people you played with first (Michael, 2026-12-24).
    if (via === 'online' && (ov = onlineView())) kids.push(ov.el);
    const go = role => {
      saveName();
      if (role === 'join' && via !== 'nearby') { codeDialog('', { sheet: true }); return; } // the code box, at the bottom, over this page
      stopLooking();
      d.close();
      if (role === 'join') { openGame({ mode: 'mp', role: 'join', via }); return; }
      // The room starts as co-op on your last home picks; the host changes them on the waiting page.
      const [w, h] = store.lastSize.split('x').map(Number);
      openGame({ mode: 'mp', role: 'host', mpMode: Mode.COOP, w, h, d: store.lastDifficulty, shape: store.lastShape, rand: { tiling: store.randomTiling, outline: store.randomOutline }, via, open: via === 'online' && open });
    };
    // Friends, then Host and Join, at the bottom of the page, by the thumb (Michael, 2026-12-19).
    kids.push(el('div', { class: 'togetherfoot' },
      ...(via === 'online' ? [el('div', { class: 'center' }, friendsButton(showFriends))] : []),
      el('div', { class: 'row gap16' },
        button('Host', () => go('host'), { size: 22, kind: 'primary' }),
        button('Join', () => go('join'), { size: 22, kind: 'outline' }))));
    col.replaceChildren(...kids);
  };
  fill();
  d = dialog(col, { onClose: () => { saveName(); stopLooking(); if (fv) fv.stop(); } });
  return d;
}


