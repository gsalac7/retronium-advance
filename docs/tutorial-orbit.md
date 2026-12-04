# Tutorial: how Orbit Garden is made

Orbit Garden is the arcade game that comes with Retronium Advance. You fly a little watering ship around a
smiling planet and splash the dust bunnies that drift in for a nap. It is the example that shows off what the
console can do to a picture *after* it is drawn: turn it, stretch it, recolour it, flash it. This page walks
through how. Every piece of code in the guided walk is copied from the game exactly as it ships.

## What you will learn

- How to **rotate and scale sprites**: aim a ship, squash and stretch it, swing petals round a far-off pivot.
- How **depth** (`z`) lets a moon pass behind a planet and then in front of it.
- How **colour cycling** with `setpal()` makes stars twinkle and an aurora flow without redrawing anything.
- How **fades and flashes** work, for the whole screen and for one palette.
- How **particles, screen shake and tweens** add feel for one line each.
- How **samples** (short recordings) can be built from a formula, and how to play single notes from code.
- How three **scenes** share one sky and one planet.

## Open it and play

Choose **Project > Example games** and pick **Orbit Garden**. Press **Run** and click the game screen.

| Button | Key | Does |
|---|---|---|
| Left, Right | arrow keys | turn the ship |
| A or Up | Z or up arrow | fly the way the nose points |
| Down | down arrow | brake gently |
| B | X | hold to fill the watering can, let go to splash |
| L, R | A, S | dash sideways; nothing can bump you mid-dash, and you pop bunnies you touch |
| Start | Enter | pause |

The planet's five petals are your lives: each bunny that lands wilts one. A quick tap of B throws a small
drop; holding B past half-way throws a big one that passes through several bunnies. Bunnies drop seeds, and
every fifth seed regrows a petal. Four splashes in a row raise the score multiplier, up to x5. A "day" is 20
seconds, and each one is a little busier.

## A map of the project

| File | Its job |
|---|---|
| `main.js` | Starts the game and keeps the sky twinkling. |
| `state.js` | Shared things: tile numbers, palettes, the `game` object, the scene list, scoring. |
| `stars.js` | The scrolling sky and its two colour tricks. |
| `ship.js` | Flying, dashing, charging and splashing. |
| `planet.js` | The planet, its petals, moon and fireflies. |
| `things.js` | Dust bunnies, seeds, and the arrows that point at bunnies off screen. |
| `scenes/title.js`, `scenes/play.js`, `scenes/over.js` | The three screens. |

**Tiles.** The sheet is 32 tiles wide. `state.js` gives each picture a name in `T`, such as `T.SHIP`.

| Tiles | What | Size |
|---|---|---|
| 1, 2, 3 | far stars: dim, medium, bright | 8 x 8 |
| 4 to 9 | aurora curtain: top, middle and bottom, each in an A and a B version | 8 x 8 |
| 10 | near star, a little sparkle | 8 x 8 |
| 11, 12, 13, 14 | HUD petal in bloom, HUD petal wilted, arrow, firefly | 8 x 8 |
| 32, 34 | ship facing right, water drop flying right | 16 x 16 |
| 36, 38, 40, 42 | dust bunny, seed, petal (tip up), moon | 16 x 16 |
| 96 | the planet | 64 x 64 |
| 104, 108, 112 | planet face: happy, eyes shut, ouch | 32 x 16 |

**Palettes.** `state.js` names these too, in `PAL`.

| Palette | Used for |
|---|---|
| 0 | text, shapes and sparks |
| 1 | far stars; slots 1 to 3 are cycled |
| 2 | aurora; slots 1 to 8 are cycled |
| 3, 4, 5 | the planet, the ship, dust bunnies |
| 6 | small things: drops, seeds, petals, moon |
| 7 | the same as 6 but with grey, wilted petals |
| 8 | all cream: the "just got hit" flash |
| 9 | the planet blushing red |

**Map.** One map, `sky`, 64 x 40 tiles. Layer 0 is far stars, layer 1 two aurora ribbons, layer 2 a few near
sparkles. There are no animations: everything that moves is moved by code.

