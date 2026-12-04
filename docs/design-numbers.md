# Game design: maths for blending, chance and grids

[Maths for moving and aiming](design-math.md) was about space: where things are and which way they point. This page is about
three other things a game does with numbers all day long.

- **Blending.** Getting from one value to another smoothly: a camera gliding, a menu sliding in, a colour fading.
- **Chance.** Dice, treasure, and "random" worlds that come out the same every time.
- **Grids.** Turning pixels into squares and back again.

As before, every box with a **Run on the console** button is a whole game. Change the numbers at the top and watch.

## Lerp: part of the way from here to there

`lerp(a, b, k)` is short for "linear interpolation". It blends two numbers. `k` says how far along you are: 0 gives `a`, 1 gives
`b`, 0.5 gives the middle.

```js
lerp(a, b, k)  // is the same as:  a + (b - a) * k
```

Read it as "start at `a`, and go `k` of the way to `b`". It works on anything that is a number: a position, a size, the red part
of a colour, the volume of the music.

```demo title="Lerp"
// LEFT and RIGHT change k. Everything on screen is one lerp or another.
const START = { x: 30, y: 110, size: 3 };
const END = { x: 210, y: 50, size: 16 };

let k = 0.25;

function update() {
  if (btn("left")) k -= 0.01;
  if (btn("right")) k += 0.01;
  k = clamp(k, 0, 1);
}

function draw() {
  cls(1);
  line(START.x, START.y, END.x, END.y, 15);
  circ(START.x, START.y, START.size, 9);
  circ(END.x, END.y, END.size, 12);
  const x = lerp(START.x, END.x, k);          // three lerps with the same k
  const y = lerp(START.y, END.y, k);
  const size = lerp(START.size, END.size, k);
  circfill(x, y, size, 6);
  rect(30, 140, 181, 7, 2);                   // a slider to show k
  rectfill(31, 141, 179 * k, 5, 6);
  print("LEFT / RIGHT: CHANGE K", 4, 4, 2);
  print("K = " + flr(k * 100) / 100, 4, 12, 6);
  print("X = LERP(" + START.x + ", " + END.x + ", K) = " + flr(x), 4, 20, 3);
  print("K=0", 22, 130, 9);
  print("K=1", 206, 130, 12);
}
```

Firefly Jar blends a whole palette from dusk to night with three lerps per colour, one each for red, green and blue:
[see it in main.js](open:firefly/main.js?find=c.night).

### Smoothing: chase the target by a fraction

Here is the trick that makes cameras glide and menus feel soft. Every frame, move **part of the remaining way** to where you want
to be:

```js
x = lerp(x, target, 0.1);     // every frame: close a tenth of the gap
```

When the gap is big, a tenth of it is a big step. As you get near, a tenth of the gap is tiny. So the thing starts fast and
settles gently, with no extra code.

```demo title="Smooth following"
// Three dots follow the mouse. The only difference is the fraction.
// No mouse? They follow a target that jumps about.
const SLOW = 0.03, MEDIUM = 0.1, QUICK = 0.4;

const dots = [
  { x: 120, y: 80, k: SLOW, c: 9 },
  { x: 120, y: 80, k: MEDIUM, c: 7 },
  { x: 120, y: 80, k: QUICK, c: 6 },
];
let goal = { x: 120, y: 80 };

function update() {
  const m = mouse();
  if (m.inside) goal = m;
  else if (frame() % 70 === 0) goal = { x: 20 + rnd(200), y: 30 + rnd(110) };
  for (const d of dots) {
    d.x = lerp(d.x, goal.x, d.k);       // go a fraction of the way, every frame
    d.y = lerp(d.y, goal.y, d.k);
  }
}

function draw() {
  cls(1);
  line(goal.x - 4, goal.y, goal.x + 4, goal.y, 2);
  line(goal.x, goal.y - 4, goal.x, goal.y + 4, 2);
  for (const d of dots) {
    line(d.x, d.y, goal.x, goal.y, 15);
    circfill(d.x, d.y, 5, d.c);
  }
  print("FRACTION " + SLOW, 4, 4, 9);
  print("FRACTION " + MEDIUM, 84, 4, 7);
  print("FRACTION " + QUICK, 160, 4, 6);
  print("EACH FRAME: X = LERP(X, TARGET, FRACTION)", 4, 150, 3);
}
```

