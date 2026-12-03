// A private room's pass, and who was invited to a room (Michael, 2026-12-02: a typed code needs the host's OK,
// an invite link goes straight in). The pass is a short random text the host makes (room.js Room.pass). It rides in
// the room's invite link (&k=...) and seated players get it too, so their links work. Friends invited from the
// Friends page have no link: the host lets them in by their friend key instead. Kept here, by room code, so the
// share buttons and the friends code don't each need the room handed to them.
const passes = new Map();   // room code -> pass
const invited = new Map();  // room code -> Set of friend keys this phone invited
const MAX = 20;             // rooms remembered (one visit to the app rarely has more than a few)
const code = (c) => String(c || '').toLowerCase();
const keep = (map, k, v) => { map.delete(k); map.set(k, v); if (map.size > MAX) map.delete(map.keys().next().value); };

export const PASS_RE = /^[a-z0-9]{8}$/;
export function notePass(room, pass) { if (PASS_RE.test(pass || '') && passes.get(code(room)) !== pass) keep(passes, code(room), pass); }
export const passFor = (room) => passes.get(code(room)) || '';
export function noteInvited(room, friendKey) { const c = code(room); if (!invited.has(c)) keep(invited, c, new Set()); invited.get(c).add(friendKey); }
export const wasInvited = (room, friendKey) => !!friendKey && !!invited.get(code(room))?.has(friendKey);
