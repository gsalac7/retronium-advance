# API reference

Everything a game can call. This page is generated from `src/help/api-docs.js`
(run `npm run docs` after changing it); the same text appears in the editor's
hints and in the **Reference** panel under the game screen.

A few things to know first:

- **Colour numbers** are 0-255: `palette × 16 + slot`. Colour 37 is palette 2, slot 5.
  Slot 0 of every palette is see-through for tiles and sprites.
- **Positions** are in pixels from the top-left of the screen (240 × 160), moved by `camera()`.
- **Tiles** are 8 × 8 pixels and numbered 0-1023 on a sheet 32 tiles wide, so the tile
  below tile `n` is `n + 32`. Tile 0 means "nothing" on maps.
- **opts** is always an object of named extras, and always optional: `spr(5, x, y, { flipX: true })`.
- A **?** after a name means you can leave it out.

## The game loop (you write these)

### `init()`

You write this in main.js. Runs once when the game starts: set things up here.

```js
function init() { score = 0; music("theme"); }
```

### `update()`

You write this in main.js. Runs 60 times a second: read buttons and move things.

```js
function update() { if (btn("right")) x += 1; }
```

### `draw()`

You write this in main.js. Runs after update(): clear the screen and draw everything, back to front.

```js
function draw() { cls(0); layer(0); spr(1, x, y); }
```

## Screen, camera and colour

### `cls(c?)`

Clear the whole screen to colour c (default 0).

```js
cls(10)
```

### `camera(x?, y?)`

Scroll everything drawn after this by (-x, -y): layers, sprites, shapes and text. camera() resets it (do that before drawing the HUD).

```js
camera(player.x - 112, player.y - 72)
```

### `clip(x?, y?, w?, h?)`

Only draw inside this box of the screen, until clip() with nothing switches it off. Good for windows and split screens.

```js
clip(8, 8, 100, 60)
```

### `setpal(p, slot, r, g, b)`

Change one colour: slot (0-15) of palette p (0-15) becomes red r, green g, blue b, each 0 to 31. Everything drawn with that colour changes at once, even things already on screen this frame.

```js
setpal(2, 5, 31, 20, 0)  // palette 2, slot 5 turns orange
```

### `getpal(p, slot)`

The colour in slot (0-15) of palette p, as a list [r, g, b] with each part 0 to 31.

```js
const [r, g, b] = getpal(0, 4);
```

### `copypal(from, to)`

Copy all 16 colours of one palette onto another.

```js
copypal(8, 3)  // palette 3 now looks like palette 8
```

### `resetpal(p?)`

Put palette p back to the colours saved in the project. resetpal() resets all 16 palettes.

```js
resetpal()
```

### `fade(amount?, r?, g?, b?)`

Blend the whole screen toward a colour (black unless you give r, g, b). 0 is normal, 1 is completely that colour. Stays until you change it.

```js
fade(0.5)          // half dark
fade(1, 31, 31, 31) // white flash
```

### `rgb(r, g, b)`

Pack red, green, blue (each 0-31) into one 15-bit colour number. setpal(p, slot, rgb(31, 0, 0)) also works.

```js
const red = rgb(31, 0, 0);
```

### `W`

The screen width: 240 pixels.

```js
x = clamp(x, 0, W - 16)
```

### `H`

The screen height: 160 pixels.

```js
y = H - 16
```

## Shapes and text

### `pset(x, y, c?)`

Set one pixel to colour c. A colour number is 0-255: palette × 16 + slot.

```js
pset(10, 20, 6)
```

### `pget(x, y)`

The colour number (0-255) of the pixel at x, y.

```js
if (pget(x, y + 8) === 7) onGrass = true;
```

### `line(x0, y0, x1, y1, c?)`

Draw a line from (x0, y0) to (x1, y1).

```js
line(0, 0, 239, 159, 6)
```

### `rect(x, y, w, h, c?)`

The outline of a box, w wide and h tall, with its top-left corner at x, y.

```js
rect(10, 10, 60, 24, 2)
```

### `rectfill(x, y, w, h, c?)`

A filled box.

