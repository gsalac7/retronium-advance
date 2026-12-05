// =====================================================================
//  beatline-code-play.js: playing a song in "Beatline Junction"
// ---------------------------------------------------------------------
//    session.js      which song, level and mode was chosen; the scene list
//    judge.js        one play-through: hits, holds, misses, combo, health
//    fx.js           what a hit looks and sounds like
//    backdrop.js     the sky that keeps time
//    highway.js      the four tracks and the notes on them
//    hud.js          score, combo, steam gauge, Pip the owl
//    ui/pause.js     the pause menu and the count back in
//    scenes/play.js  ties them together
// =====================================================================

export const SESSION = String.raw`
// session.js: what the player chose, and the list of scenes.
//
// Scenes need each other in a circle (play -> results -> play again).
// Rather than have the files import one another, each scene file puts
// itself in this list, and switches with scene(scenes.results).

export const scenes = {};

export const MODES = ['play', 'practice', 'watch'];
export const MODE_NAMES = { play: 'Play', practice: 'Practice (3/4 speed)', watch: 'Watch Pip play' };

export const session = {
  song: null,          // an entry of data/songs.json
  level: 'easy',
  mode: 'play',
  result: null,        // filled in by scenes/play.js for the results screen
};
`;

export const JUDGE = String.raw`
// judge.js: one play-through of a chart.
//
// Each lane has a queue of notes in time order and a pointer to the
// next one not yet dealt with. Three things can happen to that note:
//
//   press()    the player pressed the lane near enough to its time
//   sweep()    its time went by more than 110 ms ago: a miss
//   release()  (holds only) the player let go; judged against the END time
//
// Everything is counted in UNITS: a tap is one unit, a hold is two (its
// start and its end). Accuracy and score are sums over units.

import { LANES, WINDOWS, MISS, HIT_MS, TAIL, judge, accuracy, scoreOf, gradeOf } from './timing.js';
import { hitFx, missFx } from './fx.js';

// The steam gauge: good hits build pressure, misses let it out. Empty = the run ends.
const GAIN = { PERFECT: 0.03, GREAT: 0.02, GOOD: 0.005 };
const DRAIN = { easy: 0.04, normal: 0.06, hard: 0.08 };

export const run = {};

export function newRun(notes, level, auto, noFail) {
  Object.assign(run, {
    notes, level, auto, noFail,
    queue: [[], [], [], []], next: [0, 0, 0, 0], held: [null, null, null, null],
    counts: { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 },
    worth: 0, units: 0, total: 0, combo: 0, maxCombo: 0,
    health: 0.6, failed: false,
    sumMs: 0, timed: 0,           // for "you are 12 ms late on average"
  });
  for (const n of notes) { run.queue[n.lane].push(n); run.total += n.len ? 2 : 1; }
}

// Count one unit. quiet: no effects (the second half of a hold that was missed whole).
function tally(w, lane, ms, tail, quiet) {
  run.units++;
  run.worth += w.worth;
  run.counts[w.name]++;
  if (w === MISS) {
    run.combo = 0;
    if (!quiet) { run.health -= DRAIN[run.level]; missFx(lane); }
  } else {
    run.combo++;
    run.maxCombo = max(run.maxCombo, run.combo);
    run.health += GAIN[w.name];
    if (!tail) { run.sumMs += ms; run.timed++; }
    hitFx(lane, w, ms, tail);
  }
  run.health = clamp(run.health, 0, 1);
  if (run.health <= 0 && !run.noFail) run.failed = true;
}

/** The player pressed a lane at song time now (seconds). True if it hit a note. */
export function press(lane, now) {
  const n = run.queue[lane][run.next[lane]];
  if (!n) return false;
  const ms = (now - n.t) * 1000;
  const w = judge(ms);
  if (!w) return false;            // nothing near: a stray tap costs nothing (kinder to beginners)
  run.next[lane]++;
  if (n.len) { n.state = 1; run.held[lane] = n; } else n.state = 2;
  tally(w, lane, ms, false);
  return true;
}

/** The player let go of a lane. Only matters while a hold is down in it. */
export function release(lane, now) {
  const n = run.held[lane];
  if (!n) return;
  run.held[lane] = null;
  const ms = (now - n.t2) * 1000;
  const w = judge(ms, TAIL);       // null here can only mean "far too early": the hold was dropped
  n.state = w ? 2 : 3;
  tally(w || MISS, lane, ms, true);
}

/** Once a frame: notes whose time has gone are misses; holds held far too long end as GOOD. */
export function sweep(now) {
  for (let l = 0; l < LANES; l++) {
    if (run.auto) autoPlay(l, now);
    let n = run.queue[l][run.next[l]];
    while (n && (now - n.t) * 1000 > HIT_MS) {
      run.next[l]++;
      n.state = 3;
      tally(MISS, l, 0, false);
      if (n.len) tally(MISS, l, 0, true, true);
      n = run.queue[l][run.next[l]];
    }
    const h = run.held[l];
    if (h && (now - h.t2) * 1000 > WINDOWS[2].ms * TAIL) {
      run.held[l] = null; h.state = 2;
      tally(WINDOWS[2], l, 0, true);
    }
  }
}

// Watch mode: Pip presses each note at exactly its own time, which is what "perfect" means.
function autoPlay(l, now) {
  const n = run.queue[l][run.next[l]];
  if (n && now >= n.t) press(l, n.t);
  const h = run.held[l];
  if (h && now >= h.t2) release(l, h.t2);
}

/** A pause lets go of everything: holds that were down end kindly, as GOOD. */
export function dropHolds() {
  for (let l = 0; l < LANES; l++) {
    const h = run.held[l];
    if (h) { run.held[l] = null; h.state = 2; tally(WINDOWS[2], l, 0, true); }
  }
}

export function scoreNow() { return scoreOf(run.worth, run.maxCombo, run.total); }
export function accNow() { return accuracy(run.worth, run.units); }

/** The finished run as a plain object for the results screen and the save file. */
export function result() {
  const acc = run.total ? run.worth / run.total : 0;       // notes never reached count against you
  return {
    score: scoreNow(), acc, grade: run.failed ? 'F' : gradeOf(acc),
    maxCombo: run.maxCombo, total: run.total, counts: { ...run.counts },
    full: !run.failed && run.counts.MISS === 0 && run.units === run.total,
    mean: run.timed ? run.sumMs / run.timed : 0,
    failed: run.failed,
  };
}
`;

