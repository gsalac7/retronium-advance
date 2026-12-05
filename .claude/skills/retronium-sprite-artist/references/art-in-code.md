# Art in code: how the example games build their pictures

Example games in `src/examples/` are built entirely in code, with helpers from `src/examples/util.js`. Their art
usually lives in `<game>-art.js` (sometimes split: `-art-people.js`, `-art-items.js`, `-art-beasts.js`) and is
called from the game's main file (e.g. `homestead.js`: `addPalettes(cart); addWorldArt(cart); addPeople(cart); ...`).

## The project's art data (`src/cart.js`, `emptyCart`)

| Field | Type | Meaning |
|---|---|---|
| `colors` | `Uint16Array(256)` | 15-bit colours, `palette*16 + slot` |
| `tiles` | `Uint8Array(1024*64)` | slot 0–15 per pixel, tile by tile, row by row |
| `tilePal` | `Uint8Array(1024)` | each tile's usual palette |
| `flags` | `Uint8Array(1024)` | 8 flag bits per tile |
| `anims` | `[{ name, w, h, frames, speed, loop }]` | frames = top-left tile of each picture |

Pixel `(x, y)` of the 256 × 256 sheet is `tiles[((y>>3)*32 + (x>>3))*64 + (y&7)*8 + (x&7)]`.
On load, `cart.js` clamps animations: name ≤ 24 chars, w/h 1–8, ≤ 64 frames, speed 1–120, ≤ 128 animations.

## The helpers (`src/examples/util.js`)

- `palette(cart, p, hexes)`: sets slots of palette `p` from up to 16 `#rrggbb` strings (snapped to 15-bit).
  **Falsy entries and slots past the list are left alone**, so they keep the default colours (the hue ramps of
  `specs.js` for palettes 2–15). Slot 0 is see-through in sprites; its colour only shows with `cls()`/shapes.
- `art(cart, n, pal, rows)`: draws rows of characters starting at tile `n`'s top-left corner. `.` or space = 0,
  `1`–`9`, `a`–`f` (or `A`–`F`) = slots 1–15. **Any other character silently becomes 0. Row widths are not checked.**
  Any size works (16 wide = 2 tiles); pixels past the sheet's right edge are dropped. Every tile touched,
  even only by `.`, gets `tilePal = pal`.
- `fillTile(cart, n, pal, value)`: one tile of a single slot.
- `flags(cart, { 5: [0], 9: [0, 2] })`: sets (replaces) flag bits of tiles. `flagBlock(cart, n, w, h, bits)` for a
  block (16 × 16 big tiles).
- `anim(cart, name, w, h, frames, speed = 8, loop = true)`: pushes an animation. No checks here; keep names unique,
  ≤ 24 characters, frames ≤ 64, speed 1–120.
- Maps: `firstMap`, `addMap`, `asciiMap(cart, map, layer, rows, legend, { cell: 2, x, y })` where a legend entry is a
  tile number or `{ tile, pal, flipX, flipY }`, and `setCell(...)`. With `cell: 2` a character is a 16 × 16 big tile
  and flips swap which sheet tile lands where.

Do not confuse util's `anim(cart, ...)` (build time, adds an animation to the project) with the console function
`anim(frames, speed, start)` (run time, returns which tile to show now).

## Runtime functions that matter to art (`src/help/api-docs.js`)

`spr(n, x, y, { w, h, flipX, flipY, pal, scale, scaleX, scaleY, rot, ox, oy, z })`, `aspr(name, x, y, opts + { start,
speed, frame })`, `anim(frames|name, speed?, start?)`, `animdone(name, start?)`, `sget(x, y)`, `sset(x, y, slot)`,
`setpal(p, slot, r, g, b)` (or a packed 15-bit colour as `r`), `getpal(p, slot)`, `copypal(from, to)`,
`resetpal(p?)`, `fade(amount, r, g, b)`, `fget`, `fset`, `flagat`, `solid`, `mset(x, y, n, layer, { pal, flipX, flipY })`.
Without `pal`, `spr` draws each tile of a block in its own usual palette.

## Patterns the examples use

**1. A safety-net `draw()`** (lantern-art.js `draw`, homestead-art.js `draw`, hollowlight-art.js `draw`). Because
`art()` does not check widths, every big example wraps it:

```js
export function draw(cart, n, pal, rows, name = `tile ${n}`) {
  const w = rows[0].length;
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`mygame art "${name}": row ${i} is ${r.length} wide, expected ${w}`);
  });
  if (w % 8 || rows.length % 8) throw new Error(`mygame art "${name}": ${w}x${rows.length} is not whole tiles`);
  art(cart, n, pal, rows);
}
```

**2. A header with a palette plan and a tile table, plus a `T` object** (lantern-art.js top, homestead-art.js top).
Slot meanings are written as a comment above each palette:

```js
// the lamplighter: 2 face, 3-5 cloak, 6-7 lantern, 8 scarf, 9 boots      (hollowlight-art.js)
2: ['#000000', '#14101c', '#ffe8c8', '#27386a', '#4160a8', '#7a9be0', '#ffd54a', '#f08a3c', '#d8504a', '#6a4630', '#ffffff'],
```

**3. Shared slot meanings across palettes** (hollowlight creature palettes 3, 4, 5, 6, 12, 13, 14: `1 outline,
2 eye white, 3 body dark, 4 body, 5 body light, 6 bright bit, 7 second bit, 8 darkest, 9 pupil, a shine`), so any
creature can wear any palette via `{ pal }`. Effect palettes ride on the same idea: palette 9 all white for a hit
flash, 10 "about to attack" orange, 13 frozen.

**4. One body, swapped legs** (homestead-art-people.js `addPeople`, deepwell-art-beasts.js `hero`):

```js
draw(cart, tile,     PAL.HERO, top.concat(legs[0]), 'hero');
draw(cart, tile + 2, PAL.HERO, top.concat(legs[1]), 'hero step');
// deepwell: a bob is the same top one pixel lower
const low = (top) => [BLANK, ...top.slice(0, 13)];
```

**5. Letters swapped for colours** (homestead villagers): one `BODY` template uses `H`, `h`, `C`, `D` and each
villager supplies `{ H: '4', h: '5', C: '8', D: 'f', hat: [...] }`; letters are replaced before `draw()`.
(Do the replacement before calling `art()`: unreplaced letters other than a–f become see-through or, for A–F,
slots 10–15.)

**6. Creatures drawn from shapes** (hollowlight-art.js `canvas()`): a scratch `Uint8Array` with `px`, `box`, `ell`,
`ball` (dark underneath, mid body, light patch up-left), `line`, `eye`, `mirror` (copy left half over right) and
`outline(c)` (every empty pixel touching a filled one, 4-way, becomes the outline colour), then `put()` turns it into
rows for `art()`. Good for many creatures in one consistent style.

**7. Edge variants generated from one tile** (lantern-art.js `edged(rows, edges, outer, rim)`): 16 variants per
terrain, `edges = 1 north + 2 east + 4 south + 8 west`, stored at `T.PATH_EDGES + edges * 2`, with a ragged
offset table so borders do not look ruled.

**8. Big tiles named by top-left tile**: big tile `c` of sheet row-pair `r` is tile `r * 64 + c * 2`
(homestead-art.js header). Flag them with `flagBlock(cart, n, 2, 2, [0])`.

**9. Animations registered next to the art**:

```js
const at = (i) => T.HERO + i * 2;
anim(cart, 'wren idle', 2, 2, [at(0), at(1)], 30);
anim(cart, 'wren run', 2, 2, [at(2), at(3), at(4), at(5)], 6);
anim(cart, 'water', 2, 2, [T.WATER_TOP, T.WATER_TOP2], 24);   // deepwell-art.js
```

## A minimal, complete pattern

```js
import { palette, art, flags, anim } from './util.js';

export const T = { GRASS: 2, HERO: 32 };   // 16x16 each

function draw(cart, n, pal, rows) { /* safety net from pattern 1 */ art(cart, n, pal, rows); }

export function addArt(cart) {
  //            0 clear    1 outline  2 skin     3 skin dk  4 tunic lt 5 tunic   6 tunic dk 7 boots
  palette(cart, 1, ['#000000', '#241830', '#f6c89a', '#c07a62', '#6fc0a8', '#3a8a84', '#24506a', '#5a3a3a']);
  draw(cart, T.HERO, 1, [ /* 16 rows of 16 characters */ ]);
  draw(cart, T.HERO + 2, 1, [ /* the second step */ ]);
  anim(cart, 'hero walk', 2, 2, [T.HERO, T.HERO + 2], 10);
  flags(cart, { 6: [0] });
}
```

After changing an example, run `npm test`: it plays every example for 20 seconds and fails on errors.
