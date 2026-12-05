// =====================================================================
//  homestead-code-core.js: the game's own code files, part 1 (the backbone)
// ---------------------------------------------------------------------
//  "Puddlewick" is written as about forty small files, the way you
//  would write it in the CODE tab. Here they are kept as text. This
//  part has the files everything else leans on:
//     main.js      starts the game
//     state.js     the one saved "game" object and a fresh one
//     rng.js       random numbers you can replay: hash(seed, day, ...)
//     clock.js     minutes, days and seasons, decoupled from frames
//     weather.js   tomorrow's weather from the seed; drawing rain
//     light.js     the season's colours and the evening tint
//     input.js     keyboard, gamepad and mouse folded together
//     fx.js        floating words, banners, the soft sounds
//     save.js      packing, versions and migrating old saves
//
//  String.raw keeps backslashes exactly as typed. Game code in here must
//  not use backticks or dollar-brace, which would end or break the text.
// =====================================================================

export const MAIN = String.raw`
// main.js: every game starts here.
//
// Puddlewick is a farm and shop game. The files, one job each:
//   state.js      the saved game            save.js      packing it small, old versions
//   clock.js      minutes, days, seasons    weather.js   rain from a seed
//   rng.js        replayable randomness     light.js     season colours, dusk
//   input.js      keys, pad and mouse       fx.js        floating words, sounds
//   world.js      the four maps, exits      farm.js      soil, crops and objects on tiles
//   crops.js      how a crop grows          machines.js  jam pot and cheese press
//   animals.js    hens and goats            fishing.js   the pond
//   items.js      the bag                   shop.js      prices, buying, selling
//   villagers.js  timetables and talking    paths.js     how they find their way
//   goals.js      board, log, unlocks       night.js     what happens while you sleep
//   hero.js       walking                   tools.js     "what is in front of me?"
//   ui/*.js       menus                     scenes/*.js  title, how to play, play, night, year
//   data/*.json   every fact: items, crops, recipes, shops, villagers...
//
// A scene is an object with init(), update() and draw(). scene(x) hands
// the game loop to one of them, so this file has almost nothing to do.

import { scenes } from "./state.js";
import "./scenes/title.js";
import "./scenes/howto.js";
import "./scenes/play.js";
import "./scenes/night.js";
import "./scenes/year.js";
import { setupWorld } from "./world.js";
import { rememberColours } from "./light.js";

function init() {
  font("big");
  collidelayers(0, 1);     // water is on layer 0, everything else you bump into on layer 1
  rememberColours();
  setupWorld();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the one object that knows how the farm is going.
//
// EVERYTHING worth keeping lives in "game". Other files import it and
// read or change it. Nothing else is remembered between play sessions,
// which is what makes saving possible at all: save.js only has to deal
// with this one object.
//
// Things that are NOT here on purpose: where the villagers are (worked
// out from the clock), where the animals stand (it does not matter),
// particles, menus. If you can work it out again, do not save it.

import recipes from "./data/recipes.json";

export const TS = 16;            // one big tile, in pixels
export const SLOTS = 24;         // bag size; the first HOTBAR of them are the bar on screen
export const HOTBAR = 8;
export const STACK = 99;         // how many of one thing fit in a slot
export const FARM_W = 30;      // the farm map, in big tiles
export const FARM_H = 20;

export const game = {};
export const scenes = {};        // each scene file adds itself here, so scenes never import each other

export function fresh(seed) {
  const slots = new Array(SLOTS).fill(null);
  slots[0] = { id: "hoe", n: 1 };
  slots[1] = { id: "can", n: 1 };
  slots[2] = { id: "radish_seed", n: 6 };
  return {
    seed,                          // every "random" thing in this farm's life comes from this number
    day: 0,                        // days since the start: season and year are worked out from it
    tod: 360,                      // time of day in minutes; 360 is 6:00 in the morning
    coins: 60,
    map: "farm", x: 51, y: 70, dir: "down",
    slots, sel: 0,
    soil: new Array(FARM_W * FARM_H).fill(0),   // per farm tile: 0 grass, 1 tilled, 2 tilled and wet
    crops: {},                     // tile index -> { kind, stage, age }
    objs: {},                      // tile index -> { k: "fence" | "sprinkler" | "pot" | "press", item, at }
    bin: [],                       // waiting to be sold overnight: { id, n }
    trough: 2,                     // hay in the trough
    animals: [],                   // { k, name, joy, ready, pet }
    glut: {},                      // item -> how much of it the town has had lately (see shop.js)
    friends: {},                   // villager -> { p: points, talked, gifted, got: gifts received }
    done: [],                      // board requests finished
    log: {},                       // item -> how many you have ever had (the collection log)
    recipes: recipes.filter((r) => r.start).map((r) => r.id),
    forage: {},                    // map -> [{ x, y, id }] lying on the ground today
    stats: { earned: 0, picked: 0, shipped: 0, gifts: 0, caught: 0 },
    yearSeen: 0,                   // the last year whose review has been shown
  };
}

export function newGame(seed) {
  for (const key in game) delete game[key];
  Object.assign(game, fresh(seed));
}

newGame(1);
`;

