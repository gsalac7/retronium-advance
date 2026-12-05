# The Maps tab, exhaustively

Source: `src/editors/map.js` (the tab), `src/editors/map-ops.js` (pure data work: resize, flood fill, stamps,
CSV), `src/editors/shared.js` (`UndoStack`, `pixelColors`, `blitTile`, `blitCell`), `css/map.css` (layout),
`src/app.js` (the project list's "+" and the Ctrl/⌘+Z/Y keys). User docs: `docs/map-editor.md`,
`docs/tutorial-maps.md`. Line numbers are `map.js` unless another file is named; they drift as files change, so
grep the quoted identifier if a number looks off.

## Layout (`map.js:133-239`)

- **Top bar** (`:138-149`): **Map** menu (`mapSel`, lists `i · name`), **Map settings ▾**, a spacer, **Zoom**
  `1× 2× 3× 4×` (`ZOOMS`, `:32`), and three toggles **Grid**, **Big tiles**, **Solid**.
- **Settings panel** (`:151-169`), hidden until asked for: Name, Size w × h + **Resize**, a hint "Up to
  256 × 256 tiles. One screen is 30 × 20.", **Duplicate**, **Delete**, **Save as a picture (PNG)**,
  **Export CSV**, **Import CSV**. Clicking anywhere outside closes it; that click does not paint (`:772-776`).
- **Left strip** (`:171-177`): six tool buttons, a gap, **Undo**, **Redo**.
- **Middle** (`:179-192`): a canvas the size of the view with an invisible scrolling box over it; a spacer as big
  as the whole map gives real scrollbars while only the visible cells are drawn (`draw`, `:340-432`).
- **Right side** (`:194-234`): **Layers** card (front at top) with **Dim others** and a hint
  `map(0, 1); sprites(); map(2, 3);`; **Stamp** card (preview, flips, **Colours**); **Tiles** card (the sheet,
  zoom `1× 2× 3×`, a hover line).
- **Status line** (`:235-238`, `showStatus` `:434-440`): left "cell x, y · pixel px, py · tile n (palette p,
  flipped ↔/↕)" or "empty"; right "w × h tiles · W × H px · `usemap("name")`" (`:477-478`). With the Select tool
  the Copy/Cut/Paste/Delete buttons live here (`:186-192`, shown `:471`).

State (`st`, `:55-68`): map 0, layer 0, all layers visible, Dim off, Stamp tool, zoom 2, Grid on, Big tiles off,
Solid off, no flips, palette "tile's own" (-1), sheet zoom 2. The starting stamp is tile 1 (`:69`). Loading a
project resets map/layer/visibility/flips/palette, clears undo and the clipboard (`load`, `:941-949`).

## Drawing the view (`draw`, `:340-432`)

- Only the visible cells are blitted into a 1× buffer, then scaled up with smoothing off (`:352-380`): a 256 × 256
  map costs the same to show as a small one.
- Empty cells show a soft dark checkerboard (`:365-369`); a pale outline marks the map edge (`:400-401`).
  Maps smaller than the view are centred (`origin`, `:290-298`).
- Layers are drawn 0 → 3, skipping hidden ones; with **Dim others** the non-active layers use a colour table
  mixed 30% colour / 70% background (`readColours`, `:264-273`).
- **Solid** tints a cell red if any *visible* layer has a tile with flag 0 there (`:382-390`). It reads
  `cart.flags`, so it follows the Art tab's flag ticks.
- **Grid** draws a line per tile only when a tile is at least 8 screen px (`:397`); **Big tiles** draws a brighter
  line every 2 tiles (`:398`).
- Hover preview: Stamp/Rectangle/Fill show the stamp at 75% opacity with a box; Eraser an orange box (2 × 2 in
  Big tiles); Pick a yellow 1-cell box (`:417-430`).
- Colours are re-read whenever the tab is shown (`show`, `:919-935`), so art changes in the Art tab appear.

## Tools (`TOOLS`, `:44-51`; keys handled `:894-895`)

