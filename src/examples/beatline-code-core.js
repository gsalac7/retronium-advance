// =====================================================================
//  beatline-code-core.js: the heart of "Beatline Junction"
// ---------------------------------------------------------------------
//  The game's own code, as text (see beatline.js for how the project is
//  put together). This part holds what every screen shares:
//
//    main.js     starts the game
//    timing.js   beats <-> seconds <-> pixels, the timing windows, the score
//    clock.js    the song clock: frames fill the gaps, the music decides
//    options.js  the player's settings (offset, note speed, hit sounds)
//    scores.js   best score and grade per song and level
//    songs.js    the song list and the twelve charts
//    lanes.js    four lanes from keyboard, gamepad, mouse or finger
//    ui.js       small helpers for menus and text
// =====================================================================

export const MAIN = String.raw`
// main.js: Beatline Junction starts here.
//
// Pip the owl works the night shift in a signal box. Four tracks run
// past the window; lanterns come down them in time with the music, and
// Pip must light each one as it crosses the line. A rhythm game.
//
// The one rule that everything else follows from: THE MUSIC IS THE
// CLOCK. Notes are not objects that move a little each frame. Each one
// has a time, the song has a time, and where a note is drawn (and how
// well it was hit) is worked out fresh from those two numbers. So
// nothing can drift, however slow a frame is.
//
// Follow the imports to find your way:
//
//   timing.js        the maths: beats, seconds, pixels, windows, score
//   clock.js         asks musicpos() where the song is, smooths the answer
//   songs.js         data/songs.json and the charts in data/charts/
//   lanes.js         which button is which lane, for each kind of device
//   judge.js         one play-through: hits, misses, holds, combo, health
//   fx.js            lane flashes, the PERFECT pop-up, hit sounds
//   backdrop.js      the night sky that pulses on beats and shifts on bars
//   highway.js       draws the four tracks and the notes on them
//   hud.js           score, combo, the steam gauge, Pip
//   options.js / scores.js   what is saved between visits
//   ui.js            menu helpers
//   ui/pause.js      the pause menu and the count back in
//   scenes/          title, howto, select, play, results, calibrate

import { title } from './scenes/title.js';
import './scenes/howto.js';
import './scenes/select.js';
import './scenes/play.js';
import './scenes/results.js';
import './scenes/calibrate.js';
import { loadOptions } from './options.js';

function init() {
  font('big');
  loadOptions();
  scene(title);
}
`;

export const TIMING = String.raw`
// timing.js: the maths of a rhythm game, with no drawing and no state.
//
// Three units keep turning into each other:
//
//   beats     what the chart is written in (beat 12.5, a hold 1.5 long)
//   seconds   what the clock gives and what the player's hands live in
//   pixels    where a note is on the screen
//
//   seconds = beats * 60 / bpm          (at 120 bpm a beat is 0.5 s)
//   pixels  = seconds * speed           (speed is in pixels per second)

export const LANES = 4;
export const LANE_X = 72;      // left edge of the four tracks
export const LANE_W = 24;
export const HIT_Y = 130;      // the line a note is on at the moment it should be hit

export function beatToSecs(beat, bpm) { return beat * 60 / bpm; }
export function secsToBeat(secs, bpm) { return secs * bpm / 60; }

// Where a note is drawn: a PURE function of two times. No "y += speed".
// A note due in 1 second at 100 pixels a second is 100 pixels above the line;
// at its own time it is exactly on it; after that the number goes on growing.
export function noteY(noteSecs, songSecs, speed) {
  return HIT_Y - (noteSecs - songSecs) * speed;
}

// The timing windows, tightest first, in milliseconds either side of the note.
// One frame is 16.7 ms and input is read once a frame, so a window much
// narrower than 17 ms would be a lottery. 35 ms is "within two frames".
export const WINDOWS = [
  { name: 'PERFECT', ms: 35, worth: 1, colour: 6 },
  { name: 'GREAT', ms: 70, worth: 0.7, colour: 7 },
  { name: 'GOOD', ms: 110, worth: 0.4, colour: 9 },
];
export const MISS = { name: 'MISS', ms: 0, worth: 0, colour: 4 };
export const HIT_MS = 110;     // the widest window: beyond this a press does not count for the note
export const TAIL = 2;         // letting go of a hold is judged with windows twice as wide

/** Which window does an error of ms (minus = early, plus = late) fall in? null if none. */
export function judge(ms, stretch = 1) {
  const d = abs(ms);
  for (const w of WINDOWS) if (d <= w.ms * stretch) return w;
  return null;
}

// Accuracy: what you earned out of what you could have earned so far.
export function accuracy(worth, units) { return units ? worth / units : 1; }

// The score always tops out at 1,000,000, whatever the song, so songs can be compared:
// 900,000 for accuracy and 100,000 for the longest unbroken combo.
export function scoreOf(worth, maxCombo, total) {
  if (!total) return 0;
  return round(900000 * worth / total + 100000 * maxCombo / total);
}

export const GRADES = [['S', 0.95], ['A', 0.9], ['B', 0.8], ['C', 0.7], ['D', 0]];
export function gradeOf(acc) {
  for (const [letter, need] of GRADES) if (acc >= need) return letter;
  return 'D';
}
`;

