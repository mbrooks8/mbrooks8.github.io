// Cards opened from the main menu and the game: settings, enter a code,
// play together and join a game. Stats, history and the store are the Me card (shop.js). Learn (with the rules) is learn.js.
// They are taped paper cards with no titles: you tapped the button, so you know where you are.
import { privacyChoicesNeeded, privacyChoices, adSound } from './ads.js';
import { isApp, canKeepAwake, canVibrate, canReadClipboard, readClipboard } from './native.js';
import { crashOn, crashEnabled, setCrashEnabled } from './crash.js';
import { webStatsOn, webStatsEnabled, setWebStatsEnabled } from './firebase-web.js';
import { Shape, Boards, PuzzleCode } from './core.js';
import { store } from './store.js';
import { el, onThemeChange, dialog, theme, text, button, pick, applyTheme, sk, volumeSlider } from './ui.js';
import { pencilLine, drawBox } from './sketch.js';
import { icon } from './icons.js';
import { applyVolumes, unlockSound } from './sound.js';
import { Mode } from './room.js';
import { cleanCode, Link } from './net.js';
import { defaultName, GROUP_SIZES, cap } from './common.js';
import { shapeChip, outlineRow } from './shapes.js';
import { meDialog } from './shop.js';
import { canRemoveAds } from './purchases.js';
import { openGame } from './app.js';
import { canRemind, enableReminders, disableReminders, notificationsBlocked, openNotificationSettings, REMIND_HOURS, hourLabel, syncReminders } from './reminders.js';
import * as stats from './stats.js';

const FIRST = 5; // sizes shown before "more"

/** Size picks: the first few, then "more" opens the rest (and stays open while a hidden size is picked). */
export function sizePicks(sizes, current, onPick, isOpen, setOpen) {
  const open = isOpen() || sizes.indexOf(current) >= FIRST;
  const shown = open ? sizes : sizes.slice(0, FIRST);
  const rows = [];
  const per = open ? 4 : FIRST;
  for (let i = 0; i < shown.length; i += per) {
    rows.push(el('div', { class: 'picks gap16' }, ...shown.slice(i, i + per).map(s =>
      pick(s.replace('x', '×'), current === s, () => onPick(s), { size: 19 }))));
  }
  if (sizes.length > FIRST) {
    const more = pick(open ? 'less ▴' : 'more ▾', false, () => setOpen(!open), { size: 15, aria: open ? 'Fewer sizes' : 'More sizes' });
    if (open) rows.push(el('div', { class: 'more' }, more));
    else rows[rows.length - 1].append(more);
  }
  return rows;
}

