// Ads in a Play together room (Michael, 2026-12-11: "everyone watches the ad not just the requester. the people with
// the no ads package will not see an ad"). Two videos, both decided for the room and played on every phone that has ads:
// - between rounds: after every ads_video_every-th round of the room (its round number, so every phone agrees), when
//   someone asks for the next round. A host waits for the phones that are watching before it starts the board.
// - the team's hint video (co-op): the team shares the free hints of a board; past them a hint or Clear mistakes the
//   team voted for plays a video on every phone, and the hint comes when the asker's own is over.
// One room message, AD (room-msg.js): 'has' (this phone has ads), 'break' (the room's video between rounds is due),
// 'hint' (the team's hint video), 'on' / 'off' (I am watching / done). Older phones ignore it and are never waited for.
// When a video plays is ads.js's rule (the gap, a new player's first puzzles, Remove ads); this file only says who and when.
import * as ads from './ads.js';
import { pause } from './testing.js';

const HOLD_MS = 45000; // a phone that never says it is done is not waited for longer than this
const REPLY_MS = 1500; // a host that starts the next round itself gives the others this long to say they are watching

/** ctx: { getRoom(), getRound(), onCard(): this phone's results card is open, inCoop(): a co-op board is being played here, disposed() }. */
export function createRoomAds({ getRoom, getRound, onCard, inCoop, disposed }) {
  let seen = 0, told = 0, cleared = 0, toldAt = 0, busy = null, holding = false, waiter = null;
  const haves = new Set(), watching = new Map();
  const say = what => { const r = getRoom(); if (r && r.me >= 0) r.broadcast({ t: 'AD', player: r.me, what }); };
  const done = seat => {
    clearTimeout(watching.get(seat)); watching.delete(seat);
    if (!watching.size && waiter) { const w = waiter; waiter = null; w(); }
  };
  /** Plays [run]'s video while the room knows this phone is watching. */
  const watch = async run => { say('on'); try { return await run(); } finally { say('off'); } };

  /** This phone's video between rounds, once a round, only over its results card. [tell]: this phone asked for the next round, so the others start theirs too. */
  const roundBreak = (tell = false) => {
    const n = getRound();
    if (!getRoom() || !onCard() || !ads.breakRound(n)) return Promise.resolve();
    if (tell && told !== n) { told = n; toldAt = performance.now(); say('break'); }
    if (busy) return busy;
    if (seen === n || ads.adPlaying() || !ads.roundVideoDue(n)) return Promise.resolve();
    seen = n;
    busy = watch(() => ads.betweenRounds()).finally(() => { busy = null; });
    return busy;
  };

  return {
    roundBreak,
    /** A new board: phones with ads say so, so a host knows whether anyone may need waiting for. */
    newRound() { for (const s of [...watching.keys()]) done(s); if (ads.adsOn()) say('has'); },
    /**
     * Host, about to start the next round from its results card: true while the room's videos play ([go] is called
     * when they are over). The host's own video plays first; then it waits for every phone that said it is watching.
     */
    hold(go) {
      const n = getRound();
      if (holding) return true;
      if (cleared === n || !onCard() || !ads.breakRound(n) || !(ads.adsOn() || haves.size || watching.size)) return false;
      holding = true;
      (async () => {
        await roundBreak(true);
        const left = toldAt + pause(REPLY_MS) - performance.now();
        if (left > 0 && haves.size) await new Promise(res => { setTimeout(res, left); });
        if (watching.size) await new Promise(res => { waiter = res; });
        holding = false; cleared = n;
        if (!disposed() && getRoom() && getRound() === n) go();
      })();
      return true;
    },
    /** Co-op, the team is past its free hints and this phone's ask passed: everyone's video. Resolves true when the hint may be given. */
    async teamHint(alone) {
      if (alone) { const r = await ads.offerHintVideo(); return r !== 'no'; } // nobody voted: the usual question
      say('hint');
      return (await watch(() => ads.teamHintVideo())) !== 'no';
    },
    /** Will this phone watch when the team takes a hint now? (the vote card says so) */
    hintVideoNext: used => ads.adsOn() && ads.teamHintsOut(used),
    onMessage(msg) {
      const r = getRoom();
      if (!r || msg.t !== 'AD' || msg.player === r.me || msg.player < 0) return;
      if (msg.what === 'has') haves.add(msg.player);
      else if (msg.what === 'on') { haves.add(msg.player); clearTimeout(watching.get(msg.player)); watching.set(msg.player, setTimeout(() => done(msg.player), HOLD_MS)); }
      else if (msg.what === 'off') done(msg.player);
      else if (msg.what === 'break') roundBreak(false);
      else if (msg.what === 'hint' && inCoop() && !ads.adPlaying()) watch(() => ads.teamHintVideo());
    },
    /** Someone left: nobody waits for them. */
    left(seat) { haves.delete(seat); done(seat); },
    dispose() { for (const s of [...watching.keys()]) done(s); },
  };
}
