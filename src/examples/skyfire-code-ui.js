// =====================================================================
//  skyfire-code-ui.js: the game code of "Emberwing", part 4
// ---------------------------------------------------------------------
//  What you look at rather than fight: the scrolling sky, the HUD, the
//  high-score table, the overlays and the five scenes.
// =====================================================================

export const SKY = String.raw`
// sky.js: the scrolling backdrop.
//
// Nothing in a shmup really travels: the bird stays on screen and the
// WORLD slides past. One number, sky.x, goes up every frame, and every
// part of the backdrop scrolls by sky.x times its own speed. Far things
// get a small speed and near things a big one (PARALLAX), and that
// difference alone is what makes a flat picture look deep.
//
// Each stage's backdrop is a list of BANDS in data/stages.json:
//
//   { "layer": 0, "y": 16, "h": 56, "speed": 0.15 }
//
// "draw map layer 0, but only screen rows 16 to 72, at 15% speed". The
// clip() matters: layer() visits every pixel of the area it may draw
// in, so a band 40 rows tall costs a quarter of a whole-screen layer.
//
// A band with "sea": true scrolls EVERY ROW at its own speed (per-line
// scroll): rows near the bottom of the screen go faster than rows near
// the horizon, so the flat sea tips away from you like a floor.

import { C } from './state.js';
import moods from './data/stages.json';

export const sky = { x: 0, mood: moods[0] };

// "#rrggbb" to the console's 0-31 per colour, worked out once per stage
function paint(list, first) {
  for (let i = 0; i < list.length; i++) {
    const n = parseInt(list[i].slice(1), 16);
    setpal(1, first + i, (n >> 16 & 255) >> 3, (n >> 8 & 255) >> 3, (n & 255) >> 3);
  }
}

export function setMood(n) {
  sky.mood = moods[n];
  usemap(sky.mood.map);
  paint(sky.mood.pal, 1);
}

export function updateSky() {
  sky.x += sky.mood.speed;
  if (!sky.mood.bolt) return;
  // lightning: for a few frames the three sky colours jump to pale, twice
  const k = frame() % 331;
  if (k === 0 || k === 7) paint(sky.mood.bolt, 1);
  if (k === 3 || k === 11) paint(sky.mood.pal, 1);
}

// Per-line scroll for the sea. y is the screen row. Row 120 is the
// horizon (extra speed 0); each row further down adds 3% of sky.x, and
// a small sine wobble makes the water roll.
const HORIZON = 120;
const seaLine = (y) => sky.x * (y - HORIZON) * 0.03 + sin(y * 0.6 + sky.x * 0.05) * 1.5;
// ...and for cloud banks: no speed change, just a slow ripple
const driftLine = (y) => sin(y * 0.25 + sky.x * 0.03) * 2;

const opts = { wrap: true, x: 0, lineScroll: null };     // reused every frame

export function drawSky() {
  // the sky itself is four flat bands of colour, with single lines of the
  // next colour above each join so the steps look softer
  cls(C.BG + 1);
  rectfill(0, 44, W, 40, C.BG + 2);
  rectfill(0, 84, W, 76, C.BG + 3);
  rectfill(0, 112, W, 8, C.BG + 4);
  rectfill(0, 38, W, 1, C.BG + 2); rectfill(0, 41, W, 1, C.BG + 2);
  rectfill(0, 78, W, 1, C.BG + 3); rectfill(0, 81, W, 1, C.BG + 3);
  rectfill(0, 108, W, 1, C.BG + 4); rectfill(0, 110, W, 1, C.BG + 4);
  const bands = sky.mood.bands;
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    clip(0, b.y, W, b.h);
    opts.x = sky.x * b.speed;
    opts.lineScroll = b.sea ? seaLine : b.drift ? driftLine : null;
    layer(b.layer, opts);
  }
  clip();
}
`;

