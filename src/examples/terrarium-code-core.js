// =====================================================================
//  terrarium-code-core.js: the game code of "Moffhollow", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, rng and the music
//  chooser. Each constant below is one file of the finished project,
//  kept as text (String.raw keeps every character as typed). Inside the
//  text there are no backticks and no dollar-braces.
// =====================================================================

export const MAIN = String.raw`
// main.js: Moffhollow starts here.
//
// A small world in a mossy hollow. Little creatures called moffs live
// in it: they get hungry, sleepy, cold, lonely, bored and curious, and
// they decide for themselves what to do about it. You are an unseen
// hand. You can watch, nudge a moff, or change the world around them.
//
// The game is in two halves that never mix:
//
//   sim/    THE WORLD. Pure rules and numbers. It never draws, never
//           plays a sound and never reads a button, so it can run with
//           the screen off, thousands of days in a few seconds.
//   view/   THE WINDOW. Draws what the world looks like right now.
//   ui/     panels and menus.   scenes/  one file per screen.
//
// Start reading at sim/step.js (one tick of the world, in order), then
// sim/brain.js (how a moff chooses what to do: the heart of it).
//
//   state.js          the shared objects and the numbers everyone agrees on
//   rng.js            seeded random numbers: same seed, same world
//   sim/clock.js      time of day, seasons, light, temperature
//   sim/terrain.js    the grid of ground: water, sand, grass, moss, rock
//   sim/worldgen.js   grows a world from a seed
//   sim/plants.js     clover that grows and spreads; bushes that fruit
//   sim/objects.js    things in the world and what they offer
//   sim/weather.js    rain, snow, sun, wind, falling stars
//   sim/needs.js      the six needs, their curves, moods
//   sim/options.js    everything a moff could do right now
//   sim/brain.js      scoring the options and choosing one (utility AI)
//   sim/actions.js    doing it: a list of steps
//   sim/effects.js    what the "fx" words in data/actions.json do
//   sim/move.js       walking, and not standing on each other
//   sim/grid.js       "who is near me?" without asking everybody
//   sim/paths.js      flow fields: one map of arrows, many walkers
//   sim/social.js     who likes whom
//   sim/family.js     pairs, eggs, inheritance, growing old
//   sim/names.js      names from syllables
//   sim/moffs.js      making a moff; the loop that updates them all
//   sim/snibs.js      beetles: a three-state machine
//   sim/hooms.js      night gliders: a behaviour tree
//   sim/chronicle.js  the story so far, one line at a time
//   sim/stats.js      numbers over time, for the graph
//   sim/book.js       discoveries and wishes
//   sim/powers.js     what each of the player's tools does to the world
//   sim/step.js       one tick of everything, in order
//   sim/saveload.js   the whole world as one piece of data
//   input.js, hand.js the player's pointer, and using tools with it
//   music.js          picks the tune for the time of day
//   data/*.json       needs, traits, objects, actions, seasons, tools, syllables, book

import { scenes, loadMeta } from './state.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/play.js';
import './scenes/lab.js';

function init() {
  font('small');
  usemap(0);
  loadMeta();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the objects every other file needs to agree on.
//
// A file that imports a plain "export let x" gets a COPY that goes
// stale, so everything shared lives inside objects.

// ---- the size of the world ----
export const CELL = 16;              // the world is a grid of 16-pixel cells
export const CW = 48;                // 48 cells across
export const CH = 32;                // 32 cells down
export const NCELL = CW * CH;
export const WPX = CW * CELL;        // 768 x 512 pixels: about ten screens
export const HPX = CH * CELL;

// ---- time ----
// The world moves in TICKS. At speed 1 there are 20 ticks a second.
export const DAY = 1200;             // ticks in a day (one minute at speed 1)
export const SEASON_DAYS = 2;        // days in a season; four seasons make a year
export const YEAR = SEASON_DAYS * 4;

// ---- names for the numbers in the data files ----
export const TERR = { WATER: 0, SAND: 1, GRASS: 2, MOSS: 3, ROCK: 4 };
export const BIOME = ['pond', 'shore', 'meadow', 'grove', 'crag'];
export const N = { FOOD: 0, REST: 1, WARM: 2, COMPANY: 3, PLAY: 4, WONDER: 5 };
export const TR = { BRAVE: 0, GREEDY: 1, PLAYFUL: 2, LAZY: 3, FRIENDLY: 4, CURIOUS: 5 };
export const STAGE = { BABY: 0, YOUNG: 1, ADULT: 2, ELDER: 3 };
export const STAGE_NAME = ['baby', 'youngster', 'grown', 'elder'];

// THE WORLD. Everything the simulation knows is in here, and nothing
// else is: that is what lets saveload.js save it whole. newWorld() in
// sim/worldgen.js fills it in.
export const world = {};

// THE WINDOW. What the player is looking at and holding. None of this
// is part of the world: two players could look at one world differently.
export const view = {
  camX: 0, camY: 0,          // top-left of the screen, in world pixels
  follow: 0,                 // id of the moff the camera follows (0 = free)
  sel: 0,                    // id of the moff in the inspector
  page: 0,                   // inspector page: 0 needs, 1 brain, 2 life
  tool: 0,                   // index into data/tools.json
  speed: 1,                  // index into SPEEDS
  acc: 0,                    // fractions of a tick waiting to be run
  alpha: 0,                  // how far we are between two ticks (for smooth drawing)
  ticker: '', tickerT: 0,    // the line of news at the top
  toast: '', toastT: 0,      // a short message from the hand
  demo: false,               // true on the title screen: no HUD, the camera wanders
  menu: null,                // the open menu page, or null
};
export const SPEEDS = [0, 1, 3, 10];     // times normal speed; 0 is pause
export const TICKS_PER_FRAME = 1 / 3;    // at speed 1: one tick every three frames

// The brain view's notebook: when a moff with this id thinks, brain.js
// writes down every option and its score here so the screen can show them.
export const debug = { id: 0, opts: [], urg: [0, 0, 0, 0, 0, 0], tick: 0, why: '' };

export const meta = { seed: 0, worlds: 0, bestPop: 0, hasSave: false };   // kept between visits
export const scenes = {};            // the scenes put themselves in here

// Where each picture sits on the tile sheet (see the ART tab).
export const T = {
  GRASS: 1, SAND: 4, MOSS: 6, ROCK: 8, WATER: 10, EDGE_T: 12, EDGE_L: 13, EDGE_O: 14, EDGE_I: 15,
  CLOVER: 16, FRINGE: 20, EMOTE: 32, TOOL: 64, SEASON: 84, WEATHER: 88, BOLT: 92, HEART: 93, POP: 94, PIP: 95,
  BUSH: 96, BUSH_LEAF: 98, BUSH_FRUIT: 100, SAPLING: 102, STONE: 104, BURROW: 106, HUM: 108, TOY: 112, FOOD: 114,
  SHROOM: 116, FLOWER: 118, REED: 120, EGG: 122, STAR: 124, BUBBLE: 126,
  MOFF: 160, HOOM: 186, HOOM_SLEEP: 190, SNIB: 224, HAND: 228, GRAB: 230, RING: 232, SHADOW: 233, ZED: 234,
};
// moff pictures: which 16x16 block for each pose (two frames each)
export const POSE = { idle: [160, 162], walk: [164, 166], eat: [168, 170], sleep: [172, 172], sit: [174, 174], hop: [176, 160], held: [178, 178], look: [180, 180], talk: [182, 160] };

// What each palette is for. 0, 10 and 11 keep their colours at night; the rest are tinted.
export const PAL = { UI: 0, LAND: 1, LAND2: 2, PLANT: 3, THING: 4, COAT: 5, CRIT: 9, GLOW: 10, EMOTE: 11, ELDER: 12 };

// Colour numbers are palette x 16 + slot. Palette 0 is the user interface.
export const C = { BLACK: 0, INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8, SKY: 9, BLUE: 10, PURPLE: 11, PINK: 12, BROWN: 13, TAN: 14, DARK: 15 };

// ---- save data that is not the world: one small object under one key ----
export function loadMeta() {
  const saved = load('meta', null);
  if (saved) Object.assign(meta, saved);
}
export function saveMeta() { save('meta', meta); }

export function toast(text) { view.toast = text; view.toastT = 150; }
`;