export const RNG = String.raw`
// rng.js: random numbers you can ask for again.
//
// rnd() gives a different number every time, so it cannot answer "will
// it rain on day 12?" the same way twice. A HASH can: it stirs a few
// whole numbers into one number between 0 and 1, and the same numbers
// in always give the same number out.
//
//   hash(game.seed, day, 77)       tomorrow's weather: no list of days is stored
//   hash(game.seed, day, tileX)    what lies on the ground at a spot today
//
// The third number is a "salt": a made-up constant per use, so that the
// weather and the forage on the same day do not move together.

function stir(h) {
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

export function hash(a, b = 0, c = 0) {
  return stir((stir((stir((a + 0x9e3779b9) | 0) + b) | 0) + c) | 0) / 4294967296;
}

// a whole number from 0 to n - 1
export function hashInt(n, a, b, c) {
  return flr(hash(a, b, c) * n);
}

// text -> a number, so names can be salts: hash(seed, day, salt("oda"))
export function salt(text) {
  let n = 7;
  for (let i = 0; i < text.length; i++) n = (n * 31 + text.charCodeAt(i)) | 0;
  return n;
}

// pick from [[thing, weight], ...] with a number r from 0 to 1
export function weighted(pairs, r) {
  let total = 0;
  for (const p of pairs) total += p[1];
  let at = r * total;
  for (const p of pairs) { at -= p[1]; if (at < 0) return p[0]; }
  return pairs[0][0];
}
`;

