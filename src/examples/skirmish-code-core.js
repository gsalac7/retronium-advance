// =====================================================================
//  skirmish-code-core.js: the game code of "Reedmarch", part 1
// ---------------------------------------------------------------------
//  The files every other file leans on: main, state, input, fx and the
//  one list widget every menu is made of. Each constant below is one file
//  of the finished project, kept as text (String.raw keeps every
//  character as typed). Inside the text there are no backticks and no
//  dollar-braces, so it can sit in a JavaScript template string.
// =====================================================================

export const MAIN = String.raw`
// main.js: Reedmarch starts here.
//
// A turn-based tactics game: a ferry-keeper's daughter and her militia
// against the Baron's Tollmen, over six small battlefields.
//
// The game is many small files. Follow the imports to find your way:
//
//   state.js            the campaign (who you have, which chapter), options, tile numbers
//   rng.js              seeded dice, so a turn can be replayed
//   input.js            keyboard, gamepad and mouse folded into one "pad"
//   fx.js               sounds, floating words, the banner
//   ui/list.js          the one menu widget every menu is made of
//
//   battle/board.js     THE RULES: the board as plain data
//   battle/units.js       units, levels, experience
//   battle/range.js       how far can it walk (Dijkstra flood fill)
//   battle/path.js        the route to one square (A*)
//   battle/combat.js      the combat formula and the forecast
//   battle/fog.js         fog of war
//   battle/setup.js       lay out a battle from a map file
//   battle/act.js         move, attack, heal, item, seize, wait
//   battle/phase.js       whose turn, who won, snapshots
//   battle/ai.js        THE COMPUTER: scores every option (utility AI)
//   battle/aiturn.js      plays a phase with it
//   battle/turn.js      THE SCREEN: the turn state machine
//   battle/you.js         the player's states: idle, move, action, target, item
//   battle/them.js        the other states: anim, dawn, foe, auto, menu, over
//   battle/anim.js        the animation queue
//   battle/view.js        camera, cursor, painting the map
//   battle/draw.js        drawing units, ranges, the route
//   battle/hud.js         the strips, the forecast panel
//   battle/debug.js       the AI score overlay
//   scenes/             title, howto, story, battle, result
//   data/*.json         classes, terrain, items, AI temperaments, roster, maps, story

import { scenes, loadCamp } from './state.js';
import './scenes/title.js';
import './scenes/howto.js';
import './scenes/story.js';
import './scenes/battle.js';
import './scenes/result.js';

function init() {
  font('small');
  loadCamp();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the objects every other file needs to agree on.
//
// A file that imports a plain "export let chapter" gets a COPY that goes
// stale, so everything shared lives inside objects: every file that
// imports "camp" sees the same, live campaign.

import ROSTER from './data/roster.json';
import { statsAt } from './battle/units.js';

// Where each picture sits on the tile sheet (see the ART tab).
export const T = {
  LAND: 64,          // 16x16 ground pictures: tile 64 + 2 x the terrain's "tile"
  MOVE: 128, STRIKE: 130, MEND: 132, FOG: 134, CURSOR: 136, FLAG: 140, RING: 142,
  ICON: 192,         // 8x8: one per weapon, then star, crown, up, down, heart, pointer
  STAR: 199, CROWN: 200, UP: 201, DOWN: 202, HEART: 203, POINTER: 204,
  UNIT: 256,         // 16x16 units, two frames each (see unitTile in battle/draw.js)
};

export const ICONS = { blade: 0, axe: 1, pike: 2, bow: 3, magic: 4, staff: 5, none: 6 };

// What each palette is for.
export const PAL = { UI: 0, LAND: 1, YOU: 2, FOE: 3, DONE: 4, WHITE: 5 };

// Colour numbers are palette x 16 + slot. These are palette 0, used by name.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, RED: 4, ORANGE: 5, YELLOW: 6, GREEN: 7, TEAL: 8,
  SKY: 9, BLUE: 10, PURPLE: 11, PINK: 12, BROWN: 13, TAN: 14, DARK: 15,
};

export const CELL = 16;                       // a board square is 16 pixels

// THE CAMPAIGN: everything that lasts longer than one battle.
export const camp = {
  chapter: 0,        // 0-5: which battle is next
  level: 1,          // difficulty: a row of data/difficulty.json
  seed: 1,           // the campaign's dice seed
  roster: [],        // the militia: { id, name, cls, lvl, xp, stats, auto, lord }
  bag: {},           // the shared satchel: { poultice: 2, ... }
  battle: null,      // a battle in progress, as a snapshot (see battle/phase.js)
  tries: 0,          // battles lost so far: a new try gets new dice
  turns: 0,          // turns taken so far, for the last screen
  won: false,
};

export const opts = { scores: false, fast: false };   // the two switches in the camp menu
export const scenes = {};      // the scenes put themselves in here (so they need not import each other)
export const pass = {};        // a note from one scene to the next (which lines to say, where to go after)

// Everyone whose "joins" chapter has come walks into the roster.
export function recruit() {
  const fresh = [];
  for (const m of ROSTER) {
    if (m.joins > camp.chapter + 1 || camp.roster.some((r) => r.id === m.id)) continue;
    camp.roster.push(Object.assign({}, m, { xp: 0, stats: statsAt(m.cls, m.lvl) }));
    fresh.push(m.name);
  }
  return fresh;
}

export function newCampaign(level) {
  Object.assign(camp, { chapter: 0, level, seed: 1 + flr(rnd(99999)), roster: [], bag: { poultice: 2 }, battle: null, tries: 0, turns: 0, won: false });
  recruit();
  saveCamp();
}

// ---- save data: the whole campaign under one key ----

export function saveCamp() {
  save('reedmarch', camp);
}

export function loadCamp() {
  const saved = load('reedmarch', null);
  if (saved && Array.isArray(saved.roster) && saved.roster.length) Object.assign(camp, saved);
}

export function hasSave() {
  return camp.roster.length > 0 && !camp.won;
}
`;

