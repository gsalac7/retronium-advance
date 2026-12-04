# Tutorial: Firefly Jar

A meadow at night. You hold a glass jar, fireflies drift past, and a click catches the nearest one. When the jar is full you open
the lid and they all fly off again. Nothing can go wrong and nobody loses.

It is here to teach the **mouse**. It is also a tidy lesson in two other things: making a game that works for every kind of player,
and changing colours while the game runs. If you have not read [Tutorial: Hello, Advance](tutorial-hello.md), start there: this page
assumes you know what `init()`, `update()` and `draw()` are, and what a tile and a palette are.

## What you will learn

- Reading the mouse: where it is, clicks, the right button, the wheel. Hiding the arrow and drawing your own pointer.
- Letting the mouse, the keyboard, a gamepad and a finger all play the same game.
- Keeping a list of things that come and go (the fireflies).
- One drawing shown in three palettes, and a sky repainted with `setpal()`.
- Smooth movement with `lerp()`, a little pop with `tween()`, sparks with `burst()`.

## Open it and play

Choose **Project → Example games** and pick **Firefly Jar**. Press **Run** and move the pointer over the game screen.

| What | Mouse | Keyboard | Gamepad |
|---|---|---|---|
| Move the jar | move the pointer | arrow keys | D-pad or left stick |
| Catch the nearest firefly | left click | Z | A |
| Let them all go | right click | X | B |
| Make it earlier or later | wheel | A and S | L and R |

On a touch screen a tap is a left click. Left click and A let the fireflies go when the jar is full, so you never *need* the right
button. The jar holds 8. Rare green fireflies are worth 3 when set free; yellow ones are worth 1.

## A map of the project

**Code**, two files:

| File | Its job |
|---|---|
| `main.js` | The jar, the rules, the sky and the words on screen |
| `fireflies.js` | The fireflies: drifting, blinking, being caught |

**Tiles.** No tile is solid: nothing in this game bumps into anything. There are no animations in the Art tab's list either; the
firefly's two pictures are swapped in code.

| Tile | What it is | Palette |
|---|---|---|
| 1, 3 | sky high up, and the sky glow near the hills (each one flat colour) | 0 |
| 2 | where the two meet: a dotted blend | 0 |
| 4, 10 | a big star, a small star | 0 |
| 5, 11 | hilltops, two shapes | 0 |
| 6 | hill (one flat colour) | 0 |
| 7, 8 | the top of the grass, grass | 0 |
| 32 | the jar (16 × 16: tiles 32, 33, 64, 65) | 0 |
| 36 | the moon (16 × 16: tiles 36, 37, 68, 69) | 0 |
| 38, 39 | firefly: wings up, wings down | 0, 1 or 2, chosen by the code |

**Palettes:**

| Palette | Used for | What to know |
|---|---|---|
| 0 | everything | slots 3, 4, 5 (sky top, sky glow, hills) change while you play; slots 10 and 11 are the firefly's yellow light. Also 1 ink, 2 cream, 9 moon |
| 1 | the rare firefly | the same colours, but slots 10 and 11 are green |
| 2 | a firefly between blinks | the same colours, but slots 10 and 11 are a dull olive |

**Maps.** One, `meadow`, 30 × 20 tiles: one screen, **layer 0** only. From the top: eight rows of sky with stars sprinkled in, a row
of blend, four rows of glow, a row of hilltops, two of hill, the top of the grass, three of grass.

**Music and sound effects:**

| Kind | Number and name | What it is |
|---|---|---|
| Instruments | 0 `music box`, 1 `warm bass` | a thin pulse that fades (the tune); a soft drawn wave |
| Instruments | 2 `chime`, 3 `hush` | a rounder pulse for little signals; a short puff of noise |
| Song | 0 `lullaby` | patterns 0 then 1, at 84 beats a minute, repeating. Channel 0 tune, channel 1 bass |
| Sound effects | 0 `catch`, 3 `hour` | three rising notes; two notes when the time changes (both chime) |
| Sound effects | 1 `free`, 2 `miss` | a long climb up the scale (music box); a soft puff (hush) |

