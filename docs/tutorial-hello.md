# Tutorial: Hello, Advance

"Hello, Advance" is the smallest of the example games: one screen, a gardener, five berries. It is small on purpose. Every part of a
project shows up once, so by the end of this page you will have met all of them.

You do not need to know how to program. If you can read a recipe, you can read this game. We go slowly, a few lines at a time, and
say why each line is there.

## What you will learn

- The three functions every game has, `init()`, `update()` and `draw()`, and how three files share things.
- How to read the buttons and walk a character around.
- How walls work: a tick box in the Art tab and one call to `move()`.
- How to draw a map, a sprite and an animation, and why the order matters.
- How one drawing can wear three sets of colours.
- How to print words in two fonts, show the right button names, and play sounds by name.

## Open it and play

1. Choose **Project → Example games** and pick **Hello, Advance**. It opens as a project of your own, so nothing you do can break
   the original. Opening the example again gives you a fresh copy.
2. Press **Run**, then click the game screen so it has the keyboard. Walk around, pick the five berries, change outfit, pause.

| What | Keyboard | Gamepad |
|---|---|---|
| Walk | arrow keys | D-pad or left stick |
| Change outfit | A and S | L and R |
| Pause and carry on | Enter | START |
| Plant new berries (once you have all five) | Z | A |

The mouse is not used. The bottom-right corner of the game shows `KEYBOARD` or `GAMEPAD`, whichever you touched last, and the hints
along the bottom change their words to match.

## A map of the project

Everything below is in the project list on the left of the workshop; click any of it to open it. **Code**, three files:

| File | Its job |
|---|---|
| `main.js` | The game loop, and the berries |
| `player.js` | The gardener: moving, bumping into things, the animation, the outfits |
| `hud.js` | The words on top of the game (the "HUD", short for heads-up display): two bars, the score, the message boxes |

**Tiles.** A *tile* is an 8 × 8 pixel square on the tile sheet, and each has a number. Tile 0 is left blank because on a map it
means "nothing here". The sheet is 32 tiles wide, so the tile under tile 32 is tile 64.

| Tile | What it is | Palette | Solid? |
|---|---|---|---|
| 1, 2, 3, 4 | grass: plain, with tufts, with a pink flower, with a yellow flower | 0 | |
| 5 | sandy path | 0 | |
| 6 | hedge | 0 | yes |
| 7, 8 | pond water, and water with a sparkle | 0 | yes |
| 9, 10, 11 | pond corner, top edge, left edge (flipped on the map to make the other sides) | 0 | yes |
| 12 | stone | 0 | yes |
| 32, 34 | gardener, step 1 and step 2. Each is 16 × 16: tile 32 with 33, 64 and 65; tile 34 with 35, 66 and 67 | 1 | |
| 36 | berry | 0 | |

**Animations.** One, called `walk`: 2 × 2 tiles, two pictures (tiles 32 and 34), each shown for 10 game frames.

**Palettes.** A *palette* is a set of 16 colours. A drawing does not store colours; it stores *slot* numbers from 0 to 15, and the
palette says which colour each slot shows. Slot 0 is always see-through.

| Palette | Used for | Slots worth knowing |
|---|---|---|
| 0 | the garden and the HUD | 1 dark ink, 2 cream, 4 grass, 5 dark grass, 9 light water, 12 yellow, 15 berry red |
| 1, 2, 3 | the outfits BERRY, SKY and MOSS | 3 hair, 4 shirt (red, blue or green), 5 shirt shade, 6 trousers |

**Maps.** One, called `garden`, 30 × 20 tiles: exactly one screen (240 × 160 pixels). Only **layer 0** has anything on it: grass,
two paths, a hedge all round, the pond and four stones.

**Music and sound effects:**

| Kind | Number and name | What it is |
|---|---|---|
| Instruments | 0 `music box`, 1 `warm bass` | a thin pulse wave that fades quickly; a soft drawn wave |
| Instruments | 2 `tick`, 3 `blip` | a tiny burst of noise used as a drum; a rounder pulse for button sounds |
| Song | 0 `garden` | patterns 0 then 1, at 96 beats a minute, repeating. Channel 0 tune, 1 bass, 2 tick |
| Sound effects | 0 `pick`, 3 `all found` | a berry picked, and the last berry (both music box) |
| Sound effects | 1 `swap`, 2 `pause` | outfit changed, pause on or off (both blip) |

## The walk-through

