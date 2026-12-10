// The store's goods: paper (backgrounds), ping feelings, pencils and the win's three parts (wins.js), and what they cost in points.
// Pure data and small functions, no screens. Points are earned by playing (or bought in the Play Store app, purchases.js).
import { EXTRA_PENCILS, EXTRA_PENCIL_BASE, SHADES, canShade, isPlain, shadesFor, withShade, pencilBase, pencilShade, colourRoot, extraPencil } from './pencils.js';
import { tune, RARITIES } from './config.js';
import { WIN_SLOTS } from './wins.js';
import { STICKERS } from './stickers.js';
import { EV_PAPERS, EV_PINGS, EV_PENCILS } from './event-packs.js';

/**
 * Price by rarity. Players see a rarity only as the small mark on a tile (rarity-mark.js), never as a word.
 * Earning is about 5 points a puzzle (see points.js), so a casual hour is roughly 40 to 50 points:
 * a first common item in the first session, a legendary line after many evenings of play (docs/economy.md).
 * The numbers live in config.js (30 / 75 / 180 / 450 / 1000) and can be tuned with Remote Config, so each
 * [price] below is read when it is asked for (docs/remote-config.md).
 */
export const RARITY_PRICE = Object.freeze(Object.defineProperties({}, Object.fromEntries(RARITIES.map(r =>
  [r, { get: () => tune('price_' + r), enumerable: true }]))));
const priceOf = rarity => (rarity && RARITY_PRICE[rarity]) || 0;
const withPrice = g => Object.defineProperty(g, 'price', { get() { return priceOf(this.rarity); }, enumerable: true });
const priced = list => list.map(g => withPrice({ ...g }));

