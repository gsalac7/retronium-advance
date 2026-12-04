# Game design: did they touch?

A game is mostly things touching other things. The hero picks up a coin. A shot hits an enemy. A foot lands on a switch. The
computer has no eyes, so "touching" has to be turned into sums on numbers.

The good news is that almost every game gets by with two very simple shapes, **boxes** and **circles**, and a handful of tests
between them. Each test is a few lines. This page goes through them one by one, then looks at where to put the shapes, and what
to do when there are hundreds of them.

[Walls and floors](design-walls.md) is the second half: what to do *after* a touch, so that things stop at walls instead of
walking through them.

## A point in a shape

Start with the easiest question. Is this one point (the mouse pointer, say, or the tip of a sword) inside a shape?

**A box** has a left edge `x`, a top edge `y`, a width `w` and a height `h`. A point is inside when it is to the right of the left
edge, to the left of the right edge, below the top and above the bottom. Four comparisons:

```js
const inBox = px >= box.x && px < box.x + box.w && py >= box.y && py < box.y + box.h;
```

**A circle** has a middle and a radius `r`. A point is inside when it is nearer to the middle than the radius. One distance:

```js
const inCircle = dist(px, py, circle.x, circle.y) < circle.r;
```

```demo title="A point in a box, a point in a circle"
// Move the mouse (or the arrow keys) over the two shapes.
const box = { x: 30, y: 50, w: 70, h: 50 };
const ring = { x: 170, y: 76, r: 32 };

let px = 120, py = 30;

function update() {
  const m = mouse();
  if (m.inside) { px = m.x; py = m.y; }
  px = clamp(px + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 0, W - 1);
  py = clamp(py + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 0, H - 1);
}

function draw() {
  cls(1);
  const inBox = px >= box.x && px < box.x + box.w && py >= box.y && py < box.y + box.h;
  const inRing = dist(px, py, ring.x, ring.y) < ring.r;
  rectfill(box.x, box.y, box.w, box.h, inBox ? 6 : 15);
  circfill(ring.x, ring.y, ring.r, inRing ? 6 : 15);
  line(ring.x, ring.y, px, py, inRing ? 1 : 3);              // the distance being measured
  line(px - 4, py, px + 4, py, 2);
  line(px, py - 4, px, py + 4, 2);
  print("IN THE BOX: " + (inBox ? "YES" : "NO"), 30, 108, inBox ? 6 : 3);
  print("IN THE CIRCLE: " + (inRing ? "YES" : "NO"), 138, 116, inRing ? 6 : 3);
  print("DISTANCE " + flr(dist(px, py, ring.x, ring.y)) + "  RADIUS " + ring.r, 138, 124, 3);
  print("POINT " + px + ", " + py, 4, 4, 2);
}
```

This is how a menu knows which button the mouse is over, and how a shot that is small enough to count as a single point hits
things. Hollowlight's sparks ask one question of the map, `solid(x, y)`, at one point:
[see it in shots.js](open:hollowlight/shots.js?find=WALLS).

## Box against box

Most things in most games are boxes. The test for two boxes has a long name, **AABB**, for "axis-aligned bounding box". That
only means the boxes are not rotated: their sides run straight across and straight down.

It is easier to think about when two boxes do **not** touch. That happens when one is entirely to the left of the other, or
entirely to the right, or entirely above, or entirely below. If none of those four is true, they overlap.

Turned round into "they do touch":

```js
const touching =
  a.x < b.x + b.w &&      // a's left edge is left of b's right edge
  b.x < a.x + a.w &&      // b's left edge is left of a's right edge
  a.y < b.y + b.h &&      // a's top is above b's bottom
  b.y < a.y + a.h;        // b's top is above a's bottom
```

All four must be true. The demo shows each one as a lamp, so you can watch them switch on as the boxes approach.

