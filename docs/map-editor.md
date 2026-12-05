# The Maps tab

> New to this? There is a hands-on tutorial that goes step by step: [Build a level](tutorial-maps.md).

A map is a grid of cells, and each cell shows one 8 × 8 tile from the tile sheet you drew in the
[Art tab](art-editor.md). The Maps tab is where you paint rooms, towns and whole worlds with those tiles,
a bit like rubber-stamping onto squared paper. This page covers the screen, each tool, layers, and how your
game draws a map and walks around in it.

## A few words first

- A project holds up to **16 maps**. Each can be up to **256 × 256 tiles**. One screen is 30 × 20 tiles.
- Every map has **four layers**, like four sheets of clear plastic stacked up. Layer 0 is at the back and
  layer 3 at the front.
- **Tile 0 means "empty"**. An empty cell is see-through, so the layers below show through it.
- Each cell also remembers whether its tile is **flipped** and which **palette** (set of 16 colours) it uses.

## A look around

- **Top bar.** The **Map** menu chooses which map you are editing. **Map settings ▾** opens a small panel to
  rename, resize, copy, delete or export it. On the right are **Zoom** (1× to 4×) and three view switches:
  **Grid**, **Big tiles** and **Solid**.
- **Left strip: the tools.** Stamp, Eraser, Rectangle, Fill, Pick and Select, with **Undo** and **Redo** at the bottom.
- **Middle: the map.** A soft checker pattern means "nothing here". A pale outline marks the edge of the map.
- **Right side.** **Layers** (which one you are painting, and which you can see), **Stamp** (what you are about
  to paint, with **Flip ↔**, **Flip ↕** and **Colours**), and **Tiles** (the tile sheet, where you choose what to stamp).
- **Bottom line.** Where the pointer is (cell, pixel, and the tile there), the size of the map, and the line of
  code that selects this map, such as `usemap("village")`.

## Paint your first map

1. In the **Art** tab, draw a floor tile and a wall tile (start at tile 1, since tile 0 means empty).
   Pick the wall tile, open the **Tiles** page and tick **0 · solid (walls)**.
2. Open the **Maps** tab. In the **Tiles** card on the right, click your floor tile.
3. Choose the **Rectangle** tool (R) and drag out a room on the map. It fills with floor.
4. Click your wall tile, choose the **Stamp** tool (B) and drag around the edge of the room.
5. Switch on **Solid** in the top bar. Your walls are tinted red, so you can check nothing was missed.
6. Draw it in your game:

```js
const hero = { x: 40, y: 40, w: 16, h: 16 };

function update() {
  let dx = 0, dy = 0;
  if (btn("left")) dx = -1;
  if (btn("right")) dx = 1;
  if (btn("up")) dy = -1;
  if (btn("down")) dy = 1;
  move(hero, dx, dy);                  // stops at solid tiles
}

function draw() {
  cls(0);
  camera(hero.x - 112, hero.y - 72);   // keep the hero in the middle
  map();                               // all four layers
  spr(1, hero.x, hero.y, { w: 2, h: 2 });
  camera();
}
```

## Choosing what to stamp

In the **Tiles** card, click a tile to stamp with it, or drag over several to stamp them as one block, for
example a 2 × 2 tree. The **Stamp** card shows what you have picked. **1× 2× 3×** change how large the sheet
is shown, and the line under it tells you each tile's number, palette and whether it is solid.

Choosing tile 0 gives you an "empty" stamp that erases.

## The tools

Hover any tool to see what it does and its key.

| Tool | Key | What it does |
|---|---|---|
| Stamp | B | Paint with the chosen tiles. Drag to keep stamping. |
| Eraser | E | Empty the cells you drag over. |
| Rectangle | R | Drag out an area and fill it with the stamp, repeated as a pattern. |
| Fill | F | Replace a whole patch of the same tile on this layer. |
| Pick | I | Click a cell on the map to use it as the stamp, or drag over a block of cells. |
| Select | S | Drag out an area to move, copy, cut or delete. |

A few things worth knowing:

- All tools work on **one layer at a time**: the one highlighted under **Layers**.
- When you drag with a stamp of several tiles, the stamps land side by side on a grid the size of the stamp,
  so a 2 × 2 block tiles neatly instead of smearing.
