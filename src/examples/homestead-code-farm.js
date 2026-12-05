// =====================================================================
//  homestead-code-farm.js: the game's own code files, part 2 (the land)
// ---------------------------------------------------------------------
//     world.js     the four maps: exits, the camera, big-tile helpers
//     farm.js      soil, crops and objects on tiles, and painting them
//     crops.js     how one crop grows (a state machine from a table)
//     machines.js  jam pot and cheese press (timers by timestamp)
//     animals.js   hens and goats
//     fishing.js   cast, wait, bite
//     hero.js      walking
//     tools.js     "what is in front of me, and what would A do to it?"
// =====================================================================

export const WORLD = String.raw`
// world.js: what is where.
//
// The pictures of the maps are in the MAPS tab. This file holds what a
// picture cannot say: how big each map is in BIG tiles (16x16 pixels, a
// 2x2 block of map cells), where its exits lead, and which big tiles
// can be walked on (worked out once at the start, for the villagers).

import { game, TS } from "./state.js";
import { T } from "./tiles.js";
import { rememberFarm, paintFarm } from "./farm.js";
import { season } from "./clock.js";
import seasons from "./data/seasons.json";

export const MAPS = {
  farm: { title: "Puddlewick Farm", w: 30, h: 20, arrive: "farm.gate",
    exits: [{ x: 3, y: 3, to: "home", tx: 7, ty: 7, dir: "up", door: true }, { x: 3, y: 19, to: "town", tx: 11, ty: 1, dir: "down" },
      { x: 29, y: 9, to: "pond", tx: 1, ty: 5, dir: "right" }] },
  home: { title: "Home", w: 15, h: 10, indoors: true,
    exits: [{ x: 7, y: 8, to: "farm", tx: 3, ty: 4, dir: "down", door: true }] },
  town: { title: "Puddlewick", w: 24, h: 14, arrive: "town.gate",
    exits: [{ x: 11, y: 0, to: "farm", tx: 3, ty: 18, dir: "up" }] },
  pond: { title: "Heron Pond", w: 20, h: 12, arrive: "pond.gate",
    exits: [{ x: 0, y: 5, to: "farm", tx: 28, ty: 9, dir: "left" }] },
};

export const view = { x: 0, y: 0 };      // the camera's top-left corner
const walkable = {};                     // map -> one 0 or 1 per big tile

export const bigAt = (x, y, onLayer) => mget(x * 2, y * 2, onLayer);

// Change one big tile (four cells). The sheet is 32 tiles wide, so the
// tile under another is always its number + 32.
export function setBig(x, y, tile, onLayer) {
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) mset(x * 2 + dx, y * 2 + dy, tile ? tile + dx + dy * 32 : 0, onLayer);
  }
}

export const isWater = (x, y) => fget(bigAt(x, y, 0), 2);

// Run once from main.js, while every map is still as it was drawn.
export function setupWorld() {
  for (const name in MAPS) {
    usemap(name);
    const m = MAPS[name], grid = [];
    for (let y = 0; y < m.h; y++) {
      for (let x = 0; x < m.w; x++) {
        const ground = bigAt(x, y, 0);
        // On the farm, villagers keep to the paths: the grass may get a fence on it later.
        grid.push(fget(ground, 0) || fget(bigAt(x, y, 1), 0) || (name === "farm" && fget(ground, 1)) ? 0 : 1);
      }
    }
    walkable[name] = grid;
  }
  rememberFarm();
  usemap(game.map);
}

export function canWalk(map, x, y) {
  const m = MAPS[map];
  return x >= 0 && y >= 0 && x < m.w && y < m.h && walkable[map][y * m.w + x] === 1;
}

export function exitAt(x, y) {
  return MAPS[game.map].exits.find((e) => e.x === x && e.y === y) || null;
}

// Go to a map. With a tile, the farmer is put there; without, they stay where the save left them.
export function enterMap(name, tx, ty, dir) {
  game.map = name;
  usemap(name);
  if (tx !== undefined) { game.x = tx * TS + 3; game.y = ty * TS + 6; game.dir = dir; }
  if (name === "farm") paintFarm();
  follow(true);
  music(seasons[season()].tune);
}

// The camera glides after the farmer and stops at the map's edges.
export function follow(snap) {
  const m = MAPS[game.map];
  const tx = clamp(game.x + 5 - W / 2, 0, max(0, m.w * TS - W));
  const ty = clamp(game.y + 3 - H / 2, 0, max(0, m.h * TS - H));
  view.x = snap ? tx : lerp(view.x, tx, 0.15);
  view.y = snap ? ty : lerp(view.y, ty, 0.15);
}
`;

