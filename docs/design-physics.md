# Game design: physics

"Physics" sounds like a subject for experts. In a game it is three lines of code, repeated every frame. Once you have those three
lines, gravity, friction, bouncing and springs are each one more line on top.

Game physics does not have to be true. It has to *feel* right, and very often the real numbers feel wrong: a real jump is too
floaty, a real ball bounces for too long. So treat everything on this page as a set of knobs. The demos put the knobs at the top
of each box. Turn them.

This page needs vectors (a pair of numbers, across and down) from [Maths for moving and aiming](design-math.md).
[The jump](design-jump.md) carries on from here with everything a platformer hero needs.

## Position, velocity, acceleration

Three words, and each one is "how fast the one before it changes".

- **Position** is where a thing is: `x`, `y`.
- **Velocity** is how much the position changes each frame: `vx`, `vy`. It is speed with a direction.
- **Acceleration** is how much the velocity changes each frame: `ax`, `ay`. A push.

And the whole of game physics is this, once a frame:

```js
vx += ax;   vy += ay;      // the push changes the velocity
x += vx;    y += vy;       // the velocity changes the position
```

Everything that follows is a different way of choosing `ax` and `ay`.

In the first demo the arrow keys do not move the puck. They *push* it. Let go and it keeps drifting, because nothing has changed
its velocity.

```demo title="Push, drift, coast"
// The arrow keys push the puck. Let go: it keeps going.
// Yellow arrow: velocity. Pink arrow: acceleration (the push). B: stop dead.
const PUSH = 0.05;          // acceleration while a key is held

const p = { x: 120, y: 84, vx: 0, vy: 0 };
let ax = 0, ay = 0;

function update() {
  ax = ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * PUSH;
  ay = ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * PUSH;
  if (btnp("b")) p.vx = p.vy = 0;
  p.vx += ax;               // 1. the push changes the velocity
  p.vy += ay;
  p.x += p.vx;              // 2. the velocity changes the position
  p.y += p.vy;
  if (p.x < 0) p.x += W; if (p.x > W) p.x -= W;      // wrap round the edges
  if (p.y < 24) p.y += H - 24; if (p.y > H) p.y -= H - 24;
}

function draw() {
  cls(1);
  line(p.x, p.y, p.x + p.vx * 12, p.y + p.vy * 12, 6);
  circfill(p.x + p.vx * 12, p.y + p.vy * 12, 1, 6);
  line(p.x, p.y, p.x + ax * 300, p.y + ay * 300, 12);
  circfill(p.x, p.y, 5, 9);
  print("ARROWS: PUSH     B: STOP", 4, 4, 2);
  print("VELOCITY " + flr(p.vx * 100) / 100 + ", " + flr(p.vy * 100) / 100, 4, 12, 6);
  print("PUSH " + ax + ", " + ay, 140, 12, 12);
}
```

That drifting is how a spaceship feels. Orbit Garden's ship is this demo with an angle added, so that the push goes wherever the
nose points: [see it in ship.js](open:orbit/ship.js?find=PUSH).

## Gravity

Gravity is the simplest acceleration there is: the same push, straight down, every frame, for ever.

```js
vy += GRAVITY;
y += vy;
```

Because the push never stops, the speed keeps growing. A falling thing covers a little more ground each frame than the frame
before. In the demo a dot is left behind every 6 frames, so you can see the gaps widen.

