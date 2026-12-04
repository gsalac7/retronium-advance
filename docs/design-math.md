# Game design: maths for moving and aiming

Games use less maths than people fear, and they use the same few ideas again and again. Where is this thing? How far is that
one? Which way is it? How do I get from here to there smoothly? This page takes those questions one at a time.

You do not need to remember any of it. Every idea here has a small game beside it that you can run and change. Play with the
numbers until the idea feels obvious, then move on. Come back when a game of your own needs it.

This page is about space: positions, arrows, distances and angles. The next one,
[Maths: blending, chance and grids](design-numbers.md), is about getting smoothly from one value to another, about luck, and
about grids. If the loop (`init`, `update`, `draw`) is new to you, read [The loop](design-loop.md) first.

## Where things are

The screen is a grid of 240 by 160 pixels. Every pixel has an address made of two numbers: **x**, how far across, and **y**, how
far down.

One thing surprises everybody. `(0, 0)` is the **top-left** corner, and **y grows downwards**. In school maths, up is plus. On a
screen, down is plus. It is that way because screens are painted from the top, line by line, like writing.

```demo title="Where is (x, y)?"
// Move the mouse over the screen. Or use the arrow keys.
const STEP = 2;            // how far an arrow key moves the cross

let px = 120, py = 80;

function update() {
  const m = mouse();
  if (m.inside) { px = m.x; py = m.y; }
  if (btn("left")) px -= STEP;
  if (btn("right")) px += STEP;
  if (btn("up")) py -= STEP;        // up is MINUS
  if (btn("down")) py += STEP;      // down is PLUS
  px = clamp(px, 0, W - 1);
  py = clamp(py, 0, H - 1);
}

function draw() {
  cls(1);
  for (let gx = 0; gx < W; gx += 40) line(gx, 0, gx, H, 15);     // a grid line every 40 pixels
  for (let gy = 0; gy < H; gy += 40) line(0, gy, W, gy, 15);
  line(px, 0, px, H, 9);
  line(0, py, W, py, 9);
  circfill(px, py, 2, 6);
  print("(0,0)", 2, 2, 3);
  print("(239,159)", 200, 152, 3);
  print("X " + px + "  Y " + py, clamp(px + 6, 0, 190), clamp(py - 10, 10, 150), 6);
}
```

`clamp(v, lo, hi)` keeps a number between two limits. You will use it constantly: to keep a hero on the screen, a health bar
between 0 and full, a camera inside the map.

## Vectors: two numbers that travel together

A position is two numbers, x and y. So is a speed: how far to move across each frame, and how far down. So is a push from the
wind. Any pair like this is called a **vector**. That is all the word means: an arrow with a length and a direction, stored as
"how far across, how far down".

The useful thing about arrows is that **they add**. To combine two movements, add their x parts and add their y parts.

```demo title="Arrows add"
// The arrow keys row the boat. The river pushes it too.
// Yellow is your rowing, blue is the river, white is what you get.
const ROW = 1.0;                       // rowing speed
const RIVER_X = 0.5, RIVER_Y = 0.25;   // the river's push: try (0, 0), or (-1, 0)
const DRAWN = 30;                      // how long to draw the arrows (pixels per unit of speed)

let x = 120, y = 80, rx = 0, ry = 0;

function arrow(dx, dy, c) {
  line(x, y, x + dx * DRAWN, y + dy * DRAWN, c);
  circfill(x + dx * DRAWN, y + dy * DRAWN, 2, c);
}

function update() {
  rx = ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * ROW;
  ry = ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * ROW;
  x += rx + RIVER_X;                   // adding two vectors:
  y += ry + RIVER_Y;                   // x with x, y with y
  if (x > W) x = 0; if (x < 0) x = W;  // leave one side, come back on the other
  if (y > H) y = 20; if (y < 20) y = H;
}

function draw() {
  cls(10);
  arrow(RIVER_X, RIVER_Y, 9);
  arrow(rx, ry, 6);
  arrow(rx + RIVER_X, ry + RIVER_Y, 2);
  circfill(x, y, 4, 13);
  print("ARROWS: ROW", 4, 4, 6);
  print("RIVER " + RIVER_X + ", " + RIVER_Y, 70, 4, 9);
  print("TOGETHER " + (rx + RIVER_X) + ", " + (ry + RIVER_Y), 140, 4, 2);
}
```

Row straight against the river and you can hold still. Row with it and you fly. Nothing in the code knows about "against" or
"with". It only adds.