The jar in Firefly Jar glides after the mouse like the yellow dot: [see it in main.js](open:firefly/main.js?find=glides). Skyline
Courier's camera uses two of these at once, a quick one and a lazy one: [see it in camera.js](open:skyline/camera.js?find=cam.lead).

## Easing: the shape of a movement

Smoothing chases a target that may keep moving. Sometimes you know the whole trip in advance: this menu slides from here to
there in half a second. Then you have a `k` that climbs steadily from 0 to 1, and the question is how to make that steady climb
feel good.

An **easing curve** is a function that bends `k`. It still starts at 0 and ends at 1, but it hurries in some places and dawdles in
others. Then you lerp with the bent value.

```js
const k = timer / LENGTH;                      // 0 to 1, steady
x = lerp(fromX, toX, ease(k, "out"));          // 0 to 1, bent
```

The console knows seven curves. This demo draws each one as a graph, with time running left to right and progress going up.

```demo title="Easing curves"
// A and B step through the curves. The ball rides the one on show.
const LENGTH = 90;        // frames for one trip
const KINDS = ["linear", "in", "out", "inout", "back", "bounce", "elastic"];

let which = 2, timer = 0;

function update() {
  if (btnp("a")) { which = (which + 1) % KINDS.length; timer = 0; }
  if (btnp("b")) { which = (which + KINDS.length - 1) % KINDS.length; timer = 0; }
  timer++;
  if (timer > LENGTH + 40) timer = 0;        // rest a moment, then go again
}

function draw() {
  cls(1);
  const kind = KINDS[which];
  const k = clamp(timer / LENGTH, 0, 1);
  // the graph: 100 pixels of time across, 60 pixels of progress up
  const gx = 20, gy = 120;
  line(gx, gy, gx + 100, gy, 15);
  line(gx, gy, gx, gy - 60, 15);
  line(gx, gy - 60, gx + 100, gy - 60, 15);
  for (let i = 0; i <= 100; i++) pset(gx + i, gy - ease(i / 100, kind) * 60, 2);
  circfill(gx + k * 100, gy - ease(k, kind) * 60, 2, 6);
  // the same value moving a ball
  line(180, 40, 190, 40, 15);                      // where the ball is going
  line(180, 130, 190, 130, 15);                    // where it starts
  circfill(200, lerp(130, 40, ease(k, kind)), 6, 6);
  print('EASE(K, "' + kind + '")', 4, 4, 6);
  print("A: NEXT   B: BACK", 150, 4, 3);
  print("TIME", 58, 126, 3);
  print("1", 12, 57, 3);
  print("0", 12, 117, 3);
  print("K " + flr(k * 100) / 100 + "  EASED " + flr(ease(k, kind) * 100) / 100, 4, 140, 2);
}
```

A rough guide to choosing:

| Curve | Feels like | Good for |
|---|---|---|
| `"linear"` | a machine | progress bars, conveyor belts |
| `"out"` | arriving: fast, then settling | things coming on screen. The safest choice |
| `"in"` | leaving: slow, then away | things going off screen, falling |
| `"inout"` | a polite slide | moving a camera between two places |
| `"back"` | a little overshoot, then back | menus and buttons popping up |
| `"bounce"` | a dropped ball | a title landing |
| `"elastic"` | a spring | something wobbling after a hit |

You rarely call `ease()` yourself. `tween(obj, { y: 40 }, 30, "back")` does the timer and the lerp for you. Orbit Garden's title
drops in with a bounce in one line: [see it in scenes/title.js](open:orbit/scenes/title.js?find=bounce).
[Game feel](design-feel.md) has much more on this.

## Remapping: from one range to another

You have a number in one range and you want it in another. Health from 0 to 30 should become a bar from 0 to 100 pixels wide.
Height from 0 to 160 should become a volume from 1 to 0.

Do it in two steps. First find how far along the first range you are, as a fraction from 0 to 1. Then lerp across the second
range with that fraction.

```js
function remap(v, fromLo, fromHi, toLo, toHi) {
  const k = (v - fromLo) / (fromHi - fromLo);     // how far along, 0 to 1
  return lerp(toLo, toHi, k);
}
```

