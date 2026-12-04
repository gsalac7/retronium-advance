# Editor tutorial: Build a level

A level is a picture made of other pictures. You draw a handful of small tiles once, then stamp them onto a grid hundreds of
times, like laying a floor. This lesson builds two small levels that way in [the Maps tab](open:tab/maps): a side-on platformer
room with spikes and scrolling hills, and a top-down garden with trees you can walk behind. Then it writes the few lines of code
that let a hero walk around in each.

Along the way it covers what makes a good set of tiles, what the four layers are for, and how a tile tells the game "you cannot
walk through me" or "I hurt".

For what each control does on its own, see the reference page, [The Maps tab](map-editor.md). This page is the follow-along.

## What you need first

This lesson carries on from [Draw your first character](tutorial-art.md). Open the project you made there. It should have:

- **tile 2**, grass, and **tile 3**, brick, with brick ticked as **0 · solid (walls)**;
- the hero, and the two animations `hero walk` and `hero idle`.

If you skipped that lesson you can still follow along. Draw any two tiles in squares 2 and 3 of the tile sheet, tick
**0 · solid (walls)** for tile 3, and wherever the code below says `aspr(...)` use `spr(2, hero.x, hero.y)` instead.

## Some words

- A **map** is a grid of **cells**. Each cell shows one tile, so a cell is 8 × 8 pixels.
- The screen is 240 × 160 pixels: **30 cells across and 20 down**. A map can be bigger than the screen, up to 256 × 256 cells,
  and the game then scrolls around it. A project holds up to 16 maps.
- Every map has **four layers**, numbered 0 to 3. Think of four sheets of clear plastic in a stack, each with its own grid.
  Layer 0 is at the back.
- **Tile 0 means "nothing here".** An empty cell is see-through, so the layers behind show through it.
- A **flag** is an on/off note on a tile that code can read. Each tile has eight, numbered 0 to 7.

## Part 1: A set of tiles

The tiles a level is built from are called a **tile set**. Before drawing more, it helps to know what a good one looks like.

- **Small.** A whole level can come from ten tiles. Fewer tiles means a level that looks like one place, and less to draw.
- **Each tile has a job.** Ground to stand on. Wall to stop you. Danger. Decoration. Background. If you cannot say what a tile is
  for, the player cannot either.
- **Things you can touch look different from things you cannot.** Bright, outlined and detailed means "this matters". Dim, flat
  and pale means "this is scenery". Players learn that rule in seconds and trust it for the whole game, so never break it.
- **Edges and ends.** A platform needs a tile for its end. Draw one end and let the editor mirror it for the other.
- **Bigger things are several tiles.** A tree is four tiles in a 2 × 2 block. The editor can stamp the block in one go.

We need five more drawings. Open [the Art tab](open:tab/art). All of these use palette 0, so each time just click the square on
the tile sheet and draw. In the charts `.` is empty, a digit is that colour slot, and letters carry on from 9: `a` is slot 10 and
`d` is slot 13.

### Step 1: Spikes, and a flag of your own

Click the fifth square of the top row, **Tile 4**. Slot 3 is grey and slot 2 is cream, for the glint on the tips.

```
........
........
..2...2.
..3...3.
.233.233
.333.333
23332333
33333333
```

Now open the **Tiles** page under the tile sheet and, under **Flags**, tick **1**. Leave **0 · solid (walls)** unticked.

Flag 0 is the only flag the console understands by itself: it means "solid". Flags 1 to 7 mean whatever you decide. In this
project we decide that **flag 1 means "this hurts"**. The spikes are not solid, because the hero has to be able to touch them to
be hurt by them.

### Step 2: Far hills

Two tiles for the background. They are one flat dark blue (slot 10) with no outline and no detail, because they are scenery and
must not be mistaken for something to stand on.

Click **Tile 5**. Press **F** for **Fill**, click slot 10, click the drawing. Done: a plain blue square.

Click **Tile 6** and draw a bump:

```
........
........
...aa...
..aaaa..
.aaaaaa.
aaaaaaaa
aaaaaaaa
aaaaaaaa
```

### Step 3: The end of a platform

Click the tenth square of the top row, **Tile 9**. It is the brick from the art lesson with its left corners rounded off.

```
..55555d
.544444d
5444444d
5ddddddd
555d5555
544d4444
.44d4444
..dddddd
```

On the **Tiles** page tick **0 · solid (walls)**. We only draw the left end. The right end is the same tile, mirrored.

### Step 4: A tree in four tiles