```js
rectfill(0, 140, 240, 20, 8)
```

### `circ(x, y, r, c?)`

The outline of a circle centred on x, y with radius r.

```js
circ(120, 80, 20, 6)
```

### `circfill(x, y, r, c?)`

A filled circle.

```js
circfill(120, 80, 20, 6)
```

### `panel(x, y, w, h, fill?, border?)`

A window frame with rounded corners: a filled box with a border, for menus and status boxes. It ignores the camera.

```js
panel(8, 8, 90, 40, 1, 2)
print("HP 24/30", 16, 16, 2)
```

### `print(text, x?, y?, c?, opts?)`

Write text. opts is a size (2 doubles it) or { scale, font, shadow }: font "small" or "big", shadow a colour for a 1-pixel drop shadow. \n starts a new line. {A} {B} {L} {R} {START} {SELECT} {DPAD} show the key or gamepad button, whichever the player is using.

```js
print("Press {A} to start", 70, 120, 2, { font: "big", shadow: 1 })
```

### `textw(text, opts?)`

How many pixels wide some text is (same opts as print). Handy for centring.

```js
print(msg, (W - textw(msg)) / 2, 60)
```

### `wrap(text, width, opts?)`

Break text into lines no wider than width pixels. Gives back the text with line breaks in it.

```js
print(wrap(story, 200), 20, 20)
```

### `font(name?)`

Choose the font for every print() after this: "small" (3×5, capitals, 60 letters across) or "big" (5×7 with lowercase, easier to read).

```js
font("big")
```

## Sprites and animations

### `spr(n, x, y, opts?)`

Draw tile n from the ART tab with its top-left corner at x, y. opts: { w, h } size in tiles (up to 8×8 = 64 pixels), { flipX, flipY }, { pal } another palette, { scale } or { scaleX, scaleY } to grow or shrink, { rot } to turn (radians, around the middle; { ox, oy } moves the pivot), and { z } to draw it sorted by depth with the other z sprites.

```js
spr(64, hero.x, hero.y, { w: 2, h: 3, flipX: hero.left, z: hero.y })
```

### `sprites()`

Draw the sprites that were given a z, lowest z first. You only need it to choose when: otherwise it happens after draw(). Call it before layer(3) so roofs cover the characters.

```js
layer(0); layer(1); sprites(); layer(2);
```

### `aspr(name, x, y, opts?)`

Draw the current frame of an animation made in the ART tab. opts as in spr(), plus { start } the frame() it began on, { speed } to override its speed, { frame } to show one exact frame.

```js
aspr(moving ? "hero walk" : "hero idle", x, y, { flipX: left })
```

### `anim(frames, speed?, start?)`

Which tile of a looping animation to show right now. frames is a list of tile numbers, or the name of an ART-tab animation. speed is game frames per picture.

```js
spr(anim([4, 5, 6, 5], 8), x, y)
```

### `animdone(name, start?)`

Has a play-once animation that began on frame `start` finished?

```js
if (animdone("slash", attackStart)) attacking = false;
```

### `sget(x, y)`

Read a pixel of the tile sheet (256×256): its slot number, 0-15.

```js
sget(8, 0)
```

### `sset(x, y, slot)`

Write a pixel of the tile sheet while the game runs. Use it to draw tiles from code.

```js
sset(8, 0, 5)
```

## Maps and background layers

### `usemap(map?)`

Choose which map the game uses: a number or the name from the MAPS tab. layer(), mget() and solid() all work on this map.

```js
usemap("village")
```

### `layer(n?, opts?)`

Draw background layer n (0-3) of the current map, scrolled by the camera. opts: { parallax } 0.5 follows the camera at half speed (looks far away), 0 stays fixed; { x, y } extra scroll; { wrap } repeat forever; { pal } recolour; { lineScroll } a function (y) => extra x scroll for each row of the screen, for waves and heat haze.

```js
layer(0, { parallax: 0.25, wrap: true })
layer(1)
```

### `map(first?, last?, opts?)`

Draw several layers, bottom first. map() draws all four; map(0, 1) draws layers 0 and 1.

