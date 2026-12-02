// Proof that a room's host holds the room secret (Room.key in room.js; net.js asks for it).
//
// Anyone can take a host id ("fenceline-v1-<room>-<term>") on the public signalling server. So before a player
// who is already in the room follows a host, it sends PROVE with a one-time text, and the host must answer PROOF:
// a keyed hash (HMAC-SHA-256, the room secret is the key) of the room, the term, the asker's own connection id
// and that text. The term and the asker's id are in it so a go-between can't fetch the answer from the real host.
// Phones that don't know PROVE ignore it (room.js drops unknown messages).

export const PROVE = 'PROVE\t';
const PROOF = 'PROOF\t';
/** How long a host gets to answer, once the line is open. */
const PROVE_MS = 4000;

const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function roomProof(key, roomId, term, asker, nonce) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(['fenceline-host', roomId, term, asker, nonce].join('\n')))));
}

/** Host: answers a PROVE message [text] that came in on [conn]. */
export async function giveProof(conn, room, text) {
  const nonce = String(text).slice(PROVE.length);
  if (!room || !room.isHost || !room.key || !nonce || nonce.length > 64) return;
  const mac = await roomProof(room.key, room.roomId, room.term, conn.peer, nonce).catch(() => '');
  try { if (mac && conn.open) conn.send(PROOF + mac); } catch (_) { /* the line closed */ }
}

/** Player: asks the host on [conn] (just dialed, for [term]) to prove itself. [me] is our own connection id. Resolves true or false. */
export async function askProof(conn, key, roomId, term, me) {
  const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
  const want = await roomProof(key, roomId, term, me, nonce).catch(() => null);
  if (!want) return false;
  return new Promise((resolve) => {
    const done = (v) => { clearTimeout(t); conn.off('data', hear); conn.off('close', lost); resolve(v); };
    const hear = (d) => { if (typeof d === 'string' && d.startsWith(PROOF)) done(d.slice(PROOF.length) === want); };
    const lost = () => done(false);
    const t = setTimeout(lost, PROVE_MS);
    conn.on('data', hear); conn.on('close', lost);
    try { conn.send(PROVE + nonce); } catch (_) { done(false); }
  });
}
