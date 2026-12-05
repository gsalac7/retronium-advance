# Tutorial: how Winterspark is built

Winterspark is the brick-breaker among the example games. You keep an ember alive on a copper warming pan and thaw a frozen
garden: 24 beds, ten kinds of brick, seven capsules, two bosses. It looks like the simplest game there is. A ball, a bat, some
bricks. It is also the best place to learn how a moving thing really meets a solid thing, because the whole game is that one
question asked sixty times a second.

Open the game first (**Project ▾ → Example games → Winterspark**), press **Run** and play a few beds. Then pick **Physics lab**
on the title screen and turn its four pages. Then come back here with the **CODE** tab open.
[The manual](ricochet.md) lists every brick, capsule and bed.

## What you will learn

- A ball as **position plus velocity**, and why the world moves in **fixed ticks** that do not care about the frame rate.
- **Reflection**: the formula `v' = v - 2(v.n)n`, where it comes from, and why one formula covers walls, sides and corners.
- **Circle against box**: the closest point, which side was hit, and the corner case.
- **Tunnelling**: why a fast ball passes through a thin brick, and two fixes side by side: small steps, and a swept test.
- A **spatial grid**, so twelve embers do not each ask 150 bricks "are you near me?".
- The three small cheats that turn physics into a game: **steering** by where the ball lands, **spin**, and **constant speed**.
- **Data-driven design**: bricks, capsules, bosses and levels as tables and text.
- A **flood fill** for chain reactions, a **state machine** for a boss, and **game feel** done on purpose.

## A tour of the files

| File | What it is |
|---|---|
| `main.js` | starts the game and reads the pad once a frame |
| `state.js` | the shared objects: `game`, `meta`, the field and grid sizes, tile and colour numbers |
| `rng.js` | seeded random numbers and a weighted pick |
| `input.js` | mouse, keyboard and gamepad folded into one `pad` |
| `clock.js` | the fixed time step, slow motion, hit-stop |
| `physics.js` | the maths, and nothing else: `reflect`, `circleBox`, `sweepBox` |
| `grid.js` | the spatial grid |
| `levels.js` | reads the beds out of the data files |
| `bricks.js`, `explode.js` | the bricks; firepot chain reactions |
| `collide.js` | "what does this ember hit first?" |
| `steer.js` | the pan's bounce, spin, constant speed, no boring loops |
| `balls.js` | the embers: one tick of movement, trails, multi-ball |
| `paddle.js` | the pan and its sparks |
| `powerups.js` | capsules and their timers |
| `boss.js` | the two bosses and their icicles |
| `world.js` | runs all of the above for one tick, and draws it |
| `fx.js`, `debug.js`, `hud.js` | game feel; the see-the-physics overlay; the score strip |
| `scenes/title.js`, `howto.js`, `play.js`, `over.js` | one file per screen |
| `lab/lab.js`, `live.js`, `reflect.js`, `closest.js`, `tunnel.js` | the physics lab and its four pages |
| `data/*.json` | bricks, capsules, bosses, the lab's bed, and four files of levels |

