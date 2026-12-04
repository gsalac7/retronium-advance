# Game design: enemies and other minds

The creatures in a game do not think. A guard that "notices" you, "gives chase" and "gives up" is a handful of `if`s and a
counter. What makes it *seem* to think is that it behaves in a way the player can read, predict, and then outwit.

That is the real goal. Not cleverness. A truly clever enemy would be miserable to play against. You want enemies that are
**readable**: they do a small number of things, they show what they are about to do, and they are fair.

This page builds minds out of small parts: states, timers, and a few ways of steering. [Sight, paths and crowds](design-paths.md)
goes on to seeing round walls and finding a way through a maze.

## One thing at a time: the state machine

Think about what a guard does. It stands about. It spots you. It runs after you. It loses you and looks around. It walks home.

At any moment it is doing exactly **one** of those. Each one has its own behaviour, and its own reasons to switch to another.
That is a **state machine**: a variable that names what the creature is doing now, and a block of code for each name.

```js
if (guard.state === "idle") {
  // stand still. Seen the hero? -> "chase"
} else if (guard.state === "chase") {
  // run at the hero. Too far away? -> "search"
} else if (guard.state === "search") {
  // look around for a bit. Timer ran out? -> "home"
}
```

Almost every state needs a clock: how long have I been doing this? So a tiny helper that changes the state *and* resets a timer
saves a lot of typing:

```js
function go(thing, state) { thing.state = state; thing.t = 0; }
```

```demo title="A guard with five states"
// You are the yellow dot: move with the mouse or the arrow keys.
// Go near the guard, then run away, and watch the word above its head.
const SEE = 50;              // it notices you inside this distance
const LOSE = 95;             // and loses you beyond this one
const CHASE = 1.0, WALK = 0.5;

const guard = { x: 170, y: 90, state: "idle", t: 0 };
const home = { x: 170, y: 90 };
const you = { x: 40, y: 60 };

function go(state) { guard.state = state; guard.t = 0; }

function stepTo(tx, ty, speed) {             // walk toward a point; says how far away it still is
  const far = dist(guard.x, guard.y, tx, ty);
  if (far > speed) { guard.x += (tx - guard.x) / far * speed; guard.y += (ty - guard.y) / far * speed; }
  return far;
}

function update() {
  const m = mouse();
  if (m.inside) { you.x = m.x; you.y = m.y; }
  you.x = clamp(you.x + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 4, W - 4);
  you.y = clamp(you.y + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 24, H - 4);
  const far = dist(guard.x, guard.y, you.x, you.y);
  guard.t++;
  if (guard.state === "idle") { if (far < SEE) go("alert"); }
  else if (guard.state === "alert") { if (guard.t > 25) go("chase"); }             // a pause: "!"
  else if (guard.state === "chase") { stepTo(you.x, you.y, CHASE); if (far > LOSE) go("search"); }
  else if (guard.state === "search") { if (far < SEE) go("chase"); else if (guard.t > 80) go("home"); }
  else if (guard.state === "home") { if (far < SEE) go("alert"); else if (stepTo(home.x, home.y, WALK) < 1) go("idle"); }
}

function draw() {
  cls(1);
  circ(guard.x, guard.y, SEE, 15);
  if (guard.state === "chase") circ(guard.x, guard.y, LOSE, 13);
  rect(home.x - 6, home.y - 6, 12, 12, 3);
  const colour = { idle: 9, alert: 6, chase: 4, search: 5, home: 3 }[guard.state];
  circfill(guard.x, guard.y, 6, colour);
  print(guard.state.toUpperCase(), guard.x - 10, guard.y - 16, colour);
  circfill(you.x, you.y, 3, 6);
  print("STATE: " + guard.state.toUpperCase() + "   FOR " + guard.t + " FRAMES", 4, 4, 2);
}
```

A few things in that guard are worth stealing.

**Two distances, not one.** It notices you at 50 pixels and loses you at 95. If both were 50, a player standing right on the
line would make it flip between chasing and searching every frame. A gap between "start" and "stop" cures that kind of
flickering anywhere it shows up.

