// Versus: which finish the host takes, how it is timed, and where a finish that reached the host late goes.
// (play.js gives every DONE to judge() before the room places it; room.js places a late one with placeLate().)
// - A finish carries the racer's solved fence. The host checks it and times it with its own clock since Go.
// - Never before Go: while the host's own 3-2-1 runs, nobody can have finished.
// - A late finish (the racer closed the loop while the room had no host, or while their own phone was cut off, and
//   says it again once back): its own time counts, but never one before the host last heard that racer still
//   drawing, and never more than the host's clock. It is placed by that time, and anyone behind it moves down a place.
// - An older app (before 2026-12-09) sends no fence. Its finish is taken only when it is believable: after a time no
//   board of this size is drawn in, with its last progress at 99% or more (the older app skips a last step under 1%),
//   and with progress that rose over time or a fence so far (LOOK) that is nearly the answer. Once those apps are no
//   longer supported, always ask for the fence (docs/security.md).
// Stops a made-up finish, not a determined cheat.
import { unpackLines } from './race.js';
import { pause } from './testing.js';

/** No board is drawn quicker than this: [fences] pieces at ten a second, three seconds at least (quicker in fast tests). */
export const believableMs = fences => pause(Math.max(3000, 100 * fences));
/** An older app's last progress before its finish: it skips a step under 1%. */
export const OLD_DONE_FROM = 0.99;

export function createRaceFinish() {
  // seat -> { firstAt, steps (times the progress rose), last (fraction), openAt (when last heard still drawing), look (hex) }
  const heard = new Map();
  const of = p => { let h = heard.get(p); if (!h) heard.set(p, h = { firstAt: 0, steps: 0, last: 0, openAt: 0, look: '' }); return h; };
  const fencesOf = game => game.puzzle.solution.reduce((n, v) => n + (v ? 1 : 0), 0);
  /** How much of the answer's fence [hex] (a LOOK) holds, 0..1; 0 when it has more than a couple of wrong pieces. */
  const lookShare = (hex, game) => {
    const got = unpackLines(hex, game.grid.edgeCount), sol = game.puzzle.solution;
    if (!got) return 0;
    let right = 0, wrong = 0;
    got.forEach((v, e) => { if (v) { if (sol[e]) right++; else wrong++; } });
    return wrong > 2 ? 0 : right / Math.max(1, fencesOf(game));
  };
  const s = {
    clear() { heard.clear(); },
    /** A racer said how far they are (PROG). */
    prog(player, fraction, now = performance.now()) {
      const h = of(player);
      if (!h.firstAt) h.firstAt = now;
      if (fraction > h.last) h.steps++;
      if (fraction < 1) h.openAt = now;
      h.last = fraction;
    },
    /** A racer's fence so far (LOOK). */
    look(player, hex, now = performance.now()) { const h = of(player); h.look = hex; h.openAt = now; },
    /** Would an older app's finish from [player] be taken now, once its progress says 99% or more? (The time and history part of the rule; tests wait for it.) */
    oldReady(player, { game, goAt, counting, now = performance.now() }) {
      const h = heard.get(player);
      if (!h || !game || !goAt || counting) return false;
      const need = believableMs(fencesOf(game));
      if (now - goAt < need) return false;
      return (h.steps >= 3 && now - h.firstAt >= need / 2) || (!!h.look && lookShare(h.look, game) >= 0.9);
    },
    /**
     * Host: a racer's DONE, before it is placed. o: game, racers (who races this board), goAt (when the race started on
     * this phone's clock; 0: this phone has none, it was let in mid-race), counting (our own 3-2-1 still runs).
     * Returns the DONE to place (timed here; late: placed by its time), or null.
     */
    judge(d, o) {
      const { game, racers, goAt, counting } = o, now = o.now == null ? performance.now() : o.now;
      if (racers.size && !racers.has(d.player)) return null;
      if (counting) return null;
      const { lines, late, ...rest } = d;
      const clock = goAt ? Math.max(0, Math.round(now - goAt)) : null;
      if (lines) {
        const got = unpackLines(lines, game.grid.edgeCount), sol = game.puzzle.solution;
        if (!got || got.some((v, e) => v !== (sol[e] ? 1 : 0))) return null;
        if (clock == null) return late ? { ...rest, late: true } : rest;
        if (!late) return { ...rest, ms: clock };
        const h = heard.get(d.player);
        const from = h && h.openAt ? Math.max(0, Math.round(h.openAt - goAt)) : 0;
        return { ...rest, ms: Math.min(clock, Math.max(rest.ms, from)), late: true };
      }
      const h = heard.get(d.player);
      if (clock == null || !h || h.last < OLD_DONE_FROM || !s.oldReady(d.player, { game, goAt, counting, now })) return null;
      return { ...rest, ms: clock };
    },
  };
  return s;
}

/**
 * Host (room.js placed): a late finish [d] goes in by its time, before anyone placed with a longer one. Those behind
 * it move down a place and are told to everyone again (every version takes a DONE for a racer it already has: the
 * results card shows the new place). Returns the DONE as placed.
 */
export function placeLate(room, d) {
  const { late, ...rest } = d; // eslint-disable-line no-unused-vars
  let at = room.dones.findIndex(x => x.ms > rest.ms);
  if (at < 0) at = room.dones.length;
  room.dones.splice(at, 0, rest);
  room.dones = room.dones.map((x, i) => ({ ...x, place: i + 1 }));
  for (const x of room.dones.slice(at + 1)) { room.broadcast(x); room.L('onMessage', x); }
  return room.dones[at];
}
