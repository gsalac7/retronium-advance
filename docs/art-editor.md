# The Art tab

> New to this? There is a hands-on tutorial that goes step by step: [Draw your first character](tutorial-art.md).

Everything your game shows, from the hero to the grass under their feet, is drawn in the Art tab. All of it
lives on one big picture called the **tile sheet**, which you fill in a few pixels at a time. This page walks
through the screen, the tools, colours, animations, and how to get your drawings into the game.

## A few words first

- A **tile** is a square of 8 × 8 pixels. The sheet holds 1,024 of them, 32 across and 32 down, numbered from 0
  left to right, top to bottom. The tile below tile `n` is tile `n + 32`.
- A **sprite** is simply a block of tiles drawn together, anything from 1 × 1 up to 8 × 8 tiles (64 × 64 pixels).
- A **palette** is a set of 16 colours. The project has 16 palettes. Each pixel you draw stores a **slot** number
  from 0 to 15, and the palette decides which colour that slot shows.
- **Slot 0 is see-through** in tiles and sprites. That is how a round hero can stand on square grass.

> On maps, tile 0 means "nothing here", so keep it blank and start your art at tile 1.

## A look around

The tab has three columns.

- **Left: tools and colours.** The eight drawing **Tools**, a **Filled shapes** tick box, the **Change** buttons
  (flip, rotate, nudge), the 16 **Colours** of the palette you are working with, a colour mixer, and the 16 **Palettes**.
- **Middle: the drawing.** The tiles you picked, shown large. Above it are the tile number, zoom (**−**, **+**,
  **Fit**), **Grid** and **Onion skin**. Below it are a status line (where the pointer is, and a reminder of what
  the tool does) and an **In code:** line with a **Copy** button.
- **Right: the tile sheet.** The whole sheet, with **1× 2× 3×** and **Grid** to change how it is shown. Under it
  are three small pages: **Tiles** (palette and flags), **Animations**, and **Pictures** (bring in or save a PNG).

Click a tile on the sheet to draw on it, or drag across the sheet to pick a block of up to 8 × 8 tiles and draw
on them as one picture. Faint lines on the drawing mark where one tile ends and the next begins.

## Draw your first sprite

1. On the tile sheet, drag from tile 1 across a 2 × 2 block. The title above the drawing says
   **Tile 1 · 2×2 tiles**: a 16 × 16 pixel character.
2. Click a colour under **Colours** on the left.
3. With the **Pencil** (the first tool), drag on the drawing. Made a mistake? Press Ctrl/⌘ + Z, or rub it out
   with the **Eraser**.
4. Outline your character in a dark colour, then choose the **Fill** tool and click inside the outline to colour it in.
5. Look at the **In code:** line under the drawing. It shows `spr(1, x, y, { w: 2, h: 2 })`. Press **Copy**.
6. In the **Code** tab, paste it into `draw()` and swap `x, y` for where it should go:

```js
function draw() {
  cls(10);
  spr(1, 112, 72, { w: 2, h: 2 });
}
```

Press **Run** and there it is. Your art is saved with the project as you go.

## The tools

Hover any tool to see what it does and its key.

| Tool | Key | What it does |
|---|---|---|
| Pencil | B | Drag to draw with the chosen colour. |
| Eraser | E | Drag to make pixels see-through (slot 0). |
| Line | L | Drag from one end to the other. |
| Rectangle | R | Drag corner to corner. Hold Shift for a square. |
| Ellipse | O | Drag corner to corner. Hold Shift for a circle. |
| Fill | F | Click an area to flood it with the chosen colour. It stops at the edge of the picked block. |
| Colour picker | I | Click a pixel to draw with its colour. |
| Select | M | Drag a box around part of the drawing (see below). |

- **Right-click picks a colour** with any tool, so you rarely need the Colour picker itself.
- Tick **Filled shapes** to draw rectangles and ellipses filled in instead of as outlines. Pressing R or O a
  second time switches it too.
- **Grid** (G) shows the pixel grid once the pixels are big enough. **Fit** makes the drawing as large as fits;
  **−** and **+** zoom by hand, from 2× to 48×.

## The Change buttons

These work on the selection if there is one, and otherwise on the whole picked block.

- **Flip left to right** (H) and **Flip top to bottom** (V).
- **Rotate** a quarter turn clockwise (T). Rotating a whole block needs a square one (2 × 2 tiles, not 2 × 3);
  a selection can be any shape.
