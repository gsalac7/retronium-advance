// =====================================================================
//  hollowlight-code-ui.js: the game code of "Hollowlight", part 8
// ---------------------------------------------------------------------
//  What is drawn over the room, and the screens around the game: hud.js,
//  ui/pause.js, ui/summary.js and the five scenes. Each constant is one
//  file of the finished project, as text (no backticks or dollar-braces
//  inside).
// =====================================================================

export const HUD = String.raw`
// hud.js: hearts, coins, the active item, the minimap, the boss bar.
//
// The top wall of every room is 16 pixels of nothing, so the HUD lives
// there and never covers the fight.

import { run, world, T, C } from './state.js';
import { ITEM } from './items.js';
import { enemies } from './enemies/base.js';

export const hud = { hint: null };       // the pedestal the hero is standing near (set by pickups.js)

const KIND_COLOUR = { boss: C.RED, treasure: C.YELLOW, shop: C.GREEN, shrine: C.SKY };

export function drawHud() {
  // LOW HEALTH: on the last heart, the heart itself hops and the screen edge pulses red
  const low = run.hp === 1 && run.maxHp > 1 && !run.dead;
  for (let i = 0; i < run.maxHp; i++) {
    spr(i < run.hp ? T.HEART : T.HEART_EMPTY, 3 + i * 8, 1 + (low && i === 0 && frame() % 50 < 8 ? -1 : 0));
  }
  if (run.shield) circ(7 + run.maxHp * 8, 4, 3, C.SKY);
  if (low && frame() % 50 < 14) { rect(0, 0, W, H, C.RED); rect(1, 1, W - 2, H - 2, C.RED); }
  if (run.slowT > 0 && (run.slowT > 50 || frame() % 6 < 3)) rect(0, 0, W, H, C.SKY);

  spr(T.COIN, 2, 8);
  print(run.coins, 11, 10, C.YELLOW, { shadow: C.INK });
  spr(T.POT_ICON, 28, 8);
  print(run.bombs, 37, 10, C.CREAM, { shadow: C.INK });

  // the active item, with one pip for every room it still needs
  if (run.active) {
    const it = ITEM[run.active], need = it.active.charge, full = run.charge >= need;
    rectfill(78, 2, 12, 12, C.INK);
    rect(78, 2, 12, 12, full ? (frame() % 30 < 15 ? C.YELLOW : C.ORANGE) : C.DARK);
    spr(T.ICON + it.icon, 80, 4);
    for (let i = 0; i < need; i++) rectfill(92, 11 - i * 3, 2, 2, i < run.charge ? C.YELLOW : C.DARK);
    if (full) print('{L}', 96, 6, C.YELLOW, { shadow: C.INK });
  }

  drawMap(203, 1, 4, 2, 1, false);

  // the boss's health, along the bottom wall, with a notch at each phase change
  for (const e of enemies) {
    if (!e.boss || e.spawnT > 0) continue;
    print(e.d.name, 120 - textw(e.d.name) / 2, 146, C.CREAM, { shadow: C.INK });
    rectfill(39, 153, 162, 5, C.INK);
    rectfill(40, 154, max(1, 160 * e.hp / e.maxHp), 3, e.flash > 0 ? C.CREAM : C.RED);
    const cuts = e.kind === 'hour' ? [0.33, 0.66] : [0.5];
    for (const c of cuts) rectfill(40 + 160 * c, 153, 1, 5, C.INK);
  }

  // standing by a pedestal: say what the thing is BEFORE it is taken
  const p = hud.hint;
  if (p && !world.paused) {
    const it = p.kind === 'item' ? ITEM[p.id] : null;
    const name = it ? it.name : p.kind === 'heart' ? 'A Heart' : 'A Sparkpot';
    const text = wrap(it ? it.text : p.kind === 'heart' ? 'Mends one heart.' : 'One more to drop with {R}.', 196);
    const h = 18 + text.split('\n').length * 7;
    panel(16, 142 - h, 208, h, C.INK, C.TAN);
    print(name, 22, 146 - h, C.YELLOW, { font: 'big' });
    print(text, 22, 157 - h, C.CREAM);
  }
}

// The floor's rooms as little boxes. Used tiny in the corner and big on SELECT.
// Rooms you have been in are filled; rooms you have only seen a door to are outlines.
export function drawMap(x0, y0, cw, ch, gap, big) {
  for (const room of world.rooms) {
    if (!room.seen && !room.known) continue;
    const x = x0 + room.x * (cw + gap), y = y0 + room.y * (ch + gap);
    if (big) {
      // doors, as short lines to the right and below
      if (room.doors.e) rectfill(x + cw, y + ch / 2 - 1, gap, 2, C.GREY);
      if (room.doors.s) rectfill(x + cw / 2 - 1, y + ch, 2, gap, C.GREY);
    }
    const here = room === world.cur;
    let c = KIND_COLOUR[room.kind] || (room.seen ? C.GREY : C.DARK);
    if (here && frame() % 30 < 20) c = C.CREAM;
    if (room.seen) rectfill(x, y, cw, ch, c);
    else if (big) rect(x, y, cw, ch, c);
    else rectfill(x, y, cw, ch, room.kind === 'fight' ? C.DARK : c);
    if (here && big) rect(x - 2, y - 2, cw + 4, ch + 4, C.CREAM);    // you are here
  }
}

export function drawBigMap() {
  panel(40, 30, 160, 106, C.INK, C.CREAM);
  print('FLOOR ' + (run.floor + 1) + ': ' + world.def.name.toUpperCase(), 48, 36, C.CREAM);
  drawMap(54, 48, 15, 9, 4, true);
  const key = [['BOSS', C.RED], ['TREASURE', C.YELLOW], ['SHOP', C.GREEN], ['SHRINE', C.SKY]];
  let x = 48;
  for (const [name, c] of key) {
    rectfill(x, 126, 4, 4, c);
    x = print(name, x + 6, 126, C.GREY) + 6;
  }
}
`;

