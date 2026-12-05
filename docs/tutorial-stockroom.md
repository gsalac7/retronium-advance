# Tutorial: how Tuck Away is built

Tuck is a mole in blue overalls who tidies a stockroom after closing time. Every room has some crates and the same
number of chalk marks on the floor. Push each crate on to a mark and the room is done. There are 36 rooms in six
worlds, and each world adds one new rule: ice, holes, one-way floor, plates and doors, barrels.

It is a quiet game, and that is why it is worth reading. Nothing moves unless you move it, so every hard idea in it
can be seen standing still: what "the state of a game" is, how a move turns one state into the next, how undo works,
and how a program can solve the puzzle by itself. Those ideas are in every game. A puzzle just shows them without
the noise.

Read [Tutorial: Hello, Advance](tutorial-hello.md) first if you have not: this page assumes you know the game loop,
tiles and palettes. It helps to have read [the loop](design-loop.md) too.

## What you will learn

- **State as plain data.** The whole game is a grid plus a short list of things, and one function that makes the
  next state from the old one and a direction.
- **Undo, redo and restart** with a history list, and the two ways to build it.
- **Levels as text**: rows of characters in data files, read when a room opens, with a legend.
- **Logic first, drawing second.** The rules jump a whole cell at once; the pictures glide after them.
- **Input buffering**, so quick taps are never lost.
- **Mechanics as small rules**, added one world at a time.
- **A solver**: breadth-first search over game states with a visited set. It proves every room can be solved, sets
  each room's par, and gives hints while you play.
- A room chooser with medals and saved progress, and all three ways to play: keyboard, gamepad, mouse.

## Open it and play

Choose **Project → Example games** and pick **Tuck Away**. Press **Run** and click the game screen.

| What | Keyboard | Gamepad | Mouse |
|---|---|---|---|
| Walk, and push | arrow keys | D-pad or left stick | click beside Tuck (or anywhere in that direction) |
| Take a move back (hold to keep going) | X | B | the UNDO button |
| Put it forward again | Z | A | REDO |
| Start the room again | S | R | AGAIN |
| Show the next move | A | L | HINT |
| Menu | Enter | START | MENU |

You can only push, never pull, and only one block at a time. A crate in a corner is there for good, which is why undo
exists. The game says "Jammed!" when that has happened to a crate you needed.

## A tour of the files

| File | Lines | Its job |
|---|---|---|
| `main.js` | 40 | Loads the scenes and starts the title |
| `state.js` | 43 | The one object that says where the game stands |
| `rules.js` | 164 | The rules. `step(level, state, dir)` gives the next state |
| `solver.js` | 107 | Breadth-first search: the shortest answer to a room |
| `levels.js` | 64 | Turns level text into a grid and a list of things |
| `history.js` | 57 | Undo, redo, restart |
| `progress.js` | 79 | Best scores, medals, which rooms are open; saved |
| `tiles.js` | 30 | Where each picture is on the tile sheet |
| `board.js` | 81 | Paints the room on the map; draws doors and plates |
| `view.js` | 106 | Drawing positions that glide after the rules |
| `input.js` | 88 | Keyboard, gamepad and mouse turned into moves; the buffer |
| `hud.js` | 66 | The top bar and the five bottom buttons |
| `hint.js` | 65 | Runs the solver a little each frame |
| `fx.js` | 47 | Sparkles, dust, confetti, "do this a bit later" |
| `scenes/title.js`, `howto.js`, `select.js`, `play.js`, `finale.js` | 49 to 212 | The five screens |
| `ui/pause.js`, `ui/card.js` | 50, 74 | The menu box and the solved card |
| `data/legend.json` | 46 | What each character in a level row means |
| `data/world1.json` to `world6.json` | about 60 each | Six rooms per world, as rows of text |

The files fall into two halves, and the line between them is the most important design choice in the game.
`rules.js` and `solver.js` are **the thinking half**: they never draw, never play a sound and never read a button.
Everything else is **the showing half**. The thinking half does not know the showing half exists.

