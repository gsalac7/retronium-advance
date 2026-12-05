// =====================================================================
//  garrison-code-ui.js: the game code of "Tidewatch", part 3
// ---------------------------------------------------------------------
//  Everything between the player and the rules: what a click means, the
//  ghost tower and the dotted path, the two bars, the menus and the
//  three scenes. Each constant is one file of the finished project (see
//  garrison-code-core.js for why it is kept as text).
// =====================================================================

export const BUILD = String.raw`
// build.js: what a click MEANS.
//
// cursor.js says where the player is pointing and that they pressed
// "do it". This file decides what that does: build a tower on that
// cell, open that tower's menu, press that button. It also answers the
// question the ghost tower asks every frame: may I build HERE, and if
// not, why not?

import { game, BAR_Y, TOP, COLS, C, cellAt } from './state.js';
import { cur, readCursor, stepCell, over } from './cursor.js';
import { grid, buildable, walkable } from './grid.js';
import { recompute, tryBlock } from './path.js';
import { creeps } from './creeps.js';
import { TYPES, buildTower, upgradesOf, upgradeTower, removeTower } from './towers.js';
import { ORDER, RULES } from './targeting.js';
import { spend, earn, sellValue } from './economy.js';
import { go } from './waves.js';
import { openMenu } from './ui/menu.js';
import { blip, ring } from './fx.js';

export const ui = {
  type: 0,            // which tower the build bar has picked
  sel: null,          // the tower whose menu is open, or null
  btn: 0,             // which button of that menu is lit
  slot: -1,           // the build-bar slot under the mouse, or -1
  hot: '',            // the top-bar button under the mouse: 'pause', 'go', 'strip' or ''
  why: 'off',         // the answer of check() for the cell being pointed at
  tip: '', tipT: 0,   // a message, and how many frames it stays up
};

export const SLOT_W = 18;
export const PAUSE_BTN = { x: 208, y: 1, w: 15, h: 14 };
export const GO_BTN = { x: 224, y: 1, w: 15, h: 14 };

// The message strip sits just above the bottom bar, unless the cursor is
// down there: then it moves to the top so it never hides the ghost.
export function stripBox() {
  const low = cur.cell >= 0 && flr(cur.cell / COLS) >= 6;
  return { x: 0, y: low ? TOP : BAR_Y - 9, w: 240, h: 9 };
}

const WHY = {
  ground: 'NOTHING CAN BE BUILT THERE.',
  poor: 'NOT ENOUGH SHELLS FOR THAT.',
  creep: 'SOMETHING IS STANDING THERE.',
  blocks: 'THAT WOULD WALL THE CASTLE IN. LEAVE A WAY THROUGH.',
};

export function tell(text) {
  ui.tip = text;
  ui.tipT = 110;
}

// May the picked tower be built on this cell? 'ok', or the reason why not.
export function check(cell) {
  if (cell < 0) return 'off';
  if (grid.tower[cell]) return 'taken';
  if (!buildable(cell)) return 'ground';
  if (game.shells < TYPES[ui.type].tiers[0].cost) return 'poor';
  if (!walkable(cell)) return 'ok';                // a dune: nobody walks there, so no path can break
  const trial = tryBlock(cell);                    // flood the map again as if this cell were a wall
  if (!trial.open) return 'blocks';                // a burrow could no longer reach the castle
  for (const c of creeps.items) {
    if (!c.on || c.def.fly) continue;
    if (c.tc === cell || cellAt(c.x, c.y) === cell) return 'creep';
    if (trial.dist[c.tc] < 0) return 'blocks';     // this creature would be sealed in a pocket
  }
  return 'ok';
}

function tryBuild(cell) {
  const why = check(cell);
  if (why !== 'ok') {
    if (WHY[why]) tell(WHY[why]);
    blip('deny', 8);
    return;
  }
  const def = TYPES[ui.type];
  spend(def.tiers[0].cost);
  const t = buildTower(def, cell);
  recompute();                                     // the towers changed: flood again, the path may have moved
  ring(t.x, t.y, 13, C.WHITE, 10);
  burst(t.x, t.y + 5, [C.CREAM, C.TAN], 8, { speed: 0.9, life: 16 });
  blip('build', 3);
}

// "DAMAGE 5>9   RANGE 38>42   FASTER": what an upgrade changes, in words.
function describe(from, to) {
  if (to.note) return to.name + ': ' + to.note;
  const bits = [];
  if (to.dmg !== from.dmg) bits.push('DAMAGE ' + from.dmg + '>' + to.dmg);
  if (to.range !== from.range) bits.push('RANGE ' + from.range + '>' + to.range);
  if (to.rate < from.rate) bits.push('FASTER');
  if (to.splash > from.splash) bits.push('WIDER BLAST');
  if (to.effects) bits.push('STRONGER EFFECT');
  return bits.join('   ');
}

// The buttons of the open tower menu: [{ id, label, tip, x, y, w, h }].
// hud.js draws exactly this list and this file hit-tests it, so a button
// can never be drawn in one place and clicked in another.
export function menuButtons(t) {
  const out = [];
  let x = 62;
  const add = (b, w) => { out.push({ ...b, x, y: BAR_Y + 2, w, h: 12 }); x += w + 2; };
  for (const up of upgradesOf(t)) {
    const label = (up.path < 0 ? 'UPGRADE ' : up.path === 0 ? 'A: ' : 'B: ') + up.to.cost;
    add({ id: 'up', up, label, tip: describe(t.stats, up.to), dim: game.shells < up.to.cost, range: up.to.range }, up.path < 0 ? 46 : 30);
  }
  if (t.def.kind === 'shot' || t.def.kind === 'beam') add({ id: 'aim', label: 'AIM ' + RULES[t.mode].label, tip: RULES[t.mode].tip }, 46);
  const back = sellValue(t);
  add({ id: 'sell', label: 'SELL ' + back, tip: back === t.spent ? 'BUILT THIS TURN: YOU GET ALL ' + back + ' SHELLS BACK.' : 'SELL IT FOR ' + back + ' SHELLS.' }, 38);
  return out;
}

function press(b) {
  const t = ui.sel;
  if (b.id === 'up') {
    if (!spend(b.up.to.cost)) { tell(WHY.poor); blip('deny', 8); return; }
    upgradeTower(t, b.up);
    ring(t.x, t.y, 14, C.YELLOW, 12);
    burst(t.x, t.y, [C.WHITE, C.YELLOW], 10, { speed: 1.2, life: 18 });
    blip('up', 3);
    ui.btn = 0;
  } else if (b.id === 'aim') {
    t.mode = ORDER[(ORDER.indexOf(t.mode) + 1) % ORDER.length];     // swap in the next targeting rule
    blip('tick', 3);
  } else if (b.id === 'sell') {
    earn(sellValue(t), t.x, t.y);
    removeTower(t);
    recompute();
    burst(t.x, t.y, [C.TAN, C.CREAM], 10, { speed: 1, life: 16 });
    blip('sell', 3);
    ui.sel = null;
  }
}

function select(t) {
  ui.sel = t;
  ui.btn = 0;
  blip('pick', 3);
}

export function togglePause() {
  game.paused = !game.paused;
  blip('tick', 3);
}

function click(btns) {
  if (!cur.byMouse) {                              // A on the keyboard or gamepad
    if (ui.sel) return press(btns[ui.btn]);
    const t = grid.tower[cur.cell];
    return t ? select(t) : tryBuild(cur.cell);
  }
  if (ui.hot === 'pause') return togglePause();
  if (ui.hot === 'go') return go();
  if (ui.hot === 'strip') return openMenu();
  if (cur.my >= BAR_Y) {                           // somewhere on the bottom bar
    if (btns && ui.hot === 'menu') press(btns[ui.btn]);
    else if (btns) ui.sel = null;
    else if (ui.slot >= 0) { ui.type = ui.slot; blip('tick', 3); }
    return;
  }
  if (cur.cell < 0) return;
  const t = grid.tower[cur.cell];
  if (t) select(t);
  else if (ui.sel) ui.sel = null;                  // a click away from the menu just closes it
  else tryBuild(cur.cell);
}

// Once a frame, even while paused: that is what lets you pause and plan.
export function updateBuild() {
  readCursor();
  if (ui.tipT > 0) ui.tipT--;
  ui.hot = '';
  ui.slot = -1;
  const btns = ui.sel ? menuButtons(ui.sel) : null;
  if (btns) ui.btn = min(ui.btn, btns.length - 1);

  if (cur.mouse) {
    if (over(PAUSE_BTN)) ui.hot = 'pause';
    else if (over(GO_BTN)) ui.hot = 'go';
    else if (game.paused && over(stripBox())) ui.hot = 'strip';
    else if (cur.my >= BAR_Y) {
      if (btns) btns.forEach((b, i) => { if (over(b)) { ui.btn = i; ui.hot = 'menu'; } });
      else { const s = flr((cur.mx - 1) / SLOT_W); if (s >= 0 && s < TYPES.length) ui.slot = s; }
    }
  } else if (btns) {
    ui.btn = (ui.btn + cur.dx + btns.length) % btns.length;
    if (cur.dx) blip('tick', 3);
    if (cur.dy) ui.sel = null;
  } else stepCell();

  if (cur.turn && !ui.sel) {
    ui.type = (ui.type + cur.turn + TYPES.length) % TYPES.length;
    blip('tick', 3);
  }
  if (cur.cancel) ui.sel = null;
  if (cur.click) click(btns);
  ui.why = ui.sel ? 'menu' : check(cur.cell);
}
`;

