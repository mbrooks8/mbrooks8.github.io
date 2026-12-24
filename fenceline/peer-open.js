// Reaching the play-together service (net.js uses this): loading PeerJS, opening a peer on the signalling
// server, and the warmed-up spare peer that makes Join start at once.
/** PeerJS ships with the game (web/vendor), in the app and on the website: no CDN to wait on or be blocked by. */
import { readyIce, peerOptions } from './ice.js';
export { peerOptions };
const PEERJS_URL = new URL('./vendor/peerjs.min.js', import.meta.url).href;
/** A warmed-up connection to the signalling server nobody used is closed after this long. */
const SPARE_MS = 60000;

let peerjsLoad = null;
/** PeerJS, once it is loaded and the relay logins are ready (ice.js: kept ones at once, fresh ones a few seconds at most). */
export function loadPeerJS() {
  return Promise.all([loadScript(), readyIce()]).then(([Peer]) => Peer);
}
function loadScript() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerjsLoad) {
    const load = peerjsLoad = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = PEERJS_URL; s.async = true;
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS did not load')));
      const fail = () => { if (peerjsLoad !== load) return; peerjsLoad = null; s.remove(); reject(new Error("Couldn't reach the play-together service. Check your connection.")); };
      s.onerror = fail;
      setTimeout(() => { if (!window.Peer) fail(); }, openWaitMs()); // a download that hangs
      document.head.appendChild(s);
    });
  }
  return peerjsLoad;
}

// ---- warming up: the join card is open or an invite link was tapped, so reach the service while the player types ----
let spare = null, spareTimer = 0;

/** Loads PeerJS and connects a peer to the signalling server now, so Join (and the open-rooms list) can start at once. */
export function warmUp() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  clearTimeout(spareTimer);
  spareTimer = setTimeout(dropSpare, SPARE_MS);
  if (!spare) {
    const mine = spare = loadPeerJS().then((Peer) => openPeer(Peer)).then((p) => {
      if (spare !== mine) { try { p.destroy(); } catch (_) {} return null; }
      return p;
    }, () => { if (spare === mine) spare = null; return null; });
  }
  return spare;
}

/** The warmed-up peer, if there is one still connected (it is ours from now on: nobody else gets it). */
export async function takeSpare() {
  const want = spare;
  if (!want) return null;
  spare = null; clearTimeout(spareTimer);
  const p = await want;
  return p && !p.destroyed && p.open ? p : (p && p.destroy(), null);
}

/** Lends the warmed-up peer (still the spare afterwards), for the open-rooms list. */
export async function borrowSpare() {
  const p = spare ? await spare : null;
  return p && !p.destroyed && p.open ? p : null;
}

function dropSpare() {
  const want = spare; spare = null; clearTimeout(spareTimer);
  if (want) want.then((p) => { try { if (p) p.destroy(); } catch (_) {} });
}


/** How long to wait for the signalling server before saying so (it can hang without an error). Tests may shorten it. */
export const openWaitMs = () => (typeof window !== 'undefined' && window.FENCELINE_PEER_WAIT) || 15000;

export function openPeer(Peer, id) {
  return new Promise((resolve, reject) => {
    let p;
    try { p = id ? new Peer(id, peerOptions()) : new Peer(peerOptions()); } catch (e) { reject(e); return; }
    const fail = (e) => { cleanup(); try { p.destroy(); } catch (_) {} reject(e); };
    const ok = () => { cleanup(); resolve(p); };
    // A server that never answers would leave "Making a room…" up forever with no code to share.
    const timer = setTimeout(() => fail({ type: 'network', message: 'timed out' }), openWaitMs());
    const cleanup = () => { clearTimeout(timer); p.off('open', ok); p.off('error', fail); };
    p.on('open', ok); p.on('error', fail);
  });
}
