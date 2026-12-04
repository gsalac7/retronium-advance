# Game design: walls and floors

[Did they touch?](design-collisions.md) was about noticing a touch. Walls ask for more. It is not enough to know the hero is
inside a wall. The hero must never get there in the first place, must stop neatly against it, and must be able to slide along it
without sticking.

This page builds that up: first with a few loose boxes, then with a tile map, which is how nearly every 2D game stores its walls.
Then come the awkward cases: slopes, and things that move so fast they skip a wall altogether.

The console has `solid()` and `move()` built in, and they do everything on this page for a tile map. You may never need to write
your own. But knowing what they do inside makes them much easier to use well, and one day you will want a wall that behaves a
little differently.

## Try the move, then take it back

The simplest way to stop at a wall:

1. Move.
2. Are you inside a wall now?
3. If so, go back to where you were.

It works. But try it with a diagonal move into a wall and something annoying happens. The hero is moving right *and* down, the
wall is to the right, the whole move is taken back, and the hero stops dead. It ought to slide down the wall.

The fix is one of the most useful ideas in this whole section: **move one axis at a time**.

1. Move across. Inside a wall? Take the *across* part back.
2. Move down. Inside a wall? Take the *down* part back.

Now a diagonal push into a wall loses its sideways part and keeps the rest.

```demo title="One axis at a time"
// Push diagonally into a wall (hold two arrow keys).
// A switches between moving both ways at once, and one axis at a time.
const SPEED = 1.5;

const hero = { x: 30, y: 40, w: 12, h: 12 };
const walls = [
  { x: 100, y: 30, w: 16, h: 90 }, { x: 150, y: 70, w: 70, h: 16 },
  { x: 0, y: 20, w: 240, h: 4 }, { x: 0, y: 156, w: 240, h: 4 }, { x: -4, y: 0, w: 4, h: 160 }, { x: 240, y: 0, w: 4, h: 160 },
];
let split = true;

const blocked = () => walls.some((w) => overlap(hero, w));     // inside any wall?

function update() {
  if (btnp("a")) split = !split;
  const dx = ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * SPEED;
  const dy = ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * SPEED;
  if (split) {
    hero.x += dx;
    if (blocked()) hero.x -= dx;         // only the sideways part is taken back
    hero.y += dy;
    if (blocked()) hero.y -= dy;         // only the up-and-down part is taken back
  } else {
    hero.x += dx;
    hero.y += dy;
    if (blocked()) { hero.x -= dx; hero.y -= dy; }     // everything is taken back
  }
}

function draw() {
  cls(1);
  for (const w of walls) rectfill(w.x, w.y, w.w, w.h, 15);
  rectfill(hero.x, hero.y, hero.w, hero.h, split ? 7 : 4);
  print(split ? "ONE AXIS AT A TIME: SLIDES ALONG WALLS" : "BOTH AT ONCE: STICKS TO WALLS", 4, 4, split ? 7 : 4);
  print("A: SWITCH.  HOLD TWO ARROWS INTO A WALL.", 4, 12, 2);
}
```

Doing the two axes separately gives you something else for free: you know **which way** you bumped. Bumping while moving down
means you landed. Bumping while moving up means you hit your head. Bumping sideways means a wall. A platformer needs all three.

### Stopping right at the wall

"Take the move back" has a flaw. If the hero moves 4 pixels a frame and the wall is 3 pixels away, the move is refused, and the
hero stops 3 pixels short. Then it creeps no closer, and there is a visible gap.

The cure is to take the move in small steps, a pixel at a time, and stop at the first step that would hit:

```js
function moveX(amount) {
  const step = sgn(amount);
  for (let i = 0; i < abs(amount); i++) {
    hero.x += step;
    if (blocked()) { hero.x -= step; return true; }     // flush against the wall
  }
  return false;
}
```

That is precisely what the built-in `move(obj, dx, dy)` does: across first, then down, one pixel at a time, and it tells you what
it bumped.