Outside the game there is one more file, `src/examples/stockroom-verify.js`. It is a tool, run with
`node src/examples/stockroom-verify.js`, that loads the game's own rules and solver and proves that all 36 rooms can
be solved. More on it [below](#the-solver).

## The thought process

This section is the order the game was really built in, with the choices that were made and the things that went
wrong. The later sections walk through the finished code.

### Step 1: the smallest thing that is the game

Before any art, the game was this: a row of characters printed on the screen, an `@` that moves with the arrow keys,
and a `c` that moves when the `@` walks into it. Twenty lines. It was already fun to push the `c` about, and that was
the test: if the smallest version is not a little bit fun, more features will not save it.

The question at that size is *where does the game keep what it knows?* The easy answer is to write the `@` and the
`c` into the grid of characters and move them by overwriting cells. It works for a day. Then a crate stands on a mark,
and you need a new character that means "crate on a mark". Then Tuck stands on a mark. Then a crate is on ice. Every
pair needs its own character, and every rule has to remember to put the floor back after something leaves.

So the first real decision was to split the grid in two:

- **the floor**, a grid of characters that never changes while a room is played;
- **the things**, a short list of objects with a kind and a position.

A crate moving is now one number changing in one object. Nothing has to be "put back". This is the general idea
called **separating static data from dynamic state**, and it pays off three more times before the page is over.

### Step 2: a move is a function

The second decision was the shape of the rules. The first draft changed the things in place: `tuck.x += 1`. That is
how most action games work and it is fine there. But a puzzle needs undo, and a solver, and both of those want to hold
on to old states. If a move changes the state in place, there is no old state to hold.

So a move became a function that takes a state and gives back a **new** one, leaving the old one untouched:

```
new state = step(level, old state, direction)
```

This is called a **pure function**: same inputs, same output, nothing else touched. It sounds like a small thing. It
turned out to be the reason the rest of the game was easy. Undo became "keep the old one". The solver became "call
`step` a hundred thousand times and see where it leads". Testing became "give it a state, check what comes back".
[State: what the game remembers](design-loop.md#state-what-the-game-remembers) talks about why a game's memory is
worth keeping small and in one place.

### Step 3: levels as text, then the solver, then more levels

Three rooms were typed in as rows of characters, because that is the fastest way to make a room and the easiest way
to see one. Then the solver was written, **before** the fourth room. That order matters. A push puzzle is easy to
make and very easy to make impossible: one crate against the wrong wall and the room cannot be finished, and you
cannot tell by looking. From then on every new room went through the solver the moment it was typed.

The solver also changed how rooms were designed. For the first two rooms of each world the layout was drawn by hand
to show the new rule plainly. For the harder rooms the walls, marks and special floor were drawn by hand, and a
small script then tried a few hundred starting places for the crates and for Tuck, solved each one, and kept the one
whose answer had the most pushes and changes of direction. A person chose the shape and the idea; the search found
the fiddly part. This is a common way to build puzzle games, and it only works if the rules are a pure function
that a script can call.

### Step 4: make it move

Up to here a move was instant: the crate was on one square, then on the next. Now came the question of animation,
and with it the biggest trap in this kind of game. The tempting way is to animate inside the rules: start a move, wait
eight frames while the crate slides, then finish the move. Now the rules have a "moving" state. Can you undo during
it? What does the solver do, wait eight frames per move? What if the player presses a key halfway?

The answer chosen is to leave the rules instant and give every thing a **second position that is only for drawing**.
The drawing position chases the real one a few pixels per frame. The rules never look at it. This is the pattern
called **separating simulation from presentation**. [Nothing just appears](design-feel.md#nothing-just-appears) is the
feel side of the same idea.

### Step 5: the first bug the tests found

The first headless test fed the solver's answer for each room into the game through the real buttons, tapping a new
direction every three frames, and then checked the move counter. It failed at once:

```
no tap was lost in room 3: 9 vs 15
```

Six of fifteen taps had vanished. The play scene only looked at the buttons when Tuck's picture had arrived, and a
step takes eight frames to draw, so a tap that came and went inside those eight frames was never seen. A real player
tapping quickly would have felt the game ignoring them. The fix is the **input buffer** in `input.js`: every press
goes into a short queue, and the play scene takes one out when Tuck is ready. The test stayed, and now proves that no
tap is lost in any of the 36 rooms.

### Step 6: each new world is one small rule

With the base solid, each mechanic was added the same way: a new character in the legend, one small function in
`rules.js`, a picture, a sound, and a first room that shows it. Then the verify tool was run again, because a new rule
can quietly change the answer to an old room.

### Three more things that went wrong

**A crate became two.** Early on the solver was slow on rooms with three crates. Adding
`watch("seen", hint.search.seen)` to `hint.js` showed the count climbing far past what seemed possible. The reason:
the solver's key for a state listed the crates in the order they sit in the list. Crate A on square 5 and crate B on
square 9 got a different key from crate A on 9 and B on 5, though the two pictures are the same. Sorting the crate
squares before making the key fixed it. On the room "Double Lock" that one line takes the search from 70,259 states
to 37,411.

**The score that would not update.** `progress.js` first had `export let best = {}` and replaced the whole object
when loading. Other files that had imported `best` kept looking at the old, empty one, and the room chooser showed no
medals. A `log(bestOf(0))` in one file and a `log(best[0])` in another, side by side in the Output panel, showed two
different answers for the same question. The cure was to never replace the object, and to hand out a function
(`bestOf(n)`) instead of the variable. The general rule: **export functions that answer questions, not variables
that might be swapped.**

**The room that changed too early.** Pressing "Next" on the solved card swapped the room and *then* faded to black,
so for a quarter of a second the new room was visible under the old card. Using **Pause** and **Step** under the game
screen to walk through the fade one frame at a time made it obvious. Now "Next" only sets a flag (`game.fresh`), and
the play scene opens the room in its `init()`, which the console calls at the darkest moment of the fade.

## The state

Open `state.js`. [The comment at the top](open:stockroom/state.js?find=A%20state%20looks%20like%20this) shows what a
state looks like:

```js
//   { moves: 3,
//     things: [ { kind: "tuck",  x: 2, y: 4 },      // always first
//               { kind: "crate", x: 5, y: 4 },
//               { kind: "fill",  x: 7, y: 2 } ] }   // a crate that fell in a hole
```

That is everything that can change while you play. The room itself (`game.level`) holds the floor grid, the list of
marks and the list of plates, and is never written to after the room opens.

Notice the third thing. When a crate drops into a hole, the hole becomes floor. The obvious way to do that is to
change the grid. But then the grid is no longer static, undo has to keep copies of it, and the solver's keys get
longer. Instead the crate **stays in the list and changes kind** to `"fill"`. A hole with a fill on it counts as
floor. The grid never changes, so "static data and dynamic state" stays a clean split.

Here is the whole idea in a demo you can run. The state is three numbers. `step` builds a new one and never touches
the old one, which the demo proves by keeping the first state and drawing it as a ghost.

```demo title="A move is a function: state in, state out"
// Arrow keys: left and right. The game state is plain data, and
// step() makes a NEW state from the old one. The very first state
// is kept and drawn as ghosts, to show it was never changed.
const WIDTH = 11;           // cells in the corridor
const CELL = 20;

const first = { tuck: 1, crate: 4, moves: 0 };
let state = first;

function step(old, dir) {
  const to = old.tuck + dir;
  if (to < 0 || to >= WIDTH) return null;            // a wall
  if (to !== old.crate) return { tuck: to, crate: old.crate, moves: old.moves + 1 };
  const crateTo = old.crate + dir;
  if (crateTo < 0 || crateTo >= WIDTH) return null;  // the crate is against a wall
  return { tuck: to, crate: crateTo, moves: old.moves + 1 };
}

function update() {
  const dir = btnp("right") ? 1 : btnp("left") ? -1 : 0;
  if (dir === 0) return;
  const next = step(state, dir);
  if (next) state = next;                            // point at the new one
}

function box(cell, y, c, hollow) {
  const x = 10 + cell * CELL;
  if (hollow) rect(x + 3, y + 3, CELL - 6, CELL - 6, c);
  else rectfill(x + 3, y + 3, CELL - 6, CELL - 6, c);
}

function draw() {
  cls(1);
  for (let i = 0; i < WIDTH; i++) rect(10 + i * CELL, 60, CELL, CELL, 3);
  box(first.tuck, 60, 3, true);
  box(first.crate, 60, 3, true);
  box(state.crate, 60, 9, false);
  box(state.tuck, 60, 12, false);
  print("LEFT / RIGHT", 10, 10, 2);
  print("state = " + JSON.stringify(state), 10, 100, 6);
  print("first = " + JSON.stringify(first), 10, 112, 3);
}
```

## The rules

Open `rules.js`. One function matters, and [its promise is at the top of the
file](open:stockroom/rules.js?find=step%28level%2C%20state%2C%20dir%29%20%20-%3E):

```js
//   step(level, state, dir)  ->  { state, pushed, slid, sank }   or   null
```

`null` means the move is not allowed. Otherwise you get the new state, plus three small facts about what happened
(which block was pushed, how many cells it went, whether it fell in a hole) that the showing half uses to pick
sounds.

The function has two halves. First it asks questions of the **old** state, and may say no:

```js
  const hit = blockAt(state, tx, ty);
  const free = (x, y, kind) => canEnter(level, state, x, y, dir, kind, open) && !blockAt(state, x, y);
  if (hit && !free(tx + d.x, ty + d.y, hit.kind)) return null;
```

Only when the move is known to be legal does it [build the new state as a
copy](open:stockroom/rules.js?find=Build%20the%20new%20state%20as%20a%20copy) and change the copy:

```js
  const things = state.things.map((t) => ({ kind: t.kind, x: t.x, y: t.y }));
  const out = { state: { things, moves: state.moves + 1 }, pushed: -1, slid: 0, sank: false };
```

Checking first and copying second is not only tidy. The solver calls `step` four times for every state it looks at,
and most of those calls are refused. Refusing before copying makes the refusals nearly free.

### One small rule per world

Each kind of floor is one line, [gathered in one place](open:stockroom/rules.js?find=one%20small%20function%20per%20kind%20of%20floor):

```js
const isWall = (t) => t === '#' || t === ' ';
const isSlippy = (t) => t === '~';
const holeStops = (kind, isFilled) => kind === 'tuck' && !isFilled;
const arrowStops = (t, dir) => ARROWS[t] !== undefined && ARROWS[t] !== dir;
const rolls = (kind) => kind === 'barrel';
```

and [`canEnter`](open:stockroom/rules.js?find=export%20function%20canEnter) strings them together to answer "may this
kind of thing step on to this cell, going this way?".

| World | New thing | The whole rule |
|---|---|---|
| 1 Loading Bay | crates, marks | Walk into a crate to push it one cell, if the cell beyond is free. |
| 2 Cold Store | ice `~` | A block that lands on ice keeps going until something stops it or it leaves the ice. Tuck wears boots. |
| 3 Cellar | holes `o` | Tuck cannot step on a hole. A block pushed in fills it, and it is floor from then on. |
| 4 Sorting Line | one-way floor `< > ^ v` | You may only step on to it the way it points. Crates too. |
| 5 Vault | plates `_`, doors `D` | Doors are open while every plate has something on it. |
| 6 Brewery | barrels | A barrel is round: once pushed it rolls until something stops it. It can fill a hole or hold a plate, but only crates count on marks. |

Ice and barrels look like two features but are [one loop](open:stockroom/rules.js?find=for%20%28%3B%3B%29). After
the pushed block has moved one cell:

```js
    if (t === 'o' && !filled(state, b.x, b.y)) {      // into a hole: it becomes floor
      b.kind = 'fill';
      out.sank = true;
      break;
    }
    if (!isSlippy(t) && !rolls(b.kind)) break;        // ordinary floor: one step and stop
    if (!free(b.x + d.x, b.y + d.y, b.kind)) break;   // sliding, but something is in the way
```

On ordinary floor the second line stops it after one cell. On ice, or for a barrel, the loop goes round again. A
barrel on ordinary floor behaves exactly like a crate on ice: one idea, two ways to trigger it. This demo is that
loop on its own.

```demo title="Ice: keep going until something says stop"
// LEFT / RIGHT push the crate. On ice (pale) it keeps going.
// A draws or removes a post in the middle of the ice.
const WIDTH = 11, CELL = 20;
const SPEED = 3;                    // pixels a frame the picture slides
const ice = [0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0];
let post = false, crate = 1, drawn = 1 * CELL, cells = 0;

const blocked = (c) => c < 0 || c >= WIDTH || (post && c === 6);

function push(dir) {
  if (blocked(crate + dir)) return;
  cells = 0;
  for (;;) {
    crate += dir;                   // the rule: instant
    cells++;
    if (!ice[crate]) break;         // left the ice: stop here
    if (blocked(crate + dir)) break;
  }
}

function update() {
  if (btnp("right")) push(1);
  if (btnp("left")) push(-1);
  if (btnp("a") && crate !== 6) post = !post;
  const want = crate * CELL;        // the picture: catches up
  drawn += clamp(want - drawn, -SPEED, SPEED);
}

function draw() {
  cls(1);
  for (let i = 0; i < WIDTH; i++) {
    rectfill(10 + i * CELL, 60, CELL - 1, CELL - 1, ice[i] ? 7 : 4);
  }
  if (post) rectfill(10 + 6 * CELL + 6, 54, 8, 26, 3);
  rectfill(10 + drawn + 3, 63, CELL - 7, CELL - 7, 9);
  print("LEFT / RIGHT: PUSH     A: POST", 10, 10, 2);
  print("the rule moved it " + cells + " cells in one go", 10, 100, 6);
}
```

### Doors, and when to ask

Doors need one careful choice. A door's state depends on the plates, and a move can change the plates. So *when* is
the door looked at: before the move, or after? The game asks once, **before**, and uses that answer for the whole
move:

```js
  const open = doorsOpen(level, state);
```

That means a barrel pushed off a plate rolls through a door that its own leaving will shut, and Tuck can step from a
plate straight into the doorway next to it. Neither is "right" or "wrong". What matters is that it is one clear rule,
that the solver uses the same one (so every par is honest), and that it is written down
[where the next reader will look](open:stockroom/rules.js?find=Worked%20out%20once%20per%20move).

### Solved, and jammed

[`isSolved`](open:stockroom/rules.js?find=export%20function%20isSolved) is "every mark has a crate on it".
[`isStuck`](open:stockroom/rules.js?find=export%20function%20isStuck) is the game's lose state, and it is a cheap
trick worth knowing. A crate with a wall on its left or right **and** a wall above or below can never move again,
because Tuck would have to stand inside a wall to push it. If so many crates are jammed off their marks that the
rest cannot cover every mark, the room is lost. The test is instant and never wrong, but it does not catch every
hopeless position. That is fine: the hint (which runs the full solver) catches the rest and says "No way from here".
A cheap test that is sometimes silent, backed by an expensive one that is always right, is a pattern you will use
again.

## Levels as text

Open `data/world3.json`. A room looks like this:

```
    { "name": "Mind the Gap", "par": 7, "rows": [
      "###########",
      "#@.c.o.c.x#",
      "###########"
    ] }
```

You can see the room. You can also see the lesson: Tuck must push the first crate into the hole to get across.
That is what "teaching without words" means here: the first room of a world has exactly one thing to try.

`data/legend.json` says what each character means, as two characters: the floor, then the thing on it.

```
    "@": ".@",
    "c": ".c",
    "C": "xc",
    "i": "~c",
```

So `C` is a crate standing on a mark and `i` is a crate on ice. The legend is data, not code, which is the idea in
[Facts belong in tables](design-worlds.md#facts-belong-in-tables). To let a room start with a barrel on a plate you
add one line to the legend and write no code at all.

[`parseLevel`](open:stockroom/levels.js?find=export%20function%20parseLevel) in `levels.js` walks the rows once. For
each character it adds the floor to one long string and, if there is a thing, adds it to the list:

```js
      const floor = means[0], kind = KINDS[means[1]];
      level.grid += floor;
      if (floor === 'x') level.marks.push({ x, y });
      if (floor === '_') level.plates.push({ x, y });
```

The grid is a single string of `w * h` characters. The floor at `(x, y)` is `grid[y * w + x]`. Counting cells row by
row like this is explained in [Grids](design-numbers.md#grids). Marks and plates are also collected into their own
lists here, once, so that `isSolved` and `doorsOpen` do not have to search the whole grid on every move.

A reader of text files should complain clearly. A character that is not in the legend stops the game with
[a message that names the room and the character](open:stockroom/levels.js?find=which%20is%20not%20in%20data%2Flegend.json),
which is far kinder than a crate silently missing.

## Undo, redo and restart

Open `history.js`. There are two classic ways to build undo, and
[the comment at the top](open:stockroom/history.js?find=Remember%20MOVES) sets them side by side.

**Remember moves.** Keep a list like "right, right, up". To undo, play the last one backwards. This uses very little
memory. The cost is that every rule needs a matching un-rule. Un-push a crate. Un-slide it back across the ice to
exactly where it started, which means the list must also record how far it slid. Lift it out of a hole and turn the
floor back into a hole. Each new mechanic is written twice, forwards and backwards, and a mistake in the backwards
half hides until somebody undoes that one rare move.

**Remember states**, often called **snapshots**. Keep the whole state from before each move. To undo, put it back.
Nothing is ever reversed, so any rule you can invent is undoable without a line of extra code. The cost is memory:
one whole state per move.

Tuck Away keeps states, for two reasons. A state is tiny: a dozen small numbers. And because `step` never changes the
state it is given, keeping an old state means doing **nothing**: the list just holds on to the object that was about
to be thrown away. The whole of undo is this:

```js
export function undo(current) {
  if (past.length === 0) return null;
  future.push(current);
  return past.pop();
}
```

Redo is the mirror image with the two lists swapped. And [one line](open:stockroom/history.js?find=future.length%20%3D%200%3B)
gives redo its meaning: making a new move empties `future`, because once you have gone a different way there is
nothing left to "redo".

When would you choose the other way? When the state is large. A game where a 200 by 200 map changes cannot keep a
copy per move. Then you store moves, or store only what changed (a "diff"), and pay for it in care.

**Restart is not special.** [It is one more move](open:stockroom/scenes/play.js?find=restart%20is%20a%20move%20like%20any%20other)
whose result happens to be the starting state:

```js
function restart() {
  if (game.state === game.level.start) return;
  remember(game.state);                   // restart is a move like any other: undo takes it back
  jumpTo(game.level.start, "restart");
}
```

So pressing restart by accident costs nothing: undo takes you back to where you were. With a list of moves that
would have needed special handling. With states it fell out for free.

The demo below runs both kinds of undo on the same corridor. Push the crate up against the right wall, then undo.

```demo title="Undo two ways: remember moves, or remember states"
// LEFT / RIGHT move. B undoes. The top row undoes by playing the move
// BACKWARDS; the bottom row puts the old state back. The top row forgets
// that a crate was pushed, so its undo walks away and leaves the crate.
const WIDTH = 10, CELL = 20;
const REMEMBER_PUSHES = false;      // set true to mend the top row

let a = { tuck: 1, crate: 4 }, b = { tuck: 1, crate: 4 };
const moves = [];                   // top: what was done
const states = [];                  // bottom: what things were like before

function step(s, dir) {
  const to = s.tuck + dir;
  if (to < 0 || to >= WIDTH) return null;
  if (to !== s.crate) return { tuck: to, crate: s.crate, pushed: false };
  if (s.crate + dir < 0 || s.crate + dir >= WIDTH) return null;
  return { tuck: to, crate: s.crate + dir, pushed: true };
}

function update() {
  const dir = btnp("right") ? 1 : btnp("left") ? -1 : 0;
  const next = dir ? step(b, dir) : null;
  if (next) {
    moves.push({ dir, pushed: next.pushed });
    states.push(b);
    a = step(a, dir) || a;
    b = next;
  }
  if (btnp("b") && states.length > 0) {
    const m = moves.pop();          // the backwards rule, written by hand
    a = { tuck: a.tuck - m.dir, crate: a.crate - (REMEMBER_PUSHES && m.pushed ? m.dir : 0) };
    b = states.pop();               // nothing to write: just put it back
  }
}

function row(s, y, label) {
  for (let i = 0; i < WIDTH; i++) rect(20 + i * CELL, y, CELL, CELL, 3);
  rectfill(23 + s.crate * CELL, y + 3, CELL - 6, CELL - 6, 9);
  rectfill(23 + s.tuck * CELL, y + 3, CELL - 6, CELL - 6, 12);
  print(label, 20, y - 9, 2);
}

function draw() {
  cls(1);
  row(a, 40, "UNDO BY MOVES (" + moves.length + " kept)");
  row(b, 96, "UNDO BY STATES (" + states.length + " kept)");
  print("LEFT / RIGHT: MOVE    B: UNDO", 20, 130, 6);
  if (a.crate !== b.crate) print("THE TOP ROW GOT IT WRONG", 20, 142, 8);
}
```

Set `REMEMBER_PUSHES` to `true` and the top row works. That one flag is the "un-rule" for pushing. Now picture
writing one for ice, one for holes, one for doors.

## Logic jumps, drawing glides

Open `view.js`. Every thing in the state has a partner in `view.sprites` with the same index: a position in pixels
that exists only to be drawn. Each frame [`updateView`](open:stockroom/view.js?find=export%20function%20updateView)
moves each one a few pixels toward where the rules say its thing really is:

```js
    const s = view.sprites[i], tx = t.x * CELL, ty = t.y * CELL;
    const far = abs(tx - s.x) + abs(ty - s.y);
    const speed = (far > CELL ? SLIDE : WALK) * hurry;
    s.x += clamp(tx - s.x, -speed, speed);
    s.y += clamp(ty - s.y, -speed, speed);
```

The sums are small. A cell is 16 pixels. `WALK` is 2 pixels a frame, so one step takes `16 / 2 = 8` frames, about an
eighth of a second. A crate that has slid six cells across ice is 96 pixels from home; it moves at `SLIDE`, 4 pixels a
frame, until it is within one cell, then drops to `WALK` for the last one. That takes `80 / 4 + 16 / 2 = 28` frames
and gives the slide a little slowing-down at the end without any easing code. `clamp` makes sure the last hop lands
exactly on the target and never overshoots.

| Number | Where | What it does |
|---|---|---|
| `WALK = 2` | `view.js` | Pixels per frame when walking. 1 feels like treacle; 4 feels twitchy and hides the push. |
| `SLIDE = 4` | `view.js` | Speed of a block with more than a cell to go. Lower it and long slides become a wait. |
| `SINK = 0.1` | `view.js` | How fast a block drops into a hole: 10 frames. |
| `BUFFER = 3` | `input.js` | How many moves may wait. See the next section. |
| `HOLD = 12` | `input.js` | Frames a direction is held before it repeats. |

What makes this design worth the second list of positions is everything you do **not** have to write. Undo changes
the state; the pictures glide back. Restart changes the state; everything glides home. The hint, the solver and the
tests never see a picture at all. There is no "is an animation playing?" flag anywhere in the rules.

The one thing the view has to tell the rest of the game is
[whether Tuck's picture has arrived](open:stockroom/view.js?find=export%20function%20tuckArrived), so the play scene
knows when to take the next move.

### Sound on the frame it lands

A push is over in the rules at once, but the crate is seen to land some frames later. A sound played at once would
come early. So `fx.js` has [`later(frames, fn)`](open:stockroom/fx.js?find=export%20function%20later), a tiny list of
"do this in a while" jobs, and the play scene [works out how long the picture will
take](open:stockroom/scenes/play.js?find=how%20long%20the%20picture%20takes%20to%20arrive):

```js
    const frames = slid ? result.slid * 4 + 4 : 8;
```

The chime and the sparkle for a crate reaching a mark are held back by that many frames. See
[Sound, on the frame](design-feel.md#sound-on-the-frame) for why a few frames matter, and
[Timers](design-loop.md#timers) for the general pattern.

Where do the play scene's sounds come from at all, if the rules are silent? From
[comparing the state before with the state after](open:stockroom/scenes/play.js?find=function%20feedback). More marks
covered than before: a chime. Doors open now and shut before: the door sound. The rules do not have to announce
anything, because two states side by side already say what changed.

## Input buffering

Open `input.js`. [The comment at the top](open:stockroom/input.js?find=THE%20BUFFER) tells the story from Step 5:
presses that arrive while Tuck is still walking must not be lost. Every press goes into a queue:

```js
export function pushMove(dir) {
  if (pad.queue.length < BUFFER) pad.queue.push(dir);
}
```

and the play scene [takes one out](open:stockroom/scenes/play.js?find=take%20one%20move%20from%20the%20buffer) when
Tuck is ready:

```js
    if (!game.solved && tuckArrived(game.state)) {
      const dir = pad.queue.shift() || pad.held;
      if (dir) tryMove(dir);
    }
    updateView(game.state, 1 + pad.queue.length);
```

Two details make it feel right. The queue is **short**. With room for three moves the game keeps up with fast
fingers; with room for thirty it would carry on walking for seconds after you let go. And the last line passes
`1 + pad.queue.length` as `hurry`: when moves are waiting, the pictures move faster. Tap four times quickly and Tuck
does not fall behind, he trots.

Holding a direction is separate. A tap is one step, always. Only after `HOLD` frames does a held direction start to
repeat, so you never take two steps when you meant one.

This file is also where the three ways of playing become one. A click on the room is
[turned into a direction](open:stockroom/input.js?find=export%20function%20clickToMove) and pushed into the very same
queue. From there on the game cannot tell a click from a key. That is the idea in
[Input as intent](design-loop.md#input-as-intent), and [Forgiving the player](design-feel.md#forgiving-the-player)
has more on buffers.

```demo title="Taps wait in a queue; the picture catches up"
// Tap the arrow keys as fast as you can. Each step takes 16 / WALK
// frames to draw. With BUFFER = 0 quick taps are lost. Try 3, then 30.
const BUFFER = 3;           // how many moves may wait
const WALK = 2;             // pixels per frame
const CELL = 16;
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

const cell = { x: 7, y: 4 };            // where the rules say we are
const drawn = { x: 7 * CELL, y: 4 * CELL };
const queue = [];
let pressed = 0, lost = 0;

const arrived = () => drawn.x === cell.x * CELL && drawn.y === cell.y * CELL;

function update() {
  for (const name in DIRS) {
    if (!btnp(name)) continue;
    pressed++;
    if (arrived() && queue.length === 0) queue.push(name);   // ready right now
    else if (queue.length < BUFFER) queue.push(name);        // wait your turn
    else lost++;                                             // nowhere to wait
  }
  if (arrived() && queue.length > 0) {
    const d = DIRS[queue.shift()];
    cell.x = clamp(cell.x + d[0], 0, 14);    // the rule: instant
    cell.y = clamp(cell.y + d[1], 1, 8);
  }
  const hurry = 1 + queue.length;            // waiting moves speed the picture up
  drawn.x += clamp(cell.x * CELL - drawn.x, -WALK * hurry, WALK * hurry);
  drawn.y += clamp(cell.y * CELL - drawn.y, -WALK * hurry, WALK * hurry);
}

function draw() {
  cls(1);
  for (let y = 1; y < 9; y++) for (let x = 0; x < 15; x++) rect(x * CELL, y * CELL, CELL, CELL, 4);
  rect(cell.x * CELL + 1, cell.y * CELL + 1, CELL - 2, CELL - 2, 6);
  rectfill(drawn.x + 3, drawn.y + 3, CELL - 6, CELL - 6, 12);
  print("TAPS " + pressed + "   LOST " + lost + "   WAITING " + queue.join(" "), 4, 4, lost ? 8 : 2);
  print("YELLOW: THE RULES    BLUE: THE PICTURE", 4, 150, 3);
}
```

## The solver

Open `solver.js`. This is the part of the game that looks like magic and is not.

### State-space search

Imagine every possible arrangement of Tuck and the blocks as a dot on a huge sheet of paper. Draw a line from one
dot to another whenever a single move takes you between them. That drawing is called the **state space**. The
starting arrangement is one dot. Every arrangement with all marks covered is a goal dot. Solving the room means
finding a path of lines from the start to any goal.

Nobody draws the sheet. The solver discovers it as it goes, and the function that tells it which lines leave a dot
is one you have already met: `step`. For any state, try all four directions; each one that is not refused is a line
to a neighbour.

**Breadth-first search** (BFS) explores that drawing in rings. First every state one move from the start. Then every
state two moves away. Then three. It does this with a queue: take the oldest state off the front, work out its
neighbours, put the new ones on the back. Because it finishes each ring before starting the next, the first goal it
meets is as close to the start as any goal can be. That count of moves is the room's **par**. It is not a designer's
guess; it is the true fewest.

[Finding a path](design-paths.md#finding-a-path) uses the very same search to walk a monster through a maze. There
each dot is a square of the map. Here each dot is a whole arrangement of the room. The algorithm does not care.

### The visited set and the key

Walk left, then right, and you are back where you were. Without care the search would go round such loops for ever.
So every state it meets is written down in a **visited set**, and a state that is already there is dropped.

A set needs something simple to compare, and two state objects are never "equal" to JavaScript even when they hold
the same numbers. So each state is turned into a short piece of text, its **key**, by
[`keyOf`](open:stockroom/solver.js?find=export%20function%20keyOf):

```js
  return (tuck.y * 16 + tuck.x) + '/' + crates.sort(byNumber).join('.') + '/'
    + barrels.sort(byNumber).join('.') + '/' + fills.sort(byNumber).join('.');
```

A key looks like `34/21.38//`: Tuck on cell 34, crates on cells 21 and 38, no barrels, no filled holes. Turning a
state into a small value that stands for it is called **hashing**.

The `sort` is the fix from the bug story. Two states that *look* the same must get the same key. Crate A on 21 and
B on 38 is the same picture as B on 21 and A on 38, and sorting makes both read `21.38`. Leave the sort out and the
answer is still right, but the search does the same work many times over:

| Room | States searched | Without the sort | Without pruning |
|---|---|---|---|
| Top Shelf (3 crates) | 11,257 | 19,396 | 20,863 |
| Twin Tunnels (4 crates) | 25,949 | 30,591 | 28,358 |
| Double Lock (3 crates) | 37,411 | 70,259 | 37,813 |
| Last Orders (2 crates, 2 barrels) | 33,671 | 36,617 | 59,289 |

**Pruning** is the last column. A state where `isStuck` is true can never lead to a goal, so the search
[does not look beyond it](open:stockroom/solver.js?find=hopeless%3A%20do%20not%20explore%20further). Cutting off a
branch you can prove is useless is the cheapest speed-up a search can have.

### The loop itself

The search keeps [three lists side by side](open:stockroom/solver.js?find=Three%20lists%2C%20side%20by%20side):
`states`, `cameFrom` and `via`. State number `n` was reached from state number `cameFrom[n]` by the move `via[n]`.
`states` doubles as the queue: `head` is the next one to look at and new ones go on the end.

```js
      for (const dir of DIR_NAMES) {
        const r = step(level, from, dir);
        if (!r) continue;
        const key = keyOf(r.state);
        if (visited.has(key)) continue;          // been here by a path at least as short
        visited.add(key);
        if (isStuck(level, r.state)) continue;   // hopeless: do not explore further
        states.push(r.state);
        cameFrom.push(head);
        via.push(dir);
```

When a solved state turns up, the answer is read **backwards**: from the goal, follow `cameFrom` to the start,
collecting `via` on the way, then reverse the list. That is `pathTo`, four lines long.

The demo below is the same search on a room small enough to watch. Each square of the picture is one *position of
the crate*; it lights up when the search first reaches a state with the crate there.

```demo title="Breadth-first search you can watch"
// A restarts the search. PER_FRAME states are looked at each frame.
// Yellow number: the ring (moves from the start) being explored.
const PER_FRAME = 4;        // try 1 to see every step, 200 to see it finish at once
const ROWS = ["#########", "#.......#", "#.##.#..#", "#..c.#.x#", "#@.....##", "#########"];
const W9 = 9, DX = [0, 0, -1, 1], DY = [-1, 1, 0, 0], NAMES = "UDLR";
const at = (x, y) => ROWS[y][x];
let queue, head, seen, lit, done, depthNow;

function start() {
  queue = [{ tx: 1, ty: 4, cx: 3, cy: 3, depth: 0, path: "" }];
  head = 0; done = null; depthNow = 0;
  seen = new Set(["1,4,3,3"]);
  lit = {};
}

function step(s, d) {                     // the rule: a new state, or null
  const tx = s.tx + DX[d], ty = s.ty + DY[d];
  if (at(tx, ty) === "#") return null;
  let cx = s.cx, cy = s.cy;
  if (tx === cx && ty === cy) {
    cx += DX[d]; cy += DY[d];
    if (at(cx, cy) === "#") return null;
  }
  return { tx, ty, cx, cy, depth: s.depth + 1, path: s.path + NAMES[d] };
}

function update() {
  if (btnp("a") || !queue) start();
  for (let n = 0; n < PER_FRAME && !done && head < queue.length; n++) {
    const from = queue[head++];
    depthNow = from.depth;
    for (let d = 0; d < 4; d++) {
      const s = step(from, d);
      if (!s) continue;
      const key = s.tx + "," + s.ty + "," + s.cx + "," + s.cy;
      if (seen.has(key)) continue;        // the visited set
      seen.add(key);
      queue.push(s);
      lit[s.cy * W9 + s.cx] = true;
      if (at(s.cx, s.cy) === "x") { done = s; break; }
    }
  }
}

function draw() {
  cls(1);
  ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
    const c = ch === "#" ? 4 : lit[y * W9 + x] ? 7 : 3;
    rectfill(48 + x * 16, 30 + y * 16, 15, 15, ch === "x" ? 6 : c);
  }));
  rectfill(48 + 3 * 16 + 4, 30 + 3 * 16 + 4, 7, 7, 9);
  rectfill(48 + 1 * 16 + 4, 30 + 4 * 16 + 4, 7, 7, 12);
  print("STATES SEEN " + seen.size + "    RING " + depthNow, 6, 6, 6);
  print(done ? "PAR " + done.depth + ": " + done.path : "SEARCHING...   A: AGAIN", 6, 136, 2);
}
```

### Proving every room

`src/examples/stockroom-verify.js` loads the game exactly as built, takes out `rules.js`, `solver.js` and
`levels.js`, and runs the solver on all 36 rooms. It fails if any room has no answer, or if the par written in the
data is not the true fewest moves. It also plays each answer back through `step` and checks the result is solved, so
that the solver is not trusted blindly. All 36 rooms together are about 270,000 states and take under a second.

This only works because the thinking half uses no console functions. It is why `rules.js` has no `sfx()` in it, and
it is the last of the pay-offs from keeping the two halves apart.

### Hints without freezing

In the game the same search gives hints. But a hundred thousand states is far too much work for one frame. So
`makeSearch` does nothing until [`run(budget)`](open:stockroom/solver.js?find=function%20run%28budget%29) is called,
and each call looks at no more than `budget` states. `hint.js` calls it
[once a frame with a budget of 600](open:stockroom/hint.js?find=const%20PER_FRAME%20%3D%20600), which is about a
millisecond, and a "Thinking..." box blinks until the answer arrives. Spreading a long job across frames like this
is called **time-slicing**.

The answer is kept. If you then make the very move that was suggested, the rest of the path is still the shortest,
so the next hint is instant. [Any other move throws it away](open:stockroom/hint.js?find=export%20function%20hintMoved).

## The room chooser, medals and saving

Open `progress.js`. Only **one** thing is saved: the fewest moves used on each solved room, as one small object.
Everything else is worked out from that when it is needed: the medal (compare with par), whether a room is open (is
the one before it solved?), whether a world is open (are four of the six rooms in the one before solved?).

```js
export function medalFor(moves, par) {
  if (moves === undefined || moves === null) return 0;
  if (moves <= par) return 3;
  if (moves <= par + max(2, ceil(par * 0.2))) return 2;
  return 1;
}
```

Gold means you matched the solver. Silver allows a fifth more moves, and never fewer than two extra, so that on a
room with par 7 silver means "up to 9" and not "exactly 7 or nothing". Bronze is any solve at all.

Saving the least you can is a habit worth having; [Saving](design-worlds.md#saving) explains why. If medals were
saved too, then changing the medal rule or a room's par would leave old saves showing the wrong medal. Worked out
fresh each time, they cannot be wrong.

Needing four of six to open the next world, not all six, is about [Pacing](design-worlds.md#pacing). A player stuck
on one room can step round it and meet the next idea.

The medal is one 8 by 8 picture drawn with three palettes: gold, silver and bronze are palettes 9, 10 and 11, each a
copy of the HUD palette with two colours changed. The six worlds are the same trick at a larger size:
[`paintBoard`](open:stockroom/board.js?find=export%20function%20paintBoard) paints one set of floor and wall tiles
with the world's own palette.

## Scenes and the two pop-ups

`main.js` imports the five scene files and starts the title. Each scene file ends by hanging itself on a shared
object (`scenes.play = playScene;`) so that scenes can reach each other without importing each other. See
[Scenes: one game, several screens](design-loop.md#scenes-one-game-several-screens).

The pause box and the solved card are **not** scenes. The room should stay on screen behind them, so they are small
objects that the play scene draws on top and asks, each frame, "was anything chosen?". Their `update()` returns a
word like `"again"` or `"rooms"`, and [one function in `play.js`](open:stockroom/scenes/play.js?find=function%20leave)
decides what each word means. The pop-ups know nothing about rooms or scenes.

## Sound and music

Seventeen sound effects, one for every action, because in a game with no enemies the sounds are most of the feel:
a soft tick for a step, a low scrape for a push, a dull thump for a refused move, a rising hiss for a slide, a
two-note chime for a mark. Three tunes: `title`, `day shift` for worlds 1 to 3 and `late shift`, lower and in a minor
key, for worlds 4 to 6. The music stays on channels 0 to 3 so that an effect never cuts a hole in it. Open the Music
and SFX tabs to see and change them.

## Things to try

Each of these was tried while writing this page. They are in order of difficulty. Most can be done while the game is
running: see [Live editing](code-editor.md#live-editing).

### 1. Change how fast Tuck walks

In `view.js` change `const WALK = 2;` to `4`. Tuck now crosses a cell in 4 frames. Then try `1`. Notice that the
rules, the par and the solver do not change at all: only the picture did.

### 2. Break the buffer, then overdo it

In `input.js` set `const BUFFER = 3;` to `1` and tap three directions quickly: one is lost. Now set it to `12`, tap
wildly and let go. Tuck keeps walking. Three is not a magic number, but you can feel why it is near the right one.

### 3. Make silver kinder

In `progress.js`, in `medalFor`, change `ceil(par * 0.2)` to `ceil(par * 0.5)`. Open the room chooser: medals you
already have change at once, because they were never saved, only worked out.

### 4. Watch the solver think

In `hint.js`, inside `updateHint`, add this as the first line after the `if (!hint.busy)` line:

```js
  watch("states seen", hint.search.seen);
```

Open a late room, press the hint button and look at the Output panel. `watch()` is described under
[Debugging helpers](code-editor.md#debugging-helpers).

### 5. Design a room

Open `data/world1.json` and change the rows of "First Push" to a room of your own. Keep it inside 13 by 8, with one
`@` and as many `x` as `c`. To find its par, add two lines to `main.js`, an import at the top and a `log` at the end
of `init`:

```js
import { solve } from './solver.js';
import { parseLevel, levelDef } from './levels.js';
```

```js
  log("par is", solve(parseLevel(levelDef(0).def)).path.length);
```

If the Output panel shows an error about `path` being `null`, your room cannot be solved. Write the number into
`"par"`.

### 6. Any plate will do

In `rules.js`, `doorsOpen` returns `false` as soon as it finds a plate with nothing on it. Turn it round: return
`true` as soon as one plate **is** held down, and `false` at the end. Play "Both at Once" in the Vault: it is now much
easier. This is how a one-line rule change alters every room that uses it, and why the verify tool is run after
each one. (Its par is now wrong. The tool would tell you the new one.)

### 7. Count pushes as well as moves

Many push puzzles score pushes. In `rules.js`, in `step`, add `pushes` to the new state: where the new state is
built, write `{ things, moves: state.moves + 1, pushes: (state.pushes || 0) + (hit ? 1 : 0) }`. Then in
`scenes/play.js`, in `draw`, pass `state.moves + "/" + (state.pushes || 0)` to `drawTop` where it now passes
`state.moves`. Undo and restart already handle the new number, because they handle whole states. You wrote no undo
code.

### 8. Add a new kind of floor: teleport pads

Pick a character, say `T`. Three small changes:

1. In `data/legend.json` add `"T": "T-"` under `"chars"`.
2. In `levels.js`, in `parseLevel`, give the level a `pads` list beside `marks` and `plates`, and fill it:
   `if (floor === 'T') level.pads.push({ x, y });`
3. In `rules.js`, in `step`, just before `if (!hit) return out;`, send Tuck across:

```js
  if (terrain(level, tx, ty) === 'T' && level.pads.length === 2) {
    const other = level.pads[0].x === tx && level.pads[0].y === ty ? level.pads[1] : level.pads[0];
    if (!blockAt(state, other.x, other.y)) { things[0].x = other.x; things[0].y = other.y; }
  }
```

Put two `T` in a room. There is no picture for it yet, so it will look like floor; add
`T: T.PLATE` to `PICTURE` in `board.js` to borrow the plate's. Notice what you did **not** touch: undo, the hint,
the solver and the medal all work with the new floor, because all of them only ever call `step`.

## How I would take this further

- **Search faster.** Breadth-first search treats every move the same. Most moves are Tuck walking about, which does
  not change the puzzle. A solver that searches *pushes*, and uses a flood fill to find which pushes Tuck can reach,
  looks at far fewer states. After that comes **A\***, which needs a guess of how far each state is from solved (for
  example, the sum of each crate's distance to its nearest mark).
- **Better dead-end tests.** A crate against a wall with no mark along that wall is as lost as one in a corner. Each
  such test both prunes the search and lets the game say "Jammed!" sooner.
- **A level editor inside the game**: a cursor, a palette of characters, and the solver's verdict shown live.
- **Replays.** Save the list of directions for a best solve and play it back through `step`. This is where a list of
  moves earns its keep, alongside the list of states.

## What I would do differently

- The doors are decided **before** a move. It is one clear rule, but a player may be surprised that a barrel can
  roll off a plate and through the door that plate holds open. Deciding after the pushed block leaves its cell would
  match what the eye expects, at the cost of a slightly longer `step`.
- `play.js` is the longest file (212 lines) because feedback, judging and the three kinds of "jump to a state" all
  live there. The feedback function would be happier in a file of its own.
- Par counts moves, so a room's gold medal sometimes asks for a clever *walk*, not a clever idea. Counting pushes
  first and moves second would reward the thinking more.
- The harder rooms were tuned by a script that scores answers by pushes and turns. It finds hard rooms, but not
  always *interesting* ones. The best rooms in the game are still the ones drawn entirely by hand to make one point.
