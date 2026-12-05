// =====================================================================
//  deepwell-code-ui.js: the game code of "Deepwell", part 7
// ---------------------------------------------------------------------
//  Everything drawn over the world (hud, the map screen, menus, pause)
//  and the four scenes: title, howto, play and ending.
//  No backticks or dollar-braces inside the text.
// =====================================================================

export const HUD = String.raw`
// ui/hud.js: hearts, the key, and small picture-hints in the first rooms.

import { game, hero, T, C } from '../state.js';
import { has } from '../record.js';

export function drawHud() {
  for (let i = 0; i < game.rec.hearts; i++) spr(i < hero.hp ? T.HUD_HEART : T.HUD_EMPTY, 4 + i * 9, 4);
  if (has('key')) spr(T.HUD_KEY, 4 + game.rec.hearts * 9 + 3, 4);
}

// The first rooms teach with pictures of buttons, not sentences. print()
// swaps {A} for the right key or pad button by itself, so the hint is
// always true for whatever the player is holding.
export function drawHints() {
  for (const h of game.room.hints || []) {
    if (h.until && has(h.until)) continue;
    if (h.needs && !has(h.needs)) continue;
    const y = h.y + sin(t() * 3 + h.x) * 1.5, w = textw(h.text, { font: 'big' });
    rectfill(h.x - 3, y - 3, w + 6, 13, C.DARK);
    rect(h.x - 3, y - 3, w + 6, 13, C.GREY);
    print(h.text, h.x, y, C.CREAM, { font: 'big' });
  }
}
`;

export const MAP = String.raw`
// ui/map.js: the map screen.
//
// The world is a grid of screens (world.js), so the map is that grid
// drawn small: one little box per screen Wren has stood in. Walls are
// drawn on the sides of a box that have no way through, which the room
// text already told us (room.open). Nothing here is drawn by hand.

import { game, hero, C, PAL, ABILITIES } from '../state.js';
import { grid, roomAtCell } from '../world.js';
import { has, percent, clock } from '../record.js';
import { areaName } from '../backdrop.js';
import CHARMS from '../data/charms.json';

const CW = 18, CH = 11;                      // one cell, in pixels
const SIDES = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];     // N E S W and their bit in room.open
const AREA_COL = [C.GREEN, C.SKY, C.ORANGE, C.PURPLE];

export function drawMap() {
  const ox = flr((W - grid.w * CW) / 2), oy = 34;
  panel(6, 6, W - 12, H - 12, C.DARK, C.CREAM);
  print(areaName(game.room.area), 14, 12, C.YELLOW, { font: 'big' });
  const pct = percent() + '%   ' + clock(game.rec.frames);
  print(pct, W - 14 - textw(pct), 14, C.CREAM);

  const seen = (x, y) => game.rec.seen.includes(y * 16 + x);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const r = roomAtCell(x, y), px = ox + x * CW, py = oy + y * CH;
    if (!r) continue;
    if (!seen(x, y)) {
      // not visited, but a way leads here from a cell that was: show a hint of it
      const bits = r.open[x + ',' + y];
      if (SIDES.some(([dx, dy, bit]) => bits & bit && seen(x + dx, y + dy) && roomAtCell(x + dx, y + dy) !== r)) rect(px + 5, py + 3, CW - 10, CH - 6, C.GREY);
      continue;
    }
    rectfill(px, py, CW, CH, AREA_COL[r.area]);
    if (r.rows.some((row) => row.includes('S'))) rectfill(px + CW / 2 - 1, py + CH / 2 - 1, 3, 3, C.WHITE);
    for (const [dx, dy, bit] of SIDES) {
      if (roomAtCell(x + dx, y + dy) === r) continue;           // the same room carries on: no wall
      const open = r.open[x + ',' + y] & bit;
      const x0 = dx > 0 ? px + CW - 1 : px, y0 = dy > 0 ? py + CH - 1 : py;
      if (dx === 0) { line(px, y0, px + CW - 1, y0, C.INK); if (open) line(px + 6, y0, px + CW - 7, y0, AREA_COL[r.area]); }
      else { line(x0, py, x0, py + CH - 1, C.INK); if (open) line(x0, py + 3, x0, py + CH - 4, AREA_COL[r.area]); }
    }
  }
  // Wren: a blinking dot in the cell she stands in
  if (flr(t() * 4) % 2) {
    const r = game.room;
    const cx = r.gx + clamp(flr((hero.x + 5) / 240), 0, r.w - 1), cy = r.gy + clamp(flr((hero.y + 7) / 160), 0, r.h - 1);
    rectfill(ox + cx * CW + CW / 2 - 2, oy + cy * CH + CH / 2 - 2, 5, 5, C.CREAM);
  }
  // the charms held so far
  let y = 98;
  for (const a of ABILITIES) {
    if (!has(a)) continue;
    print(CHARMS[a].name.toUpperCase(), 14, y, C.SKY);
    print(CHARMS[a].how, 76, y, C.CREAM);
    y += 8;
  }
  print('{SELECT} CLOSE', W - 14 - textw('{SELECT} CLOSE'), H - 16, C.GREY);
}
`;

