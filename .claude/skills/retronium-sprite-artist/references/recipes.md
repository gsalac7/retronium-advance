# Recipes

Each recipe gives the Art-tab steps and, where it helps, the util.js version. Tile numbers are examples; pick
free ones on your sheet (keep tile 0 blank). The tile below `n` is `n + 32`; a 16 × 16 block starting at `n` covers
`n, n+1, n+32, n+33`, so neighbouring 16 × 16 frames sit at `n, n+2, n+4, ...`.

## 1. A 16 × 16 hero (original design: a lamp-carrying courier in a hooded tunic)

Palette plan (one palette, 9 colours, slots 10–15 spare):

| Slot | Use | Hex (snaps to 15-bit) |
|---|---|---|
| 1 | outline, eye | `#241830` (dark purple, not black) |
| 2 | skin | `#f6c89a` |
| 3 | skin shade, hood lining | `#c07a62` |
| 4 | tunic light | `#6fc0a8` |
| 5 | tunic | `#3a8a84` |
| 6 | tunic shade | `#24506a` (darker and bluer: hue shift) |
| 7 | boots, belt | `#5a3a3a` |
| 8 | lamp glow | `#ffd860` |
| 9 | lamp hot spot | `#fff6d0` |

In the Art tab:
1. Drag a 2 × 2 block on the sheet (title **Tile 33 · 2×2 tiles** if you start at tile 33).
2. Click palette strip 3 (or any free palette) on the left, then **Use palette 3** in the note.
3. Click slot 1, type `#241830` in the hex box, Enter. Repeat for slots 2–9.
4. Slot 5, Pencil (B): block in the silhouette. Head ~7 px wide on top, body ~8 px, two legs with a 1 px gap,
   one row of see-through at the top for the walk bob. Read it at the 1× sheet: is it a person?
5. Slot 1: outline it (sel-out later). Fill (F) inside regions with slots 2 and 5.
6. Light from the top-left: slot 6 on the right and lower side of the tunic and under the hood; slot 4 as a 1–2 px
   highlight on the top-left of the shoulders; slot 3 under the hood on the face.
7. Face: two slot-1 eye pixels with one skin pixel between, placed toward the facing side.
8. Lamp in the leading hand: 2 × 2 of slot 8 with one slot-9 pixel.
9. Optional sel-out: on the lit top-left edge, replace outline pixels with slot 6 (tunic) or slot 3 (skin).
10. Draw it facing right; code uses `{ flipX: true }` for left. Copy the **In code:** line.

In code: `palette(cart, 3, ['#000000', '#241830', ...])` then `draw(cart, 33, 3, [...16 rows of 16...])`.

## 2. A 4-frame walk (contact, passing, contact, passing)

Starting from the hero at tile 33, frames at 33, 35, 37, 39.

1. Pick tile 33's 2 × 2 block, nothing selected, **Ctrl/⌘+C** (copies the whole block).
2. Pick the block at 35, **Ctrl/⌘+V**, **Enter**, **Esc**. Repeat at 37 and 39.
   If the copies look the wrong colour, the new tiles use another palette: pick them and **Use palette 3**.
3. **Frame 35 (contact):** legs apart, front foot forward, back foot behind; arms opposite to legs.
4. **Frame 37 (passing):** legs together under the body. Press **M**, drag a box over the head and body (not the
   legs), press **↑** once, **Enter**, **Esc**: the body rises 1 px on the passing frame.
5. **Frame 39 (other contact):** copy 35, then swap which leg is in front (redraw the legs; do not flip the whole
   block or the face turns round).
6. Use 37 again for the second passing pose, or make 41 with the other arm forward.
7. Pick 35's block, **Animations** page, **+ New animation (2×2 tiles)**, name `courier walk`.
   Pick 37, **+ Add the picked tiles as a picture**; pick 39, add; pick 37, add.
8. Speed 8 (7.5 pictures a second) to start; 6 for brisk. Watch the **Preview** at 1× and 2×.
9. Switch on **Onion skin** (N) and click each thumbnail to compare with the frame before it.
10. Idle: copy tile 33 to 97, select the head and torso, **↓** once, Enter. New animation `courier idle` with 33 and 97,
    speed 24–30.

In code (homestead/deepwell style, one body shared):

```js
const TOP = [ /* 12 rows of 16: head and body */ ];
const LEGS = { contact: [ /* 4 rows */ ], pass: [ /* 4 rows */ ], contact2: [ /* 4 rows */ ] };
const BLANK = '................';
// the whole top one pixel lower (it loses TOP's last row, so keep that row plain body or belt)
const low = (top) => [BLANK, ...top.slice(0, 11)];
// passing frames use TOP (body up), contact frames use low(TOP) (body down)
draw(cart, 35, 3, [...low(TOP), ...LEGS.contact]);
draw(cart, 37, 3, [...TOP, ...LEGS.pass]);
draw(cart, 39, 3, [...low(TOP), ...LEGS.contact2]);
anim(cart, 'courier walk', 2, 2, [35, 37, 39, 37], 8);
```

Game code: `aspr(moving ? "courier walk" : "courier idle", x, y, { flipX: facingLeft })`.

