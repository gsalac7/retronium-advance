# Tutorial: how Hollowlight is built

Hollowlight is the action roguelike among the example games: a lamplighter goes down a clocktower room by
room, firing sparks, picking up items that combine. This page takes it apart. By the end you should be able
to add an item, a synergy, a creature and a room of your own, and know where to turn the difficulty up or
down.

Open the game first (**Project ▾ → Example games → Hollowlight**), press **Run** and play a floor or two.
[The manual](hollowlight.md) lists every item, creature and boss. Then come back here with the **CODE** tab
open.

This is the largest example: 46 code files and 6 data files. Do not read it front to back. Read this page,
and open each file when it is mentioned.

## What you will learn

- How to make a floor of rooms from a **seed**, so that it is different every run but can be played again.
- How one screen-sized map is **repainted** for every room, with solid pillars and pits.
- How items can be **data**, and how a small set of rules makes them combine without any item knowing about another.
- How a creature is written as a **state machine** with a warning before every attack.
- How a boss is a **list of moves** per phase.
- Where **game feel** comes from: the dozen small tricks that make a hit feel like a hit.

## A tour of the files

Everything hangs off `main.js`, which is nearly empty: it sets things up and opens the title scene.

| File | What it is |
|---|---|
| `main.js` | starts the game |
| `state.js` | the shared objects every file imports: `run`, `stats`, `hero`, `world`, `meta`, tile and colour numbers |
| `rng.js` | seeded random numbers |
| `input.js` | keyboard, gamepad and mouse folded into one `pad` object |
| `walls.js` | bumping into walls and pits |
| `fx.js` | game feel: hit-stop, rings, floating words, banners, flashes |
| `items.js`, `effects.js`, `synergies.js` | the item rules engine |
| `shots.js`, `trails.js`, `bombs.js` | everything the hero hurts creatures with |
| `eshots.js` | everything creatures hurt the hero with |
| `player.js`, `pickups.js` | the lamplighter; coins, hearts, items on pedestals |
| `floor.js`, `rooms.js`, `mood.js` | making a floor; running one room; the floor's colours |
| `enemies/base.js`, `damage.js`, `draw.js`, `kinds.js` | what all creatures share |
| `enemies/dust.js` ... `jack.js` | one file per creature, eleven of them |
| `bosses/common.js`, `cuckoo.js` ... `hour.js` | what bosses share, and the four bosses |
| `hud.js`, `ui/pause.js`, `ui/summary.js` | hearts and map; the pause screen; the end-of-run summary |
| `scenes/title.js`, `howto.js`, `play.js`, `dead.js`, `win.js` | one file per screen |
| `data/*.json` | items, synergies, creatures, bosses, floors, room shapes |

Two files are worth reading in full before any other.

**`state.js`** holds the objects that everything shares. `run` is this run (hearts, coins, items held, the
seed). `stats` is the hero's numbers after every item is added in. `world` is the floor and the room you
are in. `meta` is what is kept between visits with `save()`.

**`scenes/play.js`** is the conductor. It owns no rules. Its `update()` calls everyone in order:

```js
    updateHero();
    updateShots();
    updateMotes();
    updateDrips();
    updateBombs();
    updateEnemies();
    updateEshots();
    updatePickups();
    updateRoom();
```

and its `draw()` paints back to front: floor, things lying on the floor, creatures and hero, things that glow,
the HUD. If you ever wonder "when does X happen?", the answer is a line in this file.

### A note on files that import each other

`items.js` imports `effects.js`, which imports `shots.js`, which imports `enemies/damage.js`, which imports
`items.js` again. That circle is fine in Retronium **as long as the imported things are only used inside
functions**, not at the top of a file while it is still loading. Every file here follows that rule. When two
files really must not know each other (the scenes), they meet through an object in `state.js` instead:
each scene file ends with a line like `scenes.title = titleScene;`.

## Random numbers you can replay

`rnd()` is different every time, which is exactly wrong for a game that promises "same seed, same tower".
The console has no seeded random function, so `rng.js` brings its own. `makeRng(seed)` gives back a small
object with `next()`, `int(n)`, `chance(p)`, `pick(list)` and `shuffle(list)`; two generators made from the
same seed give the same numbers for ever.

The game makes **many** generators, not one:

- One per floor, seeded from the run's seed and the floor number. It decides the floor's shape.
- One per room, seeded from the run's seed, the floor and the room's number. It decides what is in the room.
- One called `rng.roll` for things that happen during a fight (crits, coin drops).

