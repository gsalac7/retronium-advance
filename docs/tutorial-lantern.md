# Tutorial: how Lantern Road is made

Lantern Road is the small role-playing game that comes with Retronium Advance: a village, a shop, a forest
road, four people to talk to, one errand and one fight. It takes five minutes to finish and it is built the
way a much bigger game would be. This page walks through all of it so that you can rebuild it, or bend it
into a game of your own. Every piece of code in the guided walk is copied from the game exactly as it ships.

## What you will learn

- How a **scene list** lets the world start a battle and the battle return to the world without the two files
  ever importing each other.
- How one **state object** holds everything worth saving, so saving and loading are a line each.
- How maps are joined with **exits** and **spawn points** kept as plain data.
- How **dialogue rules** in a JSON file drive the story, and how the quest moves forward.
- How to draw characters **between** map layers, sorted by their feet, so roofs and tree tops cover them.
- How one tiny **menu helper** serves the title screen, the pause menu and the battle.
- How a **turn-based battle** runs from the first slide-in to winning or losing.
- How **time of day** is made by tinting palettes, and how the lantern throws a pool of light with no extra art.

## Open it and play

Choose **Project > Example games** and pick **Lantern Road**. It opens as a project of your own; opening the
example again gives you a fresh copy. Press **Run**, then click the game screen so it has the keyboard.

| Button | Key | While walking | In menus and battles |
|---|---|---|---|
| D-pad | arrow keys | walk | move the cursor |
| A | Z | talk, look at things | choose |
| B | X | hold to run | go back |
| Start | Enter | open the pause menu | close the pause menu |

Play it through once before reading on:

1. Talk to **Mara** by the lantern post in the middle of the village.
2. Step into the house with the sign (north-west). **Pim** gives you a tonic.
3. Follow the path east into the forest. A **Bramble** blocks the road: talk to it to start the fight.
4. At the far east end, look at the stump to take the **oil**. Evening starts to fall.
5. Walk back and look at the lantern post. The village lights up.

Press Start for the pause menu. **Save** there, and the title screen will offer **Continue**.

## A map of the project

### Code and data files

| File | Its job |
|---|---|
| `main.js` | Starts the game: sets the font, says which layers are walls, shows the title. |
| `state.js` | The one `game` object, plus new game, save, load and drinking a tonic. |
| `maps.js` | What a picture cannot say: exits, where you appear, things you can look at. |
| `light.js` | Time of day: tints the palettes every frame and glows the lantern. |
| `quest.js` | The story: runs the dialogue rules, gives items, starts the battle, lights the lantern. |
| `actors/hero.js` | Wren: walking, running, bumping into things, drawing. |
| `actors/npc.js` | The villagers (and the Bramble on the road): standing, strolling, drawing. |
| `scenes/list.js` | The scene list. Ten lines, and the reason the game holds together. |
| `scenes/title.js` | The title screen. |
| `scenes/world.js` | Walking around any map: camera, layers, exits, talking. |
| `scenes/battle.js` | The rules of the fight. |
| `ui/menu.js` | A list with a cursor. Used by the title, the pause menu and the battle. |
| `ui/pause.js` | The Start menu: status, tonic, save, back to title. |
| `ui/battle-view.js` | How the fight is drawn. |
| `data/npcs.json` | Every villager: map, position, pictures, and their list of dialogue rules. |
| `data/items.json` | `tonic` (heals 12) and `oil`, each with a name and a description. |
| `data/enemies.json` | `bramble` (12 HP, attack 2, picture 512) and `moth` (7 HP, attack 1, picture 516). |

### Palettes

A palette is a set of 16 colours; the project has 16 of them.

| Palette | Used for | Notes |
|---|---|---|
| 0 | text, panels, sparks | the console's default: colour 1 is dark, 2 is cream, 6 is yellow |
| 1 | land: grass, path, water, trees | tinted by the time of day |
| 2 | town: walls, roofs, wood, stone | tinted; slot 14 (window glass) and slot 15 (lantern panes) glow |
| 3, 4, 5 | Wren, villagers and portraits, monsters | tinted |
| 6, 7 | bright lamplight | copies of palettes 1 and 2, used by the map cells nearest the lantern |
| 8, 9 | soft lamplight | copies of 1 and 2 again, for the ring just outside |
| 15 | all cream | drawing a sprite with it makes the white "hit flash" |

### Tiles and animations

The tile sheet is 32 tiles wide, so the tile under tile `n` is `n + 32`. The world is built from **big tiles**:
16 x 16 pixels, a 2 x 2 block of the console's 8 x 8 tiles, named by the number of its top-left tile.