**Sound.** Ten instruments: 0 `glass bell`, 1 `moss bass`, 5 `dew pad` and 7 `whine` are drawn waves; 2 `kick`,
3 `pluck` and 6 `chirp` are samples; 4 `tick` and 9 `puff` are noise; 8 `blip` is a pulse wave. Two songs:
`garden` (patterns 0, 1, 0, 2 at 112 bpm, on channels 0 to 5) and the sleepy `drift` (patterns 3, 4 at 84 bpm)
for the title and the end. Twelve sound effects: 0 `shoot`, 1 `blast`, 2 `charge`, 3 `pop`, 4 `pickup`,
5 `ouch`, 6 `bump`, 7 `dash`, 8 `bloom`, 9 `lose`, 10 `blip`, 11 `day`.

## The guided walk

### 1. Start-up and scenes

A **scene** is an object with its own `init()`, `update()` and `draw()`; `scene(obj)` hands the game loop to
one. Each scene file ends by adding itself to a shared list in `state.js` (`scenes.play = playScene;`), and
`main.js` imports the three files just to run them. That way the title can say `scene(scenes.play, 'fade')`
without importing `play.js`, which matters because the game-over screen wants to go to both: files that
import each other in a ring trip over one another.

```js
function init() {
  font('small');
  scene(scenes.title);
}

// When a game uses scene(), this update() still runs first on every frame,
// whichever scene is showing. So it is the right home for something that
// never stops: the twinkling of the sky.
function update() {
  twinkle();
}
```

Every scene's `init()` begins with `resetpal();` and `fade(0);`. Palette changes and fades stay until you
undo them, so each screen cleans up whatever the last one left behind.

### 2. Shared state

A file that imports a plain number gets a *copy*, which goes stale. So everything that changes lives inside
objects in `state.js`: `game` (score, petals, combo, day, flash), `cam` and `hud`. Every file that imports
the object sees the same live values. `resetGame()` refills `game` with `Object.assign` rather than making a
new object, for the same reason.

### 3. The main loop

`scenes/play.js` mostly calls the other files in the right order:

```js
    if (game.paused || game.over) return;

    game.time++;
    if (game.time % DAY === 0) {
      game.day++;
      banner();
      sfx('day', 6);
    }
    updateShip();
    updateShots();
    updateThings();
    updatePlanet();
    updateFloaters();
    follow();
    if (game.petals <= 0) endGame();
```

Pausing is just returning early: nothing moves, but `draw()` still runs. Drawing goes back to front:

```js
    camera(cam.x, cam.y);
    drawSky();
    drawPlanet(false);
    drawThings();
    drawShip();
    // Everything above was given a z, so nothing has been drawn yet. sprites()
    // draws them all now, sorted. Doing it here keeps the HUD on top of them.
    sprites();
    particles();
    drawFloaters();
    camera();          // back to plain screen positions for the HUD
    drawArrows();
    drawHud();
```

The sky is three `layer()` calls with `wrap: true` and a different `parallax` each (0.15, 0.35, 0.7), so far
stars barely move and near ones slide past. The camera looks a little ahead of the ship and glides:
`cam.x = lerp(cam.x, tx, 0.08);` closes 8% of the gap each frame.

### 4. Rotating and scaling sprites

`spr()` takes a few extras that change how a picture is drawn. `rot` turns it (in radians: `PI` is half a
turn), `scale` grows or shrinks it, `scaleX` and `scaleY` do so separately. All work around the middle of the
picture unless you move the pivot with `ox` and `oy`.

**Aiming.** The ship's art faces right, and angle 0 points right, so its angle is its `rot`:

```js
  spr(T.SHIP, s.x - 8, s.y - 8, { w: 2, h: 2, rot: s.a, scaleX: s.stretch, scaleY: 2 - s.stretch, pal: blink ? PAL.CREAM : null, z: 40 });
```

Draw anything that will rotate **facing right**, and it needs no correction. The `- 8` puts the middle of the
16 x 16 picture on the ship's position. A drop has no angle of its own, so it points along its speed:
`rot: atan2(d.vy, d.vx)`. The off-screen arrows use the same trick to point at a bunny.

**Squash and stretch.** `scaleX: s.stretch, scaleY: 2 - s.stretch` pull in opposite directions: when one is
1.5 the other is 0.5. A dash sets the stretch and lets a tween relax it:

```js
  s.stretch = 1.5;
  tween(s, { stretch: 1 }, 18);
```

A big splash does the opposite (`0.6`, then back with the springy `'elastic'` ease). The planet squashes the
same way when bumped.

