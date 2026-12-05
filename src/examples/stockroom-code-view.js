// =====================================================================
//  stockroom-code-view.js: "Tuck Away" code files, part 2: the showing half
// ---------------------------------------------------------------------
//  The files that turn the state into pictures and the player's hands
//  into moves: the tile table, painting the room, the smooth movement
//  laid over the instant rules, buttons and mouse, the bars at the top
//  and bottom, the hint, and the little effects.
// =====================================================================

export const TILES = String.raw`
// tiles.js: where each picture is on the tile sheet (see the ART tab).
//
// Every picture of the room is 16 x 16 pixels: a block of 2 x 2 tiles.
// The number is the block's top-left tile.

export const CELL = 16;         // one square of the room, in pixels

export const T = {
  FLOOR: 64, FLOOR2: 66, WALL: 68, WALLTOP: 70, ICE: 72, MARK: 74, HOLE: 76,
  ARROW_UP: 78, ARROW_RIGHT: 80, PLATE: 82, PLATE_DOWN: 84, DOOR: 86, DOOR_OPEN: 88,
  CRATE: 128, BARREL: 130, BARREL2: 132, FILL: 134, HINT: 136,
  TUCK_DOWN: 192, TUCK_UP: 196, TUCK_SIDE: 200, TUCK_CHEER: 204,
  MEDAL: 256, MEDAL_NONE: 257, UNDO: 258, RESTART: 259, BULB: 260, MENU: 261, LOCK: 262, STAR: 264,
};

// Colour numbers are palette * 16 + slot. Palette 0 is the HUD's.
export const C = {
  INK: 1, CREAM: 2, GREY: 3, PANEL: 4, PANEL2: 5, GOLD: 6, TEAL: 7, RED: 8, SILVER: 9, BRONZE: 10, GREEN: 11, WHITE: 15,
};

export const DONE_PAL = 8;      // palette 1 with green wood: a crate that is on a mark

// The room is drawn between the top bar and the bottom bar.
export const AREA = { top: 14, height: 130 };

// Medals are one picture drawn three ways: palettes 9, 10 and 11 are copies
// of the HUD palette with the metal slots recoloured gold, silver and bronze.
export const MEDAL_PAL = [0, 11, 10, 9];     // by medal number: none, bronze, silver, gold
export const MEDAL_NAME = ['', 'Bronze', 'Silver', 'Gold'];
`;

export const BOARD = String.raw`
// board.js: paint the room on the map, and draw the parts of it that change.
//
// The floor, walls, ice, marks and arrows never change while a level is
// played, so they are painted on to map layer 0 ONCE, when the level
// opens, and after that one layer() call draws them all. Only the things
// that can change (doors, plates being pressed) are drawn fresh each
// frame, on top.
//
// One set of tiles serves all six worlds: each cell is painted with the
// world's own palette (mset's pal option), so the Cold Store is blue and
// the Cellar is brown without a single extra picture.

import { T, CELL, AREA } from './tiles.js';
import { terrain, doorsOpen } from './rules.js';

export const origin = { x: 0, y: 0 };     // where the room's top-left corner is on the screen
export const doors = { gap: 0 };          // 0 shut ... 1 open; tweened, so doors slide

let pal = 2;

// Put one 16 x 16 picture on a cell of the room: four tiles on the map.
// A flipped picture swaps which of the four tiles lands where.
function put(cx, cy, tile, flipX, flipY) {
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) {
      const sx = flipX ? 1 - dx : dx, sy = flipY ? 1 - dy : dy;
      mset(cx * 2 + dx, cy * 2 + dy, tile + sx + sy * 32, 0, { pal, flipX, flipY });
    }
  }
}

const PICTURE = { x: T.MARK, '~': T.ICE, o: T.HOLE, _: T.PLATE, D: T.DOOR_OPEN };

export function paintBoard(level, worldPal) {
  pal = worldPal;
  for (let y = 0; y < maph(); y++) for (let x = 0; x < mapw(); x++) mset(x, y, 0, 0);
  for (let y = 0; y < level.h; y++) {
    for (let x = 0; x < level.w; x++) {
      const t = terrain(level, x, y);
      if (t === ' ') continue;                                    // outside the room: leave it dark
      // a wall shows its front face only when the cell below it is not wall
      if (t === '#') put(x, y, y + 1 < level.h && terrain(level, x, y + 1) === '#' ? T.WALLTOP : T.WALL);
      else if (t === '^') put(x, y, T.ARROW_UP);
      else if (t === 'v') put(x, y, T.ARROW_UP, false, true);
      else if (t === '>') put(x, y, T.ARROW_RIGHT);
      else if (t === '<') put(x, y, T.ARROW_RIGHT, true, false);
      else put(x, y, PICTURE[t] || ((x + y) % 2 ? T.FLOOR2 : T.FLOOR));   // two shades, like a chessboard
    }
  }
  // centre the room in the space between the bars
  origin.x = flr((W - level.w * CELL) / 2);
  origin.y = AREA.top + flr((AREA.height - level.h * CELL) / 2);
  doors.gap = 0;
}

/** Slide the doors toward open or shut. Call once per frame. */
export function updateDoors(level, state) {
  const want = doorsOpen(level, state) ? 1 : 0;
  doors.gap = clamp(doors.gap + (want - doors.gap > 0 ? 0.125 : -0.125), 0, 1);
  if (abs(want - doors.gap) < 0.125) doors.gap = want;
}

/** Draw the room. Leaves the camera set so that cell (x, y) is at pixel (x * 16, y * 16). */
export function drawBoard(level, state) {
  camera(-origin.x, -origin.y);
  layer(0);
  for (const p of level.plates) {
    const down = state.things.some((t) => t.x === p.x && t.y === p.y && t.kind !== 'fill');
    if (down) spr(T.PLATE_DOWN, p.x * CELL, p.y * CELL, { w: 2, h: 2, pal });
  }
  if (doors.gap >= 1) return;
  for (let i = 0; i < level.grid.length; i++) {
    if (level.grid[i] !== 'D') continue;
    const x = (i % level.w) * CELL, y = flr(i / level.w) * CELL;
    // the bars sink into the floor: clip() keeps them inside their own cell
    clip(x + origin.x, y + origin.y, CELL, CELL);
    spr(T.DOOR, x, y + round(doors.gap * CELL), { w: 2, h: 2, pal });
    clip();
  }
}
`;

