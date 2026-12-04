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

## Keys

| Key | Does |
|---|---|
| Ctrl/⌘ + Enter | Run the game |
| Ctrl/⌘ + S | Save now (saving is automatic anyway) |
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

If you know the Vim editor, press the **VIM** button at the bottom right of the Code tab. The button stays lit while
Vim keys are on, and the choice is remembered.

- You start in *normal* mode: `h` `j` `k` `l` move, `i` starts typing, `Esc` goes back to commands, `dd` deletes a line,
  `u` undoes, `/` searches, and so on.
- `:w` saves the project and `:run` runs the game. Ctrl/⌘ + Enter still runs it too.
- Switching Vim keys on or off starts each file's undo history afresh.

If you have never used Vim, leave it off: the editor works like any ordinary text box without it.

## Making room

Drag the thin bars between the project list, the editors and the game screen to resize them. Double-click a bar to
put it back. The sizes are remembered in this browser.