export const CLOCK = String.raw`
// clock.js: what time is it in the song?
//
// The wrong way is to count frames: "60 frames = 1 second". A frame can
// be late (a busy tab, a slow phone), the console then skips drawing or
// drops time on purpose, and the count falls behind the music for good.
//
// The right way is to ask the sound chip. musicpos() reads the audio
// clock, the same one that plays the samples, so it cannot disagree
// with what is heard. But it only moves in small steps, so on its own
// it would make notes shiver. So the clock here does both:
//
//   every frame   secs += 1/60                  smooth, but may drift
//   every frame   pull secs toward musicpos()   so the drift never grows
//
// The music is always right. Frames only fill in between its answers.

const DT = 1 / 60;
const PULL = 0.2;       // how much of the difference is corrected each frame
const SNAP = 0.1;       // more than this far out (seconds): jump, do not glide

export const clock = {
  secs: 0, beat: 0,      // the song's time, in both units
  bpm: 120, len: 0,      // tempo, and the song's length in beats
  song: '',              // the song's name in the MUSIC tab
  live: false,           // has music() been called yet?
  over: false,           // the song has finished
  stopped: true,
  startAt: 0, from: 0,
  drift: 0,              // last difference from the audio clock, in ms (for watch())
};

/**
 * Get ready to play song from beat "from". The clock starts leadIn seconds BEFORE that
 * moment and runs up to it on frames alone; the music comes in when it gets there.
 * That silent run-up is the "ready..." before a song and the count back in after a pause.
 */
export function startClock(song, bpm, len, leadIn, from = 0) {
  music();
  clock.song = song; clock.bpm = bpm; clock.len = len;
  clock.from = from;
  clock.startAt = from * 60 / bpm;
  clock.secs = clock.startAt - leadIn;
  clock.beat = clock.secs * bpm / 60;
  clock.live = false; clock.over = false; clock.stopped = false; clock.drift = 0;
}

export function tickClock() {
  if (clock.stopped || clock.over) return;
  clock.secs += DT;
  if (!clock.live && clock.secs >= clock.startAt - 0.000001) {
    music(clock.song);
    if (clock.from > 0) musicpos(clock.from);     // not from the top: jump the song to the beat
    clock.live = true;
  }
  if (clock.live) {
    const m = musicpos();
    if (!m) clock.over = true;                     // these songs do not loop: no answer means "finished"
    else {
      const err = m.secs - clock.secs;
      clock.drift = err * 1000;
      if (abs(err) > SNAP) clock.secs = m.secs;
      else clock.secs += err * PULL;
    }
  }
  clock.beat = clock.secs * clock.bpm / 60;
}

export function stopClock() {
  clock.stopped = true;
  music();
}
`;

