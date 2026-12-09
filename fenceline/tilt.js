// How the phone is tipped, from the page's own orientation and motion events.
// watchTilt: left or right only, for creatures that hang the way true down is (a yo-yo, critters-stay.js gyro); it never
// asks for a permission (Android's WebView gives deviceorientation freely; a browser that wants one stays at 0).
// watchDown: which way is down on the screen and how hard the phone was shaken, for the papers whose things pile up
// (pile-draw.js). An iPhone that sends nothing asks once, on a tap away from the board, and a No is kept, never asked
// again (Michael's pick, 2026-12-09). Nothing is listened to while the app is hidden; without a sensor down stays the
// bottom of the screen.
let tilt = 0, on = false;
const listeners = new Set();
/** The tilt now, in radians on the screen: positive when gravity pulls towards the screen's left. */
export const tiltNow = () => tilt;
/** Starts listening (once) and calls [cb] when the tilt has changed by more than a little. Returns a stop function. */
export function watchTilt(cb) {
  listeners.add(cb);
  if (!on && typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
    on = true;
    window.addEventListener('deviceorientation', ev => {
      if (ev.gamma == null) return;
      // gamma: degrees the phone is turned with its right side down. A thing hanging free swings to the right then.
      const next = Math.max(-0.9, Math.min(0.9, -ev.gamma * Math.PI / 180));
      if (Math.abs(next - tilt) < 0.02) return;
      tilt = next;
      for (const f of listeners) f(tilt);
    });
  }
  return () => listeners.delete(cb);
}

const DEG = Math.PI / 180;

/**
 * Down on the screen from the phone's tilt ([beta] front to back, [gamma] side to side, in degrees) with the screen
 * turned by [angle] degrees (screen.orientation.angle): { x, y } in screen directions (x right, y down), as a share of
 * the phone's gravity (1 with the phone upright, 0 lying flat).
 */
export function screenDown(beta, gamma, angle = 0) {
  const b = beta * DEG, g = gamma * DEG, x = Math.cos(b) * Math.sin(g), y = Math.sin(b), r = angle * DEG;
  return { x: x * Math.cos(r) + y * Math.sin(r), y: -x * Math.sin(r) + y * Math.cos(r) };
}

/** Starts reading the tilt: { on (a reading came in), x, y (smoothed screenDown), shake() (the hardest shake since
 *  the last call, m/s², then 0), stop() }. [win] / [doc] / [clock] are for tests. */
export function watchDown(win = window, doc = document, clock = Date.now) {
  const tilt = { on: false, x: 0, y: 1, hard: 0, listening: false };
  const angle = () => (win.screen && win.screen.orientation && typeof win.screen.orientation.angle === 'number' ? win.screen.orientation.angle
    : typeof win.orientation === 'number' ? win.orientation : 0);
  const orient = e => {
    if (e.beta == null || e.gamma == null) return; // a computer with no sensor sends one empty reading
    const d = screenDown(e.beta, e.gamma, angle());
    if (!tilt.on) { tilt.x = d.x; tilt.y = d.y; tilt.on = true; return; }
    tilt.x += (d.x - tilt.x) * 0.3; tilt.y += (d.y - tilt.y) * 0.3;
  };
  let lx = null, ly = 0, lz = 0;
  const motion = e => {
    let m = 0;
    const a = e.acceleration;
    if (a && a.x != null) m = Math.hypot(a.x, a.y || 0, a.z || 0);
    else if (e.accelerationIncludingGravity && e.accelerationIncludingGravity.x != null) { // only gravity in: take its slow part away
      const g = e.accelerationIncludingGravity;
      if (lx == null) { lx = g.x; ly = g.y; lz = g.z || 0; }
      lx += (g.x - lx) * 0.1; ly += (g.y - ly) * 0.1; lz += ((g.z || 0) - lz) * 0.1;
      m = Math.hypot(g.x - lx, g.y - ly, (g.z || 0) - lz);
    }
    if (m > tilt.hard) tilt.hard = m;
  };
  const listen = on => {
    if (on === tilt.listening) return;
    tilt.listening = on;
    const f = on ? 'addEventListener' : 'removeEventListener';
    win[f]('deviceorientation', orient); win[f]('devicemotion', motion);
  };
  const shown = () => listen(!doc.hidden && allowed);
  // An iPhone shares the tilt only after a Yes, asked from a tap (a tap on the board is left alone), and only while no
  // reading has come in: a phone that sends them without asking (Android, and Chromium has the ask too) is never asked.
  const ask = typeof win.DeviceOrientationEvent === 'function' && typeof win.DeviceOrientationEvent.requestPermission === 'function';
  const store = win.localStorage;
  let allowed = !(store && store.getItem('fenceline.tilt') === 'no'), asking = null;
  const since = clock();
  if (ask && allowed) {
    asking = e => {
      if (tilt.on) { win.removeEventListener('pointerup', asking, true); asking = null; return; }
      if (e.target && e.target.closest && e.target.closest('canvas.board')) return;
      if (clock() - since < 1000) return; // a phone that shares its tilt freely has sent a reading by then
      win.removeEventListener('pointerup', asking, true); asking = null;
      Promise.all([win.DeviceOrientationEvent.requestPermission(), win.DeviceMotionEvent && win.DeviceMotionEvent.requestPermission ? win.DeviceMotionEvent.requestPermission() : 'granted'])
        .then(([o]) => { allowed = o === 'granted'; if (!allowed && store) store.setItem('fenceline.tilt', 'no'); shown(); }, () => {});
    };
    win.addEventListener('pointerup', asking, true);
  }
  doc.addEventListener('visibilitychange', shown);
  shown();
  tilt.shake = () => { const s = tilt.hard; tilt.hard = 0; return s; };
  tilt.stop = () => {
    listen(false); doc.removeEventListener('visibilitychange', shown);
    if (asking) win.removeEventListener('pointerup', asking, true);
  };
  return tilt;
}