export const PAUSE = String.raw`
// ui/pause.js: the pause screen. Everything you hold, what it adds up
// to, and which named synergies are switched on.

import { run, stats, world, T, C } from '../state.js';
import { ITEM } from '../items.js';
import { activeSynergies } from '../synergies.js';

let sel = 0;          // which item the cursor is on

function held() {
  return run.active ? [run.active].concat(run.items) : run.items;
}

export function openPause() { sel = 0; }

export function updatePause() {
  if (btnp('start')) { world.paused = false; return; }
  const n = held().length;
  if (!n) return;
  if (btnp('right')) sel = (sel + 1) % n;
  if (btnp('left')) sel = (sel + n - 1) % n;
  if (btnp('down')) sel = min(n - 1, sel + 11);
  if (btnp('up')) sel = max(0, sel - 11);
}

// The spark tricks that are switched on, as words: "PIERCE 2  BURN  HOMING".
function tricks() {
  const out = [];
  const add = (key, label, count) => { if (stats[key] > 0) out.push(label + (count && stats[key] > 1 ? ' ' + stats[key] : '')); };
  add('pierce', 'PIERCE', true); add('bounce', 'BOUNCE', true); add('split', 'SPLIT', true); add('chain', 'ARC', true);
  add('homing', 'HOMING'); add('burn', 'BURN'); add('chill', 'CHILL'); add('boomerang', 'RETURN'); add('trail', 'DRIP');
  add('orbit', 'MOTES', true); add('back', 'REAR SHOT');
  return out.length ? out.join(', ') : 'NONE YET';
}

export function drawPause() {
  panel(6, 6, 228, 148, C.INK, C.CREAM);
  print('Paused', 14, 11, C.YELLOW, { font: 'big' });
  const where = 'FLOOR ' + (run.floor + 1) + '  SEED ' + run.seed;
  print(where, 226 - textw(where), 13, C.GREY);

  // left: the numbers
  const rows = [
    ['DAMAGE', stats.dmg.toFixed(1)],
    ['SPARKS A SECOND', (60 / stats.rate * stats.shots).toFixed(1)],
    ['SPARK SPEED', stats.speed.toFixed(1)],
    ['RANGE', round(stats.range * stats.speed)],
    ['WALK SPEED', stats.move.toFixed(2)],
    ['CRIT CHANCE', round(stats.crit * 100) + '%'],
  ];
  rows.forEach(([name, value], i) => {
    print(name, 14, 27 + i * 8, C.GREY);
    print(value, 98 - textw('' + value), 27 + i * 8, C.CREAM);
  });

  // right: the items, with a cursor
  const list = held();
  print('ITEMS ' + list.length, 108, 27, C.GREY);
  list.forEach((id, i) => {
    const x = 108 + (i % 11) * 11, y = 35 + flr(i / 11) * 11;
    spr(T.ICON + ITEM[id].icon, x, y);
    if (i === sel) rect(x - 2, y - 2, 12, 12, frame() % 20 < 10 ? C.YELLOW : C.ORANGE);
  });
  if (list.length) {
    const it = ITEM[list[min(sel, list.length - 1)]];
    print(it.name, 108, 70, C.YELLOW, { font: 'big' });
    print(wrap(it.text, 118), 108, 81, C.CREAM);
  } else {
    print('NOTHING YET. LOOK FOR THE', 108, 40, C.DARK);
    print('TREASURE ROOM (YELLOW).', 108, 48, C.DARK);
  }

  // bottom: the spark's tricks, then the named synergies that are on
  print(wrap('TRICKS: ' + tricks(), 212), 14, 104, C.ORANGE);
  const on = activeSynergies();
  if (!on.length) print(wrap('SYNERGIES: NONE YET. SOME PAIRS OF ITEMS DO SOMETHING NEW TOGETHER.', 212), 14, 120, C.GREY);
  else {
    const names = wrap('SYNERGIES: ' + on.map((s) => s.name.toUpperCase()).join(', '), 212);
    print(names, 14, 120, C.SKY);
    // with room to spare, explain one of them at a time
    if (names.split('\n').length === 1) {
      const s = on[flr(t() / 3) % on.length];
      print(wrap(s.name.toUpperCase() + ': ' + s.text, 212), 14, 128, C.GREY);
    }
  }
  print('{START} BACK TO THE TOWER     {DPAD} LOOK AT ITEMS', 14, 145, C.DARK);
}
`;

