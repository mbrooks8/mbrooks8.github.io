// The video that doubles what a win paid (audit 5 d3: one copy of its rules for the solo win card, game.js showWin, and
// Play together's results card, play.js fillResults; Michael, 2026-12-06: the best way to earn points had no video a
// player could choose in a room). After every win that paid points (no daily cap unless Remote Config sets one), never less than ads_double_min (ads.js). It is only ever a button:
// nothing plays unless the player taps it. Each card says what the row looks like once it is watched.
// After a video that only topped a small win up to ads_double_min, the next small win's button is faint with a clock and
// the time left (ads.js doubleWaitLeft, ADS-39), like the Hint row's cooldown: no card, and nothing restarts it but a video.
import * as ads from './ads.js';
import { store } from './store.js';
import { earn as earnEvents } from './events.js';
import * as stats from './stats.js';
import { text, button, el, sk } from './ui.js';
import { icon } from './icons.js';
import { pause, signal } from './testing.js';

/** The video button's yellow, by day and by night: nothing else on the card has it, so it is seen (Michael, 2026-12-26:
 *  "the button to watch the ads after the end of a game isn't prominent enough"). Its words are dark (style.css .goldbtn). */
const GOLD = '#EDB548';
const plus = n => `+${n.toLocaleString('en-US')}`;

/** One per game screen. redraw(): the card draws itself again (a video became ready, or was watched). onEvents(list): what the video's points put into the running events. */
export function createWinDouble(redraw, onEvents = null) {
  let round = 0, asked = false, offer = null, got = 0, busy = false, tick = 0;
  const stop = () => { if (tick) clearInterval(tick); tick = 0; };
  return {
    /** A new round: its results start with nothing asked and nothing watched. */
    reset() { round++; asked = false; offer = null; got = 0; busy = false; stop(); },
    /** What the video added this round (0: not watched). */
    get got() { return got; },
    /** The 2x came with no video (Remove ads, ADS-34): the lines say "bonus", not "video". */
    get free() { return !!(offer && offer.free); },
    /** The results card's row, given what the round paid this player so far: the button, then what the video paid; null when there is nothing to show. */
    row(own) { return got ? text(`${this.free ? 'Bonus' : 'Video'}: +${got} points`, { size: 16, color: 'inkSoft', cls: 'center' }) : this.button(own); },
    /**
     * The solo win card's yellow note: what the win paid, what it is with the video, and the button right in it
     * ("+11 > +22 points"). [total]: all the win paid, [own]: the part the video doubles. Null when there is no button,
     * and while a small win's wait runs (the faint button then sits under the points: see waits). [info]: the (i) beside it.
     */
    note(own, total, info = null) {
      const b = this.button(own);
      if (!b || this.waits(own)) return null;
      const to = total + ads.doubleGain(own);
      const nums = el('div', { class: 'offernums', role: 'img', 'aria-label': `${plus(total)} points now, ${plus(to)} points with the ${offer.free ? 'bonus' : 'video'}` },
        el('span', { text: plus(total) }), icon('next', 24, 'var(--inkSoft)'), el('span', { class: 'offerto', text: `${plus(to)} points` }));
      return sk(el('div', { class: 'offernote' }, el('div', { class: 'offertop' }, nums, info || ''), b), { fill: 'pop', stroke: 'ink', width: 2 });
    },
    /** Is the button there but waiting (ADS-39)? */
    waits(own) { return !got && !!offer && ads.doubleWaitLeft(own) > 0; },
    /** The button alone, given what the win paid ([own]); null before a video is ready, after it was watched, or with nothing to double. */
    button(own) {
      if (got || !(own > 0)) return null;
      if (!asked) {
        asked = true;
        const mine = round;
        ads.doubleOffer(own).then(o => { if (mine === round && o) { offer = o; redraw(); } });
      }
      if (!offer) return null;
      stop();
      if (ads.doubleWaitLeft(own) > 0) return waiting(own);
      const b = button(ads.doubleWords(own, !!offer.free), async () => {
        if (busy) return;
        busy = true; b.disabled = true;
        const mine = round, o = offer, gain = ads.doubleGain(own);
        const ok = await ads.watchForDouble(o, own);
        if (mine !== round) return; // the next round began while the video played
        busy = false;
        if (ok) {
          got = gain;
          store.addPoints(gain);
          stats.track('earn_virtual_currency', { virtual_currency_name: 'points', value: gain, source: 'double_video' });
          try { const ev = earnEvents(gain); if (onEvents) onEvents(ev); } catch (e) { /* an event never stops a result */ }
        } else if (!o.again) offer = null; // a web video can be shown once
        redraw();
      }, { size: 20, kind: 'primary', fill: GOLD, cls: 'goldbtn', icon: offer.free ? null : 'ad' }); // the video mark (ADS-35), as on the Shop's free points and the Hint row; none with no video
      b.disabled = busy;
      return b;
    },
  };
  /** The button while the wait runs: faint, a clock and the time left in place of the video mark, and no tap (ADS-39). */
  function waiting(own) {
    const words = ads.doubleWords(own, !!offer.free), num = el('span', { class: 'dblwait' });
    const b = button(words, () => {}, { size: 17, icon: 'clock', cls: 'waiting dblwaiting' });
    b.querySelector('.lbl').append(num);
    b.disabled = true;
    const show = ms => {
      const s = Math.ceil(ms / 1000);
      num.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      b.setAttribute('aria-label', `${words}, ready in ${s} seconds`);
    };
    show(ads.doubleWaitLeft(own));
    signal('double-wait');
    const mine = round;
    tick = setInterval(() => {
      if (mine !== round || !b.isConnected) { stop(); return; } // the card closed, or a new round began
      const left = ads.doubleWaitLeft(own);
      if (left > 0) { show(left); return; }
      stop();
      redraw(); // the wait is over: the button itself again
    }, pause(1000));
    return b;
  }
}
