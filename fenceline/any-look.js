// "Any pencil", "Any paper"...: a different look of yours on each new board (Michael, 2026-12-04). The Shop's die on a
// shelf turns it on for that shelf; each new board then puts on another pencil, paper, win part, sticker or ping set,
// only ever one the player owns (or a free one), and never the one just used when there is another. Hearted looks
// (the heart on each of yours in the Shop) narrow a die to the player's favourites.
// Pure (no DOM, no storage) so the tests can run it. Lessons and boards picked up again keep the look they had.
import { BACKGROUNDS, PING_PACKS, hasBackground, ownedPencils } from './cosmetics.js';
import { WIN_SLOTS } from './wins.js';
import { pencilBase } from './pencils.js';
import { STICKERS } from './stickers.js';

/** The looks a die can change, in the Shop's order, and the word after "Any" on its die. */
export const LOOK_KINDS = ['pencil', 'paper', 'trace', 'fill', 'show', 'sticker', 'pings'];
export const LOOK_WORDS = { pencil: 'pencil', paper: 'paper', trace: 'trace', fill: 'fill', show: 'show', sticker: 'sticker', pings: 'set' };

/** What a player with these [owned] goods may wear for [kind]: pencil numbers, or ids. (A sticker die never rolls "no sticker".) */
export function lookChoices(kind, owned) {
  if (kind === 'pencil') return ownedPencils(owned);
  if (kind === 'paper') return BACKGROUNDS.filter(b => hasBackground(b.id, owned)).map(b => b.id);
  if (kind === 'sticker') return STICKERS.filter(s => s.rarity && owned.includes('sticker-' + s.id)).map(s => s.id);
  if (kind === 'pings') return PING_PACKS.filter(p => !p.rarity || owned.includes('pings-' + p.id)).map(p => p.id);
  const slot = WIN_SLOTS.find(s => s[0] === kind);
  return slot ? slot[2].filter(w => !w.rarity || owned.includes(kind + '-' + w.id)).map(w => w.id) : [];
}

/**
 * The player's favourites among [kind]'s choices (Michael, 2026-12-04: "we should be able to heart favorite cosmetics
 * and when we random it'll random from those favorites"). [favs]: { kind: [values as text] } (store.favLook). Only ever
 * ones the player owns: a heart on something no longer theirs counts for nothing.
 */
export const favChoices = (kind, owned, favs = {}) => lookChoices(kind, owned).filter(v => (favs[kind] || []).includes(String(v)));

/** A die is worth showing only with two or more to pick from. */
export const canRoll = (kind, owned) => lookChoices(kind, owned).length > 1;

/**
 * Rolls the looks of [kinds] for a new board. [now]: what is worn ({ pencil, paper, trace, ... }), never picked again
 * when there is another choice. Returns { kind: new value } for the kinds that have two or more choices.
 * [taken]: { kind: [values] } left out while something else is free (a room: the pencils the other players hold).
 * [favs]: the hearted looks (favChoices): a kind with hearts rolls among those only, and with one heart always wears it.
 */
export function rollLook(kinds, owned, now = {}, random = Math.random, taken = {}, favs = {}) {
  const out = {};
  for (const kind of LOOK_KINDS) {
    if (!kinds.includes(kind)) continue;
    const all = lookChoices(kind, owned);
    if (all.length < 2) continue;
    const fav = favChoices(kind, owned, favs), pool = fav.length ? fav : all;
    if (pool.length === 1) { out[kind] = pool[0]; continue; }
    // (A friend's pattern is taken in every shade: one pattern in two shades reads as one pencil without colour.)
    const held = kind === 'pencil' ? (taken[kind] || []).map(pencilBase) : taken[kind] || [], same = v => held.includes(kind === 'pencil' ? pencilBase(v) : v);
    const other = pool.filter(v => v !== now[kind]), free = other.filter(v => !same(v));
    const picks = free.length ? free : other;
    out[kind] = picks[Math.min(picks.length - 1, Math.floor(random() * picks.length))];
  }
  return out;
}