- Empty tiles inside a stamp of several tiles are see-through: they leave the map alone.
- **Fill** looks at tile numbers only, so mirrored grass still counts as grass. Clicking an empty cell fills
  every empty cell joined to it.
- **Right-click picks** with any tool: right-click a cell, or right-drag over a block. A single cell is looked
  for on the layer you are painting first, then on the other visible layers from the front. A block is taken
  from the layer you are painting, and keeps each cell's own flip and palette.

## Flip and palette for each cell

The **Stamp** card has three painting options. They are stored in every cell you paint, so the same tile can
appear many ways without drawing it again.

- **Flip ↔** (X) mirrors the stamp left to right; **Flip ↕** (Y) turns it upside down. One cliff-edge tile can
  serve for both sides of a valley. A block is flipped as a whole, so a 2 × 2 tree stays a tree.
- **Colours** chooses the palette to paint with. **tile's own** uses the palette each tile was given in the
  Art tab; **palette 0** to **palette 15** force another, for autumn trees or a cave lit red.

Picking a new tile from the sheet turns the flips off again.

A painted cell keeps the palette it was painted with. If you later change a tile's usual palette in the Art
tab, cells you already painted with **tile's own** keep the old one; paint them again (or use **Replace**,
which keeps each cell's palette, after picking the new colours) to bring them up to date.

## Layers

The **Layers** card lists the four layers with the front one at the top: **Layer 3 · front** down to
**Layer 0 · back**.

- Click a layer's name (or press 0, 1, 2 or 3) to paint on it.
- Click the **eye** to hide or show a layer. Painting on a hidden layer shows it again.
- **Dim others** fades the layers you are not painting on, so the active one stands out.

A common way to use them: ground on layer 0, walls and furniture on layer 1, and things that should cover
the characters (roofs, treetops, the top of a doorway) on layers 2 and 3. Your code decides the order by when
it draws each layer:

```js
map(0, 1);      // ground and walls
sprites();      // characters drawn with a z
map(2, 3);      // roofs and treetops, on top
```

## Selecting, copying and moving

Choose **Select** (S) and drag over an area. Four buttons appear in the bottom line: **Copy**, **Cut**,
**Paste** and **Delete**.

- **Drag the selection** to move it. It lifts off the map and floats until you click outside it or press Enter.
- **Ctrl/⌘ + C** copies, **Ctrl/⌘ + X** cuts, **Delete** empties the selected cells.
- **Ctrl/⌘ + V** pastes under the pointer. Drag it into place, then click outside it. What you copied is kept
  when you switch maps, so you can paste a house from one map into another.
- **Ctrl/⌘ + A** selects the whole map. **Esc** lets go.

Like the tools, a selection works on the active layer only. Empty cells in a moved or pasted piece do not
wipe what they land on.

## Finding your way around

- **Zoom** with the 1× to 4× buttons, the + and − keys, or Ctrl/⌘ + mouse wheel.
- **Scroll** with the scrollbars or the mouse wheel. To pan, hold **Space** and drag, or drag with the middle
  mouse button.
- **Grid** (G) draws a line around every tile.
- **Big tiles** (T) shows a 16 × 16 grid and snaps stamps, the eraser and selections to it. It is handy when your
  scenery is made of 2 × 2 blocks, as in most role-playing games.
- **Solid** tints every cell whose tile has flag 0 ticked in the Art tab: your walls, at a glance.

## More maps, and resizing

To **add a map**, press **+** next to *Maps* in the project list on the left and give it a name. A new map is
60 × 40 tiles. Click a map in the project list, or use the **Map** menu, to switch between them.

**Map settings ▾** has the rest:

- **Name**: up to 24 letters, different from every other map. It is the name you use in code.
- **Size**: type a width and height in tiles (1 to 256) and press **Resize**. What is already drawn stays in
  the top-left corner. If shrinking would cut off drawn cells, you are asked first.
- **Duplicate** makes a copy of the map, all four layers included: a quick way to make the "after the flood"
  version of a town.
