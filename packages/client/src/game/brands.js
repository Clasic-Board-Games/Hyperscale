// Customer logos, drawn as SVG from the customer's name. Which colour each customer has is part of the
// career (rules/src/brands.js).
import { HS } from '@hyperscale/rules';
import { GLYPHS } from './glyphs.js';

const COLORS = HS.BRAND_COLORS, INK = '#101624', W = '#ffffff';

// ---- the eight original customers get a hand-drawn mark (100 x 100) ----
const st = (w = 3.4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const HERO = {
  'Pebble Pizza Co': `<path d="M50 20c19 0 33 13 33 31S69 84 49 84 16 70 17 51 31 20 50 20z" fill="#c9752a" ${st()}/><path d="M50 27c15 0 26 10 26 24S65 77 49 77 23 66 24 51s11-24 26-24z" fill="#ffdf7a"/><g fill="#7d8796" ${st(2.4)}><path d="M35 34c5-2 10 1 10 5s-4 6-8 5-7-8-2-10z"/><path d="M63 32c5 0 8 4 6 8s-8 4-10 1 0-9 4-9z"/><path d="M31 60c4-2 8 0 8 4s-4 5-7 4-4-6-1-8z"/><path d="M62 65c4-2 8 1 7 4s-6 5-8 2-2-5 1-6z"/></g><circle cx="42" cy="50" r="4.2" fill="${INK}"/><circle cx="59" cy="50" r="4.2" fill="${INK}"/><circle cx="43.500" cy="48.500" r="1.400" fill="#fff"/><circle cx="60.500" cy="48.500" r="1.400" fill="#fff"/><path d="M42 57c4 7 13 7 17 0z" fill="#b92f2f" ${st(2.4)}/>`,
  'Moonlight Memes': `<path d="M61 15A37 37 0 1 0 85 66 31 31 0 0 1 61 15z" fill="#fff3c4" ${st()}/><path d="M22 40h42v5h-3v5h-4v4H46v-4h-4v-5h-3v5h-4v4H26v-4h-4z" fill="${INK}"/><path d="M27 43h4v3h-4zM47 43h4v3h-4z" fill="#fff"/><path d="M34 65c6 6 15 6 21 1" fill="none" ${st(3.6)}/><path d="M76 20l2.500 6.500L85 29l-6.500 2.500L76 38l-2.500-6.500L67 29l6.500-2.500z" fill="#fff"/>`,
  'Gnome Garden Supply': `<path d="M50 10c9 9 20 27 23 39H27c3-12 14-30 23-39z" fill="#e8433c" ${st()}/><path d="M25 50c0-5 50-5 50 0 4 20-12 36-25 38-13-2-29-18-25-38z" fill="#fff" ${st()}/><path d="M32 49h36c0 9-8 13-18 13s-18-4-18-13z" fill="#ffc9a1"/><ellipse cx="50" cy="59" rx="7" ry="6" fill="#ff9d78" ${st(2.6)}/><circle cx="40" cy="54" r="2.800" fill="${INK}"/><circle cx="60" cy="54" r="2.800" fill="${INK}"/><path d="M39 68c5 4 17 4 22 0" fill="none" ${st(3)}/><path d="M55 32c2-9 10-12 17-11 0 8-6 14-17 11z" fill="#c9f26b" ${st(2.6)}/>`,
  'CloudCuckoo Travel': `<path d="M32 40c0-14 10-22 21-22 12 0 20 9 20 20 0 16-8 30-24 30-11 0-17-12-17-28z" fill="#ffb02e" ${st()}/><path d="M47 19c-2-6-7-8-11-7 1 3 2 5 4 7-4-1-7 0-9 3 4 1 8 2 12 1" fill="#ffb02e" ${st(2.8)}/><path d="M71 32l17 6-16 7z" fill="#ff5b3a" ${st(2.8)}/><circle cx="60" cy="33" r="6.500" fill="#fff" ${st(2.4)}/><circle cx="62" cy="33.500" r="2.800" fill="${INK}"/><path d="M35 45c8-2 15 2 17 11-9 4-16 1-17-11z" fill="#e07c12" ${st(2.6)}/><path d="M24 86c-9 0-14-5-14-11s5-11 12-11c2-7 8-10 14-10 7 0 11 3 14 8 3-3 6-4 10-4 7 0 12 5 12 10 8 0 14 4 14 10 0 5-5 8-11 8z" fill="#fff" ${st()}/>`,
  'Byte Me Bakery': `<path d="M50 16c4 0 8 .7 12 2 0 5 3 8 7 8 0 5 4 9 9 8 0 4 2 7 5 8 1 3 1 5 1 8a34 34 0 1 1-34-34z" fill="#d9954c" ${st()}/><path d="M50 21c3 0 6 .4 8 1 1 5 4 8 8 9 1 4 5 8 9 8 1 3 2 5 4 6 1 12-3 13-7 11-4-2-6 1-6 5s-5 7-9 4-8 0-10 4-9 3-10-2-5-6-9-5-7-2-7-9c0-19 13-32 29-32z" fill="#fff"/><circle cx="50" cy="51" r="9.500" fill="#ff86c3" ${st(3)}/><g><path d="M30 35h7v7h-7z" fill="#38b8ff"/><path d="M45 27h7v7h-7z" fill="#ffd23e"/><path d="M28 51h7v7h-7z" fill="#ff5b3a"/><path d="M59 38h7v7h-7z" fill="#7b5cff"/><path d="M65 50h6v6h-6z" fill="#17b98a"/></g>`,
  'Robo Rodeo AI': `<rect x="27" y="42" width="46" height="38" rx="9" fill="#e6eef6" ${st()}/><path d="M20 55h7v13h-7zM73 55h7v13h-7z" fill="#8da0b5" ${st(2.8)}/><rect x="33" y="49" width="34" height="14" rx="7" fill="${INK}"/><circle cx="42" cy="56" r="4" fill="#3fe9ff"/><circle cx="58" cy="56" r="4" fill="#3fe9ff"/><path d="M38 70h24M44 67v7M50 67v7M56 67v7" ${st(2.400)}/><path d="M31 37c1-13 5-22 11-22 4 0 5 3 8 3s4-3 8-3c6 0 10 9 11 22z" fill="#7a4522" ${st()}/><path d="M31 31h38l1 7H30z" fill="#ffd23e" ${st(2.400)}/><path d="M8 34c9 2 15 4 23 4h38c8 0 14-2 23-4-3 9-12 14-23 14H31C20 48 11 43 8 34z" fill="#94552a" ${st()}/>`,
  'Sneaky Socks Inc': `<path d="M36 13h30v38c0 5 2 8 6 12l9 8c7 7 1 17-9 17-7 0-12-2-17-7L42 69c-4-4-6-8-6-14z" fill="#4b5cff" ${st()}/><path d="M34 11h34v11H34z" fill="#fff" ${st()}/><path d="M69 87c-3-7 2-15 11-18l1 2c7 7 1 16-9 17z" fill="#ffd23e" ${st(2.800)}/><path d="M28 32c8-4 15-3 23 0 8-3 15-4 23 0 0 10-5 16-12 16-5 0-8-3-11-6-3 3-6 6-11 6-7 0-12-6-12-16z" fill="${INK}"/><ellipse cx="41" cy="38.500" rx="5" ry="3.800" fill="#fff"/><ellipse cx="61" cy="38.500" rx="5" ry="3.800" fill="#fff"/><circle cx="43" cy="38.500" r="2.200" fill="${INK}"/><circle cx="63" cy="38.500" r="2.200" fill="${INK}"/>`,
  'Quantum Quiche': `<g fill="none" stroke="#5a37d6" stroke-width="4.200"><ellipse cx="50" cy="50" rx="42" ry="15" transform="rotate(28 50 50)"/><ellipse cx="50" cy="50" rx="42" ry="15" transform="rotate(-28 50 50)"/></g><path d="M22 47h56l-6 25c-1 4-4 6-8 6H36c-4 0-7-2-8-6z" fill="#c9752a" ${st()}/><path d="M33 53l3 20M44 53l1.500 21M56 53l-1.500 21M67 53l-3 20" ${st(2.400)}/><path d="M17 46c0-6 4-7 7-6 1-6 8-8 12-4 2-6 11-7 14-1 3-6 12-5 14 1 4-4 11-2 12 4 3-1 7 0 7 6 0 5-4 6-7 6H24c-3 0-7-1-7-6z" fill="#fff0a8" ${st()}/><circle cx="37" cy="44" r="3" fill="#17a86b"/><circle cx="50" cy="42" r="3" fill="#e8433c"/><circle cx="62" cy="45" r="3" fill="#17a86b"/><circle cx="13" cy="30" r="5" fill="#5a37d6" ${st(2.200)}/><circle cx="87" cy="30" r="5" fill="#ff3fb4" ${st(2.200)}/><circle cx="50" cy="19" r="0" />`,
};

// ---- everyone else is put together from their name: business -> glyph ----
const FULL = {
  'Pixel Forge': 'anvil-impact', 'Dragon Byte Games': 'dragon-head', 'Lucky Loot Studio': 'clover', 'Turbo Turtle Games': 'turtle', 'Mighty Meeple': 'meeple',
  'Neuron Noodle Labs': 'noodles', 'Deep Dish AI': 'full-pizza', 'Tensor Toast': 'toaster', 'Gradient Goose': 'goose', 'Synapse Soup': 'brain',
  'Couch Concerts': 'sofa', 'Popcorn Live': 'popcorn', 'Big Match TV': 'basketball-ball', 'Midnight Marathon': 'owl', 'Front Row Now': 'theater-curtains',
};
const BIZ = {
  'Pizza Co': 'pizza-slice', Memes: 'jester-hat', 'Garden Supply': 'flower-pot', Bakery: 'bread-slice', 'Rodeo AI': 'robot-helmet', 'Socks Inc': 'socks', Labs: 'bubbling-flask', Streaming: 'film-strip', 'Credit Union': 'bank', Games: 'joystick', Health: 'health-normal', Logistics: 'cargo-crate', Travel: 'suitcase', Robotics: 'vintage-robot', Music: 'musical-notes', News: 'newspaper', Shoes: 'running-shoe', Analytics: 'histogram',
  Blog: 'quill-ink', 'Food Truck': 'food-truck', 'Barber Shop': 'scissors', 'Book Club': 'white-book', 'Bike Repair': 'dutch-bike', 'Dog Walkers': 'sitting-dog', 'Flower Stand': 'rose', 'Yoga Studio': 'meditation', 'Comic Shop': 'domino-mask', 'Lemonade Stand': 'lemon', 'Chess Club': 'chess-knight', 'Taco Cart': 'tacos',
};
// the first word picks the shape behind the mark
const FIRST = {
  Pebble: 'stone-pile', Moonlight: 'moon', Gnome: 'pointy-hat', Byte: 'processor', Robo: 'robot-antennas', Sneaky: 'ninja-mask', Quantum: 'atom', Tidal: 'big-wave', Maple: 'maple-leaf', Comet: 'comet-spark',
  Pixel: 'cubes', Rusty: 'gears', Velvet: 'cut-diamond', Echo: 'echo-ripples', Lucky: 'horseshoe', Polar: 'penguin', Sunny: 'sun', Juniper: 'berry-bush', Rocket: 'rocket', Cosmo: 'ringed-planet',
};
function parts(name) {
  if (HERO[name]) return { hero: HERO[name] };
  if (FULL[name]) return { glyph: FULL[name] };
  const i = String(name).indexOf(' '), word = i < 0 ? name : name.slice(0, i);
  return { glyph: BIZ[name.slice(i + 1)] || 'server-rack', back: FIRST[word] || 'cubes' };
}
const mix = (hex, to, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + parseInt(to.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
let uid = 0;
/** The logo as an SVG string. `small` drops the shape behind the mark so it stays readable at rack size. */
export function logo(name, color, size = 48, small = size < 30) {
  const hex = (COLORS[color] || COLORS.silver)[1], p = parts(name), id = 'cb' + (uid++), dk = mix(hex, '#0a0f1c', 0.62), G = g => GLYPHS[g] || '';
  const inner = p.hero ? (small ? `<g transform="translate(50 50) scale(1.080) translate(-50 -50)">${p.hero}</g>` : p.hero)
    : `${p.back && !small ? `<g transform="translate(34 -8) scale(.15)" fill="${mix(hex, '#0a0f1c', 0.2)}">${G(p.back)}</g>` : ''}${small ? '' : `<g transform="translate(17 21) scale(.13)" fill="${dk}">${G(p.glyph)}</g>`}<g transform="translate(${small ? '11 11' : '17 17'}) scale(${small ? 0.152 : 0.13})" fill="${small ? INK : '#fff'}" ${small ? '' : `stroke="${INK}" stroke-width="16" paint-order="stroke" stroke-linejoin="round"`}>${G(p.glyph)}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="${name.replace(/[<>&"]/g, '')} logo"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(hex, W, 0.16)}"/><stop offset="1" stop-color="${mix(hex, '#0a0f1c', small ? 0.1 : 0.2)}"/></linearGradient><clipPath id="${id}c"><rect x="2" y="2" width="96" height="96" rx="24"/></clipPath></defs><rect x="2" y="2" width="96" height="96" rx="24" fill="url(#${id})"/><g clip-path="url(#${id}c)">${inner}</g>${small ? '' : `<rect x="4" y="4" width="92" height="92" rx="22" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="2"/>`}</svg>`;
}
