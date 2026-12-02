// Background music: one recorded track (music/fenceline.mp3, about 2 minutes, supplied by Michael 2026-12-02)
// that plays round and round. It ends on its own slow fade, so the join is quiet rather than a click.
// The level comes from Settings (Music); it is silent with Sound off, and it stops (not just goes quiet)
// with Sound off, Music at 0, the page hidden or an ad playing, so nothing is decoded for nobody.
import { store } from './store.js';
import { musicAudio } from './sound.js';
import { signal } from './testing.js';

const FILE = './music/fenceline.mp3';
const RETRY_MS = 30000; // after a failed download (offline), don't ask again on every tap

let el = null, loading = false, failedAt = 0, quiet = false;

const wanted = () => store.sound && store.musicVolume > 0 && !quiet && document.visibilityState !== 'hidden';

function load() {
  if (el || loading || Date.now() - failedAt < RETRY_MS) return;
  const m = musicAudio();
  if (!m) return;
  loading = true;
  // Downloaded whole (it is small) so going round never needs the network or a server that can seek.
  fetch(FILE).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('no music')))).then((blob) => {
    const a = new Audio();
    a.loop = true;
    a.src = URL.createObjectURL(blob);
    // Through the shared music level, so the Settings slider works on iPhone too (it ignores audio.volume).
    m.ctx.createMediaElementSource(a).connect(m.bus);
    a.addEventListener('playing', () => signal('music:playing'));
    a.addEventListener('pause', () => signal('music:paused'));
    el = a;
    syncMusic();
  }).catch(() => { failedAt = Date.now(); }).finally(() => { loading = false; });
}

/** Plays or stops the track to match Settings, the page being on screen and ads. Safe to call any time. */
export function syncMusic() {
  if (!el) return;
  // A refused play() (the phone wants a tap first) is tried again on the next tap.
  if (wanted()) { if (el.paused) el.play().catch(() => {}); } else if (!el.paused) el.pause();
}

/** Starts the music (safe to call again). Called from every tap, so it also picks the music back up. */
export function startMusic() {
  if (wanted()) load();
  syncMusic();
}

/** Ads ask games to be quiet while they play. */
export function musicQuiet(on) { quiet = !!on; syncMusic(); }
