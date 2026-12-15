// Saving a replay as a video: every picture of the video is drawn one by one (the paper, the board in your pencil,
// the title, the clock, and who took a hint) at its own moment, so the video always holds the whole game, however
// slow or busy the phone is. Where the browser can encode video itself (WebCodecs: Chrome, Android's WebView,
// Safari 16.4+) the pictures become an MP4 with its real length written in (mp4.js), faster than real time.
// Elsewhere the pictures are played once in real time and recorded (MediaRecorder).
import { canSaveFile, saveFile, shareSaved, canShareSaved, isApp } from './native.js';
import * as stats from './stats.js';
import { paintPaper } from './replay-paper.js';
import { muxMp4, annexBToLengths, avcCFromAnnexB } from './mp4.js';

export const W = 720, H = 840, FPS = 30;
/** The board's square in a picture. */
export const BOARD = { x: 20, y: 20, size: W - 40 };

/** The best type MediaRecorder records here (MP4 plays everywhere; WebM is the fallback), or null. */
export function recorderType() {
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
  const types = [['video/mp4;codecs=avc1', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm'], ['video/webm', 'webm']];
  for (const [mime, ext] of types) { try { if (MediaRecorder.isTypeSupported(mime)) return { mime, ext }; } catch (e) { /* try the next */ } }
  return null;
}
const hasCodecs = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
/** Can this browser make a video at all? */
export const videoType = () => (hasCodecs() ? { mime: 'video/mp4', ext: 'mp4' } : recorderType());

/** Can the replay be saved as a video here? (Not in an app build that can't write files.) */
export const canMakeVideo = () => !!videoType() && (!isApp || canSaveFile());

/** Can the video be handed to a friend here (the phone's share sheet)? */
export const canShareVideo = () => {
  if (!canMakeVideo()) return false;
  if (isApp) return canShareSaved();
  return typeof File === 'function' && !!navigator.canShare && !!navigator.share;
};

/**
 * One picture of the video: the paper, the board, then "Fenceline · 7x7 medium" with the game clock,
 * and a line for the latest hint or the players. [look] = {pal, font, paper (replay-paper.js loadPaper), t (ms)}.
 */
export function drawVideoFrame(ctx, boardCanvas, { title, clock, note, noteColor, look }) {
  const { pal, font } = look;
  const b = { left: BOARD.x / 1.6, top: BOARD.y / 1.6, right: (BOARD.x + BOARD.size) / 1.6, bottom: (BOARD.y + BOARD.size) / 1.6, width: BOARD.size / 1.6 };
  paintPaper(ctx, W, H, look.paper || null, pal, { k: 1.6, t: look.t == null ? null : look.t, rect: b });
  ctx.drawImage(boardCanvas, BOARD.x, BOARD.y, BOARD.size, BOARD.size);
  ctx.textBaseline = 'middle';
  ctx.font = `30px ${font}`;
  ctx.fillStyle = pal.ink; ctx.textAlign = 'left'; ctx.fillText(title, 50, W + 36);
  ctx.textAlign = 'right'; ctx.fillText(clock, W - 34, W + 36);
  ctx.textAlign = 'center'; ctx.font = `28px ${font}`;
  ctx.fillStyle = noteColor || pal.inkSoft; ctx.fillText(note || '', W / 2, W + 90, W - 60);
}

const CODECS = ['avc1.42001f', 'avc1.42e01f', 'avc1.4d001f', 'avc1.4d0028', 'avc1.640028'];
async function encoderConfig() {
  for (const codec of CODECS) {
    const config = { codec, width: W, height: H, bitrate: 4000000, framerate: FPS, avc: { format: 'avc' } };
    try { const r = await VideoEncoder.isConfigSupported(config); if (r && r.supported) return r.config || config; } catch (e) { /* try the next */ }
  }
  return null;
}
/**
 * Waits until the screen has shown its next picture, then a moment more, so the work after it never holds that
 * picture back (the replay on screen, the paper and the progress note keep moving while the video is made).
 * Off screen there is no next picture: just a moment.
 */
const afterPaint = () => new Promise(r => {
  if (typeof requestAnimationFrame !== 'function' || document.hidden) { setTimeout(r, 0); return; }
  let done = false;
  const go = () => { if (!done) { done = true; setTimeout(r, 0); } };
  requestAnimationFrame(go);
  setTimeout(go, 100); // (a page hidden mid-wait gets no picture)
});
/** How long the video is drawn and encoded at a time before the screen gets its turn (ms). */
export const SLICE_MS = 8;

/** WebCodecs: draws and encodes [frames] pictures as fast as the phone can, then packs them as an MP4 Blob. */
async function encodeMp4(ctx, out, frames, draw, { onProgress, cancelled }) {
  const config = await encoderConfig();
  if (!config) return null;
  const samples = [];
  let avcC = null, fail = null, annexB = null;
  const enc = new VideoEncoder({
    output: (chunk, meta) => {
      const raw = new Uint8Array(chunk.byteLength);
      chunk.copyTo(raw);
      const desc = meta && meta.decoderConfig && meta.decoderConfig.description;
      if (desc && !avcC) avcC = new Uint8Array(desc instanceof ArrayBuffer ? desc : desc.buffer.slice(desc.byteOffset, desc.byteOffset + desc.byteLength));
      // An encoder that gave no avcC with its first picture sends Annex B: turn it into lengths, and take the SPS/PPS from it.
      if (annexB == null) annexB = !avcC;
      if (annexB && !avcC) avcC = avcCFromAnnexB(raw);
      samples.push({ data: annexB ? annexBToLengths(raw) : raw, time: chunk.timestamp, key: chunk.type === 'key' });
    },
    error: e => { fail = e; },
  });
  enc.configure(config);
  const us = 1e6 / FPS;
  let slice = performance.now();
  for (let i = 0; i < frames; i++) {
    if (fail) break;
    if (cancelled()) { try { enc.close(); } catch (e) { /* closed */ } return 'cancelled'; }
    draw(ctx, i);
    const vf = new VideoFrame(out, { timestamp: Math.round(i * us), duration: Math.round(us) });
    enc.encode(vf, { keyFrame: i % (FPS * 2) === 0 });
    vf.close();
    // A few pictures at a time (as many as fit in SLICE_MS, at least one), then the screen shows its next picture:
    // the replay on screen follows along smoothly instead of in jumps. The encoder catches up meanwhile.
    if (performance.now() - slice >= SLICE_MS || enc.encodeQueueSize > 6) {
      if (onProgress) onProgress((i + 1) / frames);
      await afterPaint();
      while (enc.encodeQueueSize > 6 && !fail) await new Promise(r => setTimeout(r, 4));
      slice = performance.now();
    }
  }
  if (!fail) { try { await enc.flush(); } catch (e) { fail = e; } }
  try { enc.close(); } catch (e) { /* closed */ }
  if (fail || !avcC || samples.length < frames * 0.9) return null;
  samples.sort((a, b) => a.time - b.time);
  return new Blob([muxMp4({ width: W, height: H, avcC, samples, frameUs: us })], { type: 'video/mp4' });
}

/** MediaRecorder: shows each picture at its moment in real time and records the canvas. */
function recordLive(ctx, out, frames, draw, { onProgress, cancelled }) {
  const type = recorderType();
  if (!type) return Promise.resolve(null);
  const parts = [];
  const rec = new MediaRecorder(out.captureStream(FPS), { mimeType: type.mime, videoBitsPerSecond: 4000000 });
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  return new Promise(res => {
    let shown = -1, timer = 0;
    const t0 = performance.now();
    const step = () => {
      // The picture for this moment (a slow phone skips some pictures, never time).
      const i = Math.min(frames - 1, Math.floor((performance.now() - t0) * FPS / 1000));
      if (cancelled()) { clearInterval(timer); rec.onstop = null; try { rec.stop(); } catch (e) { /* stopped */ } res('cancelled'); return; }
      if (i !== shown) { draw(ctx, i); shown = i; if (onProgress) onProgress(i / frames); }
      if ((performance.now() - t0) * FPS / 1000 >= frames) {
        clearInterval(timer);
        rec.onstop = () => res(new Blob(parts, { type: type.mime.split(';')[0] }));
        try { rec.stop(); } catch (e) { res(null); }
      }
    };
    draw(ctx, 0); shown = 0;
    rec.start(1000);
    timer = setInterval(step, 1000 / FPS / 2);
  });
}

/**
 * Makes a video of [frames] pictures at FPS, each drawn by [draw](ctx, index). Resolves to {blob, ext},
 * null when this browser can't, or 'cancelled'. [opts.onProgress](0..1), [opts.cancelled]() -> true to stop.
 */
export async function makeVideo(frames, draw, opts = {}) {
  const o = { onProgress: opts.onProgress, cancelled: opts.cancelled || (() => false) };
  const out = document.createElement('canvas');
  out.width = W; out.height = H;
  const ctx = out.getContext('2d');
  // How long making the video takes on this phone (Firebase Performance, app only).
  const t = stats.startTrace('replay_video');
  const done = (blob, encoder) => {
    t.attr({ encoder, result: blob === 'cancelled' ? 'cancelled' : blob ? 'ok' : 'failed' });
    t.stop({ frames, kb: blob && blob.size ? Math.round(blob.size / 1024) : 0 });
    return blob;
  };
  if (hasCodecs() && !opts.live) {
    try {
      const blob = await encodeMp4(ctx, out, frames, draw, o);
      if (blob === 'cancelled') return done(blob, 'webcodecs');
      if (blob) { done(blob, 'webcodecs'); return { blob, ext: 'mp4' }; }
    } catch (e) { /* fall back to recording */ }
  }
  const type = recorderType();
  const blob = done(await recordLive(ctx, out, frames, draw, o), 'recorder');
  return blob && blob !== 'cancelled' ? { blob, ext: type.ext } : blob;
}

/**
 * Puts the video where the player can keep it. Resolves to {text, kept}: a short sentence for the note line, and
 * where it was kept (the app's folder, or true for a download or the share sheet's Save), '' when it wasn't.
 */
export async function saveVideo(blob, name) {
  if (isApp) {
    const where = await saveFile(blob, name);
    stats.track('replay_saved', { how: 'save', ok: !!where, kind: String(blob.type || '').split(';')[0] });
    return where ? { text: `Saved to ${where}.`, kept: where } : { text: "Couldn't save the video.", kept: '' };
  }
  const file = typeof File === 'function' ? new File([blob], name, { type: blob.type }) : null;
  const touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
  // Phones: the share sheet has "Save Video"; computers: a normal download.
  if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return { text: 'Video ready.', kept: true }; } catch (e) { if (e && e.name === 'AbortError') return { text: '', kept: '' }; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.hidden = true;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return { text: 'Video saved to your downloads.', kept: true };
}

/**
 * Shares the video with [words] (the puzzle's "Try this" line and link): the phone's share sheet with the file
 * (app: saved first, unless [kept] says it already is, then the sheet), else a download. Resolves like saveVideo.
 */
export async function shareVideo(blob, name, { words = '', kept = '' } = {}) {
  if (isApp) {
    const where = kept || await saveFile(blob, name);
    if (!kept) stats.track('replay_saved', { how: 'share', ok: !!where, kind: String(blob.type || '').split(';')[0] });
    if (!where) return { text: "Couldn't save the video.", kept: '' };
    return { text: shareSaved(words) ? (kept ? 'Shared.' : `Saved to ${where}.`) : `Saved to ${where}, but sharing didn't open.`, kept: where };
  }
  const file = typeof File === 'function' ? new File([blob], name, { type: blob.type }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: words || 'My Fenceline timelapse' }); return { text: 'Shared.', kept }; } catch (e) { if (e && e.name === 'AbortError') return { text: '', kept }; }
  }
  return kept ? { text: 'Already saved.', kept } : saveVideo(blob, name);
}
