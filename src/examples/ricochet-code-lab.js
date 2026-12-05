// =====================================================================
//  ricochet-code-lab.js: the game code of "Winterspark", part 4
// ---------------------------------------------------------------------
//  The physics lab: a scene with four pages, each a small experiment
//  built on the very same physics.js the game uses. Each constant is
//  one file of the project, kept as text (no backticks and no
//  dollar-braces inside).
// =====================================================================

export const LAB = String.raw`
// lab/lab.js: the physics lab. Four pages, one idea each:
//
//   live.js      the real game with its thinking drawn on top
//   reflect.js   v' = v - 2(v.n)n, arrow by arrow
//   closest.js   a circle against a box: the nearest point, sides and corners
//   tunnel.js    a fast ember and a thin brick, three ways
//
// A page is an object with name, hint(), init(), update() and draw().
// This file only switches between them and draws the strip at the top.

import { scenes, game, C } from '../state.js';
import { pad, word } from '../input.js';
import { resetClock } from '../clock.js';
import { debug } from '../debug.js';
import { centre } from '../hud.js';
import { live } from './live.js';
import { mirror } from './reflect.js';
import { nearest } from './closest.js';
import { tunnel } from './tunnel.js';

const pages = [live, mirror, nearest, tunnel];
let at = 0;

function show(n) {
  at = (n + pages.length) % pages.length;
  debug.on = false;
  resetClock();
  fade(0);
  pages[at].init();
}

const lab = {
  init() {
    cursor(false);
    music('first frost');
    game.lab = true;
    show(0);
  },

  update() {
    if (pad.back || pad.pause) {
      game.lab = false;
      debug.on = false;
      resetClock();
      scene(scenes.title, 'fade');
      return;
    }
    let turn = (pad.r ? 1 : 0) - (pad.l ? 1 : 0);
    if (pad.click && pad.my < 11) { turn = pad.mx > 120 ? 1 : -1; pad.go = false; }   // clicking the strip turns the page
    if (turn !== 0) { sfx('move', 7); show(at + turn); }
    pages[at].update();
  },

  draw() {
    pages[at].draw();
    camera();
    rectfill(0, 0, W, 10, C.INK);
    centre('< ' + word('', '{L}  ') + (at + 1) + '/' + pages.length + ' ' + pages[at].name + word('', '  {R}') + ' >', 3, C.YELLOW, null, 136);
    print(word('R-CLICK: BACK', '{B}: BACK'), 3, 3, C.GREY);
    rectfill(0, 150, W, 10, C.INK);
    centre(pages[at].hint(), 153, C.CREAM);
    // the lab hides the arrow, so draw a small cross where the mouse is
    if (pad.mouse) { line(pad.mx - 2, pad.my, pad.mx + 2, pad.my, C.CREAM); line(pad.mx, pad.my - 2, pad.mx, pad.my + 2, C.CREAM); }
  },
};

scenes.lab = lab;
`;

export const LAB_LIVE = String.raw`
// lab/live.js: the real game, slowed down, with the debug overlay on.
//
// Nothing here is a copy: it calls the same startLevel(), tick() and
// drawWorld() as scenes/play.js, on a small bed of stone and vines
// (vines grow back, so there is always something to hit). The only
// extra is a dial on the clock: the SAME ticks, fewer of them a second.

import { C } from '../state.js';
import { pad, word } from '../input.js';
import { clock, advance } from '../clock.js';
import { labLevel } from '../levels.js';
import { startLevel, tick, drawWorld } from '../world.js';
import { balls, serveBall, launchAll } from '../balls.js';
import { updatePaddle } from '../paddle.js';
import { debug } from '../debug.js';

const GEARS = [0.05, 0.125, 0.25, 0.5, 1];   // ticks per frame
const SPEED = 2.4;
let gear = 2;

export const live = {
  name: 'SEE IT THINK',
  hint: () => word('CLICK: LAUNCH    WHEEL: TIME', '{A}: LAUNCH    UP, DOWN: TIME') + '  X' + GEARS[gear],

  init() {
    startLevel(labLevel, SPEED, 0);
    debug.on = true;
    gear = 2;
  },

  update() {
    const turn = (pad.up ? 1 : 0) - (pad.down ? 1 : 0) - (mwheel() > 0 ? 1 : 0) + (mwheel() < 0 ? 1 : 0);
    gear = clamp(gear + turn, 0, GEARS.length - 1);
    clock.gear = GEARS[gear];
    updatePaddle();
    if (pad.go) launchAll();
    advance(tick);
    if (balls.length === 0) serveBall(SPEED);   // no lives in the lab: a lost ember just comes back
  },

  draw() {
    drawWorld();
    print('YELLOW: VELOCITY', 20, 104, C.YELLOW, { shadow: C.INK });
    print('DOTS: THE SWEPT PATH', 20, 112, C.GREY, { shadow: C.INK });
    print('GREEN: NORMAL   PINK: A CORNER', 20, 120, C.GREEN, { shadow: C.INK });
    print('PURPLE: GRID CELLS SEARCHED', 20, 128, C.PURPLE, { shadow: C.INK });
  },
};
`;

