// The end of a puzzle, once for every mode (audit 5 d2). When a loop closes the game does one list of things:
//   1. play the win (the Trace, Fill and Show) and note how long the card waits for it,
//   2. keep the replay and add the History row,
//   3. count the win: best times and the streak (solo), tasks, achievements (paid here and now), the board's mark,
//      the running events' tasks,
//   4. pay the points, the same into the running events and the pass, and mark the board paid,
//   5. tell the usage stats, clear the Continue place, buzz,
//   6. wait for the win, then show the card.
// Solo (a free puzzle, the daily), a lesson, a puzzle a player made, versus and co-op only say how they differ: the
// five small "ways" below. Co-op is the one that pays later, once every friend's numbers are in (coop-score.js);
// it is handed the same pay step.
import { Edge, Boards, PuzzleCode, Tutorial } from './core.js';
import { store } from './store.js';
import { Mode } from './room.js';
import { report, breadcrumb } from './crash.js';
import { ZOOM_OUT_MS } from './board-celebrate.js';
import { isTodaysDaily, GROUP_SIZES } from './common.js';
import { boardWorth, cleanBonus, DAILY_BONUS } from './points.js';
import * as tinyCap from './tiny-cap.js';
import { tune } from './config.js';
import { playedClean, knobs } from './taps.js';
import { tableSize } from './coop-score.js';
import { usualMs, isQuicker } from './usual.js';
import { recordScores, sendPlayProgress } from './leaderboards.js';
import { dailySolved } from './daily-remind.js';
import { streakPoints } from './streak.js';
import { landed } from './marks.js';
import { payDone } from './win-ach.js';
import { winWait } from './win-wait.js';
const WIN_REST = { lock: 2000, quiet: 800 }; // Play together: taps this soon after the loop closed, or after another touch, are late play (MP-100)
import { made as madeBook } from './made-book.js';
import { pictures, solvePiece } from './picture-book.js';
import { tellSolved } from './made-send.js';
import { soloBoard } from './app.js';
import * as ads from './ads.js';
import * as stats from './stats.js';
import * as goals from './goals.js';
import * as events from './events.js';
import * as playStats from './play-stats.js';
import { noteWin as noteRating } from './rating.js';

/** What a solved doodle pays: [doodle_points] percent of the board's own points at its level, at least 1 (0 when set to 0). */
export const doodlePay = (g) => { const pc = tune('doodle_points'); return pc > 0 ? Math.max(1, Math.round(boardWorth(g) * pc / 100)) : 0; };

/** Goals and events never stop a win: an error there is reported, and the card and points still come. */
export const safely = (f, otherwise) => { try { return f(); } catch (e) { report('goals.win', e); return otherwise; } };

/** Points a win pays on top, later (versus: first place): added, and the same into the running events. Returns events.earn's answer. */
export function payMore(n) { store.addPoints(n); return safely(() => events.earn(n), []); }

/** Achievements finished since [before] (goals.snapshot) are paid here and now, as Collect on Goals would: { paid, near (the closest one that moved) }. */
export function payAch(before) {
  const moved = before ? safely(() => goals.achMoved(before), null) : null;
  return { paid: safely(() => payDone(moved), []), near: moved ? moved.near : null };
}

/** The clean bonus for a finished board that paid [paid] (0 when not clean or nothing was paid), docs/scoring.md. */
export function cleanFor(g, paid) {
  const k = knobs();
  return paid > 0 && playedClean(g, k.cutoff) ? cleanBonus(paid, true, k.part) : 0;
}

/** What goals.js needs to know about a finished board (docs/goals.md). */
function goalInfo(g, board, extra) {
  const p = g.puzzle;
  let crosses = 0;
  for (let e = 0; e < g.marks.length; e++) if (g.marks[e] === Edge.CROSS) crosses++;
  return { shape: p.shape, w: p.width, h: p.height, difficulty: p.difficulty || 'EASY', hints: g.hintsUsed,
    clean: playedClean(g), crosses, drawPen: !!board.drawPen, ...extra };
}

/**
 * One per game screen. s is the screen's side: { board, area (the board's frame), mp (play.js), mode, step, made (a made
 * puzzle's { id, ... }), pic (a picture's piece on the board: { id, piece, pic }, or null), disposed (all four read when needed), bankTime(), keepRecording(g) (the replay's id),
 * statEnd(g, extra), statMode(), card(g, res) (the solo win card) }.
 */
