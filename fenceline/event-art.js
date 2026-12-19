// Each event's scene (Michael, 2026-12-05: "each event needs more visuals... to make the event look like a real
// event"): a small drawn picture with the event's name lettered into it, on top of its page. Pure SVG text, drawn in
// code like everything else; a soft wobble filter gives the lines their pencil look. One function per look, so a
// scene is easy to redraw or swap: SCENES[look](c) returns what is inside the 320 x 116 picture, c the colours.
// An event names its look in event-list.js (or Remote Config); a new look needs a release.
import { EV_LOOKS } from './event-packs.js';
import { put, flake, star } from './event-glyph.js';

const DAY = { ink: '#4A4641', red: '#B5372C', green: '#4F8A5B', gold: '#D9A12B', blue: '#3F6FA5', snow: '#FDFCF8', pale: '#FBF6EA', moon: '#FBF3D9' };
const NIGHT = { ink: '#E8DFD0', red: '#F08A7A', green: '#8FBF82', gold: '#F2C45A', blue: '#A9CCF0', snow: '#DCE3EC', pale: '#3A352E', moon: '#F2E6B8' };
/** Each look's own colours: the scene's ground and the colour its name is lettered in. */
const LOOKS = {
  giftwrap: { day: { bg: '#F8E8C4', name: '#B5372C' }, night: { bg: '#3B3024', name: '#F08A7A' } },
  winter: { day: { bg: '#DCE8F2', name: '#3F6FA5' }, night: { bg: '#1E2A3C', name: '#A9CCF0' } },
};

// The later events bring their own (event-packs.js): three colours of their own (a, b, d) beside the shared ones,
// where the name goes, and a scene drawn mostly from the event's own little drawings.
for (const [key, l] of Object.entries(EV_LOOKS)) LOOKS[key] = { day: l.day, night: l.night };

const hatch = (id, col, bg) => `<pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="${bg}"/><line x1="1" y1="0" x2="1" y2="5" stroke="${col}" stroke-width="2.1"/></pattern>`;
/** A wrapped present: a hatched box with a ribbon down it and a bow on top. */
function present(x, y, w, h, fill, ribbon, ink) {
  const mx = x + w / 2;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${fill})"/><rect x="${mx - 4}" y="${y}" width="8" height="${h}" fill="${ribbon}" stroke="none"/>`
    + `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none"/>`
    + `<path d="M${mx} ${y} C${mx - 14} ${y - 12} ${mx - 16} ${y + 1} ${mx} ${y} C${mx + 14} ${y - 12} ${mx + 16} ${y + 1} ${mx} ${y}" fill="${ribbon}" stroke="${ink}"/>`;
}
/** A pine: three hatched tiers on a short trunk. */
function pine(x, base, s, c) {
  let out = `<path d="M${x} ${base} v${-6 * s}" />`;
  for (let i = 0; i < 3; i++) { const w = (15 - i * 3.6) * s, top = base - (6 + 11 + i * 9) * s, bot = base - (6 + i * 8) * s; out += `<path d="M${x - w} ${bot} L${x} ${top} L${x + w} ${bot} Z" fill="url(#evh-green)"/>`; }
  return out.replace('<path', `<path stroke="${c.ink}"`);
}

