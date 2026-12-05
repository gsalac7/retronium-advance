// =====================================================================
//  terrarium-code-hand.js: the game code of "Moffhollow", part 7
// ---------------------------------------------------------------------
//  The player's side of the glass: one pointer that the mouse, the
//  keyboard and a gamepad can all drive, and the hand that uses tools
//  with it. These files read buttons and change the window; they only
//  touch the world through sim/powers.js.
// =====================================================================

export const INPUT = String.raw`
// input.js: one pointer, three ways to move it.
//
// Moffhollow is a mouse game at heart: you point at things. But it must
// also play with only a D-pad and buttons, so the D-pad drives a CURSOR
// that stands in for the mouse. Everything else in the game reads the
// one "ptr" object below and never asks which device moved it.
//
//                   mouse                     keyboard / gamepad
//   point           move the mouse            D-pad (it speeds up as you hold)
//   use the tool    left button               {A}
//   back            right button              {B}
//   change tool     wheel, or click the bar   {L} {R}
//   speed           click the speed buttons   {SELECT}
//   menu            {START}                   {START}
//
// Whichever was used LAST decides the hints on screen (ptr.mouse).

import { view } from './state.js';

export const ptr = {
  x: 120, y: 80,            // on the screen
  wx: 0, wy: 0,             // in the world (screen + camera)
  mouse: true,              // was the mouse the last thing used?
  press: false, hold: false, release: false,     // the "use" button: this frame, held, let go
  back: false, step: 0,     // B or right click; tool change -1, 0 or 1
  speed: false, menu: false,
  dx: 0, dy: 0,             // how far the pointer moved this frame (for dragging)
  edgeX: 0, edgeY: 0,       // the cursor is pushing on this edge of the screen (-1, 0, 1)
};

let lastMX = -1, lastMY = -1, holdT = 0;

export function readInput() {
  const m = mouse();
  const ox = ptr.x, oy = ptr.y;
  const moved = m.inside && (m.x !== lastMX || m.y !== lastMY);
  if (moved || mbtnp('left') || mbtnp('right') || mwheel() !== 0) ptr.mouse = true;
  lastMX = m.x; lastMY = m.y;

  const px = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  const py = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);
  if (px || py || btnp('a') || btnp('b')) ptr.mouse = false;

  ptr.edgeX = ptr.edgeY = 0;
  if (ptr.mouse) {
    if (m.inside) { ptr.x = m.x; ptr.y = m.y; }      // a pointer that has left the screen stays where it was
  } else {
    // the cursor ACCELERATES: one pixel at a time to aim, three when you hold on
    holdT = px || py ? holdT + 1 : 0;
    const sp = holdT < 10 ? 1 : holdT < 40 ? 2 : 3.5;
    ptr.x = clamp(ptr.x + px * sp, 2, W - 3);
    ptr.y = clamp(ptr.y + py * sp, 2, H - 3);
    // pushing against the edge of the screen scrolls the world instead
    if (px && (ptr.x <= 2 || ptr.x >= W - 3)) ptr.edgeX = px;
    if (py && (ptr.y <= 2 || ptr.y >= H - 3)) ptr.edgeY = py;
  }
  ptr.dx = ptr.x - ox; ptr.dy = ptr.y - oy;
  ptr.wx = ptr.x + view.camX; ptr.wy = ptr.y + view.camY;

  ptr.press = mbtnp('left') || btnp('a');
  ptr.hold = mbtn('left') || btn('a');
  ptr.release = mbtnr('left') || btnr('a');
  ptr.back = mbtnp('right') || btnp('b');
  const wheel = mwheel();
  ptr.step = (btnp('r') ? 1 : 0) - (btnp('l') ? 1 : 0) + (wheel > 0 ? 1 : wheel < 0 ? -1 : 0);
  ptr.speed = btnp('select');
  ptr.menu = btnp('start');
}

// The right words for the device in use. {A} and friends are drawn by
// print() as the key or the gamepad button, whichever the player has.
export function hint(forMouse, forPad) { return ptr.mouse ? forMouse : forPad; }

// Is the pointer inside this box of the screen?
export function over(x, y, w, h) { return ptr.x >= x && ptr.y >= y && ptr.x < x + w && ptr.y < y + h; }
`;

