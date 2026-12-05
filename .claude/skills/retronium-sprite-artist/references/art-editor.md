# The Art tab, exhaustively

Source: `src/editors/art.js` (the tab), `src/editors/art-pixels.js` (pixel maths), `src/editors/shared.js`
(`UndoStack`, `pixelColors`, `blitTile`, `tilesCanvas`), `css/art.css` (layout). User docs:
`docs/art-editor.md`, `docs/tutorial-art.md`. Line numbers below are `art.js` unless another file is named; they
drift as the file changes, so grep the quoted identifier if a number looks off.

## Layout (`art.js:1-26`, `css/art.css`)

Three columns in a grid `172px | 1fr | 292px` (`.ed-art`, art.css). Each scrolls on its own.

- **Left** (`:186-200`): section **Tools** (8 tool buttons, 4 per row), **Filled shapes** tick box, section
  **Change** (flip, flip, rotate, a spacer, four nudge arrows), section **Colours** (16 slot swatches, 8 per row,
  a note, R/G/B sliders, hex box + colour square), section **Palettes** (16 strips) and the **Copy palette N onto…** menu.
- **Middle** (`:221-233`): title (`Tile n` or `Tile n · w×h tiles`; hover shows pixel size and sheet column/row,
  `:281-293`), zoom **−** / **+** with the zoom shown, **Fit**, **Grid**, **Onion skin**; the drawing; a palette
  "trying" note; a status line; an **In code:** line with **Copy**; a warning when tile 0 is picked (`:219`).
- **Right** (`:255-261`): **Tile sheet** with zoom `1× 2× 3×` and **Grid** (`:245-248`), hover text
  "Tile n (column x, row y)" (`:904-909`), then three pages: **Tiles**, **Animations**, **Pictures** (`:249-252`).

State lives in `st` (`:68-87`). On load the picked block is tile 1 (1 × 1), slot 2, zoom 16 with Fit on
(`:68-77`, `load()` `:1362-1370`).

## Picking tiles on the sheet (`:886-913`)

- Click a tile to pick it; drag to pick a block up to **8 × 8 tiles** (`MAX_BLOCK`, `:34`). The drag is clamped
  to 8 in each direction from where you pressed (`sheetPick`, `:892-896`). Any direction works.
- Picking a block drops any floating piece, clears the selection box, and switches the working palette to the
  palette of the block's top-left tile (`setSel`, `:384-400`).
- The block is shown in the middle; faint cream lines mark tile edges (`:829-831`).

## Tools (`TOOLS`, `:46-55`; keys `:56`, `:1290-1295`)