```demo title="Box against box"
// Move the yellow box with the mouse or the arrow keys.
// The boxes touch only when all four lamps are lit.
const a = { x: 30, y: 40, w: 40, h: 30 };
const b = { x: 110, y: 70, w: 56, h: 40 };

function update() {
  const m = mouse();
  if (m.inside) { a.x = m.x - a.w / 2; a.y = m.y - a.h / 2; }
  a.x += (btn("right") ? 2 : 0) - (btn("left") ? 2 : 0);
  a.y += (btn("down") ? 2 : 0) - (btn("up") ? 2 : 0);
}

function draw() {
  cls(1);
  const tests = [
    ["A.X < B.X + B.W", a.x < b.x + b.w],
    ["B.X < A.X + A.W", b.x < a.x + a.w],
    ["A.Y < B.Y + B.H", a.y < b.y + b.h],
    ["B.Y < A.Y + A.H", b.y < a.y + a.h],
  ];
  const touching = tests.every((test) => test[1]);      // true if all four are true
  rectfill(b.x, b.y, b.w, b.h, touching ? 4 : 9);
  rect(a.x, a.y, a.w, a.h, 6);
  print("A", a.x + 3, a.y + 3, 6);
  print("B", b.x + 3, b.y + 3, 2);
  tests.forEach((test, i) => {
    circfill(8, 126 + i * 8, 2, test[1] ? 7 : 15);
    print(test[0], 14, 124 + i * 8, test[1] ? 7 : 3);
  });
  print(touching ? "TOUCHING" : "NOT TOUCHING", 4, 4, touching ? 4 : 2);
  print("OVERLAP(A, B) SAYS " + overlap(a, b), 100, 4, 3);
}
```

The console has this test built in as `overlap(a, b)`. Each thing is an object with `x` and `y`, and `w` and `h` if it is not
8 by 8. Skyline Courier collects parcels with it in one line: [see it in things.js](open:skyline/things.js?find=p.got%20||).

## Circle against circle

Two circles touch when their middles are closer together than their two radii added up.

```js
const touching = dist(a.x, a.y, b.x, b.y) < a.r + b.r;
```

Circles suit round things, of course, but also anything that turns, because a circle is the same from every side. They are the
usual choice for top-down games: shots, coins, slimes, space ships.

```demo title="Circle against circle"
// Move the yellow circle with the mouse or the arrow keys.
// UP and DOWN change its size when the mouse is off the screen.
const a = { x: 60, y: 60, r: 14 };
const b = { x: 140, y: 88, r: 26 };

function update() {
  const m = mouse();
  if (m.inside) { a.x = m.x; a.y = m.y; }
  else {
    a.x += (btn("right") ? 2 : 0) - (btn("left") ? 2 : 0);
    a.r = clamp(a.r + (btn("up") ? 0.3 : 0) - (btn("down") ? 0.3 : 0), 3, 40);
  }
}

function draw() {
  cls(1);
  const far = dist(a.x, a.y, b.x, b.y);
  const touching = far < a.r + b.r;
  circfill(b.x, b.y, b.r, touching ? 4 : 9);
  circ(a.x, a.y, a.r, 6);
  line(a.x, a.y, b.x, b.y, 2);                       // middle to middle
  print("DISTANCE BETWEEN THE MIDDLES: " + flr(far), 4, 4, 2);
  print("THE TWO RADII ADDED: " + flr(a.r) + " + " + b.r + " = " + flr(a.r + b.r), 4, 12, 3);
  print(touching ? "TOUCHING" : "NOT TOUCHING", 4, 24, touching ? 4 : 7);
}
```

Orbit Garden is all circles. A water drop hits a bunny when the distance is less than the two sizes together:
[see it in things.js](open:orbit/things.js?find=reach%20+%20d.r).

> **A small speed-up you may meet.** `dist()` uses a square root, which is one of the slower sums. Comparing the *squares* gives
> the same answer without it: `dx * dx + dy * dy < (a.r + b.r) * (a.r + b.r)`. You will not need it until you have many hundreds
> of checks a frame, but it is good to recognise.

## Circle against box

A round hero and a square crate. This one looks awkward, and has a lovely trick.

Find **the point of the box that is nearest to the circle's middle**. Then it is just "a point in a circle" again.