```demo title="From one range to another"
// The mouse's x (0 to 239) becomes a size (4 to 40).
// The mouse's y (0 to 159) becomes a number of points (3 to 12).
const SIZE_LO = 4, SIZE_HI = 40;
const POINTS_LO = 3, POINTS_HI = 12;

let px = 120, py = 80;

function remap(v, fromLo, fromHi, toLo, toHi) {
  const k = (v - fromLo) / (fromHi - fromLo);
  return lerp(toLo, toHi, k);
}

function update() {
  const m = mouse();
  if (m.inside) { px = m.x; py = m.y; }
  px = clamp(px + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 0, W - 1);
  py = clamp(py + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 0, H - 1);
}

function draw() {
  cls(1);
  const size = remap(px, 0, W - 1, SIZE_LO, SIZE_HI);
  const points = round(remap(py, 0, H - 1, POINTS_LO, POINTS_HI));
  for (let i = 0; i < points; i++) {                 // a star with that many points
    const a = i / points * PI * 2 + t();
    line(120, 86, 120 + cos(a) * size, 86 + sin(a) * size, 6);
    circfill(120 + cos(a) * size, 86 + sin(a) * size, 2, 5);
  }
  print("MOUSE X " + px + "  BECOMES SIZE " + flr(size), 4, 4, 2);
  print("MOUSE Y " + py + "  BECOMES " + points + " POINTS", 4, 12, 2);
  pset(px, py, 2);
}
```

If the input might go outside its range, wrap the fraction in `clamp(k, 0, 1)` so the output stays inside too.

## Random numbers

`rnd(n)` gives a number from 0 up to, but not including, `n`, with decimals. `rndi(n)` gives a whole number from 0 to `n - 1`.
`pick(list)` gives a random item of a list. So a die is `rndi(6) + 1`.

Every result of one die is equally likely. But add two dice and something changes: 7 comes up far more often than 2 or 12,
because there are six ways to make 7 and only one way to make 2. Adding random numbers together bunches the results in the
middle.

```demo title="One die, two dice"
// The console rolls dice as fast as it can. B clears the counts.
const ROLLS_PER_FRAME = 4;

const one = new Array(7).fill(0);        // one[3] counts how often a 3 came up
const two = new Array(13).fill(0);
let total = 0;

function update() {
  if (btnp("b")) { one.fill(0); two.fill(0); total = 0; }
  for (let i = 0; i < ROLLS_PER_FRAME; i++) {
    one[rndi(6) + 1]++;
    two[rndi(6) + 1 + rndi(6) + 1]++;
    total++;
  }
}

function bars(counts, from, to, x, c) {
  const tallest = max(1, ...counts);
  for (let n = from; n <= to; n++) {
    const h = counts[n] / tallest * 70;
    rectfill(x + (n - from) * 10, 130 - h, 8, h, c);
    print("" + n, x + (n - from) * 10 + (n > 9 ? 0 : 2), 134, 3);
  }
}

function draw() {
  cls(1);
  bars(one, 1, 6, 12, 9);
  bars(two, 2, 12, 110, 6);
  print("ONE DIE: FLAT", 12, 40, 9);
  print("TWO DICE ADDED: A HILL", 110, 40, 6);
  print("ROLLS " + total + "     B: CLEAR", 4, 4, 2);
}
```

This matters for design. If a sword does `rndi(12) + 1` damage, a 1 is as likely as a 12 and fights feel wild. If it does two
six-sided dice, most hits are near 7 and fights feel steady, with the odd lucky or unlucky blow. Same range, very different game.

### Weighted choices

A treasure chest should give a coin most of the time and a crown almost never. Give each prize a **weight**: how many tickets it
has in the raffle. Draw a ticket at random and walk along the list until you find whose ticket it is.

