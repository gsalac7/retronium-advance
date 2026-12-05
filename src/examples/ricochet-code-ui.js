// =====================================================================
//  ricochet-code-ui.js: the game code of "Winterspark", part 3
// ---------------------------------------------------------------------
//  Game feel, the debug overlay, the HUD and the four scenes (title,
//  how to play, play, over). Each constant is one file of the project,
//  kept as text (no backticks and no dollar-braces inside).
// =====================================================================

export const FX = String.raw`
// fx.js: game feel. Nothing in here changes the rules; delete the file's
// insides and the game plays the same and feels dead.
//
//   combo note    every brick plays a note, one step higher each time
//   shake         small, and scaled by how fast the ember was going
//   hit-stop      the world freezes for a breath on the last brick
//   pops          bits of ice, rings, numbers that float up

import { game, multiplier, C } from './state.js';
import { clock } from './clock.js';

// A pentatonic scale (no two notes of it clash), as MIDI numbers: 60 is middle C.
const NOTES = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
const SHAKE_PER_SPEED = 0.9;   // pixels of shake per pixel-a-tick of ember speed above SHAKE_FROM
const SHAKE_FROM = 1.6;
const HIT_STOP = 24;           // frames the world holds still on the last brick

const floaters = [], rings = [];
let white = 0;                 // 0 to 1: how white the screen flash is

// The pitch rises with the combo. sound() takes a note NUMBER, so "one higher" is just the next in the list.
export function comboNote() {
  const n = NOTES[clamp(game.combo, 1, NOTES.length) - 1];
  sound(4, n, 0.09, 0.5, { inst: 'chime' });
}

export function brickBroken(b, points, speed) {
  comboNote();
  burst(b.x + 8, b.y + 4, b.def.dust, 7, { speed: 1.2, life: 22, gravity: 0.05 });
  if (multiplier() > 1) popup(b.x + 8, b.y, '+' + points, C.YELLOW);
  const amount = (speed - SHAKE_FROM) * SHAKE_PER_SPEED;     // a slow ember shakes nothing at all
  if (amount >= 0.5) shake(amount, 6);
}

// stone, or a lock: a dull tap and two chips
export function clink(b) {
  sfx('stone', 6);
  burst(b.x + 8, b.y + 4, b.def.dust, 2, { speed: 0.8, life: 12 });
}

export function blastFx(b) {
  sfx('boom', 5);
  shake(3, 10);
  burst(b.x + 8, b.y + 4, [C.EMBER[0], C.EMBER[1], C.EMBER[2], C.EMBER[3]], 14, { speed: 2, life: 26 });
  rings.push({ x: b.x + 8, y: b.y + 4, r: 3 });
}

export function bigBoom(x, y) {
  sfx('boom', 5);
  shake(3, 8);
  burst(x, y, [C.WHITE, 36, 37, 38], 18, { speed: 2.2, life: 30 });
  rings.push({ x, y, r: 4 });
}

// The moment the bed is cleared: stop everything, flash, then let it go.
export function lastBrick(b) {
  clock.freeze = HIT_STOP;
  white = 1;
  shake(5, HIT_STOP);
  burst(b.x + 8, b.y + 4, [C.WHITE, C.EMBER[1], C.EMBER[2], C.EMBER[3]], 40, { speed: 2.6, life: 45, gravity: 0.03 });
  sfx('clear', 7);
}

export function popup(x, y, text, c) {
  if (floaters.length > 10) floaters.shift();
  floaters.push({ x, y, text: String(text), c, t: 0 });
}

export function clearFx() {
  floaters.length = 0;
  rings.length = 0;
  white = 0;
}

export function tickFx() {
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 0.35;
    if (++f.t > 50) floaters.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i].r += 1.6;
    if (rings[i].r > 22) rings.splice(i, 1);
  }
}

export function drawFx() {
  for (const r of rings) circ(r.x, r.y, r.r, r.r < 12 ? C.EMBER[1] : C.EMBER[3]);
  for (const f of floaters) {
    const w = textw(f.text);
    print(f.text, clamp(f.x - w / 2, 18, 222 - w), f.y, f.c, { shadow: C.INK });
  }
  // the flash fades by itself, even while the world is frozen (this runs every frame, not every tick)
  fade(white > 0.03 ? white * 0.7 : 0, 31, 31, 31);
  white *= 0.82;
}
`;