export const VIEW = String.raw`
// view.js: smooth movement, laid over rules that jump.
//
// In the rules a move is instant: a crate is on one cell, then it is on
// another (or, on ice, six cells away). Nobody wants to watch that. So
// every thing has a second position, kept here, that is only for
// drawing. Each frame it walks a few pixels toward where the rules say
// the thing really is. The rules never wait for it and never look at it.
//
//   rules:   x = 3 ..................... x = 4      (changes in one frame)
//   drawing: 48, 50, 52, 54, 56, 58, 60, 64        (catches up over eight)
//
// Because the two are separate, undo, restart and the hint need no
// special animation code: they change the state, and the drawing simply
// glides to wherever everything now belongs.

import { T, CELL, DONE_PAL } from './tiles.js';
import { terrain } from './rules.js';

const WALK = 2;         // pixels per frame: 16 / 2 = 8 frames to cross one cell
const SLIDE = 4;        // a block with more than one cell to go moves faster
const SINK = 0.1;       // how fast a block drops into a hole (1 = fully in)

export const view = {
  sprites: [],          // one per thing, same order: { x, y, sink }
  face: 'down',         // which way Tuck looks
  walked: 0,            // pixels Tuck has walked, to pick the step picture
  nudge: 0,             // frames left of the little lean when a move is refused
  cheer: 0,             // frames Tuck has been cheering (0 = not)
};

/** Put every drawing position exactly where its thing is (a new level). */
export function snapView(state) {
  view.sprites = state.things.map((t) => ({ x: t.x * CELL, y: t.y * CELL, sink: t.kind === 'fill' ? 1 : 0 }));
  view.face = 'down';
  view.walked = view.nudge = view.cheer = 0;
}

/**
 * Move every drawing position toward its thing. hurry is 1 normally and
 * bigger when moves are waiting in the buffer, so a fast player is never
 * held back by the animation.
 */
export function updateView(state, hurry) {
  state.things.forEach((t, i) => {
    const s = view.sprites[i], tx = t.x * CELL, ty = t.y * CELL;
    const far = abs(tx - s.x) + abs(ty - s.y);
    const speed = (far > CELL ? SLIDE : WALK) * hurry;
    s.x += clamp(tx - s.x, -speed, speed);
    s.y += clamp(ty - s.y, -speed, speed);
    if (i === 0) view.walked += min(far, speed);
    // a block only starts to drop once it is over the hole
    if (t.kind !== 'fill') s.sink = 0;
    else if (far === 0) s.sink = min(1, s.sink + SINK);
  });
  if (view.nudge > 0) view.nudge--;
  if (view.cheer > 0) view.cheer++;
}

/** Has Tuck's picture reached the cell the rules say he is on? */
export function tuckArrived(state) {
  const s = view.sprites[0], t = state.things[0];
  return s.x === t.x * CELL && s.y === t.y * CELL;
}

/** Is every picture where it belongs? (The solved card waits for this.) */
export function allArrived(state) {
  return state.things.every((t, i) => view.sprites[i].x === t.x * CELL && view.sprites[i].y === t.y * CELL
    && (t.kind !== 'fill' || view.sprites[i].sink >= 1));
}

const LEAN = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/** Draw Tuck and the blocks. The camera must be set by drawBoard first. */
export function drawThings(level, state) {
  // blocks that fell in holes are part of the floor now, so they go first
  state.things.forEach((t, i) => {
    if (t.kind !== 'fill') return;
    const s = view.sprites[i];
    if (s.sink >= 1) spr(T.FILL, s.x, s.y, { w: 2, h: 2 });
    else spr(T.CRATE, s.x, s.y + s.sink * 3, { w: 2, h: 2, scale: 1 - s.sink * 0.3 });
  });
  // everything else is sorted by how far down the screen it is (z), so a
  // thing lower down overlaps the one above it
  state.things.forEach((t, i) => {
    const s = view.sprites[i];
    if (t.kind === 'crate') {
      const home = terrain(level, t.x, t.y) === 'x' && s.x === t.x * CELL && s.y === t.y * CELL;
      spr(T.CRATE, s.x, s.y - 1, { w: 2, h: 2, z: s.y, pal: home ? DONE_PAL : 1 });
    } else if (t.kind === 'barrel') {
      spr(flr((s.x + s.y) / 6) % 2 ? T.BARREL2 : T.BARREL, s.x, s.y - 1, { w: 2, h: 2, z: s.y });
    }
  });
  const s = view.sprites[0];
  const lean = view.nudge > 0 ? LEAN[view.face] : [0, 0];
  const x = s.x + lean[0] * 2, y = s.y - 2 + lean[1] * 2;
  if (view.cheer > 0) {
    const hop = abs(sin(view.cheer * 0.25)) * 4;       // a row of little jumps
    spr(T.TUCK_CHEER, x, y - hop, { w: 2, h: 2, z: s.y + 1 });
  } else {
    const base = view.face === 'down' ? T.TUCK_DOWN : view.face === 'up' ? T.TUCK_UP : T.TUCK_SIDE;
    const stepping = flr(view.walked / 8) % 2;         // swap picture every 8 pixels walked
    spr(base + stepping * 2, x, y, { w: 2, h: 2, z: s.y + 1, flipX: view.face === 'left' });
  }
  sprites();
}
`;