```demo title="A loot table"
// Hold A to open chests. Change the weights and watch the bars follow.
const LOOT = [
  { name: "COIN", weight: 60, c: 6 },
  { name: "HEART", weight: 25, c: 4 },
  { name: "GEM", weight: 12, c: 9 },
  { name: "CROWN", weight: 3, c: 12 },
];

const counts = LOOT.map(() => 0);
let opened = 0, last = null;

function choose(table) {
  let all = 0;
  for (const item of table) all += item.weight;      // how many tickets there are
  let ticket = rnd(all);                             // draw one
  for (const item of table) {
    if (ticket < item.weight) return item;           // it is in this item's share
    ticket -= item.weight;                           // no: step past this share
  }
  return table[table.length - 1];
}

function update() {
  if (btn("a") || frame() % 20 === 0) {
    last = choose(LOOT);
    counts[LOOT.indexOf(last)]++;
    opened++;
  }
}

function draw() {
  cls(1);
  print("HOLD A: OPEN CHESTS.   OPENED " + opened, 4, 4, 2);
  if (last) print("YOU GOT A " + last.name, 4, 14, last.c);
  LOOT.forEach((item, i) => {
    const y = 40 + i * 26;
    print(item.name + "  WEIGHT " + item.weight, 8, y, item.c);
    rectfill(8, y + 8, opened ? counts[i] / opened * 200 : 0, 8, item.c);
    print(opened ? flr(counts[i] / opened * 100) + "%" : "", 214, y + 9, 2);
  });
}
```

The weights do not have to add up to 100. Only their sizes compared with each other matter. That makes the table easy to edit:
to make gems twice as common, double one number.

### Seeds: random, but the same every time

`rnd()` gives different numbers on every run. Sometimes you want the opposite: a "random" level that is the *same* random level
each time, so a friend can play the dungeon you played, or you can find the bug that only happens in one layout.

For that you write your own little generator. It keeps one number, the **seed**, and each time you ask, it scrambles the seed
into a new one and hands you a fraction made from it. The same starting seed gives the same list of numbers, for ever.

```demo title="Seeds"
// The sky is drawn from a seed. A: the next seed. B: the one before.
// The stars are "random", yet seed 7 is always the same sky.
const STARS = 70;

let seedNumber = 7;
let state = 0;

// A tiny generator. The odd numbers are a well-known recipe for stirring
// a number thoroughly; you do not need to understand them to use it.
function seed(n) { state = n; }
function random() {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;                     // a fraction from 0 up to 1
}

function update() {
  if (btnp("a")) seedNumber++;
  if (btnp("b")) seedNumber = max(1, seedNumber - 1);
}

function draw() {
  cls(1);
  seed(seedNumber);                              // start from the same place EVERY frame...
  for (let i = 0; i < STARS; i++) {
    const x = random() * W, y = 24 + random() * (H - 24);   // ...so the same stars come out
    const bright = random();
    pset(x, y, bright > 0.8 ? 2 : bright > 0.4 ? 3 : 15);
    if (bright > 0.93) circ(x, y, 2, 6);
  }
  circfill(30 + random() * 180, 40 + random() * 60, 6 + random() * 8, 14);   // and a moon
  print("SEED " + seedNumber, 4, 4, 6);
  print("A: NEXT   B: BACK", 4, 12, 2);
}
```

Look at what `draw()` does: it restarts the generator every single frame and "rolls" 200 or so numbers, and the picture does not
flicker at all. That is the whole point of a seed.

One warning. With a seed, the *order* in which you ask for numbers matters. If one part of the game asks for an extra number, every
number after it shifts. Hollowlight gives each floor and each room its own generator for exactly that reason, and its generator
stirs harder than the one above: [see it in rng.js](open:hollowlight/rng.js?find=makeRng).

## Grids

Tile maps, inventories, chess boards and puzzle games are all grids. Two small sums get you in and out of one.

**From a pixel to a cell.** Divide by the cell size and round down:

```js
const col = flr(x / CELL), row = flr(y / CELL);
```

**From a cell to a pixel.** Multiply: `col * CELL` is the cell's left edge.

A grid is often stored as one long list rather than a list of lists, because that is simple and fast. Then you need a third sum,
which turns a column and row into a place in the list, and back again:

```js
const i = row * COLS + col;          // cell to place in the list

const col = i % COLS;                // place in the list back to cell
const row = flr(i / COLS);
```

Read the first one as "skip `row` whole rows, then go `col` along".

