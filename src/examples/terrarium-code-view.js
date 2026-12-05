// =====================================================================
//  terrarium-code-view.js: the game code of "Moffhollow", part 6
// ---------------------------------------------------------------------
//  The window onto the world: painting the ground into the tile map,
//  the colours of the hour and the season, the camera, drawing every
//  creature and thing, and turning the simulation's events into sounds
//  and sparkles. Nothing here changes the world.
// =====================================================================

export const TILES = String.raw`
// view/tiles.js: paints the ground into the tile map.
//
// The simulation knows the ground as a grid of 16-pixel cells. The
// console draws maps of 8-pixel tiles. So each cell is painted as FOUR
// tiles (its quarters), and each quarter looks at its three neighbours
// on its own corner to decide which picture to use:
//
//   layer 0   the ground itself; a water quarter next to land gets a
//             bank (edge, outer corner or inner corner)
//   layer 1   a ragged FRINGE where higher ground overlaps lower
//   layer 2   clover, in three thicknesses
//
// One edge picture serves all four quarters by flipping it. This is
// the "quarter-tile autotile": 4 pictures instead of 47.
//
// Only cells in the "dirty" set are repainted (see sim/terrain.js).

import { world, CW, CH, T, TERR } from '../state.js';
import { mix } from '../rng.js';
import { dirty } from '../sim/terrain.js';
import { cloverLook } from '../sim/plants.js';

const BASE = [T.WATER, T.SAND, T.GRASS, T.MOSS, T.ROCK];
const VARIANTS = [2, 2, 3, 2, 2];
const RANK = [0, 1, 3, 4, 2];           // which ground lies on top: sand < rock < grass < moss
const FRINGE = [0, 0, T.FRINGE, T.FRINGE + 4, T.FRINGE + 8];

function at(x, y, fallback) {
  return x < 0 || y < 0 || x >= CW || y >= CH ? fallback : world.terr[x + y * CW];
}

function paintCell(c) {
  const cx = c % CW, cy = flr(c / CW), k = world.terr[c];
  const look = cloverLook(world.clo[c]);
  for (let q = 0; q < 4; q++) {
    const qx = q & 1, qy = q >> 1, tx = cx * 2 + qx, ty = cy * 2 + qy;
    const flip = { flipX: qx === 1, flipY: qy === 1 };
    // the three neighbours on this quarter's corner: sideways, up-or-down, diagonal
    const h = at(cx + (qx ? 1 : -1), cy, k), v = at(cx, cy + (qy ? 1 : -1), k), d = at(cx + (qx ? 1 : -1), cy + (qy ? 1 : -1), k);
    const pickv = mix(tx, ty) % VARIANTS[k];
    if (k === TERR.WATER) {
      const lh = h !== TERR.WATER, lv = v !== TERR.WATER;
      const tile = lh && lv ? T.EDGE_O : lv ? T.EDGE_T : lh ? T.EDGE_L : d !== TERR.WATER ? T.EDGE_I : T.WATER + pickv;
      mset(tx, ty, tile, 0, tile >= T.EDGE_T ? flip : undefined);
      mset(tx, ty, 0, 1);
    } else {
      mset(tx, ty, BASE[k] + pickv, 0);
      // is a higher kind of ground next to this quarter? then it spills over the edge
      const up = (n) => (n !== TERR.WATER && RANK[n] > RANK[k] ? RANK[n] : 0);
      const rh = up(h), rv = up(v), rd = up(d);
      let tile = 0;
      if (rh && rv) tile = FRINGE[rh >= rv ? h : v] + 2;
      else if (rv) tile = FRINGE[v];
      else if (rh) tile = FRINGE[h] + 1;
      else if (rd) tile = FRINGE[d] + 3;
      mset(tx, ty, tile, 1, flip);
    }
    mset(tx, ty, look ? T.CLOVER + look - 1 : 0, 2, { flipX: (mix(tx, ty) & 4) > 0 });
  }
}

export function paintDirty() {
  if (!dirty.size) return;
  for (const c of dirty) paintCell(c);
  dirty.clear();
}
`;

