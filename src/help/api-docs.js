// =====================================================================
//  api-docs.js: a short guide to every function a game can call.
// ---------------------------------------------------------------------
//  One list, used three ways: the code editor's hints (autocomplete and
//  hover), the in-app Reference panel, and docs/api-reference.md (which
//  `npm run docs` writes from this file). A test checks that this list
//  and the real API never drift apart.
//  Each entry: group, args (names, ? marks optional ones), what it
//  does, and an example.
// =====================================================================

export const API_GROUPS = [
  ['loop', 'The game loop (you write these)'],
  ['screen', 'Screen, camera and colour'],
  ['shapes', 'Shapes and text'],
  ['sprites', 'Sprites and animations'],
  ['maps', 'Maps and background layers'],
  ['collide', 'Collisions'],
  ['input', 'Buttons'],
  ['mouse', 'Mouse and touch'],
  ['sound', 'Sound and music'],
  ['story', 'Dialogue and scenes'],
  ['juice', 'Effects'],
  ['data', 'Save data'],
  ['debug', 'Debugging'],
  ['math', 'Maths and time'],
];

export const API_DOCS = {
  // ---- game loop ----
  init: { group: 'loop', kind: 'yours', args: [], doc: 'You write this in main.js. Runs once when the game starts: set things up here.', ex: 'function init() { score = 0; music("theme"); }' },
  update: { group: 'loop', kind: 'yours', args: [], doc: 'You write this in main.js. Runs 60 times a second: read buttons and move things.', ex: 'function update() { if (btn("right")) x += 1; }' },
  draw: { group: 'loop', kind: 'yours', args: [], doc: 'You write this in main.js. Runs after update(): clear the screen and draw everything, back to front.', ex: 'function draw() { cls(0); layer(0); spr(1, x, y); }' },

  // ---- screen, camera, colour ----
  cls: { group: 'screen', args: ['c?'], doc: 'Clear the whole screen to colour c (default 0).', ex: 'cls(10)' },
  camera: { group: 'screen', args: ['x?', 'y?'], doc: 'Scroll everything drawn after this by (-x, -y): layers, sprites, shapes and text. camera() resets it (do that before drawing the HUD).', ex: 'camera(player.x - 112, player.y - 72)' },
  clip: { group: 'screen', args: ['x?', 'y?', 'w?', 'h?'], doc: 'Only draw inside this box of the screen, until clip() with nothing switches it off. Good for windows and split screens.', ex: 'clip(8, 8, 100, 60)' },
  setpal: { group: 'screen', args: ['p', 'slot', 'r', 'g', 'b'], doc: 'Change one colour: slot (0-15) of palette p (0-15) becomes red r, green g, blue b, each 0 to 31. Everything drawn with that colour changes at once, even things already on screen this frame.', ex: 'setpal(2, 5, 31, 20, 0)  // palette 2, slot 5 turns orange' },
  getpal: { group: 'screen', args: ['p', 'slot'], doc: 'The colour in slot (0-15) of palette p, as a list [r, g, b] with each part 0 to 31.', ex: 'const [r, g, b] = getpal(0, 4);' },
  copypal: { group: 'screen', args: ['from', 'to'], doc: 'Copy all 16 colours of one palette onto another.', ex: 'copypal(8, 3)  // palette 3 now looks like palette 8' },
  resetpal: { group: 'screen', args: ['p?'], doc: 'Put palette p back to the colours saved in the project. resetpal() resets all 16 palettes.', ex: 'resetpal()' },
  fade: { group: 'screen', args: ['amount?', 'r?', 'g?', 'b?'], doc: 'Blend the whole screen toward a colour (black unless you give r, g, b). 0 is normal, 1 is completely that colour. Stays until you change it.', ex: 'fade(0.5)          // half dark\nfade(1, 31, 31, 31) // white flash' },
  rgb: { group: 'screen', args: ['r', 'g', 'b'], doc: 'Pack red, green, blue (each 0-31) into one 15-bit colour number. setpal(p, slot, rgb(31, 0, 0)) also works.', ex: 'const red = rgb(31, 0, 0);' },
  W: { group: 'screen', value: true, args: [], doc: 'The screen width: 240 pixels.', ex: 'x = clamp(x, 0, W - 16)' },
  H: { group: 'screen', value: true, args: [], doc: 'The screen height: 160 pixels.', ex: 'y = H - 16' },

  // ---- shapes and text ----
  pset: { group: 'shapes', args: ['x', 'y', 'c?'], doc: 'Set one pixel to colour c. A colour number is 0-255: palette × 16 + slot.', ex: 'pset(10, 20, 6)' },
  pget: { group: 'shapes', args: ['x', 'y'], doc: 'The colour number (0-255) of the pixel at x, y.', ex: 'if (pget(x, y + 8) === 7) onGrass = true;' },
  line: { group: 'shapes', args: ['x0', 'y0', 'x1', 'y1', 'c?'], doc: 'Draw a line from (x0, y0) to (x1, y1).', ex: 'line(0, 0, 239, 159, 6)' },
  rect: { group: 'shapes', args: ['x', 'y', 'w', 'h', 'c?'], doc: 'The outline of a box, w wide and h tall, with its top-left corner at x, y.', ex: 'rect(10, 10, 60, 24, 2)' },
  rectfill: { group: 'shapes', args: ['x', 'y', 'w', 'h', 'c?'], doc: 'A filled box.', ex: 'rectfill(0, 140, 240, 20, 8)' },
  circ: { group: 'shapes', args: ['x', 'y', 'r', 'c?'], doc: 'The outline of a circle centred on x, y with radius r.', ex: 'circ(120, 80, 20, 6)' },
  circfill: { group: 'shapes', args: ['x', 'y', 'r', 'c?'], doc: 'A filled circle.', ex: 'circfill(120, 80, 20, 6)' },
  panel: { group: 'shapes', args: ['x', 'y', 'w', 'h', 'fill?', 'border?'], doc: 'A window frame with rounded corners: a filled box with a border, for menus and status boxes. It ignores the camera.', ex: 'panel(8, 8, 90, 40, 1, 2)\nprint("HP 24/30", 16, 16, 2)' },
  print: { group: 'shapes', args: ['text', 'x?', 'y?', 'c?', 'opts?'], doc: 'Write text. opts is a size (2 doubles it) or { scale, font, shadow }: font "small" or "big", shadow a colour for a 1-pixel drop shadow. \\n starts a new line. {A} {B} {L} {R} {START} {SELECT} {DPAD} show the key or gamepad button, whichever the player is using.', ex: 'print("Press {A} to start", 70, 120, 2, { font: "big", shadow: 1 })' },
  textw: { group: 'shapes', args: ['text', 'opts?'], doc: 'How many pixels wide some text is (same opts as print). Handy for centring.', ex: 'print(msg, (W - textw(msg)) / 2, 60)' },
  wrap: { group: 'shapes', args: ['text', 'width', 'opts?'], doc: 'Break text into lines no wider than width pixels. Gives back the text with line breaks in it.', ex: 'print(wrap(story, 200), 20, 20)' },
  font: { group: 'shapes', args: ['name?'], doc: 'Choose the font for every print() after this: "small" (3×5, capitals, 60 letters across) or "big" (5×7 with lowercase, easier to read).', ex: 'font("big")' },

  // ---- sprites ----
  spr: { group: 'sprites', args: ['n', 'x', 'y', 'opts?'], doc: 'Draw tile n from the ART tab with its top-left corner at x, y. opts: { w, h } size in tiles (up to 8×8 = 64 pixels), { flipX, flipY }, { pal } another palette, { scale } or { scaleX, scaleY } to grow or shrink, { rot } to turn (radians, around the middle; { ox, oy } moves the pivot), and { z } to draw it sorted by depth with the other z sprites.', ex: 'spr(64, hero.x, hero.y, { w: 2, h: 3, flipX: hero.left, z: hero.y })' },
  sprites: { group: 'sprites', args: [], doc: 'Draw the sprites that were given a z, lowest z first. You only need it to choose when: otherwise it happens after draw(). Call it before layer(3) so roofs cover the characters.', ex: 'layer(0); layer(1); sprites(); layer(2);' },
  aspr: { group: 'sprites', args: ['name', 'x', 'y', 'opts?'], doc: 'Draw the current frame of an animation made in the ART tab. opts as in spr(), plus { start } the frame() it began on, { speed } to override its speed, { frame } to show one exact frame.', ex: 'aspr(moving ? "hero walk" : "hero idle", x, y, { flipX: left })' },
  anim: { group: 'sprites', args: ['frames', 'speed?', 'start?'], doc: 'Which tile of a looping animation to show right now. frames is a list of tile numbers, or the name of an ART-tab animation. speed is game frames per picture.', ex: 'spr(anim([4, 5, 6, 5], 8), x, y)' },
  animdone: { group: 'sprites', args: ['name', 'start?'], doc: 'Has a play-once animation that began on frame `start` finished?', ex: 'if (animdone("slash", attackStart)) attacking = false;' },
  sget: { group: 'sprites', args: ['x', 'y'], doc: 'Read a pixel of the tile sheet (256×256): its slot number, 0-15.', ex: 'sget(8, 0)' },
  sset: { group: 'sprites', args: ['x', 'y', 'slot'], doc: 'Write a pixel of the tile sheet while the game runs. Use it to draw tiles from code.', ex: 'sset(8, 0, 5)' },

  // ---- maps ----
  usemap: { group: 'maps', args: ['map?'], doc: 'Choose which map the game uses: a number or the name from the MAPS tab. layer(), mget() and solid() all work on this map.', ex: 'usemap("village")' },
  layer: { group: 'maps', args: ['n?', 'opts?'], doc: 'Draw background layer n (0-3) of the current map, scrolled by the camera. opts: { parallax } 0.5 follows the camera at half speed (looks far away), 0 stays fixed; { x, y } extra scroll; { wrap } repeat forever; { pal } recolour; { lineScroll } a function (y) => extra x scroll for each row of the screen, for waves and heat haze.', ex: 'layer(0, { parallax: 0.25, wrap: true })\nlayer(1)' },
  map: { group: 'maps', args: ['first?', 'last?', 'opts?'], doc: 'Draw several layers, bottom first. map() draws all four; map(0, 1) draws layers 0 and 1.', ex: 'map(0, 1); sprites(); map(2, 3);' },
  mapw: { group: 'maps', args: [], doc: 'The current map\'s width in tiles (× 8 for pixels).', ex: 'camX = clamp(camX, 0, mapw() * 8 - W)' },
  maph: { group: 'maps', args: [], doc: 'The current map\'s height in tiles.', ex: 'camY = clamp(camY, 0, maph() * 8 - H)' },
  mget: { group: 'maps', args: ['x', 'y', 'layer?'], doc: 'Which tile number is on map cell (x, y)? Cells are 8 pixels, so use flr(px / 8). 0 means empty.', ex: 'const tile = mget(flr(x / 8), flr(y / 8), 1);' },
  mset: { group: 'maps', args: ['x', 'y', 'n', 'layer?', 'opts?'], doc: 'Put tile n on map cell (x, y); 0 empties it. Only the running game changes, not your project. opts: { pal, flipX, flipY }.', ex: 'mset(doorX, doorY, 0, 1)  // open the door' },
  mcell: { group: 'maps', args: ['x', 'y', 'layer?'], doc: 'Everything about a map cell: { tile, pal, flipX, flipY }.', ex: 'if (mcell(tx, ty).flipX) ...' },
  fget: { group: 'maps', args: ['n', 'bit?'], doc: 'Is flag number bit (0-7) of tile n switched on? Flags are set in the ART tab; flag 0 means solid. Without bit you get all 8 as one number.', ex: 'if (fget(mget(tx, ty), 1)) inWater = true;' },
  fset: { group: 'maps', args: ['n', 'bit', 'on'], doc: 'Switch flag bit (0-7) of tile n on or off from code.', ex: 'fset(5, 0, true)' },

  // ---- collisions ----
  solid: { group: 'collide', args: ['x', 'y'], doc: 'Is there a wall at pixel x, y? True if a tile there (on any collision layer) has flag 0 switched on. Outside the map counts as empty, so put walls round the edge (or check mapw()/maph()) if the player must not walk off.', ex: 'if (solid(p.x + 4, p.y + 16)) onFloor = true;' },
  flagat: { group: 'collide', args: ['x', 'y', 'bit'], doc: 'Does a tile at pixel x, y have this flag? For water, ladders, doors, tall grass...', ex: 'if (flagat(p.x + 8, p.y + 20, 2)) startBattle();' },
  collidelayers: { group: 'collide', args: ['...layers'], doc: 'Choose which map layers count as walls for solid(), flagat() and move(). collidelayers() means all four.', ex: 'collidelayers(1)  // only layer 1 blocks' },
  overlap: { group: 'collide', args: ['a', 'b'], doc: 'Are two things touching? Each is an object with x and y (and w, h if it isn\'t 8×8).', ex: 'if (overlap(player, coin)) score++;' },
  move: { group: 'collide', args: ['obj', 'dx', 'dy'], doc: 'Move obj (with x, y, w, h) by dx, dy, stopping right at walls (outside the map is not a wall). Returns { x, y, ground }: did it bump sideways, bump up or down, is it standing on something?', ex: 'const hit = move(p, p.vx, p.vy);\nif (hit.y) p.vy = 0;' },

  // ---- input ----
  btn: { group: 'input', args: ['b', 'player?'], doc: 'Is button b held down? b is "left" "right" "up" "down" "a" "b" "l" "r" "start" or "select". Keyboard: arrows, Z, X, A, S, Enter, Shift. A gamepad just works. Add 2 for a second gamepad.', ex: 'if (btn("left")) x -= 1;' },
  btnp: { group: 'input', args: ['b', 'player?'], doc: 'Was button b pressed this frame? True only once per press: for jumping, menus and talking.', ex: 'if (btnp("a")) jump();' },
  btnr: { group: 'input', args: ['b', 'player?'], doc: 'Was button b let go this frame? For charge shots and variable jumps.', ex: 'if (btnr("b")) fire(charge);' },
  gamepad: { group: 'input', args: [], doc: 'True if the player last used a gamepad rather than the keyboard.', ex: 'if (gamepad()) hint = "Hold R to run";' },

  // ---- mouse ----
  mouse: { group: 'mouse', args: [], doc: 'Where the mouse pointer is on the screen: { x, y, inside }. x is 0-239 and y is 0-159, however big the screen is shown. inside is false when the pointer is somewhere else on the page (x and y then stay at the nearest edge). A finger on a touch screen counts too.', ex: 'const m = mouse();\nif (m.inside) spr(40, m.x - 4, m.y - 4);' },
  mouseworld: { group: 'mouse', args: [], doc: 'Where the pointer is in the game world: the same as mouse() but moved by the camera as it is set right now. Use it to click on things in a scrolling map.', ex: 'const m = mouseworld();\nconst tile = mget(flr(m.x / 8), flr(m.y / 8));' },
  mbtn: { group: 'mouse', args: ['n?'], doc: 'Is a mouse button held down? n is 0 or "left" (the default), 1 or "right", 2 or "middle". Touching the screen with a finger is the left button.', ex: 'if (mbtn()) paint(mouse().x, mouse().y);' },
  mbtnp: { group: 'mouse', args: ['n?'], doc: 'Was a mouse button pressed this frame? True only once per click, however quick the click.', ex: 'if (mbtnp("left")) catchAt(mouse());' },
  mbtnr: { group: 'mouse', args: ['n?'], doc: 'Was a mouse button let go this frame? For dragging and dropping.', ex: 'if (mbtnr()) drop(held);' },
  mwheel: { group: 'mouse', args: [], doc: 'How many steps the mouse wheel turned this frame: 1 or more when rolled down (towards you), -1 or less when rolled up, 0 most of the time.', ex: 'zoom = clamp(zoom - mwheel(), 1, 4)' },
  cursor: { group: 'mouse', args: ['tile?', 'opts?'], doc: 'Change the mouse pointer over the game. cursor(tile) hides the arrow and draws that tile at the pointer instead, on top of everything; opts as in spr(), plus { hotX, hotY }: which pixel of the picture is the pointing tip (default its top-left corner). cursor(false) hides the arrow and draws nothing, for when you draw your own. cursor() brings the arrow back.', ex: 'cursor(40, { hotX: 4, hotY: 4 })' },

  // ---- sound ----
  music: { group: 'sound', args: ['song?'], doc: 'Play a song from the MUSIC tab, by number or name. Asking for the song that is already playing does nothing, so it is safe to call every frame. music() stops the music.', ex: 'music("village")' },
  musicpos: { group: 'sound', args: ['beat?'], doc: 'Where the playing song is right now: { beat, secs, bpm, len, song, pos, pattern, row }, or null when no song plays. beat counts quarter notes from the top of the song, with a fraction (12.5 is halfway through beat 12) and keeps counting if the song loops; secs is the same in seconds; len is the song\'s length in beats; pos, pattern and row say where that is in the MUSIC tab. It reads the sound card\'s own clock, not counted frames, so it stays in step with what you hear even when a frame is slow: use it for anything that must land on the beat. musicpos(beat) jumps the playing song to that beat, to carry on after a pause.', ex: 'const m = musicpos();\nif (m) glow = 1 - (m.beat % 1);   // brightest on each beat, then fading' },
  musicvol: { group: 'sound', args: ['v'], doc: 'Music loudness from 0 to 1, for notes that start after this. Good for quiet music behind dialogue.', ex: 'musicvol(0.4)' },
  sfx: { group: 'sound', args: ['n', 'ch?'], doc: 'Play a sound effect from the SFX tab, by number or name. Effects take turns on channels 7, 6, 5, 4 unless you pick a channel.', ex: 'sfx("coin")' },
  sound: { group: 'sound', args: ['ch', 'note', 'secs?', 'vol?', 'opts?'], doc: 'Play one note on channel ch (0-7). note is a name like "C4" or a MIDI number. opts: { inst } an instrument number or name, { slide } semitones to glide.', ex: 'sound(0, "C5", 0.1, 0.6, { inst: "pluck" })' },
  play: { group: 'sound', args: ['ch', 'notes', 'opts?'], doc: 'Play a little tune on channel ch. Each step is an 8th note: a name plays it, "-" holds it, "." is a rest. opts: { bpm, vol, inst, loop }.', ex: 'play(0, "C4 E4 G4 - . C5", { bpm: 140 })' },
  quiet: { group: 'sound', args: ['ch?'], doc: 'Stop channel ch. quiet() stops everything, music included.', ex: 'quiet()' },

  // ---- dialogue and scenes ----
  say: { group: 'story', args: ['text', 'opts?'], doc: 'Show a text box that types itself out. The game waits (update() pauses) until the player presses A. Several say() calls show one after another. opts: { who } a name tab, { portrait } the first tile of a 32×32 face (4×4 tiles), { pal }, { top }, { speed }, { bg, fg, border } colours.', ex: 'say("The bridge is out again.", { who: "Mira", portrait: 320 })' },
  talking: { group: 'story', args: [], doc: 'True while a say() box is on screen.', ex: 'if (!talking() && btnp("a")) say("Hi!")' },
  scene: { group: 'story', args: ['obj', 'how?'], doc: 'Switch to another part of the game: obj has its own init, update and draw. Add "fade" to fade through black. scene() tells you the current one.', ex: 'scene(battle, "fade")' },

  // ---- effects ----
  burst: { group: 'juice', args: ['x', 'y', 'color?', 'count?', 'opts?'], doc: 'A puff of particles at x, y. color can be a list: they change from the first to the last as they fade. opts: { speed, life, gravity, size, angle, spread }.', ex: 'burst(coin.x + 4, coin.y + 4, [6, 5, 4], 12)' },
  particles: { group: 'juice', args: [], doc: 'Draw the particles now. Only needed to choose when; otherwise they are drawn after draw(). They follow whatever camera() is set at that moment, so call it before you reset the camera for the HUD.', ex: 'layer(0); particles(); print(score, 4, 4)' },
  tween: { group: 'juice', args: ['obj', 'to', 'frames?', 'ease?'], doc: 'Slide numbers in obj to new values over some frames (60 = 1 second). ease: "out" (default), "in", "inout", "linear", "back", "bounce", "elastic". Or { ease, delay, then }.', ex: 'tween(menu, { y: 40 }, 30, "back")' },
  ease: { group: 'juice', args: ['t', 'kind?'], doc: 'An eased version of t (0 to 1), for your own smooth movement.', ex: 'y = 100 - ease(timer / 60, "bounce") * 60' },
  shake: { group: 'juice', args: ['amount?', 'frames?'], doc: 'Shake the screen by up to amount pixels (default 3), calming down over frames (default 10).', ex: 'shake(4, 15)' },

  // ---- save data ----
  save: { group: 'data', args: ['key', 'value'], doc: 'Keep a value (number, text, list or object) after the game is closed. save(key, null) forgets it. Stored in the player\'s browser, one drawer per project name.', ex: 'save("slot1", { hp, gold, map: "village", x, y })' },
  load: { group: 'data', args: ['key', 'fallback?'], doc: 'Get a saved value back, or fallback if nothing was saved yet.', ex: 'const game = load("slot1", null);' },

  // ---- debugging ----
  log: { group: 'debug', args: ['...values'], doc: 'Print values in the Output panel under the screen.', ex: 'log("hp is", hp)' },
  watch: { group: 'debug', args: ['name', 'value'], doc: 'Show a value live in the Output panel. Call it every frame.', ex: 'watch("vy", vy)' },
  hitbox: { group: 'debug', args: ['x', 'y', 'w', 'h', 'c?'], doc: 'Outline a box, but only while "Show hitboxes" is ticked under the screen.', ex: 'hitbox(p.x, p.y, 16, 16)' },

  // ---- maths and time ----
  t: { group: 'math', args: [], doc: 'Seconds since the game started.', ex: 'const bob = sin(t() * 4) * 2;' },
  frame: { group: 'math', args: [], doc: 'Frames since the game started (60 per second).', ex: 'if (frame() % 30 === 0) spawn();' },
  rnd: { group: 'math', args: ['n?'], doc: 'A random number from 0 up to (not including) n, with decimals.', ex: 'x = rnd(240)' },
  rndi: { group: 'math', args: ['n'], doc: 'A random whole number from 0 to n - 1.', ex: 'const roll = rndi(6) + 1;' },
  pick: { group: 'math', args: ['list'], doc: 'A random item from a list.', ex: 'const drop = pick(["potion", "ether", "nothing"]);' },
  flr: { group: 'math', args: ['v'], doc: 'Round down: flr(3.7) is 3.', ex: 'const tx = flr(x / 8);' },
  ceil: { group: 'math', args: ['v'], doc: 'Round up: ceil(3.2) is 4.', ex: 'ceil(3.2)' },
  round: { group: 'math', args: ['v'], doc: 'Round to the nearest whole number.', ex: 'round(3.5)' },
  abs: { group: 'math', args: ['v'], doc: 'The value without its minus sign.', ex: 'if (abs(a.x - b.x) < 8) near = true;' },
  min: { group: 'math', args: ['a', 'b', '...'], doc: 'The smallest of the values.', ex: 'hp = min(hp + 5, maxHp)' },
  max: { group: 'math', args: ['a', 'b', '...'], doc: 'The biggest of the values.', ex: 'hp = max(hp - dmg, 0)' },
  sqrt: { group: 'math', args: ['v'], doc: 'Square root.', ex: 'sqrt(16)' },
  sin: { group: 'math', args: ['angle'], doc: 'Sine of an angle in radians: glides between -1 and 1. Bobbing, waves.', ex: 'y = 60 + sin(t() * 3) * 10' },
  cos: { group: 'math', args: ['angle'], doc: 'Cosine of an angle in radians. With sin, moves things in circles.', ex: 'x = 120 + cos(t()) * 40' },
  atan2: { group: 'math', args: ['dy', 'dx'], doc: 'The angle (radians) pointing along dx, dy. Use it to aim, or as rot for spr().', ex: 'const a = atan2(target.y - y, target.x - x);' },
  sgn: { group: 'math', args: ['v'], doc: '-1 if v is negative, otherwise 1.', ex: 'x += sgn(target - x)' },
  clamp: { group: 'math', args: ['v', 'lo', 'hi'], doc: 'Keep v between lo and hi.', ex: 'x = clamp(x, 0, W - 16)' },
  lerp: { group: 'math', args: ['a', 'b', 'k'], doc: 'Blend from a to b: k = 0 gives a, k = 1 gives b. Smooth cameras!', ex: 'camX = lerp(camX, p.x - 112, 0.1)' },
  dist: { group: 'math', args: ['x0', 'y0', 'x1', 'y1'], doc: 'The distance between two points.', ex: 'if (dist(p.x, p.y, e.x, e.y) < 24) e.chase = true;' },
  PI: { group: 'math', value: true, args: [], doc: 'The number π (3.14159...), half a turn in radians.', ex: 'spr(1, x, y, { rot: PI / 2 })' },
};

/** "spr(n, x, y, opts?)" */
export function signature(name) {
  const d = API_DOCS[name];
  if (!d) return name;
  return d.value ? name : `${name}(${d.args.join(', ')})`;
}