export const INPUT = String.raw`
// input.js: three ways to play, one "pad" for the rest of the game.
//
//                 keyboard / gamepad        mouse
//   point         D-pad moves the cursor    move the pointer over a square
//   choose        {A}                       left click
//   go back       {B}                       right click
//   camp menu     {START}                   click an empty square
//   next unit     {L} / {R}                 wheel
//   AI scores     {SELECT}
//
// Every other file reads pad.ok and pad.back, never the buttons, so the
// game cannot work with one device and forget the other. Whichever was
// touched last decides which hints are shown.

export const pad = {
  dx: 0, dy: 0,        // cursor steps this frame: -1, 0 or 1 (a held D-pad repeats)
  ok: false, back: false, menu: false, info: false,
  next: 0,             // -1 or 1: jump to the previous or next unit
  hold: false,         // A (or the left button) held down: hurries the animations
  mouse: false,        // was the mouse the last thing used?
  mx: 0, my: 0,        // the pointer, in screen pixels
  click: false,        // the left button went down this frame
};

const FIRST = 14, AGAIN = 4;     // frames before a held D-pad repeats, and between repeats
let heldFor = 0, lastX = -1, lastY = -1;

export function readInput() {
  const x = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  const y = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);
  // KEY REPEAT: step once on the press, wait, then step every few frames.
  heldFor = x || y ? heldFor + 1 : 0;
  const stepNow = heldFor === 1 || (heldFor > FIRST && (heldFor - FIRST) % AGAIN === 0);
  pad.dx = stepNow ? x : 0;
  pad.dy = stepNow ? y : 0;

  const m = mouse();
  pad.click = mbtnp('left') && m.inside;
  const moved = m.inside && (m.x !== lastX || m.y !== lastY);
  // whoever was touched last: the mouse, or the buttons
  if (moved || pad.click || mbtnp('right') || mwheel()) pad.mouse = true;
  if (x || y || btnp('a') || btnp('b') || btnp('start') || btnp('l') || btnp('r')) pad.mouse = false;
  lastX = m.x;
  lastY = m.y;
  pad.mx = m.x;
  pad.my = m.y;

  pad.ok = btnp('a') || pad.click;
  pad.back = btnp('b') || mbtnp('right');
  pad.menu = btnp('start');
  pad.info = btnp('select');
  pad.next = (btnp('r') ? 1 : 0) - (btnp('l') ? 1 : 0) + sgn0(mwheel());
  pad.hold = btn('a') || mbtn('left');
}

function sgn0(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }

// The words for "choose" and "go back" on the device in use. print()
// turns {A} and {B} into the right key or gamepad picture by itself.
export function okWord() { return pad.mouse ? 'CLICK' : '{A}'; }
export function backWord() { return pad.mouse ? 'R-CLICK' : '{B}'; }
`;