And the nearest point is easy to find: take the circle's middle and `clamp` it into the box, across and down separately.

```js
const nearX = clamp(c.x, box.x, box.x + box.w);
const nearY = clamp(c.y, box.y, box.y + box.h);
const touching = dist(c.x, c.y, nearX, nearY) < c.r;
```

```demo title="Circle against box"
// Move the circle with the mouse or the arrow keys.
// The pink dot is the point of the box nearest to the circle's middle.
const box = { x: 90, y: 60, w: 70, h: 44 };
const c = { x: 40, y: 40, r: 16 };

function update() {
  const m = mouse();
  if (m.inside) { c.x = m.x; c.y = m.y; }
  c.x += (btn("right") ? 2 : 0) - (btn("left") ? 2 : 0);
  c.y += (btn("down") ? 2 : 0) - (btn("up") ? 2 : 0);
}

function draw() {
  cls(1);
  const nearX = clamp(c.x, box.x, box.x + box.w);     // squeeze the middle into the box,
  const nearY = clamp(c.y, box.y, box.y + box.h);     // across and down separately
  const far = dist(c.x, c.y, nearX, nearY);
  const touching = far < c.r;
  rectfill(box.x, box.y, box.w, box.h, touching ? 4 : 9);
  circ(c.x, c.y, c.r, 6);
  line(c.x, c.y, nearX, nearY, 2);
  circfill(nearX, nearY, 2, 12);
  print("NEAREST POINT OF THE BOX: " + flr(nearX) + ", " + flr(nearY), 4, 4, 12);
  print("ITS DISTANCE: " + flr(far) + "    RADIUS: " + c.r, 4, 12, 2);
  print(touching ? "TOUCHING" : "NOT TOUCHING", 4, 24, touching ? 4 : 7);
}
```

Slide the circle round a corner of the box and watch the pink dot. Along a side it follows you. At a corner it stops and waits.
That is why the circle correctly rounds the corner instead of catching on it.

## The box is not the picture

Here is a piece of design, not maths, and it matters more than any of the sums.

**The shape you test does not have to be the shape you draw.** It usually should not be.

A character's picture has hair, a scarf, a sword held out, a few empty pixels in the corners. If the whole picture counts, the
player gets hurt by things that only brushed the scarf, and feels robbed. So:

- Make the box that **gets hurt** smaller than the picture. The body, not the outline.
- Make the box that **picks things up** bigger than the picture. Nobody complains about collecting a coin they nearly touched.
- Make an enemy's dangerous box a little smaller too, and the box where *you* can hit *it* a little bigger.

Every one of those is a small lie in the player's favour, and players read all of them as "this game is fair".

```demo title="A smaller box feels fairer"
// Dodge the spikes with UP and DOWN. A switches between testing
// the whole picture and testing a smaller box inside it.
const SHRINK = 4;            // pixels taken off each side for the small box

const hero = { x: 50, y: 70, w: 18, h: 24 };
const spikes = [];
let small = true, hits = 0, flash = 0;

function box() {             // the box that counts
  const s = small ? SHRINK : 0;
  return { x: hero.x + s, y: hero.y + s, w: hero.w - s * 2, h: hero.h - s * 2 };
}

function update() {
  if (btnp("a")) { small = !small; hits = 0; }
  hero.y = clamp(hero.y + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 28, H - hero.h);
  if (frame() % 26 === 0) spikes.push({ x: W, y: 30 + rnd(110), w: 8, h: 8 });
  for (let i = spikes.length - 1; i >= 0; i--) {
    const s = spikes[i];
    s.x -= 2;
    if (overlap(box(), s)) { hits++; flash = 8; burst(s.x, s.y + 4, [4, 5], 8); spikes.splice(i, 1); }
    else if (s.x < -8) spikes.splice(i, 1);
  }
  if (flash > 0) flash--;
}

function draw() {
  cls(1);
  for (const s of spikes) rectfill(s.x, s.y, s.w, s.h, 4);
  rectfill(hero.x + 5, hero.y + 8, 8, 16, flash ? 2 : 9);        // the picture: a body,
  circfill(hero.x + 9, hero.y + 5, 5, flash ? 2 : 14);           // a head,
  line(hero.x, hero.y + 12, hero.x + 17, hero.y + 2, 3);         // and a long scarf
  const b = box();
  rect(b.x, b.y, b.w, b.h, small ? 7 : 4);
  print(small ? "TESTING A SMALLER BOX" : "TESTING THE WHOLE PICTURE", 4, 4, small ? 7 : 4);
  print("A: SWITCH     HITS " + hits, 4, 12, 2);
}
```