export const LAB_REFLECT = String.raw`
// lab/reflect.js: the reflection formula, drawn.
//
//   v' = v - 2(v.n)n
//
// v is the velocity coming in, n the surface's normal (length 1,
// pointing out of the surface). v.n is the dot product: how much of v
// points along n. It is negative when v goes INTO the surface.
//
//   v - (v.n)n      takes that part away: the ember would slide along the surface
//   v - 2(v.n)n     takes it away twice: it leaves as fast as it arrived

import { C } from '../state.js';
import { pad, word } from '../input.js';
import { reflect } from '../physics.js';
import { arrow, dotted } from '../debug.js';

const P = { x: 132, y: 100 };  // where the ember meets the surface
const LEN = 44;                // how long the arrows are drawn
let tilt = 0;                  // the surface's slope, in radians
let from = -2.2;               // the direction the ember comes FROM (keyboard)
const v = { vx: 0, vy: 0 };

const two = (n) => (n < 0 ? '' : ' ') + n.toFixed(2);

export const mirror = {
  name: 'REFLECTION',
  hint: () => word('MOVE: AIM    WHEEL: TILT THE SURFACE', 'UP, DOWN: AIM    LEFT, RIGHT: TILT THE SURFACE'),
  init() { tilt = 0.2; from = -2.2; },

  update() {
    tilt = clamp(tilt + ((btn('right') ? 1 : 0) - (btn('left') ? 1 : 0)) * 0.02 + sgn(mwheel()) * (mwheel() !== 0 ? 0.08 : 0), -1, 1);
    if (pad.mouse) from = atan2(pad.my - P.y, pad.mx - P.x);
    else from += ((btn('down') ? 1 : 0) - (btn('up') ? 1 : 0)) * 0.03;
  },

  draw() {
    cls(C.NIGHT);
    const nx = sin(tilt), ny = -cos(tilt);            // the normal: straight up when tilt is 0
    const sx = cos(tilt), sy = sin(tilt);             // along the surface
    // the surface, with the ground shaded under it
    for (let i = -80; i <= 80; i += 6) line(P.x + sx * i, P.y + sy * i, P.x + sx * i - nx * 5 - sx * 4, P.y + sy * i - ny * 5 - sy * 4, C.DARK);
    line(P.x - sx * 84, P.y - sy * 84, P.x + sx * 84, P.y + sy * 84, C.SKY);

    v.vx = -cos(from);                                // coming from "from" means travelling the other way
    v.vy = -sin(from);
    const into = v.vx * nx + v.vy * ny;               // v.n
    const ix = v.vx, iy = v.vy;
    print('V  = (' + two(ix) + ',' + two(iy) + ')', 6, 14, C.YELLOW);
    print('N  = (' + two(nx) + ',' + two(ny) + ')', 6, 22, C.CREAM);
    print('V.N = ' + two(into), 6, 30, C.PINK);
    if (into >= 0) {
      print('V POINTS AWAY FROM THE SURFACE:', 6, 42, C.RED);
      print('NOTHING TO BOUNCE. AIM FROM ABOVE.', 6, 50, C.RED);
      arrow(P.x - ix * LEN, P.y - iy * LEN, P.x, P.y, C.GREY);
      return;
    }
    reflect(v, nx, ny);
    print('-2(V.N)N = (' + two(-2 * into * nx) + ',' + two(-2 * into * ny) + ')', 6, 38, C.PINK);
    print("V' = V - 2(V.N)N = (" + two(v.vx) + ',' + two(v.vy) + ')', 6, 46, C.GREEN);

    arrow(P.x, P.y, P.x + nx * 26, P.y + ny * 26, C.CREAM);                               // n
    arrow(P.x - ix * LEN, P.y - iy * LEN, P.x, P.y, C.YELLOW);                            // v, arriving
    dotted(P.x, P.y, P.x + ix * LEN, P.y + iy * LEN, C.GREY);                             // where v would have gone
    arrow(P.x + ix * LEN, P.y + iy * LEN, P.x + v.vx * LEN, P.y + v.vy * LEN, C.PINK);    // add -2(v.n)n ...
    arrow(P.x, P.y, P.x + v.vx * LEN, P.y + v.vy * LEN, C.GREEN);                         // ... and that is v'
    print('N', P.x + nx * 32 - 2, P.y + ny * 32 - 2, C.CREAM);
    print('V', P.x - ix * (LEN + 6) - 2, P.y - iy * (LEN + 6) - 2, C.YELLOW);
    print("V'", P.x + v.vx * (LEN + 7) - 3, P.y + v.vy * (LEN + 7) - 2, C.GREEN);
    circfill(P.x, P.y, 2, C.CREAM);
  },
};
`;

