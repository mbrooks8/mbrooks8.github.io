// Home's Daily row shows that today is done (Michael's tick on the animation audit, 2026-12-06; a main menu change he
// approved): the first time home opens after today's daily is finished, the row's tick is drawn in and the flame gives
// one flicker. Once a day, and nothing else on home moves. Kept on this phone only. Reduce motion: nothing moves.
const KEY = 'fl.dailyTick';
let at = 0;

/** Is this the first look at home since today's daily ([day]: store.js today()) was done? True for a moment, so a rebuilt home keeps it. */
export function dailyTickFresh(day) {
  if (typeof localStorage === 'undefined' || typeof performance === 'undefined') return false;
  if (at && performance.now() - at < 1500) return true;
  try {
    if (localStorage.getItem(KEY) === String(day)) return false;
    localStorage.setItem(KEY, String(day));
  } catch (e) { return false; }
  at = performance.now();
  return true;
}
