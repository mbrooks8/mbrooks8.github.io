// Small helpers for the hand-drawn UI: themed palette, sketchy boxes, buttons, chips and dialogs.
import { DAY, NIGHT, setPaper, pencilColor, whenPaperGrain, drawBox, rgba, drawRing, drawShaded, drawWash, drawUnderline, inkOn, pencilStyle } from './sketch.js';
import { icon } from './icons.js';
import { store } from './store.js';
import { backgroundById } from './cosmetics.js';
import { motifTile, motifCorner, motifEdge, motifMotion, tileSize } from './stationery.js';
import { showPaperFx } from './paperfx.js';
import { play as playSound, applyVolumes } from './sound.js';
import { pause } from './testing.js';
import { rude, RULES } from './words.js';
import { barsFor } from './edges.js';
import { still } from './still-pic.js';

export const theme = { night: false, pal: DAY, accent: pencilColor(0, false) };
/** Your own pencil and paper right now, for drawing things in your line (ping-art.js). */
export const myLook = () => ({ color: theme.accent, style: pencilStyle(store.pencil), paper: theme.pal.paper });
/** In a co-op room the host's paper is used by everyone (an id from cosmetics.js, or '' for your own). */
let roomPaper = '';
export function setRoomPaper(id) { const v = id || ''; if (v === roomPaper) return false; roomPaper = v; applyTheme(); onThemeChange.forEach(f => f()); return true; }
/** The store's try-on: a paper shown everywhere while you think about buying it ('' puts yours back). Never saved. */
let previewPaper = '';
export function setPreviewPaper(id) { const v = id || ''; if (v === previewPaper) return false; previewPaper = v; applyTheme(); onThemeChange.forEach(f => f()); return true; }
/** An event page's try-on (event-ui.js): the pencil whose colour everything wears for now (null puts yours back). Never saved. */
let previewPencil = null;
export function setPreviewPencil(n) { const v = Number.isInteger(n) ? n : null; if (v === previewPencil) return false; previewPencil = v; applyTheme(); onThemeChange.forEach(f => f()); return true; }

/** A new board is starting: every Shop die that is on puts on another look of yours (any-look.js), and the screen follows.
 *  [skip]: kinds left alone; [taken]: values left to others (a room: the pencils your friends hold), see store.rollLook. */
export function freshLook(skip = [], taken = {}) { if (!store.rollLook(skip, taken)) return false; applyTheme(); onThemeChange.forEach(f => f()); return true; }

/** The paper on show right now (the try-on, the room's, or yours): an entry of cosmetics.js BACKGROUNDS. */
export const paperInUse = () => backgroundById(previewPaper || roomPaper || store.background);

const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

/** Colour [a] with [t] of colour [b] in it (both #rrggbb). */
const mixed = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

