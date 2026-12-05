// =====================================================================
//  homestead-code-town.js: the game's own code files, part 3 (people and things)
// ---------------------------------------------------------------------
//     items.js      the item table and the bag (slots and stacks)
//     shop.js       prices, buying, selling, the shipping bin
//     paths.js      breadth-first search between two tiles
//     villagers.js  where everyone is right now, talking, gifts
//     goals.js      the board, the collection log, forage, unlocks
//     dayend.js     everything that happens while you sleep
// =====================================================================

export const ITEMS_FILE = String.raw`
// items.js: every item, and the bag they go in.
//
// ITEM is data/items.json turned into a lookup by id, plus one seed
// item for every crop (made here, so a new crop needs no second entry).
//
// The bag is game.slots: 24 places, each null or { id, n }. The first
// eight are the hotbar. Everything that gives or takes an item goes
// through addItem() and removeItem(), and both are ALL OR NOTHING: they
// never leave you with half a recipe paid for.

import { game, SLOTS, STACK } from "./state.js";
import { ICONS } from "./tiles.js";
import { SEASON_NAMES } from "./clock.js";
import items from "./data/items.json";
import crops from "./data/crops.json";

export const ITEM = {};
for (const it of items) ITEM[it.id] = it;
for (const c of crops) {
  const nights = c.stages.reduce((a, b) => a + b, 0);
  ITEM[c.id + "_seed"] = {
    id: c.id + "_seed", name: ITEM[c.id].name + " seeds", icon: 3, kind: "seed", crop: c.id, buy: c.seed, sell: flr(c.seed / 2),
    desc: SEASON_NAMES[c.season] + ". Ready after " + nights + " watered nights." + (c.regrow ? " Keeps fruiting." : ""),
  };
}

const LOGGED = ["crop", "good", "forage", "fish", "food"];     // kinds that count for the collection log
export const logList = () => items.filter((it) => LOGGED.includes(it.kind));

// 16 icons to a row of big tiles on the sheet
export const iconTile = (icon) => ICONS + (icon >> 4) * 64 + (icon & 15) * 2;

export function drawItem(id, x, y) {
  const it = ITEM[id];
  spr(iconTile(it.icon), x, y, { w: 2, h: 2 });
  // seeds: the bag, with a half-size picture of the crop on it
  if (it.kind === "seed") spr(iconTile(ITEM[it.crop].icon), x, y + 2, { w: 2, h: 2, scale: 0.5 });
}

const maxStack = (id) => (ITEM[id].kind === "tool" ? 1 : STACK);

// How many more of this would fit?
export function roomFor(id) {
  let room = 0;
  for (const s of game.slots) room += !s ? maxStack(id) : s.id === id ? maxStack(id) - s.n : 0;
  return room;
}

// Put n in the bag: top up stacks first, then use empty slots.
// Returns how many did NOT fit (and in that case adds none at all).
export function addItem(id, n = 1) {
  if (roomFor(id) < n) return n;
  let left = n;
  for (let pass = 0; pass < 2 && left > 0; pass++) {
    for (let i = 0; i < SLOTS && left > 0; i++) {
      const s = game.slots[i];
      if (pass === 0 ? !(s && s.id === id) : s !== null) continue;
      const take = min(left, maxStack(id) - (s ? s.n : 0));
      if (take <= 0) continue;
      if (s) s.n += take; else game.slots[i] = { id, n: take };
      left -= take;
    }
  }
  if (LOGGED.includes(ITEM[id].kind)) game.log[id] = (game.log[id] || 0) + n;
  return 0;
}

export function countItem(id) {
  let n = 0;
  for (const s of game.slots) if (s && s.id === id) n += s.n;
  return n;
}

// Take n out, from the last slots first (so the hotbar empties last). False, and nothing taken, if you have too few.
export function removeItem(id, n = 1) {
  if (countItem(id) < n) return false;
  for (let i = SLOTS - 1; i >= 0 && n > 0; i--) {
    const s = game.slots[i];
    if (!s || s.id !== id) continue;
    const take = min(n, s.n);
    s.n -= take;
    n -= take;
    if (s.n === 0) game.slots[i] = null;
  }
  return true;
}

export const heldItem = () => game.slots[game.sel];

// Use up one of what is in your hand. Returns its id.
export function takeHeld() {
  const s = game.slots[game.sel];
  if (!s) return null;
  if (--s.n === 0) game.slots[game.sel] = null;
  return s.id;
}

// Drop the stack from slot a onto slot b: same thing merges, anything else swaps.
export function moveSlot(a, b) {
  const sa = game.slots[a], sb = game.slots[b];
  if (a === b || !sa) return;
  if (sb && sb.id === sa.id && sb.n < maxStack(sb.id)) {
    const take = min(sa.n, maxStack(sb.id) - sb.n);
    sb.n += take;
    sa.n -= take;
    if (sa.n === 0) game.slots[a] = null;
    return;
  }
  game.slots[a] = sb;
  game.slots[b] = sa;
}
`;