### How long is an arrow?

The length of a vector comes from Pythagoras, the rule about right-angled triangles. Walk `dx` across, then `dy` down. The
straight line back to where you started has length

```js
const length = sqrt(dx * dx + dy * dy);
```

`sqrt` is the square root. This one line is the reason for the most famous small bug in games.

### Why diagonals are faster, and the fix

Say the hero moves 1 pixel a frame. Holding right gives the vector `(1, 0)`, length 1. Holding right *and* down gives `(1, 1)`.
Its length is `sqrt(1 + 1)`, which is about 1.41. The hero is 41% faster on the diagonal, just for holding two keys.

The fix is to **normalise** the vector: divide both parts by its length. The direction stays the same and the length becomes
exactly 1. Then multiply by the speed you wanted.

```demo title="Diagonals are faster (press A to fix)"
// Move with the arrow keys. The ring shows the speed you are ALLOWED.
// Hold two arrows at once and see the arrow poke out of the ring.
// A switches the fix on and off.
const SPEED = 1.5;
const DRAWN = 24;          // the ring and arrow are drawn this many times bigger

let x = 120, y = 86, vx = 0, vy = 0, fixed = false;

function update() {
  if (btnp("a")) fixed = !fixed;
  let dx = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  let dy = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);
  const length = sqrt(dx * dx + dy * dy);
  if (fixed && length > 0) {       // (never divide by a length of 0)
    dx /= length;
    dy /= length;
  }
  vx = dx * SPEED;
  vy = dy * SPEED;
  x = clamp(x + vx, 40, W - 40);
  y = clamp(y + vy, 50, H - 40);
}

function draw() {
  cls(1);
  circ(x, y, SPEED * DRAWN, 15);
  line(x, y, x + vx * DRAWN, y + vy * DRAWN, 6);
  circfill(x + vx * DRAWN, y + vy * DRAWN, 2, 6);
  rectfill(x - 4, y - 4, 8, 8, 9);
  const speed = sqrt(vx * vx + vy * vy);
  print("SPEED THIS FRAME: " + flr(speed * 100) / 100, 4, 4, speed > SPEED + 0.01 ? 4 : 7);
  print(fixed ? "NORMALISED: SAME SPEED EVERY WAY" : "NOT FIXED: DIAGONALS ARE 41% FASTER", 4, 12, 2);
  print("A: SWITCH THE FIX", 4, 20, 3);
}
```

When there are only eight possible directions, you can skip the square root. A diagonal always has length 1.41, and 1 divided by
1.41 is 0.7071. Hollowlight does exactly that: [see it in player.js](open:hollowlight/player.js?find=0.7071).

## Distance

How far apart are two things? Make the arrow from one to the other, and take its length.

```js
const dx = b.x - a.x, dy = b.y - a.y;
const far = sqrt(dx * dx + dy * dy);
```

The console has this built in as `dist(x0, y0, x1, y1)`.

```demo title="How far away?"
// Move the mouse (or the arrow keys). The lamp lights when you are close.
const RANGE = 45;          // how near counts as "close"

const lamp = { x: 120, y: 84 };
let px = 60, py = 40;

function update() {
  const m = mouse();
  if (m.inside) { px = m.x; py = m.y; }
  px = clamp(px + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 0, W - 1);
  py = clamp(py + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 0, H - 1);
}

function draw() {
  cls(1);
  const dx = px - lamp.x, dy = py - lamp.y;
  const far = dist(lamp.x, lamp.y, px, py);
  const near = far < RANGE;
  circ(lamp.x, lamp.y, RANGE, near ? 6 : 15);
  line(lamp.x, lamp.y, px, lamp.y, 9);         // across: dx
  line(px, lamp.y, px, py, 12);                // down: dy
  line(lamp.x, lamp.y, px, py, 2);             // the straight line: the distance
  circfill(lamp.x, lamp.y, 5, near ? 6 : 3);
  circfill(px, py, 2, 2);
  print("ACROSS (DX) " + dx, 4, 4, 9);
  print("DOWN (DY) " + dy, 84, 4, 12);
  print("DISTANCE " + flr(far), 160, 4, 2);
  print(near ? "CLOSE ENOUGH" : "TOO FAR", 4, 150, near ? 6 : 3);
}
```

"Is it within reach?" is the most common question a game asks. An enemy notices you when you are near. A coin flies to you. A
bomb hurts everything inside its ring. All of them are `dist(...) < something`.