export const MENU = String.raw`
// ui/menu.js: a list you can move through with the pad OR click on.
//
// One helper used by the title and the pause screen. It returns the
// number of the item chosen this frame, or -1.

import { pad, clicked, hovering } from '../input.js';
import { C } from '../state.js';

const ROW = 13;

export function runMenu(m) {
  const n = m.items.length;
  if (pad.down) { m.sel = (m.sel + 1) % n; sfx('move'); }
  if (pad.up) { m.sel = (m.sel + n - 1) % n; sfx('move'); }
  for (let i = 0; i < n; i++) {
    const y = m.y + i * ROW;
    if (hovering(m.x, y - 2, m.w, ROW) && mouse().x !== m.mx) m.sel = i;      // only when the mouse really moved
    if (clicked(m.x, y - 2, m.w, ROW)) { m.sel = i; sfx('select'); return i; }
  }
  m.mx = mouse().x;
  if (pad.jump || pad.start) { sfx('select'); return m.sel; }
  return -1;
}

export function drawMenu(m) {
  m.items.forEach((text, i) => {
    const y = m.y + i * ROW, on = i === m.sel;
    if (on) rectfill(m.x, y - 2, m.w, ROW - 1, C.BLUE);
    print(text, m.x + (m.w - textw(text, { font: 'big' })) / 2, y, on ? C.CREAM : C.GREY, { font: 'big' });
  });
}
`;

export const PAUSE = String.raw`
// ui/pause.js: the pause menu.

import { game, C, scenes } from '../state.js';
import { runMenu, drawMenu } from './menu.js';
import { drawHowto } from '../scenes/howto.js';

const menu = { items: ['Resume', 'Map', 'How to play', 'Quit to title'], sel: 0, x: 70, y: 56, w: 100 };
let help = false;

export function openPause() { game.paused = true; menu.sel = 0; help = false; sfx('select'); }

export function updatePause() {
  if (help) { if (btnp('a') || btnp('b') || btnp('start') || mbtnp()) help = false; return; }
  if (btnp('b')) { game.paused = false; return; }
  const pick = runMenu(menu);
  if (pick === 0) game.paused = false;
  else if (pick === 1) { game.paused = false; game.mapOpen = true; }
  else if (pick === 2) help = true;
  else if (pick === 3) { game.paused = false; scene(scenes.title, 'fade'); }
}

export function drawPause() {
  if (help) return drawHowto();
  panel(56, 34, 128, 88, C.DARK, C.CREAM);
  print('PAUSED', (W - textw('PAUSED', { font: 'big' })) / 2, 40, C.YELLOW, { font: 'big' });
  drawMenu(menu);
  print('SAVED AT THE LAST WELLSTONE', 66, 111, C.GREY);
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen.

import { game, scenes, C } from '../state.js';
import { newRecord, loadGame, wipeGame, clock } from '../record.js';
import { readPad } from '../input.js';
import { runMenu, drawMenu } from '../ui/menu.js';
import { drawBackdrop, setArea } from '../backdrop.js';

const menu = { items: [], sel: 0, x: 65, y: 92, w: 110 };
let saved = null, sure = false, drift = 0;

function build() {
  menu.items = saved ? ['Continue', sure ? 'Erase and start?' : 'New game', 'How to play'] : ['New game', 'How to play'];
}

scenes.title = {
  init() {
    saved = loadGame();
    sure = false;
    menu.sel = 0;
    build();
    game.room = { area: 0 };                 // enough of a room for the backdrop to draw
    game.boss = null;
    game.areaShown = -1;
    copypal(8, 1);
    fade(0);
    music('well');
  },
  update() {
    readPad();
    drift += 0.4;
    let pick = runMenu(menu);
    if (pick < 0) return;
    if (!saved) pick++;                      // without a save the list starts at "New game"
    if (pick === 0) { game.rec = saved; scene(scenes.play, 'fade'); }
    else if (pick === 1) {
      if (saved && !sure) { sure = true; build(); return; }
      wipeGame();
      game.rec = newRecord();
      scene(scenes.play, 'fade');
    } else scene(scenes.howto);
  },
  draw() {
    drawBackdrop(drift, sin(drift * 0.01) * 20, true);
    camera();
    // the well: a shaft of dark with a rope
    rectfill(100, 0, 40, H, C.VOID);
    line(120, 0, 120, 70 + sin(t()) * 3, C.TAN);
    print('DEEPWELL', (W - textw('DEEPWELL', { font: 'big', scale: 3 })) / 2, 26, C.CREAM, { font: 'big', scale: 3, shadow: C.INK });
    print('THE SPRING HAS STOPPED. GO AND SEE WHY.', 44, 58, C.SKY, { shadow: C.INK });
    panel(menu.x - 6, menu.y - 8, menu.w + 12, menu.items.length * 13 + 12, C.DARK, C.CREAM);
    drawMenu(menu);
    const best = load('deepwell-best', 0);
    if (best) print('BEST TIME ' + clock(best), 8, H - 10, C.YELLOW, { shadow: C.INK });
    // the verdict of logic.js: the world has been checked, every time, before you play
    const p = game.proof;
    const msg = p.ok ? 'WORLD CHECKED: ' + p.states + ' STATES' : 'WORLD CHECK FAILED';
    print(msg, W - 8 - textw(msg), H - 10, p.ok ? C.GREY : C.RED, { shadow: C.INK });
  },
};
`;