export const HUD = String.raw`
// hud.js: the numbers round the edge of the screen.
//
// Top: score, best score, lives. Bottom: weapon and its level, bombs,
// and the chain meter with its multiplier. A boss adds a health bar.
// The HUD is drawn straight onto the playfield with a 1-pixel shadow
// rather than in a box, because a box would hide bullets.

import { G, ship, T, C, PAL, LIMIT } from './state.js';
import { mult } from './scoring.js';
import { topScore } from './table.js';
import { bullets } from './bullets.js';
import { shots } from './shots.js';
import { enemies } from './enemies.js';
import { items } from './items.js';
import { pools } from './fx.js';

const SHADOW = { shadow: C.INK };
const BIG = { font: 'big', shadow: C.INK };
const WARM = { pal: PAL.WARM };
const MULT = ['x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'];

// Building "00012340" makes a new piece of text. Doing that only when
// the score CHANGES, not every frame, is one more bit of rubbish avoided.
let shown = -1, scoreText = '', hiShown = -1, hiText = '';
function eight(n) { const s = '' + n; return '00000000'.slice(min(8, s.length)) + s; }

export function centre(text, y, c, o) { print(text, (W - textw(text, o)) / 2, y, c, o); }

export function drawHud() {
  if (G.score !== shown) { shown = G.score; scoreText = eight(G.score); }
  const hi = max(topScore(), G.score);
  if (hi !== hiShown) { hiShown = hi; hiText = 'HI ' + eight(hi); }
  print(scoreText, 4, 3, C.CREAM, SHADOW);
  print(hiText, 98, 3, C.GREY, SHADOW);
  for (let i = 0; i < min(G.lives, 6); i++) spr(T.LIFE, W - 11 - i * 9, 1);

  spr(T.WEAPON + ship.weapon, 3, H - 11, WARM);
  for (let i = 0; i < 4; i++) rectfill(14 + i * 4, H - 7, 3, 4, i <= ship.level ? C.YELLOW : C.DARK);
  for (let i = 0; i < G.bombs; i++) spr(T.BOMB, 34 + i * 8, H - 11, WARM);

  // the chain: a meter, with the multiplier it has earned beside it
  const m = mult();
  print(MULT[m - 1], W - 50, H - 10, m > 1 ? C.YELLOW : C.GREY, BIG);
  rectfill(W - 34, H - 8, 30, 5, C.INK);
  rectfill(W - 33, H - 7, G.chain * 0.28, 3, m > 4 ? C.ORANGE : C.YELLOW);

  const b = G.boss;
  if (b && b.x < W + 8) {
    const left = b.def.phases.length - 1 - b.phase;      // phases still to come, as pips
    rectfill(59, 11, 122, 5, C.INK);
    rectfill(60, 12, max(0, b.hp / b.maxHp) * 120, 3, b.inv > 0 ? C.CREAM : C.PINK);
    for (let i = 0; i < left; i++) rectfill(184 + i * 5, 12, 3, 3, C.PINK);
  }
  if (G.bannerT > 0 && (G.bannerT > 20 || (G.bannerT & 2))) centre(G.banner, 30, C.CREAM, BIG);
  if (G.debug) drawBudget();
}

// THE BUDGET SCREEN (press SELECT): how full each pool is right now, the
// most it has ever been, and whether anything was ever turned away.
function row(name, pool, y) {
  print(name + ' ' + pool.live + '/' + pool.size + ' PEAK ' + pool.peak + (pool.dropped ? ' LOST ' + pool.dropped : ''), 4, y, C.GREEN, SHADOW);
}
function drawBudget() {
  row('BULLETS', bullets, 20);
  row('SHOTS  ', shots, 27);
  row('ENEMIES', enemies, 34);
  row('SPARKS ', pools.parts, 41);
  row('ITEMS  ', items, 48);
  print('RANK ' + flr(G.rank * 100) + '  T ' + flr(G.time / 60), 4, 55, C.GREEN, SHADOW);
}
`;

