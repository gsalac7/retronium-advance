# Tutorial: Skyline Courier

Run across the rooftops, collect the parcels, reach the mailbox. Behind you the clouds drift, a far city slides by at half speed,
the sea shimmers, and the afternoon slowly turns to sunset.

This is the example to read when you want a game that *scrolls*. It is bigger than the others (eight code files), but each file has
one job and none is longer than a page or two. Read [Tutorial: Hello, Advance](tutorial-hello.md) first: this page assumes you know
the game loop, tiles, palettes, `move()` and `overlap()`.

## What you will learn

- **Scenes:** a title screen and a level, each in its own file, and how to switch between them.
- **Platformer movement:** speeding up and slowing down, gravity, and a jump that goes higher the longer you hold the button.
- **A camera** that follows the player, looks ahead, and stops at the ends of the map.
- **Parallax:** four map layers scrolling at different speeds, so a flat picture feels deep.
- **Per-line scrolling:** shifting each row of the screen by a different amount, for the sea.
- **Palette changes over time:** blending a whole palette from day to dusk as you run.
- Things painted in the Maps tab that come alive in code, a HUD, and a best time kept with `save()`.

## Open it and play

Choose **Project → Example games** and pick **Skyline Courier**. Press **Run** and click the game screen.

| What | Keyboard | Gamepad |
|---|---|---|
| Start, and go back to the title afterwards | Z or Enter | A or START |
| Run | left and right arrows | D-pad or left stick |
| Jump (hold for a higher jump) | Z | A |
| Pause and carry on | Enter | START |

The mouse is not used. You have three hearts. Walking into a pigeon costs one; landing on it from above shoos it away. Falling in
the sea costs one and puts you back on the last roof. No hearts left starts the level again. There are 56 parcels, and each one left
behind adds a second to your time at the mailbox.

## A map of the project

**Code**, eight files:

| File | Its job |
|---|---|
| `main.js` | Sets things up and shows the title |
| `scenes/title.js`, `scenes/level.js` | The title screen; the level (rules, order of drawing, winning) |
| `hero.js` | The courier: running, jumping, getting hurt, the animation |
| `things.js` | Parcels, pigeons and the mailbox |
| `camera.js` | Where the screen is looking |
| `backdrop.js` | Sky, sun, clouds, far city, sea, and the sunset |
| `hud.js` | Hearts, parcel count, clock, the pause and result boxes |

**Tiles:**

| Tile | What it is | Palette | Map layer | Solid? |
|---|---|---|---|---|
| 1, 5 | big cloud (4 × 2 tiles), small cloud (3 × 1 tiles) | 1 | 0 | |
| 8 to 17 | far building: wall, windows, top (8, 9, 10), the same in a darker shade (11, 12, 13), far antenna (14); water: surface, deep, deep with a glint (15, 16, 17) | 1 | 1 | |
| 64 to 73 | roof slab: left end, middle, right end (64, 65, 66); brick wall, wall with a window, wall's left and right edges (67 to 70); girder: left, middle, right (71, 72, 73) | 2 | 2 | yes |
| 74, 102 | water tank (2 × 2 tiles), roof vent | 2 | 2 | |
| 96 to 101 | railing, plant pot, street lamp foot and head, antenna foot and top | 2 | 3 | |
| 128, 131 | parcel, and the "a pigeon starts here" marker: both mark a place on the map | 3 | 2 | |
| 129, 130 | heart, empty heart | 0 | HUD only | |
| 132, 134 | pigeon, step 1 and step 2 (2 × 2 tiles each) | 3 | drawn by code | |
| 136 | the mailbox (2 × 3 tiles) | 3 | 2 | |
| 224 to 238 | the courier: eight pictures of 2 × 3 tiles, at every second tile | 4 | drawn by code | |