export const CLOCK = String.raw`
// clock.js: game time, kept apart from frames.
//
// The console calls update() 60 times a second. Game time is something
// else: minutes that pile up at a SPEED we choose.
//
//   speed 1    walking about: one game minute every FRAMES_PER_MINUTE frames
//   speed 0    a menu is open, someone is talking: time stands still
//   speed 90   asleep: the night goes by in a couple of seconds
//
// advance() is the only place time moves. Everything else asks the clock
// (season(), timeText(), now()) and never counts frames of its own.
//
// A day runs from 6:00 (360) to midnight (1440). Minutes after midnight
// just keep counting (1500 is 1:00 the next morning) until the night
// step in night.js adds one to game.day and puts tod back to 360.

import { game } from "./state.js";

export const FRAMES_PER_MINUTE = 7;    // 18 game hours x 60 x 7 frames = 126 seconds for a whole day
export const DAY_START = 360;          // 6:00
export const MIDNIGHT = 1440;
export const DAYS_PER_SEASON = 7;      // a "week" stands in for a month, so a season is about 15 minutes
export const SEASON_NAMES = ["Spring", "Summer", "Autumn", "Winter"];

export const clock = { speed: 1, acc: 0 };

// Move time on by one frame's worth. Returns how many whole minutes went by.
export function advance() {
  clock.acc += clock.speed;
  let minutes = 0;
  while (clock.acc >= FRAMES_PER_MINUTE) {
    clock.acc -= FRAMES_PER_MINUTE;
    game.tod++;
    minutes++;
  }
  return minutes;
}

// One number for "this exact minute", across days. Machines store the
// minute they will be done and compare it with this.
export const now = () => game.day * MIDNIGHT + game.tod;

export const season = (day = game.day) => flr(day / DAYS_PER_SEASON) % 4;
export const dayOfSeason = (day = game.day) => (day % DAYS_PER_SEASON) + 1;
export const year = (day = game.day) => flr(day / (DAYS_PER_SEASON * 4)) + 1;
export const dateText = (day = game.day) => SEASON_NAMES[season(day)] + " " + dayOfSeason(day);

// 390 -> "6:30am"; minutes past midnight wrap round to the small hours
export function timeText(tod = game.tod) {
  const m = tod % MIDNIGHT, h = flr(m / 60), mins = flr((m % 60) / 10) * 10;   // shown in steps of ten: calmer
  return ((h + 11) % 12 + 1) + ":" + (mins < 10 ? "0" : "") + mins + (h < 12 ? "am" : "pm");
}

// "2h 30m" for the machines
export function spanText(minutes) {
  const h = flr(minutes / 60), m = minutes % 60;
  return (h ? h + "h " : "") + m + "m";
}
`;

export const WEATHER = String.raw`
// weather.js: the sky.
//
// The weather of ANY day is worked out from the farm's seed and the day
// number. Nothing is stored, and a forecast is not a prediction: it is
// the same sum done one day early.
//
// Rain and snow water every tilled tile in the morning (night.js). The
// drawing needs no memory either: every drop's place is worked out from
// its number and the frame count.

import { game } from "./state.js";
import { hash } from "./rng.js";
import { season } from "./clock.js";
import seasons from "./data/seasons.json";

const CLOUD_CHANCE = 0.25;

export function weatherOn(day) {
  if (day === 0) return "sun";                       // a kind first morning, always
  const s = season(day), wet = seasons[s].rain;
  const r = hash(game.seed, day, 77);
  if (r < wet) return s === 3 ? "snow" : "rain";
  return r < wet + CLOUD_CHANCE ? "cloud" : "sun";
}

export const today = () => weatherOn(game.day);
export const isWet = (day = game.day) => { const w = weatherOn(day); return w === "rain" || w === "snow"; };
export const WEATHER_WORDS = { sun: "Sunny", cloud: "Cloudy", rain: "Rain", snow: "Snow" };

export function drawWeather() {
  const w = today(), f = frame();
  if (w === "rain") {
    for (let i = 0; i < 46; i++) {
      const x = (i * 53 + f * 2) % 264 - 12, y = (i * 37 + f * 5) % 172 - 6;
      line(x, y, x - 2, y + 5, 9);
    }
  } else if (w === "snow") {
    for (let i = 0; i < 40; i++) {
      const y = (i * 41 + f * (0.4 + (i % 3) * 0.2)) % 166 - 3;
      const x = (i * 67) % 240 + sin(f / 40 + i) * 6;
      pset(x, y, 2);
    }
  }
}
`;

