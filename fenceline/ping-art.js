// The animal ping feelings, drawn as pencil line art in the player's own pencil: its colour and its line style
// (solid, dashed, dotted, zigzag), so in co-op everyone can tell whose ping it is, colour or not.
// The drawings themselves are in ping-doodles.js; the Feelings pack keeps its emoji.
// One shared SVG filter gives every line a slight wobble and the pencil's grainy texture.
import { ART } from './ping-doodles.js';
import { icon } from './icons.js';
import { pingGlyph } from './pings.js';

const FILTER = '<filter id="p" x="-8%" y="-8%" width="116%" height="116%">' +
  '<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>' +
  '<feDisplacementMap in="SourceGraphic" in2="n" scale=".55" xChannelSelector="R" yChannelSelector="G" result="w"/>' +
  '<feTurbulence type="fractalNoise" baseFrequency="2.6" numOctaves="1" seed="9" result="t"/>' +
  '<feColorMatrix in="t" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.1 1.3" result="m"/>' +
  '<feComposite in="w" in2="m" operator="in"/></filter>';

// A line style as an SVG dash pattern, in the drawing's 24-unit box.
const DASH = { dashed: '2.2 1.5', dotted: '.1 1.5', zigzag: '2.4 1.1 .1 1.1' };

/** True when [key] is a pencil drawing (the Feelings pack and unknown keys aren't). */
export const hasPingArt = key => Object.prototype.hasOwnProperty.call(ART, key);

/** The drawing as a standalone SVG document, in pencil [color] with line [style], shaded on [paper]. */
export function pingSvg(key, color, style = 'solid', paper = '#F5EDDC') {
  const body = ART[key]
    .replace(/="C"/g, `="${color}"`)
    .replace(/fill="T"/g, `fill="${color}" fill-opacity=".2"`)
    .replace(/fill="D"/g, `fill="${color}" fill-opacity=".55"`)
    .replace(/="P"/g, `="${paper}"`);
  const dash = DASH[style] ? ` stroke-dasharray="${DASH[style]}"` : '';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96">' + FILTER +
    `<g filter="url(#p)" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"${dash}>` + body + '</g></svg>';
}

const urls = new Map();
/** A data: URL for the drawing (made once for each key, pencil and paper). */
export function pingUrl(key, color, style, paper) {
  const id = [key, color, style, paper].join('|');
  if (!urls.has(id)) urls.set(id, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pingSvg(key, color, style, paper)));
  return urls.get(id);
}

const images = new Map();
/** The drawing as a loaded picture for the board's canvas, or null while it loads (or if there is none). */
export function pingImage(key, color, style, paper) {
  if (!hasPingArt(key)) return null;
  const url = pingUrl(key, color, style, paper);
  let img = images.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    images.set(url, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

/** A small <img> of the drawing for menus (the picker, the store, the wardrobe). */
export function pingPicture(key, color, style, paper, size = 28) {
  const img = document.createElement('img');
  img.className = 'pingart'; img.alt = ''; img.width = size; img.height = size;
  img.src = pingUrl(key, color, style, paper);
  return img;
}

/** A feeling for buttons and menus: the drawing in pencil [look] ({ color, style, paper }, see ui.js myLook), the emoji, or plain ping rings. */
export function pingMark(key, look, size = 28) {
  if (hasPingArt(key)) return pingPicture(key, look.color, look.style, look.paper, size);
  const g = pingGlyph(key);
  if (!g) return icon('ping', size);
  const span = document.createElement('span');
  span.className = 'glyph'; span.textContent = g;
  return span;
}