export const DEBUG = String.raw`
// debug.js: see the physics.
//
// Press SELECT while playing (or open the physics lab) and the game
// draws what it is thinking:
//
//   yellow arrow   an ember's velocity (8 ticks' worth, so you can see it)
//   dotted line    where it will go: the swept test, followed for 3 bounces
//   green line     the NORMAL of a surface it just hit; pink if that was a corner
//   purple box     the grid cells the last ember searched for bricks
//
// It costs nothing when it is off: mark() returns at once.

import { GRID, C } from './state.js';
import { balls } from './balls.js';
import { bricks } from './bricks.js';
import { castPath, seen } from './collide.js';

export const debug = { on: false };
const marks = [], path = [];

// Remember a touch: where, and which way the surface faced.
export function mark(x, y, nx, ny, corner) {
  if (!debug.on) return;
  if (marks.length > 30) marks.shift();
  marks.push({ x, y, nx, ny, corner, t: 80 });
}

export function dotted(x0, y0, x1, y1, c) {
  const n = max(1, flr(dist(x0, y0, x1, y1) / 4));
  for (let i = 0; i <= n; i++) pset(lerp(x0, x1, i / n), lerp(y0, y1, i / n), c);
}

export function arrow(x0, y0, x1, y1, c) {
  line(x0, y0, x1, y1, c);
  const a = atan2(y1 - y0, x1 - x0);
  line(x1, y1, x1 - cos(a - 0.5) * 4, y1 - sin(a - 0.5) * 4, c);
  line(x1, y1, x1 - cos(a + 0.5) * 4, y1 - sin(a + 0.5) * 4, c);
}

export function drawDebug() {
  // seen.* is from the last tick's real search. Draw it BEFORE castPath, which searches too.
  rect(GRID.X + seen.c0 * GRID.CW, GRID.Y + seen.r0 * GRID.CH, (seen.c1 - seen.c0 + 1) * GRID.CW, (seen.r1 - seen.r0 + 1) * GRID.CH, C.PURPLE);
  const tested = seen.tested;
  for (const b of balls) {
    if (b.stuck !== null) continue;
    castPath(b.x, b.y, b.vx, b.vy, 3, path);
    for (let i = 0; i + 3 < path.length; i += 2) dotted(path[i], path[i + 1], path[i + 2], path[i + 3], C.GREY);
    arrow(b.x, b.y, b.x + b.vx * 8, b.y + b.vy * 8, C.YELLOW);
  }
  for (let i = marks.length - 1; i >= 0; i--) {
    const m = marks[i];
    line(m.x, m.y, m.x + m.nx * 10, m.y + m.ny * 10, m.corner ? C.PINK : C.GREEN);
    pset(m.x, m.y, C.CREAM);
    if (--m.t <= 0) marks.splice(i, 1);
  }
  let alive = 0;
  for (const b of bricks.list) if (b.alive) alive++;
  print('THIS TICK: LOOKED AT ' + tested + ' OF ' + alive + ' BRICKS', 20, 136, C.PURPLE, { shadow: C.INK });
}
`;

