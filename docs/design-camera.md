# Game design: the camera

As soon as a world is bigger than the screen, something has to decide which part of it you see. That something is the camera.

A good camera is invisible. Nobody finishes a game and says "what a lovely camera". But a bad one is felt at once: you cannot see
where you are going, the view lurches about, or you feel faintly seasick. Most of the difference is a line or two of code.

This page needs `lerp` and `clamp` from the maths pages ([moving and aiming](design-math.md), and
[blending, chance and grids](design-numbers.md)).

## What a camera is

The camera is just two numbers: the world position of the screen's top-left corner. Calling `camera(x, y)` tells the console to
subtract those numbers from everything you draw afterwards. A tree at world position 500 is drawn at screen position 500 minus
the camera's x.

Two habits to start with.

**Reset it for the HUD.** Call `camera()` with nothing in it before drawing the score and hearts, or they will scroll away with
the world.

**Think in world positions.** Your hero, enemies and coins all keep world coordinates. Only the camera knows about the screen.
Nothing else in the game should ever need to.

To put the hero in the middle of the screen, the camera's corner must be half a screen to the left of the hero:

```js
cam.x = hero.x - W / 2;
```

And to stop the camera showing the emptiness beyond the edges of the world, `clamp` it:

```js
cam.x = clamp(cam.x, 0, WORLD - W);
```

`WORLD - W`, not `WORLD`, because the camera's x is its *left* edge. When the left edge is one screen short of the end, the right
edge is exactly at the end.

## Locked, or smooth

The simplest camera is **locked**: every frame, put the hero dead centre. It is honest and it never lags. It is also rigid. Every
tiny movement of the hero moves the whole world, which is tiring to watch.