/** A hand-drawn tick box. */
function tickBox(on) {
  const c = el('canvas', { 'aria-hidden': 'true' });
  requestAnimationFrame(() => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(24 * dpr);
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

export function settingsDialog(onDone) {
  const col = el('div', { class: 'col', style: 'gap:0' });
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
  // Android app: daily reminders. Turning them on asks the phone for notifications; then pick the hour they come.
  let denied = false; // the phone just said no to notifications
  const remindRows = () => {
    if (!canRemind()) return [];
    const rows = [toggle('Daily reminders', 'reminders', false, () => store.reminders,
      v => { denied = false; if (v) enableReminders().then(ok => { denied = !ok; build(); }); else disableReminders(); })];
    if (denied || (store.reminders && notificationsBlocked())) {
      rows.push(el('div', { class: 'gap8 center' }, button('Notifications are off. Turn them on', openNotificationSettings, { size: 16, kind: 'link' })));
    } else if (store.reminders) {
      rows.push(el('div', { class: 'picks around gap8' }, ...REMIND_HOURS.map(h =>
        pick(hourLabel(h), store.remindHour === h, () => { store.remindHour = h; syncReminders(); build(); }, { size: 16 }))));
    }
    return rows;
  };
  const build = () => {
    col.replaceChildren(
      toggle('Show mistakes', 'showErrors'),
      toggle('Cross out spare gaps', 'autoCross'),
      toggle('Timer', 'showTimer'),
      toggle('Sound', 'sound'),
      ...(store.sound ? [volumeSlider('Effects', 'sfxVolume', 'fence'), volumeSlider('Music', 'musicVolume')] : []),
      ...(canVibrate() ? [toggle('Vibrate', 'haptics')] : []),
      ...(canKeepAwake() ? [toggle('Keep screen on', 'keepAwake')] : []),
      ...remindRows(),
      // Android app built with Firebase only: errors and usage stats go to the developer, with nothing personal in them.
      ...(crashOn() ? [toggle('Send crash reports and stats', 'crash', false, crashEnabled, setCrashEnabled)] : []),
      // The web build with a Firebase web config (firebase-web.js): the same switch for its stats, page speed and errors.
      ...(webStatsOn() ? [toggle('Send crash reports and stats', 'webStats', false, webStatsEnabled, setWebStatsEnabled)] : []),
      el('hr', { class: 'divider' }),
      toggle('No hints', 'noHints'),
      toggle('Fade finished numbers', 'plainNumbers', true),
      el('hr', { class: 'divider' }),
      el('div', { class: 'picks around gap16' }, ...[['system', 'Auto'], ['day', 'Day'], ['night', 'Night']].map(([k, label]) =>
        pick(label, store.theme === k, () => { stats.track('setting_changed', { setting: 'theme', value: k }); store.theme = k; applyTheme(); onThemeChange.forEach(f => f()); build(); }))),
      // EU/UK players can change their ad consent (wherever there are ads; Google says when it's needed).
      ...(privacyChoicesNeeded() ? [el('div', { class: 'gap12 center' }, button('Privacy choices', () => { d.close(); privacyChoices(); }, { size: 17, kind: 'link' }))] : []),
      // Play Store app only, once Play sells it: opens the store's Buy tab.
      ...(canRemoveAds() ? [el('div', { class: 'gap12 center' }, button('Remove ads', () => meDialog(build, 'buy'), { size: 17, kind: 'link' }))] : []),
      ...(isApp ? [] : [el('p', { class: 'about gap16' },
        'Playing on Android? ', el('a', { href: './Fenceline.apk', download: '' }, 'Download the app'), '.')]),
    );
  };
  build();
  d = dialog(col, { onClose: onDone });
  return d;
}

/**
 * One box for any code a friend sent: a puzzle code (F1-…) opens that puzzle, a 4-letter room code joins that game
 * (then your name shows too, and the button says Join). [rooms]: also list the open rooms (Play together's Join, invite links).
 */
export function codeDialog(prefill = '', { rooms: withRooms = false } = {}) {
  let d;
  const input = el('input', { class: 'codein', type: 'text', placeholder: 'Code', 'aria-label': 'Code from a friend', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' });
  input.style.textAlign = 'center'; input.style.fontSize = '22px';
  input.value = String(prefill || '').toUpperCase();
  const name = el('input', { class: 'codein namein', type: 'text', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: '20', autocomplete: 'nickname', spellcheck: 'false' });
  name.value = defaultName();
  const nameRow = sk(el('div', { class: 'field' }, name), { kind: 'under', stroke: 'inkSoft' });
  const error = text('', { size: 15, color: 'error', cls: 'center' });
  /** A room code: exactly 4 letters or digits and not a puzzle code. */
  const roomCode = () => (!PuzzleCode.find(input.value) && input.value.replace(/[^a-z0-9]/gi, '').length === 4 ? cleanCode(input.value) : '');
  const stop = new AbortController();
  const join = (code, fromList = false) => {
    store.playerName = name.value.trim();
    stop.abort(); d.close();
    openGame({ mode: 'mp', role: 'join', code, ...(fromList ? { fromList: true } : {}) });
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
    nameRow.hidden = !room;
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
    // Open rooms: hosts who left "Open room" on show up here (private rooms never do).
    const list = el('div', { class: 'col' });
    let scanning = false;
    const roomButton = r => button(`${r.coop ? 'Co-op' : 'Versus'} · ${r.board} · ${r.host} (${r.players}${r.playing ? ', playing' : ''})`, () => join(r.code, true), { size: 16, kind: 'outline' });
    const look = () => {
      if (scanning) return;
      scanning = true;
      const found = [];
      const note = text('Looking for open rooms…', { size: 15, color: 'inkSoft', cls: 'center' });
      const draw = () => list.replaceChildren(...found.map(roomButton), note);
      draw();
      Link.findOpen({ signal: stop.signal, onRoom: r => { if (!stop.signal.aborted) { found.push(r); draw(); } } }).then(() => {
        note.textContent = found.length ? '' : 'No open rooms right now.';
      }, e => { note.textContent = (e && e.message) || "Couldn't look for rooms."; }).finally(() => {
        scanning = false;
        if (stop.signal.aborted) return;
        note.after(button('Look again', look, { size: 15, kind: 'outline' }));
      });
    };
    kids.push(el('hr', { class: 'divider' }), list);
    look();
  }
  d = dialog(el('div', { class: 'col' }, ...kids), { onClose: () => stop.abort() });
  shape();
  setTimeout(() => (roomCode() ? name : input).focus(), 50);
}

/** Joining a game (Play together's Join, or an invite link with its room code filled in): the code box with the open rooms under it. */
export const joinDialog = prefill => codeDialog(prefill, { rooms: true });

// ---- play together ----

/** A big choice button (Online / Same room, Co-op / Versus): shaded in when picked, with a short line under it. */
function choice(label, sub, ic, selected, onClick) {
  const b = el('button', { type: 'button', class: 'choice' + (selected ? ' sel' : ''), 'aria-label': label, 'aria-pressed': selected ? 'true' : 'false' });
  if (ic) b.append(icon(ic, 22));
  b.append(el('span', { text: label }), el('span', { class: 'sub', text: sub }));
  b.addEventListener('click', onClick);
  return selected ? sk(b, { kind: 'shaded', fill: 'accent', stroke: 'accent' }) : sk(b, { stroke: 'inkSoft', width: 1.6 });
}

/** Pick how to connect, co-op or versus and a board, then host or join. The board starts as your last solo picks. */
export function playTogetherDialog() {
  let d;
  const col = el('div', { class: 'col' });
  let coop = true; // co-op first (Michael)
  let shape = store.lastShape;
  let size = store.lastSize;
  let diff = store.lastDifficulty;
  let showAll = false;
  let open = store.mpOpen, explain = false;
  // In the Android app, also offer same-room play over Nearby (no internet).
  let via = isApp ? store.mpVia : 'online';
  const name = el('input', { class: 'codein namein', type: 'text', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: '20', autocomplete: 'nickname', spellcheck: 'false' });
  name.value = defaultName();
  const saveName = () => { store.playerName = name.value.trim(); };
  const fill = () => {
    const sizes = Boards.sizes(shape).concat(coop && !shape.outline ? GROUP_SIZES[shape.name] : []);
    if (!sizes.includes(size)) size = Boards.defaultSize ? Boards.defaultSize(shape) : Boards.sizes(shape)[1];
    const kids = [];
    if (isApp) {
      kids.push(el('div', { class: 'choices' },
        choice('Online', 'friends anywhere', 'people', via === 'online', () => { via = 'online'; store.mpVia = via; fill(); }),
        choice('Same room', 'phones nearby', 'ping', via === 'nearby', () => { via = 'nearby'; store.mpVia = via; fill(); })));
    }
    kids.push(
      el('div', { class: 'choices' },
        choice('Co-op', 'one shared loop', 'pen', coop, () => { coop = true; fill(); }),
        choice('Versus', 'first loop wins', 'arrow', !coop, () => { coop = false; fill(); })),
      sk(el('div', { class: 'field gap8' }, name), { kind: 'under', stroke: 'inkSoft' }),
      el('hr', { class: 'divider' }),
      el('div', { class: 'row shapes' }, ...Shape.entries.map(sh => shapeChip(sh, shape.tiling === sh, () => { shape = Shape.with(sh, shape.outline); fill(); }))),
      outlineRow(shape.outline, o => { shape = Shape.with(shape.tiling, o); fill(); }),
      ...sizePicks(sizes, size, s => { size = s; fill(); }, () => showAll, v => { showAll = v; fill(); }),
      el('div', { class: 'picks around gap12' }, ...['EASY', 'MEDIUM', 'HARD'].map(dd => pick(cap(dd), diff === dd, () => { diff = dd; fill(); }))),
    );
    // Online rooms can be open (listed for anyone to join) or private (code only). Same-room play is always visible to phones nearby.
    if (via === 'online') kids.push(el('div', { class: 'picks around gap12' },
      pick('Open room', open, () => { open = true; store.mpOpen = true; explain = true; fill(); }),
      pick('Private', !open, () => { open = false; store.mpOpen = false; explain = true; fill(); })),
      // What the pick means shows only once it's been tapped.
      ...(explain ? [text(open ? 'Shows up in the open rooms list.' : 'Only people with your code can join.', { size: 14, color: 'inkSoft', cls: 'center' })] : []));
    const go = role => {
      saveName();
      d.close();
      if (role === 'join') {
        if (via === 'nearby') openGame({ mode: 'mp', role: 'join', via });
        else joinDialog('');
        return;
      }
      const [w, h] = size.split('x').map(Number);
      openGame({ mode: 'mp', role: 'host', mpMode: coop ? Mode.COOP : Mode.VERSUS, w, h, d: diff, shape, via, open: via === 'online' && open });
    };
    kids.push(el('div', { class: 'row gap16' },
      button('Host', () => go('host'), { size: 22, kind: 'primary' }),
      button('Join', () => go('join'), { size: 22, kind: 'outline' })));
    col.replaceChildren(...kids);
  };
  fill();
  d = dialog(col, { onClose: saveName });
}


