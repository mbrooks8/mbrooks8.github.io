// A pencil-drawn picture for every achievement (Michael, 2026-11-30: "icons correlated to the achievement so people can
// display their achievements"). Achievements in one family share a picture (all the loop counts, all the Hard counts…);
// the badge's rim says how big a goal it was (one ring, two rings, gold). Same 24-unit line style as icons.js.
import { icon } from './icons.js';

const NS = 'http://www.w3.org/2000/svg';
const CAL = 'M4.5 6.5 H19.5 V20 H4.5 Z M4.5 10.5 H19.5 M8.5 4 V8 M15.5 4 V8';
const PICS = {
  loop: 'M4.5 8 H10 V4.5 H19.5 V13.5 H15 V19.5 H4.5 Z M4.5 8 h.01 M10 8 h.01 M10 4.5 h.01 M19.5 4.5 h.01 M19.5 13.5 h.01 M15 13.5 h.01 M15 19.5 h.01 M4.5 19.5 h.01',
  calendar: CAL + ' M9 15 L11 17 L15 13',
  week: CAL + ' M8 14 h.01 M12 14 h.01 M16 14 h.01 M8 17 h.01 M12 17 h.01',
  sheet: 'M6 3.5 H14 L18 7.5 V20.5 H6 Z M14 3.5 V7.5 H18 M9 14 L11 16 L15 11.5',
  mountain: 'M3 19.5 L9.5 8 L13 14 L15.5 10.5 L21 19.5 Z M7.9 10.8 L9.5 12.2 L11.1 10.8',
  steps: 'M3.5 20 V16 H8.5 V12 H13.5 V8 H18.5 V4 M3.5 20 H18.5 V4',
  noHint: 'M9.5 18 h5 M10.5 21 h3 M12 3 C8.5 3 6 5.7 6 9 C6 11.2 7.2 12.6 8.3 13.6 C9 14.3 9.3 15 9.3 16 H14.7 C14.7 15 15 14.3 15.7 13.6 C16.8 12.6 18 11.2 18 9 C18 5.7 15.5 3 12 3 Z M4 3.5 L20 19.5',
  noX: 'M12 12 m-8.5 0 a8.5 8.5 0 1 0 17 0 a8.5 8.5 0 1 0 -17 0 M6 18 L18 6 M8 8 L11 11 M11 8 L8 11',
  shapes: 'M4 4 H10 V10 H4 Z M17 3.5 L20.5 10 H13.5 Z M7 13.5 L10 15.2 V18.8 L7 20.5 L4 18.8 V15.2 Z M17 13.5 L20.5 16 L19.2 20.5 H14.8 L13.5 16 Z',
  quilt: 'M4 4 H20 V20 H4 Z M12 4 V20 M4 12 H20 M4 4 L12 12 M12 12 L20 20',
  hex: 'M12 3 L19.8 7.5 V16.5 L12 21 L4.2 16.5 V7.5 Z',
  tri: 'M12 4 L21 19.5 H3 Z',
  cairo: 'M12 3.5 L20 9 L17 20 H7 L4 9 Z',
  heart: 'M12 20 C5 15 3 11.5 3 8.5 C3 5.8 5 4 7.5 4 C9.5 4 11 5.2 12 7 C13 5.2 14.5 4 16.5 4 C19 4 21 5.8 21 8.5 C21 11.5 19 15 12 20 Z',
  diamond: 'M12 3 L20 12 L12 21 L4 12 Z',
  ring: 'M12 12 m-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M12 12 m-3.5 0 a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0',
  map: 'M3.5 6 L9 4 L15 6 L20.5 4 V18 L15 20 L9 18 L3.5 20 Z M9 4 V18 M15 6 V20',
  grid: 'M3.5 3.5 H20.5 V20.5 H3.5 Z M9.2 3.5 V20.5 M14.8 3.5 V20.5 M3.5 9.2 H20.5 M3.5 14.8 H20.5',
  bars: 'M4 20.5 H20 M6.5 20 V15 M12 20 V10 M17.5 20 V5',
  sizes: 'M3.5 3.5 H20.5 V20.5 H3.5 Z M3.5 9 H15 V20.5 M3.5 14.5 H9.5 V20.5',
  flag: 'M5.5 21 V3.5 M5.5 4 H18 V12 H5.5 M9.7 4 V12 M13.9 4 V12 M5.5 8 H18',
  trophy: 'M8 4 H16 V9 C16 11.5 14.2 13 12 13 C9.8 13 8 11.5 8 9 Z M8 6 H5 C5 8.5 6.3 9.6 8.2 9.8 M16 6 H19 C19 8.5 17.7 9.6 15.8 9.8 M12 13 V17 M9.5 17 H14.5 V20.5 H9.5 Z',
  table: 'M12 12 m-4.5 0 a4.5 4.5 0 1 0 9 0 a4.5 4.5 0 1 0 -9 0 M12 3 v2 M12 19 v2 M3 12 h2 M19 12 h2',
  chair: 'M7 3.5 V20.5 M7 13 H17 M16 13 V20.5 M7 6.5 H11',
  cup: 'M5 9 H16 V14 C16 17.5 13.8 19.5 10.5 19.5 C7.2 19.5 5 17.5 5 14 Z M16 10.5 H17.5 C19.2 10.5 20 11.5 20 12.8 C20 14.2 19 15 17.5 15 H16 M8.5 3.5 C7.5 5 9.5 5.5 8.5 7 M12 3.5 C11 5 13 5.5 12 7',
  butterfly: 'M12 8 V19 M12 10 C9.5 5 3.5 4.5 4 8.8 C4.3 11.6 8 12.6 12 12.2 C8 12.8 5.2 14.6 6.6 17.6 C8 20.2 11 17.8 12 15.2 C13 17.8 16 20.2 17.4 17.6 C18.8 14.6 16 12.8 12 12.2 C16 12.6 19.7 11.6 20 8.8 C20.5 4.5 14.5 5 12 10 M10.5 4.5 L12 8 L13.5 4.5',
  smile: 'M12 12 m-8.5 0 a8.5 8.5 0 1 0 17 0 a8.5 8.5 0 1 0 -17 0 M8.5 14.5 C10.3 16.5 13.7 16.5 15.5 14.5 M9 9.5 v.5 M15 9.5 v.5',
  film: 'M4 6 H20 V18 H4 Z M8 6 V18 M16 6 V18 M4 10 H8 M4 14 H8 M16 10 H20 M16 14 H20',
  plane: 'M3.5 11.5 L20.5 4 L15 20 L11 13.5 Z M11 13.5 L20.5 4',
  envelope: 'M3.5 6 H20.5 V18 H3.5 Z M3.5 6 L12 13 L20.5 6',
  box: 'M3.5 10 H20.5 V20.5 H3.5 Z M6 10 V5 L7.5 3.5 L9 5 V10 M10.8 10 V6 L12.3 4.5 L13.8 6 V10 M15.6 10 V5 L17.1 3.5 L18.6 5 V10',
  papers: 'M7.5 3.5 H19.5 V17.5 H7.5 Z M4.5 6.5 V20.5 H16.5',
  fan: 'M12 21 L6 5 M12 21 V4 M12 21 L18 5 M6 5 L5.5 3.5 M12 4 V2.5 M18 5 L18.5 3.5',
  gem: 'M7 4 H17 L21 9 L12 20.5 L3 9 Z M3 9 H21 M9.5 4 L8 9 L12 20.5 L16 9 L14.5 4',
  coins: 'M5 6 a7 2.5 0 1 0 14 0 a7 2.5 0 1 0 -14 0 M5 6 V10.5 C5 11.9 8.1 13 12 13 C15.9 13 19 11.9 19 10.5 V6 M5 10.5 V15 C5 16.4 8.1 17.5 12 17.5 C15.9 17.5 19 16.4 19 15 V10.5',
  flame: 'M12 21 C8 21 5.5 18.3 5.5 14.8 C5.5 10.5 9.5 8.5 9.5 3.5 C12.8 5.5 14 8 13.6 10.6 C15 9.8 15.8 8.6 16 7.3 C17.6 9 18.5 11.5 18.5 14.5 C18.5 18.3 16 21 12 21 Z',
  comb: 'M7.7 3.5 L11.2 5.5 V9.5 L7.7 11.5 L4.2 9.5 V5.5 Z M16.3 3.5 L19.8 5.5 V9.5 L16.3 11.5 L12.8 9.5 V5.5 Z M12 11 L15.5 13 V17 L12 19 L8.5 17 V13 Z',
  rain: 'M7 15.5 H17 C19.2 15.5 20.5 14 20.5 12.2 C20.5 10.3 19 8.8 17 9 C16.4 6.2 14.2 4.5 11.6 4.5 C8.6 4.5 6.3 6.8 6.2 9.6 C4.6 9.9 3.5 11.2 3.5 12.7 C3.5 14.3 5 15.5 7 15.5 Z M8 18.5 L7 21 M12 18.5 L11 21 M16 18.5 L15 21',
  dice: 'M4.5 4.5 H19.5 V19.5 H4.5 Z M8.5 8.5 h.01 M15.5 8.5 h.01 M12 12 h.01 M8.5 15.5 h.01 M15.5 15.5 h.01',
};