```js
map(0, 1); sprites(); map(2, 3);
```

### `mapw()`

The current map's width in tiles (× 8 for pixels).

```js
camX = clamp(camX, 0, mapw() * 8 - W)
```

### `maph()`

The current map's height in tiles.

```js
camY = clamp(camY, 0, maph() * 8 - H)
```

### `mget(x, y, layer?)`

Which tile number is on map cell (x, y)? Cells are 8 pixels, so use flr(px / 8). 0 means empty.

```js
const tile = mget(flr(x / 8), flr(y / 8), 1);
```

### `mset(x, y, n, layer?, opts?)`

Put tile n on map cell (x, y); 0 empties it. Only the running game changes, not your project. opts: { pal, flipX, flipY }.

```js
mset(doorX, doorY, 0, 1)  // open the door
```

### `mcell(x, y, layer?)`

Everything about a map cell: { tile, pal, flipX, flipY }.

```js
if (mcell(tx, ty).flipX) ...
```

### `fget(n, bit?)`

Is flag number bit (0-7) of tile n switched on? Flags are set in the ART tab; flag 0 means solid. Without bit you get all 8 as one number.

```js
if (fget(mget(tx, ty), 1)) inWater = true;
```

### `fset(n, bit, on)`

Switch flag bit (0-7) of tile n on or off from code.

```js
fset(5, 0, true)
```

## Collisions

### `solid(x, y)`

Is there a wall at pixel x, y? True if a tile there (on any collision layer) has flag 0 switched on. Outside the map counts as empty, so put walls round the edge (or check mapw()/maph()) if the player must not walk off.

```js
if (solid(p.x + 4, p.y + 16)) onFloor = true;
```

### `flagat(x, y, bit)`

Does a tile at pixel x, y have this flag? For water, ladders, doors, tall grass...

```js
if (flagat(p.x + 8, p.y + 20, 2)) startBattle();
```

### `collidelayers(...layers)`

Choose which map layers count as walls for solid(), flagat() and move(). collidelayers() means all four.

```js
collidelayers(1)  // only layer 1 blocks
```

### `overlap(a, b)`

