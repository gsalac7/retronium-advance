# Tutorial: how Tidewatch is built

Tidewatch is the tower defence among the example games. Creatures crawl up a beach from their burrows to
your sandcastle. You build towers on a grid of squares to stop them. On open sand the creatures walk the
shortest way round whatever you build, so your towers are also the walls of a maze.

Open the game first (**Project ▾ → Example games → Tidewatch**), press **Run** and play a few waves with
the mouse. Then play one with the keyboard.
Then come back here with the **CODE** tab open.

It is 25 code files and 5 data files. Most are under 100 lines. Do not read them front to back. Read this
page, and open each file when it is mentioned.

## What you will learn

- **Pathfinding on a grid**: breadth-first search, and the *flow field* that lets a hundred creatures share one search.
- **Placing things with the mouse**: grid snapping, a ghost preview, green and red, a range circle, and the same thing for a gamepad.
- **Refusing a move**: how the game knows a tower would wall the castle in, before you build it.
- **Targeting rules** as small functions you can swap.
- **Leading a target**: the sum that aims a shot where a moving creature *will be*.
- **Effects, towers, creatures and waves as data**, so new content is a line of JSON and not new code.
- **An economy** and how to balance it with a table, the way you would in a spreadsheet.
- **A game clock** that makes pause and fast-forward nearly free.
- **Object pools** for things made and thrown away many times a second.

## A tour of the files

Everything hangs off `main.js`, which is nearly empty: it opens the title scene.

| File | What it is |
|---|---|
| `main.js` | starts the game; its header lists every file |
| `state.js` | the shared objects (`game`, `meta`), the grid's sizes, tile and colour numbers, save data |
| `pool.js` | the object pool |
| `grid.js` | the map as 15 x 8 cells: what is sand, road, rock, tower |
| `path.js` | the flood (breadth-first search), the flow field, "what if I built here?" |
| `cursor.js` | mouse, keyboard and gamepad folded into one `cur` object |
| `creeps.js` | the creatures: walking the field, healing, splitting, reaching the castle |
| `damage.js` | what a hit does: armour and bubbles |
| `effects.js` | slow and poison, as data |
| `targeting.js` | first, last, strong, near |
| `aim.js` | the intercept sum |
| `shots.js` | things that fly from a tower to a point |
| `towers.js` | building, upgrading, selling, firing |
| `waves.js` | reads the wave lists and sends creatures; endless mode |
| `economy.js` | shells: bounty, wave bonus, interest, selling, the difficulty curve |
| `fx.js` | rings, beams, floating numbers, sounds that do not pile up |
| `build.js` | what a click means, and "may I build here?" |
| `overlay.js` | the dotted path, the ghost tower, the range circle |
| `hud.js` | the top and bottom bars |
| `ui/list.js`, `ui/menu.js`, `ui/endcard.js` | a tiny menu, the pause menu, the won and lost card |
| `scenes/title.js`, `howto.js`, `play.js` | one file per screen |
| `data/towers.json`, `creeps.json`, `maps.json`, `waves.json`, `economy.json` | everything that is a list or a number |

Two files are worth reading in full before any other.

**`state.js`** holds what everything shares. `game` is this game: lives, shells, which wave, the clock.
`meta` is what is kept between visits with `save()`. It also has the three sums that tie pixels to cells,
which we will meet in a moment.

**`scenes/play.js`** is the conductor. It owns no rules. Its `tick()` calls everyone in order:

```js
function tick() {
  game.tick++;
  const over = updateWaves();       // 1. new creatures walk in
  updateCreeps();                   // 2. everyone moves
  updateTowers();                   // 3. towers pick targets and fire
  updateShots();                    // 4. shots fly and land
  reapCreeps();                     // 5. whatever ran out of hp is removed (and pays)
  updateFx();
```

If you ever wonder "when does X happen?", the answer is a line in this function:
[open it](open:garrison/scenes/play.js?find=function%20tick).

## The thought process

This part is about the order things were built in, and why. A tower defence looks like a lot of systems.
It is, but they can be added one at a time, and the game is playable from very early on.

### The smallest version that is a game

Ask what the smallest thing is that you could call a tower defence. Mine was this:

1. a grid, with a way in and a way out;
2. dots that walk from one to the other;
3. a click that puts a block on a cell;
4. the dots walk round the blocks.

No towers that shoot, no money, no art. Just the maze. That is the part of this genre that is hard to get
right and the part nothing else works without, so it came first. The first demo further down this page is
almost exactly that first version.

Only when the dots walked round the blocks did towers start to shoot. Then came hit points, then money,
because a tower that costs nothing is not a decision. Then waves from a list. At that point it was a whole
game with one tower and one creature, and it was already fun for a minute.

Everything after was *content and kindness*: more towers, more creatures, upgrades, the ghost preview,
pause, the gamepad cursor, sound.

