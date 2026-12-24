// Keeping an online room whole when hosting moves (methods of net.js's Link, moved here to keep net.js small):
// the host that mends links to phones that were away (heal), a host that finds a newer host of its own room and joins
// it bringing its fences (joinHost: a room split in two comes back together), a host that took over only because its
// own line broke looking back for the older host (lookBack), and taking over hosting (becomeHost / joinTaken).
import { loadPeerJS, openPeer } from './peer-open.js';

export const PREFIX = 'fenceline-v1-';
export const hostId = (room, term) => `${PREFIX}${room}-${term}`;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const visible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
/**
 * A phone that took over hosting only because its own line to the host broke (the host was still there) looks back
 * for that older host this long, while nobody has joined it, and goes back to it: the room splits in two otherwise.
 */
const LOOK_BACK_MS = 60000;
const LOOK_BACK_EVERY_MS = 4000;
/** How long a guest waits for the next host to show up before trying the one after. */
const FIND_HOST_MS = 12000;
/** How long a guest keeps trying its host (with the app open) before deciding the host has left. */
const HOST_GRACE_MS = 10000;
/** A watcher (room-watch.js) can't take over, so it looks this long for the next host before it gives up. */
const WATCH_GRACE_MS = 45000;
/** The same, when the service says the host's id is gone (its app closed or lost the internet, it did not just sleep). */
const HOST_GONE_MS = 1500;
/** The same, when the host's side closed the line itself (its page went away): one quick look for it, no more. */
const HOST_CLOSED_MS = 2000;
/**
 * While waiting for the next host: once the service says nobody holds its id and it has had this long to take it,
 * it isn't coming (its app closed too), so the next seat is tried at once instead of after FIND_HOST_MS.
 */
const FIND_GONE_MS = 3000;