const BLACKBOARD = { paper: '#26332E', paperShade: '#2E3D37', card: '#34443D', inkSoft: '#B2BDB5', ruling: 'rgba(230,238,230,0.09)' };
const BLUEPRINT = { paper: '#1F3F6E', paperShade: '#274A7C', card: '#2D5288', inkSoft: '#C3CEDD', ruling: 'transparent' };
const SPACE = { paper: '#12152B', paperShade: '#1A1E38', card: '#20244A', ruling: 'rgba(140,140,230,0.09)' };
/** Paper: [day] and [night] replace some colours (see sketch.js setPaper). The first one is the plain paper everybody has. */
export const BACKGROUNDS = priced([
  // The plain tints are one Shop tile, Plain, with a dot each (Michael, 2026-12-10: look-alikes share a tile; `colourOf`
  // names the paper whose tile a paper sits on, `tile` that tile's name). All but Cream cost the same now (PRICE_WAS).
  { id: 'cream', name: 'Cream', tile: 'Plain', rarity: '', day: null, night: null },
  { id: 'mint', name: 'Mint', rarity: 'common', colourOf: 'cream',
    day: { paper: '#E8F0DC', paperShade: '#DCE7CC', card: '#F4F8EA', ruling: 'rgba(90,140,100,0.17)' },
    night: { paper: '#1E2F22', paperShade: '#253A2A', card: '#29402F', ruling: 'rgba(100,150,110,0.14)' } },
  { id: 'blush', name: 'Blush', rarity: 'common', colourOf: 'cream',
    day: { paper: '#F6E5DF', paperShade: '#EED5CD', card: '#FCF1EC', ruling: 'rgba(190,100,110,0.16)' },
    night: { paper: '#322023', paperShade: '#3D272A', card: '#432B2F', ruling: 'rgba(170,100,110,0.14)' } },
  { id: 'sky', name: 'Sky', rarity: 'common', colourOf: 'cream',
    day: { paper: '#E4EEF3', paperShade: '#D5E4EC', card: '#F2F8FB', ruling: 'rgba(70,120,170,0.18)' },
    night: { paper: '#1C2830', paperShade: '#23313B', card: '#273742', ruling: 'rgba(80,130,180,0.15)' } },
  { id: 'kraft', name: 'Kraft', rarity: 'common', colourOf: 'cream',
    day: { paper: '#EEDFC2', paperShade: '#E3D0AA', card: '#F6EBD4', ruling: 'rgba(120,80,40,0.16)' },
    night: { paper: '#2E241A', paperShade: '#392D20', card: '#403324', ruling: 'rgba(150,110,60,0.14)' } },
  { id: 'lilac', name: 'Lilac', rarity: 'common', colourOf: 'cream',
    day: { paper: '#ECE5F1', paperShade: '#DFD5E8', card: '#F7F2FA', ruling: 'rgba(120,90,160,0.16)' },
    night: { paper: '#2A2131', paperShade: '#33283C', card: '#392C42', ruling: 'rgba(140,110,180,0.14)' } },
  { id: 'sunrise', name: 'Sunrise', rarity: 'common', colourOf: 'cream',
    day: { paper: '#F8E3C8', paperShade: '#F1D3AE', card: '#FDF1E0', ruling: 'rgba(214,120,60,0.2)' },
    night: { paper: '#32201A', paperShade: '#3E2720', card: '#452B24', ruling: 'rgba(230,140,80,0.16)' } },
  { id: 'twilight', name: 'Twilight', rarity: 'common', colourOf: 'cream',
    day: { paper: '#DCDDF0', paperShade: '#CBCDE6', card: '#ECEDF8', ruling: 'rgba(100,90,190,0.2)' },
    night: { paper: '#201B37', paperShade: '#282143', card: '#2C2449', ruling: 'rgba(130,120,220,0.17)' } },
  // Stationery papers: a tint plus faint pencil doodles ([motif], drawn by stationery.js). Only ever add to the end.
  // [edge]: the 450 papers also have a drawn strip along the top of the page (stationery.js motifEdge).
  { id: 'cats', name: 'Cat nap', rarity: 'epic', motif: 'cat', edge: 'paws',
    day: { paper: '#F6EADB', paperShade: '#EEDCC8', card: '#FCF4EA', ruling: 'rgba(170,110,80,0.16)' },
    night: { paper: '#2F231E', paperShade: '#3A2B25', card: '#403029', ruling: 'rgba(190,140,110,0.13)' } },
  { id: 'fish', name: 'Fishbowl', rarity: 'epic', motif: 'fish', edge: 'waves',
    day: { paper: '#E3F0EF', paperShade: '#D3E6E5', card: '#F1F8F7', ruling: 'rgba(60,130,160,0.17)' },
    night: { paper: '#182B2F', paperShade: '#1E363B', card: '#223C42', ruling: 'rgba(90,160,180,0.14)' } },
  { id: 'plants', name: 'Greenhouse', rarity: 'epic', motif: 'plant', edge: 'vine',
    day: { paper: '#EBF0DF', paperShade: '#DEE6CF', card: '#F5F8EE', ruling: 'rgba(100,140,80,0.17)' },
    night: { paper: '#1B2C1B', paperShade: '#223722', card: '#263E26', ruling: 'rgba(120,160,100,0.14)' } },
  { id: 'stars', name: 'Stargazer', rarity: 'rare', motif: 'stars',
    day: { paper: '#E6E5F2', paperShade: '#D8D6EA', card: '#F2F1F9', ruling: 'rgba(100,90,180,0.17)' },
    night: { paper: '#15182D', paperShade: '#1B1F39', card: '#1E2340', ruling: 'rgba(140,130,220,0.15)' } },
  { id: 'clouds', name: 'Cloudy day', rarity: 'uncommon', motif: 'clouds',
    day: { paper: '#EAF1F7', paperShade: '#DBE7F0', card: '#F5F9FC', ruling: 'rgba(80,130,180,0.17)' },
    night: { paper: '#222B35', paperShade: '#293440', card: '#2D3946', ruling: 'rgba(110,150,200,0.14)' } },
  { id: 'bakery', name: 'Bakery', rarity: 'rare', motif: 'bakery',
    day: { paper: '#FAF0C8', paperShade: '#F2E4AE', card: '#FDF7E0', ruling: 'rgba(200,150,40,0.18)' },
    night: { paper: '#2E2919', paperShade: '#3A331F', card: '#413923', ruling: 'rgba(200,140,110,0.13)' } },
  // More stationery, the Christmas papers, then the papers that move (rarest).
  { id: 'washi', name: 'Washi tape', rarity: 'uncommon', motif: 'washi',
    day: { paper: '#F7EFE6', paperShade: '#EEE1D4', card: '#FCF7F1', ruling: 'rgba(194,112,138,0.15)' },
    night: { paper: '#312127', paperShade: '#3C2830', card: '#422C35', ruling: 'rgba(227,163,184,0.12)' } },
  { id: 'grid', name: 'Grid', tile: 'Squared', rarity: 'common', motif: 'grid',
    day: { paper: '#F4F2EC', paperShade: '#E9E6DD', card: '#FBFAF6', ruling: 'transparent' },
    night: { paper: '#23262A', paperShade: '#2B2F34', card: '#30343A', ruling: 'transparent' } },
  { id: 'dotgrid', name: 'Dot grid', rarity: 'common', colourOf: 'grid', motif: 'dotgrid',
    day: { paper: '#F6F3EC', paperShade: '#ECE7DC', card: '#FCFAF5', ruling: 'transparent' },
    night: { paper: '#262420', paperShade: '#2F2C27', card: '#35312B', ruling: 'transparent' } },
  { id: 'graph', name: 'Graph paper', rarity: 'common', colourOf: 'grid', motif: 'graph',
    day: { paper: '#EEF3EA', paperShade: '#E1E9DB', card: '#F7FAF4', ruling: 'transparent' },
    night: { paper: '#1F2722', paperShade: '#27302A', card: '#2C362F', ruling: 'transparent' } },
  { id: 'strawberry', name: 'Strawberry patch', rarity: 'rare', motif: 'strawberry',
    day: { paper: '#FAEDEA', paperShade: '#F3DDD9', card: '#FDF6F4', ruling: 'rgba(196,80,94,0.15)' },
    night: { paper: '#321B1E', paperShade: '#3D2125', card: '#442529', ruling: 'rgba(238,154,164,0.12)' } },
  { id: 'rainy', name: 'Rainy window', rarity: 'rare', motif: 'rainy',
    day: { paper: '#E6ECF0', paperShade: '#D8E1E7', card: '#F2F6F8', ruling: 'rgba(94,127,153,0.17)' },
    night: { paper: '#1D2226', paperShade: '#242B30', card: '#293036', ruling: 'rgba(157,184,204,0.13)' } },
  { id: 'bunny', name: 'Bunny meadow', rarity: 'epic', motif: 'bunny', edge: 'clover',
    day: { paper: '#F6F0E8', paperShade: '#ECE3D7', card: '#FCF9F4', ruling: 'rgba(160,126,110,0.15)' },
    night: { paper: '#252C20', paperShade: '#2E3728', card: '#333D2C', ruling: 'rgba(216,192,174,0.12)' } },
  { id: 'bear', name: 'Bear picnic', rarity: 'epic', motif: 'bear', edge: 'gingham',
    day: { paper: '#F5E9D7', paperShade: '#EBDCC4', card: '#FBF4EA', ruling: 'rgba(196,70,60,0.17)' },
    night: { paper: '#2C2316', paperShade: '#382D1C', card: '#3F321F', ruling: 'rgba(217,180,138,0.12)' } },
  { id: 'autumn', name: 'Autumn leaves', rarity: 'rare', motif: 'autumn',
    day: { paper: '#F8DDBB', paperShade: '#F0CCA0', card: '#FCEEDC', ruling: 'rgba(184,100,46,0.15)' },
    night: { paper: '#321F15', paperShade: '#3E271B', card: '#462B1E', ruling: 'rgba(230,167,122,0.12)' } },
  { id: 'snowday', name: 'Snow day', rarity: 'uncommon', motif: 'snowday',
    day: { paper: '#EEF2F6', paperShade: '#E0E7EE', card: '#F7F9FB', ruling: 'rgba(110,143,176,0.16)' },
    night: { paper: '#272C34', paperShade: '#2F353F', card: '#343A44', ruling: 'rgba(180,204,228,0.12)' } },
  { id: 'letter', name: 'Old letter', rarity: 'uncommon', motif: 'letter',
    day: { paper: '#F2E8D4', paperShade: '#E7DABF', card: '#F9F2E4', ruling: 'rgba(138,106,72,0.17)' },
    night: { paper: '#302B21', paperShade: '#3B3529', card: '#413A2D', ruling: 'rgba(205,178,145,0.12)' } },
  { id: 'holly', name: 'Holly jolly', rarity: 'epic', motif: 'xmas', edge: 'garland',
    day: { paper: '#F5EFE3', paperShade: '#EBE2D1', card: '#FBF7EF', ruling: 'rgba(179,58,58,0.14)' },
    night: { paper: '#192921', paperShade: '#20342A', card: '#243A2F', ruling: 'rgba(232,142,134,0.12)' } },
  { id: 'fireflies', name: 'Fireflies', rarity: 'legendary', motif: 'fireflies',
    day: { paper: '#EEF0DE', paperShade: '#E2E6CD', card: '#F7F8EE', ruling: 'rgba(126,126,48,0.15)' },
    night: { paper: '#192216', paperShade: '#212D1D', card: '#253321', ruling: 'rgba(232,224,122,0.1)' } },
  { id: 'koi', name: 'Koi pond', rarity: 'legendary', motif: 'koi',
    day: { paper: '#E4EEEC', paperShade: '#D6E4E1', card: '#F1F7F6', ruling: 'rgba(60,130,140,0.16)' },
    night: { paper: '#18292A', paperShade: '#1E3436', card: '#223B3C', ruling: 'rgba(140,190,190,0.12)' } },
  { id: 'petals', name: 'Petal breeze', rarity: 'legendary', motif: 'petals',
    day: { paper: '#F8EDEF', paperShade: '#F0DFE3', card: '#FCF6F7', ruling: 'rgba(200,110,136,0.14)' },
    night: { paper: '#331F26', paperShade: '#3E262F', card: '#442A33', ruling: 'rgba(238,169,190,0.12)' } },
  { id: 'snowfall', name: 'Snowfall', rarity: 'legendary', motif: 'snowfall',
    day: { paper: '#EAF0F6', paperShade: '#DCE5EE', card: '#F5F8FB', ruling: 'rgba(111,143,184,0.16)' },
    night: { paper: '#1B2232', paperShade: '#212A3D', card: '#252E44', ruling: 'rgba(160,180,220,0.12)' } },
  { id: 'tea', name: 'Teatime', rarity: 'uncommon', motif: 'tea',
    day: { paper: '#DFE6D3', paperShade: '#D0DAC2', card: '#EEF2E6', ruling: 'rgba(100,130,90,0.17)' },
    night: { paper: '#202C28', paperShade: '#283732', card: '#2C3D37', ruling: 'rgba(210,170,140,0.12)' } },
  { id: 'lanterns', name: 'Lanterns', rarity: 'legendary', motif: 'lanterns',
    day: { paper: '#F7EDDF', paperShade: '#EFDFCB', card: '#FCF6EE', ruling: 'rgba(190,110,60,0.15)' },
    night: { paper: '#231A2D', paperShade: '#2C2138', card: '#31253F', ruling: 'rgba(232,160,112,0.11)' } },
  // Earned only (goals.js achievements), never sold.
  { id: 'candlelight', name: 'Candlelight', rarity: 'legendary', motif: 'candles', earned: 'streak_100',
    day: { paper: '#F8EAD2', paperShade: '#F0DBBA', card: '#FCF4E6', ruling: 'rgba(200,120,40,0.16)' },
    night: { paper: '#271C11', paperShade: '#332517', card: '#3A2A1A', ruling: 'rgba(245,180,90,0.12)' } },
  { id: 'patchwork', name: 'Patchwork', rarity: 'epic', motif: 'washi', edge: 'stitch', earned: 'shapes_25',
    day: { paper: '#F4EEE4', paperShade: '#EAE0D0', card: '#FBF8F2', ruling: 'rgba(90,120,160,0.15)' },
    night: { paper: '#23252F', paperShade: '#2B2E39', card: '#2F323F', ruling: 'rgba(170,190,225,0.12)' } },
  // The 2026-12-02 papers (Michael's picks from the cosmetics audit). [dark]: dark by day too, so the whole app wears
  // its night look while the paper is on (ui.js applyTheme); its day and night colours are the same.
  { id: 'blackboard', name: 'Blackboard', rarity: 'rare', motif: 'chalkboard', dark: true, day: BLACKBOARD, night: BLACKBOARD },
  { id: 'blueprint', name: 'Blueprint', rarity: 'uncommon', motif: 'blueprint', dark: true, day: BLUEPRINT, night: BLUEPRINT },
  { id: 'cork', name: 'Corkboard', rarity: 'rare', motif: 'cork',
    day: { paper: '#F3E1C2', paperShade: '#E8D1A8', card: '#F8EBD4', ruling: 'rgba(140,90,40,0.12)' },
    night: { paper: '#2E2114', paperShade: '#3A2A1A', card: '#41301E', ruling: 'rgba(220,170,110,0.10)' } },
  { id: 'wash', name: 'Watercolour wash', rarity: 'rare', motif: 'wash',
    day: { paper: '#F7F3EE', paperShade: '#ECE6DE', card: '#FCFAF6', ruling: 'rgba(120,120,160,0.10)' },
    night: { paper: '#24222B', paperShade: '#2D2A36', card: '#33303D', ruling: 'rgba(170,170,220,0.09)' } },
  { id: 'space', name: 'Deep space', rarity: 'legendary', motif: 'space', dark: true, day: SPACE, night: SPACE },
  // Papers whose things pile up against whichever edge is down and tumble when the phone tilts (pile-draw.js; Michael,
  // 2026-12-07, his picks 2026-12-09, each a new paper of its own).
  { id: 'leafpile', name: 'Fallen leaves', rarity: 'legendary', motif: 'leafpile',
    day: { paper: '#F6E8D2', paperShade: '#EEDBBE', card: '#FBF3E6', ruling: 'rgba(170,96,46,0.15)' },
    night: { paper: '#2A1F17', paperShade: '#35271C', card: '#3B2C20', ruling: 'rgba(230,167,122,0.11)' } },
  { id: 'snowdrift', name: 'Snowdrift', rarity: 'legendary', motif: 'snowdrift',
    day: { paper: '#E6EDF5', paperShade: '#D8E2EE', card: '#F3F7FB', ruling: 'rgba(96,128,176,0.15)' },
    night: { paper: '#1A2130', paperShade: '#20293B', card: '#252F42', ruling: 'rgba(160,184,224,0.11)' } },
  { id: 'sprinklejar', name: 'Sprinkle jar', rarity: 'legendary', motif: 'sprinklejar',
    day: { paper: '#FAF0EA', paperShade: '#F2E2D8', card: '#FDF8F4', ruling: 'rgba(194,65,122,0.12)' },
    night: { paper: '#2B2026', paperShade: '#35272F', card: '#3B2C34', ruling: 'rgba(255,198,216,0.10)' } },
  // Mastery marks' gift (marks.js): one star on every kind of board. Never sold.
  { id: 'goldstars', name: 'Gold stars', rarity: 'rare', motif: 'goldstars', earned: 'marks_1',
    day: { paper: '#F7EFD9', paperShade: '#EEE2C2', card: '#FCF7E8', ruling: 'rgba(190,140,40,0.16)' },
    night: { paper: '#2A2416', paperShade: '#352D1B', card: '#3B321F', ruling: 'rgba(240,200,100,0.12)' } },
  // Each event's own papers (event-packs.js): bought with its points or given by its tasks, never sold here.
  ...EV_PAPERS,
]);

