# Tutorial: how Deepwell is built

Deepwell is the explore-and-unlock platformer among the example games. The village well has run dry, and
Wren, the well-keeper's apprentice, climbs down with a copper ladle to find out why. Below is one connected
world of 34 rooms in four areas. Five charms are hidden in it, and each one opens paths you have already
walked past. People call this kind of game a "metroidvania".

Open the game first (**Project ▾ → Example games → Deepwell**), press **Run** and play the first area: find
the Moss Grip and beat Mossback. Then come back here with the **CODE** tab open.

The project is 42 code files and 7 data files. Do not read it front to back. Read this page, and open each
file when it is mentioned.

## What you will learn

- How to write a hero as a **state machine**: one word for what she is doing, and a table of which word may
  follow which.
- How abilities can be plain **flags** in a small save record, and how the same flags open doors in the world.
- How the game **proves** before you play that it can be finished, in order, with no way to get stuck. This is
  a search over every (room, flags) pair: the name for it is **model checking**.
- How a world of rooms can be typed as **text** on one grid of screens, and why the map screen then draws itself.
- How the **camera** looks ahead, follows jumps lazily and stays inside the room.
- Where the **feel** comes from: coyote time, jump buffering, hit-stop, knock-back, squash and stretch.
- How a game this size was actually tested: a world proof, a bot that plays it to the end, and thousands of
  frames of random buttons.

## A tour of the files

Everything hangs off `main.js`, which runs the world proof and opens the title scene.

| File | What it is |
|---|---|
| `main.js` | starts the game, runs the world proof |
| `state.js` | tile, flag and colour numbers, the five charms, the shared `game` and `hero` objects |
| `record.js` | the save record: everything the world remembers |
| `input.js` | buttons folded into one `pad` of intentions; mouse helpers for menus |
| `fx.js` | hit-stop, banners, dust and sparks |
| `tiles.js` | "what is at this pixel?": walls, planks, vines, water, spikes |
| `mover.js` | moving a box through that world, planks and rafts included |
| `world.js` | the grid of rooms: who is next to whom |
| `logic.js` | the world proof |
| `rooms.js` | paints one room from its text and fills it with things |
| `camera.js`, `backdrop.js` | where the screen looks; the far layers and each area's colours |
| `blocks.js`, `things.js` | blocks that break, gates; charms, hearts, wellstones, levers, rafts |
| `hero/core.js` | Wren's state machine, her numbers, being hurt |
| `hero/ground.js`, `air.js`, `other.js` | the twelve states |
| `hero/ladle.js`, `hero/draw.js` | what a swing or a stomp hits; which picture to draw |
| `foes/base.js` and nine more | what creatures share, then one small file per creature |
| `bosses/common.js` and three more | what bosses share, then Mossback, Old Pincer and the Stopper |
| `ui/hud.js`, `map.js`, `menu.js`, `pause.js` | hearts and hints; the map screen; a menu you can click; pause |
| `scenes/title.js`, `howto.js`, `play.js`, `ending.js` | one file per screen |
| `data/rooms-a.json` ... `rooms-d.json` | the 34 rooms, as text |
| `data/areas.json`, `charms.json`, `foes.json` | the four areas, five charms, nine creatures |

Two files are worth reading first. **`state.js`** holds the objects everything shares (a file that imports a
plain `let` gets a copy that goes stale, so shared things live inside objects). **`scenes/play.js`** is the
conductor: its `update()` is the order of one frame, and its `draw()` paints back to front.

```js
    game.rec.frames++;                       // the speedrun clock only counts frames that were played
    updateThings();                          // rafts first: they carry Wren before she moves herself
    updateHero();
    updateFoes();
    updateBoss();
    tryDoors();
    if (hero.state !== 'dead') checkExit();      // a falling body must not carry the game into the next room
    markSeen();
    follow();
```

If you ever wonder "when does X happen?", the answer is a line in this list.

## The thought process

This section is the story of how the game was made, in the order it was made, with the wrong turns left in.
That order matters more than any single file.

### 1. The smallest version that is a game

A metroidvania is a big idea, so the first version was small on purpose: one room, one box that runs and
jumps, solid tiles. No charms, no creatures. The only question it had to answer was "does moving feel good?",
because nothing built later can rescue a jump that feels bad. The jump numbers came from
[the jump page](design-jump.md): pick the height and the time to the top, work out gravity from them, then
add a heavier fall, a cut when the button is let go, coyote time and a jump buffer.

### 2. Rooms as text

The second step was a way to make rooms quickly, because the game would need thirty of them. Drawing them in
the MAP tab is slow to change, so each room is **typed**: 15 characters by 10 for every screen, one character
per 16x16 block. `#` is ground, `=` a plank, `H` a vine, `w` water, `^` thorns, digits are creatures. Then
`rooms.js` repaints the one map from that text every time Wren walks into a room. This is **data-driven
design**: the rooms are data, and one small function turns data into a place.

Text has a second gift. Each room also says where it sits on a big grid of screens (`gx`, `gy`). Walking off
the right edge of a room leads into whichever room owns the next cell of the grid. Nothing else joins rooms
together, so there are no door lists to keep in step, and the map screen is the same grid drawn small.

### 3. A hero that cannot get confused