| Tiles | What |
|---|---|
| 2, 4, 6, 8, 10 | grass, grass with tufts, flowers, path, water |
| 12, 14, 16, 18 | tree trunk, tree top, bush, thick leaves |
| 20, 22 | stump, stump with the oil flask |
| 64, 66, 68, 70 | roof top (left end), roof top, roof bottom (left end), roof bottom |
| 72, 74, 76, 78, 80, 82 | wall, wall (left end), window, open door, closed door, shop sign |
| 84, 86, 88, 90, 92 | fence, lantern post, lantern head, rock, signpost |
| 128, 130, 132, 134, 136 | indoors: floorboards, back wall, table, shelf, counter |
| 138, 140, 142, 144, 146, 148 | indoors: rug, doormat, barrel, window, darkness, doorway out |
| 192 194 196, 198 200 202, 204 206 208 | Wren (16 x 24) facing down, up, and sideways: stand, step, step |
| 288, 292, 296, 300, 304 | Mara, Jun, Otto, Pim, the Bramble on the road (16 x 24; a second frame 2 tiles along) |
| 384, 388, 392, 396, 400 | portraits (32 x 32): Mara, Jun, Otto, Pim, Wren |
| 512, 516, 520, 524 | battle: Bramble and Gloom Moth (32 x 32), Wren ready and striking (32 x 48) |
| 704 + 2 x edges, 768 + 2 x edges | the path, and the pond, with a soft border on some sides (16 of each) |
| 832, 833, 834 | menu cursor, tonic icon, oil icon (8 x 8) |

"Edges" is 0 to 15: add 1 if the path stops to the north, 2 east, 4 south, 8 west. The right end of a roof or
wall is the left end flipped. Tiles with **flag 0** are solid: water, trunks, bushes, leaves, stumps, roof
bottoms, walls, windows, the closed door, sign, fence, lantern post, rock, signpost and the indoor furniture.

There are three animations, each 2 x 3 tiles at speed 8: `hero down` (192, 194, 192, 196), `hero up`
(198, 200, 198, 202) and `hero side` (204, 206, 204, 208). Frame 0 of each is the standing picture.

### Maps and layers

| Map | Name | Size in tiles | What it is |
|---|---|---|---|
| 0 | `village` | 64 x 44 | Lanternfall, bigger than the screen in both directions |
| 1 | `shop` | 30 x 20 | Pim's shop: exactly one screen |
| 2 | `forest` | 88 x 20 | a long road that scrolls sideways |
| 3 | `glade` | 30 x 20 | one screen of grass and trees: the backdrop for battles |

Every map uses its layers the same way. **Layer 0** is the ground (and indoors, the back wall). **Layer 1**
is things standing on it: walls, trunks, fences, furniture. **Layer 2** is what you walk *behind*: roof tops,
tree tops, the lantern's head. Layer 3 is not used. A tree is two big tiles: the trunk on layer 1 and the
tree top on layer 2, one big tile higher.

### Sound

- **Instruments:** 0 `flute`, 1 `harp`, 2 `bass`, 3 `hat`, 4 `snare`, 5 `kick`, 6 `brass`, 7 `blip`, 8 `chime`.
- **Songs:** `village` (patterns 0 to 3, 92 bpm, calm) and `battle` (patterns 4 to 7, 150 bpm). Both keep to
  channels 0 to 3: melody, harp, bass, drums.
- **Sound effects:** 0 `step`, 1 `move`, 2 `confirm`, 3 `cancel`, 4 `hit`, 5 `hurt`, 6 `heal`, 7 `door`,
  8 `light`, 9 `win`, 10 `flee`. Effects take turns on channels 7 down to 4, so they never cut into the music.

## The guided walk

### 1. Start-up

`main.js` has no `update()` or `draw()`. Its `init()` sets things up once and hands the game loop to a scene:

```js
function init() {
  font("big");
  // Walls live on layers 0 (water) and 1 (things). Layer 2 is roofs and
  // tree tops: you walk BEHIND those, so they must never block.
  collidelayers(0, 1);
  rememberColours();
  scene(scenes.title);
}
```

Above it are three lines like `import "./scenes/world.js";`. An import with no names simply **runs the file**.
Why that matters is the next step.

### 2. The scene list: why world and battle never import each other

A **scene** is one screen of the game: an object with `init()`, `update()` and `draw()`. There are three:
title, world and battle. The world needs to start a battle, and the battle needs to go back to the world. If
the two files imported each other, whichever loaded second would find the first only half made. That can be
made to work, but it breaks in confusing ways the day you tidy something. So neither imports the other. Here
is the whole of `scenes/list.js`:

```js
export const scenes = {};

// Switch scene with a fade through black.
export function go(name) {
  scene(scenes[name], "fade");
}
```

Each scene file ends by signing the list (`scenes.world = world;`), and anyone can say `go("battle")` knowing
only the *name*. The name is looked up at the moment it is needed, long after every file has loaded. That is
why `main.js` imports the scene files just to run them.

`scene(obj, "fade")` fades to black, calls the new scene's `init()` while the screen is dark, and fades back
in. Both scenes stand still during the fade.

> To add a fourth scene (a shop screen, an ending): write the object, put `scenes.shop = shop;` at the bottom
> of its file, and import the file once in `main.js`.

### 3. One state object, and saving

Everything about how the adventure is going lives in one plain object, `game`, in `state.js`:

```js
  return {
    map: "village", x: p.x, y: p.y, dir: start.dir,   // where the hero is
    hp: 24, maxHp: 24,
    stage: 0,                 // the quest: 0 arrived, 1 asked to fetch oil, 2 carrying it, 3 lantern lit
    flags: {},                // one-off happenings, like flags.tonic or flags.beatBramble
    items: { tonic: 0, oil: 0 },
    fight: null,              // set just before a battle: { foes: [...], flag }
```

`stage` is a number that only goes up: the spine of the quest. `flags` is a bag of one-off facts, each `true`
once it has happened. `items` counts what Wren carries. Because it is all one plain object, saving is
`save("slot", game);` and nothing more. Loading has one clever step:

```js
export function loadGame() {
  const data = load("slot");
  if (!data) return false;
  newGame();
  Object.assign(game, data);
  game.fight = null;
  game.note = null;
  return true;
}
```

It starts a **fresh** game and then lays the saved values over the top. If you later add `gold: 0` to
`fresh()`, a save made before that still loads and simply has no gold yet.

`newGame()` empties the object and refills it (`for (const key in game) delete game[key];`) rather than making
a new one, because every other file imported *this* `game` and would be left holding the old one.

`game.x` and `game.y` do not follow the hero every frame. The hero has its own live position, and
`rememberPlace()` in `actors/hero.js` copies it into `game` at the two moments it matters: just before saving
and just before a battle.

### 4. Maps: exits and spawn points

The pictures of the maps are painted in the **Maps** tab. `maps.js` holds what a picture cannot say:

```js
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
```

All positions are in big tiles: big tile (7, 4) is pixels (112, 64) to (127, 79).

- `start` is where a new game begins.
- An **exit** says: standing on big tile `x, y` sends you to map `to`, where you appear on big tile `tx, ty`
  facing `dir`. The spawn point is part of the exit, so each door decides where it leads. `door: true` only
  adds the door sound. The road east is two tiles wide, so it has two exits.
- A **spot** is something to look at. One with `text` just says it; one with an `id` is a special moment
  handled in `quest.js`.

`cellToPixel(cx, cy)` turns a big tile into the pixel position of the hero's feet (`cx * 16 + 3`,
`cy * 16 + 8`). The world scene looks for an exit under the hero every frame, and `travel()` takes it:

```js
function travel(exit) {
  const p = cellToPixel(exit.tx, exit.ty);
  game.map = exit.to;
  game.x = p.x;
  game.y = p.y;
  game.dir = exit.dir;
  if (exit.door) sfx("door");
  go("world");
}
```

It writes down where we are going and **restarts the same scene**. One world scene serves every map; its
`init()` reads `game.map` and sets everything up again. The arrival tile is never itself an exit: the shop
sends you to village tile (7, 5), one below the door at (7, 4), or you would bounce straight back.

> **See it in the editors.** Open the **Maps** tab, choose `village` and switch on **Big tiles**. Big tile
> (7, 4) is the open door of the house with the sign. Hide and show layers 0, 1 and 2 to see ground, walls
> and roofs come apart, and switch on **Solid** to see every cell that blocks.

### 5. The world scene's loop

`world.init()` is a checklist: `usemap(game.map)`, `music(here.music)` (asking for the song already playing
does nothing, so the tune does not restart at every door), put the hero where `game` says, `loadCast()` the
villagers who live here, `syncMap()`, set the light, and drop the place name in from the top with a tween.

`update()` is a list of "is something more important going on?" questions, each ending in `return`:

```js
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
```

Only when nothing else is happening does the hero move. There is no check for "is a dialogue box open?"
because the console does that: while a `say()` box is on screen, `update()` is not called at all.
`follow()` keeps the hero in the middle with `clamp()`, never showing past the map's edge.

### 6. Walking, walls and people

Wren's picture is 16 x 24 pixels, but the part that bumps into things is a box 10 wide and 6 tall at her feet.
`hero.x, hero.y` is the corner of that box; the picture is drawn 3 pixels left and 18 up from it. A small feet
box lets her head overlap the wall behind, which is what makes a flat map feel solid.

```js
function step(dx, dy, people) {
  const oldX = hero.x, oldY = hero.y;
  const stuck = people.some((p) => overlap(hero, p));   // already overlapping: let the hero walk free
  move(hero, dx, dy);
  if (!stuck && people.some((p) => overlap(hero, p))) {
    hero.x = oldX;
    hero.y = oldY;
  }
}
```

`move()` is the console's own: it moves a box and stops it right at solid tiles. Villagers are not tiles, so
afterwards `overlap()` asks whether the hero is now inside one, and steps back if so. `step()` is called
twice a frame, once sideways and once up or down, so walking diagonally into a wall slides you along it:

```js
  let speed = hero.running ? 1.75 : 1;
  if (dx !== 0 && dy !== 0) speed *= 0.75;   // so diagonals are not faster
  step(dx * speed, 0, people);
  step(0, dy * speed, people);
```

Pressing A looks at a point 13 pixels in front of the feet. People first, then spots:

```js
function interact() {
  const p = facingPoint();
  const someone = castAt(p.x, p.y);
  if (someone) return talkTo(someone);
  const spot = spotAt(game.map, flr(p.x / 16), flr(p.y / 16));
  if (spot) inspect(spot);
}
```

The villagers come from the JSON file. `loadCast()` picks out the ones on this map and gives each a feet box:

```js
  cast.list = people
    .filter((p) => p.map === mapName && !(p.hideIf && game.flags[p.hideIf]))
    .map((p) => ({ ...p, x: p.at[0] * 16, y: p.at[1] * 16 + 7, w: 16, h: 13, heading: 1 }));
```

`hideIf` is how the Bramble leaves the road for good once `flags.beatBramble` is set. A villager with
`"walk": [9, 15]` strolls between those two columns, and waits if Wren is in the way.

> **See it in the editors.** Tick **Show hitboxes** under the game screen and run: the outlines come from
> the `hitbox()` lines in `drawHero()` and `drawCast()`. In the **Art** tab, click the tree trunk (tile 12)
> and open the **Tiles** page: flag 0 is ticked. Click the tree top (14): it is not.