export const FX = String.raw`
// fx.js: what a hit feels like.
//
// Two kinds of effect live in a rhythm game, and they are timed differently:
//
//   answers to the PLAYER   lane flash, sparks, the word PERFECT. They start
//                           the frame the button goes down, wherever the beat is.
//   answers to the MUSIC    the sky pulse, Pip's nod. They are not "started" at
//                           all: pulse(beat) below is worked out from the clock,
//                           so they sit on the beat even after a slow frame.

import { LANE_X, LANE_W, HIT_Y, MISS } from './timing.js';
import { options } from './options.js';

export const fx = {
  flash: [0, 0, 0, 0],     // frames left of each lane's glow
  pop: null,               // the judgement word: { text, colour, age, ms }
  comboAge: 99,            // frames since the combo last grew (for its little jump)
  cheer: 0, sad: 0,        // Pip's mood, in frames left
};
let turn = 0;

export function resetFx() {
  fx.flash.fill(0); fx.pop = null; fx.comboAge = 99; fx.cheer = 0; fx.sad = 0;
}

// Hit sounds go on channels 6 and 7 in turn: the songs only use 0 to 5, so a
// tick can never cut a note of the music short.
function blip(name) {
  if (options.hitSounds) sfx(name, 6 + (turn++ & 1));
}

export function hitFx(lane, w, ms, tail) {
  fx.flash[lane] = 8;
  fx.pop = { text: w.name, colour: w.colour, age: 0, ms: tail ? 0 : ms };
  fx.comboAge = 0;
  if (w.worth === 1) fx.cheer = 20;
  const x = LANE_X + lane * LANE_W + LANE_W / 2, p = (2 + lane) * 16;
  burst(x, HIT_Y, [p + 4, p + 3, p + 2, p + 1], w.worth === 1 ? 10 : 5, { speed: 1.8, life: 18, gravity: 0.08, angle: -PI / 2, spread: PI });
  blip(tail ? 'shine' : 'tick');
}

export function missFx(lane) {
  fx.pop = { text: MISS.name, colour: MISS.colour, age: 0, ms: 0 };
  fx.sad = 40; fx.cheer = 0;
  shake(1, 5);
  blip('miss');
}

export function stepFx() {
  for (let l = 0; l < 4; l++) if (fx.flash[l] > 0) fx.flash[l]--;
  if (fx.pop && ++fx.pop.age > 40) fx.pop = null;
  fx.comboAge++;
  if (fx.cheer > 0) fx.cheer--;
  if (fx.sad > 0) fx.sad--;
}

// 1 exactly on each beat, falling away to 0 just before the next: an "ease out".
// It needs no memory: give it the beat and it tells you how bright to be.
export function pulse(beat) {
  const f = beat - flr(beat);
  return (1 - f) * (1 - f);
}

export function drawPop() {
  const p = fx.pop;
  if (!p) return;
  const rise = ease(min(1, p.age / 8), 'out') * 6;
  const x = LANE_X + 48 - flr(textw(p.text) / 2), y = 92 - rise;
  print(p.text, x, y, p.colour, { shadow: 0 });
  // a hint about which way you were off, once you are outside PERFECT
  if (abs(p.ms) > 35) {
    const word = p.ms < 0 ? 'EARLY' : 'LATE';
    print(word, LANE_X + 48 - flr(textw(word, { font: 'small' }) / 2), y + 10, 3, { font: 'small' });
  }
}
`;