export const OVERLAY = String.raw`
// overlay.js: the things drawn over the field to help you decide.
//
//   the dotted PATH    where the creatures will walk, marching toward the castle
//   the GHOST          the picked tower, faint, on the cell you point at:
//                      green box = you may build, red = you may not
//   the RANGE CIRCLE   how far the ghost (or the selected tower) reaches
//   the NEW PATH       in white, if building here would move the path
//
// None of this changes the game. It only reads what build.js and path.js
// have already worked out.

import { game, CELL, cellX, cellY, PAL, C } from './state.js';
import { cur } from './cursor.js';
import { grid, entryOf } from './grid.js';
import { field, tryBlock } from './path.js';
import { TYPES } from './towers.js';
import { ui, menuButtons } from './build.js';
import { wave, waveDef } from './waves.js';
import { KIND } from './creeps.js';

const DOT_GAP = 5;         // pixels between the dots of a path

// A dotted line through the middles of a list of cells. The dots slide
// along it, so you can see which WAY the path goes.
function dotted(cells, colour) {
  const slide = flr(frame() / 5) % DOT_GAP;
  const out = entryOf(cells[0]);
  let x0 = cellX(cells[0]) + out[0] * CELL, y0 = cellY(cells[0]) + out[1] * CELL;
  for (const cell of cells) {
    const x1 = cellX(cell), y1 = cellY(cell);
    const c = colour || (grid.kind[cell] === '=' ? C.TRAIL_WET : C.TRAIL);    // faint, but darker on the dark road
    for (let d = slide; d < CELL; d += DOT_GAP) {
      pset(lerp(x0, x1, d / CELL), lerp(y0, y1, d / CELL), c);
      pset(lerp(x0, x1, (d + 1) / CELL), lerp(y0, y1, (d + 1) / CELL), c);     // two pixels: a short dash
    }
    x0 = x1;
    y0 = y1;
  }
}

// Flyers do not follow the field: one straight dashed line per burrow.
function flightPaths() {
  const gx = cellX(grid.goal), gy = cellY(grid.goal);
  const slide = flr(frame() / 5) % 8;
  for (const s of grid.spawns) {
    const len = dist(cellX(s), cellY(s), gx, gy);
    for (let d = slide; d < len; d += 8) pset(lerp(cellX(s), gx, d / len), lerp(cellY(s), gy, d / len) - 7, C.FOAM);
  }
}

export function drawRoutes() {
  for (const r of field.routes) dotted(r);
  // show the flight line only when gulls are coming or here
  const groups = wave.live ? wave.groups : waveDef(game.wave);
  if (groups.some((g) => KIND[g.kind].fly && (g.left === undefined || g.left > 0))) flightPaths();
}

function box(cell, colour) {
  rect(cellX(cell) - 8, cellY(cell) - 8, CELL, CELL, colour);
}

export function drawGhost() {
  if (ui.sel) {
    // a tower's menu is open: show which one, how far it reaches, and how far an upgrade would
    const t = ui.sel, b = menuButtons(t)[ui.btn];
    box(t.cell, C.YELLOW);
    if (t.stats.range) circ(t.x, t.y, t.stats.range, C.CREAM);
    if (b && b.range && b.range !== t.stats.range) circ(t.x, t.y, b.range, C.YELLOW);
    return;
  }
  const cell = cur.cell;
  if (cell < 0) return;
  if (grid.tower[cell]) { box(cell, C.WHITE); return; }           // pointing at a tower: it can be chosen
  const def = TYPES[ui.type], ok = ui.why === 'ok';
  if (ok) {
    const trial = tryBlock(cell);
    if (trial.changed) for (const r of trial.routes) dotted(r, C.WHITE);
    if (def.tiers[0].range) circ(cellX(cell), cellY(cell), def.tiers[0].range, C.CREAM);
  }
  // the ghost blinks a little so it never looks like a real tower
  if (frame() % 30 < 24) spr(def.tile, cellX(cell) - 8, cellY(cell) - 8, { w: 2, h: 2, pal: ok ? PAL.TOWER : PAL.DIM });
  box(cell, ok ? C.GREEN : C.RED);
}
`;