**The pause before the chase.** The `alert` state does nothing for 25 frames. That moment is what makes the guard seem to
*notice* you. It also gives the player a beat to react.

**It forgets.** `search` and `home` let the player escape. An enemy that never gives up is not frightening for long. It is just
a nuisance.

Every creature in Hollowlight is written this way, with the very same `go` helper:
[see it in enemies/base.js](open:hollowlight/enemies/base.js?find=function%20go). The simplest of them, the dustmote, lists its
three states in a comment at the top of its file: [see it in enemies/dust.js](open:hollowlight/enemies/dust.js?find=idle).

A state machine is good for more than enemies. The hero has states (standing, running, jumping, hurt). So does a door (shut,
opening, open), and the game itself (title, playing, paused, over).

## Patrols

The classic platformer enemy walks to and fro along its platform. All it needs is a way to tell when to turn round, and that is
two questions about the square just ahead of its feet:

- Is there a **wall** in front of me?
- Is there **no floor** in front of me?

Either one means turn. The demo marks the two points being tested.

```demo title="Patrols"
// The walkers turn at walls and at edges. A switches the edge test off:
// then they walk off their platforms.
const SPEED = 0.6;
const LEVEL = [
  "...............",
  "..#####........",
  "...........###.",
  "...............",
  ".....######....",
  "...............",
  "#.............#",
  "###############",
];
const TILE = 16;
let careful = true;
const walkers = [{ x: 50, y: 16, dir: 1 }, { x: 190, y: 32, dir: -1 }, { x: 110, y: 64, dir: 1 }, { x: 60, y: 112, dir: 1 }];

const solidAt = (px, py) => (LEVEL[flr(py / TILE)] || "#")[flr(px / TILE)] !== ".";

function update() {
  if (btnp("a")) careful = !careful;
  for (const w of walkers) {                   // w.y is the walker's feet
    if (!solidAt(w.x, w.y)) {                  // nothing underfoot: fall
      w.y += 2;
      if (solidAt(w.x, w.y)) w.y = flr(w.y / TILE) * TILE;
      continue;
    }
    const ahead = w.x + w.dir * 6;
    const wall = solidAt(ahead, w.y - 4);      // a point in front, at body height
    const floor = solidAt(ahead, w.y + 2);     // a point in front, just below the feet
    if (wall || (careful && !floor)) w.dir = -w.dir;
    else w.x += w.dir * SPEED;
  }
}

function draw() {
  cls(1);
  camera(0, -24);
  LEVEL.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === "#") rectfill(c * TILE, r * TILE, TILE - 1, TILE - 1, 15); });
  for (const w of walkers) {
    rectfill(w.x - 4, w.y - 10, 8, 10, 4);
    pset(w.x + w.dir * 6, w.y - 4, 6);         // the wall feeler
    pset(w.x + w.dir * 6, w.y + 2, 7);         // the floor feeler
  }
  camera();
  print(careful ? "TURNS AT WALLS AND AT EDGES" : "TURNS AT WALLS ONLY", 4, 4, careful ? 7 : 4);
  print("A: SWITCH", 4, 12, 2);
}
```

Whether an enemy turns at edges is a design choice, not a correction. A careful walker guards its platform. A careless one
tumbles off and becomes a problem for whoever is below. Many games use both and colour them differently, so the player can tell
at a glance.

Skyline Courier's pigeons are careful walkers, and the test is one line:
[see it in things.js](open:skyline/things.js?find=to%20and%20fro).

For a patrol that is not on a platform, give the creature a list of points to visit in turn. Walk toward the current one, and
when you arrive, move on to the next: `next = (next + 1) % points.length`.

## Telegraphing

This is the most important idea on the page.

**An attack the player could not have seen coming is not difficulty. It is unfairness.** So every dangerous thing an enemy does
gets a warning first. Game makers call the warning a **telegraph**, or a **tell**.

An attack then has three parts, each of them a state:

1. **Tell.** The enemy stops, flashes, crouches, glows, or draws a line where it will strike. Nothing dangerous happens yet.
2. **Attack.** Quick and committed. The enemy does not change its mind half way.
3. **Rest.** A moment where the enemy is open. This is the player's turn.