Firefly Jar uses it to find the firefly nearest the jar: [see it in fireflies.js](open:firefly/fireflies.js?find=nearest).

## Angles, sin and cos

A direction can be stored as a vector, or as a single number: an **angle**. Angles are the natural choice for things that *turn*:
a ship, a turret, the hand of a clock.

Two functions turn an angle into a vector. For an angle `a`:

- `cos(a)` is how far **across** you go,
- `sin(a)` is how far **down** you go,

when you take one step in that direction. Both glide between -1 and 1 as the angle turns.

So a point on a circle around `(cx, cy)` with radius `r` is:

```js
const x = cx + cos(a) * r;
const y = cy + sin(a) * r;
```

Two notes about the units, because they trip everyone once.

**Angles are in radians, not degrees.** A full turn is `2 * PI` radians, about 6.28. Half a turn is `PI`. A quarter turn is
`PI / 2`. To convert, `radians = degrees * PI / 180`.

**Angle 0 points right, and angles grow clockwise.** In a maths book they grow anticlockwise, but our y axis points down, which
flips it. So `PI / 2` points down the screen, and `-PI / 2` points up.

```demo title="Sin and cos around a circle"
// The arm turns by itself. Hold LEFT or RIGHT to turn it by hand.
// Blue is cos (across). Pink is sin (down).
const RADIUS = 44;
const SPIN = 0.02;        // radians per frame

const cx = 68, cy = 90;
let a = 0;

function update() {
  if (btn("left")) a -= 0.04;
  else if (btn("right")) a += 0.04;
  else a += SPIN;
  if (a > PI) a -= PI * 2;          // keep it between -PI and PI
  if (a < -PI) a += PI * 2;
}

function draw() {
  cls(1);
  const x = cx + cos(a) * RADIUS, y = cy + sin(a) * RADIUS;
  circ(cx, cy, RADIUS, 15);
  line(cx - RADIUS - 6, cy, cx + RADIUS + 6, cy, 15);
  line(cx, cy - RADIUS - 6, cx, cy + RADIUS + 6, 15);
  line(cx, cy, x, cy, 9);           // cos: across
  line(x, cy, x, y, 12);            // sin: down
  line(cx, cy, x, y, 2);
  circfill(x, y, 3, 6);
  print("ANGLE " + flr(a * 100) / 100 + " RADIANS", 128, 40, 2);
  print("    = " + flr(a * 180 / PI) + " DEGREES", 128, 50, 3);
  print("COS " + flr(cos(a) * 100) / 100, 128, 70, 9);
  print("SIN " + flr(sin(a) * 100) / 100, 128, 80, 12);
  print("X = CX + COS(A) * R", 128, 104, 9);
  print("Y = CY + SIN(A) * R", 128, 114, 12);
  print("0 IS RIGHT. PLUS IS CLOCKWISE.", 4, 4, 6);
}
```

Orbit Garden steers its ship this way. The ship keeps one angle, and `cos` and `sin` of it give "one step forward":
[see it in ship.js](open:orbit/ship.js?find=one%20step%20forward).

### Waves: sin on its own

Feed `sin` a number that keeps growing, such as the time, and the answer swings smoothly up and down for ever. That is a wave,
and it is the cheapest way to make something feel alive.

```js
y = restY + sin(t() * SPEED) * HEIGHT;
```

Three numbers shape it. `HEIGHT` is how far it swings. `SPEED` is how fast. And if you add something different for each object
inside the brackets, they stop moving in step with each other.

```demo title="Waves"
// A row of floats on the sea. Change the three numbers.
const HEIGHT = 14;        // how far up and down (pixels)
const SPEED = 3;          // how fast
const SPREAD = 0.35;      // how much later each float is than the one before. Try 0.

const FLOATS = 11;

function draw() {
  cls(10);
  // the wave itself, drawn dot by dot
  for (let x = 0; x < W; x++) {
    const y = 90 + sin(t() * SPEED + (x / 20) * SPREAD) * HEIGHT;
    line(x, y, x, H, 9);
    pset(x, y, 2);
  }
  // the floats: the same sum, once for each
  for (let i = 0; i < FLOATS; i++) {
    const x = 20 + i * 20;
    const y = 90 + sin(t() * SPEED + i * SPREAD) * HEIGHT;
    circfill(x, y - 4, 4, i === 5 ? 6 : 4);
    line(x, y - 9, x, y - 14, 2);
  }
  print("Y = 90 + SIN(TIME * " + SPEED + " + I * " + SPREAD + ") * " + HEIGHT, 4, 4, 2);
  print("SIN NOW: " + flr(sin(t() * SPEED + 5 * SPREAD) * 100) / 100, 4, 12, 6);
}

function update() {}
```