/** The seven feelings every ping set says, in the picker's order. Only the key goes over the wire (with the sender's set),
 *  so a ping means the same thing to everyone whichever set each player brought. Michael (2026-11-29): every set has
 *  the same basic feelings, drawn in its own theme. Feelings shows these emoji; the other sets draw them (ping-doodles.js). */
export const PING_SLOTS = [
  { key: 'thumbs', glyph: '👍', word: 'Good' }, { key: 'no', glyph: '👎', word: 'No' },
  { key: 'heart', glyph: '❤️', word: 'Love it' }, { key: 'cheer', glyph: '🎉', word: 'Yay' },
  { key: 'think', glyph: '🤔', word: 'Hmm' }, { key: 'question', glyph: '❓', word: 'Huh?' },
  { key: 'oops', glyph: '😅', word: 'Oops' }];

/** The ping sets: Feelings (emoji, free), then the drawn ones, each the same seven feelings ([kinds]). */
export const PING_PACKS = priced([
  { id: 'basic', name: 'Feelings', rarity: '' },
  { id: 'garden', name: 'Garden', rarity: 'uncommon' }, // a flower
  { id: 'critters', name: 'Critters', rarity: 'rare' }, // a puppy
  { id: 'sea', name: 'Sea', rarity: 'uncommon' }, // an octopus
  { id: 'kitties', name: 'Kitties', rarity: 'rare' }, // a kitty
  { id: 'pond', name: 'Pond', rarity: 'uncommon' }, // a frog
  // (Not 'space': a retired emoji set had that id, and its buyers got their points back.)
  { id: 'cosmos', name: 'Space', rarity: 'rare' }, // a ringed planet
  { id: 'woods', name: 'Forest', rarity: 'uncommon' }, // a fox
  ...EV_PINGS, // each season event's own set (event-packs.js)
].map(p => ({ ...p, kinds: PING_SLOTS })));