Why not one for everything? Because then the contents of a room would depend on the order you visited rooms
in, and on how many sparks you happened to fire first. With its own seed, a room is the same whichever door
you come in by. `mix(a, b)` in `rng.js` is the helper that stirs two numbers into a fresh seed.

Plain `rnd()` is still used for things that do not matter: which way a particle flies.

## Making a floor

Open `floor.js`. A floor is a handful of rooms on a grid 7 squares wide and 5 tall. It is made in three steps.

**1. Grow.** Put the start room in the middle. Then repeat: pick any room already placed, pick one of its
four sides, and if that square is empty, put a fighting room there with a door between the two.

```js
    const from = r.pick(rooms), side = r.pick(SIDES);
    const x = from.x + side.x, y = from.y + side.y;
    if (x < 0 || y < 0 || x >= GW || y >= GH || at(x, y)) continue;
    if (touching(x, y) > 2) continue;
    const room = add(x, y, 'fight');
    link(from, room, side);
```

Every new room hangs off an old one, so you can always walk from the start to anywhere. Nobody has to check
that the floor is connected; it cannot be otherwise. The `touching(x, y) > 2` line refuses squares that
already have three neighbours, which stops the floor clumping into a solid block. Now and then a second door
is added to another neighbour, which makes a loop.

**2. Measure.** Starting from the start room, walk outward one door at a time and write on each room how many
doors it is from the start (`room.far`). This is called a flood fill.

**3. Hang the special rooms.** The boss room, the treasure room and the shop or shrine each go on an empty
square that touches **exactly one** room. That makes each a dead end with one door. The boss hangs off the
room with the biggest `far`.

### A small worked example

Say floor 1 wants 7 grown rooms, and the dice fall like this. `S` is the start, at the middle of the grid.

```
step 1:  S                 pick S, side east: empty, so a room goes there
step 2:  S A               pick A, side south
step 3:  S A               pick S, side east: taken, try again
             B             pick B, side west
step 4:  S A               that square touches S and B: 2 neighbours, allowed.
         C B               C also gets a door up to S three times in ten (a loop)
...and so on until there are 7.
```

Suppose it ends like this, with the distance from the start written in each room:

```
    . 2 . . .
    . 1 0 1 .          0 is the start
    . . 1 2 3
```

The room marked 3 is the furthest, so the boss is hung on a free square next to it that touches nothing
else. The treasure and the shop are hung on any other free squares that touch exactly one room.

Very rarely step 3 finds no free square. `makeFloor()` then simply tries again with the next seed, up to 50
times, which is why you will see a loop around `tryFloor()`.

Last, every room is given its own seed and a **shape** from `data/rooms.json`: eight rows of thirteen
characters, where `.` is floor, `#` is a pillar and `o` is a pit. A shape can be mirrored left-to-right and
top-to-bottom, so sixteen shapes feel like more.

## How a room runs

The game has **one** map, called `room`, exactly one screen big (30 by 20 tiles). Walking through a door does
not scroll anywhere. `enterRoom()` in `rooms.js` clears the creatures and shots, then `buildTiles()` repaints
the same map with `mset()`:

```js
    if (ch === '#') {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) mset(tx + i, ty + j, T.PILLAR + i + j * 32, 1);
    }
```

Layer 0 is the floor. Layer 1 holds everything you can bump into. Two tile **flags** do the collision work:

- **Flag 0** (solid) is on walls, pillars and shut doors. The console's `solid(x, y)` reads it.
- **Flag 1** is on pits. Pits stop feet but not sparks or wings.

`walls.js` wraps that in one line, and the rest of the game only ever asks this question:

```js
export function wallAt(x, y, fly) {
  return solid(x, y) || (!fly && flagat(x, y, 1));
}
```

`slide()` in the same file moves a thing in small steps, sideways first and then up or down, so the hero
glides along a wall instead of sticking to it.

**Doors** are 2 by 2 tiles in the wall. `setDoors(room, true)` swaps them for shut-door tiles (solid);
`setDoors(room, false)` swaps them for open ones. The whole lock-in rule is three lines of `updateRoom()`:

```js
  if (world.locked && enemies.length === 0) clearRoom(room);
  if (world.locked) return;
  // walking off the screen through an open doorway leads to the room on that side
```

The first time you enter a room, `fill()` makes a generator from the room's seed and puts in what belongs
there: a wave of creatures picked from the floor's list in `data/floors.json`, or an item on a pedestal, or
the shop's goods. Creatures are placed on free squares at least four squares from the hero, and every
creature spends 45 frames fading in before it can hurt you. Nothing ever attacks on the first frame.

