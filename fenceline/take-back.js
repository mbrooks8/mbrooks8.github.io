// What refunded points bought is taken back too (Michael, 2026-12-24: "they should not keep what they got with those
// points"; docs/refunds.md). After refunds.js took a refunded pack's points out, a player who had already spent them
// owes points (store.rawBalance below 0). Their newest buys go back one at a time, each giving its price back, until
// nothing is owed: Shop things and event legendaries (regular points), and event points bought with regular points.
// Taking back event points can leave that event's wallet below 0; then the event's newest things bought with its own
// points go back the same way. A buy from before the receipts were kept (spend-log.js) can't be taken back, so what
// is still owed after the last receipt stays a debt that new points pay off.
import { store } from './store.js';
import * as events from './events.js';

/**
 * Takes back newest buys until nothing is owed, and never more than [limit] regular points' worth (the refunded points:
 * spending on two phones can also leave the joined save owing a little, and that is no reason to take anything).
 * Returns the entries taken back (spend-log.js shape), newest first.
 */
export function settleDebt(limit, s = store, wallet = events.rawWallet) {
  const out = [];
  let left = limit;
  const open = kind => s.spends.filter(e => kind(e) && !s.takenBack.includes(e.k)).reverse();
  for (const e of open(x => x.t === 'good' || x.t === 'trade')) {
    if (s.rawBalance >= 0 || left <= 0) break;
    s.takeBackSpend(e.k);
    left -= e.c;
    out.push(e);
    if (e.t !== 'trade') continue;
    for (const g of open(x => x.t === 'evgood' && x.more === e.id)) {
      if (wallet(e.id) >= 0) break;
      s.takeBackSpend(g.k);
      out.push(g);
    }
  }
  return out;
}