## The walk-through

### Step 1: the numbers at the top
`main.js` begins with the things you might want to change, each with a name, and the jar itself:
```js
const ROOM = 8;             // how many fireflies fit in the jar
const REACH = 12;           // how close (in pixels) the jar must be to catch one

// Everything about the jar. x, y is its middle. "inside" lists who is in it.
const jar = { x: 120, y: 90, size: 1, inside: [], freed: 0 };
```
Note that `x, y` is the jar's *middle*, not its top-left corner. A pointer points with its middle, so this makes the sums easier
later. `inside` is a list that starts empty: `[]`.
### Step 2: starting up
```js
function init() {
  music("lullaby");
  cursor(false);            // hide the arrow: the jar itself shows where the mouse is
  paintSky();
  for (let i = 0; i < 7; i++) addFly();
}
```
`cursor(false)` hides the system arrow while it is over the game. The jar is drawn where the mouse is, so an arrow on top would only
be in the way. (`cursor()` with nothing brings the arrow back, and `cursor(40)` would draw tile 40 as the pointer for you.) Then the
sky is coloured for the starting hour and seven fireflies are added.
### Step 3: where is the mouse, and who holds the jar?
```js
  const m = mouse();

  // Whoever moved last holds the jar: the mouse, or the D-pad.
  if (m.inside && (m.x !== last.x || m.y !== last.y)) byMouse = true;
  last = m;
```
`mouse()` gives back an object: `m.x` and `m.y`, the pointer's place on the game screen in pixels (0 to 239 across, 0 to 159 down,
however large the screen is shown), and `m.inside`, which is false when the pointer has wandered off the game onto the rest of the
page.

Next comes the heart of the game's good manners. A mouse and a D-pad may both move the jar, and the game must decide who is in
charge without asking. `last` is where the mouse was one frame ago. If the pointer is over the game and has *moved* since then, the
mouse takes over. A few lines later, `if (dx !== 0 || dy !== 0) byMouse = false;` hands it to the D-pad when a direction is held. A
mouse lying still changes nothing, which is exactly what you want when someone plays with a gamepad and the pointer happens to be
parked over the screen.
### Step 4: moving the jar
```js
  if (byMouse) {
    // lerp() moves the jar part of the way each frame, so it glides after the mouse
    jar.x = lerp(jar.x, m.x, 0.35);
    jar.y = lerp(jar.y, m.y, 0.35);
  } else {
    jar.x += dx * 2;
    jar.y += dy * 2;
  }
```
`lerp(a, b, k)` means "go from a toward b by the fraction k". With 0.35 the jar covers about a third of the remaining distance every
frame: fast when far away, easing in when close. The jar feels like it has a little weight instead of being nailed to the pointer.
Try 1 (nailed on) and 0.05 (dragging through honey).
```js
  const click = mbtnp();
  if (click) {              // a tap has no "moving there" first, so jump to it
    byMouse = true;
    jar.x = m.x;
    jar.y = m.y;
  }
  jar.x = clamp(jar.x, 10, W - 10);
  jar.y = clamp(jar.y, 26, 132);
```
`mbtnp()` is the mouse's version of `btnp()`: true only on the frame the button goes down. With nothing in the brackets it means the
left button; `mbtnp("right")` is the right one. The jump on a click is there for touch screens: a finger does not glide across the
screen first, it just lands. `clamp(v, lo, hi)` keeps a number inside a range; here it stops the jar going under the two HUD bars or
off the sides.
### Step 5: catch, let go, and the wheel
```js
  if (click || btnp("a")) {
    if (jar.inside.length >= ROOM) letGo();
    else scoop();
  }
  if (mbtnp("right") || btnp("b")) letGo();
```
Every action has two triggers joined with `||` ("or"): a mouse one and a button one. That single habit is what keeps anyone from
being locked out. The first `if` is also kind to one-button players: with a full jar, catch lets go.
```js
  let turn = mwheel();
  if (btnp("r")) turn += 1;
  if (btnp("l")) turn -= 1;
  const next = clamp(hour + sgn(turn), 0, 4);
```
`mwheel()` is how many steps the wheel turned this frame: 1 or more rolled toward you, -1 or less rolled away, 0 most of the time. R
and L add or take away a step, so they act like a wheel. `sgn(turn)` is the direction only, 1 or -1, so a fast spin still counts as
one hour. `hour` runs from 0 (dusk) to 4 (deep night). When it changes, the game calls `paintSky()` and plays `sfx("hour")`.
### Step 6: repainting the sky
```js
const SKY = [
  { slot: 3, dusk: [10, 7, 16], night: [2, 2, 8] },
  { slot: 4, dusk: [24, 12, 13], night: [4, 5, 13] },
  { slot: 5, dusk: [7, 6, 12], night: [2, 4, 8] },
];
```
```js
function paintSky() {
  for (const c of SKY) {
    const k = hour / 4;
    setpal(0, c.slot, lerp(c.dusk[0], c.night[0], k), lerp(c.dusk[1], c.night[1], k), lerp(c.dusk[2], c.night[2], k));
  }
}
```
This is the trick old consoles were famous for. The screen does not store colours; it stores slot numbers.
`setpal(palette, slot, r, g, b)` changes what one slot *means*, and every pixel painted with that slot changes with it. No tile is
redrawn.