**Colours per floor.** The room tiles are drawn with palette 1. `mood.js` rewrites fifteen colours of that
palette with `setpal()` when a floor starts, from the `mood` list in `data/floors.json`. Same tiles, four
moods, no extra art.

## Sparks

Open `shots.js`. Two ideas carry the file.

**A pool.** The 90 sparks are made once, at the top, and reused. Firing never creates an object:

```js
const MAX = 90;
const shots = [];
for (let i = 0; i < MAX; i++) shots.push({ on: false, hit: [] });
```

If all 90 are in use, the next spark is simply not fired. Creature shots (150), drips (28) and pickups (70)
are capped the same way. This is why the game stays fast however silly your items get: with every item held
and a room full of creatures, one frame takes about half a millisecond of the sixteen there are.

**A spark carries a copy of the tricks.** When a spark is born, `fireShot()` copies the hero's numbers onto
it:

```js
  s.pierce = stats.pierce;
  s.bounce = stats.bounce;
  s.split = gen < 2 ? stats.split : 0;
  s.burn = stats.burn; s.chill = stats.chill; s.chain = stats.chain;
```

From then on `updateShots()` only looks at the spark. Each trick is a small block that never mentions an
item: `// HOMING`, `// BOOMERANG`, `// TRAIL`, `// WALLS` (with `// BOUNCE` inside), `// CREATURES` (with
`// SPLIT` and pierce inside). Hold three items and three blocks run on the same spark.

`gen` is how many effects deep a spark is. A spark you fired is gen 0; one from a split or a ring is gen 1;
one from *those* is gen 2, and gen 2 sparks neither split nor start more rings. That one number is what
stops a chain reaction from running for ever.

## The item rules engine

Open `data/items.json`. An item is one row. Here are three:

```
{"id":"needle","name":"Needle Spark","icon":4,"tags":["pierce"],"text":"...","add":{"pierce":2}}
{"id":"fat","name":"Fat Candle","icon":3,"tags":["big"],"text":"...","add":{"size":2,"knock":0.6},"mul":{"dmg":1.7,"speed":0.78,"rate":1.2}}
{"id":"bellows","name":"Bellows","icon":19,"tags":["kill"],"text":"...","on":{"kill":[{"do":"nova","n":5,"dmg":0.5}]}}
```

There are only four things an item can say:

- `add`: numbers added to the hero's stats.
- `mul`: numbers the stats are multiplied by.
- `gain`: things handed over once (a heart, sparkpots).
- `on`: things to do when something happens. The events are `kill`, `hit`, `dodge`, `clear` and `hurt`.

**Rule 1: add everything up.** `recompute()` in `items.js` starts from `BASE` and folds in every item you
hold: all the `add`s first, then all the `mul`s, so the order you found things in never matters.

```js
  Object.assign(stats, BASE);
  for (const id of run.items) {
    const add = ITEM[id].add;
    if (add) for (const k in add) stats[k] += add[k];
  }
```

Nothing else in the game asks "does the hero have the Needle?". The spark code asks "how much pierce?".

**Rule 2: events.** When a creature pops, `killEnemy()` calls `emit('kill', ...)`. `emit()` walks the items
you hold and, for each `on.kill` entry, looks the `do` word up in `ACTIONS` in `effects.js`:

```js
  nova(a, c) { nova(c.x, c.y, a.n, a.dmg, (c.gen || 0) + 1); },
```

**Rule 3: one doorway for damage.** Every hurt done to a creature, by a spark, a blast, a drip, a mote, an
arc or a burn, goes through `hitEnemy(e, dmg, src)` in `enemies/damage.js`. Burn, chill and arcs ride along
on `src`, whatever did the hitting.

### How two items combine

Take **Bellows** (a ring of five sparks when a creature pops) and **Tinderbox** (`"add": {"burn": 3}`).
Nobody wrote a line of code for the pair. Follow what happens:

1. A creature pops. `emit('kill')` runs the Bellows' `nova`.
2. `nova()` calls `fireShot()` five times.
3. `fireShot()` copies `stats.burn` onto each spark, because it does that for every spark.
4. Each of those sparks hits a neighbour and passes `burn` to `hitEnemy()`.
5. The neighbour burns, pops, and its own Bellows ring goes out (at gen 2, where it stops).