/** Ping packs that were sold once and are gone (plain emoji): what each cost, given back to players who bought one. */
export const RETIRED = { 'pings-treats': 75, 'pings-sky': 30, 'pings-space': 180, 'pings-party': 180, 'pings-magic': 450, 'pings-weather': 30,
  'pings-bakery': 75, 'pings-cozy': 75, 'pings-moods': 30, 'pings-christmas': 180, 'pings-royal': 180, 'pings-seasons': 180 };
/**
 * Goods whose price went down when look-alikes came to share a tile (Michael, 2026-12-10): the rarity each was sold at.
 * A player who bought one before gets the difference back: priceCredit is added to what they can spend (store.js
 * balance). [paidNow]: the ids bought since, at today's price (store.js `paidNow`), which get nothing back.
 */
export const PRICE_WAS = { 'bg-kraft': 'uncommon', 'bg-lilac': 'uncommon', 'bg-sunrise': 'rare', 'bg-twilight': 'rare', 'pencil-starry': 'legendary' };
export const priceCredit = (bought, paidNow = []) => bought.reduce((n, id) => n + (PRICE_WAS[id] && !paidNow.includes(id) ? Math.max(0, priceOf(PRICE_WAS[id]) - goodById(id).price) : 0), 0);
/** Points to give back for the retired goods in a saved list ("a,b,c"). */
export const retiredRefund = s => [...new Set(String(s || '').split(','))].reduce((n, id) => n + (RETIRED[id] || 0), 0);