export const TABLE = String.raw`
// table.js: the high-score table, and the only save data in the game.
//
// Six rows of { name, score, stage }, kept sorted, saved with save()
// under one key. A fresh game starts with made-up rows so there is
// always something to beat.

import { C } from './state.js';

const SIZE = 6;
export const table = { rows: [], last: -1, initials: 'AAA' };

const STARTERS = [['EMB', 500000, 3], ['KES', 300000, 3], ['WRN', 180000, 2], ['OWL', 90000, 2], ['FIN', 40000, 1], ['TIT', 10000, 1]];

export function loadTable() {
  const saved = load('table', null);
  const ok = saved && Array.isArray(saved.rows) && saved.rows.every((r) => r && typeof r.name === 'string' && typeof r.score === 'number');
  table.rows = ok ? saved.rows.slice(0, SIZE) : STARTERS.map((r) => ({ name: r[0], score: r[1], stage: r[2] }));
  table.initials = ok && typeof saved.initials === 'string' ? saved.initials : 'AAA';
  table.last = -1;
}

export function topScore() { return table.rows.length ? table.rows[0].score : 0; }

export function qualifies(score) {
  return score > 0 && (table.rows.length < SIZE || score > table.rows[table.rows.length - 1].score);
}

// Put a new row where it belongs, drop whatever falls off the end, and save.
export function addRow(name, score, stage) {
  let i = 0;
  while (i < table.rows.length && table.rows[i].score >= score) i++;
  table.rows.splice(i, 0, { name, score, stage });
  table.rows.length = min(table.rows.length, SIZE);
  table.last = i;
  table.initials = name;
  save('table', { rows: table.rows, initials: name });
}

export function drawTable(x, y, count) {
  panel(x - 8, y - 6, 124, count * 8 + 10, C.INK, C.GREY);      // a dark box: small letters need a calm background
  for (let i = 0; i < min(count, table.rows.length); i++) {
    const r = table.rows[i], mine = i === table.last;
    const c = mine ? (frame() & 16 ? C.YELLOW : C.CREAM) : i === 0 ? C.ORANGE : C.GREY;
    const s = '' + r.score;
    print((i + 1) + '. ' + r.name, x, y + i * 8, c);
    print(s, x + 78 - s.length * 4, y + i * 8, c);
    print(r.stage > 3 ? 'ALL' : 'ST' + r.stage, x + 90, y + i * 8, c);
  }
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen: the sky drifting by, the name, a
// two-line menu and the top of the high-score table.

import { G, scenes, T, C } from '../state.js';
import { pad, readPad } from '../input.js';
import { setMood, updateSky, drawSky } from '../sky.js';
import { drawTable } from '../table.js';
import { centre } from '../hud.js';
import { snd } from '../fx.js';

const MENU = ['START', 'HOW TO PLAY'];
const MENU_Y = 70;
let sel = 0, t = 0;

scenes.title = {
  init() {
    t = 0;
    fade(0);
    setMood(0);
    music('hearth');
  },
  update() {
    readPad();
    updateSky();
    t++;
    if (pad.up || pad.down) { sel = 1 - sel; snd('blip', 4); }
    if (pad.mouse && pad.my >= MENU_Y - 2 && pad.my < MENU_Y + 22) sel = pad.my < MENU_Y + 10 ? 0 : 1;
    if (pad.ok && t > 20) {
      snd('ok', 4);
      if (sel === 0) { G.fresh = true; scene(scenes.play, 'fade'); }
      else scene(scenes.howto);
    }
  },
  draw() {
    drawSky();
    spr(T.SHIP + [0, 2, 4, 2][(t >> 2) & 3], 30 + sin(t * 0.03) * 6, 44 + sin(t * 0.05) * 5, { w: 2, h: 2 });
    const big = { font: 'big', scale: 2, shadow: C.INK };
    centre('EMBERWING', 15, C.RED, big);
    centre('EMBERWING', 14, C.YELLOW, { font: 'big', scale: 2 });
    centre('relight the lighthouse', 36, C.CREAM, { font: 'big', shadow: C.INK });
    MENU.forEach((label, i) => {
      const on = i === sel, y = MENU_Y + i * 11;
      centre(label, y, on ? C.YELLOW : C.GREY, { font: 'big', shadow: C.INK });
      if (on) spr(T.SHOT, 120 - textw(label, { font: 'big' }) / 2 - 12 + sin(t * 0.2) * 1.5, y, { pal: 7 });
    });
    drawTable(66, 100, 5);
    if (t & 32) centre(pad.mouse ? 'CLICK TO CHOOSE' : '{DPAD} CHOOSE   {A} OK', 148, C.CREAM, { shadow: C.INK });
  },
};
`;