Open `main.js` in the **Code** tab and follow along.
### Step 1: three functions and three files
The console looks in `main.js` for three functions and calls them for you. `init()` runs once, when you press Run. `update()` runs
60 times a second: rules and buttons go here. `draw()` runs straight after each update and paints the whole screen again from
nothing. That is the whole machine: change some numbers, repaint, 60 times a second. Each round is called a *frame*.

The first real lines of `main.js` are these:
```js
import { player, updatePlayer, drawPlayer } from './player.js';
import { drawHud, drawAllFound, drawPause } from './hud.js';
```
A file keeps everything to itself unless it says `export` in front of a thing. Another file can then ask for it by name with
`import`. The `./` means "in the same folder". The console's own functions (`spr`, `btn`, `music` and the rest) need no import; they
work in every file.
### Step 2: what the game remembers, and starting up
```js
const BERRY = 36;           // the berry's tile number in the ART tab
```
```js
const game = { berries: [], found: 0, total: 5, paused: false };
```
`BERRY` is a name for the number 36. A bare `36` would work, but a name says what the number means, and there is only one place to
change it. `game` is an *object*: a labelled box of values. Keeping them in one box matters later, because `main.js` hands the whole
box to `hud.js` so the HUD can read the score.
```js
function init() {
  music("garden");          // a song from the MUSIC tab, by name
  plant();
}
```
Two things happen once: the tune starts and the berries are planted. `music("garden")` finds the song by the name it has in the
Music tab. If you rename the song there, change the name here too.

> **In the editors:** open the **Music** tab. The song bar shows the name `garden` and the tempo 96; the two blocks are patterns 0
> and 1. Click a lane to see that channel's notes. See [Music and sound effects](music-editor.md).

### Step 3: planting the berries
`SPOTS`, near the top of the file, is a list of twelve places a berry may grow, each a pair: tiles across, tiles down. They were
chosen by looking at the map for squares of open grass.
```js
function plant() {
  const spots = SPOTS.slice();
  game.berries = [];
  game.found = 0;
  for (let i = 0; i < game.total; i++) {
    const [tx, ty] = spots.splice(rndi(spots.length), 1)[0];   // take one spot out of the list
    game.berries.push({ x: tx * 8, y: ty * 8, got: false });
  }
}
```
Read it as a recipe. `SPOTS.slice()` makes a copy of the list, so the original stays whole for next time. The loop runs five times.
`rndi(spots.length)` is a random whole number, and `splice` removes that spot from the copy, so no square is picked twice. Tiles are
8 pixels, so `tx * 8` turns tiles into pixels. Each berry becomes a little object with a place and a `got` flag.

> **In the editors:** open the **Maps** tab and move the pointer over the garden. The bottom line shows which cell you are over.
> Cell 4, 5 is the first spot in the list.

### Step 4: the main loop, and pausing
```js
function update() {
  if (btnp("start")) {
    game.paused = !game.paused;
    sfx("pause");
    musicvol(game.paused ? 0.3 : 1);   // turn the tune down while paused
  }
  if (game.paused) return;             // nothing moves while paused

  updatePlayer();
```
There are two ways to ask about a button. `btn("left")` is true for as long as it is held. `btnp("start")` is true only on the one
frame it goes down. Use `btnp` for things that should happen once per press: if pause used `btn`, holding Enter for half a second
would flip it thirty times.

`!game.paused` means "the opposite of paused". `return` leaves the function early, and that is the whole pause feature: nothing
below that line runs, so nothing moves. Drawing still happens, because `draw()` is separate.
### Step 5: walking
Now open `player.js`. The gardener is one object:
```js
export const player = { x: 115, y: 100, w: 10, h: 6, flip: false, moving: false, outfit: 0 };
```
`x` and `y` are a position in pixels from the top-left corner of the screen. `w` and `h` are a width and height: together they
describe a small box, 10 wide and 6 tall.
```js
  let dx = 0, dy = 0;
  if (btn("left")) dx -= 1;
  if (btn("right")) dx += 1;
  if (btn("up")) dy -= 1;
  if (btn("down")) dy += 1;
```
`dx` and `dy` are "how far to move this frame", sideways and up-down. Each held direction nudges one of them. Up is *minus* because
y counts downward from the top of the screen. Why not just write `player.x -= 1`? Because this way left and right held together give
-1 + 1 = 0, and because the next line wants both numbers at once.
### Step 6: bumping into things
```js
  move(player, dx, dy);
```
This one line is all the collision in the game. `move()` slides the box by `dx`, `dy`, one pixel at a time, and stops just before
any tile marked *solid*. It moves sideways first and then up-down, so walking diagonally into a hedge slides you along it. Solid is
not code. It is a tick box on the tile.