/** Which picture each achievement shows (a name from PICS above, or one from icons.js). */
export const BADGE = {
  first_loop: 'loop', solve_10: 'loop', solve_50: 'loop', solve_250: 'loop', solve_500: 'loop', solve_1000: 'loop', solve_1750: 'loop',
  lessons: 'book', first_daily: 'calendar', dailies_100: 'calendar', dailies_300: 'calendar',
  first_clean: 'sheet', clean_50: 'sheet', clean_250: 'sheet', clean_1000: 'sheet',
  first_hard: 'mountain', hard_25: 'mountain', hard_100: 'mountain', hard_300: 'mountain', medium_100: 'steps',
  first_coop: 'people', coop_25: 'people', coop_100: 'people', good_day: 'sun', good_week: 'week',
  no_hints_big: 'noHint', no_x: 'noX', pen_draw: 'draw', guess_keep: 'guess',
  all_shapes: 'shapes', shapes_25: 'quilt', hex_100: 'hex', tri_100: 'tri', cairo_100: 'cairo',
  first_outline: 'heart', all_outlines: 'star', outline_50: 'diamond', outlines_10: 'ring', outline_atlas: 'map',
  biggest: 'grid', biggest_25: 'grid', full_set: 'bars', every_size: 'sizes', all_sizes: 'sizes',
  friend_days_100: 'cup', first_race: 'flag', race_25: 'flag', race_100: 'trophy', hard_race: 'mountain',
  coop_250: 'people', hard_coop_10: 'mountain', clean_coop: 'sheet', clean_coop_25: 'sheet', full_table_10: 'table', crowd: 'table', big_coop_10: 'grid',
  friend_days_7: 'cup', friend_days_30: 'cup', friend_streak_7: 'cup', races_25: 'flag', race_10: 'flag', hard_race_10: 'mountain', pack_race: 'trophy', people_25: 'butterfly',
  full_table: 'table', big_coop: 'grid', five_friends: 'invite', social_butterfly: 'butterfly', pull_up_chair: 'chair', pings_100: 'ping', all_feelings: 'smile',
  keepsake: 'film', rewind: 'play', challenge: 'plane', from_friend: 'envelope', play_again: 'restart',
  pencils_10: 'pen', pencils_25: 'box', papers_10: 'papers', one_of_each: 'fan', showpiece: 'gem', points_25k: 'coins',
  streak_7: 'flame', streak_30: 'flame', streak_100: 'flame', streak_365: 'flame',
  task_days_30: 'comb', task_days_200: 'comb', task_weeks_40: 'week', night_owl: 'moon', rain_day: 'rain', lucky_roll: 'dice',
};

/** The picture for achievement [id] as an SVG element. */
export function badgeIcon(id, size = 26, color = 'currentColor', width = 1.8) {
  const name = BADGE[id] || 'star';
  if (!PICS[name]) return icon(name, size, color, width);
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true');
  // Dots ("M x y h.01" / "v.5") are drawn with a thicker pencil so they read as dots.
  const dots = PICS[name].match(/M[\d. ]+[hv]\.\d+/g) || [];
  const lines = dots.reduce((d, m) => d.replace(m, ''), PICS[name]).trim();
  for (const [d, w] of [[lines, width], [dots.join(' '), width * 1.9]]) {
    if (!d) continue;
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', color); p.setAttribute('stroke-width', w);
    p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    s.append(p);
  }
  return s;
}
export const hasPicture = id => !!BADGE[id];
