// =====================================================================
//  skirmish-code-view.js: how "Reedmarch" SHOWS a battle
// ---------------------------------------------------------------------
//  The rules (skirmish-code-rules.js) change the board in an instant.
//  These files are the slow, pretty half: the camera and cursor, the
//  queue that acts the events out a few frames at a time, the drawing,
//  the strips of text and the AI score overlay. Nothing in here decides
//  anything about the battle.
// =====================================================================

export const VIEW = String.raw`
// battle/view.js: the camera, the cursor, and the "views" of the units.
//
// A VIEW is where a unit is DRAWN and how much health its bar SHOWS.
// The unit itself (in B.units) already holds the truth: after an attack
// its hp has dropped before a single frame of animation has played. The
// view lags behind on purpose and is moved by battle/anim.js. When the
// animation queue runs dry, syncViews() snaps every view to the truth,
// so a view can be late but it can never stay wrong.

import { B, spot } from './board.js';
import { T, CELL } from '../state.js';
import { pad } from '../input.js';

export const TOP = 10;            // the board shows between the top strip...
export const BOTTOM = 138;        // ...and the bottom strip
export const cam = { x: 0, y: 0, tx: 0, ty: 0 };
export const cur = { x: 0, y: 0, px: 0, py: 0 };       // the cursor: its square, and its smoothed pixels
export const views = {};

// What to shade on the board. The turn states fill these in; draw.js draws them.
export const shade = { walk: null, strike: null, mend: null, route: null };

export function clearShade() {
  shade.walk = shade.strike = shade.mend = shade.route = null;
}

// Paint the ground onto map layer 0. Each board square is a 2x2 block of
// 8x8 tiles; the map is repainted for every battle, so one map serves all six.
export function paintBoard() {
  usemap(0);
  for (let y = 0; y < maph() / 2; y++) for (let x = 0; x < mapw() / 2; x++) {
    let n = 0;
    if (x < B.w && y < B.h) {
      const land = B.land[y * B.w + x];
      let pic = land.tile;
      if (land.ch === '.' && (x * 7 + y * 13) % 5 === 0) pic = 12 + (x + y) % 2;    // a few flowers, always in the same places
      n = T.LAND + pic * 2;
    }
    mset(x * 2, y * 2, n);
    mset(x * 2 + 1, y * 2, n ? n + 1 : 0);
    mset(x * 2, y * 2 + 1, n ? n + 32 : 0);
    mset(x * 2 + 1, y * 2 + 1, n ? n + 33 : 0);
  }
}

export function viewOf(u) {
  if (!views[u.id]) views[u.id] = { x: u.x * CELL, y: u.y * CELL, hp: u.hp, flip: u.side === 'foe', flash: 0, ox: 0, oy: 0, blink: false, gone: u.dead, done: u.done };
  return views[u.id];
}

// Snap every view to the truth.
export function syncViews() {
  for (const id in views) if (!B.units.some((u) => u.id === id)) delete views[id];
  for (const u of B.units) {
    const v = viewOf(u);
    Object.assign(v, { x: u.x * CELL, y: u.y * CELL, hp: u.hp, ox: 0, oy: 0, blink: false, gone: u.dead, done: u.done && u.side === B.side });
  }
}

// The square under the mouse pointer, or -1.
export function hoverCell() {
  if (pad.my < TOP || pad.my >= BOTTOM) return -1;
  const x = flr((pad.mx + round(cam.x)) / CELL), y = flr((pad.my + round(cam.y)) / CELL);
  return x >= 0 && y >= 0 && x < B.w && y < B.h ? y * B.w + x : -1;
}

// Move the cursor: the D-pad steps it, the mouse drags it along.
// Gives back true if it changed square.
export function moveCursor() {
  const ox = cur.x, oy = cur.y;
  if (pad.mouse) {
    const i = hoverCell();
    if (i >= 0) { cur.x = i % B.w; cur.y = flr(i / B.w); }
  } else {
    cur.x = clamp(cur.x + pad.dx, 0, B.w - 1);
    cur.y = clamp(cur.y + pad.dy, 0, B.h - 1);
  }
  return cur.x !== ox || cur.y !== oy;
}

export function jumpCursor(x, y) {
  cur.x = x;
  cur.y = y;
  if (pad.mouse) lookAt(x, y);       // the mouse will not follow, so bring the square into view
}

// Ask the camera to bring a square comfortably on screen.
export function lookAt(x, y) {
  const px = x * CELL, py = y * CELL;
  cam.tx = clamp(cam.tx, px - (240 - 3 * CELL), px - 2 * CELL);
  cam.ty = clamp(cam.ty, py - (BOTTOM - 3 * CELL), py - TOP - 2 * CELL);
}

export function updateCamera() {
  if (pad.mouse) {
    // EDGE SCROLLING: the pointer near an edge pushes the view that way
    const m = mouse();
    if (m.inside) {
      if (pad.mx < 8) cam.tx -= 3;
      if (pad.mx > 231) cam.tx += 3;
      if (pad.my < TOP + 6) cam.ty -= 3;
      if (pad.my > BOTTOM - 6 && pad.my < BOTTOM + 4) cam.ty += 3;
    }
  } else {
    // keep the cursor at least one square from every edge of the window
    const px = cur.x * CELL, py = cur.y * CELL;
    cam.tx = clamp(cam.tx, px - (240 - 2 * CELL), px - CELL);
    cam.ty = clamp(cam.ty, py - (BOTTOM - 2 * CELL), py - TOP - CELL);
  }
  // never show past the edge of the board (a small board is centred instead)
  const maxX = B.w * CELL - 240, maxY = B.h * CELL - BOTTOM;
  cam.tx = maxX < 0 ? maxX / 2 : clamp(cam.tx, 0, maxX);
  cam.ty = maxY < -TOP ? (maxY - TOP) / 2 : clamp(cam.ty, -TOP, maxY);
  // glide part of the way each frame (see "lerp" in the Game design pages)
  cam.x = abs(cam.tx - cam.x) < 0.5 ? cam.tx : lerp(cam.x, cam.tx, 0.25);
  cam.y = abs(cam.ty - cam.y) < 0.5 ? cam.ty : lerp(cam.y, cam.ty, 0.25);
  cur.px = lerp(cur.px, cur.x * CELL, 0.5);
  cur.py = lerp(cur.py, cur.y * CELL, 0.5);
  for (const id in views) if (views[id].flash > 0) views[id].flash--;
}

export function snapCamera() {
  updateCamera();
  cam.x = cam.tx;
  cam.y = cam.ty;
  cur.px = cur.x * CELL;
  cur.py = cur.y * CELL;
}

// Is this unit's PICTURE on a square your side can see?
export function shown(u) {
  if (!B.fog || u.side === 'you') return true;
  const v = viewOf(u);
  const x = clamp(round(v.x / CELL), 0, B.w - 1), y = clamp(round(v.y / CELL), 0, B.h - 1);
  return B.vis[y * B.w + x];
}
`;

