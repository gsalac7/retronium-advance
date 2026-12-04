// =====================================================================
//  lantern-code-world.js: the game's own code files, part 2 (exploring)
// ---------------------------------------------------------------------
//     scenes/world.js   walking around a map: camera, layers, exits
//     actors/hero.js    the hero: moving, facing, drawing
//     actors/npc.js     the villagers: standing, strolling, drawing
//     quest.js          the story: talking, looking at things, the lantern
//     ui/menu.js        a list with a cursor (title, pause and battle use it)
//     ui/pause.js       the START menu: status, tonic, save
//  See lantern-code.js for how these texts become project files.
// =====================================================================

export const WORLD = String.raw`
// scenes/world.js: walking around.
//
// One scene serves every map. game.map says which one; going through a
// door changes game.map and starts this same scene again with a fade.
//
// The drawing order is the whole trick of a top-down RPG:
//   layer 0  ground
//   layer 1  walls, trunks, fences
//   sprites  the hero and villagers, sorted by their feet (z)
//   layer 2  roofs and tree tops, which therefore cover the sprites

import { scenes, go } from "./list.js";
import { game } from "../state.js";
import { MAPS, cellToPixel, exitAt, spotAt } from "../maps.js";
import { applyLight, setMood } from "../light.js";
import { hero, updateHero, drawHero, heroCell, facingPoint } from "../actors/hero.js";
import { cast, loadCast, updateCast, drawCast, castAt } from "../actors/npc.js";
import { quest, talkTo, inspect, moodNow, syncMap } from "../quest.js";
import { pause, openPause, updatePause, drawPause } from "../ui/pause.js";

const cam = { x: 0, y: 0 };
const banner = { y: -20, text: "" };   // the place name that drops in from the top

// Keep the hero in the middle, but never show past the edge of the map.
// A map smaller than the screen is simply centred.
function follow() {
  const w = mapw() * 8, h = maph() * 8;
  cam.x = w <= W ? (w - W) / 2 : clamp(hero.x + 5 - W / 2, 0, w - W);
  cam.y = h <= H ? (h - H) / 2 : clamp(hero.y - 6 - H / 2, 0, h - H);
}

function showBanner(text) {
  banner.text = text;
  banner.y = -20;
  tween(banner, { y: 5 }, 20, { ease: "back", then: () => tween(banner, { y: -20 }, 20, { ease: "in", delay: 100 }) });
}

// Step through an exit: note where we will appear, then restart this scene.
function travel(exit) {
  const p = cellToPixel(exit.tx, exit.ty);
  game.map = exit.to;
  game.x = p.x;
  game.y = p.y;
  game.dir = exit.dir;
  if (exit.door) sfx("door");
  go("world");
}

// A was pressed: is there someone, or something, right in front of the hero?
function interact() {
  const p = facingPoint();
  const someone = castAt(p.x, p.y);
  if (someone) return talkTo(someone);
  const spot = spotAt(game.map, flr(p.x / 16), flr(p.y / 16));
  if (spot) inspect(spot);
}

export const world = {
  init() {
    const here = MAPS[game.map];
    usemap(game.map);
    music(here.music);
    hero.x = game.x;
    hero.y = game.y;
    hero.dir = game.dir;
    hero.moving = false;
    loadCast(game.map);
    syncMap();
    setMood(moodNow());
    follow();
    pause.open = false;
    quest.next = null;
    if (!game.fight) showBanner(here.title);   // no banner when coming back from a battle
    game.fight = null;
  },

  update() {
    if (pause.open) return updatePause();
    // A message left for us (the opening line, or waking up after a lost fight).
    // It is shown here, not in init(): init() runs while the screen is still
    // faded to black, and a say() box would hold the fade there.
    if (game.note) {
      say(game.note);
      game.note = null;
      return;
    }
    // something queued to happen once the dialogue box closed (a gift, a battle)
    if (quest.next) {
      const job = quest.next;
      quest.next = null;
      return job();
    }
    if (btnp("start")) return openPause();

    updateHero(cast.list);
    updateCast(hero);
    follow();
    if (btnp("a")) interact();

    const cell = heroCell();
    const exit = exitAt(game.map, cell.x, cell.y);
    if (exit) travel(exit);

    // once lit, the lantern gives off a slow drift of sparks
    if (game.map === "village" && game.stage === 3 && frame() % 14 === 0) {
      burst(248, 134, [6, 5], 1, { speed: 0.3, life: 50, gravity: -0.01, angle: -PI / 2, spread: 1.5 });
    }
  },

  draw() {
    applyLight();
    cls(1);
    camera(cam.x, cam.y);
    layer(0);
    layer(1);
    drawCast();
    drawHero();
    sprites();       // the sorted sprites go here: above the walls, below the roofs
    layer(2);
    particles();     // drawn while the camera is still set, so sparks stay put in the world
    camera();        // back to plain screen positions for the HUD
    if (banner.y > -18) {
      const w = textw(banner.text) + 16;
      panel((W - w) / 2, banner.y, w, 15);
      print(banner.text, (W - w) / 2 + 8, banner.y + 4, 2);
    }
    if (pause.open) drawPause();
  },
};

scenes.world = world;
`;

