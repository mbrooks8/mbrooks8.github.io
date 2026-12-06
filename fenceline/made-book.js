// This phone's book of made puzzles (made.js createMade), kept in localStorage (store.madeRaw).
import { createMade } from './made.js';
import { store } from './store.js';

export const made = createMade({ read: () => store.madeRaw, write: v => { store.madeRaw = v; }, now: () => Date.now() });
// Progress came back from Play Games (cloud.js): read the joined book.
if (typeof window !== 'undefined') window.addEventListener('fenceline-restored', () => made.reload());
