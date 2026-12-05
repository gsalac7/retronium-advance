# Tutorial: how Reedmarch is built

Reedmarch is the turn-based tactics game among the example games. Wren and her village militia fight the
Baron's Tollmen over six small battlefields, on a grid of squares, one unit at a time. This page takes it
apart. By the end you should be able to add a class, a map, an item and a new kind of enemy brain, and you
should know where every rule lives.

Play the first battle first (**Project ▾ → Example games → Reedmarch**, then **Run**). [The
manual](skirmish.md) lists every class, terrain, item and map. The game is 30 code files and 13 data
files: open each when it is mentioned.

## What you will learn

- A turn as a **state machine**; one **cursor** for D-pad and mouse; every menu as **one list widget**.
- Movement ranges by **flood fill** and **Dijkstra's algorithm** with terrain costs; routes by **A star**.
- **Line of sight** with Bresenham's line; a **combat formula** with a **forecast** that cannot lie.
- **Seeded random numbers**, so a turn can be rewound with the same dice.
- **Data-driven design**: classes, terrain, items and enemy brains as JSON.
- A **utility AI** that scores every option, with a debug overlay and temperaments.
- **Rules apart from pictures**: the board changes at once; an animation queue acts it out later.
- Undo, experience and level-ups, and saving in the middle of a battle.

## A tour of the files

Everything hangs off `main.js`, which only sets the font, loads the save and opens the title scene. Its
comment is a map of the project, worth reading first.

| File | What it is |
|---|---|
| `main.js` | starts the game; its comment lists every file |
| `state.js` | what every file shares: the campaign `camp`, the switches `opts`, tile and colour numbers |
| `rng.js` | seeded dice |
| `input.js` | keyboard, gamepad and mouse folded into one `pad` object |
| `fx.js` | sounds, floating numbers, the sliding banner |
| `ui/list.js` | the one menu widget |
| `battle/board.js` | the battle as plain data (`B`), and questions about squares |
| `battle/units.js` | what a unit is; levels and experience |
| `battle/range.js` | how far a unit can walk (the flood) and what it can strike |
| `battle/path.js` | one route by A* |
| `battle/combat.js` | the combat formula, the forecast and the real fight |
| `battle/fog.js` | fog of war |
| `battle/setup.js` | lay out a battle from a map file |
| `battle/act.js` | move, attack, mend, use an item, seize, wait |
| `battle/phase.js` | whose turn it is, who has won, snapshots |
| `battle/ai.js`, `aiturn.js`, `debug.js` | the computer player, and its score overlay |
| `battle/turn.js`, `you.js`, `them.js`, `anim.js` | the turn state machine, its states, the animation queue |
| `battle/view.js`, `draw.js`, `hud.js` | camera and cursor; drawing the board; the strips and the forecast |
| `scenes/title.js`, `howto.js`, `story.js`, `battle.js`, `result.js` | one file per screen |
| `data/*.json` | classes, terrain, items, AI temperaments, roster, difficulty, story, six maps |

The files fall into three layers, the most important idea in the game. **The rules** (`board` to `phase`)
know nothing about the screen: they never draw and never wait. **The computer** (`ai`, `aiturn`) reads the
rules and calls the same actions a player can. **The screen** (`turn`, `you`, `them`, `anim`, `view`,
`draw`, `hud`, `debug`, the scenes) asks the rules questions, shows the answers and turns buttons into
actions. The first two layers can be tested without drawing a pixel.

## The thought process

A tactics game looks like a lot of systems at once. It is easier in the order that lets you play soonest.
This is the order the game is layered in, and the order to build one like it.

### 1. A board and a unit that walks