export const HERO = String.raw`
// actors/hero.js: Wren, the hero.
//
// The picture is 16x24 pixels but the part that bumps into things is a
// small box at the feet (10x6). That lets the head overlap the wall
// behind, which is what makes a top-down world feel solid.
//   hero.x, hero.y   the top-left corner of the FEET box, in pixels
//   the sprite       is drawn 3 pixels left and 18 up from there

import { game } from "../state.js";

export const hero = { x: 0, y: 0, w: 10, h: 6, dir: "down", moving: false, running: false };

const AHEAD = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

// Copy the hero's place into the saved game (before saving, or before a battle).
export function rememberPlace() {
  game.x = hero.x;
  game.y = hero.y;
  game.dir = hero.dir;
}

// Which big tile are the feet on?
export function heroCell() {
  return { x: flr((hero.x + 5) / 16), y: flr((hero.y + 3) / 16) };
}

// A point 13 pixels in front of the feet: whatever is there gets talked to.
export function facingPoint() {
  const a = AHEAD[hero.dir];
  return { x: hero.x + 5 + a[0] * 13, y: hero.y + 3 + a[1] * 13 };
}

// One axis at a time, so the hero slides along walls and people.
// move() stops at solid tiles; people are boxes, checked with overlap().
function step(dx, dy, people) {
  const oldX = hero.x, oldY = hero.y;
  const stuck = people.some((p) => overlap(hero, p));   // already overlapping: let the hero walk free
  move(hero, dx, dy);
  if (!stuck && people.some((p) => overlap(hero, p))) {
    hero.x = oldX;
    hero.y = oldY;
  }
}

export function updateHero(people) {
  let dx = 0, dy = 0;
  if (btn("left")) dx -= 1;
  if (btn("right")) dx += 1;
  if (btn("up")) dy -= 1;
  if (btn("down")) dy += 1;
  hero.moving = dx !== 0 || dy !== 0;
  if (!hero.moving) return;

  // Face the way we walk. On a diagonal, keep facing as before.
  if (dy === 0) hero.dir = dx < 0 ? "left" : "right";
  else if (dx === 0) hero.dir = dy < 0 ? "up" : "down";

  hero.running = btn("b");
  let speed = hero.running ? 1.75 : 1;
  if (dx !== 0 && dy !== 0) speed *= 0.75;   // so diagonals are not faster
  step(dx * speed, 0, people);
  step(0, dy * speed, people);
  if (frame() % (hero.running ? 10 : 16) === 0) sfx("step");
}

export function drawHero() {
  const side = hero.dir === "left" || hero.dir === "right";
  const name = side ? "hero side" : "hero " + hero.dir;
  const opts = { flipX: hero.dir === "left", z: hero.y + 6 };   // z = the feet: lower on screen is nearer
  if (hero.moving) opts.speed = hero.running ? 5 : 8;
  else opts.frame = 0;                                          // frame 0 of each walk is standing still
  aspr(name, hero.x - 3, hero.y - 18, opts);
  hitbox(hero.x, hero.y, hero.w, hero.h);
}
`;

