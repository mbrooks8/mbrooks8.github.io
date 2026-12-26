// A friend's card (Michael, 2026-12-01: "I should tap on a friend to see their stats. The paper that opens could be their
// paper and the writing can be in their pencil"). Tap a friend's name on the Friends page: a taped card in their paper
// (colour, lines, doodles), their name and numbers written in their pencil's colour, with a stroke of that pencil (its
// line style and special look) under the name. No headings: numbers with one word under each, like the Me tab.
// The numbers come with each hi from that friend's phone (friends.js `st`), so they are as of the last time both
// phones were on; a friend who turned off Settings' Show my numbers to friends shows only their paper and pencil.
import { el, text, button, dialog, theme } from './ui.js';
import { paperColors, pencilColor } from './sketch.js';
import { backgroundById } from './cosmetics.js';
import { motifTile, motifCorner, motifEdge, tileSize } from './stationery.js';
import { pencilCanvas } from './pencil-canvas.js';
import { whenText, sendLink, canWatch, watchFriend } from './friends-ui.js';
import { stickerNode } from './stickers.js';
import { playingText } from './playing-now.js';
import { safetyFoot } from './block-ui.js';

const num = n => (n || 0).toLocaleString('en-US');
const cell = (n, k) => el('div', {}, el('div', { class: 'n' }, n), el('div', { class: 'k', text: k }));

/** Puts friend paper [bgId] on card [card]: its colours, ruled lines and doodles (an unknown id is plain paper). */
export function wearPaper(card, bgId, night = theme.night) {
  const bg = backgroundById(bgId);
  const pal = paperColors(bg, night);
  for (const k of ['paper', 'card', 'ruling', 'paperShade']) card.style.setProperty('--' + k, pal[k]);
  // A friend's dark paper (Blackboard...) on your day screen: the card's words go light too.
  for (const k of ['ink', 'inkSoft']) { if (bg.dark && !night) card.style.setProperty('--' + k, pal[k]); else card.style.removeProperty('--' + k); }
  card.style.color = bg.dark && !night ? pal.ink : '';
  card.style.setProperty('--motifTile', motifTile(bg.motif, night));
  card.style.setProperty('--motifCorner', motifCorner(bg.motif, night));
  card.style.setProperty('--motifEdge', motifEdge(bg.edge, bg.motif, night));
  card.style.setProperty('--motifSize', tileSize(bg.motif) + 'px');
  card.dataset.paper = bg.id;
  return bg;
}

/** What the card says: [f] is a friend from friends.lists() ({ n, p, at, g, here, bg, st, hide }). */
export function friendCardContent(f, now = Date.now()) {
  const col = pencilColor(f.p || 0, theme.night);
  // A gentle stroke of their pencil under the name: its colour, its dashes or dots, its sparkles or vines.
  const stroke = pencilCanvas(f.p || 0, 200, 22, [[6, 14], [60, 10], [120, 13], [194, 9]], { w: 3.6, cls: 'fcstroke' });
  const kids = [
    el('div', { class: 'fcname', text: f.n }),
    stroke,
    text(f.here ? 'here now' : f.at ? `played ${whenText(f.at, now)}` : '', { size: 16, color: 'inkSoft', cls: 'center' }),
  ];
  // What they are playing right now, when their phone says (Michael, 2026-12-04).
  const pl = f.here ? playingText(f.now) : null;
  if (pl) kids.push(el('div', { class: 'fcnow' }, el('div', { text: `${f.n} is ${pl.head}.` }), pl.sub ? el('div', { class: 'fcnowsub', text: pl.sub }) : null));
  const st = f.st;
  let all = null; // the All numbers link; it sits with the card's other quiet link, at the foot
  if (st) {
    // Three numbers in big words; everything else behind All numbers (Michael, 2026-12-26).
    const [e, m, h] = st.s;
    kids.push(el('div', { class: 'stat3 fcnums' }, cell(num(e + m + h), 'solved'), cell(num(st.d), st.d === 1 ? 'day in a row' : 'days in a row'), cell(num(f.g), f.g === 1 ? 'game together' : 'games together')));
    const when = st.at ? whenText(st.at, now) : '';
    const more = el('div', { class: 'col fcmore' });
    all = button('All numbers', () => { all.remove(); more.replaceChildren(
      el('div', { class: 'stat3 statmore fcnums' }, cell(num(e), 'easy'), cell(num(m), 'medium'), cell(num(h), 'hard')),
      el('div', { class: 'stat3 statmore fcnums' }, cell(num(st.b), 'best days in a row'), cell(num(st.pt), st.pt === 1 ? 'point' : 'points'), cell(num(st.a), 'achievements')),
      el('div', { class: 'stat3 statmore fcnums' }, cell(num(st.dl), 'dailies'), cell(num(st.cl), 'clean')),
      ...(when && when !== 'today' ? [text(`as of ${when}`, { size: 14, color: 'inkSoft', cls: 'center' })] : [])); }, { size: 18, kind: 'link' });
    kids.push(more);
  } else {
    kids.push(text(f.hide ? `${f.n} keeps their numbers to themselves.` : 'Their numbers will show up the next time you are both on.', { size: 15, color: 'inkSoft', cls: 'center fcnone' }));
  }
  const box = el('div', { class: 'col friendcol', 'aria-label': `${f.n}’s card` }, ...kids);
  box.style.setProperty('--fpen', col);
  box.stroke = stroke;
  box.links = el('div', { class: 'row fclinks' }, all);
  box.append(box.links);
  return box;
}

