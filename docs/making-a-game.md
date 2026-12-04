# Making a bigger game

A small game fits in `main.js`. A role-playing game with towns, battles, menus and a story does not, and the
console is built for that: many code files, many maps, named animations and songs. This page is a layout that
scales. The **Lantern Road** example is a small, complete game organised exactly this way; open it alongside.

## A folder plan

```
main.js              starts the game: loads a save or shows the title
state.js             the one object that holds the whole game's state
data/
  items.json         names, prices, effects
  npcs.json          who stands where and what they say
  enemies.json
scenes/
  title.js           each scene has init(), update(), draw()
  world.js           walking around maps
  battle.js
  menu.js
actors/
  hero.js            movement, animation
  npc.js
ui/
  window.js          panels, cursors, text helpers
maps.js              what each map connects to: exits, spawn points, music
```

Rules of thumb that keep it pleasant:

- **One job per file**, and keep files short enough to read in one sitting (a couple of hundred lines).
- **Data in `.json`, behaviour in `.js`.** Adding a new potion should mean editing a list, not code.
- **One state object.** Everything worth saving lives in it, so saving the game is one line.

## One state object

```js
// state.js
export const state = {
  map: "village", x: 120, y: 96, facing: "down",
  hp: 20, maxHp: 20, gold: 0,
  items: {},          // { potion: 2 }
  flags: {},          // { metElder: true, bridgeFixed: false }
};

export function saveGame() { save("slot1", state); }

export function loadGame() {
  const saved = load("slot1");
  if (saved) Object.assign(state, saved);
  return !!saved;
}
```

Every file imports `state` and reads or changes it. Because it is an object, everyone sees the same one
(see "Imports are copies" in [Code](code-editor.md)).

## Scenes

A scene is an object with its own `init`, `update` and `draw`. `scene(next, "fade")` fades to black, switches,
and fades back in.

```js
// scenes/world.js
import { state } from '../state.js';
import { battle } from './battle.js';

export const world = {
  init() { usemap(state.map); music(state.map === "forest" ? "forest" : "village"); },
  update() { /* walk, talk, check for exits */ },
  draw() { /* layers, sprites, HUD */ },
};
```

```js
// main.js
import { title } from './scenes/title.js';
function init() { font("big"); scene(title); }
```

Two scenes that need each other (the world starts a battle; the battle returns to the world) can import each
other, as long as they only *use* each other inside functions, not at the top of the file.

## Drawing a top-down world

Use the four layers for depth, with characters in the middle:

| Layer | Holds | Drawn |
|---|---|---|
| 0 | ground: grass, paths, water, floors | first |
| 1 | things you bump into: walls, trunks, fences, furniture | second |
| | characters, sorted by their feet | `sprites()` |
| 2 | things you walk *behind*: roofs, tree tops, door arches | after characters |
| 3 | weather, light shafts, fog | last |

```js
draw() {
  cls(0);
  camera(camX, camY);
  layer(0);
  layer(1);
  for (const who of everyone) {
    // z = the y of their feet: lower on the screen is drawn later, so it overlaps
    aspr(who.anim, who.x, who.y, { z: who.y + 24, flipX: who.left });
  }
  sprites();          // draw the sorted characters now...
  layer(2);           // ...so roofs and tree tops cover them
  camera();           // HUD ignores the camera
  print("GOLD " + state.gold, 4, 4, 2);
}
```

Most 16-bit RPG tilesets use 16 × 16 squares. On this console that is a 2 × 2 block of tiles; the map editor
has a 16 × 16 grid and snap for exactly this.

### Walking and walls

Tick **flag 0** on wall tiles in the Art tab; `move()` then stops at them. Give the hero a hitbox that is only
their feet, so their head can overlap a wall above them:

```js
const feet = { x: hero.x + 3, y: hero.y + 16, w: 10, h: 8 };
move(feet, dx, dy);
hero.x = feet.x - 3; hero.y = feet.y - 16;
```