export const HAND = String.raw`
// hand.js: using the tools.
//
// The hand turns "the pointer was pressed HERE with THIS tool" into a
// call to usePower() in sim/powers.js, and charges energy for it. Every
// use gets feedback: a sound, a puff, a word if it did not work. A tool
// that does nothing silently feels broken, so the "no" is as important
// as the "yes".
//
// The plain Hand does the most: click a moff to watch it, click it again
// for the next page of the inspector, HOLD on a moff to pick it up and
// carry it, and drag on empty ground to slide the map along.

import { world, view, debug, toast, T } from './state.js';
import { ptr } from './input.js';
import { usePower } from './sim/powers.js';
import { moff } from './sim/moffs.js';
import { pan } from './view/camera.js';
import tools from './data/tools.json';

export const hand = {
  held: 0,          // id of the moff being carried
  first: 0,         // the first moff picked by Introduce
  downOn: 0,        // the moff the button went down on
  downT: 0,         // frames the button has been down
  drag: 0,          // pixels dragged since it went down
  lastCell: -1,     // the paint tools paint each cell once per stroke
};

const LIFT_AFTER = 14;          // frames of holding before a moff is picked up

// The moff under the pointer, or null. Its body is drawn above its feet.
export function moffAt(x, y) {
  let best = null, bestD = 10;
  for (const m of world.moffs) {
    if (m.in) continue;
    const d = dist(x, y, m.x, m.y - 7);
    if (d < bestD) { best = m; bestD = d; }
  }
  return best;
}

export function select(m) {
  view.sel = m ? m.id : 0;
  view.follow = view.sel;
  debug.id = view.sel;           // the brain view: write this one's reasoning down
  debug.opts = [];
}

// Pay for a power and use it. Returns true if it happened.
function spend(tool, x, y, a, b) {
  if (world.energy < tool.cost) {
    toast('NOT ENOUGH ENERGY YET');
    sfx('no');
    return false;
  }
  if (!usePower(tool.id, x, y, a, b)) {
    toast(tool.on === 'moff' ? 'IT WOULD NOT' : 'NOT THERE');
    sfx('no');
    return false;
  }
  world.energy -= tool.cost;
  sfx('tool');
  if (tool.cost >= 18) shake(2, 12);          // the big powers shake the world a little
  return true;
}

export function handUpdate() {
  const tool = tools[view.tool];
  if (ptr.back) back();
  if (tool.id === 'hand') useHand();
  else if (ptr.press || (tool.on === 'land' && ptr.hold && isPaint(tool))) useTool(tool);
  if (ptr.release) { hand.downOn = 0; hand.lastCell = -1; }
}

function isPaint(tool) { return tool.id === 'water' || tool.id === 'grass' || tool.id === 'sand' || tool.id === 'clover'; }

function back() {
  if (hand.first) { hand.first = 0; toast('NEVER MIND'); }
  else if (view.tool !== 0) view.tool = 0;
  else if (view.sel) select(null);
  sfx('pick');
}

function useHand() {
  if (ptr.press) {
    const m = moffAt(ptr.wx, ptr.wy);
    hand.downOn = m ? m.id : -1;
    hand.downT = 0;
    hand.drag = 0;
  }
  if (ptr.hold && hand.downOn) {
    hand.downT++;
    hand.drag += abs(ptr.dx) + abs(ptr.dy);
    const m = hand.downOn > 0 ? moff(hand.downOn) : null;
    if (m && !hand.held && (hand.downT > LIFT_AFTER || hand.drag > 4)) {
      usePower('lift', ptr.wx, ptr.wy, m);
      hand.held = m.id;
      select(m);
      sfx('pick');
    }
    // dragging the empty ground with the mouse slides the map
    if (hand.downOn < 0 && ptr.mouse && (ptr.dx || ptr.dy)) pan(-ptr.dx, -ptr.dy);
  }
  const held = hand.held ? moff(hand.held) : null;
  if (held) {
    // dangling under the hand; the world sees it at the pointer
    held.x = held.px = ptr.wx;
    held.y = held.py = ptr.wy + 12;
  }
  if (ptr.release) {
    if (held) {
      usePower('drop', ptr.wx, ptr.wy + 12, held);
      sfx('place');
    } else if (hand.downOn > 0 && hand.drag <= 4) {
      const m = moff(hand.downOn);
      if (m && view.sel === m.id) view.page = (view.page + 1) % 3;
      else if (m) { select(m); sfx('pick'); }
    } else if (hand.downOn < 0 && hand.drag <= 4) select(null);
    hand.held = 0;
  }
}

function useTool(tool) {
  if (tool.on === 'moff') {
    const m = moffAt(ptr.wx, ptr.wy);
    if (!m) { toast('POINT AT A MOFF'); sfx('no'); return; }
    if (tool.id === 'meet') return introduce(tool, m);
    if (spend(tool, m.x, m.y, m)) select(m);
    return;
  }
  if (tool.on === 'land') {
    // a held paint tool paints each cell once, not sixty times a second
    const cell = flr(ptr.wx / 16) + flr(ptr.wy / 16) * 1000;
    if (!ptr.press && cell === hand.lastCell) return;
    hand.lastCell = cell;
    if (!ptr.press && world.energy < tool.cost) return;
    spend(tool, ptr.wx, ptr.wy);
    return;
  }
  spend(tool, ptr.wx, ptr.wy);                 // the sky: anywhere will do
}

// Introduce takes two clicks: who, then whom.
function introduce(tool, m) {
  if (!hand.first || !moff(hand.first)) {
    hand.first = m.id;
    select(m);
    toast('NOW PICK WHO ' + m.name.toUpperCase() + ' SHOULD MEET');
    sfx('pick');
    return;
  }
  const a = moff(hand.first);
  if (a === m) return;
  if (spend(tool, m.x, m.y, a, m)) toast(a.name.toUpperCase() + ' GOES TO SAY HELLO');
  hand.first = 0;
}

// Scroll by pushing the cursor against the screen's edge (keyboard and gamepad).
export function edgeScroll() {
  if (ptr.edgeX || ptr.edgeY) pan(ptr.edgeX * 4, ptr.edgeY * 4);
}

// The pointer: the hand itself, open or grabbing, with the tool beside it.
export function drawPointer() {
  const tool = tools[view.tool];
  const grab = hand.held || (ptr.hold && tool.id === 'hand');
  spr(grab ? T.GRAB : T.HAND, ptr.x - 6, ptr.y - 1, { w: 2, h: 2 });
  if (tool.id !== 'hand') spr(T.TOOL + tool.icon, ptr.x + 7, ptr.y + 8);
  if (hand.first) spr(T.EMOTE + 3, ptr.x + 7, ptr.y - 6);
}
`;