export const LAB_CLOSEST = String.raw`
// lab/closest.js: a circle against a box.
//
// Move the circle about. The pink dot is the point of the box NEAREST
// the circle's middle, found by clamping x and y separately. If that
// point is closer than the radius, they touch; the line from the point
// to the middle is the normal, and it tells sides from corners for free.

import { C } from '../state.js';
import { pad, word } from '../input.js';
import { circleBox } from '../physics.js';
import { arrow, dotted } from '../debug.js';

const box = { x: 96, y: 78, w: 64, h: 34 };
const ball = { x: 176, y: 62, r: 12 };
const out = {};

export const nearest = {
  name: 'CIRCLE AND BOX',
  hint: () => word('MOVE THE MOUSE', 'ARROWS: MOVE THE CIRCLE') + '   DOTS: THE BOX GROWN BY THE RADIUS',
  init() { ball.x = 176; ball.y = 62; },

  update() {
    if (pad.mouse) { ball.x = pad.mx; ball.y = clamp(pad.my, 50, 140); }
    else {
      ball.x = clamp(ball.x + ((btn('right') ? 1 : 0) - (btn('left') ? 1 : 0)) * 1.2, 20, 220);
      ball.y = clamp(ball.y + ((btn('down') ? 1 : 0) - (btn('up') ? 1 : 0)) * 1.2, 50, 140);
    }
  },

  draw() {
    cls(C.NIGHT);
    const px = clamp(ball.x, box.x, box.x + box.w), py = clamp(ball.y, box.y, box.y + box.h);
    const d = dist(px, py, ball.x, ball.y);
    const touching = circleBox(ball.x, ball.y, ball.r, box, out);

    // the box grown by the radius: where the MIDDLE of a touching circle can be
    const r = ball.r, x1 = box.x + box.w, y1 = box.y + box.h;
    dotted(box.x, box.y - r, x1, box.y - r, C.DARK);
    dotted(box.x, y1 + r, x1, y1 + r, C.DARK);
    dotted(box.x - r, box.y, box.x - r, y1, C.DARK);
    dotted(x1 + r, box.y, x1 + r, y1, C.DARK);
    for (const [cx, cy, qx, qy] of [[box.x, box.y, -1, -1], [x1, box.y, 0, -1], [box.x, y1, -1, 0], [x1, y1, 0, 0]]) {
      clip(cx + qx * (r + 1), cy + qy * (r + 1), r + 1, r + 1);     // one quarter of each corner circle
      circ(cx, cy, r, C.DARK);
    }
    clip();

    rectfill(box.x, box.y, box.w, box.h, touching ? C.BLUE : C.DARK);
    rect(box.x, box.y, box.w, box.h, C.SKY);
    circ(ball.x, ball.y, ball.r, touching ? C.YELLOW : C.CREAM);
    line(px, py, ball.x, ball.y, C.GREY);
    circfill(px, py, 2, C.PINK);
    pset(ball.x, ball.y, C.CREAM);

    print('NEAREST X = CLAMP(' + flr(ball.x) + ', ' + box.x + ', ' + (box.x + box.w) + ') = ' + flr(px), 6, 14, C.PINK);
    print('NEAREST Y = CLAMP(' + flr(ball.y) + ', ' + box.y + ', ' + (box.y + box.h) + ') = ' + flr(py), 6, 22, C.PINK);
    print('DISTANCE ' + d.toFixed(1) + (touching ? ' < ' : ' >= ') + 'RADIUS ' + ball.r + (touching ? ': TOUCHING' : ': APART'), 6, 30, touching ? C.YELLOW : C.CREAM);
    if (!touching) return;
    arrow(px, py, px + out.nx * 22, py + out.ny * 22, C.GREEN);
    const side = out.ny < 0 ? 'TOP' : out.ny > 0 ? 'BOTTOM' : out.nx < 0 ? 'LEFT' : 'RIGHT';
    const what = out.inside ? 'THE MIDDLE IS INSIDE: LEAVE BY THE NEAREST SIDE, THE ' + side
      : out.corner ? 'BOTH WERE CLAMPED: IT IS A CORNER. THE NORMAL IS DIAGONAL'
      : 'ONE WAS CLAMPED: IT IS THE ' + side + ' SIDE';
    print(what, 6, 38, C.GREEN);
    print('PUSH OUT ' + out.depth.toFixed(1) + ' ALONG THE GREEN ARROW', 6, 46, C.GREEN);
  },
};
`;

