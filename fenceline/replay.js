// Watch a finished game again: its timelapse (timelapse.js) played on a small board in a taped card.
// Play / pause, a pencil line to scrub along, and the game clock. Co-op games show everyone's pencils.
import { Game, PuzzleCode, Boards } from './core.js';
import { formatTime, store } from './store.js';
import { el, dialog, theme, sk, paperInUse } from './ui.js';
import { icon } from './icons.js';
import { BoardView } from './board.js';
import { pencilColor, pencilStyle, pencilSwatch, pencilLine, pencilCircle, pencilFx, pencilAccent } from './sketch.js';
import { factory, diffLabel, puzzleShareText } from './common.js';
import { Recorder, Kind, findTimelapse, playbackTimes, videoTimes, hintEvents } from './timelapse.js';
import * as goals from './goals.js';
import { canMakeVideo, canShareVideo, makeVideo as encodeVideo, drawVideoFrame, saveVideo, shareVideo, BOARD, FPS } from './replay-video.js';
import { loadPaper, paintPaper } from './replay-paper.js';
import { FAST, pause as testPause } from './testing.js';

/** How long a video stays on the finished board: your Trace round the loop, your Fill, then your Show until it fades. */
export const END_MS = 6000;

/**
 * Opens the timelapse of a history entry ({code, tl, ms}). Returns false when there isn't one.
 * [opts.auto] 'save' or 'share' records the video straight away (the win card's Save).
 */