export const SHOP = String.raw`
// shop.js: money.
//
// SUPPLY AND DEMAND IN THREE LINES. The town remembers how much of each
// thing it has been sold lately, as a number called the glut:
//
//   price = base x max(0.5, 1 - 0.04 x glut)     the more they have, the less they pay
//   glut += 1 for each one you sell              selling pushes the price down
//   glut x= 0.5 every morning                    time brings it back
//
// So 10 radishes in one go drop from 20 coins to 13 by the last one, and
// a mixed basket always earns more than a cart of one crop. The floor of
// half price means nothing is ever worthless.
//
// The shipping bin by the house is the lazy way: no walk, no glut, but
// a flat 85% of the base price, paid in the morning.

import { game } from "./state.js";
import { ITEM, addItem, removeItem, roomFor } from "./items.js";
import { season } from "./clock.js";
import { buyAnimal, KIND, ROOM } from "./animals.js";
import shops from "./data/shops.json";

export const GLUT_STEP = 0.04;      // each one sold lately takes 4% off
export const GLUT_FLOOR = 0.5;      // but never below half price
export const GLUT_FADE = 0.5;       // how much of the glut is left each morning
export const BIN_RATE = 0.85;

export const SHOPS = {};
for (const s of shops) SHOPS[s.id] = s;

export function sellPrice(id) {
  const base = ITEM[id].sell || 0;
  if (!base) return 0;
  return max(1, round(base * max(GLUT_FLOOR, 1 - GLUT_STEP * (game.glut[id] || 0))));
}

export function sellOne(id) {
  const price = sellPrice(id);
  if (!price || !removeItem(id, 1)) return 0;
  game.coins += price;
  game.stats.earned += price;
  game.glut[id] = (game.glut[id] || 0) + 1;
  return price;
}

// Every morning. Small leftovers are dropped so the save does not fill with 0.0001s.
export function fadeGlut() {
  for (const id in game.glut) {
    game.glut[id] = round(game.glut[id] * GLUT_FADE * 100) / 100;
    if (game.glut[id] < 0.1) delete game.glut[id];
  }
}

export const binPrice = (id) => round((ITEM[id].sell || 0) * BIN_RATE);

// Move n of an item from the bag to the shipping bin.
export function ship(id, n) {
  if (!ITEM[id].sell || !removeItem(id, n)) return false;
  const stack = game.bin.find((s) => s.id === id);
  if (stack) stack.n += n; else game.bin.push({ id, n });
  return true;
}

// ---- buying ----

// What a stall has on its table today: right season, and unlocked.
export function stockOf(shopId) {
  return SHOPS[shopId].stock.filter((e) => (e.season === undefined || e.season === season()) && (!e.after || game.done.includes(e.after)));
}

export const buyPrice = (e) => (e.animal ? KIND[e.animal].cost : e.price || ITEM[e.item].buy);

// Returns "" if it worked, or the reason it did not.
export function buy(e) {
  const price = buyPrice(e);
  if (game.coins < price) return "Not enough coins.";
  if (e.animal) {
    if (game.animals.length >= ROOM) return "The paddock is full.";
    buyAnimal(e.animal);
  } else if (addItem(e.item, 1) > 0) return "Your bag is full.";
  game.coins -= price;
  return "";
}
`;