export const HOWTO = String.raw`
// scenes/howto.js: one screen that says everything a new player needs.
// The words change with the device: print() swaps {A} for the right key
// or button name by itself, and pad.mouse picks the mouse wording.

import { scenes, T, C, PAL } from '../state.js';
import { pad, readPad } from '../input.js';
import { updateSky, drawSky } from '../sky.js';
import { centre } from '../hud.js';
import { snd } from '../fx.js';

const KEYS = [
  '{DPAD} fly      hold {A} fire',
  'hold {B} FOCUS: fly slowly',
  '{L} or {R} BOMB: clears the bullets',
];
const MOUSE = [
  'the bird follows the pointer',
  'hold LEFT button to FOCUS: fly slowly',
  'RIGHT button BOMB: clears the bullets',
];
let t = 0;

scenes.howto = {
  init() { t = 0; },
  update() {
    readPad();
    updateSky();
    if (++t > 15 && (pad.ok || pad.back)) { snd('ok', 4); scene(scenes.title); }
  },
  draw() {
    drawSky();
    panel(8, 6, 224, 148, C.INK, C.GREY);
    const big = { font: 'big' };
    centre('HOW TO PLAY', 12, C.YELLOW, big);
    (pad.mouse ? MOUSE : KEYS).forEach((line, i) => print(line, 18, 28 + i * 11, C.CREAM, big));
    // the one idea that makes the game playable: the hitbox is tiny
    spr(T.SHIP, 20, 64, { w: 2, h: 2 });
    spr(T.DOT, 24, 68);
    print('Only the bright dot can be hit.', 42, 63, C.CREAM, big);
    print('FOCUS shows it. Bullets may brush', 42, 73, C.GREY, big);
    print('your wings: that is a GRAZE.', 42, 83, C.GREY, big);
    print('Grazes and kills fill the chain,', 18, 97, C.CREAM, big);
    print('and the chain multiplies your score.', 18, 107, C.CREAM, big);
    const look = { pal: PAL.WARM };
    spr(T.ITEM, 18, 122, look); print('power', 29, 122, C.GREY, big);
    spr(T.WEAPON + (t >> 5) % 4, 66, 122, look); print('weapon', 77, 122, C.GREY, big);
    spr(T.ITEM + 1, 122, 122, look); print('bomb', 133, 122, C.GREY, big);
    spr(T.ITEM + 2, 166, 122, look); print('medal', 177, 122, C.GREY, big);
    if (t & 32) centre(pad.mouse ? 'CLICK TO GO BACK' : '{A} BACK', 140, C.YELLOW);
  },
};
`;