/** Pencils: the number is what Play together sends (see room.js EXTRA_PENCIL_BASE). */
const pencilId = p => 'pencil-' + (p.key || p.name).toLowerCase().replace(/ /g, '-');
/** A Shop pencil that is a colour of another (Starry, of Glimmer) is bought after it, for a shade's price (`of`). */
const pencilGoodOf = (p, n) => ({ id: pencilId(p), pencil: n, name: p.name, rarity: p.rarity, ...(p.earned ? { earned: p.earned } : {}), ...(p.colourOf != null && !p.earned ? { of: pencilId(extraPencil(p.colourOf)) } : {}) });
/** (The events' pencils come after the Shop's, with numbers of their own: event-packs.js.) */
export const PENCIL_GOODS = [...EXTRA_PENCILS.map((p, i) => pencilGoodOf(p, EXTRA_PENCIL_BASE + i)), ...EV_PENCILS.map(p => pencilGoodOf(p, p.n))]
  .map(g => (g.of ? Object.defineProperty(g, 'price', { get() { return shadePrice(this.rarity); }, enumerable: true }) : withPrice(g)));

/**
 * A pattern's other shades (pencils.js; Michael, 2026-12-05): each is a good of its own, `pencil-vine~forest`, bought
 * after the pattern itself and for a share of its price (price_shade, a percent, in Remote Config; to the nearest 5).
 * SHADE_GOODS are the ones on sale (shadesFor); any pattern in any shade is a real good once owned, so retuning which
 * shades a pattern is sold in never takes one away.
 */
