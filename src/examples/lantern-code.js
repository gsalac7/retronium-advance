// =====================================================================
//  lantern-code.js: the game's own code files, part 1 (the backbone)
// ---------------------------------------------------------------------
//  "Lantern Road" is written as a dozen small files, the way you would
//  write it in the CODE tab. Here they are kept as text. This part has
//  the files everything else leans on:
//     main.js          starts the game
//     state.js         the one shared game-state object, saving, loading
//     maps.js          what is where: exits, spawn points, things to read
//     light.js         time of day: tints palettes, lights the lantern
//     scenes/list.js   the list of scenes, so scenes can reach each other
//     scenes/title.js  the title screen
//  Part 2 (lantern-code-world.js) is walking around; part 3
//  (lantern-code-battle.js) is the battle.
//
//  String.raw keeps backslashes exactly as typed. Game code in here must
//  not use backticks or dollar-brace, which would end or break the text.
// =====================================================================

export const MAIN = String.raw`
// main.js: every game starts here.
//
// Lantern Road is split into small files, one job each:
//   state.js          the saved game: where you are, HP, items, the quest
//   maps.js           exits, spawn points and things to read on each map
//   light.js          the time of day (palette tints) and the lantern's glow
//   quest.js          the story: what talking and looking at things does
//   actors/hero.js    walking, running, bumping into things
//   actors/npc.js     the villagers
//   ui/menu.js        a little list-with-a-cursor used by every menu
//   ui/pause.js       the START menu: status and saving
//   ui/battle-view.js how the battle is drawn
//   scenes/title.js, scenes/world.js, scenes/battle.js   the three screens
//   data/*.json       villagers and their lines, items, monsters
//
// A scene is an object with init(), update() and draw(). scene(x) hands
// the game loop to one of them, so this file has almost nothing to do.

import { scenes } from "./scenes/list.js";
import "./scenes/title.js";
import "./scenes/world.js";
import "./scenes/battle.js";
import { rememberColours } from "./light.js";

function init() {
  font("big");
  // Walls live on layers 0 (water) and 1 (things). Layer 2 is roofs and
  // tree tops: you walk BEHIND those, so they must never block.
  collidelayers(0, 1);
  rememberColours();
  scene(scenes.title);
}
`;

export const STATE = String.raw`
// state.js: the one object that knows how the adventure is going.
//
// Everything worth saving lives in "game". Other files import it and
// read or change it; nothing else is remembered between play sessions.
// Keeping it in ONE plain object makes saving a single line.

import { MAPS, cellToPixel } from "./maps.js";
import items from "./data/items.json";

export const game = {};

// What Wren should be doing, by quest stage (shown in the pause menu).
export const GOALS = [
  "Talk to Mara by the lantern post.",
  "Find the oil at Tobin's camp, east along the forest road.",
  "Bring the oil back and light the village lantern.",
  "The lantern is lit. Enjoy the evening!",
];

function fresh() {
  const start = MAPS.village.start;
  const p = cellToPixel(start.x, start.y);
  return {
    map: "village", x: p.x, y: p.y, dir: start.dir,   // where the hero is
    hp: 24, maxHp: 24,
    stage: 0,                 // the quest: 0 arrived, 1 asked to fetch oil, 2 carrying it, 3 lantern lit
    flags: {},                // one-off happenings, like flags.tonic or flags.beatBramble
    items: { tonic: 0, oil: 0 },
    fight: null,              // set just before a battle: { foes: [...], flag }
    note: "Late afternoon in Lanternfall. Mara is waving from the lantern post. ({DPAD} walk, {A} talk, hold {B} to run, {START} menu)",
  };
}

export function newGame() {
  for (const key in game) delete game[key];
  Object.assign(game, fresh());
}

export function saveGame() {
  save("slot", game);
}

export function hasSave() {
  return load("slot") !== null;
}

// Start from a fresh game, then lay the saved values over it. That way an
// old save still works after you add new things to fresh().
export function loadGame() {
  const data = load("slot");
  if (!data) return false;
  newGame();
  Object.assign(game, data);
  game.fight = null;
  game.note = null;
  return true;
}

// Drink a tonic. Returns how much it healed (0 if there was none, or no need).
export function useTonic() {
  if (game.items.tonic < 1 || game.hp >= game.maxHp) return 0;
  const before = game.hp;
  game.items.tonic -= 1;
  game.hp = min(game.maxHp, game.hp + items.tonic.heal);
  return game.hp - before;
}

newGame();
`;

