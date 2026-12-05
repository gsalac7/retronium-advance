// =====================================================================
//  deepwell-code-core.js: the game code of "Deepwell", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, record (the save),
//  input and fx. Each constant below is one file of the finished
//  project, kept as text. Inside the text there are no backticks and no
//  dollar-braces, so it can sit in a JavaScript template string.
// =====================================================================

export const MAIN = String.raw`
// main.js: Deepwell starts here.
//
// The village well has run dry. Wren, the well-keeper's apprentice,
// climbs down with a copper ladle to find out what stopped the spring.
// It is an explore-and-unlock platformer: one connected world of rooms,
// and five charms that each open paths you have already walked past.
//
// The game is many small files. Follow the imports to find your way:
//
//   state.js          tile numbers, flags, colours and the shared objects
//   record.js         the save record: everything the world remembers
//   input.js          buttons folded into one "pad" of intentions
//   fx.js             hit-stop, banners, the fade between rooms
//   tiles.js          what is at this pixel? (walls, planks, vines, water)
//   mover.js          moving a box through that world
//   world.js          the grid of rooms: who is next to whom
//   logic.js          PROVES the game can be finished (a model checker)
//   rooms.js          paints one room and fills it with things
//   camera.js         where the screen looks
//   backdrop.js       the far layers and each area's colours
//   hero/             Wren: core.js (the state machine) and its states
//   things.js         charms, hearts, wellstones, levers, rafts
//   foes/             base.js (what all creatures share) + one file each
//   bosses/           common.js + one file per boss
//   ui/               hud, the map screen, menus, pause
//   scenes/           title, howto, play, ending
//   data/*.json       the rooms of each area, creatures, areas, charms

import { scenes } from './state.js';
import { prove } from './logic.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/play.js';
import './scenes/ending.js';

function init() {
  font('small');
  usemap('room');
  collidelayers(1);        // only layer 1 holds walls; water and decorations must not block
  prove();                 // check the world is finishable before anyone plays it (see logic.js)
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the things every other file must agree on.
//
// A file that imports a plain "export let hp" gets a COPY that goes
// stale, so everything shared lives inside objects: every file that
// imports "game" sees the same, live game.

// Where each picture sits on the tile sheet (see the ART tab). Blocks are
// 16x16, so each number is the top-left tile of a 2x2 group.
export const T = {
  TOP: 2, GROUND: 4, SLICK: 6, ONEWAY: 8, SPIKE: 10, SPIKE_DN: 12, WATER_TOP: 14, WATER: 16,
  VINE: 18, SOFT: 20, CRACK: 22, DOOR: 24, GATE: 26, WATER_TOP2: 28, GROUND2: 30,
  SAVE: 64, SAVE_LIT: 66, LEVER: 68, LEVER_ON: 70, HEART: 72, TEMPER: 74, KEY: 76, CHARM: 78,
  RAFT: 80, SPRING: 84, HUD_HEART: 88, HUD_EMPTY: 89, SHOT: 90, SHOT2: 91, HUD_KEY: 120, SLASH: 92, SLASH2: 94,
  TUFT: 128, STALAC: 130, SHROOM: 132, CHAIN: 134, CRYSTAL: 136,
  HERO: 192, BEAST: 320, BOSS: 448, FAR_A: 640, FAR_B: 656, NEAR: 896,
};

// Tile flags: what a tile MEANS. The art sets them; the code only asks.
export const F = { SOLID: 0, ONEWAY: 1, VINE: 2, WATER: 3, SPIKE: 4, SLICK: 5, SOFT: 6, CRACK: 7 };

// Colour numbers are palette x 16 + slot.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8, SKY: 9, BLUE: 10, PURPLE: 11, PINK: 12, BROWN: 13, TAN: 14, DARK: 15,
  VOID: 16,          // the room palette's slot 0: the dark behind everything
  STONE: 19, MOSS: 22, PALE: 23, GLOW: 31,
  WHITE: 104, CYAN: 108,
};
export const PAL = { UI: 0, ROOM: 1, HERO: 2, MOSS: 3, EMBER: 4, COLD: 5, THING: 6, FLASH: 7, AREA: 8 };

export const BLOCK = 16;           // a room is typed in 16-pixel blocks
export const SCREEN_W = 15;      // blocks on one screen, across
export const SCREEN_H = 10;      // ...and down

// The five charms and the key, in the order the world hands them out.
export const ABILITIES = ['wall', 'dash', 'swim', 'stomp', 'double'];

// The game as it is right now. "rec" is the save record (record.js).
export const game = {
  rec: null,
  room: null,          // the room being played (an entry of world.js)
  stop: 0,             // hit-stop: frames to stand still
  trans: null,         // a room change in progress
  locked: false,       // a boss fight: no leaving
  boss: null,
  paused: false, mapOpen: false,
  banner: null,        // { title, text, t }
  areaShown: -1,
  proof: null,         // what logic.js found
  rng: 1,
};
export const hero = {};
export const scenes = {};     // the scenes put themselves in here (so they need not import each other)

// Random numbers that repeat: the same play gives the same game, which is
// what lets a test play it. (burst() sparkles use rnd(); they change nothing.)
export function roll() {
  game.rng = (game.rng * 1103515245 + 12345) & 0x7fffffff;
  return game.rng / 0x7fffffff;
}
`;