export const HUD = String.raw`
// hud.js: the two bars.
//
//   top      lives, shells, which wave, what the wave is made of, pause and go
//   bottom   the six things you can build, or the menu of the chosen tower
//
// and a one-line message strip that explains whatever is lit.

import { game, T, PAL, C, TOP, BAR_Y } from './state.js';
import { cur } from './cursor.js';
import { KIND } from './creeps.js';
import { TYPES, towers, levelOf, upgradesOf } from './towers.js';
import { preview, lastWave } from './waves.js';
import { ui, menuButtons, stripBox, SLOT_W, PAUSE_BTN, GO_BTN } from './build.js';

function button(b, hot, edge) {
  rectfill(b.x, b.y, b.w, b.h, hot ? C.PANEL : C.INK);
  rect(b.x, b.y, b.w, b.h, edge || (hot ? C.CREAM : C.PANEL));
}

function drawTop() {
  rectfill(0, 0, W, TOP, C.DARK);
  spr(T.HEART, 2, 4);
  print(game.lives, 12, 4, game.hurtT > 0 && game.hurtT % 8 < 4 ? C.RED : C.CREAM, { font: 'big' });
  spr(T.SHELL, 34, 4);
  print(game.shells, 44, 4, C.YELLOW, { font: 'big' });
  print('WAVE', 76, 2, C.GREY);
  print(game.endless ? game.wave : game.wave + '/' + lastWave(), 76, 9, C.CREAM);
  // what the wave is made of: a small picture and a count for each kind
  let x = 102;
  for (const p of preview(game.wave).slice(0, 5)) {
    spr(KIND[p.kind].mini, x, 4, { pal: PAL.CREEP });
    print(p.n, x + 9, 6, C.CREAM);
    x += 12 + textw('' + p.n);
  }
  button(PAUSE_BTN, ui.hot === 'pause');
  spr(game.paused ? T.PLAY : T.PAUSE, PAUSE_BTN.x + 4, PAUSE_BTN.y + 3);
  const waiting = game.mode === 'prep';
  button(GO_BTN, ui.hot === 'go', waiting && frame() % 40 < 20 ? C.YELLOW : 0);
  if (waiting) spr(T.PLAY, GO_BTN.x + 4, GO_BTN.y + 3);
  else print(game.speed + 'X', GO_BTN.x + 4, GO_BTN.y + 5, game.speed > 1 ? C.YELLOW : C.CREAM);
}

function drawBuildBar() {
  TYPES.forEach((d, i) => {
    const x = 1 + i * SLOT_W, can = game.shells >= d.tiers[0].cost;
    if (i === ui.type) { rectfill(x, BAR_Y, SLOT_W, 16, C.PANEL); rect(x, BAR_Y, SLOT_W, 16, C.YELLOW); }
    else if (i === ui.slot) rect(x, BAR_Y, SLOT_W, 16, C.GREY);
    spr(d.tile, x + 1, BAR_Y, { w: 2, h: 2, pal: can ? PAL.TOWER : PAL.DIM });
  });
  const d = TYPES[ui.slot >= 0 ? ui.slot : ui.type], cost = '' + d.tiers[0].cost;
  print(d.name, 112, BAR_Y + 2, C.CREAM);
  print(cost, 238 - textw(cost), BAR_Y + 2, game.shells >= d.tiers[0].cost ? C.YELLOW : C.RED);
  spr(T.SHELL, 229 - textw(cost), BAR_Y);
  print(d.blurb, 112, BAR_Y + 9, C.GREY);
}

function drawTowerMenu() {
  const t = ui.sel;
  print(t.stats.name, 2, BAR_Y + 2, C.CREAM);
  print('LEVEL ' + levelOf(t) + (upgradesOf(t).length ? '' : ' MAX'), 2, BAR_Y + 9, C.GREY);
  menuButtons(t).forEach((b, i) => {
    button(b, i === ui.btn, i === ui.btn ? C.YELLOW : 0);
    print(b.label, b.x + flr((b.w - textw(b.label)) / 2) + 1, b.y + 4, b.dim ? C.GREY : C.CREAM);
  });
}

// The one line of help. The same idea is worded for whichever device is in use.
function stripText() {
  if (ui.tipT > 0) return ui.tip;
  if (ui.sel) { const b = menuButtons(ui.sel)[ui.btn]; return b ? b.tip : ''; }
  if (game.paused) return cur.mouse ? 'PAUSED. YOU CAN STILL BUILD. CLICK HERE FOR THE MENU.' : 'PAUSED: KEEP BUILDING.  {START} GO ON  {SELECT} MENU';
  if (game.mode !== 'prep' || game.wave > 2) return '';
  if (towers.length === 0) return cur.mouse ? 'PICK A TOWER BELOW, THEN CLICK THE SAND TO BUILD IT.' : '{L} {R} PICK A TOWER   {DPAD} MOVE   {A} BUILD IT';
  return cur.mouse ? 'READY? CLICK THE ARROW AT THE TOP RIGHT TO SEND THE WAVE.' : '{A} ON A TOWER: UPGRADE, SELL    {SELECT} SEND THE WAVE';
}

function drawStrip() {
  const text = stripText();
  if (!text) return;
  const b = stripBox();
  rectfill(b.x, b.y, b.w, b.h, ui.hot === 'strip' ? C.PANEL : C.INK);
  print(text, flr((W - textw(text)) / 2), b.y + 2, C.CREAM);
}

export function drawHud() {
  camera();
  drawTop();
  rectfill(0, BAR_Y, W, 16, C.DARK);
  if (ui.sel) drawTowerMenu(); else drawBuildBar();
  drawStrip();
  if (game.bannerT > 0 && (game.bannerT > 20 || game.bannerT % 4 < 2)) {
    const x = flr((W - textw(game.banner, { font: 'big' })) / 2);
    print(game.banner, x, 30, C.WHITE, { font: 'big', shadow: C.INK });
  }
}
`;