The sky uses three slots of palette 0. `SKY` lists two colours for each, as red, green and blue from 0 to 31. `hour / 4` is a number
from 0 to 1, and `lerp` blends each part from the dusk colour to the night colour by that much. Five hours, five skies, from six
colours.

> **In the editors:** open the **Art** tab and click palette 0. Slots 3, 4 and 5 are the sky colours as the project stores them; the
> running game changes them only for itself. Now click tile 2: it is a dotted mix of slots 3 and 4, which is how two flat bands get
> a soft edge. In the **Maps** tab you can see the bands those tiles make.

### Step 7: the fireflies
Open `fireflies.js`. The fireflies live in one list, `flies`, which is exported so `main.js` can use it too. `addFly()` puts a new
one in:
```js
export function addFly(x, y, rare) {
  const fromEdge = x === undefined;
  if (fromEdge) {
    x = rnd(1) < 0.5 ? -6 : W + 6;
    y = 30 + rnd(90);
    rare = rnd(1) < 0.15;                       // about one in seven is the rare green kind
  }
```
It can be called two ways. `addFly()` with nothing means "a new one wanders in" from just off the left or right edge.
`addFly(x, y, rare)` puts a particular firefly at a particular place, which is how freed ones leave the jar. `undefined` is what a
value is when nobody gave one. `rnd(1)` is a random number between 0 and 1, so `rnd(1) < 0.15` is true 15 times in 100.

Each firefly is an object with a place, a direction, a speed, a favourite height (`homeY`), a `wobble` number that drives its
bobbing and blinking, and `shy`: a countdown of 90 frames after being freed during which it cannot be caught. Without `shy`, a click
right after opening the lid would scoop the same firefly straight back in.
```js
    f.x += f.dir * f.speed + sin(f.wobble * 1.7) * 0.3;
    // float gently towards the height it likes, bobbing on the way
    f.y += (f.homeY - f.y) * 0.02 + cos(f.wobble * 2.3) * 0.25;
```
A steady drift plus a little wave. `(f.homeY - f.y) * 0.02` is `lerp` written by hand: close 2% of the gap each frame. Every firefly
starts with a different random `wobble`, so no two move alike. Back in `main.js`, one line keeps the meadow stocked:
```js
  if (flies.length < 5 + hour && frame() % 45 === 0) addFly();
```
`frame() % 45 === 0` is true once every 45 frames, so at most one newcomer every three-quarters of a second, and only while there
are fewer than `5 + hour`. Later at night, more fireflies.
### Step 8: scooping
```js
function scoop() {
  jar.size = 1.3;                               // the jar pops bigger, then settles
  tween(jar, { size: 1 }, 14, "back");
  const f = nearest(jar.x, jar.y, REACH);
  if (!f) { sfx("miss"); return; }
  flies.splice(flies.indexOf(f), 1);            // take it out of the meadow...
  jar.inside.push(f);                           // ...and put it in the jar
  sfx("catch");
  burst(f.x, f.y, [2, f.glow, f.glow + 1], 10, { speed: 0.8 });
}
```
There are no hit boxes here. "Did I catch one?" is a question of distance. `nearest()` in `fireflies.js` walks the list, measures
each firefly with `dist()`, skips the shy ones, and returns the closest within `REACH` pixels, or nothing. Catching is then moving
an object from one list to another.