Add **Needle Spark** and the ring pierces. Add **Copper Thread** and each ring spark arcs. The items never
meet; they only meet as numbers on the same spark. That is the whole design, and it is why the game has
thirty passive items but far more than thirty builds.

### Named synergies

A few combinations get something extra, announced with a blue banner. They are rows in
`data/synergies.json`:

```
{"id":"pinball","name":"Pinball","needs":["bounce","pierce"],"text":"..."}
```

`needs` lists **tags**, not items. `checkSynergies()` in `synergies.js` sets `syn.pinball` to true while you
hold an item with each tag. The trick itself is one line at the place it belongs. For Pinball that is the
bounce block of `shots.js`:

```js
        if (syn.pinball) { s.dmg *= 1.3; s.pierce = stats.pierce; s.life += 12; }   // synergy: Pinball
```

Search the code for `synergy:` to find all nine. Because they look for tags, a new item tagged `"fire"` joins
Steam Burst and Wildfire without any more work.

## One creature, start to finish: the Ratchet

Open `data/enemies.json` and find the Ratchet's row: its tile, palette, health, radius, speed, how heavy it
is, and two sentences (`tell` and `beat`) used by the manual. Then open `enemies/ratchet.js`. The comment at
the top is the whole design:

```
//   idle    trundle toward the hero
//   tell    stop and shake; a dotted line shows the path (36 frames)
//   dash    go, fast, until a wall
//   dizzy   sit stunned for a second: the reward for dodging
```

This is a **state machine**. `e.state` names what the creature is doing and `e.t` counts frames in that
state. `go(e, 'dash')` changes state and sets `e.t` back to 0. The `update()` function is one `if` per
state:

```js
    if (e.state === 'idle') {
      seek(e, hero.x, hero.y, e.spd * k);
      if (e.t > e.wait) { go(e, 'tell', true); e.a = toHero(e); snd('tell', 6); }
    } else if (e.state === 'tell') {
      e.jx = sin(e.t * 2.4) * 1.5;                       // shaking with eagerness
      if (e.t > 36) go(e, 'dash');
    }
```

Three things make it **fair**:

- **The angle is chosen when the tell starts** (`e.a = toHero(e)`), not when the dash starts. For 36 frames the player can see exactly where it will go, and it will go there even if they move.
- **The tell is visible in three ways at once.** The third argument of `go()` sets `e.tell`, which makes `enemies/draw.js` flicker the creature orange. It shakes (`e.jx`). And `under(e)` draws a dotted line along the path.
- **There is a reward.** After hitting a wall it sits `dizzy` for 55 frames, with stars drawn by `over(e)`.

`k` is the speed of time for this creature: 1 normally, about half when chilled, less when the Windup Key
is ticking. Multiply movement by it and the creature slows down without knowing why.

Everything else the Ratchet needs, it gets from `enemies/base.js` for free: fading in, being shoved, burning,
freezing, hurting the hero on touch, and not standing on top of its friends. All eleven creatures are built
this way, and none is much over a hundred lines.

## How a boss is put together

A boss is an ordinary creature with more health and a **list of moves per phase**. From `bosses/cuckoo.js`:

```js
const MOVES = [
  ['leap', 'fan', 'leap'],
  ['leap', 'call', 'fan', 'leap', 'leap'],
];
```

`bosses/common.js` runs it like a playlist: rest, next move, rest, the move after. Each move is a state with
its own tell at the front. The first line of every boss's `update()` is:

```js
    if (phase(e, [0.5])) return;
```

`phase()` watches the health bar. When it drops past the mark (half, here) the boss roars, the screen
shakes, **every shot on screen is wiped**, and the harder list starts from the top. Wiping the shots matters:
it gives the player a breath, and it means the new phase begins from a clean, readable screen.

Boss attacks are built from five small tools in `eshots.js`: `eshoot()` (one shot), `efan()` (a spread),
`ering()` (a circle, with an optional gap to slip through), `hazard()` (a red circle that warns, then
hurts) and `beam()` (a line right across the room that warns, then hurts). Hazards always show their exact
size for most of a second before they turn real.

## Where the game feel comes from

None of the following changes a rule. Take them all out and the game plays the same and feels like
cardboard. Each is one or two lines, and the comments mark most of them with the word `FEEL`.

**Hit flash** (`enemies/damage.js`, drawn in `enemies/draw.js`). A hit creature is drawn all white for five
frames, by drawing it with a palette that is white in every slot.

