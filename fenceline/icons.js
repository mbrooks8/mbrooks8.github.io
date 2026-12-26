// Little pencil doodle icons (inline SVG, drawn with currentColor unless a colour is given).
const NS = 'http://www.w3.org/2000/svg';

const PATHS = {
  undo: 'M9 6 L4 11 L9 16 M4 11 H14 C18 11 20 13.5 20 16.5 C20 19 18 21 15 21 H11',
  redo: 'M15 6 L20 11 L15 16 M20 11 H10 C6 11 4 13.5 4 16.5 C4 19 6 21 9 21 H13',
  pen: 'M4 20 L5 15 L16 4 L20 8 L9 19 Z M14 6 L18 10',
  x: 'M6 6 L18 18 M18 6 L6 18',
  draw: 'M4 19 C7 13 10 18 13 12 C15 8 18 9 20 5 M18 4.5 L20.5 4.5 L20.5 7',
  bulb: 'M9.5 18 h5 M10.5 21 h3 M12 3 C8.5 3 6 5.7 6 9 C6 11.2 7.2 12.6 8.3 13.6 C9 14.3 9.3 15 9.3 16 H14.7 C14.7 15 15 14.3 15.7 13.6 C16.8 12.6 18 11.2 18 9 C18 5.7 15.5 3 12 3 Z',
  eye: 'M2.5 12 C5 7.6 8.3 5.6 12 5.6 C15.7 5.6 19 7.6 21.5 12 C19 16.4 15.7 18.4 12 18.4 C8.3 18.4 5 16.4 2.5 12 Z M12 12 m-2.8 0 a2.8 2.8 0 1 0 5.6 0 a2.8 2.8 0 1 0 -5.6 0',
  people: 'M9 7.5 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M3 20 C3 16.5 5.7 14.5 9 14.5 C12.3 14.5 15 16.5 15 20 M16.5 6.5 m-2.3 0 a2.3 2.3 0 1 0 4.6 0 a2.3 2.3 0 1 0 -4.6 0 M16 13.5 C19 13.5 21 15.2 21 18.5',
  me: 'M12 8 m-3.6 0 a3.6 3.6 0 1 0 7.2 0 a3.6 3.6 0 1 0 -7.2 0 M4.5 20.5 C4.5 16.6 7.8 14.4 12 14.4 C16.2 14.4 19.5 16.6 19.5 20.5',
  chart: 'M5 20 V12 M11 20 V6 M17 20 V14 M3 20.5 H21',
  letter: 'M3.5 6.5 H20.5 V18 H3.5 Z M3.5 6.8 L12 13.2 L20.5 6.8',
  // A real cog with eight teeth (Michael, 2026-12-26: the one before it looked like a sun).
  gear: 'M10.0 5.7L10.1 2.6L13.9 2.6L14.0 5.7L15.1 6.2L17.3 4.0L20.0 6.7L17.8 8.9L18.3 10.0L21.4 10.1L21.4 13.9L18.3 14.0L17.8 15.1L20.0 17.3L17.3 20.0L15.1 17.8L14.0 18.3L13.9 21.4L10.1 21.4L10.0 18.3L8.9 17.8L6.7 20.0L4.0 17.3L6.2 15.1L5.7 14.0L2.6 13.9L2.6 10.1L5.7 10.0L6.2 8.9L4.0 6.7L6.7 4.0L8.9 6.2ZM15.2 12a3.2 3.2 0 1 1-6.4 0a3.2 3.2 0 1 1 6.4 0Z',
  book: 'M3.5 5.5 C6.5 4.3 9.5 4.5 12 6.3 C14.5 4.5 17.5 4.3 20.5 5.5 V19.5 C17.5 18.3 14.5 18.5 12 20.3 C9.5 18.5 6.5 18.3 3.5 19.5 Z M12 6.3 V20.3',
  bag: 'M5.5 8 H18.5 L19.5 20.5 H4.5 Z M9 8 V6.5 C9 4.8 10.3 3.5 12 3.5 C13.7 3.5 15 4.8 15 6.5 V8 M9 12 C9 13.8 10.3 15 12 15 C13.7 15 15 13.8 15 12',
  hash: 'M10 4 L8 20 M16.5 4 L14.5 20 M4.5 9 H20 M4 15 H19.5',
  share: 'M17 5.5 m-2.5 0 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0 M6.5 12 m-2.5 0 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0 M17 18.5 m-2.5 0 a2.5 2.5 0 1 0 5 0 a2.5 2.5 0 1 0 -5 0 M8.8 10.8 L14.7 6.8 M8.8 13.2 L14.7 17.2',
  restart: 'M5.2 13 A7 7 0 1 0 7.5 6.5 M4.5 3.5 V8.5 H9.5',
  picture: 'M4 5 L20 4.5 L20.4 19 L3.8 19.5 Z M4.6 16.8 L9.2 11.4 L12.8 15.4 L15.4 12.8 L19.8 17 M15.6 8.6 m-1.3 0 a1.3 1.3 0 1 0 2.6 0 a1.3 1.3 0 1 0 -2.6 0',
  flag: 'M6 21 V4 M6 4.6 C8.6 3.2 10.8 5.6 13.4 4.8 C15.4 4.2 17 3.9 19 4.6 V12.6 C17 11.9 15.4 12.2 13.4 12.8 C10.8 13.6 8.6 11.2 6 12.6',
  eraser: 'M4 15.5 L12.5 7 L19 13.5 L13 19.5 H8 Z M8.5 11 L15 17.5 M13 19.5 H20',
  sun: 'M12 12 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M12 2.5 v2.2 M12 19.3 v2.2 M2.5 12 h2.2 M19.3 12 h2.2 M5.3 5.3 l1.6 1.6 M17.1 17.1 l1.6 1.6 M5.3 18.7 l1.6 -1.6 M17.1 6.9 l1.6 -1.6',
  moon: 'M19 14.5 A7.5 7.5 0 1 1 9.5 5 A6 6 0 0 0 19 14.5 Z',
  sprig: 'M5 21 C9 16 12 11 18 4 M8.3 17 C6.2 15.2 6 12.8 7.6 11.2 C9.3 12.8 9.6 15.2 8.3 17 Z M11.3 13 C9.6 10.9 9.8 8.5 11.6 7.2 C13 9 12.9 11.4 11.3 13 Z M10 15 C12.6 16.4 15 16 16.4 14.2 C14.6 12.6 12 13 10 15 Z M13.4 10.4 C16 11.6 18.3 11 19.5 9 C17.6 7.6 15.2 8.2 13.4 10.4 Z',
  // The daily streak (Michael, 2026-12-04: "an actual fire icon"; it was a candle): a flame with a small one inside, shaded a little so it reads at 16 px.
  flame: 'M12 2.5 C12.4 6.2 17.6 8.6 17.6 14.2 C17.6 18.4 15.2 21.5 12 21.5 C8.8 21.5 6.4 18.6 6.4 14.8 C6.4 12.4 7.3 10.6 8.6 9.4 C8.8 11 9.5 12 10.6 12.3 C10 8.6 10.4 5.2 12 2.5 Z M12 21.5 C10.4 21.5 9.6 20.2 9.6 18.8 C9.6 17.2 11 16.2 12 14.4 C13 16.2 14.4 17.2 14.4 18.8 C14.4 20.2 13.6 21.5 12 21.5 Z',
  umbrella: 'M3.5 12 C4 7 7.7 4 12 4 C16.3 4 20 7 20.5 12 C19 10.8 17.2 10.8 15.8 12 C14.4 10.8 13.2 10.6 12 11.8 C10.8 10.6 9.6 10.8 8.2 12 C6.8 10.8 5 10.8 3.5 12 Z M12 11.8 V18.5 C12 20.2 10 20.4 9.6 19',
  arrow: 'M5 12 H19 M13 6 L19 12 L13 18',
  back: 'M15 5 L8 12 L15 19',
  next: 'M9 5 L16 12 L9 19',
  tiles: 'M4 5 H10.5 V11 H4 Z M13.5 5 H20 V11 H13.5 Z M4 14 H10.5 V20 H4 Z M13.5 14 H20 V20 H13.5 Z',
  info: 'M12 12 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M12 11 V17 M12 7.6 v.3',
  dots: 'M5 12 h.5 M12 12 h.5 M19 12 h.5',
  clock: 'M12 12 m-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M12 7.5 V12 L15.2 14.2',
  lock: 'M6 11 H18 V20.5 H6 Z M8.5 11 V8 C8.5 5.6 10 4 12 4 C14 4 15.5 5.6 15.5 8 V11 M12 14.5 V17',
  check: 'M5 12.5 L10 17.5 L19 6.5',
  heart: 'M12 19.5 C7 15.6 4 12.8 4 9.3 C4 6.8 5.9 5 8.2 5 C9.8 5 11.2 5.9 12 7.3 C12.8 5.9 14.2 5 15.8 5 C18.1 5 20 6.8 20 9.3 C20 12.8 17 15.6 12 19.5 Z',
  dice: 'M6.5 4.5 H17.5 C18.6 4.5 19.5 5.4 19.5 6.5 V17.5 C19.5 18.6 18.6 19.5 17.5 19.5 H6.5 C5.4 19.5 4.5 18.6 4.5 17.5 V6.5 C4.5 5.4 5.4 4.5 6.5 4.5 Z M8.6 8.6 h.4 M15 8.6 h.4 M11.8 12 h.4 M8.6 15.4 h.4 M15 15.4 h.4',
  snowflake: 'M12 3.5 V20.5 M4.6 7.75 L19.4 16.25 M19.4 7.75 L4.6 16.25',
  star: 'M12 3.5 L14.4 9 L20.3 9.4 L15.8 13.2 L17.2 19 L12 15.9 L6.8 19 L8.2 13.2 L3.7 9.4 L9.6 9 Z',
  tint: 'M5 5 H19 V19 H5 Z M5 12.5 L12.5 5 M5 19 L19 5 M11.5 19 L19 11.5',
  sketch: 'M5 5 h3 M11 5 h3 M17 5 h2 v1 M19 9 v3 M19 15 v4 h-1 M15 19 h-3 M9 19 h-3 M5 19 v-2 M5 14 v-3 M5 8 v-3',
  guess: 'M8 8.5 C8 4.8 16 4.8 16 8.8 C16 11.6 12 11.8 12 15 M12 19 v.4',
  invite: 'M10 7.5 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M4 20 C4 16.5 6.7 14.5 10 14.5 C11.5 14.5 12.8 14.9 13.8 15.6 M18 13 V20 M14.5 16.5 H21.5',
  ping: 'M12 12 m-2 0 a2 2 0 1 0 4 0 a2 2 0 1 0 -4 0 M12 12 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0 M12 12 m-9.5 0 a9.5 9.5 0 1 0 19 0',
  leave: 'M14 4 H19 V20 H14 M10 8 L6 12 L10 16 M6 12 H16',
  newp: 'M12 5 V19 M5 12 H19',
  download: 'M12 4 V15 M7 10.5 L12 15.5 L17 10.5 M5 20 H19',
  play: 'M8 5 L19 12 L8 19 Z',
  // A video to watch for something (an ad's reward: the Shop's free points, 2x points, a hint): a little screen with a
  // shaded play mark and its stand (Michael, 2026-12-15: "a symbol that more clearly shows that they can watch an ad").
  ad: 'M4.5 4.5 H19.5 Q21.5 4.5 21.5 6.5 V15 Q21.5 17 19.5 17 H4.5 Q2.5 17 2.5 15 V6.5 Q2.5 4.5 4.5 4.5 Z M10 8.2 L15.4 10.75 L10 13.3 Z M9 20.5 H15 M12 17 V20.5',
  pause: 'M8.5 5.5 V18.5 M15.5 5.5 V18.5',
  pinch: 'M10 14 L4 20 M4 15.5 V20 H8.5 M14 10 L20 4 M15.5 4 H20 V8.5',
  paste: 'M9 4 H15 V7 H9 Z M7 5.5 H5 V21 H19 V5.5 H17 M8.5 13 H15.5 M8.5 17 H13',
};

/** An icon as an SVG element. [width] is the stroke width in a 24-unit box. */
export function icon(name, size = 24, color = 'currentColor', width = 1.8) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', PATHS[name] || '');
  p.setAttribute('fill', name === 'flame' ? color : 'none'); p.setAttribute('stroke', color);
  if (name === 'flame') { p.setAttribute('fill-opacity', '.28'); p.setAttribute('fill-rule', 'evenodd'); }
  p.setAttribute('stroke-width', name === 'dots' ? 3.2 : width);
  p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
  s.append(p);
  if (name === 'ad') { // the play mark shaded in, so it reads as "play a video" at a glance
    const t = document.createElementNS(NS, 'path');
    t.setAttribute('d', 'M10 8.2 L15.4 10.75 L10 13.3 Z'); t.setAttribute('fill', color); t.setAttribute('stroke', 'none');
    s.append(t);
  }
  return s;
}
