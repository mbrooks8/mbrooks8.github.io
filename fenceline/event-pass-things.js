// The things on the paid row of each month's pass (docs/events.md, The monthly pass; Michael, 2026-12-06: "put in the
// stuff that would cost real money but it doesn't do anything yet till I can hook it up"). Pure data, by the month's
// pack key: a pencil, a Show and a paper, each made from drawings the month's pack already has, so nothing
// here is drawn twice. event-packs.js builds them like any pack's things and lists them on the pass's paid row; they
// are on no shelf and among no gifts, and nothing gives them until a pass is owned (events.js givePass, which nothing
// calls yet). Never change an id or a pencil's number once it has shipped.
// (The free row's own cosmetics are event-pass.js; these are each marked 'paid' where a gift's tasks would be.)
// A row: pencil [number, name, colour, drawing], show [id, name, drawings], paper [id, name, hue, drawings].
const ROWS = {
  tea: { pencil: [364, 'Teapot', '#7A3E5E', 'drop', 'Bookmark'], show: ['teaparty', 'Tea party', ['teacup', 'teapot']], paper: ['readinglist', 'Reading list', 18, ['book', 'page', 'teacup', 'book', 'teabag', 'page']] },
  hearts: { pencil: [365, 'Rose stem', '#3E7A52', 'rose'], show: ['rosepetals', 'Roses and hearts', ['rose', 'heart']], paper: ['valentine', 'Valentine', 330, ['heart', 'key', 'rose', 'heart', 'stamp', 'scallop']] },
  kites: { pencil: [366, 'Windsock', '#D2603A', 'windsock'], show: ['pinwheels', 'Pinwheels', ['pinwheel', 'bow']], paper: ['kitefestival', 'Kite festival', 186, ['kite', 'cloud', 'pinwheel', 'bow', 'windsock', 'swirl']] },
  garden: { pencil: [367, 'Seedling', '#4E8A2E', 'leaf'], show: ['harvest', 'Harvest', ['carrot', 'radish']], paper: ['seedpackets', 'Seed packets', 60, ['seeds', 'leaf', 'trowel', 'seeds', 'worm', 'twig']] },
  picnic: { pencil: [368, 'Cherry stems', '#8E2440', 'cherry'], show: ['summertreats', 'Summer treats', ['lemonade', 'melon']], paper: ['cherrypicnic', 'Cherry picnic', 352, ['cherry', 'ant', 'basket', 'cherry', 'crumb', 'lemonade']] },
  bees: { pencil: [369, 'Clover', '#6E9A3A', 'clover'], show: ['honeypots', 'Honey pots', ['pot', 'dipper']], paper: ['cloverfield', 'Clover field', 96, ['clover', 'bee', 'daisy', 'clover', 'hex', 'dipper']] },
  stars: { pencil: [370, 'Orbit', '#6A58B8', 'saturn'], show: ['planets', 'Planet parade', ['saturn', 'moon', 'star']], paper: ['observatory', 'Observatory', 262, ['scope', 'star', 'saturn', 'comet', 'moon', 'dots']] },
  camp: { pencil: [371, 'Pine trail', '#2E6E4A', 'pine'], show: ['smores', 'Campfire treats', ['mallow', 'fire']], paper: ['trailmap', 'Trail map', 34, ['compass', 'pine', 'tent', 'pack', 'knot', 'fire']] },
  school: { pencil: [372, 'Sharpened', '#D2A21E', 'pencil'], show: ['planerace', 'Plane race', ['plane', 'gold']], paper: ['doodlemargin', 'Doodle margin', 200, ['pencil', 'clip', 'ruler', 'plane', 'eraser', 'apple']] },
  ghosts: { pencil: [373, 'Bat flight', '#4A3E6E', 'bat'], show: ['boo', 'Boo', ['ghost', 'bat']], paper: ['pumpkinpatch', 'Pumpkin patch', 28, ['jack', 'bat', 'sweet', 'hat', 'candle', 'ghost']] },
  sweater: { pencil: [374, 'Yarn', '#C2703E', 'yarn'], show: ['oddsocks', 'Odd socks', ['sock', 'beanie']], paper: ['woolshop', 'Wool shop', 210, ['yarn', 'needles', 'sock', 'button', 'beanie', 'mug']] },
  wrap27: { pencil: [375, 'Tinsel', '#2E8A6A', 'curl'], show: ['jinglebells', 'Jingle bells', ['bell', 'bow']], paper: ['ribbonsandbows', 'Ribbons and bows', 350, ['bow', 'curl', 'box', 'bow', 'scissors', 'roll']] },
  cocoa: { pencil: [376, 'Cookie crumbs', '#A86A2E', 'cookie'], show: ['cookieshower', 'Cookie shower', ['cookie', 'mallow']], paper: ['cookiejar', 'Cookie jar', 36, ['cookie', 'bean', 'cup', 'whisk', 'mallow', 'stick']] },
  crafts: { pencil: [377, 'Paper boat', '#2E9A96', 'fold', 'Fold line'], show: ['paperboats', 'Paper boats', ['pboat', 'fan']], paper: ['scrapbook', 'Scrapbook', 184, ['snip', 'glue', 'crane', 'chain', 'snowcut', 'fold']] },
  rain: { pencil: [378, 'Drizzle', '#2E86B8', 'drop'], show: ['leapfrogs', 'Leap frogs', ['frog', 'drop']], paper: ['puddlepath', 'Puddle path', 190, ['puddle', 'lboat', 'drop', 'brolly', 'ripple', 'frog']] },
  birds: { pencil: [379, 'Feather', '#B8563A', 'feather'], show: ['nestboxes', 'Nest boxes', ['house', 'egg']], paper: ['birdbath', 'Bird bath', 150, ['bath', 'robin', 'note', 'egg', 'leaf', 'feather']] },
  bikes: { pencil: [380, 'Handlebar flowers', '#B84A8A', 'flower'], show: ['ringring', 'Ring ring', ['bell', 'flower']], paper: ['cyclepath', 'Cycle path', 30, ['wheel', 'sign', 'bell', 'flower', 'helmet', 'link']] },
  icecream: { pencil: [381, 'Sprinkle line', '#E07A3A', 'sprinkle'], show: ['conedrop', 'Cone drop', ['cone', 'cherry']], paper: ['sundaemenu', 'Sundae menu', 20, ['sundae', 'spoon', 'cone', 'wafer', 'lolly', 'sprinkle']] },
  lights: { pencil: [382, 'Gull flight', '#5A7E9E', 'gull'], show: ['gullcall', 'Gull call', ['gull', 'crest']], paper: ['seachart', 'Sea chart', 186, ['anchor', 'ship', 'buoy', 'gull', 'ring', 'crest']] },
  market: { pencil: [383, 'Berry string', '#A8326E', 'berry'], show: ['orangeslices', 'Orange slices', ['slice', 'orange']], paper: ['fruitbowl', 'Fruit bowl', 70, ['banana', 'berry', 'pear', 'slice', 'grapes', 'orange']] },
  orchard: { pencil: [384, 'Blossom', '#D46A8E', 'blossom'], show: ['blossomfall', 'Blossom fall', ['blossom', 'leaf']], paper: ['blossomtime', 'Blossom time', 336, ['blossom', 'leaf', 'apple', 'blossom', 'ladder', 'bucket']] },
  shrooms: { pencil: [385, 'Snail trail', '#8A7A3E', 'snail'], show: ['forestfloor', 'Forest floor', ['cap', 'fern']], paper: ['fernglade', 'Fern glade', 150, ['fern', 'snail', 'cap', 'moss', 'puff', 'spore']] },
  owls: { pencil: [386, 'Twinkle', '#C8962E', 'twinkle'], show: ['nightflight', 'Night flight', ['owl', 'crescent']], paper: ['treehollow', 'Tree hollow', 30, ['hollow', 'owl', 'crescent', 'mouse', 'twinkle', 'owlet']] },
  toys: { pencil: [387, 'Yo-yo', '#3E9A5E', 'yoyo'], show: ['bouncyballs', 'Bouncy balls', ['ball', 'block']], paper: ['playroom', 'Playroom', 48, ['block', 'ball', 'yoyo', 'duckie', 'peg', 'top']] },
};