```js
  e.flash = 5;                       // FEEL: white for 5 frames. The cheapest, most important trick.
```

**Knock-back** (`enemies/damage.js`). A hit shoves the creature along the spark's path; heavy things move less.

```js
    const kn = (src.knock || 1) * 2.2 / e.mass;
    e.kx += src.dx * kn; e.ky += src.dy * kn;
```

**Hit-stop** (`fx.js` and `scenes/play.js`). On a kill the whole fight stands still for three frames, sixteen
for a boss. It is one counter, and one line in `play.js` that skips the update while it runs.

```js
    if (fx.freeze > 0) { fx.freeze--; return; }
```

**Screen shake, scaled** (`enemies/damage.js`). Bigger creature, bigger jolt.

```js
  shake(e.boss ? 7 : 1.5 + min(2.5, e.r / 3), e.boss ? 30 : 8);
```

**The pop** (`killEnemy()`). Chunks in the creature's own colours, fast fine sparks, a ring, and its own
shape swelling up white and vanishing, all in the same frame.

```js
  burst(e.x, e.y, [C.SPARK + 2, body + 5, body + 4, body + 3], 8 + e.r, { speed: 2.2, life: 22, size: 2 });
  ring(e.x, e.y, e.r, e.r * 3.2, 10, C.SPARK + 2);
  puff(e.d.tile, e.x, e.y - e.lift, e.boss ? 4 : 2, e.scale);
```

**Layered sound, and a climbing note** (`killEnemy()`). A thump on one channel, and over it a blip that goes
up a semitone for each kill made soon after the last.

```js
  sound(4, 72 + min(12, fx.combo - 1), 0.09, 0.6, { inst: 'blip' });
```

**Recoil** (`player.js`). The hero leans back for three frames after firing: `h.kick = 3;`.

**Squash and stretch** (every creature file). Before a hop a Dustmote goes wide and flat, in the air it goes
tall and thin: `e.sx = 1.25; e.sy = 0.7;`. `draw.js` passes these to `spr()` as `scaleX` and `scaleY`.

**Pickups fly home** (`pickups.js`). A coin pops out, slows, then speeds up toward you.

```js
      p.pull = min(4.5, p.pull + 0.25);              // faster and faster
```

**Health you can see** (`enemies/draw.js`). A small bar appears over a creature for a moment after it is hit,
and never otherwise, so the screen stays clean.

**Input buffering** (`input.js`). A roll pressed during hit-stop, or a frame too early, is remembered for
eight frames instead of thrown away.

```js
  if (btnp('b') || mbtnp('right')) pad.dodge = 8;
```

**Getting hurt** (`hurtHero()` in `player.js`). Hit-stop, a hard shake, a red flash, two sounds, a shove
away from the blow, and then a second of safety so that one mistake costs one heart, never two.

**The room-clear sting** (`clearRoom()` in `rooms.js`). A chime, a soft flash, a small jolt, sparks at every
door and the word CLEAR!

**The low-health heartbeat** (`scenes/play.js`): one line, `snd('beat', 4)`, every 50 frames on your last heart.

A last, quieter one: `snd()` in `fx.js` will not play the same effect twice within a few frames. When a ring
of sparks hits five creatures at once you hear one clean hit, not five stacked into a crackle.

## Sound and music

Music uses channels 0 to 3: one tune per floor, one for bosses, one for the title. Sound effects are given
their channel by hand so they never cut the music or each other off: channel 7 for the hero's own shots, 6
for hits and menus, 5 for thumps, 4 for coins and the kill note.

## Saving

`state.js` keeps one small object with `save('hollowlight', meta)`: best floor, runs, wins, the last seed and
the ids of every item you have ever held. `give()` in `items.js` adds to that list the first time you hold
something, and the title screen draws the list as a row of pictures with question marks for the rest.

## Things to try

Each exercise ends with something you can see. Press **Run** after each step.

### 1. Add an item

1. Open `data/items.json`. Copy the `nib` row to a new line and change it to:

```
{"id":"anvil","name":"Pocket Anvil","icon":3,"tags":["big"],"text":"Much more damage, much slower fire.","add":{"dmg":3},"mul":{"rate":1.5}},
```

2. Run. To get it at once instead of hunting for it, open `scenes/play.js`, add `give` to what is imported from `'../items.js'`, and put `give('anvil');` as the last line of `init()`.
3. Open the pause screen: DAMAGE has gone from 3.0 to 6.0.
4. The title screen now says "OF 35", with no other change. The tag `big` means it also completes the Shatter synergy with any `ice` item.
5. Take the `give` line out again when you are done.