Set `SPREAD` to 0 and every float bobs together, which looks like a machine. A little spread looks like water. The berries in
Hello, Advance bob like this, each a little out of step: [see it in main.js](open:hello/main.js?find=bob).
Skyline Courier's whole sea is one `sin` per row of the screen: [see it in backdrop.js](open:skyline/backdrop.js?find=ripple).

## Which way is it? atan2

`cos` and `sin` turn an angle into a vector. `atan2` goes the other way: give it a vector and it tells you the angle.

```js
const a = atan2(target.y - me.y, target.x - me.x);
```

Mind the order: **y first, then x**. It is back to front for historical reasons, and everyone gets it wrong at least once.

With the angle in hand, a shot that flies toward the target is:

```js
shot.vx = cos(a) * SHOT_SPEED;
shot.vy = sin(a) * SHOT_SPEED;
```

```demo title="Aim and fire"
// The turret points at the mouse. Click, or press A, to fire.
// No mouse? LEFT and RIGHT turn it.
const SHOT_SPEED = 3;
const BARREL = 16;

const cx = 120, cy = 90;
let a = 0;
const shots = [];

function update() {
  const m = mouse();
  if (m.inside) a = atan2(m.y - cy, m.x - cx);       // y first, then x
  if (btn("left")) a -= 0.05;
  if (btn("right")) a += 0.05;
  if (btnp("a") || mbtnp()) {
    shots.push({ x: cx + cos(a) * BARREL, y: cy + sin(a) * BARREL, vx: cos(a) * SHOT_SPEED, vy: sin(a) * SHOT_SPEED });
  }
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.x += s.vx;
    s.y += s.vy;
    if (s.x < 0 || s.x > W || s.y < 0 || s.y > H) shots.splice(i, 1);
  }
}

function draw() {
  cls(1);
  for (const s of shots) circfill(s.x, s.y, 2, 6);
  line(cx, cy, cx + cos(a) * BARREL, cy + sin(a) * BARREL, 2);
  circfill(cx, cy, 7, 9);
  print("POINT WITH THE MOUSE. CLICK OR A: FIRE", 4, 4, 2);
  print("ANGLE " + flr(a * 100) / 100 + "   VX " + flr(cos(a) * SHOT_SPEED * 10) / 10 + "  VY " + flr(sin(a) * SHOT_SPEED * 10) / 10, 4, 12, 6);
}
```

Orbit Garden knocks the ship directly away from a bunny with the same two steps, an `atan2` and then a `cos` and `sin`:
[see it in things.js](open:orbit/things.js?find=atan2).

### Turning toward something, a little at a time

The turret above snaps to the mouse at once. A homing missile, a guard's head or a slow tank should *turn* toward the target at a
limited rate.

The idea is easy: find the angle you want, find the difference from the angle you have, and turn by no more than a fixed amount.

The catch is the difference. Angles wrap around. If you face 350 degrees and want to face 10 degrees, the difference is not
-340. It is +20: the short way round. So after subtracting, bring the answer back into the range from `-PI` to `PI`.

```demo title="A homing missile"
// The missile chases the mouse. It can only turn so fast.
// Make TURN small and it swings wide. Make it big and it never misses.
const SPEED = 1.8;
const TURN = 0.04;        // the most it can turn in one frame, in radians

const missile = { x: 40, y: 80, a: 0 };
const trail = [];
let goal = { x: 180, y: 80 };

// How far to turn to get from angle "from" to angle "to", the short way round.
function turnTo(to, from) {
  let d = (to - from) % (PI * 2);
  if (d > PI) d -= PI * 2;
  if (d < -PI) d += PI * 2;
  return d;
}

function update() {
  const m = mouse();
  if (m.inside) goal = m;
  else goal = { x: 120 + cos(t()) * 80, y: 80 + sin(t() * 1.7) * 50 };   // no mouse: a moving target
  const want = atan2(goal.y - missile.y, goal.x - missile.x);
  missile.a += clamp(turnTo(want, missile.a), -TURN, TURN);
  missile.x += cos(missile.a) * SPEED;
  missile.y += sin(missile.a) * SPEED;
  trail.push({ x: missile.x, y: missile.y });
  if (trail.length > 90) trail.shift();              // forget the oldest dot
}

function draw() {
  cls(1);
  for (const p of trail) pset(p.x, p.y, 15);
  circ(goal.x, goal.y, 4, 4);
  line(missile.x, missile.y, missile.x - cos(missile.a) * 8, missile.y - sin(missile.a) * 8, 5);
  circfill(missile.x, missile.y, 2, 6);
  print("THE MISSILE CHASES THE MOUSE", 4, 4, 2);
  print("SPEED " + SPEED + "   TURN " + TURN + " A FRAME", 4, 12, 6);
}
```