export function replayDialog(entry, opts = {}) {
  goals.note('replay');
  const code = PuzzleCode.find(entry.code || '');
  const data = findTimelapse(entry.tl);
  if (!code || !data) return false;

  const canvas = el('canvas', { class: 'replay', 'aria-label': 'Timelapse of your game' });
  const paperCanvas = el('canvas', { class: 'replaypaper', 'aria-hidden': 'true' }); // your paper, under the board
  const loading = el('div', { class: 'loading', text: 'sharpening pencils…' });
  const ring = el('span', { class: 'ring' }, icon('play', 26));
  const playBtn = el('button', { type: 'button', class: 'tool', 'aria-label': 'Play' }, ring);
  sk(ring, { kind: 'wash', fill: 'accentTint', stroke: 'accent' });
  const line = el('canvas', { class: 'scrub', 'aria-label': 'Move through the game', role: 'slider' });
  const clock = el('div', { class: 'clock', text: '0:00' });
  const who = el('div', { class: 'players center', hidden: true });
  // Where a hint was taken (a little lit bulb on the line) and, when one just happened, who took it.
  const note = el('div', { class: 'replaynote center', 'aria-live': 'polite' });
  const saveBtn = canMakeVideo() ? el('button', { type: 'button', class: 'tool', 'aria-label': 'Save as video' }, icon('download', 24)) : null;
  const shareBtn = canShareVideo() ? el('button', { type: 'button', class: 'tool', 'aria-label': 'Share the video' }, icon('share', 24)) : null;
  const col = el('div', { class: 'col replaycard', style: 'gap:8px' },
    el('div', { class: 'boardframe' }, paperCanvas, canvas, loading), el('div', { class: 'replaybar' }, playBtn, line, clock, ...(saveBtn ? [saveBtn] : []), ...(shareBtn ? [shareBtn] : [])), note, who);

  let board = null, game = null, puzzle = null, rec = null, at = [], total = 0, hints = [], status = '', cap = null, paper = null, paperTimer = 0;
  let idx = 0, pos = 0, playing = false, ended = false, raf = 0, lastFrame = 0, closed = false;
  // The video once it is made ({blob, name, kept}): Save and Share both use it, so it is made only once, and a saved one
  // isn't saved again. Only this replay's, and let go when the card closes.
  let made = null;
  const d = dialog(col, { onClose: () => { closed = true; made = null; clearInterval(paperTimer); cancelAnimationFrame(raf); if (board) board.destroy(); } });

  const setIcon = name => { ring.querySelector('svg').replaceWith(icon(name, 26)); playBtn.setAttribute('aria-label', { play: 'Play', pause: 'Pause', restart: 'Watch again' }[name]); };

  const drawLine = () => {
    const r = line.getBoundingClientRect();
    if (r.width < 1) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (line.width !== Math.round(r.width * dpr)) { line.width = Math.round(r.width * dpr); line.height = Math.round(r.height * dpr); }
    const ctx = line.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, line.width, line.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const y = r.height / 2, x0 = 6, x1 = r.width - 6;
    pencilLine(ctx, x0, y, x1, y, theme.pal.inkSoft, 1.6, 7, 2);
    const f = total > 0 ? Math.min(1, pos / total) : 0;
    if (f > 0) pencilLine(ctx, x0, y, x0 + (x1 - x0) * f, y, theme.accent, 3.4, 11, 2);
    // A hint: a small ring and tick above the line, in the pencil of whoever took it.
    hints.forEach((h, k) => {
      const x = x0 + (x1 - x0) * (total > 0 ? at[h.i] / total : 0);
      const c = hintColor(h);
      pencilLine(ctx, x, y - 2, x, y - 7, c, 2, 30 + k, 1);
      pencilCircle(ctx, x, y - 12, 4.2, c, 2, 40 + k);
    });
    ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * f, y, 5, 0, Math.PI * 2); ctx.fillStyle = theme.accent; ctx.fill();
    line.setAttribute('aria-valuenow', String(Math.round(f * 100)));
  };

  const coop = () => !!rec && rec.players.size >= 2;
  const hintColor = h => (coop() && rec.players.has(h.player) ? pencilColor(rec.players.get(h.player)[0], theme.night) : theme.pal.hint);
  /** "Sam took a hint · 1:23" for a few seconds after a hint (co-op names who; alone it just says when). */
  const hintNote = (p = pos, times = at) => {
    let h = null;
    for (const e of hints) if (times[e.i] <= p && p < times[e.i] + 3000) h = e;
    if (!h) return null;
    const what = h.clear ? 'cleared mistakes' : 'took a hint';
    const nm = coop() ? (rec.players.has(h.player) && rec.players.get(h.player)[1]) || 'Friend' : '';
    return { text: nm ? `${nm} ${what} · ${formatTime(h.t)}` : `${h.clear ? 'Cleared mistakes' : 'Hint'} · ${formatTime(h.t)}`, color: hintColor(h) };
  };
  const showNote = () => {
    const h = hintNote();
    note.textContent = status || (h ? h.text : '');
    note.style.color = !status && h ? h.color : '';
  };

  const apply = mv => {
    game.marks[mv.edge] = mv.value;
    game.owner[mv.edge] = mv.player & 255;
    if (mv.kind === Kind.HINT && mv.value) game.hinted[mv.edge] = 1;
  };
  /** Back to the empty board (also ends the win glow). */
  const rewind = () => { game.marks.fill(0); game.owner.fill(0); game.hinted.fill(0); idx = 0; board.setGame(game); };
  /** Shows the board as it was at playback time [p]. */
  const showAt = p => {
    if (idx > 0 && at[idx - 1] > p) rewind();
    while (idx < at.length && at[idx] <= p) apply(rec.moves[idx++]);
    pos = Math.max(0, Math.min(total, p));
    clock.textContent = formatTime(idx >= at.length ? entry.ms || rec.lastT : idx ? rec.moves[idx - 1].t : 0);
    board.invalidate();
    drawLine();
    showNote();
  };

  // Save as video: the whole game again on a board of its own, drawn picture by picture (replay-video.js),
  // in your pencil on your paper, sped up like the replay on screen (5 to 20 seconds), then a few seconds on the finished loop.
  // The board on screen follows along (mirror), so the player watches the game while it saves.
  const makeVideo = async (kind = 'save') => {
    if (!game || cap) return;
    if (made) { await deliver(kind); return; }
    cap = { kind };
    pause();
    if (saveBtn) saveBtn.disabled = true;
    if (shareBtn) shareBtn.disabled = true;
    playBtn.disabled = true; // the board plays by itself while the video is made
    status = 'Making the video…'; showNote();
    const vt = videoTimes(rec.moves);
    const vgame = new Game(puzzle);
    const vcanvas = document.createElement('canvas');
    vcanvas.width = vcanvas.height = BOARD.size;
    const vb = new BoardView(vcanvas);
    vb.manual = true; vb.clock = 0;
    lookLike(vb);
    vb.w = vb.h = BOARD.size; vb.dpr = 1;
    vb.setGame(vgame);
    // After the last move: your win animation (Trace, Fill, Show; 6 s), then the video ends.
    let vi = 0, solved = false, last = -1, shown = null;
    const catchUp = () => { if (shown) { mirror(shown.n, shown.f, shown.end); shown = null; } };
    const frames = Math.ceil((vt.total + END_MS) * FPS / 1000);
    const title = `Fenceline · ${Boards.label(code.shape, code.width, code.height)} ${diffLabel(code.difficulty)}`;
    const font = getComputedStyle(document.body).fontFamily || 'sans-serif';
    const names = coop() ? [...rec.players.values()].map(([, nm]) => nm || 'Friend').join(' · ') : '';
    const look = { pal: theme.pal, font, paper, t: 0 };
    const draw = (ctx, i) => {
      const t = i * 1000 / FPS;
      // Starting over (the live recorder after the encoder gave up): back to the empty board.
      if (i < last) { vgame.marks.fill(0); vgame.owner.fill(0); vgame.hinted.fill(0); vi = 0; solved = false; vb.clearCelebration(); }
      last = i;
      while (vi < vt.at.length && vt.at[vi] <= t) {
        const mv = rec.moves[vi++];
        vgame.marks[mv.edge] = mv.value; vgame.owner[mv.edge] = mv.player & 255;
        if (mv.kind === Kind.HINT && mv.value) vgame.hinted[mv.edge] = 1;
      }
      vb.clock = t;
      const ending = vi >= vt.at.length && !solved && t >= vt.total;
      if (ending) { solved = true; if (vgame.isSolved()) vb.playSolved({ endAfter: END_MS }); }
      // (The screen catches up once per slice of pictures, in onProgress: drawing it for every picture is wasted work.)
      shown = { n: vi, f: vt.total > 0 ? Math.min(1, t / vt.total) : 1, end: ending || (shown && shown.end && shown.n === vi) };
      vb.draw();
      const done = vi >= vt.at.length;
      const h = hintNote(t, vt.at);
      look.t = t;
      drawVideoFrame(ctx, vcanvas, {
        title, clock: formatTime(done ? entry.ms || rec.lastT : vi ? rec.moves[vi - 1].t : 0),
        note: h ? h.text : names, noteColor: h ? h.color : null, look,
      });
    };
    let res = null;
    try {
      res = await encodeVideo(frames, draw, {
        cancelled: () => closed,
        onProgress: f => { catchUp(); if (!closed) { status = `Making the video… ${Math.round(f * 100)}%`; showNote(); } },
      });
      catchUp();
    } catch (e) { res = null; }
    vb.destroy();
    if (closed || res === 'cancelled') return;
    if (idx < at.length) mirror(at.length, 1, true); // (a video that gave up early still leaves the finished board)
    cap = null; playBtn.disabled = false; if (saveBtn) saveBtn.disabled = false; if (shareBtn) shareBtn.disabled = false;
    if (!res) { status = "Couldn't make a video here."; showNote(); return; }
    made = { blob: res.blob, name: `fenceline-${new Date().toISOString().slice(0, 10)}-${code.width}x${code.height}.${res.ext}`, kept: '' };
    await deliver(kind);
  };
  /** Saves or shares the video already made. Share goes with the puzzle's "Try this" words and link, like the puzzle's own Share. */
  const deliver = async kind => {
    if (!made || cap) return;
    const v = made;
    if (kind === 'save' && v.kept) { status = typeof v.kept === 'string' ? `Already saved to ${v.kept}.` : 'Already saved.'; showNote(); return; }
    cap = { kind };
    if (saveBtn) saveBtn.disabled = true;
    if (shareBtn) shareBtn.disabled = true;
    status = kind === 'share' ? 'Sharing…' : 'Saving…'; showNote();
    const words = puzzleShareText(code.toString(), `this ${Boards.label(code.shape, code.width, code.height)} ${diffLabel(code.difficulty)}`, entry.ms || rec.lastT);
    try {
      const r = kind === 'share' ? await shareVideo(v.blob, v.name, { words, kept: v.kept }) : await saveVideo(v.blob, v.name);
      status = r.text; v.kept = r.kept || v.kept;
      if (!v.counted) { v.counted = true; goals.note('video'); } // one video, counted once however often it's shared
    } catch (e) { status = "Couldn't save the video."; }
    cap = null; if (saveBtn) saveBtn.disabled = false; if (shareBtn) shareBtn.disabled = false;
    if (!closed) showNote();
  };
  /**
   * While the video is made, the board on screen shows the same moment as the picture being drawn
   * (first [n] moves, [f] of the way along the line), so the player watches the replay it records.
   * [end] = the last move is in: the win glow, and Watch again once it's saved.
   */
  const mirror = (n, f, end) => {
    if (closed) return;
    if (idx > n) { board.clearCelebration(); rewind(); ended = false; setIcon('play'); }
    while (idx < n) apply(rec.moves[idx++]);
    pos = total * f;
    clock.textContent = formatTime(idx >= at.length ? entry.ms || rec.lastT : idx ? rec.moves[idx - 1].t : 0);
    board.invalidate();
    drawLine();
    if (end) { ended = true; setIcon('restart'); if (game.isSolved()) board.playSolved(); }
  };
  if (saveBtn) saveBtn.addEventListener('click', () => makeVideo('save'));
  if (shareBtn) shareBtn.addEventListener('click', () => makeVideo('share'));

  const finish = () => {
    playing = false; ended = true;
    setIcon('restart');
    if (game.isSolved()) board.playSolved(); // your own win animation (no sound: a replay is quiet)
  };
  const tick = now => {
    raf = 0;
    if (closed || !playing) return;
    // (A frame's time can be a little before the clock start() read: never step back, or a replay whose moves all
    // share one moment would rewind to the empty board and end there. Fast tests watch it 20 times quicker.)
    pos += Math.max(0, now - lastFrame) * (FAST ? 20 : 1); lastFrame = now;
    showAt(pos);
    if (pos >= total) { finish(); return; }
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    status = '';
    if (ended || pos >= total) { ended = false; rewind(); showAt(0); }
    playing = true; setIcon('pause');
    lastFrame = performance.now();
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const pause = () => { playing = false; setIcon('play'); cancelAnimationFrame(raf); raf = 0; };
  playBtn.addEventListener('click', () => { if (!game || cap) return; if (playing) pause(); else start(); });

  // Tap or drag along the line to jump to any moment.
  const seek = ev => {
    if (!game || cap) return;
    status = '';
    const r = line.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (ev.clientX - r.left - 6) / Math.max(1, r.width - 12)));
    if (ended) { ended = false; setIcon('play'); rewind(); }
    showAt(f * total);
    if (f >= 1 && !playing) finish();
  };
  line.addEventListener('pointerdown', ev => { line.setPointerCapture(ev.pointerId); seek(ev); });
  line.addEventListener('pointermove', ev => { if (line.hasPointerCapture(ev.pointerId)) seek(ev); });

  /** A board in the game's look: your pencil (its colour and special line), or in co-op everyone's; no pings, no mistakes shown. */
  const lookLike = b => {
    b.locked = true; b.showErrors = false; b.palette = theme.pal; b.pencilColor = theme.accent;
    b.pencilFx = pencilFx(store.pencil); b.pencilAccent = pencilAccent(store.pencil, theme.night); b.night = theme.night;
    b.pings = []; b.winLook = store.win; // the win at the end is yours, like the pencil and the paper
    if (rec.players.size) {
      b.confettiColors = [...rec.players.values()].map(([pc]) => pencilColor(pc, theme.night));
      // Co-op: each fence in the pencil (colour, line style and special line) of whoever drew it.
      b.ownerColors = Array.from({ length: 256 }, (_, i) => rec.players.has(i) ? pencilColor(rec.players.get(i)[0], theme.night) : theme.accent);
      b.ownerStyles = Array.from({ length: 256 }, (_, i) => rec.players.has(i) ? pencilStyle(rec.players.get(i)[0]) : 'solid');
      b.ownerFx = Array.from({ length: 256 }, (_, i) => rec.players.has(i) ? pencilFx(rec.players.get(i)[0]) : '');
      b.ownerAccents = Array.from({ length: 256 }, (_, i) => rec.players.has(i) ? pencilAccent(rec.players.get(i)[0], theme.night) : '#FFFFFF');
    }
  };
  /** Your paper under the board (a moving paper keeps moving, unless you asked for less motion). */
  const drawPaper = () => {
    const r = paperCanvas.getBoundingClientRect();
    if (r.width < 1 || closed) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (paperCanvas.width !== w || paperCanvas.height !== h) { paperCanvas.width = w; paperCanvas.height = h; }
    paintPaper(paperCanvas.getContext('2d'), w, h, paper, theme.pal, { k: dpr, t: still() ? null : performance.now() });
  };
  const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const showPaper = () => {
    drawPaper();
    if (paper && paper.anim && !still()) paperTimer = setInterval(() => { if (!document.hidden) drawPaper(); }, 66);
  };

  const paperReady = loadPaper(paperInUse().motif, theme.night).then(x => { paper = x; }, () => {});
  Promise.all([factory.gen('thumb', code.width, code.height, code.difficulty, code.seed, code.shape), paperReady]).then(([p]) => {
    if (closed) return;
    try { rec = Recorder.decode(data, p.grid.edgeCount); } catch (e) { loading.textContent = "This one can't be played back."; return; }
    loading.hidden = true;
    puzzle = p;
    game = new Game(p);
    board = new BoardView(canvas);
    lookLike(board);
    if (window.__fenceline) window.__fenceline.replayBoard = board; // (tests watch the win at the end)
    if (rec.players.size) {
      who.replaceChildren(...[...rec.players.values()].map(([pc, nm]) => el('span', { class: 'pl' }, pencilSwatch(pc, theme.night), nm || 'Friend')));
      who.hidden = rec.players.size < 2;
    }
    board.setGame(game);
    ({ at, total } = playbackTimes(rec.moves));
    hints = hintEvents(rec.moves);
    showAt(0);
    showPaper();
    if ((opts.auto === 'save' && saveBtn) || (opts.auto === 'share' && shareBtn)) { makeVideo(opts.auto); return; }
    setTimeout(() => { if (!closed && !playing && pos === 0) start(); }, testPause(400));
  }, () => { loading.textContent = "Oops, that puzzle wouldn't draw."; });
  return d;
}