export const LIST = String.raw`
// ui/list.js: a tiny menu, used by the pause menu and the end card.
//
// A list is { items: ['RESUME', ...], at: 0, x, y, w }. The D-pad moves
// "at", the mouse lights whatever it is over, and A or a click chooses.

import { cur, readCursor, over } from '../cursor.js';
import { C } from '../state.js';
import { blip } from '../fx.js';

const ROW = 12;
const rowBox = (list, i) => ({ x: list.x, y: list.y + i * ROW, w: list.w, h: ROW });

// Returns the row that was chosen this frame, or -1.
export function updateList(list) {
  readCursor();
  const n = list.items.length;
  if (cur.mouse) {
    for (let i = 0; i < n; i++) if (over(rowBox(list, i))) list.at = i;
  } else if (cur.dy) {
    list.at = (list.at + cur.dy + n) % n;
    blip('tick', 3);
  }
  if (cur.click && (!cur.byMouse || over(rowBox(list, list.at)))) { blip('pick', 3); return list.at; }
  return -1;
}

export function drawList(list) {
  list.items.forEach((text, i) => {
    const b = rowBox(list, i), hot = i === list.at;
    if (hot) rectfill(b.x, b.y, b.w, b.h - 1, C.PANEL);
    print(text, b.x + flr((b.w - textw(text)) / 2), b.y + 3, hot ? C.YELLOW : C.CREAM);
  });
}
`;

