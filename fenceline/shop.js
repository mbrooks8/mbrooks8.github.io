// The Me card (the Me icon on the home row): your numbers on top (solved, streak, points), then tabs:
// History (history.js), Pencils, and Paper and pings. The shelves are the store and the wardrobe in one:
// spend points on paper, ping emoji and pencils, and tap one you own to use it. Solo and co-op use your pencil; co-op uses the host's paper; versus your own.
// In the Play Store app only, a Buy tab sells points packs and Remove ads through Google Play (purchases.js).
// Everywhere else (web, iPhone, testers) it doesn't show.
import { el, text, button, chip, sk, dialog, theme, applyTheme, onThemeChange } from './ui.js';
import { icon } from './icons.js';
import { historyRows } from './history.js';
import { leaderboardsOn, showLeaderboards, signInToGames, watchGamesAuth } from './leaderboards.js';
import { store } from './store.js';
import { pencilColor, pencilLine, pencilFx, pencilAccent } from './sketch.js';
import { drawFx, isAnimated } from './linefx.js';
import { BACKGROUNDS, PING_PACKS, PENCIL_GOODS, canBuy, goodById } from './cosmetics.js';
import { motifPreview, tileSize, MOTIFS } from './stationery.js';
import { POINT_PACKS, REMOVE_ADS, buyOn, canRemoveAds, adsRemoved, prices, buy as buyFromPlay, restore, onPurchase } from './purchases.js';

const num = n => n.toLocaleString('en-US');

/** A wavy pencil scribble in pencil [i]'s colour (the dashes and dots of its line style are in the players list). */
export function scribble(i) {
  const c = el('canvas', { 'aria-hidden': 'true', style: 'width:44px;height:30px;display:block' });
  requestAnimationFrame(() => {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(44 * dpr); c.height = Math.round(30 * dpr);
    const ctx = c.getContext('2d');
    const col = pencilColor(i, theme.night), fx = pencilFx(i), accent = pencilAccent(i);
    const pts = [[6, 22], [12, 8], [18, 20], [24, 8], [30, 18], [38, 9]];
    const draw = t => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, 44, 30);
      for (let k = 0; k + 1 < pts.length; k++) {
        if (fx) drawFx(ctx, fx, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], col, 3.4, i * 9 + k, t, accent, theme.night);
        else pencilLine(ctx, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], col, 3.4, i * 9 + k, 2);
      }
    };
    draw(null);
    // Moving lines move here too (a few small pictures, about 18 frames a second, only while they are on screen).
    const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isAnimated(fx) && !calm) { const tick = () => { if (!c.isConnected) return; draw(performance.now()); setTimeout(tick, 55); }; tick(); }
  });
  return c;
}

export const paperSample = bg => {
  const pal = { ...theme.pal, ...((theme.night ? bg.night : bg.day) || {}) };
  const m = bg.motif && MOTIFS[bg.motif];
  const doodle = !m ? '' : m.grid ? `${motifPreview(bg.motif, theme.night)} 0 0 / ${tileSize(bg.motif) / 3}px repeat, ` : `${motifPreview(bg.motif, theme.night)} center / 40px 27px no-repeat, `;
  return el('span', { class: 'paperprev', 'aria-hidden': 'true', style: { background: `${doodle}repeating-linear-gradient(transparent 0 7px, ${pal.ruling} 7px 8px), ${pal.paper}` } });
};

