// What a win moved, as card rows (audit 5 d3): one builder for the solo win card (game.js showWin) and Play
// together's results card (play.js fillResults). The rows: the event points the win paid (a star for the month's, a
// snowflake for the season's), the month's pass, this board's mark, the achievement it moved or finished, and one
// Collect row for the tasks it finished (Michael, 2026-12-07: "we should have all that same info that we get in solo
// so we can keep track of our progress"). Each row is drawn by its own file (event-bits.js eventPoints, pass-ui.js
// winPass, marks-ui.js winMark, win-ach.js winAch, win-collect.js winCollect); this file only makes them once a win,
// keeps them, and makes the event points and the pass row again when more points come in (first place, the 2x video).
// A card that wants another look restyles the row files or places parts() itself; rows() is the results card's stack.
import { el } from './ui.js';
import { isOpen } from './unlocks.js';
import * as events from './events.js';
import { levelAt } from './pass.js';
import { eventPoints } from './event-bits.js';
import { winPass } from './pass-ui.js';
import { winMark } from './marks-ui.js';
import { winAch } from './win-ach.js';
import { winCollect } from './win-collect.js';

/** One per game screen. buzz(ms): the phone's buzz when a show slams. */
export function createWinProgress({ buzz = null } = {}) {
  let got = [], pass = null, passes = []; // got: [{ id, name, mark, n }] summed over the round; pass: { id, was, now }
  let evLine = null, evRow = null, passRow = null, passDrawn = '', markRow = null, ach = null, collect = null, started = false, starred = false, finished = false;
  let todo = null; // the goals rows are made when the card first asks for them: their bars start to grow at once
  const p = {
    /** A new round: nothing moved yet. */
    reset() { got = []; pass = null; passes = []; evLine = null; evRow = null; passRow = null; passDrawn = ''; markRow = null; ach = null; collect = null; started = false; starred = false; finished = false; todo = null; },
    /** events.earn's answer for points this round just paid (the board, first place, the video): they add up. */
    earned(list) {
      for (const g of list || []) {
        const have = got.find(x => x.id === g.id);
        if (have) have.n += g.n; else if (g.n > 0) got.push({ id: g.id, name: g.name, mark: g.mark, n: g.n });
        if (g.pass) { const was = passes.find(x => x.id === g.id); if (was) Object.assign(was.pass, { now: g.pass.now }); else passes.push({ id: g.id, late: !!g.late, pass: { ...g.pass } }); }
      }
      const show = events.passToShow(passes); // the month in its week after the end while its pass isn't done, else the running one
      pass = show ? { id: show.id, was: show.pass.was, now: show.pass.now } : null;
      evLine = null; evRow = null;
    },
    /** What the win did for goals: mark (marks.landed), paid / near (the achievements finished, and the closest one moved), tasks (goals.newlyDone). */
    goals(what) { todo = what || null; },
    /** What the round paid into each event so far (the points breakdown shows it too). */
    get events() { return got.map(g => ({ ...g })); },
    /**
     * The rows one by one, each made once and kept: { events (the event points, a span; null for none), pass, mark,
     * ach ({ node, start }), collect }, null where nothing moved. A card places them itself (the solo win card).
     */
    parts() {
      if (todo) {
        const { mark = null, paid = [], near = null, tasks = [] } = todo;
        todo = null; starred = !!(mark && mark.star); finished = !!(paid && paid.length);
        try { markRow = mark ? winMark(mark, { buzz }) : null; } catch (e) { markRow = null; }
        try { ach = winAch(paid || [], near, { buzz }); } catch (e) { ach = null; }
        try { collect = tasks && tasks.length ? winCollect(tasks) : null; } catch (e) { collect = null; }
      }
      if (!evLine && got.length) evLine = eventPoints(got);
      const ev = pass ? events.eventById(pass.id) : null, key = pass ? `${pass.id}:${pass.was}:${pass.now}` : '';
      if (ev && key !== passDrawn) { passDrawn = key; try { passRow = winPass(ev, pass.was, pass.now, { buzz }); } catch (e) { passRow = null; } }
      // On a new player's path each row shows once its part of the game has opened (unlocks.js; audit 7 f7: a win card
      // never shows what home still hides): the events and the pass with events, the board's mark with Me, the
      // achievement and Collect rows with Goals. What the win paid is paid all the same.
      const goalsOpen = isOpen('goals'), mk = isOpen('shop') ? markRow : null, a = goalsOpen ? ach : null, c = goalsOpen ? collect : null;
      if (!isOpen('events')) return { events: null, pass: null, mark: mk, ach: a, collect: c };
      return { events: evLine, pass: ev ? passRow : null, mark: mk, ach: a, collect: c };
    },
    /**
     * Of parts(), only the rows where this win finished something: a pass level reached, a star earned, an achievement
     * done. The solo win card shows just these (Michael, 2026-12-26: bars that only moved a little came off it, so its
     * points and its video button are seen); the big shows drop back into them.
     */
    landed() {
      const t = p.parts(), up = pass && levelAt(pass.now).reached > levelAt(pass.was).reached;
      return [up ? t.pass : null, starred ? t.mark : null, finished && t.ach ? t.ach.node : null].filter(Boolean);
    },
    /** The rows as one stack for the results card, in the win card's order; [] when nothing moved. [events] false: the card has the event points on its points line already. */
    rows(events = true) {
      const t = p.parts(), out = [];
      if (t.events && events) out.push(evRow || (evRow = el('div', { class: 'ptsline mpevents' }, t.events)));
      if (t.pass) out.push(t.pass);
      if (t.mark) out.push(t.mark);
      if (t.ach) out.push(t.ach.node);
      if (t.collect) out.push(t.collect);
      return out.length ? [el('div', { class: 'col mpprogress' }, ...out)] : [];
    },
    /** The card is on screen: the achievement's bar fills and its show plays (once a round). */
    shown() { if (started || !ach || !isOpen('goals')) return; started = true; ach.start(); },
  };
  return p;
}