const shadePrice = rarity => Math.max(5, Math.round(priceOf(rarity) * tune('price_shade') / 500) * 5);
const shadeGoodOf = (p, s) => Object.defineProperty({ id: p.id + '~' + SHADES[s - 1].id, kind: 'pencil', name: SHADES[s - 1].name, rarity: p.rarity, of: p.id, pencil: withShade(p.pencil, s) },
  'price', { get() { return shadePrice(this.rarity); }, enumerable: true });
const ALL_SHADES = new Map(PENCIL_GOODS.filter(p => canShade(p.pencil)).flatMap(p => SHADES.map((_, k) => shadeGoodOf(p, k + 1))).map(g => [g.id, g]));
export const SHADE_GOODS = PENCIL_GOODS.flatMap(p => shadesFor(p.pencil).map(s => ALL_SHADES.get(p.id + '~' + SHADES[s - 1].id)));
/** The good for a pencil number: the pattern's (or plain pencil's) own, or its shade's; null for a free pencil. */
export const pencilGood = n => { const p = PENCIL_GOODS.find(g => g.pencil === pencilBase(n)), s = pencilShade(n); return !p ? null : !s ? p : ALL_SHADES.get(p.id + '~' + (SHADES[s - 1] || {}).id) || null; };

/** The win's parts for sale (wins.js): kind is the slot ('trace' | 'fill' | 'show'), the id `slot-id`. */
export const WIN_GOODS = WIN_SLOTS.flatMap(([slot, , list]) => list.filter(w => w.rarity).map(w => ({ ...w, slot, good: slot + '-' + w.id })));