The length of the tell is your difficulty dial. Long tells are easy to dodge. Short tells are hard. Zero is cheating.

```demo title="Telegraphing"
// The charger aims, warns, then dashes. Dodge it: mouse or arrow keys.
// Change TELL to 6 and see how unfair it feels.
const TELL = 34;             // frames of warning before the dash
const DASH = 18, REST = 40, AIM = 50;
const DASH_SPEED = 6;

const foe = { x: 200, y: 90, state: "aim", t: 0, a: 0 };
const you = { x: 60, y: 90 };
let hits = 0, dodges = 0, struck = false;

function go(state) { foe.state = state; foe.t = 0; }

function update() {
  const m = mouse();
  if (m.inside) { you.x = m.x; you.y = m.y; }
  you.x = clamp(you.x + ((btn("right") ? 2 : 0) - (btn("left") ? 2 : 0)), 4, W - 4);
  you.y = clamp(you.y + ((btn("down") ? 2 : 0) - (btn("up") ? 2 : 0)), 28, H - 4);
  foe.t++;
  if (foe.state === "aim") {
    foe.a = atan2(you.y - foe.y, you.x - foe.x);       // keeps turning to face you
    if (foe.t > AIM) go("tell");
  } else if (foe.state === "tell") {                   // the aim is now FIXED: step aside
    if (foe.t > TELL) { go("dash"); struck = false; }
  } else if (foe.state === "dash") {
    foe.x = clamp(foe.x + cos(foe.a) * DASH_SPEED, 8, W - 8);
    foe.y = clamp(foe.y + sin(foe.a) * DASH_SPEED, 30, H - 8);
    if (!struck && dist(foe.x, foe.y, you.x, you.y) < 10) { struck = true; hits++; shake(3, 8); }
    if (foe.t > DASH) { go("rest"); if (!struck) dodges++; }
  } else if (foe.t > REST) go("aim");
}

function draw() {
  cls(1);
  if (foe.state === "tell" && foe.t % 6 < 4) {         // the warning: a blinking line where it will go
    line(foe.x, foe.y, foe.x + cos(foe.a) * DASH * DASH_SPEED, foe.y + sin(foe.a) * DASH * DASH_SPEED, 4);
  }
  const squat = foe.state === "tell" ? 3 : 0;
  rectfill(foe.x - 7 - squat, foe.y - 7 + squat, 14 + squat * 2, 14 - squat, foe.state === "tell" && foe.t % 6 < 3 ? 2 : foe.state === "rest" ? 3 : 4);
  circfill(you.x, you.y, 3, 6);
  print(foe.state.toUpperCase(), foe.x - 8, foe.y - 18, 2);
  print("DODGED " + dodges + "     HIT " + hits + "     WARNING: " + TELL + " FRAMES", 4, 4, 2);
}
```

Look at when the aim is fixed: at the *start* of the tell, not the start of the dash. That is what makes it dodgeable. The
player sees the line, steps off it, and the charger sails past. If it kept aiming during the tell, the warning would be a lie.

Good tells use more than one sense. A change of shape (the squat), a flash, a line on the floor, and a sound. Hollowlight's
dustmote fixes its aim the moment its tell begins, with a comment saying why:
[see it in enemies/dust.js](open:hollowlight/enemies/dust.js?find=fixed%20NOW). Its bosses draw a line on the floor where they
will charge: [see it in bosses/common.js](open:hollowlight/bosses/common.js?find=tellLine).

## Steering

So far the creatures have walked straight at things. Real animals do not turn on the spot. They have momentum: they lean into
a turn, overshoot, come round again. A small recipe gives that feel to anything.

Each frame:

1. Work out the velocity you **wish** you had: straight at the target, at top speed.
2. The difference between that and your real velocity is the **steering**.
3. Limit the steering to a small amount, and add it to your velocity.

```js
steerX = wishX - vx;
steerY = wishY - vy;
// ...shorten (steerX, steerY) to MAX_FORCE if it is longer...
vx += steerX;
vy += steerY;
```

