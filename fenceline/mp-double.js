// Play together's results: the video that doubles what this round paid you (Michael, 2026-12-06: the best way to earn
// points had no video a player could choose). The same video, the same few a day and the same least gain as the solo
// win card's (ads.js). It is only ever a button: nothing plays unless the player taps it.
import * as ads from './ads.js';
import { store } from './store.js';
import { earn as earnEvents } from './events.js';
import * as stats from './stats.js';
import { text, button } from './ui.js';

/** One per game screen. redraw(): the results card draws itself again (a video became ready, or was watched). onEvents(list): what the video's points put into the running events. */
export function createMpDouble(redraw, onEvents = null) {
  let round = 0, asked = false, offer = null, got = 0, busy = false;
  return {
    /** A new round: its results start with nothing asked and nothing watched. */
    reset() { round++; asked = false; offer = null; got = 0; busy = false; },
    /** What the video added this round (0: not watched). */
    get got() { return got; },
    /** The row for the results card, given what the round paid this player so far; null when there is nothing to show. */
    row(own) {
      if (got) return text(`Video: +${got} points`, { size: 16, color: 'inkSoft', cls: 'center' });
      if (!(own > 0)) return null;
      if (!asked) {
        asked = true;
        const mine = round;
        ads.doubleOffer(own).then(o => { if (mine === round && o) { offer = o; redraw(); } });
      }
      if (!offer) return null;
      const b = button(ads.doubleWords(own), async () => {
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
      }, { size: 17 });
      b.disabled = busy;
      return b;
    },
  };
}