```demo title="Gravity"
// A drops the ball again. The dots are left every 6 frames:
// equal time between them, but more and more distance.
const GRAVITY = 0.12;       // added to the falling speed every frame
const FLOOR = 146;

let y = 26, vy = 0, frames = 0, landed = false;
const marks = [];

function drop() { y = 26; vy = 0; frames = 0; landed = false; marks.length = 0; }

function update() {
  if (btnp("a")) drop();
  if (landed) return;
  if (frames % 6 === 0) marks.push(y);
  vy += GRAVITY;            // gravity changes the speed...
  y += vy;                  // ...the speed changes the position
  frames++;
  if (y >= FLOOR) { y = FLOOR; landed = true; }
}

function draw() {
  cls(1);
  line(0, FLOOR + 5, W, FLOOR + 5, 3);
  for (const m of marks) circ(120, m, 4, 15);
  circfill(120, y, 4, 6);
  line(132, y, 132, y + vy * 6, 12);        // the speed, drawn as a line
  print("A: DROP AGAIN", 4, 4, 2);
  print("FRAME " + frames, 4, 20, 3);
  print("FALLING SPEED " + flr(vy * 100) / 100, 4, 28, 12);
  print(landed ? "LANDED AFTER " + frames + " FRAMES" : "", 4, 36, 6);
}
```

The speed after `n` frames is simply `n * GRAVITY`. The distance fallen grows with the *square* of the time: fall for twice as
long and you travel about four times as far. That is why a long fall feels so much more dangerous than a short one.

## Friction and drag

Without something to slow them down, things slide for ever. There are two common ways to slow them, and they feel different.

**Friction** takes away a fixed amount of speed each frame, until none is left:

```js
if (abs(vx) <= FRICTION) vx = 0;
else vx -= sgn(vx) * FRICTION;
```

`sgn(vx)` is 1 or -1: which way the thing is going. Friction always pushes the other way. The `if` matters: without it the speed
would step past zero and the thing would jitter back and forth.

**Drag** takes away a fixed *share* of the speed each frame:

```js
vx *= 0.95;        // keep 95%, lose 5%
```

Fast things lose a lot, slow things lose a little. Something with drag slows quickly at first and then glides for a long time.

```demo title="Friction and drag"
// A gives all three pucks the same shove.
const SHOVE = 5;
const FRICTION = 0.08;      // speed lost per frame (a fixed amount)
const DRAG = 0.96;          // share of speed kept per frame (a fixed fraction)

const pucks = [
  { name: "NOTHING SLOWS IT", y: 46, c: 3 },
  { name: "FRICTION: VX -= " + FRICTION, y: 86, c: 5 },
  { name: "DRAG: VX *= " + DRAG, y: 126, c: 9 },
];

function shove() { for (const p of pucks) { p.x = 16; p.vx = SHOVE; p.frames = 0; } }
function init() { shove(); }

function update() {
  if (btnp("a")) shove();
  const [free, rubbed, dragged] = pucks;
  rubbed.vx = abs(rubbed.vx) <= FRICTION ? 0 : rubbed.vx - sgn(rubbed.vx) * FRICTION;
  dragged.vx *= DRAG;
  for (const p of pucks) {
    p.x += p.vx;
    if (abs(p.vx) > 0.02) p.frames++;          // how long it kept moving
    if (p.x > W + 6) p.x = -6;
  }
}

function draw() {
  cls(1);
  print("A: SHOVE", 4, 4, 2);
  for (const p of pucks) {
    line(0, p.y + 7, W, p.y + 7, 15);
    circfill(p.x, p.y, 6, p.c);
    print(p.name, 4, p.y - 18, p.c);
    print("SPEED " + flr(p.vx * 100) / 100 + "   MOVED FOR " + p.frames + " FRAMES", 100, p.y - 18, 2);
  }
}
```

Which to use? Friction feels like feet on the ground: a clear stop. Drag feels like air, water or ice: a long tail. Skyline
Courier's hero stops with friction, which it calls `GRIP`: [see it in hero.js](open:skyline/hero.js?find=GRIP). Orbit Garden's
ship drifts with drag: [see it in ship.js](open:orbit/ship.js?find=0.985).

## Terminal speed