The limit is what makes it look alive. A small limit gives a heavy creature that swings wide. A large one gives a nimble one.

Three behaviours come out of the same recipe, by changing only the wish:

- **Seek**: wish to go straight at the target.
- **Flee**: wish to go straight away from it.
- **Arrive**: seek, but wish for less speed as you get close, so you stop on the target instead of circling it for ever.

```demo title="Seek, arrive and flee"
// The fish steers toward (or away from) the mouse. A changes its mind.
// Blue: the velocity it wishes for. Yellow: what it has. Pink: the steering.
const TOP = 2;               // top speed
const MAX_FORCE = 0.06;      // the most steering allowed per frame. Try 0.3, and 0.02.
const SLOW = 40;             // "arrive" starts braking inside this distance
const MODES = ["seek", "arrive", "flee"];

const fish = { x: 60, y: 80, vx: 1, vy: 0 };
let mode = 1, goal = { x: 180, y: 80 }, wish = { x: 0, y: 0 }, steer = { x: 0, y: 0 };

function update() {
  if (btnp("a")) mode = (mode + 1) % MODES.length;
  const m = mouse();
  goal = m.inside ? m : { x: 120 + cos(t() * 0.6) * 80, y: 86 + sin(t() * 0.9) * 40 };
  let dx = goal.x - fish.x, dy = goal.y - fish.y;
  const far = sqrt(dx * dx + dy * dy) || 1;
  let speed = TOP;
  if (MODES[mode] === "arrive" && far < SLOW) speed = TOP * far / SLOW;     // nearer: wish for less
  if (MODES[mode] === "flee") { dx = -dx; dy = -dy; }
  wish = { x: dx / far * speed, y: dy / far * speed };
  steer = { x: wish.x - fish.vx, y: wish.y - fish.vy };
  const push = sqrt(steer.x * steer.x + steer.y * steer.y);
  if (push > MAX_FORCE) { steer.x *= MAX_FORCE / push; steer.y *= MAX_FORCE / push; }   // limit it
  fish.vx += steer.x;
  fish.vy += steer.y;
  fish.x = (fish.x + fish.vx + W) % W;                 // off one side, on at the other
  fish.y = (fish.y + fish.vy + H) % H;
}

function draw() {
  cls(10);
  circ(goal.x, goal.y, 4, 2);
  if (MODES[mode] === "arrive") circ(goal.x, goal.y, SLOW, 9);
  line(fish.x, fish.y, fish.x + wish.x * 12, fish.y + wish.y * 12, 9);
  line(fish.x, fish.y, fish.x + fish.vx * 12, fish.y + fish.vy * 12, 6);
  line(fish.x, fish.y, fish.x + steer.x * 300, fish.y + steer.y * 300, 12);
  circfill(fish.x, fish.y, 4, 5);
  print(MODES[mode].toUpperCase() + "     A: CHANGE", 4, 4, 2);
  print("SPEED " + flr(sqrt(fish.vx * fish.vx + fish.vy * fish.vy) * 100) / 100, 4, 12, 6);
}
```

In `seek` the fish overshoots and loops back, for ever. In `arrive` it glides to a stop. In `flee` it turns its tail and goes.