export const SUMMARY = String.raw`
// ui/summary.js: the page of numbers shown when a run ends, either way.

import { run, meta, T, C } from '../state.js';
import FLOORS from '../data/floors.json';
import { ITEM } from '../items.js';
import { activeSynergies } from '../synergies.js';

export function drawSummary(title, colour, line) {
  cls(C.INK);
  for (let i = 0; i < 24; i++) pset((i * 53 + 17) % W, (i * 31 + flr(t() * 6 + i * 9)) % H, i % 3 ? C.DARK : C.GREY);   // dust drifting down
  print(title, 120 - textw(title, { font: 'big', scale: 2 }) / 2, 8, colour, { font: 'big', scale: 2, shadow: C.DARK });
  print(line, 120 - textw(line) / 2, 30, C.CREAM);

  const secs = flr(run.frames / 60);
  const rows = [
    ['REACHED', 'FLOOR ' + (run.floor + 1) + ', ' + FLOORS[run.floor].name.toUpperCase()],
    ['ROOMS CLEARED', run.cleared],
    ['CREATURES POPPED', run.kills],
    ['TIMES HURT', run.hurts],
    ['TIME', flr(secs / 60) + ':' + ('0' + secs % 60).slice(-2)],
    ['SEED', run.seed],
  ];
  rows.forEach(([name, value], i) => {
    print(name, 44, 44 + i * 8, C.GREY);
    print(value, 196 - textw('' + value), 44 + i * 8, C.CREAM);
  });

  const list = run.active ? [run.active].concat(run.items) : run.items;
  print('CARRIED ' + list.length, 44, 96, C.GREY);
  list.forEach((id, i) => spr(T.ICON + ITEM[id].icon, 44 + (i % 17) * 9, 104 + flr(i / 17) * 9));
  const names = activeSynergies().map((s) => s.name.toUpperCase()).join(', ');
  if (names) print(wrap('SYNERGIES: ' + names, 160), 44, 124, C.SKY);

  print('BEST FLOOR ' + meta.best + '   RUNS ' + meta.runs + '   WINS ' + meta.wins, 44, 140, C.DARK);
  if (frame() % 60 < 44) print('{A} NEW RUN    {B} SAME SEED AGAIN    {START} TITLE', 30, 150, C.YELLOW);
}

// Shared by both end screens: which button goes where. Gives back true if one was pressed.
export function summaryButtons(scenes) {
  if (btnp('a')) { scenes.seed = 0; scene(scenes.play); return true; }
  if (btnp('b')) { scenes.seed = run.seed; scene(scenes.play); return true; }
  if (btnp('start')) { scene(scenes.title, 'fade'); return true; }
  return false;
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen.
//
// Drawn entirely with shapes: a night sky, a clock for a moon, and the
// tower's silhouette with a few lit windows. Underneath: your best
// floor, and a row of every item with the ones you have found so far.

import { scenes, meta, T, C } from '../state.js';
import { ALL_ITEMS } from '../items.js';
import { resetFx, snd } from '../fx.js';

const WINDOWS = [[196, 62], [208, 78], [196, 94], [208, 46]];

const titleScene = {
  init() {
    resetpal();           // undo the last floor's colours
    resetFx();
    cursor();
    music('theme');
    scenes.replay = false;
  },

  update() {
    // L or R: play the last seed again instead of a new one
    if (meta.lastSeed && (btnp('l') || btnp('r'))) { scenes.replay = !scenes.replay; snd('blip', 6); }
    if (btnp('b') || btnp('select')) { snd('blip', 6); scene(scenes.howto, 'fade'); }
    if (btnp('a') || btnp('start') || mbtnp('left')) {
      snd('blip', 6);
      scenes.seed = scenes.replay ? meta.lastSeed : 0;
      // the very first time, show how to play on the way in
      scene(meta.runs > 0 ? scenes.play : scenes.howto, 'fade');
    }
  },

  draw() {
    cls(C.INK);
    for (let i = 0; i < 40; i++) pset((i * 67 + 11) % W, (i * 29 + 7) % 100, (i + flr(t() * 2)) % 7 ? C.DARK : C.GREY);   // stars
    // the moon is a clock
    circfill(64, 30, 22, C.DARK);
    circfill(64, 30, 20, C.CREAM);
    for (let i = 0; i < 12; i++) pset(64 + cos(i * PI / 6) * 17, 30 + sin(i * PI / 6) * 17, C.GREY);
    line(64, 30, 64 + cos(t() * 0.5) * 14, 30 + sin(t() * 0.5) * 14, C.INK);
    line(64, 30, 64 + cos(t() * 0.04 - 2) * 9, 30 + sin(t() * 0.04 - 2) * 9, C.INK);
    // the tower, leaning a little into the ground
    rectfill(188, 30, 32, 80, C.DARK);
    rectfill(184, 26, 40, 6, C.DARK);
    for (let i = 0; i < 5; i++) rectfill(184 + i * 9, 21, 5, 5, C.DARK);
    for (const [x, y] of WINDOWS) rectfill(x, y, 4, 6, (flr(t() * 3) + x) % 9 ? C.YELLOW : C.ORANGE);
    rectfill(0, 108, W, 52, C.INK);
    rectfill(0, 107, W, 1, C.DARK);

    const y = 56 + sin(t() * 1.5) * 2;
    print('Hollowlight', 20, y, C.YELLOW, { font: 'big', scale: 2, shadow: C.BROWN });
    print('A LAMPLIGHTER GOES DOWN THE CLOCKTOWER', 20, y + 22, C.TAN, { shadow: C.INK });

    // the found-items row: icons you have held at least once, question marks for the rest
    const found = meta.found.length;
    print('FOUND ' + found + ' OF ' + ALL_ITEMS.length, 8, 111, C.GREY);
    const stat = 'BEST FLOOR ' + meta.best + '   RUNS ' + meta.runs + '   WINS ' + meta.wins;
    print(stat, 232 - textw(stat), 111, C.GREY);
    ALL_ITEMS.forEach((it, i) => {
      spr(meta.found.includes(it.id) ? T.ICON + it.icon : T.UNKNOWN, 43 + (i % 17) * 9, 120 + flr(i / 17) * 9);
    });

    if (frame() % 60 < 44) print('PRESS {A} TO GO DOWN', 120 - textw('PRESS {A} TO GO DOWN') / 2, 141, C.CREAM);
    const seedLine = !meta.lastSeed ? '{B} HOW TO PLAY'
      : scenes.replay ? '{B} HOW TO PLAY    {L}{R} SEED ' + meta.lastSeed + ' AGAIN' : '{B} HOW TO PLAY    {L}{R} A NEW SEED';
    print(seedLine, 120 - textw(seedLine) / 2, 151, C.GREY);
  },
};

scenes.title = titleScene;
`;