## Walls made of tiles

Loose boxes are fine for a handful of walls. A real level has thousands of wall pieces, and testing the hero against each one
would be slow and tedious to build.

So levels are grids. The world is cut into squares called **tiles**, and for each square you store what is in it. The hero is in
a wall if any tile it overlaps is a wall tile.

The lovely thing about a grid is that you never search. To ask "is there a wall at this pixel?", you
[work out which square the pixel is in](design-numbers.md#grids) and look at that one square:

```js
function solidAt(px, py) {
  const col = flr(px / TILE), row = flr(py / TILE);
  return LEVEL[row][col] === "#";
}
```

A box overlaps a wall if any of its corners is in a wall tile. That works as long as the box is no bigger than a tile. A bigger
box could straddle a tile with all four corners outside it, so it needs extra points along its edges, no more than one tile
apart.

```demo title="A tile map by hand"
// Walk about with the arrow keys. The level is the list of strings:
// change a "." to a "#" and a wall appears.
const LEVEL = [
  "###############",
  "#.....#.......#",
  "#.....#...##..#",
  "#..#......#...#",
  "#..#####..#...#",
  "#.........#...#",
  "#...#.........#",
  "#...#....###..#",
  "###############",
];
const TILE = 16;
const hero = { x: 24, y: 40, w: 10, h: 10 };

function solidAt(px, py) {
  const row = LEVEL[flr(py / TILE)];
  return !row || row[flr(px / TILE)] !== ".";       // off the map counts as wall
}

function blocked() {         // the four corners of the hero's box
  const r = hero.x + hero.w - 1, b = hero.y + hero.h - 1;
  return solidAt(hero.x, hero.y) || solidAt(r, hero.y) || solidAt(hero.x, b) || solidAt(r, b);
}

function slide(key, amount) {          // one axis, one pixel at a time
  for (let i = 0; i < abs(amount); i++) {
    hero[key] += sgn(amount);
    if (blocked()) { hero[key] -= sgn(amount); return; }
  }
}

function update() {
  slide("x", ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 2);
  slide("y", ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * 2);
}

function draw() {
  cls(1);
  LEVEL.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === "#") rectfill(c * TILE, r * TILE + 8, TILE - 1, TILE - 1, 15);
  });
  camera(0, -8);             // the map is drawn 8 pixels down, to leave room for the words
  rect(flr(hero.x / TILE) * TILE, flr(hero.y / TILE) * TILE, TILE, TILE, 6);     // the tile under the top-left corner
  rectfill(hero.x, hero.y, hero.w, hero.h, 9);
  camera();
  print("COLUMN " + flr(hero.x / TILE) + "  ROW " + flr(hero.y / TILE), 4, 1, 2);
}
```

Hollowlight wrote its own version of this, called `slide`, because it wanted pits that stop feet but not flying things. It is a
dozen lines and reads almost like the demo: [see it in walls.js](open:hollowlight/walls.js?find=boxHits).

### Letting the console do it

On this console you paint the level in the **Maps** tab, and tick **flag 0 · solid** on your wall tiles in the **Art** tab. Then
two functions do the work.

- `solid(x, y)` is the `solidAt` above: is the tile at this pixel a wall?
- `move(obj, dx, dy)` is the pixel-by-pixel slide, both axes, for an object with `x`, `y`, `w` and `h`. It returns
  `{ x, y, ground }`: did it bump sideways, did it bump up or down, and is it standing on something?

That makes a platformer's whole collision three lines:

```js
const hit = move(hero, hero.vx, hero.vy);
if (hit.x) hero.vx = 0;        // ran into a wall
if (hit.y) hero.vy = 0;        // landed, or bumped a ceiling
```

The next demo has no art, so it builds its map in code. `fset(1, 0, true)` switches the solid flag on for tile 1, and `mset()`
places that tile. In your own game the Maps tab does both jobs and those lines disappear.

```demo title="A platformer on tiles, with move()"
// LEFT / RIGHT run, A jumps. Every block is map tiles; move() does the rest.
const GRAVITY = 0.25, JUMP_SPEED = 4.6, RUN = 1.5;

// Each block: column, row, width, height, in 8-pixel tiles. Add your own.
const BLOCKS = [[0, 19, 30, 1], [0, 0, 1, 20], [29, 0, 1, 20], [5, 15, 6, 1], [14, 12, 5, 1], [22, 9, 5, 1], [12, 16, 1, 3], [20, 16, 4, 3]];

const hero = { x: 20, y: 120, w: 8, h: 12, vx: 0, vy: 0 };
let hit = { x: false, y: false, ground: false };

function init() {
  fset(1, 0, true);                                    // tile 1 is solid (flag 0)
  for (const [col, row, w, h] of BLOCKS) {
    for (let r = row; r < row + h; r++) for (let c = col; c < col + w; c++) mset(c, r, 1);
  }
}

function update() {
  hero.vx = ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * RUN;
  if (hit.ground && btnp("a")) hero.vy = -JUMP_SPEED;
  hero.vy = min(hero.vy + GRAVITY, 5);
  hit = move(hero, hero.vx, hero.vy);                  // moves, and stops at solid tiles
  if (hit.y) hero.vy = 0;
}

function draw() {
  cls(1);
  for (let r = 0; r < 20; r++) for (let c = 0; c < 30; c++) {
    if (mget(c, r) === 1) rectfill(c * 8, r * 8, 8, 8, 15);     // no art here, so draw the tiles as boxes
  }
  rectfill(hero.x, hero.y, hero.w, hero.h, hit.ground ? 6 : 5);
  print("MOVE() SAYS:  SIDE " + hit.x + "   UP/DOWN " + hit.y + "   GROUND " + hit.ground, 12, 4, 2);
}
```

Skyline Courier's hero is built round the same call: [see it in hero.js](open:skyline/hero.js?find=move(hero).

One thing to remember in a real project: by default every layer of the map can block. If you have a far-away backdrop on another
layer, call `collidelayers()` once to say which layers hold the walls. Skyline Courier does:
[see it in main.js](open:skyline/main.js?find=collidelayers).

## Tiles that mean something

A wall is one thing a tile can be. Water slows you. Spikes hurt. Ice is slippery. A ladder can be climbed. Tall grass hides
monsters.

Rather than writing `if (tile === 17 || tile === 18 || tile === 43)` all over your code, give each *kind* of tile a set of
properties, and ask about the property.

On the console those properties are the eight **flags** every tile has, ticked in the Art tab. Flag 0 means solid. The other
seven mean whatever you decide. `flagat(x, y, 2)` asks whether the tile under a pixel has flag 2.

The demo keeps its own table of properties, so you can see the idea in the open.

```demo title="Tiles that mean something"
// Walk over the different floors. The table at the top says what each does.
const KINDS = {
  "#": { name: "WALL", c: 15, solid: true },
  ".": { name: "FLOOR", c: 1 },
  "~": { name: "WATER (SLOW)", c: 10, slow: 0.35 },
  "^": { name: "SPIKES (OUCH)", c: 4, hurt: true },
  "*": { name: "ICE (SLIPPERY)", c: 9, slip: true },
};
const LEVEL = [
  "###############",
  "#....~~~~.....#",
  "#....~~~~..^^.#",
  "#..........^^.#",
  "#..#..........#",
  "#..#..*****...#",
  "#.....*****...#",
  "###############",
];
const TILE = 16;
const hero = { x: 30, y: 50, vx: 0, vy: 0 };
let ouch = 0;

const kindAt = (px, py) => KINDS[(LEVEL[flr(py / TILE)] || "")[flr(px / TILE)]] || KINDS["#"];

function update() {
  const under = kindAt(hero.x, hero.y);                // what am I standing on?
  const speed = 1.5 * (under.slow || 1);
  const ix = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0), iy = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);
  if (under.slip) {                                    // ice: steer gently, keep sliding
    hero.vx = clamp(hero.vx + ix * 0.04, -2, 2);
    hero.vy = clamp(hero.vy + iy * 0.04, -2, 2);
  } else { hero.vx = ix * speed; hero.vy = iy * speed; }
  if (under.hurt && ouch === 0) { ouch = 40; shake(2, 6); }
  if (ouch > 0) ouch--;
  if (kindAt(hero.x + hero.vx + sgn(hero.vx) * 4, hero.y).solid) hero.vx = 0;     // look ahead, one axis at a time
  if (kindAt(hero.x, hero.y + hero.vy + sgn(hero.vy) * 4).solid) hero.vy = 0;
  hero.x += hero.vx;
  hero.y += hero.vy;
}

function draw() {
  cls(1);
  LEVEL.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) rectfill(c * TILE, r * TILE + 16, TILE, TILE, KINDS[row[c]].c);
  });
  if (ouch === 0 || frame() % 4 < 2) circfill(hero.x, hero.y + 16, 4, 6);
  print("STANDING ON: " + kindAt(hero.x, hero.y).name, 4, 4, 2);
}
```

Adding lava is now one line in the table and some `~` in the map. Nothing else changes. Hollowlight uses a flag for pits, which
stop feet but let sparks and flying creatures pass: [see it in walls.js](open:hollowlight/walls.js?find=flagat).

## Slopes, briefly

Square tiles make square worlds. Slopes are where tile collision gets fiddly, and many good games simply have none. If you want
them, here is the gentlest way in.

Forget boxes for the floor. Describe the ground as a **height for every x**: a function that, given how far across you are,
says where the ground is. Then standing on the ground is one line: if the feet are below the ground height, put them on it.

```js
const ground = groundY(hero.x);
if (hero.y >= ground) { hero.y = ground; hero.vy = 0; onGround = true; }
```

Walking uphill works at once. Walking **downhill** has a surprise: the ground drops away beneath the hero each frame, so it
becomes airborne for a moment, falls, lands, and repeats. It bounces down the hill like a ball down stairs, and cannot jump half
the time. The cure is to *stick*: if the hero was on the ground and has not jumped, and the ground is only a few pixels below,
snap down to it.

```demo title="A floor with slopes"
// LEFT / RIGHT walk, A jumps. B switches "stick to the ground" off:
// then walk downhill and watch the hero skip.
const STICK = 4;             // snap down to ground that is this close below the feet
const GRAVITY = 0.25;

// The ground, as corner points: [x, height]. Straight lines join them.
const POINTS = [[0, 120], [50, 120], [100, 84], [140, 84], [200, 136], [240, 136]];

const hero = { x: 20, y: 120, vy: 0, ground: true };
let stick = true, airborne = 0;

function groundY(x) {
  for (let i = 0; i < POINTS.length - 1; i++) {
    const [x0, y0] = POINTS[i], [x1, y1] = POINTS[i + 1];
    if (x >= x0 && x <= x1) return lerp(y0, y1, (x - x0) / (x1 - x0));     // part of the way along this piece
  }
  return 136;
}

function update() {
  if (btnp("b")) stick = !stick;
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 1.4, 4, W - 4);
  const jumped = hero.ground && btnp("a");
  if (jumped) hero.vy = -4.2;
  hero.vy += GRAVITY;
  hero.y += hero.vy;
  const ground = groundY(hero.x);
  const wasOn = hero.ground;
  hero.ground = false;
  if (hero.y >= ground) { hero.y = ground; hero.vy = 0; hero.ground = true; }
  else if (stick && wasOn && !jumped && ground - hero.y <= STICK) { hero.y = ground; hero.vy = 0; hero.ground = true; }
  if (!hero.ground) airborne++;
}

function draw() {
  cls(10);
  for (let x = 0; x < W; x++) line(x, groundY(x), x, H, 8);
  rectfill(hero.x - 4, hero.y - 12, 8, 12, hero.ground ? 6 : 4);
  print(stick ? "STICKING TO THE GROUND" : "NOT STICKING: SKIPS DOWNHILL", 4, 4, stick ? 2 : 4);
  print("B: SWITCH     FRAMES IN THE AIR " + airborne, 4, 12, 2);
}
```

For slopes inside a tile map, the same idea is used tile by tile: a slope tile stores a height for its left edge and its right
edge, and `groundY` blends between them. If your game does not truly need slopes, stairs made of half-height steps look charming
and need no special code at all.

## Tunnelling

Here is a bug every game maker meets. A shot is fired at a thin wall, and now and then it goes straight through.

Nothing is wrong with the test. The trouble is that movement happens in jumps. A shot moving 14 pixels a frame is at one side of
a 4-pixel wall on one frame and at the other side on the next. It was never *in* the wall on any frame, so no test ever saw it
there. This is called **tunnelling**.

```demo title="Tunnelling"
// Shots fly at a thin wall. Each dot is where a shot was on one frame.
// A switches the fix on: take the move in small steps.
const SPEED = 14;            // pixels per frame. Try 3: no tunnelling at all.
const THICK = 4;             // how thick the wall is
const STEP = 2;              // the fix: never move further than this without testing

const wall = { x: 150, y: 30, w: THICK, h: 110 };
const shots = [], dots = [];
let fix = false, stopped = 0, through = 0;

const inWall = (x, y) => x >= wall.x && x < wall.x + wall.w && y >= wall.y && y < wall.y + wall.h;

function update() {
  if (btnp("a")) { fix = !fix; stopped = through = 0; dots.length = 0; }
  if (frame() % 24 === 0) shots.push({ x: rnd(SPEED), y: 40 + rnd(90) });
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    let hit = false;
    const steps = fix ? ceil(SPEED / STEP) : 1;          // without the fix: one big jump
    for (let n = 0; n < steps && !hit; n++) {
      s.x += SPEED / steps;
      hit = inWall(s.x, s.y);
    }
    dots.push({ x: s.x, y: s.y, c: hit ? 6 : 3 });
    if (dots.length > 150) dots.shift();
    if (hit) { stopped++; burst(wall.x, s.y, [6, 5], 6); shots.splice(i, 1); }
    else if (s.x > W) { through++; shots.splice(i, 1); }
  }
}

function draw() {
  cls(1);
  rectfill(wall.x, wall.y, wall.w, wall.h, 15);
  for (const d of dots) circfill(d.x, d.y, 1, d.c);
  print(fix ? "SMALL STEPS: " + ceil(SPEED / STEP) + " TESTS PER SHOT PER FRAME" : "ONE BIG JUMP PER FRAME", 4, 4, fix ? 7 : 4);
  print("STOPPED " + stopped + "    WENT THROUGH " + through + "    A: SWITCH", 4, 12, 2);
}
```

There are three ways out, from easiest to hardest.

**Keep things slow, or walls thick.** If nothing moves further in one frame than the thinnest wall is thick, tunnelling cannot
happen. On this console tiles are 8 pixels, which is why falling speed is usually capped at 5 or so. Often this is all you need.

**Take small steps.** Split the frame's movement into pieces no longer than the thinnest wall, and test after each piece. That is
the fix in the demo, and it is what `move()` does, a pixel at a time. It costs more tests, but only for the things that are
fast.

**Test the whole path at once.** Instead of asking "is the shot in the wall?", ask "does the line from where it was to where it
will be cross the wall?". That is a swept test.

## Swept tests: testing the path

A swept test treats this frame's movement as a line and asks where along that line the first touch comes. The answer is a number
from 0 to 1: 0 is the start of the move, 1 is the end, 0.5 is half way. Nothing between 0 and 1 means the path is clear.

For a point moving past a box, the trick is to think of the box as two **slabs**: the stripe between its left and right edges,
and the stripe between its top and bottom. The path is inside the box only while it is inside *both* stripes at once.

For each stripe you work out when the path enters it and when it leaves it. Then:

- the path enters the box when it has entered **both** stripes: the *later* of the two entry times;
- it leaves the box when it leaves **either** stripe: the *earlier* of the two exit times;
- if it would leave before it has entered, it misses.

```demo title="A swept test"
// The line is one frame's movement, from the dot to the mouse.
// The pink dot is where it would first touch the box.
// Arrow keys move the far end if you have no mouse.
const box = { x: 100, y: 50, w: 50, h: 60 };
const from = { x: 30, y: 60 };
let to = { x: 210, y: 110 };

// Where along the move (0 to 1) does the path first touch the box? null if never.
function sweep(x0, y0, dx, dy, b) {
  let enter = 0, exit = 1;
  const slabs = [[x0, dx, b.x, b.x + b.w], [y0, dy, b.y, b.y + b.h]];     // across, then down
  for (const [start, d, lo, hi] of slabs) {
    if (d === 0) {
      if (start < lo || start > hi) return null;       // not moving this way, and outside the stripe
      continue;
    }
    const k1 = (lo - start) / d, k2 = (hi - start) / d;
    enter = max(enter, min(k1, k2));                    // into both stripes: the later entry
    exit = min(exit, max(k1, k2));                      // out of either: the earlier exit
    if (enter > exit) return null;
  }
  return enter;
}

function update() {
  const m = mouse();
  if (m.inside) to = { x: m.x, y: m.y };
  to.x += (btn("right") ? 2 : 0) - (btn("left") ? 2 : 0);
  to.y += (btn("down") ? 2 : 0) - (btn("up") ? 2 : 0);
}

function draw() {
  cls(1);
  const dx = to.x - from.x, dy = to.y - from.y;
  const k = sweep(from.x, from.y, dx, dy, box);
  rectfill(box.x, box.y, box.w, box.h, k === null ? 15 : 10);
  line(from.x, from.y, to.x, to.y, k === null ? 2 : 3);
  circfill(from.x, from.y, 3, 6);
  circ(to.x, to.y, 3, 6);
  if (k !== null) circfill(from.x + dx * k, from.y + dy * k, 3, 12);
  print(k === null ? "THE PATH IS CLEAR" : "FIRST TOUCH " + flr(k * 100) + "% OF THE WAY ALONG", 4, 4, k === null ? 7 : 12);
  print("HOWEVER FAST THE MOVE, NOTHING IS SKIPPED", 4, 12, 3);
}
```

A fast shot would call this once per wall, move to the touching point, and stop there. However long the line, nothing can be
jumped over.

The same test answers a question that has nothing to do with movement: **can this enemy see the hero?** Draw a line from one to
the other and sweep it against the walls. If nothing is touched, there is a clear line of sight.
[Sight, paths and crowds](design-paths.md#line-of-sight) picks that up.

## Picking an approach

| Your game has | Use |
|---|---|
| A tile map and ordinary speeds | `move()` and `solid()`. Done. |
| Special floors (water, ice, pits) | flags, with `flagat()`; your own small `slide` if `move()` is too strict |
| A few big moving obstacles | boxes with `overlap()`, one axis at a time |
| Fast shots and thin walls | small steps; a swept test if there are very many |
| Slopes | a ground-height function, and stick to it downhill |
| No walls at all (space, an arena) | `clamp()` to keep things on screen, or [a bounce](design-physics.md#bouncing) |

## What to read next

- [The jump](design-jump.md), if you came here from a platformer and have not tuned the jump yet.
- [Game feel](design-feel.md): dust when you land, a shake when you hit a wall.
- [Worlds](design-worlds.md): building the maps these walls live in.