A **smooth** camera chases the place it wants to be, covering a fraction of the gap each frame. That is
[smoothing with lerp](design-numbers.md#smoothing-chase-the-target-by-a-fraction), and it is one changed line:

```js
cam.x = lerp(cam.x, target, 0.1);
```

```demo title="Locked or smooth"
// LEFT / RIGHT run along a long world. A switches the camera.
// The strip at the bottom is the whole world; the box is what you can see.
const WORLD = 720;           // the world's width in pixels (the screen is 240)
const SMOOTH = 0.1;          // the fraction of the gap closed each frame. Try 0.03, and 0.5.

const hero = { x: 60 };
const cam = { x: 0 };
let smooth = true;

function update() {
  if (btnp("a")) smooth = !smooth;
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 2.2, 8, WORLD - 8);
  const target = clamp(hero.x - W / 2, 0, WORLD - W);     // hero in the middle, but never past the ends
  cam.x = smooth ? lerp(cam.x, target, SMOOTH) : target;
}

function draw() {
  cls(10);
  camera(flr(cam.x), 0);                           // from here on, everything is in WORLD positions
  rectfill(0, 110, WORLD, 50, 8);
  for (let x = 0; x <= WORLD; x += 40) {
    const tall = 14 + (x * 7) % 40;
    rectfill(x, 110 - tall, 10, tall, 15);
    print("" + x, x, 114, 2);
  }
  rectfill(hero.x - 5, 96, 10, 14, 6);
  camera();                                        // back to screen positions for the HUD
  print(smooth ? "SMOOTH CAMERA" : "LOCKED CAMERA", 4, 4, 2);
  print("A: SWITCH    HERO X " + flr(hero.x) + "   CAMERA X " + flr(cam.x), 4, 12, 3);
  rect(20, 146, 202, 8, 2);
  rect(20 + cam.x / WORLD * 200, 146, W / WORLD * 200 + 2, 8, 6);
  pset(21 + hero.x / WORLD * 200, 150, 6);
}
```

Run to either end of the world and the camera stops while the hero carries on to the edge. That is the `clamp`.

How smooth? A fraction near 0.1 feels soft and still keeps up. Much lower and a fast hero can outrun the view and leave the
screen, which is the one thing a camera must never allow. Orbit Garden uses 0.08 for a drifting ship:
[see it in scenes/play.js](open:orbit/scenes/play.js?find=follow).

Note `flr(cam.x)` in the demo. A smooth camera spends most of its time at fractions of a pixel, and if the world is drawn from a
fractional corner, different things round in different directions and the picture shimmers. Rounding the camera once, where you
use it, keeps everything locked together.

## Looking ahead

With the hero in the centre, half the screen shows where you have been. That half is wasted. What you need to see is what is
coming.

So aim the camera **ahead of the hero**, in the direction they face. And because flipping the view the instant the hero turns
round would be horrible, let the amount of lead glide across.

```js
cam.lead = lerp(cam.lead, hero.face * LOOK_AHEAD, 0.04);     // a slow swing
cam.x = lerp(cam.x, hero.x - W / 2 + cam.lead, 0.25);        // a quick follow
```

Two smoothings with different speeds: a quick one keeps up with the hero, and a lazy one swings the view round.

```demo title="Looking ahead"
// Run right, then turn and run left. Watch where the hero sits on the screen.
// A switches the look-ahead off.
const LOOK_AHEAD = 50;       // pixels of extra view in front of the hero
const SWING = 0.04;          // how quickly the lead changes sides
const WORLD = 720;

const hero = { x: 200, face: 1 };
const cam = { x: 80, lead: 0 };
let ahead = true;

function update() {
  if (btnp("a")) ahead = !ahead;
  const dir = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  if (dir !== 0) hero.face = dir;
  hero.x = clamp(hero.x + dir * 2.2, 8, WORLD - 8);
  cam.lead = lerp(cam.lead, ahead ? hero.face * LOOK_AHEAD : 0, SWING);
  cam.x = lerp(cam.x, clamp(hero.x - W / 2 + cam.lead, 0, WORLD - W), 0.25);
}

function draw() {
  cls(10);
  camera(flr(cam.x), 0);
  rectfill(0, 110, WORLD, 50, 8);
  for (let x = 0; x <= WORLD; x += 40) {
    const tall = 14 + (x * 7) % 40;
    rectfill(x, 110 - tall, 10, tall, 15);
  }
  rectfill(hero.x - 5, 96, 10, 14, 6);
  rectfill(hero.x + hero.face * 5 - 1, 99, 3, 3, 1);     // an eye, so you can see which way it faces
  camera();
  line(W / 2, 20, W / 2, 28, 3);                         // the middle of the screen
  const sx = hero.x - cam.x;
  print(ahead ? "LOOKING AHEAD" : "HERO IN THE MIDDLE", 4, 4, 2);
  print("ROOM IN FRONT OF THE HERO: " + flr(hero.face > 0 ? W - sx : sx) + " PIXELS", 4, 12, 6);
}
```

With look-ahead on, the hero sits behind the centre and there is more room in front. That room is reaction time, handed to the
player for nothing.

This is Skyline Courier's camera, almost line for line: [see it in camera.js](open:skyline/camera.js?find=LOOK_AHEAD). Orbit
Garden leads by the ship's *velocity* instead of its facing, so the faster you fly the further ahead you see:
[see it in scenes/play.js](open:orbit/scenes/play.js?find=ship.vx%20*%2012).

## A dead zone

Some heroes fidget. They dodge back and forth, hop on the spot, nudge left and right to line up a jump. A camera that follows
every twitch makes the whole world twitch.

A **dead zone** is a box in the middle of the screen where the hero can move freely and the camera does nothing at all. Only
when the hero pushes against the edge of the box does the camera move, and then only by enough to keep them inside.

```js
const sx = hero.x - cam.x;                                   // where the hero is ON SCREEN
if (sx > W / 2 + ZONE) cam.x = hero.x - (W / 2 + ZONE);      // pushing the right edge
if (sx < W / 2 - ZONE) cam.x = hero.x - (W / 2 - ZONE);      // pushing the left edge
```

```demo title="A dead zone"
// Wiggle left and right inside the two lines: the world holds still.
// Push past a line and the camera comes with you.
const ZONE = 36;             // half the width of the still area. Try 0, and 90.
const WORLD = 720;

const hero = { x: 200 };
const cam = { x: 80 };

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 2.2, 8, WORLD - 8);
  const sx = hero.x - cam.x;                              // the hero's place on the screen
  if (sx > W / 2 + ZONE) cam.x = hero.x - (W / 2 + ZONE);
  if (sx < W / 2 - ZONE) cam.x = hero.x - (W / 2 - ZONE);
  cam.x = clamp(cam.x, 0, WORLD - W);
}

function draw() {
  cls(10);
  camera(flr(cam.x), 0);
  rectfill(0, 110, WORLD, 50, 8);
  for (let x = 0; x <= WORLD; x += 40) {
    const tall = 14 + (x * 7) % 40;
    rectfill(x, 110 - tall, 10, tall, 15);
    print("" + x, x, 114, 2);
  }
  rectfill(hero.x - 5, 96, 10, 14, 6);
  camera();
  line(W / 2 - ZONE, 24, W / 2 - ZONE, 110, 2);           // the edges of the dead zone
  line(W / 2 + ZONE, 24, W / 2 + ZONE, 110, 2);
  const sx = hero.x - cam.x;
  const pushing = sx >= W / 2 + ZONE - 1 || sx <= W / 2 - ZONE + 1;
  print(pushing ? "PUSHING THE EDGE: THE CAMERA MOVES" : "INSIDE THE ZONE: THE CAMERA RESTS", 4, 4, pushing ? 6 : 7);
  print("CAMERA X " + flr(cam.x), 4, 12, 3);
}
```

Dead zones and look-ahead pull in opposite directions: one says "do not move", the other says "show more ahead". Pick by game.
A fast runner wants look-ahead. A careful explorer or a top-down fighter, who changes direction constantly, wants a dead zone.

## Up and down in a platformer

A platformer hero jumps all the time. If the camera follows the hero's height exactly, the whole world bobs up and down with
every hop. On a small screen that is hard on the eyes.

The classic answer: **only follow height when the hero lands**. The camera remembers the height of the last ground the hero
stood on, and aims at that. Jump on the spot and nothing moves. Land on a higher ledge and the view glides up to it.

```demo title="Follow the ground, not the jump"
// LEFT / RIGHT run, A jumps. Climb the steps. B switches between
// following every jump and following only where you land.
const STEP_WIDE = 100, STEP_HIGH = 28;       // the world is a staircase
const GRAVITY = 0.25, JUMP_SPEED = 4.4;

const hero = { x: 30, y: 140, vy: 0, ground: true, floorY: 140 };
const cam = { x: 0, y: 0 };
let landings = true;

const groundY = (x) => 140 - flr(x / STEP_WIDE) * STEP_HIGH;     // the height of the floor at x

function update() {
  if (btnp("b")) landings = !landings;
  const nx = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 1.6, 6, 594);
  if (groundY(nx) >= hero.y - 0.5) hero.x = nx;               // a step higher than the feet is a wall
  if (hero.ground && btnp("a")) { hero.vy = -JUMP_SPEED; hero.ground = false; }
  if (hero.ground && groundY(hero.x) > hero.y) hero.ground = false;      // walked off a step
  if (!hero.ground) {
    hero.vy += GRAVITY;
    hero.y += hero.vy;
    if (hero.y >= groundY(hero.x)) { hero.y = groundY(hero.x); hero.vy = 0; hero.ground = true; }
  }
  if (hero.ground) hero.floorY = hero.y;                      // remember the last ground stood on
  const aimY = (landings ? hero.floorY : hero.y) - 110;
  cam.x = lerp(cam.x, clamp(hero.x - W / 2, 0, 600 - W), 0.2);
  cam.y = lerp(cam.y, aimY, 0.1);
}

function draw() {
  cls(10);
  camera(flr(cam.x), flr(cam.y));
  for (let x = 0; x < 600; x += STEP_WIDE) {
    rectfill(x, groundY(x), STEP_WIDE, 300, 8);
    rectfill(x + 40, groundY(x) - 30, 6, 30, 13);             // a post on each step
    circfill(x + 43, groundY(x) - 34, 9, 7);
  }
  rectfill(hero.x - 5, hero.y - 14, 10, 14, 6);
  camera();
  print(landings ? "CAMERA FOLLOWS WHERE YOU LAND" : "CAMERA FOLLOWS EVERY JUMP", 4, 4, landings ? 7 : 4);
  print("B: SWITCH", 4, 12, 2);
}
```

One addition makes it complete. If the hero falls a long way, far below the last ground, the camera must give up waiting and
follow, or the hero drops out of the bottom of the screen. A vertical dead zone does that: "follow the landing height, unless
the hero is about to leave the screen".

Skyline Courier avoids the question altogether. Its level is exactly one screen tall, so the camera never moves up or down at
all: [see it in camera.js](open:skyline/camera.js?find=mapw). That is a perfectly good answer. Designing the level to suit a
simple camera is often easier than building a clever camera.

## Showing two things at once

Sometimes the hero is not the only thing worth looking at. A boss, a door that just opened, the place a thrown bomb will land.
Aim the camera at a point **between** the hero and the other thing, and both stay in view.

```js
const focus = lerp(hero.x, boss.x, 0.4);      // 0 = all hero, 1 = all boss
```

```demo title="Two things in frame"
// Walk toward the big thing on the right. When you are near enough,
// the camera starts to share the screen between you and it.
const NOTICE = 190;          // how near the hero must be before the camera shares
const SHARE = 0.45;          // how far toward the other thing it looks (0 to 1)
const WORLD = 720;

const hero = { x: 60 };
const boss = { x: 520 };
const cam = { x: 0 };
let sharing = false;

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * 2.2, 8, WORLD - 8);
  sharing = abs(boss.x - hero.x) < NOTICE;
  const focus = sharing ? lerp(hero.x, boss.x, SHARE) : hero.x;     // what the camera centres on
  cam.x = lerp(cam.x, clamp(focus - W / 2, 0, WORLD - W), 0.06);
}

function draw() {
  cls(10);
  camera(flr(cam.x), 0);
  rectfill(0, 110, WORLD, 50, 8);
  for (let x = 0; x <= WORLD; x += 40) rectfill(x, 100 - (x * 7) % 30, 8, 10 + (x * 7) % 30, 15);
  circfill(boss.x, 80 + sin(t() * 2) * 4, 22, 4);
  circfill(boss.x - 8, 74 + sin(t() * 2) * 4, 4, 2);
  circfill(boss.x + 8, 74 + sin(t() * 2) * 4, 4, 2);
  rectfill(hero.x - 5, 96, 10, 14, 6);
  camera();
  print(sharing ? "SHARING THE SCREEN" : "FOLLOWING THE HERO", 4, 4, sharing ? 6 : 2);
  print("DISTANCE TO THE BIG THING: " + flr(abs(boss.x - hero.x)), 4, 12, 3);
}
```

The camera's smoothing does the rest: when the boss comes into range, the view eases across instead of cutting.

The same trick points a camera at a place for a moment. To show the player a gate opening, set the focus to the gate for a
second, then give it back. The smooth follow turns that into a little pan there and back, with no extra code.

## A camera checklist

- **The hero is always on screen.** Whatever else happens. Test at top speed, and falling.
- **The view stops at the edges of the world.** `clamp` every time you set the camera.
- **More room ahead than behind**, in games with a clear direction.
- **Small movements do not move the world.** A dead zone, or following only landings.
- **Round the camera** to whole pixels when you use it.
- **The HUD does not scroll or shake.** `camera()` before drawing it.
- **Rooms smaller than the screen are centred**, not scrolled. If the map is narrower than 240 pixels, `WORLD - W` is negative
  and `clamp` misbehaves, so check for that case.

[Screen shake](design-feel.md#screen-shake) is a camera effect too: a small random offset added on top of wherever the camera
already is. And [Worlds](design-worlds.md#rooms-or-scrolling) looks at the other choice altogether: a camera that does not
follow, but jumps from room to room.

## What to read next

- [Game feel](design-feel.md): shake, flashes and the rest of the feedback toolkit.
- [Worlds](design-worlds.md): parallax, rooms, and what the camera is looking at.
- [Tutorial: Skyline Courier](tutorial-skyline.md) for a camera in a finished game.