> **In the editors:** open the **Art** tab, click tile 6 (the hedge) on the sheet, and look at the **Tiles** page on the right.
> Under **Flags**, **0 · solid (walls)** is ticked. Click tile 5, the path: not ticked. See [Art](art-editor.md).

The box is only 10 × 6 pixels, around the gardener's *feet*, though the drawing is 16 × 16. That is deliberate. Seen from above, a
person standing just below a hedge has their head in front of it. A feet-sized box lets the head overlap the hedge, and the picture
looks right.
### Step 7: facing and outfits
```js
  player.moving = dx !== 0 || dy !== 0;
  if (dx !== 0) player.flip = dx < 0;        // face the way we walk
```
`!==` means "is not" and `||` means "or", so `moving` is true when either number is not zero. The facing only changes when you move
sideways, so walking up or down keeps the way you last faced. L and R call `wear()` with the outfit number plus or minus one:
```js
  player.outfit = (n + OUTFITS.length) % OUTFITS.length;   // wrap around at both ends
```
There are three outfits, numbered 0, 1 and 2. The `%` sign gives the remainder after dividing, which makes a number go round in a
circle: 3 becomes 0. Adding the length first handles the other end: -1 becomes 2.
### Step 8: picking a berry
Back in `main.js`, after `updatePlayer()`:
```js
  for (const b of game.berries) {
    // The berry is 8x8; the gardener's body is a box around the feet.
    if (!b.got && overlap(b, { x: player.x - 1, y: player.y - 8, w: 12, h: 14 })) {
      b.got = true;
      game.found++;
      sfx(game.found === game.total ? "all found" : "pick");   // sounds from the SFX tab
      burst(b.x + 4, b.y + 4, [2, 12, 15], 14);                // sparks: cream, yellow, then red
    }
  }
  if (game.found === game.total && btnp("a")) plant();
```
`overlap(a, b)` answers "are these two boxes touching?". A box with no `w` and `h` counts as 8 × 8, just right for a berry. The
second box is *not* the feet box: it is a bigger one, 12 × 14, reaching up over the body. Walls should be judged by the feet, but a
berry should be picked when any part of the gardener touches it. Different questions, different boxes.

`a ? b : c` means "if a, then b, otherwise c", so the last berry plays `"all found"` and the others `"pick"`. `burst()` throws 14
sparks from the middle of the berry; the list is their colours as they fade.

> **In the editors:** open **Sound effects** and click `pick`. The **Pitch** graph climbs over five steps; that climb is why it
> sounds cheerful. Press **Play** to hear it.

### Step 9: drawing, back to front
```js
function draw() {
  cls(4);
  layer(0);                 // the garden, made in the MAPS tab (it only uses layer 0)

  for (const b of game.berries) {
    if (b.got) continue;
    const bob = sin(t() * 4 + b.x) * 1.5;    // each berry bobs gently, a little out of step
    spr(BERRY, b.x, b.y + bob);
  }
  drawPlayer();
  particles();              // draw the sparks now, so the HUD ends up on top of them

  drawHud(game);
  if (game.found === game.total) drawAllFound();
  if (game.paused) drawPause();
}
```
Drawing works like paint: whatever you draw later covers what was there. So the back of the picture comes first. `cls(4)` wipes the
screen with colour 4, grass green. `layer(0)` draws the whole map. Then the berries with `spr(tile, x, y)` (`continue` skips the
picked ones), the gardener on top of them, the sparks, and last the HUD and message boxes. Left alone, sparks are drawn after
everything, over the HUD; calling `particles()` chooses the moment.

The bobbing: `t()` is seconds since the game started and `sin()` glides smoothly between -1 and 1. Multiply by 1.5 and the berry
drifts a pixel and a half up and down. Adding `b.x` inside gives each berry a different starting point, so they do not all bob
together like a chorus line.
### Step 10: drawing the gardener
```js
export function drawPlayer() {
  // a small shadow under the feet (colour 5 is the dark grass green)
  rectfill(player.x, player.y + 4, 10, 2, 5);
  rectfill(player.x + 1, player.y + 6, 8, 1, 5);

  // The picture is 16x16, so it starts 3 pixels left of and 10 above the feet box.
  const opts = { flipX: player.flip, pal: OUTFITS[player.outfit].pal };
  if (!player.moving) opts.frame = 0;        // standing still: hold the first picture
  aspr("walk", player.x - 3, player.y - 10, opts);
}
```
`rectfill(x, y, w, h, colour)` is a filled box; two of them make a soft shadow. `aspr("walk", x, y, opts)` draws whichever picture
of the `walk` animation is due right now. The extras in `opts`:

- `flipX` mirrors the drawing, so one picture facing right also serves for facing left.
- `pal` draws it with another palette. This is the whole outfit feature: same slots, different colours.
- `frame: 0` freezes it on the first picture. It is only added when standing still.

> **In the editors:** in the **Art** tab open the **Animations** page and click `walk`; the **Preview** plays it. Then, with tile 32
> picked, click palettes 2 and 3 under **Palettes**: the note says you are only *trying* the palette, and the gardener changes
> clothes.

### Step 11: the HUD
Open `hud.js`.
```js
  camera();                                   // this game never scrolls, but a HUD should always start like this

  // top bar: the title in the big font, the score on the right
  rectfill(0, 0, W, 16, 1);
  print("Hello, Advance!", 6, 4, 2, { font: "big" });
  spr(36, 196, 4);                            // the berry tile works as an icon too
  print(game.found + "/" + game.total, 208, 4, 12, { font: "big" });
```
`print(text, x, y, colour, opts)` writes words. The console has two fonts: `"big"` has lowercase and is easy to read; `"small"` is
capitals only and fits a lot on a line. `W` is the screen width, 240. The `+` between a number and some text glues them together, so
the score reads `3/5`.
```js
  print("{DPAD} WALK  {L}/{R} OUTFIT  {START} PAUSE", 4, 147, 2, { font: "small" });
```
Words in curly brackets are swapped for the right name as the text is printed: `{DPAD}` becomes `ARROWS` on a keyboard and `D-PAD`
on a gamepad. You never have to ask which one the player is holding.
```js
  print(device, W - 4 - textw(device, { font: "small" }), 154, 12, { font: "small" });
```
`textw()` measures how wide some text will be. Start at the right edge, step back 4 pixels and the width of the word, and it sits
flush against the right side whatever it says. Centring is the same idea: `(W - textw(title)) / 2`. The message boxes are made by
one helper, `box()`, which calls `panel()` for the frame and prints two centred lines. Sound is five calls in the whole game:
`music("garden")`, `musicvol()`, and `sfx()` with four names. Everything else about the sound lives in the Music and Sound effects
tabs; the code only says *when*. Nothing is saved between visits. Exercise 6 adds that.

## Common mistakes

- **A name that does not match.** `sfx("Pick")` is not `sfx("pick")`. Names must match the editor exactly, capitals included. The
  game stops and the Output panel lists the names the project does have.
- **Forgetting `export`.** If `main.js` imports something that `player.js` never exported, the game stops with a message naming the
  file.
- **Using `btn` where you meant `btnp`.** The sign is something flickering or happening many times per press.
- **Mixing up tiles and pixels.** Maps count in tiles, the screen in pixels. Multiply by 8 to go from tiles to pixels. A berry spot
  must also be open grass: one on the pond can never be reached.

## Try it

Each exercise is a little harder than the last. Press Run after every change. If something breaks, read the Output panel. Ctrl/⌘ + Z
undoes your typing, and a fresh copy of the example is always one menu away.
### 1. Your own title, and more berries
Make the top bar say your own name for the game, and make there be eight berries to find.

**Hint:** one `print` in `hud.js` (keep it short: the berry icon is at x = 196), and `total: 5` in `main.js`. There are twelve
spots, so anything up to 12 works. What happens with 13? Try it and read the message.
### 2. Run with B
Hold B (the X key) to walk twice as fast.

**Hint:** multiply `dx` and `dy` before they reach `move()`. In `player.js`, replace the `move` line:
```js
  const speed = btn("b") ? 2 : 1;
  move(player, dx * speed, dy * speed);
```
A follow-up: walking diagonally covers more ground than walking straight. Use `dx !== 0 && dy !== 0 ? 0.7 : 1` as the speed to even
it out. `move()` is happy with parts of a pixel.
### 3. A new stone, no code
Put a fifth stone on the path, then make a gap in the hedge.

**Hint:** all in the **Maps** tab. Pick tile 12 and stamp it; it blocks you at once because tile 12 is already solid. For the gap,
stamp grass (tile 1) over a hedge cell. What does the game do when you walk out through it?
### 4. A fourth outfit
Add an outfit called PLUM with a purple shirt.

