// =====================================================================
//  terrarium-code-scenes.js: the game code of "Moffhollow", part 9
// ---------------------------------------------------------------------
//  One file per screen: the title (a living world nobody is steering),
//  how to play, the game itself, and the lab, where whole worlds are run
//  with the screen off and boiled down to a table of numbers.
// =====================================================================

export const PLAY = String.raw`
// scenes/play.js: the hollow, with the player's hand in it.
//
// Every frame does the same things in the same order:
//
//   1. read the pointer               input.js
//   2. let the hand act on the world  hand.js -> sim/powers.js
//   3. run the world some ticks       sim/step.js (the FIXED TIME STEP)
//   4. move the camera, play events   view/
//   5. draw                           view/ and ui/
//
// Step 3 is the heart of "speed". The world always moves in ticks of
// the same size; speed only changes HOW MANY ticks run per frame:
//
//   speed 1x   1/3 of a tick a frame (one every third frame)
//   speed 3x   1 tick a frame
//   speed 10x  3 1/3 ticks a frame
//
// The leftover fraction (view.acc) is carried to the next frame, and it
// also says how far between two ticks we are, for smooth drawing.

import { world, view, debug, scenes, meta, saveMeta, SPEEDS, TICKS_PER_FRAME, DAY, C } from '../state.js';
import { newWorld } from '../sim/worldgen.js';
import { tick } from '../sim/step.js';
import { saveWorld, loadWorld } from '../sim/saveload.js';
import { cellX, cellY } from '../sim/terrain.js';
import { paintDirty } from '../view/tiles.js';
import { applyAmbient, resetAmbient } from '../view/ambient.js';
import { updateCamera, centreOn } from '../view/camera.js';
import { drawWorld } from '../view/drawworld.js';
import { playEvents, drawFx, drawWeather, drawBanner } from '../view/fx.js';
import { chooseMusic } from '../music.js';
import { readInput, ptr } from '../input.js';
import { handUpdate, edgeScroll, drawPointer, hand } from '../hand.js';
import { hudPress, drawHud, drawNews, chooseTool } from '../ui/hud.js';
import { inspectorPress, drawInspector } from '../ui/inspector.js';
import { openMenu, menuUpdate, drawMenu } from '../ui/menu.js';

const MAX_TICKS = 6;           // never more than this many ticks in one frame, however far behind

// A fresh world from a seed, or the saved one. Clears everything about the window.
export function begin(seed, fromSave) {
  if (!fromSave || !loadWorld()) newWorld(seed);
  Object.assign(view, { sel: 0, follow: 0, page: 0, tool: 0, speed: 1, acc: 0, alpha: 1, menu: null, ticker: '', tickerT: 0, toastT: 0, demo: false });
  hand.held = hand.first = 0;
  debug.id = 0;
  resetAmbient();
  centreOn(cellX(world.home), cellY(world.home), true);
}

// Step 3: run as many ticks as this frame has earned.
export function runWorld() {
  view.acc += SPEEDS[view.speed] * TICKS_PER_FRAME;
  let n = 0;
  while (view.acc >= 1 && n < MAX_TICKS) { tick(); view.acc -= 1; n++; }
  if (n === MAX_TICKS) view.acc = 0;            // fell behind: drop the debt rather than snowball
  view.alpha = SPEEDS[view.speed] ? view.acc : 1;
}

// Step 5 for the world itself (the title screen uses it too).
export function drawScene() {
  applyAmbient();
  paintDirty();
  cls(C.INK);
  drawWorld();
  drawFx();
  particles();
  camera();
  drawWeather();
}

let savedDay = 0;

const playScene = {
  init() {
    cursor(false);              // the hand is drawn by the game (hand.js)
    if (scenes.start) {
      begin(scenes.start.seed, scenes.start.load);
      scenes.start = null;
      meta.worlds++;
      meta.seed = world.seed;
      saveMeta();
    }
    savedDay = flr(world.tick / DAY);
  },

  update() {
    readInput();
    if (view.menu) { menuUpdate(); return; }            // the world stands still while the menu is open
    if (ptr.menu) { openMenu(); return; }
    if (ptr.speed) { view.speed = (view.speed + 1) % SPEEDS.length; sfx('pick'); }
    if (ptr.step) chooseTool(view.tool + ptr.step);
    if (hand.held || !(hudPress() || inspectorPress())) handUpdate();
    edgeScroll();
    runWorld();
    // keep the world safe: it saves itself once a day
    const day = flr(world.tick / DAY);
    if (day !== savedDay) {
      savedDay = day;
      saveWorld();
      if (world.moffs.length > meta.bestPop) { meta.bestPop = world.moffs.length; saveMeta(); }
    }
    updateCamera();
    playEvents();
    chooseMusic();
  },

  draw() {
    drawScene();
    drawHud();
    drawNews();
    drawInspector();
    drawBanner();
    if (view.menu) { fade(0); drawMenu(); }
    if (view.speed === 0 && !view.menu) print('PAUSED', 120 - textw('PAUSED') / 2, 22, frame() % 60 < 40 ? C.CREAM : C.GREY, { shadow: C.INK });
    drawPointer();
  },
};

scenes.play = playScene;
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen is the game, with nobody's hand in it.
//
// A real world is grown and left to run behind the title, with a
// "director" (view/camera.js) choosing someone interesting to follow.
// That is the best advertisement a toy like this has: before you have
// pressed a thing, the moffs are already living.

import { world, view, scenes, meta, C } from '../state.js';
import { tick } from '../sim/step.js';
import { begin, runWorld, drawScene } from './play.js';
import { updateCamera } from '../view/camera.js';
import { playEvents, drawBanner } from '../view/fx.js';
import { readInput, ptr, over, hint } from '../input.js';
import { drawPointer } from '../hand.js';

const ui = { at: 0, items: [] };

function items() {
  const out = [['NEW WORLD', () => go({ seed: 1 + flr(rnd(9999)) })]];
  if (meta.hasSave) out.unshift(['CARRY ON', () => go({ load: true })]);
  out.push(['HOW TO PLAY', () => { scenes.back = scenes.title; scene(scenes.howto, 'fade'); }]);
  out.push(['THE LAB', () => scene(scenes.lab, 'fade')]);
  return out;
}

function go(start) {
  scenes.start = start;
  // the very first time, the rules come first
  if (meta.worlds === 0) { scenes.back = scenes.play; scene(scenes.howto, 'fade'); }
  else scene(scenes.play, 'fade');
}

const titleScene = {
  init() {
    cursor(false);
    begin(1000 + (meta.worlds % 7), false);
    view.demo = true;
    for (let i = 0; i < 240; i++) tick();     // let the morning get going before anyone looks
    ui.at = 0;
    music('title');
  },

  update() {
    readInput();
    ui.items = items();
    if (btnp('up')) { ui.at = (ui.at + ui.items.length - 1) % ui.items.length; sfx('pick'); }
    if (btnp('down')) { ui.at = (ui.at + 1) % ui.items.length; sfx('pick'); }
    if (ptr.mouse && over(8, 108, 80, ui.items.length * 10)) ui.at = flr((ptr.y - 108) / 10);
    if ((btnp('a') || btnp('start') || (mbtnp('left') && over(8, 108, 80, ui.items.length * 10))) && ui.items[ui.at]) {
      sfx('tool');
      ui.items[ui.at][1]();
    }
    runWorld();
    updateCamera();
    playEvents();
  },

  draw() {
    drawScene();
    drawBanner();
    const y = 14 + round(sin(t() * 1.2) * 2);
    print('Moffhollow', 120 - textw('Moffhollow', { font: 'big', scale: 2 }) / 2, y, C.CREAM, { font: 'big', scale: 2, shadow: C.INK });
    const sub = 'A HOLLOW OF SMALL LIVES. WATCH THEM, NUDGE THEM.';
    rectfill(0, y + 18, W, 9, C.INK);         // a dark band, so the words read over any ground
    print(sub, 120 - textw(sub) / 2, y + 20, C.TAN, { shadow: C.INK });
    ui.items = items();
    panel(4, 102, 88, ui.items.length * 10 + 8, C.DARK, C.TAN);
    ui.items.forEach(([label], i) => {
      if (i === ui.at) rectfill(8, 106 + i * 10, 80, 9, C.TAN);
      print(label, 12, 108 + i * 10, i === ui.at ? C.INK : C.CREAM);
    });
    const h = hint('CLICK TO CHOOSE', '{DPAD} {A} TO CHOOSE');
    print(h, W - 4 - textw(h), H - 8, C.CREAM, { shadow: C.INK });
    if (meta.bestPop) print('MOST AT ONCE ' + meta.bestPop, W - 4 - textw('MOST AT ONCE ' + meta.bestPop), H - 16, C.TAN, { shadow: C.INK });
    if (ptr.mouse && mouse().inside) drawPointer();
  },
};

scenes.title = titleScene;
`;