export const ANIM = String.raw`
// battle/anim.js: the animation queue.
//
// The rules hand over EVENTS: small notes saying what just happened.
//
//   { k: 'walk', id, cells }      { k: 'hit', from, to, dmg, crit, hp }
//   { k: 'miss', from, to }       { k: 'die', id }      { k: 'heal', id, amount, hp }
//   { k: 'xp', id, from, gain, ups }    { k: 'phase', side, turn }
//   { k: 'spawn', id }   { k: 'word', id, text }   { k: 'face', id, to }
//
// play(events) puts them in a QUEUE. Each frame the event at the front
// gets one tick; when its tick says "done", the next one starts. So a
// whole exchange of blows is just a list, played in order, and the code
// that decided the blows never had to wait for a single frame.
//
// KIND below has one entry per kind of event: start(e) runs once, and
// tick(e) runs every frame (e.t counts them) and gives back true when done.

import { B, byId } from './board.js';
import { CELL, C, opts } from '../state.js';
import { pad } from '../input.js';
import { snd, floatText, banner, bannerBusy } from '../fx.js';
import { viewOf, lookAt, shown } from './view.js';

const queue = [];
let now = null;

// the little experience bar and level-up card (battle/hud.js draws them)
export const xpBox = { on: false, id: '', bar: 0, card: null };

const STEP = 5;          // frames to walk one square
const REACH = 6;         // frames for a lunge to reach its target

function lunge(e, t) {
  // lean toward the target and back: out for REACH frames, home again by 2 x REACH
  const a = byId(e.from), b = byId(e.to), v = viewOf(a);
  const k = t <= REACH ? t / REACH : max(0, 2 - t / REACH);
  v.ox = sgn0(b.x - a.x) * 5 * k;
  v.oy = sgn0(b.y - a.y) * 5 * k;
}

function sgn0(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
function mid(u) { const v = viewOf(u); return [v.x + 8, v.y + 6]; }

const KIND = {
  walk: {
    start(e) { const u = byId(e.id); if (shown(u)) lookAt(e.cells[0] % B.w, flr(e.cells[0] / B.w)); },
    tick(e) {
      const u = byId(e.id), v = viewOf(u), n = e.cells.length - 1;
      const seg = flr((e.t - 1) / STEP), k = ((e.t - 1) % STEP + 1) / STEP;
      // nothing to show: no steps, or a foe walking unseen through the fog
      if (seg >= n || (B.fog && u.side === 'foe' && !e.cells.some((c) => B.vis[c]))) {
        v.x = u.x * CELL; v.y = u.y * CELL;
        return true;
      }
      const a = e.cells[seg], b = e.cells[seg + 1];
      const ax = a % B.w, ay = flr(a / B.w), bx = b % B.w, by = flr(b / B.w);
      v.x = lerp(ax, bx, k) * CELL;
      v.y = lerp(ay, by, k) * CELL;
      if (bx !== ax) v.flip = bx < ax;
      if (k === 1) { if (shown(u)) { snd('step', 7); lookAt(bx, by); } }
      return false;
    },
  },
  face: {
    tick(e) {
      const a = byId(e.id), b = byId(e.to);
      if (b.x !== a.x) { viewOf(a).flip = b.x < a.x; viewOf(b).flip = a.x < b.x; }
      lookAt(b.x, b.y);
      return true;
    },
  },
  hit: {
    tick(e) {
      lunge(e, e.t);
      if (e.t === REACH) {
        const to = byId(e.to), v = viewOf(to), [x, y] = mid(to);
        tween(v, { hp: e.hp }, 14);
        v.flash = 8;
        floatText(e.crit ? e.dmg + '!' : e.dmg, x, y - 8, e.crit ? C.YELLOW : C.CREAM);
        burst(x, y, e.crit ? [C.YELLOW, C.ORANGE, C.RED] : [C.CREAM, C.ORANGE], e.crit ? 14 : 7, { speed: 1.4, life: 16 });
        shake(e.crit ? 4 : 2, e.crit ? 12 : 6);
        snd(e.crit ? 'crit' : 'hit', 5);
      }
      return e.t >= 24;
    },
  },
  miss: {
    tick(e) {
      lunge(e, e.t);
      if (e.t === REACH) { const [x, y] = mid(byId(e.to)); floatText('MISS', x, y - 8, C.SKY); snd('miss', 5); }
      return e.t >= 20;
    },
  },
  die: {
    start(e) { viewOf(byId(e.id)).blink = true; snd('die', 5); },
    tick(e) {
      if (e.t < 22) return false;
      const u = byId(e.id), v = viewOf(u), [x, y] = mid(u);
      v.gone = true;
      if (shown(u)) burst(x, y, [C.CREAM, C.GREY, C.DARK], 10, { speed: 1, life: 20 });
      return true;
    },
  },
  heal: {
    start(e) {
      if (!e.amount) return;
      const u = byId(e.id), [x, y] = mid(u);
      tween(viewOf(u), { hp: e.hp }, 14);
      floatText('+' + e.amount, x, y - 8, C.GREEN);
      burst(x, y, [C.CREAM, C.GREEN], 8, { speed: 0.8, life: 22, gravity: -0.03 });
      snd('heal', 4);
    },
    tick(e) { return !e.amount || e.t >= 20; },
  },
  word: {
    start(e) { const [x, y] = mid(byId(e.id)); floatText(e.text, x, y - 10, C.YELLOW); snd('word', 4); },
    tick(e) { return e.t >= 22; },
  },
  spawn: {
    start(e) {
      const u = byId(e.id), [x, y] = mid(u);
      lookAt(u.x, u.y);
      if (shown(u)) { floatText('!', x, y - 10, C.RED); burst(x, y, [C.RED, C.ORANGE], 8); snd('spawn', 4); }
    },
    tick(e) { return e.t >= 22; },
  },
  phase: {
    start(e) {
      const you = e.side === 'you';
      banner(you ? 'Your turn' : 'The Tollmen', 'TURN ' + e.turn + ' OF ' + B.limit, you ? C.SKY : C.RED, 54);
      snd(you ? 'yours' : 'theirs', 4);
    },
    tick() { return !bannerBusy(); },
  },
  // Experience: the bar fills (wrapping past 100 on a level-up), then the
  // level-up card waits for A, or about a second and a half.
  xp: {
    start(e) { Object.assign(xpBox, { on: e.gain > 1, id: e.id, bar: e.from, card: null }); e.left = e.gain; },
    tick(e) {
      if (!xpBox.on) return true;
      if (e.left > 0) {
        const n = min(e.left, 2);
        e.left -= n;
        xpBox.bar = (xpBox.bar + n) % 100;
        if (e.t % 4 === 0) snd('tick', 4);
        if (e.left <= 0) e.wait = e.ups.length ? 0 : 22;
        return false;
      }
      if (e.ups.length && !xpBox.card) {
        // several levels at once are shown as one card with the gains added up
        const sum = {};
        for (const up of e.ups) for (const s in up.ups) sum[s] = (sum[s] || 0) + up.ups[s];
        xpBox.card = { lvl: e.ups[e.ups.length - 1].lvl, ups: sum };
        e.wait = 100;
        snd('level', 4);
      }
      e.wait--;
      if (xpBox.card && e.wait < 80 && pad.ok) e.wait = 0;
      if (e.wait > 0) return false;
      xpBox.on = false;
      xpBox.card = null;
      return true;
    },
  },
};

export function play(events) {
  for (const e of events) queue.push(e);
}

export function animBusy() {
  return !!now || queue.length > 0;
}

export function clearAnim() {
  queue.length = 0;
  now = null;
  xpBox.on = false;
  xpBox.card = null;
}

// One frame of animation. Holding A (or switching "Fast" on) runs three
// ticks a frame: the same animation, three times as quick.
export function updateAnim() {
  const ticks = opts.fast || (pad.hold && !xpBox.card) ? 3 : 1;
  for (let n = 0; n < ticks; n++) {
    if (!now) {
      now = queue.shift();
      if (!now) return;
      now.t = 0;
      const kind = KIND[now.k];
      if (kind && kind.start) kind.start(now);
    }
    now.t++;
    const kind = KIND[now.k];
    if (!kind || kind.tick(now)) now = null;
  }
}
`;