export const HOWTO = String.raw`
// scenes/howto.js: how to play, on one screen.
//
// {A} {B} {L} {R} {START} {SELECT} {DPAD} print as the real key or
// gamepad button, whichever the player touched last.

import { scenes, T, C } from '../state.js';
import { snd } from '../fx.js';

const ROWS = [
  ['MOVE', '{DPAD}', 'ARROW KEYS'],
  ['FIRE', 'HOLD {A}', 'HOLD LEFT BUTTON'],
  ['DODGE ROLL', '{B}', 'RIGHT BUTTON'],
  ['USE ITEM', '{L}', ''],
  ['SPARKPOT', '{R}', ''],
  ['ITEMS, STATS', '{START}', ''],
  ['MAP', '{SELECT}', ''],
];

const TIPS = [
  'HOLD {A}: SPARKS FLY AT THE NEAREST CREATURE.',
  'WITH THE MOUSE THEY FLY AT THE POINTER.',
  'NOTHING CAN HURT YOU DURING A ROLL.',
  'ORANGE GLOW: IT IS ABOUT TO ATTACK.',
  'RED SHAPE ON THE FLOOR: STEP OUT OF IT.',
  'CLEAR A ROOM TO OPEN ITS DOORS. ITEMS COMBINE.',
];

const howtoScene = {
  update() {
    if (btnp('a') || btnp('start') || mbtnp('left')) { snd('blip', 6); scene(scenes.play, 'fade'); }
    if (btnp('b')) { snd('blip', 6); scene(scenes.title, 'fade'); }
  },

  draw() {
    cls(C.INK);
    print('How to play', 12, 6, C.YELLOW, { font: 'big' });
    spr(T.HERO, 212, 2, { w: 2, h: 2 });
    print('KEYS OR GAMEPAD', 76, 22, C.SKY);
    print('MOUSE', 152, 22, C.SKY);
    ROWS.forEach(([what, keys, mouse], i) => {
      const y = 31 + i * 9;
      if (i % 2 === 0) rectfill(8, y - 2, 224, 9, C.DARK);
      print(what, 12, y, C.CREAM);
      print(keys, 76, y, C.YELLOW);
      print(mouse, 152, y, C.TAN);
    });
    TIPS.forEach((tip, i) => print(tip, 12, 96 + i * 8, i >= 2 && i <= 4 ? C.PINK : C.GREY));
    if (frame() % 60 < 44) print('{A} START        {B} BACK', 120 - textw('{A} START        {B} BACK') / 2, 149, C.CREAM);
  },
};

scenes.howto = howtoScene;
`;