export const NPC = String.raw`
// actors/npc.js: the villagers (and the Bramble waiting on the road).
//
// Who they are comes from data/npcs.json. For the map we are on, each
// becomes a little object with a box at the feet, like the hero's. The
// box reaches a little below the feet, so the hero stops a step short
// instead of standing on their toes.

import people from "../data/npcs.json";
import { game } from "../state.js";

// Shared through an object: cast.list is replaced on every map change,
// and other files must always see the new list.
export const cast = { list: [] };

export function loadCast(mapName) {
  cast.list = people
    .filter((p) => p.map === mapName && !(p.hideIf && game.flags[p.hideIf]))
    .map((p) => ({ ...p, x: p.at[0] * 16, y: p.at[1] * 16 + 7, w: 16, h: 13, heading: 1 }));
}

// Anyone with "walk": [from, to] strolls between those two columns,
// and politely waits if the hero is in the way.
export function updateCast(hero) {
  for (const n of cast.list) {
    if (!n.walk) continue;
    const old = n.x;
    n.x += n.heading * 0.25;
    if (overlap(n, hero)) n.x = old;
    if (n.x <= n.walk[0] * 16) n.heading = 1;
    if (n.x >= n.walk[1] * 16) n.heading = -1;
  }
}

export function drawCast() {
  cast.list.forEach((n, i) => {
    const breath = flr(frame() / 30 + i) % 2;   // two frames, each villager a little out of step
    spr(n.sprite + breath * 2, n.x, n.y - 16, { w: 2, h: 3, flipX: n.heading < 0, z: n.y + 8 });
    hitbox(n.x, n.y, n.w, n.h, 6);
  });
}

// Who is at this point? The reach is a little bigger than the feet box.
// "counter": true lets you talk across the shop counter, one tile further down.
export function castAt(px, py) {
  return cast.list.find((n) => px >= n.x - 1 && px < n.x + 17 && py >= n.y - 9 && py < n.y + 9 + (n.counter ? 16 : 0)) || null;
}
`;

export const QUEST = String.raw`
// quest.js: the story.
//
// Talking is driven by data: each villager in data/npcs.json has a list
// of rules, and the first rule that fits the moment is used. So most of
// the "writing" needs no code at all. Only the two special moments,
// taking the oil and lighting the lantern, are written out here.

import { game } from "./state.js";
import { MAPS, setBig, STUMP, FLASK } from "./maps.js";
import { light, setMood } from "./light.js";
import { rememberPlace } from "./actors/hero.js";
import { go } from "./scenes/list.js";
import items from "./data/items.json";

// say() makes the game wait, but the code after it runs straight away.
// Anything that must happen AFTER the box closes is parked here, and
// the world scene runs it on its next update.
export const quest = { next: null };

function fits(rule) {
  if (rule.stage !== undefined && rule.stage !== game.stage) return false;
  if (rule.flag && !game.flags[rule.flag]) return false;
  if (rule.unless && game.flags[rule.unless]) return false;
  return true;
}

export function talkTo(n) {
  const rule = n.talk.find(fits);
  if (!rule) return;
  for (const text of rule.lines) say(text, n.name ? { who: n.name, portrait: n.portrait } : {});
  const then = rule.then || {};
  if (then.stage !== undefined) game.stage = then.stage;
  if (then.flag) game.flags[then.flag] = true;
  if (then.give) quest.next = () => give(then.give);
  if (then.battle) quest.next = () => startBattle(then.battle);
}

function give(id) {
  game.items[id] = (game.items[id] || 0) + 1;
  sfx("heal");
  say("Wren got a " + items[id].name + "! " + items[id].about);
}

function startBattle(fight) {
  rememberPlace();        // so we come back to this very spot
  game.fight = fight;
  go("battle");
}

// Which mood (see light.js) suits this map at this point in the story?
export function moodNow() {
  if (MAPS[game.map].indoors) return "indoors";
  return game.stage >= 3 ? "lit" : game.stage === 2 ? "dusk" : "day";
}

// The running game can change a map (mset), but a saved game only stores
// the quest stage. So on arriving, put the map back in step with the story.
export function syncMap() {
  if (game.map === "forest") setBig(38, 4, game.stage >= 2 ? STUMP : FLASK, 1);
}

// Looking at a "spot" from maps.js.
export function inspect(spot) {
  if (spot.text) return say(spot.text);
  if (spot.id === "home") {
    say(game.stage >= 3 ? "Home. Bed sounds wonderful... after one more look at the lantern." : "Home. But there is no time to rest just yet.");
  }
  if (spot.id === "flask") {
    if (game.stage >= 2) say("Tobin's stump. A ring of oil where the flask stood.");
    else takeOil();
  }
  if (spot.id === "lantern") {
    if (game.stage === 2) lightLantern();
    else say(game.stage >= 3 ? "The lantern burns warm and steady." : "The village lantern. Not a drop of oil left in it.");
  }
}

function takeOil() {
  setBig(38, 4, STUMP, 1);
  game.items.oil = 1;
  game.stage = 2;
  sfx("heal");
  burst(38 * 16 + 8, 4 * 16 + 4, [6, 2], 14, { speed: 1, life: 30 });
  setMood("dusk", 300);     // evening falls while Wren reads the note
  say("Wren got the Lantern oil!");
  say("The sun is slipping behind the trees. Better hurry back to the village.");
}

function lightLantern() {
  game.items.oil = 0;
  game.stage = 3;
  sfx("light");
  shake(2, 12);
  burst(248, 136, [2, 6, 5, 4], 40, { speed: 1.8, life: 50 });
  light.flash = 0.75;                      // a burst of light...
  tween(light, { flash: 0 }, 50);          // ...that fades,
  setMood("lit", 120);                     // while the whole village warms up
  say("Wren pours in the oil and strikes a spark. The lantern catches!");
  say("Warm light spills over the square, and window after window answers it.");
  say("THE END. Thank you for playing Lantern Road. (You can keep wandering.)");
}
`;

