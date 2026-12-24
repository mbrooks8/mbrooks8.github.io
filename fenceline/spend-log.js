// Receipts for what points bought (Michael, 2026-12-24: "they should not keep what they got with those points";
// docs/refunds.md). Every spend is one entry in store.js `spendLog`, so a refund that leaves the player owing points can
// take back their newest buys (take-back.js). An entry is `key;kind;id;more;cost`:
//   good    a Shop thing or an event's legendary bought with regular points: id = the good, cost = regular points
//   trade   event points bought with regular points: id = the event, more = how many, cost = regular points
//   evgood  an event thing bought with that event's own points: id = the good, more = the event, cost = event points
// Entries are only ever added; a taken-back one is named in `takenBack` (its key). Both lists are joined from both
// phones (cloud.js), so what is taken back stays taken back, and what is worked out from them (the points given back,
// the things no longer owned) is the same on every phone. Pure: no storage here.

export const SPEND_KINDS = new Set(['good', 'trade', 'evgood']);
/** Entries kept: the newest this many (a long-ago buy is never taken back). */
export const SPEND_MAX = 400;
const FIELD = /^[\w~-]*$/;

/** A fresh entry's key: the time and a few random letters, so two phones never make the same one. */
export const spendKey = (now = Date.now()) => now.toString(36) + Math.random().toString(36).slice(2, 6);

/** One entry as saved, or '' when it can't be (a field that would break the list). */
export function spendEntry({ k, t, id, more = '', c }) {
  const parts = [k, t, id, String(more), String(Math.round(c))];
  if (!SPEND_KINDS.has(t) || !k || !id || !(c > 0) || parts.some(p => !FIELD.test(p))) return '';
  return parts.join(';');
}

/** The saved list as entries, oldest first: [{ k, t, id, more, c }]. Damaged entries are left out. */
export function parseSpends(raw) {
  const out = [], seen = new Set();
  for (const x of String(raw || '').split(' ')) {
    const [k, t, id, more, c] = x.split(';');
    const cost = parseInt(c, 10);
    if (!k || seen.has(k) || !SPEND_KINDS.has(t) || !id || !(cost > 0)) continue;
    seen.add(k);
    out.push({ k, t, id, more: more || '', c: cost });
  }
  return out;
}

/**
 * What the taken-back entries add up to: { points } regular points given back (goods and trades), { trades, things }
 * by event id (event points taken out, event points given back), and { gone } the goods no longer owned: every entry
 * for them was taken back.
 */
export function takenSums(spends, takenKeys) {
  const taken = new Set(takenKeys), sums = { points: 0, trades: {}, things: {}, gone: new Set() };
  const kept = new Set();
  for (const e of spends) {
    const back = taken.has(e.k);
    if (e.t === 'good' || e.t === 'evgood') (back ? sums.gone : kept).add(e.id);
    if (!back) continue;
    if (e.t === 'good') sums.points += e.c;
    else if (e.t === 'trade') { sums.points += e.c; sums.trades[e.id] = (sums.trades[e.id] || 0) + (parseInt(e.more, 10) || 0); }
    else sums.things[e.more] = (sums.things[e.more] || 0) + e.c;
  }
  for (const id of kept) sums.gone.delete(id); // bought again after it was taken back
  return sums;
}
