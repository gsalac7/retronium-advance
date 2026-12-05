# Tutorial: how Puddlewick is made

Puddlewick is a small farm at the edge of a small town. You till the grass, plant seeds, water them and go to bed.
While you sleep the crops grow. In the morning you pick what is ripe and sell it at the stalls in town, where five
people keep their own timetables. There are hens and goats, a jam pot and a cheese press, a stove for cooking, a pond
for fishing and a board of small jobs. A season is seven days, about fifteen minutes. The game cannot be lost.

A farm game looks gentle, but it is full of ideas that every bigger game needs: a clock that is not the frame count,
things that change while you are not looking, a world the player rebuilds tile by tile, an inventory, prices, people
with somewhere to be, and a save file that has to keep working after the game changes. This page is about those ideas,
and about the order they were built in.

It builds on [Tutorial: how Lantern Road is made](tutorial-lantern.md). That page covers walking on a tile map,
scenes, talking, the menu helper and saving one state object. This page does not explain them again. It starts where
Lantern Road stops.

## What you will learn

- **A game clock decoupled from frames.** Minutes that pile up at a speed you choose: 1 while walking, 0 in menus, 90
  while asleep.
- **State machines driven by data.** A crop is three numbers and one row of a table.
- **Catching up on time you did not watch**, three ways: stepping the night, a timestamp for machines, and a sum for
  where a villager is.
- **A frame budget**, and how to tell a slow frame of yours from a slow computer.
- **A world you can change, stored small.** The data is the truth; the map is a picture of it.
- **The facing tile and the mouse**: one "what would A do here?" answer for both ways of playing.
- **An inventory** with stacks, a hotbar and one grid that works with the D-pad, the mouse and the wheel.
- **Everything as JSON**: items, crops, recipes, machines, shops, villagers, places, requests, seasons.
- **An economy**: how the prices were balanced with a script, and prices that answer back when you sell too much.
- **Villager timetables**, **seeded weather with a forecast**, **goals without pressure**.
- **A versioned save** that packs the farm into about 2 KB and still loads saves from older versions.
- **The feel of a cosy game**: the same feedback as an action game, with the numbers turned down.

## Open it and play

Choose **Project → Example games** and pick **Puddlewick**. Press **Run** and click the game screen.

| What | Keyboard | Gamepad | Mouse |
|---|---|---|---|
| Walk | arrow keys | D-pad | (arrow keys) |
| Use what is in your hand, talk, pick up | Z | A | click a square next to you |
| Choose from the hotbar | A and S | L and R | the wheel, or click a slot |
| Open the bag | X | B | right click |
| Menu, save | Enter | START | |

The white square shows which square you will touch, and a word above the hotbar says what will happen there. Hold the
button and walk to till, water or plant a whole row.

## A tour of the files

The game is 49 project files. The `.js` files are code, the `data/*.json` files are facts, and none of the files is
much over 160 lines.

| File | Lines | Its job |
|---|---|---|
| `main.js`, `state.js` | 37, 59 | Start-up; `game`, the one saved object, and `fresh()` for a new one |
| `clock.js`, `rng.js` | 59, 44 | Game minutes, days and seasons; `hash()`, random numbers you can ask for again |
| `weather.js`, `light.js` | 45, 56 | The weather of any day from the seed; season colours and the evening tint |
| `input.js`, `fx.js` | 48, 65 | Keys, pad and mouse as `ok()`, `back()`, `over()`; floating words and puffs |
| `save.js` | 147 | Packing, versions and migrating old saves |
| `world.js`, `farm.js` | 86, 141 | The four maps and their exits; soil, crops and objects per tile, and painting them |
| `crops.js`, `machines.js` | 65, 41 | The crop state machine; jam pot and cheese press, timed by timestamp |
| `animals.js`, `fishing.js` | 108, 57 | Hens and goats; cast, wait, bite |
| `hero.js`, `tools.js` | 62, 159 | Walking; "what is in front of me, and what would A do to it?" |
| `items.js`, `shop.js` | 112, 84 | The bag and its stacks; prices, the glut, buying, the shipping bin |
| `villagers.js`, `paths.js` | 162, 41 | Where everyone is, from the clock; breadth-first search, cached |
| `goals.js`, `dayend.js` | 83, 78 | The board, forage, recipes, unlocks; everything that happens while you sleep |
| `hud.js` | 66 | Date, time, coins, hotbar and the hint |
| `ui/*.js` | 18 to 105 | `screen`, `grid`, `ask`, `bag`, `make`, `journal`, `menu`, `shopui`, `board` |
| `scenes/*.js` | 60 to 122 | `title`, `howto`, `play`, `night`, `year` |
| `tiles.js` | 87 | Where each picture is on the tile sheet (written by the builder) |
| `data/*.json` | 5 to 46 | Items, crops, recipes, machines, animals, shops, places, villagers, requests, seasons |

The project is put together in `src/examples/homestead.js` from helper files: `homestead-data.js` holds every fact,
`homestead-art*.js` draw the tiles in code, `homestead-maps.js` the four maps as text, `homestead-sound.js` the six
tunes and twenty sound effects, and `homestead-code-*.js` the game files as text. The manual, [Puddlewick: the
manual](homestead.md), lists every crop, item, recipe and villager, written out from that data.

## The thought process

This is the order the game was built in, and the reasoning behind each step. Each step was playable before the next
began.

### Step 1: a clock, one crop, one bed

The smallest farm game is: a square of soil, a seed, a watering can, and a bed. You water, you sleep, the plant is one
step bigger. Everything else is that loop made richer.

So the first two things written were the clock and the crop. The clock came first because everything asks it
questions: is it night, which season is it, is the stall open. The obvious first version counts frames, and it is
wrong at once: open a menu and the day goes on without you. Time in a farm game is not "frames since the start". It is
a number that moves when the game says so. That became `clock.js` with one `speed` and one `advance()` (the **game
clock decoupled from frames**, below).

The crop came next, as a **state machine**: a crop is in a stage, and a watered night moves it on. It is tempting to
write the first crop's stages into the code (`if (kind === "radish")`), and by the third crop that is a mess. So the
stages live in a table and the code never names a crop at all. That is **data-driven design**, and it set the shape of
the whole project: every fact in `data/*.json`, every rule in a small file.

### Step 2: the farm is data, the map is a picture

