// Scores at the end of a Play together board (docs/scoring.md). Each phone counts its own taps (taps.js) and sends
// them (TAPS) when the board is solved. Co-op points need everyone's credit, so this phone pays itself once every
// player still here has sent theirs, or after WAIT_MS (older phones never send: they are left out of the shares).
import { coopPoints, cleanBonus } from './points.js';
import { counts, isClean, knobs, tapsLine } from './taps.js';
import { el } from './ui.js';

export const WAIT_MS = 2500;

/** opts: room() (the room now), onChange() (redraw the results card). */
export function createScores({ room, onChange }) {
  const got = new Map(); // player -> { taps, credit, pct, helper }
  let timer = 0, pending = null, paid = null;
  const s = {
    clear() { got.clear(); clearTimeout(timer); timer = 0; pending = null; paid = null; },
    /** A friend's numbers came in. */
    onMessage(msg) {
      got.set(msg.player, { taps: msg.taps, credit: msg.credit, pct: msg.pct < 0 ? null : msg.pct, helper: !!msg.helper });
      s.check(); onChange();
    },
    /** This phone finished: keep our numbers and tell everyone. */
    send(game) {
      const r = room();
      if (!r || r.me < 0) return;
      const c = counts(game);
      got.set(r.me, c);
      r.broadcast({ t: 'TAPS', player: r.me, taps: c.taps, credit: c.credit, pct: c.pct == null ? -1 : c.pct, helper: c.helper ? 1 : 0 });
    },
    /** Co-op: pay(points) once everyone's numbers are in. board = the board's points; repeat = paid before (0). */
    payWhenReady(board, repeat, pay) {
      pending = { board, repeat, pay };
      s.check();
      if (pending) timer = setTimeout(s.payNow, WAIT_MS);
    },
    check() {
      const r = room();
      if (pending && r && r.here.every(p => got.has(p))) s.payNow();
    },
    payNow() {
      clearTimeout(timer); timer = 0;
      const p = pending; pending = null;
      if (!p) return;
      const r = room();
      paid = p.repeat ? 0 : (s.pointsOf(r ? r.me : -1, p.board) || 0);
      p.pay(paid);
      onChange();
    },
    /** What this phone was paid (null while waiting). */
    get paid() { return paid; },
    /** Co-op: what [player] gets on a board worth [board] (share + clean bonus); null before their numbers are in. */
    pointsOf(player, board) {
      const t = got.get(player);
      if (!t) return null;
      const k = knobs();
      const credits = [...got.values()].filter(x => x.helper).map(x => x.credit);
      const main = coopPoints({ board, credit: t.credit, credits, helper: t.helper, factor: k.factor, cap: k.cap });
      return main + (main > 0 ? cleanBonus(board, isClean(t.pct, k.cutoff), k.part) : 0);
    },
    cleanOf(player) { const t = got.get(player); return !!t && isClean(t.pct, knobs().cutoff); },
    has: p => got.has(p),
    /** The small line under a player: "34 taps · 88% right · 40 credit · clean" ('' before their numbers). */
    line(player, withCredit) {
      const t = got.get(player);
      if (!t) return '';
      const txt = tapsLine({ taps: t.taps, pct: t.pct, credit: withCredit ? t.credit : null }) + (s.cleanOf(player) ? ' · clean' : '');
      return el('span', { class: 'plsub', text: txt });
    },
  };
  return s;
}
