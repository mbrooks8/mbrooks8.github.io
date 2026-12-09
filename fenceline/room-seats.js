// Seats in a room: how a phone is known again, and which seat a newcomer gets (room.js uses these).
//
// A phone says its own id (the install id) only to the host, in HELLO. Everyone else is told a seat tag: a short
// one-way hash of the room code and that id (LOBBY's id field, which older phones keep and pass on as it is). Any
// later host can still tell the same phone coming back (it hashes the HELLO's id and compares), but a copied tag
// can't be said back as an id, so nobody can walk into someone else's seat with it (Michael's review, j3).
// A name never gives a seat back on its own: a name match only makes the host's note say "Sam is back!" (j2).

/** A seat tag: '~' and 16 hex digits. */
export const TAG = /^~[0-9a-f]{16}$/;

/** SHA-256 of a short text, as hex (sync: the room answers a HELLO at once; no crypto.subtle needed). */
export function sha256(text) {
  const bytes = [...new TextEncoder().encode(String(text))];
  const k = [], h = [];
  const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
  for (let n = 2, found = 0; found < 64; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (found < 8) h[found] = frac(Math.sqrt(n));
    k[found++] = frac(Math.cbrt(n));
  }
  const bits = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 255);
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  const w = new Array(64);
  for (let off = 0; off < bytes.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = (bytes[off + 4 * i] << 24) | (bytes[off + 4 * i + 1] << 16) | (bytes[off + 4 * i + 2] << 8) | bytes[off + 4 * i + 3];
    for (let i = 16; i < 64; i++) {
      const s0 = ror(w[i - 15], 7) ^ ror(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = ror(w[i - 2], 17) ^ ror(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + k[i] + w[i]) | 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
  }
  return h.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

/** The seat tag of the phone with install id [id] in room [room] ('' for no id). */
export function seatTag(room, id) {
  const raw = String(id || '').slice(0, 24);
  return raw ? '~' + sha256(`fenceline-seat\n${String(room || '').toLowerCase()}\n${raw}`).slice(0, 16) : '';
}

/** A LOBBY's id field as this phone keeps it: a tag stays, a bare id (from a host on an older release) is hashed. */
export const keptTag = (room, v) => (!v ? null : TAG.test(v) ? v : seatTag(room, v));

/** Names everyone has by default (no name set): they never tell one player from another. */
const DEFAULT_NAMES = /^(player|host|a friend|friend( \d+)?)$/;
/** A name to match a returning player by, for the host's note only ('' for blank or default names). */
export function sameName(s) {
  const n = String(s || '').trim().toLowerCase();
  return !n || DEFAULT_NAMES.test(n) ? '' : n;
}

/**
 * The seat for a newcomer when no seat is free (a full room): the one away the longest ([seenAt]: when each seat was
 * last here), never [me] and never one that finished this round ([finished]: seats). -1 when there is none.
 */
export function awaySeat({ names, away, seenAt, me, finished }) {
  let best = -1;
  for (let i = 0; i < names.length; i++) {
    if (i === me || names[i] == null || !away[i] || finished.has(i)) continue;
    if (best < 0 || seenAt[i] < seenAt[best]) best = i;
  }
  return best;
}