The pop is two lines. Set the size to 1.3, then ask `tween()` to slide it back to 1 over 14 frames. `"back"` is an *easing*: a style
of movement that overshoots a little before settling. You set it going and forget it. It happens even on a miss, so every click is
answered by something.
### Step 9: letting go
```js
  for (const f of jar.inside) {
    jar.freed += f.rare ? 3 : 1;                // the green ones are rare: worth 3
    addFly(jar.x, jar.y - 6, f.rare);           // back to the meadow, starting at the jar
  }
  burst(jar.x, jar.y - 8, [2, 10, 11], 6 * jar.inside.length, { angle: -PI / 2, spread: 2, speed: 1.6, life: 40 });
```
Each firefly in the jar adds to the score and is put back in the meadow at the mouth of the jar, keeping its kind. The burst is
aimed: `angle: -PI / 2` is straight up, `spread: 2` fans it out, and there are six sparks for every firefly freed, so a full jar
makes a proper fountain. Then the list is emptied and `sfx("free")` plays.
### Step 10: drawing, and one firefly in three palettes
```js
function draw() {
  cls(3);
  layer(0);                                     // sky, hills and grass from the MAPS tab
  spr(MOON, 188, 18, { w: 2, h: 2 });

  drawFlies();
  drawJar();
  particles();                                  // sparks go under the words

  drawHud();
}
```
Back to front: the map, the moon (`w: 2, h: 2` is a block two tiles wide and two tall), the fireflies, the jar over them, the
sparks, then the words. Inside `drawFlies()`:
```js
    const on = lit(f);
    const pal = !on ? 2 : f.rare ? 1 : 0;
    // (x, y) is the middle of the firefly; the picture starts 4 pixels up and left
    spr(anim(WINGS, 6), f.x - 4, f.y - 4, { pal, flipX: f.dir < 0 });
```
`anim(WINGS, 6)` picks a tile from the list `[38, 39]`, changing every 6 frames: a wing flap without an animation in the Art tab.
The palette is chosen each frame. Light off: palette 2. On and rare: palette 1. Otherwise palette 0. The drawing never changes;
slots 10 and 11 just mean yellow, green or dull olive. "On" is another wave, `sin(f.wobble * 1.3) > -0.3`, true most of the time and
false for a short stretch.

A firefly's `glow` is a *colour number*: palette × 16 + slot. Yellow is 10 (palette 0, slot 10) and green is 26 (palette 1, slot
10). `pset()` uses it for the specks of light and `burst()` for the sparks.

> **In the editors:** in the **Art** tab click tile 38, then click palettes 1 and 2 on the left to try them on. Only the two pixels
> of light change.

