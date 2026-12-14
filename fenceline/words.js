// The word filter for names other people see (your name, room and lobby names, the open-rooms list, friends,
// the name in an invite link). English only, on the phone, no server. Michael, 2026-12-02.
//
// rude(text): does it hold a word from the list?  kind(name, instead): the name, or [instead] when it is rude.
// Your own name is refused where it is typed (store.js playerName, "Try another name."); everyone else's is
// checked again on the phone that receives it and shown as "Friend", so a changed app can't push one through.
//
// The lists are kept in ROT13 so the source doesn't read as a page of swear words. To add a word:
//   node -e "console.log(process.argv[1].replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)))" word
// and put the result in the list that fits:
//   ANY   found anywhere inside a word ("xxWORDxx")
//   EDGE  only at the start or end of a word (so "Scunthorpe" and "Yoshitaka" pass)
//   WHOLE only as a word of its own, or with s / es / z (so "Essex", "Hancock", "therapist", "grape" and "class" pass)
// Before the check a name loses accents, look-alike letters and 1337 ("sh1t", "a$$"), single letters are put
// back together ("f u c k", "f.u.c.k"), and long runs of a letter are shortened ("fuuuck").
const ANY = 'shpx sphx sipx cuhpx ovgpu ovngpu avttre avttn avddn avddre avtthu snttbg sntbg nffubyr nefrubyr onfgneq juber qvyqb intvan ergneq uvgyre wvmm jnaxre oybjwbo unaqwbo evzwbo pbpxfhpx qvpxurnq crqbcuvyr cnrqbcuvyr zbyrfg znfgheong betnfz rwnphyng pyvgbevf genaal furznyr jrgonpx gbjryurnq enturnq ohggubyr qbhpur wnpxnff qhzonff cebfgvghg uragnv ohxxnxr pernzcvr tnatonat sryyngvb phaavyvathf qrrcguebng cbeauho grfgvpyr fpebghz';
const EDGE = 'fuvg phag chffl cravf';
const WHOLE = 'nff nffrf nefr nany nahf phz phzzvat frk pbpx pbpxf qvpx qvpxf gjng jnax gvgf gvggl gvggvrf obbof obbovrf cvff obyybpxf gubg fxnax gneq fcnm fcnfgvp encr encrq encre encvat encvfg vaprfg cbea cbeab ubeal xlf arteb avt avtyrg wnc cnxv puvax tbbx xvxr fcvp pbba qlxr snt sntf ubzb yrfob anmv xxx urvy fyhg fyhggl phpx zvys qvys obare rerpgvba frzra fcrez ubbxre oqfz svfgvat crqb ornare shx shxvat shxva shxre spx ogpu';

const unrot = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
const list = (s) => unrot(s).split(' ');
const short = (w) => w.replace(/(.)\1+/g, '$1'); // every run of a letter down to one
const lists = (words) => ({ any: words(ANY), edge: words(EDGE), whole: new Set(words(WHOLE)) });
const PLAIN = lists(list);
const SHORT = lists((s) => list(s).map(short).filter((w) => w.length > 2)); // not the ones that shrink to nearly nothing

const LOOKALIKE = { а: 'a', е: 'e', о: 'o', с: 'c', р: 'p', х: 'x', у: 'y', к: 'k', і: 'i', ѕ: 's', м: 'm', т: 't', в: 'b', н: 'h' };
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i', '|': 'i', '+': 't' };

function hit(t, L) {
  if (L.whole.has(t) || L.whole.has(t.replace(/(es|s|z)$/, '')) || L.whole.has(t.replace(/s$/, ''))) return true;
  if (L.edge.some((w) => t.startsWith(w) || t.endsWith(w))) return true;
  return L.any.some((w) => t.includes(w));
}

/** The words of [s] ready to check: letters a-z only, single letters in a row put back together. */
function words(s) {
  const out = [];
  let run = '';
  for (const t of s.split(/[^a-z]+/)) {
    if (t.length === 1) { run += t; continue; }
    if (run) { out.push(run); run = ''; }
    if (t) out.push(t);
  }
  if (run) out.push(run);
  return out;
}

/** The one line of rules: under Report and Block, and beside every field where a player types a name others see (SAFE-01, SAFE-07). */
export const RULES = 'Be kind: no rude names, hate or bullying.';

export function rude(text) {
  const base = [...String(text == null ? '' : text).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')].map((c) => LOOKALIKE[c] || c).join('');
  if (/(^|\D)1488(\D|$)/.test(base)) return true;
  const leet = [...base].map((c) => LEET[c] || c).join('');
  // Each way of reading it: digits as gaps or as letters; dots and dashes as gaps or as nothing.
  for (const v of [base, leet, base.replace(/[^a-z0-9\s]/g, ''), leet.replace(/[^a-z\s]/g, '')]) {
    for (const t of words(v)) {
      if (hit(t, PLAIN)) return true;
      if (/(.)\1\1/.test(t) && hit(short(t), SHORT)) return true;
    }
  }
  return false;
}

/** Characters that draw nothing: format marks (\p{Cf}: back-to-front, zero-width) and the blank letters. */
const INVISIBLE = /[\p{Cf}\u115F\u1160\u3164\uFFA0\u2800]/u;
/** Accents stacked on one letter, at most (more draws tall smears over other text). */
export const MARKS_MAX = 2;
/** A name from another phone as it may be shown: no invisible or back-to-front marks, at most MARKS_MAX accents on a letter. */
export function visible(s) {
  let marks = 0;
  return [...String(s ?? '').normalize('NFC')].filter((ch) => {
    if (INVISIBLE.test(ch)) return false;
    if (!/\p{M}/u.test(ch)) { marks = 0; return true; }
    return ++marks <= MARKS_MAX;
  }).join('');
}

/** [name], or [instead] when it holds a rude word. */
export const kind = (name, instead = 'Friend') => (rude(name) ? instead : name);