**Hint:** an outfit is a palette plus one line in `OUTFITS`. Make palette 4 in the Art tab (**Copy palette … onto…**, then change
slots 4 and 5), or build it in code as below. `copypal(from, to)` copies a palette; `setpal(palette, slot, r, g, b)` changes one
colour, with red, green and blue each from 0 to 31. In `main.js`, inside `init()`:
```js
  copypal(1, 4);              // palette 4 starts as a copy of the BERRY outfit
  setpal(4, 4, 20, 8, 24);    // slot 4, the shirt: plum
  setpal(4, 5, 14, 5, 18);    // slot 5, its shade
```
In `player.js`, add a line to the `OUTFITS` list:
```js
  { name: "PLUM", pal: 4 },
```
The puff of colour when you change already works, because `wear()` reads the shirt colour from the outfit's palette.
### 5. A clock
Show how many seconds the hunt has taken. It should stop on the last berry and start from zero when you plant more.

**Hint:** count frames in the `game` object and divide by 60 when you print. In `main.js`, the `game` line becomes:
```js
const game = { berries: [], found: 0, total: 5, paused: false, time: 0, best: 0 };
```
In `plant()`, next to `game.found = 0;`, add the first line below. In `update()`, just above `updatePlayer();` (so it also stops
while paused), add the second:
```js
  game.time = 0;
```
```js
  if (game.found < game.total) game.time++;   // the clock stops when the last berry is picked
```
In `hud.js`, in `drawHud()`, after the score is printed:
```js
  print("TIME " + flr(game.time / 60), 120, 2, 2, { font: "small" });
  if (game.best) print("BEST " + flr(game.best / 60), 120, 9, 12, { font: "small" });
```
`flr()` rounds down. The `best` parts do nothing yet; the next exercise fills them in.
### 6. Remember the best time
Keep the fastest hunt, even after the page is closed.

**Hint:** `save(key, value)` keeps a value in the player's browser; `load(key, fallback)` gets it back, or gives the fallback if
nothing was saved yet. Building on exercise 5, add the first line to `init()`, and the rest inside the berry `if` in `update()`,
after the `burst(...)` line:
```js
  game.best = load("best", 0);   // 0 means "no best time yet"
```
```js
      if (game.found === game.total && (game.best === 0 || game.time < game.best)) {
        game.best = game.time;
        save("best", game.best);
      }
```
Stop the game and run it again: the best time is still there.
### 7. A new file: the bee
Add a bee that circles the pond. If it bumps into you while you carry berries, you drop one: it goes back where it grew.

**Hint:** give the bee its own file, as the gardener has: an object, an update function and a draw function, called from `main.js`.
`cos()` and `sin()` of the same growing angle move a point round a circle. Press **+** next to *Code* in the project list, name the
file `bee.js`, and put this in it:
```js
// bee.js: a bee that circles the pond. Bump into it and you drop a berry.

import { player } from './player.js';

export const bee = { x: 0, y: 0, w: 6, h: 4, angle: 0, rest: 0 };

export function updateBee(game) {
  // cos and sin together walk a point round a circle (here a squashed one)
  bee.angle += 0.02;
  bee.x = 177 + cos(bee.angle) * 44;
  bee.y = 58 + sin(bee.angle) * 34;

  if (bee.rest > 0) { bee.rest--; return; }       // just stung: give the gardener a moment
  const body = { x: player.x - 1, y: player.y - 8, w: 12, h: 14 };
  if (game.found > 0 && game.found < game.total && overlap(bee, body)) {
    const b = game.berries.find((b) => b.got);    // the first berry already picked...
    b.got = false;                                // ...goes back where it grew
    game.found--;
    bee.rest = 90;
    sfx("pause");
    shake(2, 8);
  }
}

export function drawBee() {
  const y = bee.y + sin(t() * 20);                // a quick little buzz up and down
  rectfill(bee.x, y, 6, 4, 12);                   // yellow body
  rectfill(bee.x + 2, y, 1, 4, 1);                // two dark stripes
  rectfill(bee.x + 4, y, 1, 4, 1);
  pset(bee.x + 1, y - 1, 2);                      // cream wings
  pset(bee.x + 3, y - 1, 2);
}
```
Then three small additions to `main.js`: an import under the other two, a call in `update()` after `updatePlayer();`, and a call in
`draw()` after `drawPlayer();`.
```js
import { bee, updateBee, drawBee } from './bee.js';
```
```js
  updateBee(game);
```
```js
  drawBee();
```
The bee is drawn with boxes and dots, which needs no art. For a proper one, draw it on an empty tile in the Art tab (tile 37 is
free) and swap the drawing lines for `spr(37, bee.x, y)`.

## Where next

- [Tutorial: Firefly Jar](tutorial-firefly.md): the mouse, and colours that change while you play.
- [Tutorial: Skyline Courier](tutorial-skyline.md): scrolling, jumping, scenes and a saved best time.
- [API reference](api-reference.md): every function used here, with examples.