On the tile sheet, press on the eleventh square of the top row and drag one square right and one down. The title says
**Tile 10 · 2×2 tiles**. Slot 7 is green, 8 dark green, 1 the dark outline, 2 a cream glint and `d` the brown trunk.

```
.....111111.....
...1177777711...
..177777777781..
.17777777778881.
.17727777788881.
1777777777888881
1777777778888881
1777777788888881
1877777888888881
.18888888888881.
.11888888888811.
...1111dd1111...
......1dd1......
......1dd1......
.....11dd11.....
.....111111.....
```

The light comes from the upper left, as it did for the hero, so the dark green gathers at the lower right.

The tree is four tiles: 10 and 11 are the top half, 42 and 43 the bottom half (the row below on the sheet is always 32 higher).
The halves get different treatment:

- Pick just the **bottom** two: press on the square under tile 10 and drag one square right. The title says **Tile 42 · 2×1 tiles**.
  Tick **0 · solid (walls)**. The hero will bump into the trunk.
- Leave the **top** two alone. The hero will be able to walk behind the leaves.

Your tile set is now: grass 2, brick 3, spikes 4, hill 5 and 6, platform end 9, tree 10, 11, 42 and 43.

## Part 2: A platformer room

Click the **Maps** tab. Take a look around first.

- **Top bar:** the **Map** menu, **Map settings ▾**, **Zoom**, and three switches: **Grid**, **Big tiles** and **Solid**.
- **Left strip:** six tools, with **Undo** and **Redo** at the bottom.
- **Middle:** the map. A soft checker pattern means "nothing here".
- **Right:** the **Layers** card, the **Stamp** card (what you are about to paint) and the **Tiles** card (your tile sheet).
- **Bottom line:** where the pointer is, the map's size, and the code that chooses this map.

### Step 5: Name it and size it

1. Press **Map settings ▾**.
2. In **Name**, type `ruins` and press **Enter**. This is the name you will use in code.
3. In **Size**, make it `60` × `20` tiles and press **Resize**. That is two screens wide and one screen tall.
4. Press **Esc** to close the panel.
5. Under **Zoom**, click **1×** (or press the **−** key) so the whole map fits in view.

The bottom line now ends with `usemap("ruins")`.

### Step 6: What each layer is for

Layers are drawn in whatever order your code asks for, and the usual plan is this:

| Layer | Use it for | In this room |
|---|---|---|
| 0 · back | things far away | the hills |
| 1 | the world you walk on | ground, platforms, spikes |
| 2 | things in front of the characters | nothing yet |
| 3 · front | things in front of everything | nothing |

Keeping the *solid* world on one layer has a second benefit. You can tell the game "only layer 1 has walls", and then nothing
you paint in the background can ever block the hero by accident.

Every tool works on **one layer at a time**: the one highlighted in the **Layers** card.

### Step 7: Paint the hills on layer 0

**Layer 0 · back** is highlighted to begin with. If it is not, click its name or press **0**.

1. In the **Tiles** card, click the plain blue hill tile (tile 5). The **Stamp** card shows it and says "Tile 5".
2. Press **R** for the **Rectangle** tool. Drag from the left edge of the map to the right edge, over the bottom five rows. Watch
   the bottom line as you go: you want cells `0, 15` to `59, 19`.
3. Click the bump tile (tile 6) in the **Tiles** card. Drag a rectangle one row tall along row 14, the row just above the blue.

You have a ridge of hills. Rectangle repeats the stamp to fill whatever you drag, which is why one bump became sixty.

### Step 8: Paint the ground on layer 1

1. Press **1**. **Layer 1** is highlighted in the **Layers** card.
2. Click the brick (tile 3) in the **Tiles** card. The line under the sheet says "Tile 3 · solid · palette 0".
3. Still with **Rectangle**: drag the floor, the bottom two rows from edge to edge (cells `0, 18` to `59, 19`).
4. Drag a wall one cell wide up the left edge, and another up the right edge.

### Step 9: A pit of spikes

1. Press **E** for the **Eraser** and rub out four cells of the *top* row of the floor: cells `20, 18` to `23, 18`. The floor
   underneath stays.
2. Click the spikes (tile 4) in the **Tiles** card. The tool switches back to the **Stamp** by itself.
3. Drag across the four empty cells. Dragging keeps stamping.

### Step 10: A platform, and a mirrored end