export const FARM = String.raw`
// farm.js: the land you can change.
//
// THE DATA IS THE TRUTH, THE MAP IS A PICTURE OF IT.
//
//   game.soil[i]    0 grass, 1 tilled, 2 tilled and wet      (i = y * 30 + x)
//   game.crops[i]   { kind, stage, age } if something grows there
//   game.objs[i]    { k: "fence" ... } if something was put down there
//
// Nothing ever READS the map to find out what is planted. Tools change
// the data and then call paint(i), which writes the right tiles for
// that one square with mset(). After loading a save, paintFarm() does
// every square. That is why saving the farm is saving three small
// lists, not a 60x40 map.

import { game, FARM_W, FARM_H } from "./state.js";
import { T } from "./tiles.js";
import { bigAt, setBig } from "./world.js";
import { CROP, isRipe } from "./crops.js";
import { pondOpen } from "./goals.js";

const base = [];        // the ground tile each square was drawn with (grass or tufts)
const tillable = [];    // true where the hoe may dig
const OBJ_TILE = { fence: T.FENCE, sprinkler: T.SPRINKLER, pot: T.POT, press: T.PRESS };
const LOOK = { leaf: T.LEAF, bush: T.BUSHY, root: T.ROOT, tall: T.TALL };
const GATE = { x: 28, y: 9 };

export const tileNo = (x, y) => y * FARM_W + x;

export function rememberFarm() {
  usemap("farm");
  for (let y = 0; y < FARM_H; y++) {
    for (let x = 0; x < FARM_W; x++) {
      base.push(bigAt(x, y, 0));
      tillable.push(fget(bigAt(x, y, 0), 1) && bigAt(x, y, 1) === 0);
    }
  }
}

export const canFarm = (x, y) => x >= 0 && y >= 0 && x < FARM_W && y < FARM_H && tillable[tileNo(x, y)];

// Which picture is this crop right now?
export function cropTile(crop) {
  const def = CROP[crop.kind];
  if (crop.dry) return T.DRY;
  if (isRipe(crop)) return T.RIPE + def.ripe * 2;
  if (crop.stage === 0) return crop.age === 0 ? T.SEEDS : T.SPROUT;
  if (crop.stage === 1 && crop.age === 0 && def.stages[1] > 1) return T.SPROUT;
  return LOOK[def.look];
}

// Make the map show what the data says, for one square.
export function paint(i) {
  if (game.map !== "farm" || !tillable[i]) return;
  const x = i % FARM_W, y = flr(i / FARM_W), s = game.soil[i];
  setBig(x, y, s === 0 ? base[i] : s === 1 ? T.SOIL : T.WET, 0);
  const obj = game.objs[i], crop = game.crops[i];
  // a busy machine uses the next picture along on the sheet
  setBig(x, y, obj ? OBJ_TILE[obj.k] + (obj.item ? 2 : 0) : crop ? cropTile(crop) : 0, 1);
}

export function paintFarm() {
  for (let i = 0; i < FARM_W * FARM_H; i++) paint(i);
  setBig(GATE.x, GATE.y, pondOpen() ? 0 : T.GATE, 1);
}

// ---- what tools do. Each changes the data, repaints, and says if it worked. ----

export function till(i) {
  if (game.soil[i] !== 0 || game.objs[i]) return false;
  game.soil[i] = 1;
  paint(i);
  return true;
}

export function water(i) {
  if (game.soil[i] !== 1) return false;
  game.soil[i] = 2;
  paint(i);
  return true;
}

export function plant(i, kind) {
  if (game.soil[i] === 0 || game.crops[i] || game.objs[i]) return false;
  game.crops[i] = { kind, stage: 0, age: 0 };
  paint(i);
  return true;
}

// Take the ripe crop. Returns the item, or null. A plant that fruits
// again goes back to its last growing stage, "regrow" nights from ripe.
export function harvest(i) {
  const crop = game.crops[i];
  if (!crop || crop.dry || !isRipe(crop)) return null;
  const def = CROP[crop.kind];
  if (def.regrow) {
    crop.stage = def.stages.length - 1;
    crop.age = def.stages[crop.stage] - def.regrow;
  } else delete game.crops[i];
  paint(i);
  return crop.kind;
}

export function clearCrop(i) {
  delete game.crops[i];
  paint(i);
}

export function putDown(i, k) {
  if (game.crops[i] || game.objs[i]) return false;
  game.objs[i] = { k };
  paint(i);
  return true;
}

export function lift(i) {
  const obj = game.objs[i];
  if (!obj || obj.item) return null;      // a machine with something in it stays put
  delete game.objs[i];
  paint(i);
  return obj.k;
}

// ---- the morning (called by night.js) ----

// Yesterday's water is gone; rain or sprinklers may bring today's.
export function morningSoil(wet) {
  const s = game.soil;
  for (let i = 0; i < s.length; i++) if (s[i] === 2) s[i] = 1;
  if (wet) for (let i = 0; i < s.length; i++) if (s[i] === 1) s[i] = 2;
  for (const key in game.objs) {
    if (game.objs[key].k !== "sprinkler") continue;
    const at = Number(key), x = at % FARM_W, y = flr(at / FARM_W);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const j = tileNo(x + dx, y + dy);
        if (canFarm(x + dx, y + dy) && s[j] === 1) s[j] = 2;
      }
    }
  }
}
`;