export const INPUT = String.raw`
// input.js: the player's hands, turned into what they MEAN.
//
// The rest of the game never asks "is the left arrow down?". It asks this
// file for moves, and does not care whether they came from a keyboard, a
// gamepad or a mouse.
//
// THE BUFFER. A step takes 8 frames to draw, and a quick player taps the
// next direction before it has finished. If presses were only looked at
// when Tuck is standing still, those taps would vanish and the game would
// feel deaf. So every press goes in a short queue (pad.queue) and the
// play scene takes one out whenever Tuck is ready. The queue is short on
// purpose: three moves ahead feels responsive, thirty would feel like the
// game is playing itself after you let go.

import { device } from './state.js';
import { DIR_NAMES } from './rules.js';

const BUFFER = 3;         // how many moves may wait
const HOLD = 12;          // frames a direction must be held before it repeats
const UNDO_HOLD = 18;     // frames B must be held before undo repeats...
const UNDO_EVERY = 4;     // ...and then how often

export const pad = {
  queue: [],              // waiting moves: "left", "up", ...
  held: null,             // a direction that has been held long enough to repeat
  undo: false, redo: false, restart: false, hint: false, pause: false,
  click: null,            // { x, y } on the frame the mouse was clicked, else null
  mx: 0, my: 0,           // where the pointer is
};

const BUTTONS = ['left', 'right', 'up', 'down', 'a', 'b', 'l', 'r', 'start', 'select'];
let lastX = -1, lastY = -1, heldDir = null, heldFor = 0, undoFor = 0;

export function pushMove(dir) {
  if (pad.queue.length < BUFFER) pad.queue.push(dir);
}

export function clearMoves() {
  pad.queue.length = 0;
  heldFor = 0;
}

export function readInput() {
  // whoever moved last decides which hints are shown
  const m = mouse();
  if (m.inside && (m.x !== lastX || m.y !== lastY || mbtnp())) device.kind = 'mouse';
  for (const b of BUTTONS) if (btnp(b)) device.kind = 'keys';
  lastX = m.x;
  lastY = m.y;
  pad.mx = m.x;
  pad.my = m.y;
  pad.click = mbtnp() && m.inside ? { x: m.x, y: m.y } : null;

  for (const dir of DIR_NAMES) if (btnp(dir)) pushMove(dir);

  // holding a direction walks on, after a short wait so a tap is one step
  const now = DIR_NAMES.find((dir) => btn(dir)) || null;
  heldFor = now && now === heldDir ? heldFor + 1 : 0;
  heldDir = now;
  pad.held = heldFor >= HOLD ? now : null;

  // undo repeats while B is held, so a long mistake is quick to take back
  undoFor = btn('b') ? undoFor + 1 : 0;
  pad.undo = btnp('b') || (undoFor > UNDO_HOLD && undoFor % UNDO_EVERY === 0);
  pad.redo = btnp('a');
  pad.restart = btnp('r');
  pad.hint = btnp('l');
  pad.pause = btnp('start');
}

/** Is the pointer over this box? */
export const over = (x, y, w, h) => device.kind === 'mouse' && pad.mx >= x && pad.my >= y && pad.mx < x + w && pad.my < y + h;

/** Was this box clicked this frame? */
export const clicked = (x, y, w, h) => pad.click !== null && pad.click.x >= x && pad.click.y >= y && pad.click.x < x + w && pad.click.y < y + h;

/**
 * A click on the room means "go that way": the direction from Tuck to the
 * clicked cell, along whichever of across or up-and-down is further.
 * Clicking the cell next to Tuck is the plainest case of it.
 */
export function clickToMove(cellX, cellY, tuck) {
  const dx = cellX - tuck.x, dy = cellY - tuck.y;
  if (dx === 0 && dy === 0) return null;
  if (abs(dx) >= abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}
`;

