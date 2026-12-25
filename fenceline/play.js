// Play together, inside the game screen: lobby, countdown, versus results, co-op board sync,
// joining a game in progress, and moving the host when the host leaves.
// showGame (app.js) calls createPlay(ctx); ctx is the game screen's shared state (see showGame).
// The room logic itself (seats, protocol) is room.js; transports are net.js (online) and nearby.js (Android).
import { capWords } from './tiny-cap.js';
import { Shape, Game, PuzzleCode, Boards } from './core.js';
import { RematchClock } from './rematch.js';
import { PingLimiter, pingFrom, pingGlyph, pingWord } from './pings.js';
import { store, formatTime } from './store.js';
import { winnerBonus, winPoints, basePoints, cleanBonus, boardOf, boardWorth } from './points.js';
import * as goals from './goals.js';
import { theme, el, text, button, dialog, setRoomPaper, freshLook } from './ui.js';
import { pencilColor, pencilSwatch, seatStyles, seatLooks } from './sketch.js';
import { Mode, Msg, CoopBoard, SEATS, parsePuzzle as roomParse } from './room.js';
import { tune } from './config.js';
import { Link } from './net.js';
import { canPass, passHost } from './host-handoff.js';
import { UNLISTED } from './openrooms.js';
import { openPicks } from './room-open.js';
import { NearbyLink } from './nearby.js';
import { play } from './sound.js';
import { createVotes } from './vote-ui.js';
import { diffLabel, factory, defaultName, GROUP_SIZES } from './common.js';
import { rollBoard, cellsOf, randFlags, readFlags } from './random-board.js';
import { leaveGame } from './app.js';
import { report, crashKeys, breadcrumb } from './crash.js';
import * as stats from './stats.js';
import { lostCard, shareRoom, nextBoardCard, scoreInfoView } from './play-cards.js';
import { boardPicks, foldedPicks, choice } from './board-picks.js';
import { createKnocks } from './knock-ui.js';
import { packLines, lastCallDue, ordinal } from './race.js';
import { createWatch, versusCard } from './race-ui.js';
import { createRaceFinish } from './race-finish.js';
import { createRoomClock } from './room-clock.js';
import { fitPlayers as fitRow } from './players-row.js';
import { createScores, others } from './coop-score.js';
import { createWinDouble } from './win-double.js';
import { createRoomAds } from './room-ads.js';
import { createWinProgress } from './win-progress.js';
import { createResults, quiet, quietLink } from './results-card.js';
import { shortScreen } from './win-card-short.js';
import { createRaceNote } from './race-note.js';
import { versusDetail } from './score-breakdown.js';
import { breakdownButton, breakdownCard } from './score-breakdown-ui.js';
import { knobs, counts, creditSeat } from './taps.js';
import { stampClean } from './clean.js';
import { stampPlace } from './place-stamp.js';
import * as playStats from './play-stats.js';
import { payMore, payAch, safely } from './finish.js';
import * as winShow from './win-show.js';
import { pause } from './testing.js';
import { createFriendTie } from './friends-room.js';
import { seatName, seatBlocked, seatCard, peopleCard, isBlockedKey } from './room-block.js';
import { friendsView } from './friends-ui.js';
import { friends } from './friends-net.js';
import { icon } from './icons.js';
import { keepRace, resumeKept } from './race-keep.js';
const SOLVED_WORDS = 'Already solved, so no points';