export const BACKDROP = String.raw`
// backdrop.js: the night sky behind every screen. It keeps time.
//
// Palette 1 belongs to this file. Every frame it is repainted from two
// things the music gives us:
//
//   which BAR we are in   picks two of the colour moods and blends
//                         from one to the next as the bar goes by
//   how far into the BEAT brightens everything a little, most on the beat
//
// Nothing here is "triggered". The colours are a function of the beat,
// so after a pause, a seek or a slow frame they are right at once.

import { pulse } from './fx.js';

// [sky top, sky middle, sky low, horizon glow, far hills, near hills], each red, green, blue 0-31
const MOODS = [
  [[2, 2, 6], [3, 4, 9], [5, 5, 12], [10, 7, 14], [4, 5, 11], [2, 3, 6]],       // night blue
  [[5, 2, 7], [8, 3, 10], [12, 5, 11], [20, 9, 10], [7, 4, 10], [3, 2, 6]],     // plum dusk
  [[1, 4, 7], [2, 7, 10], [3, 10, 12], [8, 15, 13], [3, 7, 10], [1, 4, 6]],     // sea green
  [[6, 2, 5], [10, 3, 7], [14, 5, 9], [22, 10, 9], [9, 4, 8], [4, 2, 5]],       // ember
];
const GLOW = [1, 2, 3, 6, 2, 1];     // how much each slot brightens on a beat

// 26 stars at fixed places, from a tiny "random" recipe so they are the same every time.
const STARS = [];
let seed = 7;
for (let i = 0; i < 26; i++) {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  const x = seed % 240;
  seed = (seed * 1103515245 + 12345) % 2147483648;
  STARS.push({ x, y: seed % 84 });
}

export function paintSky(beat) {
  const bar = flr(beat / 4), into = beat / 4 - bar;
  const n = MOODS.length;
  const a = MOODS[((bar % n) + n) % n], b = MOODS[(((bar + 1) % n) + n) % n];
  // hold the bar's own mood for its first half, then slide to the next one
  const k = ease(clamp(into * 2 - 1, 0, 1), 'inout');
  const p = pulse(beat);
  for (let s = 0; s < 6; s++) {
    const g = p * GLOW[s];
    setpal(1, s + 1, min(31, lerp(a[s][0], b[s][0], k) + g), min(31, lerp(a[s][1], b[s][1], k) + g), min(31, lerp(a[s][2], b[s][2], k) + g * 0.6));
  }
}

/** Draw the sky, the moon, the stars and the hills. scroll moves the hills (pixels). */
export function drawBackdrop(beat, scroll) {
  paintSky(beat);
  rectfill(0, 0, W, 40, 17);
  rectfill(0, 40, W, 34, 18);
  rectfill(0, 74, W, 28, 19);
  rectfill(0, 102, W, 58, 20);
  // two thin stripes soften each join, the way old consoles faked a gradient
  for (const [y, c] of [[36, 18], [70, 19], [98, 20]]) { rectfill(0, y, W, 1, c); rectfill(0, y + 2, W, 1, c); }
  const p = pulse(beat);
  STARS.forEach((s, i) => pset(s.x, s.y, (flr(beat) + i) % 5 === 0 ? 23 : 25));
  circ(208, 58, 12 + p * 3, 20);                 // a ring round the moon that breathes with the beat
  circfill(208, 58, 10, 26);
  circfill(204, 55, 2, 27); circfill(211, 62, 3, 27);
  clip(0, 104, W, 56);                           // the hills only cover the bottom of the screen
  layer(0, { x: scroll * 0.3, wrap: true });
  rectfill(0, 128, W, 32, 21);
  layer(1, { x: scroll, wrap: true });
  clip();
}
`;

