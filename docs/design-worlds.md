# Game design: worlds

A hero that moves well in an empty room is a toy. A game needs somewhere to go: a place with a shape, things in it, a beginning
and an end.

This page is about building that place. How the picture is stacked up. How to show a world bigger than the screen. How to let
the computer build levels for you, and when not to. Where to keep the facts about your items and monsters. How to remember the
player's progress. And the hardest part of all, which has no code in it: how much to build, and how to tell whether it is any
good.

## A world in layers

A tile map is a [grid](design-numbers.md#grids) of small pictures. On this console tiles are 8 by 8 pixels and a map has **four
layers**, numbered 0 to 3, each a full grid of its own, drawn one on top of another.

Why more than one? Because of what goes *between* them. A typical top-down game draws in this order:

1. **Layer 0**: the ground. Grass, paths, water.
2. **Layer 1**: things standing on the ground. Walls, tree trunks, fences.
3. **The characters.**
4. **Layer 2**: things that are *above* people. Treetops, roofs, the top of a doorway.

The characters are drawn after layer 1 and before layer 2. So the hero walks in front of a tree's trunk and *behind* its
leaves, and a flat picture suddenly has depth. Nothing clever is happening. It is only the
[order of painting](design-loop.md#why-draw-starts-from-nothing).

```demo title="In front of the trunk, behind the leaves"
// Walk among the trees with the arrow keys.
// A switches the order: leaves painted before the hero, or after.
const TREES = [[50, 70], [110, 100], [170, 60], [200, 120], [80, 130]];

const hero = { x: 30, y: 90 };
let leavesOnTop = true;

function update() {
  if (btnp("a")) leavesOnTop = !leavesOnTop;
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 1.5, 6, W - 6);
  hero.y = clamp(hero.y + ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * 1.5, 30, H - 4);
}

function leaves() {
  for (const [x, y] of TREES) { circfill(x, y - 26, 16, 8); circfill(x - 6, y - 30, 8, 7); }
}

function drawHero() {
  rectfill(hero.x - 4, hero.y - 12, 8, 12, 9);
  circfill(hero.x, hero.y - 15, 4, 14);
}

function draw() {
  cls(7);                                              // layer 0: the ground
  for (let i = 0; i < 12; i++) rectfill(i * 20, 86 + sin(i) * 6, 20, 10, 14);      // a path
  for (const [x, y] of TREES) rectfill(x - 3, y - 14, 6, 14, 13);      // layer 1: the trunks
  if (!leavesOnTop) leaves();
  drawHero();                                          // the characters
  if (leavesOnTop) leaves();                           // layer 2: whatever is above them
  rectfill(0, 0, W, 20, 1);
  print(leavesOnTop ? "LEAVES PAINTED AFTER THE HERO" : "LEAVES PAINTED BEFORE THE HERO", 4, 4, leavesOnTop ? 7 : 4);
  print("A: SWITCH.  WALK UNDER A TREE.", 4, 12, 2);
}
```

In a real project you paint the layers in the **Maps** tab and draw them with `layer(0)`, `layer(1)` and so on. Lantern Road's
world is drawn in exactly the order above: [see it in scenes/world.js](open:lantern/scenes/world.js?find=below%20the%20roofs).

A side-view game uses its layers differently: far background, near background, the level itself, and decorations in front.
Skyline Courier puts railings and lamp posts on layer 3 and draws it *after* the courier, so they pass in front:
[see the tutorial](tutorial-skyline.md).

One more habit: **only one layer should have walls**. Decide which, and tell the console with `collidelayers()`. Then a pretty
cloud on a background layer can never block anyone.

## Parallax

Look out of a train window. The fence by the track whips past. The trees beyond drift. The hills on the horizon barely move.
Near things cross your view quickly and far things slowly. Your eyes read that difference as distance.

A game fakes it with almost no work. Draw the background in several layers, and scroll each one at a **fraction of the camera's
speed**. A layer at 0.5 moves half as far as the camera, and looks far away. A layer at 0.2 looks very far away. A layer at 0
does not move at all: the sky.

```js
const x = worldX - cam.x * FACTOR;      // where to draw something on a layer with this factor
```

```demo title="Parallax"
// LEFT and RIGHT move the camera. A switches the parallax off,
// so that every layer moves at the same speed.
const FAR = 0.15;            // mountains: move at 15% of the camera's speed
const MIDDLE = 0.45;         // hills
const NEAR = 1;              // the ground you walk on

let camX = 0, deep = true, drift = 1;

function update() {
  if (btnp("a")) deep = !deep;
  if (btn("left")) drift = -1;
  if (btn("right")) drift = 1;
  camX += drift * (btn("left") || btn("right") ? 2.5 : 0.6);      // drifts by itself if you let go
}

// One layer of hills: for every column of the screen, how tall is the land there?
function hills(factor, base, tall, wide, c) {
  const shift = camX * (deep ? factor : 1);
  for (let sx = 0; sx < W; sx++) {
    const wx = sx + shift;                             // the place in the world this column shows
    const h = tall * (0.6 + 0.4 * sin(wx / wide) * sin(wx / (wide * 2.7) + 1));
    line(sx, base - h, sx, H, c);
  }
}

function draw() {
  cls(9);
  circfill(190, 34, 12, 6);                            // the sun: factor 0, it never moves
  hills(FAR, 110, 60, 31, 10);
  hills(MIDDLE, 130, 40, 17, 8);
  rectfill(0, 136, W, 24, 13);
  const shift = camX * NEAR;
  for (let wx = flr(shift / 48) * 48; wx < shift + W; wx += 48) {     // a post every 48 pixels of world
    rectfill(wx - shift, 116, 4, 20, 1);
    rectfill(wx - shift - 6, 112, 16, 5, 1);
  }
  print(deep ? "FAR " + FAR + "   MIDDLE " + MIDDLE + "   NEAR " + NEAR : "ALL LAYERS AT THE SAME SPEED", 4, 4, 2);
  print("LEFT / RIGHT: MOVE     A: SWITCH", 4, 12, 1);
}
```

With the parallax off, the mountains are plainly a painted wall right behind the posts. Switch it on and they fall back to the
horizon.

On the console this is one option: `layer(0, { parallax: 0.2, wrap: true })`. `wrap` repeats the layer for ever, so a short strip
of clouds covers a long level. Skyline Courier has four layers at four speeds:
[see it in backdrop.js](open:skyline/backdrop.js?find=parallax). Orbit Garden does it in both directions at once for a starry
sky: [see it in stars.js](open:orbit/stars.js?find=parallax).

## Rooms, or scrolling?

There are two great families of game world, and the choice shapes everything else.

**A scrolling world** is one big map, and the camera slides over it, following the hero. It feels continuous and wide. It suits
running, exploring and platforming. [The camera](design-camera.md) is all about this kind.

**A world of rooms** is cut into screens. The camera sits still. When the hero walks off one edge, the view jumps or slides to
the next room. Each room is a little stage: a puzzle, a fight, a view. It suits dungeons and anything where each screen is a
designed set piece.

Rooms have real advantages for a small game. Every room is exactly one screen, so you can see all of it while you design it.
Enemies in other rooms do not need updating. And "clear the room to open the doors" is a ready-made structure.

The arithmetic is short. Which room is the hero in? Divide by the room's size and round down. Where should the camera be? That
room's corner.

```js
const roomX = flr(hero.x / W), roomY = flr(hero.y / H);
camera(roomX * W, roomY * H);
```

```demo title="A world of rooms"
// Walk off any edge with the arrow keys. The world is 3 rooms wide and 2 tall.
const SLIDE = 24;            // frames for the camera to slide to the next room. Try 1.
const ROOMS_X = 3, ROOMS_Y = 2;

const hero = { x: 120, y: 80 };
const cam = { x: 0, y: 0 };
let roomX = 0, roomY = 0, sliding = null;

function update() {
  if (sliding && !sliding.done) return;                // the world waits while the camera slides
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 2, 4, ROOMS_X * W - 4);
  hero.y = clamp(hero.y + ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * 2, 4, ROOMS_Y * H - 4);
  const nowX = flr(hero.x / W), nowY = flr(hero.y / H);        // which room is the hero in?
  if (nowX !== roomX || nowY !== roomY) {
    roomX = nowX;
    roomY = nowY;
    sliding = tween(cam, { x: roomX * W, y: roomY * H }, SLIDE, "inout");     // slide to that room's corner
  }
}

function draw() {
  cls(1);
  camera(flr(cam.x), flr(cam.y));
  for (let ry = 0; ry < ROOMS_Y; ry++) for (let rx = 0; rx < ROOMS_X; rx++) {
    const x = rx * W, y = ry * H, n = ry * ROOMS_X + rx;
    rectfill(x + 4, y + 4, W - 8, H - 8, 7 + n);                // each room its own colour
    rect(x + 4, y + 4, W - 8, H - 8, 2);
    print("ROOM " + rx + ", " + ry, x + 92, y + 40, 2, 2);
    for (let i = 0; i <= n; i++) circfill(x + 40 + i * 30, y + 110, 8, 1);
  }
  rectfill(hero.x - 4, hero.y - 4, 8, 8, 6);
  camera();
  for (let ry = 0; ry < ROOMS_Y; ry++) for (let rx = 0; rx < ROOMS_X; rx++) {        // a minimap
    rectfill(204 + rx * 11, 6 + ry * 8, 10, 7, rx === roomX && ry === roomY ? 6 : 3);
  }
  print("WALK OFF AN EDGE", 4, 4, 1);
}
```

The slide is a `tween` on the camera, and the game holds still until it finishes. That short pause is useful. It tells the
player "new room", and gives them a moment to look before anything attacks.

Hollowlight is a world of rooms on a small grid. When you walk through a door it clears away the old room's creatures and builds
the new one: [see it in rooms.js](open:hollowlight/rooms.js?find=enterRoom). Lantern Road joins its maps by doors listed as data,
each saying which map it leads to and where you appear: [see it in maps.js](open:lantern/maps.js?find=exits).

## Letting the computer build

**Procedural generation** means making levels with code and dice instead of by hand. The appeal is obvious: a new world every
time, for ever, from a page of code.

The trade is real, though. A generated level is never as good as one a person designed with care. It has no jokes, no
surprises that were planned, no room that teaches you one idea and then tests it. What it has is *freshness*. So it suits games
that are played again and again (roguelikes, endless runners) and suits a story game poorly.

Whatever you generate, draw every random number from a [seeded generator](design-numbers.md#seeds-random-but-the-same-every-time).
Then a level is fully described by one number, the seed. You can replay it, share it, and, most usefully, see the same bug twice.

Here are two classic recipes. Both are much simpler than their results look.

### A cave from a random walk

Fill the map with rock. Put a digger in the middle. Over and over: dig out the square it stands on, then step one square in a
random direction. That is all.

Because the digger only ever steps to a neighbouring square, everything it digs is joined up. You cannot get a cave with a
sealed-off part. The level is **connected by construction**, which is the most valuable property a generator can have.

```demo title="A cave from a random walk"
// The digger carves as you watch. A: a new seed.  B: the same seed again.
const TO_DIG = 190;          // how many squares to open. Try 60, and 320.
const COLS = 30, ROWS = 17, TILE = 8;

let seedNumber = 3, state = 0, cave = [], digger = null, dug = 0;

function random() {          // a small seeded generator: same seed, same numbers
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
}

function start() {
  state = seedNumber;
  cave = new Array(COLS * ROWS).fill(1);               // 1 is rock, 0 is open
  digger = { c: 15, r: 8 };
  dug = 0;
}
function init() { start(); }

function update() {
  if (btnp("a")) { seedNumber++; start(); }
  if (btnp("b")) start();
  for (let n = 0; n < 3 && dug < TO_DIG; n++) {        // a few steps every frame, so you can watch
    const i = digger.r * COLS + digger.c;
    if (cave[i] === 1) { cave[i] = 0; dug++; }
    const way = flr(random() * 4);                     // 0, 1, 2 or 3: a direction
    if (way === 0) digger.c++; else if (way === 1) digger.c--; else if (way === 2) digger.r++; else digger.r--;
    digger.c = clamp(digger.c, 1, COLS - 2);           // stay inside a border of rock
    digger.r = clamp(digger.r, 1, ROWS - 2);
  }
}

function draw() {
  cls(1);
  for (let i = 0; i < cave.length; i++) {
    if (cave[i] === 1) rectfill((i % COLS) * TILE, flr(i / COLS) * TILE + 24, TILE, TILE, 13);
  }
  if (dug < TO_DIG) rectfill(digger.c * TILE, digger.r * TILE + 24, TILE, TILE, 6);
  print("SEED " + seedNumber + "     DUG " + dug + " OF " + TO_DIG, 4, 4, 2);
  print("A: NEW SEED     B: THE SAME SEED AGAIN", 4, 12, 3);
}
```

Press B and the very same cave is dug again, step for step. Press A for a different one.

Small changes give very different caves. Make the digger prefer to keep going the way it was going, and you get long corridors.
Use three diggers from different corners, and you get a wider, more open cave.

### Rooms and corridors

For something that looks built rather than dug: throw rectangles at the map.

1. Pick a random size and place for a room.
2. If it overlaps a room already there, throw it away and try again.
3. Otherwise keep it, and dig a corridor from its middle to the middle of the room before it.

Step 3 is what guarantees you can walk everywhere: each room is joined to the previous one, so the whole set forms a chain. The
corridor is an L: go across until you are level, then go up or down.

```demo title="Rooms and corridors"
// A: a new dungeon.  B: the same one again.
const ROOMS = 7;             // how many rooms to aim for
const TRIES = 60;            // how many times to try placing one
const COLS = 30, ROWS = 17, TILE = 8;

let seedNumber = 11, state = 0, grid = [], rooms = [];

function random() { state = (state * 1664525 + 1013904223) % 4294967296; return state / 4294967296; }
const between = (lo, hi) => lo + flr(random() * (hi - lo + 1));      // a whole number from lo to hi

function dig(c0, r0, c1, r1) {                         // open every square in a rectangle
  for (let r = min(r0, r1); r <= max(r0, r1); r++) for (let c = min(c0, c1); c <= max(c0, c1); c++) grid[r * COLS + c] = 0;
}

function build() {
  state = seedNumber;
  grid = new Array(COLS * ROWS).fill(1);
  rooms = [];
  for (let n = 0; n < TRIES && rooms.length < ROOMS; n++) {
    const w = between(4, 8), h = between(3, 5);
    const room = { c: between(1, COLS - w - 1), r: between(1, ROWS - h - 1), w, h };
    // too close to a room we already have? (the +1 keeps a wall between them)
    if (rooms.some((o) => room.c <= o.c + o.w && o.c <= room.c + room.w && room.r <= o.r + o.h && o.r <= room.r + room.h)) continue;
    dig(room.c, room.r, room.c + w - 1, room.r + h - 1);
    room.mc = room.c + flr(w / 2);                     // its middle
    room.mr = room.r + flr(h / 2);
    if (rooms.length > 0) {
      const last = rooms[rooms.length - 1];
      dig(last.mc, last.mr, room.mc, last.mr);         // across...
      dig(room.mc, last.mr, room.mc, room.mr);         // ...then up or down
    }
    rooms.push(room);
  }
}
function init() { build(); }

function update() {
  if (btnp("a")) { seedNumber++; build(); }
  if (btnp("b")) build();
}

function draw() {
  cls(1);
  for (let i = 0; i < grid.length; i++) if (grid[i] === 1) rectfill((i % COLS) * TILE, flr(i / COLS) * TILE + 24, TILE, TILE, 15);
  rooms.forEach((room, n) => print("" + (n + 1), room.mc * TILE + 2, room.mr * TILE + 26, n === 0 ? 7 : n === rooms.length - 1 ? 4 : 3));
  print("SEED " + seedNumber + "     " + rooms.length + " ROOMS", 4, 4, 2);
  print("A: NEW     B: AGAIN     1 = START, LAST = EXIT", 4, 12, 3);
}
```

The rooms are numbered in the order they were made. Start the hero in room 1 and put the exit in the last room, and the player
has to cross the whole chain.

### Making generated levels good

A generator gives you a *shape*. Turning a shape into a level is where the design is.

- **Mix by hand and by dice.** Hollowlight does not generate rooms tile by tile. It has a set of room layouts designed by hand,
  and the dice only choose which ones and how they connect. You get freshness and craft together:
  [see how a floor is put together in floor.js](open:hollowlight/floor.js?find=GROW).
- **Check the result.** A [flood](design-paths.md#finding-a-path) from the start tells you whether the exit can be reached, and
  how far away everything is. If the level is bad, throw it away and roll again with the next seed. Players never see the
  rejects.
- **Place things by distance.** The key far from its door. The treasure in a dead end. The hardest fight furthest from the
  start. Distance from the start is a rough but useful measure of "later".
- **Give every part its own seed.** If room 3 is built from "the run's seed mixed with 3", then what is in room 3 does not
  depend on what the player did in room 2. Hollowlight has a small function for mixing seeds:
  [see it in rng.js](open:hollowlight/rng.js?find=mix).

## Facts belong in tables

A sword does 4 damage. A tonic heals 12 and costs 8 gold. A slime has 5 health and moves slowly.

Those are **facts**, and it is tempting to scatter them through the code: an `if (item === "tonic") hp += 12` here, a
`price = 8` there. It works for three items. With thirty it is a swamp, and changing a price means hunting through files.

The cure is to put facts in **tables**, and write code that reads the table. Game makers call this being *data-driven*. One
general `use(item)` function, and a list that says what each item is.

```demo title="Items as data"
// UP / DOWN choose, A buys and uses, B starts again.
// Add a line to ITEMS and a new item appears in the shop. No other code changes.
const ITEMS = [
  { name: "APPLE", price: 3, heal: 2 },
  { name: "TONIC", price: 8, heal: 6 },
  { name: "BOOTS", price: 12, speed: 0.5 },
  { name: "LUCKY CHARM", price: 15, luck: 1, heal: 1 },
];

const hero = { hp: 3, maxHp: 12, speed: 1, luck: 0, gold: 40 };
let chosen = 0, note = "";

function use(item) {         // ONE function for every item: it reads what the table says
  if (hero.gold < item.price) { note = "NOT ENOUGH GOLD"; return; }
  hero.gold -= item.price;
  if (item.heal) hero.hp = min(hero.maxHp, hero.hp + item.heal);
  if (item.speed) hero.speed += item.speed;
  if (item.luck) hero.luck += item.luck;
  note = "BOUGHT: " + item.name;
}

function describe(item) {    // the shop's words are made from the same facts
  const parts = [];
  if (item.heal) parts.push("+" + item.heal + " HP");
  if (item.speed) parts.push("+" + item.speed + " SPEED");
  if (item.luck) parts.push("+" + item.luck + " LUCK");
  return parts.join(", ");
}

function update() {
  if (btnp("up")) chosen = (chosen + ITEMS.length - 1) % ITEMS.length;
  if (btnp("down")) chosen = (chosen + 1) % ITEMS.length;
  if (btnp("a")) use(ITEMS[chosen]);
  if (btnp("b")) { Object.assign(hero, { hp: 3, speed: 1, luck: 0, gold: 40 }); note = ""; }
}

function draw() {
  cls(1);
  print("HP " + hero.hp + "/" + hero.maxHp + "   SPEED " + hero.speed + "   LUCK " + hero.luck + "   GOLD " + hero.gold, 4, 4, 6);
  ITEMS.forEach((item, i) => {
    const y = 30 + i * 22;
    if (i === chosen) rectfill(4, y - 4, 232, 20, 10);
    print(item.name, 12, y, 2);
    print(item.price + " GOLD", 190, y, 6);
    print(describe(item), 12, y + 8, 3);
  });
  print(note, 4, 126, 7);
  print("UP/DOWN: CHOOSE   A: BUY   B: START AGAIN", 4, 150, 3);
}
```

Notice that the shop's description comes from the same table as the effect. They can never disagree. If the tonic's line says
"+6 HP", it heals 6, because both read the same `6`.

On this console a table can live in a `.json` file in the project, which keeps it apart from the code and easy to read at a
glance. Lantern Road keeps its items, monsters and every villager's lines that way:
[see data/items.json](open:lantern/data/items.json?find=heal). Hollowlight's creatures, floors, rooms and thirty-odd items are
all tables: [see data/items.json](open:hollowlight/data/items.json?find=name).

What belongs in a table? Anything you will want to **tune**: prices, health, speeds, damage, drop rates, wave lists, level
order, dialogue. A good test: if a friend who cannot program wanted to rebalance your game, could they do it by editing only the
tables?

## Saving

`save(key, value)` keeps a value after the game is closed. `load(key, fallback)` gets it back, or gives you the fallback if
nothing was ever saved. The value can be a number, some text, a list, or a whole object.

```demo title="Saving"
// A scores a point. Your best score, and how many times you have run
// this demo, are remembered. Stop the demo and run it again to see.
// B forgets everything.
let score = 0, best = 0, visits = 0, fresh = false;

function init() {
  visits = load("visits", 0) + 1;        // 0 if nothing was ever saved
  save("visits", visits);
  best = load("best", 0);
}

function update() {
  if (btnp("a")) {
    score++;
    if (score > best) {
      best = score;
      fresh = true;
      save("best", best);                // save at the moment it matters
    }
  }
  if (btnp("b")) {
    save("best", null);                  // null means "forget this"
    save("visits", null);
    score = best = visits = 0;
    fresh = false;
  }
}

function draw() {
  cls(10);
  print("" + score, 104, 50, 6, 4);
  print("A: SCORE A POINT", 88, 90, 2);
  print("BEST EVER: " + best + (fresh ? "   (NEW!)" : ""), 4, 4, fresh ? 6 : 2);
  print("YOU HAVE RUN THIS DEMO " + visits + " TIME" + (visits === 1 ? "" : "S"), 4, 12, 2);
  print("B: FORGET EVERYTHING", 4, 150, 3);
}
```

That covers a high score. Saving a whole adventure raises three questions worth thinking about before you write any code.

**What to save.** Save the *state*, as [The loop](design-loop.md#state-what-the-game-remembers) described it: the facts you
could not work out again. Which map, where on it, health, gold, what is in the bag, which chests are open, which story events
have happened. Do not save things you can rebuild, like the positions of particles.

This is far easier if all of that already lives in **one object**. Then saving is one line. Lantern Road keeps everything in
`game` and saves it whole: [see it in state.js](open:lantern/state.js?find=saveGame).

**When to save.** At moments the player would agree are safe: entering a room, resting at an inn, finishing a level. Saving in
the middle of a fight, one hit from death, traps the player in a save they cannot escape.

**What happens when the game changes.** You will add things after people have saved. An old save will not have the new "keys"
counter. So never trust a loaded save to be complete. Start from a fresh game, then lay the saved values over the top. Anything
the old save lacks keeps its fresh value. Lantern Road does precisely this, with a comment explaining why:
[see it in state.js](open:lantern/state.js?find=loadGame).

## Pacing

Pacing is the rhythm of a game over minutes, not frames. It is the reason a good level feels like it *goes* somewhere.

The underlying idea is simple: **tension needs rest**. A level that is all danger is exhausting, and a level that is all calm is
dull. What works is a wave: build up, peak, let go, and then build a little higher.

A useful way to plan a level is as a list of **beats**, each with an intensity from 0 to 5. Then look at the shape.

```demo title="The shape of a level"
// LEFT / RIGHT pick a beat. UP / DOWN change how intense it is.
// The demo points out stretches with no rest, and stretches where nothing changes.
const beats = [1, 2, 2, 4, 1, 3, 4, 5, 1, 3, 5, 5, 5, 2];
const NAMES = ["CALM", "EASY", "BUSY", "TENSE", "HARD", "PEAK"];

let chosen = 3;

function problemAt(i) {      // look at this beat and the two before it
  if (i < 2) return "";
  const a = beats[i - 2], b = beats[i - 1], c = beats[i];
  if (a >= 4 && b >= 4 && c >= 4) return "NO REST";
  if (a === b && b === c) return "FLAT";
  return "";
}

function update() {
  if (btnp("left")) chosen = max(0, chosen - 1);
  if (btnp("right")) chosen = min(beats.length - 1, chosen + 1);
  if (btnp("up")) beats[chosen] = min(5, beats[chosen] + 1);
  if (btnp("down")) beats[chosen] = max(0, beats[chosen] - 1);
}

function draw() {
  cls(1);
  let problems = 0;
  beats.forEach((level, i) => {
    const x = 10 + i * 16, problem = problemAt(i);
    if (problem) problems++;
    rectfill(x, 130 - level * 16, 13, level * 16 + 2, problem === "NO REST" ? 4 : problem === "FLAT" ? 3 : 7);
    if (i === chosen) rect(x - 1, 40, 15, 94, 2);
    if (problem) print(problem === "FLAT" ? "=" : "!", x + 5, 136, problem === "FLAT" ? 3 : 4);
  });
  print("BEAT " + (chosen + 1) + ": " + NAMES[beats[chosen]], 4, 4, 2);
  print(problems === 0 ? "A GOOD SHAPE: IT RISES AND RESTS" : "RED: NO REST.  GREY: NOTHING CHANGES.", 4, 12, problems === 0 ? 7 : 6);
  print("LEFT/RIGHT: PICK   UP/DOWN: CHANGE", 4, 150, 3);
}
```

The rules that little checker uses are crude, but they are the right instincts: three hard beats in a row need a rest, and
three identical beats in a row need a change.

Some patterns that work again and again:

- **Teach, test, twist.** Show a new idea somewhere safe. Then test it with some danger. Then combine it with something the
  player already knows. A moving platform over solid ground; then over a pit; then over a pit with an enemy on it.
- **One new thing at a time.** Introduce the new enemy alone, in a quiet room. Mix it with others later.
- **Rest after a peak.** After the boss, a room with a treasure chest and nothing else. After the hard jump, a flat stretch
  with a view. The rest is when the player feels what they just did.
- **End higher than you began**, but not at maximum the whole way there. The saw-shaped curve from
  [Enemies and other minds](design-brains.md#getting-harder) is this, as numbers.

Difficulty and pacing are not the same. Difficulty is how hard the hardest part is. Pacing is how the hard parts and easy parts
are arranged. A game can be easy and beautifully paced, or hard and a shapeless slog.

## Playtesting

You cannot judge your own game. You know where the secret door is. You have practised the hard jump four hundred times. You
know what the blue enemy does. Nobody else does.

So watch someone else play. It is the single most useful hour you can spend, and it needs no skill, only discipline.

- **Say nothing.** Do not explain, do not hint, do not apologise. You will not be there to explain it to anyone else. If they
  are stuck, that is the information you came for.
- **Watch their hands and face, not just the screen.** Where do they lean in? Where do they sigh? Where do they stop reading?
- **Note where they die and where they get lost.** Three deaths in the same spot is a design problem, not a bad player.
- **Ask afterwards what they thought was happening.** Not "did you like it". People are polite. Ask what they were trying to do,
  and what they expected a thing to do.
- **Fix the biggest problem, then test again with someone new.** A tester who has already seen the game is no longer a first-time
  player.

When you have no tester handy, a few things you can check alone:

- Leave the game for a week, then play it. You will have forgotten enough to notice some of the rough places.
- Play with one hand, or badly on purpose. Is it still possible?
- Use `watch()` to keep a number on screen while you play: how long each room takes, how many hearts you finish with. Numbers
  are harder to argue with than feelings.

The first minute matters most. Most people decide in the first minute whether they will play the second.

## Finish small

Here is the least exciting advice on these pages, and the most valuable.

**Make a small game, and finish it.**

Everyone's first idea is too big. An open world, a hundred items, a branching story. Every game maker has a folder of grand
projects that got to one walking character on a green field.

A finished game teaches things an unfinished one cannot. Title screens. Game-over screens. A pause menu. Saving. The last
level. Sound for everything. The dull tenth of the work that takes half the time. You only learn those by reaching the end,
and you only reach the end of something small.

Some ways to keep a game small:

- **One screen first.** One room, one enemy, one goal. Make that *fun*. If one room is not fun, a hundred will not be either.
- **Write the idea in one sentence.** "Run across rooftops delivering parcels before sunset." If it takes a paragraph, it is
  more than one game.
- **Cut by half, then again.** Five enemy kinds is plenty. Three is fine. Depth comes from how things combine, not from how
  many there are.
- **Make the whole game badly, then make it better.** Get from the title screen to the ending with boxes for art and no sound.
  Then improve everything a little, in rounds. A game that is whole and rough can be finished. A game with one perfect level
  and nothing else cannot.
- **Set an end.** A date, or a list of features and a firm line under it. "Done" is something you decide, not something that
  happens.

The example games that come with this console are small on purpose. Firefly Jar is one screen and two files. Skyline Courier is
one level. Even Hollowlight, the biggest, is four floors of one-screen rooms. Each is a whole game with a beginning and an end,
and each was built outward from a single thing that felt good.

Start there. Make one thing that feels good, put a beginning and an end on it, and show it to someone.

## What to read next

- [Making a bigger game](making-a-game.md): how to lay out a project when it does grow.
- [The example games](examples.md): six finished games to open and take apart.
- [The map of this section](design-index.md), to find any topic again.