1. Click the platform end (tile 9). Click once on the map at cell `26, 14`.
2. Click the brick (tile 3) and drag over the next three cells: `27, 14` to `29, 14`.
3. Click the platform end again, then press **Flip ↔** in the **Stamp** card (or press **X**). The stamp turns round. Click at
   cell `30, 14`.

One drawing, two ends. A flip is remembered by each cell, so it costs nothing. **Flip ↕** (key **Y**) turns a stamp upside down
in the same way: that is how one "top edge" tile can also be a ceiling.

Choosing a new tile from the sheet switches the flips off again, so you never flip by accident.

### Step 11: Copy the platform

1. Press **S** for the **Select** tool. Drag over the five cells of the platform. Four buttons wake up in the bottom line:
   **Copy**, **Cut**, **Paste** and **Delete**.
2. Press **Copy** (or **Ctrl/⌘ + C**). A message says "Copied 5 × 1 cells".
3. Press **Paste** (or **Ctrl/⌘ + V**). A copy appears, floating. Drag it up and to the right, to about cell `34, 11`.
4. Click anywhere outside it, or press **Enter**, to put it down.

To move something instead of copying it, select it and simply drag it. Like every tool, a selection only touches the layer you
are on.

### Step 12: Pick from the map

You will often want "more of that". Right-click any brick on the map. The stamp becomes that brick, flip and colours included.
This works with every tool, so the dedicated **Pick** tool (**I**) is rarely needed. Right-drag over several cells to pick them
up as one stamp.

### Step 13: The same tile in other colours

Each cell also remembers which palette it is drawn with. In the **Stamp** card, the **Colours** menu says **tile's own**: use
whatever palette the tile was given in the Art tab.

1. Click the brick in the **Tiles** card.
2. Change **Colours** to **palette 9**. The stamp turns icy: palette 9 in a new project is a ramp of blues.
3. With **Rectangle** (**R**), drag a ledge seven cells long at cells `44, 13` to `50, 13`.
4. **Change Colours back to tile's own.** The menu does not reset when you choose a new tile, or even when you change map. If
   everything you paint is suddenly the wrong colour, this is why.

That is a whole "ice level" look from tiles you had already drawn. The frozen bricks are still tile 3, so they are still solid.

### Step 14: Check your walls

Switch on **Solid** in the top bar. Every cell whose tile has flag 0 is tinted red. The floor, the walls and all three ledges
should be red. The spikes and the hills should not. Switch it off again when you have looked.

This is the single most useful check in the editor. A missing red cell is a hole the hero will fall through.

### Step 15: Make it playable

Open the **Code** tab, select everything in `main.js`, and paste this over it:

```js
// main.js: a small platformer room.

const START = { x: 16, y: 120 };
const hero = { x: START.x, y: START.y, w: 10, h: 15, vx: 0, vy: 0, left: false };

function init() {
  usemap("ruins");       // the map's name in the Maps tab
  collidelayers(1);      // only layer 1 has walls; the far hills must not block anyone
}

function update() {
  hero.vx = 0;
  if (btn("left")) { hero.vx = -1.5; hero.left = true; }
  if (btn("right")) { hero.vx = 1.5; hero.left = false; }
  hero.vy = min(hero.vy + 0.25, 4);                  // gravity, with a top falling speed

  const hit = move(hero, hero.vx, hero.vy);          // stops at solid tiles
  if (hit.y) hero.vy = 0;                            // landed, or bumped a ceiling
  if (hit.ground && btnp("a")) hero.vy = -4.5;       // jump, only from the floor

  if (flagat(hero.x + 5, hero.y + 12, 1)) {          // flag 1 is our "hurts" flag
    hero.x = START.x; hero.y = START.y; hero.vy = 0;
  }
}

function draw() {
  cls(9);
  const camX = clamp(hero.x - 115, 0, mapw() * 8 - W);
  camera(camX, 0);
  layer(0, { parallax: 0.5 });                       // far hills follow at half speed
  layer(1);                                          // the ground, platforms and spikes
  const moving = hero.vx !== 0;
  aspr(moving ? "hero walk" : "hero idle", hero.x - 3, hero.y - 1, { flipX: hero.left });
  layer(2);                                          // anything painted in front of the hero
  camera();
}
```

Press **Run** and click the game screen. Arrow keys walk, **Z** jumps. Walk into the spikes and you are sent back to the start.

How the map and the code meet:

- **`usemap("ruins")`** chooses the map by the name you typed in step 5. Everything after it works on that map.
- **`collidelayers(1)`** says which layers count as walls. We chose layer 1. Without this line all four count.
- **`hero`** is a box: `x` and `y` are its top-left corner, `w` and `h` its size. It is 10 × 15, a little smaller than the 16 × 16
  drawing, so the hero's hair does not snag on corners. That is why the drawing is placed 3 pixels left and 1 pixel up of the box.
- **`move(hero, dx, dy)`** is where flag 0 pays off. It slides the box by that much, one pixel at a time, and stops the moment it
  would overlap a solid tile. It answers with what happened: `hit.x` (bumped sideways), `hit.y` (bumped up or down) and
  `hit.ground` (standing on something).
- **Gravity** is one line: add a little to the downward speed every frame. **Jumping** is another: when on the ground and A is
  pressed, set that speed to a negative number, which is upward.
- **`flagat(x, y, 1)`** asks "does the tile at this pixel have flag 1?" We ask about a point near the hero's feet. That is the
  whole of the spikes.
- **`camera(camX, 0)`** scrolls everything drawn after it. `clamp` keeps it from showing past either end of the map: `mapw()` is
  the map's width in cells, and `W` is the screen's width, 240. **`camera()`** with nothing puts it back, ready for score and
  text that should stay still.

### Step 16: Parallax

Run the game again and watch the hills as you walk. They move, but only half as fast as the bricks. That is **parallax**: far
things appear to move less than near things, as trees by the road rush past a train window while the mountains barely stir. It is
the cheapest way there is to make a flat screen feel deep.

It is one option on one line: `layer(0, { parallax: 0.5 })`. Try other numbers:

| Value | What you see |
|---|---|
| `1` | moves with the world (the same as leaving it out) |
| `0.5` | follows at half speed: middle distance |
| `0.2` | hardly moves: mountains, clouds |
| `0` | does not move at all: the sky, the moon |

Add `wrap: true` and the layer repeats for ever, so a small strip of hills can cover a level of any length:
`layer(0, { parallax: 0.2, wrap: true })`.

*Skyline Courier* stacks three of these, and makes one of them ripple:
[its backdrop code](open:skyline/backdrop.js?find=parallax).

### Step 17: Something in front

Layer 2 is drawn *after* the hero, so anything on it covers them. Press **2** in the Maps tab, choose the grass (tile 2), and with
the **Stamp** (**B**) dab a few cells on row 17, standing on the floor. Run the game: the hero wades through the grass instead of
walking in front of it. One or two such things make a level feel like a place.

Lost track of what is on which layer? Click an **eye** in the **Layers** card to hide a layer, or switch on **Dim others** to fade
every layer except the one you are painting.

## Part 3: A top-down room

The same editor, the same tiles, a different kind of game. This time we look down on a garden.

### Step 18: A second map

1. In the project list on the left of the workshop, press the **+** beside **Maps**. Name it `garden` and press **Create**. The
   Maps tab switches to it.
2. Press **Map settings ▾**, set **Size** to `30` × `20` and press **Resize**: exactly one screen. Press **Esc**.
3. Under **Zoom**, click **2×**.
4. Check the **Stamp** card: **Colours** must say **tile's own**, or your garden will be blue.

### Step 19: Fill the ground

1. Press **0** for **Layer 0 · back**.
2. Click the grass (tile 2) in the **Tiles** card.
3. Press **F** for the **Fill** tool and click anywhere on the map.

The whole layer turns to grass. **Fill** replaces a patch of matching cells that touch each other, and on an empty layer every
cell matches. Later you can use it to turn one field of grass into sand without touching the path that crosses it.

This is also the real test of a repeating tile. Six hundred copies, side by side. If you can see a grid, go back to the Art tab
and fix the tile's edges. The map updates as soon as you return.

### Step 20: Walls, with a doorway

1. Press **1** for **Layer 1**. Click the brick (tile 3).
2. Press **R** and drag four thin rectangles, each one cell thick: along the top row, the bottom row, the left column and the
   right column.
3. Press **E** and rub out two cells in the middle of the bottom wall, cells `14, 19` and `15, 19`. That is the doorway.

### Step 21: Trees you can walk behind

Here is where layers earn their keep. The trunk half of the tree goes on layer 1, with the walls. The leafy half goes on layer 2,
which is drawn after the hero.