export const OVERLAYS = String.raw`
// overlays.js: the boxes that sit on top of play: pause, "continue?",
// game over and the stage-clear tally. Each has a small update (which
// buttons do what) and a draw.

import { G, ship, scenes, TUNE, C } from './state.js';
import { pad } from './input.js';
import { centre } from './hud.js';
import { addScore } from './scoring.js';
import { snd } from './fx.js';

const BIG = { font: 'big', shadow: C.INK };
const PAUSE = ['RESUME', 'START AGAIN', 'QUIT TO TITLE'];
let sel = 0;

export function openPause() { G.paused = true; sel = 0; musicvol(0.3); snd('blip', 4); }

export function updatePause() {
  if (pad.up) { sel = (sel + 2) % 3; snd('blip', 4); }
  if (pad.down) { sel = (sel + 1) % 3; snd('blip', 4); }
  if (pad.pause || pad.back) sel = 0;
  if (!(pad.pause || pad.back || pad.ok)) return;
  G.paused = false;
  musicvol(1);
  if (sel === 1) { G.fresh = true; scene(scenes.play, 'fade'); }
  if (sel === 2) scene(scenes.title, 'fade');
}

// "CONTINUE?" counts down from 9. Taking it costs your score, so the
// high-score table only ever holds runs made on one set of lives.
const COUNT = 60;      // frames per number
export function updateContinue() {
  G.stateT++;
  if (G.continues <= 0 || G.stateT >= COUNT * 10) { gameOver(); return; }
  if (G.stateT < 40) return;                       // do not let a mashed fire button answer the question
  if (pad.back) G.stateT += COUNT - G.stateT % COUNT;       // B hurries the count
  if (pad.ok) {
    G.continues--;
    G.score = 0;
    G.lives = TUNE.LIVES;
    G.bombs = TUNE.BOMBS;
    G.state = 'play';
    ship.dead = 1;                                 // she flies back in next frame
    music(G.musicName);
    snd('ok', 4);
  }
}

function gameOver() {
  G.state = 'over';
  G.stateT = 0;
  snd('over', 30);
}

// Stage clear: a pause for breath, a bonus, and on to the next sky.
export function updateClear() {
  G.stateT++;
  if (G.stateT === 80) {
    G.bonus = G.lives * 2000 + G.bombs * 500;
    addScore(G.bonus);
    snd('clear', 30);
  }
  if (G.stateT === 330) {
    if (G.stage + 1 >= G.stageCount) { G.won = true; scene(scenes.win, 'fade'); }
    else { G.stage++; scene(scenes.play, 'fade'); }
  }
}

export function drawOverlays() {
  if (G.state === 'clear' && G.stateT > 80) {
    centre('STAGE CLEAR', 48, C.YELLOW, BIG);
    centre('LIVES ' + G.lives + ' x 2000   BOMBS ' + G.bombs + ' x 500', 64, C.CREAM, { shadow: C.INK });
    centre('BONUS ' + G.bonus, 74, C.CREAM, BIG);
  }
  if (G.state === 'continue' && G.continues > 0) {
    panel(60, 48, 120, 56, C.INK, C.GREY);
    centre('CONTINUE?', 54, C.YELLOW, BIG);
    centre('' + max(0, 9 - flr(G.stateT / COUNT)), 66, C.CREAM, { font: 'big', scale: 2 });
    centre(pad.mouse ? 'CLICK: YES' : '{A} YES   {B} HURRY', 86, C.CREAM);
    centre('CREDITS LEFT ' + G.continues + '  (SCORE RESETS)', 94, C.GREY);
  }
  if (G.state === 'over') centre('GAME OVER', 70, C.RED, { font: 'big', scale: 2, shadow: C.INK });
  if (G.paused) {
    panel(66, 44, 108, 64, C.INK, C.GREY);
    centre('PAUSED', 50, C.YELLOW, BIG);
    PAUSE.forEach((label, i) => centre(label, 66 + i * 11, i === sel ? C.CREAM : C.GREY, { font: 'big' }));
    centre('{DPAD} CHOOSE  {A} OK', 100, C.GREY);
  }
}
`;

