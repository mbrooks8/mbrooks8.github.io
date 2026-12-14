// How long the win card's rewards take, and how long a found trick's page stays, all in one place (Michael,
// 2026-12-07: "the tips popup is too fast and the animation for the achievements and stuff when they go into the
// progress bar should slow down"). Remote Config tunes them without a release: fx_pace (percent, 100 = the numbers
// below) stretches or shortens every reward animation; tip_s is how many seconds the trick page stays, tip_gap_s
// the least seconds between two of them.
// A tap still skips all of it (win-show.js, win-wait.js), so a slower show never makes anyone wait.
// Never the living papers or pencils (their own frame rates), and never the Clean stamp.
import { tune, onConfig } from './config.js';
import { pause } from './testing.js';

/** At fx_pace 100, in ms. Before 2026-12-07: bar 600, wait 700, stay 2650, leave 320. */
export const BASE = {
  barFill: 1200,  // a win card bar's lighter end grows (marks, pass, achievement rows; Goals and event bars too)
  barWait: 1350,  // an achievement row's bar fills this long before its show starts (a little after barFill ends)
  showStay: 3300, // the big show's scrap stays up this long from its start...
  showLeave: 900, // ...then drops back into its row on the card for this long, slow enough to follow
};

const pace = () => { const p = Number(tune('fx_pace')); return Number.isFinite(p) && p > 0 ? p / 100 : 1; };

/** [name]'s length in ms for players (BASE x fx_pace), before pause() (fast tests shorten it there). */
export const fxMs = name => Math.round(BASE[name] * pace());
/** The same, already through pause(). */
export const fx = name => pause(fxMs(name));

/** How long a found trick's page stays, in ms (tip_s; before 2026-12-07 it was 2.3 s). */
export const tipMs = () => pause(1000 * (Number(tune('tip_s')) || 7));
/** The least time between two found-trick pages, in ms (tip_gap_s, 20; Michael, 2026-12-14: no spam on new installs). */
export const tipGapMs = () => { const s = Number(tune('tip_gap_s')); return pause(1000 * (Number.isFinite(s) && s >= 0 ? s : 20)); };

/** The CSS bars read their time from --barfill (style.css .gain, .grows). */
function setCss() {
  if (typeof document === 'undefined' || !document.documentElement) return;
  document.documentElement.style.setProperty('--barfill', fx('barFill') + 'ms');
}
setCss();
onConfig(setCss);