export const HUD = String.raw`
// hud.js: the bar at the top (where you are, how you are doing) and the
// bar of buttons at the bottom.
//
// The bottom bar is five buttons. With a mouse they are real buttons to
// click. With a keyboard or gamepad the same five boxes show which button
// does the job instead, using {B} and friends in print(), which the
// console swaps for the right key or pad name.

import { T, C, MEDAL_PAL } from './tiles.js';
import { device } from './state.js';
import { over, clicked } from './input.js';
import { canUndo, canRedo } from './history.js';

const BAR_Y = 146, BAR_H = 14, SLOT = 48;

export const BUTTONS = [
  { id: 'undo', word: 'UNDO', key: '{B}', icon: T.UNDO },
  { id: 'redo', word: 'REDO', key: '{A}', icon: T.UNDO, flip: true },     // the undo arrow, mirrored
  { id: 'restart', word: 'AGAIN', key: '{R}', icon: T.RESTART },
  { id: 'hint', word: 'HINT', key: '{L}', icon: T.BULB },
  { id: 'pause', word: 'MENU', key: '{START}', icon: T.MENU },
];

const usable = (id) => (id === 'undo' ? canUndo() : id === 'redo' ? canRedo() : true);

/** Which bottom button was clicked this frame, as its id, or null. */
export function barClick() {
  for (let i = 0; i < BUTTONS.length; i++) if (clicked(i * SLOT, BAR_Y, SLOT, BAR_H)) return BUTTONS[i].id;
  return null;
}

export function drawBar() {
  rectfill(0, BAR_Y - 1, W, BAR_H + 1, C.INK);
  BUTTONS.forEach((b, i) => {
    const x = i * SLOT, on = usable(b.id);
    const hot = on && over(x, BAR_Y, SLOT, BAR_H);
    rectfill(x + 1, BAR_Y, SLOT - 2, BAR_H - 1, hot ? C.PANEL2 : C.PANEL);
    const ink = on ? C.CREAM : C.PANEL2;
    if (device.kind === 'mouse') {
      spr(b.icon, x + 5, BAR_Y + 3, { flipX: b.flip });
      print(b.word, x + 16, BAR_Y + 4, ink);
    } else {
      const text = b.key + ' ' + b.word;
      print(text, x + flr((SLOT - textw(text)) / 2), BAR_Y + 4, ink);
    }
  });
}

/** The top bar: "2-3 Name" on the left, moves and par on the right. */
export function drawTop(label, name, moves, par, medal) {
  rectfill(0, 0, W, 13, C.INK);
  print(label, 4, 4, C.GOLD);
  print(name, 8 + textw(label), 3, C.CREAM, { font: 'big' });
  const text = 'MOVES ' + moves + '  PAR ' + par;
  const x = W - 4 - textw(text);
  print(text, x, 4, moves > par ? C.GREY : C.CREAM);
  if (medal > 0) spr(T.MEDAL, x - 11, 2, { pal: MEDAL_PAL[medal] });
}

/** A short message floating over the bottom of the room. */
export function drawToast(text, colour) {
  const w = textw(text, { font: 'big' }) + 12;
  panel(flr((W - w) / 2), 128, w, 15, C.PANEL, colour);
  print(text, flr((W - w) / 2) + 6, 132, C.CREAM, { font: 'big' });
}
`;