export const HOWTO = String.raw`
// scenes/howto.js: the controls, as a scene (from the title) and as a
// picture the pause menu can draw too.

import { scenes, C, ABILITIES } from '../state.js';
import { game } from '../state.js';
import CHARMS from '../data/charms.json';

const LINES = [
  ['{DPAD}', 'RUN, CLIMB VINES, AIM'],
  ['{A}', 'JUMP. HOLD FOR HIGHER'],
  ['{B}', 'SWING THE LADLE'],
  ['{DPAD} DOWN + {A}', 'DROP THROUGH A PLANK'],
  ['{START}', 'PAUSE'],
  ['{SELECT}', 'MAP'],
];

export function drawHowto() {
  panel(10, 8, W - 20, H - 16, C.DARK, C.CREAM);
  print('How to play', 20, 14, C.YELLOW, { font: 'big' });
  let y = 30;
  for (const [keys, what] of LINES) {
    print(keys, 20, y, C.SKY);
    print(what, 106, y, C.CREAM);
    y += 9;
  }
  // charms explain themselves as they are found
  const held = game.rec ? ABILITIES.filter((a) => game.rec.flags.includes(a)) : [];
  y += 3;
  if (held.length) for (const a of held) { print(CHARMS[a].name.toUpperCase(), 20, y, C.YELLOW); print(CHARMS[a].how, 82, y, C.CREAM); y += 8; }
  else print('FIVE CHARMS ARE DOWN THERE. EACH ONE OPENS\nPATHS YOU HAVE ALREADY WALKED PAST.', 20, y, C.GREY);
  print('TOUCH A WELLSTONE TO HEAL AND SAVE.', 20, H - 32, C.CYAN);
  print('{A} BACK', W - 20 - textw('{A} BACK'), H - 20, C.GREY);
}

scenes.howto = {
  update() { if (btnp('a') || btnp('b') || btnp('start') || mbtnp()) { sfx('select'); scene(scenes.title); } },
  draw() { cls(C.VOID); drawHowto(); },
};
`;