/** [tab]: 'history' (default), 'pencils', 'paper' (paper and pings) or 'buy' (Play Store app only). */
export function meDialog(onDone, tab = 'history') {
  let d, selected = '', busy = false;
  const col = el('div', { class: 'col' });
  const refreshTheme = () => { applyTheme(); onThemeChange.forEach(f => f()); };
  const canBuyPoints = buyOn();
  if (tab === 'buy' && !canBuyPoints) tab = 'pencils';
  if (tab === 'pings') tab = 'paper';

  /** One thing on a shelf: its picture, its name, and what it costs (or "yours"). */
  const good = (id, picture, name, { inUse = false, onUse = null, showName = true } = {}) => {
    const g = goodById(id);
    const owned = !g || store.owned.includes(id);
    const b = el('button', { type: 'button', class: 'good' + (inUse ? ' sel' : ''), 'aria-pressed': inUse || (id && id === selected) ? 'true' : 'false',
      'aria-label': `${name}, ${owned ? 'yours' : g.price + ' points'}` },
      picture, ...(showName ? [el('span', { class: 'gname', text: name })] : []), el('span', { class: 'gprice', text: owned ? (inUse ? 'in use' : 'yours') : String(g.price) }));
    b.addEventListener('click', () => {
      if (owned) { if (onUse) onUse(); selected = ''; } else selected = id === selected ? '' : id;
      build();
    });
    return inUse || (id && id === selected) ? sk(b, { kind: 'ring', stroke: 'accent' }) : b;
  };

  const shelf = () => {
    if (tab === 'pencils') {
      const plain = [0, 1, 2, 3, 4];
      return el('div', { class: 'shelf' },
        ...plain.map(i => good('', scribble(i), ['Terracotta', 'Indigo', 'Ochre', 'Rose', 'Graphite'][i], { inUse: store.pencil === i, onUse: () => { store.pencil = i; refreshTheme(); } })),
        ...PENCIL_GOODS.map(p => good(p.id, scribble(p.pencil), p.name, { inUse: store.pencil === p.pencil, onUse: () => { store.pencil = p.pencil; refreshTheme(); } })));
    }
    if (tab === 'buy') return packShelf();
    return el('div', { class: 'shelf' }, ...BACKGROUNDS.map(b => good(b.price ? 'bg-' + b.id : '', paperSample(b), b.name,
      { inUse: store.background === b.id, onUse: () => { store.background = b.id; refreshTheme(); } })));
  };
  const pingShelf = () => {
    // Ping sets have no names on show: the emoji say it. The one in use is the set you bring to a game.
    return el('div', { class: 'shelf pings' }, ...PING_PACKS.map(p => good(p.price ? 'pings-' + p.id : '',
      el('span', { class: 'glyphs', 'aria-hidden': 'true', text: p.kinds.map(k => k.glyph).join(' ') }), p.name,
      { inUse: store.pingPack === p.id, onUse: () => { store.pingPack = p.id; }, showName: false })));
  };

  /** Buy tab: the five points packs (prices from Play), Remove ads, and a way to ask Play again. */
  const packShelf = () => {
    const price = prices();
    return el('div', { class: 'shelf' }, ...POINT_PACKS.filter(p => price[p.id]).map(p => {
      const b = el('button', { type: 'button', class: 'good', 'aria-pressed': p.id === selected ? 'true' : 'false', 'aria-label': `${num(p.points)} points, ${price[p.id]}` },
        el('span', { class: 'gname', text: num(p.points) }), el('span', { class: 'gprice', text: 'points' }), el('span', { class: 'gname', text: price[p.id] }));
      b.addEventListener('click', () => { selected = p.id === selected ? '' : p.id; build(); });
      return p.id === selected ? sk(b, { kind: 'ring', stroke: 'accent' }) : b;
    }));
  };

  /** Play's sheet for a pack or Remove ads. The points arrive by themselves (purchases.js), then the store redraws. */
  const fromPlay = async id => {
    if (busy) return;
    busy = true; build();
    const r = await buyFromPlay(id);
    busy = false;
    if (r === 'ok') selected = '';
    note = r === 'pending' ? 'Waiting for the payment to go through.' : r === 'error' ? 'That didn\'t work. Try again in a moment.' : '';
    build();
  };
  let note = '';

  /** Three numbers on top: solved (with the split as small text), the daily streak, and points. */
  const stat = (n, k, s) => el('div', {}, el('div', { class: 'n' }, n), el('div', { class: 'k', text: k }), el('div', { class: 's', text: s || ' ' }));
  const numbers = () => {
    const by = ['EASY', 'MEDIUM', 'HARD'].map(dd => store.solved(dd));
    return el('div', { class: 'stat3' },
      stat(String(by[0] + by[1] + by[2]), 'solved', ['easy', 'medium', 'hard'].map((w, i) => (by[i] ? `${by[i]} ${w}` : '')).filter(Boolean).join(' · ')),
      stat(el('span', { style: 'display:inline-flex;align-items:center' }, icon('candle', 22, 'var(--hint)'), String(store.dailyStreak)), 'streak', `best ${store.bestStreak}`),
      stat(num(store.points), store.points === 1 ? 'point' : 'points', `${num(store.balance)} to spend`));
  };
  // Leaderboards (Google Play Games, Android app only).
  // Signed in: the Leaderboards button. Not signed in (said no, or it failed): a quiet way to opt back in.
  const lb = el('div', { class: 'gap8' });
  if (leaderboardsOn()) watchGamesAuth((on, asking) => {
    lb.replaceChildren(on
      ? button('Leaderboards', () => showLeaderboards(), { size: 18, kind: 'outline', icon: 'chart' })
      : button(asking ? 'Signing in…' : 'Sign in to Play Games', () => { if (!asking) signInToGames(); }, { size: 17, kind: 'link' }));
  });

  const build = () => {
    const tabs = [['history', 'History'], ['pencils', 'Pencils'], ['paper', 'Paper and pings'], ...(canBuyPoints ? [['buy', 'Buy']] : [])];
    const kids = [
      numbers(),
      ...(leaderboardsOn() ? [lb] : []),
      el('div', { class: 'metabs' + (tabs.length > 3 ? ' four' : '') }, ...tabs.map(([k, label]) =>
        chip(label, tab === k, () => { tab = k; selected = ''; note = ''; build(); }, { size: 15 }))),
    ];
    if (tab === 'history') { kids.push(...historyRows(() => d.close())); col.replaceChildren(...kids); return; }
    kids.push(shelf());
    if (tab === 'paper') kids.push(el('hr', { class: 'divider' }), pingShelf());
    const g = selected ? goodById(selected) : null;
    if (tab === 'buy') {
      const pack = POINT_PACKS.find(p => p.id === selected);
      if (pack) {
        const b = button(`Buy ${num(pack.points)} points · ${prices()[pack.id] || ''}`, () => fromPlay(pack.id), { size: 19, kind: 'primary' });
        b.classList.toggle('dim', busy);
        kids.push(el('div', { class: 'gap8' }, b));
        if (pack.extra) kids.push(text(`Includes ${num(pack.extra)} extra.`, { size: 15, color: 'inkSoft', cls: 'center' }));
      }
      if (canRemoveAds()) kids.push(el('div', { class: 'gap8 center' }, button(`Remove ads · ${prices()[REMOVE_ADS]}`, () => fromPlay(REMOVE_ADS), { size: 17, kind: 'outline' })));
      else if (adsRemoved()) kids.push(text('No ads. Thank you!', { size: 15, color: 'inkSoft', cls: 'center' }));
      if (note) kids.push(text(note, { size: 15, color: 'inkSoft', cls: 'center' }));
      kids.push(el('div', { class: 'gap8 center' }, button('Restore purchases', () => { restore(); note = 'Asked Google Play again.'; build(); }, { size: 15, kind: 'link' })));
      kids.push(text('Bought points stay on this phone.', { size: 14, color: 'inkSoft', cls: 'center' }));
    } else if (g) {
      const can = canBuy(g.id, store.balance, store.owned);
      const buy = button(g.kind === 'pings' ? `Buy · ${g.price}` : `Buy ${g.name} · ${g.price}`, () => { if (store.buy(g.id)) { selected = ''; if (g.kind === 'pencil') store.pencil = PENCIL_GOODS.find(p => p.id === g.id).pencil; if (g.kind === 'background') store.background = g.id.slice(3); if (g.kind === 'pings') store.pingPack = g.id.slice(6); refreshTheme(); build(); } }, { size: 19, kind: 'primary' });
      buy.classList.toggle('dim', !can.ok);
      kids.push(el('div', { class: 'gap8' }, buy));
      if (!can.ok && can.why === 'short') kids.push(text(`${can.need} more points. Finish a puzzle to earn them.`, { size: 15, color: 'inkSoft', cls: 'center' }));
    } else {
      // One quiet line per shelf (what the wardrobe used to say).
      kids.push(text(tab === 'paper' ? 'Tap one of yours to use it. Co-op uses the host’s paper, and you bring your ping set.'
        : 'Tap one of yours to use it. Friends with the same pencil get another line pattern.', { size: 15, color: 'inkSoft', cls: 'center' }));
    }
    col.replaceChildren(...kids);
  };
  build();
  const off = onPurchase(() => { if (col.isConnected) build(); });
  d = dialog(col, { onClose: () => { off(); if (onDone) onDone(); } });
  return d;
}