**Animations.** `hero idle` (tiles 224 and 226, 28 game frames each), `hero run` (228, 230, 232, 234, 6 frames each) and `hero jump`
(236 going up, 238 falling; the code picks the picture itself) are all 2 × 3 tiles. `pigeon` (132 and 134, 9 frames each) is 2 × 2.

**Palettes:**

| Palette | Used for |
|---|---|
| 0 | the HUD: 1 ink, 2 cream, 3 grey, 6 yellow, 7 teal, 8 panel, 9 light panel, 10 pink |
| 1 | the whole backdrop, **changed while you play**: slots 1 to 5 sky from top to horizon, 6 sun, 7 and 8 cloud, 9 to 11 and 15 far city, 12 to 14 water |
| 2, 3, 4 | buildings; things (parcel, pigeon, mailbox); the courier |
| 14, 15 | "day" and "dusk": how palette 1 looks at noon and at sunset. Never drawn with, only read |

**Maps.** One, `skyline`, 200 × 20 tiles: 1600 pixels wide and one screen tall. All four layers are used.

| Layer | Holds | How the game draws it |
|---|---|---|
| 0 | clouds | at 0.2 of the camera's speed, repeating, drifting |
| 1 | the far city, and the sea in rows 17 to 19 | at half speed; the sea rows with a wobble |
| 2 | 14 roofs with walls, 8 girders, tanks, vents, parcels, pigeon markers, the mailbox | at full speed. The only layer with walls |
| 3 | railings, plants, lamps, antennas | at full speed, *after* the courier, so they pass in front |

**Music and sound effects:**

| Kind | Number and name | What it is |
|---|---|---|
| Instruments | 0 `lead`, 1 `pluck`, 2 `round bass` | a pulse with a little vibrato (wobble in pitch); a short pulse for the chords; a drawn wave |
| Instruments | 3 `hi-hat`, 4 `snare`, 5 `kick`, 6 `chime`, 7 `buzz` | three lengths of noise for the drum kit; a thin pulse for nice things, a wide one for nasty things |
| Song | 0 `skyline` | six patterns in the order 0 1 2 3 4 5 2 3, at 132 beats a minute. Channel 0 lead, 1 chords, 2 bass, 3 drums |
| Sound effects | 0 `jump`, 1 `collect`, 2 `hurt` | played on lead, chime, buzz |
| Sound effects | 3 `stomp`, 4 `splash`, 5 `goal`, 6 `select` | the first two on the snare, the last two on the chime |

## The walk-through

### Step 1: start-up, and what a scene is
`main.js` is tiny:
```js
function init() {
  font("big");
  usemap("skyline");        // the map from the MAPS tab
  collidelayers(2);         // only layer 2 has walls; the far-away layers must not block anyone
```
`collidelayers(2)` tells `move()` and `solid()` to look at layer 2 only. It is a good habit in any game with a backdrop: a far-away
tower should never stop anyone.

There is no `update()` or `draw()` in `main.js` at all. They live in *scenes*. A scene is an object with its own `init`, `update`
and `draw`, and `scene(thing)` hands the game loop to it. One scene per screen of the game: here a title and a level.
```js
  title.onStart = () => scene(level, "fade");
  level.onDone = () => scene(title, "fade");

  scene(title);
}
```
The title must lead to the level and the level back to the title. Rather than have the two files import each other, each scene has
an empty slot (`onStart`, `onDone`) and `main.js`, which knows both, fills them in. `() => ...` is a small function written on the
spot: "when called, do this". `"fade"` goes to black, switches, and comes back.
### Step 2: the title scene
```js
    this.best = load("best", 0);      // saved by the level; 0 means "never finished"
```
Inside a scene, `this` means "this scene object". A scene's `init()` runs every time the scene is switched to, which is why the best
time is loaded there and not once at the top of the file: it may have changed since last time.