### Step 11: the jar and its guests
```js
  jar.inside.forEach((f, i) => {
    const a = t() * (1.5 + i * 0.3) + i * 2;
    const x = jar.x + cos(a) * 3, y = jar.y + 2 + sin(a * 1.3) * 3;
    pset(x, y, f.glow);
    pset(x, y + 1, f.glow + 1);
  });
  // the picture is 16x16 and (x, y) is its middle; "scale" grows it around the middle
  spr(JAR, jar.x - 8, jar.y - 8, { w: 2, h: 2, scale: jar.size });
```
A caught firefly is drawn as just two pixels, circling inside the jar. `i` is its place in the list; it changes both the speed and
the starting angle, so eight fireflies make eight different little orbits. The jar is drawn after them. Its middle is see-through
(slot 0), so the lights and the sky show through the glass. `scale: jar.size` is where the tween from step 8 becomes visible.
### Step 12: the HUD, sound and saving
```js
  if (jar.inside.length >= ROOM) hint = byMouse ? "THE JAR IS FULL: CLICK TO LET THEM GO" : "THE JAR IS FULL: {B} LETS THEM GO";
  else if (byMouse) hint = "CLICK: CATCH   RIGHT CLICK: LET GO   WHEEL: TIME";
  else hint = "{DPAD} MOVE   {A} CATCH   {B} LET GO   {L}/{R} TIME";
```
The same `byMouse` that decides who holds the jar decides which hint to show. `{A}`, `{DPAD}` and friends turn into key names or
gamepad names by themselves, but nothing does that for the mouse, so the game keeps its own note.

Sound is four `sfx()` names and one `music()` call; the rest lives in the editors. Nothing is saved: `jar.freed` starts at 0 every
time. Exercise 5 changes that.

> **In the editors:** open **Sound effects** and compare `catch` and `miss`. Same idea, different **Instrument**: a chime for yes, a
> puff of noise for no.

## Common mistakes

- **Using `mbtn()` for a click.** `mbtn()` is true for as long as the button is held, so one click would scoop on every frame. Use
  `mbtnp()` for "once per click".
- **Forgetting the pointer can be outside.** When `m.inside` is false, `m.x` and `m.y` stay at the nearest edge.
- **Leaving out the buttons.** A mouse-only game cannot be played on a gamepad. Give every action a button too.
- **Mixing up slots and colour numbers.** `setpal(0, 3, ...)` takes a palette and a *slot*. `pset(x, y, 26)` takes a
  *colour number*, palette × 16 + slot.
- **Expecting `setpal()` to change the project.** It changes the running game only. Run again and the saved colours are back.
- **Removing from a list you are looping over.** `scoop()` finds the firefly first and removes it afterwards, outside any loop.
  Splicing in the middle of a `for ... of` skips the next item.
- **Mixing up middle and corner.** The jar and the fireflies keep their *middle* in `x, y`, but `spr()` wants a top-left corner.
  That is why the drawing lines subtract 8 and 4.

## Try it

### 1. A smaller jar and a lucky night
Make the jar hold 5. Then make half of all fireflies the rare green kind, worth 10 each.

**Hint:** `ROOM` at the top of `main.js` (the HUD follows by itself, because it prints `ROOM` too); the `0.15` in `addFly()`; and
`f.rare ? 3 : 1` in `letGo()`.
### 2. A heavier jar
Make the jar trail further behind the mouse, and make the D-pad faster to match.

**Hint:** the `0.35` in the two `lerp` lines, and the `2` in `jar.x += dx * 2`.
### 3. Start at dusk
Begin at the earliest hour, with a bigger catching distance.

**Hint:** `let hour = 2;` and `REACH`. There are fewer fireflies at dusk. Which line does that?
### 4. Click the moon
Clicking the moon should move the hour on by one, going round from deep night back to dusk, without scooping.

**Hint:** the moon is drawn at 188, 18 and is 16 pixels across, so its middle is at 196, 26. Use `dist()` between that and the
mouse. Replace the first line of the catch `if` in `update()` (the rest of it stays as it is):
```js
  if (click && dist(m.x, m.y, 196, 26) < 9) {
    hour = (hour + 1) % 5;                        // after deep night comes dusk again
    paintSky();
    sfx("hour");
  } else if (click || btnp("a")) {
```
### 5. Remember the count
Keep SET FREE between visits.