export const PATHS = String.raw`
// paths.js: the shortest way between two big tiles.
//
// BREADTH-FIRST SEARCH: start at one tile, look at its four neighbours,
// then at theirs, and so on, like a puddle spreading. Each tile remembers
// which tile it was reached FROM. When the puddle touches the goal, walk
// back along those memories and you have the shortest path.
//
// The towns here are tiny and the walls never move, so every path is
// found once and kept in "cache" for the rest of the game.

import { MAPS, canWalk } from "./world.js";

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const cache = {};

// Returns a list of { x, y } from start to goal, both included.
export function findPath(map, x0, y0, x1, y1) {
  const key = map + ":" + x0 + "," + y0 + ">" + x1 + "," + y1;
  if (cache[key]) return cache[key];
  const w = MAPS[map].w, start = y0 * w + x0, goal = y1 * w + x1;
  const from = new Array(w * MAPS[map].h).fill(-1);
  const queue = [start];
  from[start] = start;
  for (let q = 0; q < queue.length && from[goal] < 0; q++) {
    const at = queue[q], x = at % w, y = flr(at / w);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx, ny = y + dy, j = ny * w + nx;
      if (nx < 0 || nx >= w || j < 0 || j >= from.length || from[j] >= 0) continue;
      if (!canWalk(map, nx, ny) && j !== goal) continue;     // the goal itself may be a doorstep
      from[j] = at;
      queue.push(j);
    }
  }
  const path = [];
  if (from[goal] < 0) path.push({ x: x1, y: y1 }, { x: x0, y: y0 });      // no way through: go straight (never happens on these maps)
  else for (let at = goal; ; at = from[at]) { path.push({ x: at % w, y: flr(at / w) }); if (at === start) break; }
  path.reverse();
  cache[key] = path;
  return path;
}
`;