**Popping in.** A bunny starts with `size: 0.1` and `tween(b, { size: big ? 1.7 : 1 }, 40, 'back');` grows it,
overshooting a little. Things that appear by growing never look like they were switched on.

**A far-off pivot.** Five petals ring the planet, drawn from one picture:

```js
    spr(T.PETAL, cx - 8, cy - REACH - 8, {
      w: 2, h: 2, ox: 8, oy: REACH + 8,
      rot: planet.rot + i * PI * 2 / 5, scale: p.size * breathe,
      pal: p.on ? null : PAL.WILT,          // same art, grey palette
      z: -1,
    });
```

The petal is placed straight above the planet. `ox` and `oy` move the pivot to a point `REACH` pixels *below*
the petal's middle, which is the planet's middle. Now one `rot` swings the petal round the planet, and
`scale` slides it in and out along that spoke. A wilted petal is the same art with another palette.

**Depth.** A sprite with a `z` waits, and `sprites()` draws them sorted, lowest first. The planet is `z: 0`:

```js
  const depth = sin(moon.a);
  spr(T.MOON, cx + cos(moon.a) * 62 - 8, cy + depth * 18 - cos(moon.a) * 8 - 8, { w: 2, h: 2, rot: moon.a * 2, scale: 1 + depth * 0.25, z: depth > 0 ? 5 : -5 });
```

`cos` and `sin` of one angle trace a loop. `depth` says which half of it the moon is on; that picks a `z`
above or below the planet, and a slightly larger or smaller `scale`. Together they read as "near" and "far".

> **See it in the editors.** In the **Art** tab, click tile 32 and drag over the 2 x 2 block: the ship faces
> right. Tile 96 is the planet, 8 x 8 tiles. It is shaded lighter in the middle and darker at the rim, which
> looks the same whichever way it is turned, so it can spin without the light spinning too.

### 5. Movement and collisions

The ship keeps a speed (`vx`, `vy`) and only ever *adds* to it, so it drifts:

```js
  if (btn('a') || btn('up')) {
    s.vx += fx * PUSH;
    s.vy += fy * PUSH;
```

`fx` and `fy` are `cos(s.a)` and `sin(s.a)`: one step forward along the nose. Each frame the speed is
multiplied by `0.985`, a little drag, and bounced softly at the edges of the world. B uses all three button
questions: `btn('b')` while held fills the can, `btnr('b')` on release throws it, and `btnp()` catches the
single frame a dash button goes down.

Everything is round, so collisions are distances: `dist(d.x, d.y, b.x, b.y) > reach + d.r` means "this drop
is too far from this bunny to touch". Lists are walked backwards (`for (let i = bunnies.length - 1; i >= 0;
i--)`) so removing one does not skip the next.

### 6. Colour cycling with setpal

The screen stores colour *numbers*. Change the colour in a palette slot and every pixel using that slot
changes at once, even on a map 64 tiles wide. `stars.js` passes colours along a row of slots like a bucket chain:

```js
function cycle(p, first, count) {
  const last = first + count - 1;
  const saved = getpal(p, last);
  for (let slot = last; slot > first; slot--) {
    const c = getpal(p, slot - 1);
    setpal(p, slot, c[0], c[1], c[2]);
  }
  setpal(p, first, saved[0], saved[1], saved[2]);
}
```

```js
  if (frame() % 9 === 0) cycle(PAL.FAR, 1, 3);
  if (frame() % 5 === 0) cycle(PAL.AURORA, 1, 8);
```

The far stars are three tiles drawn in slots 1, 2 and 3 (dim, medium, bright); swapping the colours round
makes them twinkle out of step. The aurora tiles are striped with slots 1 to 8 in order, two pixels each, so
sliding the colours along makes the stripes appear to flow sideways. The art never changes. The aurora's
wobble is a separate trick: `lineScroll: (y) => sin(y * 0.09 + t() * 1.4) * 4` shifts each row of the screen
sideways by its own amount.

> **See it in the editors.** In the **Art** tab choose palette 2 and look at tiles 4 to 9. The eight colours
> rise from dark teal to green and sink to violet: a ring, so the cycle has no visible seam.

### 7. Fades and flashes

When a bunny lands, `hurtPlanet()` flashes two ways at once:

```js
  copypal(PAL.HURT, PAL.PLANET);
  game.hurt = 12;
  // 2. the whole screen jumps toward white and settles back (see fade() in play.js)
  game.flash = 0.6;
  tween(game, { flash: 0 }, 20);