export const HOWTO = String.raw`
// scenes/howto.js: three short pages, and the controls for YOUR device.

import { scenes, C, T } from '../state.js';
import { readInput, ptr, hint } from '../input.js';

let page = 0;

const PAGES = [
  ['The hollow', [
    'MOFFS LIVE HERE. THEY GET HUNGRY, SLEEPY,', 'COLD, LONELY, BORED AND CURIOUS, AND THEY',
    'DECIDE FOR THEMSELVES WHAT TO DO ABOUT IT.', '', 'THEY MAKE FRIENDS AND RIVALS, PAIR UP, LAY',
    'EGGS, GROW OLD. BEETLES EAT THE CLOVER, AND', 'NIGHT GLIDERS EAT THE BEETLES.', '',
    'THERE IS NO WAY TO LOSE. WATCH, AND HELP', 'IF YOU LIKE.']],
  ['Your hand', null],
  ['Your powers', [
    'THE BAR AT THE BOTTOM HOLDS TWENTY TOOLS:', 'PET, SCOLD, INTRODUCE, GIFT, PLANT, BUILD,',
    'PAINT THE GROUND, CALL RAIN OR SUN...', '', 'EACH COSTS ENERGY, WHICH REFILLS BY ITSELF.',
    '', 'PET A MOFF AND IT DOES MORE OF WHAT IT WAS', 'DOING. SCOLD IT AND IT DOES LESS.', '',
    'THE BOOK (IN THE MENU) NOTICES WHAT HAPPENS.']],
];

// Each line is [what to press, what it does], for the mouse or for buttons.
function controls() {
  return hint([
    ['CLICK A MOFF', 'WATCH IT, SEE INSIDE'], ['CLICK IT AGAIN', 'NEXT PAGE ABOUT IT'],
    ['HOLD ON A MOFF', 'PICK IT UP, CARRY IT'], ['DRAG THE GROUND', 'LOOK AROUND'],
    ['WHEEL OR THE BAR', 'CHOOSE A TOOL'], ['RIGHT CLICK', 'BACK TO THE HAND'],
    ['TOP RIGHT', 'PAUSE, 1X, 3X, 10X'], ['{START}', 'THE MENU']],
  [
    ['{DPAD}', 'MOVE THE HAND'], ['PUSH AN EDGE', 'LOOK AROUND'],
    ['{A}', 'PICK A MOFF, USE A TOOL'], ['HOLD {A} ON A MOFF', 'CARRY IT'],
    ['{L} {R}', 'CHOOSE A TOOL'], ['{B}', 'BACK TO THE HAND'],
    ['{SELECT}', 'PAUSE, 1X, 3X, 10X'], ['{START}', 'THE MENU']]);
}

const howtoScene = {
  init() { page = 0; cursor(false); },
  update() {
    readInput();
    if (ptr.back && page > 0) { page--; sfx('pick'); return; }
    if (ptr.press || btnp('start')) {
      sfx('pick');
      if (page + 1 >= PAGES.length) scene(scenes.back || scenes.title, 'fade');
      else page++;
    }
  },
  draw() {
    cls(C.DARK);
    const [title, lines] = PAGES[page];
    print(title, 16, 12, C.YELLOW, { font: 'big', scale: 2 });
    if (lines) lines.forEach((l, i) => print(l, 16, 38 + i * 9, C.CREAM));
    else controls().forEach(([keys, what], i) => { print(keys, 16, 38 + i * 11, C.YELLOW); print(what, 100, 38 + i * 11, C.CREAM); });
    for (let i = 0; i < 5; i++) spr(160 + (i % 3) * 2 + (flr(t() * 2) % 2) * 2, 150 + i * 16, 14, { w: 2, h: 2, pal: 5 + (i % 4) });
    for (let i = 0; i < PAGES.length; i++) circfill(110 + i * 10, 146, 2, i === page ? C.YELLOW : C.GREY);
    const h = hint('CLICK TO GO ON', '{A} TO GO ON   {B} BACK');
    print(h, W - 12 - textw(h), 144, C.TAN);
  },
};

scenes.howto = howtoScene;
`;