> **The general idea:** build the risky core first, with rectangles. This is sometimes called a *vertical
> slice* or a *prototype*. [Finish small](design-worlds.md#finish-small) says more.

### Problem one: how do creatures find their way?

The options, from simplest to cleverest:

- **A fixed road.** Each creature follows a list of points. Easy, and many tower defence games do only
  this. But then the player cannot build a maze.
- **Each creature searches for its own path.** Correct, but fifty creatures means fifty searches, and all
  of them must search again whenever a tower is built.
- **One search for everybody**, run backwards from the castle. Every cell learns how far it is from the
  castle. A creature anywhere steps to the neighbour with the smaller number.

The third is the one chosen. The search is *breadth-first search* (often written BFS) and the table of
"from here, step there" is called a *flow field*. The trade-off: it only works when everyone wants the
same place. That is exactly a tower defence. The Game design page on paths introduces the same idea as
[one flood, many chasers](design-paths.md#one-flood-many-chasers).

A nice surprise: the fixed road map needs no extra code. Its road cells are the only cells you can walk
on, so the same flood finds the same road every time.

### Problem two: the player must not seal the castle

If creatures cannot reach the castle the game is broken. The options:

- Let creatures **attack towers** when blocked. A whole new system.
- Let creatures **walk through** towers when blocked. Confusing.
- **Refuse** the tower. Simple, and the player understands it at once if the game says why.

Refusing needs an answer to "*would* this block?" before anything is built. The flood already answers
it: run the flood with that one cell treated as a wall, and look at whether each burrow still got a
number. That is a second flood per hovered cell. On a 15 x 8 grid a flood touches at most 120 cells, so
it costs nearly nothing. On a huge map you would want something smarter. Here, the simple thing is right.

### Problem three: the mouse, and everyone without one

This genre is made for a mouse: point at a square, click. But a console game must also play with a
D-pad. The trick is to put *one* thing between the devices and the game: a cursor object that says which
cell is pointed at and whether the player pressed "do it". The mouse moves it by pointing. The D-pad
moves it one cell at a time. The rest of the game never asks which device is in use. This is the idea
[Input as intent](design-loop.md#input-as-intent) describes.

### Problem four: lots of content without lots of code

Six towers with two upgrade levels and two paths each is 31 sets of numbers. Nine creatures. Sixty waves.
If each were code, the game would be thousands of lines and every balance change would be a code change.
So the rule was: **a new tower, creature, effect or wave must be possible by editing a `.json` file.**
That rule shaped everything. A creature has no code of its own: what it does depends on which fields its
entry has. This is *data-driven design*, and [Facts belong in tables](design-worlds.md#facts-belong-in-tables)
makes the case for it.

### What went wrong on the way

Honest stories, because this is where most of the time goes.

**Everything was NaN.** The first time the play screen ran, the field was empty sand: no rocks, no
creatures, no path. The top bar worked. A `log()` of one creature showed `x: NaN, tc: undefined`. A
second `log()` of `grid.kind.length` printed 0: the map had never been read. The loop that reads it runs
`N` times, and `N` came from this line in `state.js`:

```js
export const CELL = 16, COLS = 15, ROWS = 8, N = COLS * ROWS;
```

The console's module loader only notices the *first* name after `export const`. So `CELL` was shared and
`COLS`, `ROWS` and `N` arrived as `undefined` in every other file. A loop up to `undefined` runs zero
times, with no error. The fix is one `export const` per line, and there is now a comment saying so:
[see it](open:garrison/state.js?find=One%20%22export%20const%22%20per%20line). The lesson is general:
when *nothing* happens, print the sizes of things first.

**The path was invisible on the road.** The dotted line was drawn in the wet-sand colour, which looked
soft and right on dry sand. On the Crab Canal map the road *is* wet sand, so the dots vanished. It only
showed up in a screenshot of the second map. The dots are now darker on road cells:
[see it](open:garrison/overlay.js?find=TRAIL_WET). Test every map, not only the first.

**The first difficulty curve was a walkover.** A test player (a script that builds sensible towers and
never builds a maze) finished all three maps without losing a life. The hp growth was 1.115 a wave. At
1.14 the same script lost on two maps. It is now 1.13, where the script wins the road map, scrapes
through one, and loses the open map unless it builds a maze. More on this under [Balancing](#balancing-with-a-table).

**Shots that miss.** Shots fly to a point, not after a creature (see [Leading a target](#leading-a-target)).
A creature that turns a corner or gets slowed while the shot is in the air is not where the sum said.
Counting `game.shots` and `game.misses` showed 3% to 8% of plain shots missing, which felt fair and a
little lively, so it stayed. If you change shot speeds, `watch("misses", game.misses)` in `play.js` and
keep an eye on it.

**A trap that did not spring, because it is well known.** When a jelly pops it is handed back to the
pool, and then three jellets are spawned *from the same pool*. The first jellet gets the very object the
jelly just was. So anything read from the jelly after `free()` would be the jellet's values. `pop()`
copies what it needs first: [see it](open:garrison/creeps.js?find=copy%20BEFORE%20free).

The tools for all of these are under the screen: `log()` and `watch()` print values, **Show hitboxes**
turns on the `hitbox()` outlines (creatures and towers both have one), and **Pause** then **Step** walks
one frame at a time. See [Debugging helpers](code-editor.md#debugging-helpers).

## Cells and pixels

The field is 15 x 8 cells of 16 pixels, under a 16 pixel top bar. A cell is stored as **one number**:
column + row x 15. One number is easier to keep in lists and to compare than a pair.

```js
export const cellX = (i) => (i % COLS) * CELL + CELL / 2;
export const cellY = (i) => TOP + flr(i / COLS) * CELL + CELL / 2;
```

Going the other way is *grid snapping*: divide by the cell size and round down.

```js
export function cellAt(x, y) {
  if (x < 0 || x >= COLS * CELL || y < TOP || y >= BAR_Y) return -1;
  return flr((y - TOP) / CELL) * COLS + flr(x / CELL);
}
```

Worked through: the mouse is at (101, 70). Column `flr(101 / 16)` = 6. Row `flr((70 - 16) / 16)` =
`flr(3.375)` = 3. Cell 3 x 15 + 6 = 51. Its middle is at x = 6 x 16 + 8 = 104, y = 16 + 3 x 16 + 8 = 72.
So a tower "snaps" to (104, 72) wherever in the square you clicked.
[Open state.js](open:garrison/state.js?find=GRID%20SNAPPING). The page on
[grids](design-numbers.md#grids) has more on storing a grid in one list.

`grid.js` reads a map from letters and answers two questions for everyone else:

```js
const WALK = '.=SG', BUILD = '.^';
export const walkable = (i) => WALK.includes(grid.kind[i]) && !grid.tower[i];
export const buildable = (i) => BUILD.includes(grid.kind[i]) && !grid.tower[i];
```

Sand (`.`) is in both lists. That one fact is the maze: building on sand makes it unwalkable.

## The flood and the flow field

Here is the whole search, [in path.js](open:garrison/path.js?find=export%20function%20flood):

```js
export function flood(dist, blocked) {
  dist.fill(-1);
  let head = 0, tail = 0;
  dist[grid.goal] = 0;
  queue[tail++] = grid.goal;
  while (head < tail) {
    const here = queue[head++];           // take from the FRONT: oldest first is what makes it breadth-first
    for (const step of STEPS) {
      const to = here + step;
      if (!onGrid(here, step) || to === blocked || dist[to] >= 0 || !walkable(to)) continue;
      dist[to] = dist[here] + 1;
      queue[tail++] = to;                 // add to the BACK
    }
  }
}
```

Read it as water. The castle is wet, with the number 0. Take the oldest wet cell; every dry neighbour you
can walk on gets its number plus one and joins the back of the line. Because the line is served oldest
first, all the 1s are handled before any 2, all the 2s before any 3. So the first time water reaches a
cell, it came by a shortest way. That is the whole proof.

Three details:

- The **queue** is an `Int16Array` made once, with two counters, `head` and `tail`. `queue.shift()` on a
  normal list also works but moves every item down each time.
- `-1` means "the water never got here". That is how a sealed-off cell is recognised.
- `blocked` is one extra cell to treat as a wall. It is how the game asks "what if?".

From the distances come the arrows. Each cell points at a neighbour whose number is one less:

```js
    const odd = (i % COLS + flr(i / COLS)) % 2;
    for (let k = 0; k < 4; k++) {
      const step = STEPS[odd ? 3 - k : k], to = i + step;
      if (onGrid(i, step) && dist[to] === dist[i] - 1) { next[i] = to; break; }
    }
```

Often two neighbours are equally good. `odd` is the cell's colour on a chessboard; black cells try the
directions in one order and white cells in the opposite order. The result is a staircase that reads as a
diagonal walk. Always using one order gives long L shapes instead. Both are shortest. One looks better.

A creature needs almost nothing to use this. It knows the cell it is heading for. When it arrives it asks
for the next: [see walk()](open:garrison/creeps.js?find=ask%20the%20flow%20field).

```js
  const next = field.next[c.tc];                       // arrived at a cell: ask the flow field where to go now
  if (next >= 0) c.tc = next;
```

So when you build mid-wave nobody is told. `recompute()` floods once, and each creature finds out at its
next cell.

Try the idea alone. This is close to the game's first version:

```demo title="A flow field you can wall up"
// Click (or A) to put a wall under the cursor, or take it away.
// Numbers are steps to the castle. A wall that would seal it in is refused.
const COLS = 13, ROWS = 7, CELL = 16, OX = 16, OY = 26;
const START = 3 * COLS, GOAL = 4 * COLS - 1;
const wall = new Array(COLS * ROWS).fill(false);
let dist = [], cur = START + 4, refused = 0, byMouse = false, last = { x: 0, y: 0 };

function around(i) {                       // the cells up, down, left and right that are on the grid
  const out = [], c = i % COLS;
  if (c < COLS - 1) out.push(i + 1);
  if (i + COLS < COLS * ROWS) out.push(i + COLS);
  if (i - COLS >= 0) out.push(i - COLS);
  if (c > 0) out.push(i - 1);
  return out;
}

function flood(blocked) {                  // breadth-first, backwards from the castle
  const d = new Array(COLS * ROWS).fill(-1), queue = [GOAL];
  d[GOAL] = 0;
  for (let head = 0; head < queue.length; head++) {
    for (const to of around(queue[head])) {
      if (wall[to] || to === blocked || d[to] >= 0) continue;
      d[to] = d[queue[head]] + 1;
      queue.push(to);
    }
  }
  return d;
}

function init() { dist = flood(-1); }

function update() {
  const m = mouse();
  if (m.x !== last.x || m.y !== last.y) byMouse = true;
  last = m;
  let c = cur % COLS, r = flr(cur / COLS);
  const dx = (btnp("right") ? 1 : 0) - (btnp("left") ? 1 : 0), dy = (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0);
  if (dx || dy) byMouse = false;
  if (byMouse) { c = flr((m.x - OX) / CELL); r = flr((m.y - OY) / CELL); }    // grid snapping
  cur = clamp(r + dy, 0, ROWS - 1) * COLS + clamp(c + dx, 0, COLS - 1);
  if (refused > 0) refused--;
  if ((btnp("a") || mbtnp()) && cur !== START && cur !== GOAL) {
    if (wall[cur]) wall[cur] = false;
    else if (flood(cur)[START] < 0) refused = 90;     // the "what if" flood says the start would be cut off
    else wall[cur] = true;
    dist = flood(-1);
  }
}

function draw() {
  cls(1);
  for (let i = 0; i < COLS * ROWS; i++) {
    const x = OX + (i % COLS) * CELL, y = OY + flr(i / COLS) * CELL;
    rectfill(x, y, CELL - 1, CELL - 1, wall[i] ? 3 : i === GOAL ? 6 : i === START ? 7 : 11);
    if (!wall[i] && dist[i] >= 0) print("" + dist[i], x + 4, y + 5, 12);
  }
  for (let i = START; dist[i] > 0;) {      // follow the smaller numbers: that is the path
    const to = around(i).find((n) => dist[n] === dist[i] - 1);
    line(OX + (i % COLS) * CELL + 7, OY + flr(i / COLS) * CELL + 7, OX + (to % COLS) * CELL + 7, OY + flr(to / COLS) * CELL + 7, 2);
    i = to;
  }
  rect(OX + (cur % COLS) * CELL - 1, OY + flr(cur / COLS) * CELL - 1, CELL + 1, CELL + 1, refused > 0 ? 4 : 2);
  print(refused > 0 ? "THAT WOULD SEAL THE CASTLE IN" : "CLICK OR A: WALL ON / OFF", 16, 8, refused > 0 ? 4 : 2);
  print("PATH: " + dist[START] + " STEPS", 16, 146, 6);
}
```

## May I build here?

The ghost tower asks this every frame for the cell under the cursor.
[check() in build.js](open:garrison/build.js?find=export%20function%20check) answers with `'ok'` or a
reason:

```js
export function check(cell) {
  if (cell < 0) return 'off';
  if (grid.tower[cell]) return 'taken';
  if (!buildable(cell)) return 'ground';
  if (game.shells < TYPES[ui.type].tiers[0].cost) return 'poor';
  if (!walkable(cell)) return 'ok';                // a dune: nobody walks there, so no path can break
  const trial = tryBlock(cell);                    // flood the map again as if this cell were a wall
  if (!trial.open) return 'blocks';                // a burrow could no longer reach the castle
  for (const c of creeps.items) {
    if (!c.on || c.def.fly) continue;
    if (c.tc === cell || cellAt(c.x, c.y) === cell) return 'creep';
    if (trial.dist[c.tc] < 0) return 'blocks';     // this creature would be sealed in a pocket
  }
  return 'ok';
}
```

The cheap tests come first and the flood last. Note the last loop. It is not enough that the *burrows*
can still reach the castle. A creature already on the beach might be standing in the part you are about
to close off. So every walking creature's next cell must still have a number too.

Returning a *reason* and not just yes or no costs nothing, and it is what lets the game say "That would
wall the castle in" instead of just buzzing. A refused action that explains itself teaches the rule.

`tryBlock()` keeps its last answer, because a mouse resting on one cell asks the same question sixty
times a second: [see the cache](open:garrison/path.js?find=export%20function%20tryBlock). The key is the
cell *and* `grid.version`, a counter that goes up whenever a tower is built or sold. Remembering an answer
until its inputs change is called *caching* (or *memoising*).

## The ghost, the range circle and the dotted path

`overlay.js` draws three helpers. None of them changes the game. They only show what `build.js` and
`path.js` already worked out.

```js
  const def = TYPES[ui.type], ok = ui.why === 'ok';
  if (ok) {
    const trial = tryBlock(cell);
    if (trial.changed) for (const r of trial.routes) dotted(r, C.WHITE);
    if (def.tiers[0].range) circ(cellX(cell), cellY(cell), def.tiers[0].range, C.CREAM);
  }
  // the ghost blinks a little so it never looks like a real tower
  if (frame() % 30 < 24) spr(def.tile, cellX(cell) - 8, cellY(cell) - 8, { w: 2, h: 2, pal: ok ? PAL.TOWER : PAL.DIM });
  box(cell, ok ? C.GREEN : C.RED);
```

- The **ghost** is the tower's own picture drawn with a dim palette when you may not build. One picture,
  several palettes, is the cheapest trick this console has.
- The **range circle** is `circ()` with the tower's range. Seeing reach before paying is most of what
  makes placing feel fair.
- The **new path**, in white, appears only if building here would move the path (`trial.changed`). The
  player sees the effect of a wall before buying it. The trial flood was needed anyway, so this is free.

The current path is always drawn, faintly, with dots that slide toward the castle so you can see which
way it runs: [see dotted()](open:garrison/overlay.js?find=function%20dotted). `slide` is the trick: start
each segment's dots a few pixels further along every few frames.

## One cursor for three devices

[cursor.js](open:garrison/cursor.js?find=export%20function%20readCursor) reads everything once a frame and
writes down what the player *wants*:

```js
  cur.click = cur.byMouse || btnp('a');
  cur.cancel = mbtnp('right') || btnp('b');
  cur.turn = sgn0(mwheel()) + (btnp('r') ? 1 : 0) - (btnp('l') ? 1 : 0);
  if (cur.mouse) cur.cell = cellAt(m.x, m.y);
```

Whoever moved last owns the cursor. `cur.mouse` flips to true when the pointer moves and to false when a
D-pad or button is pressed. The hints on screen read the same flag, so they always name the device in use.

The D-pad has *key repeat*: hold a direction and after a short wait the cursor keeps stepping.

```js
const REPEAT_WAIT = 14, REPEAT_EVERY = 4;     // hold a direction: first repeat after 14 frames, then every 4
```

Make `REPEAT_WAIT` smaller and the cursor feels twitchy and overshoots. Make `REPEAT_EVERY` bigger and
crossing the map is a chore. These two numbers decide whether the gamepad feels like a second-class way
to play.

Buttons use one more idea. [menuButtons()](open:garrison/build.js?find=export%20function%20menuButtons)
returns a list of boxes with labels. `hud.js` draws exactly that list. `build.js` hit-tests exactly that
list. A button can never be drawn in one place and clicked in another, because there is only one place.

## Creatures without code

Open `data/creeps.json`. There is no file per creature. What a creature does depends on which fields its
entry has:

| Field | What it does | Where it is read |
|---|---|---|
| `fly` | heads straight for the castle, ignoring the field | `walk()` in `creeps.js` |
| `armour` | taken off every hit | `hurt()` in `damage.js` |
| `shield` | bubbles: each soaks one whole hit | `hurt()` in `damage.js` |
| `heal` | mends its neighbours every so often | `heal()` in `creeps.js` |
| `split` | what comes out when it pops | `pop()` in `creeps.js` |
| `boss` | bigger bang, bigger shake | `pop()` and `getIn()` |

A new creature is a new line with a mix of these. An armoured flyer is `"fly": true, "armour": 3`. Nobody
wrote code for that combination. It just works, because each rule looks only at its own field.

### Armour and bubbles are opposite puzzles

[damage.js](open:garrison/damage.js?find=export%20function%20hurt) is fifteen lines:

```js
export function hurt(c, dmg, pierce) {
  if (c.shield > 0) {
    c.shield--;
    c.shieldT = 0;                           // the bubble timer starts again
    ring(c.x, c.y, 10, C.FOAM, 8);
    blip('ting', 5);
    return false;
  }
  c.hp -= pierce ? dmg : max(1, dmg - c.armour);
  c.flash = 4;                               // drawn all white for 4 ticks
  return true;
}
```

Do the sums for a hermit with 4 armour:

- a Pebble Sling hits for 5. 5 - 4 = 1. Four fifths of the shot is wasted.
- a Lighthouse hits for 30 and pierces. All 30 land.
- a Long Shot hits for 26. 26 - 4 = 22. Only 15% is wasted.

Flat armour punishes many small hits. Now a clam with four bubbles: each bubble eats one hit *whatever its
size*. The Lighthouse's 30 pops one bubble and does nothing else. The Twin Sling fires six times a second
and strips all four bubbles in under a second. Bubbles punish few big hits.

Two tiny rules, and the player has a reason to own both kinds of tower. Good counters come from rules
that pull in opposite directions, not from "this tower does double damage to that creature".

## Effects as data

A Kelp Snare has no code for slowing. Its numbers carry a list:

```json
"effects": [{ "type": "slow", "mul": 0.6, "ticks": 60 }]
```

[effects.js](open:garrison/effects.js?find=const%20APPLY) knows how to put each type on a creature:

```js
const APPLY = {
  slow(c, fx) {
    if (c.slowT <= 0 || fx.mul <= c.slowMul) { c.slowMul = fx.mul; c.slowT = fx.ticks; }
  },
  dot(c, fx) {
    if (c.dotT <= 0 || fx.dmg >= c.dotDmg) { c.dotDmg = fx.dmg; c.dotEvery = fx.every; c.dotT = fx.ticks; }
  },
};
```

`dot` is short for *damage over time*: poison. Splash is not an effect but a number, `"splash": 15`: the
radius that a landing shot hurts everything inside.

The important design choice is the **stacking rule**: effects of one type do not add up. The strongest
wins and its clock starts again. Without that rule, three snares at x0.6 would multiply to x0.22 and five
would stop creatures dead, and the best plan would be "only build snares". With it, a second snare is for
covering more ground, not for slowing more. Whenever you add an effect, decide its stacking rule first.

Because any tower can carry any effect, the Tar Pot (a mortar whose blast also slows) is nothing but a
mortar's numbers with an `effects` list. It needed no code at all.

## Targeting rules you can swap

A rule is a function that gives a creature a score. The tower shoots the highest score in range.
[targeting.js](open:garrison/targeting.js?find=export%20const%20RULES):

```js
export const RULES = {
  first: { label: 'FIRST', tip: 'AIM AT THE ONE CLOSEST TO THE CASTLE.', score: (c) => -c.left },
  last: { label: 'LAST', tip: 'AIM AT THE ONE FURTHEST BACK.', score: (c) => c.left },
  strong: { label: 'STRONG', tip: 'AIM AT THE ONE WITH THE MOST HEALTH.', score: (c) => c.hp },
  near: { label: 'NEAR', tip: 'AIM AT THE ONE CLOSEST TO THIS TOWER.', score: (c, t) => -dist(c.x, c.y, t.x, t.y) },
};
```

"Closest to the castle" is not distance in a straight line: in a maze the creature next to the castle
wall may have the longest walk left. `c.left` is the real distance still to walk, and the flow field
gives it for free: the number in the creature's next cell, times 16, plus the bit of the way to that
cell. [See measure()](open:garrison/creeps.js?find=function%20measure).

The picking loop never changes:

```js
  for (const c of creeps.items) {
    if (!c.on || c.hp <= 0 || !canHit(s, c)) continue;
    const dx = c.x - t.x, dy = c.y - t.y;
    if (dx * dx + dy * dy > r2) continue;       // comparing squares saves a square root per creature
    const v = score(c, t);
    if (v > bestScore) { best = c; bestScore = v; }
  }
```

Storing behaviour as functions in a table and choosing one by name is sometimes called the *strategy
pattern*. Play with it:

```demo title="Four targeting rules"
// Creatures walk left to right; bigger means more health. A or click: next rule.
const RANGE = 60;
const RULES = [
  ["FIRST: FURTHEST ALONG", (c) => c.x],
  ["LAST: FURTHEST BACK", (c) => -c.x],
  ["STRONG: MOST HEALTH", (c) => c.hp],
  ["NEAR: CLOSEST TO THE TOWER", (c, t) => -dist(c.x, c.y, t.x, t.y)],
];
const tower = { x: 120, y: 60 };
const creeps = [];
let rule = 0;

function init() {
  for (let i = 0; i < 9; i++) creeps.push({ x: i * 30, y: 92 + (i % 3) * 12, hp: 2 + (i * 5) % 7, speed: 0.25 + (i % 4) * 0.08 });
}

function pick() {
  let best = null, bestScore = -Infinity;
  for (const c of creeps) {
    if (dist(c.x, c.y, tower.x, tower.y) > RANGE) continue;    // out of range: never chosen
    const score = RULES[rule][1](c, tower);
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return best;
}

function update() {
  if (btnp("a") || mbtnp()) rule = (rule + 1) % RULES.length;
  for (const c of creeps) { c.x += c.speed; if (c.x > W + 10) c.x = -10; }
}

function draw() {
  cls(1);
  circ(tower.x, tower.y, RANGE, 3);
  rectfill(tower.x - 5, tower.y - 5, 10, 10, 6);
  const target = pick();
  for (const c of creeps) circfill(c.x, c.y, 2 + c.hp / 2, c === target ? 4 : 10);
  if (target) line(tower.x, tower.y, target.x, target.y, 2);
  print(RULES[rule][0], 8, 8, 2);
  print("A OR CLICK: NEXT RULE", 8, 148, 3);
}
```

## Leading a target

Aim at where a creature is, and the shot arrives where it *was*. The game wants the point where the two
meet. The whole derivation is in the header of [aim.js](open:garrison/aim.js?find=export%20function%20intercept);
here it is with numbers.

The creature is at **P**, moving **V** pixels a tick. The tower is at **S**. The shot flies `speed`
pixels a tick. Let **D** = P - S, the arrow from tower to creature.

After `t` ticks the creature is at P + V t. The shot can be anywhere exactly `speed x t` from the tower.
They meet when the distance from S to (P + V t) is `speed x t`:

```
| D + V t |  =  speed t
```

Square both sides. The square of an arrow's length is the arrow dotted with itself:

```
D.D + 2 (D.V) t + (V.V) t^2  =  speed^2 t^2
(V.V - speed^2) t^2  +  2 (D.V) t  +  D.D  =  0
```

That is an ordinary quadratic, `a t^2 + b t + c = 0`, with

```
a = V.V - speed^2        b = 2 (D.V)        c = D.D
```

**A worked example.** Tower at (0, 0). Creature at (30, 40), walking right at 0.5 a tick: V = (0.5, 0).
Shot speed 3.

- D = (30, 40). D.D = 900 + 1600 = 2500. D.V = 30 x 0.5 = 15. V.V = 0.25.
- a = 0.25 - 9 = -8.75. b = 30. c = 2500.
- The bit under the root: b^2 - 4ac = 900 + 87500 = 88400. Its root is about 297.3.
- t = (-30 - 297.3) / (2 x -8.75) = 18.7 ticks. (The other answer is negative: a meeting in the past.)
- Aim point: (30 + 0.5 x 18.7, 40) = (39.4, 40).

Check it: the distance from (0, 0) to (39.4, 40) is 56.1, and 3 x 18.7 = 56.1. They meet.

In code:

```js
    const under = b * b - 4 * a * c;
    if (under < 0) return null;
    const root = sqrt(under);
    const t1 = (-b - root) / (2 * a), t2 = (-b + root) / (2 * a);
    t = min(t1, t2) > 0 ? min(t1, t2) : max(t1, t2);
```

`under < 0` means no answer: the creature outruns the shot. The game then aims straight at it and hopes.
For more on arrows and dot products see [vectors](design-math.md#vectors-two-numbers-that-travel-together)
and [the dot product](design-math.md#in-front-or-behind-the-dot-product).

`shots.js` then does something that keeps the rest simple. It does not give the shot a speed and test for
collisions. It works out how many ticks the flight takes and makes the shot arrive on that tick exactly:

```js
  o.total = o.life = max(1, ceil(dist(t.x, t.y, o.ax, o.ay) / s.speed));
  o.x = t.x;
  o.y = t.y;
  o.vx = (o.ax - t.x) / o.life;               // so that after "life" ticks it is exactly on the point
  o.vy = (o.ay - t.y) / o.life;
```

When `life` reaches 0 it lands: a splash shot hurts everything within its radius of the point, a plain
shot hits its creature if it is still within `HIT` pixels of the point. Raise `HIT` in
[shots.js](open:garrison/shots.js?find=const%20HIT) and nothing ever misses; set it to 1 and slowed
creatures dodge half of what is thrown at them.

```demo title="Aim ahead, or aim at"
// The tower fires at the walker. A or click: switch between aiming AT it and aiming AHEAD.
// Up and down change the walker's speed.
const SHOT_SPEED = 2.5;
const tower = { x: 120, y: 130 };
const walker = { x: 0, y: 40, vx: 1.2, vy: 0 };
const shots = [];
let lead = true, hits = 0, fired = 0, timer = 0;

function intercept(sx, sy, px, py, vx, vy, speed) {
  const dx = px - sx, dy = py - sy;
  const a = vx * vx + vy * vy - speed * speed, b = 2 * (dx * vx + dy * vy), c = dx * dx + dy * dy;
  const under = b * b - 4 * a * c;
  if (abs(a) < 0.0001 || under < 0) return null;
  const t1 = (-b - sqrt(under)) / (2 * a), t2 = (-b + sqrt(under)) / (2 * a);
  const t = min(t1, t2) > 0 ? min(t1, t2) : max(t1, t2);
  return t > 0 ? { x: px + vx * t, y: py + vy * t } : null;
}

function fire() {
  const meet = lead ? intercept(tower.x, tower.y, walker.x, walker.y, walker.vx, walker.vy, SHOT_SPEED) : null;
  const ax = meet ? meet.x : walker.x, ay = meet ? meet.y : walker.y;
  const life = max(1, ceil(dist(tower.x, tower.y, ax, ay) / SHOT_SPEED));
  shots.push({ x: tower.x, y: tower.y, vx: (ax - tower.x) / life, vy: (ay - tower.y) / life, life, ax, ay });
  fired++;
}

function update() {
  if (btnp("a") || mbtnp()) { lead = !lead; hits = 0; fired = 0; }
  if (btnp("up")) walker.vx = min(2.4, walker.vx + 0.3);
  if (btnp("down")) walker.vx = max(0.3, walker.vx - 0.3);
  walker.x += walker.vx;
  if (walker.x > W + 8) walker.x = -8;
  if (++timer % 40 === 0) fire();
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i];
    s.x += s.vx; s.y += s.vy;
    if (--s.life > 0) continue;
    if (dist(s.x, s.y, walker.x, walker.y) < 7) { hits++; burst(s.x, s.y, 6, 8); }
    shots.splice(i, 1);
  }
}

function draw() {
  cls(1);
  line(0, 40, W, 40, 11);
  for (const s of shots) { circ(s.ax, s.ay, 3, 3); circfill(s.x, s.y, 1, 6); }
  circfill(walker.x, walker.y, 5, 4);
  rectfill(tower.x - 5, tower.y - 5, 10, 10, 7);
  print(lead ? "AIMING AHEAD" : "AIMING AT IT", 8, 8, lead ? 7 : 4);
  print("HITS " + hits + " OF " + fired + "    WALKER SPEED " + walker.vx.toFixed(1), 8, 148, 2);
}
```

## Towers and upgrades

A tower is a small object. Upgrading swaps one field:

```js
export function upgradeTower(t, up) {
  if (up.path >= 0) t.path = up.path; else t.tier++;
  t.stats = up.to;
  t.spent += up.to.cost;
  t.pop = 1.5;
  tween(t, { pop: 1 }, 16, 'back');
}
```

`t.stats` is the whole set of numbers the tower fights with. In `data/towers.json` each level is a
complete set, not a list of changes. That is more typing, but you can read any level on its own and
nothing has to add them up. [upgradesOf()](open:garrison/towers.js?find=export%20function%20upgradesOf)
answers "what can this become?": one thing, two things (the level 3 paths), or nothing.

The paths are where a tower gets a *role*. The Pebble Sling's two paths are the two answers from the
armour-and-bubbles section: Twin Sling (many small hits, for bubbles) and Long Shot (few big ones, for
armour). An upgrade that only makes numbers bigger is a tax. An upgrade that asks "which problem do you
have?" is a decision.

Firing is one function per *kind* of tower, in a table:
[see FIRE](open:garrison/towers.js?find=const%20FIRE). `shot` aims ahead and hands over to `shots.js`.
`beam` hits at once. `pulse` hits everything in range. A tower's `"kind"` in the data picks one. This is
the same strategy idea as the targeting rules.

The little bounce when a tower is built or upgraded is `tween()` on `t.pop`, used as the sprite's scale.
It costs two lines and it is the difference between "did that work?" and knowing it did. See
[Nothing just appears](design-feel.md#nothing-just-appears).

## Waves as data, and a clock of its own

A wave is a list of groups in `data/waves.json`:

```json
[{"kind":"hermit","n":4,"gap":70},{"kind":"crab","n":8,"gap":40,"delay":120}]
```

Four hermits, one every 70 ticks. Eight scuttlers, one every 40 ticks, the first after 120. Each group
runs its own countdown, so groups overlap, and overlap is where waves get their character: a slow
armoured wall with quick fleas pouring through it. [See updateWaves()](open:garrison/waves.js?find=export%20function%20updateWaves).

The top bar shows what the coming wave is made of. That is not decoration. A tower defence is a planning
game, and you cannot plan against a surprise. The page on [waves](design-brains.md#waves) and
[pacing](design-worlds.md#pacing) covers shaping them.

### Ticks, not frames

Every rule in the game counts in **ticks** of `game.tick`, never in `frame()`. `play.js` decides how many
ticks happen in one frame:

```js
    updateBuild();                  // even when paused: pause-to-plan
    if (game.paused || game.menu) return;
    for (let i = 0; i < game.speed && game.mode !== 'won' && game.mode !== 'lost'; i++) tick();
```

Zero ticks is pause. Two or three is fast-forward. That is the entire feature. And because the player's
input is read *before* the pause check, you can still build while time stands still, which is what
"pause to plan" means.

The price is discipline: nothing in the rules may use `frame()` or `t()`. The dotted path and the
blinking ghost do use `frame()`, on purpose, so they keep moving while paused and the screen does not
look frozen. See [Pause, and slow motion](design-loop.md#pause-and-slow-motion).

```demo title="One clock, three speeds"
// A is pause. Left and right change the speed. The world counts TICKS;
// the ring around the cursor counts FRAMES, so it spins even when paused.
const SPAWN_EVERY = 30;       // ticks between walkers
const walkers = [];
let tick = 0, speed = 1, paused = false;

function step() {             // one tick of the world: nothing in here knows about speed or pause
  tick++;
  if (tick % SPAWN_EVERY === 0) walkers.push({ x: -5, y: 40 + (tick * 7) % 80 });
  for (const w of walkers) w.x += 0.8;
  if (walkers.length && walkers[0].x > W + 5) walkers.shift();
}

function update() {
  if (btnp("a") || mbtnp()) paused = !paused;
  if (btnp("right")) speed = min(4, speed + 1);
  if (btnp("left")) speed = max(1, speed - 1);
  if (paused) return;
  for (let i = 0; i < speed; i++) step();
}

function draw() {
  cls(1);
  for (const w of walkers) circfill(w.x, w.y, 4, 10);
  const m = mouse(), a = frame() / 10;
  circ(m.x, m.y, 8, 3);
  circfill(m.x + cos(a) * 8, m.y + sin(a) * 8, 2, 6);
  print(paused ? "PAUSED (YOU CAN STILL POINT)" : "SPEED " + speed + "X", 8, 8, paused ? 4 : 2);
  print("TICK " + tick + "   FRAME " + frame(), 8, 18, 3);
  print("A: PAUSE    LEFT / RIGHT: SPEED", 8, 148, 3);
}
```

### Endless mode

After the last written wave the game makes waves up. [endless()](open:garrison/waves.js?find=function%20endless)
goes shopping: it has a budget of "threat" points that grows each wave, and each kind has a price (its
`threat` in `creeps.json`). A *seeded* random generator does the choosing, so wave 31 is the same wave 31
for everyone and a best score means something. See
[Seeds](design-numbers.md#seeds-random-but-the-same-every-time).

## The economy

Money comes in three ways, and each pushes the player a different way
([economy.js](open:garrison/economy.js?find=export%20function%20waveReward)):

```js
export function waveReward(w) {
  const bonus = eco.clearBase + eco.clearPerWave * w;
  const interest = min(eco.interestCap, flr(game.shells * eco.interest));
  return [bonus, interest];
}
```

- **Bounty** for each creature popped. The obvious one.
- **Bonus** for clearing a wave, growing with the wave number. It makes a wave of few, tough creatures
  still pay.
- **Interest**: 5% of the shells you did *not* spend. It rewards getting by with less, which is a real
  choice: spend now and be safe, or hold back and be richer. The cap of 25 matters. Without it the best
  plan is to build nothing and let money make money.

Selling gives back 70%. A tower built since the last wave gives back 100%, so trying a maze and changing
your mind costs nothing:

```js
export function sellValue(t) {
  return t.fresh && game.mode === 'prep' ? t.spent : flr(t.spent * eco.sellBack);
}
```

That one line of kindness changes how the game feels more than any tower does. Players experiment when
experiments are free.

### Balancing with a table

You cannot balance a game like this by playing it alone: one full game is fifteen minutes. So do the sums
first, in a table, the way you would in a spreadsheet. This one is for Open Sands. Every column is worked
out from the data files.

- **hp x** is the difficulty curve: 1.13 to the power (wave - 1).
- **Total hp** is all the health that walks in (jellets included).
- **Earned so far** is the starting 120 shells plus all bounty and bonus *before* this wave. Interest is
  left out: it is the reward for playing well.
- **hp per shell** is Total hp divided by Earned so far. It is the one number to watch. It says how much
  damage each shell you have ever earned must deal this wave.

| Wave | Who | hp x | Total hp | Bounty | Bonus | Earned so far | hp per shell |
|---|---|---|---|---|---|---|---|
| 1 | 6 crab | 1.00 | 120 | 18 | 12 | 120 | 1.0 |
| 2 | 10 crab | 1.13 | 230 | 30 | 14 | 150 | 1.5 |
| 3 | 6 crab, 6 flea | 1.28 | 222 | 30 | 16 | 194 | 1.1 |
| 4 | 14 flea | 1.44 | 168 | 28 | 18 | 240 | 0.7 |
| 5 | 4 hermit, 8 crab | 1.63 | 552 | 48 | 20 | 286 | 1.9 |
| 6 | 6 gull, 8 crab | 1.84 | 500 | 48 | 22 | 354 | 1.4 |
| 7 | 5 jelly, 10 flea | 2.08 | 830 | 55 | 24 | 424 | 2.0 |
| 8 | 6 hermit, 6 gull | 2.35 | 882 | 60 | 26 | 503 | 1.8 |
| 9 | 3 nurse, 14 crab | 2.66 | 996 | 63 | 28 | 589 | 1.7 |
| 10 | 1 king, 10 crab | 3.00 | 2173 | 90 | 30 | 680 | 3.2 |
| 11 | 6 clam, 12 flea | 3.39 | 912 | 66 | 32 | 800 | 1.1 |
| 12 | 8 jelly, 2 nurse | 3.84 | 2184 | 70 | 34 | 898 | 2.4 |
| 13 | 14 gull, 6 hermit | 4.33 | 2252 | 92 | 36 | 1002 | 2.2 |
| 14 | 8 clam, 16 crab | 4.90 | 2672 | 104 | 38 | 1130 | 2.4 |
| 15 | 10 hermit, 4 nurse, 16 flea | 5.53 | 3828 | 120 | 40 | 1272 | 3.0 |
| 16 | 10 jelly, 10 gull | 6.25 | 5100 | 110 | 42 | 1432 | 3.6 |
| 17 | 10 clam, 8 hermit, 3 nurse | 7.07 | 5107 | 139 | 44 | 1584 | 3.2 |
| 18 | 30 flea, 12 gull, 20 crab | 7.99 | 6848 | 168 | 46 | 1767 | 3.9 |
| 19 | 12 jelly, 10 clam, 10 hermit, 4 nurse | 9.02 | 14446 | 242 | 48 | 1981 | 7.3 |
| 20 | 2 king, 8 clam, 12 gull, 10 hermit | 10.20 | 19592 | 284 | 50 | 2271 | 8.6 |

Read down the last column. That is the *shape* of the game:

- It starts at 1 and wanders between 1 and 2 for nine waves. Gentle. Waves 4 and 11 dip on purpose: a
  breather after something new, and a wave of fleas tests speed rather than strength.
- Wave 10 jumps to 3.2. That is the first king, a set piece.
- It climbs to about 4 by wave 18, then doubles for the last two. The ending is meant to be a wall you
  need a real maze, slows and upgraded towers to get over.

Why can hp per shell go up at all, if the towers are the same? Because the player gets better value from
each shell as the game goes on: a longer maze means every tower shoots at every creature for longer, and
slows multiply that again. The curve has to grow faster than income, or the game gets easier as you play.

The second table is the other half: what a shell buys.

| Tower | Level | Total cost | Damage | Every (ticks) | Damage a second | Per 100 shells |
|---|---|---|---|---|---|---|
| Pebble Sling | 1 | 20 | 5 | 28 | 10.7 | 53.6 |
| Sling II | 2 | 45 | 9 | 24 | 22.5 | 50.0 |
| Twin Sling | 3 | 105 | 9 | 10 | 54.0 | 51.4 |
| Long Shot | 3 | 105 | 26 | 26 | 60.0 | 57.1 |
| Urchin Mortar | 1 | 45 | 9 | 80 | 6.8 | 15.0 |
| Mortar II | 2 | 90 | 16 | 74 | 13.0 | 14.4 |
| Big Bertha | 3 | 200 | 40 | 84 | 28.6 | 14.3 |
| Tar Pot | 3 | 180 | 18 | 66 | 16.4 | 9.1 |
| Anemone | 1 | 35 | 1 + 3 poison | 50 | 10.2 | 29.1 |
| Anemone II | 2 | 70 | 1 + 5 poison | 44 | 16.4 | 23.4 |
| Venom | 3 | 150 | 2 + 12 poison | 40 | 39.0 | 26.0 |
| Spore Cloud | 3 | 150 | 1 + 6 poison | 50 | 19.2 | 12.8 |
| Lighthouse | 1 | 70 | 30 | 110 | 16.4 | 23.4 |
| Lighthouse II | 2 | 130 | 52 | 104 | 30.0 | 23.1 |
| Focus Lens | 3 | 260 | 170 | 130 | 78.5 | 30.2 |
| Sweeping Beam | 3 | 250 | 46 | 40 | 69.0 | 27.6 |

"Damage a second" is damage x 60 / ticks (plus poison x 60 / 20). "Per 100 shells" is that divided by the
total cost. The sling wins this column by a mile, and that is deliberate: it is the plain tower, and the
column does not show what the others are *for*. A mortar's 9 damage lands on every creature in the blast:
against five in a clump it is really 75 per 100 shells. Poison and the lighthouse ignore armour, and
against a hermit the level 1 sling's real figure is a fifth of what the table says. The poison figure
also assumes the creature is always poisoned, but one anemone can keep several poisoned at once. A table
gives you the baseline. The exceptions are the game.

Last, the table was checked against play. A script plays whole games through the real mouse controls.
With 1.13, a careful script that never builds a maze loses Open Sands on wave 19, and the same script
with a simple zigzag of driftwood wins with 12 lives. A script that only builds slings loses on wave 16.
That is the spread you want: the plain plan nearly works, the good plan works, the lazy plan does not.

```demo title="The curve against your purse"
// Left and right change how fast creature hp grows each wave.
// Up and down change how fast your income grows. Bars: grey = hp, yellow = shells.
// The red line is hp per shell: flat is fair, climbing gets harder, falling gets easier.
const WAVES = 20;
const START_HP = 120, START_SHELLS = 120;
let hpGrowth = 1.13, incomeGrowth = 1.12;

function update() {
  if (btnp("right")) hpGrowth = min(1.3, hpGrowth + 0.01);
  if (btnp("left")) hpGrowth = max(1.0, hpGrowth - 0.01);
  if (btnp("up")) incomeGrowth = min(1.3, incomeGrowth + 0.01);
  if (btnp("down")) incomeGrowth = max(1.0, incomeGrowth - 0.01);
}

function draw() {
  cls(1);
  let hp = START_HP, income = 30, bank = START_SHELLS, lastY = 0;
  const top = START_HP * hpGrowth ** (WAVES - 1), topBank = 4000;
  for (let w = 0; w < WAVES; w++) {
    const x = 12 + w * 11;
    const hpBar = 90 * hp / max(top, 1), bankBar = 90 * min(1, bank / topBank);
    rectfill(x, 130 - hpBar, 4, hpBar, 3);
    rectfill(x + 5, 130 - bankBar, 4, bankBar, 6);
    const y = 130 - min(90, hp / bank * 10);      // hp per shell, 10 pixels for each 1.0
    if (w > 0) line(x - 8, lastY, x + 3, y, 4);
    lastY = y;
    bank += income;                               // you are paid, then the next wave is tougher
    income *= incomeGrowth;
    hp *= hpGrowth;
  }
  line(8, 130, 232, 130, 2);
  print("HP GROWS x" + hpGrowth.toFixed(2) + " A WAVE    INCOME x" + incomeGrowth.toFixed(2), 8, 8, 2);
  print("LAST WAVE: " + round(top / START_HP) + " TIMES THE FIRST", 8, 18, 3);
  print("LEFT/RIGHT: HP    UP/DOWN: INCOME", 8, 148, 3);
}
```

## Object pools

A late wave makes hundreds of creatures and thousands of shots, each alive for a few seconds. Making a
new object for each and dropping it leaves the browser rubbish to sweep up, and the sweep (*garbage
collection*) can show as a stutter. A *pool* makes each object once and hands the same ones out again.
[pool.js](open:garrison/pool.js?find=export%20function%20makePool) is small:

```js
    spawn() {
      let o = spare.pop();
      if (!o) { o = make(); items.push(o); }
      o.on = true;
      pool.live++;
      return o;
    },
    free(o) {
      if (!o.on) return;                 // freeing twice would put it on the pile twice
      o.on = false;
      pool.live--;
      spare.push(o);
    },
```

`items` is everything ever made. `spare` is a pile of the ones not in use. Loops go over `items` and skip
whatever has `on` false.

A pool gives you two new ways to be wrong, and the file's header spells them out:

1. `spawn()` hands you an object still holding its **last life**. Set every field.
   [spawnCreep()](open:garrison/creeps.js?find=A%20pooled%20object%20still%20holds) does, down to clearing
   old poison. Forget one and a fresh scuttler arrives already slowed.
2. After `free(o)`, `o` may be handed out again **at once**. That is the jelly story above.

There is a third, subtler one. A shot remembers the creature it was aimed at. By the time it lands, that
creature may have popped and the same object may now be a *different* creature somewhere else. So every
creature gets a fresh `uid` number when spawned, the shot remembers the number too, and compares:

```js
  if (!(c.on && c.uid === o.uid && c.hp > 0 && dist(c.x, c.y, o.ax, o.ay) <= HIT + c.def.r)) {
```

Towers are *not* pooled. There are a few dozen and they last minutes. A pool is for things made and
thrown away many times a second. Using one everywhere just spreads those three traps around.

```demo title="A pool, counted"
// Hold A (or the mouse button) to throw sparks. Up to 12 new sparks a frame,
// yet "made" stops growing: the same objects come round again.
const LIFE = 50;
const items = [], spare = [];
let made = 0, live = 0;

function spawn() {
  let o = spare.pop();
  if (!o) { o = {}; items.push(o); made++; }     // only make one when the spare pile is empty
  o.on = true;
  live++;
  return o;
}

function free(o) {
  if (!o.on) return;
  o.on = false;
  live--;
  spare.push(o);
}

function update() {
  const m = mouse();
  if (btn("a") || mbtn()) {
    for (let i = 0; i < 12; i++) {
      const o = spawn(), a = rnd(PI * 2), v = 0.5 + rnd(2);
      o.x = m.inside ? m.x : 120;                // set EVERY field: the object still holds its last life
      o.y = m.inside ? m.y : 80;
      o.vx = cos(a) * v;
      o.vy = sin(a) * v;
      o.age = 0;
    }
  }
  for (const o of items) {
    if (!o.on) continue;
    o.x += o.vx; o.y += o.vy; o.vy += 0.03;
    if (++o.age > LIFE) free(o);
  }
}

function draw() {
  cls(1);
  for (const o of items) if (o.on) pset(o.x, o.y, o.age < 15 ? 2 : o.age < 35 ? 6 : 4);
  print("HOLD A OR THE MOUSE BUTTON", 8, 8, 2);
  print("OBJECTS MADE " + made, 8, 132, 6);
  print("IN USE " + live + "    SPARE " + spare.length, 8, 142, 3);
}
```

## Feedback, and sounds that do not pile up

Every action answers back: a ring and a puff of sand when you build, a bounce on upgrade, a buzz and a
sentence when refused, a floating "+3" on a pop, a shake when something gets in. Most are one line each
in `build.js` and `creeps.js`.

One thing is special to this genre. Twenty towers fire several times a second. Twenty copies of one sound
in the same frame is just noise, and louder noise as you do better. So
[blip()](open:garrison/fx.js?find=export%20function%20blip) refuses to play a named sound again within a
few frames:

```js
const lastPlayed = {};
export function blip(name, gap) {
  const now = frame();
  if (now - (lastPlayed[name] || -99) < (gap || 4)) return;
  lastPlayed[name] = now;
  sfx(name);
}
```

This is called *rate limiting* (or throttling). See [Sound, on the frame](design-feel.md#sound-on-the-frame)
and [How much is too much?](design-feel.md#how-much-is-too-much).

## Saving

One small object under one key: the best wave and score for each map, the map you last chose, and whether
you have seen the how-to pages. [See recordBest()](open:garrison/state.js?find=export%20function%20recordBest).
It is written whenever a wave is cleared, not only at the end, so closing the tab mid-game keeps your
best. The title screen draws each map's card, small picture included, straight from `data/maps.json`
and this save data: [see drawMini()](open:garrison/scenes/title.js?find=function%20drawMini). More in
[Saving](design-worlds.md#saving).

## Things to try

Turn on [live editing](code-editor.md#live-editing) and most of these show up while the game runs. They
go from changing a number to adding a system. Every one was applied and run while writing this page.

1. **Be rich.** In `data/economy.json` change `"interest": 0.05` to `0.2` and `"interestCap": 25` to
   `200`. Play five waves without building much. Notice how fast "do nothing" becomes the best plan. That
   is why the cap exists.
2. **Change the walk.** In `path.js`, in `point()`, change `STEPS[odd ? 3 - k : k]` to `STEPS[k]`. The
   path is just as short but turns into long L shapes. Put it back, then try `STEPS[3 - k]`.
3. **A fifth targeting rule.** In `targeting.js` add `weak: { label: 'WEAK', tip: 'AIM AT THE ONE WITH THE
   LEAST HEALTH.', score: (c) => -c.hp },` to `RULES`, and `'weak'` to `ORDER`. Nothing else: the AIM
   button now cycles through five. Good for finishing off what the mortar started.
4. **A new creature.** Add a line to `data/creeps.json`: copy the flea's line, give it `"id": "beetle"`,
   `"name": "Beetle"`, `"armour": 2`, `"hp": 14`, `"threat": 5`. Then put `{"kind":"beetle","n":8,"gap":20}`
   in a wave in `data/waves.json`. A fast armoured thing with no new code. Which tower answers it?
5. **Your own beach.** In `data/maps.json` redraw the rows of Twin Inlets. Keep 8 rows of 15 letters, one
   `G`, and at least one `S` on an edge. Try a third burrow. The title card's little picture changes too.
6. **A new tower from data.** Add an entry to `data/towers.json` with `"kind": "pulse"`, a tile you like
   (try 134), and tiers that do `"dmg": 6` with no effects: a spike trap that hurts everything near it.
   Give its tiers `"air": false, "ground": true`. It shows up in the build bar at once. (Seven icons
   still fit; an eighth would run into the text.)
7. **A new effect.** Make "brittle": while it lasts, the creature's armour counts as 0. In `effects.js`
   add `brittle(c, fx) { c.brittleT = fx.ticks; }` to `APPLY`, count `c.brittleT` down in `tickEffects()`
   and set it to 0 in `clearEffects()`. In `damage.js` use `(c.brittleT > 0 ? 0 : c.armour)`. Then give
   the Tar Pot `{ "type": "brittle", "ticks": 120 }`. Now mortars and slings work as a team.
8. **A new system: the tide will not wait.** Make the next wave start by itself after 20 seconds. In
   `state.js` add `prepT: 0` to `newGame()`. In `scenes/play.js`, in `tick()`, add
   `if (game.mode === 'prep' && game.wave > 1 && ++game.prepT > 1200) go();` and set `game.prepT = 0` in
   `waveCleared()`. Then draw the countdown in `hud.js`. Does pause-to-plan still work? (It should:
   `tick()` does not run while paused. That is the clock paying for itself.)
9. **Harder: walk diagonally.** Add the four diagonal steps to `STEPS` in `path.js`. You must stop
   creatures cutting between two towers that touch at a corner, and a diagonal step is longer than a
   straight one, so a plain flood is no longer exactly right. Read
   [Finding a path](design-paths.md#finding-a-path) first.

## How I would take this further

- **Towers that help towers**: a drum that makes neighbours fire faster. It turns placement into a
  puzzle of its own, and it is one more `kind` in the `FIRE` table.
- **A wave editor on screen**, since waves are already data: a scene that edits the list and plays it.
- **Creatures that fight back**: something that stuns the nearest tower. Careful, though. The genre works
  because the player's work is never undone unfairly.
- **Bigger maps that scroll.** The flood would still be cheap at 40 x 30. The "what if" flood on every
  hovered cell might not be, and then the cleverer methods are worth learning.
- **Ghosts of your best run**, to race against, since the waves are the same every time.

## What I would do differently

- **Levels as changes, not whole sets.** Writing every level of every tower in full made the data easy to
  read and tedious to balance: raising the sling's range meant editing four lines. A base set plus small
  changes per level would be less typing, with a helper to print the full sets for checking.
- **The balance script earlier.** The script that plays whole games through the real controls was written
  to test for crashes. It turned out to be the best balancing tool, and it would have saved guessing if
  it had existed from the first tower.
- **A 16 pixel cell is big for this screen.** 15 x 8 cells is enough for a maze but only just. A 12 pixel
  cell would give 20 x 11, at the price of drawing the map without the tile layers. I chose the layers,
  and I would think about it again.
- **One sound per kind of tower is not enough variety** over a twenty minute game. Two or three versions
  of each, picked in turn, would wear better. No sound in this game was checked by ear as carefully as
  it should be: treat the SFX tab as a first draft.

## What to read next

- [Sight, paths and crowds](design-paths.md) for more on searching a grid.
- [Enemies and other minds](design-brains.md) for waves and getting harder.
- [Maths for moving and aiming](design-math.md) for the arrows used in the intercept sum.
- [The loop](design-loop.md) for clocks, pause and scenes.
- [The Hollowlight tutorial](tutorial-hollowlight.md) for a bigger game built on the same "content is data" rule.