- **Delete** removes the map and its four layers. A project always keeps at least one map.

## Export and import

Also under **Map settings ▾**:

- **Save as a picture (PNG)** downloads the layers you can see, in their real colours, at one pixel per pixel.
  Hide a layer first to leave it out.
- **Export CSV** saves the active layer as a table of tile numbers, one row per line, for a spreadsheet or
  another tool.
- **Import CSV** fills the active layer from such a table, starting at the top-left. Anything larger than the
  map is left out.

A CSV holds tile numbers only. Flips and palette choices are not saved in it, and imported tiles get their
own usual palette.

## Undo and redo

Ctrl/⌘ + Z undoes and Ctrl/⌘ + Shift + Z (or Ctrl/⌘ + Y) redoes; the two arrow buttons under the tools do the
same. Each stroke is one step, and about the last 100 are kept. Renaming, resizing, duplicating and deleting a
map can be undone too. The history is forgotten when you open another project.

## Keys

The keys work whenever you are not typing in a text box or playing the game.

| Key | Does |
|---|---|
| B, E, R, F, I, S | Stamp, Eraser, Rectangle, Fill, Pick, Select |
| Right-click, right-drag | Pick a cell or a block from the map |
| 0, 1, 2, 3 | Paint on that layer |
| X, Y | Flip the stamp left to right, upside down |
| G, T | Grid, Big tiles |
| + and − | Zoom in and out |
| Ctrl/⌘ + mouse wheel | Zoom at the pointer |
| Space + drag, middle-button drag | Pan |
| Ctrl/⌘ + C, X, V | Copy, cut, paste |
| Ctrl/⌘ + A | Select the whole map |
| Delete or Backspace | Empty the selected cells |
| Enter | Put down a moved or pasted piece |
| Esc | Put down a moved piece, or let go of the selection |
| Ctrl/⌘ + Z, Ctrl/⌘ + Shift + Z | Undo, redo |

## Using maps in the game

A game starts on the first map. `usemap()` switches to another, by name or number; everything below then
works on that map.

```js
usemap("village");

function draw() {
  cls(0);
  camera(camX, camY);
  layer(0, { parallax: 0.5 });   // far hills, scrolling at half speed
  layer(1);
  sprites();
  layer(2);
  camera();
}
```

| Function | What it is for |
|---|---|
| `usemap(map?)` | Choose the map, by the name from this tab or its number. |
| `map(first?, last?, opts?)` | Draw several layers, bottom first. `map()` draws all four. |
| `layer(n?, opts?)` | Draw one layer. Options: `parallax`, `x`, `y`, `wrap`, `pal`, `lineScroll`. |
| `mapw()`, `maph()` | The map's size in tiles (× 8 for pixels). |
| `mget(x, y, layer?)` | The tile number on a cell. 0 means empty. |
| `mset(x, y, n, layer?, opts?)` | Put tile `n` on a cell while the game runs. `opts`: `pal`, `flipX`, `flipY`. |
| `mcell(x, y, layer?)` | Everything about a cell: `{ tile, pal, flipX, flipY }`. |
| `solid(x, y)` | Is there a wall at this pixel? True if a tile there has flag 0. |
| `flagat(x, y, bit)` | Does a tile at this pixel have this flag? For water, ladders, doors. |
| `move(obj, dx, dy)` | Move something with `x, y, w, h`, stopping right at walls. |
| `collidelayers(...layers)` | Choose which layers count as walls. To begin with, all four do. |

`mget`, `mset` and `mcell` count in cells; `solid` and `flagat` count in pixels. A cell is 8 pixels, so
`mget(flr(x / 8), flr(y / 8))` is the tile under a pixel.

```js
mset(doorX, doorY, 0, 1);    // open a door: empty that cell on layer 1
```

`mset` only changes the running game. The map in your project stays as you painted it, so every run starts fresh.

## Where next

- [The Art tab](art-editor.md): draw the tiles, and mark which ones are solid.
- [Console specification](console-spec.md): the limits on maps and layers.
- [API reference](api-reference.md): every option of `layer()`, `map()` and the collision functions.
- [Making a bigger game](making-a-game.md): several maps, doors between them, and scenes.
