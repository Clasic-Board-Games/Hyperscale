// Customer brand colours. Every signed customer keeps one colour (cu.brand) for as long as it is with you.
// The logos are drawn by the client (packages/client/src/game/brands.js).
export const BRAND_COLORS = {
  orange: ['Orange', '#ff7a2e'], sky: ['Sky', '#38b8ff'], lime: ['Lime', '#a8de35'], violet: ['Violet', '#9a78ff'],
  yellow: ['Yellow', '#ffd23e'], pink: ['Pink', '#ff86c3'], teal: ['Teal', '#17cdb8'], copper: ['Copper', '#cf9160'],
  royal: ['Royal blue', '#5273ff'], magenta: ['Magenta', '#df55f2'], silver: ['Silver', '#ccd6e2'], mint: ['Mint', '#a5f2cd'],
};
const ORDER = Object.keys(BRAND_COLORS);
const FULL = {
  'Pebble Pizza Co': 'orange', 'Moonlight Memes': 'violet', 'Gnome Garden Supply': 'lime', 'CloudCuckoo Travel': 'sky', 'Byte Me Bakery': 'pink', 'Robo Rodeo AI': 'copper', 'Sneaky Socks Inc': 'silver', 'Quantum Quiche': 'yellow',
  'Pixel Forge': 'royal', 'Dragon Byte Games': 'teal', 'Lucky Loot Studio': 'lime', 'Turbo Turtle Games': 'mint', 'Mighty Meeple': 'orange', 'Neuron Noodle Labs': 'magenta', 'Deep Dish AI': 'copper', 'Tensor Toast': 'yellow',
  'Gradient Goose': 'sky', 'Synapse Soup': 'pink', 'Couch Concerts': 'violet', 'Popcorn Live': 'yellow', 'Big Match TV': 'orange', 'Midnight Marathon': 'royal', 'Front Row Now': 'magenta',
};
const FIRST = {
  Pebble: 'silver', Moonlight: 'violet', Gnome: 'lime', Byte: 'pink', Robo: 'copper', Sneaky: 'silver', Quantum: 'magenta', Tidal: 'teal', Maple: 'orange', Comet: 'sky',
  Pixel: 'royal', Rusty: 'copper', Velvet: 'magenta', Echo: 'teal', Lucky: 'lime', Polar: 'mint', Sunny: 'yellow', Juniper: 'mint', Rocket: 'orange', Cosmo: 'royal',
};
/** The colour a customer would like best, from its name. */
export const favColor = name => FULL[name] || FIRST[String(name).split(' ')[0]] || 'silver';
/** The colour a new customer gets: its favourite if nobody has it, else the next one that the fewest customers use. */
export function nextBrand(st, name) {
  const used = {}; st.customers.forEach(c => { if (c.brand) used[c.brand] = (used[c.brand] || 0) + 1; });
  const fav = favColor(name), at = ORDER.indexOf(fav), min = Math.min(...ORDER.map(k => used[k] || 0));
  return ORDER.slice(at).concat(ORDER.slice(0, at)).find(k => (used[k] || 0) === min);
}
/** Gives every customer without a (known) colour one, in the order they signed. */
export function brandAll(st) { st.customers.forEach(c => { if (!Object.hasOwn(BRAND_COLORS, c.brand)) { delete c.brand; c.brand = nextBrand(st, c.name); } }); return st; }
/** Picks a colour for a customer. If someone else has it, the two swap. */
export function setBrand(st, custId, color) {
  const cu = st.customers.find(c => c.id === custId); if (!cu || !Object.hasOwn(BRAND_COLORS, color) || cu.brand === color) return false;
  const other = st.customers.find(c => c !== cu && c.brand === color); if (other) other.brand = cu.brand; cu.brand = color; return true;
}