export const AMBIENT = String.raw`
// view/ambient.js: the colour of the hour.
//
// Night does not redraw anything. The console's screen stores colour
// NUMBERS, so changing what a number means with setpal() recolours
// everything drawn with it at once. Each world palette is kept as it
// was drawn ("base"), and every time the light changes a step the
// palettes are rebuilt from it:
//
//   colour = base * season tint, blended toward moonlight blue by (1 - light)
//
// The interface (palette 0), lights (10) and thought bubbles (11) are
// left alone, so they glow against the dark.

import { world, PAL } from '../state.js';
import { now } from '../sim/clock.js';

const TINTED = [1, 3, 4, 5, 6, 7, 8, 9, 12];
const SEASONED = [1, 3];                 // only land and plants change with the season
const GREEN = { 1: [1, 2, 3, 11, 12, 13], 3: [2, 3, 4] };      // slots that go white under snow
let base = null, last = -1;

function remember() {
  base = {};
  for (const p of TINTED) { base[p] = []; for (let s = 0; s < 16; s++) base[p].push(getpal(p, s)); }
}

export function resetAmbient() { last = -1; }

export function applyAmbient() {
  if (!base) remember();
  const dull = world.wx.k === 'clear' ? 1 : 0.88;
  const steps = round(now.light * 20);
  const key = steps + now.season * 100 + (dull < 1 ? 1000 : 0);
  if (key !== last) {
    last = key;
    const dark = 1 - steps / 20, tint = now.S.tint, frost = now.season === 3;
    for (const p of TINTED) {
      const seasoned = SEASONED.includes(p);
      for (let s = 1; s < 16; s++) {
        let [r, g, b] = base[p][s];
        if (seasoned) { r *= tint[0]; g *= tint[1]; b *= tint[2]; }
        if (frost && GREEN[p] && GREEN[p].includes(s)) { r = lerp(r, 28, 0.6); g = lerp(g, 29, 0.6); b = lerp(b, 31, 0.6); }
        // moonlight: everything dimmer, reds most of all
        r = lerp(r * dull, r * 0.3, dark); g = lerp(g * dull, g * 0.38, dark); b = lerp(b * dull, b * 0.72 + 2, dark);
        setpal(p, s, round(r), round(g), round(b));
      }
    }
  }
  // water glints: one colour swapped back and forth, on its own slow clock
  if (frame() % 40 === 0) {
    const [r, g, b] = getpal(PAL.LAND, 9), [r2, g2, b2] = getpal(PAL.LAND, 8);
    setpal(PAL.LAND, 9, frame() % 80 === 0 ? min(31, r2 + 6) : r2 + 2, frame() % 80 === 0 ? min(31, g2 + 6) : g2 + 2, frame() % 80 === 0 ? min(31, b2 + 4) : b2 + 1);
  }
}
`;

export const CAMERA = String.raw`
// view/camera.js: where the window is looking.
//
// The camera glides (a lerp toward its target each frame) and is kept
// inside the world. It can follow one moff. On the title screen a
// small "director" picks somebody new to follow every few seconds,
// preferring moffs that are up to something.

import { world, view, WPX, HPX } from '../state.js';
import { moff } from '../sim/moffs.js';

const GLIDE = 0.08;
let target = { x: 0, y: 0 }, directorT = 0;

export function centreOn(x, y, now) {
  target.x = x - W / 2; target.y = y - H / 2;
  if (now) { view.camX = target.x; view.camY = target.y; }
  clampCam();
}
export function pan(dx, dy) {
  view.follow = 0;
  target.x = view.camX + dx; target.y = view.camY + dy;
  view.camX = target.x; view.camY = target.y;
  clampCam();
}
function clampCam() {
  target.x = clamp(target.x, 0, WPX - W); target.y = clamp(target.y, 0, HPX - H);
  view.camX = clamp(view.camX, 0, WPX - W); view.camY = clamp(view.camY, 0, HPX - H);
}

export function updateCamera() {
  if (view.demo) direct();
  const m = view.follow ? moff(view.follow) : null;
  if (view.follow && !m) view.follow = 0;
  if (m) {
    const b = m.in ? null : m;
    target.x = (b ? lerp(m.px, m.x, view.alpha) : m.x) - W / 2 + (view.sel && !view.demo ? 40 : 0);    // leave room for the inspector
    target.y = m.y - H / 2;
  }
  clampCam();
  view.camX = lerp(view.camX, target.x, GLIDE);
  view.camY = lerp(view.camY, target.y, GLIDE);
}

// The title screen's camera operator.
function direct() {
  if (--directorT > 0 && view.follow && moff(view.follow) && !moff(view.follow).in) return;
  directorT = 480;
  let best = null, bestScore = -1;
  for (const m of world.moffs) {
    if (m.in) continue;
    const score = rnd(1) + (m.act && m.act.w ? 1 : 0) + (m.pose === 'walk' ? 0.3 : 0);
    if (score > bestScore) { best = m; bestScore = score; }
  }
  view.follow = best ? best.id : 0;
}
`;

