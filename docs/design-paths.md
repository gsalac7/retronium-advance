# Game design: sight, paths and crowds

[Enemies and other minds](design-brains.md) made creatures that chase, flee and wander in open space. Put walls in the way and
three new questions appear.

- **Can it see me?** Not just "am I close", but "is there a wall between us".
- **How does it get to me?** Walking straight at the hero ends with a nose pressed against a wall.
- **How do twenty of them avoid standing in one heap?**

Each has a small, classic answer. They all lean on [grids](design-numbers.md#grids), so have that section fresh.

## Line of sight

A guard should not see through walls. To find out whether it can see the hero, imagine a thread pulled tight between them, and
check whether the thread passes through anything solid.

The simple way is to **walk along the thread in small steps** and test each point:

```js
function canSee(a, b) {
  const steps = ceil(dist(a.x, a.y, b.x, b.y) / 4);       // a test every 4 pixels
  for (let i = 1; i < steps; i++) {
    const k = i / steps;
    if (solidAt(lerp(a.x, b.x, k), lerp(a.y, b.y, k))) return false;
  }
  return true;
}
```

`lerp` with `k` going from 0 to 1 slides a point from one end of the thread to the other. The step must be smaller than the
thinnest wall, or the walk could step right over one. (That is [tunnelling](design-walls.md#tunnelling) again.)

```demo title="Line of sight"
// You are the yellow dot: mouse or arrow keys. Hide behind the walls.
// The thread turns red where a wall cuts it.
const STEP = 4;              // pixels between tests along the thread
const RANGE = 110;           // the guard cannot see further than this, wall or no wall
const LEVEL = [
  "###############",
  "#.............#",
  "#...##........#",
  "#...##...#....#",
  "#........#....#",
  "#..#.....###..#",
  "#..#..........#",
  "###############",
];
const TILE = 16;
const guard = { x: 120, y: 72 };
const you = { x: 40, y: 40 };

const solidAt = (px, py) => (LEVEL[flr(py / TILE)] || "#")[flr(px / TILE)] !== ".";

// Walk along the thread. Gives back the first solid point, or null if the way is clear.
function blockedAt(a, b) {
  const steps = ceil(dist(a.x, a.y, b.x, b.y) / STEP);
  for (let i = 1; i < steps; i++) {
    const x = lerp(a.x, b.x, i / steps), y = lerp(a.y, b.y, i / steps);
    if (solidAt(x, y)) return { x, y };
  }
  return null;
}

function update() {
  const m = mouse();
  if (m.inside) { you.x = m.x; you.y = m.y - 24; }
  you.x = clamp(you.x + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 4, W - 4);
  you.y = clamp(you.y + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 4, 124);
}

function draw() {
  cls(1);
  camera(0, -24);
  LEVEL.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === "#") rectfill(c * TILE, r * TILE, TILE - 1, TILE - 1, 15); });
  const wall = blockedAt(guard, you);
  const near = dist(guard.x, guard.y, you.x, you.y) < RANGE;
  const seen = !wall && near;
  line(guard.x, guard.y, wall ? wall.x : you.x, wall ? wall.y : you.y, seen ? 7 : 4);
  if (wall) circ(wall.x, wall.y, 3, 4);
  circfill(guard.x, guard.y, 5, seen ? 4 : 9);
  circfill(you.x, you.y, 3, 6);
  camera();
  print(seen ? "THE GUARD SEES YOU" : wall ? "HIDDEN BEHIND A WALL" : "TOO FAR AWAY", 4, 4, seen ? 4 : 7);
  print("TESTS ALONG THE THREAD: " + ceil(dist(guard.x, guard.y, you.x, you.y) / STEP), 4, 12, 3);
}
```

A complete "can it see me" is usually three tests, cheapest first: is the hero **near enough**, is the hero
[**in front**](design-math.md#in-front-or-behind-the-dot-product), and only then, is the **thread clear**. The first two are a
handful of sums. The thread is the costly one, so it goes last.

Two things that make sight feel fair in play:

- **Let the enemy keep "seeing" for a moment after it loses you**, and walk to where it last saw you. It looks clever, and
  ducking behind a pillar becomes a real move.
- **Do not test every frame.** Checking each enemy's sight every tenth frame is plenty, and a tenth of the work.

For a single fast test with no steps at all, the [swept test](design-walls.md#swept-tests-testing-the-path) does the same job
against boxes.

## Finding a path

A creature that walks straight at the hero gets stuck on the first wall that is in the way. To go *round* things it needs a
**path**: a list of squares to walk through.

The simplest way to find one has a long name, **breadth-first search**, and a very plain idea. Pour water on the starting
square and watch it spread.

1. Write 0 on the starting square.
2. Write 1 on every open square next to it.
3. Write 2 on every open square next to a 1 that has no number yet.
4. Keep going until every square you can reach has a number.

Each number is how many steps that square is from the start. The water goes round walls by itself, because it only ever spreads
into open squares.

To do this in code you need a **queue**: a list where you add at the back and take from the front, like people waiting for a
bus. Squares go in the queue when they get their number, and come out, in the same order, to hand numbers to their neighbours.

```js
const steps = new Array(COLS * ROWS).fill(-1);     // -1 means "no number yet"
const queue = [start];
steps[start] = 0;
while (queue.length > 0) {
  const here = queue.shift();                      // take from the front
  for (const next of neighbours(here)) {
    if (steps[next] >= 0) continue;                // already has a number
    steps[next] = steps[here] + 1;
    queue.push(next);                              // add at the back
  }
}
```

Once the numbers are there, the path is easy. Stand on the goal and walk **downhill**: from each square, step to a neighbour
whose number is one less. You arrive at 0, the start, by a shortest way.

```demo title="Breadth-first search"
// The numbers are steps from the green square. Point at any square
// (mouse or arrow keys) to see the shortest path to it.
// A puts a wall under the pointer, or takes it away.
const COLS = 15, ROWS = 8, TILE = 16;
const START = 1 * COLS + 1;              // row 1, column 1, as a place in the list

const walls = new Array(COLS * ROWS).fill(false);
let pointer = 6 * COLS + 12, steps = [];

function neighbours(i) {                 // the open squares above, below, left and right
  const c = i % COLS, r = flr(i / COLS), out = [];
  if (c > 0 && !walls[i - 1]) out.push(i - 1);
  if (c < COLS - 1 && !walls[i + 1]) out.push(i + 1);
  if (r > 0 && !walls[i - COLS]) out.push(i - COLS);
  if (r < ROWS - 1 && !walls[i + COLS]) out.push(i + COLS);
  return out;
}

function flood(start) {
  const n = new Array(COLS * ROWS).fill(-1), queue = [start];
  n[start] = 0;
  while (queue.length > 0) {
    const here = queue.shift();
    for (const next of neighbours(here)) if (n[next] < 0) { n[next] = n[here] + 1; queue.push(next); }
  }
  return n;
}

function init() { for (const i of [34, 49, 64, 79, 38, 53, 68, 69, 70, 100, 101, 86]) walls[i] = true; steps = flood(START); }

function update() {
  const m = mouse();
  let c = pointer % COLS, r = flr(pointer / COLS);
  if (m.inside) { c = flr(m.x / TILE); r = flr((m.y - 24) / TILE); }
  c = clamp(c + (btnp("right") ? 1 : 0) - (btnp("left") ? 1 : 0), 0, COLS - 1);
  r = clamp(r + (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0), 0, ROWS - 1);
  pointer = r * COLS + c;
  if ((btnp("a") || mbtnp()) && pointer !== START) { walls[pointer] = !walls[pointer]; steps = flood(START); }
}

function draw() {
  cls(1);
  const onPath = new Set();              // walk downhill from the pointer to the start
  for (let i = pointer; steps[i] > 0;) { onPath.add(i); i = neighbours(i).find((n) => steps[n] === steps[i] - 1); }
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * TILE, y = flr(i / COLS) * TILE + 24;
    rectfill(x, y, TILE - 1, TILE - 1, walls[i] ? 15 : i === START ? 7 : onPath.has(i) ? 6 : 10);
    if (steps[i] >= 0) print("" + steps[i], x + (steps[i] > 9 ? 4 : 6), y + 5, onPath.has(i) ? 1 : 3);
  }
  rect((pointer % COLS) * TILE - 1, flr(pointer / COLS) * TILE + 23, TILE + 1, TILE + 1, 2);
  print(steps[pointer] < 0 ? "NO WAY THERE" : "SHORTEST PATH: " + steps[pointer] + " STEPS", 4, 4, 2);
  print("A OR CLICK: WALL ON / OFF", 4, 12, 3);
}
```

Wall a square in completely and its number disappears: the water never reached it, so there is no path. That is a real answer
too, and your code must be ready for it.

Hollowlight uses this exact loop, not for a creature but for the map of a floor. It floods outward from the first room to find
out how far away every other room is, and puts the boss in the farthest one:
[see it in floor.js](open:hollowlight/floor.js?find=queue.shift).

> **A note on the name you will meet next.** Breadth-first search explores in every direction equally. When the map is big and
> you only want one path, that is wasteful. The usual next step is called `A*` (said "A star"). It is the same idea with a hint: it explores squares that are
> closer to the goal first. It finds the same path while looking at fewer squares. On a 30 by 20 screen you do not need it.

### One flood, many chasers

Here is a lovely twist. Flood from the **hero's** square instead of the enemy's. Now every square on the map holds its distance
to the hero. Any enemy, anywhere, finds its next step by looking at its neighbours and walking to the smallest number.

One flood serves every enemy in the room. Ten chasers cost the same as one. And you only need to flood again when the hero
steps onto a new square.

```demo title="Everyone follows the numbers"
// You are yellow: arrow keys. Every chaser walks "downhill" on the same
// set of numbers. A shows or hides the numbers.
const COLS = 15, ROWS = 8, TILE = 16;
const LEVEL = [
  "###############",
  "#......#......#",
  "#.###..#..##..#",
  "#...#.....#...#",
  "#...#..####...#",
  "#.........#...#",
  "#..##.........#",
  "###############",
];
const open = (i) => LEVEL[flr(i / COLS)][i % COLS] === ".";
const cellAt = (x, y) => flr(y / TILE) * COLS + flr(x / TILE);
const you = { x: 24, y: 24 };
const chasers = [{ x: 216, y: 104 }, { x: 200, y: 24 }, { x: 88, y: 56 }, { x: 136, y: 88 }];
let steps = [], floodedFrom = -1, show = true;

function flood(start) {
  const n = new Array(COLS * ROWS).fill(-1), queue = [start];
  n[start] = 0;
  while (queue.length > 0) {
    const here = queue.shift();
    for (const next of [here - 1, here + 1, here - COLS, here + COLS]) if (open(next) && n[next] < 0) { n[next] = n[here] + 1; queue.push(next); }
  }
  return n;
}

function update() {
  if (btnp("a")) show = !show;
  const nx = you.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 1.5;
  const ny = you.y + ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * 1.5;
  if (open(cellAt(nx, you.y))) you.x = nx;
  if (open(cellAt(you.x, ny))) you.y = ny;
  const here = cellAt(you.x, you.y);
  if (here !== floodedFrom) { steps = flood(here); floodedFrom = here; }      // only when you change square
  for (const c of chasers) {
    const at = cellAt(c.x, c.y);
    let best = at;
    for (const next of [at - 1, at + 1, at - COLS, at + COLS]) if (steps[next] >= 0 && steps[next] < steps[best]) best = next;
    const tx = (best % COLS) * TILE + 8, ty = flr(best / COLS) * TILE + 8;    // the middle of that square
    const far = dist(c.x, c.y, tx, ty);
    if (far > 0.6) { c.x += (tx - c.x) / far * 0.6; c.y += (ty - c.y) / far * 0.6; }
  }
}

function draw() {
  cls(1);
  camera(0, -24);
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = (i % COLS) * TILE, y = flr(i / COLS) * TILE;
    if (!open(i)) rectfill(x, y, TILE - 1, TILE - 1, 15);
    else if (show) print("" + steps[i], x + (steps[i] > 9 ? 4 : 6), y + 5, 10);
  }
  for (const c of chasers) rectfill(c.x - 4, c.y - 4, 8, 8, 4);
  circfill(you.x, you.y, 4, 6);
  camera();
  print("ONE FLOOD FROM YOUR SQUARE GUIDES ALL " + chasers.length + " CHASERS", 4, 4, 2);
  print("A: NUMBERS ON / OFF", 4, 12, 3);
}
```

This is sometimes called a **flow field**, or a distance map. It has other uses. An enemy that walks *uphill* on the same
numbers is running away by the best route. A coward and a hunter from one flood.

### When not to find paths

Path finding is satisfying to write, and often not needed.

- In an **open arena** with a few pillars, walking straight at the hero and [sliding along walls](design-walls.md) gets there.
- A **flying** enemy can ignore walls altogether.
- An enemy that only acts when it can **see** the hero never needs a path round a corner.
- In a **platformer**, most enemies patrol their own ledge and never chase at all.

Reach for a flood when a creature must cross a maze. Not before.

## Crowds

Send ten chasers after one hero and, with nothing else done, they all end up on the same pixel. One creature with ten times the
health is not what you meant.

The fix is called **separation**. Each creature looks at the others. Any that are too close push it away, harder the closer
they are. Add that push to whatever else the creature wanted to do.

```js
for (const other of crowd) {
  const far = dist(me.x, me.y, other.x, other.y);
  if (other !== me && far < SPACE && far > 0) {
    const push = (SPACE - far) / SPACE;            // 0 at the edge of my space, 1 when on top of me
    me.x += (me.x - other.x) / far * push;
    me.y += (me.y - other.y) / far * push;
  }
}
```

```demo title="Giving each other room"
// A crowd chases the mouse (or a moving target). B switches the
// elbow-room off: watch them pile into one spot.
const COUNT = 14;
const SPACE = 14;            // how much room each one wants. Try 30.
const SPEED = 1;

const crowd = [];
let apart = true, goal = { x: 120, y: 80 };

function init() { for (let i = 0; i < COUNT; i++) crowd.push({ x: rnd(W), y: 30 + rnd(120), c: 4 + (i % 3) }); }

function update() {
  if (btnp("b")) apart = !apart;
  const m = mouse();
  goal = m.inside ? m : { x: 120 + cos(t() * 0.8) * 70, y: 90 + sin(t() * 1.1) * 40 };
  for (const me of crowd) {
    const far = dist(me.x, me.y, goal.x, goal.y);
    if (far > 4) { me.x += (goal.x - me.x) / far * SPEED; me.y += (goal.y - me.y) / far * SPEED; }     // chase
    if (!apart) continue;
    for (const other of crowd) {                       // and make room
      const gap = dist(me.x, me.y, other.x, other.y);
      if (other === me || gap >= SPACE || gap === 0) continue;
      const push = (SPACE - gap) / SPACE;
      me.x += (me.x - other.x) / gap * push;
      me.y += (me.y - other.y) / gap * push;
    }
  }
}

function draw() {
  cls(1);
  line(goal.x - 4, goal.y, goal.x + 4, goal.y, 2);
  line(goal.x, goal.y - 4, goal.x, goal.y + 4, 2);
  for (const me of crowd) { circfill(me.x, me.y, 4, me.c); circ(me.x, me.y, 4, 1); }
  let closest = 999;
  for (const a of crowd) for (const b of crowd) if (a !== b) closest = min(closest, dist(a.x, a.y, b.x, b.y));
  print(apart ? "EACH KEEPS " + SPACE + " PIXELS OF ROOM" : "NO ROOM KEPT: A PILE", 4, 4, apart ? 7 : 4);
  print("B: SWITCH     CLOSEST PAIR: " + flr(closest) + " PIXELS APART", 4, 12, 2);
}
```

With separation the crowd forms a loose ring round its target and jostles like a real crowd. It also looks far more threatening
than a pile, because the player can count them.

Separation is the first of three rules that, together, make flocks of birds and shoals of fish: keep apart, head the same way
as your neighbours, and stay near the middle of the group. The other two are added the same way, as two more small pushes.

When the crowd gets large, the "everyone looks at everyone" loop gets slow. That is the moment for a
[spatial grid](design-collisions.md#many-things-at-once).

## What to read next

- [Enemies and other minds](design-brains.md), if you skipped it: states, tells and steering.
- [Worlds](design-worlds.md): building the mazes these creatures live in, by hand and by dice.
- [Tutorial: Hollowlight](tutorial-hollowlight.md): a whole roguelike full of creatures, taken apart.