Skyline Courier's courier is drawn 16 by 24 and collides as 10 by 20: [see it in hero.js](open:skyline/hero.js?find=fairer). Hello,
Advance picks berries with a box of its own, placed round the gardener's feet:
[see it in main.js](open:hello/main.js?find=around%20the%20feet).

While you tune boxes you need to see them. `hitbox(x, y, w, h)` outlines a box only while **Show hitboxes** is ticked under the
game screen, so you can leave the calls in your code.

Fighting games give these boxes two names, and the words are useful anywhere. A **hurtbox** is where a character can be hit. A
**hitbox** is where an attack does its hitting, and it often exists for only a few frames, in front of the character, while the
sword is mid-swing.

## Which side did it touch?

A platformer needs to know more than "touching". Landing on a pigeon's head is a victory. Walking into its side costs a heart.
The boxes overlap either way.

The answer comes from looking at **how the hero was moving** and **where the hero is compared with the other thing**:

```js
const feet = hero.y + hero.h;
if (hero.vy > 0 && feet < enemy.y + 7) stomp();     // falling, and my feet are near its top
else hurt();
```

"Falling, and my feet are only a little way into the top of it" means the hero came from above. The `7` gives a few pixels of
tolerance, because by the time the boxes overlap the feet are already slightly inside.

```demo title="Stomp, or get hurt"
// LEFT / RIGHT move, A jumps. Land on the walker's head, or bump into its side.
const TOLERANCE = 7;         // how far into the top still counts as "from above"

const GRAVITY = 0.25, FLOOR = 136;
const hero = { x: 30, y: FLOOR - 14, w: 10, h: 14, vy: 0, ground: true };
const walker = { x: 150, y: FLOOR - 12, w: 16, h: 12, dir: -1, away: 0 };
let stomps = 0, hurts = 0, safe = 0;

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1.5 : 0) - (btn("left") ? 1.5 : 0)), 0, W - hero.w);
  if (hero.ground && btnp("a")) { hero.vy = -4.6; hero.ground = false; }
  hero.vy += GRAVITY;
  hero.y += hero.vy;
  if (hero.y >= FLOOR - hero.h) { hero.y = FLOOR - hero.h; hero.vy = 0; hero.ground = true; }

  if (walker.away > 0) { if (--walker.away === 0) walker.x = 200; }      // comes back after a moment
  else {
    walker.x += walker.dir * 0.5;
    if (walker.x < 80 || walker.x > 210) walker.dir = -walker.dir;
  }
  if (safe > 0) safe--;
  if (walker.away === 0 && safe === 0 && overlap(hero, walker)) {
    const feet = hero.y + hero.h;
    if (hero.vy > 0 && feet < walker.y + TOLERANCE) {       // came down onto its head
      stomps++; walker.away = 60; hero.vy = -3.5;
      burst(walker.x + 8, walker.y, [2, 3], 10);
    } else {                                                // anything else is a bump
      hurts++; safe = 60; hero.vy = -2.5; shake(3, 8);
    }
  }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  if (walker.away === 0) {
    rectfill(walker.x, walker.y, walker.w, walker.h, 4);
    line(walker.x, walker.y + TOLERANCE, walker.x + walker.w - 1, walker.y + TOLERANCE, 6);   // above this line: a stomp
  }
  if (safe === 0 || frame() % 4 < 2) rectfill(hero.x, hero.y, hero.w, hero.h, 9);
  print("STOMPS " + stomps + "     HURT " + hurts, 4, 4, 2);
  print("LAND ABOVE THE YELLOW LINE, WHILE FALLING", 4, 12, 6);
}
```