export const PLAY = String.raw`
// scenes/play.js: the game itself. update() is the order of one frame;
// draw() paints back to front.

import { game, hero, scenes, T, C } from '../state.js';
import { readPad, freezePad, pad } from '../input.js';
import { updateHero, resetHero, damage } from '../hero/core.js';
import '../hero/ground.js';
import '../hero/air.js';
import '../hero/other.js';
import { drawHero } from '../hero/draw.js';
import { updateThings, drawThings } from '../things.js';
import { updateFoes, drawFoes } from '../foes/base.js';
import '../foes/mossling.js';
import '../foes/snapper.js';
import '../foes/drip.js';
import '../foes/lampfly.js';
import '../foes/spitter.js';
import '../foes/pike.js';
import '../foes/emberhog.js';
import '../foes/cinder.js';
import '../foes/wisp.js';
import { updateBoss, drawBoss, drawBossBar } from '../bosses/common.js';
import '../bosses/mossback.js';
import '../bosses/pincer.js';
import '../bosses/stopper.js';
import { loadRoom, markSeen } from '../rooms.js';
import { roomAtWorld } from '../world.js';
import { tryDoors } from '../blocks.js';
import { cam, follow, snapCamera } from '../camera.js';
import { drawBackdrop } from '../backdrop.js';
import { rippleWater } from '../tiles.js';
import { updateBanner, drawBanner } from '../fx.js';
import { drawHud, drawHints } from '../ui/hud.js';
import { drawMap } from '../ui/map.js';
import { openPause, updatePause, drawPause } from '../ui/pause.js';

const FADE = 8;              // frames to fade out of a room, and again to fade in

// Wake at the last wellstone (or at the very start).
function wake() {
  resetHero(game.rec.sx, game.rec.sy);
  loadRoom(game.rec.room);
  game.trans = { t: FADE, dx: 0, dy: 0 };          // start half-way: just the fade in
}

// Has Wren walked out of the room? The grid of rooms says where she is now.
function checkExit() {
  const r = game.room, cx = hero.x + hero.w / 2, cy = hero.y + hero.h / 2;
  const dx = cx < 0 ? -1 : cx >= r.pw ? 1 : 0, dy = dx ? 0 : cy < 0 ? -1 : cy >= r.ph ? 1 : 0;
  if (!dx && !dy) return;
  const wx = r.gx * 240 + cx, wy = r.gy * 160 + cy;
  const next = roomAtWorld(wx, wy);
  if (!next || game.locked) {
    // nowhere to go: stay in. (Falling out of the bottom of the world counts as a hazard.)
    hero.x = clamp(hero.x, -4, r.pw - 6);
    if (dy > 0) { hero.y = r.ph - hero.h; damage(1, cx, true); }
    if (dy < 0) { hero.y = -6; hero.vy = max(hero.vy, 0); }
    return;
  }
  game.trans = { t: 0, dx, dy, room: next.id, x: wx - next.gx * 240 - hero.w / 2, y: wy - next.gy * 160 - hero.h / 2 };
}

// A room change: fade out, repaint the one map, put Wren just inside the new room, fade in.
function updateTrans() {
  const tr = game.trans;
  tr.t++;
  if (tr.t === FADE && tr.room) {
    loadRoom(tr.room);
    const r = game.room;
    hero.x = tr.dx > 0 ? 1 : tr.dx < 0 ? r.pw - hero.w - 1 : tr.x;
    hero.y = tr.dy > 0 ? 1 : tr.dy < 0 ? r.ph - hero.h - 1 : tr.y;
    // coming up through a floor: make sure she rises far enough to step aside
    if (tr.dy < 0 && hero.state !== 'climb' && hero.state !== 'swim') hero.vy = min(hero.vy, -4.4);
    hero.safeX = hero.x; hero.safeY = hero.y;
    hero.ride = null;
    markSeen();
    snapCamera();
  }
  if (tr.t >= FADE * 2) game.trans = null;
}

scenes.play = {
  init() {
    game.stop = 0; game.paused = false; game.mapOpen = false; game.won = false; game.banner = null;
    game.rng = 12345;
    wake();
  },

  update() {
    rippleWater();                           // first, so the water still moves while paused
    readPad();
    if (game.paused) return updatePause();
    if (game.mapOpen) { if (pad.select || pad.start || btnp('b') || mbtnp()) game.mapOpen = false; return; }
    if (pad.start) return openPause();
    if (pad.select) { game.mapOpen = true; sfx('select'); return; }
    updateBanner();
    if (game.trans) { freezePad(); return updateTrans(); }
    // HIT-STOP: for a few frames after a blow nothing moves. Presses made
    // during the freeze are kept (freezePad), or a jump would be swallowed.
    if (game.stop > 0) { game.stop--; freezePad(); return; }

    game.rec.frames++;                       // the speedrun clock only counts frames that were played
    updateThings();                          // rafts first: they carry Wren before she moves herself
    updateHero();
    updateFoes();
    updateBoss();
    tryDoors();
    if (hero.state !== 'dead') checkExit();      // a falling body must not carry the game into the next room
    markSeen();
    follow();
    if (hero.state === 'dead' && hero.st > 80) { game.rec.deaths++; wake(); }
    if (game.won && game.stop === 0) { game.rec.done = true; scene(scenes.ending, 'fade'); }
  },

  draw() {
    const tr = game.trans;
    // during a room change the camera slides a little the way Wren is going
    const k = tr ? (tr.t < FADE ? tr.t / FADE : (FADE * 2 - tr.t) / FADE) : 0;
    const slide = tr ? (tr.t < FADE ? tr.t : tr.t - FADE * 2) * 2 : 0;
    const cx = round(cam.x) + (tr ? tr.dx * slide : 0), cy = round(cam.y) + (tr ? tr.dy * slide : 0);
    drawBackdrop(cx, cy);
    camera(cx, cy);
    layer(0);                                // tufts, crystals, chains
    layer(1);                                // the ground
    drawThings();
    drawFoes();
    drawBoss();
    drawHero();
    // water goes in FRONT, wobbling row by row, so Wren is seen through it
    layer(2, { lineScroll: (y) => sin(t() * 2 + y * 0.3) * 1.5 });
    drawHints();
    particles();
    camera();
    if (k > 0) fade(k);
    else if (hero.flash > 0) fade(hero.flash * 0.35, 31, 6, 6);
    else if (hero.state === 'dead') fade(min(1, hero.st / 80));
    else fade(0);
    drawHud();
    drawBossBar();
    drawBanner();
    if (game.mapOpen) drawMap();
    if (game.paused) drawPause();
  },
};
`;

