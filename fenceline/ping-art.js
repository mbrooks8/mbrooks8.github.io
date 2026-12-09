// The themed ping sets, drawn as pencil line art in the player's own pencil: its colour and its line style
// (solid, dashed, dotted, zigzag and four more), so in co-op everyone can tell whose ping it is, colour or not.
// Every set draws the same feelings (cosmetics.js PING_SLOTS); the drawings are in ping-doodles.js. Feelings keeps its emoji.
// One shared SVG filter gives every line a slight wobble and a little of the pencil's grain (light, so small faces stay clear).
import { ART } from './ping-doodles.js';
import { icon } from './icons.js';
import { pingGlyph } from './pings.js';

const FILTER = '<filter id="p" x="-8%" y="-8%" width="116%" height="116%">' +
  '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>' +
  '<feDisplacementMap in="SourceGraphic" in2="n" scale=".4" xChannelSelector="R" yChannelSelector="G" result="w"/>' +
  '<feTurbulence type="fractalNoise" baseFrequency="2.6" numOctaves="1" seed="9" result="t"/>' +
  '<feColorMatrix in="t" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -.7 1.25" result="m"/>' +
  '<feComposite in="w" in2="m" operator="in"/></filter>';

// A line style as an SVG dash pattern, in the drawing's 24-unit box. Gentle on purpose (2026-12-04): short gaps, so a
// dotted pencil's drawing still reads, yet a friend's ping on the board can be told from yours without colour.
const DASH = { dashed: '3 1.7', dotted: '.9 1.7', zigzag: '3 1.6 .5 1.6', longdash: '5 1.3', dashdot: '2.6 1.3 .3 1.3', double: '.5 .9 .5 2.2', ticks: '1.6 .8 .4 .8' };


export const SET_FILL = { garden: '#F2A0BE', critters: '#E8A65C', sea: '#6FB4E0', kitties: '#F0B860', pond: '#7CC49A', cosmos: '#9C8AD6', woods: '#B8925A', songbirds: '#E8C25A', crabs: '#E8826A', hedgehogs: '#C49A6C', penguins: '#8FB0D0', ducklings: '#F2D060', sunflowers: '#F2C040', squirrels: '#D08A50', reindeer: '#C8A070' };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** True when set [pack] draws feeling [key] (Feelings, unknown sets and unknown keys don't). */
export const hasPingArt = (pack, key) => own(ART, pack || '') && own(ART[pack], key || '');

/** Set [pack]'s drawing of feeling [key] as a standalone SVG document, in pencil [color] with line [style], shaded on [paper]. */
export function pingSvg(pack, key, color, style = 'solid', paper = '#F5EDDC') {
  const body = ART[pack][key]
    .replace(/="C"/g, `="${color}"`)
    .replace(/fill="T"/g, SET_FILL[pack] ? `fill="${SET_FILL[pack]}" fill-opacity=".5"` : `fill="${color}" fill-opacity=".2"`) // the set's own colour inside, the player's pencil for the lines
    .replace(/fill="D"/g, `fill="${color}" fill-opacity=".55"`)
    .replace(/="P"/g, `="${paper}"`);
  const dash = DASH[style] ? ` stroke-dasharray="${DASH[style]}"` : '';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">' + FILTER +
    `<g filter="url(#p)" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"${dash}>` + body + '</g></svg>';
}

const urls = new Map();
/** A data: URL for the drawing (made once for each key, pencil and paper). */
export function pingUrl(pack, key, color, style, paper) {
  const id = [pack, key, color, style, paper].join('|');
  if (!urls.has(id)) urls.set(id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pingSvg(pack, key, color, style, paper)));
  return urls.get(id);
}

const images = new Map();
/** The drawing as a loaded picture for the board's canvas, or null while it loads (or if there is none). */
export function pingImage(pack, key, color, style, paper) {
  if (!hasPingArt(pack, key)) return null;
  const url = pingUrl(pack, key, color, style, paper);
  let img = images.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    images.set(url, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** A small <img> of the drawing for menus (the picker, the store). */
export function pingPicture(pack, key, color, style, paper, size = 28) {
  const img = document.createElement('img');
  img.className = 'pingart'; img.alt = ''; img.width = size; img.height = size;
  img.src = pingUrl(pack, key, color, style, paper);
  return img;
}

/** A feeling for buttons and menus: set [pack]'s drawing in pencil [look] ({ color, style, paper }, see ui.js myLook), the emoji, or plain ping rings. */
export function pingMark(key, look, size = 28, pack = '') {
  if (hasPingArt(pack, key)) return pingPicture(pack, key, look.color, look.style, look.paper, size);
  const g = pingGlyph(key);
  if (!g) return icon('ping', size);
  const span = document.createElement('span');
  span.className = 'glyph'; span.textContent = g;
  return span;
}

/** What stands in for pingMark(...) until it is drawn (a shelf far down the Shop, lazy-pic.js): a drawing's empty box of
 *  the same size, or the mark itself where it is no drawing (an emoji, the rings). */
export function pingHolder(key, look, size = 28, pack = '') {
  if (!hasPingArt(pack, key)) return pingMark(key, look, size, pack);
  const img = document.createElement('img');
  img.className = 'pingart'; img.alt = ''; img.width = size; img.height = size;
  return img;
}