export const MAPS_FILE = String.raw`
// maps.js: what is where.
//
// The pictures of the maps are made in the MAPS tab. This file holds what
// a picture can't say: where the doors lead, where you appear, and the
// things you can look at. Positions are in BIG tiles (16x16 pixels, a
// 2x2 block of map cells), which is how the maps were drawn.

export const MAPS = {
  village: {
    title: "Lanternfall",
    music: "village",
    start: { x: 23, y: 5, dir: "down" },
    exits: [
      { x: 7, y: 4, to: "shop", tx: 7, ty: 8, dir: "up", door: true },
      { x: 31, y: 10, to: "forest", tx: 1, ty: 4, dir: "right" },
      { x: 31, y: 11, to: "forest", tx: 1, ty: 4, dir: "right" },
    ],
    spots: [
      { x: 15, y: 9, id: "lantern" },
      { x: 23, y: 4, id: "home" },
      { x: 4, y: 14, text: "Otto's house. He is down at the pond, as always." },
      { x: 28, y: 9, text: "EAST: the forest road. Mind the brambles." },
    ],
  },
  shop: {
    title: "Pim's shop",
    music: "village",
    indoors: true,
    exits: [{ x: 7, y: 9, to: "village", tx: 7, ty: 5, dir: "down", door: true }],
    spots: [
      { x: 10, y: 2, text: "A lamp oil barrel. Empty, down to the last drop." },
      { x: 11, y: 2, text: "Another barrel. This one smells of pickles." },
      { x: 11, y: 5, text: "A half-finished cup of tea, still warm." },
    ],
  },
  forest: {
    title: "Forest road",
    music: "village",
    exits: [{ x: 0, y: 4, to: "village", tx: 30, ty: 10, dir: "left" }],
    spots: [
      { x: 3, y: 3, text: "WEST: Lanternfall. EAST: Tobin's camp." },
      { x: 38, y: 3, text: "TOBIN'S CAMP. Gone fishing. Help yourself to the oil." },
      { x: 38, y: 4, id: "flask" },
    ],
  },
};

// Tile numbers this code needs (the full table is in the ART tab's notes).
export const STUMP = 20;
export const FLASK = 22;

// A big-tile position -> where the hero's feet box goes, in pixels.
export function cellToPixel(cx, cy) {
  return { x: cx * 16 + 3, y: cy * 16 + 8 };
}

export function exitAt(mapName, cx, cy) {
  return MAPS[mapName].exits.find((e) => e.x === cx && e.y === cy) || null;
}

export function spotAt(mapName, cx, cy) {
  return MAPS[mapName].spots.find((s) => s.x === cx && s.y === cy) || null;
}

// Change one big tile of the current map (four cells). The sheet is 32
// tiles wide, so the tile below another is always its number + 32.
export function setBig(cx, cy, tile, onLayer) {
  for (let dy = 0; dy < 2; dy++) {
    for (let dx = 0; dx < 2; dx++) mset(cx * 2 + dx, cy * 2 + dy, tile + dx + dy * 32, onLayer);
  }
}
`;