export const LIGHT = String.raw`
// light.js: the season's colours and the evening.
//
// The land (grass, soil, water, tree tops) is all drawn with palette 1.
// A season is nothing but 15 new colours for that palette, read from
// data/seasons.json: autumn turns every tree orange without one tile
// being redrawn.
//
// On top of that, palettes 1 to 6 are dimmed toward blue as the evening
// comes. Doing this every frame would be 90 setpal calls a frame for
// nothing, so it only happens when the answer could have changed (a
// "dirty key": hour, map, season and weather stuck together as text).

import { game } from "./state.js";
import { season } from "./clock.js";
import { today } from "./weather.js";
import { MAPS } from "./world.js";
import seasons from "./data/seasons.json";

const TINTED = [1, 2, 3, 4, 5, 6];
const DUSK_FROM = 17 * 60, NIGHT_AT = 21 * 60;
const NIGHT = [0.55, 0.6, 0.85];
const INDOORS = [1, 0.97, 0.9];
const GREY = [0.86, 0.9, 0.96];           // a wet day

const saved = [];       // saved[palette][slot] = [r, g, b], undimmed
let key = "";

export function rememberColours() {
  for (const p of TINTED) {
    saved[p] = [];
    for (let s = 0; s < 16; s++) saved[p][s] = getpal(p, s);
  }
  key = "";
}

function hex(text, i) { return parseInt(text.slice(i, i + 2), 16) >> 3; }

export function tintNow() {
  if (MAPS[game.map].indoors) return INDOORS;
  const base = today() === "rain" || today() === "snow" ? GREY : [1, 1, 1];
  const k = clamp((game.tod - DUSK_FROM) / (NIGHT_AT - DUSK_FROM), 0, 1);
  return [lerp(base[0], NIGHT[0], k), lerp(base[1], NIGHT[1], k), lerp(base[2], NIGHT[2], k)];
}

// Call once per frame from draw(). Cheap unless something changed.
export function applyLight(force) {
  const k = [flr(game.tod / 10), game.map, season(), today()].join("|");
  if (k === key && !force) return;
  key = k;
  seasons[season()].land.forEach((h, i) => { saved[1][i + 1] = [hex(h, 1), hex(h, 3), hex(h, 5)]; });
  const t = tintNow();
  for (const p of TINTED) {
    for (let s = 1; s < 16; s++) setpal(p, s, saved[p][s][0] * t[0], saved[p][s][1] * t[1], saved[p][s][2] * t[2]);
  }
}
`;

export const INPUT = String.raw`
// input.js: three ways to play, one set of answers.
//
//                keyboard / gamepad          mouse
//   walk         D-pad                       (still the D-pad)
//   use / talk   {A} on the tile you face    click a tile next to you
//   bag          {B}                         right click
//   hotbar       {L} {R}                     wheel, or click a slot
//   menus        D-pad, {A}, {B}             point, click, right click, wheel
//
// Whoever was used last decides which hints are shown and whether the
// target square follows the pointer or the farmer's nose. Menus never
// ask "is this a mouse?": they call ok(), back() and over() below.

export const inp = { mouse: false, x: 0, y: 0 };

const BUTTONS = ["left", "right", "up", "down", "a", "b", "l", "r", "start", "select"];
let lastX = -1, lastY = -1;
const held = {};

export function readInput() {
  const m = mouse();
  if (m.inside && (m.x !== lastX || m.y !== lastY || mbtn(0) || mbtn(1) || mwheel() !== 0)) inp.mouse = true;
  for (const b of BUTTONS) if (btnp(b)) inp.mouse = false;
  lastX = m.x; lastY = m.y;
  inp.x = m.x; inp.y = m.y;
  for (const b of BUTTONS) held[b] = btn(b) ? (held[b] || 0) + 1 : 0;
}

// A D-pad press that repeats when held: once at first, then every 6 frames after a pause.
export function tap(b) {
  const h = held[b] || 0;
  return h === 1 || (h > 20 && h % 6 === 0);
}

// Is the pointer over this box of the screen?
export function over(x, y, w, h) {
  return inp.mouse && inp.x >= x && inp.y >= y && inp.x < x + w && inp.y < y + h;
}

export const ok = () => btnp("a");
export const back = () => btnp("b") || mbtnp(1);
export const clicked = (x, y, w, h) => mbtnp(0) && over(x, y, w, h);

// "{A} Water" on keys and pad, "Click: Water" with the mouse
export function hint(word) {
  return (inp.mouse ? "Click: " : "{A} ") + word;
}
`;