export const RECORD = String.raw`
// record.js: the save record.
//
// The whole world is rebuilt from two things: the room files (which
// never change) and this small record (which only grows). A door is
// not "open" anywhere in memory; it is open because its flag is in
// rec.flags, and the room is painted without it. That is why saving is
// one line and why nothing can get out of step.
//
// Charms, bosses and levers go into the record the moment they happen.
// Dying sends Wren back to the last wellstone but keeps what she found.
// Only a wellstone writes the record to the player's browser.

import { game } from './state.js';
import { rooms } from './world.js';

const KEY = 'deepwell';

export function newRecord() {
  return {
    v: 1,
    room: 'a1', sx: 40, sy: 130,      // where the last wellstone was (the start, until one is touched)
    flags: [],                        // charms, the key, beaten bosses, pulled levers, broken floors
    items: [],                        // hearts and tempers taken, as "room:cell"
    broken: {},                       // soft and cracked blocks gone, per room
    seen: [],                         // map cells visited, as y * 16 + x
    hearts: 4, dmg: 1,
    frames: 0, deaths: 0, done: false,
  };
}

export const has = (flag) => game.rec.flags.includes(flag);

export function give(flag) {
  if (!has(flag)) game.rec.flags.push(flag);
}

export const took = (id) => game.rec.items.includes(id);
export function take(id) { if (!took(id)) game.rec.items.push(id); }

export function saveGame() { save(KEY, game.rec); }
export function loadGame() {
  const r = load(KEY, null);
  return r && r.v === 1 ? r : null;
}
export function wipeGame() { save(KEY, null); }

// How much of the world's treasure has been found, 0 to 100.
// The total is counted from the room files, so adding a heart to a room
// changes the percentage without touching this file.
let total = 0;
export function percent() {
  if (!total) for (const r of rooms) for (const row of r.rows) for (const ch of row) if ('A+*K'.includes(ch)) total++;
  const got = game.rec.items.length + game.rec.flags.filter((f) => ['wall', 'dash', 'swim', 'stomp', 'double', 'key'].includes(f)).length;
  return flr(got * 100 / total);
}

// 3723 frames -> "1:02.05"
export function clock(frames) {
  const s = flr(frames / 60), cs = flr((frames % 60) * 100 / 60);
  return flr(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60) + '.' + (cs < 10 ? '0' : '') + cs;
}
`;

export const INPUT = String.raw`
// input.js: buttons become intentions.
//
// The rest of the game never asks "is Z down?". It asks "does the
// player want to jump?". All the button reading is here, once a frame,
// so changing the controls (or letting a test hold the pad) is one file.

export const pad = {
  x: 0, y: 0,                    // -1, 0 or 1: which way the stick leans
  jump: false, jumpHeld: false,  // pressed this frame / still held
  attack: false, dash: false,
  up: false, down: false,        // pressed this frame (for menus and vines)
  start: false, select: false,
};

let frozen = false;

export function readPad() {
  // After a frame the game skipped (hit-stop, a room change) presses are
  // ADDED to the ones waiting, not replaced: a press is true for one frame
  // only, and a skipped frame must not eat it.
  const keep = frozen;
  frozen = false;
  pad.x = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  pad.y = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);
  pad.jump = btnp('a') || (keep && pad.jump);
  pad.jumpHeld = btn('a');
  pad.attack = btnp('b') || (keep && pad.attack);
  pad.dash = btnp('r') || btnp('l') || (keep && pad.dash);
  pad.up = btnp('up');
  pad.down = btnp('down');
  pad.start = btnp('start');
  pad.select = btnp('select');
}

// Call this on a frame where the game does not move.
export function freezePad() { frozen = true; }

// Is the pointer over this box, and was it clicked? Menus use it so a
// mouse or a finger works wherever the buttons do.
export function clicked(x, y, w, h) {
  const m = mouse();
  return m.inside && mbtnp() && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
}
export function hovering(x, y, w, h) {
  const m = mouse();
  return m.inside && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
}
`;

export const FX = String.raw`
// fx.js: the small tricks that make a hit feel like a hit.
//
//   hitStop(n)   the whole game holds still for n frames (see play.js)
//   banner()     the box that names a new charm or a new area
//   puff()       dust at somebody's feet

import { game, C } from './state.js';

export function hitStop(frames) {
  game.stop = max(game.stop, frames);
}

export function banner(title, text, frames) {
  game.banner = { title, text: text || '', t: frames || 240, age: 0 };
}

export function updateBanner() {
  const b = game.banner;
  if (!b) return;
  b.age++;
  if (--b.t <= 0) game.banner = null;
}

export function drawBanner() {
  const b = game.banner;
  if (!b) return;
  // slide in from the top, slide out at the end
  const k = min(1, b.age / 12, b.t / 12);
  const h = b.text ? 30 : 16;
  const y = -h + ease(k, 'out') * (h + 22);
  panel(30, y, 180, h, C.DARK, C.CREAM);
  print(b.title, (W - textw(b.title, { font: 'big' })) / 2, y + 4, C.YELLOW, { font: 'big' });
  if (b.text) print(b.text, (W - textw(b.text)) / 2, y + 18, C.CREAM);
}

export function puff(x, y, n) {
  burst(x, y, [C.PALE, C.STONE], n || 5, { angle: -PI / 2, spread: 2.6, speed: 0.9, life: 14 });
}

export function sparks(x, y, colors, n) {
  burst(x, y, colors, n || 10, { speed: 2, life: 22, gravity: 0.08 });
}
`;