```

`copypal()` pours the reddish palette 9 over the planet's palette, so the planet blushes with no new art;
twelve frames later `resetpal(PAL.PLANET)` puts its own colours back. The white flash is one line at the end
of `draw()`: `fade(game.flash, 31, 31, 31);`. `fade()` blends the whole screen toward a colour (black unless
you name one), and a tween slides the amount back to 0. Sprites flash by being drawn with the all-cream
palette for a few frames: `pal: b.flash > 0 ? PAL.CREAM : null`. And `scene(scenes.over, 'fade')` is the
console's own fade through black between screens.

### 8. Particles, shake and tweens

Each of these is one call, and the console moves them for you:

- `burst(x, y, colours, count, opts)` throws particles. The engine trail aims them backwards with
  `{ angle: s.a + PI, spread: 0.7 }`; confetti on the end screen falls with `gravity: 0.04`.
- `shake(4, 16)` rattles the screen for 16 frames.
- `tween(obj, { name: value }, frames, ease)` slides a number. Tweens can be chained with `then`:

```js
  tween(hud, { bannerY: 24 }, 30, {
    ease: 'back',
    then: () => tween(hud, { bannerY: -16 }, 30, { ease: 'in', delay: 70 }),
  });
```

The "Day 2" banner slides down, and only when it has arrived does the second tween start: wait 70 frames,
slide away. The floating "+10" numbers, the hop of the score and the counting-up total on the end screen are
tweens too. The HUD is plain drawing after `camera()` is reset: five petal tiles, five seed pips made with
`rectfill`, and the score right-aligned with `textw()`.

### 9. Sound: samples built in code

Three instruments are **samples**: short recordings. These were never recorded. The project's builder
(`src/examples/orbit-sound.js` in the console's source) makes each from a formula, one number per 1/22050 of
a second. The kick drum is a sine wave whose pitch drops very fast while it fades out:

```js
  const kick = pcm(0.22, (t) => Math.sin(TAU * (48 * t + 5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 13));
```

`pluck` starts as one wave-length of noise, replayed over and over while averaging neighbours, so the harsh
edge melts into a pure tone like a real string. `chirp` is a sine that swoops upward. In your own project you
get a sample by importing a sound file on the Instruments page; see [Music](music-editor.md).

The game also plays single notes with `sound()`. While the can fills, the pitch follows the charge:

```js
    if (s.charge % 6 === 0) sound(7, 52 + s.charge * 0.6, 0.12, 0.35, { inst: 'whine', slide: 1.5 });
```

The music uses channels 0 to 5, so every effect names channel 6 or 7 (`sfx('pop', 6)`) and never knocks out
part of the tune. Pausing calls `musicvol(0.25)` so the tune steps back.

### 10. Saving the best score

`resetGame()` reads it with `game.best = load('best', 0);` and `endGame()` writes it:
`save('best', game.best);`. It is kept in the browser, so it is still there tomorrow.

## Common mistakes

- **Drawing rotating art facing up.** Angle 0 points right. Art that faces right needs no correction.
- **Forgetting the half-size offset.** `spr()` places the top-left corner; subtract half the picture's size.
- **Mixing `z` and plain sprites.** A sprite without `z` is drawn at once; one with `z` waits for `sprites()`.
- **Drawing the HUD before `sprites()`.** The waiting sprites would land on top of it.
- **Leaving a palette or fade changed.** They stay until undone. Call `resetpal()` and `fade(0)` in `init()`.
- **Sharing a number with `export let`.** Other files get a stale copy. Put it in an object.
- **Removing from a list while walking it forwards.** Walk it backwards.

## Try it

Solutions 4 to 9 were each run in the game to make sure they work.

### 1. A nimbler ship

*Hint:* `const TURN = 0.075;` at the top of `ship.js`. Try `0.1`. `PUSH` and `TOP` are just below.

### 2. Shorter days

*Hint:* `const DAY = 1200;` in `scenes/play.js` is in frames. `600` is ten seconds.

### 3. A faster aurora

*Hint:* in `twinkle()` in `stars.js`, the `5` in `frame() % 5` is how many frames pass between steps. To make
it flow the other way, write a second `cycle` that passes colours from each slot to the one *before* it.

### 4. A warning when one petal is left

Make the last petal in the HUD throb. *Hint:* `spr()` takes `scale`. In `drawHud()` in `scenes/play.js`,
replace the first line with:

```js
  for (let i = 0; i < 5; i++) {
    const last = game.petals === 1 && i === 0;
    spr(i < game.petals ? T.PETAL_ON : T.PETAL_OFF, 3 + i * 9, 3, { scale: last ? 1 + sin(t() * 8) * 0.25 : 1 });
  }
```

### 5. Dim the screen while paused

*Hint:* `fade(0.5)` is half dark. Replace the last line of `draw()` in `scenes/play.js` with:

```js
    if (game.paused) fade(0.5);
    else fade(game.flash, 31, 31, 31);
```

The "Paused" panel dims too, because `fade()` works on the whole finished screen.

### 6. A rising note for combos

Make each splash in a row ring a little higher. *Hint:* `sound()` takes a note number, and 60 is middle C.
In `pop()` in `things.js`, after `game.combo++;` add:

```js
  sound(7, 60 + min(12, game.combo), 0.12, 0.5, { inst: 'pluck' });
```

### 7. A second moon

*Hint:* copy the moon's line in `drawPlanet()` and change the numbers. In `planet.js`, just above the
fireflies:

```js
  // a second, smaller moon on a wider loop, going the other way
  const a2 = 2 - moon.a * 0.6, depth2 = sin(a2);
  spr(T.MOON, cx + cos(a2) * 84 - 8, cy + depth2 * 12 - 8, { w: 2, h: 2, rot: a2 * 3, scale: 0.6 + depth2 * 0.15, z: depth2 > 0 ? 5 : -5 });
```

### 8. Flowers that blink

The planet's flowers are drawn in slots 8 (pink) and 9 (yellow) of palette 3. Make them swap colours twice a
second. *Hint:* that is a cycle of two slots. In `twinkle()` in `stars.js` add:

```js
  if (frame() % 30 === 0) cycle(PAL.PLANET, 8, 2);
```

It keeps working after a blush, because the blush ends with `resetpal(PAL.PLANET)`.

### 9. A comet worth 100 points

At the start of each new day, send a comet across the top of the garden. Splash it for a bonus.
*Hint:* it is a small spinning moon with a particle trail, and it lives in `things.js` beside the bunnies.

```js
// things.js: beside "let wait = 90;"
let comet = null;   // one at a time: { x, y, vx, vy, rot }, or null when the sky is clear

// things.js: two new functions
export function launchComet() {
  const fromLeft = rnd() < 0.5;
  comet = { x: fromLeft ? -20 : WORLD.w + 20, y: 20 + rnd(40), vx: fromLeft ? 1.6 : -1.6, vy: 0.25, rot: 0 };
}

function updateComet() {
  if (!comet) return;
  comet.x += comet.vx;
  comet.y += comet.vy;
  comet.rot += 0.2;
  if (frame() % 2 === 0) burst(comet.x, comet.y, [2, 9, 10, 15], 1, { speed: 0.3, life: 24 });
  for (const d of shots) {
    if (d.life <= 0 || dist(d.x, d.y, comet.x, comet.y) > 8 + d.r) continue;
    burst(comet.x, comet.y, [6, 2, 9], 30, { speed: 2.2, life: 36, size: 2 });
    addScore(100, comet.x, comet.y - 8);
    sfx('bloom', 6);
    shake(3, 10);
    comet = null;
    return;
  }
  if (comet.x < -30 || comet.x > WORLD.w + 30) comet = null;
}

// things.js: first line inside resetThings()
  comet = null;
// things.js: first line inside updateThings()
  updateComet();
// things.js: first line inside drawThings()
  if (comet) spr(T.MOON, comet.x - 8, comet.y - 8, { w: 2, h: 2, rot: comet.rot, scale: 0.7, z: 25 });

// scenes/play.js: add launchComet to the import from things.js...
import { resetThings, updateThings, drawThings, drawArrows, launchComet } from '../things.js';
// ...and call it where the day changes, after banner();
      launchComet();
```

## Where next

- [API reference](api-reference.md): `spr`, `setpal`, `fade`, `tween`, `burst` and the rest, with examples.
- [Music](music-editor.md): instruments, and importing a sample of your own.
- [Tutorial: Lantern Road](tutorial-lantern.md): the role-playing counterpart, with maps, dialogue and a battle.