## 3. A grass and dirt tileset that tiles seamlessly (16 × 16 big tiles)

Palette (land): 1 dark soil line, 2 soil, 3 soil light, 4 grass dark, 5 grass, 6 grass light, 7 flower.
Hue-shift: grass dark leans blue-green, grass light leans yellow-green.

Grass:
1. Pick a 2 × 2 block (say tile 2). Use the land palette.
2. Slot 5, **Fill** (F), click once: a blank block is one region, so it all fills.
3. Scatter small tufts in slot 4 (2–3 px vertical strokes) and a few slot-6 tips above them. Vary spacing; avoid
   rows or a grid of tufts. Keep about 70% plain slot 5: busy ground fights the sprites.
4. Seam check: with nothing selected, press **→** 8 times and **↓** 8 times. The block wraps, so the old edges now
   cross the middle. Fix any line or clump that betrays the edge, then press **←** 8 and **↑** 8 to go back (or leave
   it: a seamless tile is seamless at any offset).
5. Look at the sheet at 1×, and in a running map with many copies. Grid-like patterns jump out there.

Dirt: same steps at tile 4 with slots 2/3/1 (pebbles of slot 1 with a slot-3 highlight on the top-left).

Grass-to-dirt edge (the lantern-art approach, simplified):
1. Copy the dirt block, paste it into a new 2 × 2 block.
2. Along the north edge, paint a ragged band of grass 2–4 px deep (uneven, not a ruler line), with a slot-4 row where
   grass meets soil (grass casts a little shadow onto the dirt).
3. Mirror for other sides with **V** (top↔bottom) or **T** rotate (square block), then retouch so the raggedness
   is not an exact copy. Corners: combine two edges.
4. In code, generate all 16 combinations (`1 N + 2 E + 4 S + 8 W`) from one base tile, as `edged()` does in
   `src/examples/lantern-art.js`.
5. On the Tiles page leave flag 0 off for both; tick it only for walls.

## 4. Animated water (two ways)

**a) Two frames** (deepwell's water: 2 frames at speed 24)
1. Draw a 2 × 2 water block: slot base blue, a few short slot-light ripples (2–4 px horizontal), one or two
   sparkle pixels. Wrap-nudge to check seams.
2. Copy it to the next block, and on the copy shift only the ripples: select them, **→** 1–2 px, Enter. Because the
   whole tile is not moved, the edges still match. Re-check seams with wrap-nudge.
3. New animation from the first block, add the second, speed 20–30, loop on.
4. Maps hold tiles, not animations, so the game swaps them, e.g. `mset(x, y, anim("water"), layer)` each frame for
   water cells, or draws water with `aspr`.

**b) Palette cycling** (no extra tiles; every water cell on screen moves at once):
Use three ripple slots, say 5, 6, 7 of palette 1, drawn in diagonal bands. Rotate their colours in code:

```js
function update() {
  if (frame() % 12 === 0) {
    const a = getpal(1, 5), b = getpal(1, 6), c = getpal(1, 7);
    setpal(1, 5, ...c); setpal(1, 6, ...a); setpal(1, 7, ...b);
  }
}
```

`setpal` changes colour memory, so everything using those slots, including what is already drawn this frame,
changes. Keep those slots for water only. `resetpal(1)` restores the saved colours.

## 5. A torch flame (animated sprite, 8 × 16)

Palette: 1 deep red outline-ish `#6a1820`, 2 red `#d0402a`, 3 orange `#f08a30`, 4 yellow `#ffd04a`, 5 near-white `#fff4c8`.

1. Pick a 1 × 2 block. Frame 1: a teardrop, widest near the bottom; nested shapes from the outside in: 2, 3, 4, a
   1–2 px core of 5 low in the flame (hottest at the base, not the tip).
2. No dark outline: light sources glow. Let the outer edge be slot 2, with slot 1 only at the bottom where it
   meets the torch.
3. Copy to two more blocks. Frame 2: tip leans one pixel left, one loose ember pixel above. Frame 3: tip taller and
   narrower (stretch), body slightly narrower.
4. Animation `torch`, speed 5–7 (8–12 pictures a second), loop on. Irregular is good: list frames `1, 2, 3, 2` with
   **+ Add** to avoid a mechanical ping-pong, or keep 3 and rely on speed.
5. For a light pool on the ground, use a palette trick rather than more sprites (Lantern Road warms its lamplight
   palettes 6–9 when the lantern is lit).

## 6. Palette-swap variants and a hit flash

- **Variant enemy:** pick the slime's tiles, **Copy palette N onto…** a free palette, click that palette strip
  (preview), recolour slots. In code: `spr(40, x, y, { pal: 5 })`. The tiles stay in their usual palette.
- **Hit flash:** in code, `palette(cart, 9, ['#000000', ...new Array(15).fill('#ffffff')])` (as hollowlight does),
  then draw with `{ pal: 9 }` for 2–4 frames after a hit.
- **Night:** `copypal` or `setpal` on the land palette, or `fade(0.4, 2, 2, 8)` for a blue-black tint over everything.