export function applyTheme() {
  const t = store.theme;
  const bg = paperInUse();
  setPaper(bg.day, bg.night);
  // (A dark paper, like Blackboard, is dark by day too: the whole app wears its night look while it is on.)
  theme.night = !!bg.dark || t === 'night' || (t === 'system' && !!(darkQuery && darkQuery.matches));
  theme.pal = theme.night ? NIGHT : DAY;
  theme.accent = pencilColor(previewPencil ?? store.pencil, theme.night);
  const root = document.documentElement;
  root.dataset.theme = theme.night ? 'dark' : 'light';
  const p = theme.pal;
  for (const [k, v] of Object.entries(p)) root.style.setProperty('--' + k, v);
  // Bigger words (Settings): no small print, thicker lines (style.css .bigwords) and a darker soft ink for the words.
  root.classList.toggle('bigwords', store.bigWords);
  if (store.bigWords) root.style.setProperty('--inkSoft', mixed(p.inkSoft, theme.night ? '#FFF8EC' : '#2A231B', .38));
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accentTint', rgba(theme.accent, 0x22 / 255));
  root.style.setProperty('--onAccent', inkOn(theme.accent, '#2E2925', '#FFF8EC'));
  whenPaperGrain(url => root.style.setProperty('--paperImg', `url(${url})`));
  root.style.setProperty('--motifTile', motifTile(bg.motif, theme.night));
  root.style.setProperty('--motifCorner', motifCorner(bg.motif, theme.night));
  root.style.setProperty('--motifEdge', motifEdge(bg.edge, bg.motif, theme.night));
  root.style.setProperty('--motifSize', tileSize(bg.motif) + 'px');
  paperMotion(motifMotion(bg.motif, theme.night));
  showPaperFx(bg.motif, theme.night);
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', p.paper);
  barsFor(theme.night);
  redrawBoxes();
}
/** The moving layer of a moving paper: one fixed element behind everything, moved by CSS (see style.css .paperfx). */
function paperMotion(m) {
  let fx = document.getElementById('paperfx');
  if (!m) { if (fx) fx.remove(); return; }
  if (!fx) { fx = document.createElement('div'); fx.id = 'paperfx'; fx.setAttribute('aria-hidden', 'true'); document.body.prepend(fx); }
  fx.className = 'paperfx fx-' + m.kind;
  fx.style.setProperty('--fxImg', m.image);
}
if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener('change', () => { if (store.theme === 'system') { applyTheme(); onThemeChange.forEach(f => f()); } });
export const onThemeChange = new Set();

// ---- sketchy boxes ----

let boxSeed = 11;
const ro = new ResizeObserver(entries => { const sizes = entries.map(e => skSize(e.target)); entries.forEach((e, k) => drawSk(e.target, sizes[k])); });

function color(name) {
  if (!name) return theme.pal.ink;
  if (name === 'accent') return theme.accent;
  if (name === 'accentTint') return rgba(theme.accent, 0x22 / 255);
  if (name.startsWith('#')) return name;
  return theme.pal[name] || name;
}

/** What drawSk needs to know of [node]'s size, read from the page (null: nothing to draw). */
function skSize(node) {
  if (!node._skCanvas || node._sk.kind === 'none') return null;
  const box = node.getBoundingClientRect();
  // --skx: the box is drawn that far in from each side (a tap area wider than its drawing, style.css .metabs).
  const ix = parseFloat(getComputedStyle(node).getPropertyValue('--skx')) || 0;
  return { width: box.width - 2 * ix, height: box.height };
}

function drawSk(node, r = skSize(node)) {
  const c = node._skCanvas;
  if (!c) return;
  // Nothing to draw (a shelf item nobody picked): no picture is made for it. The Shop has about 60 of these, and an
  // empty canvas the size of each was most of the wait when it opened (speed audit, 2026-12-02).
  if (node._sk.kind === 'none') { if (c.width || c.height) c.width = c.height = 0; node._skDrawn = ''; return; }
  if (!r || r.width < 2 || r.height < 2) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const o = node._sk;
  // The very same box drawn already (a kept card back on the page, a page laid out again): left as it is (speed, 2026-12-13).
  const drawn = [r.width, r.height, dpr, o.kind, o.seed, o.width, color(o.fill || (o.kind === 'wash' ? 'accentTint' : o.kind ? 'accent' : 'card')), color(o.stroke || (o.kind === 'under' ? 'inkSoft' : o.kind ? 'accent' : 'ink'))].join('|');
  if (node._skDrawn === drawn && c.width) return;
  node._skDrawn = drawn;
  c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr);
  const ctx = c.getContext('2d'); // (setting its width above has cleared it)
  const W = c.width, H = c.height;
  if (o.kind === 'ring') drawRing(ctx, W, H, { stroke: color(o.stroke || 'accent'), width: o.width || 2, seed: o.seed, dpr });
  else if (o.kind === 'shaded') drawShaded(ctx, W, H, { fill: color(o.fill || 'accent'), stroke: color(o.stroke || 'accent'), seed: o.seed, dpr });
  else if (o.kind === 'wash') drawWash(ctx, W, H, { fill: color(o.fill || 'accentTint'), stroke: o.stroke ? color(o.stroke) : null, dpr });
  else if (o.kind === 'under') drawUnderline(ctx, W, H, { stroke: color(o.stroke || 'inkSoft'), width: o.width || 1.8, seed: o.seed, dpr });
  else {
    drawBox(ctx, r.width, r.height, {
      fill: color(o.fill || 'card'), stroke: color(o.stroke || 'ink'), width: o.width || 2.2,
      corner: 10, seed: o.seed, dpr,
    });
  }
  still(c); // a picture from now on, not a layer of its own (still-pic.js)
}