export const CROPS_FILE = String.raw`
// crops.js: how a crop grows.
//
// A crop is three facts: { kind, stage, age }.
//   kind   which row of data/crops.json describes it
//   stage  which step of that row's "stages" list it is on
//   age    how many watered nights it has spent on this step
// (plus dry: true once it has withered out of season)
//
// The table says how long each step lasts: radish [1, 1], melon [2, 3].
// When stage reaches the end of the list, the crop is ripe.
//
// This is a STATE MACHINE driven by DATA: growOne() below is the whole
// rulebook, and it never mentions a crop by name. A new crop is a new
// row in the table.
//
// "Was it watered?" is not stored on the crop. It belongs to the soil
// (bare soil can be wet too), so it is passed in.

import crops from "./data/crops.json";

export const CROP = {};
for (const c of crops) CROP[c.id] = c;

export const isRipe = (crop) => !crop.dry && crop.stage >= CROP[crop.kind].stages.length;

// ONE NIGHT for one crop: the step of the state machine.
export function growOne(crop, watered) {
  if (crop.dry || !watered || isRipe(crop)) return crop;
  const need = CROP[crop.kind].stages[crop.stage];
  crop.age++;
  if (crop.age >= need) { crop.stage++; crop.age = 0; }
  return crop;
}

// Many nights, the slow and sure way: do the step n times.
export function growBySteps(crop, nights) {
  for (let i = 0; i < nights; i++) growOne(crop, true);
  return crop;
}

// Many nights, worked out directly: no loop over the nights at all.
// It only works because nothing can interrupt a watered crop. (The real
// game cannot use it: rain, sprinklers and seasons differ night by
// night, so night.js steps. It is here to compare, and for the tests.)
export function growDirect(crop, nights) {
  if (crop.dry) return crop;
  const stages = CROP[crop.kind].stages;
  let left = nights + crop.age;                 // total watered nights since this stage began
  let stage = crop.stage;
  while (stage < stages.length && left >= stages[stage]) { left -= stages[stage]; stage++; }
  crop.stage = stage;
  crop.age = stage >= stages.length ? 0 : left;
  return crop;
}

// Watered nights until it can be picked (for the hint when you look at it).
export function nightsLeft(crop) {
  const stages = CROP[crop.kind].stages;
  let n = -crop.age;
  for (let s = crop.stage; s < stages.length; s++) n += stages[s];
  return max(0, n);
}

export const growDays = (kind) => CROP[kind].stages.reduce((a, b) => a + b, 0);
`;