export const DRAWWORLD = String.raw`
// view/drawworld.js: draws the land, the things and the creatures.
//
// Two ideas keep this cheap however big the population gets:
//
//   CULLING            only what is inside the window is drawn. The
//                      world is ten screens big, so nine tenths of it
//                      costs nothing.
//   LEVEL OF DETAIL    off-screen creatures get no sprite, no bubble,
//                      no particles and no sound. They still LIVE at
//                      full detail: the simulation never knows where
//                      the camera is, which is what keeps a world the
//                      same whoever is watching (see the tutorial).
//
// Positions are INTERPOLATED: a creature is drawn part of the way from
// where it was last tick (px, py) to where it is now, by view.alpha. At
// speed 1 the world ticks 20 times a second but moves on screen at 60.

import { world, view, T, PAL, POSE, STAGE, C, CELL } from '../state.js';
import { now } from '../sim/clock.js';
import { kinds } from '../sim/objects.js';
import { drawEmote } from './emotes.js';

const SIZE = [0.6, 0.8, 1, 1];            // how big a moff is drawn at each stage of life
export const shown = { moffs: 0, things: 0 };

function onScreen(x, y, margin) {
  return x > view.camX - margin && x < view.camX + W + margin && y > view.camY - margin && y < view.camY + H + margin + 16;
}

function drawThing(o) {
  const kind = kinds[o.k];
  let tile = kind.tile, pal;
  const x = o.x - 8;
  let y = o.y - 12;
  if (o.k === 'bush') tile = now.season === 3 ? T.BUSH : o.f > 0 ? T.BUSH_FRUIT : T.BUSH_LEAF;
  else if (o.k === 'hum') { tile += (flr(frame() / 14) & 1) * 2; y += round(sin(frame() / 9) * 1.5); }
  else if (o.k === 'shroom' && now.night) pal = PAL.GLOW;
  else if (o.k === 'star') pal = PAL.GLOW;
  else if (o.k === 'egg') y += (frame() + o.id * 9) % 90 < 6 ? -1 : 0;        // a little wobble now and then
  spr(tile, x, y, { w: 2, h: 2, pal, z: o.y });
  if (o.k === 'burrow' && o.n > 0 && frame() % 60 < 40) spr(T.ZED, o.x + 3, o.y - 16 - (frame() % 60) / 8, { z: o.y + 1 });
  if (o.k === 'stone' && o.heat > 0.6 && now.light < 0.6) {                    // a warm stone glows after dark
    pset(o.x - 3 + (frame() >> 3) % 7, o.y - 13 - (frame() >> 2) % 4, 164);
  }
  shown.things++;
}

function drawMoff(m) {
  const x = lerp(m.px, m.x, view.alpha), y = lerp(m.py, m.y, view.alpha);
  if (m.in || !onScreen(x, y, 16)) return;
  const frames = POSE[m.pose] || POSE.idle;
  const beat = flr((frame() + m.id * 11) / (m.pose === 'walk' ? 7 : 16)) & 1;
  let lift = 0;
  if (m.pose === 'hop') lift = abs(sin((frame() + m.id * 7) / 5)) * 5;
  if (m.held) lift = 6;
  const size = SIZE[m.stage];
  spr(T.SHADOW, x - 4, y - 5);
  spr(frames[beat], x - 8, y - 15 - lift, {
    w: 2, h: 2, flipX: m.face < 0, z: y,
    pal: m.stage === STAGE.ELDER ? PAL.ELDER : PAL.COAT + m.coat,
    scale: size, ox: 8, oy: 15,                    // grow from the feet, not the middle
  });
  shown.moffs++;
}

export function drawWorld() {
  shown.moffs = shown.things = 0;
  camera(view.camX, view.camY);
  layer(0); layer(1); layer(2);
  for (const o of world.objs) if (onScreen(o.x, o.y, 16)) drawThing(o);
  for (const m of world.moffs) drawMoff(m);
  for (const b of world.snibs) {
    const x = lerp(b.px, b.x, view.alpha), y = lerp(b.py, b.y, view.alpha);
    if (onScreen(x, y, 8)) spr(T.SNIB + ((frame() >> 2) & 1), x - 4, y - 6 - (b.s === 1 ? 0 : 2), { z: y });
  }
  for (const h of world.hooms) {
    const x = lerp(h.px, h.x, view.alpha), y = lerp(h.py, h.y, view.alpha);
    if (!onScreen(x, y, 16)) continue;
    if (h.mode === 'sleep') spr(T.HOOM_SLEEP, x - 8, y - 12, { w: 2, h: 2, z: y });
    else spr(T.HOOM + ((frame() >> 3) & 1) * 2, x - 8, y - 22 + sin(frame() / 10) * 2, { w: 2, h: 2, flipX: h.face < 0, z: y + 40 });
  }
  sprites();
  // on top of the creatures: the ring round the chosen one, then thought bubbles
  for (const m of world.moffs) {
    if (m.in || !onScreen(m.x, m.y, 16)) continue;
    const x = lerp(m.px, m.x, view.alpha), y = lerp(m.py, m.y, view.alpha);
    if (m.id === view.sel) ring(x, y - 7, 9 + (frame() % 40 < 20 ? 1 : 0));
    drawEmote(m, x, y);
  }
}

function ring(x, y, r) {
  spr(T.RING, x - r, y - r);
  spr(T.RING, x + r - 8, y - r, { flipX: true });
  spr(T.RING, x - r, y + r - 8, { flipY: true });
  spr(T.RING, x + r - 8, y + r - 8, { flipX: true, flipY: true });
}
`;