export const HIGHWAY = String.raw`
// highway.js: draws the four tracks and everything on them.
//
// The whole picture comes from ONE number, the song time "now" (seconds).
// A note's y is noteY(its time, now, speed). The sleepers across the
// tracks are the beats themselves: beat b is at noteY(b * 60 / bpm, ...).
// Draw the same "now" twice and you get the same picture twice, which
// is why a paused game can redraw for ever without anything creeping.

import { LANES, LANE_X, LANE_W, HIT_Y, noteY, beatToSecs, secsToBeat } from './timing.js';
import { run } from './judge.js';
import { fx } from './fx.js';
import { lanes, drawHint } from './lanes.js';

const NOTE = 1, RING = 4;      // tiles in the ART tab (each picture is 3 tiles wide)
const SPENT = 8;               // the grey palette for a note that was missed

export function drawHighway(now, speed, bpm) {
  const right = LANE_X + LANES * LANE_W;
  for (let l = 0; l < LANES; l++) {
    const x = LANE_X + l * LANE_W, p = (2 + l) * 16;
    rectfill(x, 0, LANE_W, H, l % 2 ? 14 : 1);
    if (fx.flash[l] > 0) rectfill(x, HIT_Y - fx.flash[l] * 6, LANE_W, fx.flash[l] * 6, p + 5);   // a glow that shrinks back to the line
    if (lanes.down[l]) rectfill(x, HIT_Y - 6, LANE_W, 12, p + 5);
  }
  // sleepers: one per beat, a brighter one on the first beat of each bar
  const top = secsToBeat(now + HIT_Y / speed, bpm);
  for (let b = max(0, ceil(secsToBeat(now - 30 / speed, bpm))); b <= top; b++) {
    const y = flr(noteY(beatToSecs(b, bpm), now, speed));
    rectfill(LANE_X, y, LANES * LANE_W, 1, b % 4 === 0 ? 15 : 8);
  }
  for (let l = 1; l < LANES; l++) rectfill(LANE_X + l * LANE_W, 0, 1, H, 8);
  rectfill(LANE_X - 2, 0, 2, H, 15); rectfill(right, 0, 2, H, 15);

  for (let l = 0; l < LANES; l++) {
    const x = LANE_X + l * LANE_W;
    spr(RING, x, HIT_Y - 4, { w: 3, pal: 2 + l });
    if (fx.flash[l] > 4) spr(NOTE, x, HIT_Y - 4, { w: 3, pal: 2 + l });
    drawHint(l, H - 12);
  }

  for (const n of run.notes) {
    let y = noteY(n.t, now, speed);
    if (y < -8) break;                             // notes are in time order: the rest are higher still
    const x = LANE_X + n.lane * LANE_W;
    const pal = n.state === 3 ? SPENT : 2 + n.lane;
    if (n.len) {
      const y2 = noteY(n.t2, now, speed);
      if (y2 > H + 8 || (n.state === 2)) continue;
      if (n.state === 1) y = HIT_Y;                // while it is held, its head waits on the line
      const body = pal * 16;
      rectfill(x + 5, y2, 14, max(0, y - y2), body + 6);
      rectfill(x + 9, y2, 6, max(0, y - y2), body + (n.state === 1 ? 4 : 2));
      spr(NOTE, x, flr(y2) - 4, { w: 3, pal });
      spr(NOTE, x, flr(y) - 4, { w: 3, pal });
    } else if (n.state !== 2 && y < H + 8) {
      spr(NOTE, x, flr(y) - 4, { w: 3, pal });
    }
  }
}
`;