export const MENU = String.raw`
// ui/menu.js: the pause menu.
//
// Pausing alone (START) only stops the clock: you can still build. This
// menu is one step further in (SELECT while paused, or a click on the
// "PAUSED" strip) and holds the things you rarely want.

import { game, scenes, C } from '../state.js';
import { updateList, drawList } from './list.js';

const list = { items: ['BACK TO THE GAME', 'HOW TO PLAY', 'START THIS BEACH AGAIN', 'LEAVE FOR THE MAP LIST'], at: 0, x: 56, y: 60, w: 128 };

export function openMenu() {
  game.menu = true;
  list.at = 0;
}

export function updateMenu() {
  if (btnp('start') || btnp('b') || mbtnp('right')) { game.menu = false; return; }
  const pick = updateList(list);
  if (pick === 0) game.menu = false;
  if (pick === 1) {
    scenes.howto.back = scenes.play;
    scenes.play.keep = true;                  // tells play.js not to start a new game when we come back
    scene(scenes.howto);
  }
  if (pick === 2) scene(scenes.play);         // scene() runs init() again: a fresh game on the same beach
  if (pick === 3) scene(scenes.title, 'fade');
}

export function drawMenu() {
  panel(48, 38, 144, 76, C.DARK, C.CREAM);
  print('Paused', 120 - textw('Paused', { font: 'big' }) / 2, 45, C.YELLOW, { font: 'big' });
  drawList(list);
}
`;

