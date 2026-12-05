# Getting started

Retronium Advance is a small games console that lives in a web page, together with everything you need to make
games for it: a code editor, a pixel-art editor, a map editor, a music editor and a sound-effect editor.
There is nothing to install and no account: open the page and start.

> **The best first thing to do:** [Build along: Acorn Rush](build-acorn-rush.md). You make a whole small game in 16 short
> steps, typing into a box beside the text while the game runs and changes on the console. No experience needed.
> [Lily Leap](build-lily-leap.md) is a shorter one about jumping.

The first time you open the workshop, a **Welcome** window offers three ways in: start that lesson, play the small
game that is already on the console, or start an empty project. **Project → Where to start…** brings it back.

## A look around

The workshop has three columns.

- **Left: the project.** Everything in your game: code files, the tile sheet and animations, maps, songs,
  instruments and sound effects. Click anything to open it.
- **Middle: the editors.** Five tabs: **Code**, **Art**, **Maps**, **Music** and **Sound effects**, and next to
  them the **Guide**: this manual, which you can read while the game screen stays in view.
- **Right: the console.** The game screen, with **Run**, **Stop**, **Pause** and **Step** under it, and three
  panels: **Output** (errors and messages), **Controls** (which key is which button) and **Reference**
  (every function you can call, searchable).

Your work is saved in this browser automatically, a moment after every change. The top bar shows "Saved" when it is.

> Projects live in your browser's storage. Clearing site data removes them, so every so often use
> **Project → Save a project file** to download a backup. See [Project files](project-files.md).

The strip under the game screen shows what the game is being told: which device spoke last (keys, gamepad or mouse)
and which buttons are held. Its lights are buttons too, so you can click them. With a gamepad plugged in,
START runs the game. **Settings** (top right) changes the theme, colours, fonts and the screen's frame; see
[Themes and settings](settings.md). The trophy cup beside it counts your trophies.

Drag the thin bars between the three columns to resize them (double-click a bar to put it back).

## Reading the Guide

The **Guide** tab opens this manual in the middle column, beside the console.
The list of pages is on the left; click a group's title to fold it away. The search box looks through page
titles and headings. **←** and **→** above the page go back and forward, and the Guide remembers the page you
were on and how far you had read. In a narrow window the list hides behind **☰ Pages**.

Some pages have a box marked **Try it**. It holds a whole small game that you can change:

- **Run on the console** plays it on the game screen. Your own project is not touched or saved over;
  the normal **Run** button plays your game again.
- While it runs, anything you type in the box changes the game straight away. If the code has a mistake,
  the box says what is wrong and on which line; fix it and the game starts again.
- **Stop** ends it, **Reset** puts back the code as the page has it, and **Keep as a project** makes a new
  project of your own that starts with that code.

Links that look like a small blue tag, such as "see it in Skyline Courier", open one of the example games in
the **Code** tab with the line in question selected. The example opens as a project of your own (if you
opened it before, your copy is used again). Click the **Guide** tab to come back to where you were reading.

The same pages can be read on their own at `docs.html`, without the console; there the demos are shown as
plain code with a link back to the workshop. `index.html#guide/console-spec` opens the workshop straight on a page.

## Play something first

Choose **Project → Example games…** and pick one. It opens as a project of your own. Press **Run** (or
Ctrl/⌘ + Enter), then **click the game screen** so it has the keyboard.

| Button | Key |
|---|---|
| D-pad | arrow keys |
| A, B | Z, X |
| L, R | A, S |
| Start, Select | Enter, Shift |

A gamepad works too: press any button on it. **Esc** stops the game.

Every example is meant to be read and changed. [The example games](examples.md) says what each one teaches.

## Your first game

Choose **Project → New project…** and give it a name. You get one file, `main.js`:

```js
let x = 120, y = 80;

function init() {
  font("big");
}

function update() {
  if (btn("left")) x -= 1;
  if (btn("right")) x += 1;
  if (btn("up")) y -= 1;
  if (btn("down")) y += 1;
  if (btnp("a")) sound(0, "C5", 0.1);
}

function draw() {
  cls(10);
  print("Hello, Advance!", 78, 30, 2);
  circfill(x, y, 8, 6);
}
```