export const FX = String.raw`
// fx.js: small things that make the rules FEEL like something.
// None of this changes what happens; it only says it louder.
//
//   snd()        a sound effect, at most once per frame per sound
//   floatText()  a word that drifts up from a spot on the board
//   banner()     a big title that slides across (YOUR TURN, VICTORY)

import { C } from './state.js';

const floats = [];
const played = {};
export const flag = { text: '', sub: '', c: 0, t: 0, n: 0, x: 0 };

export function resetFx() {
  floats.length = 0;
  flag.t = flag.n = 0;
  fade(0);
}

// Play a sound effect, but never the same one twice in a frame.
export function snd(name, ch) {
  if (played[name] === frame()) return;
  played[name] = frame();
  sfx(name, ch);
}

// x, y are BOARD pixels (the camera moves them with everything else).
export function floatText(text, x, y, c) {
  if (floats.length >= 12) floats.shift();
  const f = { text: String(text), x, y, c, rise: 0, t: 44 };
  floats.push(f);
  tween(f, { rise: -14 }, 44);          // the console does the sliding
}

export function banner(text, sub, c, frames) {
  Object.assign(flag, { text, sub: sub || '', c, t: 0, n: frames || 60, x: -240 });
  tween(flag, { x: 0 }, 14, 'out');
}

export function bannerBusy() { return flag.t < flag.n; }

export function updateFx() {
  for (let i = floats.length - 1; i >= 0; i--) if (--floats[i].t <= 0) floats.splice(i, 1);
  if (flag.t < flag.n) {
    flag.t++;
    if (flag.t === flag.n - 12) tween(flag, { x: 240 }, 12, 'in');
  }
}

// Drawn on the board (camera on), over the units.
export function drawFloats() {
  for (const f of floats) {
    print(f.text, f.x - textw(f.text) / 2, f.y + f.rise, f.t > 8 ? f.c : C.GREY, { shadow: C.INK });
  }
}

// Drawn over everything (camera off).
export function drawBanner() {
  if (flag.t >= flag.n) return;
  rectfill(0, 60, 240, 26, C.INK);
  rectfill(0, 61, 240, 1, flag.c);
  rectfill(0, 84, 240, 1, flag.c);
  const w = textw(flag.text, { font: 'big' });
  print(flag.text, flag.x + 120 - w / 2, flag.sub ? 64 : 69, flag.c, { font: 'big' });
  if (flag.sub) print(flag.sub, flag.x + 120 - textw(flag.sub) / 2, 76, C.CREAM);
}

// Text centred on x.
export function centre(text, x, y, c, o) {
  print(text, x - textw(text, o) / 2, y, c, o);
}
`;