`collidelayers(1)` makes only layer 1 block, so decoration on other layers never traps anyone. Other flags are
yours to use: `flagat(x, y, 2)` might mean "tall grass: battles happen here".

### Keeping the camera on the map

```js
camX = clamp(hero.x - 112, 0, mapw() * 8 - W);
camY = clamp(hero.y - 68, 0, maph() * 8 - H);
```

### Moving between maps

Keep exits as data: "standing on this cell of this map sends you there".

```js
// maps.js
export const EXITS = {
  village: [{ x: 30, y: 12, to: "house", at: [7, 12] }],
  house:   [{ x: 7,  y: 13, to: "village", at: [30, 13] }],
};
```

When the hero steps on one: set `state.map` and position, `usemap(state.map)`, and fade.
Maps changed by the game (`mset` to open a chest) reset when the game restarts; record what changed in
`state.flags` and re-apply it in the scene's `init()`.

## Talking

```js
say("The bridge washed out again. Could you fetch rope from the mill?", { who: "Mira", portrait: 320 });
```

- The game waits while a box is open: `update()` is not called, `draw()` still is.
- Several `say()` calls queue up, one after another.
- `portrait` is the first tile of a 32 × 32 face (a 4 × 4 block of tiles).
- For choices and menus, draw your own with `panel()` and move a cursor with `btnp("up")` / `btnp("down")`.

## Battles and menus

A turn-based battle is a little state machine: whose turn is it, and what are we waiting for?

```js
export const battle = {
  init() { this.phase = "menu"; this.cursor = 0; music("battle"); },
  update() {
    if (this.phase === "menu") {
      if (btnp("down")) this.cursor = (this.cursor + 1) % 4;
      if (btnp("up")) this.cursor = (this.cursor + 3) % 4;
      if (btnp("a")) this.choose(this.cursor);
    } else if (this.phase === "enemy") { /* ... */ }
  },
  draw() { /* background, enemies, panel() with the choices */ },
};
```

`tween()` is good for sliding HP bars and lunging attackers, `shake()` and `burst()` for hits, and
`fade(1, 31, 31, 31)` for a white flash (set it back with `fade(0)` a few frames later).

## Mood with palettes

Because the screen stores colour numbers, changing a palette recolours everything at once:

```js
// dusk: push the terrain palette toward orange
for (let slot = 1; slot < 16; slot++) {
  const [r, g, b] = getpal(2, slot);
  setpal(2, slot, min(31, r + 4), g, max(0, b - 4));
}
```

`resetpal(2)` puts it back. `fade(0.4)` darkens the whole screen for night or a cave.
Give friends and foes the same tiles with different palettes: `spr(n, x, y, { pal: 5 })`.

## Music that follows the game

`music("name")` does nothing if that song is already playing, so it is safe to call whenever a scene starts.
Sound effects borrow channels 7 down to 4; keep the tune's most important parts on channels 0-3.

## Saving

Save at save points or from a menu: `saveGame()` from the state file above. On the title screen, show
"Continue" when `load("slot1")` returns something.

## Bringing over a game made elsewhere

If you have an existing HTML5 canvas game (for example one that draws its own pixel art in code), the pieces map across like this:

| In a plain canvas game | On the console |
|---|---|
| `ctx.fillRect`, `ctx.drawImage` | `rectfill`, `spr`, `layer` |
| Art drawn by code each frame | Draw it once into the tile sheet in `init()` with `sset()`, or redraw it in the Art tab, then use `spr` |
| Tile arrays in code | Maps made in the Maps tab (or filled with `mset()` in `init()`) |
| Web Audio code for tunes | Instruments + patterns in the Music tab, `music()` |
| `localStorage` saves | `save()` / `load()` |
| Gamepad API polling | `btn()` / `btnp()` already include gamepads |
| A 384 × 216 canvas | 240 × 160: plan screens in 8-pixel tiles (30 × 20 of them) |

Port one scene at a time: get walking around one map working first, then dialogue, then battles.
