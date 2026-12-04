# The Code tab

Games are written in JavaScript. The Code tab is a full editor: coloured syntax, bracket matching, automatic
indenting, find and replace, and hints for every console function.

## Files

A project's code is a set of files rather than one long scroll. They are listed under **Code** in the project
list on the left.

- **`main.js`** is where the game starts. It cannot be renamed or deleted.
- Press **+** next to *Code* to add a file. End the name in `.js` for code or `.json` for data.
  A slash makes a folder: `scenes/title.js`, `data/items.json`.
- Hover a file in the list for **✎ rename** and **× delete**.
- Open files appear as tabs above the editor. Each keeps its own cursor and its own undo history.
  Closing a tab does not delete the file.

A project can hold 64 files.

## Sharing between files

Files share things with JavaScript's own `export` and `import`:

```js
// actors/hero.js
export const hero = { x: 0, y: 0, hp: 20 };

export function hurtHero(amount) {
  hero.hp = max(0, hero.hp - amount);
}
```

```js
// main.js
import { hero, hurtHero } from './actors/hero.js';
```

Paths are relative to the file doing the importing: `./` is the same folder, `../` is one folder up.
A file runs the first time something imports it, and only once, so everything that imports `hero.js` gets
the same `hero`.

What works:

| You write | Notes |
|---|---|
| `export function f() {}` `export const x = 1` `export let n = 0` `export class C {}` | one name per `export` line |
| `export { a, b as c }` | export things declared earlier |
| `export default something` | one per file |
| `import { a, b as c } from './file.js'` | named imports |
| `import thing from './file.js'` | the default export |
| `import * as lib from './file.js'` | everything, as `lib.a`, `lib.b` |
| `import data from './data/items.json'` | a JSON file, already parsed |

Three things differ from JavaScript in a web page, because the console loads files itself:

1. **Imports are copies of the value at import time.** If a file does `export let score = 0` and later changes
   `score`, files that imported `{ score }` still see the old number. Share changing things through an object
   (`export const state = { score: 0 }`), or use `import * as game` and read `game.score`.
2. `export const a = 1, b = 2;` exports only `a`. Give each export its own line.
3. `import` and `export` lines must start at the beginning of a line (they almost always do).

Two files may import each other (a world scene that starts a battle, a battle that returns to the world),
as long as they only *use* each other inside functions, not while the file is first loading.

Every console function (`spr`, `btn`, `music`…) is available in every file without importing anything.

### `main.js` and the game loop

The console looks in `main.js` for `init`, `update` and `draw`. Write them as plain functions:

```js
import { title } from './scenes/title.js';

function init() { scene(title); }
```

With `scene()`, each part of the game (title, world, battle) can be an object in its own file with its own
`init`, `update` and `draw`. See [Making a bigger game](making-a-game.md).

## Hints

- **Autocomplete:** start typing a console function and a list appears with what each one does. Enter fills in
  its arguments; Tab jumps between them.
- **Hover** over a function name to see its guide and an example.
- **Inside the brackets** of a call, a small bar shows the arguments and highlights the one you are typing.
- The **Reference** panel under the game screen has the same guide, searchable.

## Errors

When the game stops, the **Output** panel shows:

- the **file and line** (click it to jump there; the line turns red),
- the browser's message,
- a plain-English hint when there is one ("Did you mean `player`?", an unclosed bracket, and so on).

The file with the problem is also marked red in the project list and in its tab. Syntax mistakes (a missing
bracket or quote) are caught when you press Run, before the game starts, and also point at the file and line.

## Live editing

While the game is running you can keep working on it, and the game follows along without starting over:
you stay in the same room, with the same score, and see the change on the screen a moment after you stop
typing. The **Live** button (the one with the lightning bolt) under the screen switches this on and off (it starts on, and is remembered).
Beside it a small word tells you what happened:

- **live**: the running game matches your code.
- **updated**: your change just went in.
- **waiting: main.js line 12**: the code cannot be used yet, usually because a line is half typed. The game
  carries on with the code from before until it is fixed; nothing stops and nothing is lost. Hover the words
  for the reason, or click them to go to the line (it is also marked in the editor).
- **went back: main.js line 12**: the change went in, but the game crashed on it within a couple of seconds
  (a misspelt name, say), so the console put the old code back and kept playing.

Saving (Ctrl/⌘ + S, or `:w` with Vim keys) puts the change in at once instead of after the short pause.
If the game is **paused**, the change still goes in and the frozen picture is drawn again with the new code,
so Pause, edit, Step is a good way to look closely at something.

Art, palettes, maps and animations are live too: paint a tile or a map square and it changes in the running
game. Only what *you* changed is copied in, so a door the game opened with `mset()` stays open. Songs,
instruments and sound effects are heard with their changes the next time they play.

**Tuning numbers.** Hold **Alt** and drag sideways on a number in the code, or scroll the mouse wheel over
it, and the number changes as you go, with the game following. Whole numbers move by 1 and decimals by their
last digit (`0.25` moves in steps of `0.01`); hold Shift as well for steps ten times bigger. It is the quickest
way to find the jump height or walking speed that feels right.

### What the game keeps

When a file changes, that file and every file that imports it are loaded again. Other files are left alone.
In a file that is loaded again:

| In your code | What happens |
|---|---|
| a function or class | always the new one |
| `let score = 0` that you did not touch | keeps the value it has now |
| `let score = 0` changed to `let score = 100` | takes the new value: you meant it |
| `const SPEED = 2` | always the new value (that is what settings are for) |
| a name that is new | starts fresh from the new code |
| `const hero = { x: 20, y: 30, speed: 2 }` | stays the *same object*, so every file that imported `hero` still shares it. Each property keeps the value it has now, unless you changed its starting value (`speed: 2` to `speed: 3`). Functions inside it are always the new ones. Lists made with `[...]` work the same way, as a whole. |

`init()` is **not** run again, and the scene, music, camera, palettes, tweens, particles and frame count all
carry on. To start from the beginning press **Restart** under the screen (the Run button changes its name
while the game is running) or Ctrl/⌘ + Enter.

### What it cannot do

Live editing swaps code under a game that is still moving, so there are edges. When something looks odd,
press **Restart**: that is always a clean start.

- **New variables that `init()` fills in are empty.** If you add `let coins;` and set it up in `init()`,
  it stays `undefined` until you restart, because `init()` does not run again. Give it a starting value on
  the same line (`let coins = []`) and it works straight away.
- **Things already made keep the code they were made with.** A function you stored somewhere while the game
  ran (a `.then(...)` on a tween, an `onHit: () => ...` put on an enemy by `init()`) is still the old
  function. Objects made by a top-level `const` line, and objects made from a `class`, do get the new
  functions.
- **The top of a reloaded file runs again.** Lines outside any function (`const pool = []` and the loop
  that fills it) run on every reload. That is how the rules above work, but anything else those lines do
  happens again too: a `log()` prints again, and a file that adds to a list living in *another* file adds a
  second time if that other file was not reloaded. `scene()`, `music()` and `say()` are ignored there
  during a reload so the game does not jump or restart its tune.
- **A starting value made by chance or by work is thrown away when the line is untouched.**
  `let seed = rnd(100)` keeps the seed it had. A list built by a loop that uses `rnd()` is different every
  time, so that one is taken new on each reload of its file.
- **`let [a, b] = ...` and `let { a, b } = ...` always start fresh**, and so do `Map`s, `Set`s and typed
  arrays made with `const`.
- **An endless loop is still endless.** `while (true) {}` typed into `update()` freezes the page the moment
  it goes live, as it would on Run.
- **A crash long after the edit is an ordinary crash.** The "went back" rescue only covers the first two
  seconds after a change.
- **Pixels and map squares the game changed are overwritten only where you paint.** If the game drew on a
  tile with `sset()` and you edit that same pixel, yours wins.
- Deleting or renaming a file that is still imported leaves the game on its old code ("waiting") until the
  import lines agree again.

Exported games and `play.html` have none of this: they run your files exactly as written.

## Keys

| Key | Does |
|---|---|
| Ctrl/⌘ + Enter | Run the game from the beginning (restart it if it is running) |
| Ctrl/⌘ + S | Save now (saving is automatic anyway), and put the change into the running game at once |
| Alt + drag, Alt + scroll on a number | Change the number, live |
| Ctrl/⌘ + F | Find and replace |
| Ctrl/⌘ + Z, Ctrl/⌘ + Shift + Z | Undo, redo (per file) |
| Ctrl/⌘ + / | Comment or uncomment the selected lines |
| Tab, Shift + Tab | Indent, outdent |
| Alt + ↑ / ↓ | Move the line up or down |
| Esc (on the game screen) | Stop the game |

## Debugging helpers

```js
log("picked up", item.name);     // a line in Output
watch("hp", hero.hp);            // a live value in Output; call it every frame
hitbox(hero.x, hero.y, 16, 16);  // an outline, only while "Show hitboxes" is ticked
```

**Pause** and **Step** under the screen freeze the game and move it one frame at a time.
The numbers beside them are frames per second and the milliseconds your `update` + `draw` took; stay under 16.

## Vim keys

If you know the Vim editor, tick **Vim keys in every code box** in **Settings → Fonts**, or press the **VIM** button at
the bottom right of the Code tab. Both are the same switch. It is remembered, and it applies everywhere you type code:
the Code tab, the example boxes in the Guide and the build-along lessons. In a lesson, Ctrl/⌘ + Enter still checks your step.

- You start in *normal* mode: `h` `j` `k` `l` move, `i` starts typing, `Esc` goes back to commands, `dd` deletes a line,
  `u` undoes, `/` searches, and so on.
- `:w` saves the project (and puts the change into the running game) and `:run` runs the game. Ctrl/⌘ + Enter still runs it too.
- Switching Vim keys on or off starts each file's undo history afresh.

If you have never used Vim, leave it off: the editor works like any ordinary text box without it.

## The minimap

Down the right-hand side of the code is the whole file in miniature: every line two pixels tall, in the same colours
as the code. The lighter band is the part you can see. Click or drag in the map to jump there. A line that stopped the
game has a mark at its left edge.

In a long file the map slides along as you scroll. When the editor is narrow the map hides itself to leave room for the
code. To switch it off, untick **Show the minimap** in **Settings → Fonts**.

## Making room

Drag the thin bars between the project list, the editors and the game screen to resize them. Double-click a bar to
put it back. The sizes are remembered in this browser.