export const HUD = String.raw`
// hud.js: the numbers either side of the tracks, and Pip.

import { run, scoreNow, accNow } from './judge.js';
import { fx, pulse } from './fx.js';
import { session, MODE_NAMES } from './session.js';

const OWL = 64, OWL_BOB = 67, OWL_CHEER = 70, OWL_SAD = 73;

// Pip nods on the beat. Which picture to show is read off the clock, not a timer.
export function drawPip(x, y, beat, scale = 2) {
  const tile = fx.sad > 0 ? OWL_SAD : fx.cheer > 0 ? OWL_CHEER : beat - flr(beat) < 0.5 ? OWL_BOB : OWL;
  spr(tile, x, y, { w: 3, h: 3, scale });
}

export function drawHud(beat, len) {
  const s = session.song, small = { font: 'small' };
  print(s.title.toUpperCase(), 4, 4, 2, small);
  print(session.level.toUpperCase() + (session.mode === 'play' ? '' : session.mode === 'watch' ? '  WATCH' : '  3/4'), 4, 12, 6, small);
  print('SCORE', 4, 30, 3, small);
  print(String(scoreNow()).padStart(7, '0'), 4, 38, 2);
  print('COMBO', 4, 56, 3, small);
  // the combo number jumps up a little each time it grows, and settles
  const jump = fx.comboAge < 6 ? 3 - flr(fx.comboAge / 2) : 0;
  if (run.combo > 1) print(String(run.combo), 4, 64 - jump, run.combo >= 50 ? 6 : 2, 2);
  print('ACCURACY', 4, 88, 3, small);
  print((accNow() * 100).toFixed(1) + '%', 4, 96, 2);

  // steam gauge: turns red when nearly empty; beats on the beat when full
  print('STEAM', 176, 4, 3, small);
  panel(176, 11, 60, 8, 0, 15);
  const w = flr(run.health * 56);
  rectfill(178, 13, w, 4, run.health < 0.25 ? 4 : run.health >= 1 ? 6 : 7);
  if (run.noFail) print('NO FAIL', 176, 22, 3, small);
  // how far through the song we are
  rectfill(176, 34, 60, 2, 8);
  rectfill(176, 34, clamp(flr(60 * beat / len), 0, 60), 2, 6);
  drawPip(182, 92, beat);
}
`;

export const PAUSE = String.raw`
// ui/pause.js: stopping a song and getting back into it.
//
// Stopping is easy: remember the beat, stop the music. Coming back is
// the interesting half. The clock is set FOUR BEATS before the place we
// stopped and runs up to it in silence while a 3-2-1 counts down; the
// notes slide back up the screen and come down again, so the player can
// find the pulse. When the count reaches the remembered beat the music
// is told to start from exactly there with musicpos(beat). Notes that
// were already hit stay hit: they are data, not moving objects.

import { clock, startClock, stopClock } from '../clock.js';
import { beatToSecs } from '../timing.js';
import { dropHolds } from '../judge.js';
import { fx } from '../fx.js';
import { scenes } from '../session.js';
import { centre, pad, readPad, tapped } from '../ui.js';

const ITEMS = ['Carry on', 'Start again', 'Song list'];
const COUNT_BEATS = 4;

export const pause = { open: false, at: 0, pick: 0, counting: false, last: 0 };

export function openPause() {
  pause.open = true; pause.pick = 0;
  pause.at = max(0, clock.beat);
  dropHolds();
  fx.pop = null;
  stopClock();
  sfx('back', 7);
}

/** Returns 'restart' or 'quit' when the player picks one; otherwise nothing. */
export function updatePause() {
  readPad();
  if (pad.up) { pause.pick = (pause.pick + 2) % 3; sfx('move', 7); }
  if (pad.down) { pause.pick = (pause.pick + 1) % 3; sfx('move', 7); }
  let go = pad.ok || btnp('start');
  for (let i = 0; i < 3; i++) if (tapped(70, 62 + i * 16, 100, 14)) { pause.pick = i; go = true; }
  if (pad.back) { pause.pick = 0; go = true; }
  if (!go) return '';
  pause.open = false;
  if (pause.pick === 1) return 'restart';
  if (pause.pick === 2) return 'quit';
  // carry on: the clock starts four beats early and counts back in
  startClock(clock.song, clock.bpm, clock.len, beatToSecs(COUNT_BEATS, clock.bpm), pause.at);
  pause.counting = true; pause.last = 0;
  return '';
}

/** While counting back in: how many beats are left (3, 2, 1), or 0 once the music is back. */
export function countIn() {
  if (!pause.counting) return 0;
  const left = ceil((clock.startAt - clock.secs) * clock.bpm / 60);
  if (left <= 0) { pause.counting = false; return 0; }
  if (left !== pause.last && left < COUNT_BEATS) sfx('count', 7);
  pause.last = left;
  return min(3, left);
}

export function drawPause() {
  panel(60, 36, 120, 80, 1, 6);
  centre('PAUSED', 44, 6);
  ITEMS.forEach((name, i) => {
    const on = i === pause.pick;
    if (on) rectfill(70, 62 + i * 16, 100, 13, 8);
    centre(name, 65 + i * 16, on ? 2 : 3);
  });
}
`;

