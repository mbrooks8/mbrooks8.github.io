// The (i) on the Play together waiting page (play.js): how points work in co-op and versus, kept short and loose
// (Michael, 2026-12-01: "we can just say they get extra points in these scenarios"; "don't say what makes them lose
// points"). Only ways to earn are listed, no numbers. A bonus turned off in Remote Config (clean_bonus, carry_bonus)
// is left out, so the page never promises something the game doesn't pay. The rules themselves: docs/scoring.md.
// Pure (tests/score-info.test.mjs); the page shown inside the lobby card is play-cards.js scoreInfoView.
import { knobs } from './taps.js';

/** What the page says: { coop: { main, extras }, versus: { main, extras } }. */
export function scoreGuide() {
  const k = knobs();
  const clean = k.part > 0 ? ['Getting almost all your fence pieces right'] : [];
  return {
    coop: {
      main: ['Everyone who helps draw the loop gets the board’s points.', 'Bigger and harder boards pay more.'],
      extras: ['Doing more than your share', ...(k.carry > 0 ? ['Carrying the team'] : []), ...clean, 'No hints'],
    },
    versus: {
      main: ['Everyone who closes their loop gets the board’s points.', 'Bigger and harder boards pay more.'],
      extras: ['Finishing first', ...clean, 'No hints'],
    },
  };
}