- The four **arrows** nudge by one pixel, the same as the arrow keys. A selection just moves. The whole block
  *wraps around*: what slides off one edge comes back on the other, which is handy for making tiles that repeat
  without a seam.

## Selecting, copying and moving

Choose **Select** (M) and drag a box. Then:

- **Drag inside the box** to move that piece. Hold Alt as you start dragging to move a copy and leave the original.
- **Arrow keys** nudge it one pixel at a time.
- **Ctrl/⌘ + C** copies, **Ctrl/⌘ + X** cuts, **Delete** clears it to see-through.
- **Ctrl/⌘ + V** pastes. Pick any other tile first and you can paste there: that is how you copy a walking
  frame to a new spot before changing its legs.
- **Ctrl/⌘ + A** selects the whole block. **Esc** lets go of the selection.

A moved or pasted piece *floats* above the drawing until you put it down, so you can shuffle it about without
rubbing out what is underneath. Press Enter, press Esc, drag a new box or choose another tool to put it down.
Its see-through pixels do not cover what is below. With nothing selected, Ctrl/⌘ + C copies the whole picked
block. A pasted piece larger than the block you paste onto is cut off at the edges.

## Colours and palettes

The 16 squares under **Colours** are the slots of the palette you are working with. Click one to draw with it,
or step through them with the **[** and **]** keys. The first square, with the checker pattern, is slot 0: see-through.

To change a colour, click its slot and then use any of these:

- the **R**, **G** and **B** sliders. Each goes from 0 to 31, because the console has 32 levels of red, green and blue;
- the text box, with a web colour such as `#c8553d`;
- the colour square beside it, which opens your browser's colour chooser.

Whatever you choose snaps to the nearest of the console's 32,768 colours. Changing a colour changes every
pixel that uses that slot of that palette, everywhere, at once.

Under **Palettes** are all 16, each shown as a thin strip. Click one to work with it. The menu at the bottom,
**Copy palette … onto…**, copies all 16 colours onto another palette: a quick start for a "night" or "poisoned"
version of the same colours.

The note under the swatches tells you each colour's number for code. Colour numbers run from 0 to 255:
palette × 16 + slot. So slot 2 of palette 0 is colour 2 (`print("hi", 4, 4, 2)`), and slot 0 of palette 1 is
colour 16. Slot 0 is only see-through in tiles and sprites; `cls(16)` really does fill the screen with that colour.

### Each tile's usual palette

Every tile remembers one palette as its usual one, and the drawing shows each tile in its own. When you click a
different palette on the left, the picked tiles are only *shown* in it, and a note appears: "Trying palette 3…
nothing has changed yet." Press **Use palette 3** to keep it, or **Stop trying** to go back. The **Tiles** page
on the right has the same button, and says which palette the picked tiles use now.
If the tiles are still blank and you start drawing while trying a palette, they quietly take it.
Changing a tile's usual palette does not repaint maps: each map cell remembers the palette it was painted
with, so cells already on a map keep theirs until you paint them again.

Maps and `spr()` can still choose a different palette each time a tile is used, so one slime drawing can be a
green slime and a red slime:

```js
spr(40, x, y, { pal: 3 });
```

## Tile flags

Flags are eight on/off notes (0 to 7) on each tile that your code can read. Pick one or more tiles, open the
**Tiles** page and tick the boxes under **Flags**.

- **0 · solid (walls)** is the one the console knows about: `solid(x, y)` and `move()` treat solid tiles as walls.
- Flags 1 to 7 mean whatever you decide: water, ladder, door, tall grass.

When several tiles are picked and only some have a flag, its box shows a dash for "mixed".

```js
if (fget(mget(tx, ty), 1)) inWater = true;      // flag 1 of the tile on a map cell
if (flagat(hero.x + 8, hero.y + 16, 2)) climb(); // flag 2 at a pixel on the map
```

## Animations

An animation is a list of pictures (frames) shown one after another. Each picture is a block of tiles on the
sheet, all the same size. They do not have to sit next to each other, though a tidy row is easier to find later.

1. Draw the first picture, say a 2 × 2 hero, and keep it picked on the sheet.
2. Open the **Animations** page and press **+ New animation (2×2 tiles)**. Give it a name such as `hero walk`.
   The name is what you write in code.
3. Draw the next picture somewhere else on the sheet (copy and paste the first one, then change it).
   With its top-left tile picked, press **+ Add the picked tiles as a picture**.
