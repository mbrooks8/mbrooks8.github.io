// The first cards of a first launch, before The goal (LRN-15, LRN-16; Michael 2026-12-03).
// 1. "Hi! What do you go by?": a name field, Continue, and a quiet Maybe later. The name is the same one the Me tab and
//    rooms use (store.playerName: 20 letters at most, never a rude word, words.js). A player who already has a name is
//    not asked, and closing the card any way keeps the name they had ("Player" in the app).
// 2. Android app only: what the game's notifications are (the three kinds in CLAUDE.md, nothing else), and whether to
//    turn them on. Yes asks the phone and turns the daily reminder on if it agrees (daily-remind.js); friends' invites
//    and news follow the phone's permission by themselves (invite-push.js). No thanks or Back leaves everything off.
//    Either answer counts as the daily reminder's one-time ask, so home doesn't ask again after the first daily.
// Each card shows once, on the first launch only, on plain paper: nothing else is on show yet (the home page under it is
// covered, and so are home's bar and buttons: a Play button under the card closed it, audit 7 f1), and the first lesson
// opens when the last card closes. The name card has no ×: Maybe later is its way out (audit 7 f3).
import { store } from './store.js';
import * as stats from './stats.js';
import { rude, RULES } from './words.js';
import { shouldAsk, answerAsk } from './daily-remind.js';
import { syncPush } from './invite-push.js';
import { el, text, button, dialog, sk } from './ui.js';
import { icon } from './icons.js';

/** The card's backdrop becomes plain paper, so nothing shows behind it. */
const cover = box => { box.closest('.overlay').classList.add('firstpage'); document.body.classList.add('firstcards'); };
/** The card closed: home's bar and buttons may show again (the next card hides them again at once). */
const uncover = () => document.body.classList.remove('firstcards');

/** Shows the card, then calls [then] once however it closes (Continue, Maybe later, ×, Back). */
export function askName(then) {
  let d, named = false;
  const input = el('input', { class: 'codein namein', type: 'text', placeholder: 'Your name', 'aria-label': 'Your name', maxlength: '20', autocomplete: 'nickname', spellcheck: 'false', enterkeyhint: 'done' });
  const note = text('', { size: 14, color: 'error', cls: 'center namenote' });
  // The rules line shows only when a name is refused (audit 7 f3): the first screen is a hello, not a warning.
  const rules = text(RULES, { size: 15, color: 'inkSoft', cls: 'namerules' });
  rules.hidden = true;
  const go = () => {
    const v = input.value.trim();
    if (rude(v)) { note.textContent = 'Try another name.'; rules.hidden = false; return; }
    if (v) { store.playerName = v; named = true; }
    d.close();
  };
  input.addEventListener('input', () => { note.textContent = ''; rules.hidden = true; });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  const box = el('div', { class: 'col hello' },
    text('Hi! What do you go by?', { size: 22 }),
    el('div', { class: 'gap8' }, sk(el('div', { class: 'field' }, input), { kind: 'under', stroke: 'inkSoft' }), note),
    text('Friends see this name when you play together.', { size: 15, color: 'inkSoft' }),
    rules,
    el('div', { class: 'gap14' }, button('Continue', go, { size: 18, kind: 'primary' })),
    el('div', { class: 'gap8' }, button('Maybe later', () => d.close(), { size: 16, kind: 'link' })),
  );
  d = dialog(box, { closeX: false, onClose: () => { uncover(); stats.track('name_ask', { named: named ? 1 : 0 }); then(); } });
  cover(box);
}

/** Android app, when the daily reminder was never asked about: says what the notifications are and asks. Then [then]. */
export function askNotify(then) {
  if (!shouldAsk()) { then(); return; }
  let d, answered = false;
  const answer = yes => {
    if (answered) return;
    answered = true;
    stats.track('notify_offer', { answer: yes ? 'yes' : 'no' });
    if (yes) store.pushAsked = true; // the Friends page's own question is answered too
    answerAsk(yes).then(() => syncPush()); // the phone's own question shows over the next card
    d.close();
  };
  const row = (pic, words) => el('div', { class: 'hellorow' }, icon(pic, 30, 'var(--accent)'), el('span', { text: words }));
  const box = el('div', { class: 'col hello' },
    text('Can we send you a note now and then?', { size: 24 }),
    el('div', { class: 'gap8 hellorows' }, row('sun', 'When the daily puzzle is ready'), row('people', 'When a friend asks you to play'), row('letter', 'A little news sometimes')),
    el('div', { class: 'gap14' }, button('Yes please', () => answer(true), { size: 21, kind: 'primary' })),
    el('div', { class: 'gap8' }, button('No thanks', () => answer(false), { size: 21, kind: 'outline' })),
  );
  // No ×: No thanks is the way out, as large as Yes (Michael's pick, 2026-12-26).
  d = dialog(box, { closeX: false, onClose: () => { uncover(); answer(false); then(); } });
  cover(box);
}

/** The first launch's cards in order: the name (unless there is one), then notifications (Android app), then [then]. */
export function hello(then) {
  const next = () => askNotify(then);
  if (store.playerName) next(); else askName(next);
}