export const LIST = String.raw`
// ui/list.js: the one menu widget. Every menu in the game is this:
// the title screen, the action menu beside a unit, the satchel, the camp
// menu, the difficulty choice, the game-over choice.
//
// A list is plain data plus two functions. That is the whole trick of a
// reusable widget: it knows how to move a highlight and report a choice,
// and nothing at all about what the rows MEAN.
//
//   const menu = makeList([{ id: 'go', label: 'Attack' }, { id: 'wait', label: 'Wait' }], { x: 20, y: 30 });
//   ... every frame:   const got = updateList(menu);     // null, 'back', or a row's id
//   ... every draw:    drawList(menu);
//
// A row can also have: off (greyed out, cannot be chosen), note (small
// text on the right) and hint (a line shown under the list while it is
// highlighted).

import { C } from '../state.js';
import { pad } from '../input.js';
import { snd } from '../fx.js';

const ROW = 10;                  // pixels per row

export function makeList(rows, o) {
  o = o || {};
  const opt = { font: 'big' };
  let w = o.w || 0;
  if (!w) {
    for (const r of rows) w = max(w, textw(r.label, opt) + (r.note ? textw(r.note) + 10 : 0));
    if (o.title) w = max(w, textw(o.title));
    w += 20;
  }
  const h = rows.length * ROW + (o.title ? 15 : 7);
  const list = {
    rows, sel: 0, title: o.title || '', w, h,
    // keep the whole box on the screen wherever the caller asked for it
    x: clamp(o.x === undefined ? (240 - w) / 2 : o.x, 2, 238 - w),
    y: clamp(o.y === undefined ? (160 - h) / 2 : o.y, 2, 158 - h),
  };
  if (rows[0] && rows[0].off) step(list, 1);
  return list;
}

function rowY(list, i) { return list.y + (list.title ? 11 : 3) + i * ROW; }

// move the highlight, skipping greyed-out rows
function step(list, d) {
  const n = list.rows.length;
  for (let k = 0; k < n; k++) {
    list.sel = (list.sel + d + n) % n;
    if (!list.rows[list.sel].off) return;
  }
}

// One frame. Gives back a row id when one is chosen, 'back' when the
// player cancels, otherwise null.
export function updateList(list) {
  if (pad.dy) { step(list, pad.dy); snd('tick', 6); }
  let over = -1;
  if (pad.mouse) {
    // the mouse highlights the row it is over
    for (let i = 0; i < list.rows.length; i++) {
      const y = rowY(list, i);
      if (pad.mx >= list.x && pad.mx < list.x + list.w && pad.my >= y && pad.my < y + ROW) over = i;
    }
    if (over >= 0 && !list.rows[over].off && over !== list.sel) { list.sel = over; snd('tick', 6); }
  }
  if (pad.back) { snd('back', 6); return 'back'; }
  if (pad.ok) {
    if (pad.click && over < 0) return null;            // a click beside the list does nothing
    const row = list.rows[list.sel];
    if (!row || row.off) { snd('nope', 6); return null; }
    snd('pick', 6);
    return row.id;
  }
  return null;
}

export function drawList(list) {
  panel(list.x, list.y, list.w, list.h, C.INK, C.TAN);
  if (list.title) print(list.title, list.x + 6, list.y + 4, C.TAN);
  list.rows.forEach((r, i) => {
    const y = rowY(list, i), on = i === list.sel;
    if (on) rectfill(list.x + 3, y, list.w - 6, ROW - 1, C.BROWN);
    const c = r.off ? C.DARK : on ? C.YELLOW : C.CREAM;
    if (on) print('>', list.x + 5, y + 2, C.YELLOW);
    print(r.label, list.x + 12, y + 1, c, { font: 'big' });
    if (r.note) print(r.note, list.x + list.w - 6 - textw(r.note), y + 2, r.off ? C.DARK : C.TAN);
  });
  const row = list.rows[list.sel];
  if (row && row.hint) {
    const text = wrap(row.hint, 200), lines = text.split('\n').length;
    const w = textw(text) + 10, y = min(list.y + list.h + 2, 158 - lines * 7 - 5);
    panel(clamp(list.x, 2, 238 - w), y, w, lines * 7 + 5, C.INK, C.DARK);
    print(text, clamp(list.x, 2, 238 - w) + 5, y + 3, C.GREY);
  }
}
`;