export const HUD = String.raw`
// hud.js: the strip along the top, and the capsule timers in the left hedge.

import { game, multiplier, C, T } from './state.js';
import { levels } from './levels.js';
import { powerupDefs, timers } from './powerups.js';
import { boss } from './boss.js';

// print text centred on the screen (or on "mid")
export function centre(text, y, c, opts, mid) {
  print(text, (mid || 120) - textw(text, opts) / 2, y, c, opts);
}

export function drawHud() {
  camera();
  rectfill(0, 0, W, 10, C.INK);
  print(String(game.score).padStart(6, '0'), 18, 3, C.CREAM);
  if (multiplier() > 1) print('X' + multiplier(), 46, 3, C.YELLOW);
  const level = levels[game.level];
  centre('BED ' + (game.level + 1) + '  ' + level.name, 3, C.SKY);
  for (let i = 0; i < game.lives; i++) spr(T.EMBER, 214 - i * 8, 1);

  // capsules still running: the picture, with a bar that runs down
  let y = 22;
  for (const d of powerupDefs) {
    if (!(timers[d.id] > 0)) continue;
    spr(d.tile, 0, y, { w: 2 });
    rectfill(1, y + 9, 14, 1, C.INK);
    rectfill(1, y + 9, ceil(14 * timers[d.id] / (d.secs * 60)), 1, d.colour);
    y += 14;
  }

  if (boss.alive) {
    rectfill(70, 12, 100, 3, C.INK);
    rectfill(70, 12, 100 * max(0, boss.hp) / boss.max, 3, C.RED);
  }
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen and its menu.
//
// The menu works three ways at once: up and down with A, or point and
// click. The "continue" line can start on any bed you have reached:
// left and right (or the mouse wheel) choose which.

import { scenes, game, meta, C, T, PAL, FIELD, START_LIVES } from '../state.js';
import { pad, word } from '../input.js';
import { reflect } from '../physics.js';
import { levels } from '../levels.js';
import { centre } from '../hud.js';

let sel = 0, bed = 0, items = [];
const TOP = 74, STEP = 13;
// a loose ember that wanders the screen behind the menu: position, velocity, reflect()
const ember = { x: 60, y: 60, vx: 1.1, vy: 0.8 };

function build() {
  items = [{ text: 'NEW GAME', go: () => start(0) }];
  if (meta.reached > 0) items.push({ text: 'CONTINUE: BED ' + (bed + 1) + '  ' + levels[bed].name, go: () => start(bed), choose: true });
  items.push({ text: 'PHYSICS LAB', go: () => scene(scenes.lab, 'fade') });
  items.push({ text: 'HOW TO PLAY', go: () => scene(scenes.howto, 'fade') });
}

function start(level) {
  game.level = level;
  game.score = 0;
  game.lives = START_LIVES;
  scene(scenes.play, 'fade');
}

const title = {
  init() {
    cursor();
    music('first frost');
    copypal(PAL.ZONE, PAL.GARDEN);
    fade(0);
    bed = clamp(meta.reached, 0, levels.length - 1);
    sel = meta.reached > 0 ? 1 : 0;
    build();
  },

  update() {
    ember.x += ember.vx;
    ember.y += ember.vy;
    if (ember.x < FIELD.L + 3 && ember.vx < 0) reflect(ember, 1, 0);
    if (ember.x > FIELD.R - 3 && ember.vx > 0) reflect(ember, -1, 0);
    if (ember.y < 3 && ember.vy < 0) reflect(ember, 0, 1);
    if (ember.y > H - 3 && ember.vy > 0) reflect(ember, 0, -1);
    if (frame() % 3 === 0) burst(ember.x, ember.y, [C.EMBER[2], C.EMBER[3], C.EMBER[4]], 1, { speed: 0.2, life: 18 });

    const before = sel;
    if (pad.down) sel = (sel + 1) % items.length;
    if (pad.up) sel = (sel + items.length - 1) % items.length;
    if (pad.mouse) {
      const over = flr((pad.my - TOP + 3) / STEP);
      if (over >= 0 && over < items.length) sel = over;
    }
    if (sel !== before) sfx('move', 7);
    if (items[sel].choose) {
      const turn = (pad.right ? 1 : 0) - (pad.left ? 1 : 0) + sgn(mwheel()) * (mwheel() !== 0 ? 1 : 0);
      const next = clamp(bed + turn, 0, meta.reached);
      if (next !== bed) { bed = next; sfx('move', 7); build(); }
    }
    if (pad.go) { sfx('pick', 7); items[sel].go(); }
  },

  draw() {
    cls(C.NIGHT);
    layer(0);
    particles();
    spr(T.EMBER, ember.x - 4, ember.y - 4);
    centre('WINTERSPARK', 22, C.INK, { font: 'big', scale: 2 }, 121);
    centre('WINTERSPARK', 21, C.EMBER[1], { font: 'big', scale: 2 });
    centre('KEEP ONE EMBER ALIVE. THAW THE GARDEN.', 46, C.FROST);
    items.forEach((it, i) => {
      const on = i === sel, y = TOP + i * STEP;
      const text = it.choose && on ? '< ' + it.text + ' >' : it.text;
      centre(text, y, on ? C.YELLOW : C.GREY, { font: 'big', shadow: C.INK });
      if (on) spr(anim('ember'), 110 - textw(text, { font: 'big' }) / 2 - 2, y - 1);
    });
    centre('BEST ' + String(meta.best).padStart(6, '0') + (meta.wins > 0 ? '   GARDEN THAWED X' + meta.wins : ''), 132, C.SKY);
    const hint = items[sel].choose
      ? word('CLICK: PLAY    WHEEL: CHOOSE THE BED', '{A}: PLAY    LEFT, RIGHT: CHOOSE THE BED')
      : word('POINT AND CLICK', 'UP, DOWN: CHOOSE    {A}: PICK');
    centre(hint, 148, C.CREAM);
  },
};

scenes.title = title;
`;