const hex = n => Math.round(n).toString(16).padStart(2, '0').toUpperCase();
/** A colour [k] of the way to white: the pencil's colour on a dark page. */
const lift = (c, k) => '#' + [1, 3, 5].map(i => hex(parseInt(c.slice(i, i + 2), 16) * (1 - k) + 255 * k)).join('');

/** The paid row's things of the month whose pack key is [key], in a pack's own words (papers, pencils, wins), or null. */
export function passThings(key) {
  const r = ROWS[key];
  if (!r) return null;
  const [n, name, day, g, was] = r.pencil; // (key: the name it was first sold under, which its id keeps)
  return {
    pencils: [{ n, name, ...(was ? { key: was } : {}), day, night: lift(day, 0.5), rarity: 'epic', gift: 'paid', line: { base: 'line', g, every: 3.4, size: 1.35, side: 'alt', grow: true } }],
    wins: [{ slot: 'show', id: r.show[0], name: r.show[1], rarity: 'rare', gift: 'paid', sound: 'confetti', gs: r.show[2], cols: [day, lift(day, 0.35), lift(day, 0.65), '#FFF6EE'], count: 0.2, spread: 900, size: 2.2, spin: 'turn', ms: 5200, still: 1500 }],
    papers: [{ id: r.paper[0], name: r.paper[1], rarity: 'epic', gift: 'paid', hue: r.paper[2], sat: 0.45, tile: r.paper[3], anim: 'drift' }],
  };
}