export const LIGHT = String.raw`
// light.js: the time of day.
//
// Nothing is redrawn to make evening fall. Every colour on screen is a
// slot in a palette, so changing the SLOT changes everything painted
// with it at once. Each frame we take the colours the project was saved
// with and multiply them by the mood's red, green and blue.
//
// Two slots of the town palette are special: 14 is window glass and 15
// is the lantern's panes. "glow" fades them from cold to warm yellow.

const TINTED = [1, 2, 3, 4, 5];      // land, town, hero, villagers, monsters
const WARM = [31, 27, 13];           // lamplight
const MOODS = {
  day: { r: 1, g: 1, b: 1, glow: 0 },
  dusk: { r: 0.74, g: 0.62, b: 0.84, glow: 0 },
  lit: { r: 0.8, g: 0.66, b: 0.7, glow: 1 },
  indoors: { r: 1, g: 0.96, b: 0.9, glow: 0 },
};

// These numbers are what tween() slides about; "flash" is a burst of light.
export const light = { r: 1, g: 1, b: 1, glow: 0, flash: 0 };

const saved = [];   // saved[palette][slot] = [r, g, b] as the project has them

export function rememberColours() {
  for (let p = 0; p < 16; p++) {
    saved[p] = [];
    for (let s = 0; s < 16; s++) saved[p][s] = getpal(p, s);
  }
}

// setMood("dusk") changes at once; setMood("dusk", 300) drifts there over 5 seconds.
export function setMood(name, frames) {
  const mood = MOODS[name];
  if (frames) tween(light, mood, frames, "inout");
  else Object.assign(light, mood);
}

const blend = (from, to, k) => [lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k)];

// The pool of light under the lantern. The map cells near the post use
// palettes 6-9, which are copies of the land and town palettes:
//   [the copy, what it copies, how strongly the lamp reaches it]
const LAMPLIT = [[6, 1, 1], [7, 2, 1], [8, 1, 0.5], [9, 2, 0.5]];
const LAMP = [1.2, 1.02, 0.7];       // lamplight on a colour: more red, less blue

// Call once per frame, from draw().
export function applyLight() {
  for (const p of TINTED) {
    for (let s = 1; s < 16; s++) {
      const c = saved[p][s];
      setpal(p, s, c[0] * light.r, c[1] * light.g, c[2] * light.b);
    }
  }
  // unlit (glow 0) the copies match the rest of the world; lit, they turn warm and bright
  for (const [copy, from, reach] of LAMPLIT) {
    const k = light.glow * reach;
    for (let s = 1; s < 16; s++) {
      const c = saved[from][s];
      setpal(copy, s, c[0] * lerp(light.r, LAMP[0], k), c[1] * lerp(light.g, LAMP[1], k), c[2] * lerp(light.b, LAMP[2], k));
    }
  }
  // windows glow steadily, the lantern flickers a little (in the town palette and its copies)
  const glass = blend(getpal(2, 14), WARM, light.glow * 0.85);
  const flame = blend(getpal(2, 15), WARM, light.glow * (0.9 + 0.1 * sin(t() * 9)));
  for (const p of [2, 7, 9]) {
    setpal(p, 14, glass[0], glass[1], glass[2]);
    setpal(p, 15, flame[0], flame[1], flame[2]);
  }
  // the pond shimmers: its highlight colour drifts toward plain water and back
  const ripple = blend(getpal(1, 13), getpal(1, 12), 0.35 + 0.35 * sin(t() * 2));
  setpal(1, 13, ripple[0], ripple[1], ripple[2]);
  fade(light.flash, 31, 28, 20);
}
`;

export const SCENE_LIST = String.raw`
// scenes/list.js: the list of scenes.
//
// The world starts battles and battles return to the world. If those two
// files imported each other, whichever loaded second would find the
// first one only half made. So each scene file adds itself to this list
// instead, and go("battle") looks it up when it is needed.

export const scenes = {};

// Switch scene with a fade through black.
export function go(name) {
  scene(scenes[name], "fade");
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen.
//
// The backdrop is simply the village map at night, drifting from side to
// side. "Continue" only appears when there is a saved game.

import { scenes, go } from "./list.js";
import { newGame, loadGame, hasSave } from "../state.js";
import { makeMenu, moveMenu, drawMenu, picked } from "../ui/menu.js";
import { setMood, applyLight } from "../light.js";

const menu = makeMenu([]);

export const title = {
  init() {
    usemap("village");
    setMood("lit");
    music("village");
    menu.items = hasSave() ? ["Continue", "New game"] : ["New game"];
    menu.at = 0;
  },

  update() {
    moveMenu(menu);
    if (btnp("a") || btnp("start")) {
      sfx("confirm");
      if (picked(menu) === "Continue") loadGame(); else newGame();
      go("world");
    }
  },

  draw() {
    applyLight();
    cls(1);
    camera(132 + sin(t() * 0.25) * 60, 72);
    layer(0);
    layer(1);
    layer(2);
    camera();
    panel(40, 14, 160, 40);
    print("Lantern Road", 50, 21, 6, { scale: 2, shadow: 5 });
    print("a small evening errand", 62, 41, 2);
    drawMenu(menu, 78, 98, 84, true);
    print("{A} choose", 96, 146, 2, { shadow: 1 });
  },
};

scenes.title = title;
`;