Notice `safe`, the counter that makes the hero blink and stops a second hit for a moment. Without it the boxes would still be
overlapping on the next frame, and the next, and one bump would take every heart at once. Any hit that leaves two things
overlapping needs a rest like this.

Skyline Courier's pigeons are the model for this demo: [see it in things.js](open:skyline/things.js?find=feet%20%3C).

## Triggers: places that notice you

Not everything you can touch is a thing. A doorway that leads to the next room, a patch of floor that starts a conversation, the
line that ends the level: these are invisible boxes that *do something* when the hero is inside them. Game makers call them
**triggers**.

The test is just `overlap()`. The interesting part is *when* to act, and there are three useful moments.

- **While inside**: every frame the hero is in the box. A pressure plate holds a door open.
- **On entering**: the one frame the hero steps in. A sign shows its message.
- **On leaving**: the one frame the hero steps out. The message goes away.

To find the moments of entering and leaving, remember whether the hero was inside on the frame before:

```js
const inside = overlap(hero, zone);
if (inside && !zone.was) enter();
if (!inside && zone.was) leave();
zone.was = inside;
```

It is the same idea as `btn` and `btnp`: "is it true now" against "did it just become true".

```demo title="Triggers"
// Walk about with the arrow keys. Three zones, three ways of noticing.
const WALK = 1.5;

const hero = { x: 20, y: 80, w: 10, h: 10 };
const plate = { x: 40, y: 110, w: 30, h: 20, was: false };      // while inside
const sign = { x: 110, y: 40, w: 40, h: 30, was: false };       // on entering and leaving
const chest = { x: 190, y: 100, w: 24, h: 24, was: false };     // once only
let visits = 0, reading = false, opened = false, gateOpen = false;

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * WALK, 0, W - hero.w);
  hero.y = clamp(hero.y + ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * WALK, 22, H - hero.h);

  gateOpen = overlap(hero, plate);                // WHILE inside: asked afresh every frame

  const inSign = overlap(hero, sign);
  if (inSign && !sign.was) { visits++; reading = true; }      // ENTERING
  if (!inSign && sign.was) reading = false;                   // LEAVING
  sign.was = inSign;

  if (!opened && overlap(hero, chest)) {          // ONCE: a flag makes sure it never happens again
    opened = true;
    burst(chest.x + 12, chest.y + 12, [6, 5, 2], 20, { speed: 2 });
  }
}

function draw() {
  cls(1);
  rect(plate.x, plate.y, plate.w, plate.h, gateOpen ? 7 : 3);
  print("PLATE", plate.x + 4, plate.y + 7, 3);
  rectfill(84, 100, 6, gateOpen ? 6 : 40, 13);                  // the gate
  rect(sign.x, sign.y, sign.w, sign.h, reading ? 6 : 3);
  print("SIGN", sign.x + 12, sign.y + 12, 3);
  rectfill(chest.x, chest.y, chest.w, chest.h, opened ? 15 : 5);
  if (reading) print("HELLO, TRAVELLER!", 96, 28, 6);
  rectfill(hero.x, hero.y, hero.w, hero.h, 9);
  print("GATE " + (gateOpen ? "OPEN" : "SHUT") + "   SIGN VISITS " + visits + "   CHEST " + (opened ? "OPENED" : "SHUT"), 4, 4, 2);
}
```

In a tile-based game, triggers are often tiles. You give a tile a flag in the Art tab (door, water, tall grass), and ask
`flagat(x, y, bit)` about the pixel under the hero's feet. Skyline Courier ends its level with a plain trigger box over the
mailbox: [see it in scenes/level.js](open:skyline/scenes/level.js?find=things.goal).

## Many things at once

Ten enemies and twenty shots is 200 pairs to test each frame. That is nothing. A computer does it without noticing.