Hollowlight's homing sparks are this demo with a different picture: [see it in shots.js](open:hollowlight/shots.js?find=homing),
and the little "short way round" helper lives in [walls.js](open:hollowlight/walls.js?find=turn).

## In front or behind? The dot product

Here is a question that sounds hard. A guard faces some direction. Is the hero in front of the guard, or behind?

There is a tiny sum that answers it. Take two vectors, multiply their x parts, multiply their y parts, and add:

```js
const dot = a.x * b.x + a.y * b.y;
```

This is called the **dot product**. If both vectors have length 1, the answer tells you how much they agree:

| The dot product | Means |
|---|---|
| 1 | they point exactly the same way |
| above 0 | roughly the same way: **in front** |
| 0 | at right angles: exactly to the side |
| below 0 | roughly opposite: **behind** |
| -1 | exactly opposite |

So make one vector for where the guard faces, another from the guard to the hero (normalised), and look at the sign of the dot.
For a cone of vision, compare it with a number instead of zero: `dot > 0.7` is a cone about 45 degrees to each side.

```demo title="In front or behind?"
// The guard turns slowly. You are the dot: move the mouse or use the arrows.
// The guard sees you inside the cone, and only if you are close enough.
const CONE = 0.7;         // how narrow the cone is: 1 is a thin beam, 0 is everything in front
const RANGE = 70;

const guard = { x: 120, y: 88, a: 0 };
let px = 180, py = 60;

function update() {
  guard.a += 0.01;
  const m = mouse();
  if (m.inside) { px = m.x; py = m.y; }
  px = clamp(px + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 0, W - 1);
  py = clamp(py + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 0, H - 1);
}

function draw() {
  cls(1);
  const fx = cos(guard.a), fy = sin(guard.a);            // where the guard faces (length 1)
  let tx = px - guard.x, ty = py - guard.y;              // from the guard to you
  const far = sqrt(tx * tx + ty * ty) || 1;              // "|| 1" avoids dividing by 0
  tx /= far;
  ty /= far;                                             // now it has length 1 too
  const dot = fx * tx + fy * ty;
  const seen = dot > CONE && far < RANGE;

  const half = Math.acos(CONE);                          // the cone's half-angle, only for drawing it
  line(guard.x, guard.y, guard.x + cos(guard.a - half) * RANGE, guard.y + sin(guard.a - half) * RANGE, 15);
  line(guard.x, guard.y, guard.x + cos(guard.a + half) * RANGE, guard.y + sin(guard.a + half) * RANGE, 15);
  line(guard.x, guard.y, guard.x + fx * 14, guard.y + fy * 14, 2);
  circfill(guard.x, guard.y, 6, seen ? 4 : 9);
  circfill(px, py, 3, seen ? 6 : 2);
  print("DOT " + flr(dot * 100) / 100, 4, 4, 6);
  print(dot > 0 ? "YOU ARE IN FRONT" : "YOU ARE BEHIND", 60, 4, dot > 0 ? 7 : 3);
  print(seen ? "SEEN!" : "NOT SEEN", 4, 12, seen ? 4 : 3);
}
```

The same sum tells a shield whether it blocks a hit (is the hit coming from the front?) and a platformer whether you landed on
an enemy's head or walked into its side. Hollowlight's warden holds a lid in front of itself; the game compares the angle of the
blow with the angle the warden faces, which is the same test written with angles:
[see it in warden.js](open:hollowlight/enemies/warden.js?find=1.05).

## What to read next

- [Maths: blending, chance and grids](design-numbers.md) is the second half of the maths: lerp, smoothing, easing, random
  numbers and grids.
- [Physics](design-physics.md) puts vectors to work: speed, gravity, friction and bounces.
- [Enemies and other minds](design-brains.md) uses angles and the dot product to make things that seem to think.
