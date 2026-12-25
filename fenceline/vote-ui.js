// The team vote (co-op: Hint, which erases any wrong marks; any room: New map): a small taped note at the top left of every player's screen (it floats, so the board never moves).
// Rules are in votes.js. Whoever asked runs the count and tells the others; if they drop out, the card just closes by itself.
// A New map vote is also counted by the host itself (audit 4 x6): the host opens the picker only on its own count, so
// a phone that says "passed" too soon (before the vote was decided or its time was up) changes nothing.
// The card shows the seconds left; taps on the board never close it. Its × hides it (the vote still runs).
// It holds still while it shows (same place, same size, the same pencil lines; only the numbers change), and it
// leaves the moment the vote is over: what happened is said by the note under the timer (Michael, 2026-12-04).
import { VoteBox, VOTE_MS, LATE_MS } from './votes.js';
import { el, chip, sk } from './ui.js';
import { tune } from './config.js';

/** ctx: { root, getRoom(), nameOf(p), setNote(s), onPass(kind, asker): someone else's vote passed, extra(kind): one more line for the card, or '' }. Returns { ask(kind, go), onMessage(msg), dispose() }. */
export function createVotes({ root, getRoom, nameOf, setNote, onPass, extra = null, mapWord = () => 'a new map' }) {
  const opts = globalThis.FENCELINE_VOTES || {}; // (tests shorten the pauses)
  const box = new VoteBox(opts);
  const voteMs = () => opts.ms ?? (tune('vote_s') * 1000 || VOTE_MS);
  let card = null, numsEl = null, secsEl = null, endTimer = 0, tick = 0, mine = false, go = null, myVote = null;
  const now = () => performance.now();
  // A Hint on a board with wrong marks is a 'clear' vote: it is still the team's Hint, and the line under says it erases them (audit 6 a4).
  const WANTS = { hint: 'a hint', clear: 'a hint', get map() { return mapWord(); } };
  const ASKED = { hint: 'for a hint', clear: 'for a hint', get map() { return 'for ' + mapWord(); } };
  const STAYS = { hint: 'no hint', clear: 'the mistakes stay', get map() { return mapWord() === 'a new map' ? 'this map stays' : 'this piece stays'; } };
  const noNote = kind => `Not enough yes votes, so ${STAYS[kind]} this time.`;

  const hide = () => { clearInterval(tick); tick = 0; if (card) card.remove(); card = null; root.classList.remove('voting'); };
  const secsLeft = () => (box.cur ? Math.max(0, Math.ceil((box.cur.at + box.cur.ms - now()) / 1000)) : 0);
  const tally = () => {
    if (!card || !box.cur) return;
    numsEl.textContent = `${box.yes} yes · ${box.no} no`;
    secsEl.textContent = secsLeft(); // in a space of its own width (below), so the words after it never move
  };

  const show = () => {
    hide();
    const v = box.cur, room = getRoom();
    mine = v.player === room.me;
    const titleEl = el('div', { class: 'votetitle', text: mine ? `You asked ${ASKED[v.kind]}.` : `${nameOf(v.player)} wants ${WANTS[v.kind]}.` });
    numsEl = el('span');
    // The handwriting's digits are not all one width: the seconds get a fixed space, wide enough for the first number.
    secsEl = el('span', { class: 'votesecs', style: `width:${String(Math.ceil(v.ms / 1000)).length * 0.66}em` });
    const countEl = el('div', { class: 'votecount' }, numsEl, ' · ', secsEl, ' s left');
    const bar = el('div', { class: 'votebar' }, el('span', { style: `animation-duration:${v.ms}ms` }));
    const vote = yes => {
      if (myVote !== null || !box.cur) return;
      myVote = yes;
      box.cast(box.cur.player, room.me, yes);
      room.broadcast({ t: 'BALLOT', player: room.me, for: box.cur.player, yes });
      // The picked word is ringed in place: the same two buttons with the same pencil lines, so nothing jumps.
      for (const [b, on] of [[yesBtn, yes], [noBtn, !yes]]) {
        b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on);
        sk(b, { seed: b._sk.seed, fill: on ? 'accentTint' : 'card', stroke: on ? 'accent' : 'inkSoft', width: on ? 2.4 : 1.6 });
      }
      tally(); maybeFinish();
    };
    const btns = el('div', { class: 'row gap6 voterow' });
    const yesBtn = chip('Yes', false, () => vote(true), { size: 15 }), noBtn = chip('No', false, () => vote(false), { size: 15 });
    if (mine) btns.append(el('span', { class: 'votemsg', text: 'Your vote counts as yes.' }));
    else btns.append(yesBtn, noBtn);
    const x = el('button', { type: 'button', class: 'votex', 'aria-label': 'Hide the vote' }, '×');
    x.addEventListener('click', e => { e.stopPropagation(); hide(); });
    const more = extra ? extra(v.kind) : ''; // (co-op past the team's free hints: this phone will watch a video, ADS-22)
    card = sk(el('div', { class: 'votecard', role: 'status' }, x, titleEl, ...(more ? [el('div', { class: 'votemsg votemore', text: more })] : []), bar, btns, countEl), { stroke: 'inkSoft', width: 1.6 });
    root.append(card);
    tick = setInterval(tally, 1000);
    root.classList.add('voting');
    setNote('');
    tally();
  };

  /** The vote is over (yes, no or time up): the card leaves at once, and a note says what happened. */
  const finish = pass => {
    clearTimeout(endTimer);
    box.close(pass, now());
    myVote = null;
    hide();
  };

  /** The host counts a New map vote someone else asked for (x6). */
  const hostRuns = () => { const r = getRoom(); return !!(box.cur && box.cur.kind === 'map' && !mine && r && r.isHost); };
  /** The asker's phone (or the host, for a New map): all votes in, the result is certain, or the time is up. */
  const resolve = () => {
    const v = box.cur, room = getRoom();
    if (!v || !room || !(mine || hostRuns())) return;
    const pass = box.passes, kind = v.kind, asker = v.player;
    if (mine) room.broadcast({ t: 'VOTEEND', player: room.me, pass });
    const run = mine ? go : null; go = null;
    finish(pass);
    if (!pass) setNote(noNote(kind)); else if (run) run(); else if (onPass) onPass(kind, asker);
  };
  const maybeFinish = () => { if ((mine || hostRuns()) && (box.everyoneVoted || box.decided)) resolve(); };

  const startTimers = () => {
    clearTimeout(endTimer);
    endTimer = setTimeout(() => {
      if (!box.cur) return;
      if (mine || hostRuns()) resolve(); else finish(false); // the asker never told us: just close the card
    }, mine || hostRuns() ? box.cur.ms : box.cur.ms + LATE_MS);
  };

  return {
    /** This player asked for a hint ('hint'), Clear mistakes ('clear') or a new map ('map'); [run] does it if the vote passes. */
    ask(kind, run) {
      const room = getRoom();
      if (!room) { run(); return; }
      if (room.here.length <= 1) { run(); return; } // nobody to ask
      const why = box.canAsk(room.me, now());
      if (why) { setNote(why === 'busy' ? 'A vote is already open.' : 'Give it a moment before the next vote.'); return; }
      box.open(room.me, kind, room.here, now(), voteMs());
      go = run; myVote = null;
      room.broadcast({ t: kind === 'map' ? 'VOTE2' : 'VOTE', player: room.me, kind }); // (older phones are not asked about a new map)
      show(); startTimers(); maybeFinish();
    },
    /** [silent]: count the vote without a card (a racer who finished, whose results card is over the board). */
    onMessage(msg, { silent = false } = {}) {
      const room = getRoom();
      if (!room || msg.player === room.me && msg.t !== 'BALLOT') return;
      if (msg.t === 'VOTE' || msg.t === 'VOTE2') {
        // Asked at the same moment as the open vote: the lower seat's stands on every phone (p7).
        if (box.clashWins(msg.player)) { clearTimeout(endTimer); box.drop(); go = null; mine = false; myVote = null; hide(); }
        if (box.canAsk(msg.player, now())) return; // a vote is open or it's too soon: ignore floods
        box.open(msg.player, msg.kind, room.here, now(), voteMs());
        myVote = null; go = null; mine = false;
        if (!silent) show();
        startTimers();
      } else if (msg.t === 'BALLOT') {
        if (msg.player !== room.me && box.cast(msg.for, msg.player, msg.yes)) { tally(); maybeFinish(); }
      } else if (msg.t === 'VOTEEND') {
        if (box.cur && box.cur.player === msg.player && !mine) {
          const kind = box.cur.kind;
          if (hostRuns()) {
            // The host's own count decides. Ended before it was decided or its time was up: the others' cards
            // closed before they could vote, so it doesn't pass.
            if (box.everyoneVoted || box.decided || now() >= box.cur.at + box.cur.ms - LATE_MS) resolve();
            else { finish(false); setNote(noNote(kind)); }
            return;
          }
          finish(msg.pass);
          if (!msg.pass) setNote(noNote(kind)); else if (onPass) onPass(kind, msg.player);
        }
      }
    },
    /** A new board: any vote still open here belongs to the last one (its result may never have reached this phone). */
    newBoard() { if (!box.cur) return; clearTimeout(endTimer); box.drop(); go = null; mine = false; myVote = null; hide(); },
    dispose() { clearTimeout(endTimer); hide(); },
  };
}