export const HINT = String.raw`
// hint.js: ask the solver "what now?" without freezing the game.
//
// The solver may need to look at a hundred thousand states. Done in one
// go that is a second or more with the screen stuck. So the search is
// started here and given a small budget EVERY FRAME (see updateHint);
// the game keeps drawing, a lamp blinks, and the answer arrives when it
// arrives. This is called time-slicing.
//
// The answer is kept. If the player then makes the very move that was
// suggested, the rest of the path is still right, so the next hint is
// instant. Any other move throws the answer away.

import { makeSearch } from './solver.js';

const LIMIT = 150000;       // states to look at before giving up
const PER_FRAME = 600;      // states per frame: about a millisecond

export const hint = {
  busy: false,              // a search is running
  dir: null,                // the move to show, or null
  text: '',                 // what to say about it
  dead: false,              // the search proved there is no way from here
  path: null,
  search: null,
};

export function clearHint() {
  hint.busy = hint.dead = false;
  hint.dir = hint.path = hint.search = null;
  hint.text = '';
}

function show() {
  hint.dir = hint.path[0] || null;
  const n = hint.path.length;
  hint.text = n + (n === 1 ? ' move to go' : ' moves to go');
}

export function askHint(level, state) {
  if (hint.busy) return;
  if (hint.path && hint.path.length > 0) { show(); return; }
  clearHint();
  hint.search = makeSearch(level, state, LIMIT);
  hint.busy = true;
}

export function updateHint() {
  if (!hint.busy) return null;
  const status = hint.search.run(PER_FRAME);
  if (status === 'working') return null;
  hint.busy = false;
  if (status === 'found') { hint.path = hint.search.path; show(); }
  else if (status === 'none') { hint.dead = true; hint.text = 'No way from here. Undo: {B}'; }
  else hint.text = 'Too tangled to tell';
  hint.search = null;                       // let go of the big lists
  return status;
}

/** Tell the hint a move was made, so it can keep or drop its answer. */
export function hintMoved(dir) {
  const rest = hint.path && hint.path[0] === dir ? hint.path.slice(1) : null;
  clearHint();
  hint.path = rest;
}
`;

export const FX = String.raw`
// fx.js: small effects, and a way to make something happen a few frames from now.
//
// The rules finish a move in an instant, but the picture takes time to
// catch up. A sound played at once would come before the crate is seen
// to land. later(frames, fn) holds the sound (or the sparkle) back until
// the drawing gets there.

import { C } from './tiles.js';

const waiting = [];       // { at: frame number, fn }

export function later(frames, fn) {
  waiting.push({ at: frame() + frames, fn });
}

export function cancelLater() {
  waiting.length = 0;
}

export function updateFx() {
  for (let i = waiting.length - 1; i >= 0; i--) {
    if (frame() < waiting[i].at) continue;
    const job = waiting[i];
    waiting.splice(i, 1);
    job.fn();
  }
}

/** A ring of sparks: a crate has reached a mark. */
export function sparkle(x, y) {
  burst(x, y, [C.WHITE, C.GOLD, C.GREEN], 12, { speed: 1.2, life: 24 });
}

/** A puff of dust: something heavy stopped, or a move was refused. */
export function dust(x, y, count = 5) {
  burst(x, y, [C.CREAM, C.GREY], count, { speed: 0.6, life: 14 });
}

/** Paper streamers from both top corners, for a solved level. */
export function confetti() {
  const colours = [[C.GOLD, C.GOLD], [C.TEAL, C.TEAL], [C.RED, C.RED], [C.GREEN, C.GREEN], [C.WHITE, C.CREAM]];
  for (const c of colours) {
    burst(20, 30, c, 9, { speed: 3.4, life: 80, gravity: 0.06, angle: -0.5, spread: 1.4, size: 2 });
    burst(W - 20, 30, c, 9, { speed: 3.4, life: 80, gravity: 0.06, angle: PI + 0.5, spread: 1.4, size: 2 });
  }
}
`;