export const VILLAGERS_FILE = String.raw`
// villagers.js: five people with somewhere to be.
//
// WHERE IS ODA? Nothing moves her each frame and nothing about her place
// is saved. whereIs(v) works it out from the clock alone:
//
//   1. Her timetable (data/villagers.json) is a list of [hour, place]:
//      "at this hour, set off for this place". Find the last entry whose
//      hour has passed. She is going from the place before it to its place.
//   2. Find the path between the two (paths.js; found once, then kept).
//   3. She left at that hour and walks WALK tiles a minute, so she is
//      (minutes since) x WALK tiles along the path. Past the end: arrived.
//
// Because it is a sum and not a simulation, it is right the instant you
// walk into town, after a nap, and after loading a save.
//
// Friendship is points: 50 to a heart, five hearts. A chat a day and a
// gift a day earn them; hearts unlock recipes and presents ("gifts").

import { game, TS } from "./state.js";
import { P } from "./tiles.js";
import { MAPS } from "./world.js";
import { findPath } from "./paths.js";
import { hashInt, salt } from "./rng.js";
import { season } from "./clock.js";
import { isWet } from "./weather.js";
import { ITEM, heldItem, takeHeld, addItem } from "./items.js";
import { learn } from "./goals.js";
import { snd, floatText, puff, toast } from "./fx.js";
import { ask } from "./ui/ask.js";
import { openShop } from "./ui/shopui.js";
import list from "./data/villagers.json";
import places from "./data/places.json";

export const FOLK = list;
const WALK = 0.22;                 // big tiles per game minute (a slow stroll)
const HEART = 50, MAX_HEARTS = 5;
const TALK = 10, LOVE = 40, LIKE = 20, FINE = 8, HATE = -10;

// ---- friendship ----

function friend(id) {
  if (!game.friends[id]) game.friends[id] = { p: 0, talked: false, gifted: false, got: 0, met: false };
  return game.friends[id];
}
export const points = (id) => (game.friends[id] ? game.friends[id].p : 0);
export const hearts = (id) => min(MAX_HEARTS, flr(points(id) / HEART));
export const todayWith = (id) => game.friends[id] || { talked: false, gifted: false };

function warm(v, amount) {
  const f = friend(v.id), before = hearts(v.id);
  f.p = clamp(f.p + amount, 0, HEART * MAX_HEARTS);
  if (hearts(v.id) > before) { snd("heart"); toast(v.name + ": " + hearts(v.id) + (hearts(v.id) === 1 ? " heart" : " hearts")); }
}

// ---- where is everyone? ----

export function whereIs(v) {
  const tt = v.timetable, hours = min(game.tod, 1439) / 60;
  let i = 0;
  while (i + 1 < tt.length && tt[i + 1][0] <= hours) i++;
  const to = places[tt[i][1]];
  let from = i > 0 ? places[tt[i - 1][1]] : to;
  if (from.map !== to.map) from = places[MAPS[to.map].arrive];       // coming from another map: start at this map's way in
  const path = findPath(to.map, from.x, from.y, to.x, to.y);
  const along = (game.tod - tt[i][0] * 60) * WALK;
  if (along >= path.length - 1) {
    return { map: to.map, x: to.x, y: to.y, dir: to.face || "down", walking: false, hidden: !!to.hide, place: tt[i][1] };
  }
  const k = flr(along), a = path[k], b = path[k + 1], f = along - k;
  const dir = b.x < a.x ? "left" : b.x > a.x ? "right" : b.y < a.y ? "up" : "down";
  return { map: to.map, x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), dir, walking: true, hidden: false, place: "" };
}

export function villagerAt(x, y) {
  for (const v of FOLK) {
    const w = whereIs(v);
    if (w.map === game.map && !w.hidden && round(w.x) === x && round(w.y) === y) return v;
  }
  return null;
}

// Is this counter tile part of somebody's stall? Returns { who, here } or null.
export function stallKeeper(x, y) {
  for (const v of FOLK) {
    const st = places[v.id + ".stall"];
    if (!v.shop || !st || st.map !== game.map || y !== st.y + 1 || abs(x - st.x) > 1) continue;
    return { who: v, here: whereIs(v).place === v.id + ".stall" };
  }
  return null;
}

// A short phrase for the menu: "at her stall", "walking"
export function whereText(v) {
  const w = whereIs(v);
  if (w.hidden) return w.map === "town" ? "at home" : "away";
  return (w.walking ? "walking in " : "in ") + MAPS[w.map].title;
}

// ---- talking and giving ----

export function meet(v, here = true) {
  if (!here) return say("The stall is shut. " + v.name + " is here from " + v.opens + ".");
  const options = [];
  const held = heldItem();
  if (v.shop && whereIs(v).place === v.id + ".stall") options.push({ label: "Shop", run: () => openShop(v.shop) });
  options.push({ label: "Talk", run: () => talk(v) });
  if (held && ITEM[held.id].kind !== "tool" && !todayWith(v.id).gifted && friend(v.id).met) {
    options.push({ label: "Give " + ITEM[held.id].name, run: () => give(v) });
  }
  if (options.length === 1) talk(v);
  else ask(v.name, options);
}

function talk(v) {
  const f = friend(v.id), opts = { who: v.name };
  if (!f.met) { f.met = true; say(v.hello, opts); }
  else {
    // today's line: the same all day, different tomorrow
    let pool = v.lines.concat(v.season[season()]);
    if (isWet()) pool = pool.concat(v.rain);
    if (hearts(v.id) >= 3) pool = pool.concat(v.warm);
    say(pool[hashInt(pool.length, game.seed, game.day, salt(v.id))], opts);
  }
  if (!f.talked) { f.talked = true; warm(v, TALK); }
  presents(v);
}

function give(v) {
  const id = heldItem().id, f = friend(v.id), opts = { who: v.name };
  const w = whereIs(v);
  takeHeld();
  f.gifted = true;
  game.stats.gifts++;
  if (v.loves.includes(id)) { warm(v, LOVE); say("For me? " + ITEM[id].name + " is my favourite!", opts); puff(w.x * TS + 8, w.y * TS, [4, 12], 10); snd("heart"); }
  else if (v.likes.includes(id)) { warm(v, LIKE); say("Oh, " + ITEM[id].name + ". That is kind. Thank you.", opts); puff(w.x * TS + 8, w.y * TS, [12], 5); }
  else if (v.hates.includes(id)) { warm(v, HATE); say("Ah. " + ITEM[id].name + ". Well. It is the thought.", opts); }
  else { warm(v, FINE); say("Thank you. I will find a use for it.", opts); }
  presents(v);
}

// Hand over anything this villager gives at the hearts you now have.
function presents(v) {
  const f = friend(v.id);
  while (f.got < v.gifts.length && hearts(v.id) >= v.gifts[f.got].hearts) {
    const g = v.gifts[f.got];
    if (g.item && addItem(g.item, g.n) > 0) return;          // no room today: they will try again next time
    say(g.say, { who: v.name });
    if (g.recipe) learn(g.recipe);
    if (g.item) toast("Got " + g.n + " x " + ITEM[g.item].name);
    f.got++;
  }
}

export function drawVillagers() {
  for (const v of FOLK) {
    const w = whereIs(v);
    if (w.map !== game.map || w.hidden) continue;
    const step = w.walking && flr((w.x + w.y) * 4) % 2 === 1 ? 2 : 0;       // legs move with distance, not with time
    spr(P.FOLK + v.sprite * 4 + step, w.x * TS, w.y * TS - 3, { w: 2, h: 2, z: w.y * TS + 13 });
  }
}
`;