export const MACHINES_FILE = String.raw`
// machines.js: the jam pot and the cheese press.
//
// A crop is grown by STEPPING it night after night. A machine is the
// other way to do "things that take time": when you fill it, write down
// the minute it will be DONE, and from then on just compare with the
// clock. Nothing counts down. It works across sleeps, long rests and
// saves for free, because there is nothing to keep up to date.
//
//   game.objs[i] = { k: "pot", item: "strawberry", at: 5230 }
//
// Use a timestamp when nothing can interrupt the wait. Use steps when
// each step depends on what happened that day (was it watered?).

import machines from "./data/machines.json";
import { ITEM } from "./items.js";
import { now } from "./clock.js";

export const MACHINE = {};
for (const m of machines) MACHINE[m.id] = m;

export function accepts(k, itemId) {
  const m = MACHINE[k];
  if (!m || !itemId) return false;
  return m.takes === "fruit" ? !!ITEM[itemId].fruit : m.takes === itemId;
}

export function fill(obj, itemId) {
  obj.item = itemId;
  obj.at = now() + MACHINE[obj.k].minutes;
}

export const isDone = (obj) => !!obj.item && now() >= obj.at;
export const minutesLeft = (obj) => max(0, obj.at - now());

// Take the finished thing out. Returns the item made.
export function empty(obj) {
  delete obj.item;
  delete obj.at;
  return MACHINE[obj.k].gives;
}
`;

export const ANIMALS_FILE = String.raw`
// animals.js: hens and goats in the paddock.
//
// What is SAVED about an animal is tiny: its kind, name, how fond of you
// it is (joy), and whether it has something for you today (ready).
// Where it stands is not saved. "herd" below is made fresh from
// game.animals whenever needed, and wanders by itself.
//
// The second production chain of the farm:
//   hay in the trough -> a fed animal -> egg or milk -> (press) -> cheese
// A hungry animal is not harmed. It only has nothing to give.

import { game, TS } from "./state.js";
import { P } from "./tiles.js";
import { hash } from "./rng.js";
import { addItem, ITEM } from "./items.js";
import { snd, gotItem, floatText, puff, toast } from "./fx.js";
import kinds from "./data/animals.json";

export const KIND = {};
for (const k of kinds) KIND[k.id] = k;

export const ROOM = 6;
const PEN = { x0: 21, y0: 2, x1: 27, y1: 6 };      // the paddock, in big tiles
const JOY_FOR_BONUS = 4;
const herd = [];

export function buyAnimal(k) {
  if (game.animals.length >= ROOM) return null;
  const names = KIND[k].names;
  const a = { k, name: names[game.animals.filter((o) => o.k === k).length % names.length], joy: 0, ready: false, pet: false };
  game.animals.push(a);
  return a;
}

// Morning: each animal eats one hay if there is any. Returns [fed, hungry].
export function morningAnimals() {
  let fed = 0, hungry = 0;
  for (const a of game.animals) {
    a.pet = false;
    if (game.trough > 0) { game.trough--; a.ready = true; fed++; } else { a.ready = false; hungry++; }
  }
  return [fed, hungry];
}

// Keep "herd" the same length as game.animals, with somewhere to stand.
function sync() {
  while (herd.length < game.animals.length) {
    const i = herd.length;
    herd.push({ x: (PEN.x0 + 1 + (i * 2) % 5) * TS, y: (PEN.y0 + 1 + (i % 3)) * TS + 4, tx: 0, ty: 0, wait: 30 + i * 17, flip: false, step: 0 });
  }
  herd.length = game.animals.length;
}

export function updateAnimals() {
  sync();
  for (const h of herd) {
    if (h.wait > 0) {
      if (--h.wait === 0) {            // WANDER: pick a spot nearby, inside the pen
        h.tx = clamp(h.x + rnd(64) - 32, PEN.x0 * TS, PEN.x1 * TS);
        h.ty = clamp(h.y + rnd(48) - 24, PEN.y0 * TS, PEN.y1 * TS);
      }
      continue;
    }
    const d = dist(h.x, h.y, h.tx, h.ty);
    if (d < 1) { h.wait = 60 + rndi(180); continue; }
    h.x += (h.tx - h.x) / d * 0.3;
    h.y += (h.ty - h.y) / d * 0.3;
    h.flip = h.tx > h.x;
    h.step++;
  }
}

// Which animal stands on this big tile?
export function animalAt(x, y) {
  sync();
  const i = herd.findIndex((h) => flr((h.x + 8) / TS) === x && flr((h.y + 10) / TS) === y);
  return i < 0 ? null : game.animals[i];
}

// A on an animal: collect what it has, or give it a pat.
export function useAnimal(a) {
  sync();
  const h = herd[game.animals.indexOf(a)], kind = KIND[a.k];
  if (a.ready) {
    a.ready = false;
    // a happy animal sometimes gives two: decided by the day, so reloading does not change it
    const bonus = a.joy >= JOY_FOR_BONUS && hash(game.seed, game.day, game.animals.indexOf(a) + 300) < 0.35;
    const n = bonus ? 2 : 1;
    if (addItem(kind.gives, n) > 0) { a.ready = true; toast("Your bag is full."); return; }
    gotItem(kind.gives, n, h.x + 8, h.y - 6);
    snd("pop");
    return;
  }
  if (!a.pet) { a.pet = true; a.joy++; puff(h.x + 8, h.y, [12, 4], 5); }
  floatText(a.name, h.x + 8, h.y - 6, 12);
  snd(a.k === "hen" ? "cluck" : "bleat");
}

export function drawAnimals() {
  sync();
  herd.forEach((h, i) => {
    const a = game.animals[i], moving = h.wait === 0;
    const tile = (a.k === "hen" ? P.HEN : P.GOAT) + (moving && flr(h.step / 10) % 2 ? 2 : 0);
    spr(tile, h.x, h.y, { w: 2, h: 2, flipX: h.flip, z: h.y + 16 });
    if (a.ready) spr(P.READY, h.x + 4, h.y - 8 + sin(t() * 4 + i) * 1.5, { z: 9999 });
  });
}
`;