export const HOWTO = String.raw`
// scenes/howto.js: how to play, in two pages.
//
// The second page is not typed out: it walks data/bricks.json and
// data/powerups.json and draws each entry with its "hint". Add a brick
// to the data and it appears here by itself.

import { scenes, C, PAL } from '../state.js';
import { pad, word } from '../input.js';
import { centre } from '../hud.js';
import kinds from '../data/bricks.json';
import { powerupDefs } from '../powerups.js';

let page = 0;

function rules() {
  centre('HOW TO PLAY', 8, C.EMBER[1], { font: 'big' });
  const lines = [
    'BOUNCE THE EMBER OFF THE PAN INTO THE ICE.',
    'CLEAR A BED TO MOVE ON. LOSE EVERY EMBER AND',
    'THE GARDEN STAYS FROZEN.',
    '',
    'THE MIDDLE OF THE PAN SENDS THE EMBER UP.',
    'THE ENDS SEND IT OUT SIDEWAYS.',
    'A MOVING PAN ADDS SPIN.',
    '',
    'EVERY BRICK BROKEN BEFORE THE EMBER TOUCHES',
    'THE PAN AGAIN ADDS TO THE COMBO: X2, X3 ... X8.',
  ];
  lines.forEach((l, i) => print(l, 22, 26 + i * 8, i >= 8 ? C.YELLOW : C.CREAM));
  const keys = pad.mouse
    ? ['MOVE THE MOUSE      MOVE THE PAN', 'LEFT BUTTON         LAUNCH, FIRE, LET GO', 'RIGHT BUTTON        PAUSE']
    : ['LEFT, RIGHT         MOVE THE PAN', '{A}                   LAUNCH, FIRE, LET GO', '{START}  PAUSE      {SELECT}  SEE THE PHYSICS'];
  keys.forEach((l, i) => print(l, 22, 114 + i * 8, C.SKY));
}

function legend() {
  centre('BRICKS', 8, C.EMBER[1], { font: 'big' }, 68);
  centre('CAPSULES', 8, C.EMBER[1], { font: 'big' }, 176);
  kinds.forEach((k, i) => {
    const y = 24 + i * 11;
    spr(k.tiles[k.tiles.length - 1], 20, y, { w: 2 });
    print(k.hint, 40, y + 2, C.CREAM);
  });
  powerupDefs.forEach((d, i) => {
    const y = 24 + i * 11;
    spr(d.tile, 124, y, { w: 2 });
    print(d.hint, 144, y + 2, C.CREAM);
  });
  print('CATCH THEM AS THEY FALL.', 124, 106, C.GREY);
}

const howto = {
  init() { page = 0; cursor(); copypal(PAL.ZONE, PAL.GARDEN); },
  update() {
    if (pad.back || pad.pause) { scene(scenes.title, 'fade'); return; }
    if (pad.go || pad.right || pad.left) {
      sfx('move', 7);
      if (page === 0) page = 1;
      else if (pad.left) page = 0;
      else scene(scenes.title, 'fade');
    }
  },
  draw() {
    cls(C.NIGHT);
    layer(0);
    rectfill(16, 0, 208, 160, C.NIGHT);
    if (page === 0) rules();
    else legend();
    centre(word('CLICK: ', '{A}: ') + (page === 0 ? 'THE BRICKS AND CAPSULES' : 'BACK TO THE TITLE'), 148, C.YELLOW);
  },
};

scenes.howto = howto;
`;

