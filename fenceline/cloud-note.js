// A short taped note when this phone's progress was joined with another phone's (cloud.js 'fenceline-restored', kind
// 'joined'). A new phone or a reinstall that only gets its progress back shows nothing: the progress is simply there and
// home opens (kind 'back'; Michael, 2026-12-14, SAV-16). It never asks anything: joining loses nothing, so there is
// nothing to choose. It floats at the top right like the join notes, so it never covers the board,
// and leaves on OK or after a while.
import { el, chip, sk } from './ui.js';
import { pause, signal } from './testing.js';

export const RESTORE_WORDS = {
  joined: 'Added your progress from your other phone.',
};
const SHOW_FOR = 12000;

let box = null;
function show(kind) {
  const words = RESTORE_WORDS[kind];
  if (!words || typeof document === 'undefined') return;
  if (box) box.remove();
  const done = () => { if (box === wrap) { box.remove(); box = null; } };
  const wrap = el('div', { class: 'knocks cloudnote' },
    sk(el('div', { class: 'knockcard', role: 'status' },
      el('div', { class: 'knocktitle', text: words }),
      el('div', { class: 'row gap6 voterow' }, chip('OK', false, done, { size: 15 }))), { stroke: 'inkSoft', width: 1.6 }));
  box = wrap;
  document.body.append(wrap);
  setTimeout(done, pause(SHOW_FOR));
  signal('cloud-note');
}

if (typeof window !== 'undefined') window.addEventListener('fenceline-restored', (e) => show(e && e.detail && e.detail.kind));