export const SCENES = {
  /** Gift wrap: bunting over a row of presents. */
  giftwrap(c) {
    const at = t => [4 + 312 * t, 12 + 4 * 26 * t * (1 - t) + 2 * t]; // the string's sag
    const flags = [];
    for (let i = 0; i < 9; i++) {
      const [x, y] = at((i + 0.8) / 10.2), col = ['evh-red', 'evh-green', 'evh-gold'][i % 3];
      flags.push(`<path d="M${(x - 7).toFixed(1)} ${(y - 0.5).toFixed(1)} L${(x + 7).toFixed(1)} ${(y + 0.5).toFixed(1)} L${x.toFixed(1)} ${(y + 15).toFixed(1)} Z" fill="url(#${col})"/>`);
    }
    return `<path d="M4 12 Q160 40 316 14" fill="none" stroke-width="1.8"/>${flags.join('')}`
      + present(188, 62, 50, 46, 'evh-red', c.gold, c.ink) + present(234, 74, 36, 34, 'evh-green', c.snow, c.ink) + present(268, 52, 40, 56, 'evh-gold', c.red, c.ink)
      + present(10, 84, 28, 24, 'evh-green', c.gold, c.ink)
      + star(170, 84, 6, c.gold) + star(152, 58, 4, c.gold) + star(60, 96, 4.5, c.gold);
  },
  /** Winter: a cabin on a snowy hill, pines, a pale moon and a few flakes. */
  winter(c) {
    return `<circle cx="270" cy="27" r="13" fill="${c.moon}"/>`
      + `<path d="M-2 98 C40 70 86 64 140 78 S236 96 322 68 V120 H-2 Z" fill="${c.snow}"/>`
      + `<path d="M40 100 C90 92 150 96 210 102" fill="none" stroke-opacity=".35"/>`
      + `<rect x="14" y="70" width="34" height="22" fill="url(#evh-red)"/><rect x="27" y="78" width="9" height="14" fill="${c.gold}"/>`
      + `<path d="M8 71 L31 54 L54 71 Z" fill="${c.snow}"/><path d="M42 52 C38 46 46 43 42 37 C39 33 44 30 43 27" fill="none" stroke-opacity=".6"/>`
      + pine(214, 92, 1.15, c) + pine(244, 98, 0.85, c) + pine(292, 84, 1, c)
      + [[72, 22, 4], [196, 34, 4.5], [236, 16, 3.5], [160, 60, 3.5], [300, 44, 3], [118, 60, 3]].map(([x, y, r]) => flake(x, y, r, c.blue)).join('')
      + [[58, 40], [140, 26], [184, 58], [222, 50], [100, 46]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="none" stroke="${c.blue}" stroke-width="1.2"/>`).join('');
  },
};
for (const [key, l] of Object.entries(EV_LOOKS)) {
  // [k.g]: one of the event's own drawings at (x, y), [size] times as big, turned, filled with [fill].
  SCENES[key] = c => l.scene(c, { g: (name, x, y, size = 1, turn = 0, fill = c.pale) => `<g stroke-width="${(1.5 / size).toFixed(2)}">${put(l.glyphs[name], x, y, size, turn, c.ink, fill)}</g>` });
}
/** Where each look letters the event's name: [x, y, size]. */
const NAME_AT = { giftwrap: [20, 76, 34], winter: [84, 40, 34], ...Object.fromEntries(Object.entries(EV_LOOKS).map(([key, l]) => [key, l.at])) };

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/** The scene of [look] with [name] lettered in, as SVG markup that fills its box's width (320 x 116; [small]: the left 150 for a ticket). */
export function sceneSvg(look, name, night = false, { small = false } = {}) {
  const key = SCENES[look] ? look : 'giftwrap';
  const c = { ...(night ? NIGHT : DAY), ...(night ? LOOKS[key].night : LOOKS[key].day) };
  const [nx, ny, size0] = NAME_AT[key];
  // A name longer than the one the scene was drawn for (event-year.js names the joined events) is lettered smaller, to
  // fit the room that one had (at least 270: size times letters).
  const room = EV_LOOKS[key] && EV_LOOKS[key].name ? Math.max(270, size0 * EV_LOOKS[key].name.length) : Infinity;
  const size = Math.min(size0, Math.floor(room / Math.max(1, String(name).length)));
  const view = small ? '170 0 150 116' : '0 0 320 116';
  // Two scenes can be on one screen (home's tickets): each look's patterns, filter and clip get ids of their own.
  const uniq = t => t.replace(/evh-[a-z]+|evwobble|evclip/g, m => `${m}-${key}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" class="evscene" role="img" aria-label="${esc(name)}" preserveAspectRatio="xMidYMid slice">`
    + uniq(`<defs>${hatch('evh-red', c.red, c.pale)}${hatch('evh-green', c.green, c.pale)}${hatch('evh-gold', c.gold, c.pale)}${c.a ? hatch('evh-a', c.a, c.pale) + hatch('evh-b', c.b, c.pale) + hatch('evh-d', c.d, c.pale) : ''}`
    + `<filter id="evwobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.4"/></filter>`
    + `<clipPath id="evclip"><rect width="320" height="116" rx="9"/></clipPath></defs>`
    + `<g clip-path="url(#evclip)"><rect width="320" height="116" fill="${c.bg}"/>`
    + `<g filter="url(#evwobble)" stroke="${c.ink}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${SCENES[key](c)}</g>`)
    + (small ? '' : `<text x="${nx}" y="${ny}" font-size="${size}" fill="${c.name}" style="font-family:var(--hand)">${esc(name)}</text>`)
    + `</g></svg>`;
}