export const OPTIONS = String.raw`
// options.js: the player's settings, kept with save() between visits.

export const SPEEDS = [80, 110, 140, 180];     // note speed in pixels per second
export const options = {
  offset: 0,        // ms: how late this player's taps arrive compared with the music (see scenes/calibrate.js)
  speed: 1,         // which of SPEEDS
  hitSounds: true,
};

export function loadOptions() {
  const o = load('options', null);
  if (!o) return;
  options.offset = clamp(o.offset | 0, -200, 300);
  options.speed = clamp(o.speed | 0, 0, SPEEDS.length - 1);
  options.hitSounds = o.hitSounds !== false;
}
export function saveOptions() { save('options', { ...options }); }
export function noteSpeed() { return SPEEDS[options.speed]; }
`;

export const SCORES = String.raw`
// scores.js: the best result for each song and level, kept with save().
// One object holds them all: { "morning-easy": { score, grade, acc, full }, ... }

let best = null;

function all() {
  if (!best) best = load('best', {}) || {};
  return best;
}
export function bestOf(songId, level) { return all()[songId + '-' + level] || null; }

/** Keep a result if it beats the old one. Returns true when it is a new best. */
export function keepBest(songId, level, result) {
  const key = songId + '-' + level, old = all()[key];
  if (old && old.score >= result.score) return false;
  all()[key] = result;
  save('best', best);
  return true;
}
`;

export const SONGS_FILE = String.raw`
// songs.js: the song list and its charts.
//
// A chart is DATA: a list of { beat, lane, type } (and len for a hold),
// one JSON file per song and level in data/charts/. The game never
// "knows" a song; it only reads the list. To change a chart, edit the
// JSON. (Who wrote them? A script made a first draft from each song's
// tune and drums, then they were tuned by hand. The tutorial tells how.)

import SONGS from './data/songs.json';
import morningEasy from './data/charts/morning-easy.json';
import morningNormal from './data/charts/morning-normal.json';
import morningHard from './data/charts/morning-hard.json';
import harbourEasy from './data/charts/harbour-easy.json';
import harbourNormal from './data/charts/harbour-normal.json';
import harbourHard from './data/charts/harbour-hard.json';
import nightmailEasy from './data/charts/nightmail-easy.json';
import nightmailNormal from './data/charts/nightmail-normal.json';
import nightmailHard from './data/charts/nightmail-hard.json';
import stormEasy from './data/charts/storm-easy.json';
import stormNormal from './data/charts/storm-normal.json';
import stormHard from './data/charts/storm-hard.json';
import { beatToSecs } from './timing.js';

export const songs = SONGS;
export const LEVELS = ['easy', 'normal', 'hard'];
const CHARTS = {
  'morning-easy': morningEasy, 'morning-normal': morningNormal, 'morning-hard': morningHard,
  'harbour-easy': harbourEasy, 'harbour-normal': harbourNormal, 'harbour-hard': harbourHard,
  'nightmail-easy': nightmailEasy, 'nightmail-normal': nightmailNormal, 'nightmail-hard': nightmailHard,
  'storm-easy': stormEasy, 'storm-normal': stormNormal, 'storm-hard': stormHard,
};

export function chartOf(songId, level) { return CHARTS[songId + '-' + level]; }

/**
 * Turn a chart into the notes of one play-through. Beats become seconds HERE, once,
 * with the tempo the song will really be played at. Practice mode plays the same
 * chart with a lower bpm: every note simply lands later, and nothing else changes.
 *   state: 0 waiting, 1 being held, 2 done (hit), 3 done (missed)
 */
export function prepare(chart, bpm) {
  return chart.notes.map((n) => ({
    beat: n.beat, lane: n.lane, len: n.len || 0,
    t: beatToSecs(n.beat, bpm),
    t2: beatToSecs(n.beat + (n.len || 0), bpm),
    state: 0,
  }));
}
`;