export const ENDCARD = String.raw`
// ui/endcard.js: the card shown when the game is won or lost.

import { game, meta, scenes, C } from '../state.js';
import { grid } from '../grid.js';
import { updateList, drawList } from './list.js';

const list = { items: [], at: 0, x: 56, y: 92, w: 128 };
let shown = 0;

export function showEnd() {
  list.items = game.mode === 'won' ? ['KEEP GOING: ENDLESS MODE', 'BACK TO THE MAP LIST'] : ['TRY AGAIN', 'BACK TO THE MAP LIST'];
  list.at = 0;
  shown = 0;
}

export function updateEnd() {
  if (++shown < 45) return;                   // a moment to see what happened, and no accidental presses
  const pick = updateList(list);
  if (pick === 0 && game.mode === 'won') {
    game.endless = true;                      // carry on with the same towers, past the last written wave
    game.wave++;
    game.mode = 'prep';
  } else if (pick === 0) scene(scenes.play);
  else if (pick === 1) scene(scenes.title, 'fade');
}

export function drawEnd() {
  const won = game.mode === 'won', best = meta.best[grid.def.id] || { wave: 0, score: 0 };
  const y = 30 + ease(min(1, shown / 20), 'back') * 6 - 6;
  panel(40, y, 160, 94, C.DARK, won ? C.YELLOW : C.RED);
  const title = won ? 'The tide turns!' : 'The castle fell';
  print(title, 120 - textw(title, { font: 'big' }) / 2, y + 7, won ? C.YELLOW : C.RED, { font: 'big' });
  const lines = [
    grid.def.name + ':  ' + (game.cleared || 0) + ' WAVES CLEARED',
    'SCORE ' + game.score + '     POPPED ' + game.kills,
    'BEST HERE:  WAVE ' + best.wave + '   SCORE ' + best.score,
  ];
  lines.forEach((text, i) => print(text, 120 - textw(text) / 2, y + 22 + i * 9, i === 2 ? C.GREY : C.CREAM));
  if (shown >= 45) drawList(list);
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen and the list of beaches.
//
// Each beach is a card with a tiny picture of its map, drawn straight
// from data/maps.json one small square per cell, and your best result
// there (from the save data).

import { scenes, meta, saveMeta, C, T, PAL } from '../state.js';
import { MAPS } from '../grid.js';
import { cur, readCursor, over } from '../cursor.js';
import { blip } from '../fx.js';

const CARD_W = 72, CARD_H = 62, CARD_Y = 50;
const card = (i) => ({ x: 8 + i * 76, y: CARD_Y, w: CARD_W, h: CARD_H });
const HOW = { x: 84, y: 120, w: 72, h: 13 };
const SMALL = { '.': C.SAND, '^': C.SAND, '=': C.WET, '#': C.ROCK, S: C.RED, G: C.WHITE };

let at = 0, age = 0;

function drawMini(def, x, y) {
  def.rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) rectfill(x + c * 4, y + r * 4, 4, 4, SMALL[row[c]]);
  });
  rect(x - 1, y - 1, 62, 34, C.INK);
}

const title = {
  init() {
    at = meta.lastMap || 0;
    age = 0;
    music('shore');
  },

  update() {
    age++;
    readCursor();
    if (cur.mouse) { for (let i = 0; i < MAPS.length; i++) if (over(card(i))) at = i; }
    else if (cur.dx) { at = (at + cur.dx + MAPS.length) % MAPS.length; blip('tick', 3); }
    if (age < 20) return;                                   // ignore a button still held from the last screen
    if (btnp('b') || (cur.byMouse && over(HOW))) {
      scenes.howto.back = title;
      scene(scenes.howto);
    } else if (cur.click && (!cur.byMouse || over(card(at)))) {
      meta.lastMap = at;
      blip('pick', 3);
      // the very first time, show how to play on the way in
      if (!meta.seenHow) { meta.seenHow = true; scenes.howto.back = scenes.play; saveMeta(); scene(scenes.howto, 'fade'); }
      else { saveMeta(); scene(scenes.play, 'fade'); }
    }
  },

  draw() {
    cls(C.SAND);
    // the sea at the top, with a foam line that breathes in and out
    for (let x = 0; x < W; x += 8) for (let y = 0; y < 40; y += 8) spr(T.WATER, x, y);
    for (let x = 0; x < W; x++) {
      const edge = 38 + sin(x / 17 + t() * 1.4) * 2.5 + sin(x / 7 - t()) * 1.5;
      rectfill(x, edge, 1, 46 - edge, C.SAND);
      pset(x, edge, C.FOAM);
      pset(x, edge - 1, C.FOAM);
    }
    const name = 'TIDEWATCH';
    print(name, 120 - textw(name, { font: 'big', scale: 2 }) / 2, 9 + sin(t() * 2) * 1.5, C.CREAM, { font: 'big', scale: 2, shadow: C.INK });
    const sub = 'DEFEND THE SANDCASTLE';
    print(sub, 120 - textw(sub) / 2, 29, C.INK);

    MAPS.forEach((def, i) => {
      const b = card(i), hot = i === at, lift = hot ? 2 : 0;
      panel(b.x, b.y - lift, b.w, b.h, C.DARK, hot ? C.YELLOW : C.PANEL);
      drawMini(def, b.x + 6, b.y + 6 - lift);
      print(def.name, b.x + CARD_W / 2 - textw(def.name) / 2, b.y + 43 - lift, hot ? C.YELLOW : C.CREAM);
      const best = meta.best[def.id];
      const text = !best || !best.wave ? 'NOT PLAYED YET' : best.won ? 'WON!  ' + best.score : 'BEST: WAVE ' + best.wave;
      print(text, b.x + CARD_W / 2 - textw(text) / 2, b.y + 52 - lift, best && best.won ? C.GREEN : C.GREY);
    });
    const about = MAPS[at].text;
    print(about, 120 - textw(about) / 2, 112, C.INK);

    rectfill(HOW.x, HOW.y, HOW.w, HOW.h, over(HOW) ? C.PANEL : C.DARK);
    rect(HOW.x, HOW.y, HOW.w, HOW.h, C.CREAM);
    const how = cur.mouse ? 'HOW TO PLAY' : '{B} HOW TO PLAY';
    print(how, 120 - textw(how) / 2, HOW.y + 4, C.CREAM);
    const hint = cur.mouse ? 'CLICK A BEACH TO DEFEND IT' : '{DPAD} CHOOSE A BEACH    {A} DEFEND IT';
    if (age % 60 < 45) print(hint, 120 - textw(hint) / 2, 142, C.INK);
    print('MOUSE, KEYBOARD OR GAMEPAD', 120 - textw('MOUSE, KEYBOARD OR GAMEPAD') / 2, 151, C.TAN);
  },
};

scenes.title = title;
`;