export const FX = String.raw`
// fx.js: the small soft things that make an action feel done.
//
// Cosy feedback is the same idea as action-game feedback with the
// numbers turned down: a short bell instead of a crunch, six particles
// instead of thirty, a word that floats up instead of a screen shake.
// Every action in the game ends in one call to something here.

import { ITEM, iconTile } from "./items.js";

const floats = [];     // words rising from a place in the world
let banner = null;     // one line at the top of the screen

export function snd(name) { sfx(name); }

// "+1 Radish" over the farmer's head
export function floatText(text, x, y, c = 2, icon = null) {
  // stack them so two pickups at once do not print over each other
  const busy = floats.filter((f) => f.age < 14).length;
  floats.push({ text, x, y: y - busy * 9, c, icon, age: 0 });
}

export function gotItem(id, n, x, y) {
  floatText("+" + n + " " + ITEM[id].name, x, y, 2, id);
}

export function toast(text, frames = 150) {
  banner = { text, left: frames, age: 0 };
}

export function puff(x, y, colours, count = 6) {
  burst(x, y, colours, count, { speed: 0.7, life: 22, gravity: 0.02, size: 1 });
}

export function updateFx() {
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.age++;
    f.y -= 0.35;
    if (f.age > 60) floats.splice(i, 1);
  }
  if (banner) { banner.age++; if (--banner.left <= 0) banner = null; }
}

// in the world: call while the camera is set
export function drawFloats() {
  for (const f of floats) {
    const w = textw(f.text, { font: "small" }), x = flr(f.x - w / 2), y = flr(f.y);
    if (f.icon) spr(iconTile(ITEM[f.icon].icon), x - 10, y - 2, { w: 2, h: 2, scale: 0.5 });
    print(f.text, x, y, f.age > 48 ? 3 : f.c, { font: "small", shadow: 1 });
  }
}

// on the screen: call after camera()
export function drawToast() {
  if (!banner) return;
  const w = textw(banner.text) + 12;
  // slide down from the top, and back up at the end
  const k = min(1, banner.age / 10, banner.left / 10);
  const y = -14 + ease(k, "out") * 34;
  panel(flr((W - w) / 2), flr(y), w, 13, 1, 14);
  print(banner.text, flr((W - w) / 2) + 6, flr(y) + 3, 2);
}

export function clearFx() { floats.length = 0; banner = null; }
`;