/** Gives [node] a hand-drawn box behind its content. */
export function sk(node, opts = {}) {
  node.classList.add('sk');
  node._sk = { seed: (boxSeed++) * 17, ...opts };
  let c = node._skCanvas;
  if (!c) {
    c = document.createElement('canvas');
    c.className = 'sk-bg';
    c.setAttribute('aria-hidden', 'true');
    node.prepend(c);
    node._skCanvas = c;
    ro.observe(node);
  } else drawSk(node);
  return node;
}

/**
 * Makes [node] a yellow sticky note with a strip of tape that drops in with a small bounce (style.css .popnote): how
 * the game's notes and the cards that come in during play (a friend asks you to play, someone wants to join) show,
 * so they are seen at once (Michael, 2026-12-08).
 */
export function popNote(node) {
  sk(node, { fill: 'pop', stroke: 'ink', width: 2 });
  node.classList.add('popnote', 'dropin');
  node.append(el('span', { class: 'tape', 'aria-hidden': 'true' }));
  return node;
}

/** Stops watching the boxes in [nodes] that were made but never put on the page (home's build that changed nothing). */
export function dropBoxes(nodes) {
  for (const n of nodes) {
    if (!n || !n.querySelectorAll) continue;
    if (n._skCanvas) ro.unobserve(n);
    for (const k of n.querySelectorAll('.sk')) ro.unobserve(k);
  }
}

/** Draws every box again (a new colour). Every size is read first and only then is anything drawn: reading one after
 *  drawing another made the browser lay the whole page out again for each box. */
export function redrawBoxes() {
  const nodes = [...document.querySelectorAll('.sk')], sizes = nodes.map(skSize);
  nodes.forEach((n, k) => drawSk(n, sizes[k]));
}

// ---- elements ----

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid);
  return n;
}

/** A size for words set in code: never under what Bigger words asks for (style.css --mw). */
const fontPx = size => (size < 17 ? `max(var(--mw), ${size}px)` : size + 'px');

export function text(s, { size = 18, bold = false, color: col, cls = '' } = {}) {
  const n = el('div', { class: 'txt ' + cls, text: s });
  n.style.fontSize = fontPx(size);
  if (bold) n.classList.add('bold');
  if (col) n.style.color = `var(--${col})`;
  return n;
}

/**
 * A pencil button. kind: 'box' (plain box, the default), 'primary' (shaded in with the pencil colour),
 * 'outline' (pencil-colour box), 'link' (underlined words) or 'plain' (just the words).
 */
export function button(label, onClick, { size = 18, accent = null, cls = '', kind = 'box', icon: ic = null, aria = null, fill = null } = {}) {
  const b = el('button', { type: 'button', class: `btn btn-${kind} ` + cls });
  if (aria) b.setAttribute('aria-label', aria);
  const lbl = el('span', { class: 'lbl' });
  if (ic) lbl.append(icon(ic, Math.round(size * 1.15)));
  lbl.append(el('span', { class: 'lbltext', text: label }));
  b.append(lbl);
  b.style.fontSize = fontPx(size);
  if (accent) b.style.color = `var(--${accent})`;
  b.addEventListener('click', onClick);
  // [fill]: a fixed colour for a shaded button instead of the pencil's (Collect, goals-ui.js); its words are then light.
  if (kind === 'primary') return sk(b, { kind: 'shaded', fill: fill || 'accent', stroke: fill || 'accent' });
  if (kind === 'outline') return sk(b, { stroke: 'accent', fill: 'card' });
  if (kind === 'link') return sk(b, { kind: 'under', stroke: 'inkSoft' });
  if (kind === 'plain') return b;
  return sk(b, { stroke: accent || 'ink' });
}