### 7. Drawing order and depth sorting

This is the whole trick of a top-down game:

```js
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
```

Ground, walls, people, roofs. Because layer 2 is drawn *after* the people, Wren disappears behind a tree top.
The people must also overlap each other correctly: whoever stands lower on the screen is nearer and should be
drawn last. Rather than sorting them yourself, give each sprite a `z`:

```js
  const opts = { flipX: hero.dir === "left", z: hero.y + 6 };   // z = the feet: lower on screen is nearer
  if (hero.moving) opts.speed = hero.running ? 5 : 8;
  else opts.frame = 0;                                          // frame 0 of each walk is standing still
  aspr(name, hero.x - 3, hero.y - 18, opts);
```

A sprite with a `z` is not drawn straight away. It waits, and `sprites()` draws all the waiting ones sorted,
lowest `z` first. The `z` is the bottom of the feet for hero and villagers alike (`z: n.y + 8` in
`drawCast()`), so walking round Mara puts you in front of her or behind her at the right moment.

Two smaller ideas hide in those lines. Walking left is the walking-right pictures with `flipX`. And standing
still is `{ frame: 0 }` of the walk, so there is no separate idle animation to keep in step. Villagers
"breathe" by choosing between two pictures: `flr(frame() / 30 + i) % 2`.

### 8. Talking: rules in a data file

Open `data/npcs.json` and find Pim (squeezed onto fewer lines here):

```js
  {
    "id": "pim", "name": "Pim", "map": "shop", "at": [2, 2], "counter": true, "sprite": 300, "portrait": 396,
    "talk": [
      { "unless": "tonic", "lines": ["Evening, Wren! Off to the forest, I hear?", "Take this tonic, on the house. Brambles have a nasty scratch."], "then": { "flag": "tonic", "give": "tonic" } },
      { "stage": 3, "lines": ["I can see the lantern from my window again. Lovely."] },
      { "lines": ["Drink a tonic from the pause menu, or pick Item in a fight."] }
    ]
  }
```

`talk` is a list of **rules**, read from the top; the first one that fits is used.

| In a rule | Means |
|---|---|
| `"stage": 2` | fits only when the quest is at exactly stage 2 |
| `"flag": "x"` | fits only once `flags.x` has been set |
| `"unless": "x"` | fits only while `flags.x` has *not* been set |
| none of those | always fits: put it last, as the fallback |
| `"then": { "stage": 1 }` | afterwards, move the quest to that stage |
| `"then": { "flag": "x" }` | afterwards, set `flags.x` |
| `"then": { "give": "tonic" }` | hand over an item when the box closes |
| `"then": { "battle": { "foes": [...], "flag": "x" } }` | start a fight when the box closes; winning sets `flags.x` |

So Pim's first rule reads: *unless the tonic flag is set, say these lines, then set the flag and give a
tonic.* Next time that rule no longer fits and the later ones are tried. All of it is run by `quest.js`:

```js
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
```

Each line of speech is its own `say()`; several calls queue up. `portrait` is the first tile of a 32 x 32 face.

**Why `quest.next`?** `say()` opens a box and the game waits, but the code *after* `say()` carries on straight
away. If `talkTo()` started the battle itself, the fade would begin while the Bramble's line was still on
screen. So anything that must happen after the box closes is parked in `quest.next`, and the world's
`update()`, which only runs again once the box has gone, picks it up.

**How the quest advances.** Stage 0 to 1 is pure data: Mara's first rule has `"then": { "stage": 1 }`. The
other two steps are special moments written out in `quest.js`, because they do more than talk. They are
reached through spots with an `id`: looking at the flask calls `takeOil()` (stage 2), and looking at the
lantern while at stage 2 calls `lightLantern()` (stage 3). The pause menu's "Goal" is the same number again:
`GOALS[game.stage]`.

### 9. Changes to a map that survive a save

`takeOil()` swaps the stump-with-flask for a bare stump with `setBig(38, 4, STUMP, 1);`, which is four
`mset()` calls. But `mset()` only changes the running game, and a save stores `stage`, not the map. So every
time a map is entered, `syncMap()` puts it back in step with the story:

```js
export function syncMap() {
  if (game.map === "forest") setBig(38, 4, game.stage >= 2 ? STUMP : FLASK, 1);
}
```

Hold on to this pattern: **save the fact, re-apply the change on arrival.** Every opened chest and unlocked
door in a bigger game works the same way.

### 10. The menu helper

`ui/menu.js` is four functions around the smallest possible idea: a menu is `{ items, at }`, a list of labels
and the number of the one the cursor is on.

```js
export function moveMenu(menu) {
  const n = menu.items.length;
  if (btnp("up")) { menu.at = (menu.at + n - 1) % n; sfx("move"); }
  if (btnp("down")) { menu.at = (menu.at + 1) % n; sfx("move"); }
}
```

The `% n` (the remainder after dividing by `n`) wraps the cursor round at both ends; going up adds `n - 1`
so the number never goes negative. `drawMenu(menu, x, y, w, active)` draws a `panel()` sized from the number
of items, the labels, and the cursor (tile 832) nudging one pixel sideways twice a second.

The helper never decides what a choice *does*. Each screen asks `picked(menu)` for the label and acts on it.
The title screen even changes its list on the spot:

```js
    menu.items = hasSave() ? ["Continue", "New game"] : ["New game"];
```

The pause menu (`ui/pause.js`) is not a scene. It is a flag, `pause.open`: while it is true the world scene
sends `update()` to `updatePause()` and draws `drawPause()` over the frozen world. **Save** there is
`rememberPlace(); saveGame();`.

### 11. The battle, from start to end

**Getting in.** The Bramble on the road is an ordinary entry in `data/npcs.json` whose one rule ends with
`"then": { "battle": { "foes": ["bramble", "moth"], "flag": "beatBramble" } }`. When the box closes:

```js
function startBattle(fight) {
  rememberPlace();        // so we come back to this very spot
  game.fight = fight;
  go("battle");
}
```

`game.fight` is the message from the world to the battle: who to fight, and which flag to set on a win.
`battle.init()` copies each foe from `data/enemies.json` and adds where it stands:

```js
    foes = game.fight.foes.map((id, i) => ({ ...bestiary[id], homeX: 34 + i * 58, x: -48, y: 36 + i * 22, flash: 0, scale: 1 }));
    foes.forEach((f, i) => tween(f, { x: f.homeX }, 30, { ease: "back", delay: i * 8 }));
```

Each foe starts off the left edge and a `tween()` slides it into place. A tween changes a number a little
every frame until it reaches a target; you only say where it should end up. The backdrop is the `glade` map.

**Phases.** The battle is always in one of four: `"menu"` (choosing Attack, Guard, Item or Run), `"target"`
(choosing which of two foes to strike), `"busy"` (something is animating; buttons do nothing) or `"over"`.

**The timer list.** Nothing in a fight happens instantly, so the file needs a way to say "do this in 55
frames":

```js
function later(frames, job) { timers.push({ left: frames, job }); }
```

Every frame, `update()` counts each timer down and runs the ones that reach zero. That little list strings a
whole round together: Wren acts, each foe still standing acts, back to the menu.

```js
function attack(f) {
  phase = "busy";
  tell("Wren strikes the " + f.name + "!");
  wren.striking = true;
  // dash in, land the blow at the far end of the dash, walk back
  tween(wren, { x: f.x + 40 }, 10, { ease: "in", then: () => {
    hurtFoe(f, 4 + rndi(3));
    wren.striking = false;
    tween(wren, { x: wren.homeX }, 16);
  } });
  later(55, afterWren);
}
```

Read it as a little film. Wren dashes for 10 frames. The tween's `then` runs when the dash arrives: that is
when the damage lands, and a second tween walks her home. Meanwhile `later(55, afterWren)` has booked what
comes next:

```js
function afterWren() {
  if (standing().length === 0) return win();
  foesTurn();
}

function foesTurn() {
  phase = "busy";
  const left = standing();
  left.forEach((f, i) => later(i * 50, () => foeAttack(f)));
  later(left.length * 50, endRound);
}
```

The foes go 50 frames apart, and `endRound()` is booked for when the last has finished: it clears the guard,
checks Wren is still up, and sets `phase = "menu"` again.

| Choice | What it does | Then |
|---|---|---|
| Attack | 4, 5 or 6 damage to one foe (`4 + rndi(3)`) | `afterWren` after 55 frames |
| Guard | each blow this round is halved, rounded up | the foes' turn after 35 frames |
| Item | drinks a tonic for up to 12 HP; costs no turn if there is none, or no need | the foes' turn after 45 frames |
| Run | works 6 times in 10 (`rnd() < 0.6`); a failed try costs the turn | the world, or the foes' turn |

A foe hits for its `atk` or one more (`f.atk + rndi(2)`).

**Targeting.** With one foe left, Attack strikes it at once. With two, any D-pad direction hops the cursor to
the next foe still standing, A strikes and B goes back:

```js
        target = foes.indexOf(left[(left.indexOf(foes[target]) + 1) % left.length]);
```

`left` is the living foes: find the current target in it, step to the next (wrapping), and turn that back
into a position in the full `foes` list.

**Feedback.** All the feel of a hit lives in one function, so every blow gets all of it:

```js
function hurtFoe(f, amount) {
  f.hp = max(0, f.hp - amount);
  f.flash = 12;
  sfx("hit");
  shake(3, 8);
  burst(f.x + 16, f.y + 16, [2, 6, 5, 4], 14, { speed: 2, life: 20 });
  pop(amount, f.x + 12, f.y + 6, 6);
  if (f.hp === 0) tween(f, { scale: 0 }, 25, { ease: "in", delay: 12 });   // shrink away
}
```

A sound, a shake, sparks, a damage number that floats up (itself a tween on `y`), and a white flash: while
`flash` counts down, `ui/battle-view.js` draws the sprite with palette 15 on two frames of every four
(`who.flash % 4 > 1 ? 15 : undefined`). A beaten foe stays in the list; a tween shrinks its `scale` to
nothing and the view stops drawing it.

**Rules and drawing are separate files.** `battle.draw()` is one line,
`drawBattle({ foes, wren, menu, phase, target, message, pops, guarding });`, and the view only looks at what
it is handed. You can redesign the screen without touching a rule.

**Winning and losing.** `win()` sets the flag named when the fight began
(`game.flags[game.fight.flag] = true;`), plays the jingle and books `go("world")`. The world's `init()` puts
Wren where `rememberPlace()` left her, and `loadCast()` now leaves the Bramble out. Fleeing goes back with no
flag set, so the Bramble is still there. Losing is gentle:

```js
    const p = cellToPixel(15, 10);
    Object.assign(game, { map: "village", x: p.x, y: p.y, dir: "down", hp: game.maxHp });
    game.note = "Wren wakes beside the lantern post. Mara has patched up every scratch.";
    go("world");
```

### 12. Time of day, and the pool of lamplight

Nothing is redrawn to make evening fall. Every pixel on screen is a slot in a palette, so changing the colour
in the slot changes everything painted with it at once. At start-up `rememberColours()` copies every colour
as the project has it into a list called `saved`. The mood is five numbers,
`light = { r: 1, g: 1, b: 1, glow: 0, flash: 0 }`, and every frame `applyLight()` multiplies:

```js
  for (const p of TINTED) {
    for (let s = 1; s < 16; s++) {
      const c = saved[p][s];
      setpal(p, s, c[0] * light.r, c[1] * light.g, c[2] * light.b);
    }
  }
```

It always starts from the *saved* colours. Multiplying the colours on screen would darken them a little more
every frame until the world was black. The moods are a small table:

```js
  day: { r: 1, g: 1, b: 1, glow: 0 },
  dusk: { r: 0.74, g: 0.62, b: 0.84, glow: 0 },
  lit: { r: 0.8, g: 0.66, b: 0.7, glow: 1 },
  indoors: { r: 1, g: 0.96, b: 0.9, glow: 0 },
```

Dusk keeps most of the blue and loses green: a purple evening. Because `light` is just numbers in an object,
`tween()` can slide them. `setMood("dusk", 300)` in `takeOil()` drifts to evening over five seconds while you
read the message (tweens keep running while a dialogue box is open). Arriving on a map calls
`setMood(moodNow())`, which snaps to what the story says: day, dusk at stage 2, lit from stage 3, and
`indoors` on any map marked `indoors: true`.

**Glow.** Slot 14 of the town palette is window glass and slot 15 the lantern's panes. After the tinting they
are blended toward warm yellow by `light.glow`, and the `sin()` makes the lantern flicker:

```js
  const glass = blend(getpal(2, 14), WARM, light.glow * 0.85);
  const flame = blend(getpal(2, 15), WARM, light.glow * (0.9 + 0.1 * sin(t() * 9)));
```

Every window in the village lights at the same moment because they all share one slot.

**The pool of light.** A map cell stores a tile number *and* a palette. When the village was made, the cells
near the lantern post were given palettes 6 to 9 instead of 1 and 2: bright copies within about 38 pixels and
softer ones out to about 62. By day the copies hold the same colours, so you cannot see the join. When `glow`
rises, only they are pulled toward lamplight:

```js
const LAMPLIT = [[6, 1, 1], [7, 2, 1], [8, 1, 0.5], [9, 2, 0.5]];
const LAMP = [1.2, 1.02, 0.7];       // lamplight on a colour: more red, less blue
```

Each entry is the copy, the palette it copies, and how strongly the lamp reaches it. A warm circle appears on
the ground with no extra tiles and no drawing. Lighting the lantern adds a burst through `fade()`:
`light.flash = 0.75;` then `tween(light, { flash: 0 }, 50);`.

> **See it in the editors.** In the **Art** tab, compare palettes 1 and 6 under **Palettes**: the same
> colours twice. In the **Maps** tab on `village`, use the **Pick** tool on a grass cell beside the lantern
> post and then on one far away, and watch **Colours** in the Stamp card: the near cell carries palette 6.

### 13. Sound

Sound takes almost no code, because everything is called by the name it has in the **Music** and **Sound
effects** tabs. Each map names its song in `maps.js`; `battle.init()` calls `music("battle")`; winning or
losing calls `music()` with nothing to stop it, so the `win` jingle is heard alone. Footsteps are one line in
`updateHero()`: `if (frame() % (hero.running ? 10 : 16) === 0) sfx("step");`

## Common mistakes

- **Importing one scene from another.** It works until it does not. Use `go("name")` and the scene list.
- **A new map with no `exits` or no `spots`.** `exitAt()` and `spotAt()` search both lists, so a map needs
  both, even if one is empty: `spots: []`.
- **An exit that lands on an exit.** You bounce through fades for ever. Arrive one tile away.
- **Calling `say()` in a scene's `init()`.** `init()` runs while the screen is black. Leave a message in
  `game.note` and let `update()` show it.
- **Doing something visible right after `say()`.** The code does not wait for the box. Park it in `quest.next`.
- **Expecting a save to remember `mset()`.** Save the fact; re-apply it in `syncMap()`.
- **Tinting from the colours on screen.** Always multiply the saved colours.
- **A roof on layer 1, or a wall on layer 2.** Layer 2 is drawn over people and never blocks.
- **A comma after the last item in a JSON file.** JSON is stricter than JavaScript. Output names the line.
- **Expecting an old save to know about a new item.** `loadGame()` fills in missing top-level values such as
  `hp`, but `items` and `flags` are replaced whole by the saved ones. Read counts as `game.items.berry || 0`.
- **A fifth line in the battle menu.** The panel grows downward and runs off the screen. Exercise 9 has the fix.

## Try it

Each exercise names the file to open. In the solutions, a `//` line says which file a piece belongs in (do not
copy those lines into a JSON file, and put a comma after the entry before a new one). Solutions 4 to 9 were
each run in the game to make sure they work.

