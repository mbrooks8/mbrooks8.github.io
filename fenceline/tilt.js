// How the phone is tipped left or right, for creatures that hang the way true down is (a yo-yo, critters-stay.js gyro).
// Listens only once something asks (watchTilt), never asks for a permission (Android's WebView gives deviceorientation
// freely; a browser that wants a permission, or a computer, simply says nothing and the tilt stays 0).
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
