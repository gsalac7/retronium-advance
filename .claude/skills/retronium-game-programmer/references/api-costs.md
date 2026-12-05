# What the console API costs

Per-function notes for the parts of the API that matter for speed, with where to read the code.
Paths are relative to the repo root; line numbers were right when this was written, so search for the
function name if one has moved. Every name here is in `src/help/api-docs.js`.

Timings are microseconds per call, measured headless (Node 26, Apple silicon) with the console's own
`Gfx` and the Hollowlight tile sheet, after warm-up. A cheap laptop or phone browser may be 3-10x slower.
Use them for *ratios* ("a full layer costs as much as 150 sprites"), not as promises.

## The shape of the costs

- The screen is a `Uint8Array` of 240 x 160 = 38,400 colour numbers (`src/console/gfx.js:30`). Every
  drawing call writes into it with JavaScript loops; there is no GPU. **Cost is proportional to pixels
  touched**, plus a small fixed cost per call.
- The camera, shake and clip box are applied per call (`_sx`/`_sy`, `gfx.js:125-126`), and everything is
  clipped to the clip box, so drawing off-screen costs almost nothing.
- Once per frame `present()` (`gfx.js:58-78`) turns 256 palette entries into screen colours and copies
  38,400 pixels (~35 us), then the browser's `putImageData`. That is the console's fixed overhead.
- API functions reach your code as plain bound functions (`runtime.js:464-465`, `modules.js:154`): calling
  `spr` is as cheap as calling any function of your own.

## Screen and colour