export const GOALS = String.raw`
// goals.js: reasons to do things, none of them urgent.
//
//   the town board     three requests a season; hand them in whenever
//   the collection log filled in by addItem() the first time you hold a thing
//   forage             things on the ground in town and by the pond, new every morning
//   unlocks            the pond bridge opens in summer; recipes are learned from friends
//
// Nothing here has a deadline that hurts: a request you miss is simply
// gone with its season, and the board has three new ones.

import { game, TS } from "./state.js";
import { MAPS, canWalk, bigAt } from "./world.js";
import { hash, hashInt } from "./rng.js";
import { season, DAYS_PER_SEASON } from "./clock.js";
import { ITEM, addItem, removeItem, countItem, drawItem } from "./items.js";
import { snd, gotItem, toast } from "./fx.js";
import requests from "./data/requests.json";
import seasons from "./data/seasons.json";

export const pondOpen = () => game.day >= DAYS_PER_SEASON;      // from the first day of the first summer

export function learn(recipeId) {
  if (game.recipes.includes(recipeId)) return;
  game.recipes.push(recipeId);
  toast("New recipe: " + ITEM[recipeId].name);
  snd("craft");
}

// ---- the board ----

export const openRequests = () => requests.filter((r) => r.season === season() && !game.done.includes(r.id));

export function handIn(r) {
  if (!removeItem(r.want, r.n)) return false;
  game.done.push(r.id);
  game.coins += r.coins;
  game.stats.earned += r.coins;
  const f = game.friends[r.who] || (game.friends[r.who] = { p: 0, talked: false, gifted: false, got: 0, met: false });
  f.p = min(250, f.p + 30);
  snd("coin");
  toast(r.bonus || ("+" + r.coins + " coins. Thank you!"));
  return true;
}

// ---- forage ----

const FORAGE = { town: 3, pond: 5 };     // how many things turn up on each map
const WOOD_SHARE = 0.45;

// Every morning: choose today's spots from the seed and the day. Walkable grass only.
export function spawnForage() {
  const was = game.map;
  for (const map in FORAGE) {
    usemap(map);
    const m = MAPS[map], spots = [];
    for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (canWalk(map, x, y) && fget(bigAt(x, y, 0), 1)) spots.push({ x, y });
    const out = [];
    for (let k = 0; k < FORAGE[map] && spots.length; k++) {
      const s = spots.splice(hashInt(spots.length, game.seed, game.day, 500 + k + map.length * 10), 1)[0];
      out.push({ x: s.x, y: s.y, id: hash(game.seed, game.day, 900 + k + map.length) < WOOD_SHARE ? "wood" : seasons[season()].forage });
    }
    game.forage[map] = out;
  }
  usemap(was);
}

export function forageAt(x, y) {
  return (game.forage[game.map] || []).find((f) => f.x === x && f.y === y) || null;
}

export function takeForageAt(x, y) {
  const f = forageAt(x, y);
  if (!f || addItem(f.id, 1) > 0) return false;
  game.forage[game.map].splice(game.forage[game.map].indexOf(f), 1);
  gotItem(f.id, 1, x * TS + 8, y * TS - 4);
  snd("pick");
  return true;
}

export function drawForage() {
  for (const f of game.forage[game.map] || []) drawItem(f.id, f.x * TS, f.y * TS);
}
`;