export const LANES_FILE = String.raw`
// lanes.js: four lanes, whatever the player is holding.
//
// The lanes run left to right, so the buttons should too:
//
//   keyboard   Z  X  and the left and right arrows  (two fingers of each hand)
//   gamepad    D-pad left, D-pad up (or right, or down), then A and B  (one thumb each side)
//   mouse or a finger: each quarter of the screen's width is a lane
//
// The play screen only ever asks "was lane 2 pressed?": it never
// mentions a button. That is what lets one game serve three devices.

import { LANES, LANE_X, LANE_W } from './timing.js';

const KEYS = [['a'], ['b'], ['left'], ['right']];
const PAD = [['left'], ['up', 'right', 'down'], ['a'], ['b']];
const ALL = ['left', 'right', 'up', 'down', 'a', 'b', 'l', 'r', 'start', 'select'];

let touch = false;       // true while the pointer was the last thing used
let touchLane = -1;      // the lane the pointer went down in (it keeps that lane until it lifts)
const was = [false, false, false, false];
export const lanes = { hit: [false, false, false, false], down: [false, false, false, false], up: [false, false, false, false] };

/** 'touch', 'pad' or 'keys': what to draw the hints for. */
export function device() { return touch ? 'touch' : gamepad() ? 'pad' : 'keys'; }

// Call once a frame from any screen: notices which device was touched last.
export function watchDevice() {
  if (mbtnp()) touch = true;
  else if (ALL.some((b) => btnp(b))) touch = false;
}

export function laneAt(x) { return clamp(flr(x / (W / LANES)), 0, LANES - 1); }

/** Read all four lanes for this frame. block: true if this click was used by a button on screen. */
export function readLanes(block) {
  watchDevice();
  const map = gamepad() ? PAD : KEYS;
  const m = mouse();
  if (mbtnp() && !block) touchLane = laneAt(m.x);
  if (!mbtn()) touchLane = mbtnp() && !block ? touchLane : -1;
  for (let l = 0; l < LANES; l++) {
    const byPointer = touchLane === l;
    lanes.hit[l] = map[l].some((b) => btnp(b)) || (byPointer && mbtnp());
    lanes.down[l] = map[l].some((b) => btn(b)) || (byPointer && mbtn());
    lanes.up[l] = was[l] && !lanes.down[l];
    was[l] = lanes.down[l];
  }
}

// The hint under each lane: a letter or an arrow picture, by device.
// A number is a tile from the ART tab; text is printed.
const HINTS = {
  keys: ['Z', 'X', 8, 9],
  pad: [8, 10, 'A', 'B'],
  touch: [14, 14, 14, 14],
};
export function drawHint(l, y) {
  const h = HINTS[device()][l], x = LANE_X + l * LANE_W + LANE_W / 2;
  if (typeof h === 'number') spr(h, x - 4, y);
  else print(h, x - 2, y, 2);
}
`;

export const UI = String.raw`
// ui.js: little helpers every menu uses.

import { watchDevice, device } from './lanes.js';

export function centre(text, y, c = 2, opts) {
  print(text, flr((W - textw(text, opts)) / 2), y, c, opts);
}

/** Was this box clicked (or tapped) this frame? */
export function tapped(x, y, w, h) {
  if (!mbtnp()) return false;
  const m = mouse();
  return m.inside && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
}

// One place that turns "which button" into "what the player means", so a
// menu reads the same on every device. Call it once at the top of update().
export const pad = { up: false, down: false, left: false, right: false, ok: false, back: false };
export function readPad() {
  watchDevice();
  pad.up = btnp('up'); pad.down = btnp('down');
  pad.left = btnp('left'); pad.right = btnp('right');
  pad.ok = btnp('a') || btnp('start');
  pad.back = btnp('b');
}

/** A footer line of hints. Give the text for buttons; the pointer gets its own words. */
export function footer(text, touchText) {
  const t = device() === 'touch' && touchText ? touchText : text;
  rectfill(0, H - 11, W, 11, 1);
  centre(t, H - 9, 3);
}

/** A small button drawn on screen for the pointer. Returns true when clicked. */
export function button(label, x, y, w, lit) {
  panel(x, y, w, 12, lit ? 8 : 1, lit ? 6 : 15);
  print(label, x + flr((w - textw(label)) / 2), y + 2, lit ? 2 : 3);
  return tapped(x, y, w, 12);
}
`;