### 1. Run faster

*Hint:* in `actors/hero.js`, find `let speed = hero.running ? 1.75 : 1;` and change one number.

### 2. A stronger tonic

Make a tonic heal 20. *Hint:* `data/items.json`. Change `heal`, and the `about` text so it tells the truth.
No code changes: the healing line reads `items.tonic.heal`.

### 3. A greener dusk

*Hint:* the `dusk` line of `MOODS` in `light.js`. Each number is how much of that colour survives; try
`{ r: 0.6, g: 0.8, b: 0.7, glow: 0 }`. To see it at once, set `stage: 2` in `fresh()` for a moment.

### 4. Something new to read

Make the rock by the pond say something. *Hint:* it is at big tile (27, 17). Add to the village's `spots`:

```js
      { x: 27, y: 17, text: "A mossy rock. Someone has scratched a tiny lantern into it." },
```

### 5. A new villager

Add Nell, who greets you once and has something new to say after the lantern is lit. *Hint:* no code at all.
`unless` plus `then.flag` makes a line that is only said once. Add to the list in `data/npcs.json`:

```js
  {
    "id": "nell", "name": "Nell", "map": "village", "at": [11, 6], "sprite": 292, "portrait": 388,
    "talk": [
      { "unless": "metNell", "lines": ["Oh! You must be Wren.", "I am Nell. I count the stars, when there are any."], "then": { "flag": "metNell" } },
      { "stage": 3, "lines": ["Forty-one stars and one lantern. A good night."] },
      { "lines": ["Come back after dark. The counting is better."] }
    ]
  }
```

This borrows Jun's pictures. To give Nell her own, draw a 16 x 24 villager at tile 308 in the **Art** tab with
a second frame at 310, and a 32 x 32 face at tile 404, all in palette 4; then set `sprite` and `portrait` to
308 and 404. Those tiles are free.

### 6. A new item

Add a berry that heals 5 HP. You pick one, once, from the bush east of Wren's house, and eat it from the pause
menu. *Hint:* spots learn a new trick (`give`), and `useTonic()` becomes a general `useItem()`.

```js
// data/items.json: add
  "berry": { "name": "Berry", "heal": 5, "about": "Sweet and a little sour. Restores 5 HP." }

// state.js: count berries in fresh()...
    items: { tonic: 0, oil: 0, berry: 0 },

// ...and replace useTonic() with these two
export function useItem(id) {
  if (!game.items[id] || game.hp >= game.maxHp) return 0;
  const before = game.hp;
  game.items[id] -= 1;
  game.hp = min(game.maxHp, game.hp + items[id].heal);
  return game.hp - before;
}

export function useTonic() {
  return useItem("tonic");
}

// maps.js: one more spot for the village (the bush is at big tile 26, 6)
      { x: 26, y: 6, text: "A bush heavy with berries.", give: "berry", flag: "pickedBerry" },

// quest.js: in inspect(), in place of the first line, if (spot.text) return say(spot.text);
  if (spot.give) {
    if (game.flags[spot.flag]) return say("Nothing left to pick.");
    game.flags[spot.flag] = true;
    say(spot.text);
    quest.next = () => give(spot.give);
    return;
  }
  if (spot.text) return say(spot.text);

// ui/pause.js: import useItem, and add "Berry" to the menu
import { game, saveGame, useTonic, useItem, GOALS } from "../state.js";
const menu = makeMenu(["Resume", "Tonic", "Berry", "Save", "Title"]);

// ui/pause.js: in updatePause(), beside the other choices
  if (choice === "Berry") {
    const healed = useItem("berry");
    pause.message = healed ? "Tart! +" + healed + " HP." : game.items.berry ? "Wren feels fine already." : "No berries left.";
    sfx(healed ? "heal" : "cancel");
  }

// ui/pause.js: in drawPause(), after the line that prints "Wren"
  print("Berry x" + (game.items.berry || 0), 130, 15, 2);
```

Any spot on any map can now give any item, once.

### 7. A new enemy, and wild encounters

Add a Marsh Wisp, and make monsters jump out now and then on the forest road. *Hint:* the enemy is data. The
encounter needs a counter in the world scene, and `startBattle()` exported so the world can call it.

```js
// data/enemies.json: add (it borrows the moth's picture; draw your own 32 x 32 one at tile 528)
  "wisp": { "name": "Marsh Wisp", "hp": 9, "atk": 3, "sprite": 516 }

// maps.js: one more line inside forest
    encounters: ["moth", "wisp"],

// quest.js: put "export" in front of startBattle
export function startBattle(fight) {

// scenes/world.js: add startBattle to the import from quest.js
import { quest, talkTo, inspect, moodNow, syncMap, startBattle } from "../quest.js";

// scenes/world.js: under const cam
let danger = 0;       // grows with every step on a map that has wild monsters

// scenes/world.js: in update(), straight after if (exit) travel(exit);
    // wild monsters: only on maps that list some, and only while walking
    const wild = MAPS[game.map].encounters;
    if (wild && hero.moving && !exit) {
      danger += hero.running ? 2 : 1;
      if (danger > 240 && rnd() < 0.02) {
        danger = 0;
        return startBattle({ foes: [pick(wild)], flag: "wonWild" });
      }
    }
```