export const PLAY = String.raw`
// scenes/play.js: the conductor. It owns the RULES of a game (lives,
// clearing a bed, winning) and nothing else: the bed itself is world.js.
//
// A bed is always in one of four states:
//
//   serve   the ember sits on the pan; a press launches it
//   play    the ember is flying
//   lost    the last ember fell; a short pause, then serve again or game over
//   clear   every brick that had to go is gone (or the boss is)

import { scenes, game, meta, saveMeta, C } from '../state.js';
import { pad, word } from '../input.js';
import { advance } from '../clock.js';
import { levels, levelSpeed } from '../levels.js';
import { startLevel, tick, drawWorld } from '../world.js';
import { bricks } from '../bricks.js';
import { balls, serveBall, launchAll } from '../balls.js';
import { updatePaddle, resetPaddle } from '../paddle.js';
import { clearPowerups } from '../powerups.js';
import { boss } from '../boss.js';
import { debug } from '../debug.js';
import { drawHud, centre } from '../hud.js';

let paused = false, tries = 0, bonus = 0;

function setState(s) {
  game.state = s;
  game.t = 0;
}

function beginBed() {
  const level = levels[game.level];
  if (game.level > meta.reached) { meta.reached = game.level; saveMeta(); }
  startLevel(level, levelSpeed(game.level), tries);
  game.combo = 0;
  game.bestCombo = 0;
  setState('serve');
  music(level.boss ? 'rime' : 'thaw');
}

function cleared() {
  return levels[game.level].boss ? boss.beaten : bricks.left === 0;
}

function loseEmber() {
  game.lives--;
  game.combo = 0;
  sfx('lost', 5);
  shake(4, 14);
  clearPowerups();          // capsules do not outlive the ember that earned them
  setState('lost');
}

function finish(won) {
  game.won = won;
  game.newBest = game.score > meta.best && game.score > 0;
  if (won) meta.wins++;
  saveMeta();
  music();
  scene(scenes.over, 'fade');
}

const play = {
  init() {
    paused = false;
    tries = 0;
    game.lab = false;
    debug.on = false;
    cursor(false);          // the pan shows where the mouse is
    beginBed();
  },

  update() {
    if (pad.pause) { paused = !paused; sfx('move', 7); }
    else if (paused && pad.go) paused = false;
    if (paused) {
      if (pad.back) { saveMeta(); music(); scene(scenes.title, 'fade'); }
      return;               // nothing below runs: that is all a pause is
    }
    if (pad.select) debug.on = !debug.on;
    game.t++;
    updatePaddle();         // every frame, whatever the clock is doing
    advance(tick);          // zero, one or two ticks of the world

    const s = game.state;
    if (s === 'serve') {
      if (pad.go && game.t > 12) { launchAll(); setState('play'); }
    } else if (s === 'play') {
      if (pad.go) launchAll();                 // sap: let go of a held ember
      if (cleared()) {
        bonus = 100 + game.bestCombo * 10;
        game.score += bonus;
        if (levels[game.level].boss) sfx('clear', 7);
        setState('clear');
      } else if (balls.length === 0) loseEmber();
    } else if (s === 'lost') {
      if (game.t > 50) {
        if (game.lives <= 0) { finish(false); return; }
        resetPaddle();
        serveBall(levelSpeed(game.level));
        setState('serve');
      }
    } else if (s === 'clear') {
      if (game.t > 170 || (game.t > 60 && pad.go)) {
        if (game.level + 1 >= levels.length) { finish(true); return; }
        game.level++;
        tries = 0;
        beginBed();
      }
    }
  },

  draw() {
    drawWorld();
    drawHud();
    const s = game.state, level = levels[game.level];
    if (paused) {
      panel(40, 52, 160, 50, C.INK, C.CREAM);
      centre('PAUSED', 60, C.EMBER[1], { font: 'big' });
      centre(word('CLICK: CARRY ON', '{A} OR {START}: CARRY ON'), 76, C.CREAM);
      centre('{B}: GIVE UP, BACK TO THE TITLE', 86, C.GREY);
      centre('{SELECT} WHILE PLAYING: SEE THE PHYSICS', 93, C.GREY);
    } else if (s === 'serve') {
      panel(20, 98, 200, 40, C.INK, C.SKY);
      centre(level.zoneName + '   BED ' + (game.level + 1) + ' OF ' + levels.length, 103, C.SKY);
      wrap(level.tip, 188).split('\n').forEach((l, i) => centre(l, 112 + i * 7, C.CREAM));
      if (game.t % 40 < 28) centre(word('CLICK TO LAUNCH', '{A} TO LAUNCH'), 129, C.YELLOW);
    } else if (s === 'lost') {
      centre(game.lives > 0 ? 'THE EMBER WENT OUT' : 'THE LAST EMBER WENT OUT', 110, C.RED, { font: 'big', shadow: C.INK });
    } else if (s === 'clear' && game.t > 26) {
      panel(50, 96, 140, 40, C.INK, C.YELLOW);
      centre(level.boss ? level.name + ' IS BEATEN' : 'BED THAWED!', 102, C.EMBER[1], { font: 'big' });
      centre('BEST COMBO ' + game.bestCombo + '     BONUS +' + bonus, 116, C.CREAM);
      if (game.t > 60 && game.t % 40 < 28) centre(word('CLICK', '{A}') + ': NEXT BED', 126, C.YELLOW);
    }
  },
};

scenes.play = play;
`;