1. Still on **Layer 1**. In the **Tiles** card, press on tile 42 (the square under the tree's top-left) and drag one square to the
   right. The **Stamp** card says "2 × 1 tiles, from tile 42". The tool switches to the **Stamp**.
2. Click on the grass in four places to plant four trunks. Leave an empty row above each.
3. Press **2** for **Layer 2**. In the **Tiles** card, drag over tiles 10 and 11, the top half.
4. Click directly above each trunk, one row up, so the two halves join.

The bottom line helps here. Hover a trunk, read its cell, and the top goes at the same first number and one less in the second.

If your scenery is mostly 2 × 2 blocks, switch on **Big tiles** in the top bar (key **T**). It draws a 16 × 16 grid and makes
stamps, the eraser and selections snap to it, so blocks always line up.

### Step 22: Walk around in it

Back to the **Code** tab. Paste this over `main.js`:

```js
// main.js: a small top-down room.

const hero = { x: 112, y: 120, w: 10, h: 8, left: false, moving: false };

function init() {
  usemap("garden");
  collidelayers(1);      // walls and tree trunks live on layer 1
}

function update() {
  let dx = 0, dy = 0;
  if (btn("left")) { dx = -1; hero.left = true; }
  if (btn("right")) { dx = 1; hero.left = false; }
  if (btn("up")) dy = -1;
  if (btn("down")) dy = 1;
  hero.moving = dx !== 0 || dy !== 0;
  move(hero, dx, dy);    // slides along walls, stops at solid tiles
}

function draw() {
  cls(0);
  map(0, 1);             // grass, then walls and trunks
  aspr(hero.moving ? "hero walk" : "hero idle", hero.x - 3, hero.y - 8, { flipX: hero.left });
  map(2, 3);             // treetops, drawn after the hero so they cover them
}
```

Press **Run**. Walk up behind a tree: the leaves cover the hero's head. Walk into a trunk or a wall: you stop.

What changed from the platformer:

- **No gravity.** The four arrows each move one pixel.
- **The box is the hero's feet.** It is 10 wide and only 8 tall, and the drawing is placed 8 pixels above it. In a top-down view
  it is the feet that touch the ground, so only the feet should bump into things. That lets the hero's head overlap the wall
  above them, which is exactly what makes the view look right.
- **`map(0, 1)`** draws layers 0 and 1, and **`map(2, 3)`** draws 2 and 3. The hero is drawn in between. That one piece of ordering
  is the whole "walk behind the tree" effect.
- **No camera**, because the map is one screen. For a bigger garden, add the `camera(...)` lines from the platformer and clamp the
  up-and-down direction the same way with `maph()`.

## From code, while the game runs

A map is not fixed once the game starts. A few functions read and change it, always counting in *cells*:

```js
const tile = mget(3, 5, 1);          // which tile is on cell 3, 5 of layer 1? 0 means empty
mset(14, 19, 3, 1);                  // put a brick there: the doorway is now shut
mset(14, 19, 0, 1);                  // empty it again: open
if (fget(tile, 1)) { /* that tile has flag 1 */ }
```

`solid(x, y)` and `flagat(x, y, flag)` count in *pixels*, because they are usually asked about a character's position. To get from
a pixel to a cell, divide by 8 and round down: `flr(x / 8)`.

`mset` only changes the game that is running. The map in your project stays as you painted it, so every run starts fresh.

## When it goes wrong

| What you see | The likely cause | Try |
|---|---|---|
| The hero falls through the floor | The tile is not solid, or it is on a layer that does not count | Switch on **Solid**; check `collidelayers(...)` |
| The hero is stopped by thin air | A solid tile on another layer, or a stray cell | Hide layers with the **eye** to find it |
| Everything you paint is the wrong colour | **Colours** is not on **tile's own** | Set it back in the **Stamp** card |
| Painting does nothing | You are on a different layer from the one you are looking at | Check which row is highlighted under **Layers** |
| The game shows the wrong map | A game starts on the first map | Call `usemap("name")` in `init()` |
| Spikes do nothing | Flag 1 is not ticked, or the spikes are not on a collision layer | Tick it on the Art tab's **Tiles** page |
| A grid of lines across the ground | The tile's edges do not match | See "Check the seams" in [Draw your first character](tutorial-art.md) |
| The hero hides behind the ground | The layers are drawn in the wrong order | Draw the hero between the layer calls |

## Where next

- [Write your first tune](tutorial-music.md) and [Make sound effects that feel right](tutorial-sfx.md): a jump wants a sound.
- [The Maps tab](map-editor.md): resizing, duplicating, saving a map as a picture, and every key.
- [Making a bigger game](making-a-game.md): several maps and the doors between them.
- [Tutorial: Skyline Courier](tutorial-skyline.md): a complete platformer, with moving things, coins and a goal.