Are two things touching? Each is an object with x and y (and w, h if it isn't 8×8).

```js
if (overlap(player, coin)) score++;
```

### `move(obj, dx, dy)`

Move obj (with x, y, w, h) by dx, dy, stopping right at walls (outside the map is not a wall). Returns { x, y, ground }: did it bump sideways, bump up or down, is it standing on something?

```js
const hit = move(p, p.vx, p.vy);
if (hit.y) p.vy = 0;
```

## Buttons

### `btn(b, player?)`

Is button b held down? b is "left" "right" "up" "down" "a" "b" "l" "r" "start" or "select". Keyboard: arrows, Z, X, A, S, Enter, Shift. A gamepad just works. Add 2 for a second gamepad.

```js
if (btn("left")) x -= 1;
```

### `btnp(b, player?)`

Was button b pressed this frame? True only once per press: for jumping, menus and talking.

```js
if (btnp("a")) jump();
```

### `btnr(b, player?)`

Was button b let go this frame? For charge shots and variable jumps.

```js
if (btnr("b")) fire(charge);
```

### `gamepad()`

True if the player last used a gamepad rather than the keyboard.

```js
if (gamepad()) hint = "Hold R to run";
```

## Mouse and touch

### `mouse()`

Where the mouse pointer is on the screen: { x, y, inside }. x is 0-239 and y is 0-159, however big the screen is shown. inside is false when the pointer is somewhere else on the page (x and y then stay at the nearest edge). A finger on a touch screen counts too.

```js
const m = mouse();
if (m.inside) spr(40, m.x - 4, m.y - 4);
```

### `mouseworld()`

Where the pointer is in the game world: the same as mouse() but moved by the camera as it is set right now. Use it to click on things in a scrolling map.

```js
const m = mouseworld();
const tile = mget(flr(m.x / 8), flr(m.y / 8));
```

### `mbtn(n?)`

Is a mouse button held down? n is 0 or "left" (the default), 1 or "right", 2 or "middle". Touching the screen with a finger is the left button.

```js
if (mbtn()) paint(mouse().x, mouse().y);
```

### `mbtnp(n?)`

Was a mouse button pressed this frame? True only once per click, however quick the click.

```js
if (mbtnp("left")) catchAt(mouse());
```

### `mbtnr(n?)`

Was a mouse button let go this frame? For dragging and dropping.

```js
if (mbtnr()) drop(held);
```

### `mwheel()`

How many steps the mouse wheel turned this frame: 1 or more when rolled down (towards you), -1 or less when rolled up, 0 most of the time.

```js
zoom = clamp(zoom - mwheel(), 1, 4)
```

### `cursor(tile?, opts?)`

Change the mouse pointer over the game. cursor(tile) hides the arrow and draws that tile at the pointer instead, on top of everything; opts as in spr(), plus { hotX, hotY }: which pixel of the picture is the pointing tip (default its top-left corner). cursor(false) hides the arrow and draws nothing, for when you draw your own. cursor() brings the arrow back.

```js
cursor(40, { hotX: 4, hotY: 4 })
```

## Sound and music

### `music(song?)`

Play a song from the MUSIC tab, by number or name. Asking for the song that is already playing does nothing, so it is safe to call every frame. music() stops the music.

```js
music("village")
```

### `musicpos(beat?)`

Where the playing song is right now: { beat, secs, bpm, len, song, pos, pattern, row }, or null when no song plays. beat counts quarter notes from the top of the song, with a fraction (12.5 is halfway through beat 12) and keeps counting if the song loops; secs is the same in seconds; len is the song's length in beats; pos, pattern and row say where that is in the MUSIC tab. It reads the sound card's own clock, not counted frames, so it stays in step with what you hear even when a frame is slow: use it for anything that must land on the beat. musicpos(beat) jumps the playing song to that beat, to carry on after a pause.

```js
const m = musicpos();
if (m) glow = 1 - (m.beat % 1);   // brightest on each beat, then fading
```

### `musicvol(v)`

Music loudness from 0 to 1, for notes that start after this. Good for quiet music behind dialogue.

```js
musicvol(0.4)
```

### `sfx(n, ch?)`

Play a sound effect from the SFX tab, by number or name. Effects take turns on channels 7, 6, 5, 4 unless you pick a channel.

```js
sfx("coin")
```

### `sound(ch, note, secs?, vol?, opts?)`

Play one note on channel ch (0-7). note is a name like "C4" or a MIDI number. opts: { inst } an instrument number or name, { slide } semitones to glide.

```js
sound(0, "C5", 0.1, 0.6, { inst: "pluck" })
```

### `play(ch, notes, opts?)`

Play a little tune on channel ch. Each step is an 8th note: a name plays it, "-" holds it, "." is a rest. opts: { bpm, vol, inst, loop }.

```js
play(0, "C4 E4 G4 - . C5", { bpm: 140 })
```

### `quiet(ch?)`

Stop channel ch. quiet() stops everything, music included.

```js
quiet()
```

## Dialogue and scenes

### `say(text, opts?)`

Show a text box that types itself out. The game waits (update() pauses) until the player presses A. Several say() calls show one after another. opts: { who } a name tab, { portrait } the first tile of a 32×32 face (4×4 tiles), { pal }, { top }, { speed }, { bg, fg, border } colours.

```js
say("The bridge is out again.", { who: "Mira", portrait: 320 })
```

### `talking()`

True while a say() box is on screen.

```js
if (!talking() && btnp("a")) say("Hi!")
```

### `scene(obj, how?)`

Switch to another part of the game: obj has its own init, update and draw. Add "fade" to fade through black. scene() tells you the current one.

```js
scene(battle, "fade")
```

## Effects

### `burst(x, y, color?, count?, opts?)`

A puff of particles at x, y. color can be a list: they change from the first to the last as they fade. opts: { speed, life, gravity, size, angle, spread }.

```js
burst(coin.x + 4, coin.y + 4, [6, 5, 4], 12)
```

### `particles()`

Draw the particles now. Only needed to choose when; otherwise they are drawn after draw(). They follow whatever camera() is set at that moment, so call it before you reset the camera for the HUD.

```js
layer(0); particles(); print(score, 4, 4)
```

### `tween(obj, to, frames?, ease?)`

Slide numbers in obj to new values over some frames (60 = 1 second). ease: "out" (default), "in", "inout", "linear", "back", "bounce", "elastic". Or { ease, delay, then }.

```js
tween(menu, { y: 40 }, 30, "back")
```

### `ease(t, kind?)`

An eased version of t (0 to 1), for your own smooth movement.

```js
y = 100 - ease(timer / 60, "bounce") * 60
```

### `shake(amount?, frames?)`

Shake the screen by up to amount pixels (default 3), calming down over frames (default 10).

```js
shake(4, 15)
```

## Save data

### `save(key, value)`

Keep a value (number, text, list or object) after the game is closed. save(key, null) forgets it. Stored in the player's browser, one drawer per project name.

```js
save("slot1", { hp, gold, map: "village", x, y })
```

### `load(key, fallback?)`

Get a saved value back, or fallback if nothing was saved yet.

```js
const game = load("slot1", null);
```

## Debugging

### `log(...values)`

Print values in the Output panel under the screen.

```js
log("hp is", hp)
```

### `watch(name, value)`

Show a value live in the Output panel. Call it every frame.

```js
watch("vy", vy)
```

### `hitbox(x, y, w, h, c?)`

Outline a box, but only while "Show hitboxes" is ticked under the screen.

```js
hitbox(p.x, p.y, 16, 16)
```

## Maths and time

### `t()`

Seconds since the game started.

```js
const bob = sin(t() * 4) * 2;
```

### `frame()`

Frames since the game started (60 per second).

```js
if (frame() % 30 === 0) spawn();
```

### `rnd(n?)`

A random number from 0 up to (not including) n, with decimals.

```js
x = rnd(240)
```

### `rndi(n)`

A random whole number from 0 to n - 1.

```js
const roll = rndi(6) + 1;
```

### `pick(list)`

A random item from a list.

```js
const drop = pick(["potion", "ether", "nothing"]);
```

### `flr(v)`

Round down: flr(3.7) is 3.

```js
const tx = flr(x / 8);
```

### `ceil(v)`

Round up: ceil(3.2) is 4.

```js
ceil(3.2)
```

### `round(v)`

Round to the nearest whole number.

```js
round(3.5)
```

### `abs(v)`

The value without its minus sign.

```js
if (abs(a.x - b.x) < 8) near = true;
```

### `min(a, b, ...)`

The smallest of the values.

```js
hp = min(hp + 5, maxHp)
```

### `max(a, b, ...)`

The biggest of the values.

```js
hp = max(hp - dmg, 0)
```

### `sqrt(v)`

Square root.

```js
sqrt(16)
```

### `sin(angle)`

Sine of an angle in radians: glides between -1 and 1. Bobbing, waves.

```js
y = 60 + sin(t() * 3) * 10
```

### `cos(angle)`

Cosine of an angle in radians. With sin, moves things in circles.

```js
x = 120 + cos(t()) * 40
```

### `atan2(dy, dx)`

The angle (radians) pointing along dx, dy. Use it to aim, or as rot for spr().

```js
const a = atan2(target.y - y, target.x - x);
```

### `sgn(v)`

-1 if v is negative, otherwise 1.

```js
x += sgn(target - x)
```

### `clamp(v, lo, hi)`

Keep v between lo and hi.

```js
x = clamp(x, 0, W - 16)
```

### `lerp(a, b, k)`

Blend from a to b: k = 0 gives a, k = 1 gives b. Smooth cameras!

```js
camX = lerp(camX, p.x - 112, 0.1)
```

### `dist(x0, y0, x1, y1)`

The distance between two points.

```js
if (dist(p.x, p.y, e.x, e.y) < 24) e.chase = true;
```

### `PI`

The number π (3.14159...), half a turn in radians.

```js
spr(1, x, y, { rot: PI / 2 })
```