/** Link methods (net.js puts them on Link.prototype). */
export const hosting = {
  startHealing() {
    clearInterval(this.healTimer);
    this.healTimer = setInterval(() => {
      const r = this.room;
      if (visible() && r && r.isHost && r.players.some((p) => p !== r.me && r.away[p])) this.heal();
      if (visible()) this.keepListed();
    }, 10000);
  },

  async heal() {
    const room = this.room;
    if (this.healing || this.closed || !room || !room.isHost) return;
    this.healing = true;
    try {
      if (!(await this.ensurePeer())) return;
      // A host that never got its own id (someone else took it first) looks at its own term too.
      const mine = !!this.hostPeer && !this.hostPeer.destroyed;
      const got = await this.dialNewest(room.roomId, room.term + (mine ? 1 : 0), room.term + 3, 4000);
      if (!got) return;
      if (this.closed || !room.isHost) { try { got.conn.close(); } catch (_) {} return; }
      // Someone hosts a newer term: the others moved on while we were away. Join them.
      this.joinHost(got);
    } finally { this.healing = false; }
  },

  /**
   * Host: another phone hosts this room ([got]: its line, and its term). Stop hosting and play in its room, bringing
   * every fence our board has that theirs lacks (onMerged; coop-board.js carryAll): the two halves of a split room
   * each drew, and neither half's fences may go.
   */
  joinHost(got) {
    const room = this.room;
    clearInterval(this.lookTimer); this.lookTimer = 0;
    for (const c of this.conns.values()) try { c.close(); } catch (_) {}
    this.conns.clear();
    const hp = this.hostPeer; this.hostPeer = null;
    try { if (hp) hp.destroy(); } catch (_) {}
    if (this.listing) { this.listing.close(); this.listing = null; }
    room.isHost = false; room.term = got.t; room.waitingFor = -1;
    for (const pp of [...room.knockIds.keys()]) room.endKnock(pp); // our own asks to join die with our hosting
    room.peerPlayer.clear(); room.pending.clear();
    this.emit('onMerged', room);
    this.attachHost(got.conn);
    this.emit('onLobby', room);
  },

  /**
   * Host that took over only because its own line to the last host broke ([older]: that host's term): while nobody
   * has joined us, look for that host now and then, and go back to its room if it is still on (joinHost). The older
   * host looks for us too (heal); whoever finds the other first brings the two halves together.
   */
  lookBack(older) {
    clearInterval(this.lookTimer);
    const room = this.room, until = Date.now() + LOOK_BACK_MS;
    let busy = false;
    this.lookTimer = setInterval(async () => {
      if (this.closed || this.room !== room || !room.isHost || Date.now() > until) { clearInterval(this.lookTimer); this.lookTimer = 0; return; }
      if (busy || this.healing || room.peerPlayer.size > 0 || !visible()) return;
      busy = true;
      try {
        if (!(await this.ensurePeer())) return;
        const conn = await this.dialHost(room.roomId, older, 3000).catch(() => null);
        if (!conn) return;
        if (this.closed || !room.isHost || room.peerPlayer.size > 0) { try { conn.close(); } catch (_) {} return; }
        this.joinHost({ conn, t: older });
      } finally { busy = false; }
    }, LOOK_BACK_EVERY_MS);
  },

  /** Host: our id on the signalling server died for good; take it again. */
  async reopenHost() {
    const room = this.room;
    const Peer = await loadPeerJS().catch(() => null);
    for (let i = 0; Peer && i < 8 && !this.closed && room.isHost && (!this.hostPeer || this.hostPeer.destroyed); i++) {
      try { this.hostPeer = await openPeer(Peer, hostId(room.roomId, room.term)); this.listen(this.hostPeer); return; } catch (_) { await sleep(1500); }
    }
  },

  async becomeHost() {
    clearTimeout(this.findTimer);
    this.emit('onStatus', 'You host now. Waiting for the others…');
    const room = this.room;
    const older = this.lookFrom; this.lookFrom = -1;
    const Peer = await loadPeerJS();
    for (let i = 0; i < 8 && !this.closed && room.isHost && !this.hostPeer; i++) {
      try {
        this.hostPeer = await openPeer(Peer, hostId(room.roomId, room.term));
        this.listen(this.hostPeer);
        this.startHealing();
        this.startListing();
        this.emit('onStatus', '');
        if (older >= 0 && older < room.term) this.lookBack(older);
        return;
      } catch (e) {
        // Someone else took this term's id first (two phones each thought it was their turn): play in their room.
        if (e && e.type === 'unavailable-id' && await this.joinTaken()) return;
        // The old id can take a moment to free up on the server; keep trying.
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    if (this.closed || !room.isHost || this.hostPeer) return;
    this.emit('onError', "Couldn't keep the room going. Try making a new one.");
  },

  /** Hosting just moved to us, but another phone holds this term's id: if it answers (and proves it is the room), join it. */
  async joinTaken() {
    const room = this.room;
    if (!(await this.ensurePeer())) return false;
    const got = await this.dialNewest(room.roomId, room.term, room.term + 2, 4000);
    if (!got) return false;
    if (this.closed || this.room !== room || !room.isHost || this.hostPeer) { try { got.conn.close(); } catch (_) {} return false; }
    this.joinHost(got);
    return true;
  },

  /**
   * Guest: the line to the host broke. Usually the host (or this phone) just slept for a moment,
   * so find the host again quietly, and only if it's really gone hand hosting on (Room.moveHost).
   * That takes HOST_GRACE_MS at most; far less when the host is known to be gone: its side closed the line
   * ([closed]: one quick look), or the service says nobody holds its id any more (HOST_GONE_MS).
   */
  async recover(closed = false) {
    if (this.recovering || this.closed) return;
    const room = this.room;
    if (!room || room.isHost) return;
    const watching = !!room.watch && room.watchingOk; // a watcher has no seat and never hosts: it only looks for the host again
    if ((room.me < 0 && !watching) || !room.roomId) { room.disconnected('host'); return; }
    if (watching) closed = false;
    this.recovering = true;
    const shout = setTimeout(() => { if (this.recovering && !this.offline) this.emit('onStatus', 'Reconnecting…'); }, 3000);
    let since = Date.now(), gone = false, cut = false; // gone: the service said nobody holds the host's id (it went); cut: this phone was cut off
    try {
      while (!this.closed && !room.isHost && !this.hostConn) {
        if (!visible()) { await untilVisible(); since = Date.now(); continue; }
        if (await this.cutOffNow()) {
          // Our own connection went, not the host: keep our seat, never host alone, and try again until we are back.
          // Then the usual grace starts over, so a host that really left meanwhile is still found or replaced.
          if (watching || room.me >= 0) this.cutOff(true);
          closed = false; cut = true;
          await sleep(1500);
          since = Date.now();
          continue;
        }
        if (this.offline) this.cutOff(false);
        const term = room.term;
        let missing = false;
        const got = await this.dialNewest(room.roomId, term, term + 3, closed ? HOST_CLOSED_MS : 4000, (g) => this.switchHost(g), (t) => { if (t === term) missing = gone = true; });
        if (got) {
          if (this.closed || room.isHost || this.hostConn) { try { got.conn.close(); } catch (_) {} return; }
          // Hosting moved on while we never left (our host joined a newer one): no "You're back in!", only who hosts.
          if (got.t > room.term && !cut && room.me >= 0) this.emit('onNewHost', room);
          if (got.t > room.term) room.term = got.t;
          this.attachHost(got.conn);
          return;
        }
        if (this.closed || room.isHost || this.hostConn) return;
        const waited = Date.now() - since;
        if (watching ? waited > WATCH_GRACE_MS : (closed || waited > HOST_GRACE_MS || (missing && waited > HOST_GONE_MS))) {
          // The host is still on the service but we can't reach it: only our own line broke, the others may carry on
          // with it, and our board may miss their moves. Unless the service said its id is gone, if we end up hosting
          // we look back for that host a while (lookBack): a line its side hung up looks like one whose page closed.
          room.hostLeft = closed || gone;
          if (!watching && !room.hostLeft) this.emit('onOutOfStep', room);
          if (!watching && !gone) this.lookFrom = room.term;
          room.disconnected('host');
          return;
        }
        await sleep(1500);
      }
    } finally {
      clearTimeout(shout);
      this.recovering = false;
      this.emit('onStatus', '');
    }
  },

  /** Guest: the host left; the next host will take this term's id. */
  findHost(term) {
    clearTimeout(this.findTimer);
    this.emit('onStatus', 'Finding the new host…');
    const room = this.room;
    const want = room.waitingFor, since = Date.now();
    const waiting = () => !this.closed && !room.isHost && room.waitingFor === want && !this.hostConn;
    // Not there (its app closed too, or it is cut off): on to the next seat, this phone's own connection checked first.
    const notFound = () => { clearTimeout(this.findTimer); if (waiting()) this.lostHost(() => { if (room.waitingFor === want) room.hostNotFound(); }); };
    const attempt = () => {
      if (!waiting()) return;
      this.dialHost(room.roomId, term, 3000).then((conn) => {
        if (!waiting()) { try { conn.close(); } catch (_) {} return; }
        clearTimeout(this.findTimer);
        this.attachHost(conn);
        this.emit('onStatus', '');
      }, (e) => {
        if (!waiting()) return;
        if (e && e.gone && Date.now() - since >= FIND_GONE_MS) { notFound(); return; } // the service says nobody took the id
        if (Date.now() - since < FIND_HOST_MS - 3000) setTimeout(attempt, 800);
      });
    };
    attempt();
    this.findTimer = setTimeout(notFound, FIND_HOST_MS);
  },

  /**
   * Hosting may move to this phone now ([then] moves it). Every way hosting moves comes through here or recover(),
   * which checks the same: a phone that is itself cut off never takes over (alone, it would split the room). It waits
   * until it is back and looks for the room's host instead (recover), and the usual steps go on from there.
   */
  async lostHost(then) {
    const room = this.room;
    if (await this.cutOffNow()) {
      if (this.closed || this.room !== room || room.isHost || this.hostConn) return;
      clearTimeout(this.findTimer);
      this.cutOff(true);
      this.recover();
      return;
    }
    if (this.closed || this.room !== room || room.isHost || this.hostConn) return;
    then();
  },
};

function untilVisible() {
  return new Promise((resolve) => {
    if (visible()) { resolve(); return; }
    const on = () => { if (visible()) { document.removeEventListener('visibilitychange', on); resolve(); } };
    document.addEventListener('visibilitychange', on);
  });
}