With rooms came more moves: climb, swim, dash, wall slide, attack, stomp. The first attempt used flags
(`jumping`, `dashing`, `climbing`...). Within a day there was a bug where Wren could dash while dead, and
another where she swam in mid-air. Twelve true-or-false flags can be set in 4096 ways and only twelve of them
make sense. So the hero became a **state machine**: one word, and a table. See
[The hero as a state machine](#the-hero-as-a-state-machine) below.

### 4. Locks, keys and the fear of getting stuck

Then the charms. Each charm is a flag in the save record, and each lock in the world is "this way needs
these flags". The fear with locks and keys is the **soft lock**: a player walks somewhere they cannot leave,
and cannot finish. Playing the game yourself only tests the one path you took. So the game got a checker
that tries **every** path. See [Proving the world can be finished](#proving-the-world-can-be-finished).

### 5. Then everything else

Creatures (each a tiny state machine with a warning before it attacks), bosses, the camera, the map screen,
saving, sound. Each was added as its own file with one job.

### 6. What went wrong, and how it was found

These are real. Each one taught something.

**The striped screen.** The first time the whole game ran, the play screen was vertical stripes. A
`watch("cam", cam.y)` in `camera.js` showed `NaN`. The room's height in pixels was `NaN` because
`SCREEN_H` was `undefined` in `world.js`. The cause was one line in `state.js`:
`export const SCREEN_W = 15, SCREEN_H = 10;`. The console's module loader only exported the first name of a
line that declares two. Splitting it into two lines fixed it. Lesson: when a number is impossible, `watch()`
it, then walk backwards to where it was made.

**The room you could not leave.** The proof said the game could be finished. The first room could not be
left. The proof checks the **claims** each room makes ("from here you can walk to a2"); it cannot check
that the tiles agree with the claim. The exit of the first room was tucked under a ledge with no way down
to it. A bot that played the game (see [Testing it](#testing-it)) found it in its first second. Lesson: a
proof of the plan is not a test of the building.

**The rafts that never met.** Two rafts in Raft Hall were meant to carry Wren across a pool. They were
started from a number based on where they were placed, and the two numbers happened to be almost the same,
so they moved in step and the gap between them never closed. The fix is to start each raft half a trip after
the one before, so neighbours swing towards each other.

**Climbing one wall.** The first rooms asked Wren to climb a single wall by kicking off it again and again.
The bot never managed it, and when stepped frame by frame (**Pause** then **Step** under the screen) the
reason was plain: a kick carries her 36 pixels out, and by the time the stick has turned her round she has
fallen further than the kick lifted her. There were two choices: change the kick, or change the rooms. The
kick felt good, so the rooms changed: every climb became a **chimney**, two walls two or three blocks apart,
which is how Celeste and Super Meat Boy do it.

**Rescued onto the thorns.** Touching thorns hurts and then carries Wren back to the last place she stood
safely. One "safe" place was one pixel from a bed of thorns, so holding right after the rescue hurt her
again at once, round and round. A safe place now also needs no thorns within 12 pixels either side.

**Falling into the next room.** When Wren dies she pops up and falls off the screen. Falling off the bottom
of a room is also how you walk into the room below. So a dying Wren in Snapper Run arrived, dead, in the
Quiet Stair. One line in `play.js` now skips the exit check while she is dead.

**Half a hole.** A stomp breaks the cracked floor under Wren's feet. Under one foot, that is one block of
three, and the vine below sat under a block that had not broken. Now a cracked floor gives way all at once
(a **flood fill** over the joined `c` blocks).

**Too slow.** Each frame took 1.6 ms. A CPU profile (node's `--cpu-prof`) showed half the time inside
`layer()`, in a small function called for every pixel. The backdrops were drawn with `{ wrap: true }`, and
wrapping costs a division per pixel. The backdrop maps were made big enough for the biggest room instead,
and only the title (which scrolls forever) still wraps. The frame time fell to 0.7 ms.

## The hero as a state machine

Open [hero/core.js](open:deepwell/hero/core.js?find=export%20const%20NEXT). Wren is always in exactly one of
twelve states: idle, run, jump, fall, wall, dash, attack, pound, climb, swim, hurt, dead. The table says
which state may follow which:

```js
export const NEXT = {
  idle: ['run', 'jump', 'fall', 'attack', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  run: ['idle', 'jump', 'fall', 'attack', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  jump: ['jump', 'fall', 'attack', 'pound', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  ...
  dead: [],
};
```

And there is exactly one door between states:

```js
export function go(name) {
  if (!NEXT[hero.state].includes(name)) { log('hero: no way from ' + hero.state + ' to ' + name); return false; }
  const from = hero.state;
  hero.state = name;
  hero.st = 0;                        // frames spent in this state
  if (STATES[name].enter) STATES[name].enter(from);
  return true;
}
```

Three things fall out of this for free.

1. **Impossible combinations cannot be written.** `dead` leads nowhere, so a dead Wren cannot dash. If some
   code tries, `go()` refuses and writes the attempt to the Output panel, so the mistake shows up the first
   time it happens, with its name on it.
2. **`hero.st` counts frames in the current state.** An attack is "frames 3 to 9 can hit", a stomp "hangs
   for 8 frames, then falls". No separate timers.
3. **The picture is one lookup.** [hero/draw.js](open:deepwell/hero/draw.js?find=const%20FRAME) picks the
   picture from `hero.state`, instead of untangling a dozen booleans.

Each state is an object with `update()` and maybe `enter()`, signed in with `define()`. The states live in
three files grouped by where Wren's feet are: [hero/ground.js](open:deepwell/hero/ground.js?find=function%20onFloor),
`air.js` and `other.js`. States that share moves share small helpers: `tryJump()`, `tryDash()`, `tryAttack()`,
`tryClimb()`. Each returns true if it changed the state, so a state's update reads like a sentence:

```js
  return tryJump() || tryDash() || tryAttack() || tryClimb();
```

The general technique is called a **finite state machine** with a **transition table**.
[The brains page](design-brains.md#one-thing-at-a-time-the-state-machine) builds one for an enemy; here the
same idea runs the hero. Try it in a box of your own. The table is at the top; take `'dash'` out of `jump`'s
list and watch the dash be refused in mid-air.

```demo title="A hero as a state machine"
// A box with five states and a table of which may follow which.
// Arrows run, A jumps, R dashes. The Output panel would show refusals; here they flash red.
const NEXT = {
  idle: ['run', 'jump', 'fall', 'dash'], run: ['idle', 'jump', 'fall', 'dash'],
  jump: ['fall', 'dash'], fall: ['idle', 'run', 'dash'], dash: ['fall', 'idle'],
};
const GRAVITY = 0.3, JUMP = -5, RUN = 1.5, DASH = 5, DASH_TIME = 10, FLOOR = 130;
const h = { x: 40, y: FLOOR, vx: 0, vy: 0, state: 'idle', st: 0, face: 1 };
let refused = 0, said = '';

function go(name) {
  if (!NEXT[h.state].includes(name)) { refused = 20; said = h.state + ' -> ' + name + '?'; return false; }
  h.state = name; h.st = 0;
  if (name === 'jump') h.vy = JUMP;
  if (name === 'dash') { h.vx = h.face * DASH; h.vy = 0; }
  return true;
}

function update() {
  const dir = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  if (dir) h.face = dir;
  h.st++; if (refused > 0) refused--;
  const s = h.state;
  if (btnp('r')) go('dash');
  if (btnp('a') && (s === 'idle' || s === 'run' || s === 'jump')) go('jump');
  if (h.state === 'dash') {
    h.x += h.vx;
    if (h.st >= DASH_TIME) go(h.y >= FLOOR ? 'idle' : 'fall');
  } else {
    h.vx = dir * RUN; h.x += h.vx;
    if (h.state === 'jump' || h.state === 'fall') { h.vy += GRAVITY; h.y += h.vy; }
    if (h.state === 'jump' && h.vy >= 0) go('fall');
    if (h.state === 'fall' && h.y >= FLOOR) { h.y = FLOOR; h.vy = 0; go(dir ? 'run' : 'idle'); }
    if (h.state === 'idle' && dir) go('run');
    if (h.state === 'run' && !dir) go('idle');
  }
  h.x = clamp(h.x, 0, W - 10);
}

function draw() {
  cls(1);
  rectfill(0, FLOOR + 14, W, 16, 3);
  rectfill(h.x, h.y, 10, 14, h.state === 'dash' ? 9 : 6);
  print('STATE: ' + h.state.toUpperCase(), 4, 4, 2);
  print('FRAMES IN IT: ' + h.st, 4, 12, 2);
  if (refused) print('REFUSED ' + said.toUpperCase(), 4, 24, 4);
  print('ARROWS RUN  A JUMP  R DASH', 4, 150, 3);
}
```

### The numbers that are the feel

`TUNE` at the top of `hero/core.js` holds every number Wren moves by. Speeds are pixels per frame.

| Name | Value | What it does |
|---|---|---|
| `RUN`, `ACCEL`, `GRIP` | 1.5, 0.25, 0.3 | top speed; speeding up; slowing down when you let go |
| `AIR` | 0.16 | steering in the air (less than on the ground) |
| `JUMP` | -4.9 | the speed a jump starts with |
| `GRAVITY`, `FALL` | 0.22, 0.34 | pull while rising with A held; pull otherwise |
| `CUT` | -1.6 | let go of A early and the rise is cut to this |
| `COYOTE`, `BUFFER` | 6, 7 | frames of kindness after a ledge, and before landing |
| `DASH_SPEED`, `DASH_TIME` | 4.5, 10 | a dash covers 45 pixels |
| `KICK_X`, `KICK_Y`, `KICK_LOCK` | 2.3, -4.5, 9 | the wall kick, and how long steering is off after it |

The jump height follows from two of these. Rising with A held, the speed starts at 4.9 and loses 0.22 every
frame, so it reaches zero after 4.9 / 0.22 = 22 frames. The height is the average speed times the time:

```
height = v * v / (2 * g) = 4.9 * 4.9 / (2 * 0.22) = 24.01 / 0.44 = 54.6 pixels
```

That is 3.4 blocks. **Every room is built around that number**: a ledge 3 blocks up is an easy jump, 4 blocks
is impossible without help. The second jump starts at 4.3, which adds 4.3 * 4.3 / 0.44 = 42 pixels, so with
the Feather Wren reaches 96 pixels, 6 blocks.

Sideways, a full jump lasts 22 frames up and about 18 down (54.6 pixels at 0.34: the square root of
2 * 54.6 / 0.34 is 18), so 40 frames at 1.5 pixels a frame is 60 pixels. A bed of thorns 3 blocks wide is
48 pixels, plus Wren's own 10, less 4 for the kind spike box: 54. That was too tight for a first area, so the
early thorn beds are 2 blocks wide, and the 5-block beds are there on purpose: they need the dash.

Change `JUMP` to -5.6 and the height becomes 71 pixels, 4.5 blocks: the world proof still passes (it only
knows the claims), but the Feather is no longer needed in several places. That is why the numbers come first
and the rooms second, and why changing a number late means walking every room again.

### Coyote time and jump buffering

Two counters in `updateHero()` make jumping forgiving:

```js
  hero.buffer = pad.jump ? TUNE.BUFFER : hero.buffer - 1;
  hero.coyote = hero.ground ? TUNE.COYOTE : hero.coyote - 1;
```

`buffer` remembers a press for 7 frames, so pressing A just before landing still jumps. `coyote` lets a jump
start for 6 frames after running off a ledge. [The jump page](design-jump.md#small-kindnesses-coyote-time-and-jump-buffering)
explains both with demos. One detail is special to this game: hit-stop freezes the world, and a press made
during the freeze must not be lost. [input.js](open:deepwell/input.js?find=function%20freezePad) keeps a
press waiting across frozen frames.

### The wall and the chimney

The wall state is short. Push into a wall that is not slick while falling, and Wren slides slowly. Press A
and she kicks up and away, with steering off for 9 frames so the kick carries:

```js
    if (hero.buffer > 0) {
      hero.vx = -hero.wallSide * TUNE.KICK_X;
      hero.face = -hero.wallSide;
      hero.lock = TUNE.KICK_LOCK;               // steering is off for a moment, so the kick carries
      hero.kick = true;
      return go('jump');
    }
```

Here is why a single wall cannot be climbed with these numbers. In the 9 locked frames she travels
2.3 * 9 = 21 pixels out. Then steering back at 0.16 a frame takes 2.3 / 0.16 = 14 frames just to stop, and as
long again to come back. The kick lifts her 4.5 * 4.5 / 0.44 = 46 pixels, but over those 40 or so frames
she falls more than that. Two walls 32 or 48 pixels apart work beautifully: the kick carries her across in
about 15 frames, still rising, onto the other wall. So the rooms use chimneys. Slick stone (`%`) has the
slick flag, which `gripAt()` in [tiles.js](open:deepwell/tiles.js?find=export%20function%20gripAt) refuses,
so the designer can say "no climbing here" with one character.

```demo title="Kicking up a chimney"
// Two walls. Fall against one while pushing into it to slide; press A to kick across.
const SLIDE = 0.9, KICK_X = 2.3, KICK_Y = -4.5, LOCK = 9, AIR = 0.16, G = 0.22, GAP = 40;
const L = 120 - GAP / 2 - 8, R = 120 + GAP / 2;          // the inner faces are at L + 8 and R
const h = { x: 115, y: 140, vx: 0, vy: 0, wall: 0, lock: 0 };
let best = 140;

function update() {
  const dir = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  const onFloor = h.y >= 140;
  if (h.wall) {
    h.vy = min(h.vy + 0.15, SLIDE);
    if (btnp('a')) { h.vx = -h.wall * KICK_X; h.vy = KICK_Y; h.lock = LOCK; h.wall = 0; }
    else if (dir !== h.wall) h.wall = 0;
  } else {
    if (h.lock > 0) h.lock--;
    else if (dir) h.vx += clamp(dir * 1.5 - h.vx, -AIR, AIR);
    if (onFloor && btnp('a')) h.vy = -4.9;
    h.vy = min(h.vy + G, 4.6);
  }
  h.x += h.vx; h.y += h.vy;
  if (h.x <= L + 8) { h.x = L + 8; h.vx = 0; if (dir < 0 && h.vy > 0) h.wall = -1; }
  if (h.x + 10 >= R) { h.x = R - 10; h.vx = 0; if (dir > 0 && h.vy > 0) h.wall = 1; }
  if (h.y >= 140) { h.y = 140; h.vy = 0; h.wall = 0; }
  if (h.y < 0) { h.y = 140; best = 140; }                 // out of the top: start again
  best = min(best, h.y);
}

function draw() {
  cls(1);
  rectfill(L, 0, 8, 154, 3); rectfill(R, 0, 8, 154, 3);
  rectfill(0, 154, W, 6, 3);
  rectfill(h.x, h.y, 10, 14, h.wall ? 12 : 6);
  line(L + 8, best, R, best, 9);
  print('PUSH INTO A WALL, THEN A', 4, 4, 2);
  print('GAP ' + GAP + '  HIGHEST ' + flr(154 - best), 4, 12, 9);
}
```

Set `GAP` to 100 and try again: that is the single-wall problem.

## Abilities are flags

Open [record.js](open:deepwell/record.js?find=export%20function%20newRecord). The whole game is rebuilt from
two things: the room files, which never change, and this record, which only grows.

```js
export function newRecord() {
  return {
    v: 1,
    room: 'a1', sx: 40, sy: 130,      // where the last wellstone was (the start, until one is touched)
    flags: [],                        // charms, the key, beaten bosses, pulled levers, broken floors
    items: [],                        // hearts and tempers taken, as "room:cell"
    broken: {},                       // soft and cracked blocks gone, per room
    seen: [],                         // map cells visited, as y * 16 + x
    hearts: 4, dmg: 1,
    frames: 0, deaths: 0, done: false,
  };
}
```

A charm is just a word in `flags`: `'wall'`, `'dash'`, `'swim'`, `'stomp'`, `'double'`. A beaten boss is
`'boss1'`, a pulled lever `'sw_c1'`, a stomped-through floor `'crack_c3'`. The hero asks `has('dash')`
before dashing; the world asks the same question before painting a gate. One question, two uses: **the
same flag gates both movement and the world.**

Nothing in memory says "this door is open". When `rooms.js` paints a room, a gate `G` is simply not painted if
the room's gate flag is held, and a broken block is not painted if its cell is in `broken`. Painting is a
pure function of (room text, record). That is why saving is one `save()` call and why nothing can get out of
step. [The worlds page](design-worlds.md#saving) calls this "save the facts, rebuild the rest".

Changing the world is therefore always two steps, as [blocks.js](open:deepwell/blocks.js?find=list.push%28cell%29)
shows: change the tile with `mset()` so it looks and collides right **now**, and write a fact in the record
so it is painted the same way **next time**. Skip the second step and the block grows back when you leave.

Dying keeps what you found. Only the place you wake up moves back, to the last wellstone, and only a
wellstone writes the record to the browser. So the record in memory can be "ahead" of the saved one; quit
without touching a wellstone and the newest finds are lost, which is the old, fair deal of save points.

## Proving the world can be finished

This is the heart of the game, and the part most worth stealing.

Every room file lists two kinds of claim. `links` says "from here you can walk to room X if you hold these
flags". `gives` says "in here you can earn this flag if you hold these". For example Grip Hollow, where the
Moss Grip lies:

```json
{"area":0,"id":"a6","name":"Grip Hollow","gx":5,"gy":2,"links":{"a5":["wall"],"c1":["wall","sw_c1"]},"gives":{"A":{"flag":"wall","needs":[]}},
```

You can fall into Grip Hollow from Snapper Run, but you cannot get back out to a5 without the grip, and the
way east to c1 is shut until a lever far away is pulled.

### States and a breadth-first search

A **state** is a pair: which room, which flags. Flags are turned into bits so a whole set of flags is one
number (a **bitmask**), and a state is one number too: `mask * roomCount + roomIndex`. From the start state
(a1, no flags) [logic.js](open:deepwell/logic.js?find=for%20%28let%20q%20%3D%200) visits every state that can be
reached:

```js
  for (let q = 0; q < queue.length; q++) {
    const key = queue[q], i = key % N, mask = (key - i) / N;
    if (i === end && holds(mask, endNeed)) wins.push(key);
    for (const e of extras) if (e.room === i && holds(mask, e.need)) e.found = true;
    for (const l of links[i]) if (holds(mask, l.need)) visit(key, mask * N + l.to);
    for (const g of gives[i]) if (holds(mask, g.need) && !(mask & g.bit)) visit(key, (mask | g.bit) * N + i, names[Math.log2(g.bit)]);
  }
```

`holds(mask, need)` is `(mask & need) === need`: "do I hold every flag this needs?". The queue grows as new
states are found, and the loop walks it until nothing new turns up. This is a **breadth-first search**
(BFS): states are visited in order of how many steps they are from the start.

### Walking backwards to find soft locks

Reaching the ending is not enough. A soft lock is a state you can **get into** from which the ending can no
longer be reached. So the search also records, for every state, which states lead into it. Then it walks
**backwards** from every winning state:

```js
  const good = new Set(wins), stack = wins.slice();
  while (stack.length) for (const from of back.get(stack.pop()) || []) if (!good.has(from)) { good.add(from); stack.push(from); }
```

Every reached state that this backward walk never touches is a soft lock, and is reported with its room and
the flags held.

### Asking "what if"

`prove()` then asks more questions by running the search again with one flag **forbidden** (never handed out):

- Without `wall`, can the game still be won? It must not be, or the Moss Grip is pointless.
- Without `wall`, can `dash` still be had? If so, the charms do not come in the intended order.
- Is every heart and temper collectable by someone?

The verdict goes into `game.proof`, the Output panel shows it, and the title screen prints
`WORLD CHECKED: 606 STATES` in its corner. Break a link on purpose (exercise 4) and it prints
`WORLD CHECK FAILED` in red, with the reasons in the Output panel.

The name for this is **model checking**: build a small model of the game (rooms and flags) and check every
behaviour of the model, instead of a few behaviours of the real thing. The model is tiny, so the check takes
a few milliseconds at start-up. Its weakness was told above: it trusts the claims. That is why the game also
has a bot.

```demo title="Proving a small world"
// Five rooms. A key in room 3 opens the door from 1 to 4. The search finds every
// (room, has-key) state and walks back from the win. Press A to break a link.
const ROOMS = [[30, 40], [100, 40], [170, 40], [170, 110], [100, 110]];
let links = [[0, 1, 0], [1, 0, 0], [1, 2, 0], [2, 1, 0], [2, 3, 0], [3, 2, 0], [1, 4, 1], [4, 1, 1]];
const KEY_ROOM = 3, GOAL = 4;
let result = null;

function prove() {
  const seen = new Set(['0,0']), queue = [[0, 0]], back = {}, wins = [];
  for (let q = 0; q < queue.length; q++) {
    const [r, k] = queue[q];
    if (r === GOAL) wins.push(r + ',' + k);
    const next = links.filter((l) => l[0] === r && (!l[2] || k)).map((l) => [l[1], k]);
    if (r === KEY_ROOM && !k) next.push([r, 1]);
    for (const [r2, k2] of next) {
      const id = r2 + ',' + k2;
      (back[id] = back[id] || []).push(r + ',' + k);
      if (!seen.has(id)) { seen.add(id); queue.push([r2, k2]); }
    }
  }
  const good = new Set(wins), stack = wins.slice();
  while (stack.length) for (const f of back[stack.pop()] || []) if (!good.has(f)) { good.add(f); stack.push(f); }
  result = { seen, good };
}

function init() { prove(); }
function update() {
  if (btnp('a')) { links = links.filter((l) => !(l[0] === 3 && l[1] === 2)); prove(); }
  if (btnp('b')) { links = [[0, 1, 0], [1, 0, 0], [1, 2, 0], [2, 1, 0], [2, 3, 0], [3, 2, 0], [1, 4, 1], [4, 1, 1]]; prove(); }
}
function draw() {
  cls(1);
  for (const [a, b, needKey] of links) line(ROOMS[a][0] + 12, ROOMS[a][1] + 8, ROOMS[b][0] + 12, ROOMS[b][1] + 8, needKey ? 6 : 3);
  ROOMS.forEach(([x, y], i) => {
    const s0 = result.seen.has(i + ',0'), s1 = result.seen.has(i + ',1');
    const stuck = (s0 && !result.good.has(i + ',0')) || (s1 && !result.good.has(i + ',1'));
    rectfill(x, y, 24, 16, stuck ? 4 : s0 || s1 ? 7 : 3);
    print('' + i, x + 10, y + 5, 1);
  });
  print('GREEN REACHED  RED SOFT LOCK  YELLOW NEEDS KEY', 4, 140, 2);
  print('A: CUT THE WAY BACK FROM 3   B: MEND IT', 4, 150, 3);
  print('STATES ' + result.seen.size + '  ' + (result.good.has('0,0') ? 'WINNABLE' : 'NOT WINNABLE'), 4, 4, 2);
}
```

Cut the link and room 3 turns red: you can walk in, take the key, and never get out. That is the exact bug the
checker exists to catch.

## A world typed as text

### Painting a room

[rooms.js](open:deepwell/rooms.js?find=export%20function%20loadRoom) clears the one map (60 by 60 tiles, big
enough for the biggest room) and walks the room's text. Each character becomes a 16x16 block: four tiles
placed with `mset()` by `setBlock()`. The three map layers each have one job: layer 0 decorations, layer 1
everything solid (the only layer `collidelayers(1)` lets collide), layer 2 water, drawn **in front** of Wren
so she is seen through it.

One small trick makes the ground look built rather than stamped: a `#` with open air above it gets the mossy
"top" tile, and one in five of the others gets a second stone tile, chosen by `(bx * 7 + by * 3) % 5`, so the
pattern is the same every visit.

### Tiles that mean something

The console's `solid()` only knows walls. A platformer has more kinds of ground than that, so each kind is
one **tile flag**, set on the tiles in the ART tab: 0 solid, 1 one-way, 2 vine, 3 water, 4 spikes, 5 slick,
6 soft, 7 cracked. [tiles.js](open:deepwell/tiles.js?find=export%20function%20plankAt) asks every question
about the map, so no other file ever mentions a tile number. Only the bottom half of a thorn block has the
spike flag, and `touching()` tests six points pulled in by 2 pixels: brushing a corner does not count.
[The walls page](design-walls.md#tiles-that-mean-something) explains flags in general.

### One-way planks and rafts

A plank only exists for feet coming **down** onto it from above. [mover.js](open:deepwell/mover.js?find=export%20function%20moveY)
handles both planks and rafts with that one rule: before falling by `dy`, look for a plank top or a raft top
between where the feet are now and where they will be, and if there is one, fall only that far.

```js
      for (let b = ceil(feet / 8) * 8; b <= next; b += 8) {
        if (plankAt(o.x + 1, b) || plankAt(o.x + o.w / 2, b) || plankAt(o.x + o.w - 2, b)) { stop = b; break; }
      }
```

Tile tops are every 8 pixels, so the loop tests each one the feet pass: a fast fall can never tunnel through.
Down and A on a plank sets `hero.drop` for 8 frames, during which the test is skipped. The top block of a vine
counts as a plank too, or you could never step off a vine onto the ledge it leads to.

```demo title="A one-way plank"
// The plank only stops feet coming down from above. Jump up through it with A;
// hold down and press A to drop through. The red line is the test between old and new feet.
const G = 0.3, JUMP = -5.6, PLANK = { x: 80, y: 90, w: 80 }, FLOOR = 140;
const h = { x: 110, y: FLOOR - 14, vx: 0, vy: 0, drop: 0 };
let lastFeet = 0, nextFeet = 0;

function onGround() { return h.y + 14 >= FLOOR || (h.vy === 0 && h.y + 14 === PLANK.y && over()); }
function over() { return h.x + 10 > PLANK.x && h.x < PLANK.x + PLANK.w; }

function update() {
  h.vx = ((btn('right') ? 1 : 0) - (btn('left') ? 1 : 0)) * 1.5;
  if (h.drop > 0) h.drop--;
  if (btnp('a') && onGround()) {
    if (btn('down') && h.y + 14 === PLANK.y) h.drop = 8;
    else h.vy = JUMP;
  }
  h.vy = min(h.vy + G, 5);
  h.x = clamp(h.x + h.vx, 0, W - 10);
  lastFeet = h.y + 14; nextFeet = lastFeet + h.vy;
  // the one rule: only when falling, only if the plank top lies between old and new feet
  if (h.vy > 0 && !h.drop && over() && lastFeet <= PLANK.y && nextFeet >= PLANK.y) { h.y = PLANK.y - 14; h.vy = 0; }
  else h.y += h.vy;
  if (h.y + 14 >= FLOOR) { h.y = FLOOR - 14; h.vy = 0; }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, 20, 3);
  rectfill(PLANK.x, PLANK.y, PLANK.w, 4, 14);
  rectfill(h.x, h.y, 10, 14, h.drop ? 9 : 6);
  line(h.x - 4, lastFeet, h.x - 4, nextFeet, 4);
  print('A JUMP   DOWN + A DROP THROUGH', 4, 4, 2);
}
```

### The grid, the map and the percentage

[world.js](open:deepwell/world.js?find=grid.cells) reads every room's `gx`, `gy` and size and fills a table
from "x,y" to room. It also looks at each screen's border characters: any border block that is not `#` or
`%` is a way through, stored as four bits (north, east, south, west) in `room.open`. Walking off an edge is
then one lookup in [scenes/play.js](open:deepwell/scenes/play.js?find=function%20checkExit), and the map
screen in `ui/map.js` draws a box for every cell you have stood in, with a gap in the line where `room.open`
says there is a way through. Nothing on the map is drawn by hand. A cell you have not seen, but which a
seen neighbour opens into, is drawn as a faint outline: a hint of where to go next.

The item percentage counts charms, the key, hearts and tempers. The total is counted from the room text
(every `A`, `+`, `*` and `K`), so adding a heart to a room changes the percentage without touching any code.

### Moving between rooms

A room change is a short **fade and slide**: 8 frames out, the map is repainted, Wren is put just inside the
new room, 8 frames in, while the camera slides 2 pixels a frame the way she is going. Coming up through a
floor needs one kindness: she is given at least 4.4 pixels a frame of upward speed, or she would arrive in the
doorway and fall straight back out.

## The camera

[camera.js](open:deepwell/camera.js?find=export%20function%20follow) follows three rules, in this order, each
explained on its own in [the camera page](design-camera.md):

1. **Look ahead.** Aim 28 pixels in front of Wren in the direction she faces. The aim swings round slowly
   (4% of the way each frame), so turning round does not jerk the screen.
2. **Be calm up and down.** Close 7% of the vertical gap each frame, but 22% when Wren is within 40 pixels of
   the top or bottom edge. Small hops barely move the screen; a long fall is followed quickly.
3. **Stay in the room.** Clamp to the room's edges. A room one screen big therefore never scrolls: it is
   locked. During a boss fight the room's exits are also shut (`game.locked`).

```js
  cam.lead = lerp(cam.lead, hero.face * LEAD, LEAD_SPEED);
  const t = target();
  cam.x = lerp(cam.x, t.x, FOLLOW_X);
  const sy = hero.y - cam.y;                        // where Wren is on the screen
  const hurry = sy < EDGE || sy > H - EDGE - hero.h;
  cam.y = lerp(cam.y, t.y, hurry ? HURRY_Y : FOLLOW_Y);
```

`lerp(a, b, k)` moves `a` a fraction `k` of the way to `b`; done every frame, it is the "chase by a fraction"
smoothing of [the numbers page](design-numbers.md#smoothing-chase-the-target-by-a-fraction). The last two
lines of `follow()` snap to the target when within half a pixel, because a lerp never quite arrives and the
room would shimmer for ever.

```demo title="Look ahead, lazy up and down, stay in the room"
// A dot in a room three screens wide. The yellow box is the screen.
// Arrows move, A jumps. Try turning round and watch the look-ahead swing.
const LEAD = 28, LEAD_SPEED = 0.04, FOLLOW_X = 0.14, FOLLOW_Y = 0.07, HURRY_Y = 0.22, EDGE = 20;
const ROOM_W = 720, ROOM_H = 300, SCALE = 1 / 3;
const p = { x: 100, y: 280, vy: 0, face: 1 };
const cam = { x: 0, y: 0, lead: 0 }, VW = 240, VH = 160;

function update() {
  const dir = (btn('right') ? 1 : 0) - (btn('left') ? 1 : 0);
  if (dir) p.face = dir;
  p.x = clamp(p.x + dir * 2, 0, ROOM_W - 8);
  if (btnp('a') && p.y >= 280) p.vy = -7;
  p.vy += 0.25; p.y = min(p.y + p.vy, 280);
  cam.lead = lerp(cam.lead, p.face * LEAD, LEAD_SPEED);
  const tx = clamp(p.x - VW / 2 + cam.lead, 0, ROOM_W - VW);
  const ty = clamp(p.y - VH / 2, 0, ROOM_H - VH);
  cam.x = lerp(cam.x, tx, FOLLOW_X);
  const sy = p.y - cam.y;
  cam.y = lerp(cam.y, ty, sy < EDGE || sy > VH - EDGE ? HURRY_Y : FOLLOW_Y);
}

function draw() {
  cls(1);
  const ox = 0, oy = 30;
  rect(ox, oy, ROOM_W * SCALE, ROOM_H * SCALE, 3);
  rect(ox + cam.x * SCALE, oy + cam.y * SCALE, VW * SCALE, VH * SCALE, 6);
  circfill(ox + p.x * SCALE, oy + p.y * SCALE, 2, 12);
  line(ox + p.x * SCALE, oy + p.y * SCALE, ox + (p.x + cam.lead) * SCALE, oy + p.y * SCALE, 9);
  print('ARROWS MOVE  A JUMP', 4, 4, 2);
  print('LEAD ' + flr(cam.lead) + '  CAM ' + flr(cam.x) + ',' + flr(cam.y), 4, 14, 9);
}
```

## Creatures: small machines with a warning

Every creature is a plain object with one word saying what it is doing (`f.state`) and a frame count
(`f.t`). [foes/base.js](open:deepwell/foes/base.js?find=export%20function%20hurtFoe) does everything they
share: being hit, flashing white for 8 frames, knock-back (unless the creature is `heavy`), hurting Wren on
touch, dropping a heart now and then, drawing. Each kind's own file only decides how the word changes, and
is between 16 and 31 lines long.

The rule every creature follows: **a warning before every attack**. The snapper opens its mouth and shakes
for 26 frames before it lunges; the emberhog paws the ground for 28; the lampfly hovers still for 24, then
dives at where Wren **was**, so a moving player is never hit. The shared `tell()` stops the creature, plays
the `tell` sound, and `drawFoes()` jiggles it one pixel left and right. [The brains page](design-brains.md#telegraphing)
calls this telegraphing.

```js
    } else if (f.state === 'tell') {
      f.alt = true;
      if (f.t >= 26) { set(f, 'lunge'); f.vx = f.face * 2.2; f.vy = -3.2; f.ground = false; }
```

Each creature also has a **reward** after its attack: the snapper rests for 44 frames, the emberhog that hits
a wall is dizzy for 50. Watching the warning, stepping back and hitting it while it rests is the whole lesson,
and it is taught by the first snapper without a word.

The nine kinds, in `data/foes.json` order (the digit in the room text): mossling, snapper, drip, lampfly,
spitter, pike, emberhog, cinder, wisp.

## Hits that feel like hits

[hero/ladle.js](open:deepwell/hero/ladle.js?find=hitStop%284%29) decides what a swing or a stomp hits. A swing
lasts 14 frames; frames 3 to 9 can hit, before that is the wind-up and after it the recovery. Each swing may
hit each creature once (`hero.swung`). When anything is hit:

- **Hit-stop**: the whole game holds still for 4 frames (`game.stop`). A kill holds 5, a charm 24.
- **Knock-back**: the creature flies 1.8 pixels a frame away; Wren slides back 1.2.
- **Flash**: the creature is drawn with palette 7, which is all white, for 8 frames.
- **Sparks** with `burst()`, and a sound on the same frame.

When Wren is hurt she gets 70 frames of **invulnerability**, blinking every 3 frames, is knocked away from
whatever hurt her, and the screen shakes. Thorns and deep water also carry her back to the last safe spot.
[The feel page](design-feel.md#hit-stop) has the reasoning behind each number. Try it: the hit-stop is the
difference between a tap and a blow.

```demo title="Hit-stop"
// Press B to swing at the post. Up and down change how many frames the world freezes.
let stop = 0, STOP_FRAMES = 4, swing = 0, flash = 0, kick = 0, hits = 0;
const post = { x: 140, y: 100 };

function update() {
  if (btnp('up')) STOP_FRAMES = min(STOP_FRAMES + 1, 30);
  if (btnp('down')) STOP_FRAMES = max(STOP_FRAMES - 1, 0);
  if (stop > 0) { stop--; return; }            // the whole world holds still
  if (btnp('b') && swing === 0) swing = 14;
  if (swing > 0) {
    swing--;
    if (swing === 8) { stop = STOP_FRAMES; flash = 8; kick = 6; hits++; shake(2, 6); burst(post.x, post.y + 10, [6, 9], 8); }
  }
  if (flash > 0) flash--;
  kick *= 0.8;
}

function draw() {
  cls(1);
  rectfill(0, 130, W, 30, 3);
  rectfill(100, 106, 12, 24, 12);
  if (swing > 3 && swing < 11) line(112, 112, 112 + (14 - swing) * 3, 104 + swing, 2);
  rectfill(post.x + kick, post.y, 12, 30, flash ? 2 : 14);
  print('B SWING   UP/DOWN FREEZE: ' + STOP_FRAMES + ' FRAMES', 4, 4, 2);
  print('HITS ' + hits, 4, 14, 9);
}
```

## Bosses that test the newest charm

Each boss is an exam on the charm found just before it, and the room is the hint.

- **Mossback** (after the Moss Grip) leaps at Wren and sends three shock waves each way along the floor
  when it lands. One jump clears one wave and lands in the next; clinging to one of the two tall walls clears
  them all.
- **Old Pincer** (after the Gust Charm) charges wall to wall in a corridor too low to jump over. A dash makes
  Wren untouchable for its 10 frames, exactly long enough to pass through a crab. After it hits a wall it sees
  stars: that is when to swing.
- **The Stopper** (after the Stone Heel and the Feather) only feels a stomp, on the crystal on top, and while
  it hovers that top is higher than one jump.

[bosses/common.js](open:deepwell/bosses/common.js?find=game.locked%20%3D%20true) holds what they share. The
fight starts only when Wren is properly inside and on the ground, so she is never hit in the doorway. Then the
`g` blocks become gates, the boss tune starts, and a banner names the boss. Winning writes the boss's flag
into the record, which opens the `G` gates for good. Each boss turns angrier at half its hearts: shorter waits,
more runs, shots. The Stopper refuses every hit but a stomp with one function, `takes(b, how)`.

## The rest, briefly

- **Areas** share every tile. `setArea()` in [backdrop.js](open:deepwell/backdrop.js?find=copypal) copies one
  of palettes 8 to 11 onto palette 1, so one set of tiles has four moods. Slot 15 of the room palette breathes
  with one `setpal()` a frame, so every crystal and door glows at once. Two backdrop maps sit behind the room at
  20 to 60% of the camera's speed: **parallax**, as on [the worlds page](design-worlds.md#parallax).
- **Hints without words.** The first rooms float button pictures, not sentences. `print()` swaps `{A}` for the
  right key or pad button, so the hint is true for whatever the player holds. Each hint can say which charm
  must be held (`needs`) and which flag makes it go away (`until`).
- **Menus you can click.** `ui/menu.js` moves with the pad **or** the mouse, and only follows the mouse when
  it really moved, so the two never fight.
- **The speedrun clock** counts only frames that were played (not pauses, not the map), is shown on the map
  screen and the ending, and the best time is kept with `save()`.
- **Sound.** Effects take turns on channels 7, 6, 5 and 4 (the console's own rule), so they seldom cut into
  the tune. There are seven tunes: the title, one for each area, the bosses and the spring.

## Testing it

A game with locks can be broken in ways a person only finds after an hour of play. Four kinds of test were
used, and they found different bugs.

1. **The world proof** runs at every start. It catches mistakes in the plan.
2. **A bot that plays to the end.** A scratch script drives the real game through its buttons, one segment at
   a time: walk from the title to the Moss Grip, climb the chimney out, beat Mossback, ride the rafts, take
   the dash and dash the thorns, and so on through all five charms, the key, three bosses and the spring.
   Some segments start with a teleport, the bot's hearts are topped up, and in a few rooms the creatures are
   removed so that a segment tests the climbing rather than the bot's fighting. Writing the bot found the
   unreachable exit, the rafts in step, the single-wall climb and the thorn traps above.
3. **Random buttons** for 32,000 frames over eight seeds, some dropped into random rooms with random flags.
   This finds crashes, and every `go()` the table refused (none).
4. **Save and load**: touch a wellstone, start a fresh console, choose Continue, check the room and flags.

To debug by hand, the console's tools are enough. `watch('state', hero.state)` in `updateHero()` shows the
state live. Tick **Show hitboxes**: every creature, boss and Wren call `hitbox()`, so you see the boxes that
really collide (Wren's is 10 by 14, smaller than her picture). **Pause** and **Step** walk one frame at a
time, which is how the wall-kick numbers were understood. And with [live editing](code-editor.md#live-editing)
you can change a number in `TUNE` while standing in a room and feel the difference at once.

## Things to try

Each of these was tried on the finished game. They go from changing a number to adding a system.

1. **A floatier jump.** *(Easy.)* In `hero/core.js` set `GRAVITY: 0.18`. By the sums above Wren should now
   rise 4.9 * 4.9 / 0.36 = 67 pixels; measured in the game, a held jump went from 52 to 64 pixels (the frames
   are steps, not a smooth curve, so a few pixels are lost). Which ledges in the first area no longer need the
   Moss Grip? *Hint: the proof will not notice; only playing does. Set it back afterwards.*
2. **A sturdier Wren.** *(Easy.)* In `record.js` change `hearts: 4` to `hearts: 6`, then choose **New game**
   (a saved game keeps its own number). The HUD draws as many hearts as the record says.
3. **Slower snappers.** *(Easy.)* In `foes/snapper.js` change `f.t >= 26` to `f.t >= 40`. The warning now
   lasts 40 frames instead of 26, and the first snapper becomes a gentler teacher.
4. **Break the world on purpose.** *(Easy.)* In `data/rooms-a.json` change a4's link to a7 from `["wall"]`
   to `["dash"]`. Run the game: the title says `WORLD CHECK FAILED`, and the Output panel says why: "the
   ending cannot be reached", then a list of soft locks. The dash is behind Mossback, and now Mossback is
   behind the dash. Put it back.
5. **Show the clock.** *(Medium.)* In `ui/hud.js` change the import to `import { has, clock } from
   '../record.js';` and add `print(clock(game.rec.frames), W - 40, 4, C.CREAM, { shadow: C.INK });` as the
   last line of `drawHud()`. Speedrunners like to see it.
6. **A secret room.** *(Medium.)* Add a room to `data/rooms-a.json` below the Wellhead, with `"id": "a12"`,
   `"gx": 0, "gy": 1`, ten rows of fifteen characters, a heart `+` somewhere, and a vine in column 12 that
   reaches its top row (`"############H##"` as the first row, an `H` in column 12 of every row below it down
   to the floor). Give it `"links": {"a1": []}` and `"gives": {"+": {"needs": []}}`. Then change the
   Wellhead's last row to `"############b##"`, a soft block right above the vine, and add `"a12": ["stomp"]`
   to its links. With the Stone Heel, stomp through the floor, take the heart and climb the vine back up.
   *Hint: the title still says WORLD CHECKED, and the map shows the new cell once you stand in it.*
7. **Report rooms nobody can reach.** *(Harder.)* In `logic.js`, at the end of `search()`, find every room
   that appears in no reached state. A state's room is `key % N`, so
   `const reached = new Set([...seen.keys()].map((key) => key % N));` and then
   `rooms.filter((r, i) => !reached.has(i))` are the lost ones. Return their ids as `never`, and in `prove()`
   push `'never reached: ' + id` into `problems` for each. Test it by adding a room with no links at all.
8. **A new creature.** *(Harder.)* Copy `foes/mossling.js` to `foes/beetle.js` and sign it in as
   `kind(9, ...)`. Add a tenth entry to `data/foes.json` (copy the mossling's and change `"pal"` to `4`
   for an ember-coloured one). Import the new file in `scenes/play.js` beside the others, and in `rooms.js`
   add `else if (ch === '0') spawnFoe(9, px, py);` after the line that spawns `1` to `9`. Make it faster
   (`0.4` becomes `0.8`), and instead of turning at once, have it stop in a `'tell'` state for 20 frames
   first. Put a `0` in a room and watch it think.

## How I would take this further

- **A real level editor for rooms.** Rooms as text are quick to type and easy to read, but a small in-game
  editor that paints characters into `data/rooms-*.json` would be quicker still.
- **Check the tiles, not just the claims.** A second checker could simulate Wren's jump arcs over the room text
  (how high, how far, with which charms) and compare what it finds to each room's `links`. That would have
  caught the unreachable exit before any bot ran.
- **More secrets.** Breakable walls that hide a whole room, and a map that marks secrets found.
- **A fourth boss** that tests everything at once, and a harder second loop for speedrunners.

## What I would do differently

- **Design the rooms against the numbers from the first day.** The jump height, the dash length and the wall
  kick decide what a room means. Several rooms were drawn before the wall kick was tuned, and had to be
  rebuilt as chimneys.
- **Write the bot early.** It found more real bugs than anything else, and each bug it found was cheap to fix
  because the room was fresh in mind.
- **Keep creatures away from doorways.** A snapper two blocks inside a door lunged at everyone who came in
  and knocked them back out, again and again. A short rule ("nothing hostile within three blocks of an
  entrance") belongs in the checker.