/** Everything for sale, as { id, kind: 'background' | 'pings' | 'pencil' | 'trace' | 'fill' | 'show' | 'sticker', name, price }. */
const good = (id, kind, g) => (g.of ? Object.defineProperty({ id, kind, name: g.name, rarity: g.rarity, of: g.of }, 'price', { get() { return shadePrice(this.rarity); }, enumerable: true })
  : withPrice({ id, kind, name: g.name, rarity: g.rarity, ...(g.earned ? { earned: g.earned } : {}) }));
export const GOODS = [
  ...BACKGROUNDS.filter(b => b.rarity).map(b => good('bg-' + b.id, 'background', b)),
  ...PING_PACKS.filter(p => p.rarity).map(p => good('pings-' + p.id, 'pings', p)),
  ...PENCIL_GOODS.map(p => good(p.id, 'pencil', p)),
  ...WIN_GOODS.map(w => good(w.good, w.slot, w)),
  ...STICKERS.filter(s => s.rarity).map(s => good('sticker-' + s.id, 'sticker', s)),
];

const GOOD_BY_ID = new Map(GOODS.map(g => [g.id, g]));
export const goodById = id => GOOD_BY_ID.get(id) || ALL_SHADES.get(id) || null;
/** Where a good sits in a shelf's rarity order (Michael, 2026-12-07): free things (no good) first, then common up to legendary. */
export const shelfRank = g => (g ? RARITIES.indexOf(g.rarity) : -1);

/** Ids from a saved list ("a,b,c"): only real goods, once each. */
export function parseOwned(s) {
  const out = new Set();
  for (const id of String(s || '').split(',')) if (goodById(id)) out.add(id);
  return [...out];
}

/** What buying [id] does: { ok, why } given [balance] points and the [owned] ids. */
export function canBuy(id, balance, owned) {
  const g = goodById(id);
  if (!g) return { ok: false, why: 'unknown' };
  if (owned.includes(id)) return { ok: false, why: 'owned' };
  if (g.earned) return { ok: false, why: 'earned' }; // only an achievement gives it (goals.js)
  if (g.of && !owned.includes(g.of)) return { ok: false, why: 'pattern' }; // a shade comes after its pattern
  if (balance < g.price) return { ok: false, why: 'short', need: g.price - balance };
  return { ok: true };
}