export const DRAW = String.raw`
// battle/draw.js: draw the board, back to front.

import { B } from './board.js';
import { klass } from './units.js';
import { T, PAL, C, CELL } from '../state.js';
import { cam, cur, shade, viewOf, shown, TOP, BOTTOM } from './view.js';

// Two frames per class, 16x16 each: classes 0-7 on one row of the sheet, 8-15 on the next.
export function unitTile(cls) {
  const n = cls.tile;
  return T.UNIT + (n % 8) * 4 + flr(n / 8) * 64;
}

const big = { w: 2, h: 2 };

// Only the squares the camera can see are worth looping over.
function eachSeen(fn) {
  const x0 = max(0, flr(cam.x / CELL)), x1 = min(B.w - 1, flr((cam.x + 239) / CELL));
  const y0 = max(0, flr((cam.y + TOP) / CELL)), y1 = min(B.h - 1, flr((cam.y + BOTTOM) / CELL));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y, y * B.w + x);
}

// The coloured squares: blue to walk, red to strike, green to mend.
// The console cannot blend colours, so each is a checkerboard of pixels
// ("dithering") that lets the ground show through.
function drawShade() {
  if (!shade.walk && !shade.strike && !shade.mend) return;
  eachSeen((x, y, i) => {
    const n = shade.walk && shade.walk[i] ? T.MOVE : shade.mend && shade.mend[i] ? T.MEND : shade.strike && shade.strike[i] ? T.STRIKE : 0;
    if (n) spr(n, x * CELL, y * CELL, big);
  });
}

// The route the unit will walk: a thick line through the middle of each
// square, with a dark edge so it reads on grass and on water.
function drawRoute() {
  const r = shade.route;
  if (!r || r.length < 2) return;
  for (const pass of [[5, C.INK], [3, C.CREAM]]) {
    const wide = pass[0], h = (wide - 1) / 2;
    for (let k = 1; k < r.length; k++) {
      const ax = (r[k - 1] % B.w) * CELL + 8, ay = flr(r[k - 1] / B.w) * CELL + 8;
      const bx = (r[k] % B.w) * CELL + 8, by = flr(r[k] / B.w) * CELL + 8;
      rectfill(min(ax, bx) - h, min(ay, by) - h, abs(bx - ax) + wide, abs(by - ay) + wide, pass[1]);
    }
  }
  const end = r[r.length - 1];
  circfill((end % B.w) * CELL + 8, flr(end / B.w) * CELL + 8, 3, C.CREAM);
}

function drawUnits() {
  for (const u of B.units) {
    const v = viewOf(u);
    if (v.gone || !shown(u) || (v.blink && frame() % 4 < 2)) continue;
    const cls = klass(u), x = round(v.x + v.ox), y = round(v.y + v.oy);
    // units that still have a move bob; ones that have acted stand still and go grey
    const bob = !v.done && flr((frame() + u.x * 5) / 24) % 2 === 1;
    const pal = v.flash > 0 ? PAL.WHITE : v.done ? PAL.DONE : u.side === 'you' ? PAL.YOU : PAL.FOE;
    spr(unitTile(cls) + (bob ? 2 : 0), x, y - 2, { w: 2, h: 2, pal, flipX: v.flip });
    // a small health bar under everyone
    const full = max(0, round(12 * v.hp / u.max));
    rectfill(x + 2, y + 14, 12, 2, C.INK);
    if (full) rectfill(x + 2, y + 14, full, 1, v.hp > u.max / 2 ? C.GREEN : v.hp > u.max / 4 ? C.YELLOW : C.RED);
    if (u.boss) spr(T.STAR, x + 9, y - 5);
    if (u.lord) spr(T.CROWN, x + 9, y - 5);
  }
}

function drawFog() {
  if (!B.fog) return;
  eachSeen((x, y, i) => { if (!B.vis[i]) spr(T.FOG, x * CELL, y * CELL, big); });
}

// Everything on the board. The caller has already set the camera.
export function drawBoard(showCursor, extra) {
  layer(0);
  drawShade();
  if (B.target >= 0) spr(T.FLAG, (B.target % B.w) * CELL, flr(B.target / B.w) * CELL - 2 + (frame() % 40 < 20 ? 0 : 1), big);
  drawRoute();
  drawUnits();
  drawFog();
  if (extra) extra();
  if (showCursor) spr(T.CURSOR + (frame() % 32 < 16 ? 0 : 2), round(cur.px), round(cur.py), big);
}

// The water shimmers by swapping two colours of the ground palette, not
// by redrawing anything: one setpal() changes every water tile at once.
export function shimmer() {
  const on = flr(frame() / 24) % 2 === 0;
  setpal(PAL.LAND, 11, on ? 9 : 13, on ? 17 : 21, on ? 25 : 27);
  setpal(PAL.LAND, 12, on ? 13 : 9, on ? 21 : 17, on ? 27 : 25);
}

`;