To draw it its own picture, paint a free tile on the item row of the Art tab (the pictures start at tile 224,
and `icon` counts from there).

### 2. Make it do something on an event

1. Add this to your item's row: `"on":{"dodge":[{"do":"blast","r":20,"dmg":1}]}`.
2. Run and roll: a blast goes off where the roll began.
3. Now invent a new word. In `effects.js`, add to `ACTIONS`:

```js
  gold(a, c) { drop('coin', c.x, c.y); },
```

4. Use it: `"on":{"hit":[{"do":"gold"}]}`. Every hit now shakes a coin loose. (Far too generous. That is what the `chance` idea in the `coin` action above it is for.)

### 3. Add a synergy

1. In `data/synergies.json` add a row:

```
{"id":"bonfire","name":"Bonfire","needs":["fire","big"],"text":"Big sparks burn twice as hot."},
```

2. In `shots.js`, in `fireShot()`, just after the line that sets `s.burn`, add:

```js
  if (syn.bonfire) s.burn *= 2;
```

3. Start a run with both: `give('tinder'); give('fat');` as in exercise 1. The blue banner appears, and burning creatures lose health twice as fast.

### 4. Add a creature

1. Add a file `enemies/pip.js`:

```js
// enemies/pip.js: the Pip. It keeps its distance, stops, glows, and fires one shot.
import { go, toHero, heroDist, seek } from './base.js';
import { eshoot } from '../eshots.js';
import { hero } from '../state.js';

export const pip = {
  update(e, k) {
    if (e.state === 'idle') {
      // walk toward the hero when far, away when near
      const away = heroDist(e) < 60 ? -1 : 1;
      seek(e, e.x + (hero.x - e.x) * away, e.y + (hero.y - e.y) * away, e.spd * k);
      if (e.t > 90) go(e, 'tell', true);
    } else if (e.state === 'tell') {
      if (e.t > 30) { eshoot(e.x, e.y, toHero(e), 1.3); go(e, 'idle'); }
    }
  },
};
```

2. In `enemies/kinds.js` add `import { pip } from './pip.js';` and put `pip` in the `KINDS` list.
3. In `data/enemies.json` copy the `dust` row and change `"id"` to `"pip"`, `"name"` to `"Pip"` and `"pal"` to `13` so it is blue.
4. In `data/floors.json`, in the first floor's `waves`, change the first one to `{"pip":3}`.
5. Run and walk into rooms until you meet three of them. They glow before they fire because `go(e, 'tell', true)` set the tell, and `base.js` does everything else.

### 5. Add a room shape

1. In `data/rooms.json` add a row. Eight strings of thirteen characters:

```
{"name":"my room","rows":[".............",".###.....###.",".#.........#.",".............",".............",".#.........#.",".###.....###.","............."]},
```

2. Keep the squares in front of the doors as floor: the middle of the top and bottom rows, and rows 4 and 5 at each end.
3. To see it straight away, open `floor.js` and change `shape = r.int(ROOMS.length)` to `shape = ROOMS.length - 1` for a moment: every fighting room is now yours.

### 6. Tune the difficulty

These are the knobs, from gentlest to roughest:

1. **Hearts.** In `state.js`, `newRun()` sets `hp: 5, maxHp: 5`.
2. **Creature health and shot speed, per floor.** `hpMul` and `shotMul` in `data/floors.json`.
3. **Who you meet.** The `waves` lists in the same file. Take the Tin Warden out of floor 2, or put two Cuckoo Nests in a floor 1 room and see what happens.
4. **How strong you start.** `BASE` in `items.js`: `dmg`, `rate` (frames between volleys) and `move`.
5. **How forgiving a hit is.** `iframes` in `BASE` is the safe time after being hurt; `h.inv = max(h.inv, 17)` in `player.js` is the safe time of a roll.
6. **Boss health.** The `hp` numbers in `data/bosses.json`.

Change one thing at a time, and play the same seed again (L or R on the title screen) so that you are
comparing like with like.

## Where to go next

- A fifth floor: one more row in `data/floors.json` and a fifth boss file.
- A second character with a different `BASE`.
- Rooms with more than one wave: `clearRoom()` is where a second wave would be called.
- A daily seed: make the seed from the date, and everyone who plays that day gets the same tower.

For the pieces of the console used here, see the [API reference](api-reference.md); for the other example
games, [the examples page](examples.md).