export const PLAY = String.raw`
// scenes/play.js: one song, from "ready" to the last note.
//
// The order inside update() matters, and it is the order of cause and effect:
//
//   1. tickClock()   find out what time it is in the song
//   2. sweep(now)    notes that are now too late become misses
//   3. press/release what the player did this frame, judged against "now"
//
// "now" is the clock's time minus the player's offset: if this player's
// taps arrive 40 ms late (wireless pad, TV, slow speakers), then what
// they just did belongs to the song as it was 40 ms ago.

import { clock, startClock, tickClock, stopClock } from '../clock.js';
import { options, noteSpeed } from '../options.js';
import { chartOf, prepare } from '../songs.js';
import { lanes, readLanes, device } from '../lanes.js';
import { run, newRun, press, release, sweep, result } from '../judge.js';
import { fx, resetFx, stepFx, drawPop } from '../fx.js';
import { drawBackdrop } from '../backdrop.js';
import { drawHighway } from '../highway.js';
import { drawHud } from '../hud.js';
import { session, scenes } from '../session.js';
import { pause, openPause, updatePause, drawPause, countIn } from '../ui/pause.js';
import { centre, button, tapped } from '../ui.js';
import { keepBest } from '../scores.js';
import { LANES } from '../timing.js';

const LEAD_IN = 1.5;       // seconds of "ready" before the song's first beat
const END_FRAMES = 70;     // how long CLEAR or the fail banner stays up

export const play = {
  ending: 0,               // frames since the song ended (0 = still playing)
  count: 0,

  init() {
    const s = session.song, slow = session.mode === 'practice';
    const bpm = slow ? s.slow : s.bpm;
    newRun(prepare(chartOf(s.id, session.level), bpm), session.level, session.mode === 'watch', session.mode !== 'play');
    resetFx();
    musicvol(1);
    // the practice song has the same notes and patterns, only a lower bpm
    startClock(slow ? s.id + ' slow' : s.id, bpm, s.beats, LEAD_IN);
    this.ending = 0; this.count = 0;
    pause.open = false; pause.counting = false;
  },

  update() {
    if (pause.open) {
      const pick = updatePause();
      if (pick === 'restart') this.init();
      if (pick === 'quit') scene(scenes.select, 'fade');
      return;
    }
    if (this.ending) { this.finish(); return; }
    const pauseTap = device() === 'touch' && tapped(218, 22, 20, 12);
    if (btnp('start') || pauseTap) { openPause(); return; }

    tickClock();
    this.count = countIn();
    const now = clock.secs - options.offset / 1000;
    readLanes(pauseTap);
    sweep(now);
    if (!run.auto) {
      for (let l = 0; l < LANES; l++) {
        if (lanes.hit[l]) press(l, now);
        if (lanes.up[l]) release(l, now);
      }
    }
    stepFx();
    watch('song beat', clock.beat.toFixed(2));
    watch('clock drift ms', clock.drift.toFixed(1));

    if (run.failed || clock.over || clock.beat >= clock.len) {
      this.ending = 1;
      stopClock();
      sfx(run.failed ? 'fail' : 'clear', 7);
      if (run.failed) shake(4, 20);
    }
  },

  // The banner shows for a moment, then the result is saved and the results screen opens.
  finish() {
    stepFx();
    if (++this.ending < END_FRAMES) return;
    const r = result();
    r.isBest = session.mode === 'play' && !r.failed && keepBest(session.song.id, session.level, { score: r.score, grade: r.grade, acc: r.acc, full: r.full });
    session.result = r;
    scene(scenes.results, 'fade');
  },

  draw() {
    const now = clock.secs - options.offset / 1000;
    drawBackdrop(clock.beat, clock.beat * 8);
    drawHighway(now, noteSpeed(), clock.bpm);
    drawHud(clock.beat, clock.len);
    drawPop();
    particles();
    if (device() === 'touch' && !this.ending) button('II', 218, 22, 20, false);
    if (!clock.live && !pause.open && !this.count) centre('READY', 60, 6, { scale: 2, shadow: 0 });
    if (this.count) centre(String(this.count), 52, 6, { scale: 3, shadow: 0 });
    if (this.ending) {
      const y = 60 - ease(min(1, this.ending / 20), 'back') * 8;
      const text = run.failed ? 'OFF THE RAILS' : 'ARRIVED!';
      rectfill(0, y - 6, W, 28, 0);
      centre(text, y, run.failed ? 4 : 6, { scale: 2 });
    }
    if (pause.open) drawPause();
  },
};
scenes.play = play;
`;