The quick way to make a hoe is to call `mset()` with a soil tile and let the crop code read the map to see what is
planted. Then saving means saving the whole map, and a picture decides the rules. Puddlewick turns that round: three
small lists (`soil`, `crops`, `objs`) are the truth, and `paint(i)` draws one square from them. See [a world you can
change](#a-world-you-can-change-stored-small).

### Step 3: one answer to "what would A do here?"

Hoe, can, seeds, harvesting, talking, the bin, the bed and the stove all happen with one button, and a word on screen
says which. Written as two `if` chains, one in the button code and one in the hint code, the two drift apart the first
time either changes: the hint says "Water" over a ripe crop and the button harvests it. So one function, `plan(x, y)`,
returns both the word and the action. See [which square](#which-square-the-facing-tile-and-the-mouse).

### Steps 4 to 8: the bag, the night, the town, the save, the feel

**4.** With seeds of five kinds and things to sell, the bag became a real inventory, and every menu turned out to be
"a grid of cells with one chosen", so `ui/grid.js` was written once. **5.** Sleeping became a scene: the clock spins,
then `passNights()` does the night in one go and hands back a report. The stalls came with it, and the question of
what things cost was answered with a script (see [balancing the economy](#balancing-the-economy)). **6.** Five
villagers with timetables. Moving each a little every frame, like an enemy, breaks the moment you sleep or load: they
are wherever they were, not where the clock says. So their place is a sum (see [people on
timetables](#people-on-timetables)). **7.** The save got a version number and migration steps early: the history at
the top of `save.js` says the bag was once `{ id: count }` and the money was once called `gold`. **8.** Last came the
feel: soft sounds, small puffs, floating words, season colours, the evening light, the summary that says what went
well, and the decision that nothing can be lost.

### What went wrong on the way, and how it was found

These are the real bugs from the last round of work on the game, and how each one turned up.

**The words that ran into each other.** The Folk page printed the date on the left and "bridge opens in summer" on the
right of the same line. With "Spring 1, year 1" the two touched. Nothing crashes when text overlaps, so no test could
find it. It was found by taking a picture of every screen and looking at them side by side, which is worth doing every
time you change a menu. The fix moved the note under the forecast.

**"Continue" for a save that could not load.** The title asked `hasSave()`, which only checked that the save had a
version number no bigger than today's. A save marked version 0 passed, and then `loadGame()` refused it, so "Continue"
did nothing at all. The migration test found it: it saves odd versions on purpose and checks both answers. Now
`hasSave()` asks the same question `loadGame()` will (`migrate()` must succeed).

**Data that promised a rule nobody kept.** The animals table had an `every` field, "gives its goods every this many
mornings", and the code never read it. Both animals had `every: 1`, so it never showed. It was found while writing the
manual from the data: a field in a JSON file is a promise to whoever edits it, and this one was false. It was removed
rather than half-built.

**The slow frame that was not the game's.** A run of 6000 random frames once showed one frame taking 28 ms when the
rest took 0.4 ms. That story has a section of its own: [a frame budget](#a-frame-budget).

When you hunt your own bugs in a game like this, three of the console's helpers do most of the work (see [debugging
helpers](code-editor.md#debugging-helpers)). `watch("tod", game.tod)` in `play.js` shows the clock in the corner, so
you can see it stop when a menu opens. **Pause** and **Step** let you stop on the one frame where the night happens
and look at the farm before and after it. And with [live editing](code-editor.md#live-editing) you can change
`FRAMES_PER_MINUTE` or `GLUT_STEP` while the game runs and feel the difference at once, without losing your farm.

## The game clock

The console calls `update()` 60 times a second. That is the frame clock. A farm game needs a second clock, the game's
own, which runs at a speed the game chooses. In [the loop](design-loop.md#time-is-counted-in-frames) you counted time
in frames; here frames are only the engine that drives a different clock.

[clock.js](open:homestead/clock.js?find=export%20function%20advance) keeps two numbers, `speed` and `acc`, and
`FRAMES_PER_MINUTE = 7`:

```js
export function advance() {
  clock.acc += clock.speed;
  let minutes = 0;
  while (clock.acc >= FRAMES_PER_MINUTE) {
    clock.acc -= FRAMES_PER_MINUTE;
    game.tod++;
    minutes++;
  }
  return minutes;
}
```

Each frame adds `speed` to `acc`. Every time `acc` holds 7, one game minute is taken out of it. So:

- speed 1: one minute every 7 frames. A day from 6:00 to midnight is 1080 minutes, which is 1080 × 7 = 7560 frames, or
  126 seconds. A season of 7 days is about 15 minutes.
- speed 0: `acc` never grows. Time stands still. [play.js](open:homestead/scenes/play.js?find=time%20passes%20only)
  only calls `advance()` when no menu and no question is open, so a menu needs no "pause the clock" code at all.
- speed 90: about 13 minutes a frame. That is the night: 8 hours go by in under 40 frames.

The `while` matters. With a speed of 90, one frame can be worth 12 or 13 minutes, so the loop takes out as many as
fit. With an `if` instead of a `while`, fast-forward would be stuck at one minute a frame.

Time of day is one number, `game.tod`, in minutes: 360 is 6:00 in the morning and 1440 is midnight. After midnight it
keeps counting (1500 is 1:00 the next morning) until the night scene starts the new day. Everything else is worked out
from it and from `game.day`: `season()` is `flr(day / 7) % 4`, and `now()`, `day × 1440 + tod`, is one number for
"this exact minute" across days. The machines use it (see below). The rule that makes the clock easy to trust:
**`advance()` is the only place time moves.** Nothing else counts frames of its own.

```demo title="A game clock apart from frames"
// The frame count and a game clock, side by side.
// HOLD A: fast-forward (sleeping). B: stop the clock (a menu is open).
const FRAMES_PER_MINUTE = 7;     // how many frames one game minute lasts
const SLEEP_SPEED = 90;          // minutes pile up this many times faster
const DAY_START = 360, MIDNIGHT = 1440;

let tod = DAY_START, acc = 0, day = 1, stopped = false;

// the only place time moves
function advance(speed) {
  acc += speed;
  while (acc >= FRAMES_PER_MINUTE) { acc -= FRAMES_PER_MINUTE; tod++; }
  if (tod >= MIDNIGHT + DAY_START) { tod -= MIDNIGHT; day++; }
}

function timeText(m) {
  m = m % MIDNIGHT;
  const h = flr(m / 60), mins = m % 60;
  return ((h + 11) % 12 + 1) + ":" + (mins < 10 ? "0" : "") + mins + (h < 12 ? " AM" : " PM");
}

function update() {
  if (btnp("b")) stopped = !stopped;
  advance(stopped ? 0 : btn("a") ? SLEEP_SPEED : 1);
}

function draw() {
  const m = tod % MIDNIGHT;
  // the evening comes from the CLOCK: it is the same whatever the frame rate
  const dusk = clamp((m - 17 * 60) / (4 * 60), 0, 1);
  cls(dusk < 0.5 ? 9 : 10);
  const k = clamp((m - DAY_START) / (MIDNIGHT - DAY_START), 0, 1);
  circfill(20 + k * 200, 110 - sin(k * PI) * 80, 8, dusk < 0.5 ? 6 : 2);
  rectfill(0, 120, W, 40, dusk < 0.5 ? 7 : 8);
  print("DAY " + day + "  " + timeText(tod), 8, 8, 2);
  print("FRAME " + frame(), 8, 18, 3);
  print(stopped ? "CLOCK STOPPED" : btn("a") ? "FAST-FORWARD X" + SLEEP_SPEED : "1 MINUTE = " + FRAMES_PER_MINUTE + " FRAMES", 8, 28, 6);
  print("HOLD A: SLEEP   B: STOP THE CLOCK", 8, 148, 2);
}
```

**The numbers.** `FRAMES_PER_MINUTE` is the length of a day. At 7 a day is about two minutes of real time, which is
short enough that a sleep comes round often and long enough to walk to town and back. At 4 the days feel rushed; at 12
you run out of things to do before evening. `DAYS_PER_SEASON = 7` makes a season a week instead of a month: a whole
year is about an hour, so a player sees all four seasons in one or two sittings.

### The evening light

The clock also drives the colours. [light.js](open:homestead/light.js?find=export%20function%20applyLight) dims
palettes 1 to 6 toward blue from 5pm to 9pm. Doing that every frame would be 90 `setpal()` calls a frame for nothing,
so it builds a **dirty key** from everything the answer depends on and only works when the key changes:

```js
  const k = [flr(game.tod / 10), game.map, season(), today()].join("|");
  if (k === key && !force) return;
```

The tint changes in steps of ten game minutes, which is 70 frames, and nobody can see the steps. The season's colours
come in the same call: a season is 15 new colours for the land palette from `data/seasons.json`, so autumn turns every
tree orange without one tile being redrawn. Lantern Road does the same trick with one lamp ([time of
day](tutorial-lantern.md#12-time-of-day-and-the-pool-of-lamplight)).

## Crops: a state machine in a table

A crop is three facts, `{ kind, stage, age }`: which row of `data/crops.json` describes it, which step of that row's
`stages` list it is on, and how many watered nights it has spent on that step. Here is a row:

```js
  {"id":"melon","season":1,"seed":50,"stages":[2,3],"look":"leaf","ripe":5},
```

`stages: [2, 3]` means "two watered nights in the first stage, three in the second". When `stage` reaches the end of
the list the crop is ripe. This is a **state machine**: a thing that is always in one of a few states, with a rule for
moving between them (see [the state machine](design-brains.md#one-thing-at-a-time-the-state-machine)). Here the states
are numbered and the table says how long each lasts. The whole rulebook is
[growOne](open:homestead/crops.js?find=export%20function%20growOne):

```js
export function growOne(crop, watered) {
  if (crop.dry || !watered || isRipe(crop)) return crop;
  const need = CROP[crop.kind].stages[crop.stage];
  crop.age++;
  if (crop.age >= need) { crop.stage++; crop.age = 0; }
  return crop;
}
```

It never mentions a crop by name, so a new crop is a new row in the table and nothing else (exercise 3 below adds
one). Notice what is *not* on the crop: whether it was watered. Water belongs to the soil, because bare soil can be
wet too, so it is passed in.

A plant that fruits again (`regrow: 1`) is harvested by stepping it back, not by removing it. In
[farm.js](open:homestead/farm.js?find=export%20function%20harvest):

```js
  if (def.regrow) {
    crop.stage = def.stages.length - 1;
    crop.age = def.stages[crop.stage] - def.regrow;
  } else delete game.crops[i];
```

It goes back to its last stage with its age set so that exactly `regrow` more watered nights make it ripe again. The
picture is picked by [cropTile](open:homestead/farm.js?find=export%20function%20cropTile) from the same three numbers:
seeds, a sprout, the crop's growing look (`leaf`, `bush`, `root` or `tall`), or its ripe picture.

```demo title="A crop is three numbers and a table"
// A crop is three numbers and one row of a table.
// LEFT / RIGHT: choose a plot. A: water it (or pick it). B: sleep.
const CROPS = { radish: [1, 1], pea: [1, 2], melon: [2, 3] };   // nights of water per stage
const plots = Object.keys(CROPS).map((kind) => ({ kind, stage: 0, age: 0, wet: false }));
let at = 0;

const isRipe = (p) => p.stage >= CROPS[p.kind].length;

// ONE NIGHT: the whole rulebook. It never names a crop.
function growOne(p) {
  if (!p.wet || isRipe(p)) return;
  p.age++;
  if (p.age >= CROPS[p.kind][p.stage]) { p.stage++; p.age = 0; }
}

function update() {
  if (btnp("left")) at = (at + 2) % 3;
  if (btnp("right")) at = (at + 1) % 3;
  const p = plots[at];
  if (btnp("a")) { if (isRipe(p)) { p.stage = 0; p.age = 0; } else p.wet = true; }
  if (btnp("b")) for (const q of plots) { growOne(q); q.wet = false; }
}

function draw() {
  cls(1);
  plots.forEach((p, i) => {
    const x = 30 + i * 70, ripe = isRipe(p), h = ripe ? 30 : 4 + p.stage * 10 + p.age * 3;
    rectfill(x, 70, 50, 40, p.wet ? 10 : 13);
    if (i === at) rect(x - 2, 68, 54, 44, 2);
    rectfill(x + 22, 70 - h, 6, h, 8);
    if (ripe) circfill(x + 25, 70 - h, 6, 4);
    print(p.kind.toUpperCase() + " [" + CROPS[p.kind].join(",") + "]", x, 116, 2);
    print("STAGE " + p.stage + " AGE " + p.age, x, 126, 3);
    print(ripe ? "A: PICK" : p.wet ? "WET" : "DRY", x, 136, ripe ? 6 : 9);
  });
  print("A: WATER OR PICK   B: SLEEP   LEFT/RIGHT: CHOOSE", 4, 4, 2);
  print("A NIGHT ON WET SOIL ADDS 1 TO AGE. WHEN AGE", 4, 14, 3);
  print("REACHES THE STAGE'S NUMBER, ON TO THE NEXT STAGE.", 4, 22, 3);
}
```

## Catching up on time you did not watch

The hardest idea in a farm game is that things change while nobody is looking. The player sleeps through eight hours,
rests for three days, or loads a save from last week. The game has to arrive at the right answer without having
watched. Puddlewick uses all three of the usual ways, each where it fits.

| What | How | Why this way |
|---|---|---|
| Crops, soil, animals, prices | **step**: run the night once per night | each night depends on that day's rain and on the night before |
| Jam pot, cheese press | **timestamp**: write down when it will be done | nothing can interrupt it, so there is nothing to step |
| Villagers | **compute directly** from the clock | where she is depends only on the time |

### Stepping the night

[dayend.js](open:homestead/dayend.js?find=export%20function%20endDay) is the game catching up on one night in a fixed
order: sell the bin, grow every crop on wet soil, move the calendar (and wither last season's crops when the season
changes), then the morning: soil dries, rain and sprinklers wet it again, animals eat, prices recover, new forage.

```js
export function passNights(n) {
  const report = { nights: n, shipped: [], coins: 0, grew: 0, thirsty: 0, withered: 0, fed: 0, hungry: 0, ripe: 0, newSeason: -1 };
  for (let i = 0; i < n; i++) endDay(report);
  for (const key in game.crops) if (isRipe(game.crops[key])) report.ripe++;
  if (game.map === "farm") paintFarm();
  return report;
}
```

A long rest is not a special case: it is `passNights(3)`. This is **step simulation**: do the small rule as many times
as there were steps. It is the slow way in general, but here a step is one night, and three steps of a few hundred
tiles is nothing.

Why not work the answer out directly? Because the answer depends on things that differ night by night. If it rains on
the second night of three, a crop that was dry on the first night grows on the second. The order matters too: the
crops grow *before* the soil dries, so yesterday's watering counts for last night. A formula would have to know all of
that; the step already does.

### Or compute it directly

For a crop that is watered every night, a direct answer does exist, and
[growDirect](open:homestead/crops.js?find=export%20function%20growDirect) is in `crops.js` to compare:

```js
export function growDirect(crop, nights) {
  if (crop.dry) return crop;
  const stages = CROP[crop.kind].stages;
  let left = nights + crop.age;                 // total watered nights since this stage began
  let stage = crop.stage;
  while (stage < stages.length && left >= stages[stage]) { left -= stages[stage]; stage++; }
  crop.stage = stage;
  crop.age = stage >= stages.length ? 0 : left;
  return crop;
}
```

The sum, step by step, for a melon (`[2, 3]`) at stage 0, age 1, after 3 more nights: `left = 3 + 1 = 4`. Stage 0
needs 2, and 4 ≥ 2, so take 2 away: `left = 2`, stage 1. Stage 1 needs 3, and 2 < 3, so stop. Answer: stage 1, age 2.
Stepping gives the same: the first night brings age to 2, which ends stage 0 (stage 1, age 0); the second night makes
age 1; the third, age 2. The tests written for this game check that both ways agree for every crop, every start and up to 8 nights.

The direct way costs one pass over the stage list however many nights you skip. Stepping costs one step per night. For
three nights the difference does not matter. For a game that lets you leave a plant for a year, or a city game that
catches up on a week of traffic, it does. The crop demo above is a good place to try it: write `growDirect()` into it
and check that pressing B five times lands where one direct call with 5 does.

### Timestamps: nothing to keep up to date

The jam pot takes six game hours. It would be natural to give it a countdown and lower it every minute, but then every
sleep, long rest and save would have to remember to count it down too. Instead
[machines.js](open:homestead/machines.js?find=export%20function%20fill) writes down the minute it will be done:

```js
export function fill(obj, itemId) {
  obj.item = itemId;
  obj.at = now() + MACHINE[obj.k].minutes;
}

export const isDone = (obj) => !!obj.item && now() >= obj.at;
```

From then on it only compares. A jar filled at 8pm is done at 2am, which is during the night, so it is ready in the
morning without the night code knowing the pot exists. The rule of thumb from the file's own comment: use a timestamp
when nothing can interrupt the wait; use steps when each step depends on what happened that day.

### Computing it directly: where is everyone?

The villagers are the third way, and the cleanest. See [people on timetables](#people-on-timetables).

## A frame budget

At 60 frames a second a frame has 16.7 ms, and the console needs some of that to draw. A game should use a small,
steady part of it. This is the **frame budget**. A farm game has a classic way to break it: the frame where a lot of
work lands at once. The night (every crop, the soil, the animals, the save), a new season, a map change that repaints
600 tiles.

Here is how that was checked in Puddlewick, because the first measurement was misleading.

**The first number.** A headless run of 6000 frames with random input measured each `rt.step()` with
`performance.now()`. The average was 0.39 ms, but one frame took 28 ms. That looked like the night or a save.

**The second number.** The same seed was run again, and the slow frame was somewhere else. A third run had none. Real
work in a deterministic game happens on the same frame every time, so a spike that moves is suspicious. The next step
was to measure **CPU time** for each frame (in node, `process.cpuUsage()`), not the time on the wall clock. The slow
frames had used 0.6 ms of CPU: for the other 40 ms the program was simply not running. Nine other programs were busy
on the same computer, and the operating system had lent the core to one of them.

**The work itself.** To find the slowest frame that is really the game's, each seed was run three times and each frame
kept its *smallest* time of the three. Noise can only make a frame slower, never faster, so the minimum is the honest
number. After the first second (while the code is still being compiled) the slowest frame in 30000 was 0.5 ms. Then
the heavy moments on their own, on a farm planted edge to edge with 378 crops, 6 hens and a full bin:

| Moment | Cost |
|---|---|
| `passNights(3)` and `saveGame()` together | about 0.2 ms |
| the night frame in the scene, the very first time (cold code) | up to 2.2 ms |
| repainting the whole farm (`paintFarm`) | about 0.07 ms |
| 5000 frames of random play in the browser | slowest 0.8 ms |

So the fix was to the measuring, not the game: the test harness now reports the worst frame in CPU time after the
warm-up, and the game was left alone. Puddlewick's night is cheap because the work is per night and per tile, not per
minute. If the night had simulated all 480 minutes for every tile, it would cost hundreds of times more.

**If a frame really were too heavy**, the answer is to **spread the work over frames**: keep a "next item to do"
number and do at most a budget's worth each frame until it is done. The night scene would be a perfect place for it:
the clock already spins for 30 to 100 frames behind the "z z z" screen, which is a loading screen in disguise. The
demo shows the difference on a job of 9600 small pieces.

```demo title="All at once, or a budget per frame"
// A frame budget. A big job (re-colouring 9600 squares) done all at once,
// or spread over frames. A: start the job.  B: switch between the two ways.
const CELLS = 120 * 80;           // the job: one unit of work per cell
const BUDGET = 1200;              // how much work we allow ourselves per frame
let spread = true, next = CELLS, colour = 7;
const grid = [];
for (let i = 0; i < CELLS; i++) grid.push(8);
const history = [];               // work done in each recent frame

function update() {
  if (btnp("b")) spread = !spread;
  if (btnp("a") && next >= CELLS) { next = 0; colour = colour === 7 ? 12 : 7; }
  let work = 0;
  // all at once: the whole job lands on one frame. Spread: at most BUDGET a frame.
  const limit = spread ? BUDGET : CELLS;
  while (next < CELLS && work < limit) { grid[next] = colour; next++; work++; }
  history.push(work);
  if (history.length > 100) history.shift();
}

function draw() {
  cls(1);
  for (let i = 0; i < CELLS; i += 1) {
    if (grid[i] !== 8) pset(4 + (i % 120), 4 + flr(i / 120), grid[i]);
  }
  rect(3, 3, 122, 82, 15);
  print(spread ? "SPREAD: " + BUDGET + " A FRAME" : "ALL AT ONCE", 132, 6, 6);
  print("DONE " + next + " / " + CELLS, 132, 16, 2);
  print("A: START   B: SWITCH", 132, 30, 3);
  // work per frame, newest on the right. The red line is the budget.
  rect(4, 96, 202, 52, 15);
  const scale = 48 / CELLS;
  history.forEach((w, i) => { if (w) line(6 + i * 2, 146, 6 + i * 2, 146 - max(1, w * scale), w > BUDGET ? 4 : 7); });
  line(5, 146 - BUDGET * scale, 205, 146 - BUDGET * scale, 4);
  print("WORK PER FRAME", 4, 151, 3);
}
```

The lesson to keep: **measure the work, not the wall clock**, and measure the same thing more than once before you
change code because of it. A spike that moves between runs is usually not yours.

## A world you can change, stored small

The farm map is 30 × 20 big tiles. A big tile is 16 × 16 pixels, a 2 × 2 block of the console's 8 × 8 map cells. The
player changes it all the time: tilling, watering, planting, putting down fences and machines. The question is where
the truth lives. [farm.js](open:homestead/farm.js?find=THE%20DATA%20IS%20THE%20TRUTH) answers it in its first line:

```js
// THE DATA IS THE TRUTH, THE MAP IS A PICTURE OF IT.
//
//   game.soil[i]    0 grass, 1 tilled, 2 tilled and wet      (i = y * 30 + x)
//   game.crops[i]   { kind, stage, age } if something grows there
//   game.objs[i]    { k: "fence" ... } if something was put down there
```

A tile is found by one number, `i = y * 30 + x` (see [grids](design-numbers.md#grids)). `soil` is a plain list of 600
numbers; `crops` and `objs` are objects keyed by `i`, so an empty farm costs nothing. Every tool changes the data and
then calls [paint(i)](open:homestead/farm.js?find=export%20function%20paint(i%29), which writes the right tiles for
that one square:

```js
export function paint(i) {
  if (game.map !== "farm" || !tillable[i]) return;
  const x = i % FARM_W, y = flr(i / FARM_W), s = game.soil[i];
  setBig(x, y, s === 0 ? base[i] : s === 1 ? T.SOIL : T.WET, 0);
  const obj = game.objs[i], crop = game.crops[i];
  // a busy machine uses the next picture along on the sheet
  setBig(x, y, obj ? OBJ_TILE[obj.k] + (obj.item ? 2 : 0) : crop ? cropTile(crop) : 0, 1);
}
```

Ground goes on layer 0, the crop or object on layer 1. `base[i]` remembers what grass the square was drawn with, so
untilled ground goes back to the right tuft. `tillable` was worked out once at the start from the tile flags of the
map as drawn (grass flag set and nothing standing on it).

Nothing ever reads the map to find out what is planted. That gives three things for free. Saving the farm is saving
three small lists, not a map (Lantern Road saves a list of changes instead; see [changes to a map that survive a
save](tutorial-lantern.md#9-changes-to-a-map-that-survive-a-save)). Loading is `paintFarm()`, which paints all 600
squares. And the rules can be tested with no map at all.

## Which square? The facing tile and the mouse

With a keyboard or a gamepad the answer is the square in front of the farmer. With a mouse the player points at a
square. The two have to give the same kind of answer, and the hint has to be right for both.
[tools.js](open:homestead/tools.js?find=export%20function%20findTarget) splits the question in two.

**1. Which tile?**

```js
export function findTarget() {
  const at = heroTile();
  if (inp.mouse) {
    const m = mouseworld();
    target.x = flr(m.x / TS);
    target.y = flr(m.y / TS);
    const far = max(abs(target.x - at.x), abs(target.y - at.y));     // "king's move" distance
    target.inReach = far >= 1 && far <= REACH && inp.y < 138;        // not the tile you stand on; not through the hotbar
  } else {
    const f = facingTile();
    target.x = f.x;
    target.y = f.y;
    target.inReach = true;
  }
  target.plan = target.inReach ? plan(target.x, target.y) : null;
}
```

The mouse may reach the eight squares around you. "King's move" distance (the larger of the two differences) makes
diagonals count as one step, like a chess king, which is what a player expects when clicking the square at a corner.
`inp.y < 138` stops a click on the hotbar from also hoeing the field under it. `mouseworld()` already adds the camera,
so the sum is the same at any scroll.

Which way is in use? [input.js](open:homestead/input.js?find=export%20function%20readInput) watches both: moving or
clicking the mouse switches to the mouse; pressing any button switches back. Whoever was used last decides the target
and the hints, and `hint("Water")` prints "{A} Water" or "Click: Water" to match.

**2. What would happen there?** [plan(x, y)](open:homestead/tools.js?find=function%20plan(x,%20y%29) looks at the
square and at what is in your hand, and returns `{ word, run }` or `null`:

```js
  if (hoe && soil === 0) return { word: "Till", again: true, run: () => { till(i); snd("till"); puff(cx, cy, [22, 23], 6); } };
  if (item && item.id === "can" && soil === 1) return { word: "Water", again: true, run: () => doWater(i, cx, cy) };
```

The hint above the hotbar prints `plan.word`. Pressing the button calls `plan.run`. Because both come from the same
answer, the hint can never promise something the button will not do. That is the drift from step 3, made impossible.

`again: true` marks actions you can repeat by holding the button and walking. `useTarget()` remembers the last tile it
acted on, so holding A does one action per tile, not sixty a second.

```demo title="The facing tile or the mouse"
// Which square will A touch? The farmer's nose, or the mouse.
// ARROWS: walk (one square a press). A or CLICK: dig the target square.
// Move the mouse and the target follows it; press an arrow and it goes back.
const TS = 16, COLS = 15, ROWS = 9, REACH = 1;
const soil = [];
for (let i = 0; i < COLS * ROWS; i++) soil.push(0);
const me = { x: 7, y: 4, dir: [0, 1] };
let usingMouse = false, lastM = { x: -1, y: -1 };

function findTarget() {
  if (usingMouse) {
    const m = mouse(), tx = flr(m.x / TS), ty = flr(m.y / TS);
    const far = max(abs(tx - me.x), abs(ty - me.y));       // a "king's move" away
    return { x: tx, y: ty, ok: far >= 1 && far <= REACH };
  }
  return { x: me.x + me.dir[0], y: me.y + me.dir[1], ok: true };
}

function update() {
  const m = mouse();
  if (m.inside && (m.x !== lastM.x || m.y !== lastM.y || mbtnp(0))) usingMouse = true;
  lastM = { x: m.x, y: m.y };
  for (const [b, d] of [["left", [-1, 0]], ["right", [1, 0]], ["up", [0, -1]], ["down", [0, 1]]]) {
    if (!btnp(b)) continue;
    usingMouse = false;
    me.dir = d;
    me.x = clamp(me.x + d[0], 0, COLS - 1);
    me.y = clamp(me.y + d[1], 0, ROWS - 1);
  }
  if (btnp("a")) usingMouse = false;
  const t = findTarget();
  const inside = t.x >= 0 && t.y >= 0 && t.x < COLS && t.y < ROWS;
  if (t.ok && inside && (btnp("a") || (usingMouse && mbtnp(0)))) soil[t.y * COLS + t.x] = 1;
}

function draw() {
  cls(7);
  for (let i = 0; i < soil.length; i++) if (soil[i]) rectfill((i % COLS) * TS, flr(i / COLS) * TS, TS, TS, 13);
  rectfill(me.x * TS + 3, me.y * TS + 2, 10, 12, 6);
  rectfill(me.x * TS + 6 + me.dir[0] * 4, me.y * TS + 6 + me.dir[1] * 4, 4, 4, 1);   // the nose
  const t = findTarget();
  rect(t.x * TS, t.y * TS, TS, TS, t.ok ? 2 : 4);
  rectfill(0, 144, W, 16, 1);
  print(usingMouse ? (t.ok ? "CLICK: DIG" : "TOO FAR: CLICK NEXT TO YOU") : "A: DIG THE SQUARE YOU FACE", 4, 150, 2);
}
```

On keys the square is only drawn when there is something to do, so it does not nag. On the mouse it is always drawn,
and a different square appears when you point too far away, so the player learns the reach by looking.

## The bag, the hotbar and one grid

The bag is `game.slots`: 24 places, each `null` or `{ id, n }`. The first 8 are the hotbar. Every gain or loss of an
item goes through [addItem](open:homestead/items.js?find=export%20function%20addItem) and `removeItem`, and both are
**all or nothing**:

```js
export function addItem(id, n = 1) {
  if (roomFor(id) < n) return n;
  let left = n;
  for (let pass = 0; pass < 2 && left > 0; pass++) {
    for (let i = 0; i < SLOTS && left > 0; i++) {
      const s = game.slots[i];
      if (pass === 0 ? !(s && s.id === id) : s !== null) continue;
      const take = min(left, maxStack(id) - (s ? s.n : 0));
      if (take <= 0) continue;
      if (s) s.n += take; else game.slots[i] = { id, n: take };
      left -= take;
    }
  }
```

It asks "is there room for all of it?" first, and only then puts anything in: on the first pass it tops up stacks of
the same thing, on the second it uses empty slots. So cooking never takes your eggs and then finds the bag full, and a
stack never splits across two slots while there is room in the first. Tools stack to 1, everything else to 99.
`removeItem` takes from the last slots first, so the hotbar empties last.

**Moving things** is "pick up, put down": choose a slot and its stack lifts into your hand; choose another and it
lands there, merging with the same thing or swapping with anything else. With a mouse you can also drag, and that
needed no second system. [bag.js](open:homestead/ui/bag.js?find=const%20drop%20=) treats letting go of the button over
a different slot as the "put down":

```js
    const picked = gridInput(g, SLOTS);
    const drop = carry >= 0 && mbtnr(0) && g.at !== carry && inp.mouse;
```

**One grid for three inputs.** The bag, the recipes, the shop and the log are all "a grid of cells with one chosen".
[grid.js](open:homestead/ui/grid.js?find=export%20function%20gridInput) is that idea once, and the trick that keeps it
small is that the D-pad, the mouse and the wheel only ever change **one number**, `g.at`:

```js
  if (tap("left")) col = (col + g.cols - 1) % g.cols;
  if (tap("right")) col = (col + 1) % g.cols;
  if (tap("up")) row = max(0, row - 1);
  if (tap("down")) row = min(rowsAll - 1, row + 1);
  g.at = min(count - 1, row * g.cols + col);
```

The pointer sets `g.at` to the cell under it; the wheel moves `g.top`, the first row in view. Drawing and choosing
read `g.at` and never ask who moved it. `tap()` in `input.js` is a press that repeats when held (once, then every 6
frames after a pause of 20), which is what makes holding the D-pad in a long list pleasant. The menu around the pages
is Lantern Road's menu idea grown up (see [the menu helper](tutorial-lantern.md#10-the-menu-helper)): five pages, each
an object with `update()` and `draw()`, switched with L and R.

## Everything as data

Every fact of the game is a JSON file in `data/`, readable and editable in the CODE tab (see [facts belong in
tables](design-worlds.md#facts-belong-in-tables)):

`items`, `crops`, `recipes`, `machines`, `animals`, `shops` (what each stall sells, in which season, after which board
request), `places` (named spots for timetables), `villagers` (timetables, tastes, gifts by hearts, lines by season and
weather), `requests` (the twelve board notes) and `seasons` (rain chance, forage, fish, tune and the 15 land colours).

Two small habits keep the data short. Seeds are not written out:
[items.js](open:homestead/items.js?find=for%20(const%20c%20of%20crops%29) makes one seed item per crop, with a price
from the crop row and a description built from its stages, so a new crop needs no second entry. And a recipe's `needs`
is an object of id to count, so checking it is one loop:

```js
export function cannotMake(r) {
  if (r.at === "stove" && game.map !== "home") return "Needs the stove at home.";
  for (const id in r.needs) if (countItem(id) < r.needs[id]) return "You need more " + ITEM[id].name + ".";
  if (roomFor(r.id) < (r.n || 1)) return "Your bag is full.";
  return "";
}
```

It returns the reason as text, or `""` when it can be made. The menu shows the reason, so the player is never told
just "no". The JSON files are written one row per line by `src/examples/homestead.js`, which makes them easy to read
and to change in the editor.

## The economy

### Balancing the economy

The prices were not picked by feel. A short script reads the same data the game uses and prints what one plot earns in
a season. It assumes the plot is planted on the first morning, watered every night, and replanted at once if the crop
does not regrow; a season has 7 mornings, so 6 nights of growing. Save it in the project folder and run `node
balance.mjs`:

```js
// balance.mjs: the crop table as numbers you can compare.
import { ITEMS, CROPS, RECIPES } from './src/examples/homestead-data.js';
const NIGHTS = 6;                         // a 7-day season has 6 nights between its mornings
const sell = Object.fromEntries(ITEMS.map((i) => [i.id, i.sell || 0]));
for (const c of CROPS) {
  const days = c.stages.reduce((a, b) => a + b, 0);
  let harvests, cost;
  if (c.regrow) { harvests = 1 + Math.floor((NIGHTS - days) / c.regrow); cost = c.seed; }
  else { harvests = Math.floor(NIGHTS / days); cost = c.seed * harvests; }
  const profit = harvests * sell[c.id] - cost;
  console.log(c.id, c.seed, days, c.regrow || '-', sell[c.id], harvests, profit, (profit / NIGHTS).toFixed(1));
}
```

Its output, as a table:

| Crop | Season | Seed | Days to ripe | Regrows | Sells for | Harvests | Profit a season | Profit a day |
|---|---|---|---|---|---|---|---|---|
| Radish | Spring | 8 | 2 | no | 20 | 3 | 36 | 6.0 |
| Sweet pea | Spring | 20 | 3 | every night | 13 | 4 | 32 | 5.3 |
| Strawberry | Spring | 36 | 4 | every night | 26 | 3 | 42 | 7.0 |
| Tomato | Summer | 28 | 3 | every night | 22 | 4 | 60 | 10.0 |
| Corn | Summer | 30 | 4 | no | 70 | 1 | 40 | 6.7 |
| Melon | Summer | 50 | 5 | no | 120 | 1 | 70 | 11.7 |
| Pumpkin | Autumn | 55 | 5 | no | 135 | 1 | 80 | 13.3 |
| Carrot | Autumn | 12 | 2 | no | 30 | 3 | 54 | 9.0 |
| Wheat | Autumn | 18 | 3 | no | 46 | 2 | 56 | 9.3 |
| Frost kale | Winter | 20 | 3 | no | 48 | 2 | 56 | 9.3 |
| Winter leek | Winter | 32 | 4 | no | 82 | 1 | 50 | 8.3 |
| Snowberry | Winter | 38 | 4 | every night | 30 | 3 | 52 | 8.7 |

What the table was used to decide:

- **A gentle start.** Spring crops earn the least per day (5 to 7 coins), and the radish is the cheapest seed with the
  quickest harvest. A first-time player cannot plant something that fails to pay back.
- **Each season pays a bit more**, so the farm feels like it is growing even if the player does nothing new.
- **Slow and rich, or quick and safe.** Within a season, the dearer seed earns more per day, but you wait longer and
  get one big harvest instead of a few small ones. Neither is always right.
- **Locked crops are a reward.** Strawberries, melons, pumpkins and snowberries are sold only after that season's
  first board request, and the best of them (melon, pumpkin) are the best crops of their season.
- **Regrowers pay for patience.** Peas look poor per day but cost one seed for four harvests and need no replanting:
  less money, less work.

A second loop over `RECIPES`, adding up the sell value of what goes in and comparing it with what comes out, shows
that cooking adds 25 to 50 percent (tea 50, salad 36, cake 32), while things you build (fence, sprinkler, pot, press)
are worth what their wood is worth, because they are for using, not selling. Animals were checked the same way: a hen
costs 140 and lays an egg worth 24 every fed morning, minus 5 for a hay, so it pays for itself in about 8 days; a goat
(380, milk 52) also in about 8. Neither is a get-rich-quick, both are steady.

### Prices that answer back

With the table alone, the best play is to plant only pumpkins and sell a cart of them. That is dull, and real markets
do not work that way. [shop.js](open:homestead/shop.js?find=export%20function%20sellPrice) gives the town a memory of
what it has been sold lately, a number called the **glut**:

```js
export function sellPrice(id) {
  const base = ITEM[id].sell || 0;
  if (!base) return 0;
  return max(1, round(base * max(GLUT_FLOOR, 1 - GLUT_STEP * (game.glut[id] || 0))));
}
```

The rule in three lines: each one you sell adds 1 to that item's glut, each glut point takes 4 percent off the price,
and every morning the glut is halved. The price never goes below half.

Step by step for radishes (base 20): the first sells at 20 × (1 − 0.04 × 0) = 20. The sixth, with a glut of 5, sells
at 20 × 0.8 = 16. The tenth, glut 9, at 20 × 0.64 = 12.8, which rounds to 13. By the thirteenth the price is at the
floor of 10. Overnight a glut of 10 becomes 5, so the next morning starts at 16. A mixed basket always earns more than
a cart of one thing, and leaving a crop for a day or two brings its price back.

The shop's sell page shows the price for the thing under the cursor and it drops as you sell, with "they have plenty:
was 20" under it. Seeing the number move is how the player learns the rule; it is never explained in a tutorial
screen. The shipping bin by the house is the lazy way: a flat 85 percent of the base price, no glut, paid in the
morning. It saves the walk and costs a little.

```demo title="Prices that answer back"
// Prices that answer back. A: sell one radish. B: a night passes.
// Watch the price fall as you sell, and come back while you sleep.
const BASE = 20;          // what a radish is worth to a town that has none
const STEP = 0.04;        // each one sold lately takes 4% off
const FLOOR = 0.5;        // never less than half
const FADE = 0.5;         // how much of the glut is left each morning

let glut = 0, coins = 0, sold = 0, day = 1;
const history = [];       // the price after each event, for the graph

const price = () => max(1, round(BASE * max(FLOOR, 1 - STEP * glut)));

function remember() { history.push(price()); if (history.length > 56) history.shift(); }
remember();

function update() {
  if (btnp("a") || mbtnp(0)) { coins += price(); glut += 1; sold++; remember(); }
  if (btnp("b") || mbtnp(1)) { glut = round(glut * FADE * 100) / 100; day++; remember(); }
}

function draw() {
  cls(1);
  print("RADISH PRICE TODAY: " + price(), 8, 8, 6);
  print("GLUT " + glut + "   SOLD " + sold + "   COINS " + coins + "   DAY " + day, 8, 18, 3);
  print("PRICE = BASE X MAX(" + FLOOR + ", 1 - " + STEP + " X GLUT)", 8, 30, 2);
  // the graph: one bar per event
  rect(8, 44, 226, 84, 15);
  line(8, 128 - BASE * 4, 233, 128 - BASE * 4, 8);
  line(8, 128 - BASE * FLOOR * 4, 233, 128 - BASE * FLOOR * 4, 4);
  history.forEach((p, i) => rectfill(10 + i * 4, 128 - p * 4, 3, p * 4, i === history.length - 1 ? 6 : 9));
  print("FULL", 210, 128 - BASE * 4 + 2, 8);
  print("FLOOR", 205, 128 - BASE * FLOOR * 4 + 2, 4);
  print("A/CLICK: SELL ONE   B/RIGHT CLICK: SLEEP", 8, 146, 2);
}
```

**The numbers.** `GLUT_STEP` is how quickly the town tires of a thing. At 0.02 you can sell 25 before reaching the
floor and the rule is barely felt; at 0.1 the fifth radish is already at half price and it feels like a punishment.
`GLUT_FADE` is how quickly it forgets: 0.5 means a glut is mostly gone in three days.

## People on timetables

Each villager has a timetable in `villagers.json`, a list of "at this hour, set off for this place". Oda's is
`[[6,"oda.home"],[8.5,"oda.stall"],[17,"town.well"],[19.5,"oda.home"]]`.

Nothing moves Oda each frame, and nothing about where she is gets saved.
[whereIs(v)](open:homestead/villagers.js?find=export%20function%20whereIs) works it out from the clock alone:

```js
export function whereIs(v) {
  const tt = v.timetable, hours = min(game.tod, 1439) / 60;
  let i = 0;
  while (i + 1 < tt.length && tt[i + 1][0] <= hours) i++;
  const to = places[tt[i][1]];
  let from = i > 0 ? places[tt[i - 1][1]] : to;
  if (from.map !== to.map) from = places[MAPS[to.map].arrive];       // coming from another map: start at this map's way in
  const path = findPath(to.map, from.x, from.y, to.x, to.y);
  const along = (game.tod - tt[i][0] * 60) * WALK;
```

In words: find the last entry whose hour has passed; she is going from the place before it to that place. Find the
path between the two. She set off at that hour and walks `WALK` = 0.22 tiles a minute, so she is (minutes since she
set off) × 0.22 tiles along the path. If that is past the end, she has arrived.

At 9:00, for example: the last entry that has begun is 8.5, the stall. She set off at 8:30, 30 minutes ago, so she is
30 × 0.22 = 6.6 tiles along the path from her home to her stall. Between two tiles, `lerp` places her the right
fraction of the way. When she is "home", the place has `hide: true` and she is not drawn.

This is **computing directly** at its best. It is right the instant you walk into town, after a nap, and after a load,
because there is nothing to be out of date. A villager who walks to another map (Pip comes to the farm at 11:30)
simply appears at that map's way in. The paths come from a **breadth-first search** in
[paths.js](open:homestead/paths.js?find=export%20function%20findPath), the "puddle spreading" search from [finding a
path](design-paths.md#finding-a-path), and every path is found once and kept in a cache: the towns never change, so
there is no reason to search twice.

```demo title="Where is she now?"
// Where is Oda right now? Worked out from the clock, never simulated.
// LEFT / RIGHT: move the clock. Nothing about her is stored.
const WALK = 0.22;                       // squares per game minute
const TIMETABLE = [[6, "home"], [8.5, "stall"], [17, "well"], [19.5, "home"]];
// the corners of each path (the game finds paths with a breadth-first search, once)
const PATHS = {
  stall: [[2, 2], [2, 4], [11, 4], [11, 2]],
  well: [[11, 2], [11, 7]],
  home: [[11, 7], [6, 7], [6, 4], [2, 4], [2, 2]],
};
let tod = 8 * 60;

function whereIs() {
  let i = 0;
  while (i + 1 < TIMETABLE.length && TIMETABLE[i + 1][0] <= tod / 60) i++;   // the last entry that has begun
  if (i === 0) return { x: 2, y: 2, text: "AT HOME" };
  const path = PATHS[TIMETABLE[i][1]];
  let d = (tod - TIMETABLE[i][0] * 60) * WALK;                              // squares walked since she set off
  for (let k = 0; k + 1 < path.length; k++) {
    const [ax, ay] = path[k], [bx, by] = path[k + 1], len = abs(bx - ax) + abs(by - ay);
    if (d < len) return { x: ax + (bx - ax) * d / len, y: ay + (by - ay) * d / len, text: "WALKING TO THE " + TIMETABLE[i][1].toUpperCase() };
    d -= len;
  }
  const [x, y] = path[path.length - 1];
  return { x, y, text: "AT THE " + TIMETABLE[i][1].toUpperCase() };
}

function update() {
  if (btn("right")) tod = min(tod + 2, 22 * 60);
  if (btn("left")) tod = max(tod - 2, 6 * 60);
}

function draw() {
  cls(7);
  rectfill(32, 64, 160, 16, 14); rectfill(176, 32, 16, 96, 14); rectfill(96, 112, 96, 16, 14); rectfill(96, 64, 16, 64, 14);
  for (const [x, y, n] of [[2, 2, "HOME"], [11, 2, "STALL"], [11, 7, "WELL"]]) { rect(x * 16, y * 16, 16, 16, 13); print(n, x * 16 - 2, y * 16 - 7, 1); }
  const w = whereIs();
  circfill(w.x * 16 + 8, w.y * 16 + 8, 6, 4);
  const h = flr(tod / 60), mm = tod % 60;
  print(h + ":" + (mm < 10 ? "0" : "") + mm + "  " + w.text, 4, 4, 1);
  rectfill(0, 150, (tod - 360) / (16 * 60) * W, 10, 6);
  print("LEFT / RIGHT: CHANGE THE TIME", 4, 152, 1);
}
```

The timetable also runs the shops: a stall is open when its keeper's `whereIs()` says she is at it. Talk to a counter
when she is not and you are told when she will be back. Friendship is points (50 to a heart, five hearts): a chat a
day is worth 10, a gift a day from -10 to 40 depending on taste, and a finished board request 30. Hearts unlock gifts,
written in the data as `{ hearts: 2, recipe: "pot", say: "..." }`, and the line a villager says today is picked with
`hashInt(pool.length, game.seed, game.day, salt(v.id))`: the same all day, different tomorrow, and the same again if
you reload.

## Weather from a seed, with a forecast

The weather of any day is worked out from the farm's seed and the day number. Nothing is stored. A forecast is not a
prediction: it is the same sum, done one day early.
[weather.js](open:homestead/weather.js?find=export%20function%20weatherOn):

```js
export function weatherOn(day) {
  if (day === 0) return "sun";                       // a kind first morning, always
  const s = season(day), wet = seasons[s].rain;
  const r = hash(game.seed, day, 77);
  if (r < wet) return s === 3 ? "snow" : "rain";
  return r < wet + CLOUD_CHANCE ? "cloud" : "sun";
}
```

The trick is [hash](open:homestead/rng.js?find=export%20function%20hash) in `rng.js`. `rnd()` gives a new number every
call, so it cannot answer "will it rain on day 12?" the same way twice. A **hash** stirs a few whole numbers into one
number between 0 and 1, and the same numbers in always give the same number out (see
[seeds](design-numbers.md#seeds-random-but-the-same-every-time)). The third number, 77 here, is a **salt**: a made-up
constant per use, so the weather and the forage of the same day do not move together.

The same idea runs through the game: the forage on the ground each morning, a happy hen's double egg, a villager's
line of the day. Because they are worked out and not rolled, reloading a save cannot be used to reroll them, and the
test bot can play a year twice and compare the results exactly. Rain waters every tilled square in the morning, so a
wet forecast is good news, and the Folk page and the night summary both show tomorrow.

## Goals without pressure

A farm game needs reasons to do things, and a cosy one must not turn them into a timer. Puddlewick has four, in
[goals.js](open:homestead/goals.js?find=reasons%20to%20do%20things):

- **The town board**: three notes a season, each asking for a few of one thing and paying coins and friendship. No
  note has a time limit. The only "deadline" is that the board changes with the season, and nothing is lost when it
  does. The first note of each season also unlocks a new seed at Oda's stall.
- **The collection log**: `addItem()` writes down the first time you hold a crop, good, forage, fish or dish. The log
  page shows question marks with a hint for the rest. It is a list to fill, never a score.
- **Forage**: things on the ground in town and by the pond, chosen each morning from the seed and the day. A walk is
  always worth something.
- **Unlocks**: the pond bridge opens on the first day of summer, and friends teach recipes and give presents as the
  hearts come.

And there is no lose state. Staying up past midnight ends the day: "Someone with a lantern walks you home", and it
costs nothing. A hungry animal is not harmed; it just has nothing to give. A crop out of season dries up, and the hoe
turns the dry stalks into hay for the animals, so even the one loss in the game gives something back. See [forgiving
the player](design-feel.md#forgiving-the-player).

The "win" is a photograph, not an exam. On the first morning of each new year
[year.js](open:homestead/scenes/year.js?find=It%20is%20a%20photograph) stops to look back: coins earned, crops picked,
fish, board requests, the log, the hearts of each villager. Then it hands the farm back. Nothing is compared with a
target. That is the whole of [pacing](design-worlds.md#pacing) for a game like this: the seasons change the scenery,
the board changes the small goals, and the year review closes a chapter.

## A versioned save

[save.js](open:homestead/save.js?find=THREE%20jobs) has three jobs. Lantern Road's saving is the starting point ([one
state object, and saving](tutorial-lantern.md#3-one-state-object-and-saving)): everything worth keeping is in `game`,
and nothing else is remembered. Puddlewick adds packing and versions on top.

**1. Pack.** The game object is easy to work with and wasteful to store. 600 soil numbers, most of them 0, become
run-length text, where a letter is the value and the number is how many in a row:

```js
// [0,0,0,1,1,2] -> "a3b2c1": a letter for the value, then how many in a row
export function packRuns(list) {
  let out = "", i = 0;
  while (i < list.length) {
    let n = 1;
    while (i + n < list.length && list[i + n] === list[i]) n++;
    out += SOIL_LETTERS[list[i]] + n;
    i += n;
  }
  return out;
}
```

An untouched farm is `"a600"`. This is **run-length encoding**, the oldest compression there is, and it suits a farm
well: tilled soil comes in rows. Crops become `[tile, crop number, stage, age]` instead of objects with names, and bag
slots `[id, n]` or `0`. A whole year of farming saved in 1.1 to 1.9 KB in the test runs.

Things that are not saved on purpose: where the villagers are (worked out from the clock), where the animals stand (it
does not matter), particles, menus, the weather (worked out from the seed). If you can work it out again, do not save
it.

**2. Version.** Every save carries `v`. When the shape of the save changes, `VERSION` goes up by one and one function
is added to [MIGRATE](open:homestead/save.js?find=export%20const%20MIGRATE) that turns the old shape into the new one.
The history is written at the top of the file: v1 had `gold` and items as `{ id: count }`, v2 had `coins`, a bag of
slots and crops keyed by `"x,y"`, and v3 (now) packs the soil and crops.

**3. Migrate.** Loading runs the steps in order, so a version 1 save goes through 1 to 2 and then 2 to 3:

```js
export function migrate(d) {
  let data = d;
  while (data && data.v < VERSION) {
    const step = MIGRATE[data.v];
    if (!step) return null;                  // a version we never made: refuse it rather than guess
    data = step(data);
  }
  return data && data.v === VERSION ? data : null;
}
```

Each step only knows its own two versions, so old steps are never rewritten. A save from the future (`v: 99`) or from
a version that never existed is refused instead of guessed at. Then `loadGame()` lays the saved values over a fresh
game, so anything a save lacks (because it is older than the thing) gets its default: a version 1 save gets an empty
friends list and the starting recipes. The tests load a hand-made version 1 save and a version 2 save through the real
loader, and check every value came across.

The game saves every morning, from the menu, at the year review and on the way to the title. A bot that plays a whole
year with five save and load round trips on the way ends with exactly the same save as a bot that never reloaded,
which is the strongest test a save can have. Exercise 8 below adds a version 4.

## The feel of a cosy game

Cosy feedback is action-game feedback with the numbers turned down (compare [game feel](design-feel.md#particles) and
[how much is too much](design-feel.md#how-much-is-too-much)). Every action ends in one call to something in
[fx.js](open:homestead/fx.js?find=Cosy%20feedback):

A short bell (`pop`, `pick`, `coin`) instead of a crunch, four to eight slow, nearly weightless puffs instead of
thirty sparks, a word that floats up ("+1 Radish" with its icon) instead of a screen shake, a door fade of 12 frames
instead of a hit-stop. Some other choices that make it feel calm:

- **The clock stops in menus.** You never lose time to reading.
- **Watered soil is darker**, so you can see at a glance what still needs a drink; the hint says "It is thirsty" when
  you look at a dry crop.
- **The time turns orange at 10pm**, a gentle nudge toward bed, and passing out costs nothing.
- **Every season has its own tune and its own colours.** The tunes are slow, in major keys except autumn, with no hard
  drums. The sound effects are short and pitched like small bells.
- **The night summary says what went well first**: what the bin sold for, how many crops grew, how many are ripe.
  Thirsty crops "waited"; they did not die.
- **Nothing is in a hurry.** The fishing bite window is nearly a second. Missing a fish says "It got away" and that is
  all.

## Things to try

Each of these was tried: applied to the game's files and played. They go from changing one number to adding a system.

### 1. Longer days

In `clock.js`, set `FRAMES_PER_MINUTE` to 10. A day becomes three minutes of real time and the evening light arrives
later in real time. Check it: 600 frames now move the clock by exactly one game hour.

### 2. A town that forgives

In `shop.js`, set `GLUT_STEP` to 0.02. Sell ten radishes and they go 20, 20, 19, 19, 18, 18, 18, 17, 17, 16 instead of
falling to 13. Then try 0.1 and feel how much harsher it is.

### 3. A new crop

Add a turnip with three rows of data and no code. In `data/crops.json` add
`{"id":"turnip","season":0,"seed":10,"stages":[1,1,1],"look":"root","ripe":7}`. In `data/items.json` add the turnip
itself, `{"id":"turnip","name":"Turnip","icon":11,"kind":"crop","sell":26}` (icon 11 is the carrot's picture until you
draw one). And in `data/shops.json`, add `{"item":"turnip_seed","season":0},` to Oda's stock. The seed item is made
for you, with the description "Spring. Ready after 3 watered nights." Run the balance script: is it a good deal?

### 4. A new recipe

Let the stove grind wheat into flour. Add `{"id":"flour","at":"stove","n":2,"needs":{"wheat":1},"start":true}` to
`data/recipes.json`. `n: 2` makes two at once. Is it worth it? Wheat sells for 46 and two flour for 12, so no, and
that is a useful thing for a recipe to teach: not every recipe is for profit.

### 5. Tuck fishes later

In `data/villagers.json`, change Tuck's timetable entries `[16,"pond.gate"],[17,"town.bench2"]` to
`[18,"pond.gate"],[19,"town.bench2"]`. Walk into town at 6pm and he is not there yet; he is still on the dock. Nothing
else needs to change, because nothing remembers where he was.

### 6. A bigger sprinkler

In `farm.js`, add `const SPRINKLER_REACH = 2;` and use it in `morningSoil()` in place of the two `1`s in the `dy` and
`dx` loops. One sprinkler now waters a 5 × 5 square (24 tiles). To test it, pick a dry morning: look for a day where
`isWet(day)` is false, or the rain will water everything and you will not see the difference.

### 7. Tomorrow's weather in the corner

In `hud.js`, import `weatherOn` as well as `today`, then after the line that prints the time add:

```js
  if (game.tod >= 18 * 60) spr(ICON[weatherOn(game.day + 1)], 66, 14, { w: 2, h: 2, scale: 0.5 });
```

From 6pm a small picture of tomorrow's weather appears beside the time. It is safe to show the future because the
future is a sum (see the weather section).

### 8. Crops that give up, and a version 4 save

Make a crop wither after two dry nights in a row. This is a new fact about a crop, so it has to be saved, so the save
format changes: a full round of the versioning idea.

- In `crops.js`, give `growOne()` a counter: when not watered, add 1 to `crop.thirst` and set `crop.dry` when it
  reaches 2; when watered, set it back to 0.
- In `save.js`, set `VERSION = 4`. In `pack()`, add `c.thirst || 0` as a fifth number in each crop row, and in
  `unpack()` read it back.
- Add the step to `MIGRATE`: `3(d) { return { ...d, v: 4, crops: d.crops.map((c) => c.concat([0])) }; }`. Old crops
  have had no dry nights.

Test it by saving a version 3 save by hand and loading it. Note what you did *not* have to touch: the steps for
versions 1 and 2. That is the point of the chain.

### 9. A market day

Make the town want one crop badly each season, at double price. In `shop.js`, import `hashInt` and the crops table,
and add:

```js
export function wanted() {
  const list = crops.filter((c) => c.season === season());
  return list[hashInt(list.length, game.seed, flr(game.day / 7), 31)].id;
}
```

Then multiply `base` by 2 in `sellPrice()` when `id === wanted()`. The hash makes it the same all season, the same
after a reload, and different on another farm. Then show it somewhere: on the shop page, or as one of Oda's lines.

## How I would take this further

- **Spread the night** if it ever grows. A bigger farm, a greenhouse, or animals that wander between maps would make
  the night heavier, and the night scene already has 30 to 100 frames of spinning clock to hide the work in.
- **Tool upgrades** that change the target from one square to a row of three. `findTarget()` would return a list, and
  `plan()` would be asked once per square.
- **Festivals** on fixed days of each season, from a new `festivals.json`: the town map changes, the stalls sell
  something special, and the villagers' timetables gain a "festival" entry.
- **Sound for the seasons in the world**, not only the tunes: birds in spring, crickets on summer evenings, wind in
  winter, all on one quiet channel.

## What I would do differently

- **Write the balance script before the crops.** A table that prints "profit per day" from the data on day one makes
  every new row honest the moment it is typed, instead of after it has been played.
- **One table for "what can A do here?"** `plan()` is a long chain of `if`s. It works and it reads top to bottom, but
  a list of rules (`{ when, word, run }`) checked in order would let a new tool add a rule without touching the chain.
- **Keep the data honest.** Every field in a JSON file is a promise to whoever edits it. A test that reads every field
  of every row, and fails on one the code never uses, would have caught the unused `every` field the day it was
  written.

Read next: [the loop](design-loop.md#scenes-one-game-several-screens) for scenes and the order inside `update()`,
[smoothing](design-numbers.md#smoothing-chase-the-target-by-a-fraction) for the camera that glides after the farmer,
and [Puddlewick: the manual](homestead.md) for every crop, recipe and villager.