The title has no backdrop of its own; it borrows the level's. Its `draw()` works out one number, `along`, from `cos()` of a counter,
so it glides from 0 to 1 and back for ever. That number is used twice: as a camera position along the map and as the time of day.
The title shows off the whole level and the whole sunset with no extra art.
### Step 3: the level's main loop
`scenes/level.js` is the conductor. After two early exits (one for "the mailbox has been reached", one for pause), its `update()`
applies the rules in a fixed order: `this.time++` counts a frame, `updateHero(true)` moves the courier, `updateThings()` moves
everything else and checks what touched what, and `follow(hero)` moves the camera. The camera goes last so it follows where the
courier ended up, not where they were.
### Step 4: running
`hero.js` begins with the numbers that decide how the game *feels*:
```js
const GRAVITY = 0.25;       // added to the falling speed every frame
const JUMP = -4.5;          // the upward speed of a jump (minus is up): about 5 tiles high
const RUN = 1.7;            // top running speed, pixels per frame
const PUSH = 0.2;           // how quickly the run builds up...
const GRIP = 0.25;          // ...and how quickly it stops
const KIND = 6;             // frames of kindness for jumps (see below)
```
The gardener in Hello, Advance moved exactly 1 pixel when a key was held. The courier has *speed*: `hero.vx` is how fast they are
going sideways and `hero.vy` up or down, in pixels per frame. The buttons change the speed, and the speed changes the position.
```js
  const want = control && hero.stun === 0 ? (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0) : 0;
  if (want !== 0) {
    hero.vx = clamp(hero.vx + want * PUSH, -RUN, RUN);
    hero.face = want;
  } else if (hero.stun === 0) {
    hero.vx = abs(hero.vx) <= GRIP ? 0 : hero.vx - sgn(hero.vx) * GRIP;
  }
```
`want` is -1, 0 or 1: which way the player is asking to go. While a direction is held, `PUSH` is added to the speed each frame, up
to the top speed `RUN`. That takes about nine frames, so the courier leans into a run. With nothing held, `GRIP` is taken off each
frame until the speed is zero: a skid of about seven frames. Bigger numbers feel snappier; smaller ones feel like ice.
### Step 5: jumping, and being kind
A jump is one line: set the upward speed. Gravity does the rest.
```js
  hero.sinceJumpPress = control && btnp("a") ? 0 : hero.sinceJumpPress + 1;
  hero.sinceGround = hero.ground ? 0 : hero.sinceGround + 1;
  if (hero.sinceJumpPress <= KIND && hero.sinceGround <= KIND && hero.stun === 0) {
    hero.vy = JUMP;
    hero.sinceJumpPress = hero.sinceGround = 99;
```
The obvious rule would be "if A was pressed this frame and the feet are on a roof, jump". Players hate that rule, because human
timing is never exact. So the game keeps two little stopwatches instead. `sinceJumpPress` is frames since A was pressed: press A a
moment *before* landing and the press is remembered, so the jump happens when you touch down. `sinceGround` is frames since the feet
last touched a roof: press A a moment *after* running off an edge and the jump still happens.

Both allow `KIND` frames, 6, which is a tenth of a second. Nobody notices the help; they only notice that the game feels fair.
Setting both to 99 afterwards stops one press from jumping twice. One more line,
`if (control && btnr("a") && hero.vy < -1.5) hero.vy = -1.5;`, lets you choose the height. `btnr()` is true on the frame a button is
*released*. If the courier is still rising fast at that moment, the upward speed is cut to a gentle -1.5. A tap gives a hop of about
3 tiles, a full hold nearly 5.
### Step 6: gravity and landing
```js
  hero.vy = min(hero.vy + GRAVITY, 5);
  const wasFalling = hero.vy > 2;
  const hit = move(hero, hero.vx, hero.vy);   // stops at solid tiles and says what it bumped
  if (hit.x) hero.vx = 0;
  if (hit.y) hero.vy = 0;
```
Every frame, gravity adds a little downward speed, up to a limit of 5 so a long fall never gets unfairly fast. Then `move()` does
the hard part, as in Hello, Advance, and this time its answer is used. `hit.x` is true if a wall stopped the sideways move, so the
speed is set to 0. `hit.y` is true if a roof or a ceiling stopped the up-down move; without setting `vy` to 0, gravity would keep
piling up while standing still, and stepping off a ledge would drop you like a stone. `hit.ground` is true when something solid is
right under the feet: it is kept in `hero.ground` and decides whether a jump is allowed and which animation to show.