export const FISHING = String.raw`
// fishing.js: the pond.
//
// A small state machine with four states:
//   cast   the float flies out                  (CAST frames)
//   wait   nothing happens for a random while
//   bite   "!" and a sound: press now           (BITE frames, a generous window)
//   then back to walking, with or without a fish
// Pressing too early reels in an empty line. Missing costs nothing.

import { game } from "./state.js";
import { season } from "./clock.js";
import { weighted } from "./rng.js";
import { addItem } from "./items.js";
import { snd, gotItem, floatText, puff, toast } from "./fx.js";
import seasons from "./data/seasons.json";

const CAST = 18, BITE = 50;
export const fishing = { on: false, state: "", t: 0, x: 0, y: 0 };

// x, y: the middle of the water tile, in pixels
export function startFishing(x, y) {
  Object.assign(fishing, { on: true, state: "cast", t: 0, x, y });
  snd("splash");
}

export function updateFishing(press, cancel) {
  const f = fishing;
  f.t++;
  if (cancel) { f.on = false; return; }
  if (f.state === "cast" && f.t >= CAST) { f.state = "wait"; f.t = -rndi(150); }      // wait 1 to 3.5 seconds
  else if (f.state === "wait") {
    if (press) { f.on = false; floatText("Too soon", f.x, f.y - 8, 3); return; }
    if (f.t >= 60) { f.state = "bite"; f.t = 0; snd("bite"); puff(f.x, f.y, [9, 2], 6); }
  } else if (f.state === "bite") {
    if (press) {
      f.on = false;
      const id = weighted(seasons[season()].fish, rnd());
      if (addItem(id, 1) > 0) { toast("Your bag is full."); return; }
      game.stats.caught++;
      gotItem(id, 1, game.x + 5, game.y - 14);
      snd("pop");
    } else if (f.t >= BITE) { f.on = false; floatText("It got away", f.x, f.y - 8, 3); }
  }
}

export function drawFishing() {
  const f = fishing;
  if (!f.on) return;
  // the float flies out along the line, then bobs; on a bite it ducks under
  const k = f.state === "cast" ? f.t / CAST : 1;
  const hx = game.x + 5, hy = game.y - 4;
  const fx = lerp(hx, f.x, k), fy = lerp(hy, f.y, k) - sin(k * PI) * 10 + (f.state === "wait" ? sin(t() * 3) : 0) + (f.state === "bite" ? 2 : 0);
  line(hx, hy, fx, fy, 3);
  circfill(fx, fy, 1, f.state === "bite" ? 2 : 4);
  if (f.state === "bite") print("!", fx - 1, fy - 12 - (f.t % 8 < 4 ? 1 : 0), 6, { shadow: 1 });
}
`;