```demo title="A grid in one list"
// Point at a square with the mouse; click (or hold A) to paint it.
// The numbers at the top are the three sums.
const CELL = 16;
const COLS = 13, ROWS = 7;
const LEFT = 16, TOP = 36;        // where the grid's top-left corner is on screen

const cells = new Array(COLS * ROWS).fill(0);     // one long list: 91 numbers
let col = 0, row = 0;

function update() {
  const m = mouse();
  if (m.inside) {
    col = flr((m.x - LEFT) / CELL);               // pixel to cell
    row = flr((m.y - TOP) / CELL);
  }
  if (btnp("left")) col--;
  if (btnp("right")) col++;
  if (btnp("up")) row--;
  if (btnp("down")) row++;
  col = clamp(col, 0, COLS - 1);
  row = clamp(row, 0, ROWS - 1);
  if (mbtnp() || btnp("a")) cells[row * COLS + col] = 1 - cells[row * COLS + col];   // flip 0 and 1
}

function draw() {
  cls(1);
  for (let i = 0; i < cells.length; i++) {
    const c = i % COLS, r = flr(i / COLS);        // place in the list back to cell
    const x = LEFT + c * CELL, y = TOP + r * CELL;  // cell to pixel
    rectfill(x, y, CELL - 1, CELL - 1, cells[i] ? 6 : 15);
  }
  rect(LEFT + col * CELL - 1, TOP + row * CELL - 1, CELL + 1, CELL + 1, 2);
  const i = row * COLS + col;
  print("COLUMN " + col + "   ROW " + row, 4, 4, 2);
  print("PLACE IN THE LIST = " + row + " * " + COLS + " + " + col + " = " + i, 4, 12, 6);
  print("BACK AGAIN: " + i + " % " + COLS + " = " + (i % COLS) + ",  FLR(" + i + " / " + COLS + ") = " + flr(i / COLS), 4, 20, 3);
}
```

The console's own maps work the same way. Tiles are 8 pixels, so the cell under a pixel is `flr(x / 8)`, and `mget(col, row)`
tells you which tile is there. [Collisions](design-collisions.md) builds a whole platformer on these three sums.

## Whole pixels, fractional positions

The screen has whole pixels only. There is no pixel 10.3. But *positions* should be allowed to be fractions, and here is why.

Say a snail moves at 0.3 pixels a frame. If you keep its position as a fraction, it goes 10.0, 10.3, 10.6, 10.9, 11.2, and on
screen it steps forward one pixel every three or four frames. A slow, steady crawl.

If you round the position each frame *and store the rounded number*, it goes 10, then 10.3 rounds back to 10, then 10 again. It
never moves at all.

So the rule is: **keep the true position with its fraction, and round only at the last moment, when drawing**.

```demo title="Keep the fraction"
// Two snails with the same speed. The top one keeps its fraction.
// The bottom one throws it away every frame. Try SPEED = 0.6.
const SPEED = 0.3;         // pixels per frame

let good = 20, bad = 20;

function update() {
  good = good + SPEED;               // the true position, fraction and all
  bad = flr(bad + SPEED);            // rounded AND stored: the fraction is lost
  if (good > W - 20) { good = 20; bad = 20; }
}

function snail(x, y, c) {
  circfill(x, y, 6, c);
  rectfill(x, y + 3, 12, 4, 14);
  pset(x + 11, y + 2, 2);
}

function draw() {
  cls(8);
  snail(flr(good), 60, 5);           // round only here, when drawing
  snail(bad, 110, 12);
  print("KEEPS THE FRACTION:  X = " + flr(good * 10) / 10, 4, 36, 2);
  print("ROUNDS EVERY FRAME:  X = " + bad, 4, 86, 2);
  print("BOTH MOVE AT " + SPEED + " PIXELS A FRAME", 4, 4, 6);
}
```

With `SPEED = 0.6` the second snail does move, but at 0 pixels a frame or 1, never the speed you asked for. The drawing functions
round down for you, so in practice you just pass the fractional position to `spr()` or `circfill()` and never store a rounded one.

There is one place where rounding on purpose looks better: a camera. If the camera sits at a fraction, a whole scrolling world
can shimmer by a pixel. [The camera](design-camera.md#locked-or-smooth) comes back to that.

## What to read next

- [Physics](design-physics.md): speed, gravity, friction, bounces and springs.
- [Collisions](design-collisions.md): distance and grids become "did these two touch?".
- [Game feel](design-feel.md) is where lerp and easing earn their keep.
- [Worlds](design-worlds.md) builds whole levels out of seeds and grids.