The courier's box is 10 × 20 pixels although the picture is 16 × 24: a box a little smaller than the drawing forgives near-misses. A
few lines on, the game remembers the last place where *both* bottom corners of the box were over roof (`hero.safeX`, `hero.safeY`).
That is where you are put back after a swim, never balanced on an edge.

At the end of `updateHero()` one line picks the animation: in the air `"hero jump"`, on a roof and moving `"hero run"`, otherwise
`"hero idle"`. When it changes, the frame number is noted in `hero.animStart` so `aspr()` can start the new one from its first
picture. For the jump, `drawHero()` chooses the picture itself: 0 while rising, 1 while falling.

> **In the editors:** open the **Art** tab, then the **Animations** page, and click `hero run`: four pictures, 6 frames each. Tick
> **Onion skin** and click through the thumbnails to see how the legs move.

### Step 7: things painted on the map, and pigeons
Parcels, pigeons and the mailbox were placed in the Maps tab as ordinary tiles on layer 2. When the level first starts, `things.js`
reads the whole map once:
```js
      const tile = mget(tx, ty, 2);
      if (tile === PARCEL) { list.parcels.push({ x: tx * 8, y: ty * 8 }); mset(tx, ty, 0, 2); }
```
`mget(tx, ty, 2)` asks which tile is on a cell of layer 2. If it is a parcel, its place is noted and `mset(tx, ty, 0, 2)` rubs the
tile out, because from now on the game draws the parcel itself (so it can bob, and vanish when collected). `mset` changes only the
running game, never your project. This is a lovely way to work: you design the level by painting, and the code needs no list of
coordinates. Pigeons use a marker tile (131) the same way.

> **In the editors:** open the **Maps** tab, choose **Layer 2** and tick **Dim others**. The parcels and pigeon markers are tiles
> like any other. Switch on the **Solid** view to see which tiles are walls, then look at layers 0, 1 and 3 one at a time with the
> eye buttons. See [Maps](map-editor.md).

A pigeon asks two questions about the pixel just ahead, both with `solid(x, y)`: is there a wall at body height, and is there *no*
floor below? Either one means turn round. When the courier touches a pigeon, one test decides who comes off worse:
`hero.vy > 0.5 && feet < p.y + 7`. Moving downward with the feet still in the top part of the pigeon means you landed on it: it
flaps away and you bounce. Anything else is a bump: `hurtHero()` takes a heart, starts 90 frames of blinking during which nothing
can hurt you, and knocks you back.
### Step 8: the camera
```js
  cam.lead = lerp(cam.lead, target.face * LOOK_AHEAD, 0.04);
  cam.x = lerp(cam.x, aim(target), 0.25);
```
A plain camera would put the courier dead centre. This one aims 30 pixels (`LOOK_AHEAD`) ahead of the way they face, so you see more
of where you are going. When you turn, `lerp` swings the lead round slowly (4% a frame) so the view does not lurch. A second `lerp`
moves the camera a quarter of the way to its target each frame, which smooths small jolts. Inside `aim()`,
`clamp(middle + cam.lead, 0, mapw() * 8 - W)` stops the camera at both ends of the map. There is no `cam.y`: the map is exactly one
screen tall.
### Step 9: drawing order
```js
    drawBackdrop(cam.x, day);         // layers 0 and 1, far away
    camera(cam.x, 0);
    layer(2);                         // the roofs you stand on
    drawThings();
    drawHero();
    layer(3);                         // railings, plants and lamps: in FRONT of the courier
    particles();
```
`camera(x, y)` shifts everything drawn after it, so the part of the map at `cam.x` appears at the left edge of the screen. Back to
front: backdrop, roofs, things, courier, foreground. Drawing layer 3 *after* the courier is all it takes for them to run behind a
railing. `particles()` is called while the camera is still set, so dust and feathers stay where they happened in the world.
### Step 10: parallax
Look out of a train window. Fence posts whip past, houses pass steadily, far hills barely move. Things further away seem to move
more slowly. Copy that, and a flat picture gains depth. That is *parallax*. In `backdrop.js`:
```js
  camera(camX, 0);
  // Clouds: 0.2 of the camera's speed, repeating forever, drifting slowly on their own.
  layer(0, { parallax: 0.2, wrap: true, x: frame() * 0.08 });
```
`parallax: 0.2` means "follow only a fifth of the camera's movement". The camera travels 1360 pixels from one end of the level to
the other; the clouds shift only 272. `wrap: true` repeats the layer for ever, so the clouds never run out. `x: frame() * 0.08` adds
extra scroll that grows with time, so they drift even when you stand still.