export const HERO = String.raw`
// hero.js: walking about.
//
// The farmer's place is game.x, game.y: the top-left corner of a small
// box around the FEET (10 x 7 pixels). The 16x16 picture is drawn above
// it. A box smaller than the picture lets you slip between two fences
// and stand "in front of" things. (Lantern Road's tutorial explains the
// walking itself; this is the same idea.)

import { game, TS } from "./state.js";
import { P } from "./tiles.js";
import { MAPS, exitAt } from "./world.js";
import { takeForageAt } from "./goals.js";

const SPEED = 1.25;
const BOX_W = 10, BOX_H = 7;
export const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
export const hero = { steps: 0, moving: false, frozen: 0 };

// the big tile under the farmer's feet
export const heroTile = () => ({ x: flr((game.x + 5) / TS), y: flr((game.y + 3) / TS) });

// the big tile right in front of them
export function facingTile() {
  const at = heroTile(), d = DIRS[game.dir];
  return { x: at.x + d[0], y: at.y + d[1] };
}

export function face(tx, ty) {
  const at = heroTile(), dx = tx - at.x, dy = ty - at.y;
  if (dx === 0 && dy === 0) return;
  game.dir = abs(dx) >= abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
}

// Returns an exit if the farmer just stepped onto one.
export function updateHero() {
  let dx = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  let dy = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);
  hero.moving = dx !== 0 || dy !== 0;
  if (!hero.moving) { hero.steps = 0; return null; }
  // keep facing the way you were if that key is still down, so walking diagonally does not flicker
  const d = DIRS[game.dir];
  if (!((d[0] !== 0 && d[0] === dx) || (d[1] !== 0 && d[1] === dy))) game.dir = dx < 0 ? "left" : dx > 0 ? "right" : dy < 0 ? "up" : "down";
  if (dx !== 0 && dy !== 0) { dx *= 0.7071; dy *= 0.7071; }      // diagonals no faster than straight lines

  const box = { x: game.x, y: game.y, w: BOX_W, h: BOX_H };
  move(box, dx * SPEED, dy * SPEED);
  const m = MAPS[game.map];
  game.x = clamp(box.x, 0, m.w * TS - BOX_W);
  game.y = clamp(box.y, 0, m.h * TS - BOX_H);
  hero.steps++;

  const at = heroTile();
  takeForageAt(at.x, at.y);
  return exitAt(at.x, at.y);
}

export function drawHero() {
  const step = hero.moving && flr(hero.steps / 9) % 2 === 1 ? 2 : 0;
  const tile = (game.dir === "down" ? P.HERO_DOWN : game.dir === "up" ? P.HERO_UP : P.HERO_SIDE) + step;
  spr(tile, game.x - 3, game.y - 9, { w: 2, h: 2, flipX: game.dir === "left", z: game.y + BOX_H });
}
`;

