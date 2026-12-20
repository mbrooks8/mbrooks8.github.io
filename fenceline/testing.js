// Test-only helpers. Players never see a difference: everything here does nothing unless a test set
// window.FENCELINE_TEST before the page loaded, e.g. addInitScript(() => { window.FENCELINE_TEST = { fast: true }; }).
//   fast:   the app's own waits (countdowns, timers, animations, replay pacing) run about 20 times quicker.
//   news:   home's news card shows (news-card.js). Other tests leave it out, so a card never covers what they tap,
//           whatever event the real date has.
//   ladder: a first launch starts the unlock path (unlocks.js). Other tests leave it out, so home keeps every pick.
//   briefPlay: a game played under 5 seconds gets no Continue (put-away.js). Other tests leave it out, so a board
//           opened and left at once is still under Continue.
// signal(): tells a test that something happened, so it can wait for it instead of guessing a time:
//   await page.waitForFunction(() => window.__fencelineSignals?.includes('ads-started'));
const T = (typeof window !== 'undefined' && window.FENCELINE_TEST) || null;

/** A test is watching (window.FENCELINE_TEST was set). */
export const TESTING = !!T;

/** True only in tests that asked for it. */
export const FAST = !!(T && T.fast);

/** Home's news card may show: always for players, in tests only when asked for. */
export const NEWS_CARD = !T || !!T.news;

/** The unlock path may start on a first launch: always for players, in tests only when asked for. */
export const LADDER = !T || !!T.ladder;

/** Play time a saved game needs before home offers Continue: 5 s for players, none in tests unless asked for. */
export const CONTINUE_AFTER_MS = !T || T.briefPlay ? 5000 : 0;

/** A pause the app makes, in ms: as written for players, about 20 times shorter in fast tests. */
export const pause = (ms) => (FAST ? Math.ceil(ms / 20) : ms);

/** Something a test may want to wait for happened (only recorded when a test is watching). */
export function signal(name) {
  if (!T) return;
  (window.__fencelineSignals = window.__fencelineSignals || []).push(name);
}
