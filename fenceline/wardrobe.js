// The Wardrobe, the second word on the Me card (Michael, 2026-12-05): everything you own is worn from one page.
// - On top, a taped strip of what you are wearing, one small picture per kind (pencil, paper, trace, fill, show,
//   sticker, ping set); a tap on one goes to its shelf.
// - Then the saved looks (looks.js): small pictures, a look's paper with its pencil across it. Tap one to wear all of
//   it; tap + to keep what you are wearing; hold a look (or tap the one you are wearing) for Rename, Save over it and
//   Remove. With two or more looks, "Any look" is a die for looks: another saved look on each new board, and it takes
//   over from the single dice while it is on.
// - Then every kind on the one page, one shelf under the other, only what is yours. Each shelf keeps its die and its
//   hearts (any-look.js), working as they do in the Shop. The small word under a thing says where it came from.
// No sentences here: the rings, hearts and pictures say it (Michael, 2026-12-05).
import { el, text, button, sk, dialog, theme, myLook } from './ui.js';
import { icon } from './icons.js';
import { store } from './store.js';
import * as stats from './stats.js';
import { BACKGROUNDS, PING_PACKS, PENCIL_GOODS, goodById, shelfRank, hasBackground, ownedPencils, pencilGood } from './cosmetics.js';
import { pencilBase, pencilShade, shadeName } from './pencils.js';
import { WIN_SLOTS } from './wins.js';
import { STICKERS, stickerNode } from './stickers.js';
import { canRoll, LOOK_KINDS, LOOK_WORDS } from './any-look.js';
import { LOOKS_MAX, LOOK_NAME_MAX } from './looks.js';
import { winSample } from './shop-win.js';
import { pingMark } from './ping-art.js';
import { pause } from './testing.js';
import { rude } from './words.js';
import { lazyPics } from './lazy-pic.js';
import { withRarity } from './rarity-mark.js';

/** How many of a shelf's first pictures are drawn at once (the rest when they come near the screen, lazy-pic.js). */
const FIRST = 24;

const PLAIN_PENCILS = ['Terracotta', 'Indigo', 'Ochre', 'Rose', 'Graphite'];
/** The word over each shelf. */
const SHELF_WORDS = { pencil: 'pencil', paper: 'paper', trace: 'trace', fill: 'fill', show: 'show', sticker: 'sticker', pings: 'pings' };
/** Where a thing came from: the Shop, or an achievement's gift. Free things say nothing. */
const from = g => (!g ? '' : g.earned ? 'Gift' : 'Shop');

/**
 * What the player may wear for [kind], in the Shop's order: [{ value, name, good, picture(), size }] ([size]: the
 * picture's width and height on the page, where it is always the same; lazy-pic.js draws those only near the screen).
 * [kit]: the Shop's own shelf pictures ({ pencilSample, paperSample }), so both pages draw a thing the same way.
 */
function things(kind, owned, kit) {
  // (Free ones, then cheapest kind first, as on the Shop's shelves; things of one rarity stay as listed.)
  return listed(kind, owned, kit).map((t, k) => ({ t, k })).sort((a, b) => shelfRank(a.t.good) - shelfRank(b.t.good) || a.k - b.k).map(x => x.t);
}
function listed(kind, owned, kit) {
  if (kind === 'pencil') {
    // (A pattern in one of its shades is a thing of its own here, named shade first: "Coral Vine".)
    return ownedPencils(owned).map(p => { const g = PENCIL_GOODS.find(x => x.pencil === pencilBase(p)), sh = pencilShade(p) ? shadeName(p) + ' ' : ''; return { value: p, name: g ? sh + g.name : PLAIN_PENCILS[p], good: g ? pencilGood(p) : null, picture: () => kit.pencilSample(p), size: [56, 30] }; });
  }
  if (kind === 'paper') return BACKGROUNDS.filter(b => hasBackground(b.id, owned)).map(b => ({ value: b.id, name: b.name, good: goodById('bg-' + b.id), picture: () => kit.paperSample(b), size: [44, 30] }));
  if (kind === 'sticker') {
    return STICKERS.filter(s => !s.rarity || owned.includes('sticker-' + s.id)).map(s => ({ value: s.id, name: s.name, good: goodById('sticker-' + s.id),
      picture: () => el('span', { class: 'stickersample' }, stickerNode(s.id, theme.accent, 30, theme.night) || el('span', { class: 'nosticker' })), size: [44, 30] }));
  }
  if (kind === 'pings') {
    return PING_PACKS.filter(p => !p.rarity || owned.includes('pings-' + p.id)).map(p => ({ value: p.id, name: p.name, good: goodById('pings-' + p.id),
      picture: () => el('span', { class: 'glyphs', 'aria-hidden': 'true' }, ...p.kinds.map(x => pingMark(x.key, myLook(), 46, p.id))) }));
  }
  const slot = WIN_SLOTS.find(s => s[0] === kind);
  return slot[2].filter(w => !w.rarity || owned.includes(kind + '-' + w.id)).map(w => ({ value: w.id, name: w.name, good: goodById(kind + '-' + w.id), picture: () => winSample(kind, w.id), size: [44, 30] }));
}