| call | ~us | notes |
|---|---|---|
| `cls(c)` | 0.35 | native `fill` of the buffer (`gfx.js:145`). Always fine. |
| `camera(x, y)` | ~0 | floors and stores (`gfx.js:147`). Reset with `camera()` before the HUD. |
| `clip(x, y, w, h)` | ~0 | `gfx.js:153`. Also a *speed* tool: `layer()` only visits clipped pixels. |
| `setpal`, `copypal`, `resetpal` | 0.005 | one write into colour memory (`gfx.js:160-182`). The cheapest effect in the console: every pixel drawn with that colour changes at `present()`. |
| `getpal(p, slot)` | 0.007 | returns a new `[r, g, b]` array (`gfx.js:166`). Read palettes once (homestead's `rememberColours`), not per frame. |
| `fade(k, r, g, b)` | ~0 | applied during `present()`'s 256-entry pass (`gfx.js:185`, `62-70`). Free full-screen fades. |
| `rgb(r, g, b)` | ~0 | bit packing (`specs.js:30`). |

## Shapes and text

| call | ~us | notes |
|---|---|---|
| `pset` | 0.006 | bounds check + write (`gfx.js:192`, `_plot` at `128`). Thousands per frame are fine. |
| `pget` | ~0.006 | reads the framebuffer in screen space (`gfx.js:194`). |
| `line` 100 px | 0.34 | Bresenham, one `_plot` per pixel (`gfx.js:201`). |
| `rect` / `rectfill` 16x16 | 0.3 | `rectfill` fills spans with native `fill` (`gfx.js:226`, `_span` at `133`). Full screen ~3.5 us. |
| `circ` r=8 / `circfill` r=8 | 0.1 / 0.6 | midpoint circle (`gfx.js:235-263`). |
| `panel` | ~ a few rects | ignores the camera (`gfx.js:269`). |
| `print` 20 chars | 1.1 small, 2.1 big | per character: a `Map` glyph lookup, then a plot per lit pixel (`gfx.js:293-318`). Without an opts object it allocates a small `{ scale }` object per call; `{ shadow }` draws the text twice. `{A}`-style button words go through a regex only if the text contains `{` (`font.js:126`). |
| `textw` 20 chars | 0.5 | spreads the string, `reduce`, `split`, `map`, `Math.max(...)` (`gfx.js:321`). Allocates; cache widths of fixed labels. |
| `wrap` 200 chars | 23 | calls `textw` again for every word on the growing line (`gfx.js:330`). Wrap once when the text changes and keep the result. |
| `font(name)` | ~0 | sets the default font. |

## Sprites

| call | ~us | notes |
|---|---|---|
| `spr` 1x1 tile | 0.23 | `gfx.js:355-386`: clip test, then a loop over visible pixels; slot 0 skipped. |
| `spr` 2x2 (16x16) | 0.8 | +flipX/pal ~1.0. Cost grows with area: 8x8 tiles (64x64 px) ~12 us. |
| `spr` off-screen | 0.013 | rejected before any pixel work (`gfx.js:371`). No need for your own culling. |
| `spr` with `rot` (16x16) | 2.9 | `_sprAffine` (`gfx.js:391-420`) inverse-maps every pixel of the *rotated bounding box*, with float maths per pixel. |
| `spr` with `scale: 2` (16x16) | 9.8 | same path; the box is 4x the area. Scale and rotation are worth it for a few things (bosses, a title), not for every bullet. |
| `spr` with `z` | 0.03 now, ~1.1 later | queued with a copy of its options (`{ ...o }`, `gfx.js:358-361`), then sorted and drawn by `sprites()` or after `draw()` (`gfx.js:423-433`). 256 z-sprites flushed ~290 us. Hard cap 256 per frame (`specs.js:72`): extras are silently dropped. |
| `sprites()` | sort + draws | draws the queue now, so later drawing (HUD) lands on top. |
| `aspr(name, x, y, opts)` | spr + a bit | `runtime.js:486-490`: `Map` lookup by name, frame from `frame()`, then `spr` with a newly spread `{ w, h, ...opts }` object per call. Fine for the hero and a few dozen actors; for hundreds use `anim()` once per kind and plain `spr`. |
| `anim(frames, speed)` | ~0 | `runtime.js:492`; with a name, a `Map` lookup. |
| `animdone` | ~0 | `runtime.js:498`. |
| `sget` / `sset` | ~0 | tile-sheet pixel access (`gfx.js:544-555`). `sset` changes the art for everything drawn after. |

## Maps and layers

| call | ~us | notes |
|---|---|---|
| `layer(n)` full screen of tiles | 150 | `gfx.js:464-494` visits **every pixel in the clip box**, looks up the cell, then the tile pixel. The single biggest cost in most games. |
| `layer(n)` on an empty layer | 80 | still visits every pixel (skips per pixel on tile 0). Do not draw layers this map does not use. |
| `layer(n)` clipped to a quarter | 40 | cost follows the clip area. |
| `layer(n)` scrolled fully off the map | 0.4 | rows outside the map are skipped (without `wrap`). |
| `layer(n, { wrap: true })` | 210 | a modulo per pixel. |
| `layer(n, { lineScroll })` | 155 | your function is called once per screen row (160 calls), so keep it allocation-free. |
| `layer(n, { parallax, x, y, pal })` | same as plain | worked out once per call. |
| `map()` | 4 x layer | `gfx.js:497`. `map()` with all four layers ~0.6 ms: prefer naming the layers you use. |
| `usemap(m)` | ~0 with a number | with a name, a `findIndex` over the maps (`gfx.js:438`). Call when changing rooms, not per frame. |
| `mget`, `fget` | 0.005-0.01 | bounds-checked array reads (`gfx.js:509`, `531`). |
| `mset` | ~0.01 | `gfx.js:515`. Changes RAM only; the next `layer()` shows it. Live editing keeps game-made changes. |
| `mcell` | 0.012 | returns a new object (`gfx.js:524`). Use `mget` + `fget` in loops. |
| `mapw`, `maph` | ~0 | |

## Collisions

`src/console/collide.js`, built per game by `collisionApi` (`runtime.js:576`).

| call | ~us | notes |
|---|---|---|
| `overlap(a, b)` | 0.005 | `collide.js:56`. Reads `w`/`h` (default 8) via a tiny array helper; cheap enough for hundreds of pairs, but a broad phase still wins past that (see patterns.md). |
| `solid(x, y)` | 0.04 | `collide.js:22`: for each collision layer, `mget` + `fget`. `collidelayers(1)` makes it ~4x cheaper by checking one layer. |
| `flagat(x, y, bit)` | 0.04 | same as `solid` for any flag (`collide.js:29`). |
| `move(obj, dx, dy)` | 0.1-0.3+ | `collide.js:67-85`: steps one pixel at a time per axis, each step testing points along the box edges every 8 px on every collision layer, then one more box test for `ground`. Allocates a result object and a closure per call. Ideal for the hero and a few dozen walkers; for hundreds of bullets use a one-tile test (patterns.md, "Tile walls"). Cost grows with speed and box size. |
| `collidelayers(...)` | ~0 | allocates a small list; call when changing maps. |

## Effects

`src/console/juice.js`, stepped by the runtime after your `update()` (`runtime.js:384-387`).

| call | ~us | notes |
|---|---|---|
| `burst(x, y, c, 10)` | ~1-2 | pushes 10 particle objects (`juice.js:61-73`). Cap 500 (`juice.js:16`); at the cap each new one `shift()`s the oldest, which moves the whole array. |
| particles step (500) | 4 | `juice.js:111-118`: moves each, then `filter`s into a new array every frame. |
| `particles()` (500) | 3.4 | `juice.js:76`: `pset` or `rectfill` each. |
| `tween(obj, to, frames, ease)` | small | `juice.js:91`: scans live tweens to cancel overlaps, allocates the tween; stepping uses `for...in` over the target keys. Dozens are fine; do not start one per entity per frame. `then()` callbacks keep the code they were made with across a live edit. |
| `ease(t, kind)` | ~0 | a table lookup + the curve. |
| `shake(amount, frames)` | ~0 | the offset is applied per drawing call. |

## Input, mouse, sound, story, data, debug

| call | notes |
|---|---|
| `btn`, `btnp`, `btnr` | a `Set` lookup on a normalised name (`input.js:232-235`). Cheap; fine to call per frame from many places, but folding input into one object per frame (skyfire's `pad`, homestead's `input.js`) is cleaner and lets mouse and pad share code. |
| `mouse()`, `mouseworld()` | a new object each call (`runtime.js:557-559`). Call once per frame. |
| `mbtn`, `mbtnp`, `mbtnr`, `mwheel` | `Set` lookups (`input.js:237-239`). |
| `sfx(n)`, `music(n)` | with a name, a `findIndex` over the list each call (`runtime.js:466-471`, `508-527`). Fine per event. If an effect can fire many times in one frame (ten enemies dying), play it at most once per frame (skirmish's `snd()`, `skirmish-code-core.js:211-231`): the sound chip is 8 channels and repeats only mush together. |
| `sound`, `play`, `quiet` | with `inst` as a name, the options are copied (`runtime.js:504-505`). |
| `musicpos()` | builds a small object (`runtime.js:405-423`). Once per frame is the intended use. |
| `say`, `talking` | `say` queues text; while a box is open your `update` is not called (`runtime.js:255-257`). |
| `scene(obj, how)` | switching runs the new scene's `init` (`runtime.js:345-360`). Do level loading there. |
| `save(key, value)` | `JSON.parse` of the whole save drawer, change, `JSON.stringify`, `localStorage.setItem` (`runtime.js:530-536`). Milliseconds for a big save. Only on events. |
| `load(key)` | parses the whole drawer each call (`runtime.js:537-540`). Load once into your state in `init`. |
| `watch(name, v)` | a `Map.set` (`runtime.js:543`). Free; the panel reads it. |
| `hitbox(x, y, w, h)` | does nothing unless "Show hitboxes" is ticked (`runtime.js:544-546`). Leave them in. |
| `log(...)` | stringifies objects (`runtime.js:547`). Not per frame in shipped code. |

## Maths and time

| call | notes |
|---|---|
| `flr`, `ceil`, `round`, `abs`, `min`, `max`, `sqrt`, `sin`, `cos`, `atan2` | the `Math` functions themselves (`runtime.js:588-590`); the JIT inlines them. |
| `clamp`, `lerp`, `sgn` | one-line arrows (`runtime.js:591-593`). |
| `dist(x0, y0, x1, y1)` | `Math.hypot` (`runtime.js:594`), slower than `sqrt(dx*dx + dy*dy)`. For "is it within r?" compare squared distances and skip the root. |
| `rnd`, `rndi`, `pick` | `Math.random`: fast, but not seedable (`runtime.js:585-587`). Use your own RNG for replays and seeded content. |
| `t()`, `frame()` | counters (`runtime.js:583-584`). `frame()` counts updates, not draws. |
| `W`, `H`, `PI` | constants. |

## How the loop spends time

- `_tick` (`runtime.js:301-325`): per animation frame, up to 4 `update`s (accumulator clamped to 100 ms),
  then one `draw` and `present`. A slow update is paid up to four times when the machine falls behind.
- `_update` (`runtime.js:251-261`): your `update`, the scene's `update`, then juice (particles, tweens,
  shake). It also replaces the hitbox list with a fresh array each frame.
- `_draw` (`runtime.js:263-289`): your `draw`, the scene's `draw`, the z-sprite flush, particles,
  the dialogue box, the cursor, the scene fade.
- `rt.stats.updateMs` / `drawMs` time those two; `drawMs` does not include `present()`. The workshop shows
  their sum under the screen (`src/app.js:541`).