`danger > 240` gives four seconds of peace after every fight; after that each walking frame has a 1 in 50
chance. For two foes at once, use `foes: [pick(wild), pick(wild)]`.

### 8. A new map with an exit

Let Wren go inside her own house (the one with the closed door, north-east).

1. In the **Maps** tab, open `shop`, choose **Map settings > Duplicate**, and name the copy `home`. Rearrange
   the furniture if you like, but leave the doorway at the bottom where it is.
2. Open `village`. On layer 1, stamp the open door (tile 78, a 2 x 2 block) over the closed door at big tile
   (23, 4). The open door is not solid; the closed one is.
3. In `maps.js`, add the exit and the map, and delete the village's `{ x: 23, y: 4, id: "home" }` spot, which
   you can no longer stand in front of.

```js
// maps.js: one more exit for the village
      { x: 23, y: 4, to: "home", tx: 7, ty: 8, dir: "up", door: true },

// maps.js: the new map, beside shop and forest
  home: {
    title: "Wren's house",
    music: "village",
    indoors: true,
    exits: [{ x: 7, y: 9, to: "village", tx: 23, ty: 5, dir: "down", door: true }],
    spots: [{ x: 11, y: 5, text: "Your own table. There is a crumb on it." }],
  },
```

That is all: the world scene, camera, banner and `indoors` light already work for any map. To put someone
inside, give a villager `"map": "home"`.

### 9. A spell with an MP cost

Add **Spark**: 3 MP to hit every foe at once. *Hint:* MP is state, so it starts in `fresh()`. The spell is one
more branch in `choose()`, built from the same `later()` and `hurtFoe()` as everything else.

```js
// state.js: in fresh(), under hp
    mp: 6, maxMp: 6,

// scenes/battle.js: a longer menu, and the cost
const menu = makeMenu(["Attack", "Spark", "Guard", "Item", "Run"]);
const SPARK_COST = 3;

// scenes/battle.js: in choose()
  if (what === "Spark") {
    if (game.mp < SPARK_COST) {
      sfx("cancel");
      return tell("Not enough MP.");
    }
    game.mp -= SPARK_COST;
    phase = "busy";
    sfx("light");
    tell("Wren calls down a shower of sparks!");
    // every foe still standing is hit, one a moment after the other
    standing().forEach((f, i) => later(12 + i * 10, () => hurtFoe(f, 3 + rndi(2))));
    later(70, afterWren);
  }

// ui/battle-view.js: five choices do not fit under y = 104, so sit the menu on the bottom edge
  drawMenu(b.menu, 6, 148 - b.menu.items.length * 11, 66, b.phase === "menu");

// ui/battle-view.js: after the line that prints "Wren"
  print("MP " + game.mp + "/" + game.maxMp, 148, 111, 9);
```

Because `loadGame()` starts from `fresh()`, old saves get 6 MP for free. Nothing refills MP yet: add
`mp: game.maxMp` to the `Object.assign` in `lose()`, or make an "ether" item the way exercise 6 made a berry.

### 10. A second party member (a sketch)

This is too big to give in full, and it is the most useful thing to attempt before starting your own game.
What follows is a plan and the shape of the key piece, not code to paste in.

- **State.** HP stops being one number. Replace `hp` and `maxHp` in `fresh()` with a list such as
  `party: [{ name: "Wren", hp: 24, maxHp: 24, sprite: 520 }, { name: "Mara", hp: 18, maxHp: 18, sprite: 532 }]`.
  Then search every file for `game.hp`: it appears about a dozen times across `state.js`, `ui/pause.js`,
  `scenes/battle.js` and `ui/battle-view.js`, and each one must decide *whose* HP it means.
- **Battle rules.** The single `wren` object becomes a list, `heroes`, one per member, each with its own `x`,
  `y`, `homeX`, `flash`, `striking` and `guarding`, and a `who` pointing at its entry in `game.party`.
  Everything in `choose()` and `attack()` that says `wren` becomes `heroes[turn]`. `foeAttack()` picks a
  victim with `pick()` from the heroes still up, and `lose()` happens only when nobody is.
- **Battle view.** Draw every hero in a loop, and give the status panel one row per member.
- **Art.** Mara needs a 32 x 48 battle picture; the block starting at tile 532 is free.
- **Joining.** Start `party` with Wren alone and push Mara on when a dialogue rule says so. A new `then` key
  needs one new line in `talkTo()`, exactly like `give` and `battle`.

The heart of it is what follows a hero's action. `afterWren()` becomes something like:

```js
let turn = 0;   // which hero is choosing

function afterHero() {
  if (standing().length === 0) return win();
  // the next hero who is still up, if there is one...
  do { turn++; } while (turn < heroes.length && heroes[turn].who.hp <= 0);
  if (turn < heroes.length) {
    phase = "menu";
    return tell("What will " + heroes[turn].who.name + " do?");
  }
  foesTurn();   // ...otherwise it is the foes' go
}
```

and `endRound()` sets `turn` back to the first living hero. Work in that order and run the game after each
step. The battle will be broken for a while in the middle; that is normal.

## Where next

- [Making a bigger game](making-a-game.md) has the same layout in general terms.
- [Maps](map-editor.md) and [Art](art-editor.md) cover the editors used above.
- [API reference](api-reference.md) lists every function with an example.
- [Tutorial: Orbit Garden](tutorial-orbit.md) is the arcade counterpart: rotation, colour cycling and sound.