// ---- data files: written as objects here, saved into the project as JSON ----

export const ITEMS = {
  tonic: { name: 'Tonic', heal: 12, about: 'Restores 12 HP. Use it from the pause menu or in a fight.' },
  oil: { name: 'Lantern oil', about: 'A full flask for the village lantern.' },
};

export const ENEMIES = {
  bramble: { name: 'Bramble', hp: 12, atk: 2, sprite: 512 },
  moth: { name: 'Gloom Moth', hp: 7, atk: 1, sprite: 516 },
};

// Each villager: where they stand (big tiles), their pictures, and "talk": a list of
// rules. The first rule that fits is used. A rule can ask for a quest stage, a flag
// ("flag") or a missing flag ("unless"); "then" says what talking changes.
export const NPCS = [
  {
    id: 'mara', name: 'Mara', map: 'village', at: [17, 9], sprite: 288, portrait: 384,
    talk: [
      { stage: 0, lines: ['Wren! Thank goodness. The village lantern has burned dry.', 'Without its light, travellers lose the road after dark.', 'Old Tobin keeps a flask of oil at his camp, east along the forest road. Would you fetch it before dusk?'], then: { stage: 1 } },
      { stage: 1, lines: ['Tobin\'s camp is at the far end of the forest road, to the east.', 'Pim might spare a tonic for the trip. Her shop is the house with the sign.'] },
      { stage: 2, lines: ['You found the oil! And just as the light is going.', 'Go on, fill the lantern. You have earned the honour.'] },
      { stage: 3, lines: ['Look at that glow. The road is safe again tonight.', 'Thank you, Wren. Rest well.'] },
    ],
  },
  {
    id: 'jun', name: 'Jun', map: 'village', at: [10, 13], walk: [9, 15], sprite: 292, portrait: 388,
    talk: [
      { stage: 2, lines: ['It is nearly night! Hurry, hurry!'] },
      { stage: 3, lines: ['It is so bright! Look, I can see my shadow!'] },
      { lines: ['I am not scared of the dark.', '...Is it getting dark?'] },
    ],
  },
  {
    id: 'otto', name: 'Otto', map: 'village', at: [18, 15], sprite: 296, portrait: 392,
    talk: [
      { stage: 3, lines: ['Lantern light dancing on the pond. Prettiest sight I know.'] },
      { lines: ['Fish bite best at dusk.', 'In a hurry? Hold {B} to run. And press {START} now and then to save.'] },
    ],
  },
  {
    id: 'pim', name: 'Pim', map: 'shop', at: [2, 2], counter: true, sprite: 300, portrait: 396,
    talk: [
      { unless: 'tonic', lines: ['Evening, Wren! Off to the forest, I hear?', 'Take this tonic, on the house. Brambles have a nasty scratch.'], then: { flag: 'tonic', give: 'tonic' } },
      { stage: 3, lines: ['I can see the lantern from my window again. Lovely.'] },
      { lines: ['Drink a tonic from the pause menu, or pick Item in a fight.'] },
    ],
  },
  {
    id: 'bramble', name: '', map: 'forest', at: [21, 4], sprite: 304, hideIf: 'beatBramble',
    talk: [
      { lines: ['A thorny Bramble blocks the road. It rustles angrily!'], then: { battle: { foes: ['bramble', 'moth'], flag: 'beatBramble' } } },
    ],
  },
];