**Hint:** `save(key, value)` and `load(key, fallback)`. The first line goes in `init()`; the second at the end of `letGo()`, after
`sfx("free");`. To start again from nothing, run `save("freed", null)` once.
```js
  jar.freed = load("freed", 0);   // 0 the very first time
```
```js
  save("freed", jar.freed);
```
### 6. Hold to keep scooping
Holding the left button (or A) should keep scooping, four times a second, without clicking each time.

**Hint:** this is the job `mbtn()` is for. You need a countdown so it does not scoop 60 times a second. Add the variable near the
top of `main.js`, then replace the whole catch `if` (four lines, from `if (click || btnp("a")) {` to its closing bracket) with the
second block:
```js
let wait = 0;                // frames until a held button may scoop again
```
```js
  if (wait > 0) wait--;
  const fresh = click || btnp("a");               // a new press
  const held = (mbtn() || btn("a")) && wait === 0;   // still down, and the wait is over
  if (fresh || held) {
    wait = 15;                                    // a quarter of a second
    if (jar.inside.length < ROOM) scoop();
    else if (fresh) letGo();                      // only a new press opens a full jar
  }
```
Why the `fresh` test on the last line? Take it out and hold the button with a nearly full jar to see.
### 7. A third kind: blue
Add a blue firefly, rarer than green and worth 5.

**Hint:** it needs a fourth look for the same drawing, so a new palette. Build palette 3 in `init()` with `copypal()` and `setpal()`
(or make it in the Art tab). Its light is slot 10 of palette 3, which is colour 3 × 16 + 10 = 58. Each firefly must also remember
whether it is blue. In `fireflies.js`, `addFly()` takes one more thing; a new line goes under `rare = ...` in its `if (fromEdge)`
block; and the `rare,` and `glow:` lines of the object change:
```js
export function addFly(x, y, rare, blue) {
```
```js
    blue = !rare && rnd(1) < 0.08;              // and now and then a blue one
```
```js
    rare, blue,
    glow: blue ? 58 : rare ? 26 : 10,
```
In `drawFlies()`, the palette line becomes:
```js
    const pal = !on ? 2 : f.blue ? 3 : f.rare ? 1 : 0;
```
In `main.js`, add three lines to `init()` above `paintSky();`, and change the two lines inside the loop in `letGo()`:
```js
  copypal(0, 3);              // palette 3: the night colours again...
  setpal(3, 10, 14, 22, 31);  // ...with a blue light
  setpal(3, 11, 6, 12, 26);
```
```js
    jar.freed += f.blue ? 5 : f.rare ? 3 : 1;   // green is worth 3, blue 5
    addFly(jar.x, jar.y - 6, f.rare, f.blue);
```
The sparks and the lights in the jar turn blue with no more work, because they all read `f.glow`.
### 8. Shy fireflies
Make fireflies edge away when the jar comes near, so you have to be quick.

**Hint:** `fireflies.js` does not know where the jar is. Rather than have the two files import each other, hand the jar over when
you call, the way `main.js` hands `game` to the HUD in Hello, Advance. The call in `main.js` and the first line of the function in
`fireflies.js` become:
```js
  updateFlies(jar);
```
```js
export function updateFlies(jar) {
```
And inside its loop, just above the "turn round at the edges" comment:
```js
    // edge away from the jar when it comes close
    const d = dist(jar.x, jar.y, f.x, f.y);
    if (d > 0 && d < 24) {
      f.x += (f.x - jar.x) / d * 0.3;
      f.y += (f.y - jar.y) / d * 0.3;
    }
```
`(f.x - jar.x) / d` is "which way is away", as a number between -1 and 1. Multiply by 0.3 and the firefly backs off at a third of a
pixel a frame: slow enough to catch, quick enough to notice. Try 1.5 for a real chase.

## Where next

- [Tutorial: Skyline Courier](tutorial-skyline.md): scrolling layers, jumping and scenes.
- [API reference](api-reference.md): see "Mouse and touch" for `mouseworld()`, `mbtnr()` and the rest.
