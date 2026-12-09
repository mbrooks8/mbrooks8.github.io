// Play together, inside the game screen: lobby, countdown, versus results, co-op board sync,
// joining a game in progress, and moving the host when the host leaves.
// showGame (app.js) calls createPlay(ctx); ctx is the game screen's shared state (see showGame).
// The room logic itself (seats, protocol) is room.js; transports are net.js (online) and nearby.js (Android).
import { Shape, Game, PuzzleCode, Boards } from './core.js';
import { RematchClock } from './rematch.js';
import { PingLimiter, pingFrom, pingGlyph, pingWord } from './pings.js';
import { store, formatTime } from './store.js';
import { earn as earnEvents } from './events.js';
import { winnerBonus, winPoints, basePoints, cleanBonus, boardOf } from './points.js';
import * as goals from './goals.js';
import { theme, el, text, button, dialog, setRoomPaper, freshLook } from './ui.js';
import { pencilColor, pencilStyle, pencilSwatch, seatStyles, pencilFx, pencilAccent } from './sketch.js';
import { Mode, Msg, CoopBoard, SEATS, parsePuzzle as roomParse } from './room.js';
import { tune } from './config.js';
import { Link } from './net.js';
import { NearbyLink } from './nearby.js';
import { play } from './sound.js';
import { createVotes } from './vote-ui.js';
import { diffLabel, factory, defaultName, GROUP_SIZES } from './common.js';
import { rollBoard, cellsOf, randFlags, readFlags } from './random-board.js';
import { timelapseRow } from './timelapse-row.js';
import { leaveGame } from './app.js';
import { report, crashKeys, breadcrumb } from './crash.js';
import * as stats from './stats.js';
import { lostCard, shareRoom, nextBoardCard, scoreInfoView } from './play-cards.js';
import { boardPicks, foldedPicks, choice } from './board-picks.js';
import { createKnocks } from './knock-ui.js';
import { packLines, lastCallDue, ordinal } from './race.js';
import { createWatch, versusCard } from './race-ui.js';
import { createScores } from './coop-score.js';
import { createMpDouble } from './mp-double.js';
import { createMpProgress } from './mp-progress.js';
import { versusDetail } from './score-breakdown.js';
import { breakdownButton, breakdownCard } from './score-breakdown-ui.js';
import { knobs } from './taps.js';
import { stampClean } from './clean.js';
import { stampPlace } from './place-stamp.js';
import { payDone } from './win-ach.js';
import * as winShow from './win-show.js';
import { pause, signal } from './testing.js';
import { createFriendTie } from './friends-room.js';
import { friendsView } from './friends-ui.js';
import { friends } from './friends-net.js';
import { icon } from './icons.js';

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
  let lobbyD = null, lobbyCol = null, lobbyStatus = '', resultsD = null, resultsCol = null, lobbyFriends = null, lobbyInfo = null; // lobbyFriends / lobbyInfo: the Friends or How points work page shown in the lobby card
  let countingDown = false, hostPuzzle = null, startWhenReady = false, lastSentProgress = -1, lastProgAt = 0, progTimer = 0;
  let lastLocalEdit = -Infinity, round = 0, syncTimer = 0, countTimer = 0, soonTimer = 0, soonText = null, roomCode = opts.code || '';
  const nearby = opts.via === 'nearby'; // Android app, same room over Nearby (else online)
  const progress = new Map(), finished = new Map(); // finished: player -> [ms, hints, place]
  const wantsRematch = new Set(); // players who asked for another round
  let rolledIn = false; // the dice rolled on the way into the room, and its first board has not started yet (roomLook)
  const scores = createScores({ room: () => room, onChange: () => fillResults() }); // taps, credit, co-op shares (coop-score.js)
  const tie = createFriendTie(opts.invite, t => { lobbyStatus = t; fillLobby(); }); // friend keys, Played with, invites (friends-room.js)

  // ---- play together (online) ----------------------------------------------

  let lookTimer = 0, lastLookAt = 0, lastLook = ''; // versus: our lines for friends who finished, or who watch (sendLook)

  const statMode = () => (mpMode === Mode.COOP ? 'coop' : 'versus');
  const shared = () => ctx.mode === 'mp' && mpMode === Mode.COOP && !!room;
  // "X left, Y hosts now" stays readable while people reconnect right after it.
  let hostNote = '', hostNoteAt = -1e9, statusNote = '';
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
  const laterNote = t => setNote(performance.now() - hostNoteAt < 6000 ? `${hostNote} ${t}` : t);
  const isHost = () => !!(room && room.isHost);
  const nameOf = p => (room && p === room.me) ? 'You' : (room && room.names[p]) || 'Friend';
  const votes = createVotes({ root: ctx.root, getRoom: () => room, nameOf, setNote, onPass: (kind) => { if (kind === 'map') newMap(true); } });
  // ⋯ New map: the team votes (alone: no vote), then the host picks the next board and the whole room goes to it.
  // The board left behind is not solved: nothing is paid, counted or kept in History.
  let pickingMap = false, mapD = null, mapAsker = -1; // pickingMap: a vote passed and the host hasn't started the board yet (a new host picks then)
  const newMap = voted => {
    const r = room;
    if (!r || !ctx.game || ctx.mode !== 'mp' || ctx.disposed) return;
    pickingMap = !!voted;
    stats.track('room_new_map', { mode: statMode(), players: stats.playersBucket(r.here.length) });
    if (r.isHost) { if (!mapD) nextBoardDialog(voted); } else setNote(`${nameOf(hostSeat(r))} is picking a new map.`);
  };
  /** May this phone ask for a new map now? (A started round nobody here has finished, and a host that can pick.) */
  const canNewMap = () => !!room && room.me >= 0 && ctx.mode === 'mp' && !!ctx.game && !solvedHere() && !countingDown && (room.isHost || room.hostV >= 1);
  const askNewMap = () => { if (canNewMap()) { const team = room.here.length > 1; votes.ask('map', () => newMap(team)); } };
  const knocks = createKnocks({ root: ctx.root, getRoom: () => room }); // asks to join a game in progress (corner notes)
  // Joining: which step we are on ('find', 'connect', 'asking'), and the "host hasn't answered" note after a while.
  let joinStep = '', slowHost = false, slowTimer = 0, noRoom = ''; // noRoom: the code that found no room (the card says so)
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
    const pc = p => (room ? (room.pencils[p] || 0) : 0);
    // Friends who share a pencil: only the first keeps its special look, the others get a line pattern (seatStyles) so they stay tellable apart.
    board.ownerFx = Array.from({ length: SEATS }, (_, i) => (styleOf(i) === pencilStyle(pc(i)) ? pencilFx(pc(i)) : ''));
    board.ownerAccents = Array.from({ length: SEATS }, (_, i) => pencilAccent(pc(i), theme.night));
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
  // A racer can tap the players row to see how everyone is doing.
  playersText.addEventListener('click', () => {
    if (mpMode === Mode.VERSUS && room && finished.size && ctx.game && !resultsD && !winPlaying) showResults();
    else if (room && playersText.classList.contains('many')) setNote(allNames(room)); // the letters' names (audit 4, rm1)
  });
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
    onLobby(r) {
      r.watchMax = tune('watch_max'); // how many friends may watch (room-watch.js)
      applyPaper();
      if (!r.isHost && r.me >= 0) { if (lobbyStatus === 'Asking to join…') lobbyStatus = ''; stopWaiting(); }
      tie.lobby(r, nearby ? '' : r.roomId);
      if (!r.isHost) backAgain(r); // (the host hears it in onJoined)
      fillLobby(); updatePlayers();
    },
    onMessage(r, msg) {
      switch (msg.t) {
        case 'START': if (!r.isHost) {
          mpMode = msg.mode; applyPaper();
          let p;
          try { p = parsePuzzleText(msg.puzzle); } catch (e) { console.error(e); return; }
          // Rejoining the round we were already in: keep our board (and versus time).
          const same = ctx.game && ctx.mode === 'mp' && round === msg.round && ctx.game.puzzle.encode(true) === p.encode(true);
          round = msg.round;
          // The new host starting the round again after the last one left: we never left, so no "You're back in!" (audit 4, m3).
          startRound(p, same, performance.now() - hostNoteAt < 30000 ? '' : undefined);
        } break;
        case 'PING': {
          if (!(pingIn[msg.player] ||= new PingLimiter(0.7)).allow(performance.now())) break;
          const p = pingFrom(msg.kind, msg.pack); // the same feeling in the set they brought (an old drawing's key reads as its feeling)
          board.showPing(msg.vertex, colorOf(msg.player), msg.x, msg.y, p.kind, styleOf(msg.player), p.pack); play('ping');
          setNote(`${nameOf(msg.player)} says: ${(p.pack ? pingWord(p.kind) : pingGlyph(p.kind)) || 'look here!'}`); break;
        }
        case 'PROG': if (msg.player !== r.me) { progress.set(msg.player, msg.fraction); updatePlayers(); fillResults(); watch.relabel(); } break;
        case 'TAPS': scores.onMessage(msg); break;
        case 'FKEY': tie.message(msg); break;
        case 'LOOK': if (mpMode === Mode.VERSUS && msg.player !== r.me && !finished.has(msg.player)) watch.set(msg.player, msg.lines); break;
        case 'DONE': {
          const first = !finished.size, fresh = msg.player !== r.me && !finished.has(msg.player);
          finished.set(msg.player, [msg.ms, msg.hints, msg.place]);
          if (msg.player === r.me && msg.place === 1) payWinner(); // the host says we were first
          progress.set(msg.player, 1);
          watch.done(msg.player);
          updatePlayers();
          if (solvedHere()) { if (!resultsD && !winPlaying) showResults(); else fillResults(); } else {
            // Still racing: nothing covers the board. A kind little "well played", and keep going.
            if (fresh && msg.place === 1) play('done');
            if (fresh && msg.place > 0) setNote(msg.place === 1 ? `${nameOf(msg.player)} finished first! Keep going.` : `${nameOf(msg.player)} came ${ordinal(msg.place)}.`);
            if (first) sendLook(true); // friends who are done can watch us from now on
            fillResults();
          }
          checkSoon();
          break;
        }
        case 'SUM': // co-op host's check number: ask for the whole board only if ours differs (and we haven't just drawn)
          if (coop && performance.now() - lastLocalEdit >= 1500 && coop.differs(msg)) coop.askFull();
          break;
        case 'RESYNC': // host: a guest's board differs, the whole board to them only; guest: a host without the board asks for ours
          if (coop && isHost()) coop.sendTo(msg.peer); else if (coop) coop.giveBoard();
          break;
        case 'MARK': case 'STATE':
          // Skip a full sync that may predate our own very latest edit; the next one catches up.
          if (msg.t === 'STATE' && performance.now() - lastLocalEdit < 1500) return;
          // Where a friend last drew: a small mark in their pencil, so a big board shows where everyone is working.
          if (msg.t === 'MARK' && coop && !msg.hint && msg.player !== r.me) board.showFriend(msg.player, msg.edge, colorOf(msg.player), styleOf(msg.player), nameOf(msg.player));
          // A hint someone's friends voted for: our board is the asker's, so the same hint (and its reason) is found here
          // too, read before the mark goes on. If the boards differ just now, the plain note says whose it was.
          const seen = msg.t === 'MARK' && msg.hint && coop ? teamHint(msg.edge) : null;
          if (coop && coop.apply(msg)) {
            // Everyone sees where it went, and why (audit 4, m2).
            if (msg.t === 'MARK' && msg.hint) {
              if (seen) board.showHint(seen.edge, seen.focusCell, seen.focusVertex, seen.shut); else board.showHint(msg.edge, -1, -1);
              play('hint');
              setNote(seen ? `${nameOf(msg.player)}'s hint: ${seen.reason}` : `${nameOf(msg.player)}'s hint, for everyone.`);
            }
            else if (msg.t === 'MARK') play('friend');
            board.invalidate(); refresh();
          }
          break;
        case 'VOTE': if (coop) votes.onMessage(msg); break; // co-op: vote on a Hint or Clear mistakes (vote-ui.js)
        // Any room: vote on a new map. A racer who finished is not asked (their card is over the board), only told if it passes.
        case 'VOTE2': if (ctx.game && ctx.mode === 'mp') { if (solvedHere()) mapAsker = msg.player; else votes.onMessage(msg); } break;
        case 'VOTEEND': if (msg.player === mapAsker) { mapAsker = -1; if (msg.pass) newMap(true); } votes.onMessage(msg); break;
        case 'BALLOT': votes.onMessage(msg); break;
        case 'CLEARED': // someone used Clear mistakes: a hint for the whole team
          if (coop && coop.apply(msg)) { setNote(`${nameOf(msg.player)} cleared mistakes.`); refresh(); }
          break;
        case 'REMATCH': {
          const roundOver = roundIsOver();
          // Round over: the next one starts by itself in a few seconds, so the host still has time to change
          // the board. Someone still drawing: the host decides.
          wantsRematch.add(msg.player);
          setNote(`${nameOf(msg.player)} wants another round!`);
          if (!roundOver) checkSoon(); else if (msg.player !== r.hostSeat) askSoon();
          if (resultsCol) fillResults();
          break;
        }
      }
    },
    onPlayerLeft(r, player) {
      // Phones drop out for a moment all the time (screen off, app switch). Only say so if they stay gone.
      // (And if this phone was the one asleep, the others are just finding it again.)
      clearTimeout(leftTimers.get(player));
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
    onHostLost() {
      const had = !!room && room.me >= 0;
      if (link) link.close();
      link = null; room = null; applyPaper();
      if (!ctx.game) { lobbyStatus = had ? 'Lost the connection.' : lobbyStatus || 'Lost the connection.'; fillLobby(); return; }
      updatePlayers();
      lostDialog();
    },
    onHostMoving(r, from, to) {
      // A host that only stepped down (its app went off screen) has not left.
      const msg = from === r.me ? `${r.names[to] || 'A friend'} is hosting now.` : `${r.stepped === from ? '' : `${r.names[from] || 'The host'} left. `}${r.names[to] || 'A friend'} is hosting now.`;
      if (from !== r.me && r.stepped !== from) toldLeft.add(from); // so their return says "… is back!" (audit 4, m3)
      if (ctx.game && ctx.mode === 'mp') moveNote(msg); else { lobbyStatus = msg; fillLobby(); }
      updatePlayers();
    },
    onBecameHost(r, from) {
      loadSetup(r.setup);
      const msg = `${r.stepped === from ? '' : `${r.names[from] || 'The host'} left. `}You're hosting now.`;
      if (r.stepped !== from) toldLeft.add(from);
      if (ctx.game && ctx.mode === 'mp') moveNote(msg); else lobbyStatus = msg;
      prepareNextPuzzle();
      if (rematch.started) tickSoon(); // carry on with the countdown the last host left
      if (pickingMap && ctx.game && ctx.mode === 'mp' && !mapD) nextBoardDialog(true); // the team voted for a new map and the last host never started it
      if (coop) scheduleSync();
      fillLobby(); fillResults(); updatePlayers();
    },
    onJoinRequest(r, peer, name, returning, id) { knocks.add(id, name, returning); play('join'); },
    onKnock(r, id, name, returning) { knocks.add(id, name, returning); play('join'); },
    onKnockEnd(r, id) { knocks.remove(id); },
    onAsking() { joinStep = 'asking'; fillLobby(); },
    onJoined(r, player, returning) {
      clearTimeout(leftTimers.get(player)); leftTimers.delete(player);
      if (!returning || toldLeft.delete(player)) { laterNote(`${nameOf(player)} ${returning ? 'is back' : 'joined'}!`); play('join'); }
      if (mpMode === Mode.COOP && coop) coop.syncAll(); // catch them up on the shared board
      // Versus: tell them how far everyone has got (otherwise they see 0% until each friend's next move).
      else if (mpMode === Mode.VERSUS) for (const [p, f] of progress) if (p !== player && !finished.has(p)) r.broadcast({ t: 'PROG', player: p, fraction: Math.round(f * 1000) / 1000 });
      updatePlayers(); fillResults();
    },
    onDenied(r, removed) {
      stopWaiting();
      if (!removed) { lobbyStatus = 'The host said not now, or the game is full.'; fillLobby(); return; }
      // The host took us out of the room: leave it (and don't knock again on our own).
      lobbyStatus = 'The host took you out of this room.';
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
    code: room ? room.roomId : roomCode, coop: mpMode === Mode.COOP, board: boardLabelOf(mpShape, mpW, mpH, mpDiff),
    host: room ? (room.names[room.me] || 'Host') : 'Host', players: room ? Math.max(1, room.here.length) : 1, playing: !!room && room.round > 0,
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
    if (!nearby && ((role === 'host' && opts.open) || (role === 'join' && opts.fromList))) link.listInfo = openCard;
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
        stats.track('room_hosted', { via: nearby ? 'nearby' : 'online', mode: statMode(), open: !!opts.open });
      } else if (nearby) {
        room = await link.look(myName || '', store.pencil, store.installId);
        if (ctx.disposed || link !== myLink) { myLink.close(); return; }
        lobbyStatus = 'Searching nearby…';
        stats.track('room_joined', { via: 'nearby' });
      } else {
        joinStep = 'find'; lobbyStatus = ''; noRoom = '';
        room = await link.join(roomCode, myName || '', store.pencil, store.installId, s => { if (link === myLink && joinStep !== 'asking') { joinStep = s; fillLobby(); } }, { pass: opts.pass || '', fkey: friends.key, wait: !!opts.byLink });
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
      const b = rollBoard({ base: mpShape, ...mpRand, cells: mpCells, prev: mpShape, bigSizes: sh => (mpMode === Mode.COOP && GROUP_SIZES[sh.name]) || [] });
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
    if (open) link.listInfo = openCard;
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
    // A free board played with the dice on keeps them for Play again.
    mpRand = ctx.mode === 'free' ? { tiling: store.randomTiling, outline: store.randomOutline } : { tiling: false, outline: false };
    mpCells = cellsOf(mpShape, mpW, mpH);
    room.setup = setupText(); applyPaper();
    roomCode = room.roomId;
    for (let e = 0; e < g.grid.edgeCount; e++) g.owner[e] = room.me; // everything drawn so far is the host's
    room.start(Mode.COOP, p);
    stats.track('room_hosted', { via: 'online', mode: 'coop', open: !!open, from_solo: true });
    startRound(p, true, '');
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
      const joinHead = noRoom && !r ? `No room ${noRoom.toUpperCase()}` : joinStep === 'asking' ? 'Asking to join…'
        : opts.byLink ? linkHead : joinStep === 'connect' ? 'Connecting…' : 'Finding the room…';
      const head = opts.role === 'host' && !r ? (nearby ? 'Starting Nearby…' : 'Making a room…') : nearby ? 'Looking for games…' : joinHead;
      kids.push(text(head, { size: 24, bold: true }));
      if (lobbyStatus === head) lobbyStatus = ''; // don't say it twice
      if (roomCode && !nearby && !noRoom && !(opts.byLink && joinStep !== 'asking')) kids.push(text(`Room ${roomCode.toUpperCase()}`, { size: 15, color: 'inkSoft' }));
      // Nobody answered yet (net.js keeps trying): usually the host is in another app, sending this very invite.
      if (joinStep === 'wait' && !noRoom && !r) kids.push(text(`No answer yet. ${opts.hostName ? `${opts.hostName}’s` : 'Your friend’s'} game may be off screen. Still trying…`, { size: 16 }));
      if (slowHost && r && !r.isHost && r.me < 0) {
        kids.push(text("The host hasn't answered yet.", { size: 16 }));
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
        kids.push(el('div', { class: 'roomcode' }, el('div', { class: 'lbl2', text: 'Room code' }), el('div', { class: 'big', text: r.roomId.toUpperCase() })));
        kids.push(el('div', { class: 'row gap14' }, button('Share invite', shareInvite, { size: 16 }), button('Friends', showLobbyFriends, { size: 16 })));
      }
      if (label) kids.push(text(label, { size: 15, color: 'inkSoft' }));
      kids.push(el('div', { class: 'plist' }, ...shownPlayers(r).map(p => {
        const line = dotLine(p, star(p) + (p === r.me ? `${r.names[p]} (you)` : r.names[p] || '') + (r.away[p] ? ' (away)' : ''));
        // The host can take someone out of the room (a stranger from Open rooms, say): a small × beside the name.
        if (r.isHost && p !== r.me) line.append(el('button', { type: 'button', class: 'plx', 'aria-label': `Take ${r.names[p] || 'this player'} out`, onclick: () => { if (room && room.remove(p)) { board.dropFriend(p); play('leave'); } } }, '×'));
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
    if (!room && link == null) kids.push(button('Try again', () => openLink(opts.role === 'join' ? 'join' : 'host'), { size: 16, kind: 'outline' }));
    // A friend already in the room leaves it; still joining (or hosting), it's Cancel.
    kids.push(button(r && !r.isHost && r.me >= 0 ? 'Leave' : 'Cancel', () => leaveGame(), { size: 16 }));
    col.replaceChildren(...kids);
  };

  const roundIsOver = () => mpMode === Mode.COOP ? !!(ctx.game && ctx.game.isSolved()) : !!room && room.here.every(p => finished.has(p));
  /** A guest asked for another round. Everyone sees the countdown; each further ask speeds it up. The host starts it. */
  const rematch = new RematchClock();
  const askSoon = () => { rematch.ask(performance.now()); tickSoon(); };
  const tickSoon = () => {
    clearTimeout(soonTimer); soonTimer = 0;
    if (ctx.disposed || !rematch.started) return;
    const ms = rematch.remaining(performance.now());
    if (ms <= 0) {
      if (isHost()) { launchRound(); return; }
      if (soonText) soonText.textContent = 'Waiting for the host…'; // (and if the host drops now, the next one starts it)
      return;
    }
    if (soonText) soonText.textContent = `Next game in ${Math.ceil(ms / 1000)}…`;
    if (mpMode === Mode.VERSUS && ctx.game && !solvedHere()) setNote(`Next game in ${Math.ceil(ms / 1000)}… finish your loop!`);
    soonTimer = setTimeout(tickSoon, 200);
  };
  /** Versus: friends still racing get a last call once the finishers are ready; it shortens when the last one is done. */
  const checkSoon = () => {
    const r = room;
    if (!r || mpMode !== Mode.VERSUS || !ctx.game || ctx.mode !== 'mp') return;
    const now = performance.now();
    if (roundIsOver()) { if (rematch.started) { rematch.allDone(now); tickSoon(); } return; }
    if (!rematch.started && lastCallDue(r.here, finished, wantsRematch, hostSeat(r))) { rematch.lastCall(now); tickSoon(); }
  };
  const stopSoon = () => { clearTimeout(soonTimer); soonTimer = 0; rematch.stop(); if (soonText) soonText.textContent = ''; };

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
  const launchRound = () => {
    const r = room;
    stopSoon();
    if (!r || !r.isHost) return;
    const p = hostPuzzle;
    if (!p) {
      startWhenReady = true;
      lobbyStatus = 'Sketching the puzzle…'; fillLobby();
      setNote('Sketching the next puzzle…');
      return;
    }
    startWhenReady = false;
    r.start(mpMode, p);
    startRound(p, false);
    prepareNextPuzzle();
  };

  const startRound = (p, keep, keepNote = "You're back in!") => {
    const r = room;
    if (!r || ctx.disposed) return;
    if (r.isHost) round = r.round;
    if (lobbyD) { lobbyD.close(); lobbyD = null; lobbyCol = null; }
    closeLobbyFriends();
    ctx.root.classList.remove('inlobby');
    if (bdCard) bdCard.close();
    if (resultsD) { resultsD.close(); resultsD = null; resultsCol = null; }
    endWinWait();
    if (!keep) { pickingMap = false; if (mapD) mapD.close(); }
    // Back in the same round with our board: we still know it is the room's (coop-board.js), even as a guest.
    const sameBoard = !!(keep && coop && coop.game === ctx.game), knewBoard = sameBoard && coop.known;
    const mine = sameBoard ? coop.mine : null; // my moves the room may not have yet go with it (coop-board.js)
    if (coop) { coop.detach(); coop = null; }
    progress.clear(); finished.clear(); wantsRematch.clear(); stopSoon(); lastSentProgress = -1;
    if (!keep) scores.clear();
    mpEarned = 0; mpBonus = 0; mpRepeat = false; mpClean = 0;
    watch.clear(); clearTimeout(lookTimer); lookTimer = 0; lastLook = '';
    const g = keep ? ctx.game : new Game(p);
    g.localPlayer = Math.max(0, r.me);
    if (!keep) roomLook(r);
    if (mpMode === Mode.COOP) {
      coop = new CoopBoard(g, r, r.isHost || knewBoard, mine);
      const send = g.onLocalChange;
      g.onLocalChange = (e, v, h) => { lastLocalEdit = performance.now(); if (send) send(e, v, h); };
      board.ownerColors = Array.from({ length: SEATS }, (_, i) => colorOf(i)); board.ownerStyles = Array.from({ length: SEATS }, (_, i) => styleOf(i)); setFx();
      board.onPing = (v, x, y, kind, pack) => { goals.note('ping', 1, kind || ''); board.showPing(v, colorOf(r.me), x, y, kind, styleOf(r.me), pack); if (room) room.broadcast({ t: 'PING', player: room.me, vertex: v, x, y, ...(kind ? { kind } : {}), ...(kind && pack ? { pack } : {}) }); };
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
    // The first co-op game says it once: the feelings are behind a hold.
    if (mpMode === Mode.COOP && !store.pingTipSeen) { store.pingTipSeen = true; laterNote('Hold Ping for feelings.'); }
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
      if (ctx.game) ctx.game.elapsedMs = 0;
    }, pause(500));
  };

  const sendProgress = g => {
    const r = room;
    if (!r || mpMode !== Mode.VERSUS || r.me < 0) return;
    const p = g.progress();
    sendLook(false);
    if (Math.abs(p - lastSentProgress) < 0.01) return;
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

  const updatePlayers = () => {
    const r = room;
    if (ctx.mode !== 'mp') return;
    if (!r) { playersText.replaceChildren('Playing solo'); return; }
    if (mpMode === Mode.COOP) { // late joiners too
      board.ownerColors = Array.from({ length: SEATS }, (_, i) => colorOf(i));
      board.ownerStyles = Array.from({ length: SEATS }, (_, i) => styleOf(i));
      setFx();
    }
    const shown = shownPlayers(r);
    // Past four players, each is their pencil and first letter (You stays You), so the row stays one line and the
    // board doesn't move; a tap on the row says every name (audit 4, rm1). Away players are faded then.
    const many = shown.length > 4;
    playersText.replaceChildren(...shown.map(p => {
      const name = nameOf(p), short = many && p !== r.me ? [...name.trim()][0] || '?' : name.slice(0, 12);
      const label = star(p) + short + (r.away[p] && !many ? ' (away)' : '');
      const f = finished.get(p);
      const line = dotLine(p, mpMode === Mode.VERSUS ? `${label} ${f && f[2] > 0 ? ordinal(f[2]) : `${pct(p)}%`}` : label);
      if (many) { line.setAttribute('aria-label', name + (r.away[p] ? ', away' : '')); line.classList.toggle('away', !!r.away[p]); }
      return line;
    }));
    playersText.classList.toggle('many', many);
    playersText.classList.toggle('tap', many || (mpMode === Mode.VERSUS && finished.size > 0));
  };

  let mpEarned = 0, mpBonus = 0, mpTl = null, mpRepeat = false, mpClean = 0;
  /** The win playing before the results card (mpSolved): its round, and how to call its wait off. */
  let winRound = 0, winPlaying = false, stopWin = null;
  const endWinWait = () => { winRound++; winPlaying = false; if (stopWin) stopWin(); stopWin = null; };
  const mpProgress = createMpProgress({ buzz: ms => board.buzz(ms) }); // what the round moved: event points, pass, mark, achievement, tasks (mp-progress.js)
  const mpDouble = createMpDouble(() => fillResults(), ev => mpProgress.earned(ev)); // the 2x video on the results card (mp-double.js)
  let mpGoalsBefore = null, mpGoals = null; // the goals before this win counted, and its mark and finished tasks: the results card's rows
  let bdCard = null; // the points in detail, open over the results card (score-breakdown-ui.js)
  /** The (i) card's blocks, you first: every player's points in parts (score-breakdown.js). */
  const breakdownBlocks = () => {
    const g = ctx.game, r = room;
    if (!g || !r) return [];
    const coop = mpMode === Mode.COOP, k = knobs(), b0 = boardOf(g.puzzle), diff = g.puzzle.difficulty || 'EASY';
    const half = hints => (hints ? 0 : winPoints({ ...b0, difficulty: diff, hints: 0, daily: false }) - basePoints({ ...b0, difficulty: diff }));
    const mine = p => (p === r.me && !mpRepeat ? { video: mpDouble.got, events: mpProgress.events } : null);
    const order = r.players.slice().sort((a, b) => (b === r.me) - (a === r.me));
    return order.map(p => {
      const head = dotLine(p, nameOf(p)), me = p === r.me;
      if (coop) {
        const d = me && mpRepeat ? null : scores.detailOf(p, boardWorth(g), half(g.hintsUsed));
        return { player: p, head, coop, me, d, extra: mine(p), wait: me && mpRepeat ? 'Already solved, so no points' : r.away[p] ? 'left' : '' };
      }
      const f = finished.get(p), t = scores.countsOf(p);
      if (!f) return { player: p, head, coop, me, d: null, wait: r.away[p] ? 'left' : `still drawing (${Math.floor((progress.get(p) || 0) * 100)}%)` };
      // Your own block shows what this phone was paid; a friend's is worked out from their time, hints and taps by the same rules.
      const board0 = me ? (mpRepeat ? 0 : mpEarned - mpBonus) : winPoints({ ...b0, difficulty: diff, hints: f[1], daily: false });
      const d = versusDetail({ place: f[2], ms: f[0], hints: f[1], taps: t ? t.taps : 0, pct: t ? t.pct : null, noClean: !!(t && t.noClean), board: board0, noHints: half(f[1]),
        first: me ? mpBonus : f[2] === 1 ? winnerBonus(board0) : 0, cleanPts: me ? mpClean : t ? cleanBonus(board0, scores.cleanOf(p), k.part) : 0, k });
      return { player: p, head, coop, me, d, extra: mine(p) };
    });
  };
  const showBreakdown = () => { if (bdCard) bdCard.close(); bdCard = breakdownCard(breakdownBlocks, () => { bdCard = null; }); };
  /** Versus: finishing first pays half again on top (once a round; nothing on a board paid before). */
  const payWinner = () => {
    if (mpMode !== Mode.VERSUS || mpBonus || mpRepeat) return;
    mpBonus = winnerBonus(mpEarned);
    if (ctx.game) goals.note('raceWin', 1, ctx.game.puzzle.difficulty || 'EASY'); // goals.js: versus wins
    if (!mpBonus) return;
    store.addPoints(mpBonus);
    try { mpProgress.earned(earnEvents(mpBonus)); } catch (e) { /* an event never stops a result */ }
    mpEarned += mpBonus;
    fillResults();
  };
  /** The board's points (before co-op shares and the clean bonus), for showing what each friend got. */
  const boardWorth = g => winPoints({ ...boardOf(g.puzzle), difficulty: g.puzzle.difficulty || 'EASY', hints: g.hintsUsed, daily: false });
  /**
   * This phone finished. earned = the board's points (0 if paid before). extra: versus { clean } (the clean bonus,
   * already paid); co-op { pay(points) }, called once everyone's credit is in (coop-score.js).
   */
  const mpSolved = (g, showMs = 1300, earned = 0, tl = null, repeat = false, extra = {}) => {
    mpEarned = mpMode === Mode.COOP ? 0 : earned; mpRepeat = repeat; mpClean = extra.clean || 0;
    mpDouble.reset(); mpProgress.reset();
    if (bdCard) bdCard.close();
    mpTl = tl;
    mpGoalsBefore = extra.goalsBefore || null; mpGoals = { mark: extra.mark || null, tasks: extra.tasks || [] };
    mpProgress.earned(extra.events);
    // The results card covers the board, so it waits for the whole win (or a tap on the board); a DONE from the
    // host meanwhile only updates the numbers (Michael, 2026-12-09).
    const myWin = ++winRound;
    winPlaying = true;
    const after = run => {
      const go = () => { if (ctx.disposed || myWin !== winRound) return; winPlaying = false; stopWin = null; run(); };
      if (extra.wait) stopWin = extra.wait(go); else setTimeout(go, pause(showMs));
    };
    const r = room;
    scores.send(g); // our taps, credit and % right, for everyone's results card
    tie.solved(r);
    if (mpMode === Mode.COOP && extra.pay) scores.payWhenReady(boardWorth(g), repeat || !earned, n => { mpProgress.earned(extra.pay(n)); mpEarned = n; });
    if (mpMode === Mode.VERSUS) {
      if (r && r.me >= 0) {
        const d = r.finish(g.elapsedMs, g.hintsUsed);
        stats.track('room_finished', { mode: 'versus', players: stats.playersBucket(r.here.length), place: d ? d.place : 0 });
        const prev = finished.get(r.me);
        finished.set(r.me, [g.elapsedMs, g.hintsUsed, d ? d.place : (prev ? prev[2] : 0)]);
        progress.set(r.me, 1);
        if (d && d.place === 1) payWinner(); // we're the host, so we know at once
      }
      updatePlayers(); checkSoon();
      after(() => { if (!resultsD) showResults(); else fillResults(); });
    } else {
      if (r) stats.track('room_finished', { mode: 'coop', players: stats.playersBucket(r.here.length) });
      after(showResults);
    }
  };

  /**
   * A tap on the board round the results card hides the card to see the finished board; the next tap anywhere brings
   * it back (Michael, 2026-12-09). Only once our loop is closed: racing on, the card has Keep drawing.
   */
  const peekBoard = overlay => {
    if (!overlay) return;
    const back = e => {
      document.removeEventListener('pointerdown', back, true);
      if (!overlay.isConnected) return;
      e.stopPropagation(); e.preventDefault(); // the tap is the card's alone
      overlay.classList.remove('peeking');
      signal('results-back');
    };
    overlay.addEventListener('click', e => {
      if (e.target !== overlay || !solvedHere() || overlay.classList.contains('peeking')) return;
      overlay.classList.add('peeking');
      signal('results-peek');
      document.addEventListener('pointerdown', back, true);
    });
  };

  const showResults = () => {
    if (ctx.disposed) return;
    if (resultsD) resultsD.close();
    resultsCol = el('div', { class: 'col' });
    resultsD = dialog(resultsCol, { cancelable: false });
    peekBoard(resultsCol.closest('.overlay'));
    fillResults();
    const me = room ? room.me : -1;
    // The Clean stamp (clean.js), on the results card's corner, clear of the names.
    if (ctx.game && ctx.game.isSolved() && (mpClean || (mpMode === Mode.COOP && scores.cleanOf(me) && !mpRepeat))) stampClean(null, resultsCol.closest('.card'));
    // The big show (achievements, the pass, marks) sits on this card under its title, never over it (Michael, 2026-12-09:
    // the results card fills a phone, so above it there is no room and the scrap hid "Solved together!").
    const card = resultsCol.closest('.card');
    winShow.over(() => card && card.isConnected && resultsCol ? winShow.showSpot(card, () => resultsCol.firstElementChild) : null);
    // What the win moved, as on the solo win card (mp-progress.js): achievements it finished are paid now, and their
    // show plays above the card (win-ach.js) once the row's bar has filled.
    if (mpGoalsBefore) {
      const before = mpGoalsBefore;
      mpGoalsBefore = null;
      try {
        const moved = goals.achMoved(before);
        mpProgress.goals({ ...mpGoals, paid: payDone(moved), near: moved.near });
        fillResults();
        mpProgress.shown();
      } catch (e) { /* goals never stop the results */ }
    }
  };

  const fillResults = () => {
    const col = resultsCol, g = ctx.game;
    if (!col || !g) return;
    const r = room;
    const players = r ? r.players : [];
    const kids = [];
    if (mpMode === Mode.COOP) {
      kids.push(text('Solved together!', { size: 30, bold: true, color: 'accent', cls: 'center' }));
      const hints = g.hintsUsed === 0 ? 'no hints' : `${g.hintsUsed} hint${g.hintsUsed === 1 ? '' : 's'}`;
      kids.push(text(`Time ${formatTime(g.elapsedMs)} · ${hints}`, { size: 18, cls: 'center' }));
      if (mpRepeat) kids.push(text('Already solved, so no points', { size: 15, color: 'inkSoft', cls: 'center' }));
      else if (scores.paid == null) kids.push(text('Adding up points…', { size: 15, color: 'inkSoft', cls: 'center' }));
      kids.push(scores.list(players, boardWorth(g), nameOf, dotLine)); // each friend's points, right / wrong taps, points in parts
      if (scores.has(r ? r.me : -1) && !mpRepeat) kids.push(breakdownButton(showBreakdown)); // (i): the points in detail
    } else {
      kids.push(...versusCard({ r, finished, progress, nameOf, colorOf, dotLine, watch, tapsOf: p => (finished.has(p) ? scores.line(p, false) : ''), solved: g.isSolved(), earned: mpEarned + mpClean, bonus: mpBonus, clean: mpClean, repeat: mpRepeat }));
      // Your place, stamped on the card's corner once your loop is closed (place-stamp.js).
      const mine = r && r.me >= 0 ? finished.get(r.me) : null;
      if (g.isSolved() && mine && mine[2] > 0) stampPlace(mine[2], col.closest('.card'), ms => board.buzz(ms));
      if (g.isSolved() && mine && scores.has(r.me)) kids.push(breakdownButton(showBreakdown)); // (i): the points in detail
      if (!g.isSolved()) kids.push(button('Keep drawing', () => { if (resultsD) resultsD.close(); resultsD = null; resultsCol = null; }, { size: 17 }));
    }
    // A video for 2x this round's points, once they are known (co-op: when everyone's counts are in).
    const dbl = g.isSolved() && !mpRepeat ? mpDouble.row(mpMode === Mode.COOP ? mpEarned : mpEarned + mpClean) : null;
    if (dbl) kids.push(dbl);
    if (g.isSolved()) kids.push(...mpProgress.rows()); // event points, the pass, this board's mark, an achievement, finished tasks
    const tlr = g.isSolved() ? timelapseRow(mpTl) : null;
    if (tlr) kids.push(tlr);
    if (r && wantsRematch.size) {
      const asks = [...wantsRematch].filter(p => p !== r.me).map(nameOf);
      const t = wantsRematch.has(r.me) && !r.isHost ? 'Asked the host for another round…' : asks.length ? `${asks.join(', ')} ${asks.length === 1 ? 'wants' : 'want'} another round!` : '';
      if (t) kids.push(text(t, { size: 15, color: 'inkSoft', cls: 'center' }));
    }
    soonText = text(soonTimer ? `Next game in ${Math.ceil(rematch.remaining(performance.now()) / 1000)}…` : rematch.started ? 'Waiting for the host…' : '', { size: 17, bold: true, color: 'accent', cls: 'center' });
    if (rematch.started) kids.push(soonText);
    if (r) {
      const over = roundIsOver();
      kids.push(button(mpMode === Mode.COOP ? 'Play again' : r.isHost && !over && rematch.started ? 'Start now' : 'Rematch', () => {
        // Friends still racing: the host's first ask gives them a last call; asking again starts right away.
        if (r.isHost && (roundIsOver() || rematch.started)) launchRound();
        else if (r.isHost) { r.broadcast({ t: 'REMATCH', player: r.me }); wantsRematch.add(r.me); checkSoon(); fillResults(); }
        else { r.broadcast({ t: 'REMATCH', player: r.me }); wantsRematch.add(r.me); if (roundIsOver()) askSoon(); else checkSoon(); setNote('Asked the host for another round…'); fillResults(); }
      }, { size: 20, kind: 'primary' }));
      if (r.isHost) kids.push(button('Change board', () => { stopSoon(); nextBoardDialog(); }, { size: 16 }));
    }
    kids.push(button('Leave', () => leaveGame(), { size: 16 }));
    col.replaceChildren(...kids);
    if (bdCard) bdCard.refresh();
  };

  /** Host, after a round: pick the shape, size and difficulty of the next one, then start it. */
  const nextBoardDialog = (must = false) => { const d = mapD = nextBoardCard({ shape: mpShape, w: mpW, h: mpH, diff: mpDiff, coop: mpMode === Mode.COOP, rand: mpRand }, (shape, w, h, diff, rand) => {
    const changed = shape !== mpShape || w !== mpW || h !== mpH || diff !== mpDiff || randFlags(rand) !== randFlags(mpRand);
    if (changed) { mpRand = rand; mpCells = cellsOf(shape, w, h); }
    mpShape = shape; mpW = w; mpH = h; mpDiff = diff;
    if (changed) {
      if (room) room.setup = setupText();
      prepareNextPuzzle();
    }
    if (bdCard) bdCard.close();
    if (resultsD) { resultsD.close(); resultsD = null; resultsCol = null; }
    launchRound();
  }, { must, onLeave: () => leaveGame() }); const was = d.close; d.close = () => { if (mapD === d) mapD = null; was(); }; };

  const lostDialog = () => lostCard({ rejoin, keep: () => { setNote('Playing solo.'); updatePlayers(); } });

  return {
    get room() { return room; },
    get coop() { return coop; },
    get mpMode() { return mpMode; },
    get countingDown() { return countingDown; },
    /** The win is still playing before the results card (tests check the card waits for it). */
    get winPlaying() { return winPlaying; },
    /** A Next game countdown is running (tests check that Change board stopped it). */
    get soonRunning() { return rematch.started || !!soonTimer; },
    ask: votes.ask, askNewMap, canNewMap,
    nearby, shared, colorOf, sendProgress, mpSolved, startMultiplayer, hostFromSolo,
    /** The game screen is closing. */
    dispose() {
      document.removeEventListener('visibilitychange', onWake);
      for (const t of leftTimers.values()) clearTimeout(t);
      clearTimeout(awayTimer);
      votes.dispose(); knocks.clear(); stopWaiting(); mapD = null;
      clearTimeout(syncTimer); clearTimeout(countTimer); clearTimeout(progTimer); clearTimeout(soonTimer);
      scores.clear(); tie.dispose(); closeLobbyFriends(); if (bdCard) bdCard.close();
      if (coop) coop.detach();
      if (link) link.close();
      link = null; room = null; applyPaper();
    },
  };
}