The far city is drawn with `parallax: 0.5`: nearer than the clouds, further than the roofs. Layers 2 and 3 use plain `layer(2)`,
which is the camera's full speed. Four layers, three speeds. Behind all of it are things that do not move at all: `drawBackdrop()`
starts with `camera()` (no numbers: the camera at rest) and paints the sky as five bands of colour with `rectfill`, then the sun as
two circles at a height of `34 + k * 88`.
### Step 11: per-line scrolling, the sea
The sea is the bottom three rows of layer 1. It is drawn like this:
```js
  clip(0, 0, W, WATER_Y);
  layer(1, { parallax: 0.5 });
  // ...and the sea is the same layer again, drawn only below that line, with the wobble.
  clip(0, WATER_Y, W, H - WATER_Y);
  layer(1, { parallax: 0.5, wrap: true, lineScroll: ripple });
  clip();
```
`clip(x, y, w, h)` is a stencil: only that box of the screen can be drawn in, until `clip()` switches it off. So layer 1 is drawn
twice. The first time only above row 136 of the screen (`WATER_Y`), which shows the city. The second time only below it, which shows
the sea, and this time with `lineScroll`. `lineScroll` takes a function. For every row of pixels on the screen, the console calls it
with that row's `y` and shifts the row sideways by the answer.
```js
function ripple(y) {
  return sin(t() * 2.5 + y * 0.9) * (1 + (y - WATER_Y) * 0.18);
}
```
Read it in two halves. `sin(t() * 2.5 + y * 0.9)` is a wave that depends on time *and* on the row, so each row is at a different
point of its swing and the whole thing ripples. `(1 + (y - WATER_Y) * 0.18)` is how far it swings: 1 pixel at the waterline, growing
to about 5 at the bottom of the screen, because water nearer to you should move more. The tiles never change. `wrap: true` matters
here: a shifted row would otherwise show a gap at the map's end.
### Step 12: turning day into dusk
The backdrop is drawn with palette 1. Two spare palettes hold the two looks it can have: 14 for day, 15 for dusk. Nothing is ever
drawn with those two; they are only a place to keep colours.
```js
export function sunset(k) {
  for (let slot = 1; slot < 16; slot++) {
    const a = getpal(DAY, slot), b = getpal(DUSK, slot);
    setpal(SKY, slot, lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  }
}
```
For each of the 15 slots: read the day colour, read the dusk colour, and set palette 1 to a blend of the two. `getpal()` gives a
list of red, green and blue, and `lerp` blends each part. `k` is 0 for full day and 1 for sunset. Sky, sun, clouds, city and sea all
use palette 1, so they all change together, without redrawing a single tile. Where does `k` come from? In the level's `draw()`:
```js
    const day = things.goal ? clamp(hero.x / things.goal.x, 0, 1) : 0;
    sunset(day);
```
It is simply how far along the level you are: 0 at the start, 1 at the mailbox. Run back to the left and the sun rises again. A warm
tint finishes the effect: `fade(day * 0.14, 31, 14, 6)` blends the whole screen toward orange, a little more as the day goes on. For
a moment after being hurt, another `fade()` makes a red flash instead.