export const backgroundById = id => BACKGROUNDS.find(b => b.id === id) || BACKGROUNDS[0];
/** Can this background be used? (The plain one always can.) */
export const hasBackground = (id, owned) => id === 'cream' || owned.includes('bg-' + id);
/** Pencil numbers a player can use: the five everyone has, then the bought ones, each pattern followed by its bought shades. */
export const ownedPencils = (owned) => {
  // Asked many times with the same list (every tile of the Shop's shelf asks): worked out once per list, in one pass.
  let out = PENCILS_OF.get(owned);
  if (!out) {
    const has = new Set(owned);
    out = [0, 1, 2, 3, 4, ...PENCIL_GOODS.filter(p => has.has(p.id)).flatMap(p => [p.pencil,
      ...(canShade(p.pencil) ? SHADES.map((sh, k) => (has.has(p.id + '~' + sh.id) ? withShade(p.pencil, k + 1) : -1)).filter(n => n >= 0) : [])])];
    PENCILS_OF.set(owned, out);
  }
  return out.slice(); // a list of the caller's own
};
const PENCILS_OF = new WeakMap();
/** Is pencil [n] one of ownedPencils(owned)? (Quick: a Shop shelf asks it for every colour of every tile.) */
export const ownsPencil = (owned, n) => {
  let has = MINE_OF.get(owned);
  if (!has) { has = new Set(ownedPencils(owned)); MINE_OF.set(owned, has); }
  return has.has(n);
};
const MINE_OF = new WeakMap();
/** A month's pencil with its pass colours (event-pass.js), the pencil itself first: the numbers that share a Shop tile with [n]. */
const COLOURS = new Map();
for (const n of [...EXTRA_PENCILS.map((_, i) => EXTRA_PENCIL_BASE + i), ...EV_PENCILS.map(p => p.n)]) { const r = colourRoot(n); if (r !== n) COLOURS.set(r, [...(COLOURS.get(r) || [r]), n]); }
export const pencilColours = n => COLOURS.get(colourRoot(n)) || [pencilBase(n)];
/** The same for a paper id: the paper itself, then its pass colours ("Library in green"). */
export const paperRoot = id => (BACKGROUNDS.find(b => b.id === id) || {}).colourOf || id;
export const paperColours = id => { const r = paperRoot(id); return [r, ...BACKGROUNDS.filter(b => b.colourOf === r).map(b => b.id)]; };
/** The plain pencils' numbers: the five everyone has, then ([all]) the store's plain colours. */
export const plainPencils = all => [0, 1, 2, 3, 4, ...(all ? EXTRA_PENCILS.map((p, i) => (p.fx ? -1 : EXTRA_PENCIL_BASE + i)).filter(n => n >= 0) : [])];
/**
 * The pencil numbers that share a Shop tile with pencil [n]: every plain pencil, or a pattern with the shades it is sold
 * in (and any other shade the player owns). A pencil that keeps its own colours is alone on its tile, but for a month's
 * pencil and its pass colours ("Teabag in teal"): those share a tile, and since no points buy them, only the player's own are on it.
 */
export function family(n, owned, all = true) {
  const base = pencilBase(n);
  if (isPlain(base)) return plainPencils(all);
  const kin = pencilColours(base);
  if (kin.length > 1 && !canShade(kin[0])) { const got = kin.filter(m => ownsPencil(owned, m)); return got.length ? got : [base]; }
  if (!canShade(base)) return [base];
  // A Shop pattern, and after it any pencil that is a colour of it (Starry on Glimmer's tile), each with its shades.
  const mine = ownedPencils(owned);
  return kin.flatMap(b => [b, ...SHADES.map((_, k) => k + 1).filter(s => shadesFor(b).includes(s) || mine.includes(withShade(b, s))).map(s => withShade(b, s))]);
}
/** The set of pings a player brings to a game: the pack they picked in the store if they own it, else the free one. */
export const pingPackInUse = (owned, id) => PING_PACKS.find(p => p.id === id && (p.price === 0 || owned.includes('pings-' + p.id))) || PING_PACKS[0];

// Each dark legendary paper has a night colour of its own, not the shared navy (Michael, 2026-12-08, cosmetics pace audit a3).
const NIGHT_TINT = { fireflydusk: '#262A1B', moonlitowls: '#22282F', ghostparade: '#2D1B32', starrysnow: '#1D2C42', northernlights: '#0E2A2B' };
const lift = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.min(255, Math.round(v + (255 - v) * k)).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255); };
for (const b of BACKGROUNDS) if (NIGHT_TINT[b.id]) for (const m of ['day', 'night']) if (b[m]) b[m] = { ...b[m], paper: NIGHT_TINT[b.id], paperShade: lift(NIGHT_TINT[b.id], 0.04), card: lift(NIGHT_TINT[b.id], 0.08) };

// Every legendary paper wears its signature along the top of the page (paper-signature.js), so it is its own even when
// nothing on it moves (Michael, 2026-12-08, cosmetics pace audit a2).
for (const b of BACKGROUNDS) if (b.rarity === 'legendary' && !b.edge) b.edge = 'sig-' + b.motif;