export const LAB = String.raw`
// scenes/lab.js: four whole worlds, a year each, with the screen off.
//
// This is how Moffhollow was TUNED. You cannot tell whether a number is
// right by watching one world for a minute: is the hollow growing,
// steady, or slowly dying? So the lab grows a world, runs it fast with
// nothing drawn, counts things as it goes, and prints one row per world.
// Change a number in data/ or a "tune" block, come back here, compare.
//
// It runs a slice of ticks each frame, so the screen stays alive while
// it works: time-slicing again, this time to keep the console responsive.

import { world, scenes, DAY, YEAR, C } from '../state.js';
import { newWorld } from '../sim/worldgen.js';
import { tick } from '../sim/step.js';
import { events } from '../sim/chronicle.js';
import { readInput, ptr, hint } from '../input.js';

const SEEDS = [1, 2, 3, 4];
const PER_FRAME = 100;          // ticks per frame: more is faster, and slower per frame
const lab = { i: 0, rows: [], cur: null };

function start(i) {
  lab.i = i;
  newWorld(SEEDS[i]);
  lab.cur = { lo: 99, hi: 0, sum: 0, n: 0, snibs: 0, hooms: 0 };
}

const labScene = {
  init() { lab.rows = []; start(0); music(); },
  update() {
    readInput();
    if (ptr.back || (lab.i >= SEEDS.length && ptr.press)) { scene(scenes.title, 'fade'); return; }
    if (lab.i >= SEEDS.length) return;
    const c = lab.cur;
    for (let k = 0; k < PER_FRAME; k++) {
      tick();
      if (world.tick % 150 === 0) {
        const p = world.moffs.length;
        c.lo = min(c.lo, p); c.hi = max(c.hi, p); c.sum += p; c.n++;
        c.snibs += world.snibs.length; c.hooms += world.hooms.length;
      }
    }
    events.length = 0;                     // nobody is watching: the sparkles are thrown away
    if (world.tick >= YEAR * DAY) {
      lab.rows.push([SEEDS[lab.i], c.lo, round(c.sum / c.n), c.hi, world.moffs.length, world.count.born, world.count.died, round(c.snibs / c.n), (c.hooms / c.n).toFixed(1)]);
      if (lab.i + 1 < SEEDS.length) start(lab.i + 1); else lab.i = SEEDS.length;
    }
  },
  draw() {
    cls(C.INK);
    print('The lab', 10, 8, C.YELLOW, { font: 'big', scale: 2 });
    print('FOUR WORLDS, ONE YEAR EACH, SCREEN OFF', 10, 28, C.TAN);
    const head = ['SEED', 'MIN', 'AVG', 'MAX', 'END', 'BORN', 'DIED', 'SNIBS', 'HOOMS'];
    head.forEach((h, i) => print(h, 10 + i * 25, 42, C.GREY));
    lab.rows.forEach((r, j) => r.forEach((v, i) => print('' + v, 10 + i * 25, 52 + j * 9, C.CREAM)));
    if (lab.i < SEEDS.length) {
      const k = world.tick / (YEAR * DAY);
      print('SEED ' + SEEDS[lab.i] + ' DAY ' + flr(world.tick / DAY + 1) + '  ' + world.moffs.length + ' MOFFS', 10, 52 + lab.rows.length * 9, C.TAN);
      rectfill(10, 100, 220, 4, C.DARK);
      rectfill(10, 100, round(220 * (lab.i + k) / SEEDS.length), 4, C.GREEN);
    } else print('DONE. ' + hint('CLICK', 'PRESS {A}') + ' TO GO BACK.', 10, 100, C.CREAM);
    print('THIS IS HOW THE NUMBERS IN DATA/ WERE CHOSEN:', 10, 116, C.GREY);
    print('CHANGE ONE, RUN THE LAB, COMPARE THE ROWS.', 10, 124, C.GREY);
    print('THE TUTORIAL SHOWS A BEFORE AND AFTER.', 10, 132, C.GREY);
    print(hint('RIGHT CLICK', '{B}') + ' TO LEAVE', 10, 148, C.GREY);
  },
};

scenes.lab = labScene;
`;
