// Asking for a rating (Michael, 2026-12-12, audit 6 l2: "lets do it after the 3rd daily in a row", and "if they played a
// few games in multiplayer ... once they get back on"): Google Play's own small rating sheet, asked once per phone,
// whichever comes first:
// - the 3rd daily in a row: when the player leaves that daily's win card for home;
// - a few boards finished with other players (TOGETHER, someone else on the results card): the next time the game is opened.
// Play decides whether the sheet really shows (it has its own quota); the game never asks again either way. Android app
// only, and never a card or words of our own.
import { isApp, askReview } from './native.js';
import { store } from './store.js';
import * as stats from './stats.js';

/** How many dailies in a row, and how many boards with other players, before the ask. */
export const RATE_STREAK = 3, TOGETHER = 3;
const P = 'fenceline.';
const get = k => { try { return localStorage.getItem(P + k); } catch (e) { return null; } };
const put = (k, v) => { try { localStorage.setItem(P + k, String(v)); } catch (e) { /* storage blocked */ } };

/** Has this phone asked already? */
export const rateAsked = () => get('rateAsked') === 'true';

/** A finished board (finish.js, with goals' info): counts boards with others, and marks a 3rd daily in a row. */
export function noteWin(info) {
  if (!info || rateAsked()) return;
  if ((info.mode === 'coop' || info.mode === 'versus') && (info.others || 0) > 0) {
    const n = (parseInt(get('rateTogether') || '0', 10) || 0) + 1;
    put('rateTogether', n);
    if (n >= TOGETHER && get('rateDue') !== 'daily') put('rateDue', 'open');
  }
  if (info.daily && store.dailyStreak >= RATE_STREAK) put('rateDue', 'daily');
}

function ask(why) {
  put('rateAsked', 'true');
  stats.track('review_asked', { why });
  askReview();
}

/** Home is on screen after a game: a 3rd daily in a row asks now. */
export function rateOnHome() { if (isApp && !rateAsked() && get('rateDue') === 'daily') ask('daily'); }

/** The game was just opened: anything due asks now (boards with others wait for this, a daily left open asks too). */
export function rateOnStart() { if (isApp && !rateAsked() && get('rateDue')) ask(get('rateDue') === 'daily' ? 'daily' : 'together'); }