export const EMOTES = String.raw`
// view/emotes.js: thought bubbles, so a moff can be read without words.
//
// The bubble shows what the moff is ON ITS WAY to do (the icon of its
// action), or what is wrong (its emptiest need), or a fright. Bubbles
// blink on and off on each moff's own clock, so a crowd is not a wall
// of bubbles, but the chosen moff always shows its mind.

import { view, T, STAGE } from '../state.js';
import { worstNeed } from '../sim/needs.js';
import actions from '../data/actions.json';
import needs from '../data/needs.json';

// Which picture (0-11), or -1 for none.
export function emoteOf(m) {
  if (m.fear > 0.4) return 8;
  if (m.asleep) return 1;
  if (m.act && m.pose === 'walk') return actions[m.act.a].icon;
  const worst = worstNeed(m);
  if (m.n[worst] < 0.22) return needs[worst].icon;
  if (m.joy > 0.85 && !m.act) return 11;
  return -1;
}

export function drawEmote(m, x, y) {
  const icon = emoteOf(m);
  if (icon < 0) return;
  const chosen = m.id === view.sel;
  if (!chosen && (frame() + m.id * 37) % 160 > 70) return;
  const top = y - (m.stage === STAGE.BABY ? 30 : 36) - (m.held ? 6 : 0);
  spr(T.BUBBLE, x - 2, top, { w: 2, h: 2 });
  spr(T.EMOTE + icon, x + 2, top + 3);
}
`;