/**
 * Opens friend [f]'s card on top of the Friends page, with Invite to play at the bottom (Michael, 2026-12-01: "you can't
 * invite your friends"). [invite](f, show) is friends-ui.js inviteToPlay: it says how it went, and offers the room's link
 * when they can't be reached. [remove](): takes them off your friends; Remove friend, behind the card's quiet Remove or report, asks first, and it
 * is the only place a friend is removed (Michael, 2026-12-04: "friend removal should be from their player card"). Returns { close }.
 */
export function friendCard(f, invite, remove) {
  const box = friendCardContent(f), { links } = box;
  let d = null;
  if (invite) {
    const foot = el('div', { class: 'col fcinvite' });
    const show = (t, room) => foot.replaceChildren(text(t, { size: 15, color: 'inkSoft', cls: 'center' }),
      ...(room ? [button('Send link', () => sendLink(room, n => show(n, '')), { size: 17 })] : []));
    // In a room that can be watched: Watch is the main button, Invite to play the outlined one under it.
    const watch = canWatch(f);
    if (watch) foot.append(button('Watch', () => watchFriend(f), { size: 22, kind: 'primary', icon: 'eye' }));
    foot.append(button('Invite to play', () => invite(f, show), { size: 22, kind: watch ? 'outline' : 'primary' }));
    links.before(foot);
  }
  if (remove) {
    // One quiet link for what is rarely needed: Remove friend, and Report and Block with their line of rules (block-ui.js;
    // Michael, 2026-12-14 and 2026-12-26). Blocking also ends the friendship.
    const foot = el('div', { class: 'col fcremove' });
    const open = button('Remove or report', () => {
      open.remove();
      const top = el('div', { class: 'col fcremove' });
      const quiet = () => top.replaceChildren(button('Remove friend', ask, { size: 18 }));
      const ask = () => top.replaceChildren(text(`Remove ${f.n} from your friends?`, { size: 17, cls: 'center' }),
        el('div', { class: 'row gap14' },
          button('Keep', quiet, { size: 17 }),
          button('Remove', () => { remove(); if (d) d.close(); }, { size: 17 })));
      quiet();
      foot.replaceChildren(top, safetyFoot({ n: f.n, id: f.k, where: 'friend' }, { onBlocked: () => { top.replaceChildren(); const inv = box.querySelector('.fcinvite'); if (inv) inv.remove(); } }));
    }, { size: 18, kind: 'link' });
    links.append(open);
    box.append(foot);
  }
  d = dialog(box, { onClose: () => box.stroke.live(false) });
  const card = box.closest('.card');
  if (card) {
    card.classList.add('friendcard'); const bg = wearPaper(card, f.bg || 'cream');
    const st = stickerNode(f.sk, pencilColor(f.p || 0, theme.night || !!bg.dark), 46, theme.night || !!bg.dark); // their sticker, in their pencil
    if (st) card.append(st);
  }
  box.stroke.live(true); // a moving pencil moves here, as in the Shop (never with reduced motion)
  return d;
}