export const PLAY = String.raw`
// scenes/play.js: the game itself. This file is the conductor: it owns
// no rules, it only calls everyone else in the right order.
//
// Read update() and draw() top to bottom and you have the shape of the
// whole game.

import { scenes, run, world, meta, saveMeta, newRun, C } from '../state.js';
import { seedRun } from '../rng.js';
import { pad, readInput } from '../input.js';
import { fx, resetFx, updateFx, drawFx, drawBanner, applyFade, snd } from '../fx.js';
import { recompute } from '../items.js';
import { checkSynergies } from '../synergies.js';
import { resetHero, updateHero, drawHero, drawHeroTop } from '../player.js';
import { updateShots, drawShots } from '../shots.js';
import { updateDrips, drawDrips, updateMotes, drawMotes } from '../trails.js';
import { updateBombs, drawBombs } from '../bombs.js';
import { updateEnemies } from '../enemies/base.js';
import { drawEnemies, drawEnemyTops } from '../enemies/draw.js';
import { updateEshots, drawEshots, drawHazards } from '../eshots.js';
import { updatePickups, drawPickups } from '../pickups.js';
import { startFloor, updateRoom, updateTransition, drawRoomDecor } from '../rooms.js';
import { drawHud, drawBigMap } from '../hud.js';
import { openPause, updatePause, drawPause } from '../ui/pause.js';

const playScene = {
  // A new run. scenes.seed is set by whoever sent us here: 0 means "pick one".
  init() {
    const seed = scenes.seed || 1 + flr(rnd(999999));
    newRun(seed);
    seedRun(seed);
    meta.runs++;
    meta.lastSeed = seed;
    saveMeta();
    resetFx();
    resetHero();
    recompute();
    checkSynergies();
    world.paused = world.bigMap = false;
    world.trans = null;
    startFloor(0);
  },

  update() {
    readInput();
    if (world.paused) { updatePause(); return; }
    updateFx();

    // the end of a run, either way: let the last burst play out, then change scene
    if (run.dead) {
      if (--run.deadT <= 0) scene(scenes.dead);
      return;
    }
    if (run.won && --run.wonT <= 0) {
      meta.wins++;
      saveMeta();
      scene(scenes.win, 'fade');
      return;
    }

    if (pad.pause) { world.paused = true; openPause(); snd('blip', 6); return; }
    if (pad.map) world.bigMap = !world.bigMap;

    // HIT-STOP: while fx.freeze counts down, nothing in the fight moves. Three frames
    // is a twentieth of a second, and it is the difference between a hit and a HIT.
    if (fx.freeze > 0) { fx.freeze--; return; }
    if (world.trans) { updateTransition(); return; }

    run.frames++;
    updateHero();
    updateShots();
    updateMotes();
    updateDrips();
    updateBombs();
    updateEnemies();
    updateEshots();
    updatePickups();
    updateRoom();

    if (run.hp === 1 && run.maxHp > 1 && run.frames % 50 === 0) snd('beat', 4);   // a heartbeat on the last heart
    if (run.won && run.wonT % 12 === 0) {
      burst(40 + rnd(160), 30 + rnd(100), [C.CREAM, C.YELLOW, C.ORANGE, C.PINK], 14, { speed: 2, life: 30 });
    }
  },

  // Back to front: floor, things on the floor, creatures and hero (sorted by their feet),
  // then everything that glows, then the HUD.
  draw() {
    cls(C.INK);
    layer(0);
    layer(1);
    drawDrips();
    drawHazards();
    drawPickups();
    drawRoomDecor();
    drawEnemies();
    drawHero();
    drawBombs();
    sprites();            // the sorted sprites are drawn now...
    drawEnemyTops();      // ...so these go on top of them
    drawHeroTop();
    drawMotes();
    drawShots();
    drawEshots();
    particles();
    drawFx();
    drawHud();
    drawBanner();
    if (world.bigMap) drawBigMap();
    if (world.paused) drawPause();
    applyFade();
  },
};

scenes.play = playScene;
`;

