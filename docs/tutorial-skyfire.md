# Tutorial: how Emberwing is built

Emberwing is the scrolling shoot-'em-up among the example games. A small fire-bird flies into a storm to
relight a lighthouse. The sky scrolls from right to left, storm creatures fly in, and the screen fills with
pink bullets that you thread your way through.

This kind of game is often called a *shmup* (short for shoot-'em-up), and the busy kind is called
*bullet hell*. It looks like the hardest sort of game to write. It is one of the easiest, once you see
that almost everything in it is **a few numbers in a list**. This page takes the game apart and shows the
thinking behind each piece.

Open the game first (**Project ▾ → Example games → Emberwing**), press **Run** and play the first stage.
Then come back here with the **CODE** tab open.

## What you will learn

- How every **bullet pattern** (aimed shot, fan, ring, spiral, weaving stream, rushing and hooking
  bullets, a wall with a gap) is a small function built on `sin`, `cos` and `atan2`.
- What an **object pool** is, why a game with hundreds of bullets needs one, and how to measure the difference.
- How a level can be a **timeline** in a data file: *at time T, spawn formation F on path P*.
- How creatures fly along **paths**: lines, sine waves, Bezier curves, splines, and swoop-and-leave.
- Why the bird's **hitbox** is a 3-pixel circle inside a 16-pixel picture.
- How **grazing** and a **multiplier chain** turn dodging into scoring.
- How a boss is a **list of phases**, with every attack **telegraphed**.
- How **rank** makes the game harder for good players and softer for struggling ones.
- How **hit-stop**, **slow motion** and a **bomb with invulnerability frames** make it feel good.
- How to make a **parallax** sky from bands of layers and **per-line scrolling**.
- How to set a **performance budget** and check that you keep to it.

## A tour of the files

There are 27 code files and 9 data files. Do not read them front to back. Read this page, and open each
file when it is mentioned.

| File | What it is |
|---|---|
| `main.js` | starts the game |
| `state.js` | the shared objects (`G` the game, `ship` the bird), tile numbers, the pool sizes, the feel numbers |
| `rng.js` | seeded random numbers |
| `pool.js` | the object pool |
| `input.js` | keyboard, gamepad and mouse folded into one `pad` |
| `fx.js` | particles, rings, score pops, hit-stop, slow motion, sounds |
| `scoring.js`, `rank.js` | points, grazing and the chain; the difficulty rank |
| `patterns.js` | the bullet patterns: pure maths |
| `emitters.js` | reads a `fire` entry from the data and calls a pattern at the right time |
| `bullets.js` | the enemy bullets |
| `paths.js` | where a creature is at time t |
| `enemies.js`, `boss.js` | every creature; bosses as phase lists |
| `level.js` | the stage timeline |
| `shots.js`, `player.js`, `items.js` | your shots and weapons; the bird; the pickups |
| `sky.js`, `hud.js`, `overlays.js`, `table.js` | the backdrop; the numbers on screen; pause and continue; high scores |
| `scenes/` | `title`, `howto`, `play`, `entry` (initials), `win` |
| `data/enemies.json` | the ten creatures |
| `data/weapons.json` | four weapons, four levels each |
| `data/paths.json`, `data/formations.json` | flight paths; how a group is spaced |
| `data/bosses.json` | three mid-bosses and three bosses |
| `data/stages.json` | each stage's colours, backdrop bands, music and rank floor |
| `data/stage1.json`, `stage2.json`, `stage3.json` | the three timelines |

Notice how much of the list is data. There is no `gull.js` and no `squall.js`. A gull is one line of
`data/enemies.json`. That is the main idea of the whole game, and it has a name: **data-driven design**.

## The thought process

This section is the order the game was built in, and why. If you make your own shooter, build it in the
same order: each step is playable, and each step makes the next one easy.

### Step 1: the smallest thing that is a shooter

A bird that moves, a shot that flies right, a round thing that flies left, and "did they touch?". That
is about forty lines in one file, with plain lists:

```js
shots.push({ x: ship.x, y: ship.y });           // fire
shots = shots.filter((s) => s.x < 240);         // forget the ones that left
```

It is playable in ten minutes. It is also wrong in a way that only shows later, which is Step 3.

### Step 2: one bullet function, then patterns

The first enemy bullet was aimed at the player, because that needs the one piece of maths every shooter
has: turn *where I want it to go* into an angle with `atan2`, and turn an angle and a speed into a
velocity with `cos` and `sin`. Once `shoot(x, y, angle, speed)` existed, every other pattern turned out
to be a loop that calls it with different angles. That was the moment the game became fun to write.

The problem was *where patterns should live*. Three options:

- **In each creature's code.** Quick, but ten creatures and six bosses means sixteen copies of nearly the same loops.
- **One big `switch` in the bullet file.** One place, but every new pattern makes one function longer.
- **A file of small pure functions** (`patterns.js`) that know nothing about creatures. *Chosen.*

The trade-off is one extra file between the data and the maths (`emitters.js`). In return a pattern can be
tested alone, reused by anything, and shown in a demo on this page.

### Step 3: the stutter, and the pool

With rings and spirals the screen held 150 bullets, and the plain lists from Step 1 made about 600 new
objects a second and threw 600 away. The game still ran at full speed, but every few seconds one frame
came late: a tiny hitch, always in a busy moment. That is the **garbage collector** at work. The fix is
an **object pool**, explained below. Every list of fast-changing things became a pool: bullets, shots,
creatures, pickups, particles.

### Step 4: creatures as rows, and the timeline

The second creature was nearly a copy of the first with different numbers. That is the signal to stop
writing code and write a table. A creature became: a picture, health, a path name, and a `fire` list.
A stage became a list of "at this time, spawn these". From here on, making the game longer meant typing
data, and playing it.

### Step 5: making it fair, then making it tempting

The first full stage was unplayable: the bird's picture is 16 pixels wide, and a ring of twelve bullets
has gaps of about 16 pixels. So the hitbox shrank to a 3-pixel circle, and a **focus** button was added
that slows the bird and draws the circle. Suddenly dense patterns were fun. Then, because safe play was
now *too* safe, grazing and the chain were added to pay the player for flying close.

### Step 6: bosses, rank, feel, and the budget

Bosses reused everything: a boss is a creature whose `fire` list is swapped when its health runs out.
Rank, hit-stop, slow motion and the bomb each took under thirty lines, because the systems they hook into
were already small. The last job was the budget: measuring how many of everything the console draws
comfortably, and writing those numbers down as the pool sizes.

### What went wrong on the way

Four real problems, and how each was found. The tools are the ones described in
[the Code tab's debugging helpers](code-editor.md#debugging-helpers).

- **The mine's ring had a double bullet.** The hail mine fired a fan `6.28` radians wide (a whole turn),
  and one bullet looked brighter than the rest. Pressing **Pause** then **Step** the frame it fired, and
  adding `log(centre + k * width)` inside `fan`, printed the first and last angles: `-3.14` and `3.14`.
  Those are the same direction. A fan includes both ends; a ring must not. The mine's width became `5.2`.
- **Stray tiles under the clouds.** Odd dark blocks hung below the near clouds. The cloud picture is 6
  tiles wide and 3 tall, and its third row ran into the tile numbers used for the islands. Nothing in the
  code was wrong: the **ART** tab showed two pictures sharing tiles. The islands moved down a row.
- **"Hundreds of bullets" was 82.** The first boss fights felt thin. Rather than guess, the game got a
  budget screen (press SELECT while playing) that shows how full each pool is and its peak. The peak was
  82 bullets out of 400. The cure was slower bullets in bigger rings: slow bullets stay on screen longer,
  so there are more of them, and they are *easier* to read.
- **The last boss took over three minutes.** A scripted play-through with `log()` at each boss's start
  and end printed how long every fight lasted. The numbers, not a feeling, said the health was double what
  it should be.

The third story has a lesson in it. `watch("bullets", bullets.live)` is still in
[`scenes/play.js`](open:skyfire/scenes/play.js?find=watch('bullets') so you can see the number move in the Output panel.

## Bullet patterns from maths

Open `patterns.js`. Everything in it stands on two facts from
[the angles section of the maths page](design-math.md#angles-sin-and-cos):

```js
vx = cos(angle) * speed
vy = sin(angle) * speed
```

Angles are in **radians**. `0` points right. `PI / 2` points **down**, because y grows downwards on a
screen. `PI` points left. A whole turn is `2 * PI`, about 6.28.

### The aimed shot

To aim, you need the angle from the creature to the bird. `atan2` gives it. It takes the y difference
first (see [Which way is it?](design-math.md#which-way-is-it-atan2)):

`aimAngle(x, y)` is one line: `atan2(ship.y - y, ship.x - x)`.

### The fan

A fan is `n` bullets spread evenly over `width` radians around a `centre` angle.
[See it in patterns.js](open:skyfire/patterns.js?find=export%20function%20fan).

```js
export function fan(x, y, n, width, centre, spd, kind, pal) {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : i / (n - 1) - 0.5;
    shoot(x, y, centre + k * width, spd, kind, pal);
  }
}
```

Work it through for `n = 5`. `i / (n - 1)` gives 0, 0.25, 0.5, 0.75, 1. Take away 0.5 and you get
-0.5, -0.25, 0, 0.25, 0.5. Multiply by the width, add the centre, and the bullets sit evenly on both sides
with the middle one exactly on the centre line. With `n = 1` the fan is a single aimed shot, so there is
no separate "aimed" function at all.

### The ring and the spiral

A ring shares one whole turn between `n` bullets: bullet `i` flies at `offset + i * TURN / n`.
Notice the loop stops *before* a full turn: bullet `n` would land on bullet 0. (That is the mine bug from
above.) A **spiral** is a small ring whose `offset` moves on a little every time it fires:

```js
export function spiral(em, x, y, arms, step, spd, kind, pal) {
  em.ang += step;
  ring(x, y, arms, spd, em.ang, kind, pal);
}
```

`em` is the *emitter*: the bit of memory that belongs to one creature's one attack. The spiral needs it
to remember the angle between calls. The number that shapes a spiral is `step`. Small steps (0.15) draw
tight arms that sweep slowly. Steps near `TURN / arms` make the arms seem to stand still or run backwards.

```demo title="Fan, ring, spiral, aimed"
// A cycles the pattern. Move the target with the arrow keys (or the mouse).
const N = 9;                 // bullets per volley
const WIDTH = 1.2;           // fan width in radians
const STEP = 0.21;           // how far the spiral turns per shot
const SPEED = 1.2;
const NAMES = ["FAN AT TARGET", "RING", "SPIRAL", "AIMED SHOT"];
let mode = 0, tick = 0, ang = 0;
const bullets = [], t = { x: 60, y: 80 };

function shoot(a) { bullets.push({ x: 190, y: 80, vx: cos(a) * SPEED, vy: sin(a) * SPEED }); }

function update() {
  if (btnp("a")) { mode = (mode + 1) % 4; bullets.length = 0; }
  const m = mouse();
  if (m.inside) { t.x = m.x; t.y = m.y; }
  t.x += (btn("right") ? 2 : 0) - (btn("left") ? 2 : 0);
  t.y += (btn("down") ? 2 : 0) - (btn("up") ? 2 : 0);
  tick++;
  const aim = atan2(t.y - 80, t.x - 190);
  if (mode === 0 && tick % 50 === 0) {
    for (let i = 0; i < N; i++) shoot(aim + (i / (N - 1) - 0.5) * WIDTH);
  }
  if (mode === 1 && tick % 50 === 0) {
    for (let i = 0; i < N; i++) shoot(i * PI * 2 / N);
  }
  if (mode === 2 && tick % 5 === 0) {
    ang += STEP;
    for (let i = 0; i < 3; i++) shoot(ang + i * PI * 2 / 3);
  }
  if (mode === 3 && tick % 25 === 0) shoot(aim);
  for (const b of bullets) { b.x += b.vx; b.y += b.vy; }
  while (bullets.length > 300) bullets.shift();
}

function draw() {
  cls(1);
  for (const b of bullets) circfill(b.x, b.y, 2, 12);
  circfill(190, 80, 6, 11);
  circ(t.x, t.y, 4, 6);
  print(NAMES[mode] + "   A: NEXT", 4, 4, 2);
}
```

### Weaving, rushing, hooking

Three patterns change a bullet *after* it is fired. Each just sets extra fields, and `bullets.js` does
the work every frame.

A **sine stream** bullet flies straight, and is pushed *sideways* by a sine wave:

```js
const s = sin(b.t * b.wfreq) * b.wamp;
b.x = b.bx - sin(b.ang) * s;
b.y = b.by + cos(b.ang) * s;
```

`(bx, by)` is where the bullet is on its straight line. Sideways is the flight direction turned a quarter
turn. If forward is `(cos a, sin a)` then sideways is `(-sin a, cos a)`: swap the two and flip one sign.
`s` swings between `-wamp` and `+wamp`, so the bullet weaves that many pixels each side.

A **rush** bullet starts slow and speeds up: `speed += acc` every frame up to `top`. Slow bullets look
harmless, so the player relaxes. A **hook** bullet turns: `angle += turn` for a set number of frames, then
flies straight. A ring of hooks becomes a pinwheel.

Both need `cos` and `sin` again every frame, because the velocity changes. Straight bullets do not, so
the update only pays for the trigonometry when a bullet has `acc` or `turnT` set.

### The wall with a gap

The simplest pattern of all has no angles in it.
[See it in patterns.js](open:skyfire/patterns.js?find=export%20function%20wall).

```js
export function wall(x, gapY, gap, spd, kind, pal) {
  for (let y = 5; y < H; y += 10) {
    if (abs(y - gapY) > gap / 2) shoot(x, y, PI, spd, kind, pal);
  }
}
```

A column of bullets, one every 10 pixels, all flying left (`PI`), skipping those within half a gap of
`gapY`. It asks the player one question: *are you in the gap?* Aimed patterns chase you; walls make you
move somewhere. A good fight mixes both.

### From data to bullets: emitters

A creature's attacks are written in its data as a `fire` list. Here is the storm gull's and the
puffer's, from [`data/enemies.json`](open:skyfire/data/enemies.json?find=gull):

```json
{"id": "gull", ..., "fire": [{"p": "fan", "n": 1, "spd": 1.5, "kind": 1, "every": 110, "first": 45}]}
{"id": "puffer", ..., "fire": [{"p": "ring", "n": 12, "spd": 1, "twist": 0.3, "kind": 1, "every": 130, "first": 70, "tell": 24}]}
```

`p` names the pattern. `every` is the frames between volleys and `first` the wait before the first one.
`burst` and `gap` fire several shots in a row. `emitters.js` holds a table from pattern name to function
and a countdown, and that is all it is. To give the gull a three-way fan, change `"n": 1` to `"n": 3` and
add `"width": 0.5`. No code.

## The object pool

Open [`pool.js`](open:skyfire/pool.js?find=export%20function%20makePool). It is forty lines, and it is the
most important file in the game.

### The problem: garbage

In JavaScript, `{ x: 1, y: 2 }` asks the computer for a little memory. When nothing points at that
object any more, the memory is rubbish. Every so often the language stops your program, walks through
memory to find the rubbish, and frees it. This is **garbage collection**. You cannot choose when it
happens. A game has 16 milliseconds to make each frame. If the collector takes 8 of them in the wrong
frame, that frame is late and the player sees a hitch.

The more rubbish you make, the more often it happens. A bullet list made the plain way creates rubbish
twice: one object per bullet fired, and (with `filter`) a whole new list every frame.

### The fix: make everything once

```js
export function makePool(size, make) {
  const items = [];
  for (let i = 0; i < size; i++) items.push(make());
  const pool = {
    items, size,
    live: 0,
    ...
    spawn() {
      if (pool.live >= size) { pool.dropped++; return null; }
      const o = items[pool.live++];
      if (pool.live > pool.peak) pool.peak = pool.live;
      return o;
    },
    kill(i) {
      const last = --pool.live, o = items[i];
      items[i] = items[last];
      items[last] = o;
    },
```

All 400 bullets are made before play starts, and the ones in use are kept at the front of the list.
`spawn()` hands out the first spare and moves the mark right. `kill(i)` swaps item `i` with the last live
one and moves the mark left. Both are a handful of steps whether the pool holds 4 bullets or 400.

Two rules come with it:

- **Loop backwards when you may kill.** `for (let i = pool.live - 1; i >= 0; i--)`. The item swapped
  into slot `i` came from the end, so it has already had its turn this frame.
- **Reset every field when you spawn.** A pooled object still holds whatever its last owner left in it.
  [`shoot()` in bullets.js](open:skyfire/bullets.js?find=export%20function%20shoot) sets all of them, every time.

### Three smaller habits that go with it

A pool only helps if the rest of the hot code is clean too.

- **The spare bullet.** When the pool is full `shoot()` returns a bullet that belongs to nobody
  ([`const spare`](open:skyfire/bullets.js?find=const%20spare)), so pattern code can write `b.acc = 0.03`
  without checking for "no bullet" each time.
- **One options object, reused.** `spr(n, x, y, { pal: 8 })` inside the draw loop would make 400 small
  objects a frame. [`const LOOK`](open:skyfire/bullets.js?find=const%20LOOK) is made once per palette instead.
- **One result object, reused.** `pathAt()` in `paths.js` fills in the same `out` object for every creature.

### Measure it

Do not take this on trust. The demo below runs the same 400 bullets both ways and shows the time each
takes and the *worst* frame of the last few seconds. The average is close. Watch the worst.

```demo title="A plain list against a pool"
// A switches between a plain list and a pool. Both move the same bullets.
const COUNT = 400;           // bullets alive at once
const PER_FRAME = 20;        // fired (and lost) every frame
const REPEAT = 20;           // do the frame's work this many times, to make it measurable
let usePool = false, avg = 0, worst = 0, frames = 0;
let list = [];
const items = [];
for (let i = 0; i < COUNT; i++) items.push({ x: 0, y: 0, vx: 0 });
let live = 0;

function naive() {
  for (let k = 0; k < PER_FRAME; k++) list.push({ x: 0, y: rnd(140) + 14, vx: 1 + rnd(2) });
  for (const b of list) b.x += b.vx;
  list = list.filter((b) => b.x < 240).slice(-COUNT);     // a new list, every frame
}

function pooled() {
  for (let k = 0; k < PER_FRAME && live < COUNT; k++) {
    const b = items[live++];
    b.x = 0; b.y = rnd(140) + 14; b.vx = 1 + rnd(2);
  }
  for (let i = live - 1; i >= 0; i--) {
    const b = items[i];
    b.x += b.vx;
    if (b.x >= 240) { live--; items[i] = items[live]; items[live] = b; }
  }
}

function update() {
  if (btnp("a")) { usePool = !usePool; worst = 0; frames = 0; }
  const t0 = performance.now();
  for (let r = 0; r < REPEAT; r++) { if (usePool) pooled(); else naive(); }
  const ms = performance.now() - t0;
  avg += (ms - avg) * 0.05;
  if (++frames > 30 && ms > worst) worst = ms;
  if (frames > 300) { frames = 30; worst = 0; }
}

function draw() {
  cls(1);
  if (usePool) for (let i = 0; i < live; i++) pset(items[i].x, items[i].y, 12);
  else for (const b of list) pset(b.x, b.y, 12);
  print(usePool ? "POOL" : "PLAIN LIST", 4, 4, 6);
  print("AVERAGE " + avg.toFixed(2) + " MS   WORST " + worst.toFixed(2) + " MS", 4, 12, 2);
  print("A: SWITCH", 4, 150, 3);
}
```

The plain list's worst frame is usually several times its average, and jumps about. The pool's worst
stays near its average. That gap is the hitch you feel. (On a quiet, fast computer both are small. The
difference matters most on a phone, where the collector is slower and the frame budget is the same.)

**The trade-off.** A pool has a hard top, and the order of its items changes when one dies. The top is a
feature here (it is the budget, see the end of this page). The order only matters if you draw things that
overlap and care which is in front; bullets do not.

## The level is a timeline

Open [`data/stage1.json`](open:skyfire/data/stage1.json?find=snake5). The first lines are:

```json
{"t": 3, "spawn": "gnat", "form": "snake5", "path": "straight", "y": 40},
{"t": 6, "spawn": "gnat", "form": "snake5", "path": "straight", "y": 120},
{"t": 9, "spawn": "gnat", "form": "snake5", "path": "wave", "y": 80},
{"t": 12, "spawn": "lantern", "form": "single", "path": "drift", "y": 60, "drop": "P"},
```

Read one aloud: *at 3 seconds, spawn gnats in the `snake5` formation, each on the `straight` path,
starting at height 40.* That is the whole format: **at time T, spawn formation F on path P.**

A **formation** says how many and how they are spaced. Each member is `[frames late, pixels down]`, in
[`data/formations.json`](open:skyfire/data/formations.json?find=vee5):

```json
"snake5": [[0, 0], [13, 0], [26, 0], [39, 0], [52, 0]],
"vee5": [[0, 0], [9, -16], [9, 16], [18, -32], [18, 32]],
```

A *snake* is the same path started a few frames apart, which makes a line of creatures following each
other. A *vee* starts later members further out, which makes an arrowhead.

### Running it

[`loadStage()`](open:skyfire/level.js?find=export%20function%20loadStage) unrolls every formation into
single spawns once, sorts them by frame, and keeps a **cursor**: the number of the next entry to run.
Each frame it looks only at the next entry. A stage with 400 spawns costs the same as one with 4.

Two details are worth copying. `G.hold` stops the clock while a boss is alive, so the boss can take as
long as it takes. And `loadStage()` checks every name as it loads: a typing mistake in a data file says
*"stage 1, event at t=14: there is no path called "strait""* at once, instead of crashing a minute into play.

### How to author a stage

1. **Start empty and add one wave.** Run, watch it, change it. Live editing reloads data files too (see
   [Live editing](code-editor.md#live-editing)), but the stage is unrolled when it starts, so use
   **START AGAIN** in the pause menu to see a changed timeline.
2. **Teach one thing at a time.** Stage 1's first ten seconds have no bullets at all. Then one gull with
   one aimed shot. Then two. Each new creature first appears alone.
3. **Breathe.** Leave two or three quiet seconds after a hard wave, and put a lantern (a pickup) there.
4. **Mirror for free.** `"flip": true` flips a path top to bottom, so one curve gives two waves.
5. **Times are absolute**, in seconds. The other choice is "wait 3 seconds after the previous event".
   Relative times are easier to insert into; absolute times are easier to read and to line up with
   music. This game chose absolute. To test the end of a stage, temporarily make the boss's `t` small.

```demo title="A timeline, a cursor, two formations"
// The level is the SCRIPT below: at time t (seconds), spawn a formation on a path.
// A starts it again. Change the script and run.
const SCRIPT = [
  { t: 0.5, form: "snake", path: "line", y: 40 },
  { t: 2.5, form: "vee", path: "line", y: 80 },
  { t: 4.5, form: "snake", path: "wave", y: 110 },
  { t: 6.5, form: "vee", path: "wave", y: 60 },
];
const FORMS = {                   // each member: [frames late, pixels down]
  snake: [[0, 0], [12, 0], [24, 0], [36, 0], [48, 0]],
  vee: [[0, 0], [9, -14], [9, 14], [18, -28], [18, 28]],
};
const LOOP = 9 * 60;
let script = [], cursor = 0, time = 0;
const foes = [];

function load() {
  script = [];
  for (const ev of SCRIPT) {
    for (const m of FORMS[ev.form]) script.push({ f: ev.t * 60 + m[0], path: ev.path, y: ev.y + m[1] });
  }
  script.sort((a, b) => a.f - b.f);
  cursor = 0; time = 0; foes.length = 0;
}
function init() { load(); }

function update() {
  if (btnp("a") || time > LOOP) load();
  time++;
  while (cursor < script.length && script[cursor].f <= time) {
    const s = script[cursor++];
    foes.push({ t: 0, path: s.path, y0: s.y });
  }
  for (const e of foes) e.t++;
}

function draw() {
  cls(1);
  for (const e of foes) {
    const x = 250 - e.t * 1.3;
    const y = e.y0 + (e.path === "wave" ? sin(e.t * 0.06) * 18 : 0);
    circfill(x, y, 5, 9);
  }
  rectfill(0, 156, 240 * time / LOOP, 4, 6);
  for (const ev of SCRIPT) rectfill(240 * ev.t * 60 / LOOP, 154, 1, 6, 2);
  print("TIME " + (time / 60).toFixed(1) + "   NEXT ENTRY " + cursor + "/" + script.length, 4, 4, 2);
}
```

## Paths: where a creature is at time t

Creatures in this game do not chase or steer. Each follows a **path**: a function that takes the
frames since it appeared and gives back a place. (The Game design pages on
[enemies](design-brains.md#patrols) and [paths](design-paths.md) cover creatures that think. A shmup
mostly does not need them: the player must *learn* a wave, so it must be the same every time.)

Because the place depends only on `t`, five creatures started 13 frames apart fly in a perfect line with
no code to keep them in line.

`paths.js` knows five kinds. The paths themselves are in
[`data/paths.json`](open:skyfire/data/paths.json?find=swoop).

**Line** and **sine** are one line each:

```js
out.x = START_X + p.vx * t;
out.y = y0 + sin(t * p.freq) * p.amp;
```

`amp` is how many pixels up and down. `freq` is how fast: one full wave takes `2 * PI / freq` frames, so
`0.06` is a wave about every 105 frames.

### The Bezier curve

A swoop needs a real curve. A **cubic Bezier** curve is drawn from four points: it starts at `p0`, ends at
`p3`, and is pulled toward `p1` and `p2` without touching them. For `u` going from 0 to 1:

```
B(u) = (1-u)^3 p0  +  3 (1-u)^2 u p1  +  3 (1-u) u^2 p2  +  u^3 p3
```

[In code](open:skyfire/paths.js?find=function%20bezier), with `v = 1 - u`:

```js
function bezier(a, b, c, d, u) {
  const v = 1 - u;
  return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d;
}
```

Call it once for x and once for y. Why does it work? Look at the four weights. At `u = 0` they are
1, 0, 0, 0: the curve is exactly at `p0`. At `u = 1` they are 0, 0, 0, 1: exactly at `p3`. In between,
they always add up to 1, so `B(u)` is a *blend* of the four points (a
[lerp](design-numbers.md#lerp-part-of-the-way-from-here-to-there) between four things instead of two), and the
middle points get their say in the middle of the trip. The `swoop` path is:

```json
"swoop": {"kind": "bezier", "frames": 250, "pts": [[252, 20], [40, 0], [20, 170], [252, 135]]}
```

In from the top right, pulled hard toward the left edge near the top, then toward the left edge near the
bottom, and out at the bottom right: a big C that sweeps past the bird.

### The spline

A Bezier is one bend. For a loop or a zigzag you want a curve *through* a list of points. A
**Catmull-Rom spline** does that: between each pair of points it uses their two neighbours to decide how
to leave and arrive, so the joins are smooth. [The formula is in paths.js](open:skyfire/paths.js?find=function%20catmull).
You only need to know how to use it: list the points, and say how many frames each leg takes (`per`).

### Swoop and leave

The `perch` kind is three pieces glued by time: ease in from the edge, hover, speed away.
[See perch in paths.js](open:skyfire/paths.js?find=perch(p).

While flying in, `x = p.x + (START_X - p.x) * k * k` with `k = 1 - t / p.in`.
`k` runs from 1 down to 0, and `k * k` falls quickly at first and slowly at the end, so the creature
rushes in and settles. That is an *ease out* (see [Easing](design-numbers.md#easing-the-shape-of-a-movement)).
Turrets like the puffer and the urchin use it: they arrive, fire for four seconds, and go. If you have not
shot them by then, they leave and you get nothing.

## The hitbox is not the picture

Emberwing's picture is 16 pixels wide. The part of her that can be hit is a circle with a radius of 1.5
pixels: [`HIT_R` in state.js](open:skyfire/state.js?find=HIT_R). Every shmup does this, for three reasons.

1. **Room to dodge.** A ring of 30 bullets at 60 pixels out has about 12 pixels between bullets. A
   16-pixel hitbox cannot pass. A 3-pixel one can, with room to choose where.
2. **Near misses feel wonderful.** A bullet sliding through your wing and *not* hitting you is the best
   feeling the genre has. A big hitbox removes every one of them.
3. **Unfair hits feel terrible.** With a box the size of the picture, the corners (which are empty
   pixels) get hit. The player sees a miss and loses a life.

The Game design page calls this [the box is not the picture](design-collisions.md#the-box-is-not-the-picture).
Here it is taken to the extreme, and the rule runs in **both** directions, always in the player's favour:

| Thing | Its picture | What counts |
|---|---|---|
| The bird against bullets | 16 px | radius 1.5 |
| An enemy bullet | 6 to 8 px | radius 1.5 to 3.5 (smaller than it looks) |
| The bird against a creature's body | 16 px each | 60% of the creature's radius |
| Your shots against a creature | 8 px | the creature's whole radius, plus 3 (bigger than it looks) |

The test itself is [circle against circle](design-collisions.md#circle-against-circle), with one saving: it
compares *squared* distances (`dx * dx + dy * dy < reach * reach`), so there is no square root for each of
400 bullets.

**Focus** is what makes a tiny hitbox usable. Hold it and the bird flies at under half speed
(`TUNE.FOCUS`) with the circle drawn on her. Tick **Show hitboxes** under the screen to see every circle
in the game as a box: `hitbox()` calls are left in `player.js` and `enemies.js` for that.

```demo title="A big box, a tiny circle, and grazing"
// Arrow keys fly. Hold B to focus (slow, shows the hitbox). A switches the hitbox size.
const HIT_SMALL = 1.5, HIT_BIG = 7;    // radius in pixels
const GRAZE = 11;                      // a miss this close is a graze
const SPEED = 2.2, FOCUS = 1.0;
let big = false, hits = 0, grazes = 0, flash = 0, tick = 0;
const p = { x: 50, y: 80 };
const bullets = [];

function update() {
  if (btnp("a")) { big = !big; hits = grazes = 0; }
  const s = btn("b") ? FOCUS : SPEED;
  p.x = clamp(p.x + ((btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)) * s, 8, 232);
  p.y = clamp(p.y + ((btn("down") ? 1 : 0) - (btn("up") ? 1 : 0)) * s, 8, 152);
  if (++tick % 40 === 0) {
    for (let i = 0; i < 14; i++) {
      const a = i * PI * 2 / 14 + tick * 0.01;
      bullets.push({ x: 180, y: 80, vx: cos(a), vy: sin(a), grazed: false });
    }
  }
  const r = big ? HIT_BIG : HIT_SMALL;
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx; b.y += b.vy;
    const dx = b.x - p.x, dy = b.y - p.y, d2 = dx * dx + dy * dy;
    if (d2 < (r + 2) * (r + 2)) { hits++; flash = 8; bullets.splice(i, 1); }
    else if (!b.grazed && d2 < GRAZE * GRAZE) { b.grazed = true; grazes++; }
    else if (b.x < -8 || b.x > 248 || b.y < -8 || b.y > 168) bullets.splice(i, 1);
  }
  if (flash > 0) flash--;
}

function draw() {
  cls(flash > 0 ? 4 : 1);
  for (const b of bullets) circfill(b.x, b.y, 2, b.grazed ? 9 : 12);
  rectfill(p.x - 8, p.y - 5, 16, 10, 5);          // "the picture"
  if (btn("b") || big) { circ(p.x, p.y, GRAZE, 10); circfill(p.x, p.y, big ? HIT_BIG : HIT_SMALL, 2); }
  print((big ? "BIG HITBOX" : "TINY HITBOX") + "   HITS " + hits + "   GRAZES " + grazes, 4, 4, 2);
  print("A: SWITCH SIZE   HOLD B: FOCUS", 4, 150, 3);
}
```

Play it both ways for twenty seconds each and compare the hit counts. Nothing else changed.

## Grazing and the chain

A tiny hitbox makes the game fair. It also makes it possible to play very safely, far from everything,
which is dull. So the scoring pays for danger. Open `scoring.js`.

- A **graze** is a bullet that comes within `GRAZE_R` (11 pixels) and misses. Each bullet pays once
  (`b.grazed`). [See graze()](open:skyfire/scoring.js?find=export%20function%20graze).
- The **chain** is a meter from 0 to 100. A kill adds 5, a big kill 15, a graze 3. After 70 frames with
  neither, it drains by 0.2 a frame.
- The **multiplier** is `1 + flr(chain / 12.5)`: x1 to x9. Every kill is worth its points times that.

The four numbers at the top of the file are the whole design. Make `CHAIN_REST` long and the chain is
easy to hold, so everyone sits at x9 and it means nothing. Make `CHAIN_DRAIN` fast and one quiet second
costs everything, which feels cruel in the gaps the timeline leaves on purpose. The values chosen let a
full meter survive about nine quiet seconds.

There is a second, simpler chain in `items.js`: each **medal** you catch is worth 100 more than the last,
up to 1000, and missing one resets it. Two systems, one idea: *keep doing the risky thing without a break.*

## Weapons and pickups are data

Open [`data/weapons.json`](open:skyfire/data/weapons.json?find=seekers). A weapon is a name and four levels.
A level is how often it fires and a list of shots:

```json
{"every": 6, "shots": [{"dy": -5, "ang": 0, "spd": 7, "dmg": 1.5, "kind": 0}, {"dy": 0, ...}, {"dy": 5, ...}]}
```

`fireWeapon()` in `shots.js` reads the list and nothing more. The four weapons differ only in numbers and
two switches:

| Weapon | What its data says | Good for |
|---|---|---|
| SPARK | straight shots, more of them per level | bosses: all the damage in one line |
| FAN | 3 then 5 pellets spread over up to 60 degrees | swarms |
| LANCE | slow to fire, `"pierce": true` | lines of creatures: it goes through them |
| SEEKERS | weak, `"home": 0.09` | staying alive: you can dodge without aiming |

Holding focus squeezes every angle and offset to 35%, so the FAN becomes a narrow stream when you need it.

**Homing** is the one piece of maths here, in [`steer()`](open:skyfire/shots.js?find=function%20steer):

```js
const want = atan2(best.y - s.y, best.x - s.x);
const diff = atan2(sin(want - s.ang), cos(want - s.ang));
s.ang += clamp(diff, -s.home, s.home);
```

The middle line is the trick. Plain `want - s.ang` can come out as "turn 350 degrees left" when "10
degrees right" is meant. Passing the difference through `sin`, `cos` and back through `atan2` always gives
the short way round, between `-PI` and `PI`. Then the turn is clamped, so a seeker curves instead of
snapping. ([Turning toward something](design-math.md#turning-toward-something-a-little-at-a-time) has more.)

Pickups are one letter each in the data (`"drop": "P"`): Power, Weapon, Bomb, Medal, Life. Balance is done
with a little arithmetic. A level-1 SPARK does 2 damage every 6 frames, which is 20 a second. A gull has
6 health, so it lasts a third of a second under fire. A puffer has 16: nearly a second, which is long
enough for it to fire once. Those two sentences are how every health number was chosen.

## The bomb and invulnerability frames

The bomb is the panic button. [`useBomb()`](open:skyfire/player.js?find=function%20useBomb) takes one bomb,
starts a 60-frame timer, sets `ship.inv` and flashes the screen white.
For the next 60 frames `tickBomb()` wipes every bullet (each becomes 20 points and a pink puff) and hurts
everything on screen every sixth frame. `ship.inv` is the **invulnerability frames** counter: while it
is above zero, [`hurtShip()`](open:skyfire/player.js?find=export%20function%20hurtShip) returns on its first
line, and the bird blinks so you can see you are safe.

The same counter is set after losing a life. Without it, a bullet sitting on the spot where you reappear
would take a second life before you could move. 150 frames is two and a half seconds: long enough to get
your bearings, short enough that you cannot fly through a whole boss pattern. Losing a life also clears
the screen, refills bombs to three and drops the power-up you lost where you can catch it again. Each of
those is a small kindness from [Forgiving the player](design-feel.md#forgiving-the-player).

## Bosses are lists of phases

Open [`data/bosses.json`](open:skyfire/data/bosses.json?find=squall). The first stage's boss:

```json
{"id": "squall", "name": "THE SQUALL", "art": 0, ..., "phases": [
  {"hp": 300, "move": {"kind": "bob", "x": 196, "amp": 34, "speed": 0.02}, "fire": [
    {"p": "fan", "n": 7, "width": 1.3, "spd": 1.4, "kind": 1, "every": 95, "first": 50, "tell": 30},
    {"p": "ring", "n": 27, "spd": 0.77, "twist": 0.22, ...}]},
  {"hp": 320, "move": {"kind": "eight", ...}, "fire": [ ...a spiral, and aimed bursts... ]}
]}
```

Each phase has its own health, its own movement and its own `fire` list, written exactly like a
creature's. [`nextPhase()`](open:skyfire/boss.js?find=function%20nextPhase) swaps them:

```js
function nextPhase(e) {
  const ph = e.def.phases[++e.phase];
  e.hp = e.maxHp = ph.hp;
  e.down = false;
  e.inv = 60;
  e.tell = 0;
  setFire(e, ph.fire);
}
```

When a phase's health runs out the boss wipes its own bullets, flashes, cannot be hurt for a second and
starts the next list. So the player always meets a new pattern on a clean screen. This is a
[state machine](design-brains.md#one-thing-at-a-time-the-state-machine) whose states are rows of data.

A boss moves by formula too: a *figure of eight* is two sines, with x swinging twice as fast as y.
The boss then glides 6% of the way to `(tx, ty)` every frame
([smoothing](design-numbers.md#smoothing-chase-the-target-by-a-fraction)), which also turns the jump between
two phases' movements into a slide. A **mid-boss** is the same thing with `"mid": true` and
`"like": "puffer"`: it borrows a creature's picture and `spr()` draws it at `scale: 2`.

### Telegraphing

A pattern you could not have seen coming is not difficulty, it is a coin toss. Every attack in this game
warns first. The `tell` number is how many frames before. In
[`runEmitter()`](open:skyfire/emitters.js?find=THE%20TELEGRAPH):

```js
if (!em.told && em.left === 0 && em.t <= tell) {
  em.told = true;
  em.aim = aimAngle(e.x, e.y);
  em.gy = clamp(ship.y + spread(70), 28, H - 28);
  if (e.tell < em.t) e.tell = em.t;
  if (tell >= 24) snd('tell', 20);
}
```

Three things happen at the warning, not at the shot. The creature starts blinking orange (and a boss
opens its mouth and draws a closing ring). A sound plays. And the attack is **decided**: the aim angle is
locked and the wall's gap is chosen. From that moment the player can read the attack before a single
bullet exists. A wall shows pink bars down the right edge with a hole where the gap will be. An aimed
burst goes where you *were* when the warning began, so moving during the warning is always the answer.
[Telegraphing](design-brains.md#telegraphing) on the enemies page has more on choosing these times.

## Rank: difficulty that follows you

One fixed difficulty is too hard for a newcomer and too soft for an expert. Arcade shooters solved this
decades ago with a hidden number called **rank**. Open
[`rank.js`](open:skyfire/rank.js?find=export%20function%20updateRank):

```js
export function updateRank(floor) {
  G.rank = clamp(G.rank + CLIMB, floor, 1);
  G.bulletSpeed = 1 + G.rank * SPEED_GAIN;
  G.fireRate = 1 - G.rank * RATE_GAIN;
}
```

Rank runs from 0 to 1. It climbs by 0.0001 every frame you survive, which is about 0.36 a minute. Losing
a life takes off 0.25, and a bomb takes off 0.08. At rank 1 bullets fly 40% faster and creatures wait 35%
less between volleys. Each stage has a floor (0, 0.15, 0.3) so stage 3 never plays like stage 1.

The effect is a rubber band. Play well and the game leans on you. Get hit and it backs off for a minute.
Most players never notice; they only notice that the game feels "about right".
[Getting harder](design-brains.md#getting-harder) discusses the idea in general. The danger is making it
too strong: if dying makes the game *much* easier, dying becomes a tactic. That is why rank only touches
two gentle numbers, and never the timeline.

## Hit-stop and slow motion

Both are a few lines in [`worldRuns()`](open:skyfire/fx.js?find=export%20function%20worldRuns), which the
play scene asks once per frame:

```js
export function worldRuns() {
  if (fx.stop > 0) { fx.stop--; return false; }
  if (fx.slow > 0) { fx.slow--; return fx.slow % 3 === 0; }
  return true;
}
```

**Hit-stop** freezes the whole world for a few frames at the moment something big happens: 4 frames for a
large creature, 8 for a boss phase, 10 when you are hit, 14 when a boss goes down. The picture holds
still just long enough for your eye to register the hit. [Hit-stop](design-feel.md#hit-stop) on the game
feel page lets you try different lengths.

**Slow motion** lets the world move one frame in three. It follows a boss's death for about two seconds
while a string of explosions goes off. Because the console's step never changes
([why the step never changes](design-physics.md#why-the-step-never-changes)), slow motion is done by
*skipping* updates, not by scaling speeds. Everything stays exact, including the timeline.

Why does the play scene return early instead of each object checking? Because then nothing can forget.
[Pause, and slow motion](design-loop.md#pause-and-slow-motion) shows the same pattern.

## The scrolling sky

Nothing in a shmup really travels. The bird stays on the screen and the world slides past. Open `sky.js`:
one number, `sky.x`, goes up every frame, and every part of the backdrop scrolls by `sky.x` times its own
speed. Far things get a small speed and near things a big one. That is **parallax**
([Parallax](design-worlds.md#parallax) explains why it reads as depth).

Each stage's backdrop is a list of **bands** in [`data/stages.json`](open:skyfire/data/stages.json?find=CLOUD%20CANYON):

```json
{"layer": 0, "y": 16, "h": 56, "speed": 0.12},
{"layer": 1, "y": 104, "h": 16, "speed": 0.22},
{"layer": 3, "y": 120, "h": 40, "speed": 0.3, "sea": true},
{"layer": 2, "y": 0, "h": 32, "speed": 0.8}
```

*Draw map layer 0, but only in screen rows 16 to 72, at 12% speed.* `drawSky()` sets `clip()` to the band
and then calls `layer()`.

The `clip()` is a performance decision. `layer()` visits every pixel of the area it may draw in. The far
clouds only ever appear in a 56-row strip, so there is no reason to visit the other 104 rows. Measured on
the title screen, drawing the four layers whole takes about 1.8 ms a frame; in bands it takes about 0.2.

### Per-line scroll

The sea uses `lineScroll`: a function that gives an *extra* scroll for each row of the screen.
[See seaLine](open:skyfire/sky.js?find=const%20seaLine).

```js
const HORIZON = 120;
const seaLine = (y) => sky.x * (y - HORIZON) * 0.03 + sin(y * 0.6 + sky.x * 0.05) * 1.5;
```

Row 120 is the horizon: extra speed zero. Each row further down adds 3% of `sky.x`. So the bottom row
(159) moves at the band's 0.3 plus 39 times 0.03, which is about 1.5 pixels a frame, five times faster
than the horizon. A flat strip of tiles tips away from you like a floor. The small `sin` term makes the
water roll. This is how 16-bit consoles drew roads and seas, one scanline at a time.

The three stages share the same tiles. Their moods come from repainting palette 1 with `setpal()` when a
stage starts, and stage 3's lightning is three colours swapped to pale for a few frames.

```demo title="Parallax bands and a per-line sea"
// No art needed: stripes stand in for tiles. UP / DOWN change the scroll speed.
const HORIZON = 100;         // the screen row where the sea begins
const TILT = 0.03;           // extra speed per row below the horizon
const BANDS = [              // y, height, speed, colour, spacing
  [20, 30, 0.12, 15, 70],
  [60, 24, 0.3, 3, 50],
  [0, 16, 0.8, 2, 90],
];
let x = 0, speed = 1;

function update() {
  if (btnp("up")) speed = min(4, speed + 0.5);
  if (btnp("down")) speed = max(0, speed - 0.5);
  x += speed;
}

function draw() {
  cls(10);
  for (const [y, h, sp, c, gap] of BANDS) {
    clip(0, y, W, h);
    for (let i = -1; i < W / gap + 1; i++) {
      const cx = i * gap - (x * sp) % gap;
      circfill(cx + gap / 2, y + h, h * 0.8, c);        // a "cloud": only its top shows in the band
    }
  }
  clip();
  for (let y = HORIZON; y < H; y++) {
    const off = x * (0.3 + (y - HORIZON) * TILT) + sin(y * 0.6 + x * 0.05) * 1.5;
    rectfill(0, y, W, 1, 9);
    for (let i = -1; i < 5; i++) {
      const sx = i * 64 - off % 64 + (y * 37) % 64;     // each row's dashes start somewhere different
      rectfill(sx, y, 10, 1, y % 3 ? 9 : 2);
    }
  }
  rectfill(0, HORIZON, W, 1, 2);
  print("SPEED " + speed.toFixed(1) + "   UP / DOWN", 4, 4, 1);
}
```

## Scenes, saving, and the order of a frame

There are five [scenes](design-loop.md#scenes-one-game-several-screens). `scenes/play.js` runs one stage,
and its `update()` is the whole game in order:

```js
updateShip();
tickBomb();
updateShots();
const touched = updateEnemies();
updateBoss();
const shot = updateBullets();
if (touched || shot) hurtShip();
```

The bird moves first, so her shots start from where she is *now*. Shots land before creatures fire back.
Bullets move last, so a hit is judged against where everything really is this frame.
[The order inside update()](design-loop.md#the-order-inside-update) is worth a read if this is new.

`input.js` folds the keyboard, a gamepad and the mouse into one `pad`
([`readPad()`](open:skyfire/input.js?find=export%20function%20readPad), and see
[Input as intent](design-loop.md#input-as-intent)). With the mouse the bird flies *toward* the pointer at
her normal top speed; if she jumped to it, the mouse could cross a wall of bullets in one frame.

The high-score table is the only save data. [`addRow()`](open:skyfire/table.js?find=export%20function%20addRow)
inserts in order, trims the list and calls `save()`; `loadTable()` checks what `load()` gives back before
trusting it. Taking a continue resets the score, so the table only holds runs made on one set of lives.

The game uses its own seeded random numbers ([`rng.js`](open:skyfire/rng.js?find=export%20function%20rand)),
seeded the same way at the start of every game. With the timeline and the paths that makes the whole game
**deterministic**: the same buttons give the same game. It is what makes a shmup learnable, and what made
this one testable ([Seeds](design-numbers.md#seeds-random-but-the-same-every-time)).

## The performance budget

A budget is a promise about the worst frame: *the game will never ask for more than this.* The pool sizes
are that promise, in [`state.js`](open:skyfire/state.js?find=export%20const%20LIMIT):

```js
export const LIMIT = { BULLETS: 400, SHOTS: 96, ENEMIES: 48, PARTS: 300, ITEMS: 24 };
```

### How it was measured

The console has 16.7 ms for each frame. The numbers under the screen show how much `update` and `draw`
take. To find out what a bullet costs, a test version of the game kept the screen topped up with a set
number of bullets and averaged 1,500 frames (in Node, on a laptop; a phone is perhaps five times slower):

| Bullets on screen | update + draw |
|---|---|
| 0 | 0.15 ms (almost all of it the sky) |
| 100 | 0.17 ms |
| 200 | 0.20 ms |
| 400 | 0.25 ms |
| 800 | 0.34 ms |
| 1,600 | 0.54 ms |

So a bullet costs about a quarter of a millionth of a second, and the console could draw thousands. The
limit of 400 is not about speed. It was chosen for two other reasons:

- **Readability.** At 240 x 160, more than about 300 bullets is a pink screen, not a pattern.
- **Headroom.** The measured peak in a full play-through is about 140 bullets, 26 shots, 11 creatures and
  5 pickups. The limits are three or four times the peak, so a new pattern or a future stage has room.

Sparks are the exception: they *do* reach their limit of 300 when a boss explodes, and a few are refused.
That is on purpose. When a pool is full, `spawn()` returns nothing and the game carries on. For bullets
that would be a bug you could see; for sparks nobody can tell. Decide in advance what your game gives up
first when it is busy, and make it the thing that does not matter.

### Keeping to it

Press **SELECT** while playing for the budget screen
([`drawBudget()`](open:skyfire/hud.js?find=function%20drawBudget)): how full each pool is, its peak, and how
many spawns it ever refused. If `LOST` appears next to BULLETS after you add a pattern, you have broken
the budget, and you know before a player does. The rest of the budget is habits, all covered above: pools,
reused option objects, bands instead of whole layers, squared distances, and text that is only rebuilt
when its number changes (the score in `hud.js`).

## Things to try

Each of these was tried on the real game. They go from changing a number to adding a system.

1. **Feel the hitbox.** In `state.js` change `HIT_R: 1.5` to `HIT_R: 6` and play stage 1. Then put it back.
   This is the fastest way to understand why the number is so small.
2. **Retune a weapon.** In `data/weapons.json`, give the first SPARK level `"every": 3`. It now fires twice
   as fast. What should happen to `dmg` to keep it fair?
3. **Add a wave.** In `data/stage1.json` add
   `{"t": 5, "spawn": "kite", "form": "trio", "path": "wave", "y": 80},` near the top. Use **START AGAIN**
   from the pause menu to see it. Then move it later: is t = 5 too early for a creature that shoots fans?
4. **Draw a new path.** In `data/paths.json` add
   `"dip": {"kind": "bezier", "frames": 200, "pts": [[252, 30], [150, 30], [150, 150], [-30, 60]]},`
   and use `"path": "dip"` in a wave. Sketch the four points on paper first.
5. **Make a formation.** In `data/formations.json` add `"diamond": [[0, 0], [10, -18], [10, 18], [20, 0]],`
   and spawn gnats in it.
6. **Give a boss a new phase.** In `data/bosses.json` add a third entry to the Squall's `phases`:
   `{"hp": 200, "move": {"kind": "chase", "x": 198, "speed": 0.03, "glide": 0.02}, "fire": [{"p": "hook", "n": 12, "spd": 1, "turn": 0.03, "frames": 60, "twist": 0.4, "kind": 2, "every": 70, "first": 40, "tell": 30}]}`.
   The health bar grows a third pip by itself.
7. **Invent a pattern.** In `patterns.js` write
   `export function cross(em, x, y, spd, kind, pal) { em.ang += 0.26; ring(x, y, 4, spd, em.ang, kind, pal); ring(x, y, 4, spd * 0.7, em.ang, kind, pal); }`.
   In `emitters.js` import it and add `cross(e, em, f, x, y) { cross(em, x, y, f.spd, f.kind, f.pal); },`
   to `FIRE`. Now `"p": "cross"` works in any `fire` list. Give it to the puffer.
8. **Add an eleventh creature.** Add a row to the end of `data/enemies.json`, for example
   `{"id": "wisp", "name": "Wisp", "pal": 4, "hp": 4, "r": 6, "score": 150, "fire": [{"p": "stream", "spd": 1.4, "amp": 8, "freq": 0.15, "kind": 0, "every": 90, "first": 30, "burst": 4, "gap": 8}]}`,
   and spawn it in a stage. The eleventh creature's picture is tiles 200 and 202 (two 16 x 16 frames): they
   are empty, so draw it in the **ART** tab or it will be invisible.
9. **A new system: the auto-bomb.** Many modern shooters spend a bomb for you if you are hit while holding
   one. In `player.js`, at the top of `hurtShip()` after the first `if`, add
   `if (G.bombs > 0 && G.bombT === 0) { useBomb(); return; }`. Play it. It is kinder, but is it better? A
   common answer is to make the automatic bomb cost two bombs.

## How I would take this further

- **Replays.** The game is deterministic, so a replay is just the list of buttons held each frame. Store
  one byte per frame with `save()` and play it back on the title screen as an attract mode.
- **A scoring item for cancelled bullets.** When a boss phase ends, bullets could turn into small medals
  that fly to the bird, instead of plain points. It is the same pool and a lot more joy.
- **Options.** Small helpers that follow the bird's past positions (keep the last 30 positions in a ring
  of numbers) and fire their own shots from the weapon data.
- **A second loop.** After the ending, play the three stages again with every rank floor raised by 0.4.

## What I would do differently

- **Seconds or frames, not both.** The timeline is in seconds and everything else is in frames. It reads
  well, but `"every": 110` beside `"t": 14` is one more thing to explain. I would use beats of the music
  for both, so waves land on the tune.
- **Paths as offsets.** Bezier points are absolute screen positions, so a formation's "pixels down" shifts
  the whole curve. Points relative to the start would make curves easier to reuse at any height.
- **One emitter list, three slots.** A creature can have at most three entries in `fire`, because the pool
  makes three emitters per creature. A fourth stops the game with a message, but only when that creature
  first appears. It should be checked when the data loads, like the names are.
- **A real difficulty choice.** Rank is a good default, but some players want to *choose* easy. A menu
  option that simply sets the rank floor and ceiling would take ten lines.