But the number of pairs grows fast. To test everything against everything else, `n` things need about `n * n / 2` tests. A
hundred things is 5,000 tests. A thousand things is half a million, sixty times a second, and now the game stutters.

First, the cheap wins, which are usually enough:

- **Only test pairs that matter.** Shots against enemies, yes. Shots against shots, coins against coins: never.
- **Skip things that are switched off**, dead, or far off screen.

When that is not enough, use a **spatial grid**. The idea: two things on opposite sides of the screen cannot possibly touch, so
do not even ask. Lay a coarse grid over the world. Each frame, drop every thing into the square it is in. Then each thing only
needs testing against the things in its own square and the eight squares around it.

```demo title="A spatial grid"
// 160 dots, touching ones light up. A switches between testing every
// pair and using a grid. Watch the number of tests.
const COUNT = 160;
const RADIUS = 3;
const CELL = 16;             // the grid's square size. It must be at least 2 * RADIUS.

const dots = [];
let useGrid = true, tests = 0;

function init() {
  for (let i = 0; i < COUNT; i++) dots.push({ x: rnd(W), y: 24 + rnd(H - 24), vx: rnd(1) - 0.5, vy: rnd(1) - 0.5, hit: false });
}

function check(a, b) {
  tests++;
  if (dist(a.x, a.y, b.x, b.y) < RADIUS * 2) a.hit = b.hit = true;
}

function update() {
  if (btnp("a")) useGrid = !useGrid;
  for (const d of dots) {
    d.x += d.vx; d.y += d.vy; d.hit = false;
    if (d.x < 0 || d.x > W) d.vx = -d.vx;
    if (d.y < 24 || d.y > H) d.vy = -d.vy;
  }
  tests = 0;
  if (!useGrid) {            // every pair, once: i against every j after it
    for (let i = 0; i < COUNT; i++) for (let j = i + 1; j < COUNT; j++) check(dots[i], dots[j]);
    return;
  }
  const squares = new Map();                         // "column,row" -> the dots in that square
  dots.forEach((d, i) => {
    d.i = i;
    const key = flr(d.x / CELL) + "," + flr(d.y / CELL);
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(d);
  });
  for (const d of dots) {                            // each dot: its own square and the 8 around it
    const col = flr(d.x / CELL), row = flr(d.y / CELL);
    for (let r = row - 1; r <= row + 1; r++) for (let c = col - 1; c <= col + 1; c++) {
      for (const other of squares.get(c + "," + r) || []) if (other.i > d.i) check(d, other);
    }
  }
}

function draw() {
  cls(1);
  if (useGrid) for (let x = 0; x < W; x += CELL) line(x, 24, x, H, 15);
  if (useGrid) for (let y = 24; y < H; y += CELL) line(0, y, W, y, 15);
  for (const d of dots) circfill(d.x, d.y, RADIUS, d.hit ? 6 : 9);
  print(useGrid ? "USING A GRID" : "TESTING EVERY PAIR", 4, 4, useGrid ? 7 : 4);
  print(tests + " TESTS THIS FRAME     A: SWITCH", 4, 12, 2);
}
```

The same dots light up either way. Only the amount of work changes: about 12,700 tests without the grid, and well under a thousand with it.

`other.i > d.i` makes sure each pair is tested once and not twice (A against B, then B against A). And the square size matters.
Too small, and a big thing could touch something two squares away, which is never looked at. Too large, and every square is
crowded and you are back to testing everything. A square about the size of your biggest common thing is a good start.

Do not build this until you need it. A game with thirty things on screen does not, and the simple double loop is easier to read
and to debug. A tile map, by the way, is already a spatial grid for walls: to ask about a wall you look at one square, not at
every wall in the level. That is the subject of the next page.

## What to read next

- [Walls and floors](design-walls.md): stopping at things, tile maps, slopes, and very fast shots.
- [Game feel](design-feel.md): what to *do* at the moment of a hit, so that it lands.
- [Enemies and other minds](design-brains.md): "can it see me?" is a collision test too.
