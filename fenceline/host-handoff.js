// Handing hosting on (net.js uses this): a host whose app goes off screen mid-game steps down at once, and the
// helpers that tell a host that closed from one that only slept.
//
// A phone that is closed (swiped away, the tab shut) can't be counted on to say goodbye: the page is gone before
// anything is sent. But it always goes off screen first, and that moment is reliable. So the host of a game in
// progress hands hosting on right then (YIELD, then the same LEFT a leaving host sends, which every version
// follows), and stays in the room as a player. If the app was only off screen for a moment, nothing is lost:
// they are still playing, someone else hosts. Everyone's own moves are kept through the change (coop-board.js).

/** A host leaving or stepping down keeps its lines open at most this long, so its goodbye (LEFT) gets there first. */
export const BYE_MS = 1500;

const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/** True if this phone hosts a started game with someone else connected, is off screen, and hasn't stepped down this time away. */
export function shouldStepDown(link) {
  const room = link.room;
  return !!room && !link.closed && !link.stepping && !link.stepped && !visible()
    && room.isHost && room.started && !!room.current && room.peerPlayer.size > 0 && !!link.hostPeer;
}

/**
 * Host, off screen in a started game: hands hosting to the lowest seat still here and stays as a player.
 * Once per time away, so two phones in two pockets don't pass it back and forth.
 */
export async function stepDown(link) {
  if (!shouldStepDown(link)) return false;
  const room = link.room;
  const others = [...new Set(room.peerPlayer.values())].filter((p) => p !== room.me && !room.away[p]);
  if (!others.length) return false;
  link.stepping = true; link.stepped = true;
  try {
    const next = Math.min(...others), me = room.me;
    for (const pp of [...room.knockIds.keys()]) room.endKnock(pp); // our own asks to join die with our hosting
    room.broadcast({ t: 'YIELD', player: me, to: next }); // (and who is next, so everyone who reached us agrees, n8) newer phones: "I am still here, only not hosting" (older ones ignore it)
    room.broadcast({ t: 'LEFT', player: me });  // every phone: the next seat hosts now
    const conns = [...link.conns.values()], hostPeer = link.hostPeer;
    link.conns.clear(); link.hostPeer = null;
    clearInterval(link.healTimer);
    if (link.listing) { link.listing.close(); link.listing = null; }
    room.isHost = false; room.stepped = me; room.hostSeat = next; room.waitingFor = next;
    room.peerPlayer.clear(); room.pending.clear(); room.removedPeers.clear();
    link.emit('onHostMoving', room, me, next);
    link.emit('onLobby', room);
    await waitSent(conns, BYE_MS);
    for (const c of conns) try { c.close(); } catch (_) {}
    try { if (hostPeer) hostPeer.destroy(); } catch (_) {}
    if (link.closed || room.isHost) return true;
    await link.ensurePeer();
    if (link.closed || room.isHost || link.hostConn || room.waitingFor !== next) return true;
    link.findHost(room.term + 1);
    return true;
  } finally { link.stepping = false; }
}

/** Resolves once every connection has handed over what it was given to send (or after [ms]), then a breath more for it to travel. */
export function waitSent(conns, ms) {
  const end = Date.now() + ms;
  const queued = (c) => { const dc = c.dataChannel; return (dc && dc.readyState === 'open' && dc.bufferedAmount > 0) || (c._buffer && c._buffer.length > 0); };
  return new Promise((resolve) => {
    const check = () => { if (Date.now() >= end || !conns.some(queued)) setTimeout(resolve, Math.min(250, Math.max(0, end - Date.now()))); else setTimeout(check, 50); };
    check();
  });
}

/**
 * How long a line that looks broken (no word from the other side for some seconds already) is given to mend before
 * it counts as gone. Short: a guest then only dials its host again, and a host that answers is kept.
 */
const ICE_WAIT_MS = 1000;

/**
 * Phones that sleep or lose signal don't always close the channel; watch the connection itself.
 * It also notes how the line was doing last (conn._flIce), so a line that closes while it was fine is known to
 * have been closed by the other side (wasClosed).
 */
export function watchIce(conn, gone) {
  const pc = conn.peerConnection;
  if (!pc) return;
  let t = 0;
  conn._flIce = pc.iceConnectionState;
  pc.addEventListener('iceconnectionstatechange', () => {
    const s = pc.iceConnectionState;
    clearTimeout(t);
    if (s !== 'closed') conn._flIce = s;
    if (s === 'failed' || s === 'closed') gone();
    else if (s === 'disconnected') t = setTimeout(gone, ICE_WAIT_MS);
  });
}

/** True if [conn] ended while the line itself was fine: the other side closed it (its app or page went away), it did not just go quiet. */
export const wasClosed = (conn) => visible() && (conn._flIce === 'connected' || conn._flIce === 'completed');