export const DEAD = String.raw`
// scenes/dead.js: the lamp went out. A summary, and a quick way back in.

import { scenes, C } from '../state.js';
import { resetFx } from '../fx.js';
import { drawSummary, summaryButtons } from '../ui/summary.js';

const deadScene = {
  wait: 0,

  init() {
    resetFx();
    cursor();
    music('still');
    deadScene.wait = 30;          // half a second before buttons count, so a mashed A does not skip the page
  },

  update() {
    if (deadScene.wait > 0) { deadScene.wait--; return; }
    summaryButtons(scenes);
  },

  draw() {
    drawSummary('The lamp went out', C.RED, 'THE TOWER IS STILL DARK. IT WILL WAIT.');
  },
};

scenes.dead = deadScene;
`;

export const WIN = String.raw`
// scenes/win.js: the Hollow Hour is beaten and the clock runs again.

import { scenes, C } from '../state.js';
import { resetFx, snd } from '../fx.js';
import { drawSummary, summaryButtons } from '../ui/summary.js';

const winScene = {
  wait: 0,

  init() {
    resetFx();
    resetpal();
    cursor();
    music('still');
    snd('win', 6);
    winScene.wait = 60;
  },

  update() {
    if (frame() % 20 === 0) burst(20 + rnd(200), 10 + rnd(30), [C.CREAM, C.YELLOW, C.ORANGE], 8, { speed: 1.2, life: 40, gravity: 0.02 });
    if (winScene.wait > 0) { winScene.wait--; return; }
    summaryButtons(scenes);
  },

  draw() {
    drawSummary('The clock strikes!', C.YELLOW, 'EVERY LAMP IN THE TOWER IS LIT. WELL DONE, LAMPLIGHTER.');
  },
};

scenes.win = winScene;
`;
