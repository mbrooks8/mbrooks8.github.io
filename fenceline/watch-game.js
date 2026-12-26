// The watcher's screen (Michael, 2026-12-04: "a way to spectate a game... what one of my online friends is playing").
// Opened by Watch on a friend's row or card (openGame({ mode: 'watch', k, name })): this phone asks the friend's phone
// for a ticket (friends-net.js askToWatch), then joins their room as a watcher (room-watch.js): no seat, and nothing
// it sends reaches anyone. Co-op shows the shared board live, each line in its player's pencil; versus shows one
// racer's board at a time (tap a name). No drawing tools at all: the board only pans and zooms. Ask to join leaves
// the watching and knocks on the room like anyone joining a started game; in versus it waits for the race to end.
// A friend on a solo board (or today's daily, once you did yours) has no room: their phone sends the board down the
// line the ask came on (solo-watch.js), and the screen shows it in their pencil, with no Ask to join.
import { el, theme, button, sk } from './ui.js';
import { icon } from './icons.js';
import { BoardView } from './board.js';
import { Game, Edge, Boards } from './core.js';
import { Mode, CoopBoard, SEATS, parsePuzzle } from './room.js';
import { Link } from './net.js';
import { store, formatTime } from './store.js';
import { defaultName, diffLabel } from './common.js';
import { pencilColor, pencilSwatch, seatStyles, seatLooks, pencilFx, pencilAccent } from './sketch.js';
import { boardSetup } from './board-setup.js';
import { askToWatch, myWatchId } from './friends-net.js';
import { readSolo } from './solo-watch.js';
import { unpackLines, ordinal } from './race.js';
import { setScreen, openGame, leaveGame } from './app.js';
import { play } from './sound.js';
import * as stats from './stats.js';

/** A host that says nothing to WATCH for this long is on a version from before watching. */
const NO_ANSWER_MS = 10000;