/** A choice shown as plain words, ringed in pencil when picked (the ring is the signal, not only the colour). */
export function pick(label, selected, onClick, { size = 19, aria = null } = {}) {
  const b = el('button', { type: 'button', class: 'pick' + (selected ? ' sel' : ''), 'aria-pressed': selected ? 'true' : 'false' });
  if (aria) b.setAttribute('aria-label', aria);
  b.append(el('span', { class: 'lbl', text: label }));
  b.style.fontSize = fontPx(size);
  b.addEventListener('click', onClick);
  return selected ? sk(b, { kind: 'ring', stroke: 'accent' }) : b;
}

/** A small icon button with a word under it (home screen row, game bottom bar). */
export function iconButton(name, label, onClick, { size = 26, aria = null, cls = '' } = {}) {
  const b = el('button', { type: 'button', class: 'iconlink ' + cls, 'aria-label': aria || label });
  b.append(icon(name, size));
  if (label) b.append(el('span', { class: 'iclbl', text: label }));
  b.addEventListener('click', onClick);
  return b;
}

export function chip(label, selected, onClick, { size = 16 } = {}) {
  const b = el('button', { type: 'button', class: 'chip' + (selected ? ' sel' : '') });
  b.append(el('span', { class: 'lbl', text: label }));
  b.style.fontSize = fontPx(size);
  b.addEventListener('click', onClick);
  return sk(b, { fill: selected ? 'accentTint' : 'card', stroke: selected ? 'accent' : 'inkSoft', width: selected ? 2.4 : 1.6 });
}

/**
 * "Your name", what other players see (Me tab; Play together only until a name is set). Saved as it is typed.
 * [value]: what to show at first (common.js defaultName). [onSave]: called after each save.
 */
export function nameField(value, onSave) {
  const input = el('input', { class: 'codein namein', type: 'text', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: '20', autocomplete: 'nickname', spellcheck: 'false' });
  input.value = value || '';
  // A name with a rude word is not kept (store.js): the last good one stays, and a small note says so.
  const note = text('', { size: 14, color: 'error', cls: 'center namenote' });
  const save = () => { const v = input.value.trim(); note.textContent = rude(v) ? 'Try another name.' : ''; store.playerName = v; if (onSave) onSave(); };
  input.addEventListener('input', save);
  input.addEventListener('change', save);
  return el('div', { class: 'gap8 namebox' }, sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'inkSoft' }), note, rulesLine());
}
/** The one line of rules under a field where a player types a name others see (SAFE-07). */
export const rulesLine = () => text(RULES, { size: 14, color: 'inkSoft', cls: 'center namerules' });
/** Asks for a name on Play together cards only while none was ever set (after that it lives on the Me tab). */
export const needsName = () => !store.playerName.trim();

export function row(...kids) { return el('div', { class: 'row' }, ...kids); }

// ---- dialogs ----

const openDialogs = [];
/** True while one card is swapped for another (quickly()): the old one goes at once and the new one is there at once. */
let quick = false;
/**
 * Runs [f], in which open cards are swapped for others (the home bar's tabs): a card closed in it goes at once instead
 * of fading out, and a card opened in it is there on its first frame instead of fading in, so a swap looks instant and
 * the dim behind the cards never blinks (speed, 2026-12-13).
 */
export function quickly(f) { const was = quick; quick = true; try { return f(); } finally { quick = was; } }
/** Called each time the last open card closes. */
export const onDialogsClosed = new Set();