export const OVER = String.raw`
// scenes/over.js: the end of a game, lost or won. The same screen with different words.

import { scenes, game, meta, C, PAL, START_LIVES } from '../state.js';
import { pad, word } from '../input.js';
import { levels } from '../levels.js';
import { centre } from '../hud.js';

let t = 0;

const over = {
  init() {
    t = 0;
    cursor();
    fade(0);
    music(game.won ? 'spring' : 'gone out');
    copypal(PAL.ZONE + (game.won ? 3 : 0), PAL.GARDEN);
  },

  update() {
    t++;
    if (game.won && t % 12 === 0) burst(30 + rnd(180), 20 + rnd(60), [C.EMBER[0], C.EMBER[1], C.EMBER[2], C.EMBER[3]], 12, { speed: 1.4, life: 40, gravity: 0.02 });
    if (t < 40) return;
    if (pad.back || pad.pause || (game.won && pad.go)) { sfx('pick', 7); scene(scenes.title, 'fade'); return; }
    if (pad.go) {                     // lost: have another go at the same bed, from nothing
      sfx('pick', 7);
      game.score = 0;
      game.lives = START_LIVES;
      scene(scenes.play, 'fade');
    }
  },

  draw() {
    cls(C.NIGHT);
    layer(0);
    particles();
    if (game.won) {
      centre('THE GARDEN IS AWAKE', 30, C.EMBER[1], { font: 'big', scale: 2 });
      centre('ALL ' + levels.length + ' BEDS THAWED. THANK YOU FOR KEEPING THE EMBER.', 58, C.CREAM);
    } else {
      centre('THE EMBER IS OUT', 30, C.SKY, { font: 'big', scale: 2 });
      centre('YOU REACHED BED ' + (game.level + 1) + ': ' + levels[game.level].name, 58, C.CREAM);
    }
    centre('SCORE ' + String(game.score).padStart(6, '0'), 78, C.YELLOW, { font: 'big' });
    centre(game.newBest ? 'A NEW BEST!' : 'BEST ' + String(meta.best).padStart(6, '0'), 92, game.newBest ? C.EMBER[1] : C.GREY, { font: 'big' });
    if (t >= 40 && t % 40 < 28) {
      if (game.won) centre(word('CLICK', '{A}') + ': BACK TO THE TITLE', 124, C.CREAM);
      else {
        centre(word('CLICK', '{A}') + ': TRY BED ' + (game.level + 1) + ' AGAIN', 120, C.CREAM);
        centre(word('RIGHT CLICK', '{B}') + ': BACK TO THE TITLE', 130, C.GREY);
      }
    }
  },
};

scenes.over = over;
`;