export const HUD = String.raw`
// battle/hud.js: the words around the board.
//
//   top strip      the goal, a hint for the buttons, the turn counter
//   bottom strip   the unit and the ground under the cursor
//   forecast       the numbers of a fight, shown BEFORE you commit to it
//   xp box         the experience bar and the level-up card

import { B, unitAt, landAt, byId } from './board.js';
import { klass, STATS } from './units.js';
import { forecast } from './combat.js';
import { healPower } from './act.js';
import { T, C, ICONS } from '../state.js';
import { cam, cur, shown, BOTTOM } from './view.js';
import { xpBox } from './anim.js';
import { centre } from '../fx.js';

const GOALS = { rout: 'ROUT THE TOLLMEN', defend: 'HOLD THE MILL', escort: 'ODO TO THE JETTY', seize: 'SEIZE THE GATE', boss: 'BEAT BARON OSK' };
const NAMES = { hp: 'HP', str: 'STR', skl: 'SKL', spd: 'SPD', def: 'DEF', res: 'RES' };

function bar(x, y, w, k, c) {
  rectfill(x, y, w, 3, C.DARK);
  if (k > 0) rectfill(x, y, max(1, round(w * min(1, k))), 3, c);
}

export function drawStrips(hint) {
  // ---- top ----
  rectfill(0, 0, 240, 10, C.INK);
  print(GOALS[B.goal], 3, 2, C.TAN);
  const turnText = 'TURN ' + min(B.turn, B.limit) + '/' + B.limit;
  // the last two turns are shown in red: the clock matters
  print(turnText, 237 - textw(turnText), 2, B.limit - B.turn < 2 ? C.RED : C.TAN);
  if (hint) centre(hint, 126, 2, C.GREY);

  // ---- bottom ----
  rectfill(0, BOTTOM, 240, 22, C.INK);
  const land = landAt(cur.x, cur.y);
  const ground = land.name.toUpperCase() + (B.fog && !B.vis[cur.y * B.w + cur.x] ? ' (FOG)' : '');
  print(ground, 237 - textw(ground), BOTTOM + 3, C.TAN);
  const cover = land.wall || !land.cost.foot ? 'NO WAY' : 'DEF ' + land.def + ' AVO ' + land.avo;
  print(cover, 237 - textw(cover), BOTTOM + 13, C.GREY);
  const u = unitAt(cur.x, cur.y);
  if (!u || !shown(u)) { print('NOBODY HERE', 4, BOTTOM + 3, C.DARK); return; }
  const cls = klass(u), c = u.side === 'you' ? C.SKY : C.PINK;
  spr(T.ICON + ICONS[cls.weapon], 3, BOTTOM + 1);
  print(u.name, 13, BOTTOM + 1, c, { font: 'big' });
  const x = 16 + textw(u.name, { font: 'big' });
  print(cls.name.toUpperCase() + ' LV' + u.lvl, x, BOTTOM + 3, C.GREY);
  print('HP ' + u.hp + '/' + u.max, 3, BOTTOM + 13, C.CREAM);
  bar(42, BOTTOM + 14, 24, u.hp / u.max, u.hp > u.max / 2 ? C.GREEN : C.YELLOW);
  print('STR' + u.str + ' SKL' + u.skl + ' SPD' + u.spd + ' DEF' + u.def + ' RES' + u.res + ' MV' + u.mov, 70, BOTTOM + 13, C.GREY);
}

// One column of the forecast: a name and four numbers.
function column(x, y, u, row, hpAfter) {
  const c = u.side === 'you' ? C.SKY : C.PINK;
  centre(u.name.toUpperCase(), x, y, c);
  // the weapon-triangle arrow sits beside the damage it changes (a long name has no room for it)
  if (row && row.edge) spr(row.edge > 0 ? T.UP : T.DOWN, x + 12, y + 16);
  centre(u.hp + '>' + hpAfter, x, y + 9, C.CREAM);
  centre(row ? row.dmg + (row.n === 2 ? ' X2' : '') : '-', x, y + 18, row && row.strong ? C.YELLOW : C.CREAM);
  centre(row ? row.hit + '%' : '-', x, y + 27, C.CREAM);
  centre(row ? row.crit + '%' : '-', x, y + 36, C.CREAM);
}

// The FORECAST panel. It calls the same forecast() the fight itself and
// the computer use, so the panel can never disagree with what happens.
export function drawForecast(u, target, kind) {
  const left = target.x * 16 - cam.x > 120;      // keep the panel off the target's side
  const x = left ? 4 : 132, y = 22;
  if (kind === 'heal') {
    panel(x, y, 104, 30, C.INK, C.GREEN);
    centre('MEND ' + target.name.toUpperCase(), x + 52, y + 5, C.GREEN);
    const amount = min(healPower(u), target.max - target.hp);
    centre('HP ' + target.hp + ' > ' + (target.hp + amount) + ' OF ' + target.max, x + 52, y + 16, C.CREAM);
    return;
  }
  const f = forecast(u, target, u.x, u.y);
  panel(x, y, 104, 56, C.INK, C.RED);
  ['HP', 'DMG', 'HIT', 'CRIT'].forEach((word, k) => centre(word, x + 52, y + 14 + k * 9, C.DARK));
  // "hp after" shows what one round would leave if every blow landed
  column(x + 24, y + 5, u, f.me, max(0, u.hp - (f.them ? f.them.dmg * f.them.n : 0)));
  column(x + 80, y + 5, target, f.them, max(0, target.hp - f.me.dmg * f.me.n));
}

export function drawXp() {
  if (!xpBox.on) return;
  const u = byId(xpBox.id);
  if (xpBox.card) {
    const x = 70, y = 40;
    panel(x, y, 100, 76, C.INK, C.YELLOW);
    centre(u.name + ' is level ' + xpBox.card.lvl + '!', x + 50, y + 5, C.YELLOW, { font: 'big' });
    STATS.forEach((s, k) => {
      const up = xpBox.card.ups[s], value = s === 'hp' ? u.max : u[s];
      print(NAMES[s], x + 22, y + 20 + k * 9, C.GREY);
      print(String(value), x + 52, y + 20 + k * 9, up ? C.YELLOW : C.CREAM);
      if (up) print('+' + up, x + 66, y + 20 + k * 9, C.GREEN);
    });
    return;
  }
  panel(60, 112, 120, 18, C.INK, C.TAN);
  print(u.name.toUpperCase() + ' XP', 66, 118, C.CREAM);
  bar(66 + textw(u.name.toUpperCase() + ' XP') + 4, 119, 60, xpBox.bar / 100, C.YELLOW);
}
`;