The smallest playable version is a grid, two units and a cursor: A on your unit, A on a square, it jumps
there. The first decision is **how to store the board**: a two-dimensional array `land[y][x]`, a list of objects,
or one flat list where square `(x, y)` is number `y * width + x`. Reedmarch uses the flat list ("row-major
order"). Every "something per square" (the ground, who stands there, what your side can see, the cost to
walk there) is then a plain list of the same length, and a square travels as **one number**. The price is
a little arithmetic to get x and y back (`i % w` and `flr(i / w)`), which you will see everywhere. See
[Grids](design-numbers.md#grids).

The second is that **the whole battle is plain data** (`B`, no functions or pictures inside). It pays
three times: rewinding, saving and testing are all "copy `B` with JSON".

### 2. The turn as a state machine

As soon as a unit can walk, A means "pick this unit" in one moment, "walk here" in the next, "attack" in
the next. The tempting first try is flags (`selecting`, `moving`, `menuOpen`). Three flags make eight
combinations, most of which should never happen, and nothing stops them. A **state machine** says the
screen is in exactly one named state, each with its own code, and one function changes state. That is
[battle/turn.js](open:skirmish/battle/turn.js?find=export%20function%20go(name,%20arg%29). From here on,
every feature is a new state, never a new flag.

### 3. Then, one layer at a time

- **Real movement**: forests and roads make the range a **flood fill with costs**; the route needs A*.
- **Fighting you can see**: the forecast belongs with the formula from day one, or the game is dice.
- **Dice that can be thrown again**: with `rnd()` a bug in turn 9 cannot be shown twice.
  A **seeded generator** gives rewind, saving mid-battle and repeatable tests at once.
- **The enemy**, a **utility AI**, tuned with an overlay that prints its scores, and offered to the player
  as "Auto turn", which doubles as a test that it plays both sides sensibly.
- **Pictures apart from rules**: waiting inside the rules ("move a square, wait 5 frames") would tie the
  computer's turn to frame timing. So the rules return a **list of events** that a queue plays.
- **Content**: then the rest is data and small states: classes, terrain, maps, fog, items, experience,
  story, undo and rewind.

## The board

Open [battle/board.js](open:skirmish/battle/board.js?find=export%20const%20B%20=). `B` holds the battle:

```js
export const B = {
  chapter: 0, w: 0, h: 0,
  goal: 'rout', target: -1, limit: 10, fog: false,
  turn: 1, side: 'you', over: null,     // over: null, or { win, why }
  units: [], bag: {},
  rewinds: 0, foeHp: 0, foeHit: 0, xpMul: 1, nextId: 1,
  // worked out from the rest (never saved):
  land: [],      // the terrain record under every square
  occ: [],       // which unit stands on every square, or null
  vis: [],       // can your side see this square right now? (all true without fog)
};
```

Notice the last three. They are **derived data**: they can be worked out again from the rest at any time.
`occ` is only a quick way to ask "who is here?"; the truth is each unit's own `x` and `y`. Keeping derived
data out of the save means a save can never hold an `occ` that disagrees with the units.

A battle starts in [battle/setup.js](open:skirmish/battle/setup.js?find=read%20the%20%22who%22%20picture).
A map file (`data/map1.json` and on) holds two pictures made of letters: `rows` for the ground (`.` grass,
`=` road, `f` forest, `~` water, `#` wall, looked up in `data/terrain.json`) and `who` for who stands where
(digits are slots in your roster, `O` a guest, other letters foes from the map's `foes` table). A map
written as text can be edited in the CODE tab and read at a glance.

## The turn state machine

Open [battle/turn.js](open:skirmish/battle/turn.js?find=Here%20is%20the%20whole%20machine). The comment at
the top draws the machine. These are all its states:

| State | File | What happens | Leaves for |
|---|---|---|---|
| `dawn` | them.js | your phase begins: take a snapshot, save | `idle` at once |
| `idle` | you.js | the cursor roams | `move` (A on your unit), `menu` (START, or A on empty ground) |
| `move` | you.js | the unit's range is lit; the route follows the cursor | `idle` (B), `anim` then `action` (A on a square) |
| `action` | you.js | the action list beside the unit | `move` (B: undo), `target`, `item`, `anim` then `idle` (Wait, Seize) |
| `target` | you.js | choose whom to attack or mend; the forecast shows | `action` (B), `anim` then `idle` (A) |
| `item` | you.js | the satchel list | `action` (B), `anim` then `idle` |
| `menu` | them.js | the camp menu | `idle`, `foe` (End turn), `auto`, `help`, `dawn` (Rewind), the title |
| `help` | them.js | the how-to-play cards | `menu` |
| `auto` | them.js | your units play themselves | `idle` (B), the foe's phase when all have acted |
| `foe` | them.js | the Tollmen play, one unit at a time | `dawn` when all have acted |
| `anim` | them.js | plays the animation queue | whatever it was told, or `over` |
| `over` | them.js | Victory or Defeat | the result scene |

The machine is tiny:

```js
export function go(name, arg) {
  if (TRACE) log('turn:', turn.state, '->', name);
  turn.state = name;
  const s = STATES[name];
  if (s.enter) s.enter(arg);
}
```

A state has up to six parts: `enter(arg)` once on arrival, `update()` every frame, `board()` and `hud()`
to draw on and over the map, `hint()` for the top strip, and `cursor: true`. [The idle
state](open:skirmish/battle/you.js?find=addState('idle',) is short because it only decides *which state
comes next*. Three things here are worth copying.

**`anim` is a state with an argument.** Every action ends with `go('anim', 'action')` or
`go('anim', 'idle')`: "play what just happened, then go there". One state serves every animation, and the
state that started it does not need to know how long the animation takes.

**States share one object, `turn`.** The unit being moved, its range, where it stood before (for undo),
the open menu: all in `turn`, and only states write to it. When something looks wrong on screen, `turn` is
the first thing to look at.

**The battle scene owns no rules and no states.** [scenes/battle.js](open:skirmish/scenes/battle.js?find=updateTurn();)
reads the pad, runs the current state, moves the camera and draws, every frame. That is all.

> **When the screen seems stuck.** The usual tactics-game bug is a state that nothing leaves: no cursor,
> nothing moving, no button helps. Two lines are already in the game for that moment. The battle scene calls
> `watch('turn state', turn.state)` every frame, so the Output panel always names the state you are in. And
> `TRACE = true` in `battle/turn.js` logs every change of state, so you can read the last few before it
> stuck. Then read that state's `update()` and ask which exit could not happen. The random-input tests
> (20,000 frames of mashed buttons and clicks, seven times over) never found a stuck state, because of the
> machine's shape: every state has a way back on B, ends by itself (`anim`, `foe`, `dawn`), or waits for A.

More: [the state machine](design-brains.md#one-thing-at-a-time-the-state-machine), [scenes](design-loop.md#scenes-one-game-several-screens).

## One cursor, three devices

The cursor is a square `cur.x, cur.y`. Two different things move it: the D-pad steps it, and the mouse puts
it under the pointer. [input.js](open:skirmish/input.js?find=export%20const%20pad) folds every device into
one `pad` object, so that no other file reads a button directly:

```js
  pad.ok = btnp('a') || pad.click;
  pad.back = btnp('b') || mbtnp('right');
  pad.menu = btnp('start');
  pad.info = btnp('select');
  pad.next = (btnp('r') ? 1 : 0) - (btnp('l') ? 1 : 0) + sgn0(mwheel());
  pad.hold = btn('a') || mbtn('left');
```

This is **input as intent** ([more here](design-loop.md#input-as-intent)): the game asks "did the player say
yes?", not "was A pressed?". `pad.mouse` remembers which device was used last (the pointer moving sets
it, any button clears it). It decides how the cursor moves and which words the hints show: `okWord()` gives
`CLICK` or `{A}`, and `print()` turns `{A}` into the right key or gamepad picture by itself.

**Key repeat.** Stepping every frame would cross the map in a third of a second. [The
repeat](open:skirmish/input.js?find=KEY%20REPEAT) steps on frame 1, waits until frame 15 (`FIRST = 14`),
then steps every 4 frames (`AGAIN = 4`): 15 squares a second. Lower `FIRST` and the cursor runs away from
careful players; raise `AGAIN` and long walks feel sticky.

**The mouse** uses [hoverCell()](open:skirmish/battle/view.js?find=export%20function%20hoverCell): add the
camera, divide by 16, and -1 over the text strips. Pointing near an edge scrolls the view ([edge
scrolling](open:skirmish/battle/view.js?find=EDGE%20SCROLLING)). The keyboard camera instead keeps the
cursor a square from every edge, gliding a quarter of the way each frame
([Lerp](design-numbers.md#lerp-part-of-the-way-from-here-to-there), [Locked, or
smooth](design-camera.md#locked-or-smooth)).

## One list for every menu

The title menu, the difficulty choice, the action list beside a unit, the satchel, the camp menu and the
"Try again" choice are all one widget, [ui/list.js](open:skirmish/ui/list.js?find=export%20function%20updateList).
A list is data, `makeList(rows, { x, y })`, where each row is `{ id, label }` plus, if wanted, `off`
(greyed out), `note` (small text on the right) and `hint` (a line below while highlighted). Every frame the
owner calls `const got = updateList(menu)` and gets back `null`, `'back'`, or the chosen row's `id`.

That is the whole trick of a reusable widget: it moves a highlight and reports a choice, and knows nothing
about what the rows *mean*. The action menu builds its rows from what is possible right now
(`Seize` only on the gate, `Attack` only with someone in reach), and the list does not care.

The details that make it pleasant live in one place, so every menu gets them: greyed rows are skipped,
the mouse highlights the row it is over, a click *beside* the list does nothing, and the box is clamped
to stay on the screen.

## How far can it walk: the flood

Choose a unit and every square it can reach this turn lights up blue. It has `mov` points (5 for most);
forest costs a foot soldier 2, road three quarters, water cannot be entered. "What can I reach for at
most 5 points?" is answered by
[flood()](open:skirmish/battle/range.js?find=export%20function%20flood), which is **Dijkstra's algorithm**. Start with the unit's square at cost 0 on the *frontier* (squares
reached but not finished). Again and again, take the **cheapest** square off the frontier and offer each
neighbour "my cost + the price of stepping onto you"; a neighbour keeps the offer if it is cheaper than what
it had and not over the limit:

```js
    for (const d of DIRS) {
      const x = cx + d[0], y = cy + d[1];
      if (!inside(x, y)) continue;
      const i = y * B.w + x, price = costOf(kind, i);
      if (!price || (blocked && blocked(i))) continue;
      const total = cost[cur] + price;
      if (total > limit || total >= cost[i]) continue;
      if (cost[i] === Infinity) open.push(i);
      cost[i] = total;
      prev[i] = cur;
    }
```

Why cheapest first? Every price is positive, so nothing found later can beat the cheapest square on the
frontier: once taken off, its cost is final. With every step the same price this is a plain
**breadth-first flood fill**; the costs make it Dijkstra.

Worked example, 5 points: grass, grass, forest costs 1, 2, 4; one more forest would make 6, over the
limit. Along a road the same soldier reaches six squares (0.75 × 6 = 4.5).

The frontier is a plain list searched for its smallest entry. A **priority queue** (a heap) is faster on big
maps, but these have at most 260 squares. `prev` records where each square was reached from; following it
back gives the walk ([pathFrom](open:skirmish/battle/range.js?find=export%20function%20pathFrom)).

**Who blocks.** [reachOf()](open:skirmish/battle/range.js?find=export%20function%20reachOf) lets a unit
walk *through* friends but not enemies, and `canStop()` forbids stopping on anyone. In the fog, an enemy
you cannot see does not block: otherwise the shape of the blue area would give it away. The **red ring**
around it is `threatOf()`: everything in weapon range of every square it can stop on.

```demo title="Flood fill with terrain costs"
// Arrows move the soldier. Lit squares: where it can walk this turn,
// with what it costs to get there. Forest costs 2, road three quarters.
const MOVE = 5;                                       // movement points per turn
const COST = { ".": 1, "f": 2, "=": 0.75, "~": 0 };   // 0 means "cannot"
const MAP = [
  "..f.....~~.....",
  "..f..====~.ff..",
  ".ff..=..~~.ff..",
  ".....=..b......",
  "~~...=..~~..f..",
  "~~...=========.",
  "..f.....~~..f..",
  "........~~.....",
];
const W2 = 15, H2 = 8, CELL = 16, TOP = 20;
const COLOUR = { ".": 7, "f": 8, "=": 14, "~": 10, "b": 13 };
COST.b = 0.75;
let ux = 3, uy = 3, cost = [];

// Dijkstra: always finish the cheapest square on the frontier next
function flood() {
  cost = new Array(W2 * H2).fill(Infinity);
  const open = [uy * W2 + ux];
  cost[open[0]] = 0;
  while (open.length) {
    let b = 0;
    for (let k = 1; k < open.length; k++) if (cost[open[k]] < cost[open[b]]) b = k;
    const cur = open.splice(b, 1)[0], cx = cur % W2, cy = flr(cur / W2);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= W2 || y >= H2) continue;
      const i = y * W2 + x, price = COST[MAP[y][x]];
      if (!price || cost[cur] + price > MOVE || cost[cur] + price >= cost[i]) continue;
      if (cost[i] === Infinity) open.push(i);
      cost[i] = cost[cur] + price;
    }
  }
}

function update() {
  const nx = clamp(ux + (btnp("right") ? 1 : 0) - (btnp("left") ? 1 : 0), 0, W2 - 1);
  const ny = clamp(uy + (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0), 0, H2 - 1);
  if (COST[MAP[ny][nx]]) { ux = nx; uy = ny; }
  flood();
}

function draw() {
  cls(1);
  print("MOVE " + MOVE + "   ARROWS: WALK THE SOLDIER", 4, 6, 2);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
    const px = x * CELL, py = TOP + y * CELL, c = cost[y * W2 + x];
    rectfill(px, py, CELL - 1, CELL - 1, COLOUR[MAP[y][x]]);
    if (c === Infinity) continue;
    rect(px, py, CELL - 1, CELL - 1, 9);
    print(String(round(c * 10) / 10), px + 2, py + 5, 1);      // rounded to fit
  }
  circfill(ux * CELL + 7, TOP + uy * CELL + 7, 5, 4);
  print("NUMBERS: THE CHEAPEST COST TO GET THERE", 4, 152, 3);
}
```

Change `MOVE` to 3 and walk the soldier onto the road: the lit area stretches along it like ink in a
crease.

## A*: one route to one square

A line shows the walk to the square under the cursor: a route to **one** square. The flood found every
route, but [the line comes from A*](open:skirmish/battle/you.js?find=function%20planRoute), the tool that
scales, because it only looks where it needs to.

A* ("A star") is Dijkstra with a compass. It ranks each frontier square by `f = g + h`, where `g` is what
it really cost to get there and `h` is a GUESS at what is still to go (the "heuristic"), and finishes the
square with the smallest `f` first. Squares that lead away from the goal get a big `h`, so
they wait at the back and most are never looked at. Across every unit on every map, A* finishes only about
**14%** of the squares the full flood does.

**The trap.** The obvious guess is the number of steps left (the "Manhattan distance"). Here it is wrong:
a road step costs 0.75, so "4 steps left" can really cost 3. A guess that is **too high** misleads A*: it
can finish the goal by a route that only *looks* cheapest. The guess must never be more than the truth, so
it is the steps times the cheapest step there is:

```js
export const CHEAPEST = 0.75;      // a road step: the least any step can cost
...
  const guess = (i) => (abs(i % B.w - tx) + abs(flr(i / B.w) - ty)) * CHEAPEST;
```

> **How to know it is right.** A wrong route still looks like a route, so this is not a bug you find by
> eye. The test is cheap: for every square every unit can reach, the A* route's cost must equal the flood's
> cost. Over all six maps that is 3,437 routes, and every one matches. When two algorithms answer the same
> question, test them against each other.

Add cheaper ground and [CHEAPEST](open:skirmish/battle/path.js?find=CHEAPEST%20=%200.75) must go down. At 0,
A* becomes Dijkstra again: correct, but it looks everywhere.

The route may only use squares the flood says are in reach, so the line never promises a walk the unit
cannot afford. The demo runs all three searches on one map.

```demo title="Breadth first, Dijkstra and A*"
// The same route found three ways. A: next search. Arrows: move the goal.
// Grey dots: every square the search FINISHED before it found the goal.
const CHEAPEST = 0.5;          // A*'s guess: steps x the cheapest step there is
const MAP = [
  "...............",
  "..ff.....###...",
  "..ff.......#...",
  "......=====#...",
  "..###.=....#...",
  "....#.=........",
  "....#.======...",
  "...............",
];
const W2 = 15, H2 = 8, CELL = 16, TOP = 18;
const price = (i) => { const ch = MAP[flr(i / W2)][i % W2]; return ch === "#" ? 0 : ch === "f" ? 2 : ch === "=" ? 0.5 : 1; };
let mode = 2, gx = 13, gy = 6, found = null;
const start = 1 * W2 + 0;

function search() {
  const goal = gy * W2 + gx, g = new Array(W2 * H2).fill(Infinity), prev = [], done = [];
  const guess = (i) => mode < 2 ? 0 : (abs(i % W2 - gx) + abs(flr(i / W2) - gy)) * CHEAPEST;
  const open = [start];
  g[start] = 0;
  while (open.length) {
    let b = 0;                 // breadth first takes the OLDEST; the others the lowest score
    if (mode > 0) for (let k = 1; k < open.length; k++) if (g[open[k]] + guess(open[k]) < g[open[b]] + guess(open[b])) b = k;
    const cur = open.splice(b, 1)[0];
    if (done[cur]) continue;
    done[cur] = true;
    if (cur === goal) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur % W2 + dx, y = flr(cur / W2) + dy, i = y * W2 + x;
      if (x < 0 || y < 0 || x >= W2 || y >= H2 || !price(i) || done[i]) continue;
      const step = mode === 0 ? 1 : price(i);          // breadth first ignores the ground
      if (g[cur] + step >= g[i]) continue;
      g[i] = g[cur] + step; prev[i] = cur; open.push(i);
    }
  }
  const path = [];
  let cost = 0;
  for (let c = goal; c !== undefined; c = prev[c]) { path.push(c); if (c !== start) cost += price(c); }
  found = { done, path, cost, looked: done.filter(Boolean).length };
}

function update() {
  if (btnp("a")) mode = (mode + 1) % 3;
  gx = clamp(gx + (btnp("right") ? 1 : 0) - (btnp("left") ? 1 : 0), 1, W2 - 1);
  gy = clamp(gy + (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0), 0, H2 - 1);
  while (gx > 1 && !price(gy * W2 + gx)) gx--;
  search();
}

function draw() {
  cls(1);
  print(["BREADTH FIRST", "DIJKSTRA", "A STAR"][mode] + "  LOOKED AT " + found.looked + "  COST " + found.cost, 4, 5, 6);
  for (let i = 0; i < W2 * H2; i++) {
    const px = (i % W2) * CELL, py = TOP + flr(i / W2) * CELL, p = price(i);
    rectfill(px, py, CELL - 1, CELL - 1, p === 0 ? 15 : p === 2 ? 8 : p < 1 ? 14 : 7);
    if (found.done[i]) circfill(px + 7, py + 7, 2, 3);
  }
  for (const c of found.path) rectfill((c % W2) * CELL + 5, TOP + flr(c / W2) * CELL + 5, 5, 5, 2);
  rect(0, TOP + CELL, CELL - 1, CELL - 1, 9);
  rect(gx * CELL, TOP + gy * CELL, CELL - 1, CELL - 1, 4);
  print("A: NEXT SEARCH   ARROWS: MOVE THE GOAL (RED)", 4, 152, 3);
}
```

Watch the three numbers. Breadth first looks at nearly everything and ignores the road, so its route can
cost more. Dijkstra finds the cheapest route but still looks almost everywhere. A* finds the same cost as
Dijkstra and looks at far fewer squares. Now set `CHEAPEST` to 2 (a guess that is too high) and look for a
goal where A*'s cost is worse than Dijkstra's: that is the trap.

[Finding a path](design-paths.md#finding-a-path) explains the same family of searches for real-time
games, and [One flood, many chasers](design-paths.md#one-flood-many-chasers) shows the trick the computer
player uses below.

## Attack ranges and line of sight

A class has a `range` of two numbers, `[least, most]` steps: swords `[1, 1]`, bows `[2, 2]` (an archer
cannot hit the square next to it), lamp-fire `[1, 2]`. Steps are **Manhattan distance**,
`abs(dx) + abs(dy)`, because units cannot move diagonally. The squares in range form a diamond, which
`ring()` lists.

Range is not enough on the Tollbridge, where walls stand between the archers. For anything further than
the next square, [canStrikeFrom()](open:skirmish/battle/range.js?find=export%20function%20canStrikeFrom)
also asks [clearLine()](open:skirmish/battle/board.js?find=LINE%20OF%20SIGHT): walk the straight line
between the two squares, one square at a time, and stop at the first wall. The walk is
**Bresenham's line algorithm**, which steps along whichever axis is longer and keeps a running error to decide when to step on
the other.

Two rules hide in `clearLine()`:

- **The ends do not count.** A unit standing *in* a gate can shoot out of it.
- **The line always runs from the lower-numbered square.** A line from A to B does not always pass the
  same squares as one from B to A. Without this rule an archer could shoot a unit that, from the very same
  two squares, could not shoot back. Starting from the same end makes sight **symmetric**.

The fog uses the same `clearLine()`: your units light up the squares they can see, and walls block that
too. [Line of sight](design-paths.md#line-of-sight) has more.

## The combat formula and the forecast

All of combat is in [battle/combat.js](open:skirmish/battle/combat.js?find=export%20function%20blow).
One blow from `a` onto `d`:

```js
  const power = a.str + ca.might * (strong ? 2 : 1) + e;
  const armour = (ca.weapon === 'magic' ? d.res : d.def) + land.def;
  return {
    dmg: max(1, power - armour),
    hit: clamp(80 + a.skl * 2 + e * 15 - d.spd * 2 - land.avo + (a.side === 'foe' ? B.foeHit : 0), 5, 100),
    crit: clamp((a.skl - d.spd) * 2, 0, 30),
```

`e` is the **weapon triangle**: +1 if the attacker's weapon beats the defender's (blade beats axe beats
pike beats blade), -1 if it loses. `strong` doubles might against one kind of unit (pikes against horses,
bows against flyers). `land` is the *defender's* ground, so forests help whoever is in them.

Here is the first fight of the game, Wren (a Warden, sword) against a Woodcutter (axe) on grass:

| | Wren hits the Woodcutter | The Woodcutter hits back |
|---|---|---|
| power | 5 STR + 4 might + 1 (blade beats axe) = 10 | 6 + 5 - 1 = 10 |
| armour | 3 DEF + 0 grass = 3 | 4 DEF + 0 = 4 |
| damage | 10 - 3 = **7** | 10 - 4 = **6** |
| hit | 80 + 14 + 15 - 10 - 0 = **99%** | 80 + 8 - 15 - 16 = **57%** |
| crit | (7 - 5) x 2 = **4%** | (4 - 8) x 2, below 0 = **0%** |
| blows | SPD 8 vs 5: 3 faster, under 4, so **once** | once |

The forecast panel shows exactly those numbers. Why these shapes?

- **Damage is a subtraction**, so armour matters a lot (a Knight's 9 DEF shrugs off swords), and the
  `max(1, ...)` floor means no fight is hopeless.
- **Hit starts at 80 and moves 2 per point**, so plans mostly work and misses are memorable. The ±15 of
  the triangle is the biggest single number on purpose: it is the choice the player controls most.
- **Crit is small and needs skill over speed**, so it is a nice surprise, not a plan.
- **Strike twice at 4 SPD faster** (`FAST = 4`). Lower it to 3 and fast units dominate; raise it to 6 and
  speed barely matters.

### One function for the panel, the fight and the computer

[forecast()](open:skirmish/battle/combat.js?find=export%20function%20forecast) works out both sides'
blows **without throwing dice**. The [forecast panel](open:skirmish/battle/hud.js?find=export%20function%20drawForecast)
draws it, the computer scores with it, and `fight()` uses the same numbers with real dice, so the panel
can never promise what the fight does not deliver. Never write a preview as a second copy of the rule.
`fight()` throws blows in a fixed order (attacker, counter, then whoever is fast enough again), and:

```js
    // Both dice are thrown every time, landed or not, so one blow always
    // uses exactly two numbers. That keeps replays easy to reason about.
    const landed = d100() < b.hit, crit = d100() < b.crit;
```

If the crit die were only thrown on a hit, one miss would shift every later number by one, and a change
to the hit formula would change crits three fights later.

> **Debugging story (found while writing this page).** In a screenshot of the forecast, the triangle's
> arrow sat beside the unit's *name*: fine for "Wren", but "Woodcutter" ran under it and lost its last
> letter. Such bugs only show with real data. The arrow now sits beside the damage, the number it changes.

```demo title="The combat formula"
// The combat formula and its forecast. Up/down picks a number, left/right
// changes it. A fights for real with seeded dice; B rewinds the dice.
const FAST = 4;                         // this much faster: strike twice
const S = { str: 5, might: 4, skl: 7, spd: 8, def: 3, spd2: 5, edge: 1, avo: 0 };
const KEYS = Object.keys(S);
const NAMES = ["STR", "WEAPON MIGHT", "SKL", "SPD", "THEIR DEF", "THEIR SPD", "TRIANGLE (-1/0/1)", "GROUND AVOID"];
let row = 0, seed = 1, start = 1, lastLog = [];

// mulberry32, as in the game's rng.js: the whole future is the one number "seed"
function roll() {
  seed = (seed + 0x6D2B79F5) >>> 0;
  let x = seed;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
}

const forecast = () => ({
  dmg: max(1, S.str + S.might + S.edge - S.def),
  hit: clamp(80 + 2 * S.skl + 15 * S.edge - 2 * S.spd2 - S.avo, 5, 100),
  crit: clamp(2 * (S.skl - S.spd2), 0, 30),
  n: S.spd - S.spd2 >= FAST ? 2 : 1,
});

function update() {
  row = (row + (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0) + KEYS.length) % KEYS.length;
  const k = KEYS[row];
  S[k] += (btnp("right") ? 1 : 0) - (btnp("left") ? 1 : 0);
  if (k === "edge") S.edge = clamp(S.edge, -1, 1);
  if (btnp("b")) seed = start;            // the same dice again
  if (btnp("a")) {
    start = seed;
    const f = forecast();
    lastLog = [];
    for (let i = 0; i < f.n; i++) {
      const landed = flr(roll() * 100) < f.hit, crit = flr(roll() * 100) < f.crit;   // always two dice
      lastLog.push(!landed ? "MISS" : crit ? f.dmg * 2 + "!" : String(f.dmg));
    }
  }
}

function draw() {
  cls(1);
  KEYS.forEach((k, i) => {
    print(NAMES[i], 8, 8 + i * 9, i === row ? 6 : 3);
    print(String(S[k]), 90, 8 + i * 9, i === row ? 6 : 2);
  });
  const f = forecast();
  panel(124, 6, 110, 64, 1, 4);
  print("DAMAGE  " + f.dmg + (f.n === 2 ? " X2" : "") + "\n\nHIT     " + f.hit + "%\n\nCRIT    " + f.crit + "%", 132, 14, 2);
  print("AVERAGE " + round(f.hit / 100 * f.dmg * (1 + f.crit / 100) * f.n * 10) / 10, 132, 54, 6);
  print("A: FIGHT   B: SAME DICE AGAIN", 8, 92, 2);
  print("BLOWS: " + (lastLog.join("  ") || "-"), 8, 106, 7);
  print("DICE SEED " + seed, 8, 120, 3);
  print("DAMAGE = STR + MIGHT + TRIANGLE - DEF", 8, 138, 15);
  print("HIT = 80 + 2 SKL + 15 TRIANGLE - 2 SPD - AVOID", 8, 148, 15);
}
```

The "AVERAGE" line is `expect()` from combat.js: chance × damage × (1 + crit chance) × blows. The computer
uses that number to compare attacks. Press A a few times, then B, then A: the same blows again.

## Seeded dice

[rng.js](open:skirmish/rng.js?find=export%20function%20roll) is the whole random number generator, a
little sum called **mulberry32** (the demo above has a copy of it). You need not follow the stirring. What
matters is that the *entire* state of the dice is one number, `dice.s`: start from the same `dice.s` and
you get the same rolls for ever. Saving that number saves the future. Hits, crits and level-ups all use
these dice; nothing in the rules calls `rnd()` (the title screen and the particles do, as they do not matter).

A battle's seed is [stirred together](open:skirmish/scenes/battle.js?find=mix(camp.seed) by `mix()` from
the campaign's seed, the chapter, and how many battles you have lost. The last one is a design decision:
with the same dice, a lost battle tried again with the same moves would lose the same way. Rewind is
different on purpose: it keeps the dice ("The same moves will roll the same dice").

Seeded dice give the game **rewind** and **saving mid-battle** (put back `B` and `dice.s`), and
**tests**: a test script plays six phases on every map, restores a snapshot, plays them again and checks
the two logs of events are identical. If the rules ever called `rnd()` it would fail at once. There is no
"watch a replay" screen, but the pieces are here: record the seed and the actions, and play them back
through `act.js`. See [Seeds](design-numbers.md#seeds-random-but-the-same-every-time).

## Classes and everything else as data

A unit's class is one row of [data/classes.json](open:skirmish/data/classes.json?find=%22id%22:%22kite%22):

```json
{"id":"kite","name":"Heron Rider","weapon":"pike","range":[1,1],"kind":"fly","move":7,"might":4,"tile":9,"strong":["horse"],
 "base":{"hp":22,"str":5,"skl":6,"spd":8,"def":3,"res":4},"grow":{"hp":65,"str":50,"skl":50,"spd":55,"def":25,"res":35}}
```

Everything about the Heron Rider is here: its weapon (for the triangle), its range, how it moves (`kind`
picks a column in the terrain table: flyers pay 1 for water and cannot cross walls), its picture (`tile`),
its numbers at level 1 (`base`) and the chance in a hundred that each grows on a level-up (`grow`). No
code mentions herons. The archer's `"strong":["fly"]` is the only reason bows are good against them.

This is **data-driven design**: the code knows *how* rules work; the data says *what* there is. The same
goes for terrain, items, temperaments, difficulty, the roster, the story and the maps. See [Facts belong
in tables](design-worlds.md#facts-belong-in-tables).

**Enemies are made from averages.** [statsAt()](open:skirmish/battle/units.js?find=export%20function%20statsAt)
gives a class's numbers at a level using the *average* growth (a 50% growth is half a point per level,
rounded). So a level 4 Woodcutter is the same in every battle and on every try. Only your militia roll
real dice when they level up, which makes each campaign's Wren a little different.

## The computer: a utility AI

Open [battle/ai.js](open:skirmish/battle/ai.js?find=This%20is%20a%20UTILITY%20AI). Each Tollman must
choose where to walk and what to do there. **Rules** ("if an enemy is in reach, attack the weakest") are
quick to write, but every new idea is a new rule and rules fight each other. **Searching ahead** (every move,
then every reply) is far too much on a grid. Reedmarch **scores** every option and takes the best. For one unit, `think()` lists every square it can stop on and, on each, every thing it could do: wait,
attack each enemy in reach, mend a friend. Each gets a score that is a sum of small, separate opinions:

```
score = step   x (how much nearer this square is to my goal)
      + cover  x (the ground's defence + avoid / 10)
      - threat x (how many enemies could strike this square next turn)
      + dmg    x (damage I expect to deal)
      + kill   x (the chance this kills)
      - taken  x (damage I expect to take back)
      + heal   x (hit points mended)
```

The attack part is [attackScore()](open:skirmish/battle/ai.js?find=function%20attackScore):

```js
  const f = forecast(u, tgt, x, y);
  const dealt = expect(f.me, tgt.hp), kill = killChance(f.me, tgt.hp);
  // a counter-attack only comes if the target lives through the first blow
  const taken = expect(f.them, u.hp) * (1 - kill);
  const vip = tgt.lord || tgt.guest || tgt.boss ? 1.5 : 1;     // leaders are worth more
  return (w.dmg * dealt + w.kill * kill) * vip - w.taken * taken;
```

It uses the same `forecast()` as the panel. The computer never cheats on the formula.

### Temperaments

The multipliers `w` are the unit's **temperament**, one row of [data/ai.json](open:skirmish/data/ai.json?find=%22id%22:%22sniper%22):

```json
{"id":"hunter","goal":"foe","step":1.2,"dmg":1,"kill":12,"taken":0.3,"threat":0,"cover":0.5,"heal":1},
{"id":"sniper","goal":"foe","step":0.8,"dmg":1,"kill":10,"taken":1.2,"threat":1.5,"cover":1,"heal":1},
```

A hunter barely cares what it takes back and ignores danger. A sniper minds both, so archers keep their
distance in the trees. A `statue` pulls toward its own post with a weight of 50 and never leaves; a
`raider` heads for the flag; a `stalker` goes for Wren. **They all run the same code**: new behaviour is a
new row. Auto turn gives your units temperaments too: Wren is a cautious `leader`, Odo a `runner`.

### Two floods shared by the whole side

**The danger map** (how many enemies could strike each square next turn) is `threatOf()` for every enemy,
the same for the whole side, so [planPhase()](open:skirmish/battle/ai.js?find=export%20function%20planPhase)
makes it once. **The goal field** (how far each square is from my goal, walking) is
**one flood starting at the goal**, so "is this square nearer?" is a lookup; units with the same goal and the same way of
moving share it. Both are remade only when the *other* side changes: [aiStep()](open:skirmish/battle/aiturn.js?find=The%20stamp)
compares a cheap fingerprint of it (every position and HP as text) with last time.

> **Debugging story (found while writing this page).** A healer's goal is "near hurt friends", and its
> field was kept through the phase like the others. But the fingerprint only watches the *other* side, and
> healers move last, after their friends have walked: a healer could head for where friends *used* to be.
> Nothing crashed and the scores looked plausible, the usual shape of an AI bug. It showed up by asking
> what *else* the fields depend on. Now `goalField()` makes a field from your own side's squares fresh.

### Small numbers that matter

`base -= reach.cost[i] * 0.01` is a **tie-breaker**: without it a unit with nothing to do would take the first square of equal
score, the top-left one, and wander off. `base += 1000` for a `prize()` square makes the gate, the jetty or the mill worth more than
anything else to whoever needs it. Healers go last ([nextUnit](open:skirmish/battle/aiturn.js?find=function%20nextUnit)),
so they know who got hurt.

### The debug overlay

Press SELECT (or "AI scores" in the camp menu) and point at a Tollman. Every square it could stop on
shows the best score it found there, red (worst) to green (best), and its choice is boxed. In the Tollmen's
phase it shows each unit's thinking as it moves. [probe()](open:skirmish/battle/debug.js?find=export%20function%20probe)
can do this because `think()` changes nothing. The 1000-point prize squares show as `!!` and are left out
of the colour range, or one huge number would paint every other square the same colour.

This overlay is the tool for tuning `ai.json`. Use **Pause** and **Step** in the foe phase to watch one
unit think at a time. With [live editing](code-editor.md#live-editing) a changed weight goes in while the
game runs; point at the Tollman again to see the new numbers.

```demo title="Scoring every square"
// A computer unit (red) scores every square it could stop on, then takes
// the best (boxed). Up/down picks a weight, left/right changes it.
const WEIGHT = { step: 1.2, cover: 0.5, threat: 1.5 };   // a "temperament": one row of numbers
const KEYS = Object.keys(WEIGHT);
const MAP = [
  "...............",
  "...f.......f...",
  "...f...........",
  "........ff.....",
  "...............",
  ".....f.........",
  "...............",
];
const CELL = 16, TOP = 30, ME = { x: 11, y: 3 }, YOU = { x: 2, y: 4 }, MOVE = 4, BOW = 3;
let row = 0;
const cover = (x, y) => MAP[y][x] === "f" ? 1.2 : 0;          // a forest's defence + avoid/10
const far = (ax, ay, bx, by) => abs(ax - bx) + abs(ay - by);

function score(x, y) {
  const nearer = far(ME.x, ME.y, YOU.x, YOU.y) - far(x, y, YOU.x, YOU.y);
  const danger = far(x, y, YOU.x, YOU.y) <= BOW ? 1 : 0;       // can your archer reach it?
  return WEIGHT.step * nearer + WEIGHT.cover * cover(x, y) - WEIGHT.threat * danger;
}

function update() {
  row = (row + (btnp("down") ? 1 : 0) - (btnp("up") ? 1 : 0) + KEYS.length) % KEYS.length;
  const k = KEYS[row];
  WEIGHT[k] = max(0, round((WEIGHT[k] + ((btnp("right") ? 0.5 : 0) - (btnp("left") ? 0.5 : 0))) * 10) / 10);
}

function draw() {
  cls(1);
  KEYS.forEach((k, i) => print(k.toUpperCase() + " " + WEIGHT[k], 4 + i * 70, 4, i === row ? 6 : 3));
  print("BLUE: YOUR ARCHER. ORANGE: IT CAN SHOOT THERE. X10", 4, 16, 15);
  let best = null;
  for (let y = 0; y < MAP.length; y++) for (let x = 0; x < 15; x++) {
    const px = x * CELL, py = TOP + y * CELL;
    rectfill(px, py, CELL - 1, CELL - 1, MAP[y][x] === "f" ? 8 : far(x, y, YOU.x, YOU.y) <= BOW ? 5 : 7);
    if (far(x, y, ME.x, ME.y) > MOVE) continue;
    const s = score(x, y);
    if (!best || s > best.s) best = { x, y, s };
    print(String(round(s * 10)), px + 2, py + 5, 1);       // in tenths, to fit
  }
  circfill(YOU.x * CELL + 7, TOP + YOU.y * CELL + 7, 5, 10);
  circfill(ME.x * CELL + 7, TOP + ME.y * CELL + 7, 5, 4);
  rect(best.x * CELL, TOP + best.y * CELL, CELL - 1, CELL - 1, 2);
  print("SCORE = STEP x NEARER + COVER x GROUND - THREAT x DANGER", 4, 146, 3);
}
```

With THREAT at 1.5 the unit stops just outside the orange area. Turn THREAT down to 0 and it marches in:
that is the difference between a sniper and a hunter. Turn COVER up to 3 and it detours into the trees.

### How fast is it?

`aiStep()` thinks for one unit, and the foe state calls it only when the animation queue is empty, so the
thinking is spread over many frames. Over 48 computer-against-computer battles in node (every map, eight
seeds), a *whole* phase at once took 0.15 to 0.55 ms on average and 2.2 ms at worst. Every battle ended
with a winner; none hung.

## Undo before you commit

After a walk, B puts the unit back: the walk was a plain change of `x` and `y`, and `move`'s `enter()`
remembered where it stood. [The rule](open:skirmish/battle/you.js?find=UNDO%20RULE) is the interesting part:

```js
    const res = doMove(u, shade.route);
    // UNDO RULE: a move can be taken back unless it showed you something
    // new. Otherwise you could scout the fog for free, one step at a time.
    turn.canUndo = !res.ambush && res.fresh === 0;
```

`look()` in fog.js counts squares that were dark and are now visible. A walk that reveals anything cannot
be taken back (the menu says so in red); otherwise a player could step, peek, undo, and the fog would mean
nothing. A good undo gives back mistakes, not information.

After an action there is no undo. The bigger net is **Rewind turn**: the snapshot taken at `dawn`,
restored with its dice. The count of rewinds (9, 3 or none by difficulty) is carried across the restore by
hand, or rewinding would also give back the rewind you just spent.

## Rules now, pictures later

This is the decision that holds the game together. Every action in [battle/act.js](open:skirmish/battle/act.js?find=export%20function%20doMove)
changes the board **at once** and returns a list of **events** (`doAttack()` starts with
`const events = [{ k: 'face', ... }].concat(fight(u, target))`). When `doAttack()` returns, HP has dropped, experience is given, the dead are dead and the battle may be
won, before a frame of animation. The events are notes: `{ k: 'hit', from, to, dmg, crit, hp }`,
`{ k: 'walk', id, cells }`, `{ k: 'die', id }` and so on. [battle/anim.js](open:skirmish/battle/anim.js?find=export%20function%20updateAnim)
plays them as a **queue**: the front event gets one tick a frame (`start()` once, then `tick()` until it
says "done"). A hit lunges for 6 frames, then flashes the target, floats the number, throws sparks, shakes
the screen and plays a sound; it is done at frame 24.

So the screen keeps a **view** of each unit ([view.js](open:skirmish/battle/view.js?find=A%20VIEW%20is)):
where it is *drawn* and how much health its bar *shows*. The view lags on purpose; when the queue runs dry,
`syncViews()` snaps it to the truth, so a view can be late but never stays wrong. This buys a lot: the
computer and the tests never wait; holding A (or "Fast") runs three ticks a frame and the rules do not
notice; rewind is safe at any moment. The cost is that some code must ask what the *screen* shows: `shown(u)`
uses the view's position, so a Tollman walking out of the fog appears as it steps into sight.

```demo title="Rules now, pictures later"
// The rules change the numbers AT ONCE and hand back a list of events.
// A queue plays them one by one. A: attack. Hold B: three times as fast.
const TICKS = { lunge: 12, hit: 18, miss: 14 };   // frames each kind of event takes
const foe = { hp: 30, max: 30, shown: 30 };        // hp: the truth.  shown: what the bar says
const queue = [];
let now = null, dice = 7;

function d100() { dice = (dice * 75 + 74) % 65537; return dice % 100; }

// THE RULES: no waiting, no drawing. Two blows, worked out in one go.
function attack() {
  const events = [];
  for (let i = 0; i < 2 && foe.hp > 0; i++) {
    events.push({ k: "lunge" });
    if (d100() < 70) { foe.hp = max(0, foe.hp - 6); events.push({ k: "hit", hp: foe.hp }); }
    else events.push({ k: "miss" });
  }
  return events;
}

function update() {
  if (btnp("a") && foe.hp > 0) for (const e of attack()) queue.push(e);
  if (foe.hp <= 0 && !now && !queue.length && btnp("a")) foe.hp = foe.shown = foe.max;
  for (let n = 0; n < (btn("b") ? 3 : 1); n++) {
    if (!now) { now = queue.shift(); if (!now) break; now.t = 0; }
    now.t++;
    if (now.k === "hit") foe.shown = lerp(foe.shown, now.hp, 0.25);
    if (now.t >= TICKS[now.k]) { if (now.k === "hit") foe.shown = now.hp; now = null; }
  }
}

function draw() {
  cls(1);
  const lunge = now && now.k === "lunge" ? sin(now.t / TICKS.lunge * 3.14) * 20 : 0;
  circfill(60 + lunge, 70, 10, 10);
  const shake = now && now.k === "hit" && now.t < 6 ? rnd(4) - 2 : 0;
  circfill(170 + shake, 70, 10, foe.hp > 0 || queue.length || now ? 4 : 15);
  if (now && now.k === "miss") print("MISS", 160, 50, 9);
  rectfill(150, 90, 40, 4, 15);
  rectfill(150, 90, 40 * foe.shown / foe.max, 4, 7);
  print("TRUE HP " + foe.hp + "   BAR SHOWS " + round(foe.shown), 120, 100, 2);
  print("QUEUE: " + (now ? "[" + now.k + "] " : "") + queue.map((e) => e.k).join(" "), 4, 120, 6);
  print(foe.hp > 0 ? "A: ATTACK   HOLD B: HURRY" : "A: A NEW FOE (WHEN THE QUEUE IS EMPTY)", 4, 6, 3);
}
```

Press A three times quickly. The true HP drops at once, three attacks deep, while the bar is still on the
first blow. That gap is the whole idea. [Nothing just appears](design-feel.md#nothing-just-appears) and
[Screen shake](design-feel.md#screen-shake) are about the effects themselves.

## Experience and level-ups

When one of your units fights, [reward()](open:skirmish/battle/act.js?find=function%20reward) gives it
experience:

```js
  const diff = other.lvl - u.lvl;
  const amount = other.dead ? 40 + diff * 5 + (other.boss ? 30 : 0) : landed ? 12 + diff * 3 : 1;
```

Beating someone your own level is worth 40, two levels above 50, two below 30. A landed blow is 12,
nothing landed 1, mending 14, all multiplied by the difficulty (×1.3 on Gentle). The `diff` terms are a
gentle **catch-up**: weak units learn faster from strong foes, so a benched unit is never hopeless.

100 experience is a level. [levelUp()](open:skirmish/battle/units.js?find=export%20function%20levelUp)
gives each of the six numbers +1 if `roll() * 100` is under its growth. The dice are seeded, so a rewound
turn gives the same level-up. The `xp` event fills the bar two points a frame, then a card shows what went
up. What a unit learned is kept even if it fell, as long as the battle was won (`leave()` in them.js).

## Saving in the middle of a campaign

Everything that lasts longer than one battle is `camp` in [state.js](open:skirmish/state.js?find=THE%20CAMPAIGN):
the chapter, the difficulty, the seed, the roster, the satchel, and `battle`, a battle in progress. It is
saved with one `save('reedmarch', camp)`.

A battle in progress is a **snapshot**. [snapshot()](open:skirmish/battle/phase.js?find=export%20function%20snapshot)
copies the fields of `B` that are not derived, plus the dice, into one string:

```js
const KEEP = ['chapter', 'goal', 'target', 'limit', 'fog', 'turn', 'side', 'over', 'units', 'bag', 'rewinds', 'foeHp', 'foeHit', 'xpMul', 'nextId'];

export function snapshot() {
  const copy = { dice: dice.s };
  for (const k of KEEP) copy[k] = B[k];
  return JSON.stringify(copy);
}
```

`restore()` parses it, puts the dice back, repaints the ground from the map file and works out `occ` and
`vis` again: possible only because `B` is plain data.

**When** to save is a real choice. After every action, a player can quit to undo a bad roll. Only between
battles, a long fight is lost. Reedmarch saves at **dawn**, the start of each of your turns ([the dawn
state](open:skirmish/battle/them.js?find=addState('dawn',)), and that snapshot is also what "Rewind turn"
goes back to. One snapshot, two features. A test plays two turns, starts a *fresh* console, presses
Continue, and checks the units, turn and dice match. See [Saving](design-worlds.md#saving).

## The rest of the game

- **Fog of war** ([fog.js](open:skirmish/battle/fog.js?find=export%20function%20look)): your units see 3
  squares (a flyer 5) and the computer sees everything. Walking into a hidden enemy stops you one square
  short ("AMBUSH!"). **Goals** and the turn limit live in `checkOver()` and `endPhase()` in phase.js.
- **Reinforcements** are the map's `later` list; `freeNear()`, a small breadth-first search, finds the
  nearest empty square for each. **Water shimmers** by swapping two palette colours with `setpal()`.
- **The story** between battles is a queue of `say()` lines. While a text box is open the console does not
  call `update()`, so the story scene simply moves on the first time `update()` runs again.
- **Sound channels have jobs**: 0-3 music, 4 news, 5 blows, 6 menus, 7 footsteps; `snd()` plays each
  effect at most once a frame.

## How it was tested

Scripts boot the game headless in node, the way `npm test` does: 1200 frames with no input; 20,000 frames
of random buttons and mouse with seven seeds (no errors, about 0.17 ms a frame); a scripted player that
loses, restarts from the game-over screen, saves and continues in a fresh console; another that wins the
whole campaign on Gentle with Auto turn (about 21,000 frames); 48 AI battles; and the replay and A* tests.

## Things to try

Each of these was tried on a copy of the game, and the results below are what happened.

1. **Speed matters less.** In `battle/combat.js` change `FAST = 4` to `6`. Now a unit must be 6 SPD faster
   to strike twice; in the first battle nobody is. Then try `2` and watch the Swordhand (SPD 9) cut
   through everything.

2. **Horses in the forest.** In `data/terrain.json` give Forest `"horse":2` instead of 3. Dace the Rider
   now crosses the Granary's woods. `reachOf()` reads the table every time, so the blue area changes the
   next time you choose a unit.

3. **A cowardly temperament.** Add a row to `data/ai.json`:
   `{"id":"coward","goal":"foe","step":0.5,"dmg":1,"kill":8,"taken":3,"threat":4,"cover":2,"heal":1}`, and
   in `data/map1.json` change the `a` foes (both axemen) to `"ai":"coward"`. Switch on AI scores and point
   at one: squares near your units are deep red. They hide in the forest and on the hill and wait. Auto
   turn's own careful temperaments may never dig them out, so the turn limit becomes the danger.

4. **A new item.** Add `{"id":"tea","name":"Iron Tea","text":"+2 DEF until the battle ends.","buff":{"def":2}}`
   to `data/items.json`. In `state.js`, `newCampaign()` sets `bag: { poultice: 2 }`: make it
   `bag: { poultice: 2, tea: 1 }` and start a new campaign. `doItem()` already adds any `buff`. But
   `toRoster()` in units.js only takes `str` back off after a battle: change `def: u.def` to
   `def: u.def - (b.def || 0)`, or Iron Tea lasts for ever.

5. **A new class.** Add to `data/classes.json`:
   `{"id":"sling","name":"Slinger","weapon":"bow","range":[1,2],"kind":"foot","move":5,"might":2,"tile":4,"base":{"hp":20,"str":4,"skl":6,"spd":7,"def":2,"res":2},"grow":{"hp":60,"str":40,"skl":50,"spd":50,"def":20,"res":25}}`.
   It borrows the archer's picture (`tile` 4). In `data/map1.json` add `"s":{"cls":"sling","lvl":1,"ai":"sniper"}`
   to `foes` and put an `s` in the `who` picture. It hits at 1 or 2 squares, softer than a bow.

6. **A seventh battle.** Copy `data/map1.json` to `data/map7.json`, rename it and change its rows. In
   `battle/setup.js` import it as `M7` and add it to `MAPS`. Then add one more list of lines to `before`
   and to `after` in `data/story.json`. Forget those and the Output panel says
   `pass.story.lines is not iterable` as the chapter opens. The campaign ends after `MAPS.length` battles,
   so nothing else changes.

7. **A danger map.** When AI scores are on and the cursor is on empty ground, light every square a
   Tollman could strike next turn. In the idle state of `battle/you.js`, before `if (pad.menu)`, add: if
   `opts.scores && !seen && (moved || pad.info)`, then `clearShade()`, set `shade.strike` to a list of
   `false`, and for every living foe that is `shown()`, mark each square where
   `threatOf(e, reachOf(e, false), false)` is true. Import `living`, `shown`, `threatOf` and `reachOf`.

8. **A new action: Guard.** In `battle/act.js` add `doGuard(u)`: set `u.guard = 3`, add 3 to `u.def`, set
   `u.done`, and return `[{ k: 'word', id: u.id, text: 'GUARD!' }]`. Add a `Guard` row before `Wait` in the
   action state of `battle/you.js` and call `commit(doGuard(u))` for it. In `endPhase()` (phase.js), where
   a side's units get `done = false`, also take `u.guard` back off `u.def`; and in `toRoster()` subtract
   `u.guard` too, for a battle won mid-guard. Keep the bonus on the unit, not in a list of its own: units
   are in the snapshot, so rewind and saving just work. Last, the computer: in `think()`, just before
   `cells[i] = top.score`, turn a `wait` into `guard` with the score `base + w.cover`, and handle `guard`
   in `carryOut()`. Try `base + w.cover * 3` first and run a battle on Auto turn: every unit prefers
   guarding to weak attacks, nobody advances, and the turn limit ends it. Utility weights are relative.

## How I would take this further

- **A replay viewer.** The dice are seeded and every action goes through `act.js`, so recording the
  battle's seed and a list of `{ unit, path, action, target }` is enough to play a whole battle back.
- **Support**: units that fight next to a friend get a small bonus, which makes positioning matter more.
  It is one more term in `blow()` and one more opinion in `think()`.
- **Smarter enemies as a side**: today each Tollman thinks alone. A "plan" step could reserve the best
  target for whoever can kill it, so two units do not both walk at a unit the first one already beat.
- **A real priority queue** in `flood()` and `astar()`, before any map grows past a few hundred squares.

## What I would do differently

- **Events from the very first walk.** Even the version where units jump should return events. It costs
  nothing then, and everything else rests on it.
- **One danger map, shared.** The player's red ring, the peek at an enemy and the AI's danger map all
  call `threatOf()` separately. One cached danger map per side, rebuilt when a unit moves, would be
  simpler and quicker.
- **Fewer special cases in `prize()`.** The bonus squares for each goal are a small knot of `&&` and
  `||`. A map's goal could name its prize squares and who wants them, in the map's JSON, so a new goal
  would need no code.