The console calls three functions that you write:

- `init()` runs once when the game starts.
- `update()` runs 60 times a second. Read the buttons and move things here.
- `draw()` runs after each update. Clear the screen and draw everything, back to front.

Press **Run**. Move the dot with the arrow keys; Z beeps.

Leave it running and change `cls(10)` to `cls(3)`: the background changes a moment later, without starting
over. That is [live editing](code-editor.md#live-editing): while a game runs, changes to its code, art and maps
show up at once. **Restart** under the screen starts it from the beginning.

### Draw a character

1. Open the **Art** tab. Tile 0 means "empty" on maps, so start at tile 1: click it on the sheet.
   To make a 16 × 16 character, drag across a 2 × 2 block of tiles.
2. Pick a colour from the palette and draw. The **In code:** line under your drawing shows the code for what you selected,
   something like `spr(1, x, y, { w: 2, h: 2 })`.
3. Back in **Code**, swap the circle for your sprite:

```js
function draw() {
  cls(10);
  spr(1, x, y, { w: 2, h: 2 });
}
```

### Build a room

1. Draw a floor tile and a wall tile in **Art**. Select the wall tile and on the **Tiles** page tick the flag **0 · solid (walls)**.
2. Open **Maps**. Pick a tile on the right and paint on the map. Layer 0 is the bottom layer.
3. Draw the map and let the walls stop you:

```js
const hero = { x: 40, y: 40, w: 16, h: 16 };

function update() {
  let dx = 0, dy = 0;
  if (btn("left")) dx = -1;
  if (btn("right")) dx = 1;
  if (btn("up")) dy = -1;
  if (btn("down")) dy = 1;
  move(hero, dx, dy);              // stops at solid tiles
}

function draw() {
  cls(0);
  camera(hero.x - 112, hero.y - 72);   // keep the hero in the middle
  map();                               // all four layers
  spr(1, hero.x, hero.y, { w: 2, h: 2 });
  camera();                            // back to normal for the HUD
  print("ARROWS TO WALK", 4, 4, 2);
}
```

### Add sound

- In **Sound effects**, pick a slot, press a preset such as **Coin** (it names the slot `coin` for you). Then `sfx("coin")` plays it.
- In **Music**, place a few notes in the piano roll, name the song `theme`, and call `music("theme")` in `init()`.

### Split the code into files

When `main.js` gets long, press **+** next to *Code* in the project list and add `hero.js`:

```js
// hero.js
export const hero = { x: 40, y: 40, w: 16, h: 16 };

export function moveHero() {
  let dx = 0, dy = 0;
  if (btn("left")) dx = -1;
  if (btn("right")) dx = 1;
  if (btn("up")) dy = -1;
  if (btn("down")) dy = 1;
  move(hero, dx, dy);
}
```

```js
// main.js
import { hero, moveHero } from './hero.js';

function update() { moveHero(); }
```

[Code](code-editor.md) explains files and imports; [Making a bigger game](making-a-game.md) shows a layout that
scales to a full role-playing game.

## When something goes wrong

If the game stops, the **Output** panel says what happened, in which **file** and on which **line**, with a
plain-English hint. Click the file name to jump there; the line is highlighted in red. Fix it and press Run again.

- `log("hp", hp)` prints a message in Output.
- `watch("hp", hp)` shows a value that updates live while the game runs.
- **Pause** freezes the game; **Step** (the small button beside it, an arrow against a bar) moves it forward one
  frame at a time.

## Where next

- [The example games](examples.md): fifteen games to take apart.
- [Game design](design-index.md): how games work underneath. The loop, the maths and the physics, a jump worked out from first
  principles, collisions, game feel, cameras, enemies and level building, with about a hundred small demos you can run on the
  console and change as you read.
- [Console specification](console-spec.md): what the machine can do.
- [API reference](api-reference.md): every function, with examples.
- [Putting it on the web](deploying.md): share a finished game, or host the whole workshop.