export const HOWTO = String.raw`
// scenes/howto.js: how to play, a few short pages.
//
// Each page is a title and a function that draws it. The towers and
// creatures pages are written from the same data the game runs on, so
// they can never disagree with it. "back" is the scene to return to:
// the title, or a game that is waiting (see ui/menu.js).

import { scenes, C, PAL } from '../state.js';
import { cur, readCursor } from '../cursor.js';
import { TYPES } from '../towers.js';
import { KIND } from '../creeps.js';
import { ECO } from '../economy.js';
import { blip } from '../fx.js';

const para = (text, y) => print(wrap(text, 216, { font: 'big' }), 12, y, C.CREAM, { font: 'big' });

const PAGES = [
  ['The tide is out', () => {
    para('Creatures crawl from their burrows to your sandcastle. Each one that gets in costs a life.', 26);
    para('Build towers to stop them. The dotted line shows the way they will walk. Build ON it and they must go round: make the walk long.', 60);
    para('You can never wall the castle in completely.', 114);
  }],
  ['What you can build', () => {
    TYPES.forEach((d, i) => {
      const y = 24 + i * 18;
      spr(d.tile, 12, y, { w: 2, h: 2, pal: PAL.TOWER });
      print(d.name, 34, y, C.YELLOW, { font: 'big' });
      print(d.tiers[0].cost + ' SHELLS.  ' + d.blurb, 34, y + 10, C.CREAM);
    });
  }],
  ['Who is coming', () => {
    Object.values(KIND).filter((k) => !k.child).forEach((k, i) => {
      const y = 25 + i * 13;
      spr(k.mini, 12, y, { pal: PAL.CREEP });
      print(k.name, 24, y, C.YELLOW);
      print(k.tip, 24, y + 6, C.CREAM);
    });
  }],
  ['How to play it', () => {
    const rows = cur.mouse ? [
      ['CLICK A TOWER BELOW', 'pick what to build'],
      ['CLICK THE SAND', 'build it there'],
      ['CLICK A BUILT TOWER', 'upgrade, aim, sell'],
      ['WHEEL', 'next kind of tower'],
      ['RIGHT CLICK', 'close a menu'],
      ['TOP RIGHT BUTTONS', 'pause; send wave, speed'],
    ] : [
      ['{DPAD}', 'move the cursor'],
      ['{L}  {R}', 'pick what to build'],
      ['{A}', 'build; or open a tower'],
      ['{B}', 'close a menu'],
      ['{SELECT}', 'send the wave; speed'],
      ['{START}', 'pause (and keep building)'],
    ];
    rows.forEach((r, i) => {
      print(r[0], 12, 30 + i * 15, C.YELLOW);
      print(r[1], 104, 28 + i * 15, C.CREAM, { font: 'big' });
    });
    print('MOVE THE MOUSE OR PRESS A BUTTON AND THIS PAGE CHANGES.', 12, 124, C.GREY);
  }],
  ['Shells', () => {
    para('Popping a creature pays shells. Clearing a wave pays a bonus, plus ' + round(ECO.interest * 100) + '% interest on the shells you kept (up to ' + ECO.interestCap + ').', 26);
    para('Selling gives back ' + round(ECO.sellBack * 100) + '%. A tower built since the last wave sells for all of it, so try things.', 70);
    para('Pause and plan whenever you like.', 114);
  }],
];

let page = 0, age = 0;

const howto = {
  back: null,

  init() { page = 0; age = 0; },

  update() {
    age++;
    readCursor();
    if (age < 12) return;
    if (cur.click || cur.dx > 0) { page++; blip('tick', 3); }
    else if (cur.cancel || cur.dx < 0) { page--; blip('tick', 3); }
    if (page < 0 || page >= PAGES.length) scene(howto.back || scenes.title);
    page = clamp(page, 0, PAGES.length - 1);
  },

  draw() {
    cls(C.DARK);
    rectfill(0, 0, W, 18, C.INK);
    print(PAGES[page][0], 12, 5, C.YELLOW, { font: 'big' });
    for (let i = 0; i < PAGES.length; i++) rectfill(W - 12 - (PAGES.length - i) * 7, 8, 4, 4, i === page ? C.YELLOW : C.PANEL);
    PAGES[page][1]();
    rectfill(0, 146, W, 14, C.INK);
    const last = page === PAGES.length - 1;
    const hint = cur.mouse ? (last ? 'CLICK: DONE' : 'CLICK: NEXT PAGE') + '      RIGHT CLICK: BACK' : '{A} ' + (last ? 'DONE' : 'NEXT PAGE') + '      {B} BACK';
    print(hint, 120 - textw(hint) / 2, 151, C.CREAM);
  },
};

scenes.howto = howto;
`;

