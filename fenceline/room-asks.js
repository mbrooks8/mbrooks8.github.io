// How often a stranger may ask to join a room (the host's side; Michael, 2026-12-04: "we limit the speed that people
// can try new codes right?"). A wrong room code never reaches a phone, so guesses can't be counted (docs/security.md);
// what a host can hold back is the asks of someone who found the code. After a No the same line or device waits
// before it may ask again, longer each time, and a room takes only so many asks at once and per minute, so a program
// can't fill the players' screens with "wants to join" notes. Someone turned away gets the DENIED every version knows.
export const ASK_WAIT_MS = 15000;      // after the first No; doubles with each further No
export const ASK_WAIT_MAX_MS = 600000; // 10 minutes at most
export const ASKS_OPEN = 10;           // asks waiting for an answer at once
export const ASKS_A_MINUTE = 30;       // new asks a room hears in a minute
const REMEMBERED = 200;                // askers whose No is remembered (the oldest go first)

export class AskLimit {
  /** [now] gives the time in ms (the room's clock, so tests can move it). */
  constructor(now) { this.now = now; this.nos = new Map(); this.heard = []; }

  /** May the asker known by [keys] (its line, its device id) ask now, with [open] asks waiting? A yes counts as an ask. */
  allow(keys, open) {
    const t = this.now();
    for (const k of keys) { const n = this.nos.get(k); if (n && t < n.until) return false; }
    this.heard = this.heard.filter((at) => t - at < 60000);
    if (open >= ASKS_OPEN || this.heard.length >= ASKS_A_MINUTE) return false;
    this.heard.push(t);
    return true;
  }

  /** The host said No to [keys]: they wait before the next ask, twice as long each time. */
  no(keys) {
    const t = this.now();
    const n = Math.max(0, ...keys.map((k) => this.nos.get(k)?.n || 0)) + 1;
    const until = t + Math.min(ASK_WAIT_MAX_MS, ASK_WAIT_MS * 2 ** (n - 1));
    for (const k of keys) { this.nos.delete(k); this.nos.set(k, { n, until }); }
    while (this.nos.size > REMEMBERED) this.nos.delete(this.nos.keys().next().value);
  }
}

/** What an asker is known by: its line and, when it gave one, its device id. */
export const askKeys = (peer, hello) => { const id = String((hello && hello.id) || '').slice(0, 24); return id ? [`p:${peer}`, `d:${id}`] : [`p:${peer}`]; };