Read two files in full before any other. **`physics.js`** is 110 lines and knows nothing about embers or pans: it is all "a
circle", "a box" and "a velocity". **`scenes/play.js`** is the conductor: it owns lives, clearing a bed and winning, and calls
[`advance(tick)`](open:ricochet/scenes/play.js?find=advance(tick%29) once a frame to move everything else.

## The thought process

A game like this is not written top to bottom. It is grown, and each stage has to be playable, because you cannot tune what you
cannot play. This is the order it was built in, with the problem that pushed each step.

### 1. The smallest playable version

One ball, three walls, a bat. No bricks. The ball is four numbers and the walls are three `if`s that flip a sign. It is twenty
lines and it is already a toy you can play with, which is the point: everything after this is added to something that works.

```demo title="Step one: position, velocity, and three walls"
// The ember is four numbers. Each frame: position += velocity.
// Arrows (or the mouse) move the pan. Yellow arrow: the velocity.
const SPEED = 2;            // pixels per frame
const PAN_W = 36;

const b = { x: 120, y: 80, vx: SPEED * 0.6, vy: -SPEED * 0.8 };
let pan = 120, misses = 0;

function update() {
  const m = mouse();
  if (m.inside) pan = m.x;
  pan += ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 3;
  pan = clamp(pan, PAN_W / 2, W - PAN_W / 2);

  b.x += b.vx;              // the whole of "physics", for now
  b.y += b.vy;
  if (b.x < 3 && b.vx < 0) b.vx = -b.vx;         // left wall: flip the sideways part
  if (b.x > W - 3 && b.vx > 0) b.vx = -b.vx;
  if (b.y < 15 && b.vy < 0) b.vy = -b.vy;        // top wall: flip the up-down part
  if (b.vy > 0 && b.y > 141 && b.y < 147 && abs(b.x - pan) < PAN_W / 2 + 3) b.vy = -b.vy;
  if (b.y > H + 10) { b.x = pan; b.y = 100; b.vy = -abs(b.vy); misses++; }
}

function draw() {
  cls(1);
  rectfill(pan - PAN_W / 2, 144, PAN_W, 5, 5);
  line(b.x, b.y, b.x + b.vx * 10, b.y + b.vy * 10, 6);
  circfill(b.x, b.y, 3, 2);
  print("POSITION " + flr(b.x) + ", " + flr(b.y) + "    VELOCITY " + b.vx.toFixed(1) + ", " + b.vy.toFixed(1), 4, 4, 2);
  print("MISSES " + misses, 4, 150, 3);
}
```

Play it for a minute and you find the two things wrong with it. The ball always leaves the bat at the angle it arrived, so you
cannot aim. And "flip a sign" only works for surfaces that are exactly upright or exactly flat. The first is a game problem and
the second is a maths problem. The maths came first, because bricks need it.

[Game design: physics](design-physics.md#position-velocity-acceleration) is the page about position and velocity.

### 2. Bricks, and the first real decision

Add a grid of bricks and "flip a sign" falls apart at once. Which sign? A ball can hit a brick's top, its side, or its corner,
and a corner is neither. There were three ways to go.

| Option | How it works | The catch |
|---|---|---|
| Test after moving, guess the side | move, see if the circle overlaps a box, flip whichever way it overlaps least | wrong at corners, wrong when two bricks meet, and a fast ball skips bricks |
| Small steps | cut each frame's move into pieces and do the above for each | better, but twelve embers times many steps is many tests, and corners are still guesses |
| A swept test | treat the move as a line and ask where on it the first touch comes | more maths to write once, then exact at any speed |

The game uses the swept test. The trade is honest: `sweepBox` is forty lines that took a day to get right, against a method
that would have taken an hour and been "nearly right" for ever. The physics lab's tunnelling page shows all three options
running side by side, which is the argument made visible.

The general technique is called **continuous collision detection**. The cheap version is **discrete** detection.

### 3. Everything is a box

Once the swept test existed, the three wall `if`s were deleted. The hedges became three very large boxes, the pan became a box,
later a boss became a box. One function, [`firstHit`](open:ricochet/collide.js?find=export%20function%20firstHit), asks all of
them the same question and keeps the earliest answer. Fewer special cases means fewer places for a bug to hide.

### 4. Making it a game: the pan

With correct physics the game was correct and dull. So the pan was allowed to cheat (see [steering](#the-pan-decides)), the
speed was pinned, and a rule was added against flat, slow rallies. These three rules are in one file, `steer.js`, on purpose:
they are the *feel* of the game, and you want to find them quickly.

### 5. A clock of its own

The first capsule that asked for anything hard was "still air": slow the world, but not the player's hands. That one request is
what `clock.js` exists for. Hit-stop and the lab's slow-motion dial then cost three lines each. See [the clock](#the-clock).

### 6. Content as data, then lots of content

Bricks were `if (kind === 2)` for about a day. Then they became rows in `data/bricks.json` with *words* that switch behaviour
on, and the next seven kinds were quick. The 24 beds are text. Capsules are rows. Bosses are rows plus a small table of moves.

### 7. Feel, then the lab

Sound, trails, squash, shake and hit-stop went in late, all through `fx.js`. The physics lab came last and was nearly free,
because the debug overlay had been there since step 2 for finding bugs. The lab is that overlay with a title on it.

### What went wrong on the way

These are real, and each was found with a tool you have too.

**The ember that got flat anyway.** The rule "never flatter than 15 degrees" was written, tested by eye, and believed. A test
that played 20,000 frames with a line like `watch("rise", abs(b.vy) / b.speed)` showed it dipping under 0.26 now and then.
The cause was order. The anti-loop nudge (which turns the ember a little) ran *after* the flatness rule and could undo it. The
fix was to move three lines up: [`lively()`](open:ricochet/steer.js?find=export%20function%20lively) now nudges first,
normalises second, and checks flatness last, "so nothing above can undo it". Rules that repair things should run in the order
that lets the last one win.

**The boss that pinched.** The owl glided to within 6 pixels of the hedge. An ember is 6 pixels across. Every so often one was
squeezed between the two, pushed into the hedge by one and out by the other. Ticking **Show hitboxes** made it obvious: the two
boxes nearly met. It now turns [10 pixels short](open:ricochet/boss.js?find=turn%2010%20pixels%20short). The same thinking put
the boss tight under the top hedge: with a gap above it, an ember got in there and rattled between the two, sixteen hits in a
few seconds.

**A wall built on an ember.** Old Hoarfrost builds a row of ice. Sometimes an ember was exactly there. The swept test cannot
see that: the ember did not move into the brick, the brick appeared around it. That is what `rescue()` is for, but better not
to cause it, so the move now skips a cell with an ember on it.

**"Looked at 0 bricks".** The debug overlay said the grid had searched no bricks, always. `log(seen.tested)` inside the tick
printed sensible numbers; the overlay did not. The overlay's own look-ahead (the dotted path) was calling the same search and
overwriting the count before it was printed. A debugging tool that changes what it measures is a classic. The look-ahead now
sets [`seen.quiet`](open:ricochet/collide.js?find=seen.quiet%20=%20true) while it works.

**Two beds that took four minutes.** A script that plays every bed with a perfect pan reported how long each took. Most were
one to two minutes; two were nearly four. Nothing was *wrong* with them, they just had too much thick ice. A number you can
measure beats a feeling you have to argue about.

When you hunt a physics bug, use **Pause** and **Step** under the screen: one frame at a time, with SELECT's overlay on, you
can watch a single bounce happen. And change the numbers while it runs: see [live editing](code-editor.md#live-editing).

## The clock

The console already calls `update()` exactly 60 times a second, whatever the screen is doing, so a game never needs to multiply
by a "delta time". [Why the step never changes](design-physics.md#why-the-step-never-changes) explains why that matters: change
the size of the step and the same numbers give a different jump.

Winterspark adds a second clock on top, because it wants the world to run at a different rate from the player. The world moves
in **ticks**. A tick is always the same size. What changes is how many happen per frame.

```js
export function advance(tick) {
  if (clock.freeze > 0) {          // hit-stop: the world holds its breath
    clock.freeze--;
    return;
  }
  clock.acc += clock.scale * clock.gear;
  let n = 0;
  while (clock.acc > 0 && n < 4) { // never more than 4 in one frame, whatever happens
    tick();
    clock.ticks++;
    clock.acc -= 1;
    n++;
  }
```

`acc` is the **accumulator**: time asked for and not yet simulated. Follow it at half speed (`scale` 0.5), starting from 0:

| Frame | `acc` after adding | Tick? | `acc` after | The picture is |
|---|---|---|---|---|
| 1 | 0.5 | yes | -0.5 | half way between the last two ticks |
| 2 | 0 | no | 0 | exactly on the last tick |
| 3 | 0.5 | yes | -0.5 | half way again |

After a tick the world is a little *ahead* of the picture. `alpha = 1 + acc` says where the picture sits between the tick before
last and the last one, and embers are drawn there with [`between(b.px, b.x)`](open:ricochet/balls.js?find=between(b.px,%20b.x%29).
Without that, half speed would look like 30 frames a second: move, hold, move, hold. With it, slow motion is smooth.

The pan is deliberately **not** in the tick. [`updatePaddle()`](open:ricochet/scenes/play.js?find=updatePaddle(%29) runs every
frame. Slow motion that also slowed your hands would be a punishment, not a gift.

The demo has two dots in slow motion from the same ticks. The top one is drawn where the last tick left it. The bottom one is
drawn in between.

```demo title="A fixed step, an accumulator, and drawing in between"
// The world ticks at SCALE ticks per frame. Top: drawn at the last tick.
// Bottom: drawn between the last two ticks. A changes the scale.
const SCALES = [1, 0.5, 0.25, 0.1];
const SPEED = 3;            // pixels per TICK: never changes

let which = 1, acc = 0, alpha = 1, ticks = 0;
const dot = { x: 20, px: 20, v: SPEED };

function tick() {           // one step of the world, always the same size
  dot.px = dot.x;
  dot.x += dot.v;
  if (dot.x > 220 || dot.x < 20) dot.v = -dot.v;
  ticks++;
}

function update() {
  if (btnp("a") || mbtnp()) which = (which + 1) % SCALES.length;
  acc += SCALES[which];
  while (acc > 0) { tick(); acc -= 1; }
  alpha = 1 + acc;          // 0 to 1: how far from the tick before last to the last
}

function draw() {
  cls(1);
  print("TICKS PER FRAME: " + SCALES[which] + "     A: CHANGE", 4, 4, 6);
  print("DRAWN AT THE LAST TICK (JERKY WHEN SLOW)", 4, 40, 3);
  circfill(dot.x, 60, 5, 4);
  print("DRAWN BETWEEN TICKS: BEFORE + (NOW - BEFORE) * ALPHA", 4, 90, 3);
  circfill(dot.px + (dot.x - dot.px) * alpha, 110, 5, 7);
  print("ALPHA " + alpha.toFixed(2) + "    TICKS " + ticks, 4, 150, 2);
}
```

The cap of 4 ticks per frame is a seat belt. If `scale` were ever set to something silly, the game would slow down rather than
freeze trying to catch up.

[Pause, and slow motion](design-loop.md#pause-and-slow-motion) has the simpler versions of the same ideas.

## Reflection

A surface has a **normal**: an arrow of length 1 that points straight out of it. A floor's normal is `(0, -1)` (up, because y
grows downward). A left wall's is `(1, 0)`. A corner's points diagonally. If you know the normal, you know everything about the
surface that a bounce needs.

Here is the derivation, one step at a time. Call the velocity **v** and the normal **n**.

1. **How much of v points along n?** That is the dot product: `v.n = vx * nx + vy * ny`. It is one number. When the ball is
   heading *into* the surface it is negative.
2. **Turn that number back into an arrow**: `(v.n)n`. This is the part of v that goes straight into the surface.
3. **Take it away once**: `v - (v.n)n`. What is left is the part of v that runs *along* the surface. A ball with only this
   would slide.
4. **Take it away a second time**: `v - 2(v.n)n`. Now the into-the-surface part has been replaced by the same amount coming
   *out*. The sliding part was never touched. That is a bounce.

Try it with numbers. A ball moving right and down, `v = (3, 4)`, hits a floor, `n = (0, -1)`.

- `v.n = 3 * 0 + 4 * -1 = -4`
- `2(v.n)n = 2 * -4 * (0, -1) = (0, 8)`
- `v' = (3, 4) - (0, 8) = (3, -4)`

Right and *up*. The same as flipping the sign of `vy`, as it should be, but the formula never asked whether the surface was a
floor. In code it is three lines, [in physics.js](open:ricochet/physics.js?find=export%20function%20reflect):

```js
export function reflect(b, nx, ny) {
  const into = b.vx * nx + b.vy * ny;    // v.n: how fast it moves along the normal (negative = into the surface)
  b.vx -= 2 * into * nx;                 // take that part away twice: once to stop, once to send it back
  b.vy -= 2 * into * ny;
}
```

Two things to notice. The length of v does not change, so a reflected ball keeps its speed. And if `v.n` is positive the ball
is already leaving, so there is nothing to reflect: the game checks that before it bounces a rescued ember
([here](open:ricochet/balls.js?find=only%20bounce%20if%20it%20was%20heading%20in)).

```demo title="v' = v - 2(v.n)n, on a surface you can tilt"
// Left and right tilt the surface. The mouse (or up and down) aims the ball.
// Yellow: v coming in. White: the normal n. Pink: -2(v.n)n. Green: v' going out.
const LEN = 40;             // how long the arrows are drawn
const P = { x: 120, y: 100 };
let tilt = 0.25, from = -2.1;

function update() {
  tilt = clamp(tilt + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 0.02, -1, 1);
  from += ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * 0.03;
  const m = mouse();
  if (m.inside) from = atan2(m.y - P.y, m.x - P.x);
}

function draw() {
  cls(1);
  const nx = sin(tilt), ny = -cos(tilt);          // the normal: straight up when tilt is 0
  const sx = cos(tilt), sy = sin(tilt);           // along the surface
  line(P.x - sx * 90, P.y - sy * 90, P.x + sx * 90, P.y + sy * 90, 9);
  const vx = -cos(from), vy = -sin(from);         // coming FROM that direction
  const dot = vx * nx + vy * ny;                  // v.n
  print("V.N = " + dot.toFixed(2), 4, 4, 12);
  line(P.x - vx * LEN, P.y - vy * LEN, P.x, P.y, 6);
  line(P.x, P.y, P.x + nx * 24, P.y + ny * 24, 2);
  if (dot >= 0) { print("V POINTS AWAY: NOTHING TO BOUNCE", 4, 12, 4); return; }
  const rx = vx - 2 * dot * nx, ry = vy - 2 * dot * ny;     // the whole formula
  line(P.x + vx * LEN, P.y + vy * LEN, P.x + rx * LEN, P.y + ry * LEN, 12);
  line(P.x, P.y, P.x + rx * LEN, P.y + ry * LEN, 7);
  for (let i = 0; i < LEN; i += 4) pset(P.x + vx * i, P.y + vy * i, 3);   // where v would have gone
  print("V' = V - 2(V.N)N = (" + rx.toFixed(2) + ", " + ry.toFixed(2) + ")", 4, 12, 7);
  circfill(P.x, P.y, 2, 2);
}
```

The lab's second page ([lab/reflect.js](open:ricochet/lab/reflect.js?find=reflect(v,%20nx,%20ny%29)) is this demo with the
numbers printed. [The dot product](design-math.md#in-front-or-behind-the-dot-product) and
[Bouncing](design-physics.md#bouncing) are the pages behind it.

## Circle against box

An ember is a circle. A brick is a box. Do they touch?

**Find the point of the box nearest the circle's middle.** That sounds hard and is one line per axis: clamp the middle's x
between the box's left and right, and its y between top and bottom. If that nearest point is closer than the radius, they
touch.

```js
  const px = clamp(cx, box.x, box.x + box.w);   // clamping each number on its own
  const py = clamp(cy, box.y, box.y + box.h);   // IS "the nearest point of the box"
  const dx = cx - px, dy = cy - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return false;
```

(It compares squared distances, so there is no square root unless they really touch.)

The nearest point gives two more answers for free.

**Which side?** The arrow from the nearest point to the circle's middle *is* the normal. Above the box it points up. To the
left it points left.

**The corner case.** If *both* x and y had to be clamped, the nearest point is a corner, and the arrow from it is diagonal. A
ball that clips a corner leaves at a slant, which is exactly what a real ball does. Nothing special was written for corners:
`out.corner = dx !== 0 && dy !== 0` only *reports* it, for the overlay.

There is one case the arrow cannot handle: the middle is **inside** the box. Then the nearest point is the middle itself, the
arrow has no length, and no direction. [`circleBox`](open:ricochet/physics.js?find=The%20middle%20is%20inside%20the%20box)
falls back to "leave by the nearest side".

```demo title="Circle against box: the nearest point"
// Move the circle with the mouse or the arrows. The pink dot is the box's nearest point.
// Green arrow: the normal. It is diagonal exactly when the nearest point is a corner.
const R = 14;               // the circle's radius
const box = { x: 90, y: 70, w: 60, h: 36 };
const c = { x: 170, y: 60 };

function update() {
  const m = mouse();
  if (m.inside) { c.x = m.x; c.y = m.y; }
  c.x += ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 1.5;
  c.y += ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * 1.5;
}

function draw() {
  cls(1);
  const px = clamp(c.x, box.x, box.x + box.w);    // the nearest point, one axis at a time
  const py = clamp(c.y, box.y, box.y + box.h);
  const dx = c.x - px, dy = c.y - py;
  const d = sqrt(dx * dx + dy * dy);
  const touching = d < R;
  rectfill(box.x, box.y, box.w, box.h, touching ? 10 : 15);
  circ(c.x, c.y, R, touching ? 6 : 2);
  line(px, py, c.x, c.y, 3);
  circfill(px, py, 2, 12);
  print("DISTANCE " + d.toFixed(1) + (touching ? " < " : " >= ") + "RADIUS " + R, 4, 4, touching ? 6 : 2);
  if (!touching) return;
  if (d === 0) { print("THE MIDDLE IS INSIDE: NO ARROW TO FOLLOW", 4, 12, 4); return; }
  const nx = dx / d, ny = dy / d;                 // the normal: nearest point to middle, length 1
  line(px, py, px + nx * 24, py + ny * 24, 7);
  const corner = dx !== 0 && dy !== 0;            // clamped both ways
  print(corner ? "A CORNER: THE NORMAL IS DIAGONAL" : "A SIDE: THE NORMAL IS STRAIGHT", 4, 12, 7);
  print("PUSH OUT BY " + (R - d).toFixed(1), 4, 20, 7);
}
```

Where does the game use this? Not for ordinary bounces: those are swept (next section). It uses it for
[`rescue()`](open:ricochet/balls.js?find=function%20rescue), the first thing an ember does each tick. A drifting floe, a vine
growing back, a boss or a pan under a fast mouse can all move *on to* an ember. The swept test only knows about the ember's own
movement, so it cannot see that. The closest-point test finds the overlap and pushes the ember straight out along the normal by
`depth`. Two tests, each for the job it is good at.

[Circle against box](design-collisions.md#circle-against-box) and
[Which side did it touch?](design-collisions.md#which-side-did-it-touch) are the general pages.

## Tunnelling, and the swept test

Movement happens in jumps. An ember at 11 pixels a tick is on one side of a 3-pixel brick on one tick and on the other side on
the next. It was never *in* the brick on any tick, so a test that asks "am I touching now?" never says yes. That is
**tunnelling**. It gets worse with speed and with thin things, and it comes and goes with luck, which makes it a miserable bug.

**Fix one: small steps.** Cut the move into pieces no longer than the thinnest thing, and test after each. It works, and it is
what the console's own `move()` does. The cost is tests: a move of 11 with steps of 2 is six tests where there was one.

**Fix two: a swept test.** Ask a different question. Not "am I touching now?" but "along the line from here to there, *where*
is the first touch?". One question per brick, however long the line.

The trick that makes it easy: a circle of radius r touching a box is exactly the same as the circle's **middle** touching a box
that is r bigger on every side. Grow the box, shrink the ball to a point, and the problem is a line against a box. That is the
**slab** test from [Swept tests](design-walls.md#swept-tests-testing-the-path): work out when the line enters and leaves the
left-right stripe, and the top-bottom stripe.

```js
  const enter = max(inX, inY);            // inside the box once inside BOTH stripes
  const exit = min(outX, outY);           // outside again on leaving EITHER
  if (enter > exit || exit < 0 || enter > 1) return false;

  // WHICH side? The stripe it entered last is the side it hit.
  let t = enter, nx = 0, ny = 0;
  if (inX > inY) nx = dx > 0 ? -1 : 1;
  else ny = dy > 0 ? -1 : 1;
```

"Which side was hit" falls out again: whichever stripe the line entered *last* is the face it came in through.

**The corner case, again.** A box grown by r has square corners. But a circle rolls *round* a corner, so the true shape has
rounded ones. If the touch lands in a corner square (past the end of both sides), the grown box is lying a little, and
[`sweepBox`](open:ricochet/physics.js?find=The%20corner%20case) tests the line against a circle of radius r at the real
corner instead. That is a quadratic: the line is `start + t * move`, and you want the `t` where its distance from the corner is
exactly r. If the line misses that circle, it slips past the corner and there is no hit at all.

The answer is `t`, from 0 (the start of the move) to 1 (the end). The ember moves `t` of the way, bounces, and then spends what
is left of the tick going the new way. A fast ember can bounce twice in a tick, so this is a loop
([stepBall](open:ricochet/balls.js?find=function%20stepBall)):

```js
  let left = 1;                                // the share of this tick's move still to make
  for (let i = 0; i < 6 && left > 0.001 && b.stuck === null; i++) {
    const dx = b.vx * left, dy = b.vy * left;
    const h = firstHit(b.x, b.y, dx, dy);
    if (!h) { b.x += dx; b.y += dy; break; }
    const len = sqrt(dx * dx + dy * dy);
    const t = max(0, h.t - SKIN / len);        // go up to the touch, less a hair
    b.x += dx * t;
    b.y += dy * t;
    left *= 1 - h.t;
```

`SKIN` is a hundredth of a pixel. The ember stops that far short of the surface, so that rounding never leaves it a hair
*inside*, where the next test would be confused about whether it is entering or leaving.

How well does it work? A test played bed 21 for 20,000 frames at 3, 8, 16 and 30 pixels a tick (the real game tops out near
3.5) and checked every frame that no ember's middle was inside a brick or past a hedge. It never was.

```demo title="Tunnelling: one big step, small steps, a swept test"
// Three embers fly at a thin brick. Up and down change the speed. Rings: where each one tested.
const THIN = 3;             // how thick the brick is
const R = 3;                // the ember's radius
const STEP = 2;             // "small steps" never moves further than this without testing
const EVERY = 6;            // frames per move, so you can watch
let speed = 11, run = 0;
const lanes = [{ y: 45, name: "ONE BIG STEP" }, { y: 85, name: "SMALL STEPS" }, { y: 125, name: "SWEPT" }];
const WALL = 160;

const touching = (x) => x + R > WALL && x - R < WALL + THIN;
function restart() { run++; for (const l of lanes) { l.x = 20 + (run * 3.7) % 9; l.rings = []; l.done = ""; } }
restart();

function update() {
  if (btnp("up")) { speed = min(30, speed + 1); restart(); }
  if (btnp("down")) { speed = max(1, speed - 1); restart(); }
  if (frame() % EVERY) return;
  if (lanes.every((l) => l.done)) { if (frame() % (EVERY * 8) === 0) restart(); return; }
  lanes.forEach((l, i) => {
    if (l.done) return;
    if (i === 2) {                                  // swept: WHEN does the middle reach the grown brick?
      const t = (WALL - R - l.x) / speed;
      if (t >= 0 && t <= 1) { l.x += speed * t; l.done = "STOPPED"; } else l.x += speed;
      l.rings.push(l.x);
    } else {
      const n = i === 0 ? 1 : ceil(speed / STEP);   // one big step, or many small ones
      for (let k = 0; k < n && !l.done; k++) { l.x += speed / n; l.rings.push(l.x); if (touching(l.x)) l.done = "STOPPED"; }
    }
    if (!l.done && l.x > 230) l.done = "WENT THROUGH";
  });
}

function draw() {
  cls(1);
  for (const l of lanes) {
    rectfill(WALL, l.y - 14, THIN, 28, 9);
    for (const x of l.rings) circ(x, l.y, R, 15);
    circfill(l.x, l.y, R, l.done === "WENT THROUGH" ? 4 : 6);
    print(l.name + "   TESTS " + l.rings.length, 8, l.y - 16, 2);
    print(l.done, 170, l.y - 16, l.done === "STOPPED" ? 7 : 4);
  }
  print("SPEED " + speed + " A MOVE. THE BRICK IS " + THIN + " THICK.  UP, DOWN", 8, 150, 3);
}
```

Slow the speed to 5 and nothing tunnels: the ember (6 across) plus the brick (3 thick) is wider than the jump. That is why the
pan's sparks get away with no swept test at all. They fly at 4 a tick and a brick is 8 tall, and a comment
[says so](open:ricochet/paddle.js?find=BOLT_SPEED%20=%204). Use the expensive tool where it is needed.

[Tunnelling](design-walls.md#tunnelling) in the Game design pages tells the same story for shots and walls.

## The spatial grid

`firstHit` runs the swept test against "everything that could matter". For three hedges, one pan and one boss, that is
everything. For bricks it must not be. A full bed is 150 bricks; twelve embers would be 1,800 swept tests a tick, nearly all of
them against bricks on the far side of the screen.

The fix is as old as games. Cut the bed into cells, one brick wide and one brick tall. Each cell keeps a list, its **bucket**,
of the bricks that touch it. To find the bricks near a path, work out which cells the path's bounding box covers and look only
in those buckets ([grid.js](open:ricochet/grid.js?find=export%20function%20gridQuery)):

```js
  stamp++;
  const c0 = col(x0), c1 = col(x1), r0 = row(y0), r1 = row(y1);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    for (const b of buckets[r * GRID.COLS + c]) {
      if (b.stamp === stamp) continue;
      b.stamp = stamp;
      out.push(b);
    }
  }
```

Turning a position into a cell is one division: `flr((x - GRID.X) / GRID.CW)`. That is the whole reason a grid is fast. No
searching, just arithmetic. [Grids](design-numbers.md#grids) covers the conversions.

The `stamp` is a small trick worth stealing. A drifting floe can lie across two cells, so it is in two buckets, and a search
covering both would return it twice. Instead of building a "seen" set for every search, each search gets a new number, writes it
on every brick it returns, and skips bricks that already carry it.

A brick that never moves is put in its bucket once. A floe is
[taken out and put back](open:ricochet/bricks.js?find=the%20grid%20must%20always%20know) every time it moves. Forget that and
you get the worst kind of bug: a brick you can see and cannot hit, or can hit where it used to be.

Is it worth it? Turn on SELECT's overlay and read the bottom line. On a typical bed an ember looks at no bricks at all on most
ticks (it is in open air) and at two or three when it is among them, out of thirty or more. The purple box is the cells it
searched.

Could the level grid itself be the collision structure, since bricks sit on a grid anyway? Nearly, and many brick-breakers do
that. The buckets are for the bricks that do *not* sit still: floes between cells, and whatever you add later.
[Many things at once](design-collisions.md#many-things-at-once) discusses when a grid pays for itself.

## The pan decides

Perfect physics makes a bad brick-breaker. If the pan were a mirror, the ember would leave at the angle it arrived and the
player would be a spectator. So the pan ignores the reflection formula completely
([steer.js](open:ricochet/steer.js?find=export%20function%20aim)):

```js
export function aim(b, off) {
  const angle = clamp(off * MAX_ANGLE + paddle.vx * SPIN, -STEEPEST, STEEPEST);
  b.vx = sin(angle) * b.speed;    // angle 0 is straight up, so sin gives across...
  b.vy = -cos(angle) * b.speed;   // ...and cos gives up (minus, because y grows downward)
}
```

`off` is where the ember landed: -1 at the left end, 0 in the middle, 1 at the right end. It is found by one division,
`(b.x - paddle.cx) / (paddle.w / 2)`. Three numbers set the feel.

| Number | Value | Turn it up | Turn it down |
|---|---|---|---|
| `MAX_ANGLE` | 1.05 (60 degrees) | the ends fling the ember nearly flat: wild, hard to control | every bounce goes more or less up: safe, dull |
| `SPIN` | 0.07 per pixel a frame | a moving pan matters more than where it lands | spin disappears |
| `STEEPEST` | 1.25 (72 degrees) | flatter shots become possible | the pan cannot reach the side columns |

Work one through. The ember lands three quarters of the way to the right end, `off = 0.75`, while the pan is sliding right at
3 pixels a frame.

- angle = `0.75 * 1.05 + 3 * 0.07 = 0.79 + 0.21 = 1.0` radians (57 degrees from straight up)
- at speed 2: `vx = sin(1.0) * 2 = 1.68`, `vy = -cos(1.0) * 2 = -1.08`

Because `vx` and `vy` come from `sin` and `cos` of one angle, their length is exactly the speed. Steering can never make the
ember faster or slower by accident.

**Spin** uses `paddle.vx`, which is not what the buttons asked for but how far the pan *really* moved, smoothed over a few
frames ([here](open:ricochet/paddle.js?find=How%20fast%20it%20REALLY%20moved)). That makes it work the same for a mouse, which
has no "speed" until you measure it.

```demo title="The pan decides: angle from where it lands, spin from how it moves"
// Move the pan (mouse or arrows) under the falling ember. The dotted fan shows where each
// part of the pan would send it. Sliding as it lands adds spin.
const MAX_ANGLE = 1.05;     // radians from straight up, at the very end of the pan
const SPIN = 0.07;          // radians per pixel-a-frame of pan movement
const SPEED = 2.2;
const PAN_W = 48, PAN_Y = 130;

const b = { x: 120, y: 30, vx: 0.5, vy: SPEED };
let pan = 120, vel = 0, last = "";

function update() {
  const before = pan, m = mouse();
  if (m.inside) pan = m.x;
  pan = clamp(pan + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 3, PAN_W / 2, W - PAN_W / 2);
  vel = lerp(vel, pan - before, 0.5);             // how fast the pan really moved, smoothed
  b.x += b.vx; b.y += b.vy;
  if ((b.x < 3 && b.vx < 0) || (b.x > W - 3 && b.vx > 0)) b.vx = -b.vx;
  if (b.y < 22 && b.vy < 0) b.vy = -b.vy;
  if (b.vy > 0 && b.y > PAN_Y - 3 && b.y < PAN_Y + 4 && abs(b.x - pan) < PAN_W / 2 + 3) {
    const off = clamp((b.x - pan) / (PAN_W / 2), -1, 1);     // -1 left end, 0 middle, 1 right end
    const angle = clamp(off * MAX_ANGLE + vel * SPIN, -1.25, 1.25);
    b.vx = sin(angle) * SPEED;
    b.vy = -cos(angle) * SPEED;
    last = "OFF " + off.toFixed(2) + "   SPIN " + (vel * SPIN).toFixed(2) + "   ANGLE " + angle.toFixed(2);
  }
  if (b.y > H + 8) { b.x = 60 + rnd(120); b.y = 30; b.vx = rnd(1) - 0.5; b.vy = SPEED; }
}

function draw() {
  cls(1);
  for (let off = -1; off <= 1; off += 0.25) {
    const a = off * MAX_ANGLE, x = pan + off * PAN_W / 2;
    for (let i = 6; i < 30; i += 4) pset(x + sin(a) * i, PAN_Y - cos(a) * i, 3);
  }
  rectfill(pan - PAN_W / 2, PAN_Y, PAN_W, 5, 5);
  circfill(b.x, b.y, 3, 6);
  print(last || "CATCH THE EMBER ON DIFFERENT PARTS OF THE PAN", 4, 4, 2);
  print("LENGTH OF VELOCITY: " + sqrt(b.vx * b.vx + b.vy * b.vy).toFixed(2) + " (ALWAYS)", 4, 12, 7);
}
```

### Constant speed, and no boring loops

Every other bounce goes through [`lively()`](open:ricochet/steer.js?find=export%20function%20lively), which enforces three
rules in a fixed order.

**Normalise.** Reflection keeps the length of v in theory. In practice corners, rescues and rounding nibble at it. So the game
measures the length and scales v back to the speed it should be: divide both parts by the length (now it is length 1), multiply
by `b.speed`. The ember's speed is therefore *one number you control*, not something that emerges. It creeps up by `SPEED_UP`
(0.02) at every touch of the pan, to a cap, which is the bed's pace.

**Never too flat.** An ember travelling nearly sideways takes an age to come down and nothing happens meanwhile. `MIN_RISE` is
0.26: at least 26% of the speed must be up-or-down, which is 15 degrees. A flatter ember has its `vy` set to that minimum and
its `vx` shrunk so the length is unchanged: `vx = sqrt(speed * speed - rise * rise)`. That is Pythagoras the other way round.

**Never stuck.** Give an ember two stones and the right angle and it will bounce between them for ever. Each ember counts
bounces since it last broke something or met the pan (`b.stale`). Past 24, it is turned by a small random angle and the count
starts again. Rotating a velocity by an angle `a` is the one piece of trigonometry worth memorising:

```js
    const c = cos(turn), s = sin(turn);
    const vx = b.vx * c - b.vy * s;
    b.vy = b.vx * s + b.vy * c;
    b.vx = vx;
```

(The same rotation fans one ember into three for the multi-ball capsule.)

### Two ways to move a pan

A mouse and a button are different kinds of thing, and `paddle.js` treats them differently on purpose.

The **mouse** is a position. The pan *is* the pointer: `paddle.cx = pad.mx`, with no smoothing and no top speed. Any easing here
feels like stirring treacle, because your hand already did the easing.

A **button** is only on or off, so the pan needs a run-up. It gains `ACCEL` (0.55) a frame up to `TOP` (4.2), so a single tap
moves it half a pixel and a held button is at full speed in eight frames. Letting go keeps 60% of the speed each frame (`BRAKE`),
which stops it in about five. And turning round drops the old speed at once
([here](open:ricochet/paddle.js?find=turning%20round)), so the pan never slides the wrong way first.

`input.js` folds all of it into one `pad` object, and whoever was used last is in charge. Nothing else in the game calls
`btn()` to play. [Input as intent](design-loop.md#input-as-intent) explains why that is worth the extra file.

## Bricks as data

Open `data/bricks.json`. One line per kind:

```js
  {"ch":"~","name":"ice floe","hint":"DRIFTS","hp":1,"tiles":[82],"score":20,"need":true,"move":0.35,"dust":[34,36,37]},
  {"ch":"%","name":"frostvine","hint":"GROWS BACK","hp":1,"tiles":[84],"score":5,"need":false,"regen":9,"dust":[83,84,85]},
```

`ch` is the character that stands for it in a level. `hp` is how many hits it takes, and `tiles` is one picture per remaining
hit, so cracks appear by themselves. `need` says whether the bed counts as cleared without it. The rest are *words that switch
behaviour on*: `solid`, `explosive`, `move`, `regen`, `key`, `locked`, `gift`.

`bricks.js` gives each word its meaning, in one place each. `move` is in
[`drift()`](open:ricochet/bricks.js?find=function%20drift). `regen` starts a countdown when the brick breaks, and
[`regrow()`](open:ricochet/bricks.js?find=function%20regrow) brings it back unless an ember is sitting there. `key` and `locked`
meet in `unlock()`. Because the words are independent, a new brick that only mixes existing words is one line of data and no
code. This is **data-driven design**, and [Facts belong in tables](design-worlds.md#facts-belong-in-tables) makes the case for
it.

### Levels as text

A bed is rows of 13 characters:

```js
    { "name": "LOCK AND KEY", "tip": "BREAK THE GOLD KEY STONE TO OPEN THE LOCKS", "rows": [
      "......K......",
      ".............",
      ".LLLLLLLLLLL.",
      ".L111111111L.",
      ".L1?11111?1L.",
      ".L111111111L.",
      ".LLLLLLLLLLL." ] },
```

You can *see* the level. [`loadBricks`](open:ricochet/bricks.js?find=export%20function%20loadBricks) walks the rows and looks
each character up. **To add a bed**, open one of the `data/levels-*.json` files, copy a level, and change its rows. Nothing else
needs to know: the title screen, the counter and the ending all count the levels they find
([levels.js](open:ricochet/levels.js?find=TO%20ADD%20A%20BED)).

The 24 beds follow a curve you can read off the names. Each zone opens with one new idea in a gentle setting (bed 7 is floes
and nothing else), mixes it with the old ones, and ends on an exam or a boss. The ember's starting speed creeps up by 0.035 a
bed and *steps down* at each new zone, because a new zone brings a new brick to learn.
[Pacing](design-worlds.md#pacing) is the page on that shape.

### Chain reactions: a flood fill

When a firepot breaks, every firepot touching it goes too, and every one touching those. Finding "everything connected to this
one" is a **flood fill**: keep a queue; take one out, look at its neighbours, add the ones that qualify and have not been seen;
stop when the queue is empty ([explode.js](open:ricochet/explode.js?find=export%20function%20lightFuse)).

```js
  for (let i = 0; i < queue.length; i++) {     // the queue grows while we walk it
    const b = queue[i];
    fuses.push({ b, t: 1 + b.step * BEAT });
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      for (const n of cellAt(b.col + dc, b.row + dr)) {
        if (!n.alive || !n.def.explosive || n.lit) continue;
        n.lit = true;
        n.step = b.step + 1;
        queue.push(n);
      }
    }
  }
```

`n.lit` is the "seen" mark. Leave it out and two neighbouring pots add each other to the queue for ever.

The fill happens all at once, on the tick the first pot breaks. But each pot remembers its `step`, how many pots from the start
it was, and its blast waits `step * BEAT` ticks. So you *see* the fire run along the row, though the game knew the whole chain
from the first moment. Deciding everything now and showing it later is a useful split: the rules stay simple and the show can
be as slow as you like.

```demo title="A flood fill, shown one ring at a time"
// Click a pot (or move with the arrows and press A). Everything joined to it goes, ring by ring.
const BEAT = 6;             // frames between rings. Try 0, and 20.
const COLS = 14, ROWS = 8, S = 16;
const grid = [];
const fuses = [];
let cx = 3, cy = 3;

function fill() {
  for (let i = 0; i < COLS * ROWS; i++) grid[i] = { pot: (i * 7 + flr(i / COLS) * 3) % 5 < 3, lit: false, gone: false };
}
fill();
const at = (c, r) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? null : grid[r * COLS + c]);

function light(c0, r0) {
  const start = at(c0, r0);
  if (!start || !start.pot || start.lit) return;
  const queue = [{ c: c0, r: r0, step: 0 }];
  start.lit = true;                               // the seen-it mark
  for (let i = 0; i < queue.length; i++) {        // the queue grows while we walk it
    const q = queue[i];
    fuses.push({ cell: at(q.c, q.r), t: q.step * BEAT, x: q.c, y: q.r });
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = at(q.c + dc, q.r + dr);
      if (!n || !n.pot || n.lit) continue;
      n.lit = true;
      queue.push({ c: q.c + dc, r: q.r + dr, step: q.step + 1 });
    }
  }
}

function update() {
  const m = mouse();
  if (m.inside) { cx = flr((m.x - 8) / S); cy = flr((m.y - 20) / S); }
  cx = clamp(cx + (btnp("right") ? 1 : 0) - (btnp("left") ? 1 : 0), 0, COLS - 1);
  cy = clamp(cy + (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0), 0, ROWS - 1);
  if (btnp("a") || mbtnp()) light(cx, cy);
  if (btnp("b")) { fill(); fuses.length = 0; }
  for (const f of fuses) if (f.t-- === 0) { f.cell.gone = true; burst(8 + f.x * S + 8, 20 + f.y * S + 8, [6, 5, 4], 8); }
}

function draw() {
  cls(1);
  grid.forEach((g, i) => {
    const x = 8 + (i % COLS) * S, y = 20 + flr(i / COLS) * S;
    if (g.pot && !g.gone) rectfill(x + 1, y + 1, S - 2, S - 2, g.lit && frame() % 6 < 3 ? 2 : 5);
    else rect(x + 1, y + 1, S - 2, S - 2, 15);
  });
  rect(8 + cx * S, 20 + cy * S, S, S, 6);
  print("A OR CLICK: LIGHT ONE     B: FILL AGAIN", 4, 4, 2);
  print("WAITING TO GO OFF: " + fuses.filter((f) => f.t >= 0).length, 4, 152, 3);
}
```

[Finding a path](design-paths.md#finding-a-path) uses the same flood for a different purpose.

## Capsules as data

A capsule is a row too:

```js
  {"id":"wide","name":"WIDE PAN","hint":"A WIDER PAN","tile":96,"secs":18,"weight":5,"colour":9},
```

Catching one sets a timer under its `id`. That is nearly all `powerups.js` does. The rest of the game never hears "a capsule was
caught". Each place that cares asks a question at the moment it matters:

- the pan asks [`has('wide')`](open:ricochet/paddle.js?find=has('wide'%29) when it works out how wide to be;
- an ember asks [`has('pierce')`](open:ricochet/balls.js?find=has('pierce'%29%20?%203%20:%201) when it hits a brick;
- the clock is told `has('slow') ? SLOW : 1` once a tick.

This is why the seventh capsule did not touch the first six. The two that happen once (three embers, a spare ember) have
`secs: 0` and a function in a small table called `NOW`. The one that needs tidying up (sap, which must let go of what it holds)
has a function in `AFTER`.

`weight` is how often each turns up. [`weighted()`](open:ricochet/rng.js?find=export%20function%20weighted) adds the weights,
rolls a number up to the total, and walks the list subtracting until it goes below zero.
[Weighted choices](design-numbers.md#weighted-choices) has a demo of exactly that. The roll comes from a seeded generator, not
`rnd()`, so the same bed on the same try drops the same capsules. That is what makes the game testable:
[Seeds](design-numbers.md#seeds-random-but-the-same-every-time).

## Bosses: a moving target that fights back

Beds 12 and 24 have no bricks you must break. They have a boss, which is a box that moves, plus a **state machine**
([boss.js](open:ricochet/boss.js?find=export%20function%20tickBoss)): `enter`, then `glide` and `tell` taking turns, and
`dying`.

`tell` is the important one. Before every move the boss stops, pulls a face and shakes for 45 ticks. A player hit by something
they were warned about blames themselves; one hit without warning blames the game.
[Telegraphing](design-brains.md#telegraphing) is the page on it.

The moves are a table of three small functions, and *which* moves a boss has is data:

```js
  {"id":"owl","name":"THE RIME OWL","hp":10,"tile":128,"speed":0.55,"rest":150,"tell":45,"moves":["aim"],"rage":{"speed":0.85,"rest":110,"moves":["aim","fan"]}},
```

At half health, `rage` is laid over the top: `boss.now = { ...boss.def, ...boss.def.rage }`. The same boss, some numbers swapped.
Moves come round in order rather than at random, so a player can learn the rhythm.

How does it fight back *fairly*? An icicle does not cost an ember. It
[shrinks the pan](open:ricochet/boss.js?find=fights%20back,%20but%20fairly) for five seconds. The player is punished with
difficulty, not with loss, and can recover by playing well.

## Game feel

Everything in `fx.js` could be deleted without changing a rule. The game would play the same and feel dead.
[Game feel](design-feel.md) is the long version; these are the five used here.

**Pitch that rises with the combo.** Every brick plays a note with `sound()`, which takes a note *number*, so "one higher" is
just the next entry in a list ([comboNote](open:ricochet/fx.js?find=export%20function%20comboNote)). The list is a pentatonic
scale, in which no two notes clash, so any run of them sounds like a tune. A saved sound effect could not do this: its pitch is
fixed. Channel 4 is kept for it alone. [Sound, on the frame](design-feel.md#sound-on-the-frame).

**Hit-stop on the last brick.** `clock.freeze = HIT_STOP` holds the world for 24 frames (the clock again), with a white flash
and a big burst. The flash fades in `drawFx`, which runs every frame, so it keeps moving while the world does not.
[Hit-stop](design-feel.md#hit-stop).

**Shake scaled by speed.** `(speed - 1.6) * 0.9` pixels, and nothing at all under half a pixel. On bed 1 there is no shake. By
the time an ember is at 3 pixels a tick every break gives a small kick. Shake that is always on stops meaning anything.
[Screen shake](design-feel.md#screen-shake).

**Trails.** Each ember remembers its last seven positions and draws them smaller and darker
([drawBalls](open:ricochet/balls.js?find=the%20tail:%20older%20places)).

**Squash.** When an ember lands, the pan's `squash` drops to as low as 0.35 and a tween springs it back with the `"back"` ease,
which overshoots. Faster ember, deeper dip. [Squash and stretch](design-feel.md#squash-and-stretch).

## The physics lab

The lab is on the title menu. It is a scene with four pages, and a page is an object with `name`, `hint()`, `init()`,
`update()` and `draw()`. [Scenes](design-loop.md#scenes-one-game-several-screens) covers the idea.

The first page is not a copy of the game. It calls the same `startLevel()`, `tick()` and `drawWorld()` as `scenes/play.js`, on
a small bed of stone and vines (vines grow back, so there is always something to hit), with `debug.on` set and a dial on
`clock.gear`. That is why `world.js` exists: the bed had to be something two scenes could own.

The overlay ([debug.js](open:ricochet/debug.js?find=export%20function%20drawDebug)) draws the velocity as a yellow arrow, the
swept path as dots (`castPath` follows the same `firstHit` through three bounces), each surface's normal as a green line (pink
for a corner), and the grid cells searched as a purple box. `mark()` returns at once when the overlay is off, so it costs
nothing in play. The same overlay is on SELECT in the real game.

Build your debug view early. It is the cheapest way to find physics bugs, and it turns into teaching material for free.
[Debugging helpers](code-editor.md#debugging-helpers) lists `log()`, `watch()` and `hitbox()`.

## Things to try

Each of these was applied to the real game and played by a script before it was written down. They go from one number to a new
system.

1. **A wilder pan.** In `steer.js` change `MAX_ANGLE` from `1.05` to `1.3` and `STEEPEST` from `1.25` to `1.45`. The ends of
   the pan now throw the ember nearly flat. Notice `MIN_RISE` quietly stops it going *completely* flat.
2. **A slower fuse.** In `explode.js` change `BEAT` from `5` to `14`, then play bed 11 ("Powder Trail"). Then try `0`: the same
   chain, no show.
3. **Raining capsules.** In `powerups.js` change `DROP_CHANCE` to `0.6` and `MAX_DROPS` to `8`. This is how you test capsules
   without waiting for luck.
4. **Your own bed.** In `data/levels-1-gate.json`, copy the first level, give it a new `name`, and draw your own `rows` (13
   characters each, `.` for nothing). It appears in the game in the place you put it.
5. **A new brick with no code.** Add a line to `data/bricks.json`:
   `{"ch":"G","name":"glacier","hint":"DRIFTS, THREE HITS","hp":3,"tiles":[74,72,70],"score":40,"need":true,"move":0.2,"dust":[34,36,37]},`
   and put a few `G` in a bed with empty cells either side. It drifts *and* takes three hits, because `move` and `hp` never knew
   about each other. It turns up on the how-to-play page by itself.
6. **A new capsule.** Add `{"id":"heavy","name":"HEAVY EMBER","hint":"TWO HITS A TOUCH","tile":106,"secs":12,"weight":3,"colour":3},`
   to `data/powerups.json`. Then in `balls.js`, in `respond()`, change `has('pierce') ? 3 : 1` to
   `has('pierce') ? 3 : has('heavy') ? 2 : 1`. One row and one line.
7. **A new boss move.** In `boss.js` add to `MOVES`:
   `rain() { for (let i = -2; i <= 2; i++) icicles.push({ x: mid() + i * 14, y: boss.y + boss.h, vx: 0, vy: 1 + abs(i) * 0.2 }); },`
   then add `"rain"` to the owl's `moves` in `data/bosses.json`. Jump to bed 12 from the title's "continue" line to see it.
8. **A new system: a safety net.** Make a capsule that saves one ember. Add
   `{"id":"net","name":"SAFETY NET","hint":"ONE FREE SAVE","tile":96,"secs":20,"weight":3,"colour":7},` to the data. In
   `collide.js` add `const NET = { x: 16, y: 156, w: 208, h: 4, net: true };`, import `has` and `timers` from `./powerups.js`,
   and in `solidsIn` add `if (has('net')) near.push(NET);`. In `balls.js`, in `respond()`, before the reflect, add
   `if (what.net) timers.net = 1;` (import `timers`), so the net is used up by the bounce. Draw it in `drawPaddle`:
   `if (has('net')) rectfill(16, 156, 208, 2, 7);`. Because everything an ember hits is a box, a new solid is four lines.
9. **Harder: gravity.** In `balls.js`, at the top of the loop in `stepBall`, add `b.vy += 0.01;`. Watch what `lively()` does to
   it: the speed is put back after every bounce, so gravity only bends the path between bounces. Decide whether you like that,
   and if not, which of `lively`'s three rules has to change.

## How I would take this further

- **A level editor scene.** A cursor on the 13 by 12 grid that cycles the character under it, and `save()` to keep the result.
  `loadBricks` already takes rows of text, so the editor only has to produce them.
- **Embers that bounce off each other.** Circle against circle is easier than circle against box, and the grid would hold
  embers as happily as bricks.
- **Angled bricks.** `reflect` already takes any normal. What is missing is a swept test against a slanted edge.
- **A third boss** that moves along a path instead of a line, and a zone of its own.
- **Ghost replays.** The world is deterministic given the pan's position each frame, so a best run could be stored as a list of
  numbers and played back.

## What I would do differently

- **The pan is not in the tick.** That is right for feel, but it means a replay must record the pan every *frame* and line it
  up with ticks. If replays had been planned from the start I would have sampled the pan once per tick too.
- **`tiles` are numbers in the data.** `"tiles":[74,72,70]` means nothing to a reader. Names looked up in a table would be
  kinder, at the cost of one more file.
- **Bricks keep `col` and `row` from birth.** A floe's `col` goes stale as it drifts. Nothing reads it for floes today, but it
  is a trap for the next person who adds a drifting firepot. Either update it or do not store it.
- **The lab came last.** It should have come second. Every bug in "What went wrong" would have been found sooner with the
  overlay already drawn.

## What to read next

- [Walls and floors](design-walls.md) for tile maps, where `move()` does this work for you.
- [Collisions: did they touch?](design-collisions.md) for the other shape pairs.
- [Game feel](design-feel.md) for everything `fx.js` only touches on.
- [Tutorial: how Hollowlight is built](tutorial-hollowlight.md) for a bigger game built on the same habits: data in tables,
  shared objects in `state.js`, one file per idea.