You can add wishes together. "Seek the hero" plus "flee from the bomb" plus a little "wander" gives a creature that seems to
weigh things up. It is the same adding of arrows as in [the maths page](design-math.md#vectors-two-numbers-that-travel-together).

Hollowlight's lampmoth does not seek the hero at all. It seeks a point that *circles* the hero, 62 pixels out, and so it orbits:
[see it in enemies/moth.js](open:hollowlight/enemies/moth.js?find=circles%20the%20hero).

## Wandering

A creature with nothing to do should still look alive. The obvious thing, picking a random direction every frame, gives a
creature that vibrates on the spot, because the random pushes cancel each other out.

The trick is to keep a **heading** and change it only a *little* each frame. Random changes to a direction, rather than random
directions.

```js
heading += rnd(TURN * 2) - TURN;        // a small turn, left or right
x += cos(heading) * SPEED;
y += sin(heading) * SPEED;
```

```demo title="Wandering"
// A switches between a new random direction every frame (jitter)
// and small random turns (wander). The tails show where each has been.
const TURN = 0.2;            // the biggest turn in one frame, in radians. Try 0.05, and 1.
const SPEED = 0.8;
const COUNT = 8;

const bugs = [];
let wander = true;

function init() {
  for (let i = 0; i < COUNT; i++) bugs.push({ x: 40 + rnd(160), y: 40 + rnd(90), heading: rnd(PI * 2), tail: [] });
}

function update() {
  if (btnp("a")) wander = !wander;
  for (const b of bugs) {
    if (wander) b.heading += rnd(TURN * 2) - TURN;      // nudge the heading a little
    else b.heading = rnd(PI * 2);                       // a brand-new direction every frame
    // near an edge? turn gently back toward the middle
    if (b.x < 16 || b.x > W - 16 || b.y < 32 || b.y > H - 16) b.heading = atan2(90 - b.y, 120 - b.x);
    b.x += cos(b.heading) * SPEED;
    b.y += sin(b.heading) * SPEED;
    b.tail.push({ x: b.x, y: b.y });
    if (b.tail.length > 50) b.tail.shift();
  }
}

function draw() {
  cls(8);
  for (const b of bugs) {
    for (const p of b.tail) pset(p.x, p.y, 7);
    circfill(b.x, b.y, 2, 6);
    pset(b.x + cos(b.heading) * 3, b.y + sin(b.heading) * 3, 1);
  }
  print(wander ? "WANDER: SMALL RANDOM TURNS" : "JITTER: A NEW DIRECTION EVERY FRAME", 4, 4, 2);
  print("A: SWITCH", 4, 12, 2);
}
```

For gentler, more regular drifting you do not need randomness at all. A couple of `sin` waves at different speeds, with a
different starting point for each creature, looks random and never does anything silly. Firefly Jar's fireflies move that way:
[see it in fireflies.js](open:firefly/fireflies.js?find=wobble%20*%201.7).

## Keeping a distance

An archer that runs up and stands on your toes is a poor archer. Ranged enemies want to be at a certain distance: near enough to
shoot, far enough to be safe.

That is three behaviours chosen by distance, with a comfortable band in between:

- too **far**: come closer;
- too **near**: back away;
- **just right**: stay, or better, circle sideways so it is not a sitting target.

"Sideways" is easy with vectors. If `(dx, dy)` points at the hero, then `(-dy, dx)` is the same arrow turned a quarter turn.

```demo title="Keeping a distance"
// The archer wants to stay between the two rings. Walk at it, then away.
const NEAR = 45, FAR = 75;   // the comfortable band
const SPEED = 0.9;
const RELOAD = 70;           // frames between arrows

const archer = { x: 180, y: 90, wait: RELOAD, mood: "" };
const you = { x: 60, y: 90 };
const arrows = [];

function update() {
  const m = mouse();
  if (m.inside) { you.x = m.x; you.y = m.y; }
  you.x = clamp(you.x + ((btn("right") ? 1.5 : 0) - (btn("left") ? 1.5 : 0)), 4, W - 4);
  you.y = clamp(you.y + ((btn("down") ? 1.5 : 0) - (btn("up") ? 1.5 : 0)), 28, H - 4);

  const far = dist(archer.x, archer.y, you.x, you.y) || 1;
  const dx = (you.x - archer.x) / far, dy = (you.y - archer.y) / far;      // toward you, length 1
  let mx = 0, my = 0;
  if (far > FAR) { mx = dx; my = dy; archer.mood = "TOO FAR: CLOSING IN"; }
  else if (far < NEAR) { mx = -dx; my = -dy; archer.mood = "TOO NEAR: BACKING OFF"; }
  else { mx = -dy * 0.6; my = dx * 0.6; archer.mood = "JUST RIGHT: CIRCLING"; }   // a quarter turn: sideways
  archer.x = clamp(archer.x + mx * SPEED, 8, W - 8);
  archer.y = clamp(archer.y + my * SPEED, 30, H - 8);

  if (--archer.wait <= 0 && far < FAR + 20) { archer.wait = RELOAD; arrows.push({ x: archer.x, y: archer.y, vx: dx * 2.5, vy: dy * 2.5 }); }
  for (let i = arrows.length - 1; i >= 0; i--) {
    const a = arrows[i];
    a.x += a.vx; a.y += a.vy;
    if (a.x < 0 || a.x > W || a.y < 0 || a.y > H) arrows.splice(i, 1);
  }
}

function draw() {
  cls(1);
  circ(you.x, you.y, NEAR, 15);
  circ(you.x, you.y, FAR, 15);
  for (const a of arrows) line(a.x, a.y, a.x - a.vx * 3, a.y - a.vy * 3, 2);
  rectfill(archer.x - 5, archer.y - 5, 10, 10, 7);
  circfill(you.x, you.y, 3, 6);
  print(archer.mood, 4, 4, 7);
  print("DISTANCE " + flr(dist(archer.x, archer.y, you.x, you.y)), 4, 12, 2);
}
```

Notice the archer backs into a corner if you push it there. That is good. It gives the player a way to catch it. An enemy with
no weakness is no fun to fight.

## Waves

Enemies rarely arrive all at once. They come in **waves**: a group, a breather, a bigger group. Rhythm is what turns a stream
of monsters into something with shape.

Write waves as **data**, not code. A list where each line says what arrives, and a small engine that reads the list. Then
designing the tenth wave means adding a line, not writing a function.

```demo title="Waves from a table"
// Hold A to fire. Each line of WAVES is one wave: add your own.
const WAVES = [
  { count: 3, gap: 40, speed: 0.5 },
  { count: 5, gap: 28, speed: 0.6 },
  { count: 4, gap: 16, speed: 0.9 },      // few, fast and close together
  { count: 9, gap: 20, speed: 0.6 },      // many
];
const REST = 100;            // frames of quiet between waves

const foes = [], shots = [];
let wave = 0, toCome = WAVES[0].count, timer = 0, rest = 0, reload = 0, leaked = 0;

function update() {
  const w = WAVES[wave % WAVES.length];
  if (rest > 0) {                                     // the breather
    if (--rest === 0) { wave++; toCome = WAVES[wave % WAVES.length].count; timer = 0; }
  } else if (toCome > 0) {                            // still sending this wave in
    if (--timer <= 0) { foes.push({ x: W + 8, speed: w.speed }); toCome--; timer = w.gap; }
  } else if (foes.length === 0) rest = REST;          // all sent, all gone: rest

  if (reload > 0) reload--;
  if (btn("a") && reload === 0) { shots.push({ x: 30 }); reload = 12; }
  for (let i = shots.length - 1; i >= 0; i--) {
    shots[i].x += 4;
    const hit = foes.findIndex((f) => abs(f.x - shots[i].x) < 6);
    if (hit >= 0) { burst(foes[hit].x, 100, [4, 5, 6], 8); foes.splice(hit, 1); shots.splice(i, 1); }
    else if (shots[i].x > W) shots.splice(i, 1);
  }
  for (let i = foes.length - 1; i >= 0; i--) {
    foes[i].x -= foes[i].speed;
    if (foes[i].x < 24) { foes.splice(i, 1); leaked++; }
  }
}

function draw() {
  cls(1);
  line(0, 108, W, 108, 15);
  rectfill(12, 88, 14, 20, 9);
  for (const s of shots) rectfill(s.x, 98, 6, 2, 6);
  for (const f of foes) rectfill(f.x - 5, 96, 10, 12, 4);
  print("WAVE " + (wave + 1) + (rest > 0 ? "  CLEARED. NEXT IN " + rest : "   STILL TO COME: " + toCome), 4, 4, rest > 0 ? 7 : 2);
  print("HOLD A: FIRE        GOT PAST YOU: " + leaked, 4, 12, 3);
  if (rest > 0) rectfill(4, 22, rest / REST * 100, 3, 7);
}
```

The breather matters as much as the wave. It lets the player breathe out, notice they survived, and feel the next wave coming.
Without it, a game is one long flat noise.

Hollowlight's waves are a list in a data file, one entry per wave saying how many of each creature:
[see it in data/floors.json](open:hollowlight/data/floors.json?find=waves).

## Getting harder

A game should get harder as the player gets better. *How* it gets harder is a curve, and the shape of the curve is a design
decision you can draw.

- **A straight line**: every wave is a little harder than the last, for ever. Simple, and it always ends in something
  impossible.
- **A curve with a ceiling**: it climbs quickly at first and then levels off. The game reaches its full difficulty and stays
  playable. Good for anything endless.
- **A saw**: it climbs, then drops back a little, then climbs higher. Hard stretches and easy stretches take turns. This is how
  most good games actually feel, and it is why boss levels are followed by gentle ones.

```demo title="Three difficulty curves"
// LEFT and RIGHT move along the waves. The three lines are three ways
// for an enemy's speed to grow.
const START = 0.5, TOP = 2.5;      // the speed on wave 1, and the ceiling
const WAVES = 30;
const STEP = 0.07;                 // the straight line: this much more each wave
const KEEP = 0.88;                 // the curve: the gap to the ceiling shrinks to this share each wave
const SAW = 5;                     // the saw: every 5th wave is an easy one

let n = 8;

const straight = (i) => START + i * STEP;
const curved = (i) => TOP - (TOP - START) * KEEP ** i;       // ** is "to the power of"
const saw = (i) => curved(i) * (i % SAW === SAW - 1 ? 0.6 : 0.85 + (i % SAW) * 0.05);

function update() {
  if (btnp("left")) n = max(0, n - 1);
  if (btnp("right")) n = min(WAVES - 1, n + 1);
  if (!btn("left") && !btn("right") && frame() % 40 === 0) n = (n + 1) % WAVES;     // or just watch
}

function draw() {
  cls(1);
  const gx = 24, gy = 140, sx = 7, sy = 40;            // where the graph is, and its scale
  line(gx, gy, gx + WAVES * sx, gy, 15);
  line(gx, gy, gx, 30, 15);
  line(gx, gy - TOP * sy, gx + WAVES * sx, gy - TOP * sy, 13);       // the ceiling
  const curves = [[straight, 4, "STRAIGHT"], [curved, 7, "CEILING"], [saw, 6, "SAW"]];
  curves.forEach(([f, c, name], k) => {
    for (let i = 0; i < WAVES - 1; i++) line(gx + i * sx, gy - f(i) * sy, gx + (i + 1) * sx, gy - f(i + 1) * sy, c);
    circfill(gx + n * sx, gy - f(n) * sy, 2, c);
    print(name + " " + flr(f(n) * 100) / 100, 4 + k * 80, 12, c);
  });
  line(gx + n * sx, gy, gx + n * sx, 30, 3);
  print("WAVE " + (n + 1) + ":  ENEMY SPEED", 4, 4, 2);
  print("WAVE", 200, 146, 3);
}
```

Whatever you turn up (speed, numbers, how short the tells are), turn up **one thing at a time**, and by small amounts. And give
harder waves new *kinds* of problem, not just bigger numbers. Five slow enemies and one fast one is more interesting than six
slightly faster ones.

Orbit Garden gets busier each "day" with two small sums, one for how fast the bunnies fly and one for how often they come. Both
have a limit built in with `min` and `max`: [see it in things.js](open:orbit/things.js?find=game.day%20*%2014).

## What makes an enemy good

A short list to hold an enemy up against:

- **Can the player tell what it is about to do?** Every attack has a tell.
- **Can the player do something about it?** Dodge, block, hide, outrun.
- **Does it have a weakness?** A rest after attacking, a blind side, a pattern.
- **Is it different from the others?** One that chases, one that shoots, one that guards a spot. Three simple enemies that
  combine in interesting ways beat one complicated one.
- **Does it give up?** Now and then, it should.

## What to read next

- [Sight, paths and crowds](design-paths.md): seeing round walls, finding a way through a maze, and not all standing on the
  same spot.
- [Game feel](design-feel.md#anticipation-and-follow-through): the animation side of a tell.
- [Worlds](design-worlds.md#pacing): the same rhythm of tension and rest, across a whole game.