/**
 * A taped paper card holding [content]. Returns { close }.
 * place: 'center' (default), 'bottom' (win card: no dimming, so the board stays in view) or 'note'
 * (a sticky note under the top-right ⋯ button). Cancelable cards get a small × in the corner.
 */
export function dialog(content, { cancelable = true, onClose, place = 'center', closeX = true } = {}) {
  const card = el('div', { class: 'card paper place-' + place, role: 'dialog', 'aria-modal': 'true' });
  card.style.setProperty('--tilt', ((boxSeed++ % 5) - 2) * 0.25 + 'deg');
  card.append(el('div', { class: 'tape', 'aria-hidden': 'true' }));
  const inner = el('div', { class: 'card-inner' }, content);
  card.append(inner);
  const overlay = el('div', { class: 'overlay place-' + place + (quick ? ' instant' : '') }, card);
  let closed = false;
  const d = {
    close() {
      if (closed) return;
      closed = true;
      if (quick) overlay.remove(); // swapped for another card: gone at once
      else {
        overlay.classList.add('closing');
        setTimeout(() => overlay.remove(), pause(140)); // after the closing fade (quicker in fast tests)
      }
      const i = openDialogs.indexOf(d);
      if (i >= 0) openDialogs.splice(i, 1);
      if (onClose) onClose();
      if (!openDialogs.length) onDialogsClosed.forEach(f => f());
    },
    cancelable,
    overlay, // its dimming layer, for a look of its own (app.js: the bar's pages; Join's sheet)
  };
  if (cancelable && closeX && place !== 'note') {
    const x = el('button', { type: 'button', class: 'closex', 'aria-label': 'Close' }, icon('x', 20));
    x.addEventListener('click', () => d.close());
    card.append(x);
  }
  overlay.addEventListener('click', e => { if (e.target === overlay && cancelable) d.close(); });
  document.body.append(overlay);
  openDialogs.push(d);
  return d;
}

export function closeTopDialog() {
  const d = openDialogs[openDialogs.length - 1];
  if (d && d.cancelable) { d.close(); return true; }
  return !!d;
}
// A keyboard's Escape closes the card on top, like the phone's Back button.
document.addEventListener('keydown', e => { if (e.key === 'Escape' && openDialogs.length) { e.preventDefault(); closeTopDialog(); } });

/** The dialog on top, or null. */
export function topDialog() { return openDialogs[openDialogs.length - 1] || null; }
export function closeAllDialogs() { [...openDialogs].forEach(d => d.close()); }

/** A volume slider row for a saved setting ('sfxVolume' or 'musicVolume'); [sample] plays a sound when let go. */
export function volumeSlider(label, key, sample) {
  const input = el('input', { type: 'range', min: '0', max: '100', step: '5', value: String(store[key]), 'aria-label': label + ' volume', class: 'vol' });
  input.addEventListener('input', () => { store[key] = +input.value; applyVolumes(); });
  if (sample) input.addEventListener('change', () => playSound(sample));
  return el('label', { class: 'volrow' }, el('span', { text: label }), input);
}

/**
 * A bottom-bar button (the game's and the maker's tools): a ringed icon with one word under it. kind 'wash': shaded,
 * for the pen. b._set(icon, word, aria) changes all three.
 */
export function toolButton(name, word, aria, onClick, { kind = 'ring', cls = '' } = {}) {
  const ring = el('span', { class: 'ring' }, icon(name, 28));
  const b = el('button', { type: 'button', class: 'tool ' + cls, 'aria-label': aria }, ring, el('span', { class: 'word', text: word }));
  sk(ring, kind === 'wash' ? { kind: 'wash', fill: 'accentTint', stroke: 'accent' } : { kind: 'ring', stroke: 'inkSoft', width: 1.6 });
  b.addEventListener('click', onClick);
  b._set = (n, w, a) => { ring.querySelector('svg').replaceWith(icon(n, 28)); b.querySelector('.word').textContent = w; b.setAttribute('aria-label', a); };
  return b;
}