/**
 * The Wardrobe page. [kit]: { pencilSample, paperSample, refreshTheme, scrollBox } from the Me card (shop.js).
 * Returns its node; it keeps itself up to date.
 */
export function wardrobe(kit) {
  const strip = el('div', { class: 'scrap wornstrip' });
  const looksRow = el('div', { class: 'looksrow' });
  const shelves = el('div', { class: 'col wardshelves' });
  const root = el('div', { class: 'col wardrobe' }, strip, looksRow, shelves);
  let tiles = []; // { kind, value, name, node, heart, die }
  const heads = {}; // kind -> its shelf, for the strip's taps
  const pics = lazyPics(() => kit.scrollBox || null); // the shelves' pictures, drawn only near the screen

  const anyKind = kind => !store.anyLooks && store.anyLook.includes(kind);
  const ring = (node, on, seed) => { if ((node._sk.kind === 'ring') !== on) sk(node, { kind: on ? 'ring' : 'none', stroke: on ? 'accent' : null, seed }); node.classList.toggle('sel', on); node.setAttribute('aria-pressed', on ? 'true' : 'false'); };

  /** Wears one thing: by hand, so that shelf's die and Any look go off. */
  const wear = (kind, value) => {
    store.setAnyLook(kind, false); store.anyLooks = false;
    if (kind === 'pencil') store.pencil = value; else if (kind === 'paper') store.background = value; else if (kind === 'sticker') store.sticker = value;
    else if (kind === 'pings') store.pingPack = value; else store.setWin(kind, value);
    stats.track('setting_changed', { setting: 'wear_' + kind, on: true });
    changed(kind === 'pencil' || kind === 'paper');
  };

  /** After a change: the paper and pencil colours when they moved (the pictures near the screen are drawn again in them
   *  at once, the others when they come near), then the marks. The tiles themselves stay: over a thousand with everything owned. */
  const changed = (colours) => { if (colours) { kit.refreshTheme(); pics.redraw(); } update(); };

  const tile = (kind, t, seed, first) => {
    const b = sk(el('button', { type: 'button', class: 'good' }, t.size ? pics.pic(t.picture, t.size[0], t.size[1], first) : pics.pic(t.picture, 0, 0, true), el('span', { class: 'gname', text: t.name }),
      el('span', { class: 'gprice', text: from(t.good) })), { kind: 'none', seed });
    withRarity(b, t.good, seed);
    b.addEventListener('click', () => { if (store.wearing[kind] !== t.value || store.anyLook.includes(kind) || store.anyLooks) wear(kind, t.value); });
    const heart = el('button', { type: 'button', class: 'favheart', 'aria-label': `Favorite: ${t.name}` }, icon('heart', 18));
    heart.addEventListener('click', e => { e.stopPropagation(); stats.track('setting_changed', { setting: 'fav_' + kind, on: store.toggleFav(kind, t.value) }); update(); });
    tiles.push({ kind, value: t.value, name: t.name, node: b, heart, seed });
    return el('span', { class: 'goodbox' }, b, heart);
  };
  const dieTile = (kind, seed) => {
    const name = 'Any ' + LOOK_WORDS[kind];
    const b = sk(el('button', { type: 'button', class: 'good anygood' }, el('span', { class: 'anydie', 'aria-hidden': 'true' }, icon('dice', 26)), el('span', { class: 'gname', text: name })), { kind: 'none', seed });
    b.addEventListener('click', () => { const on = !anyKind(kind); stats.track('setting_changed', { setting: 'any_' + kind, on }); store.setAnyLook(kind, on); if (on) store.anyLooks = false; update(); });
    tiles.push({ kind, die: true, name, node: b, seed });
    return b;
  };

  /** A look's picture: its paper with its pencil across it. */
  const lookPicture = l => { const p = kit.paperSample(BACKGROUNDS.find(b => b.id === l.paper) || BACKGROUNDS[0]); p.classList.add('lookpaper'); p.append(kit.pencilSample(l.pencil)); return p; };

  /** The card for keeping a look ([at] < 0) or renaming one: a name and one button. */
  const nameCard = (at) => {
    const looks = store.looks;
    const input = el('input', { class: 'codein namein', type: 'text', 'aria-label': 'Name', maxlength: String(LOOK_NAME_MAX), autocomplete: 'off', spellcheck: 'false', placeholder: at < 0 ? store.lookName('') : '' });
    if (at >= 0) input.value = looks[at].n;
    const note = text('', { size: 14, color: 'error', cls: 'center namenote' });
    let d = null;
    const go = () => {
      if (rude(input.value.trim())) { note.textContent = 'Try another name.'; return; }
      if (at < 0 ? store.saveLook(input.value) : store.renameLook(at, input.value)) { if (at < 0) stats.track('setting_changed', { setting: 'look_saved', on: true }); d.close(); update(); }
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    d = dialog(el('div', { class: 'col lookcard' }, sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'inkSoft' }), note,
      button(at < 0 ? 'Save look' : 'Rename', go, { size: 19, kind: 'primary' })), { place: 'bottom' });
    input.focus();
  };

  /** Hold a look: Rename, Save over it, Remove. */
  const lookCard = (at) => {
    const l = store.looks[at];
    if (!l) return;
    let d = null;
    const then = f => () => { d.close(); f(); update(); };
    d = dialog(el('div', { class: 'col lookcard' },
      el('div', { class: 'lookhead' }, lookPicture(l), el('span', { class: 'gname', text: l.n })),
      button('Rename', then(() => nameCard(at)), { size: 18 }),
      button('Save over it', then(() => store.saveLook('', at)), { size: 18 }),
      button('Remove', then(() => store.removeLook(at)), { size: 17, kind: 'link' })), { place: 'bottom' });
  };

  const lookTile = (l, at, worn) => {
    const b = sk(el('button', { type: 'button', class: 'good looktile', 'aria-label': `${l.n}${worn ? ', in use' : ''}`, 'aria-pressed': worn ? 'true' : 'false' }, lookPicture(l), el('span', { class: 'gname', text: l.n })),
      { kind: worn ? 'ring' : 'none', stroke: worn ? 'accent' : null, seed: 1200 + at });
    b.classList.toggle('sel', worn);
    // A hold opens the look's card; so does the phone's own long-press, and a tap on the look you are wearing.
    let timer = 0, held = false;
    const open = () => { held = true; clearTimeout(timer); lookCard(at); };
    b.addEventListener('pointerdown', () => { held = false; clearTimeout(timer); timer = setTimeout(open, pause(500)); });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => clearTimeout(timer));
    b.addEventListener('contextmenu', e => { e.preventDefault(); if (!held) open(); });
    b.addEventListener('click', () => {
      if (held) { held = false; return; }
      if (worn) { lookCard(at); return; }
      // The whole look, picked by hand: every die goes off.
      for (const k of LOOK_KINDS) store.setAnyLook(k, false);
      store.anyLooks = false; store.wearLook(at);
      stats.track('setting_changed', { setting: 'look_worn', on: true });
      changed(true);
    });
    return b;
  };

  /** The strip and the looks: small, so simply drawn again. */
  const top = () => {
    const worn = store.wearing, owned = store.owned;
    strip.replaceChildren(el('div', { class: 'tape', 'aria-hidden': 'true' }), ...LOOK_KINDS.filter(k => heads[k]).map(k => {
      const t = things(k, owned, kit).find(x => x.value === worn[k]);
      const pic = k === 'pings' ? pingMark((PING_PACKS[0].kinds[0] || {}).key, myLook(), 26, worn.pings) : t ? t.picture() : el('span');
      const b = el('button', { type: 'button', class: 'wornspot', 'aria-label': `${SHELF_WORDS[k]}: ${t ? t.name : ''}` }, pic);
      b.addEventListener('click', () => heads[k].scrollIntoView({ block: 'start', behavior: 'smooth' }));
      return b;
    }));
    const looks = store.looks, on = store.anyLooks && looks.length > 1, wornAt = on ? -1 : store.lookWorn;
    const kids = [];
    if (looks.length > 1) {
      const die = sk(el('button', { type: 'button', class: 'good anygood looktile', 'aria-label': `Any look${on ? ', in use' : ''}`, 'aria-pressed': on ? 'true' : 'false' },
        el('span', { class: 'anydie', 'aria-hidden': 'true' }, icon('dice', 26)), el('span', { class: 'gname', text: 'Any look' })), { kind: on ? 'ring' : 'none', stroke: on ? 'accent' : null, seed: 1190 });
      die.classList.toggle('sel', on);
      die.addEventListener('click', () => { store.anyLooks = !on; stats.track('setting_changed', { setting: 'any_look', on: !on }); update(); });
      kids.push(die);
    }
    kids.push(...looks.map((l, at) => lookTile(l, at, at === wornAt)));
    if (looks.length < LOOKS_MAX) {
      const plus = el('button', { type: 'button', class: 'good lookplus', 'aria-label': 'Save look' }, el('span', { class: 'plusmark', 'aria-hidden': 'true', text: '+' }));
      plus.addEventListener('click', () => nameCard(-1));
      kids.push(plus);
    }
    looksRow.replaceChildren(...kids);
  };

  /** Marks what is worn (ring), the dice that are on, and the hearts. */
  const update = () => {
    // (Asked of the store once, not for each of a thousand tiles.)
    const worn = store.wearing, owned = store.owned, looksDie = store.anyLooks, dice = store.anyLook, favs = store.favLook, rolls = {};
    for (const k of LOOK_KINDS) rolls[k] = canRoll(k, owned);
    for (const t of tiles) {
      if (t.die) { const on = anyKind(t.kind); ring(t.node, on, t.seed); t.node.setAttribute('aria-label', `${t.name}, a different one of yours each board${on ? ', in use' : ''}`); continue; }
      const use = !looksDie && !dice.includes(t.kind) && worn[t.kind] === t.value;
      ring(t.node, use, t.seed);
      if (t.use !== use) { t.use = use; t.node.setAttribute('aria-label', `${t.name}, ${use ? 'in use' : 'yours'}`); }
      const fav = (favs[t.kind] || []).includes(String(t.value));
      t.heart.hidden = !rolls[t.kind]; // hearts are for the die, so only where there is one
      t.heart.classList.toggle('on', fav);
      t.heart.setAttribute('aria-pressed', fav ? 'true' : 'false');
    }
    top();
  };

  /** Every shelf, built once. */
  const build = () => {
    tiles = []; pics.stop();
    const owned = store.owned, kids = [];
    for (const kind of LOOK_KINDS) {
      const list = things(kind, owned, kit);
      delete heads[kind];
      if (list.length < 2 && !(list.length && kind !== 'sticker')) continue; // (a sticker shelf with only "No sticker" has nothing to wear)
      const n = LOOK_KINDS.indexOf(kind) * 100;
      heads[kind] = el('div', { class: 'wardshelf', 'data-kind': kind }, el('div', { class: 'wardword', text: SHELF_WORDS[kind] }),
        el('div', { class: 'shelf' + (kind === 'pings' ? ' pings' : '') }, ...(canRoll(kind, owned) ? [dieTile(kind, 2000 + n)] : []), ...list.map((t, k) => tile(kind, t, 2001 + n + k, kind === LOOK_KINDS[0] && k < FIRST))));
      kids.push(heads[kind]);
    }
    shelves.replaceChildren(...kids);
    update();
  };
  build();
  return root;
}