export function createPlay(ctx) {
  const { opts, board, title, loading, noteText, playersText, setNote, showLoading, refresh, start } = ctx;
  // Play together.
  let link = null, room = null, coop = null;
  const pingIn = {}; // per player: pings we've let through lately (a flood from one phone is ignored)
  let mpMode = opts.mpMode || Mode.VERSUS, mpW = opts.w || 7, mpH = opts.h || 7, mpDiff = opts.d || 'EASY', mpShape = opts.shape || Shape.SQUARE;
  // The dice from the Play together card: each round a different shape / outline, about [mpCells] cells (host rolls, everyone gets that board).
  let mpRand = { tiling: !!(opts.rand && opts.rand.tiling), outline: !!(opts.rand && opts.rand.outline) };
  let mpCells = cellsOf(mpShape, mpW, mpH);
  // The host's picks on the waiting page (the dice may roll a different board from them each round).
  let picks = opts.role === 'host' ? { shape: mpShape, size: `${mpW}x${mpH}`, diff: mpDiff, rand: { ...mpRand } } : null;
  const saidBye = new Map(); // seat -> when they said goodbye (BYE: Leave game, not a lost line)
  let lobbyAll = false; // the lobby's names unfolded (a tap on "… and 5 more")
  let lobbyD = null, lobbyCol = null, lobbyStatus = '', lobbyFriends = null, lobbyInfo = null; // lobbyFriends / lobbyInfo: the Friends or How points work page shown in the lobby card
  let countingDown = false, hostPuzzle = null, startWhenReady = false, lastSentProgress = -1, lastProgAt = 0, progTimer = 0;
  let lastLocalEdit = -Infinity, round = 0, syncTimer = 0, countTimer = 0, soonTimer = 0, soonText = null, roomCode = opts.code || '';
  const nearby = opts.via === 'nearby'; // Android app, same room over Nearby (else online)
  const progress = new Map(), finished = new Map(); // finished: player -> [ms, hints, place]
  const wantsRematch = new Set(); // players who asked for another round
  // Rounds and what they paid (audit 4): openSeen: co-op, this phone had the room's board before the loop closed, so
  // the solve counts here (p1); solvedRound: the round this phone's own win was for; wonRound: versus, the round a
  // race win was counted for (once, p2); boardRound: the round of the board on screen.
  let openSeen = false, solvedRound = -1, wonRound = -1, boardRound = 0;
  // Versus: who races this board (someone let in mid-race waits for the next one, u5), when the race started on this
  // phone's clock (the host times finishers with it, x3; a racer back by link keeps it, p11), and whether we sit out.
  let racers = new Set(), raceGoAt = 0, sittingOut = false;
  let fromSolo = false; // this board was started alone and friends were invited to it (hostFromSolo; goals' Pull up a chair)
  /** The other players who took part in this board (coop-score.js others): goals that need other people ask this. */
  const tookPart = (g = ctx.game) => others(room, g, mpMode === Mode.VERSUS ? { racers, finished, progress } : null);
  const results = createResults({ root: ctx.root, solved: () => solvedHere() }); // the results card's frame (results-card.js)
  const roomAds = createRoomAds({ getRoom: () => room, getRound: () => round, onCard: () => results.open,
    inCoop: () => mpMode === Mode.COOP && !!coop && !!ctx.game && ctx.mode === 'mp' && !ctx.game.isSolved() }); // the room's videos (room-ads.js)
  const raceNote = createRaceNote(playersText); // a race's news under the names row, never on the board (race-note.js, w7)
  const clock = createRoomClock(ctx, () => countingDown, () => fillResults()); // co-op: the room's one clock (room-clock.js)
  const raceEnd = createRaceFinish(); // which finish the host takes and how it is timed; what it heard of each racer (race-finish.js)
  // Co-op: the last solved board { round, board, taps }, for a helper who comes back after the room moved on (p5);
  // a guest holds the next round's START a moment for it (heldStart) and is paid first.
  let lastSolved = null, heldStart = null, heldTimer = 0;
  let hostPicking = -1; // guests: the seat of a host who is picking the next board (Play again waits, p8)
  let rolledIn = false; // the dice rolled on the way into the room, and its first board has not started yet (roomLook)
  const scores = createScores({ room: () => room, onChange: () => fillResults() }); // taps, credit, co-op shares (coop-score.js)
  if (window.__fenceline) window.__fenceline.scores = scores; // the stress run compares every phone's results (tools/stress.mjs)
  const tie = createFriendTie(opts.invite, t => { lobbyStatus = t; fillLobby(); }, opts.ask); // friend keys, Played with, invites, Online now asks (friends-room.js)

  // ---- play together (online) ----------------------------------------------

  let lookTimer = 0, lastLookAt = 0, lastLook = ''; // versus: our lines for friends who finished, or who watch (sendLook)

  // A piece of a picture (docs/pictures.md): START says which, and the pieces the host has solved.
  const takePiece = (pic, p) => ctx.piece.fromRoom(pic, p, () => { ctx.piece.mark(); fillResults(); });
  let leavePicture = false; // the host picked another board: the room's next one is no piece
  const statMode = () => (mpMode === Mode.COOP ? 'coop' : 'versus');
  const shared = () => ctx.mode === 'mp' && mpMode === Mode.COOP && !!room;
  // "X left, Y hosts now" stays readable while people reconnect right after it.
  let hostNote = '', hostNoteAt = -1e9, statusNote = '';
  // The seat the note says is hosting now (-1: none; -2: say who hosts once their room answers, after joinHost in net.js).
  let noteHost = -1;
  const leftTimers = new Map(), toldLeft = new Set();
  // Guests: someone we were told had left (the old host) shows in the room's list as away, then as here again: "… is back!".
  const seenAway = new Set();
  const backAgain = r => {
    for (const p of toldLeft) {
      if (r.away[p] || !r.here.includes(p)) { seenAway.add(p); continue; }
      if (!seenAway.has(p) || !ctx.game || ctx.mode !== 'mp') continue;
      toldLeft.delete(p); seenAway.delete(p);
      laterNote(`${nameOf(p)} is back!`); play('join');
    }
  };
  let wokeAt = -1e9;
  const onWake = () => { if (document.visibilityState !== 'hidden') wokeAt = performance.now(); };
  document.addEventListener('visibilitychange', onWake);
  const moveNote = t => { hostNote = t; hostNoteAt = performance.now(); setNote(t); };
  /** The hint a teammate's phone gave for [edge], as this board finds it (null when it finds another). */
  const teamHint = edge => {
    const g = ctx.game;
    if (!g || g.isSolved()) return null;
    try { const h = g.findHint(); return h && !h.isFix && h.edge === edge && h.reason ? h : null; } catch { return null; }
  };
  /** "Hana left. " when the host [from] really went, "Bo left too. " when the next host we waited for never came, else nothing. */
  const leftNote = (r, from, too) => {
    if (too) return `${seatName(tie, r, from, 'A friend')} left${r.stepped >= 0 && r.stepped !== from ? '' : ' too'}. `; // a host that only stepped down never left
    return r.stepped === from || !r.hostLeft ? '' : `${seatName(tie, r, from, 'The host')} left. `;
  };
  const laterNote = t => setNote(performance.now() - hostNoteAt < 6000 ? `${hostNote} ${t}` : t);
  const isHost = () => !!(room && room.isHost);
  const nameOf = p => (room && p === room.me) ? 'You' : (room && seatName(tie, room, p)) || 'Friend'; // a blocked player is "Player" (room-block.js)
  const mapWord = () => (ctx.piece.now ? 'another piece' : 'a new map'); // what New map asks for on this board
  const votes = createVotes({ mapWord, root: ctx.root, getRoom: () => room, nameOf, setNote, onPass: (kind) => { if (kind === 'map') newMap(true); },
    // Never how many wrong marks a Hint would erase (Michael, 2026-12-15: it gives away that marks are wrong; MP-14).
    extra: kind => {
      const g = coop && ctx.game;
      return kind !== 'map' && g && roomAds.hintVideoNext(g.hintsUsed) ? 'Everyone watches a short video first.' : '';
    } });
  // ⋯ New map: the team votes (alone: no vote), then the host picks the next board and the whole room goes to it.
  // The board left behind is not solved: nothing is paid, counted or kept in History.
  let pickingMap = false, mapD = null, mapAsker = -1; // pickingMap: a vote passed and the host hasn't started the board yet (a new host picks then)
  const newMap = voted => {
    const r = room;
    if (!r || !ctx.game || ctx.mode !== 'mp' || ctx.disposed) return;
    pickingMap = !!voted;
    stats.track('room_new_map', { mode: statMode(), players: stats.playersBucket(r.here.length) });
    if (r.isHost) { if (!mapD) nextBoardDialog(voted); } else setNote(`${nameOf(hostSeat(r))} is picking ${mapWord()}.`);
  };
  /** May this phone ask for a new map now? (A started round nobody here has finished, and a host that can pick.) */
  /** Host: the room becomes Open or Private (net.js setOpen); true when it changed. */
  const setRoomOpen = v => { const ok = !!(link && !nearby && link.setOpen && link.setOpen(v)); if (ok) stats.track('room_open_set', { open: v ? 1 : 0 }); return ok; };
  const canNewMap = () => !!room && room.me >= 0 && ctx.mode === 'mp' && !!ctx.game && !solvedHere() && !countingDown && !sittingOut && (room.isHost || room.hostV >= 1);
  const askNewMap = () => { if (canNewMap()) { const team = room.here.length > 1; votes.ask('map', () => newMap(team)); } };
  const knocks = createKnocks({ root: ctx.root, getRoom: () => room, under: () => [ctx.root.querySelector('.topbar'), playersText] }); // asks to join a game in progress (corner notes)
  // Joining: which step we are on ('find', 'connect', 'asking'), and the "host hasn't answered" note after a while.
  let joinStep = '', slowHost = false, slowTimer = 0, noRoom = ''; // noRoom: the code that found no room (the card says so)
  let turnedAway = false; // the host said not now, took us out, or we joined from another tab: the card says so, with only Back
  let lastTerm = Number.isInteger(opts.term) ? opts.term : 0; // the room's hosting term as last known (net.js starts looking there)
  const SLOW_HOST_MS = globalThis.FENCELINE_SLOW_HOST_MS || pause(15000);
  const waitForHost = () => {
    clearTimeout(slowTimer); slowHost = false;
    slowTimer = setTimeout(() => { if (!ctx.disposed && room && !room.isHost && room.me < 0) { slowHost = true; fillLobby(); } }, SLOW_HOST_MS);
  };
  const stopWaiting = () => { clearTimeout(slowTimer); slowTimer = 0; slowHost = false; joinStep = ''; };
  const colorOf = p => pencilColor(room ? (room.pencils[p] || 0) : 0, theme.night);
  const styleOf = p => (room ? seatStyles(room.pencils, room.players)[p] : null) || 'solid';
  /** Everyone's special pencil looks (patterns, sparkles) go on the board too, so friends see yours. */
  const setFx = () => {
    const l = seatLooks(room ? room.pencils : [], room ? room.players : [], theme.night, SEATS);
    board.ownerFx = l.ownerFx; board.ownerAccents = l.ownerAccents;
    board.night = theme.night;
  };
  const boardLabelOf = (sh, w, h, d) => `${Boards.label(sh, w, h)} ${diffLabel(d)}`;
  // Players away for a while drop off the list (they keep their seat, colour and fences if they come back).
  const AWAY_SHOWN_MS = 30000;
  const awaySince = new Map();
  let awayTimer = 0;
  const shownPlayers = r => {
    const now = performance.now();
    let next = Infinity;
    const out = r.players.filter(p => {
      if (!r.away[p]) { awaySince.delete(p); return true; }
      if (!awaySince.has(p)) awaySince.set(p, now);
      const left = awaySince.get(p) + AWAY_SHOWN_MS - now;
      if (left > 0) next = Math.min(next, left);
      return left > 0;
    });
    clearTimeout(awayTimer);
    if (next < Infinity) awayTimer = setTimeout(() => { if (!ctx.disposed) { updatePlayers(); fillLobby(); } }, next + 50);
    return out;
  };
  /** ★ marks whoever hosts right now (it moves when hosting moves). */
  const star = p => (room && p === (room.isHost ? room.me : room.hostSeat) ? '★ ' : '');
  const pct = p => Math.floor((progress.get(p) || 0) * 100);
  // Versus: friends who finished watch the ones still racing (race.js has the rules).
  const watch = createWatch({ puzzle: () => ctx.game && ctx.game.puzzle, colorOf: p => colorOf(p), label: p => `${nameOf(p)} ${pct(p)}%` });
  if (window.__fenceline) window.__fenceline.watch = watch;
  const hostSeat = r => (r.isHost ? r.me : r.hostSeat);
  const solvedHere = () => !!(ctx.game && ctx.game.isSolved());
  /** Co-op: the board here is the room's and not solved yet, so this phone is in the round before the loop closes (p1). */
  const noteOpen = () => { if (mpMode === Mode.COOP && coop && coop.known && ctx.game && !ctx.game.isSolved()) openSeen = true; };
  /** Versus: the racers of this board still here. */
  const racersHere = r => (racers.size ? r.here.filter(p => racers.has(p)) : r.here);
  // A racer can tap the players row to see how everyone is doing.
  playersText.addEventListener('click', e => {
    if (mpMode === Mode.VERSUS && room && finished.size && ctx.game && !results.open && !winPlaying) showResults();
    else if (room && playersText.classList.contains('many')) setNote(allNames(room), { label: 'Report or block', run: () => peopleCard(tie, room, shownPlayers(room), afterBlock) }); // the letters' names (audit 4, rm1)
    else if (room) { const pl = e.target.closest('.pl[data-seat]'); if (pl) seatCard(tie, room, +pl.dataset.seat, afterBlock); } // a name: Report and Block (room-block.js)
  });
  /** Someone here was just blocked: their name goes, everywhere on this screen. */
  const afterBlock = () => { updatePlayers(); fillLobby(); };
  /** Name [line] (seat [p] of room [r]) opens their card when tapped. */
  const tapName = (line, r, p) => {
    Object.assign(line, { tabIndex: 0 });
    line.setAttribute('role', 'button');
    line.classList.add('pltap');
    line.setAttribute('aria-label', `${seatName(tie, r, p, 'Player')}: report or block`);
    line.addEventListener('click', () => seatCard(tie, r, p, afterBlock));
  };
  /** "Hana, Bo, Cy, Dee, Eli and Fay are playing." with who is away. */
  const allNames = r => {
    const names = shownPlayers(r).map(p => (p === r.me ? 'you' : nameOf(p)) + (r.away[p] ? ' (away)' : ''));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
    return `${list[0].toUpperCase()}${list.slice(1)} are playing.`;
  };
  const dotLine = (p, label) => el('span', { class: 'pl' }, pencilSwatch(room ? (room.pencils[p] || 0) : 0, theme.night, styleOf(p)), label);

  /** Co-op is played on the host's paper (the host's own when we host); versus and solo use your own. */
  const applyPaper = () => { if (room && room.isHost) room.setBackground(store.background); setRoomPaper(room && mpMode === Mode.COOP ? room.background : ''); };

  const linkUi = {
    isBlocked: isBlockedKey, // hosting, this phone tells players it blocked no (room-block.js; net.js and nearby.js ask)
    onLobby(r) {
      r.watchMax = tune('watch_max'); // how many friends may watch (room-watch.js)
      applyPaper();
      if (!r.isHost && r.me >= 0) { if (lobbyStatus === 'Asking to join…') lobbyStatus = ''; stopWaiting(); }
      // In the new host's room now: a note that named someone else as the host (they never came) says who it is.
      if (!r.isHost && r.me >= 0 && link && link.hostConn && noteHost !== -1 && noteHost !== r.hostSeat && ctx.game && ctx.mode === 'mp') {
        const showing = noteHost === -2 || (hostNote && noteText.textContent.startsWith(hostNote));
        noteHost = r.hostSeat;
        if (showing && r.names[r.hostSeat]) moveNote(`${nameOf(r.hostSeat)} is hosting now.`);
      }
      tie.lobby(r, nearby ? '' : r.roomId);
      if (!r.isHost) backAgain(r); // (the host hears it in onJoined)
      fillLobby(); updatePlayers();
    },
    onMessage(r, msg) {
      if (heldStart && HELD_SKIP.has(msg.t)) return; // the room's next board: it waits until we take it
      switch (msg.t) {
        case 'START': if (!r.isHost) {
          let p;
          try { p = parsePuzzleText(msg.puzzle); } catch (e) { console.error(e); return; }
          // Rejoining the round we were already in: keep our board (and versus time).
          const same = ctx.game && ctx.mode === 'mp' && round === msg.round && ctx.game.puzzle.encode(true) === p.encode(true);
          // Back after the room moved on from a co-op board we helped with and never saw solved: hold the new round a
          // moment, for the host's LAST (the solved board), so we are paid for it first (p5). An older host sends none.
          // (Only a helper, who has something to be paid; a board left by New map has no LAST either.)
          if (!same && (heldStart || (mpMode === Mode.COOP && coop && openSeen && !pickingMap && ctx.game && ctx.mode === 'mp' && !solvedHere() && counts(ctx.game).helper && msg.round > round))) {
            if (!heldStart) heldTimer = setTimeout(goHeld, pause(2000));
            heldStart = { p, round: msg.round, mode: msg.mode, pic: msg.pic };
            break;
          }
          mpMode = msg.mode; applyPaper();
          round = msg.round;
          if (!same || !ctx.piece.now) takePiece(msg.pic, p);
          // The new host starting the round again after the last one left: we never left, so no "You're back in!" (audit 4, m3).
          startRound(p, same, performance.now() - hostNoteAt < 30000 ? '' : undefined);
        } break;
        case 'PING': {
          if (seatBlocked(tie, msg.player)) break; // blocked here: their pings stay off this board (room-block.js)
          if (!(pingIn[msg.player] ||= new PingLimiter(0.7)).allow(performance.now())) break;
          const p = pingFrom(msg.kind, msg.pack); // the same feeling in the set they brought (an old drawing's key reads as its feeling)
          board.showPing(msg.vertex, colorOf(msg.player), msg.x, msg.y, p.kind, styleOf(msg.player), p.pack); play('ping');
          setNote(`${nameOf(msg.player)} says: ${(p.pack ? pingWord(p.kind) : pingGlyph(p.kind)) || 'look here!'}`); break;
        }
        case 'PROG': if (msg.player !== r.me) { raceEnd.prog(msg.player, msg.fraction); progress.set(msg.player, msg.fraction); updatePlayers(); fillResults(); watch.relabel(); } break;
        case 'TAPS': scores.onMessage(msg); break;
        case 'FKEY': tie.message(msg); break;
        case 'LOOK': if (mpMode === Mode.VERSUS && msg.player !== r.me && !finished.has(msg.player)) { raceEnd.look(msg.player, msg.lines); watch.set(msg.player, msg.lines); } break;
        case 'DONE': {
          const first = !finished.size, fresh = msg.player !== r.me && !finished.has(msg.player);
          finished.set(msg.player, [msg.ms, msg.hints, msg.place]);
          if (msg.player === r.me && msg.place === 1) payWinner(); // the host says we were first
          progress.set(msg.player, 1);
          watch.done(msg.player);
          updatePlayers();
          if (solvedHere()) { if (!results.open && !winPlaying) showResults(); else fillResults(); } else if (sittingOut) {
            // Let in mid-race: the standings once everyone racing is done (u5).
            if (roundIsOver() && !results.open) showResults(); else fillResults();
          } else {
            // Still racing: nothing covers the board. A kind little "well played", and keep going.
            if (fresh && msg.place === 1) play('done');
            if (fresh && msg.place > 0) raceNote.set(msg.place === 1 ? `${nameOf(msg.player)} finished first! Keep going.` : `${nameOf(msg.player)} came ${ordinal(msg.place)}.`);
            if (first) sendLook(true); // friends who are done can watch us from now on
            fillResults();
          }
          checkSoon();
          break;
        }
        case 'SUM': // co-op host's check number: ask for the whole board only if ours differs (and we haven't just drawn)
          if (coop && performance.now() - lastLocalEdit >= 1500 && coop.differs(msg)) coop.askFull();
          noteOpen();
          break;
        case 'RESYNC': // host: a guest's board differs, the whole board to them only; guest: a host without the board asks for ours
          if (coop && isHost()) coop.sendTo(msg.peer); else if (coop) coop.giveBoard();
          break;
        case 'MARK': case 'STATE':
          // A whole board is always taken: our own newer moves go back on top of it and out again (coop-board.js redraw).
          // Where a friend last drew: a small mark in their pencil, so a big board shows where everyone is working.
          if (msg.t === 'MARK' && coop && !msg.hint && msg.player !== r.me) board.showFriend(msg.player, msg.edge, colorOf(msg.player), styleOf(msg.player), nameOf(msg.player));
          // A hint someone's friends voted for: our board is the asker's, so the same hint (and its reason) is found here
          // too, read before the mark goes on. If the boards differ just now, the plain note says whose it was.
          const seen = msg.t === 'MARK' && msg.hint && coop ? teamHint(msg.edge) : null;
          noteOpen(); // (before the move that may close the loop)
          const applied = !!coop && coop.apply(msg);
          if (msg.t === 'STATE' && coop && !r.isHost) { creditSeat(ctx.game, r.me); if (msg.ms != null) clock.take(msg.ms); } // back on a board we drew on: our fence counts again (n2); the room's clock (n5)
          noteOpen(); // (a whole board the same as ours says it is the room's too)
          if (applied) {
            // Everyone sees where it went, and why (audit 4, m2).
            if (msg.t === 'MARK' && msg.hint) {
              if (seen) board.showHint(seen.edge, seen.focusCell, seen.focusVertex, seen.shut); else board.showHint(msg.edge, -1, -1);
              play('hint');
              setNote(seen ? `${nameOf(msg.player)}'s hint: ${seen.reason}` : `${nameOf(msg.player)}'s hint, for everyone.`);
            }
            else if (msg.t === 'MARK' && performance.now() - friendSoundAt > 80) { friendSoundAt = performance.now(); play('friend'); } // one tick for a burst
            board.invalidate();
            // Many friends on a big board: the buttons, progress and solved check once a frame, not once a move
            // (liveux u8); a board that may be finished is checked at once.
            if (ctx.game && ctx.game.isSolved()) { refresh(); endSync(); } else refreshSoon();
          }
          break;
        case 'BYE': saidBye.set(msg.player, performance.now()); break; // they tapped Leave game: their LEFT says "left the game" (liveux u7)
        case 'VOTE': if (coop) votes.onMessage(msg); break; // co-op: vote on a Hint or Clear mistakes (vote-ui.js)
        // Any room: vote on a new map. A racer who finished is not asked (their card is over the board), only told if it passes.
        // The host counts it even then, without the card: only its own count opens the picker (x6).
        case 'VOTE2': if (ctx.game && ctx.mode === 'mp') { if (solvedHere() && !r.isHost) mapAsker = msg.player; else votes.onMessage(msg, { silent: solvedHere() }); } break;
        case 'VOTEEND': if (msg.player === mapAsker && !r.isHost) { mapAsker = -1; if (msg.pass) newMap(true); } votes.onMessage(msg); break;
        case 'BALLOT': votes.onMessage(msg); break;
        case 'CLEARED': // someone used Clear mistakes: a hint for the whole team
          if (coop && coop.apply(msg)) { setNote(`${nameOf(msg.player)} cleared mistakes.`); refresh(); }
          break;
        case 'REMATCH': {
          const roundOver = roundIsOver(), again = wantsRematch.has(msg.player); // again: said once more to a new host (n4), no quicker for it
          // Round over: the next one starts by itself in a few seconds, so the host still has time to change
          // the board. Someone still drawing: the host decides.
          wantsRematch.add(msg.player);
          if (roundOver) roomAds.roundBreak(false); // (a phone from before AD asked: the video comes here too)
          // The open results card says it itself (no note behind the card, w9); a racer still drawing reads it under the names, never on the board (w7).
          if (!results.open) (mpMode === Mode.VERSUS && !solvedHere() && !sittingOut ? raceNote.set : setNote)(`${nameOf(msg.player)} wants another round!`);
          // While the host picks the next board, Play again waits for it (p8).
          if (!roundOver) checkSoon(); else if (msg.player !== r.hostSeat && !(again && rematch.started) && !(r.isHost ? mapD : hostPicking >= 0)) askSoon();
          fillResults();
          break;
        }
        case 'AD': roomAds.onMessage(msg); break; // the room's videos (room-ads.js)
        case 'PICKING': // the host opened (or closed) the next-board picker
          hostPicking = msg.on ? msg.player : -1;
          if (msg.on) stopSoon();
          fillResults();
          break;
        case 'RACE': // versus host: someone came in mid-race (u5: they wait for the next board; p11: a racer's own clock)
          if (mpMode !== Mode.VERSUS || !ctx.game || ctx.mode !== 'mp') break;
          if (msg.out) { racers.delete(msg.player); if (msg.player === r.me) sitOut(); else { updatePlayers(); fillResults(); checkSoon(); } }
          else if (msg.player === r.me && !solvedHere() && !finished.has(r.me) && !sittingOut) resumeRace(msg.ms);
          break;
        case 'LAST': // co-op host: the board we helped with, solved after we dropped out (p5)
          if (heldStart && msg.round === round && coop && ctx.game && !solvedHere() && msg.board.length === ctx.game.grid.edgeCount * 3) {
            clearTimeout(heldTimer); heldTimer = 0;
            for (const t of msg.taps) scores.onMessage(t);
            ctx.game.loadBoardState(msg.board); creditSeat(ctx.game, r.me);
            board.invalidate(); refresh(); // the loop is closed here now: the win counts and its results card comes (game.js)
            if (!solvedHere()) goHeld();
          }
          break;
      }
    },
    onPlayerLeft(r, player) {
      // Phones drop out for a moment all the time (screen off, app switch). Only say so if they stay gone.
      // (And if this phone was the one asleep, the others are just finding it again.)
      clearTimeout(leftTimers.get(player));
      // Someone who said goodbye (Leave game) left on purpose: said at once, in other words than a lost line.
      const bye = saidBye.get(player);
      saidBye.delete(player);
      if (bye != null && performance.now() - bye < 30000 && room && room.away[player]) {
        if (ctx.game) { setNote(`${nameOf(player)} left the game.`); toldLeft.add(player); play('leave'); }
        progress.delete(player); board.dropFriend(player);
        updatePlayers(); fillResults(); checkSoon();
        return;
      }
      const later = () => leftTimers.set(player, setTimeout(() => {
        // This phone being cut off (Link.offline) says so itself: the others haven't left.
        if (document.visibilityState === 'hidden' || performance.now() - wokeAt < 10000 || (link && link.offline)) { later(); return; }
        leftTimers.delete(player);
        if (ctx.game && room && room.away[player]) { setNote(`${nameOf(player)} dropped out. They can join again.`); toldLeft.add(player); play('leave'); }
      }, 10000));
      later();
      progress.delete(player);
      board.dropFriend(player);
      updatePlayers(); fillResults(); checkSoon();
    },
    // Our own line to the room broke while the others carried on: our board is not the room's until we hear it again
    // (coop-board.js), so if hosting reaches us we ask the others for theirs first, and never wipe their fences.
    onOutOfStep(r) { if (coop && !r.isHost) coop.known = false; },
    // We hosted, and now join another host of this room (it split in two): every mark of ours goes with us, and we
    // never left, so no "You're back in!"; the note says who hosts once their room answers.
    onMerged() {
      if (mapD) mapD.close();
      if (coop) coop.carryAll();
      hostNoteAt = performance.now(); noteHost = -2;
    },
    // Our host handed the room to a newer one and we followed it without ever leaving: the note says who hosts.
    onNewHost() { hostNoteAt = performance.now(); noteHost = -2; },
    onHostLost() {
      const had = !!room && room.me >= 0;
      if (room) lastTerm = room.term; // Rejoin looks from here
      if (link) link.close();
      link = null; room = null; applyPaper();
      if (!ctx.game) { lobbyStatus = had ? 'Lost the connection.' : lobbyStatus || 'Lost the connection.'; fillLobby(); return; }
      updatePlayers();
      lostDialog();
    },
    onHostMoving(r, from, to, too) {
      hostPicking = -1;
      // A host that only stepped down (its app went off screen) has not left, and nor has one only our own line lost.
      const left = from === r.me ? '' : leftNote(r, from, too);
      // We hosted with the new map's picker open: it closes, and the note says who picks now (n6).
      const picked = !!mapD && pickingMap && !!ctx.game && ctx.mode === 'mp';
      if (mapD) mapD.close();
      const msg = `${left}${seatName(tie, r, to, 'A friend')} is ${picked ? `picking ${mapWord()}` : 'hosting now'}.`;
      if (left) toldLeft.add(from); // so their return says "… is back!" (audit 4, m3)
      noteHost = to;
      if (ctx.game && ctx.mode === 'mp') moveNote(msg); else { lobbyStatus = msg; fillLobby(); }
      updatePlayers();
    },
    onBecameHost(r, from, too) {
      hostPicking = -1;
      loadSetup(r.setup);
      const left = leftNote(r, from, too);
      const msg = `${left}You're hosting now.`;
      if (left) toldLeft.add(from);
      noteHost = -1;
      if (ctx.game && ctx.mode === 'mp') moveNote(msg); else lobbyStatus = msg;
      prepareNextPuzzle();
      if (rematch.started) tickSoon(); // carry on with the countdown the last host left
      if (pickingMap && ctx.game && ctx.mode === 'mp' && !mapD) nextBoardDialog(true); // the team voted for a new map and the last host never started it
      if (coop) scheduleSync();
      finishAgain();
      fillLobby(); fillResults(); updatePlayers();
    },
    onJoinRequest(r, peer, name, returning, id) { knocks.add(id, name, returning); play('join'); },
    onKnock(r, id, name, returning) { knocks.add(id, name, returning); play('join'); },
    onKnockEnd(r, id) { knocks.remove(id); },
    onAsking() { joinStep = 'asking'; fillLobby(); },
    onJoined(r, player, returning) {
      clearTimeout(leftTimers.get(player)); leftTimers.delete(player);
      if (!returning || toldLeft.delete(player)) { laterNote(`${nameOf(player)} ${returning ? 'is back' : 'joined'}!`); play('join'); }
      if (mpMode === Mode.COOP && coop) {
        coop.syncAll(); // catch them up on the shared board
        if (solvedHere()) scores.resend(); // and on the round's numbers, as they were paid (p4)
        // Back after we moved on from a board they helped with: the solved board and its numbers, to them only (p5).
        else if (returning && r.isHost && lastSolved && lastSolved.round < round) {
          const text = Msg.encode({ t: 'LAST', ...lastSolved });
          for (const [pp, s] of r.peerPlayer) if (s === player) r._send(pp, text);
        }
      }
      // Versus: tell them how far everyone has got (otherwise they see 0% until each friend's next move).
      else if (mpMode === Mode.VERSUS) {
        for (const [p, f] of progress) if (p !== player && !finished.has(p)) r.broadcast({ t: 'PROG', player: p, fraction: Math.round(f * 1000) / 1000 });
        scores.resend(); // the finishers' taps and % right, as co-op does (n7)
        if (r.isHost && ctx.game && ctx.mode === 'mp') {
          // A racer back (by link too) keeps the race's clock (p11); anyone else waits for the next board (u5).
          if (racers.has(player)) { if (!finished.has(player) && raceGoAt) r.broadcast({ t: 'RACE', player, ms: Math.round(performance.now() - raceGoAt) }); }
          else r.broadcast({ t: 'RACE', player, ms: 0, out: true });
          for (const p of r.here) if (p !== player && !racers.has(p)) r.broadcast({ t: 'RACE', player: p, ms: 0, out: true }); // (so they leave them out too)
        }
      }
      updatePlayers(); fillResults();
    },
    onDenied(r, removed, taken) {
      stopWaiting();
      // Turned down, taken out, or this same phone took the seat on a new line: leave the room (and don't knock again on our own).
      lobbyStatus = taken ? 'You joined from another tab.' : removed ? 'The host took you out of this room.' : 'The host said not now, or the game is full.';
      turnedAway = true;
      if (link) link.close();
      link = null; room = null; applyPaper();
      if (ctx.game && ctx.mode === 'mp' && !lobbyD) { setNote(lobbyStatus); updatePlayers(); }
      fillLobby();
    },
    // Watching (room-watch.js). Host: a friend started to watch; they get the board as it stands.
    onWatcher(r, peer) {
      if (!ctx.game || ctx.mode !== 'mp') return;
      if (mpMode === Mode.COOP) { if (coop) coop.sendTo(peer); return; }
      for (const [p, f] of progress) if (!finished.has(p)) r._send(peer, Msg.encode({ t: 'PROG', player: p, fraction: Math.round(f * 1000) / 1000 }));
      lastLook = ''; sendLook(true);
    },
    // Everyone: who is watching changed. Nothing is announced (Michael, 2026-12-04): the ⋯ menu says how many (game.js).
    onWatchers(r) {
      if (r.watching.length) { lastLook = ''; sendLook(true); } // versus: watchers see every racer's lines from the start
      updatePlayers();
    },
    onHostsChanged() { fillLobby(); },
    onUnlisted() { fillLobby(); }, // an Open room that found no place in the list (openrooms.js)
    onError(t) { report('room.error', t); lobbyStatus = t; fillLobby(); if (!lobbyD) setNote(t); },
    onStatus(t) {
      if (ctx.game && ctx.mode === 'mp') {
        if (t) { laterNote(t); statusNote = noteText.textContent; }
        else if (statusNote && noteText.textContent === statusNote) { setNote(''); statusNote = ''; }
      }
      else { lobbyStatus = t; fillLobby(); }
    },
  };

  const parsePuzzleText = t => roomParse(t);

  /** What the open-rooms list says about this room (asked fresh each time someone looks). */
  const openCard = () => ({
    code: room ? room.roomId : roomCode, coop: mpMode === Mode.COOP, board: ctx.piece.now ? 'Picture' : boardLabelOf(mpShape, mpW, mpH, mpDiff),
    host: room ? (room.names[room.me] || 'Host') : 'Host', players: room ? Math.max(1, room.here.length) : 1, playing: !!room && room.round > 0,
    term: room ? room.term : 0,
  });
  const randomOn = () => mpRand.tiling || mpRand.outline;
  const setupText = () => `${mpMode}|${mpShape.name}|${mpW}|${mpH}|${mpDiff}` + (randomOn() ? `|${randFlags(mpRand)}|${mpCells}` : '');
  /** A new host carries on with the first host's settings (for the next puzzle). */
  const loadSetup = setup => {
    const f = String(setup || '').split('|');
    if (f.length < 5) return;
    if (!ctx.game || ctx.mode !== 'mp') mpMode = f[0] === Mode.COOP ? Mode.COOP : Mode.VERSUS;
    mpShape = Shape.fromName(f[1]);
    mpW = parseInt(f[2], 10) || mpW;
    mpH = parseInt(f[3], 10) || mpH;
    if (['EASY', 'MEDIUM', 'HARD'].includes(f[4])) mpDiff = f[4];
    mpRand = readFlags(f[5]);
    mpCells = parseInt(f[6], 10) || cellsOf(mpShape, mpW, mpH);
  };

  const startMultiplayer = async () => {
    ctx.mode = 'mp';
    title.replaceChildren();
    loading.textContent = '';
    showLoading();
    openLink(opts.role === 'join' ? 'join' : 'host');
  };

  const openLink = async role => {
    link = nearby ? new NearbyLink() : new Link();
    link.ui = linkUi;
    // An Open room shows up in the open-rooms list; whoever takes over hosting keeps it listed (if they joined from that list).
    if (!nearby) link.listInfo = openCard; // listed only while the room itself is Open (net.js startListing), whoever hosts
    if (window.__fenceline) window.__fenceline.link = link;
    lobbyStatus = nearby ? 'Starting Nearby…' : role === 'host' ? 'Making a room…' : `Looking for room ${roomCode.toUpperCase()}…`;
    showLobby();
    freshLook(); rolledIn = true; // the Shop's dice (any-look.js) roll on the way in; the room's first board keeps that pencil and paper (roomLook)
    const myLink = link;
    const myName = defaultName();
    crashKeys({ room: nearby ? 'nearby' : 'online', role }); breadcrumb(`room ${role} ${nearby ? 'nearby' : 'online'}`);
    try {
      if (role === 'host') {
        prepareNextPuzzle();
        room = nearby
          ? await link.host(myName || 'Host', store.pencil, store.installId, { coop: mpMode === Mode.COOP, board: `${mpW}x${mpH} ${diffLabel(mpDiff)}` })
          : await link.host(myName || 'Host', store.pencil, store.installId, { open: !!opts.open, fkey: friends.key });
        if (ctx.disposed || link !== myLink) { myLink.close(); return; }
        room.setup = setupText(); applyPaper();
        if (!nearby) roomCode = room.roomId;
        lobbyStatus = nearby ? 'Visible to nearby phones.' : '';
        tie.lobby(room, nearby ? '' : roomCode); // invites the Friends page or card asked for go out now (the lobby says how they went)
        if (!nearby && opts.share) shareInvite(); // Together's Invite with a link: the link goes out at once
        stats.track('room_hosted', { via: nearby ? 'nearby' : 'online', mode: statMode(), open: !!opts.open });
      } else if (nearby) {
        room = await link.look(myName || '', store.pencil, store.installId);
        if (ctx.disposed || link !== myLink) { myLink.close(); return; }
        lobbyStatus = 'Searching nearby…';
        stats.track('room_joined', { via: 'nearby' });
      } else {
        joinStep = 'find'; lobbyStatus = ''; noRoom = ''; turnedAway = false;
        room = await link.join(roomCode, myName || '', store.pencil, store.installId, s => { if (link === myLink && joinStep !== 'asking') { joinStep = s; fillLobby(); } }, { pass: opts.pass || '', fkey: friends.key, wait: !!opts.byLink, term: lastTerm });
        if (ctx.disposed || link !== myLink) { myLink.close(); return; }
        if (room.me < 0) waitForHost();
        stats.track('room_joined', { via: 'online', from_list: !!opts.fromList });
      }
    } catch (e) {
      if (ctx.disposed || link !== myLink) return;
      report(`room.${role}`, e);
      stopWaiting();
      // A wrong code: the title says it ("No room ZZZZ") and the line under it what to do (audit 3).
      noRoom = (e && e.noRoom) || '';
      lobbyStatus = noRoom ? (opts.byLink ? 'The game may be over. Ask your friend for a new invite.' : 'Check the code with your friend.') : (e && e.message) || 'Something went wrong. Try again.';
      try { link.close(); } catch (_) { /* ignore */ }
      link = null; room = null;
    }
    fillLobby();
    updatePlayers();
  };

  /** Guest who lost the host: look for the game again. The host lets you back into your old seat. */
  const rejoin = () => { openLink('join'); };

  /** Host: start building the next puzzle now so Start (or Rematch) is quick, even on big boards. */
  const prepareNextPuzzle = () => {
    hostPuzzle = null;
    if (randomOn()) { // a different board from the one just played
      const b = rollBoard({ base: mpShape, ...mpRand, cells: mpCells, diff: mpDiff, prev: mpShape, bigSizes: sh => (mpMode === Mode.COOP && GROUP_SIZES[sh.name]) || [] });
      mpShape = b.shape; mpW = b.w; mpH = b.h;
      if (room && room.isHost) room.setup = setupText();
    }
    const want = setupText();
    factory.request(mpW, mpH, mpDiff, PuzzleCode.randomSeed(), mpShape).then(p => {
      if (ctx.disposed || want !== setupText()) return;
      hostPuzzle = p;
      if (startWhenReady) launchRound();
    }, err => { console.error(err); lobbyStatus = "Oops, that puzzle wouldn't draw."; fillLobby(); });
  };

  const showLobby = () => {
    if (lobbyD) { fillLobby(); return; }
    lobbyCol = el('div', { class: 'col' });
    lobbyD = dialog(lobbyCol, { cancelable: false });
    ctx.root.classList.add('inlobby'); // nothing to tap behind the card until the game starts (the card has Cancel)
    fillLobby();
  };

  /** Host, before Start: Co-op / Versus and the board picks. Friends in the room see the new board line at once (LOBBY). */
  const lobbyPicks = () => {
    if (!picks) picks = { shape: mpShape, size: `${mpW}x${mpH}`, diff: mpDiff, rand: { ...mpRand } }; // took over hosting
    const coopOn = mpMode === Mode.COOP;
    const changed = () => {
      const [w, h] = picks.size.split('x').map(Number);
      mpShape = picks.shape; mpW = w; mpH = h; mpDiff = picks.diff; mpRand = { ...picks.rand }; mpCells = cellsOf(mpShape, w, h);
      if (room && room.isHost) room.setup = setupText();
      prepareNextPuzzle(); // (the dice roll here)
      if (nearby && link && link.retitle) link.retitle(mpMode === Mode.COOP, `${mpW}x${mpH} ${diffLabel(mpDiff)}`);
      fillLobby();
    };
    // Versus has no big group sizes: boardPicks puts the size back in range before the board is made.
    const mode = m => () => { if (mpMode !== m) { mpMode = m; boardPicks(picks, m === Mode.COOP, () => {}); changed(); } };
    return [
      el('div', { class: 'choices gap8' },
        choice('Co-op', 'one shared loop', 'pen', coopOn, mode(Mode.COOP)),
        choice('Versus', 'first loop wins', 'arrow', !coopOn, mode(Mode.VERSUS))),
      // Folded into one line ("Square · 5×5 · Easy ▾") so Start stays in view on small phones; a tap opens them.
      ...foldedPicks(picks, coopOn, changed, fillLobby),
    ];
  };

  const shareInvite = () => shareRoom(room ? room.roomId : roomCode, t => { lobbyStatus = t; fillLobby(); });

  /**
   * Solo game to co-op room (⋯ Invite friends): host a room with this very puzzle, its fences, X marks and time,
   * and keep drawing. Friends join as into any game in progress (the host lets them in). Online only.
   * Resolves to the room code; throws with a message if no room could be made.
   */
  const hostFromSolo = async open => {
    const g = ctx.game;
    if (!g || g.isSolved() || link) return '';
    const p = g.puzzle;
    const myLink = link = new Link();
    link.ui = linkUi;
    link.listInfo = openCard; // (only an Open room is listed)
    if (window.__fenceline) window.__fenceline.link = link;
    let r;
    try { r = await link.host(defaultName() || 'Host', store.pencil, store.installId, { open: !!open, fkey: friends.key }); } catch (e) {
      if (link === myLink) { link = null; room = null; }
      try { myLink.close(); } catch (_) { /* ignore */ }
      throw e;
    }
    if (ctx.disposed || link !== myLink || ctx.game !== g || g.isSolved()) { myLink.close(); if (link === myLink) link = null; return ''; }
    room = r;
    mpMode = Mode.COOP; mpShape = p.shape; mpW = p.width; mpH = p.height; mpDiff = p.difficulty || 'EASY';
    // A picture goes on with its next piece; after it, the room plays home's picks.
    if (ctx.piece.now) { mpShape = store.lastShape; [mpW, mpH] = store.lastSize.split('x').map(Number); mpDiff = store.lastDifficulty; }
    // A free board played with the dice on keeps them for Play again.
    mpRand = ctx.mode === 'free' ? { tiling: store.randomTiling, outline: store.randomOutline } : { tiling: false, outline: false };
    mpCells = cellsOf(mpShape, mpW, mpH);
    room.setup = setupText(); applyPaper();
    roomCode = room.roomId;
    for (let e = 0; e < g.grid.edgeCount; e++) g.owner[e] = room.me; // everything drawn so far is the host's
    room.start(Mode.COOP, p, ctx.piece.roomText());
    stats.track('room_hosted', { via: 'online', mode: 'coop', open: !!open, from_solo: true });
    startRound(p, true, '');
    fromSolo = true;
    prepareNextPuzzle(); // for Play again
    return room.roomId;
  };

  /** Friends opens in the lobby card itself; its back arrow comes back to the lobby. */
  const showLobbyFriends = () => { lobbyFriends = friendsView(() => { closeLobbyFriends(); fillLobby(); }); fillLobby(); };
  const closeLobbyFriends = () => { if (lobbyFriends) lobbyFriends.stop(); lobbyFriends = null; lobbyInfo = null; };
  /** The (i) in the lobby: how points work, the room's mode first (play-cards.js), inside the card. */
  const showScoreInfo = () => {
    const setup = room && !room.isHost ? room.setup.split('|') : null;
    const coopOn = setup && setup.length >= 5 ? setup[0] === Mode.COOP : mpMode === Mode.COOP;
    lobbyInfo = scoreInfoView(coopOn, () => { lobbyInfo = null; fillLobby(); });
    fillLobby();
  };

  const fillLobby = () => {
    const col = lobbyCol;
    if (!col) return;
    if (lobbyFriends) { if (col.firstChild !== lobbyFriends.el) col.replaceChildren(lobbyFriends.el); return; }
    if (lobbyInfo) { if (col.firstChild !== lobbyInfo.el) col.replaceChildren(lobbyInfo.el); return; }
    const r = room;
    const kids = [];
    if (nearby && r && !r.isHost && r.me < 0) {
      // Same room: pick a game from the phones close by.
      kids.push(text('Looking for games…', { size: 24, bold: true }));
      const hosts = link && link.hosts ? [...link.hosts.values()] : [];
      if (!hosts.length) kids.push(text('Ask a friend to tap Host.', { size: 15, color: 'inkSoft' }));
      for (const h of hosts) kids.push(button(h.title, () => { lobbyStatus = 'Asking to join…'; fillLobby(); link.join(h.id); }, { size: 16, kind: 'outline' }));
    } else if (!r || (!r.isHost && r.me < 0)) {
      // Joining online goes in three short steps: finding the room, connecting, then "You're in!" (or asking the host first).
      // From an invite link it is one step: "Joining Hana’s room…" (the name rides in the link; without it, the room code).
      const linkHead = opts.hostName ? `Joining ${opts.hostName}’s room…` : `Joining room ${roomCode.toUpperCase()}…`;
      const joinHead = turnedAway && !r ? 'Not this time' : noRoom && !r ? `No room ${noRoom.toUpperCase()}` : joinStep === 'asking' ? 'Asking to join…'
        : opts.byLink ? linkHead : joinStep === 'connect' ? 'Connecting…' : 'Finding the room…';
      const head = opts.role === 'host' && !r ? (nearby ? 'Starting Nearby…' : 'Making a room…') : nearby ? 'Looking for games…' : joinHead;
      kids.push(text(head, { size: 24, bold: true }));
      if (lobbyStatus === head) lobbyStatus = ''; // don't say it twice
      if (roomCode && !nearby && !noRoom && !turnedAway && !(opts.byLink && joinStep !== 'asking')) kids.push(text(`Room ${roomCode.toUpperCase()}`, { size: 15, color: 'inkSoft' }));
      // Nobody answered yet (net.js keeps trying): usually the host is in another app, sending this very invite.
      if (joinStep === 'wait' && !noRoom && !r) kids.push(text(`No answer yet. ${opts.hostName ? `${opts.hostName}’s` : 'Your friend’s'} game may be off screen. Still trying…`, { size: 16 }));
      if (slowHost && r && !r.isHost && r.me < 0) {
        kids.push(text(r.askAll ? 'Nobody has answered yet.' : "The host hasn't answered yet.", { size: 16 })); // co-op: anyone playing may say yes
        kids.push(el('div', { class: 'row gap14' },
          button('Back', () => leaveGame(), { size: 16 }),
          button('Keep waiting', () => { waitForHost(); fillLobby(); }, { size: 16, kind: 'primary' })));
        col.replaceChildren(...kids);
        return;
      }
    } else {
      // Co-op can start with just the host (friends join later, with the host's OK). A race needs two.
      const alone = r.here.length < 2, ready = !alone || mpMode === Mode.COOP;
      kids.push(el('button', { type: 'button', class: 'cardinfo', 'aria-label': 'How points work', onclick: showScoreInfo }, icon('info', 22)));
      kids.push(text(r.isHost ? (!alone ? 'Ready when you are!' : 'Waiting for friends…') : "You're in!", { size: 24, bold: true }));
      let setup = r.isHost ? null : r.setup.split('|');
      // Friends see the host's board as one line that changes with the host's picks. The host sees the picks
      // themselves, and the line only when the dice rolled a board.
      const label = r.isHost ? (randomOn() ? `${mpMode === Mode.COOP ? 'Co-op' : 'Versus'} · ${boardLabelOf(mpShape, mpW, mpH, mpDiff)}` : '')
        : setup && setup.length >= 5 ? `${setup[0] === Mode.COOP ? 'Co-op' : 'Versus'} · ${boardLabelOf(Shape.fromName(setup[1]), setup[2], setup[3], setup[4])}` : '';
      if (r.isHost && !nearby) {
        // Open room / Private sit where the "Room code" label was, so Start stays on a small phone's screen (room-open.js);
        // the big code says what it is to a screen reader.
        kids.push(el('div', { class: 'roomcode' }, ...openPicks(r, setRoomOpen, fillLobby, { line: false }),
          el('div', { class: 'big', text: r.roomId.toUpperCase(), 'aria-label': `Room code ${r.roomId.toUpperCase()}` })));
        kids.push(el('div', { class: 'row gap14' }, button('Share invite', shareInvite, { size: 16 }), button('Friends', showLobbyFriends, { size: 16 })));
        if (link && link.unlisted && r.open) kids.push(text(UNLISTED, { size: 15, color: 'inkSoft' }));
      }
      if (label) kids.push(text(label, { size: 15, color: 'inkSoft' }));
      const here = shownPlayers(r);
      if (here.length > 5 && !lobbyAll) {
        // Past five, the list folds into one line ("You, Bo, Cy and 5 more"), so Start stays on a small screen (liveux u6);
        // a tap shows everyone again (with the host's ×).
        const first = [];
        for (const p of here.slice(0, 3)) { // as many of the first three as fit on the line
          const n = star(p) + (p === r.me ? 'You' : seatName(tie, r, p).slice(0, 10));
          if (first.length && [...first, n].join(', ').length > 13) break;
          first.push(n);
        }
        kids.push(el('button', { type: 'button', class: 'plfold', 'aria-expanded': 'false', onclick: () => { lobbyAll = true; fillLobby(); } },
          el('span', { class: 'plswatches', 'aria-hidden': 'true' }, ...here.map(p => pencilSwatch(r.pencils[p] || 0, theme.night, styleOf(p)))),
          el('span', { class: 'plfoldline' }, el('span', { class: 'plfoldnames', text: `${first.join(', ')} and ${here.length - first.length} more` }), el('span', { text: ' ▾' }))));
      } else kids.push(el('div', { class: 'plist' }, ...here.map(p => {
        const line = dotLine(p, star(p) + (p === r.me ? `${r.names[p]} (you)` : seatName(tie, r, p)) + (r.away[p] ? ' (away)' : ''));
        // A tap on someone else's name: Report and Block (room-block.js).
        if (p !== r.me) tapName(line, r, p);
        // The host can take someone out of the room (a stranger from Open rooms, say): a small × beside the name.
        if (r.isHost && p !== r.me) line.append(el('button', { type: 'button', class: 'plx', 'aria-label': `Take ${seatName(tie, r, p) || 'this player'} out`, onclick: e => { e.stopPropagation(); if (room && room.remove(p)) { board.dropFriend(p); play('leave'); } } }, '×'));
        return line;
      })));
      if (r.isHost) kids.push(el('hr', { class: 'divider' }), ...lobbyPicks()); // (who's here stays near the top)
      if (r.isHost) {
        const b = button('Start', () => { if (r.here.length >= 2 || mpMode === Mode.COOP) launchRound(); }, { size: 20, kind: 'primary' });
        b.classList.toggle('dim', !ready);
        kids.push(el('div', { class: 'gap8' }, b));
      } else kids.push(text('The host starts the game.', { size: 15, color: 'inkSoft' }));
    }
    if (lobbyStatus) kids.push(text(lobbyStatus, { size: 15, color: 'inkSoft' }));
    if (turnedAway && !room) { kids.push(button('Back', () => leaveGame(), { size: 16 })); col.replaceChildren(...kids); return; }
    if (!room && link == null) kids.push(button('Try again', () => openLink(opts.role === 'join' ? 'join' : 'host'), { size: 16, kind: 'outline' }));
    // A friend already in the room leaves it; still joining (or hosting), it's Cancel.
    kids.push(button(r && !r.isHost && r.me >= 0 ? 'Leave' : 'Cancel', () => leaveGame(), { size: 16 }));
    col.replaceChildren(...kids);
  };

  const roundIsOver = () => mpMode === Mode.COOP ? !!(ctx.game && ctx.game.isSolved()) : !!room && racersHere(room).every(p => finished.has(p));
  /** A guest asked for another round. Everyone sees the countdown; each further ask speeds it up. The host starts it. */
  const rematch = new RematchClock();
  const askSoon = () => { rematch.ask(performance.now()); tickSoon(); };
  const tickSoon = () => {
    clearTimeout(soonTimer); soonTimer = 0;
    if (ctx.disposed || !rematch.started) return;
    const ms = rematch.remaining(performance.now());
    if (ms <= 0) {
      if (isHost()) { launchRound(); return; }
      if (soonText) soonText.textContent = waitWords(); // (and if the host drops now, the next one starts it)
      return;
    }
    if (soonText) soonText.textContent = `Next game in ${Math.ceil(ms / 1000)}…`;
    if (mpMode === Mode.VERSUS && ctx.game && !solvedHere()) raceNote.set(`Next game in ${Math.ceil(ms / 1000)}…`);
    soonTimer = setTimeout(tickSoon, 200);
  };
  /** Versus: friends still racing get a last call once the finishers are ready; it shortens when the last one is done. */
  const checkSoon = () => {
    const r = room;
    if (!r || mpMode !== Mode.VERSUS || !ctx.game || ctx.mode !== 'mp') return;
    const now = performance.now();
    if (roundIsOver()) { if (rematch.started) { rematch.allDone(now); tickSoon(); } return; }
    if (!rematch.started && lastCallDue(racersHere(r), finished, wantsRematch, hostSeat(r))) { rematch.lastCall(now); tickSoon(); }
  };
  const stopSoon = () => { clearTimeout(soonTimer); soonTimer = 0; rematch.stop(); if (soonText) soonText.textContent = ''; raceNote.set(''); };

  /**
   * A new board of a room: every Shop die that is on rolls again, the pencil and the paper too (Michael, 2026-12-04:
   * "the random cosmetics don't change when playing again on multiplayer"). The new pencil is one no friend here holds
   * while there is such a one, and goes to the room like any pencil change (Room.setPencil); a co-op room plays on the
   * host's paper, so the host's roll is everyone's next paper. The first board keeps the pencil and paper rolled on the
   * way in (the lobby showed them). A board picked up again (keep) never comes here.
   */
  const roomLook = r => {
    if (rolledIn) { rolledIn = false; freshLook(['pencil', 'paper']); return; }
    const was = store.pencil;
    freshLook([], { pencil: r.here.filter(s => s !== r.me).map(s => r.pencils[s] || 0) });
    if (store.pencil !== was) r.setPencil(store.pencil);
    applyPaper();
  };

  /** Host: start a round with the prepared puzzle (or as soon as it's ready). */
  const launchRound = (want = null) => { // want: a piece picked on Change piece
    const r = room;
    stopSoon();
    if (!r || !r.isHost) return;
    roomAds.hold(); // the room's video between rounds starts on the phones with ads, and the board starts at once (ADS-21, audit 6 a3)
    if (leavePicture) ctx.piece.leave();
    const nextOf = ctx.piece.now ? ctx.piece.next(want) : null; // the room is on a picture: its next piece
    if (!nextOf) ctx.piece.leave();
    const p = nextOf || hostPuzzle;
    if (!p) {
      startWhenReady = true;
      lobbyStatus = 'Sketching the puzzle…'; fillLobby();
      setNote('Sketching the next puzzle…');
      return;
    }
    startWhenReady = false; leavePicture = false;
    r.start(mpMode, p, ctx.piece.roomText());
    startRound(p, false);
    if (!nextOf || !hostPuzzle) prepareNextPuzzle();
  };

  const startRound = (p, keep, keepNote = "You're back in!") => {
    const r = room;
    if (!r || ctx.disposed) return;
    if (r.isHost) round = r.round;
    if (lobbyD) { lobbyD.close(); lobbyD = null; lobbyCol = null; }
    closeLobbyFriends();
    ctx.root.classList.remove('inlobby');
    if (bdCard) bdCard.close();
    results.close(); raceNote.set('');
    endWinWait();
    if (!keep) { pickingMap = false; if (mapD) mapD.close(); votes.newBoard(); }
    if (!keep) roomAds.newRound();
    clearTimeout(heldTimer); heldTimer = 0; heldStart = null; hostPicking = -1;
    // The board just solved, kept for a helper who comes back after we moved on (p5).
    if (!keep && coop && coop.game === ctx.game && ctx.game && ctx.game.isSolved()) lastSolved = { round: boardRound, board: ctx.game.boardState(), taps: scores.all() };
    // Back in the same round with our board: we still know it is the room's (coop-board.js), even as a guest.
    const sameBoard = !!(keep && coop && coop.game === ctx.game), knewBoard = sameBoard && coop.known;
    const mine = sameBoard ? coop.mine : null; // my moves the room may not have yet go with it (coop-board.js)
    const carry = sameBoard ? coop.carry : null; // and, from a host that joined another host, every mark of its board
    if (coop) { coop.detach(); coop = null; }
    progress.clear(); finished.clear(); lastSentProgress = -1;
    // The same round picked up again (a new host, a blip) keeps who asked for another round and its countdown (n4).
    if (!keep) { wantsRematch.clear(); stopSoon(); scores.clear(); raceEnd.clear(); }
    // The same round picked up again keeps what it already paid and counted (p2); a new one starts from nothing.
    if (!keep) { pieceCard = null; mpEarned = 0; mpBonus = 0; mpRepeat = false; mpClean = 0; mpStamp = false; openSeen = false; sittingOut = false; raceGoAt = 0; racers = new Set(r.here); fromSolo = false; }
    boardRound = round;
    // Host: a racer is placed only with a solved board, on our clock, never before Go (x3; the rules are race-finish.js).
    r.judge = d => (mpMode !== Mode.VERSUS || !ctx.game || ctx.mode !== 'mp' ? d : raceEnd.judge(d, { game: ctx.game, racers, goAt: raceGoAt, counting: countingDown }));
    watch.clear(); clearTimeout(lookTimer); lookTimer = 0; lastLook = '';
    const g = keep ? ctx.game : new Game(p);
    g.localPlayer = Math.max(0, r.me);
    if (!keep) roomLook(r);
    if (mpMode === Mode.COOP) {
      coop = new CoopBoard(g, r, r.isHost || knewBoard, mine);
      if (carry) coop.carry = carry;
      coop.clock = clock.now;
      const send = g.onLocalChange;
      g.onLocalChange = (e, v, h) => { lastLocalEdit = performance.now(); if (send) send(e, v, h); endSync(); };
      board.ownerColors = Array.from({ length: SEATS }, (_, i) => colorOf(i)); board.ownerStyles = Array.from({ length: SEATS }, (_, i) => styleOf(i)); setFx();
      board.onPing = (v, x, y, kind, pack) => { if (r.here.length > 1) goals.note('ping', 1, kind || ''); // (a ping nobody is here to see counts for nothing)
        board.showPing(v, colorOf(r.me), x, y, kind, styleOf(r.me), pack); if (room) room.broadcast({ t: 'PING', player: room.me, vertex: v, x, y, ...(kind ? { kind } : {}), ...(kind && pack ? { pack } : {}) }); };
    } else {
      board.ownerColors = null; board.ownerStyles = null; board.ownerFx = null; board.ownerAccents = null;
      board.onPing = null;
      board.pingArmed = false;
    }
    ctx.mode = 'mp';
    stats.track('room_started', { mode: statMode(), players: stats.playersBucket(r.here.length), host: r.isHost, kept: !!keep });
    if (!keep) start(g); else { board.invalidate(); if (keepNote) laterNote(keepNote); }
    playersText.hidden = false;
    updatePlayers();
    clearTimeout(syncTimer);
    // Versus: everyone (and anyone joining late) gets a 3-2-1; your own time starts after it.
    if (mpMode === Mode.VERSUS) { if (!keep) countdown(3); else refresh(); }
    else if (r.isHost) { if (!keep && coop) coop.syncAll(); scheduleSync(); } // the whole (empty) board at once: from then on every friend knows they have the room's board
    if (mpMode === Mode.COOP && !nearby) watchQuiet();
    // The first co-op game says it once: the feelings are behind a hold.
    if (mpMode === Mode.COOP && !store.pingTipSeen) { store.pingTipSeen = true; laterNote('Hold Ping for feelings.'); }
    noteOpen();
    // Back on a co-op board we saw solved: its results card again (p3).
    if (keep && mpMode === Mode.COOP && solvedHere() && solvedRound === round) showResults();
    // Back with the host (a new one, or our own line again): we still want another round (n4), and a loop we closed
    // while nobody could hear it is said again (n1).
    if (keep && !r.isHost && wantsRematch.has(r.me)) r.broadcast({ t: 'REMATCH', player: r.me });
    if (keep) finishAgain();
  };

  /** Co-op host: the loop just closed, so the solved board and its final time go to everyone once. */
  const endSync = () => { if (coop && isHost() && solvedHere() && coop.lastFull !== ctx.game.boardState()) coop.syncAll(); };
  /**
   * Versus: our loop is closed and the room has not placed us (it had no host just then, or this phone was cut off):
   * the finish goes again, with our fence and our own time, and the host places it by that time (n1; race-finish.js).
   */
  const finishAgain = () => {
    const r = room, g = ctx.game;
    if (!r || r.me < 0 || mpMode !== Mode.VERSUS || ctx.mode !== 'mp' || !g || !g.isSolved() || solvedRound !== round || r.dones.some(d => d.player === r.me)) return;
    const taps = scores.msgOf(r.me);
    if (taps && !r.isHost) r.broadcast(taps); // our taps and % right went nowhere either (a host sends them as friends come back)
    const d = r.finish(g.elapsedMs, g.hintsUsed, packLines(g.marks), true);
    if (!d) return; // (a guest: the host answers with our place)
    finished.set(r.me, [d.ms, d.hints, d.place]); progress.set(r.me, 1);
    if (d.place === 1) payWinner();
    updatePlayers(); checkSoon();
  };

  /** Skipped while the next round's START is held (p5): that round's board and talk. */
  const HELD_SKIP = new Set(['MARK', 'STATE', 'SUM', 'RESYNC', 'CLEARED', 'VOTE', 'VOTE2', 'BALLOT', 'VOTEEND', 'TAPS', 'PING', 'PROG', 'DONE', 'LOOK', 'REMATCH']);
  /** Take the held round (no LAST came, the board it brought wasn't solved, or Play again on its results card). */
  const goHeld = () => {
    clearTimeout(heldTimer); heldTimer = 0;
    const h = heldStart;
    heldStart = null;
    if (!h || ctx.disposed || !room) return;
    mpMode = h.mode; applyPaper();
    round = h.round;
    takePiece(h.pic, h.p);
    startRound(h.p, false);
  };

  /** Versus: let in mid-race, so this phone waits for the next board (u5). */
  const sitOut = () => {
    if (sittingOut) return;
    sittingOut = true;
    clearTimeout(countTimer); countingDown = false;
    loading.hidden = true; loading.classList.remove('count');
    board.locked = true;
    setNote("You're in! You'll race the next board.");
    updatePlayers();
  };
  /** Versus: back in a race we were in (by link too): the race's own clock, not a new 3-2-1 (p11). */
  const resumeRace = ms => {
    const g = ctx.game;
    if (!g) return;
    if (countingDown) { clearTimeout(countTimer); countingDown = false; loading.hidden = true; loading.classList.remove('count'); board.locked = false; }
    g.elapsedMs = ms; ctx.resumedAt = performance.now(); raceGoAt = performance.now() - ms;
    if (resumeKept(room, g)) { board.invalidate(); sendProgress(g); } // back after closing the app: our own fence too (race-keep.js)
    refresh();
  };
  /**
   * Co-op host: every few seconds a short check number of the board; a guest whose board differs asks for
   * the whole board (room.js CoopBoard). The whole board goes to everyone once, when the round starts.
   */
  const scheduleSync = () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function tick() {
      if (!coop || !isHost() || ctx.disposed) return;
      if (!(ctx.game && ctx.game.isSolved())) coop.tick();
      syncTimer = setTimeout(tick, 3000);
    }, 3000);
  };

  /**
   * Co-op guest: the host says something every few seconds while the board is open (the check number). Hearing
   * nothing for HOST_QUIET_MS, its side has given up on our line while ours still looks fine: find it again (net.js).
   */
  const HOST_QUIET_MS = 10000;
  let quietTimer = 0;
  const watchQuiet = () => {
    clearInterval(quietTimer);
    quietTimer = setInterval(() => {
      if (ctx.disposed || !link) { clearInterval(quietTimer); quietTimer = 0; return; }
      if (link.redialIfQuiet && coop && room && !room.isHost && room.me >= 0 && ctx.mode === 'mp' && ctx.game && !ctx.game.isSolved()) link.redialIfQuiet(HOST_QUIET_MS);
    }, 2000);
  };

  const countdown = n => {
    countingDown = true;
    board.locked = true;
    loading.hidden = false;
    loading.classList.add('count');
    loading.textContent = n > 0 ? String(n) : 'Go!';
    play(n > 0 ? 'tick' : 'go');
    clearTimeout(countTimer);
    if (n > 0) { countTimer = setTimeout(() => countdown(n - 1), pause(900)); return; }
    countTimer = setTimeout(() => {
      loading.hidden = true;
      loading.classList.remove('count');
      countingDown = false;
      board.locked = false;
      ctx.resumedAt = performance.now();
      raceGoAt = performance.now();
      if (ctx.game) ctx.game.elapsedMs = 0;
    }, pause(500));
  };

  const sendProgress = g => {
    const r = room;
    if (!r || mpMode !== Mode.VERSUS || r.me < 0 || sittingOut) return;
    keepRace(r, g); // kept on this phone for coming back after the app is closed (race-keep.js)
    const p = g.progress();
    sendLook(false);
    if (Math.abs(p - lastSentProgress) < 0.01 && !(p >= 1 && lastSentProgress < 1)) return; // (the last step always goes: 100%, n3)
    progress.set(r.me, p);
    updatePlayers();
    // At most a few updates a second; the last one always goes out.
    const now = performance.now();
    const send = () => { progTimer = 0; lastProgAt = performance.now(); lastSentProgress = p; if (room) room.broadcast({ t: 'PROG', player: room.me, fraction: Math.round(p * 1000) / 1000 }); };
    clearTimeout(progTimer);
    if (now - lastProgAt > 300 || p >= 1) send(); else progTimer = setTimeout(() => sendProgress(ctx.game), 300 - (now - lastProgAt));
  };

  /** Versus, once someone has finished: our fence so far (about once a second), for them to watch. */
  const sendLook = now => {
    const r = room, g = ctx.game;
    if (!r || mpMode !== Mode.VERSUS || r.me < 0 || !g || !(finished.size || r.watching.length) || finished.has(r.me)) return;
    const lines = packLines(g.marks);
    if (lines === lastLook) return;
    const go = () => { lookTimer = 0; lastLookAt = performance.now(); if (room && ctx.game === g) { lastLook = packLines(g.marks); room.broadcast({ t: 'LOOK', player: room.me, lines: lastLook }); } };
    if (now || performance.now() - lastLookAt > 1000) { clearTimeout(lookTimer); go(); } else if (!lookTimer) lookTimer = setTimeout(go, 1000 - (performance.now() - lastLookAt));
  };

  let soonFrame = 0, soonFallback = 0, friendSoundAt = -1e9;
  /** refresh() on the next frame (or in a moment if no frame comes, a phone off screen), once however many moves came. */
  const refreshSoon = () => {
    if (soonFrame) return;
    const run = () => { cancelAnimationFrame(soonFrame); clearTimeout(soonFallback); soonFrame = 0; soonFallback = 0; if (!ctx.disposed) refresh(); };
    soonFrame = requestAnimationFrame(run);
    soonFallback = setTimeout(run, 100);
  };

  const updatePlayers = () => {
    const r = room;
    if (ctx.mode !== 'mp') return;
    if (!r) { playersText.replaceChildren('Playing solo'); return; }
    if (mpMode === Mode.COOP) { // late joiners too
      Object.assign(board, seatLooks(r.pencils, r.players, theme.night, SEATS)); board.night = theme.night;
    }
    const shown = shownPlayers(r);
    // Past four players, each is their pencil and first letter (You stays You), so the row stays one line and the
    // board doesn't move; a tap on the row says every name (audit 4, rm1). Away players are faded then.
    const many = shown.length > 4;
    playersText.replaceChildren(...shown.map(p => {
      const name = nameOf(p), short = many && p !== r.me ? [...name.trim()][0] || '?' : name.slice(0, 12);
      const label = star(p) + short + (r.away[p] && !many ? ' (away)' : '');
      const f = finished.get(p);
      const racing = mpMode === Mode.VERSUS && (f || racers.has(p) || !racers.size); // someone let in mid-race waits: no %
      const line = dotLine(p, racing ? `${label} ${f && f[2] > 0 ? ordinal(f[2]) : `${pct(p)}%`}` : label);
      if (many) { line.setAttribute('aria-label', name + (r.away[p] ? ', away' : '')); line.classList.toggle('away', !!r.away[p]); }
      if (p === r.me) line.dataset.me = '1'; else line.dataset.seat = String(p);
      return line;
    }));
    playersText.classList.toggle('many', many);
    playersText.classList.toggle('tap', many || (mpMode === Mode.VERSUS && finished.size > 0));
    fitPlayers();
  };
  const fitPlayers = () => fitRow(playersText); // those who don't fit end the row as a small "+3" (players-row.js)
  window.addEventListener('resize', fitPlayers);

  let mpEarned = 0, mpBonus = 0, mpTl = null, mpRepeat = false, mpClean = 0, mpStamp = false, mpWhy = SOLVED_WORDS; // mpWhy: why nothing was paid
  /** The win playing before the results card (mpSolved): its round, and how to call its wait off. */
  let winRound = 0, winPlaying = false, stopWin = null;
  const endWinWait = () => { winRound++; winPlaying = false; if (stopWin) stopWin(); stopWin = null; ctx.piece.endFinale(); };
  const mpProgress = createWinProgress({ buzz: ms => board.buzz(ms) }); // what the round moved: event points, pass, mark, achievement, tasks (win-progress.js)
  const mpDouble = createWinDouble(() => fillResults(), ev => mpProgress.earned(ev)); // the 2x video on the results card (win-double.js)
  let mpGoals = null; // what this win did for goals (finish.js): its mark, finished tasks and achievements, for the results card's rows, given to them once
  let pieceCard = null; // a piece of a picture was solved: { drop (the little picture), done, bonus }
  let bdCard = null; // the points in detail, open over the results card (score-breakdown-ui.js)
  /** The (i) card's blocks, you first: every player's points in parts (score-breakdown.js). */
  const breakdownBlocks = () => {
    const g = ctx.game, r = room;
    if (!g || !r) return [];
    const coop = mpMode === Mode.COOP, k = knobs(), b0 = boardOf(g.puzzle), diff = g.puzzle.difficulty || 'EASY';
    const half = hints => (hints ? 0 : winPoints({ ...b0, difficulty: diff, hints: 0, daily: false }) - basePoints({ ...b0, difficulty: diff }));
    const mine = p => (p === r.me && !mpRepeat ? { video: mpDouble.got, events: mpProgress.events } : null);
    const order = r.players.filter(p => coop || racers.has(p) || finished.has(p)).sort((a, b) => (b === r.me) - (a === r.me));
    return order.map(p => {
      const head = dotLine(p, nameOf(p)), me = p === r.me;
      if (coop) {
        const d = me && mpRepeat ? null : scores.detailOf(p, boardWorth(g), half(g.hintsUsed));
        return { player: p, head, coop, me, d, extra: mine(p), wait: me && mpRepeat ? mpWhy : r.away[p] ? 'left' : '' };
      }
      const f = finished.get(p), t = scores.countsOf(p);
      if (!f) return { player: p, head, coop, me, d: null, wait: r.away[p] ? 'left' : `still drawing (${Math.floor((progress.get(p) || 0) * 100)}%)` };
      // Your own block shows what this phone was paid; a friend's is worked out from their time, hints and taps by the same rules.
      // (a friend's phone says what it paid for the board: 0 on a board it paid before, p9; older phones don't say)
      const board0 = me ? (mpRepeat ? 0 : mpEarned - mpBonus) : t && t.pts != null ? t.pts : winPoints({ ...b0, difficulty: diff, hints: f[1], daily: false });
      const d = versusDetail({ place: f[2], ms: f[0], hints: f[1], taps: t ? t.taps : 0, pct: t ? t.pct : null, noClean: !!(t && t.noClean), board: board0, noHints: half(f[1]),
        first: me ? mpBonus : f[2] === 1 ? winnerBonus(board0) : 0, cleanPts: me ? mpClean : t ? cleanBonus(board0, scores.cleanOf(p), k.part) : 0, k });
      return { player: p, head, coop, me, d, extra: mine(p) };
    });
  };
  const showBreakdown = () => { if (bdCard) bdCard.close(); bdCard = breakdownCard(breakdownBlocks, () => { bdCard = null; }); };
  /** Versus: finishing first pays half again on top (once a round; nothing on a board paid before). */
  const payWinner = () => {
    // Once a round, and only for a loop closed on this phone this round (not a result sent again after a blip, p2).
    if (mpMode !== Mode.VERSUS || mpBonus || mpRepeat || wonRound === round || solvedRound !== round) return;
    wonRound = round;
    mpBonus = winnerBonus(mpEarned);
    playStats.raceWon(); // Play Games' Game Stats and Events
    // goals.js: versus wins. An achievement the win finishes is paid now, with the others, while the results card has not shown them yet.
    const before = mpGoals ? safely(() => goals.snapshot(), null) : null;
    if (ctx.game && tookPart().length) goals.note('raceWin', tookPart().length + 1, ctx.game.puzzle.difficulty || 'EASY'); // (a race everyone else left before drawing is no win)
    if (mpGoals && before) mpGoals.paid = [...mpGoals.paid, ...payAch(before).paid].sort((a, b) => a.reward - b.reward);
    if (!mpBonus) return;
    mpProgress.earned(payMore(mpBonus)); // (finish.js: the points, and the same into the running events)
    mpEarned += mpBonus;
    fillResults();
  };
  /**
   * This phone finished (called by finish.js, which has counted the win). earned = the board's points (0 if paid
   * before). extra: versus { clean } (the clean bonus, already paid); co-op { pay(points) }, called once everyone's
   * credit is in (coop-score.js); both { mark, tasks, achPaid, achNear }: what the win did for goals.
   */
  const mpSolved = (g, showMs = 1300, earned = 0, tl = null, repeat = false, extra = {}) => {
    // late: a co-op board that was solved before this phone had it (p1): nothing paid or counted, no numbers sent.
    mpEarned = mpMode === Mode.COOP ? 0 : earned; mpRepeat = repeat || !!extra.late; mpWhy = extra.capMs ? capWords(extra.capMs) : SOLVED_WORDS; mpClean = extra.clean || 0; mpStamp = !!extra.stamp;
    solvedRound = round;
    mpDouble.reset(); mpProgress.reset();
    pieceCard = mpMode === Mode.COOP && ctx.piece.now ? { drop: ctx.piece.drop(innerHeight < 760 ? 132 : 210, repeat || !!extra.picDone || !!extra.late), done: !!extra.picDone, bonus: extra.picBonus || 0 } : null;
    if (extra.picBonus) mpProgress.earned(payMore(extra.picBonus));
    if (bdCard) bdCard.close();
    mpTl = tl;
    mpGoals = { mark: extra.mark || null, tasks: extra.tasks || [], paid: extra.achPaid || [], near: extra.achNear || null };
    mpProgress.earned(extra.events);
    // The results card covers the board, so it waits for the whole win (or a tap on the board); a DONE from the
    // host meanwhile only updates the numbers (Michael, 2026-12-09).
    const myWin = ++winRound;
    winPlaying = true;
    const after = run => {
      const go = () => { if (ctx.disposed || myWin !== winRound) return; stopWin = null; const card = () => { if (ctx.disposed || myWin !== winRound) return; winPlaying = false; run(); }; if (pieceCard && pieceCard.done) ctx.piece.finale(card); else card(); }; // (the last piece: the picture's big end first)
      if (extra.wait) stopWin = extra.wait(go); else setTimeout(go, pause(showMs));
    };
    const r = room;
    // Our taps, credit and % right, for everyone's results card (versus: with what we were paid, p9); a round the
    // room already left (p5) keeps them here.
    if (!extra.late) scores.send(g, mpMode === Mode.VERSUS ? { pts: earned } : { quiet: !!heldStart });
    tie.solved(r, tookPart(g));
    if (mpMode === Mode.COOP && extra.pay && !extra.late) scores.payWhenReady(boardWorth(g), repeat || !earned, n => { mpProgress.earned(extra.pay(n)); mpEarned = n; });
    if (mpMode === Mode.VERSUS) {
      if (r && r.me >= 0) {
        const d = r.finish(g.elapsedMs, g.hintsUsed, packLines(g.marks)); // our fence goes with it: the host checks it (x3)
        stats.track('room_finished', { mode: 'versus', players: stats.playersBucket(r.here.length), place: d ? d.place : 0 });
        const prev = finished.get(r.me);
        finished.set(r.me, [g.elapsedMs, g.hintsUsed, d ? d.place : (prev ? prev[2] : 0)]);
        progress.set(r.me, 1);
        if (d && d.place === 1) payWinner(); // we're the host, so we know at once
      }
      updatePlayers(); checkSoon();
      after(() => { if (!results.open) showResults(); else fillResults(); });
    } else {
      if (r) stats.track('room_finished', { mode: 'coop', players: stats.playersBucket(r.here.length) });
      after(showResults);
    }
  };

  const showResults = () => {
    if (ctx.disposed) return;
    results.show(); // (results-card.js: over the board on a phone, where a tap beside it peeks at the board; low on a tablet)
    raceNote.set('');
    fillResults();
    const me = room ? room.me : -1, card = results.card;
    // The Clean stamp (clean.js), on the results card's corner, clear of the names.
    if (ctx.game && ctx.game.isSolved() && (mpClean || mpStamp || (mpMode === Mode.COOP && scores.cleanOf(me) && !mpRepeat))) stampClean(null, card);
    // The big show (achievements, the pass, marks) sits on this card under its points line, over the rows, never over
    // the title or the points (Michael, 2026-12-09; audit 5 w11).
    winShow.over(() => (card && card.isConnected ? winShow.showSpot(card, () => card.querySelector('.respts') || card.querySelector('.reshead')) : null));
    // What the win moved, as on the solo win card (win-progress.js): the achievements it finished were paid when the
    // loop closed (finish.js), and their show plays above the card (win-ach.js) once the row's bar has filled.
    if (mpGoals) {
      mpProgress.goals(mpGoals);
      mpGoals = null;
      fillResults();
      mpProgress.shown();
    }
  };

  /** "Waiting for Hana…": who starts the next board (never "the host": a name; audit 5 w9). */
  const waitWords = () => `Waiting for ${room ? nameOf(hostPicking >= 0 ? hostPicking : hostSeat(room)) : 'your friend'}…`;
  const fillResults = () => {
    const g = ctx.game;
    if (!results.open || !g) return;
    const r = room, players = r ? r.players : [], me = r ? r.me : -1, done = g.isSolved(), coopCard = mpMode === Mode.COOP;
    const kids = [], ev = done ? mpProgress.parts().events : null, tl = done ? mpTl : null;
    if (coopCard) {
      kids.push(results.title('Solved together!', theme.accent, tl));
      kids.push(text(`${formatTime(g.elapsedMs)} · ${g.hintsUsed === 0 ? 'no hints' : `${g.hintsUsed} hint${g.hintsUsed === 1 ? '' : 's'}`}`, { size: 16, color: 'inkSoft', cls: 'center' }));
      if (pieceCard) kids.push(...(shortScreen() || !pieceCard.drop ? [] : [pieceCard.drop]), ...(pieceCard.done ? [ctx.piece.doneLine(pieceCard.bonus)] : []));
      if (heldStart) kids.push(quiet('Your friends are on the next board.')); // (p5)
      const mine = !mpRepeat && scores.paid != null ? scores.partsOf(me, boardWorth(g)) : null;
      if (mpRepeat) kids.push(quiet(mpWhy));
      else if (scores.paid == null) kids.push(quiet('Adding up points…'));
      else if (mpEarned > 0) kids.push(results.points(mpEarned, [mine && mine.clean ? `clean +${mine.clean}` : ''], ev)); // your points, as on the solo card (w5)
      kids.push(scores.list(players, boardWorth(g), nameOf, dotLine)); // each friend's points, right / wrong taps, points in parts
      if (scores.has(me) && !mpRepeat) kids.push(breakdownButton(showBreakdown)); // (i): the points in detail
    } else {
      const vs = versusCard({ r, racers, finished, progress, nameOf, colorOf, dotLine, watch, tapsOf: p => (finished.has(p) ? scores.line(p, false) : ''), solved: done, earned: mpEarned + mpClean, bonus: mpBonus, clean: mpClean, repeat: mpRepeat, why: mpWhy,
        title: (words, color) => results.title(words, color, tl), points: (n, parts) => results.points(n, parts, ev) });
      kids.push(...vs);
      // Your place, stamped on the card's corner once your loop is closed (place-stamp.js).
      const mine = r && me >= 0 ? finished.get(me) : null;
      if (done && mine && mine[2] > 0) stampPlace(mine[2], results.card, ms => board.buzz(ms));
      if (done && mine && scores.has(me)) kids.push(breakdownButton(showBreakdown)); // (i): the points in detail
      if (!done && !sittingOut) kids.push(button('Keep drawing', () => results.close(), { size: 17 }));
    }
    // A video for 2x this round's points, once they are known (co-op: when everyone's counts are in).
    const dbl = done && !mpRepeat ? mpDouble.row(coopCard ? mpEarned : mpEarned + mpClean) : null;
    if (dbl) kids.push(dbl);
    if (done) kids.push(...mpProgress.rows(!kids.some(k => k.classList.contains('respts')))); // the pass, this board's mark, an achievement, finished tasks (the event points too when no points line has them)
    // The foot (w3, w9): what the button waits for, the button, then the quiet links.
    const above = [], links = [], asked = !!r && wantsRematch.has(me) && !r.isHost;
    if (r && !r.isHost && hostPicking >= 0) above.push(quiet(`${nameOf(hostPicking)} is picking the next board.`)); // (p8)
    const asks = r ? [...wantsRematch].filter(p => p !== me).map(nameOf) : [];
    if (asks.length && !asked) above.push(quiet(`${asks.join(', ')} ${asks.length === 1 ? 'wants' : 'want'} another round!`));
    soonText = text(soonTimer ? `Next game in ${Math.ceil(rematch.remaining(performance.now()) / 1000)}…` : rematch.started ? waitWords() : '', { size: 17, bold: true, color: 'accent', cls: 'center' });
    if (rematch.started) above.push(soonText);
    let main = null;
    const last = coopCard && done && (r && r.isHost ? ctx.piece.finished : ctx.piece.roomDone) && !heldStart; // the last piece: the photo, over this card
    if (r && last) main = button('See the picture', () => ctx.piece.show(), { size: 20, kind: 'primary' });
    else if (r && asked && !heldStart) main = button(waitWords(), () => {}, { size: 18, kind: 'outline', cls: 'waiting' }); // asked: the button says who it waits for (w9)
    else if (r) {
      main = button(coopCard ? (ctx.piece.now ? 'Next piece' : 'Play again') : r.isHost && !roundIsOver() && rematch.started ? 'Start now' : 'Rematch', () => {
        // The room's video between rounds, when it is due, plays on this phone and starts on the others (ADS-21;
        // room-ads.js), and the ask goes out at once: nobody waits for a video (audit 6 a3).
        roomAds.roundBreak(roundIsOver());
        if (ctx.disposed || room !== r || !results.open) return;
        if (heldStart) { goHeld(); return; } // the room is already on the next board (p5)
        // Friends still racing: the host's first ask gives them a last call; asking again starts right away.
        if (r.isHost && (roundIsOver() || rematch.started)) launchRound();
        else if (r.isHost) { r.broadcast({ t: 'REMATCH', player: me }); wantsRematch.add(me); checkSoon(); fillResults(); }
        else {
          r.broadcast({ t: 'REMATCH', player: me }); wantsRematch.add(me);
          if (roundIsOver() && hostPicking < 0) askSoon(); else if (!roundIsOver()) checkSoon(); // (the host picking: it waits for them, p8)
          fillResults();
        }
      }, { size: 20, kind: 'primary' });
    }
    if (r && r.isHost) links.push(quietLink(!ctx.piece.now ? 'Change board' : ctx.piece.finished ? 'Next picture' : 'Change piece', () => { stopSoon(); nextBoardDialog(); }));
    links.push(quietLink('Leave', () => leaveGame()));
    results.fill(kids, main, links, above);
    if (bdCard) bdCard.refresh();
  };

  /** Host, on a picture: the next board is another piece of it, picked on the picture ("Other board": the ordinary picks). */
  const pieceChooser = must => ctx.piece.choose({
    must, leave: () => leaveGame(), other: () => nextBoardDialog(must, true),
    go: want => { if (bdCard) bdCard.close(); results.close(); leavePicture = false; launchRound(want); },
  });

  /** Host, after a round: pick the next board (on a picture: a piece; else shape, size and difficulty), then start it. */
  const nextBoardDialog = (must = false, ordinary = false) => { const d = mapD = !ordinary && ctx.piece.now ? pieceChooser(must) : nextBoardCard({ shape: mpShape, w: mpW, h: mpH, diff: mpDiff, coop: mpMode === Mode.COOP, rand: mpRand }, (shape, w, h, diff, rand) => {
    const changed = shape !== mpShape || w !== mpW || h !== mpH || diff !== mpDiff || randFlags(rand) !== randFlags(mpRand);
    if (changed) { mpRand = rand; mpCells = cellsOf(shape, w, h); }
    mpShape = shape; mpW = w; mpH = h; mpDiff = diff;
    if (changed) {
      if (room) room.setup = setupText();
      prepareNextPuzzle();
    }
    if (bdCard) bdCard.close();
    results.close();
    leavePicture = true;
    launchRound();
  }, { must, onLeave: () => leaveGame(), onBack: ordinary && must ? () => nextBoardDialog(must) : null }); const was = d.close; d.close = () => { if (mapD === d) { mapD = null; if (room && room.isHost) room.broadcast({ t: 'PICKING', player: room.me, on: false }); } was(); };
  if (room && room.isHost) room.broadcast({ t: 'PICKING', player: room.me, on: true }); }; // guests' Play again waits, and their card says so (p8)

  /** The room is lost for good. Keep drawing: the board becomes an ordinary solo board, saved for Continue and paid by the solo rules (audit 5 d5). */
  const lostDialog = () => lostCard({ rejoin, keep: () => {
    if (coop) { coop.detach(); coop = null; }
    Object.assign(board, { ownerColors: null, ownerStyles: null, ownerFx: null, ownerAccents: null, onPing: null, pingArmed: false });
    playersText.hidden = true;
    ctx.goSolo();
    setNote('Playing solo.');
  } });

  return {
    get room() { return room; },
    get coop() { return coop; },
    get mpMode() { return mpMode; },
    get countingDown() { return countingDown; },
    /** The win is still playing before the results card (tests check the card waits for it). */
    get winPlaying() { return winPlaying; },
    get winTapOpen() { return !!(stopWin && stopWin.open && stopWin.open()); }, // would a tap on the board bring the results now? (tests)
    /** A Next game countdown is running (tests check that Change board stopped it). */
    get soonRunning() { return rematch.started || !!soonTimer; },
    /** Versus host: an older app's finish from [seat] would be taken now, once it says 99% or more (race-finish.js; tests wait for it). */
    oldFinishReady: seat => raceEnd.oldReady(seat, { game: ctx.game, goAt: raceGoAt, counting: countingDown }),
    /** ⋯ Pass host: the seats this host can hand hosting to now (online rooms; a Nearby room moves hosting its own way). */
    passTargets: () => (link && !nearby && ctx.mode === 'mp' && ctx.game ? canPass(link) : []),
    passHost: seat => (link && !nearby ? passHost(link, seat) : false),
    /** ⋯ Open room / Private (room-open.js): online rooms only. */
    openRow: redraw => (link && !nearby && room && ctx.mode === 'mp' ? openPicks(room, setRoomOpen, redraw) : []),
    ask: votes.ask, askNewMap, canNewMap, teamHint: () => roomAds.teamHint(!room || room.here.length <= 1),
    /** Co-op: this phone had the board before its loop closed, so its solve counts (p1). Versus: always. */
    inRound: () => mpMode !== Mode.COOP || openSeen,
    others: tookPart,
    get fromSolo() { return fromSolo; },
    nearby, shared, colorOf, sendProgress,
    /** A seat's pencil line and name, as on the names row (pass-host.js). */
    seatTag: p => dotLine(p, nameOf(p)), mpSolved, startMultiplayer, hostFromSolo,
    /** The game screen is closing. */
    dispose() {
      document.removeEventListener('visibilitychange', onWake);
      window.removeEventListener('resize', fitPlayers);
      for (const t of leftTimers.values()) clearTimeout(t);
      clearTimeout(awayTimer);
      votes.dispose(); roomAds.dispose(); knocks.clear(); stopWaiting(); mapD = null;
      clearTimeout(syncTimer); clearTimeout(countTimer); clearTimeout(progTimer); clearTimeout(soonTimer); clearInterval(quietTimer); clearTimeout(heldTimer);
      scores.clear(); tie.dispose(); closeLobbyFriends(); if (bdCard) bdCard.close();
      if (coop) coop.detach();
      if (link) link.close();
      link = null; room = null; applyPaper();
    },
  };
}