/** The names a note leads with: "Hana", "Hana and Bo", "Hana, Bo and Cy", "Hana, Bo and 2 others". */
export function namesText(names) {
  const n = names.length;
  if (n <= 1) return names[0] || 'your friend';
  if (n === 2) return `${names[0]} and ${names[1]}`;
  if (n === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${n - 2} others`;
}

export function showWatch(opts) {
  const friend = opts.name || 'your friend';
  let link = null, room = null, game = null, coop = null, mode = '', disposed = false, over = false;
  let viewing = -1; // versus: the racer whose board is on show
  let waiting = false; // versus: Ask to join was tapped during the race, and goes once it is over
  const lines = new Map(), progress = new Map(), finished = new Map(); // versus: seat -> their fence so far (hex), share done, place
  let won = false, clockAt = null; // co-op: the room's time so far, as the host last said it ({ ms, at }; room-clock.js), for the finish line

  const back = el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Back' }, icon('back', 26));
  back.addEventListener('click', () => leaveGame());
  const title = el('div', { class: 'gtitle' });
  const badge = el('div', { class: 'watchbadge' }, icon('eye', 20), 'Watching');
  const top = el('div', { class: 'topbar' }, back, el('div', { class: 'topmid' }, title), badge);
  const playersText = el('div', { class: 'players' });
  const canvas = el('canvas', { class: 'board', 'aria-label': 'The board you are watching' });
  const loading = el('div', { class: 'loading', text: `Finding ${friend}’s game…` });
  const boardFrame = el('div', { class: 'boardframe' }, canvas, loading);
  const note = sk(el('div', { class: 'note watchnote', role: 'status' }), { stroke: 'inkSoft', width: 1.6 });
  const joinBtn = button('Ask to join', () => askToJoin(), { size: 18, kind: 'outline' });
  const bar = el('div', { class: 'bottombar watchbar' }, joinBtn);
  const root = el('div', { class: 'game watching' }, top, playersText, boardFrame, note, bar);
  note.hidden = true; joinBtn.hidden = true;

  const board = new BoardView(canvas);
  board.locked = true; board.showErrors = false; board.pings = [];
  if (window.__fenceline) window.__fenceline.watchBoard = board;
  let solo = null; // a friend's solo board: the line it comes down (solo-watch.js)
  // The board's look and settings as on the game screen (board-setup.js: paper, Plain numbers, the phone kept awake,
  // a paper or night-mode change picked up), with the pencils of whoever is being watched.
  const setup = boardSetup(board, () => {
    board.pencilFx = ''; board.pencilAccent = '#FFFFFF'; // never the watcher's own pencil
    if (solo) { const pc = opts.p || 0; board.pencilColor = pencilColor(pc, theme.night); board.pencilFx = pencilFx(pc); board.pencilAccent = pencilAccent(pc, theme.night); }
    if (room) Object.assign(board, seatLooks(room.pencils, room.players, theme.night, SEATS));
    if (room) fillPlayers(); // the names' swatches follow night mode too
  });
  const look = setup.apply;
  const setNote = t => { note.textContent = t; note.hidden = !t; };
  const say = t => { loading.textContent = t; loading.hidden = false; };
  const nameOf = p => (room && room.names[p]) || 'Friend';
  const shown = () => (room ? room.players.filter(p => !room.away[p]) : []);
  const watchingNote = () => `You are watching ${namesText(shown().map(nameOf))}. Only they can draw.`;
  /** The game can't be watched (any more): say so over the board; only Back is left. */
  const end = t => {
    over = true;
    if (link) { try { link.close(); } catch (_) { /* gone */ } }
    if (solo) { try { solo.close(); } catch (_) { /* gone */ } }
    link = null; solo = null;
    say(t); setNote(''); joinBtn.hidden = true;
  };

  const pct = p => Math.floor((progress.get(p) || 0) * 100);
  const fillPlayers = () => {
    if (!room) { playersText.replaceChildren(); return; }
    const ps = shown();
    const dot = p => pencilSwatch(room.pencils[p] || 0, theme.night, seatStyles(room.pencils, room.players)[p] || 'solid');
    if (mode !== Mode.VERSUS) { playersText.replaceChildren(...ps.map(p => el('span', { class: 'pl' }, dot(p), nameOf(p).slice(0, 12)))); return; }
    playersText.replaceChildren(...ps.map(p => {
      const f = finished.get(p), label = `${nameOf(p).slice(0, 10)} ${f && f > 0 ? ordinal(f) : `${pct(p)}%`}`;
      const b = el('button', { type: 'button', class: 'pl watchpick' + (p === viewing ? ' sel' : ''), 'aria-pressed': p === viewing ? 'true' : 'false', 'aria-label': `See ${nameOf(p)}’s puzzle` }, dot(p), label);
      b.addEventListener('click', () => { viewing = p; showRacer(); fillPlayers(); });
      return b;
    }));
  };
  /** Versus: the board of the racer on show, from the lines they last sent (a finished racer: the whole loop). */
  const showRacer = () => {
    if (!game || mode !== Mode.VERSUS) return;
    const ps = shown();
    if (!ps.includes(viewing)) viewing = ps.find(p => !finished.has(p)) ?? ps[0] ?? -1;
    const n = game.grid.edgeCount, sol = game.puzzle.solution;
    const flags = finished.has(viewing) && sol ? sol : unpackLines(lines.get(viewing) || '', n);
    for (let e = 0; e < n; e++) { game.marks[e] = flags && flags[e] ? Edge.LINE : 0; game.owner[e] = Math.max(0, viewing); }
    board.invalidate();
  };

  const startRound = msg => {
    let p;
    try { p = parsePuzzle(msg.puzzle); } catch (_) { return; }
    mode = msg.mode === Mode.COOP ? Mode.COOP : Mode.VERSUS;
    if (coop) coop.detach();
    lines.clear(); progress.clear(); finished.clear(); viewing = -1; clockAt = null; won = false;
    game = new Game(p);
    coop = mode === Mode.COOP ? new CoopBoard(game, room, false) : null;
    game.onLocalChange = null; // nothing here is ever a move of ours
    look();
    board.clearCelebration(); board.setGame(game);
    loading.hidden = true; joinBtn.hidden = false;
    title.replaceChildren(el('div', { class: 'head', text: `${mode === Mode.COOP ? 'As a team' : 'As a race'} · ${Boards.label(p.shape, p.width, p.height)} ${diffLabel(p.difficulty)}` }));
    showRacer(); fillPlayers();
    if (mode === Mode.COOP) { askIfWaiting(); if (disposed) return; } // the next board is co-op: nothing to wait for
    setNote(waiting ? 'You will ask to join when this race is over.' : mode === Mode.VERSUS ? `${watchingNote()} Tap a name to see their puzzle.` : watchingNote());
  };

  /**
   * The room closed the loop (audit 5 w10): the watcher's board plays the same Trace and Fill (the plain ones: a
   * watcher never wears a look, and gets no Show), and the line says the room's time once the host has said it
   * ("Hana and Bo finished the loop in 3:07!"; a host from before the room's clock says none).
   */
  const solvedWords = who => {
    const ms = clockAt ? clockAt.ms + (clockAt.final ? 0 : performance.now() - clockAt.at) : -1;
    return `${who} finished the loop${ms >= 0 ? ` in ${formatTime(ms)}` : ''}!`;
  };
  const playWin = () => { board.winLook = null; board.playSolved({ celebrate: false }); play('done'); };

  const ui = {
    onWatching(r, ok, why) {
      if (ok) { stats.track('watch_started', {}); return; }
      end(why === 'full' ? 'Too many friends are watching this game already.' : `${friend}’s game can’t be watched right now.`);
    },
    onLobby() { look(); fillPlayers(); if (game && mode === Mode.VERSUS) showRacer(); board.invalidate(); askIfWaiting(); },
    onMessage(r, msg) {
      switch (msg.t) {
        case 'START': startRound(msg); break;
        case 'MARK': case 'STATE': case 'CLEARED':
          if (!coop) break;
          if (msg.t === 'MARK' && !msg.hint) board.showFriend(msg.player, msg.edge, board.ownerColors[msg.player], board.ownerStyles[msg.player], nameOf(msg.player));
          if (msg.t === 'STATE' && msg.ms != null) clockAt = { ms: msg.ms, at: performance.now(), final: false };
          if (coop.apply(msg) || (msg.t === 'STATE' && game.isSolved())) {
            board.invalidate();
            if (!game.isSolved()) { won = false; break; }
            if (msg.t === 'STATE' && clockAt) clockAt.final = msg.ms != null; // a solved board's time is the host's exactly
            if (!won) playWin();
            won = true;
            setNote(solvedWords(namesText(shown().map(nameOf))));
          }
          break;
        case 'SUM': if (coop && coop.differs(msg)) coop.askFull(); break; // a move was lost on the way: the whole board again
        case 'PROG': progress.set(msg.player, msg.fraction); fillPlayers(); break;
        case 'LOOK': if (mode === Mode.VERSUS) { lines.set(msg.player, msg.lines); if (msg.player === viewing) showRacer(); } break;
        case 'DONE':
          if (mode !== Mode.VERSUS || finished.has(msg.player)) break;
          finished.set(msg.player, msg.place); progress.set(msg.player, 1);
          setNote(msg.place === 1 ? `${nameOf(msg.player)} finished first!` : `${nameOf(msg.player)} came ${ordinal(msg.place)}.`);
          if (msg.player === viewing) showRacer();
          fillPlayers();
          if (waiting && racing()) setNote(`${note.textContent} You will ask to join when this race is over.`);
          askIfWaiting();
          break;
      }
    },
    onPlayerLeft() { fillPlayers(); askIfWaiting(); },
    onHostLost() { if (!over && !disposed) end(game ? 'The game is over, or the line was lost.' : `${friend}’s game can’t be watched right now.`); },
    onStatus(t) { if (over || !game) return; setNote(t ? 'Finding the game again…' : waiting ? 'You will ask to join when this race is over.' : watchingNote()); },
    onError() { if (!over) end('The game is over, or the line was lost.'); },
  };

  /** Versus: is the race still on? Over once every racer still here has finished. */
  const racing = () => mode === Mode.VERSUS && shown().some(p => !finished.has(p));
  const joinLabel = () => { joinBtn.querySelector('.lbltext').textContent = waiting ? 'Don’t ask' : 'Ask to join'; };
  /**
   * Ask to join: stop watching and knock on the room, as anyone joining a started game does. Co-op: at once. Versus:
   * never into a race that is on (Michael, 2026-12-04): the ask waits here and goes when the race is over; a second
   * tap takes it back.
   */
  const askToJoin = () => {
    const code = room && room.roomId;
    if (!code) return;
    if (waiting) { waiting = false; joinLabel(); setNote(watchingNote()); return; }
    if (racing()) { waiting = true; joinLabel(); setNote('You will ask to join when this race is over.'); return; }
    stats.track('watch_asked_to_join', {});
    openGame({ mode: 'mp', role: 'join', code, term: room.term }); // the room's term as we know it: joining starts looking there
  };
  /** The ask that waited for the race: send it now that the race is over. */
  const askIfWaiting = () => { if (waiting && !over && !disposed && !racing()) { waiting = false; askToJoin(); } };

  /** A friend's solo board, from their phone down [w.line] (solo-watch.js): each board, its marks as they change, the end. */
  const watchSolo = w => {
    solo = w.line;
    stats.track('watch_started', {});
    let solved = false;
    const setMarks = mk => { for (let e = 0; e < mk.length; e++) game.marks[e] = mk.charCodeAt(e) - 48; board.invalidate(); };
    const onData = d => {
      if (disposed || over) return;
      const m = readSolo(d, game ? game.grid.edgeCount : -1);
      if (!m) return;
      if (m.t === 'end') { end(game && solved ? `${friend} finished the loop!` : 'The game is over, or the line was lost.'); return; }
      if (m.t === 'board') {
        game = new Game(m.puzzle); game.onLocalChange = null; solved = false;
        look(); board.clearCelebration(); board.setGame(game);
        loading.hidden = true;
        title.replaceChildren(el('div', { class: 'head', text: `${Boards.label(m.puzzle.shape, m.puzzle.width, m.puzzle.height)} ${diffLabel(m.puzzle.difficulty)}` }));
        playersText.replaceChildren(el('span', { class: 'pl' }, pencilSwatch(opts.p || 0, theme.night), friend.slice(0, 12)));
        setNote(`You are watching ${friend}. Only they can draw.`);
      }
      if (!game) return;
      setMarks(m.marks);
      if (!solved && game.isSolved()) { solved = true; setNote(`${friend} finished the loop!`); playWin(); }
    };
    w.listen(onData);
    const gone = () => { if (!disposed && !over) end(solved ? `${friend} finished the loop!` : 'The game is over, or the line was lost.'); };
    solo.on('close', gone); solo.on('error', gone);
  };

  setScreen('game', root, () => {
    disposed = true;
    if (coop) coop.detach();
    if (link) { try { link.close(); } catch (_) { /* gone */ } }
    if (solo) { try { solo.close(); } catch (_) { /* gone */ } }
    solo = null;
    link = null;
    board.destroy();
    setup.stop();
  });
  look();

  (async () => {
    const wt = opts.k ? await askToWatch(opts.k) : null;
    if (disposed) { if (wt && wt.line) { try { wt.line.close(); } catch (_) { /* gone */ } } return; }
    if (!wt) { end(`${friend}’s game can’t be watched right now.`); return; }
    if (wt.full) { end('Too many friends are watching this game already.'); return; }
    if (wt.line) { watchSolo(wt); return; }
    const mine = link = new Link();
    link.ui = ui;
    if (window.__fenceline) window.__fenceline.watchLink = link;
    try {
      room = await link.join(wt.r, defaultName() || 'A friend', store.pencil, store.installId, () => {}, { watch: { id: myWatchId(), ticket: wt.t }, term: Number.isInteger(wt.n) && wt.n >= 0 && wt.n < 10000 ? wt.n : 0 }); // n: the room's term, from the friend's phone
    } catch (_) {
      if (!disposed && link === mine) end(`${friend}’s game can’t be watched right now.`);
      return;
    }
    if (disposed || link !== mine) { try { mine.close(); } catch (_) { /* gone */ } return; }
    // A host from before watching never answers: don't wait for ever.
    setTimeout(() => { if (!disposed && link === mine && !room.watchingOk) end(`${friend}’s game can’t be watched until their app is updated.`); }, NO_ANSWER_MS);
  })();
  return root;
}
