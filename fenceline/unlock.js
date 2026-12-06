// Michael's unlock code (2026-12-06; docs/unlock-code.md): a code that makes every cosmetic the Shop knows this phone's
// to wear. Pure: reading and checking a code; store.js keeps the switch (`unlockAll`) and the codes already used.
// - A code is signed. The game holds only the public key below, so nothing in these files (or on the public website)
//   can make one; the private key is on Michael's Mac (`tools/unlock-code.mjs` makes a code with it).
// - A code looks like `FU1-<id>-<last day, YYYYMMDD>-<signature>`. The signature (ECDSA P-256 with SHA-256, 64 bytes
//   in base64url) is over the text before it.
// - It works once on a phone (its id is remembered there) and not after its last day. There is no server, so the
//   same code would still work once on another phone until that day: keep codes to yourself.
// - Unlocking gives nothing but looks: no points, nothing counted, nothing sent anywhere (store.js `owned`).

/** The public key codes are checked with: an uncompressed P-256 point in base64url (`node tools/unlock-code.mjs --new-key`
 *  prints it). Empty: no code works. Changing it ends every code made before. */
export const UNLOCK_KEY = '';

export const UNLOCK_PREFIX = 'FU1';
const SHAPE = /^FU1-([A-Z2-9]{10})-(\d{8})-([A-Za-z0-9_-]{86})$/;

const fromB64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

/** The parts of a code that has the right shape (spaces and line breaks from a paste are dropped), or null. */
export function codeParts(text) {
  const m = SHAPE.exec(String(text || '').replace(/\s+/g, ''));
  return m ? { id: m[1], last: `${m[2].slice(0, 4)}-${m[2].slice(4, 6)}-${m[2].slice(6)}`, signed: `FU1-${m[1]}-${m[2]}`, sig: m[3] } : null;
}

/**
 * Checks a typed code on [day] ('YYYY-MM-DD') against the ids already [used] on this phone.
 * Returns { ok: true, id } or { ok: false, why: 'shape' | 'used' | 'late' | 'sign' }.
 */
export async function readCode(text, { day, used = [], key = UNLOCK_KEY } = {}) {
  const c = codeParts(text);
  if (!c) return { ok: false, why: 'shape' };
  try {
    const k = await crypto.subtle.importKey('raw', fromB64(key), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const good = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, fromB64(c.sig), new TextEncoder().encode(c.signed));
    if (!good) return { ok: false, why: 'sign' };
  } catch (e) { return { ok: false, why: 'sign' }; }
  if (used.includes(c.id)) return { ok: false, why: 'used' };
  if (!day || day > c.last) return { ok: false, why: 'late' };
  return { ok: true, id: c.id };
}