| Tool | Key | Behaviour (code) |
|---|---|---|
| Pencil | B | Freehand; points between pointer events are joined with Bresenham lines (`linePoints`, `:558-560`). Draws the chosen slot, so with slot 0 chosen it erases. |
| Eraser | E | Same as pencil with value 0 (`:549`). |
| Line | L | Rubber-band line redrawn from a snapshot each move (`:561-569`). Shift does **not** constrain lines. |
| Rectangle | R | Corner to corner; Shift = square (`:565-568`); outline or filled (`rectPoints`). |
| Ellipse | O | Corner to corner, fits the box exactly, even sizes included (Zingl's algorithm, `art-pixels.js` `ellipsePoints`); Shift = circle. |
| Fill | F | Flood fill, **4-connected** (sides, not corners; `art-pixels.js` `floodFill`). A diagonal-only gap in an outline will not leak. Stops at the block's edge. |
| Colour picker | I | Click sets the slot to the pixel's value (`pickAt`, `:527-533`), including a floating piece's pixel. |
| Select | M | Drag a marquee; see "Selections". |

- **Right-click picks a colour with any tool** (`:514`). Picking a see-through pixel picks slot 0.
- **Filled shapes** tick box (`:142`, `:189`), or press R / O while that tool is already active to toggle (`:1292`).
- A stroke that changes nothing leaves no undo step (`:594-600`).
- Cursor: crosshair for drawing, copy cursor for the picker (`:272`).

## Change buttons (`:144-152`, `transform` `:706-728`, `nudge` `:731-743`)

They act on the selection (or floating piece) if there is one, otherwise on the whole picked block.

- **Flip left to right** (H), **Flip top to bottom** (V).
- **Rotate** a quarter turn clockwise (T). On a whole block it needs a square block; the button is dimmed and its
  tooltip explains otherwise (`syncTools`, `:273-277`). A selection rotates about its middle, any shape
  (`:713-718`), so four turns bring it home.
- **Nudge** arrows (and arrow keys): a selection moves 1 px (lifting it first); the **whole block wraps around**
  (`shiftWrap`, `art-pixels.js`). This is the seam checker for repeating tiles.

## Selections, floating pieces, clipboard (`:605-703`)

- Select (M), drag a box (`:538-545`, `:572-578`). A click without dragging clears it.
- **Drag inside** the box to move: the area is lifted into a floating piece (`lift`, `:610-623`) and its hole is
  cleared. **Alt** at the start of the drag moves a copy (`:539`).
- A floating piece (`st.float`) hovers above the tiles; it may slide partly off the block but never completely
  (`moveFloat`, `:625-631`).
- **Put down** with Enter (`:1311`), Esc (`:1312`), dragging a new box, choosing another tool except Select
  (`setTool`, `:362`), picking another block, or hiding the tab. **See-through pixels of the piece do not cover what
  is below** (`dropFloat`, `:641`).
- **Ctrl/⌘+C** copies the floating piece, else the marquee, else the **whole block** (`copySelection`, `:648-657`).
- **Ctrl/⌘+X** = copy then delete; needs a selection (`:1286`).
- **Ctrl/⌘+V** pastes as a floating piece at the selection's top-left, or at (0, 0) (`paste`, `:677-688`); it
  switches to the Select tool. A paste bigger than the block is cut off (toast). The clipboard is internal to the
  tab, so you can pick another block before pasting (that is how frames get copied).
- **Ctrl/⌘+A** selects the whole block (`:690-696`). **Delete / Backspace** clears the selection to slot 0, or
  throws away a floating piece (`deleteSelection`, `:659-675`).
- Ctrl+C is left alone when you have highlighted page text (`:1285`).
- **Undo while a piece floats** puts it back where it came from (`api.undo`, `:1374-1381`); for a paste, it simply
  vanishes.

## Colours (`:154-200`, `:322-355`, `:443-462`)

- 16 slot swatches for the **working palette**. Slot 0 shows a checker with its colour in one corner (art.css
  `.art-slot.clear`). Tooltip gives each slot's colour number (`palette*16+slot`) (`:329-331`).
- `[` and `]` step slots, wrapping (`:1306-1307`).
- **R, G, B sliders** 0–31 (`:158-167`). One whole slider drag is one undo step (`colourEditing`, `:443-453`).
- **Hex box**: `#rrggbb` or 3-digit `#rgb` (`:168-175`), snapped with `hexTo15`. Bad input shows a toast.
- **Colour square**: the browser's colour chooser, snapped (`:176-179`).
- The note under the swatches says "Palette p, slot s. In code this is colour n." (`:352-354`).
- Editing a colour changes every pixel of that slot of that palette, everywhere.

## Palettes (`:180-184`, `:373-381`, `:455-494`)

- 16 strips, each a gradient of its 16 colours. Clicking one makes it the working palette **in preview mode**:
  the picked block is drawn in it but nothing changes (`setPal(p, true)`).
- The preview note (`syncPreviewNote`, `:295-305`): "Trying palette N…", buttons **Use palette N** (sets `tilePal`
  of every picked tile, `usePalette`, `:465-476`) and **Stop trying**.
- **Blank tiles adopt the tried palette** when you draw on them (`adoptPalette`, `:483-494`), and the adoption is
  undone if the stroke changed nothing.
- **Copy palette N onto…** menu: copies all 16 colours to another palette (`copyPalette`, `:455-462`).
- Note: the sheet, thumbnails and PNG export always show each tile in its own usual palette; only the middle drawing
  previews.

## Drawing view (`:202-233`, `:416-433`, `:790-851`)

- **Fit** picks the largest zoom that fits (2–48, `fitZoom`). **−** / **+** (keys `-`/`_`, `+`/`=`) step through
  2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48 and turn Fit off; zoom is lowered until the block is at
  most 2048 screen pixels wide (so a 64-px block tops out at 32×) (`zoomBy`, `:421-432`).
- **Grid** (G): pixel grid, only drawn at zoom ≥ 5 (`:824`). Tile edges always show.
- **Onion skin** (N): draws the previous picture of the open animation at 30% under the current one
  (`onionTile`, `:771-779`; alpha `:804`). Only when the picked block is the animation's size and one of its
  frames; on the first frame of a looping animation it shows the last frame.
- Hovered pixel is outlined; the status line shows `x, y`, selection size, and a one-line tip for the tool
  (`TOOL_TIPS`, `:57-62`; `setStatus`, `:307-312`).
- **In code:** `spr(n, x, y)` or `spr(n, x, y, { w, h })` with **Copy** (`:289`, `:435-437`).
- See-through shows as a dark checker (`CHECK_A/B`, `:36`).
- Dropping an image file on the drawing imports it (`:1256-1262`).

## Tiles page (`tilesPage`, `:933-967`)

- Says which palette(s) the picked tiles use; button **Use palette N for this tile / these tiles** (disabled when
  already using it).
- **Flags 0–7** as tick boxes for all picked tiles; mixed state shows as indeterminate with "· some". Flag 0 is
  labelled "solid (walls)" (`solid()` and `move()` treat it as a wall); 1–7 are yours. Code: `fget`, `fset`, `flagat`.

## Animations page (`:969-1154`)

- List of animations with thumbnail, name, `w×h · frames` (`:1035-1038`). The workshop's project list also lists
  animations and opens them here (`app.js`, `openTab('art', { anim })`; `api.show`, `:1346-1349`).
- **+ New animation (w×h tiles)** (`newAnim`, `:979-996`): prompts for a name (max 24 chars, made unique,
  `uniqueAnimName` `:972-977`); frame size = picked block; first frame = picked block; speed 8, loop on. Max
  `ANIM_COUNT` = 128.
- For the open animation: **Name**, **Speed** (1–120 game frames per picture, with "= N pictures a second",
  `:1069-1079`), **Loop** (off = play once and hold the last picture, `:1080-1081`).
- **Pictures** thumbnails: click one to pick its block and draw on it (`syncFrames`, `:1114-1121`).
  **◀ Earlier**, **Later ▶**, **Remove** (keeps its tiles; disabled at 1 frame) (`:1085-1087`).
- **+ Add the picked tiles as a picture** (`addFrame`, `:1020-1029`): inserts the picked block's top-left tile
  **after the picked picture** (not necessarily at the end), max 64 (`MAX_FRAMES`, `:35`); refuses a block that would
  hang off the sheet; resizes the pick to the animation's size.
- **Preview** at real 60 fps timing (`animTick`, `:1139-1154`), **Pause/Play**, size 1×, 2×, 4×, 8×; shows
  "picture i of n". When paused it shows the picked picture.
- **In code:** `aspr("name", x, y)` + **Copy**. **Delete this animation** asks first, keeps tiles, undoable.

## Pictures page: import / export (`ioPage`, `:1157-1253`)

- **Match the picture to palette N**: each opaque pixel → nearest of slots 1–15 (`matchToPalette`; weighted RGB
  distance, green counts most). Pixels with alpha < 128 → slot 0. Palette unchanged.
- **Build palette N from the picture**: median-cut to ≤ 15 colours (`buildPalette`), sorted dark → light, written to
  slots 1..k of the working palette (slots after k keep their colours). Other tiles using that palette change too.
- **Choose a picture…** or drop a file. Lands with its top-left at the picked block's top-left tile, 1 px per px
  (no scaling); anything past the sheet's right/bottom is cut off with a note. Covered tiles get the working palette
  as their usual one. Afterwards the covered block is picked (clamped to 8 × 8).
- **Save as PNG**: **Whole sheet** (256 × 256, see-through background, file `<project>-tiles.png`) or **Picked tiles**
  (`<project>-tile-<n>.png`), **Size** 1×/2×/4×/8×, each tile in its own palette (`exportPng`, `:1237-1253`).

## Keys (`onKey`, `:1268-1316`; app-wide undo in `src/app.js`)

Ignored while typing in text fields, selects, the code editor, the game screen, or when a dialog is open. Sliders,
checkboxes and radio buttons do not swallow them (`:1274-1280`).

| Key | Action |
|---|---|
| B E L R O F I M | Pencil, Eraser, Line, Rectangle, Ellipse, Fill, Picker, Select |
| R / O again | Toggle filled shapes |
| Shift (drag) | Square / circle (rect, ellipse) |
| Right-click | Pick colour |
| Alt (start of drag in selection) | Move a copy |
| [ ] | Previous / next slot |
| H V T | Flip H, flip V, rotate |
| Arrows | Nudge selection, or wrap-slide whole block |
| G N | Grid, onion skin |
| + = / - _ | Zoom in / out |
| Ctrl/⌘ C X V A | Copy, cut, paste, select all |
| Delete, Backspace | Clear selection / discard floating piece |
| Enter | Put down a floating piece |
| Esc | Drop and deselect |
| Ctrl/⌘ Z, Ctrl/⌘ Shift Z, Ctrl/⌘ Y | Undo, redo, redo (`app.js`) |

## Undo (`:113-124`, `shared.js` `UndoStack`)

Whole copies of `tiles`, `tilePal`, `flags`, `colors`, `anims` per step; the last **60** steps (`UndoStack` limit).
Cleared when another project is loaded.

## Programmatic hooks (for tests and other tabs)

`api.importImage(file, mode)`, `api.exportPng(onlySel, scale)`, `api.state` (`:1389-1392`); `api.show({ tile })`
or `api.show({ anim: name })` opens a tile or animation (`:1343-1353`).
