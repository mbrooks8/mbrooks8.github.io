// Play together's results card shows the progress a round made, as the solo win card does (Michael, 2026-12-07: "we
// should have all that same info that we get in solo so we can keep track of our progress"): the event points the
// round paid (a star for the month's, a snowflake for the season's), the month's pass, this board's mark, the
// achievement it moved or finished, and one Collect row for the tasks it finished. The rows are the win card's own
// (pass-ui.js winPass, marks-ui.js winMark, win-ach.js winAch, win-collect.js winCollect), so they look and grow the same.
// The results card is drawn again whenever anything in the room changes, so the rows are made once a round and kept;
// only the pass row and the event points are made again, when more points come in (first place, the 2x video).
import { el } from './ui.js';
import * as events from './events.js';
import { eventPoints } from './event-bits.js';
import { winPass } from './pass-ui.js';
import { winMark } from './marks-ui.js';
import { winAch } from './win-ach.js';
import { winCollect } from './win-collect.js';

/** One per game screen. buzz(ms): the phone's buzz when a show slams. */
export function createMpProgress({ buzz = null } = {}) {
  let got = [], pass = null, passes = []; // got: [{ id, name, mark, n }] summed over the round; pass: { id, was, now }
  let evLine = null, passRow = null, passDrawn = '', markRow = null, ach = null, collect = null, started = false;
  let todo = null; // the goals rows are made when the card first asks for them: their bars start to grow at once
  const p = {
    /** A new round: nothing moved yet. */
    reset() { got = []; pass = null; passes = []; evLine = null; passRow = null; passDrawn = ''; markRow = null; ach = null; collect = null; started = false; todo = null; },
    /** events.earn's answer for points this round just paid (the board, first place, the video): they add up. */
    earned(list) {
      for (const g of list || []) {
        const have = got.find(x => x.id === g.id);
        if (have) have.n += g.n; else if (g.n > 0) got.push({ id: g.id, name: g.name, mark: g.mark, n: g.n });
        if (g.pass) { const was = passes.find(x => x.id === g.id); if (was) Object.assign(was.pass, { now: g.pass.now }); else passes.push({ id: g.id, late: !!g.late, pass: { ...g.pass } }); }
      }
      const show = events.passToShow(passes); // the month in its week after the end while its pass isn't done, else the running one
      pass = show ? { id: show.id, was: show.pass.was, now: show.pass.now } : null;
      evLine = null;
    },
    /** What the win did for goals: mark (marks.landed), paid / near (the achievements finished, and the closest one moved), tasks (goals.newlyDone). */
    goals(what) { todo = what || null; },
    /** What the round paid into each event so far (the points breakdown shows it too). */
    get events() { return got.map(g => ({ ...g })); },
    /** The rows for the results card, in the win card's order; [] when nothing moved. */
    rows() {
      const out = [];
      if (todo) {
        const { mark = null, paid = [], near = null, tasks = [] } = todo;
        todo = null;
        try { markRow = mark ? winMark(mark, { buzz }) : null; } catch (e) { markRow = null; }
        try { ach = winAch(paid || [], near, { buzz }); } catch (e) { ach = null; }
        try { collect = tasks && tasks.length ? winCollect(tasks) : null; } catch (e) { collect = null; }
      }
      if (got.length) out.push(evLine || (evLine = el('div', { class: 'ptsline mpevents' }, eventPoints(got))));
      const ev = pass ? events.eventById(pass.id) : null, key = pass ? `${pass.id}:${pass.was}:${pass.now}` : '';
      if (ev && key !== passDrawn) { passDrawn = key; try { passRow = winPass(ev, pass.was, pass.now, { buzz }); } catch (e) { passRow = null; } }
      if (ev && passRow) out.push(passRow);
      if (markRow) out.push(markRow);
      if (ach) out.push(ach.node);
      if (collect) out.push(collect);
      return out.length ? [el('div', { class: 'col mpprogress' }, ...out)] : [];
    },
    /** The card is on screen: the achievement's bar fills and its show plays (once a round). */
    shown() { if (started || !ach) return; started = true; ach.start(); },
  };
  return p;
}
