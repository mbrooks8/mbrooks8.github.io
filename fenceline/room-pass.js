// A private room's pass, and who was invited to a room (Michael, 2026-12-02: a typed code needs the host's OK,
// an invite link goes straight in). The pass is a short random text the host makes (room.js Room.pass). It rides in
// the room's invite link (&k=...) and seated players get it too, so their links work. Friends invited from the
// Friends page have no link: the host lets them in by their friend key instead, and every phone tells the room whom it
// invited (INV, as a tag), so the host of the moment knows about the other players' invites too. Kept here, by room code, so the
// share buttons and the friends code don't each need the room handed to them.
const passes = new Map();   // room code -> pass
const invited = new Map();  // room code -> Set of tags (inviteTag) of the friends this phone invited
const MAX = 20;             // rooms remembered (one visit to the app rarely has more than a few)
const code = (c) => String(c || '').toLowerCase();
const keep = (map, k, v) => { map.delete(k); map.set(k, v); if (map.size > MAX) map.delete(map.keys().next().value); };

export const PASS_RE = /^[a-z0-9]{8}$/;
export function notePass(room, pass) { if (PASS_RE.test(pass || '') && passes.get(code(room)) !== pass) keep(passes, code(room), pass); }
export const passFor = (room) => passes.get(code(room)) || '';
/** A short tag for "friend [friendKey] was invited to [room]": what phones in a room tell each other, so a friend's key never goes to people who aren't their friends. */
export function inviteTag(room, friendKey) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const ch of `${code(room)}\n${friendKey}`) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
let hearer = null;
/** fn(room code, tag) each time this phone invites a friend (net.js tells the room, so whoever hosts lets them in). One at a time. */
export function onInvite(fn) { hearer = fn; }
export function noteInvited(room, friendKey) {
  const c = code(room), tag = inviteTag(c, friendKey);
  if (!invited.has(c)) keep(invited, c, new Set());
  invited.get(c).add(tag);
  if (hearer) { try { hearer(c, tag); } catch (_) { /* the room went away */ } }
}
export const wasInvited = (room, friendKey) => !!friendKey && !!invited.get(code(room))?.has(inviteTag(room, friendKey));
/** The tags of everyone this phone invited to [room]. */
export const invitesFor = (room) => [...(invited.get(code(room)) || [])];