4. Repeat for each picture. Click a thumbnail under **Pictures** to draw on that one; **◀ Earlier** and
   **Later ▶** reorder it, and **Remove** takes it out of the animation (its tiles stay on the sheet).

For the open animation you can also set:

- **Name**: up to 24 letters, different from every other animation.
- **Speed**: how many game frames each picture stays up. The game runs at 60 frames a second, so 6 means
  10 pictures a second. The page works that out for you.
- **Loop**: start again after the last picture. Switched off, it plays once and stays on the last picture.

The **Preview** plays at the console's real speed, with **Pause**/**Play** and a size of 1× to 8×.
**Onion skin** (N) helps while drawing: it shows the picture before the one you are on faintly underneath, so
you can see how far an arm has moved. It only appears for a picture of the open animation.

An animation can have 64 pictures and a project 128 animations. Animations are also listed in the project list
on the left; click one to open it. **Delete this animation** removes it but leaves its tiles alone.

### Animations in code

The page shows the line to use, with a **Copy** button:

```js
aspr("hero walk", x, y);
aspr(moving ? "hero walk" : "hero idle", x, y, { flipX: facingLeft });
```

`aspr(name, x, y, opts?)` draws whichever picture is due right now. It takes the same options as `spr()`
(`flipX`, `flipY`, `pal`, `scale`, `rot`, `z`), plus `{ speed }` to override the speed, `{ frame }` to show one
exact picture, and `{ start }` for play-once animations: the `frame()` it began on.

```js
if (btnp("a")) slashStart = frame();
aspr("slash", x, y, { start: slashStart });
if (animdone("slash", slashStart)) attacking = false;
```

## Bringing pictures in and saving them

Open the **Pictures** page.

**Bring in a picture.** Pick the tile where its top-left corner should land, then press **Choose a picture…**
or drop a picture file onto the drawing. First choose how its colours are handled:

- **Match the picture to palette N**: every pixel becomes the nearest of the 15 colours already in the working
  palette. The palette does not change.
- **Build palette N from the picture**: finds up to 15 colours that best sum up the picture and writes them
  into the working palette. Other tiles that use that palette change colour too.

See-through pixels stay see-through. The tiles the picture covers take the working palette as their usual one.
Anything that would hang off the right or bottom of the sheet is cut off, and a note tells you so.
The picture is used at its real size, one pixel for one pixel, so shrink large artwork first.

**Save as PNG.** **Whole sheet** downloads the full 256 × 256 sheet with a see-through background;
**Picked tiles** downloads just the block you have picked. **Size** makes each pixel 1, 2, 4 or 8 pixels big.
Each tile is saved in its own palette.

## Undo and redo

Ctrl/⌘ + Z undoes and Ctrl/⌘ + Shift + Z (or Ctrl/⌘ + Y) redoes. Each stroke or action is one step, and the
last 60 are kept. Undo covers everything on this tab: pixels, colours, tile palettes, flags and animations.
The history is forgotten when you open another project.

## Keys

The keys work whenever you are not typing in a text box.

| Key | Does |
|---|---|
| B, E, L, R, O, F, I, M | Pencil, Eraser, Line, Rectangle, Ellipse, Fill, Colour picker, Select |
| R or O again | Switch between outline and filled shapes |
| Shift while dragging | A square or a circle |
| Right-click | Pick the colour under the pointer |
| [ and ] | Previous and next colour slot |
| H, V, T | Flip left to right, flip top to bottom, rotate |
| Arrow keys | Nudge the selection, or slide the whole block with wrap-around |
| G, N | Grid, onion skin |
| + and − | Zoom in and out |
| Ctrl/⌘ + C, X, V | Copy, cut, paste |
| Ctrl/⌘ + A | Select the whole block |
| Delete or Backspace | Clear the selection |
| Enter | Put down a moved or pasted piece |
| Esc | Let go of the selection |
| Ctrl/⌘ + Z, Ctrl/⌘ + Shift + Z | Undo, redo |

## Using your art in the game

```js
spr(1, x, y);                                        // one tile
spr(1, x, y, { w: 2, h: 2, flipX: true, pal: 3 });   // a 2 × 2 block, mirrored, in palette 3
aspr("hero walk", x, y);                             // an animation
```

## Where next

- [The Maps tab](map-editor.md): paint your tiles onto maps and draw them with `map()`.
- [Console specification](console-spec.md): the exact limits on tiles, colours and sprites.
- [API reference](api-reference.md): every option of `spr()`, `aspr()`, `anim()` and the palette functions.