> **In the editors:** in the **Art** tab, click palette 14 and then palette 15 under **Palettes**. Same slots, two moods. Change a
> colour in 15 (make slot 1 a deep green, say), run the game, and watch the title glide into your new evening.

### Step 13: the HUD and the sound
The level calls `camera()` with nothing in it before `drawHud(...)`. Forget that and the hearts would scroll away with the level.
Words are printed with `{ shadow: INK }`, a dark copy one pixel down and right, so they stay readable over a sky that keeps changing
colour. The song sits on channels 0 to 3 and sound effects take turns on channels 7, 6, 5 and 4, so a jump never cuts off the
melody. Both scenes call `music("skyline")`, which is safe: asking for the song that is already playing does nothing.

> **In the editors:** open the **Music** tab. The lanes numbered 1 to 4 are channels 0 to 3 in code; press **S** on the drum lane to
> hear it alone. Then open **Sound effects** and compare `collect` with `hurt`: one rises on a chime, the other falls on a buzz.
### Step 14: the sea, the mailbox, and saving
Falling is checked in the level by height alone: `if (hero.y > WATER_Y + 4)`. A splash, a lost heart, and the courier is put back on
the safe spot from step 6. If the hearts run out, `scene(this, "fade")` switches to the scene that is already running, which runs
its `init()` again: a restart in one line. Reaching the mailbox calls `finish()`:
```js
    this.final = this.time + (things.total - things.got) * MISS_COST;
    this.newBest = !this.best || this.final < this.best;
    if (this.newBest) { this.best = this.final; save("best", this.final); }   // kept for next time
```
The final time is the clock plus 60 frames (one second) for each parcel missed. If there was no best time, or this one is lower,
`save("best", ...)` stores it in the player's browser. The title's `load("best", 0)` in step 2 is the other half. That is all there
is to save data: one line to keep, one line to fetch.

## Common mistakes

- **Drawing the HUD before resetting the camera.** It scrolls off with the level. Call `camera()` first.
- **Calling `particles()` after the camera reset,** or forgetting the last `clip()`. Dust appears in the wrong place; everything
  drawn afterwards is cut to the last box.
- **Painting a roof on the wrong layer.** It looks perfect and you fall straight through, because `collidelayers(2)` only checks
  layer 2. Parcels and pigeon markers must be on layer 2 as well.
- **Blending a palette with itself.** If `sunset()` read from palette 1 and wrote to palette 1, each frame would blend an
  already-blended colour and the sky would rush to dusk and stick. Hence the two spare palettes.
- **Not zeroing speed on a bump.** Leave out `if (hit.y) hero.vy = 0;` and falls become instant.

## Try it

### 1. Change the feel
Make the courier jump higher and fall more slowly. Make the camera lead by 60 pixels. Make each missed parcel cost five seconds.
Make the waves bigger and slower.

**Hint:** `JUMP` and `GRAVITY` in `hero.js` (try `-5.5` and `0.15`; minus is up). `LOOK_AHEAD` in `camera.js`. `MISS_COST` in
`scenes/level.js`, in frames. In `ripple()`, `2.5` is the speed, `0.9` how different each row is from the next, and `0.18` how much
the swing grows toward the bottom.
### 2. Sunset by the clock
Make the day depend on time played, not on how far you have run, reaching full sunset after 90 seconds.

**Hint:** only the line that works out `day` in the level's `draw()` changes. `this.time` counts frames.
```js
    const day = clamp(this.time / (60 * 90), 0, 1);   // full sunset after 90 seconds
```
Now the title's "beat the sunset" is really true.
### 3. Heat haze on the far city
Give the far city a gentle shimmer that gets stronger as the sun goes down.

