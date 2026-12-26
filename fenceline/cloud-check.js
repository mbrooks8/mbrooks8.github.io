// Checks a Play Games cloud save before anything in it reaches this phone (cloud.js), and keeps a save small enough
// for Play (Saved Games holds at most 3 MB). Pure: no storage, no bridge.
//
// A save can come back damaged (cut short, an old bug, a newer app's odd value). One bad entry must never break a
// game or wipe good progress: so each entry is checked on its own and a bad one is simply left out (this phone's
// copy of it is kept), and a save that can't be read at all counts as empty. Michael, 2026-12-01.

const P = 'fenceline.';
/** Play's limit is 3 MB; a save bigger than this sheds its timelapses first (FIT_DROP). */
export const CLOUD_MAX = 2_500_000;
/** Anything bigger than this can't be a save of ours. */
const READ_MAX = 4_000_000;
const VALUE_MAX = 1_500_000;
const NUMBER_MAX = 1e14; // adLast is a time in ms

/** Whole numbers that only grow or count something. */
const NUMBERS = new Set(['points', 'boughtPoints', 'boughtBefore', 'freePoints', 'freeVisits', 'spent', 'noHintWins', 'bestStreak', 'adWins', 'adLast', 'tutorialStep', 'stepUp',
  'lessonsDone', 'dailyStreak', 'adDoubles', 'rainSpare']);
const isNumberKey = (k) => NUMBERS.has(k) || /^(solved|time|best)_/.test(k);
/** Saved as JSON objects. */
const JSON_KEYS = new Set(['goals', 'friends', 'events', 'made', 'pictures']);
const DAY_KEYS = new Set(['dailyLast', 'rainDay']);

/** Is [v] (a string) a fine value for the entry [k] (without `fenceline.`)? */
export function goodValue(k, v) {
  if (typeof v !== 'string' || v.length > VALUE_MAX) return false;
  if (isNumberKey(k)) return /^\d{1,15}$/.test(v) && +v <= NUMBER_MAX;
  if (DAY_KEYS.has(k)) return v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (JSON_KEYS.has(k)) {
    try { const o = JSON.parse(v); return !!o && typeof o === 'object' && !Array.isArray(o); } catch (e) { return false; }
  }
  if (k === 'dailyDays') return /^(\d{4}-\d{2}=[.tclk]{1,31}(\n|$))*$/.test(v);
  if (k === 'dailyTimes') return /^(\d{4}-\d{2}=[\d,]{1,250}(\n|$))*$/.test(v);
  // A bought shade is `pencil-vine~forest` (cosmetics.js), so owned ids may hold a ~.
  if (k === 'gifts') return v === '' || /^(\*|[\w~-]+)(,(\*|[\w~-]+))*$/.test(v); // what gift codes gave (store.js)
  if (k === 'buyLog') return v === '' || /^\S+=\d{1,9}( \S+=\d{1,9})*$/.test(v); // receipts: token=points (store.js)
  if (k === 'voided') return v === '' || /^\S+( \S+)*$/.test(v); // refunded purchase tokens (store.js, docs/refunds.md)
  if (k === 'spendLog') return v === '' || /^[\w-]+;(good|trade|evgood);[\w~-]+;[\w~-]*;\d{1,9}( [\w-]+;(good|trade|evgood);[\w~-]+;[\w~-]*;\d{1,9})*$/.test(v); // receipts for points spent (spend-log.js)
  if (k === 'takenBack') return v === '' || /^[\w-]+( [\w-]+)*$/.test(v);
  if (k === 'forgiven') return v === '' || /^[^\s=]+=\d{1,9}( [^\s=]+=\d{1,9})*$/.test(v); // debts forgiven after a refund: token=points
  if (k === 'passLog') return v === '' || /^[^\s=]+=[^\s=]+( [^\s=]+=[^\s=]+)*$/.test(v); // passes bought: token=event
  if (k === 'owned' || k === 'tricks' || k === 'tricksSeen' || k === 'trickBoards') return v === '' || /^[\w~-]+(,[\w~-]+)*$/.test(v);
  return true;
}

/**
 * The snapshot's text as entries to merge: { entries: {`fenceline.key`: string}, state, dropped }.
 * state: 'empty' (nothing saved yet), 'ok', 'fixed' (some entries were bad and left out: [dropped] names them),
 * or 'damaged' (unreadable: no entries). [skip] are keys that never come from the cloud.
 */
export function readCloud(text, skip = new Set()) {
  const raw = typeof text === 'string' ? text : '';
  if (!raw.trim()) return { entries: {}, state: 'empty', dropped: [] };
  if (raw.length > READ_MAX) return { entries: {}, state: 'damaged', dropped: [] };
  let o;
  try { o = JSON.parse(raw); } catch (e) { return { entries: {}, state: 'damaged', dropped: [] }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { entries: {}, state: 'damaged', dropped: [] };
  const entries = {}, dropped = [];
  for (const [key, v] of Object.entries(o)) {
    if (!key.startsWith(P)) continue; // not ours (room for notes a newer app may add)
    if (skip.has(key)) continue;
    if (key.length > 120 || !goodValue(key.slice(P.length), v)) { dropped.push(key); continue; }
    if (key === P + 'history') entries[key] = cleanHistory(v);
    else entries[key] = v;
  }
  return { entries, state: dropped.length ? 'fixed' : 'ok', dropped };
}

/** Only well-formed history rows (code|ms|hints|date|kind...). */
function cleanHistory(v) {
  return v.split('\n').filter((l) => { const f = l.split('|'); return f.length >= 5 && f[0] && /^\d+(\.\d+)?$/.test(f[1]) && /^\d{4}-\d{2}-\d{2}/.test(f[3]); }).join('\n');
}

/** Left out of a save that is too big for Play, in this order: the kept timelapses, then the games in progress' ones. */
const FIT_DROP = ['timelapses', 'savedTl', 'savedDailyTl', 'savedLessonTl', 'savedPictureTl'];

/** [entries] as the snapshot's text, small enough for Play: drops timelapses while it is too big. */
export function fitCloud(entries) {
  let json = JSON.stringify(entries);
  if (json.length <= CLOUD_MAX) return json;
  const o = { ...entries };
  const extra = Object.keys(o).filter((k) => /^fenceline\.saved.*Tl$/.test(k) && !FIT_DROP.includes(k.slice(P.length)));
  for (const k of [...FIT_DROP.map((x) => P + x), ...extra]) {
    if (!(k in o)) continue;
    delete o[k];
    json = JSON.stringify(o);
    if (json.length <= CLOUD_MAX) return json;
  }
  return json;
}

/** Real progress: some points earned or bought, or a puzzle solved (progressScore over a small start). */
export const REAL_PROGRESS = 10;