export const LAB_TUNNEL = String.raw`
// lab/tunnel.js: tunnelling, and two ways to stop it.
//
// Three embers fly at the same thin brick at the same speed.
//
//   ONE BIG STEP   moves the whole way, then asks "am I touching?"
//                  Fast enough, it is before the brick one tick and
//                  past it the next, and never notices.
//   SMALL STEPS    cuts the move into pieces shorter than the brick
//                  and asks after each. Safe, but many questions.
//   SWEPT          asks one question about the whole path: "where on
//                  this line do I first touch?" This is what the game uses.
//
// The lab runs one tick every few frames so the jumps can be seen.

import { C } from '../state.js';
import { pad, word } from '../input.js';
import { circleBox, sweepBox } from '../physics.js';
import { dotted } from '../debug.js';

const R = 3;               // the ember's radius
const THIN = 3;            // the brick's thickness
const STEP = 2;            // small steps are never longer than this
const EVERY = 5;           // frames per tick, so you can watch
const LANES = [
  { name: 'ONE BIG STEP', y: 40 },
  { name: 'SMALL STEPS', y: 80 },
  { name: 'SWEPT TEST', y: 120 },
];
let speed = 11, runs = 0, rest = 0;
const out = {};

function restart() {
  runs++;
  for (const l of LANES) {
    l.x = 22 + (runs * 3.7) % 9;       // a slightly different start each time: tunnelling depends on luck
    l.dots = [];
    l.done = '';
    l.asked = 0;
    l.box = { x: 150, y: l.y - 13, w: THIN, h: 26 };
  }
}

function step(l, kind) {
  if (l.done) return;
  if (kind === 0) {                    // one big step
    l.x += speed;
    l.asked++;
    l.dots.push(l.x);
    if (circleBox(l.x, l.y, R, l.box, out)) l.done = 'stopped';
  } else if (kind === 1) {             // small steps
    const n = ceil(speed / STEP);
    for (let i = 0; i < n && !l.done; i++) {
      l.x += speed / n;
      l.asked++;
      l.dots.push(l.x);
      if (circleBox(l.x, l.y, R, l.box, out)) l.done = 'stopped';
    }
  } else {                             // swept: one question for the whole move
    l.asked++;
    if (sweepBox(l.x, l.y, speed, 0, R, l.box, out)) { l.x += speed * out.t; l.done = 'stopped'; }
    else l.x += speed;
    l.dots.push(l.x);
  }
  if (!l.done && l.x > 226) l.done = 'through';
  if (l.done) { l.total = (l.total || 0) + 1; if (l.done === 'through') l.missed = (l.missed || 0) + 1; }
}

export const tunnel = {
  name: 'TUNNELLING',
  hint: () => word('WHEEL', 'UP, DOWN') + ': SPEED ' + speed + ' PIXELS A TICK   (THE BRICK IS ' + THIN + ' THICK)',
  init() { speed = 11; runs = 0; rest = 0; for (const l of LANES) { l.total = 0; l.missed = 0; } restart(); },

  update() {
    const turn = (pad.up ? 1 : 0) - (pad.down ? 1 : 0) - (mwheel() > 0 ? 1 : 0) + (mwheel() < 0 ? 1 : 0);
    if (turn !== 0) { speed = clamp(speed + turn, 1, 30); for (const l of LANES) { l.total = 0; l.missed = 0; } restart(); }
    if (frame() % EVERY !== 0) return;
    if (LANES.every((l) => l.done)) { if (++rest > 5) { rest = 0; restart(); } return; }
    LANES.forEach(step);
  },

  draw() {
    cls(C.NIGHT);
    LANES.forEach((l, i) => {
      rectfill(16, l.y - 14, 212, 28, i % 2 ? 17 : 18);
      rectfill(l.box.x, l.box.y, l.box.w, l.box.h, C.SKY);
      if (i === 2 && l.dots.length) dotted(22, l.y, l.dots[l.dots.length - 1], l.y, C.GREY);
      for (const x of l.dots) circ(x, l.y, R, C.DARK);                 // every place a question was asked
      circfill(l.x, l.y, R, l.done === 'through' ? C.RED : C.EMBER[1]);
      print(l.name, 20, l.y - 12, C.CREAM);
      print('ASKED ' + l.asked, 20, l.y + 8, C.GREY);
      const say = l.done === 'through' ? 'WENT THROUGH' : l.done === 'stopped' ? 'STOPPED' : '';
      print(say, 158, l.y - 12, l.done === 'through' ? C.RED : C.GREEN);
      print('MISSED ' + (l.missed || 0) + ' OF ' + (l.total || 0), 158, l.y + 8, l.missed ? C.RED : C.GREY);
    });
  },
};
`;