export const DAYEND = String.raw`
// dayend.js: everything that happens while you are asleep.
//
// The player does not watch the night. endDay() is the game catching up
// on it in one go, in a fixed order:
//
//   1. the shipping bin is sold
//   2. every crop on wet soil grows one step        (crops.js)
//   3. the calendar moves; a new season dries up last season's crops
//   4. the morning: soil dries, then rain and sprinklers wet it again;
//      animals eat; prices recover; new forage; "talked today" resets
//
// A long rest is not a special case: passNights(3) calls endDay() three
// times. SIMULATING BY STEPS like this is slower than working the answer
// out directly, but each night depends on that day's rain and on what
// the night before left behind, so there is no formula to jump to. It
// is three steps, not three thousand: stepping is the right tool.
// (Machines are the opposite case: see machines.js.)

import { game } from "./state.js";
import { season, DAY_START } from "./clock.js";
import { isWet } from "./weather.js";
import { CROP, growOne, isRipe } from "./crops.js";
import { morningSoil, paintFarm } from "./farm.js";
import { morningAnimals } from "./animals.js";
import { binPrice, fadeGlut } from "./shop.js";
import { spawnForage } from "./goals.js";

export function endDay(report) {
  // 1. the bin
  for (const s of game.bin) {
    const coins = binPrice(s.id) * s.n;
    report.shipped.push({ id: s.id, n: s.n, coins });
    report.coins += coins;
    game.coins += coins;
    game.stats.earned += coins;
    game.stats.shipped += s.n;
  }
  game.bin = [];

  // 2. the crops
  for (const key in game.crops) {
    const crop = game.crops[key], before = crop.stage;
    growOne(crop, game.soil[key] === 2);
    if (crop.stage !== before) report.grew++;
    else if (!crop.dry && !isRipe(crop) && game.soil[key] !== 2) report.thirsty++;
  }

  // 3. the calendar
  const was = season();
  game.day++;
  game.tod = DAY_START;
  if (season() !== was) {
    report.newSeason = season();
    for (const key in game.crops) {
      const crop = game.crops[key];
      if (!crop.dry && CROP[crop.kind].season !== season()) { crop.dry = true; report.withered++; }
    }
  }

  // 4. the morning
  morningSoil(isWet());
  const [fed, hungry] = morningAnimals();
  report.fed = fed;
  report.hungry = hungry;
  fadeGlut();
  for (const id in game.friends) { game.friends[id].talked = false; game.friends[id].gifted = false; }
  spawnForage();
}

// Sleep through n nights. Returns what happened, for the summary screen.
export function passNights(n) {
  const report = { nights: n, shipped: [], coins: 0, grew: 0, thirsty: 0, withered: 0, fed: 0, hungry: 0, ripe: 0, newSeason: -1 };
  for (let i = 0; i < n; i++) endDay(report);
  for (const key in game.crops) if (isRipe(game.crops[key])) report.ripe++;
  if (game.map === "farm") paintFarm();
  return report;
}
`;