export const FX = String.raw`
// view/fx.js: the simulation's events, turned into sound and sparkle.
//
// sim/chronicle.js collects passing EVENTS (a munch here, a splash
// there). Each frame this file empties that list. An event on screen
// gets its sound and its puff; an event off screen gets neither (level
// of detail again: nobody hears a berry eaten three screens away).
// It also draws the weather, which is only for show.

import { world, view, T, C, WPX, HPX, toast } from '../state.js';
import { events } from '../sim/chronicle.js';
import { now } from '../sim/clock.js';

const floats = [];           // little pictures drifting up: { tile, x, y, t }
const streaks = [];          // falling stars: { x, y, t }
export const banner = { text: '', t: 0 };

// what each kind of event looks and sounds like: [sound, floating picture, puff colours]
const LOOK = {
  munch: ['munch', -1, [7, 3]], heart: ['heart', 9, null], note: ['pip', 4, null], huff: ['huff', 10, null],
  splash: ['splash', -1, [169, 9, 2]], place: ['place', -1, [2, 14]], poof: ['poof', -1, [3, 2]],
  hatch: ['hatch', 11, [162, 163, 2]], die: ['sad', -1, [2, 3]], egg: ['pip', 9, null], dig: ['poof', -1, [13, 14]],
  boing: ['boing', -1, null], honk: ['honk', 8, [4, 5]], sing: ['sing', 11, [163, 169, 165]], wake: [null, -1, null],
  nip: ['nip', 8, [4, 2]], snap: [null, -1, [9]], land: ['star', 11, [161, 163, 164]], gust: ['gust', -1, [2, 2]],
};

function inView(x, y) {
  return x > view.camX - 8 && x < view.camX + W + 8 && y > view.camY - 8 && y < view.camY + H + 8;
}

export function playEvents() {
  for (const e of events) {
    if (e.type === 'tell') { view.ticker = e.a; view.tickerT = 300; continue; }
    if (e.type === 'discover') { banner.text = e.a; banner.t = 240; if (!view.demo) sfx('discover'); continue; }
    if (e.type === 'thriving') { banner.text = 'THE HOLLOW IS THRIVING'; banner.t = 600; continue; }
    if (e.type === 'meteor') { streaks.push({ x: e.x, y: e.y, t: 0 }); if (inView(e.x, e.y) && !view.demo) sfx('star'); continue; }
    const look = LOOK[e.type];
    if (!look || !inView(e.x, e.y)) continue;
    if (look[0] && !view.demo) sfx(look[0]);
    if (look[1] >= 0 && floats.length < 24) floats.push({ tile: T.EMOTE + look[1], x: e.x - 4, y: e.y - 14, t: 0 });
    if (look[2]) burst(e.x, e.y - 4, look[2], 6, { speed: 0.8, life: 24, gravity: 0.03 });
  }
  events.length = 0;
  if (banner.t > 0) banner.t--;
}

// Things drawn in the world (call with the camera set).
export function drawFx() {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    spr(f.tile, f.x, f.y - f.t / 3);
    if (++f.t > 50) floats.splice(i, 1);
  }
  for (let i = streaks.length - 1; i >= 0; i--) {
    const s = streaks[i], k = s.t / 16;
    line(s.x + 60 - k * 60, s.y - 90 + k * 90, s.x + 72 - k * 60, s.y - 108 + k * 90, 161);
    pset(s.x + 60 - k * 60, s.y - 90 + k * 90, 163);
    if (++s.t > 16) streaks.splice(i, 1);
  }
  const wx = world.wx;
  if (wx.gt > 0) for (let i = 0; i < 6; i++) {
    const y = wx.gy - 30 + i * 11, x = wx.gx - 60 + (50 - wx.gt) * 4 + (i % 3) * 14;
    line(x, y, x + 16, y, 2);
  }
}

// Weather is drawn over the whole screen, not in the world (camera off).
export function drawWeather() {
  const k = world.wx.k;
  if (k === 'rain') {
    for (let i = 0; i < 40; i++) {
      const x = (i * 53 + frame() * 3 - view.camX) % W, y = (i * 97 + frame() * 7 - view.camY) % H;
      line((x + W) % W, (y + H) % H, (x + W) % W - 1, (y + H) % H + 3, 167);
    }
  } else if (k === 'snow') {
    for (let i = 0; i < 40; i++) {
      const x = (i * 53 + sin((frame() + i * 40) / 30) * 6 - view.camX) % W, y = (i * 97 + frame() * 0.8 - view.camY) % H;
      pset((x + W * 4) % W, (y + H * 4) % H, 168);
    }
  }
  if (world.wx.sun > 0 && frame() % 4 < 2) for (let i = 0; i < 5; i++) line(40 + i * 44, 0, 20 + i * 44, 40, 162);
}

export function drawBanner() {
  if (banner.t <= 0) return;
  const y = banner.t > 220 ? (240 - banner.t) - 8 : banner.t < 20 ? banner.t - 8 : 12;
  const w = textw(banner.text, { font: 'big' }) + 28;
  panel((W - w) / 2, y + 12, w, 15, C.DARK, C.YELLOW);
  spr(T.EMOTE + 11, (W - w) / 2 + 5, y + 16);
  print(banner.text, (W - w) / 2 + 16, y + 16, C.CREAM, { font: 'big' });
}
`;
