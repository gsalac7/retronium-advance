# Game design: the jump

The jump is the most carefully tuned few lines in any platformer. Players press that button thousands of times, and they feel
every frame of it.

This page builds a jump from nothing. First the sums, starting from the two things you actually care about: how high, and how
long. Then the tricks that good platformers add on top, most of which are small lies told in the player's favour.

You will want [Physics](design-physics.md) first, for velocity and gravity. If you would rather build a jump with your
own hands, step by step with the game running as you type, do the [Lily Leap build-along](build-lily-leap.md).

## Start from what you want

In [Physics](design-physics.md#gravity) a jump was two numbers: a `GRAVITY` and a starting speed upward. They work, but they are
awkward to tune. Change the gravity to make the jump snappier and the height changes too. You end up nudging both numbers back
and forth.

It is far nicer to choose the two things you can *see*:

- **the height** of the jump, in pixels (so you know which ledges can be reached), and
- **the time to the top**, in frames (so you know how snappy it feels),

and let the computer work out the gravity and the speed. Here is how, one step at a time.

**Step 1.** On the way up, gravity takes `g` off the speed every frame. The hero starts with speed `v` and reaches the top when
the speed has run out. If that takes `T` frames:

```js
v = g * T
```

**Step 2.** The speed falls steadily from `v` at the start to 0 at the top. So the *average* speed on the way up is half of `v`.
Distance is average speed times time:

```js
h = (v / 2) * T
```

**Step 3.** Turn Step 2 round to get the speed from the height and the time:

```js
v = 2 * h / T
```

**Step 4.** Put that into Step 1 to get the gravity:

```js
g = v / T = 2 * h / (T * T)
```

That is the whole derivation. Two lines of code:

```js
const GRAVITY    = 2 * JUMP_HEIGHT / (TIME_TO_TOP * TIME_TO_TOP);
const JUMP_SPEED = 2 * JUMP_HEIGHT / TIME_TO_TOP;
```

```demo title="A jump from two numbers"
// A jumps. LEFT and RIGHT walk. The pink line is the height you asked for.
const JUMP_HEIGHT = 40;      // pixels
const TIME_TO_TOP = 20;      // frames (60 frames is one second)

const GRAVITY = 2 * JUMP_HEIGHT / (TIME_TO_TOP * TIME_TO_TOP);
const JUMP_SPEED = 2 * JUMP_HEIGHT / TIME_TO_TOP;
const FLOOR = 138;

const hero = { x: 120, y: FLOOR, vy: 0, ground: true };     // y is the hero's FEET
let air = 0, top = FLOOR, gotHeight = 0, gotFrames = 0;

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1.5 : 0) - (btn("left") ? 1.5 : 0)), 8, W - 8);
  if (hero.ground && btnp("a")) { hero.vy = -JUMP_SPEED; hero.ground = false; air = 0; top = FLOOR; }
  if (hero.ground) return;
  hero.vy += GRAVITY;
  hero.y += hero.vy;
  air++;
  if (hero.y < top) { top = hero.y; gotHeight = FLOOR - top; gotFrames = air; }
  if (hero.y >= FLOOR) { hero.y = FLOOR; hero.vy = 0; hero.ground = true; }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  line(0, FLOOR - JUMP_HEIGHT, W, FLOOR - JUMP_HEIGHT, 12);
  rectfill(hero.x - 5, hero.y - 12, 10, 12, 6);
  print("WANTED: " + JUMP_HEIGHT + " PIXELS HIGH IN " + TIME_TO_TOP + " FRAMES", 4, 4, 12);
  print("SO GRAVITY = " + flr(GRAVITY * 1000) / 1000 + "   JUMP SPEED = " + flr(JUMP_SPEED * 100) / 100, 4, 12, 2);
  print("LAST JUMP: " + flr(gotHeight * 10) / 10 + " PIXELS IN " + gotFrames + " FRAMES", 4, 24, 6);
  print("A: JUMP", 4, 150, 3);
}
```

Try `TIME_TO_TOP = 12` for a sharp, heavy jump, and `36` for a jump on the moon. The height stays where you put it.

> **Why is the real jump a pixel or two short?** The four steps above imagine a perfectly smooth curve. The game moves in 60
> small straight steps a second, and loses a little at each one. The shortfall is half of one frame's jump speed, so 2 pixels
> here. If a ledge must be reachable, do not make it exactly as high as the jump. Leave a few pixels spare, which you should do
> anyway to be kind to the player.

Skyline Courier wrote its two numbers by hand, with a note of what they come to: [see it in hero.js](open:skyline/hero.js?find=JUMP%20=).

## Tap for a hop, hold for a leap

A fixed jump is fine, but the classic platformers let the player choose the height by how long the button is held. It sounds like
it needs a lot of code. It needs one line.

When the button is **let go** while the hero is still rising fast, cut the upward speed down to a small value:

```js
if (btnr("a") && hero.vy < -CUT) hero.vy = -CUT;
```

The hero does not stop dead, which would look like hitting a ceiling. It keeps a little upward speed and tips over smoothly.

```demo title="Tap for a hop, hold for a leap"
// Tap A quickly. Then hold it. The dots trace each jump.
const JUMP_HEIGHT = 56, TIME_TO_TOP = 24;
const CUT = 1.2;             // upward speed left after letting go early. Try 0, and 3.

const GRAVITY = 2 * JUMP_HEIGHT / (TIME_TO_TOP * TIME_TO_TOP);
const JUMP_SPEED = 2 * JUMP_HEIGHT / TIME_TO_TOP;
const FLOOR = 138;

const hero = { x: 30, y: FLOOR, vy: 0, ground: true };
let trail = [], got = 0, cutAt = null;

function update() {
  if (hero.ground && btnp("a")) { hero.vy = -JUMP_SPEED; hero.ground = false; trail = []; got = 0; cutAt = null; }
  if (hero.ground) return;
  if (btnr("a") && hero.vy < -CUT) {         // let go on the way up: cut the jump short
    hero.vy = -CUT;
    cutAt = { x: hero.x, y: hero.y };
  }
  hero.vy += GRAVITY;
  hero.y += hero.vy;
  hero.x += 1.4;                             // drift right, so the jump draws its own shape
  if (hero.x > W - 10) hero.x = 20;
  trail.push({ x: hero.x, y: hero.y });
  got = max(got, FLOOR - hero.y);
  if (hero.y >= FLOOR) { hero.y = FLOOR; hero.vy = 0; hero.ground = true; }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  line(0, FLOOR - JUMP_HEIGHT, W, FLOOR - JUMP_HEIGHT, 15);
  for (const p of trail) pset(p.x, p.y - 6, 3);
  if (cutAt) { circ(cutAt.x, cutAt.y - 6, 4, 4); print("LET GO", cutAt.x + 8, cutAt.y - 8, 4); }
  rectfill(hero.x - 5, hero.y - 12, 10, 12, 6);
  print("TAP A: A HOP.   HOLD A: A LEAP.", 4, 4, 2);
  print("THIS JUMP: " + flr(got) + " OF " + JUMP_HEIGHT + " PIXELS", 4, 12, 6);
}
```

Skyline Courier's jump is cut in exactly this way: [see it in hero.js](open:skyline/hero.js?find=btnr).

## A heavier fall

Real things take as long to fall as they took to rise. In a game that often feels floaty: the hero hangs about on the way down
when the player wants to be back on the ground and moving.

A common fix is to use **more gravity when falling than when rising**. The jump goes up as designed and comes down faster.

```js
hero.vy += hero.vy > 0 ? GRAVITY * FALL_WEIGHT : GRAVITY;
```

```demo title="A heavier fall"
// A makes both jump. Green falls with the same gravity it rose with.
// Orange falls with more. Same height, less hanging about.
const JUMP_HEIGHT = 48, TIME_TO_TOP = 24;
const FALL_WEIGHT = 2.2;     // how many times stronger gravity is on the way down

const GRAVITY = 2 * JUMP_HEIGHT / (TIME_TO_TOP * TIME_TO_TOP);
const JUMP_SPEED = 2 * JUMP_HEIGHT / TIME_TO_TOP;
const FLOOR = 138;

const plain = { x: 70, weight: 1, c: 7 };
const heavy = { x: 170, weight: FALL_WEIGHT, c: 5 };
const both = [plain, heavy];

function init() { for (const h of both) Object.assign(h, { y: FLOOR, vy: 0, ground: true, air: 0, last: 0, trail: [] }); }

function update() {
  const go = btnp("a") && plain.ground && heavy.ground;
  for (const h of both) {
    if (go) { h.vy = -JUMP_SPEED; h.ground = false; h.air = 0; h.trail = []; }
    if (h.ground) continue;
    h.vy += h.vy > 0 ? GRAVITY * h.weight : GRAVITY;      // falling? more gravity
    h.y += h.vy;
    h.air++;
    h.trail.push(h.y);
    if (h.y >= FLOOR) { h.y = FLOOR; h.vy = 0; h.ground = true; h.last = h.air; }
  }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  for (const h of both) {
    h.trail.forEach((y, i) => pset(h.x - 30 + i, y - 6, 3));    // height over time: the jump's shape
    rectfill(h.x - 5, h.y - 12, 10, 12, h.c);
    print("FALL WEIGHT " + h.weight, h.x - 30, 30, h.c);
    print("IN THE AIR " + h.last + " FRAMES", h.x - 36, 38, 2);
  }
  print("A: BOTH JUMP", 4, 4, 2);
}
```

The curve on the right is lopsided: a slow, readable rise and a quick drop. Start around 1.5 to 2.5. Remember to
[cap the falling speed](design-physics.md#terminal-speed) as well, because heavier gravity reaches silly speeds sooner.

## Running: speeding up and slowing down

The jump is only half of how a platformer hero moves. The run matters as much, and it follows the pattern from
[Physics](design-physics.md#friction-and-drag): the buttons push, friction stops, and the speed is capped.

```js
const want = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
if (want !== 0) vx = clamp(vx + want * PUSH, -RUN, RUN);
else vx = abs(vx) <= GRIP ? 0 : vx - sgn(vx) * GRIP;
```

There is one extra knob: **how much control the hero has in the air**. Real people have none. Platformer heroes nearly always
have a lot, because steering a jump is fun, and missing a ledge with no way to correct is not.

```demo title="Running and air control"
// LEFT / RIGHT run. A jumps. The bar is your sideways speed.
const RUN = 1.8;             // top speed
const PUSH = 0.2;            // speed gained per frame on the ground
const GRIP = 0.25;           // speed lost per frame when you let go
const AIR = 0.5;             // how much of PUSH and GRIP you get in the air. Try 0, and 1.

const GRAVITY = 0.25, JUMP_SPEED = 4.5, FLOOR = 138;
const hero = { x: 120, y: FLOOR, vx: 0, vy: 0, ground: true };

function update() {
  const want = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  const control = hero.ground ? 1 : AIR;
  if (want !== 0) hero.vx = clamp(hero.vx + want * PUSH * control, -RUN, RUN);
  else hero.vx = abs(hero.vx) <= GRIP * control ? 0 : hero.vx - sgn(hero.vx) * GRIP * control;

  if (hero.ground && btnp("a")) { hero.vy = -JUMP_SPEED; hero.ground = false; }
  if (!hero.ground) hero.vy += GRAVITY;
  hero.x += hero.vx;
  hero.y += hero.vy;
  if (hero.y >= FLOOR) { hero.y = FLOOR; hero.vy = 0; hero.ground = true; }
  if (hero.x < 6) { hero.x = 6; hero.vx = 0; }
  if (hero.x > W - 6) { hero.x = W - 6; hero.vx = 0; }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  rectfill(hero.x - 5, hero.y - 12, 10, 12, hero.ground ? 6 : 5);
  rect(70, 20, 101, 7, 2);                       // the speed bar: middle is standing still
  line(120, 18, 120, 28, 2);
  rectfill(120, 21, hero.vx / RUN * 50, 5, 6);
  print("SIDEWAYS SPEED " + flr(hero.vx * 100) / 100, 4, 4, 2);
  print(hero.ground ? "ON THE GROUND: FULL CONTROL" : "IN THE AIR: " + AIR * 100 + "% CONTROL", 4, 32, hero.ground ? 7 : 5);
}
```

With `AIR = 0` a jump is a commitment: wherever you were heading, you go. With `AIR = 1` the hero turns in mid-air as sharply as
on the ground. Skyline Courier uses full control in the air, with its `PUSH` and `GRIP`:
[see it in hero.js](open:skyline/hero.js?find=want%20*%20PUSH).

## How far can it jump?

Once the jump and the run are fixed, the longest gap the hero can clear is fixed too, and you can work it out before drawing a
single level.

The hero is in the air for the time up plus the time down. With the same gravity both ways that is `2 * TIME_TO_TOP` frames. All
that time it can travel sideways at up to `RUN` pixels a frame:

```js
const FAR = RUN * 2 * TIME_TO_TOP;      // the longest jump, in pixels
```

This number is a level designer's ruler. A gap of half of it is easy. Three quarters is a proper jump. Nine tenths is a
challenge. Anything over it is a wall.

```demo title="Measure the gap"
// Run with RIGHT and jump the gap with A. The ruler shows the longest
// possible jump. Change GAP until it is only just possible.
const GAP = 60;              // pixels of nothing between the two roofs
const RUN = 1.6;
const JUMP_HEIGHT = 36, TIME_TO_TOP = 20;

const GRAVITY = 2 * JUMP_HEIGHT / (TIME_TO_TOP * TIME_TO_TOP);
const JUMP_SPEED = 2 * JUMP_HEIGHT / TIME_TO_TOP;
const FAR = RUN * 2 * TIME_TO_TOP;
const FLOOR = 120, EDGE = 80;          // the left roof ends at EDGE

const hero = { x: 20, y: FLOOR, vy: 0, ground: true };
let cleared = 0, fell = 0;

const overRoof = (x) => x < EDGE || x >= EDGE + GAP;

function update() {
  hero.x += ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * RUN;
  hero.x = max(6, hero.x);
  if (hero.ground && btnp("a")) { hero.vy = -JUMP_SPEED; hero.ground = false; }
  if (hero.ground && !overRoof(hero.x)) hero.ground = false;         // walked off the edge
  if (!hero.ground) {
    const before = hero.y;
    hero.vy += GRAVITY;
    hero.y += hero.vy;
    // land only if the feet came down THROUGH the roof line, over a roof
    if (before <= FLOOR && hero.y >= FLOOR && overRoof(hero.x)) { hero.y = FLOOR; hero.vy = 0; hero.ground = true; }
  }
  if (hero.y > H + 20) { fell++; Object.assign(hero, { x: 20, y: FLOOR, vy: 0, ground: true }); }
  if (hero.x > W + 6) { cleared++; hero.x = 20; }
}

function draw() {
  cls(10);
  rectfill(0, FLOOR, EDGE, H - FLOOR, 15);
  rectfill(EDGE + GAP, FLOOR, W, H - FLOOR, 15);
  line(EDGE, FLOOR + 12, EDGE + FAR, FLOOR + 12, 6);           // the ruler
  line(EDGE + FAR, FLOOR + 8, EDGE + FAR, FLOOR + 16, 6);
  print("LONGEST JUMP " + flr(FAR), EDGE + 4, FLOOR + 18, 6);
  rectfill(hero.x - 5, hero.y - 12, 10, 12, 6);
  print("GAP " + GAP + " PIXELS = " + flr(GAP / FAR * 100) + "% OF THE LONGEST JUMP", 4, 4, 2);
  print("CLEARED " + cleared + "    FELL " + fell, 4, 12, 2);
}
```

Two things make the real limit a little different from the ruler. The hero's box has width, so its back foot can still be on the
roof when its middle is past the edge. And a [variable jump](#tap-for-a-hop-hold-for-a-leap) is shorter when the button is let
go early. Test your hardest jumps by hand, every time.

## Small kindnesses: coyote time and jump buffering

Here are two jumps that fail in a strictly fair game.

- The player runs along a roof, presses jump at the very edge, and the hero just falls. The press came one frame *after* the feet
  left the roof. To the player it looked like they were still on it.
- The player is falling toward the ground and presses jump just before landing, ready to bounce straight off. Nothing happens.
  The press came one frame *before* the feet touched down.

In both cases the game is right and the player feels cheated. So good platformers bend the rules, by a few frames, in the
player's favour.

**Coyote time**: for a few frames after leaving the ground, a jump is still allowed. (It is named after the cartoon coyote who
runs off a cliff and does not fall until he looks down.)

**Jump buffering**: a jump press is remembered for a few frames. If the hero lands while it is still remembered, it jumps at once.

Both are the same shape of code. Instead of asking "is the hero on the ground *now*?" and "was jump pressed *now*?", count the
frames *since* each was last true:

```js
sinceGround = onGround ? 0 : sinceGround + 1;
sincePress  = btnp("a") ? 0 : sincePress + 1;

if (sincePress <= KIND && sinceGround <= KIND) {
  vy = -JUMP_SPEED;
  sincePress = sinceGround = 99;       // used up: do not jump again from the same press
}
```

```demo title="Coyote time and jump buffering"
// Run off the edge and press A a moment late. Or press A just before
// you land. B switches the kindness off, so you can feel the difference.
const KIND = 6;              // frames of forgiveness, each way

const GRAVITY = 0.25, JUMP_SPEED = 4.2, RUN = 1.5, FLOOR = 120;
const hero = { x: 30, y: FLOOR, vy: 0, ground: true };
let sinceGround = 0, sincePress = 99, kind = true, note = "", noteTime = 0;

const overRoof = (x) => x < 100 || x >= 150;

function update() {
  if (btnp("b")) kind = !kind;
  const allow = kind ? KIND : 0;
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * RUN, 6, W - 6);
  if (hero.ground && !overRoof(hero.x)) hero.ground = false;

  sinceGround = hero.ground ? 0 : sinceGround + 1;
  sincePress = btnp("a") ? 0 : sincePress + 1;
  if (sincePress <= allow && sinceGround <= allow) {
    if (sinceGround > 0) { note = "COYOTE TIME: " + sinceGround + " FRAMES LATE"; noteTime = 90; }
    else if (sincePress > 0) { note = "BUFFERED: " + sincePress + " FRAMES EARLY"; noteTime = 90; }
    hero.vy = -JUMP_SPEED;
    hero.ground = false;
    sincePress = sinceGround = 99;
  }
  if (!hero.ground) {
    const before = hero.y;
    hero.vy += GRAVITY;
    hero.y += hero.vy;
    if (before <= FLOOR && hero.y >= FLOOR && overRoof(hero.x)) { hero.y = FLOOR; hero.vy = 0; hero.ground = true; }
  }
  if (hero.y > H + 20) Object.assign(hero, { x: 30, y: FLOOR, vy: 0, ground: true });
  if (noteTime > 0) noteTime--;
}

function draw() {
  cls(10);
  rectfill(0, FLOOR, 100, H - FLOOR, 15);
  rectfill(150, FLOOR, 90, H - FLOOR, 15);
  rectfill(hero.x - 5, hero.y - 12, 10, 12, sinceGround > 0 && sinceGround <= KIND && kind ? 12 : 6);
  print(kind ? "KIND: " + KIND + " FRAMES EACH WAY" : "STRICT: NO FORGIVENESS", 4, 4, kind ? 7 : 4);
  print("B: SWITCH", 180, 4, 3);
  print("FRAMES SINCE GROUND " + min(sinceGround, 99) + "    SINCE A " + min(sincePress, 99), 4, 12, 2);
  if (noteTime > 0) print(note, 4, 24, 6);
}
```

The hero turns pink for the few frames when it is in the air but may still jump. Six frames is a tenth of a second. Nobody
notices it is there. Everybody notices when it is not: the game feels stiff and unfair, and they cannot say why.

Skyline Courier calls the number `KIND`, and the code is almost word for word the fragment above:
[see it in hero.js](open:skyline/hero.js?find=sinceJumpPress%20%3C=). Hollowlight buffers its dodge roll the same way:
[see it in input.js](open:hollowlight/input.js?find=buffering). [Game feel](design-feel.md#forgiving-the-player) has more
kindnesses like these.

## A second jump in the air

A double jump is a counter. Landing fills it up. Each jump uses one.

```js
if (onGround) jumpsLeft = JUMPS;
if (btnp("a") && jumpsLeft > 0) { vy = -JUMP_SPEED; jumpsLeft--; }
```

Note that the second jump *sets* the speed. It does not add to it. Whatever the hero was doing, falling fast or still rising, it
now goes up at jump speed. That makes the second jump a rescue as well as a boost, and it is why double jumps feel so generous.

```demo title="Double jump"
// A jumps, and jumps again in the air. Change JUMPS to 1, or 5.
const JUMPS = 2;             // how many jumps before you must land

const GRAVITY = 0.22, JUMP_SPEED = 3.8, FLOOR = 138;
const hero = { x: 120, y: FLOOR, vy: 0, ground: true, left: JUMPS };

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1.5 : 0) - (btn("left") ? 1.5 : 0)), 6, W - 6);
  if (hero.ground) hero.left = JUMPS;                    // landing fills the counter
  if (btnp("a") && hero.left > 0) {
    hero.vy = -JUMP_SPEED;                               // SET the speed, do not add to it
    hero.left--;
    if (!hero.ground) burst(hero.x, hero.y, [2, 3, 15], 8, { angle: PI / 2, spread: 2, speed: 1 });   // a puff under the feet
    hero.ground = false;
  }
  if (!hero.ground) {
    hero.vy += GRAVITY;
    hero.y += hero.vy;
    if (hero.y >= FLOOR) { hero.y = FLOOR; hero.vy = 0; hero.ground = true; }
  }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  rectfill(hero.x - 5, hero.y - 12, 10, 12, 6);
  for (let i = 0; i < JUMPS; i++) {                      // one lamp for each jump
    circfill(10 + i * 12, 22, 4, i < hero.left ? 6 : 15);
    circ(10 + i * 12, 22, 4, 2);
  }
  print("A: JUMP, AND AGAIN IN THE AIR", 4, 4, 2);
  print("JUMPS LEFT " + hero.left, 4, 32, 6);
}
```

## Moving platforms

A platform that moves is easy to draw and surprisingly easy to get wrong. Stand on one that is sliding sideways and, with no
extra code, it slides out from under your feet. You have to walk to keep up, like a treadmill.

The fix: each frame, work out **how far the platform moved**, and move anything standing on it by the same amount.

```js
const dx = platform.x - platform.oldX;
if (hero.on === platform) hero.x += dx;
```

The hero needs to remember *which* platform it is standing on. Here that is `hero.on`.

```demo title="Moving platforms"
// LEFT / RIGHT walk, A jumps. B switches "carry the rider" off:
// stand still on the sliding platform and see what happens.
const GRAVITY = 0.25, JUMP_SPEED = 4.4;

const floor = { x: 0, y: 140, w: 240 };
const slider = { x: 60, y: 104, w: 44 };       // moves from side to side
const lift = { x: 180, y: 90, w: 40 };         // moves up and down
const platforms = [floor, slider, lift];
const hero = { x: 30, y: 140, vy: 0, on: floor };
let carry = true;

function update() {
  if (btnp("b")) carry = !carry;
  for (const p of platforms) { p.oldX = p.x; p.oldY = p.y; }
  slider.x = 70 + sin(t() * 1.2) * 50;
  lift.y = 96 + sin(t() * 0.9) * 30;

  if (hero.on) {                               // ride: move by however far the platform moved
    if (carry) hero.x += hero.on.x - hero.on.oldX;
    hero.y += hero.on.y - hero.on.oldY;
  }
  hero.x = clamp(hero.x + ((btn("right") ? 1.4 : 0) - (btn("left") ? 1.4 : 0)), 6, W - 6);
  if (hero.on && btnp("a")) { hero.vy = -JUMP_SPEED; hero.on = null; }
  if (hero.on && (hero.x < hero.on.x - 4 || hero.x > hero.on.x + hero.on.w + 4)) hero.on = null;   // walked off

  if (!hero.on) {
    const before = hero.y;
    hero.vy += GRAVITY;
    hero.y += hero.vy;
    for (const p of platforms) {               // land when the feet come down through a platform's top
      const over = hero.x >= p.x - 4 && hero.x <= p.x + p.w + 4;
      if (hero.vy > 0 && over && before <= p.oldY + 1 && hero.y >= p.y) { hero.y = p.y; hero.vy = 0; hero.on = p; }
    }
  }
}

function draw() {
  cls(1);
  for (const p of platforms) rectfill(p.x, p.y, p.w, 6, p === hero.on ? 9 : 15);
  rectfill(hero.x - 5, hero.y - 12, 10, 12, 6);
  print(carry ? "THE PLATFORM CARRIES YOU" : "NOT CARRIED: IT SLIDES AWAY", 4, 4, carry ? 7 : 4);
  print("B: SWITCH", 4, 12, 3);
}
```

Two details in that demo are worth a second look.

**The order.** Platforms move first, then riders are carried, then the hero's own movement happens. Do it in another order and
the hero lags one frame behind the platform, which shows as a jitter.

**The lift.** A platform going *down* would drop away from a hero who was simply left to fall after it, and the hero would
hop-fall-hop all the way. Carrying the rider down by the platform's own movement keeps the feet glued on.

What about jumping off a moving platform: should the hero keep the platform's sideways speed? In real life, yes. In games it is
a choice. Keeping it feels lively and makes long leaps possible. Dropping it is easier to control. Try both.

## A recipe to start from

If you want numbers to begin with, these make a pleasant, slightly snappy hero on this console's 240 by 160 screen with 8-pixel
tiles. They are close to what Skyline Courier ships with.

| Knob | Start with | Meaning |
|---|---|---|
| Jump height | 40 pixels | 5 tiles |
| Time to the top | 18 to 20 frames | about a third of a second |
| Fall weight | 1 to 2 | 1 is the same gravity both ways |
| Top falling speed | 5 pixels a frame | less than one tile, so nothing is skipped |
| Run speed | 1.7 pixels a frame | crosses the screen in a little over 2 seconds |
| Time to reach full run | 8 frames | `PUSH` about 0.2 |
| Jump cut | 1.5 | upward speed left after letting go early |
| Coyote time and jump buffer | 6 frames each | a tenth of a second |

Then change one number at a time, and play for a minute after each change. Your hands will tell you more than the sums.

## What to read next

- [Collisions](design-collisions.md): real floors, walls and ceilings made of tiles.
- [Game feel](design-feel.md): landing dust, squash and stretch, and a camera that looks where you are going.
- [Tutorial: Skyline Courier](tutorial-skyline.md) walks through a whole platformer that uses everything on this page.
