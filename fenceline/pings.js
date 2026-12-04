// The little feelings a co-op player can send with a ping: the same seven in every set (cosmetics.js PING_SLOTS).
// The feeling's key goes over the wire with the sender's set; each phone draws it in that set: an emoji (Feelings)
// or a pencil drawing (ping-art.js). An unknown key (a newer app) shows as a plain ping.
import { PING_SLOTS, PING_PACKS } from './cosmetics.js';

/** Every feeling there is. */
export const PING_KINDS = PING_SLOTS;

// Before every set said the same feelings (up to 2026-11-29), each drawing had its own key. Phones that old still send
// them, and a player may have one saved: here is what each meant, and its set.
const OLD = {
  garden: { flower: 'heart', bee: 'thumbs', butterfly: 'cheer', sunflower: 'cheer', mushroom: 'think', ladybug: 'thumbs' },
  critters: { cat: 'heart', dog: 'thumbs', fox: 'think', owl: 'question', frog: 'cheer', sheep: 'oops' },
  sea: { octopus: 'oops', whale: 'cheer', fish: 'thumbs', crab: 'no', shell: 'think', wave: 'heart' },
  kitties: { catlove: 'heart', catlol: 'cheer', catgasp: 'oops', catsad: 'no', catsmug: 'thumbs', paws: 'thumbs' },
  pond: { duck: 'cheer', turtle: 'think', lotus: 'heart', minnow: 'thumbs', snail: 'oops', swan: 'heart' },
};

/** A ping's feeling and set as this app knows them: { kind, pack } ('' for a plain ping, a set this app doesn't have, or the emoji). */
export function pingFrom(kind, pack) {
  const k = String(kind || ''), p = String(pack || '');
  if (PING_SLOTS.some(s => s.key === k)) return { kind: k, pack: PING_PACKS.some(x => x.id === p && x.id !== 'basic') ? p : '' };
  for (const [set, keys] of Object.entries(OLD)) if (Object.prototype.hasOwnProperty.call(keys, k)) return { kind: keys[k], pack: set };
  return { kind: '', pack: '' };
}

/** The emoji for a feeling, or '' for a plain ping or anything unknown. */
export function pingGlyph(key) {
  const k = PING_SLOTS.find(p => p.key === pingFrom(key).kind);
  return k ? k.glyph : '';
}

/** The word for a feeling ("Good"), or '' for a plain ping or anything unknown. */
export function pingWord(key) {
  const k = PING_SLOTS.find(p => p.key === pingFrom(key).kind);
  return k ? k.word : '';
}

/** How big a feeling is on the board, in screen px, for a square [unit] px wide: it grows with the board, but stays between 30 and 52 however far the board is zoomed. */
export const pingSize = unit => Math.max(30, Math.min(52, unit * 0.8));
/** A pencil's line style as a canvas dash pattern, for the ring around a ping of [r] px. */
export const ringDash = (style, r) => (style === 'dashed' ? [r * 0.42, r * 0.3] : style === 'dotted' ? [r * 0.08, r * 0.27] : style === 'zigzag' ? [r * 0.5, r * 0.22, r * 0.12, r * 0.22] : []);

/**
 * Anti-spam for pings. Three pings in any three seconds are free; after that each ping must wait
 * 3 seconds, and after three of those, 5 seconds. Ten quiet seconds start it all over, so someone
 * pinging every few seconds is never held up. [slack] under 1 makes it more forgiving (for pings we receive).
 */
export class PingLimiter {
  constructor(slack = 1) { this.slack = slack; this.reset(); }
  reset() { this.recent = []; this.level = 0; this.gated = 0; this.last = -Infinity; }
  /** True if a ping at [now] (ms) may go; counts it when it does. */
  allow(now) {
    if (now - this.last >= 10000) this.reset();
    this.recent = this.recent.filter(t => t > now - 3000);
    let ok = false;
    if (this.level === 0 && this.recent.length < 3) ok = true;
    else {
      if (this.level === 0) { this.level = 1; this.gated = 0; }
      if (now - this.last >= (this.level === 1 ? 3000 : 5000) * this.slack) {
        ok = true;
        if (++this.gated >= 3 && this.level === 1) { this.level = 2; this.gated = 0; }
      }
    }
    if (ok) { this.recent.push(now); this.last = now; }
    return ok;
  }
}