export const PLAY = String.raw`
// scenes/play.js: one stage of the game, start to finish.
//
// update() is the whole game in order. The order matters: the bird
// moves before her shots are made, shots land before creatures fire
// back, and bullets move last so a hit is judged against where
// everything really is this frame.

import { G, scenes, newGame } from '../state.js';
import { seed } from '../rng.js';
import { pad, readPad } from '../input.js';
import { fx, worldRuns, updateFx, drawFx, drawPops, clearFx } from '../fx.js';
import { tickChain } from '../scoring.js';
import { updateRank } from '../rank.js';
import { loadStage, updateLevel, moods, STAGE_COUNT } from '../level.js';
import { enemies, updateEnemies, drawEnemies } from '../enemies.js';
import { updateBoss } from '../boss.js';
import { bullets, updateBullets, drawBullets } from '../bullets.js';
import { shots, updateShots, drawShots } from '../shots.js';
import { items, updateItems, drawItems } from '../items.js';
import { resetShip, updateShip, tickBomb, hurtShip, drawShip } from '../player.js';
import { setMood, updateSky, drawSky } from '../sky.js';
import { drawHud } from '../hud.js';
import { openPause, updatePause, updateContinue, updateClear, drawOverlays } from '../overlays.js';

scenes.play = {
  init() {
    if (G.fresh || G.score === undefined) {
      newGame();
      seed(20240229);          // the same seed every game: the same game for the same buttons
    }
    // a new stage begins with every pool empty
    enemies.clear(); bullets.clear(); shots.clear(); items.clear(); clearFx();
    G.boss = null; G.bombT = 0; G.state = 'play'; G.stateT = 0; G.paused = false;
    G.stageCount = STAGE_COUNT;
    const mood = moods[G.stage];
    loadStage(G.stage);
    setMood(G.stage);
    resetShip();
    G.musicName = mood.music;
    music(mood.music);
    musicvol(1);
    G.rank = max(G.rank, mood.floor);
    G.banner = 'STAGE ' + (G.stage + 1) + '  ' + mood.name;
    G.bannerT = 170;
  },

  update() {
    readPad();
    if (G.paused) { updatePause(); return; }
    if (pad.pause && G.state === 'play') { openPause(); return; }
    if (pad.debug) G.debug = !G.debug;
    G.frames++;
    if (G.bannerT > 0) G.bannerT--;
    if (!worldRuns()) return;              // hit-stop or slow motion: the world skips this frame

    updateSky();
    updateRank(moods[G.stage].floor);
    if (G.state === 'play') updateLevel();
    updateShip();
    tickBomb();
    updateShots();
    const touched = updateEnemies();
    updateBoss();
    const shot = updateBullets();
    if (touched || shot) hurtShip();
    updateItems();
    tickChain();
    updateFx();

    if (G.state === 'clear') updateClear();
    else if (G.state === 'continue') updateContinue();
    else if (G.state === 'over' && ++G.stateT > 150) scene(scenes.entry, 'fade');
  },

  draw() {
    drawSky();
    drawItems();
    drawEnemies();
    drawShots();
    drawShip();
    drawFx();
    drawBullets();             // bullets go on top of everything: they are what you must see
    drawPops();
    drawHud();
    drawOverlays();
    fade(fx.flash, 31, 31, 31);
    watch('bullets', bullets.live);
    watch('rank', G.rank);
  },
};
`;

export const ENTRY = String.raw`
// scenes/entry.js: the end of a game: enter three initials if the score
// made the table, then see the table.

import { G, scenes, C } from '../state.js';
import { pad, readPad } from '../input.js';
import { updateSky, drawSky } from '../sky.js';
import { table, qualifies, addRow, drawTable } from '../table.js';
import { centre } from '../hud.js';
import { snd } from '../fx.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ.!?';
const BIG = { font: 'big', shadow: C.INK };
let entering = false, pos = 0, t = 0, hold = 0;
const pick = [0, 0, 0];

function turn(by) {
  pick[pos] = (pick[pos] + by + LETTERS.length) % LETTERS.length;
  snd('blip', 2);
}

scenes.entry = {
  init() {
    fade(0);
    t = 0; pos = 0;
    entering = qualifies(G.score);
    table.last = -1;
    for (let i = 0; i < 3; i++) pick[i] = max(0, LETTERS.indexOf(table.initials[i] || 'A'));
    music('hearth');
  },
  update() {
    readPad();
    updateSky();
    t++;
    if (!entering) {
      if (t > 40 && pad.ok) scene(scenes.title, 'fade');
      return;
    }
    // up and down turn the letter; held, they repeat (after a pause, then 8 times a second)
    const dir = (btn('down') ? 1 : 0) - (btn('up') ? 1 : 0);
    hold = dir === 0 ? 0 : hold + 1;
    if (dir !== 0 && (hold === 1 || (hold > 20 && hold % 7 === 0))) turn(dir);
    if (mwheel() !== 0) turn(sgn(mwheel()));
    if (pad.back && pos > 0) pos--;
    if (pad.ok && t > 20) {
      snd('ok', 4);
      if (++pos === 3) {
        addRow(LETTERS[pick[0]] + LETTERS[pick[1]] + LETTERS[pick[2]], G.score, G.won ? 4 : G.stage + 1);
        entering = false;
        t = 0;
      }
    }
  },
  draw() {
    drawSky();
    centre(G.won ? 'THE LIGHT IS LIT' : 'THE STORM WINS, THIS TIME', 12, G.won ? C.YELLOW : C.CREAM, BIG);
    centre('SCORE ' + G.score, 26, C.CREAM, BIG);
    if (entering) {
      centre('A NEW HIGH SCORE!  YOUR INITIALS:', 46, C.YELLOW, { shadow: C.INK });
      for (let i = 0; i < 3; i++) {
        const x = 96 + i * 18, on = i === pos;
        print(LETTERS[pick[i]], x, 60, on ? C.YELLOW : C.CREAM, { font: 'big', scale: 2, shadow: C.INK });
        if (on && (t & 16)) rectfill(x, 78, 10, 2, C.YELLOW);
      }
      centre(pad.mouse ? 'WHEEL: LETTER   CLICK: NEXT' : '{DPAD} LETTER   {A} NEXT   {B} BACK', 90, C.CREAM, { shadow: C.INK });
    } else {
      drawTable(66, 52, 6);
      if (t > 40 && (t & 32)) centre(pad.mouse ? 'CLICK' : 'PRESS {A}', 110, C.CREAM, { shadow: C.INK });
    }
  },
};
`;

