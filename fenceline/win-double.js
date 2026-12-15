// The video that doubles what a win paid (audit 5 d3: one copy of its rules for the solo win card, game.js showWin, and
// Play together's results card, play.js fillResults; Michael, 2026-12-06: the best way to earn points had no video a
// player could choose in a room). After every win that paid points (no daily cap unless Remote Config sets one), never less than ads_double_min (ads.js). It is only ever a button:
// nothing plays unless the player taps it. Each card says what the row looks like once it is watched.
import * as ads from './ads.js';
import { store } from './store.js';
import { earn as earnEvents } from './events.js';
import * as stats from './stats.js';
import { text, button } from './ui.js';

/** One per game screen. redraw(): the card draws itself again (a video became ready, or was watched). onEvents(list): what the video's points put into the running events. */
export function createWinDouble(redraw, onEvents = null) {
  let round = 0, asked = false, offer = null, got = 0, busy = false;
  return {
    /** A new round: its results start with nothing asked and nothing watched. */
    reset() { round++; asked = false; offer = null; got = 0; busy = false; },
    /** What the video added this round (0: not watched). */
    get got() { return got; },
    /** The 2x came with no video (Remove ads, ADS-34): the lines say "bonus", not "video". */
    get free() { return !!(offer && offer.free); },
    /** The results card's row, given what the round paid this player so far: the button, then what the video paid; null when there is nothing to show. */
    row(own) { return got ? text(`${this.free ? 'Bonus' : 'Video'}: +${got} points`, { size: 16, color: 'inkSoft', cls: 'center' }) : this.button(own); },
    /** The button alone, given what the win paid ([own]); null before a video is ready, after it was watched, or with nothing to double. */
    button(own) {
      if (got || !(own > 0)) return null;
      if (!asked) {
        asked = true;
        const mine = round;
        ads.doubleOffer(own).then(o => { if (mine === round && o) { offer = o; redraw(); } });
      }
      if (!offer) return null;
      const b = button(ads.doubleWords(own, !!offer.free), async () => {
        if (busy) return;
        busy = true; b.disabled = true;
        const mine = round, o = offer, gain = ads.doubleGain(own);
        const ok = await ads.watchForDouble(o);
        if (mine !== round) return; // the next round began while the video played
        busy = false;
        if (ok) {
          got = gain;
          store.addPoints(gain);
          stats.track('earn_virtual_currency', { virtual_currency_name: 'points', value: gain, source: 'double_video' });
          try { const ev = earnEvents(gain); if (onEvents) onEvents(ev); } catch (e) { /* an event never stops a result */ }
        } else if (!o.again) offer = null; // a web video can be shown once
        redraw();
      }, { size: 17, icon: offer.free ? null : 'ad' }); // the video mark (ADS-35), as on the Shop's free points and the Hint row; none with no video
      b.disabled = busy;
      return b;
    },
  };
}