Gravity keeps adding speed. Left alone, a long fall ends at a silly speed, and fast things are hard to see and
[skip through floors](design-walls.md#tunnelling). So falling needs a top speed. There are two ways, and they are the same
two tools as before.

**A cap.** Just refuse to go faster: `vy = min(vy + GRAVITY, MAX_FALL)`. Simple, and you choose the number directly.

**Drag.** Lose a share of the speed every frame. At some speed, the share you lose equals the gravity you gain, and the speed
settles there by itself. That is what "terminal speed" means for a real skydiver.

With `vy += GRAVITY` and then `vy *= KEEP`, the speed settles where one frame changes nothing:

```js
(v + GRAVITY) * KEEP = v
// so:
v = GRAVITY * KEEP / (1 - KEEP)
```

```demo title="Terminal speed"
// Three things fall for 3 seconds. The graph is their speed over time.
const GRAVITY = 0.15;
const MAX_FALL = 4;         // the cap
const KEEP = 0.96;          // drag: the share of speed kept each frame

const FRAMES = 180;
const SCALE = 5;            // pixels of graph per unit of speed

function speedAt(kind, n) {         // work out the speed after n frames
  let v = 0;
  for (let i = 0; i < n; i++) {
    v += GRAVITY;
    if (kind === "cap") v = min(v, MAX_FALL);
    if (kind === "drag") v *= KEEP;
  }
  return v;
}

function draw() {
  cls(1);
  const gx = 30, gy = 146, now = frame() % FRAMES;
  line(gx, gy, gx + FRAMES, gy, 15);
  line(gx, gy, gx, 20, 15);
  const kinds = [["none", 3], ["cap", 6], ["drag", 9]];
  for (const [kind, c] of kinds) {
    let v = 0;
    for (let n = 0; n < FRAMES; n++) {          // the same sum as speedAt, one frame at a time
      v += GRAVITY;
      if (kind === "cap") v = min(v, MAX_FALL);
      if (kind === "drag") v *= KEEP;
      if (gy - v * SCALE > 20) pset(gx + n, gy - v * SCALE, c);
    }
    const y = gy - speedAt(kind, now) * SCALE;
    if (y > 20) circfill(gx + now, y, 2, c);
  }
  print("NO LIMIT: " + flr(speedAt("none", now) * 10) / 10, 40, 24, 3);
  print("CAPPED AT " + MAX_FALL + ": " + flr(speedAt("cap", now) * 10) / 10, 40, 34, 6);
  print("DRAG " + KEEP + ": " + flr(speedAt("drag", now) * 10) / 10, 40, 44, 9);
  print("  SETTLES AT " + flr(GRAVITY * KEEP / (1 - KEEP) * 10) / 10, 40, 52, 9);
  print("SPEED", 4, 20, 2);
  print("TIME", 196, 150, 2);
}

function update() {}
```

Most platformers use the cap. It is one `min()`, and the number is easy to tune: [see it in Skyline Courier's
hero.js](open:skyline/hero.js?find=GRAVITY,%205).

## Bouncing

A ball hits the floor moving down. To bounce, it must leave moving up. So flip the sign of the downward speed:

```js
if (y > FLOOR) {
  y = FLOOR;              // put it back on the surface
  vy = -vy * BOUNCE;      // turn round, and keep only part of the speed
}
```

`BOUNCE` is a number from 0 to 1 that says how much speed survives. Physicists call it *restitution*. At 1 the ball bounces for
ever. At 0 it lands like a bag of sand. A wall is the same thing with `vx`.

Do not skip the first line. If the ball is left a little way inside the floor, the next frame may find it *still* inside, flip
its speed again, and trap it there, buzzing.

```demo title="Bouncing"
// A throws the ball again. The marks show how high each bounce reached.
const GRAVITY = 0.2;
const BOUNCE = 0.75;        // share of speed kept after hitting something. Try 1, and 0.3.
const FLOOR = 140, RADIUS = 5;

const ball = { x: 30, y: 40, vx: 1.6, vy: 0 };
const peaks = [];

function update() {
  if (btnp("a")) { Object.assign(ball, { x: 30, y: 40, vx: 1 + rnd(2), vy: 0 }); peaks.length = 0; }
  const wasRising = ball.vy < 0;
  ball.vy += GRAVITY;
  ball.x += ball.vx;
  ball.y += ball.vy;
  if (wasRising && ball.vy >= 0 && peaks.length < 12) peaks.push({ x: ball.x, y: ball.y });   // the top of a bounce
  if (ball.y > FLOOR - RADIUS) {            // the floor
    ball.y = FLOOR - RADIUS;                // back onto the surface
    ball.vy = -ball.vy * BOUNCE;
    ball.vx *= 0.98;                        // the floor rubs a little speed off, too
    if (abs(ball.vy) < GRAVITY * 2) ball.vy = 0;     // too small to see: rest
  }
  if (ball.x > W - RADIUS) { ball.x = W - RADIUS; ball.vx = -ball.vx * BOUNCE; }   // the walls
  if (ball.x < RADIUS) { ball.x = RADIUS; ball.vx = -ball.vx * BOUNCE; }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  for (const p of peaks) line(p.x - 4, p.y - RADIUS, p.x + 4, p.y - RADIUS, 12);
  circfill(ball.x, ball.y, RADIUS, 6);
  print("A: THROW AGAIN", 4, 4, 2);
  print("BOUNCE = " + BOUNCE + ":  EACH BOUNCE KEEPS " + flr(BOUNCE * BOUNCE * 100) + "% OF THE HEIGHT", 4, 12, 12);
}
```

A small surprise: with `BOUNCE = 0.75` each bounce is not 75% as high as the last, but about 56%. Height depends on the *square*
of the speed, and 0.75 times 0.75 is 0.56.

The "rest" line is there for a reason. Gravity adds a little speed every frame even when the ball is lying on the floor, so
without it the ball would tremble for ever.

Orbit Garden has soft walls round its garden that keep half the speed: [see it in ship.js](open:orbit/ship.js?find=soft%20walls).
Hollowlight's sparks can bounce off walls, and it has a neat way to find out which way a wall faces:
[see it in shots.js](open:hollowlight/shots.js?find=BOUNCE).

## Springs

A spring pulls a thing toward a resting place, and **the further away it is, the harder it pulls**. That is the whole rule:

```js
v += (target - x) * STIFFNESS;    // pull toward the target, harder when far
v *= DAMPING;                     // lose some speed, or it would swing for ever
x += v;
```

It is two lines more than smoothing with `lerp`, and the difference is that a spring has a velocity. So it can overshoot, swing
back and settle. That little overshoot is what makes things feel rubbery and alive.

```demo title="A spring"
// The ball is tied to the cross by a spring. Move the mouse,
// or wait and the cross will jump about by itself.
const STIFFNESS = 0.06;     // how hard the spring pulls. Try 0.2, and 0.01.
const DAMPING = 0.9;        // share of speed kept each frame. Try 0.98, and 0.6.

const ball = { x: 120, y: 80, vx: 0, vy: 0 };
let goal = { x: 120, y: 80 };
const trail = [];

function update() {
  const m = mouse();
  if (m.inside) goal = m;
  else if (frame() % 90 === 0) goal = { x: 30 + rnd(180), y: 40 + rnd(100) };
  ball.vx += (goal.x - ball.x) * STIFFNESS;      // the pull, across
  ball.vy += (goal.y - ball.y) * STIFFNESS;      // the pull, down
  ball.vx *= DAMPING;
  ball.vy *= DAMPING;
  ball.x += ball.vx;
  ball.y += ball.vy;
  trail.push({ x: ball.x, y: ball.y });
  if (trail.length > 50) trail.shift();
}

function draw() {
  cls(1);
  for (const p of trail) pset(p.x, p.y, 15);
  line(goal.x, goal.y, ball.x, ball.y, 3);
  line(goal.x - 4, goal.y, goal.x + 4, goal.y, 2);
  line(goal.x, goal.y - 4, goal.x, goal.y + 4, 2);
  circfill(ball.x, ball.y, 6, 12);
  print("STIFFNESS " + STIFFNESS + "    DAMPING " + DAMPING, 4, 4, 2);
  print("PULL THIS FRAME " + flr(dist(goal.x, goal.y, ball.x, ball.y) * STIFFNESS * 100) / 100, 4, 12, 6);
}
```

The two numbers work against each other. High stiffness and high damping (close to 1) gives a wild wobble. Low damping (0.6 or
so) kills the wobble and you get a firm, quick follow. Springs are good for cameras, for a tail or a cape that follows a
character, for a score that wobbles when it goes up, and for anything that should squash when it lands.

When the wobble has a clear start and end, there is a shortcut: `tween()` with the `"elastic"` or `"back"` curve gives a
ready-made spring shape. Orbit Garden's planet wobbles that way when it is hit:
[see it in planet.js](open:orbit/planet.js?find=elastic).

## Throwing things

A thrown ball is nothing new. Give it a starting velocity, then let gravity do the rest. The curve it follows is called an
**arc**, and it comes for free from the same three lines.

The starting velocity comes from an angle and a strength, using `cos` and `sin`:

```js
ball.vx = cos(angle) * POWER;
ball.vy = sin(angle) * POWER;      // an angle pointing up gives a minus vy
```

Because the motion is so simple, you can also **look into the future**: run the same sums in a loop, without moving the real
ball, and draw where it would go. That is how games draw an aiming line.

```demo title="A cannon and its arc"
// UP / DOWN: aim.   LEFT / RIGHT: power.   A: fire.
// The dots are the future: the same physics, run ahead of time.
const GRAVITY = 0.08;
const GROUND = 140;

let angle = -0.8, power = 3.2;         // minus is up
const balls = [];
const from = { x: 24, y: GROUND - 6 };

function update() {
  if (btn("up")) angle -= 0.02;
  if (btn("down")) angle += 0.02;
  if (btn("left")) power -= 0.03;
  if (btn("right")) power += 0.03;
  angle = clamp(angle, -1.5, 0);
  power = clamp(power, 1, 5);
  if (btnp("a")) balls.push({ x: from.x, y: from.y, vx: cos(angle) * power, vy: sin(angle) * power });
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    b.vy += GRAVITY;
    b.x += b.vx;
    b.y += b.vy;
    if (b.y > GROUND) { burst(b.x, GROUND, [6, 5, 4], 8); balls.splice(i, 1); }
  }
}

function draw() {
  cls(10);
  rectfill(0, GROUND, W, H - GROUND, 8);
  // the preview: a pretend ball, stepped forward 200 frames
  let x = from.x, y = from.y, vx = cos(angle) * power, vy = sin(angle) * power;
  for (let n = 0; n < 200 && y <= GROUND; n++) {
    vy += GRAVITY; x += vx; y += vy;
    if (n % 5 === 0) pset(x, y, 2);
  }
  circ(x, GROUND, 3, 4);                                   // where it will land
  line(from.x, from.y, from.x + cos(angle) * 12, from.y + sin(angle) * 12, 2);
  circfill(from.x, from.y, 5, 15);
  for (const b of balls) circfill(b.x, b.y, 2, 6);
  print("UP/DOWN: AIM   LEFT/RIGHT: POWER   A: FIRE", 4, 4, 2);
  print("ANGLE " + flr(-angle * 180 / PI) + " DEGREES   POWER " + flr(power * 10) / 10, 4, 12, 6);
}
```

Try 45 degrees: on flat ground that angle throws furthest. Aim higher and the ball hangs in the air longer but lands nearer.

### Landing on a chosen spot

An enemy that lobs bombs wants the opposite question answered. Not "where will this throw land?" but "how must I throw to land
*there*?".

Pick how long the flight should take, say `N` frames. Across is easy. There is no push sideways, so the ball needs to cover the
gap in `N` equal steps:

```js
vx = (target.x - x) / N;
```

Down is the same idea, with gravity to allow for. Over `N` frames gravity alone drags the ball down by
`GRAVITY * N * (N + 1) / 2` pixels. (That is `1 + 2 + 3 + ... + N` lots of gravity, one more each frame.) So throw upward by
enough to cancel that, on top of the real gap:

```js
vy = (target.y - y - GRAVITY * N * (N + 1) / 2) / N;
```

```demo title="Lob it exactly there"
// The thrower lobs at the mouse (or at a wandering target).
// Every throw takes FLIGHT frames and lands on the cross.
const GRAVITY = 0.1;
const FLIGHT = 60;          // frames in the air. Try 30 for a flat throw, 100 for a high one.
const EVERY = 40;           // frames between throws

const thrower = { x: 24, y: 130 };
const bombs = [];
let goal = { x: 180, y: 120 };

function update() {
  const m = mouse();
  goal = m.inside ? { x: m.x, y: m.y } : { x: 150 + cos(t() * 0.7) * 70, y: 100 + sin(t()) * 40 };
  if (frame() % EVERY === 0) {
    const N = FLIGHT;
    bombs.push({
      x: thrower.x, y: thrower.y, left: N, tx: goal.x, ty: goal.y,
      vx: (goal.x - thrower.x) / N,
      vy: (goal.y - thrower.y - GRAVITY * N * (N + 1) / 2) / N,
    });
  }
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i];
    b.vy += GRAVITY;
    b.x += b.vx;
    b.y += b.vy;
    if (--b.left <= 0) { burst(b.x, b.y, [6, 5, 4], 10); bombs.splice(i, 1); }
  }
}

function draw() {
  cls(1);
  for (const b of bombs) {
    line(b.tx - 3, b.ty - 3, b.tx + 3, b.ty + 3, 4);      // where this one was aimed
    line(b.tx - 3, b.ty + 3, b.tx + 3, b.ty - 3, 4);
    circfill(b.x, b.y, 3, 5);
  }
  rectfill(thrower.x - 5, thrower.y - 5, 10, 10, 9);
  circ(goal.x, goal.y, 5, 2);
  print("EVERY THROW TAKES " + FLIGHT + " FRAMES AND LANDS ON ITS CROSS", 4, 4, 2);
}
```

There is a cheat that is often good enough, and Hollowlight's sootpot uses it. Slide the bomb in a straight line with `lerp`, and
add a hump made of half a sine wave to its height. No velocity at all:
[see it in sootpot.js](open:hollowlight/enemies/sootpot.js?find=sin(p).

## Knockback

When something is hit, throwing it backwards tells the player three things at once: you were hit, from which side, and how hard.

The recipe has three parts.

1. **Direction.** The arrow from whatever hit you, to you, [normalised](design-math.md#why-diagonals-are-faster-and-the-fix).
2. **A shove.** Set the velocity to that direction times a strength.
3. **A moment without control.** For a few frames the player's buttons are ignored, or they would simply walk back in.

Then friction or drag brings the shove to a stop.

```demo title="Knockback"
// Walk into the spinning bumper with the arrow keys.
const KNOCK = 4;            // the speed of the shove
const STUN = 14;            // frames without control
const SLOW = 0.86;          // drag on the shove
const WALK = 1.2;

const hero = { x: 60, y: 84, kx: 0, ky: 0, stun: 0 };
const bumper = { x: 120, y: 84, r: 14 };

function update() {
  if (hero.stun > 0) hero.stun--;
  else {                                         // only steer when not stunned
    hero.x += ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * WALK;
    hero.y += ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * WALK;
  }
  hero.x += hero.kx;                             // the shove, slowing down
  hero.y += hero.ky;
  hero.kx *= SLOW;
  hero.ky *= SLOW;
  hero.x = clamp(hero.x, 6, W - 6);
  hero.y = clamp(hero.y, 26, H - 6);

  const far = dist(bumper.x, bumper.y, hero.x, hero.y);
  if (far < bumper.r + 5 && hero.stun === 0) {
    const nx = (hero.x - bumper.x) / (far || 1);     // direction: away from the bumper, length 1
    const ny = (hero.y - bumper.y) / (far || 1);
    hero.kx = nx * KNOCK;
    hero.ky = ny * KNOCK;
    hero.stun = STUN;
    shake(3, 8);
    burst(hero.x, hero.y, [2, 6, 5], 8);
  }
}

function draw() {
  cls(1);
  for (let i = 0; i < 4; i++) {
    const a = t() * 3 + i * PI / 2;
    line(bumper.x, bumper.y, bumper.x + cos(a) * bumper.r, bumper.y + sin(a) * bumper.r, 5);
  }
  circ(bumper.x, bumper.y, bumper.r, 4);
  rectfill(hero.x - 5, hero.y - 5, 10, 10, hero.stun > 0 && frame() % 4 < 2 ? 2 : 9);
  line(hero.x, hero.y, hero.x + hero.kx * 6, hero.y + hero.ky * 6, 6);
  print("WALK INTO THE BUMPER", 4, 4, 2);
  print(hero.stun > 0 ? "NO CONTROL FOR " + hero.stun : "YOU HAVE CONTROL", 4, 12, hero.stun > 0 ? 4 : 7);
}
```

In a platformer the shove usually goes sideways and a little *up*, whatever the true direction. A small hop reads much better
than a slide. Skyline Courier does that when a pigeon hits the courier: [see it in hero.js](open:skyline/hero.js?find=hero.stun%20=).
Hollowlight keeps the shove in its own pair of numbers, `kx` and `ky`, just like the demo:
[see it in player.js](open:hollowlight/player.js?find=knocked).

## Moving from above: acceleration and grip

A top-down hero (a role-playing game, a twin-stick shooter) can move in the simplest way: hold a key, move at full speed; let go,
stop at once. That is crisp and it suits a lot of games.

Adding acceleration makes a body feel like it has weight. The buttons choose a *push*, friction slows you when you let go, and
the speed is capped. Turn the friction down and the same code is an ice level.

```demo title="Weight and ice"
// Arrows move. A switches between firm ground and ice.
const PUSH = 0.25;          // speed gained per frame while a key is held
const TOP = 2;              // top speed
const GRIP = 0.2;           // speed lost per frame with no key held, on firm ground
const ICE_GRIP = 0.015;     // ...and on ice

const hero = { x: 120, y: 90, vx: 0, vy: 0 };
let ice = false;

function update() {
  if (btnp("a")) ice = !ice;
  let ix = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);
  let iy = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);
  if (ix && iy) { ix *= 0.7071; iy *= 0.7071; }          // diagonals are not faster
  const push = ice ? PUSH * 0.2 : PUSH;                  // ice gives little to push against
  hero.vx += ix * push;
  hero.vy += iy * push;

  let speed = sqrt(hero.vx * hero.vx + hero.vy * hero.vy);
  if (speed > 0) {
    let wanted = min(speed, TOP);                                        // the cap
    if (!ix && !iy) wanted = max(0, wanted - (ice ? ICE_GRIP : GRIP));   // friction, when coasting
    hero.vx *= wanted / speed;                           // keep the direction, change the length
    hero.vy *= wanted / speed;
    speed = wanted;
  }
  hero.x += hero.vx;
  hero.y += hero.vy;
  if (hero.x < 6 || hero.x > W - 6) { hero.vx = -hero.vx * 0.5; hero.x = clamp(hero.x, 6, W - 6); }
  if (hero.y < 30 || hero.y > H - 6) { hero.vy = -hero.vy * 0.5; hero.y = clamp(hero.y, 30, H - 6); }
}

function draw() {
  cls(ice ? 9 : 8);
  line(hero.x, hero.y, hero.x + hero.vx * 10, hero.y + hero.vy * 10, 2);
  circfill(hero.x, hero.y, 5, ice ? 2 : 6);
  print(ice ? "ICE: LITTLE GRIP" : "FIRM GROUND", 4, 4, 2);
  print("A: SWITCH", 4, 12, 2);
  print("SPEED " + flr(sqrt(hero.vx * hero.vx + hero.vy * hero.vy) * 100) / 100 + " OF " + TOP, 4, 20, 1);
}
```

The line `hero.vx *= wanted / speed` is a handy trick. To change how *long* a vector is without changing where it points,
multiply both parts by "the length I want, divided by the length it has".

How much weight is right? Less than you think. Reaching top speed in 6 to 10 frames feels responsive and still has body. A
quarter of a second or more starts to feel like steering a boat, which is perfect if the hero *is* a boat.

## Why the step never changes

The three lines of physics are an approximation. Real things move smoothly. Ours move in jumps, one per frame. The size of that
jump is the **time step**, and here is the important part: **change the step and you change the answer**.

The demo runs one jump twice with the same gravity and the same starting speed. The left hero takes one small step every frame.
The right hero takes one big step every few frames, covering the same amount of time. They should match. They do not.

```demo title="Same numbers, different jump"
// Both jump with the same speed and gravity. Only the step size differs.
// Change BIG_STEP to 2, or 8.
const GRAVITY = 0.25;
const JUMP = -5;
const BIG_STEP = 4;         // the right-hand hero moves once every this many frames
const FLOOR = 140;

const a = { x: 70, y: FLOOR, vy: 0, top: FLOOR, best: 0 };
const b = { x: 170, y: FLOOR, vy: 0, top: FLOOR, best: 0 };

function step(h, dt) {      // move h forward by dt frames' worth of time, in ONE go
  if (h.y >= FLOOR) { h.best = FLOOR - h.top; h.top = FLOOR; h.vy = JUMP; }     // on the floor: jump again
  h.vy += GRAVITY * dt;
  h.y += h.vy * dt;
  h.top = min(h.top, h.y);                // the highest point reached (smallest y)
  if (h.y > FLOOR) h.y = FLOOR;
}

function update() {
  step(a, 1);
  if (frame() % BIG_STEP === 0) step(b, BIG_STEP);
}

function draw() {
  cls(1);
  rectfill(0, FLOOR + 6, W, H, 15);
  for (const h of [a, b]) {
    line(h.x - 20, FLOOR - h.best, h.x + 20, FLOOR - h.best, 12);     // how high the last jump went
    rectfill(h.x - 5, h.y - 6, 10, 12, h === a ? 7 : 5);
    print("JUMPED " + flr(h.best * 10) / 10 + " PIXELS", h.x - 36, 30, 2);
  }
  print("1 STEP A FRAME", 40, 20, 7);
  print("1 STEP EVERY " + BIG_STEP + " FRAMES", 136, 20, 5);
  print("SAME GRAVITY, SAME JUMP SPEED", 60, 4, 6);
}
```

With steps four times bigger the jump is noticeably lower. Now imagine the step size changing from moment to moment, because the
computer is busy. The hero would reach a ledge on a fast machine and miss it on a slow one. Players would, quite rightly, call
that a bug.

This is why the console runs `update()` at exactly 60 steps a second whatever the screen is doing. If the screen is slow, it runs
two updates before the next draw to catch up. If the screen is fast, it draws the same picture twice. The step never changes, so
the jump you tuned is the jump everybody gets. It is called a **fixed time step**, and it means you can write `vy += GRAVITY`
without multiplying by anything.

Big steps cause one more problem: a fast thing can pass right through a thin wall between two frames.
[Walls and floors](design-walls.md#tunnelling) deals with that.

## What to read next

- [The jump](design-jump.md) builds a platformer hero from these pieces, starting from "how high, and how long?".
- [Collisions: did they touch?](design-collisions.md) and [Walls and floors](design-walls.md): floors and walls that are more
  than a single line.
- [Game feel](design-feel.md): squash, shake and the other tricks that make physics feel physical.