export const WIN = String.raw`
// scenes/win.js: the ending. The storm is over, the lamp is lit, and
// what you have left is counted up as a bonus.

import { G, scenes, T, C } from '../state.js';
import { pad, readPad } from '../input.js';
import { setMood, updateSky, drawSky } from '../sky.js';
import { addScore } from '../scoring.js';
import { centre } from '../hud.js';
import { snd } from '../fx.js';

const LINES = ['The storm breaks.', 'The old lamp catches.', 'Far out, the boats turn for home.'];
const BIG = { font: 'big', shadow: C.INK };
let t = 0, bonus = 0;

scenes.win = {
  init() {
    t = 0;
    fade(0);
    setMood(0);                // back to the calm dusk sky
    music('hearth');
    bonus = G.lives * 5000 + G.bombs * 1000 + G.continues * 10000;
    addScore(bonus);
    snd('clear', 30);
  },
  update() {
    readPad();
    updateSky();
    if (++t > 200 && pad.ok) scene(scenes.entry, 'fade');
  },
  draw() {
    drawSky();
    // the lighthouse, with a beam that sweeps round: two lines from the lamp at a turning angle
    const lx = 196, ly = 92, a = t * 0.03;
    for (let k = 0; k < 2; k++) {
      const b = a + k * PI;
      line(lx + 8, ly + 6, lx + 8 + cos(b) * 150, ly + 6 + sin(b) * 40, C.WARM + 3);
      line(lx + 8, ly + 7, lx + 8 + cos(b + 0.03) * 150, ly + 7 + sin(b + 0.03) * 40, C.WARM + 4);
    }
    spr(T.LIGHTHOUSE, lx, ly, { w: 2, h: 4 });
    circfill(lx + 8, ly + 6, 2 + (t & 8 ? 1 : 0), C.WARM + 3);
    spr(T.SHIP + [0, 2, 4, 2][(t >> 2) & 3], min(150, t * 0.8 - 20), 70 + sin(t * 0.05) * 6, { w: 2, h: 2 });
    LINES.forEach((text, i) => { if (t > 30 + i * 50) centre(text, 14 + i * 12, C.CREAM, BIG); });
    if (t > 190) {
      centre('ALL CLEAR BONUS ' + bonus, 132, C.YELLOW, BIG);
      if (t & 32) centre(pad.mouse ? 'CLICK' : 'PRESS {A}', 148, C.CREAM, { shadow: C.INK });
    }
  },
};
`;