export const TOOLS = String.raw`
// tools.js: "what is in front of me, and what would A do to it?"
//
// Two questions, kept apart:
//
// 1. WHICH TILE? findTarget() answers it for both ways of playing.
//      keys, pad   the tile the farmer faces
//      mouse       the tile under the pointer, if it is next to the farmer
//    Either way the answer is one big tile, shown with a white square.
//
// 2. WHAT WOULD HAPPEN THERE? plan(x, y) looks at the tile and at what
//    is in your hand and returns { word, run } or null. The hint on
//    screen prints the word; pressing the button calls run. Because the
//    hint and the action come from the SAME answer, the hint can never
//    promise something the button does not do.

import { game, TS } from "./state.js";
import { T, P } from "./tiles.js";
import { inp } from "./input.js";
import { bigAt, isWater, view } from "./world.js";
import { heroTile, facingTile, face } from "./hero.js";
import { canFarm, tileNo, till, water, plant, harvest, clearCrop, putDown, lift, paint } from "./farm.js";
import { CROP, isRipe, nightsLeft } from "./crops.js";
import { accepts, fill, isDone, minutesLeft, empty, MACHINE } from "./machines.js";
import { animalAt, useAnimal } from "./animals.js";
import { startFishing } from "./fishing.js";
import { ITEM, heldItem, addItem, takeHeld } from "./items.js";
import { villagerAt, meet, stallKeeper } from "./villagers.js";
import { forageAt, takeForageAt, pondOpen } from "./goals.js";
import { season, spanText, SEASON_NAMES } from "./clock.js";
import { snd, gotItem, floatText, puff, toast } from "./fx.js";
import { openMenu } from "./ui/menu.js";
import { openBoard } from "./ui/board.js";
import { askSleep, askBin, askTrough } from "./ui/ask.js";

const REACH = 1;                   // how many tiles away the mouse may act
export const target = { x: 0, y: 0, inReach: false, plan: null };
let lastActed = -1;                // so holding the button does one action per tile, not sixty a second

// ---- 1. which tile? ----

export function findTarget() {
  const at = heroTile();
  if (inp.mouse) {
    const m = mouseworld();
    target.x = flr(m.x / TS);
    target.y = flr(m.y / TS);
    const far = max(abs(target.x - at.x), abs(target.y - at.y));     // "king's move" distance
    target.inReach = far >= 1 && far <= REACH && inp.y < 138;        // not the tile you stand on; not through the hotbar
  } else {
    const f = facingTile();
    target.x = f.x;
    target.y = f.y;
    target.inReach = true;
  }
  target.plan = target.inReach ? plan(target.x, target.y) : null;
}

// ---- 2. what would happen there? ----

const centre = (x, y) => [x * TS + 8, y * TS + 8];

function plan(x, y) {
  const held = heldItem(), item = held ? ITEM[held.id] : null;
  const who = villagerAt(x, y);
  if (who) return { word: "Talk", run: () => meet(who) };
  if (game.map === "farm") {
    const a = animalAt(x, y);
    if (a) return { word: a.ready ? "Collect" : "Pat", run: () => useAnimal(a) };
  }
  const thing = bigAt(x, y, 1);
  if (thing === T.BIN) return { word: "Ship", run: askBin };
  if (thing === T.TROUGH) return { word: "Trough", run: askTrough };
  if (thing === T.BOARD) return { word: "Read", run: openBoard };
  if (thing === T.STOVE) return { word: "Cook", run: () => openMenu("make") };
  if (thing === T.BED_HEAD || thing === T.BED_FOOT) return { word: "Sleep", run: askSleep };
  if (thing === T.GATE) return { word: "Look", run: () => say("The bridge is under water. The spring floods go down when summer comes.") };
  if (thing === T.COUNTER) {
    const keeper = stallKeeper(x, y);
    if (keeper) return { word: "Shop", run: () => meet(keeper.who, keeper.here) };
  }
  if (forageAt(x, y)) return { word: "Pick up", run: () => takeForageAt(x, y) };
  if (game.map === "farm" && canFarm(x, y)) return farmPlan(x, y, item);
  if (item && item.id === "rod" && isWater(x, y)) return { word: "Fish", run: () => startFishing(...centre(x, y)) };
  return null;
}

// The farm's own rules. "again" marks actions you can repeat by holding the button and walking.
function farmPlan(x, y, item) {
  const i = tileNo(x, y), crop = game.crops[i], obj = game.objs[i], soil = game.soil[i];
  const [cx, cy] = centre(x, y);
  const hoe = item && item.id === "hoe";

  if (obj && MACHINE[obj.k]) {
    if (isDone(obj)) return { word: "Collect", run: () => {
      const made = MACHINE[obj.k].gives;
      if (addItem(made, 1) > 0) return toast("Your bag is full.");
      empty(obj); paint(i); gotItem(made, 1, cx, cy - 10); snd("pop"); puff(cx, cy, [6, 2], 8);
    } };
    if (obj.item) return { word: "Check", run: () => toast(ITEM[MACHINE[obj.k].gives].name + " in " + spanText(minutesLeft(obj))) };
    if (item && accepts(obj.k, item.id)) return { word: "Fill", run: () => { fill(obj, takeHeld()); paint(i); snd("place"); puff(cx, cy, [2, 3], 5); } };
  }
  if (obj) {
    if (hoe) return { word: "Lift", run: () => { const k = lift(i); if (k) { addItem(k, 1); gotItem(k, 1, cx, cy - 10); snd("pick"); } } };
    return obj.k === "sprinkler" ? { word: "Look", run: () => toast("It waters the 8 squares around it each morning.") } : null;
  }
  if (crop) {
    if (isRipe(crop)) return { word: "Harvest", again: true, run: () => {
      if (addItem(crop.kind, 1) > 0) return toast("Your bag is full.");
      harvest(i); game.stats.picked++;
      gotItem(crop.kind, 1, cx, cy - 10); snd("pop"); puff(cx, cy, [7, 6, 2], 8);
    } };
    if (crop.dry && hoe) return { word: "Clear", again: true, run: () => { clearCrop(i); addItem("hay", 1); gotItem("hay", 1, cx, cy - 10); snd("till"); } };
    if (item && item.id === "can" && soil === 1) return { word: "Water", again: true, run: () => doWater(i, cx, cy) };
    return { word: "Look", run: () => toast(crop.dry ? "Dry stalks. The hoe turns them into hay." : lookText(crop, soil)) };
  }
  if (hoe && soil === 0) return { word: "Till", again: true, run: () => { till(i); snd("till"); puff(cx, cy, [22, 23], 6); } };
  if (item && item.id === "can" && soil === 1) return { word: "Water", again: true, run: () => doWater(i, cx, cy) };
  if (item && item.kind === "seed" && soil > 0) return { word: "Plant", again: true, run: () => {
    if (CROP[item.crop].season !== season()) return toast("That grows in " + SEASON_NAMES[CROP[item.crop].season] + ".");
    plant(i, item.crop); takeHeld(); snd("plant"); puff(cx, cy, [39, 38], 4);
  } };
  if (item && item.kind === "place") return { word: "Put down", run: () => { if (putDown(i, item.id)) { takeHeld(); snd("place"); puff(cx, cy, [2, 3], 5); } } };
  return null;
}

function doWater(i, cx, cy) {
  water(i);
  snd("water");
  burst(cx, cy - 4, [9, 10], 7, { speed: 0.8, life: 16, gravity: 0.08, size: 1, angle: PI / 2, spread: 1.2 });
}

function lookText(crop, soil) {
  const n = nightsLeft(crop), name = ITEM[crop.kind].name;
  return name + ": " + n + (n === 1 ? " more night" : " more nights") + (soil === 2 ? "." : ". It is thirsty.");
}

// ---- pressing the button ----

// press: the button went down this frame. hold: it is still down.
export function useTarget(press, hold) {
  const p = target.plan, here = target.y * 256 + target.x;
  if (!hold) lastActed = -1;
  if (!p || !(press || (hold && p.again && here !== lastActed))) return false;
  face(target.x, target.y);
  lastActed = here;
  p.run();
  return true;
}

export function drawTarget() {
  if (inp.mouse && !target.inReach) {
    if (inp.y < 138) spr(P.TARGET_FAR, target.x * TS, target.y * TS, { w: 2, h: 2 });
    return;
  }
  if (!target.plan && !inp.mouse) return;          // on keys, only show the square when there is something to do
  const bob = target.plan ? flr(sin(t() * 6) + 0.5) : 0;
  spr(P.TARGET, target.x * TS - bob, target.y * TS - bob, { w: 2, h: 2 });
}
`;