export const ENDING = String.raw`
// scenes/ending.js: the water comes back. Shows the time, the deaths
// and how much was found, and keeps the best time.

import { game, scenes, C } from '../state.js';
import { percent, clock, saveGame } from '../record.js';

let age = 0, best = 0, record = false;

scenes.ending = {
  init() {
    age = 0;
    best = load('deepwell-best', 0);
    record = !best || game.rec.frames < best;
    if (record) save('deepwell-best', game.rec.frames);
    saveGame();
    fade(0);
    music('spring');
  },
  update() {
    age++;
    if (age % 5 === 0) burst(rnd(W), H, [C.CYAN, C.SKY, C.WHITE], 2, { angle: -PI / 2, spread: 0.5, speed: 3.2, life: 60, gravity: 0.04 });
    if (age > 90 && (btnp('a') || btnp('start') || mbtnp())) { sfx('select'); scene(scenes.title, 'fade'); }
  },
  draw() {
    cls(C.BLUE);
    // the water rises up the screen
    const level = H - min(90, age * 0.6);
    rectfill(0, level, W, H, C.SKY);
    for (let x = 0; x < W; x += 8) rectfill(x, level - 1 + sin(t() * 3 + x * 0.2) * 1.5, 8, 2, C.CREAM);
    particles();
    print('THE SPRING RUNS', (W - textw('THE SPRING RUNS', { font: 'big', scale: 2 })) / 2, 18, C.CREAM, { font: 'big', scale: 2, shadow: C.INK });
    print('Wren climbs home in the rain of it.', 30, 42, C.CREAM, { font: 'big', shadow: C.INK });
    panel(50, 62, 140, 62, C.DARK, C.CREAM);
    const row = (label, value, y, c) => { print(label, 60, y, C.GREY, { font: 'big' }); print(value, 180 - textw(value, { font: 'big' }), y, c || C.CREAM, { font: 'big' }); };
    row('Time', clock(game.rec.frames), 70, record ? C.YELLOW : C.CREAM);
    row('Found', percent() + '%', 83);
    row('Falls', '' + game.rec.deaths, 96);
    row(record ? 'A new best!' : 'Best', record ? '' : clock(best), 109, C.YELLOW);
    if (age > 90 && flr(t() * 2) % 2) print('Press {A}', (W - textw('Press {A}', { font: 'big' })) / 2, 136, C.CREAM, { font: 'big', shadow: C.INK });
  },
};
`;
