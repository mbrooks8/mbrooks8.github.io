// The note after a refund was taken back (refunds.js, docs/refunds.md): one taped line on home, once, never in a game.
// Also when the check runs: a few seconds after start, and each time the game comes back on screen (Play Store app).
import { isApp } from './native.js';
import { el, chip, sk } from './ui.js';
import { pause, signal } from './testing.js';
import { checkRefunds, waitingNote, refundNoteText } from './refunds.js';

const SHOW_FOR = 15000;

/** Shows the note for refunds taken back since it was last seen, if any. Returns whether it showed. */
export function showRefundNote() {
  if (typeof document === 'undefined' || document.querySelector('.refundnote') || !waitingNote().n) return false;
  const note = waitingNote(true);
  const done = () => wrap.remove();
  const wrap = el('div', { class: 'knocks cloudnote refundnote' },
    sk(el('div', { class: 'knockcard', role: 'status' },
      el('div', { class: 'knocktitle', text: refundNoteText(note) }),
      el('div', { class: 'row gap6 voterow' }, chip('OK', false, done, { size: 15 }))), { stroke: 'inkSoft', width: 1.6 }));
  document.body.append(wrap);
  setTimeout(done, pause(SHOW_FOR));
  signal('refund-note');
  return true;
}

/** Starts the checks; the note waits until [onHome] says home is up with nothing over it. */
export function startRefunds(onHome) {
  if (!isApp) return;
  const go = async () => { await checkRefunds(); if (onHome()) showRefundNote(); signal('refunds-done'); };
  setTimeout(go, pause(5000));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') go(); });
}