export const DEBUG = String.raw`
// battle/debug.js: see what the computer is thinking.
//
// With "AI scores" switched on (SELECT, or the camp menu), every square
// a computer-played unit could stop on shows the best score it found
// there, and the square it chose is boxed. Point at any enemy during
// your turn to see what it WOULD do if its turn came now.
//
// This overlay is the single most useful tool for tuning data/ai.json:
// you can watch a weight change the numbers on the map.

import { B } from './board.js';
import { C, CELL } from '../state.js';
import { think, planPhase } from './ai.js';

const BANDS = [C.RED, C.ORANGE, C.YELLOW, C.GREEN];

// Ask the AI about one unit without letting it act.
export function probe(u) {
  planPhase(u.side);
  const plan = think(u);
  return { id: u.id, cells: plan.cells, best: plan.best.i };
}

// scores: { cells: { square: score }, best: square }. Camera must be on.
export function drawScores(scores) {
  if (!scores) return;
  // colour by rank between the lowest and highest ordinary score
  // (the 1000-point prize squares would squash everything else flat)
  let lo = Infinity, hi = -Infinity;
  for (const i in scores.cells) {
    const s = scores.cells[i];
    if (s > 500) continue;
    lo = min(lo, s);
    hi = max(hi, s);
  }
  for (const i in scores.cells) {
    const s = scores.cells[i], x = (i % B.w) * CELL, y = flr(i / B.w) * CELL;
    const k = s > 500 || hi === lo ? 1 : (s - lo) / (hi - lo);
    const text = s > 500 ? '!!' : String(round(s));
    print(text, x + 8 - textw(text) / 2, y + 6, BANDS[min(3, flr(k * 4))], { shadow: C.INK });
  }
  rect((scores.best % B.w) * CELL, flr(scores.best / B.w) * CELL, CELL, CELL, C.CREAM);
}
`;