export function createFinish(s) {
  const { board } = s;
  let stopWait = null;

  // ---- how each kind of game differs ----
  // counts: History, tasks, achievements, marks and events count this win. key: what the board is paid under.
  // mayPay: it can pay at all. again: paid before, so no Show. points(repeat): { board, clean, streak, already (points
  // the step added itself) }. paidMark(board, repeat): mark it paid? stat(res): more for the usage stats (null: none).

  /** A free puzzle, a puzzle from a code, or today's daily. */
  const solo = (g, code, done) => {
    const p = g.puzzle, daily = s.mode === 'daily' && isTodaysDaily(p); // a daily finished after midnight is just a puzzle
    const w = { kind: daily ? 'daily' : '', counts: true, mayPay: true, key: code ? code.toString() : '', adsWin: true,
      again: !!code && store.isPaid(code), best: false, streak: null, rained: false, dailyInfo: {}, quicker: false };
    // Their own usual time for this kind of board, before this win joins History (usual.js).
    if (!done && code && !store.isPaid(code)) w.quicker = isQuicker(g.elapsedMs, usualMs(store.history, code.toString()));
    const streakUp = !done && daily && !store.dailyDoneToday; // today's daily, first time: the streak grows
    w.rained = streakUp && store.rainCovers && store.dailyStreak > 0; // yesterday's miss is this week's rain day
    w.record = repeat => {
      w.best = store.recordWin(Boards.key(p.shape, p.width, p.height), p.difficulty || 'EASY', g.elapsedMs, g.hintsUsed, daily, repeat);
      w.dailyInfo = streakUp ? store.lastDaily || {} : {};
    };
    w.info = repeat => ({ mode: daily ? 'daily' : s.mode, daily, repeat, rained: w.rained, dice: s.mode === 'free' && !!soloBoard(p.shape) });
    w.points = repeat => {
      const boardPts = recordScores(p, g.elapsedMs, g.hintsUsed, daily, repeat); // (adds them, and sends the scores)
      w.streak = streakUp ? streakPoints(store.dailyStreak) : null; // the streak bonus (streak.js), after recordWin
      // The same points go into the month's and the season's event, the streak's too, so the card's numbers match (audit 4, r2).
      return { board: boardPts, clean: cleanFor(g, Math.max(0, boardPts - (daily && boardPts ? DAILY_BONUS : 0))), streak: w.streak ? w.streak.bonus + w.streak.gift : 0, already: boardPts };
    };
    w.paidMark = () => true; // (a solo board always pays a point or more, or was paid before)
    w.stat = res => ({ new_best: w.best, streak: daily ? store.dailyStreak : undefined, clean: res.clean > 0 });
    w.after = (res) => {
      if (streakUp) dailySolved(); // the daily reminder: today's goes, and the hour they play is noted (daily-remind.js)
      if (streakUp) safely(() => playStats.dailyDone(g, store.dailyStreak, playedClean(g))); // Play Games' Game Stats
      const solved = store.solved('EASY') + store.solved('MEDIUM') + store.solved('HARD');
      if (solved === 1 && !res.repeat) stats.track('first_solve', { mode: s.statMode(), ...stats.boardParams(p), hints: g.hintsUsed, time: stats.timeBucket(g.elapsedMs) });
      stats.userProp('solved', solved < 1 ? '0' : solved < 5 ? '1_4' : solved < 20 ? '5_19' : solved < 100 ? '20_99' : '100_plus');
    };
    return w;
  };

  /** A lesson: nothing is paid or counted but the lesson itself; the last one finishes Good student, paid like any achievement. */
  const lesson = (g, code, done) => ({
    kind: '', counts: false, mayPay: false, key: '', again: false, stat: null,
    count(res) {
      const was = [0, 1, 2].filter(i => store.lessonDone(i)).length;
      store.markLessonDone(s.step);
      res.achPaid = safely(() => payDone({ done: goals.achievements().filter(r => r.a.id === 'lessons' && r.done && !r.got).map(r => ({ ...r, was })) }), []);
      if (!done) stats.track('tutorial_complete', { lesson: s.step + 1, last: s.step + 1 >= Tutorial.steps.length });
    },
  });

  /**
   * A puzzle a player made (docs/made-puzzles.md): the board's points once, the first time, for a few made puzzles a
   * day (made_pay_day); your own puzzle pays nothing. Anyone can draw an easy loop and call it Hard, so a made puzzle
   * never counts for the numbers on Me, best times, tasks, achievements or leaderboards, and is not in History.
   */
  const made = (g) => {
    const m = s.made, own = !!m && madeBook.isMine(m.id);
    return {
      kind: '', counts: false, mayPay: !!m && !own, key: m ? 'M1:' + m.id : '', again: false, adsWin: true,
      points(repeat) {
        if (repeat || !madeBook.mayPay()) return { board: 0, clean: 0 };
        const pts = boardWorth(g);
        madeBook.notePaid();
        return { board: pts, clean: cleanFor(g, pts) };
      },
      paidMark: () => !own, // (also what says its maker has been told)
      stat: res => ({ clean: res.clean > 0 }),
      after(res) { if (!own) { madeBook.solved(m.id, g.elapsedMs); if (!res.repeat) tellSolved(m, g.elapsedMs); } }, // its maker hears it, once
    };
  };

  /**
   * Doodle (doodle.js, Michael 2026-12-19): an Easy, Medium or Hard puzzle opened with a wrong loop drawn. It pays
   * doodle_points percent of the same board's points, once (paid under its own key, so the puzzle itself still pays
   * when played the usual way). A mostly drawn board would make History, best times, marks and achievements cheap,
   * so it counts for none of them. It keeps its calm: the Trace and Fill, no Show.
   */
  const doodle = (g, code) => ({
    kind: '', counts: false, mayPay: true, key: code ? 'D:' + code.toString() : '', again: true, adsWin: false, noClean: true,
    points(repeat) { return { board: repeat ? 0 : doodlePay(g), clean: 0 }; },
    paidMark: () => !!code,
    stat: () => ({ doodle: true }),
  });

  /** Was the board's piece solved on this phone before? */
  const pieceDone = () => !!s.pic && pictures.has(s.pic.id, s.pic.piece);
  /** Solves the board's piece; points for the picture when that finished it, else 0. */
  const notePiece = (g) => {
    const { id, piece, pic } = s.pic;
    if (!solvePiece(id, piece, g.elapsedMs) || pictures.count(id) < pic.pieces.length) return 0;
    stats.track('picture_done', { picture: id });
    return tune('picture_done');
  };

  /**
   * A piece of a picture (docs/pictures.md): an ordinary board that pays its points once and counts for tasks,
   * achievements, marks and events. The book of pieces (picture-book.js) says whether it was solved before, not the
   * list of paid boards. It has no puzzle code, so it is not in History; no best times either (its sizes are its own).
   */
  const picture = (g) => {
    const w = { kind: '', counts: true, mayPay: !!s.pic, key: '', paidBefore: pieceDone, again: pieceDone(), adsWin: true, bonus: 0, finished: false };
    w.record = () => { const was = pieceDone(); if (s.pic && !was) { w.bonus = notePiece(g); w.finished = pictures.count(s.pic.id) >= s.pic.pic.pieces.length; } };
    w.info = repeat => ({ mode: 'picture', repeat });
    w.points = repeat => { const b = repeat ? 0 : boardWorth(g); return { board: b, clean: cleanFor(g, b), bonus: w.bonus }; };
    w.paidMark = () => false;
    w.stat = res => ({ clean: res.clean > 0, picture: s.pic ? s.pic.id : '' });
    return w;
  };

  /** Play together: versus pays every finisher the board at once (the winner more, play.js payWinner); co-op shares it out by credit, later. */
  const together = (g, code) => {
    const mp = s.mp, r = mp.room, coop = mp.mpMode === Mode.COOP, p = g.puzzle;
    const w = {
      kind: coop ? 'coop' : 'versus', bonus: 0, finished: false, paidBefore: s.pic ? pieceDone : null, counts: true, mayPay: true, key: code ? code.toString() : '', again: false, whole: true, room: true, later: coop,
      // others: who else took part (coop-score.js others): goals that need other people count only with someone there.
      info: repeat => ({ mode: coop ? 'coop' : 'versus', repeat, players: tableSize(r, g), // here or drew (p10)
        others: mp.others(g).length, friends: r ? mp.others(g).map(x => r.names[x]) : [],
        invited: mp.fromSolo, // a board started alone that friends were invited to (Pull up a chair)
        bigCoop: coop && (GROUP_SIZES[p.shape.tiling.name] || []).includes(`${p.width}x${p.height}`) }),
      // The unlock path counts it as a solved puzzle, once per puzzle (not one paid here before, solo or in a room).
      // Only a phone whose loop closed gets here: co-op's whole team, versus's finishers; not one let in after the solve.
      // A piece of a picture is solved in this phone's own book too.
      record: repeat => {
        if (!repeat) store.noteRoomSolve(code && code.toString());
        if (s.pic && !repeat) { w.bonus = notePiece(g); w.finished = pictures.count(s.pic.id) >= s.pic.pic.pieces.length; }
      },
      points(repeat) { const b = repeat ? 0 : boardWorth(g); return { board: b, clean: coop ? 0 : cleanFor(g, b) }; },
      stat: res => ({ clean: coop ? playedClean(g) : res.clean > 0 }),
    };
    return w;
  };

  /**
   * The loop is closed ([alreadyDone]: the board was opened finished, so nothing is paid or counted again).
   * Returns what the win did, for its card.
   */
  const solved = (g, alreadyDone) => {
    const mode = s.mode, room = mode === 'mp', mp = s.mp;
    // Co-op: a board this phone only got after its loop was closed (back by link, or let in after the solve) counts
    // nothing here: no win, History, task or points (audit 4 p1). Its results card still comes.
    const late = room && !alreadyDone && !mp.inRound();
    if (late) alreadyDone = true;
    s.bankTime();
    breadcrumb(`solved ${mode}${alreadyDone ? ' (already)' : ''}`);
    g.elapsedMs = Math.round(g.elapsedMs);
    const code = PuzzleCode.of(g.puzzle);
    const way = (mode === 'tutorial' ? lesson : mode === 'made' ? made : mode === 'doodle' ? doodle : mode === 'picture' ? picture : room ? together : solo)(g, code, alreadyDone);
    const res = { late, alreadyDone, repeat: false, capMs: 0, best: false, board: 0, clean: 0, stamp: false, streak: null, earned: 0, events: [],
      mark: null, tasks: [], achPaid: [], achNear: null, tlEntry: null, way };

    // 1. The win (the player's Trace, Fill and Show, each with its sound: wins.js); the card waits for it. In co-op the
    // Show's coloured bits come in everyone's pencil colours. A board solved before pays nothing, so it gets the Trace
    // and Fill but no Show, and its card comes at once. Play together's results card covers the board, so it waits for
    // the whole win, the Show too (Michael, 2026-12-09).
    board.confettiColors = room && mp.mpMode === Mode.COOP && mp.room ? mp.room.players.map(mp.colorOf) : null;
    const whole = !!way.whole;
    const showMs = alreadyDone ? 0 : Math.max(1300, Math.min((whole ? 12000 : 5000) + ZOOM_OUT_MS, board.playSolved({ show: !way.again, whole })));
    const fresh = !alreadyDone;
    const repeat = res.repeat = fresh && way.mayPay && (way.paidBefore ? way.paidBefore() : store.isPaid(way.key)); // paid on this phone before: no points, no count
    // A 3x3 past its wins an hour (tiny-cap.js) pays nothing, and is not marked paid, but counts like any win.
    const tiny = tinyCap.isTiny(g.puzzle), capMs = res.capMs = fresh && way.mayPay && !repeat && tiny ? tinyCap.tinyWait() : 0;

    // 2. The replay and the History row. The Clean stamp is for a clean win on a board not paid before; History keeps it.
    if (fresh && way.counts && code) {
      const tl = s.keepRecording(g);
      store.addHistory(code.toString(), g.elapsedMs, g.hintsUsed, way.kind, tl, !repeat && playedClean(g));
      res.tlEntry = tl ? { code: code.toString(), tl, ms: g.elapsedMs } : null;
    }
    if (fresh && way.adsWin) ads.noteWin();

    // 3. Count it. Achievements the win finished are paid here and now, in every mode; the card plays their show (win-ach.js).
    if (fresh && way.counts) {
      const before = safely(() => goals.snapshot(), null);
      if (way.record) way.record(repeat);
      let info = null;
      safely(() => {
        info = goalInfo(g, board, way.info(repeat));
        goals.won(info);
        noteRating(info); // a 3rd daily in a row, or boards with others, make the rating ask due (rating.js)
        if (!before) return;
        res.mark = landed(before, goals.state(), info); // this board's mastery mark (marks.js)
        if (res.mark && res.mark.star) playStats.markEarned(res.mark.key, res.mark.now.stars - res.mark.was.stars);
        res.tasks = goals.newlyDone(before);
      });
      const ach = payAch(before);
      res.achPaid = ach.paid; res.achNear = ach.near;
      safely(() => events.won(info)); // the running events' tasks (events.js)
    }
    if (way.count) way.count(res);

    // 4. Pay. One step for every mode; co-op calls it later with its share (play.js, coop-score.js).
    const pay = ({ board: b = 0, clean = 0, streak = 0, bonus = 0, already = 0 }) => {
      const total = b + clean + streak + bonus;
      if (total > already) store.addPoints(total - already);
      const ev = safely(() => events.earn(total), []); // the same points go into the running events and the pass
      // A board is marked paid when it paid, or was paid before (solo always pays; a co-op player who got nothing can still earn it alone).
      if (!capMs && (way.paidMark ? way.paidMark() : b > 0 || repeat)) store.markPaid(way.key);
      if (tiny && b > 0) tinyCap.notePaid();
      // The Clean stamp: a clean board that paid, also one paying 1, whose clean bonus is 0 (PTS-40).
      const stamp = clean > 0 || (b > 0 && !way.noClean && way.kind !== 'coop' && safely(() => playedClean(g), false));
      Object.assign(res, { board: b, clean, stamp, earned: total, events: ev });
      if (way.stat) s.statEnd(g, { points: total, repeat, ...way.stat(res) });
      // Play Games' Game Stats and Events: a board that counts, once (not one paid before on this phone).
      if (fresh && way.counts && !repeat) safely(() => playStats.puzzleSolved(g, { mode: way.kind || 'solo', points: total, clean: playedClean(g),
        players: way.room ? way.info(repeat).players : 1 }));
      if (fresh && way.counts && !repeat) safely(sendPlayProgress);
      return ev;
    };
    const parts = fresh && way.mayPay && way.points ? way.points(repeat || capMs > 0) : { board: 0, clean: 0 };
    res.streak = way.streak || null; res.best = !!way.best;
    if (fresh && !way.later && way.mayPay) pay(parts);
    else if (fresh && way.stat && !way.later) s.statEnd(g, { points: 0, repeat, ...way.stat(res) }); // (your own made puzzle)

    // 5. The rest.
    if (fresh && way.after) way.after(res);
    store.clearSlotsFor(g.puzzle.encode(true)); // a solved game is done everywhere
    if (fresh) board.buzz(40);

    // 6. The card, once the win has played (a tap on the board brings it sooner: win-wait.js).
    if (room) {
      const wait = run => winWait(showMs, board, s.area, () => { if (!s.disposed) run(); }, WIN_REST); // (returns a stop) // a tap brings the results sooner, once the fingers have rested (win-wait.js)
      const ach = { achPaid: res.achPaid, achNear: res.achNear, mark: res.mark, tasks: res.tasks };
      const cap = { ...(capMs ? { capMs } : {}), ...(way.finished ? { picDone: true, picBonus: way.bonus } : {}) }; // (a capped 3x3 is paid nothing, like a board paid before, and its card says when 3x3s pay again)
      if (way.later) mp.mpSolved(g, showMs, parts.board, res.tlEntry, repeat || !!capMs, { wait, pay: n => (fresh ? pay({ board: capMs ? 0 : n }) : []), ...ach, late, ...cap });
      else mp.mpSolved(g, showMs, parts.board, res.tlEntry, repeat || !!capMs, { wait, clean: res.clean, stamp: res.stamp, ...ach, events: res.events, ...cap });
    } else {
      stopWait = winWait(showMs, board, s.area, () => { stopWait = null; if (!s.disposed) s.card(g, res); });
    }
    return res;
  };

  return {
    solved,
    /** Calls the wait before the solo win card off (a new board starts, or Start over was confirmed). */
    stop() { if (stopWait) stopWait(); stopWait = null; },
  };
}
