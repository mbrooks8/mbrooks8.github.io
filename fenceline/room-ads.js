// Ads in a Play together room (Michael, 2026-12-11: "everyone watches the ad not just the requester. the people with
// the no ads package will not see an ad"). Two videos, both decided for the room and played on every phone that has ads:
// - between rounds: after every ads_video_every-th round of the room (its round number, so every phone agrees; 0, the
//   launch, is never), when someone asks for the next round. Nobody waits for a video (Michael, 2026-12-12, audit 6 a3:
//   "just start the game, while the others are watching ads the other player is just starting by themselves"): the
//   host starts the next board at once, a phone without ads plays it straight away, and a phone that is watching finds
//   the board under its video and joins in when the video is over.
// - the team's hint video (co-op): the team shares the free hints of a board; past them a hint or Clear mistakes the
//   team voted for plays a video on every phone, and the hint comes when the asker's own is over.
// One room message, AD (room-msg.js): 'has' (this phone has ads), 'break' (the room's video between rounds is due),
// 'hint' (the team's hint video), 'on' / 'off' (I am watching / done; a host from before audit 6 waited for these).
// Older phones ignore it and are never waited for.
// When a video plays is ads.js's rule (the gap, a new player's first puzzles, Remove ads); this file only says who and when.
import * as ads from './ads.js';

/** ctx: { getRoom(), getRound(), onCard(): this phone's results card is open, inCoop(): a co-op board is being played here }. */
export function createRoomAds({ getRoom, getRound, onCard, inCoop }) {
  let seen = 0, told = 0, busy = null;
  const say = what => { const r = getRoom(); if (r && r.me >= 0) r.broadcast({ t: 'AD', player: r.me, what }); };
  /** Plays [run]'s video while the room knows this phone is watching. */
  const watch = async run => { say('on'); try { return await run(); } finally { say('off'); } };

  /** This phone's video between rounds, once a round, only over its results card. [tell]: this phone asked for the next round, so the others start theirs too. */
  const roundBreak = (tell = false) => {
    const n = getRound();
    if (!getRoom() || !onCard() || !ads.breakRound(n)) return Promise.resolve();
    if (tell && told !== n) { told = n; say('break'); }
    if (busy) return busy;
    if (seen === n || ads.adPlaying() || !ads.roundVideoDue(n)) return Promise.resolve();
    seen = n;
    busy = watch(() => ads.betweenRounds()).finally(() => { busy = null; });
    return busy;
  };

  return {
    roundBreak,
    /** A new board: phones with ads say so (older hosts waited for them; nothing here does). */
    newRound() { if (ads.adsOn()) say('has'); },
    /**
     * Host, starting the next round from its results card: the room's video between rounds, when it is due, starts on
     * every phone with ads, and the board starts at once (false: nothing is held back; audit 6 a3).
     */
    hold() {
      if (onCard() && ads.breakRound(getRound())) roundBreak(true);
      return false;
    },
    /** Co-op, the team is past its free hints and this phone's ask passed: everyone's video. Resolves true when the hint may be given. */
    async teamHint(alone) {
      if (alone) { const r = await ads.hintVideo(); return r !== 'no'; } // nobody voted: the video, as in a solo game
      say('hint');
      return (await watch(() => ads.teamHintVideo(true))) !== 'no'; // the asker's phone: no video means the cooldown (ADS-32; its Hint row counts it down, ADS-38)
    },
    /** Will this phone watch when the team takes a hint now? (the vote card says so) */
    hintVideoNext: used => ads.adsOn() && ads.teamHintsOut(used),
    onMessage(msg) {
      const r = getRoom();
      if (!r || msg.t !== 'AD' || msg.player === r.me || msg.player < 0) return;
      if (msg.what === 'break') roundBreak(false);
      else if (msg.what === 'hint' && inCoop() && !ads.adPlaying()) watch(() => ads.teamHintVideo());
    },
    dispose() {},
  };
}