export const MENU = String.raw`
// ui/menu.js: a list of choices with a cursor.
//
// A menu is only { items, at }: the labels, and which one the cursor is
// on. The title screen, the pause menu and the battle all share these
// four small functions, each deciding for itself what a choice does.

export function makeMenu(items) {
  return { items, at: 0 };
}

// Up and down move the cursor, wrapping round at the ends.
export function moveMenu(menu) {
  const n = menu.items.length;
  if (btnp("up")) { menu.at = (menu.at + n - 1) % n; sfx("move"); }
  if (btnp("down")) { menu.at = (menu.at + 1) % n; sfx("move"); }
}

export function picked(menu) {
  return menu.items[menu.at];
}

// Draw it in a panel. The cursor (tile 832) only shows while the menu is "active".
export function drawMenu(menu, x, y, w, active) {
  panel(x, y, w, menu.items.length * 11 + 9);
  menu.items.forEach((label, i) => print(label, x + 16, y + 6 + i * 11, 2));
  if (active) spr(832, x + 5 + (frame() % 40 < 20 ? 0 : 1), y + 6 + menu.at * 11);
}
`;

export const PAUSE = String.raw`
// ui/pause.js: the START menu.
//
// The world scene stops updating the hero while pause.open is true, and
// draws this on top. Saving is two steps: copy the hero's place into the
// game object, then write the whole object.

import { game, saveGame, useTonic, GOALS } from "../state.js";
import { makeMenu, moveMenu, drawMenu, picked } from "./menu.js";
import { rememberPlace } from "../actors/hero.js";
import { go } from "../scenes/list.js";

export const pause = { open: false, message: "" };
const menu = makeMenu(["Resume", "Tonic", "Save", "Title"]);

export function openPause() {
  pause.open = true;
  pause.message = "";
  menu.at = 0;
  sfx("confirm");
}

export function updatePause() {
  if (btnp("start") || btnp("b")) {
    pause.open = false;
    sfx("cancel");
    return;
  }
  moveMenu(menu);
  if (!btnp("a")) return;
  const choice = picked(menu);
  if (choice === "Resume") pause.open = false;
  if (choice === "Tonic") {
    const healed = useTonic();
    pause.message = healed ? "Wren feels better: +" + healed + " HP." : game.items.tonic ? "Wren feels fine already." : "No tonics left.";
    sfx(healed ? "heal" : "cancel");
  }
  if (choice === "Save") {
    rememberPlace();
    saveGame();
    pause.message = "Saved. See you soon!";
    sfx("confirm");
  }
  if (choice === "Title") {
    pause.open = false;
    go("title");
  }
}

export function drawPause() {
  drawMenu(menu, 8, 8, 66, true);

  panel(80, 8, 152, 100);
  print("Wren", 88, 15, 6);
  print("HP " + game.hp + "/" + game.maxHp, 88, 27, 2);
  rectfill(150, 28, 72, 5, 15);
  rectfill(150, 28, 72 * game.hp / game.maxHp, 5, 7);
  spr(833, 88, 39);
  print("Tonic x" + game.items.tonic, 99, 39, 2);
  if (game.items.oil) {
    spr(834, 160, 39);
    print("Oil", 171, 39, 2);
  }
  print("Goal", 88, 54, 6);
  print(wrap(GOALS[game.stage], 136), 88, 65, 2);

  if (pause.message) {
    panel(8, 136, 224, 16);
    print(pause.message, 14, 140, 2);
  }
}
`;