export const SAVE = String.raw`
// save.js: the save file. Small, versioned, and old ones still load.
//
// THREE jobs:
//
// 1. PACK. "game" is easy to work with but wasteful to store: 600 soil
//    numbers, most of them 0, and every crop spelling out "kind",
//    "stage" and "age". pack() squeezes it:
//      soil    run-length text: "0x212 1x3 2x5 ..." becomes "a212b3c5"
//      crops   [tile, crop number, stage, age] instead of an object
//      slots   [id, n] or 0
//    unpack() is the exact opposite. A year-long farm fits in about 2 KB.
//
// 2. VERSION. Every save carries "v". When the shape of the save
//    changes, VERSION goes up by one and ONE function is added to
//    MIGRATE that turns the old shape into the new one.
//
// 3. MIGRATE. Loading runs the steps in order: a v1 save goes through
//    1 -> 2 and then 2 -> 3. Each step only needs to know its own two
//    versions, so old steps are never rewritten.
//
// History of this file's format:
//    v1  gold, items as { id: count }, soil and crops as plain lists
//    v2  coins, a bag of slots, crops keyed by "x,y"
//    v3  packed soil and crops, friends, the log, gluts (now)

import { game, fresh, newGame, SLOTS, FARM_W } from "./state.js";
import crops from "./data/crops.json";

export const VERSION = 3;
const KEY = "farm";
const SOIL_LETTERS = "abc";               // soil value 0, 1, 2

// ---- 1. pack and unpack ----

// [0,0,0,1,1,2] -> "a3b2c1": a letter for the value, then how many in a row
export function packRuns(list) {
  let out = "", i = 0;
  while (i < list.length) {
    let n = 1;
    while (i + n < list.length && list[i + n] === list[i]) n++;
    out += SOIL_LETTERS[list[i]] + n;
    i += n;
  }
  return out;
}

export function unpackRuns(text) {
  const out = [];
  const re = /([abc])(\d+)/g;
  let m;
  while ((m = re.exec(text))) {
    const value = SOIL_LETTERS.indexOf(m[1]);
    for (let i = 0; i < Number(m[2]); i++) out.push(value);
  }
  return out;
}

export function pack(g) {
  const cropNo = (kind) => crops.findIndex((c) => c.id === kind);
  return {
    ...g,
    v: VERSION,
    x: round(g.x), y: round(g.y),
    soil: packRuns(g.soil),
    crops: Object.keys(g.crops).map((i) => { const c = g.crops[i]; return [Number(i), cropNo(c.kind), c.dry ? -1 : c.stage, c.age]; }),
    slots: g.slots.map((s) => (s ? [s.id, s.n] : 0)),
  };
}

export function unpack(d) {
  const g = { ...d };
  delete g.v;
  g.soil = unpackRuns(d.soil);
  g.crops = {};
  for (const [i, no, stage, age] of d.crops) {
    g.crops[i] = stage < 0 ? { kind: crops[no].id, stage: 0, age, dry: true } : { kind: crops[no].id, stage, age };
  }
  g.slots = d.slots.map((s) => (s ? { id: s[0], n: s[1] } : null));
  return g;
}

// ---- 3. migrating ----

export const MIGRATE = {
  // v1 -> v2: "gold" became "coins"; the bag became slots; crops moved from a list to "x,y" keys
  1(d) {
    const slots = Object.keys(d.items || {}).filter((id) => d.items[id] > 0).map((id) => ({ id, n: d.items[id] }));
    while (slots.length < SLOTS) slots.push(null);
    const cropsByKey = {};
    for (const c of d.crops || []) cropsByKey[c.x + "," + c.y] = { kind: c.kind, stage: c.stage, age: c.age };
    const out = { ...d, v: 2, coins: d.gold || 0, slots: slots.slice(0, SLOTS), crops: cropsByKey };
    delete out.gold;
    delete out.items;
    return out;
  },
  // v2 -> v3: soil and crops are packed; crops are keyed by tile number, not "x,y"
  2(d) {
    const byTile = {};
    for (const k of Object.keys(d.crops || {})) {
      const [x, y] = k.split(",").map(Number);
      byTile[y * FARM_W + x] = d.crops[k];
    }
    return pack({ ...d, crops: byTile });
  },
};

// Bring any old save up to date, one version at a time.
export function migrate(d) {
  let data = d;
  while (data && data.v < VERSION) {
    const step = MIGRATE[data.v];
    if (!step) return null;                  // a version we never made: refuse it rather than guess
    data = step(data);
  }
  return data && data.v === VERSION ? data : null;
}

// ---- the three calls the rest of the game uses ----

export function saveGame() {
  save(KEY, pack(game));
}

// Asks the same question loadGame() will, so "Continue" is never offered for a save that cannot load.
export function hasSave() {
  const d = load(KEY);
  return !!d && typeof d.v === "number" && !!migrate(d);
}

// Start from a fresh game and lay the saved values over it: anything a
// save lacks (because it is older than the thing) gets its default.
export function loadGame() {
  const data = migrate(load(KEY));
  if (!data) return false;
  const g = unpack(data);
  newGame(g.seed || 1);
  const base = fresh(g.seed || 1);
  for (const key in g) if (key in base) game[key] = g[key];
  game.stats = { ...base.stats, ...g.stats };
  return true;
}

// How big is it? (shown in the menu, and printed by the tests)
export function saveSize() {
  return JSON.stringify(pack(game)).length;
}
`;
