// Scores at the end of a Play together board (docs/scoring.md). Each phone counts its own taps (taps.js) and sends
// them (TAPS) when the board is solved. Co-op points need everyone's credit, so this phone pays itself once every
// player still here has sent theirs, or after WAIT_MS (a phone that never answers is left out of the shares).
// Each player's numbers are taken once a round (the first that come), and the card freezes when this phone is paid,
// so what it shows is what was paid (audit 4 p4). The host sends the round's numbers to anyone who comes back (resend).
// A payment still waiting when the round or the screen ends is paid at once with the numbers that are in (clear).
// Numbers that come after that (a friend who was cut off at the finish) fill in only that friend's own line: nobody
// else's line or points change (audit 5 n7).
import { coopPoints, cleanBonus, carryBonus } from './points.js';
import { counts, isClean, helped, knobs, tapsLine } from './taps.js';
import { el } from './ui.js';
import { coopDetail } from './score-breakdown.js';

export const WAIT_MS = 2500;

/** How many played a board: those still in [room] and anyone whose fence is on [game] (not friends who came and went; goals' Full table, audit 4 p10). */
export function tableSize(room, game) {
  const n = new Set(room ? room.here : []);
  if (room && game) for (let e = 0; e < game.marks.length; e++) if (game.marks[e] === 1 && room.players.includes(game.owner[e])) n.add(game.owner[e]);
  return n.size;
}

/**
 * The other players who took part in a board, as seats: the ones the results card can show as having played. Goals
 * that need other people count only when this is not empty (Michael, 2026-12-11: a game alone in an open room is not
 * a game with friends). Co-op: everyone else still here, and anyone whose fence is on the board. Versus ([race]:
 * { racers, finished, progress }): the other racers still here, or who finished or got some of the board right before
 * they left. Never a watcher (no seat), someone who came and went without drawing, or someone let in mid-race.
 */
export function others(room, game, race = null) {
  if (!room) return [];
  const me = room.me;
  if (race) {
    const racing = p => !race.racers.size || race.racers.has(p);
    return room.players.filter(p => p !== me && racing(p) && (!room.away[p] || race.finished.has(p) || race.progress.get(p) > 0));
  }
  const n = new Set(room.here);
  if (game) for (let e = 0; e < game.marks.length; e++) if (game.marks[e] === 1 && room.players.includes(game.owner[e])) n.add(game.owner[e]);
  n.delete(me);
  return [...n];
}