**Hint:** `lineScroll` works on any layer. The first `layer(1, ...)` call in `drawBackdrop()` is the city, and `k`, the time of day,
is already to hand. `(y) => ...` is a function written in place, like `ripple` without a name.
```js
  layer(1, { parallax: 0.5, lineScroll: (y) => sin(t() * 3 + y * 0.3) * k * 1.5 });
```
### 4. Forget the best time
On the title screen, pressing SELECT (the Shift key) should wipe the best time.

**Hint:** `save(key, null)` forgets a value. In `scenes/title.js`, in `update()`, under `this.glide += 1;`:
```js
    if (btnp("select") && this.best) {
      save("best", null);               // null means "forget it"
      this.best = 0;
      sfx("hurt");
    }
```
The panel shrinks by itself, because `draw()` already checks `this.best`.
### 5. A double jump
Allow one extra jump in mid-air, a little weaker than the first.

**Hint:** the courier must remember whether the air jump has been used, and get it back on landing. The tricky part is the kindness
from step 5: a press in the air is remembered for 6 frames, so it must be marked as used or you would jump again on landing. In
`hero.js`, add the first line to the `hero` object under `hearts: 3,`. Then find the closing bracket of the jump `if` (just after
its `burst(...)` line) and carry it on with the `else if`:
```js
  airJump: true,            // is the second, mid-air jump still unused?
```
```js
  } else if (hero.sinceJumpPress === 0 && !hero.ground && hero.airJump && hero.stun === 0) {
    hero.vy = JUMP * 0.85;            // the second jump is a little weaker
    hero.airJump = false;
    hero.sinceJumpPress = 99;         // used up: do not jump again on landing
    sfx("jump");
  }
  if (hero.ground) hero.airJump = true;   // touching a roof earns it back
```
`hero.sinceJumpPress === 0` means "A was pressed on this very frame". Because this is an `else if`, it only runs when the ordinary
jump did not, so jumping from a roof is unchanged.
### 6. A new scene: how to play
Put a screen of instructions between the title and the level.

**Hint:** a scene is an object with `init`, `update` and `draw`. Give it an `onStart` slot like the title's, and let `main.js` wire
the three together. Add a file called `scenes/howto.js`:
```js
// scenes/howto.js: one screen of instructions between the title and the level.

export const howto = {
  onStart: null,            // main.js fills this in, as it does for the title
  wait: 0,
  init() {
    this.wait = 0;
    fade(0);
  },
  update() {
    this.wait++;
    // ignore the buttons for a moment, so the press that left the title is not read twice
    if (this.wait > 20 && (btnp("a") || btnp("start"))) {
      sfx("select");
      this.onStart();
    }
  },
  draw() {
    cls(8);
    camera();
    panel(24, 20, 192, 120, 8, 2);
    print("How to play", (W - textw("How to play")) / 2, 30, 6);
    print("{DPAD}  RUN", 44, 54, 2, { font: "small" });
    print("{A}  JUMP. HOLD IT TO JUMP HIGHER", 44, 66, 2, { font: "small" });
    print("EVERY PARCEL LEFT BEHIND COSTS 1 SECOND", 44, 78, 2, { font: "small" });
    if (this.wait > 20) print("{A} START RUNNING", 44, 116, 6, { font: "small" });
  },
};
```
In `main.js`, add an import under the other two, and replace the `title.onStart` line with two lines:
```js
import { howto } from './scenes/howto.js';
```
```js
  title.onStart = () => scene(howto, "fade");
  howto.onStart = () => scene(level, "fade");
```
The level still returns to the title, so the instructions show before every run. For a challenge, show them only the first time,
using `save()` and `load()`.

## Where next

- [Making a bigger game](making-a-game.md): scenes and one job per file, stretched to a role-playing game.
- [API reference](api-reference.md): `layer()`, `clip()`, `setpal()` and everything else used here.