export const RNG = String.raw`
// rng.js: random numbers you can ask for again.
//
// The built-in rnd() is different every time, which is right for a
// sparkle but wrong for a WORLD. The simulation only ever uses the
// generator in this file. It is a little sum that turns one number into
// the next (it is called mulberry32), so the whole future of the world
// is decided by one number: world.rs, the generator's state.
//
// Because world.rs lives in the world, saving the world saves the
// dice too: a loaded game rolls exactly what the unsaved one would have.

import { world } from './state.js';

// a number from 0 up to (not including) 1
export function rand() {
  world.rs = (world.rs + 0x6D2B79F5) >>> 0;
  let x = world.rs;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}
export function randi(n) { return flr(rand() * n); }          // a whole number 0 to n - 1
export function chance(p) { return rand() < p; }
export function rpick(list) { return list[randi(list.length)]; }
export function rrange(a, b) { return a + rand() * (b - a); }

// Roughly bell-shaped, centred on 0, mostly between -1 and 1: three dice
// added together bunch up in the middle. Used for small mutations.
export function bell() { return (rand() + rand() + rand()) * 2 / 3 - 1; }

// Stir whole numbers into one new number. The same inputs always give the
// same output, with no state at all: good for "what is at cell (x, y)?".
export function mix(a, b) {
  let x = (a ^ Math.imul(b + 0x9E3779B9, 0x85EBCA6B)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45D9F3B) >>> 0;
  return (x ^ (x >>> 13)) >>> 0;
}
export function hash01(x, y, seed) { return mix(mix(seed, x), y) / 4294967296; }

// Pick from a list of weights: [1, 3] gives index 1 three times in four.
// See docs: "weighted choice". Returns the index.
export function weighted(weights) {
  let total = 0;
  for (const w of weights) total += w;
  let roll = rand() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll < 0) return i;
  }
  return weights.length - 1;
}
`;

export const MUSIC = String.raw`
// music.js: picks the tune for the hour.
//
// music() does nothing when asked for the tune that is already playing,
// so this can be called every frame without restarting anything.

import { world } from './state.js';
import { light, season } from './sim/clock.js';

export function chooseMusic() {
  if (light() < 0.3) music('night');
  else if (season() === 3) music('frost');
  else music('day');
}
`;