export const PLAY = String.raw`
// scenes/play.js: the conductor.
//
// It owns no rules. update() listens to the player every frame, then
// runs the game's clock: zero ticks when paused, one at normal speed,
// two or three on fast-forward. Every rule is written per TICK, never
// per frame, and that is all fast-forward and pause need.

import { game, meta, scenes, newGame, recordBest } from '../state.js';
import { grid, loadMap } from '../grid.js';
import { recompute } from '../path.js';
import { creeps, updateCreeps, reapCreeps, drawCreeps } from '../creeps.js';
import { clearTowers, updateTowers, drawTowers } from '../towers.js';
import { clearShots, updateShots, drawShots } from '../shots.js';
import { wave, updateWaves, lastWave, go } from '../waves.js';
import { ECO, earn, waveReward } from '../economy.js';
import { clearFx, updateFx, drawFx, banner, blip } from '../fx.js';
import { ui, updateBuild, togglePause } from '../build.js';
import { drawRoutes, drawGhost } from '../overlay.js';
import { drawHud } from '../hud.js';
import { openMenu, updateMenu, drawMenu } from '../ui/menu.js';
import { showEnd, updateEnd, drawEnd } from '../ui/endcard.js';

function start() {
  loadMap(meta.lastMap);
  newGame(meta.lastMap, ECO.lives, grid.def.shells);
  creeps.clear();
  clearTowers();
  clearShots();
  clearFx();
  wave.live = false;
  ui.sel = null;
  recompute();                      // the first flood: where the path is before anything is built
  music('tide');
}

function waveCleared() {
  const pay = waveReward(game.wave);
  earn(pay[0] + pay[1]);
  game.cleared = game.wave;
  game.score += game.wave * 50;
  if (game.wave === lastWave() && !game.endless) return finish(true);
  recordBest(grid.def.id, game.cleared, game.score, game.endless);
  banner('CLEARED  +' + pay[0] + (pay[1] ? '   INTEREST +' + pay[1] : ''));
  blip('clear', 10);
  game.wave++;
  game.mode = 'prep';
}

function finish(won) {
  game.mode = won ? 'won' : 'lost';
  if (won) game.score += game.lives * 100;
  recordBest(grid.def.id, game.cleared, game.score, won);
  music();
  sfx(won ? 'win' : 'lose');
  if (!won) shake(6, 30);
  ui.sel = null;
  showEnd();
}

// One step of the game's own clock.
function tick() {
  game.tick++;
  const over = updateWaves();       // 1. new creatures walk in
  updateCreeps();                   // 2. everyone moves
  updateTowers();                   // 3. towers pick targets and fire
  updateShots();                    // 4. shots fly and land
  reapCreeps();                     // 5. whatever ran out of hp is removed (and pays)
  updateFx();
  if (game.lives <= 0) { game.lives = 0; finish(false); }
  else if (over) waveCleared();
}

const play = {
  keep: false,                      // set by the pause menu before a visit to "how to play"

  init() {
    if (play.keep) { play.keep = false; game.menu = false; return; }
    start();
  },

  update() {
    if (game.mode === 'won' || game.mode === 'lost') { updateEnd(); if (game.mode === 'prep') music('tide'); return; }
    if (game.menu) { updateMenu(); return; }
    if (btnp('start')) togglePause();
    if (btnp('select')) { if (game.paused) openMenu(); else go(); }
    updateBuild();                  // even when paused: pause-to-plan
    if (game.paused || game.menu) return;
    for (let i = 0; i < game.speed && game.mode !== 'won' && game.mode !== 'lost'; i++) tick();
  },

  draw() {
    cls(0);
    camera();
    layer(0);                       // sand and road
    layer(1);                       // rocks, burrows, the castle
    drawRoutes();
    drawTowers();
    drawCreeps(false);              // walkers
    drawShots();
    drawCreeps(true);               // flyers, over everything on the ground
    drawFx();
    particles();
    const done = game.mode === 'won' || game.mode === 'lost';
    if (!done && !game.menu) drawGhost();
    drawHud();
    if (game.menu) drawMenu();
    if (done) drawEnd();
  },
};

scenes.play = play;
`;

export const UI = {
  'build.js': BUILD,
  'overlay.js': OVERLAY,
  'hud.js': HUD,
  'ui/list.js': LIST,
  'ui/menu.js': MENU,
  'ui/endcard.js': ENDCARD,
  'scenes/title.js': TITLE,
  'scenes/howto.js': HOWTO,
  'scenes/play.js': PLAY,
};