| Tool | Key | Behaviour (code) |
|---|---|---|
| Stamp | B | Paints the effective stamp (`effStamp`, `:257-263`). Dragging lands stamps on a grid the size of the stamp from where you pressed (`strokeTo`, `:623-631`), so 2 × 2 blocks tile neatly; fast drags are interpolated so there are no gaps. |
| Eraser | E | Empties 1 cell, or 2 × 2 in Big tiles (`strokeAt`, `:633`). |
| Rectangle | R | Drag a box; on release it fills with the stamp repeated as a pattern from the box's top-left (`:712-716`). |
| Fill | F | Flood fill, 4-connected, matching **tile number only** (flips and palette ignored: `floodCells`, `map-ops.js:52-68`). Filling an empty cell fills all joined empty cells. Fills with the stamp as a repeating pattern anchored at the clicked cell (`:676-687`). |
| Pick | I | Click: one cell becomes the stamp. Drag: a block from the **active layer** becomes a "raw" stamp keeping each cell's flips and palette (`pickFrom`, `:540-560`). |
| Select | S | Drag a marquee; drag inside it to lift and move; see Selecting below. |

- **Right-click picks with any tool** (`:652`); right-drag picks a block. Middle-drag or Space+drag pans (`:647-651`).
- Single-cell pick looks on the active layer first, then the visible layers from the front (3 → 0), and sets
  Flip ↔/↕ and **Colours** from that cell (palette is set only if it differs from the tile's own) (`:542-550`).
  It also scrolls the tile sheet to show the tile (`:552-554`).
- **Multi-tile stamps are see-through where tiles are 0**: empty cells in a block leave the map alone. A single
  tile 0 stamp erases (`stampSkips`, `:318-320`).
- Choosing Eraser/Pick/Select then picking a new stamp switches back to Stamp (`setStamp`, `:533-537`).
- Painting on a hidden layer makes it visible (`:512`, `:666`).
- A stroke that changes nothing leaves no undo step (`:710-711`).

## The stamp and painting options (`:210-221`, `stampCells` in `map-ops.js:78-91`)

- **Tiles card**: click a tile or drag over a block (any size up to the whole sheet) (`:744-767`). Picking from the
  sheet turns flips off (`:755`). Hover line: "Tile n · solid · palette p" (`:761`). The see-through cell over
  tile 0 is titled 'Tile 0 is "empty": stamping it clears cells' (`:226`).
- **Flip ↔** (X) and **Flip ↕** (Y) mirror the *whole block and each tile*, so a 2 × 2 tree stays a tree
  (`map-ops.js:76-86`). With a raw (picked) stamp, the option toggles each cell's own flip.
- **Colours**: "tile's own" (-1) uses `cart.tilePal[t]` at paint time; "palette 0-15" forces one. With a raw
  stamp, "tile's own" means "as picked" (`map-ops.js:87`). The palette is written into the cell: changing the
  tile's palette later in the Art tab does not update cells already painted.
- Stamp preview and text: "Tile n", "w × h tiles, from tile n", "w × h cells picked from the map", or
  "Tile 0: empty (erases)" (`:495-498`).

## Layers (`:194-208`, `setLayer` `:509-514`)

- Four rows, front first: **Layer 3 · front**, 2, 1, **Layer 0 · back** (`LAYER_NAMES`, `:33`). Click a name or
  press 0-3 to edit that layer; the eye hides/shows it (hidden layers are also left out of Solid and PNG export).
- **Dim others** fades non-active layers.
- All tools, selections and CSV act on **one layer**: the active one.

## Selecting, moving, copy/paste (`:562-619`, mouse `:656-664`)

- Select tool: drag a box (`rectOf`, `:280-286`; snaps to 2 × 2 in Big tiles). A plain click selects nothing.
- Drag inside the selection: it lifts off ("float", `liftSel`, `:577-584`) and follows the mouse (snapped in Big
  tiles). Click outside or press Enter to drop it (`dropFloat`, `:564-576`). Empty cells in a floating piece do
  not wipe what they land on.
- Ctrl/⌘+C copy, Ctrl/⌘+X cut, Ctrl/⌘+V paste, Ctrl/⌘+A select all (`:883-886`); Delete/Backspace empty the
  selection (`:902`). Paste lands under the mouse if it is over the map, else at the top-left of the view, and
  floats until dropped (`paste`, `:602-613`). **The clipboard survives switching maps**: paste a house into
  another map.
- Esc: closes Settings if open, else drops a floating piece, else clears the selection (`:904`).

## Map settings (`:769-838`)

| Control | Behaviour |
|---|---|
| Name | Up to 24 characters; must differ from every other map, or a toast says so and the old name stays (`rename`, `:784-795`). This is the name `usemap("...")` takes. |
| Size + Resize | 1-256 each way (`MAP_MAX`). Content stays anchored top-left (`resizedLayers`, `map-ops.js:16-23`). If shrinking would remove drawn cells, a confirm says how many (`cellsCutOff`) (`resize`, `:796-814`). Undoable. |
| Duplicate | Inserts a copy (all four layers) right after this map named "name copy" / "copy 2"...; disabled at 16 maps with a tooltip saying so (`:451-452`, `:815-827`). |
| Delete | Confirm, then remove; disabled when only one map is left (`:453-454`, `:828-838`). Undoable while the project stays open. |
| Save as a picture (PNG) | All *visible* layers at 1 px per pixel in real colours (`exportPng`, `:842-852`). |
| Export CSV | The active layer as rows of tile numbers (`layerToCsv`, `map-ops.js:94-100`): flips and palettes are lost. |
| Import CSV | Fills the active layer from the top-left; separators `,` `;` or tab; non-numbers and out-of-range become 0; each tile gets its own palette; extra rows/columns are dropped with a toast (`importCsv`, `:854-869`; `csvToTiles`, `map-ops.js:103-113`). |

Adding maps: the **+** next to *Maps* in the project list asks for a name and pushes a new 60 × 40 map, only
while there are fewer than 16 (`app.js:699-705`). It does not check that the name is unique. Clicking a map in
the list opens it in this tab (`app.js:706`).

## Navigation

- Zoom 1×-4×: buttons, `+`/`=` and `-` keys, Ctrl/⌘ + wheel at the pointer (wheel deltas accumulate to 40 so
  trackpads are not jumpy) (`setZoom`, `:520-532`; wheel `:733-740`). Zoom keeps the point under the mouse fixed.
- Scroll with scrollbars or plain wheel; pan with Space+drag (only while the mouse is over the map, `:889-893`)
  or middle-button drag.
- Switching maps resets scroll to the top-left and drops any selection (`setMap`, `:502-508`).

## Undo (`:85-131`)

- Snapshots copy only what a change touches: the active layer for a stroke, all four for a resize, the map list
  for add/remove/rename (`mark`, `:109-114`). 100 steps, and the total is capped at 16 MB (a full 256 × 256
  layer is 128 KB; all four 512 KB) (`:34-35`).
- Ctrl/⌘+Z undo, Ctrl/⌘+Shift+Z or Ctrl/⌘+Y redo, from `app.js:535-543` (not while typing in a field). The tool
  strip's arrows do the same. Undoing first puts back a floating piece.
- A map added outside the tab (project list "+") makes older steps forget the list, so undo never silently
  deletes it (`show`, `:921-926`).

## Every key (`:871-916`)

Only when this tab is showing and focus is not in a text field, the running game or a dialog (`mine`, `:874-879`).

| Key | Does |
|---|---|
| B E R F I S | Stamp, Eraser, Rectangle, Fill, Pick, Select |
| 0 1 2 3 | Edit that layer |
| X / Y | Flip the stamp ↔ / ↕ |
| G / T | Grid / Big tiles |
| + or =, − | Zoom in, out |
| Ctrl/⌘ + C X V A | Copy, cut, paste, select all |
| Delete, Backspace | Empty the selection |
| Enter | Drop a floating piece |
| Esc | Close settings / drop float / clear selection |
| Space (held, mouse over map) | Pan by dragging |
| Ctrl/⌘ + Z, Shift+Z, Y | Undo, redo (app.js) |
| Right-click / right-drag | Pick a cell / block |
| Middle-drag | Pan |
| Ctrl/⌘ + wheel | Zoom at the pointer |

There is no key for **Solid** or **Dim others** (buttons only).

## What the tab does not do

No auto-tiling, no animated-tile preview, no per-cell flag editing (flags belong to tiles, set in the Art tab),
no object/entity layer, no line tool, no map rotation, no "add map" inside the tab (use the project list), no
layer reordering or renaming, no way to preview `mset` changes a game makes. Each of these is done in code:
see `maps-in-code.md` (edge tiles, marker tiles, data + `mset`).

## Live editing

With **Live** on (the lightning-bolt button under the screen, `docs/code-editor.md` "Live editing"), map edits flow into the running game: `runtime.syncAssets` copies only the cells
you changed since the game started, so a door the game opened with `mset` stays open (`runtime.js:213-240`). A
map that changed size is taken whole.