/** opts: room() (the room now), onChange() (redraw the results card). */
export function createScores({ room, onChange }) {
  const got = new Map(); // player -> { taps, right, wrong, credit, pct, helper, noClean }
  const late = new Map(); // numbers that came after this phone was paid: shown on their own line only (n7)
  const of = p => got.get(p) || late.get(p);
  const numbers = msg => ({ taps: msg.taps, right: msg.right, wrong: msg.wrong, credit: msg.credit, pct: msg.pct < 0 ? null : msg.pct, helper: !!msg.helper, noClean: !!msg.noClean, ...(msg.pts != null ? { pts: msg.pts } : {}) });
  let timer = 0, pending = null, paid = null, seat = -1; // seat: ours when our numbers were sent (the room may be gone when we are paid)
  const s = {
    /** A new round, or the screen is closing. A payment still waiting is paid first, with the numbers that are in (audit 5 d4: leaving inside the wait lost the points). */
    clear() { if (pending) s.payNow(); got.clear(); late.clear(); clearTimeout(timer); timer = 0; pending = null; paid = null; seat = -1; },
    /** A friend's numbers came in. */
    onMessage(msg) {
      if (got.has(msg.player) || late.has(msg.player)) return; // once a round
      if (paid != null) { late.set(msg.player, numbers(msg)); onChange(); return; } // the card stays as it was paid: only their own line fills in
      got.set(msg.player, numbers(msg));
      s.check(); onChange();
    },
    /**
     * This phone finished: keep our numbers and tell everyone. pts (versus): the board's points this phone was paid,
     * so friends show what it really got (p9). quiet: keep them here only (a round the room has already left, p5).
     */
    send(game, { pts = null, quiet = false } = {}) {
      const r = room();
      if (!r || r.me < 0) return;
      const c = { ...counts(game), noClean: helped(game), ...(pts != null ? { pts } : {}) }; // a hint, Clear mistakes or Start over: no Clean (taps.js)
      got.set(r.me, c); seat = r.me;
      if (!quiet) r.broadcast(s.msgOf(r.me));
    },
    /** [player]'s numbers as a TAPS message (null before they came). */
    msgOf(p) {
      const c = of(p);
      return c ? { t: 'TAPS', player: p, taps: c.taps, credit: c.credit, pct: c.pct == null ? -1 : c.pct, helper: c.helper ? 1 : 0, right: c.right, wrong: c.wrong, noClean: !!c.noClean, ...(c.pts != null ? { pts: c.pts } : {}) } : null;
    },
    /** Every player's numbers this round, as TAPS messages. */
    all() { return [...got.keys(), ...late.keys()].map(s.msgOf); },
    /** Host: the round's numbers to everyone again (someone came back; the others already have them and keep theirs). */
    resend() { const r = room(); if (r && r.isHost) for (const m of s.all()) r.broadcast(m); },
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
      paid = p.repeat ? 0 : (s.pointsOf(r ? r.me : seat, p.board) || 0);
      p.pay(paid);
      onChange();
    },
    /** What this phone was paid (null while waiting). */
    get paid() { return paid; },
    /** Co-op: what [player] gets on a board worth [board] (share + clean and carry bonuses); null before their numbers are in. */
    pointsOf(player, board) { const p = s.partsOf(player, board); return p && p.total; },
    /**
     * Co-op: the parts of what [player] gets (docs/scoring.md): { board (the whole board, what every helper gets),
     * share (extra for doing more than a fair share), clean (the clean bonus), carry (the carried-the-team bonus), total }, after the co-op factor; null
     * before their numbers are in.
     */
    partsOf(player, board) {
      const t = of(player);
      if (!t) return null;
      const k = knobs();
      const credits = s.creditsFor(player);
      const main = coopPoints({ board, credit: t.credit, credits, helper: t.helper, factor: k.factor, cap: k.cap });
      const base = Math.min(main, Math.max(1, Math.round(k.factor * board)));
      const clean = main > 0 ? cleanBonus(board, !t.noClean && isClean(t.pct, k.cutoff), k.part) : 0;
      const carry = main > 0 ? carryBonus({ board, credit: t.credit, credits, helper: t.helper, part: k.carry, lead: k.lead }) : 0;
      return { board: base, share: main - base, clean, carry, total: main + clean + carry };
    },
    /** The helpers' credits [player]'s points are worked out from: everyone's as this phone was paid, and their own when it came later. */
    creditsFor(player) { return [...got.values(), ...(late.has(player) ? [late.get(player)] : [])].filter(x => x.helper).map(x => x.credit); },
    /** Co-op: [player]'s points in detail for the (i) card (score-breakdown.js); noHints: the no-hints half inside the board's points. Null before their numbers are in. */
    detailOf(player, board, noHints = 0) {
      const t = of(player);
      if (!t) return null;
      const k = knobs();
      return coopDetail({ t, credits: s.creditsFor(player), parts: s.partsOf(player, board), k, noHints: k.factor === 1 ? noHints : 0 });
    },
    /** A player's counts as they came in ({ taps, pct, noClean, ... }), or null. */
    countsOf: p => of(p) || null,
    cleanOf(player) { const t = of(player); return !!t && !t.noClean && isClean(t.pct, knobs().cutoff); },
    has: p => got.has(p),
    /**
     * The small lines under a player. Co-op ([coop]): "22 right · 2 wrong" and the points in parts,
     * "+6 board · +2 share · +2 clean · +2 carried the team" (Michael, 2026-11-30, 2026-12-01). Versus: "34 taps · 88% right · clean". '' before their numbers.
     */
    line(player, coop, board = 0) {
      const t = of(player);
      if (!t) return '';
      if (!coop) return el('span', { class: 'plsub', text: tapsLine({ taps: t.taps, pct: t.pct }) + (s.cleanOf(player) ? ' · clean' : '') });
      const rw = `${t.right} right · ${t.wrong} wrong`;
      const p = s.partsOf(player, board);
      const parts = !p || !p.total ? '' : [`+${p.board} board`, p.share ? `+${p.share} share` : '', p.clean ? `+${p.clean} clean` : '', p.carry ? `+${p.carry} carried the team` : ''].filter(Boolean).join(' · ');
      return el('span', { class: 'plsub' }, el('span', { text: rw }), ...(parts ? [el('br'), el('span', { class: 'plparts', text: parts })] : []));
    },
    /**
     * Co-op results: each player's name and points ("Bo: +7"), then their line (above). dotLine(p, text) draws a name.
     * Past four players, one line each ("Bo +7 · 22 right"), so Play again stays near (liveux u10); the parts are in the (i) card.
     */
    list(players, board, nameOf, dotLine) {
      if (players.length > 4) {
        return el('div', { class: 'plist center short' }, ...players.map(p => {
          const n = s.pointsOf(p, board), t = of(p);
          return dotLine(p, [nameOf(p), n == null ? '' : `+${n}`].filter(Boolean).join(' ') + (t ? ` · ${t.right} right` : ''));
        }));
      }
      return el('div', { class: 'plist center' }, ...players.flatMap(p => {
        const n = s.pointsOf(p, board);
        return [dotLine(p, n == null ? nameOf(p) : `${nameOf(p)}: +${n}`), s.line(p, true, board)];
      }));
    },
  };
  return s;
}
