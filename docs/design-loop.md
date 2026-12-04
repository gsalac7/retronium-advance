# Game design: the loop

A game looks alive. Things move, react and remember. Underneath, the computer is doing something very plain: the same three small
jobs, over and over, sixty times a second. This page is about those three jobs. Everything else in this part of the Guide sits on
top of them.

Every box with a **Run on the console** button is a whole game. Press the button and it plays on the real screen. Change a number
in the box and the game changes with it. That is the best way to read these pages: run, poke, run again.

## A flip book that listens

Think of a flip book. Each page is a still picture, a little different from the last. Flip fast enough and the stills turn into
movement.

A game is a flip book that draws its next page while you watch, and looks at the buttons before it draws. One page is called a
**frame**. This console makes 60 frames every second.

For each frame the console asks your code two questions:

1. **What has changed?** That is `update()`. You read the buttons and move things.
2. **What does it look like now?** That is `draw()`. You paint the whole picture again from nothing.

And once, at the very start, it calls `init()` so you can set things up.

```demo title="The smallest game"
// A dot that walks across the screen by itself.
// Try changing SPEED. Try a negative number.
const SPEED = 1;        // pixels per frame

let x = 0;              // the game's memory: one number
let frames = 0;

function init() {       // once, at the start
  x = 20;
}

function update() {     // 60 times a second: what has changed?
  x += SPEED;
  if (x > W + 8) x = -8;      // off the right edge? come back on the left
  if (x < -8) x = W + 8;
  frames++;
}

function draw() {       // after every update: what does it look like now?
  cls(10);
  circfill(x, 80, 8, 6);
  print("FRAME " + frames, 4, 4, 2);
  print("X = " + flr(x), 4, 12, 2);
}
```

`W` is the width of the screen, 240 pixels. `H` is the height, 160. `cls(10)` wipes the screen to colour 10, and `flr()` rounds a
number down so it prints neatly.

Notice what `update()` does *not* do. It does not draw. It only changes numbers. And `draw()` does not change any numbers. It only
looks at them and paints. Keeping the two apart is the first good habit of game making, and you will see why in a moment.

## Why draw() starts from nothing

Each frame begins with `cls()`, which throws the old picture away. That feels wasteful. Why not just move the dot?

Because the screen has no idea what a "dot" is. It is a grid of coloured squares. If you paint the dot in a new place without
wiping the old place, both stay.

```demo title="What happens without cls()"
// Hold A (the Z key) to stop wiping the screen.
// Move the dot with the arrow keys.
const SPEED = 2;

let x = 120, y = 80;

function update() {
  if (btn("left")) x -= SPEED;
  if (btn("right")) x += SPEED;
  if (btn("up")) y -= SPEED;
  if (btn("down")) y += SPEED;
}

function draw() {
  if (!btn("a")) cls(1);          // the wipe. Holding A skips it.
  circfill(x, y, 6, 12);
  circ(x, y, 6, 2);
  rectfill(0, 0, W, 9, 15);       // a strip for the words, repainted every frame
  print("ARROWS MOVE.  HOLD A: NO WIPE", 4, 2, 2);
}
```

So the rule is: **every frame, paint everything, from the back to the front**. The sky first, then the hills, then the hero, then
the score on top. Later things cover earlier things, like layers of paint.

```demo title="Back to front"
// Three walkers pass each other. The one lower on the screen is nearer
// to you, so it must be painted last. Press A to switch the sorting off.
const COUNT = 3;

const walkers = [];
let sorted = true;

function init() {
  for (let i = 0; i < COUNT; i++) walkers.push({ x: 40 + i * 70, y: 80, phase: i * 2.1, c: 4 + i * 3 });
}

function update() {
  if (btnp("a")) sorted = !sorted;
  for (const w of walkers) w.y = 84 + sin(t() * 1.5 + w.phase) * 34;
}

function draw() {
  cls(8);                                             // 1. the ground, furthest back
  const order = walkers.slice();                      // a copy we are free to shuffle
  if (sorted) order.sort((a, b) => a.y - b.y);        // smallest y (furthest away) first
  for (const w of order) {
    circfill(120 + (w.x - 120) * 0.25, w.y + 14, 9, 1);     // 2. a shadow
    rectfill(120 + (w.x - 120) * 0.25 - 9, w.y - 18, 18, 32, w.c);   // 3. the body
    rect(120 + (w.x - 120) * 0.25 - 9, w.y - 18, 18, 32, 1);
  }
  print(sorted ? "SORTED BY Y: LOOKS RIGHT" : "NOT SORTED: LOOKS WRONG", 4, 4, 2);   // 4. words on top
  print("A: SWITCH", 4, 12, 2);
}
```

With sprites the console can do this sort for you: give `spr()` a `z` and it draws the lowest `z` first. Lantern Road does it for
its villagers: [see it in Lantern Road's hero.js](open:lantern/actors/hero.js?find=z:).

## State: what the game remembers

Between one frame and the next the console forgets the picture. What it keeps is your variables. Game makers call them the
**state**: the hero's position, the score, how many hearts are left, whether the door is open.

A useful test: if you wrote every variable down on paper, switched the machine off, and typed them all back in later, the game
would carry on exactly where it was. That is also how saving works.

Two habits keep state tidy.

**Put related numbers in one object.** A hero is not five loose variables. It is one thing:

```js
const hero = { x: 40, y: 100, vx: 0, vy: 0, hearts: 3 };
```

**Keep many things in a list.** Coins, bullets, enemies, sparks: each is an object, and they live in an array. Every frame you
walk the list, update each one, and throw away the ones that are finished.

```demo title="A list of things"
// Press A to throw a ball. Each ball is an object in a list.
// Balls that leave the screen are taken out of the list.
const GRAVITY = 0.15;
const MAX_BALLS = 40;

const balls = [];

function update() {
  if (btnp("a") && balls.length < MAX_BALLS) {
    balls.push({ x: 20, y: 120, vx: 1 + rnd(2), vy: -3 - rnd(2), c: 4 + rndi(9) });
  }
  // Walk the list BACKWARDS, so taking one out does not make us skip the next.
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    b.vy += GRAVITY;
    b.x += b.vx;
    b.y += b.vy;
    if (b.y > H + 8) balls.splice(i, 1);     // gone: remove 1 item at place i
  }
}

function draw() {
  cls(1);
  for (const b of balls) circfill(b.x, b.y, 4, b.c);
  rectfill(8, 118, 12, 6, 3);
  print("A: THROW A BALL", 4, 4, 2);
  print("BALLS IN THE LIST: " + balls.length, 4, 12, 6);
}
```

Why backwards? Imagine removing item 3 of a list while counting upwards. Item 4 slides down into place 3, and your next step looks
at place 4, which is now the old item 5. One item was never looked at. Counting down avoids that.

The water drops in Orbit Garden are a list like this one, walked backwards for the same reason: [see it in ship.js](open:orbit/ship.js?find=shots.splice).

## Buttons: held, pressed, let go

There are three questions you can ask about a button, and they are easy to mix up.

| Function | True when | Use it for |
|---|---|---|
| `btn("a")` | the button is down right now, every frame it stays down | walking, charging, holding a shield |
| `btnp("a")` | the button went down *this frame*: once per press | jumping, firing one shot, choosing in a menu |
| `btnr("a")` | the button came up *this frame*: once per release | letting go of a charged shot, a short hop |

```demo title="Held, pressed, let go"
// Press and hold A (the Z key), then let go. Watch the three lamps.
// The counters show how many frames each one was true.
const GLOW = 12;       // frames a lamp stays lit, so your eye can catch a 1-frame flash

let held = 0, pressed = 0, released = 0;
let glowP = 0, glowR = 0;

function update() {
  if (btn("a")) held++;
  if (btnp("a")) { pressed++; glowP = GLOW; }
  if (btnr("a")) { released++; glowR = GLOW; }
  if (glowP > 0) glowP--;
  if (glowR > 0) glowR--;
}

function lamp(x, name, on, count) {
  circfill(x, 70, 16, on ? 6 : 15);
  circ(x, 70, 16, 2);
  print(name, x - textw(name) / 2, 94, 2);
  print("" + count, x - textw("" + count) / 2, 104, 6);
}

function draw() {
  cls(1);
  print("HOLD A, THEN LET GO", 4, 4, 2);
  lamp(50, "BTN", btn("a"), held);
  lamp(120, "BTNP", glowP > 0, pressed);
  lamp(190, "BTNR", glowR > 0, released);
  print("TRUE FOR THIS MANY FRAMES", 68, 120, 3);
}
```

Hold the button for a second and `btn` counts about 60, while `btnp` and `btnr` count 1 each. If your hero jumps sixty times when
you meant once, you used `btn` where you wanted `btnp`.

## Time is counted in frames

`update()` runs exactly 60 times a second on this console, on every machine. That makes time simple: **one frame is one sixtieth
of a second**, always.

So a speed of `1` means one pixel per frame, which is 60 pixels a second, which crosses the 240-pixel screen in 4 seconds. If you
would rather think in seconds, do the division once at the top of the file.

```demo title="Pixels per second"
// Two dots race across the screen. One is told its speed per frame,
// the other is told how many SECONDS the trip should take.
const PER_FRAME = 1.5;       // pixels per frame
const SECONDS = 3;           // the lower dot crosses the screen in this long

const perFrameFromSeconds = W / (SECONDS * 60);    // distance / number of frames

let a = 0, b = 0, lapA = 0, lapB = 0, lastA = 0, lastB = 0;

function update() {
  a += PER_FRAME;
  b += perFrameFromSeconds;
  if (a >= W) { a -= W; lastA = t() - lapA; lapA = t(); }
  if (b >= W) { b -= W; lastB = t() - lapB; lapB = t(); }
}

function draw() {
  cls(10);
  line(0, 60, W, 60, 15);
  line(0, 110, W, 110, 15);
  circfill(a, 60, 5, 6);
  circfill(b, 110, 5, 12);
  print(PER_FRAME + " PIXELS A FRAME = " + PER_FRAME * 60 + " A SECOND", 4, 40, 6);
  print("LAST TRIP: " + flr(lastA * 100) / 100 + " S", 4, 70, 2);
  print(flr(perFrameFromSeconds * 100) / 100 + " PIXELS A FRAME", 4, 90, 12);
  print("LAST TRIP: " + flr(lastB * 100) / 100 + " S   (ASKED FOR " + SECONDS + ")", 4, 120, 2);
  print("CLOCK " + flr(t()) + " S    FRAME " + frame(), 4, 4, 3);
}
```

Two clocks are built in. `frame()` counts frames since the game started. `t()` gives the same thing in seconds.

> **A note for the curious.** Many game engines hand `update()` a number called *delta time*: how long the last frame took. Every
> speed must then be multiplied by it. Here the console does the hard part for you: it runs `update()` at a steady 60 a second and
> catches up if the screen was slow. You can write `x += 1` and trust it. [Physics](design-physics.md#why-the-step-never-changes) explains why a steady step
> matters so much.

## Timers

Most of what makes a game feel designed is timing. A shot you can fire only twice a second. A hero who blinks for a moment after
being hurt. A door that opens three seconds after the switch.

All of these are one trick: **a number that counts down by one each frame**. While it is above zero, something is true.

```demo title="Counting down"
// Press A to fire. You cannot fire again until the bar is full.
// The lamp on the right blinks on its own clock, using frame().
const COOLDOWN = 45;      // frames between shots (45 frames = 0.75 seconds)
const BLINK = 30;         // the lamp changes every this many frames

let wait = 0;             // the timer: counts down to 0
let shots = 0, tooSoon = 0;
const sparks = [];

function update() {
  if (wait > 0) wait--;                 // every timer is this one line
  if (btnp("a")) {
    if (wait === 0) { wait = COOLDOWN; shots++; sparks.push({ x: 50, y: 80 }); }
    else tooSoon++;
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    sparks[i].x += 4;
    if (sparks[i].x > W) sparks.splice(i, 1);
  }
}

function draw() {
  cls(1);
  rectfill(30, 74, 20, 12, 3);
  for (const s of sparks) rectfill(s.x, 78, 8, 4, 6);
  rect(30, 100, 102, 8, 2);
  rectfill(31, 101, 100 * (1 - wait / COOLDOWN), 6, wait === 0 ? 7 : 4);
  print(wait === 0 ? "READY" : "WAIT " + wait, 30, 112, 2);
  print("A: FIRE     SHOTS " + shots + "    TOO SOON " + tooSoon, 4, 4, 2);
  const on = flr(frame() / BLINK) % 2 === 0;     // 0 or 1, swapping every BLINK frames
  circfill(200, 80, 8, on ? 6 : 15);
  print("FRAME() % ", 176, 96, 3);
}
```

There are two kinds of timer in that demo.

- `wait` is a **countdown**. You set it to a number and it walks down to zero. Use it for things that start at a moment you choose.
- `flr(frame() / 30) % 2` is a **clock**. It needs no variable at all. `%` is the remainder after dividing, so it goes 0, 1, 0, 1
  and swaps every 30 frames. Use it for things that just keep time: blinking, bobbing, a lighthouse.

Skyline Courier's hero carries three countdowns at once: [see `hurt`, `stun` and `flash` in hero.js](open:skyline/hero.js?find=hero.hurt--).

## Pause, and slow motion

Here is the reward for keeping `update()` and `draw()` apart. To pause the game you skip the update. The picture is still painted,
so it stays on screen, and nothing moves because nothing changed.

Slow motion is the same idea: run the update only on some frames.

```demo title="Pause and slow motion"
// START (the Enter key) pauses. Hold B (the X key) for slow motion.
const SLOW = 4;          // in slow motion, update only every 4th frame

let paused = false;
let angle = 0, updates = 0;

function step() {        // one frame's worth of game
  angle += 0.05;
  updates++;
}

function update() {
  if (btnp("start")) paused = !paused;
  if (paused) return;                              // nothing below runs
  if (btn("b") && frame() % SLOW !== 0) return;    // skip most frames
  step();
}

function draw() {
  cls(10);
  for (let i = 0; i < 6; i++) {
    const a = angle + i * PI / 3;
    circfill(120 + cos(a) * 40, 84 + sin(a) * 40, 6, 5 + i);
  }
  print("START: PAUSE     HOLD B: SLOW", 4, 4, 2);
  print("FRAMES DRAWN " + frame() + "   UPDATES RUN " + updates, 4, 12, 6);
  if (paused) {
    rectfill(84, 74, 72, 20, 1);
    rect(84, 74, 72, 20, 2);
    print("PAUSED", 108, 82, 2);
  }
}
```

The "frames drawn" number never stops. Only the game inside `step()` does. Hello, Advance pauses exactly like this:
[see it in main.js](open:hello/main.js?find=game.paused).

## Scenes: one game, several screens

A title screen, the game, a "game over" screen. They share one program but behave nothing alike. The title waits for a button.
The game runs the rules. The last screen shows a score.

The plain way to do it is one variable that says which screen you are on, and an `if` in both `update()` and `draw()`.

```demo title="Scenes by hand"
// A whole tiny game with three screens. "screen" says which one is showing.
const TIME_LIMIT = 5;         // seconds to play

let screen = "title";
let score = 0, started = 0;

function update() {
  if (screen === "title") {
    if (btnp("a")) { screen = "play"; score = 0; started = t(); }
  } else if (screen === "play") {
    if (btnp("a")) score++;
    if (t() - started > TIME_LIMIT) screen = "over";
  } else if (screen === "over") {
    if (btnp("b")) screen = "title";
  }
}

function draw() {
  if (screen === "title") {
    cls(10);
    print("TAP RACE", 88, 50, 6, 2);
    print("PRESS A TO START", 88, 90, 2);
  } else if (screen === "play") {
    cls(8);
    print("TAP A AS FAST AS YOU CAN", 72, 30, 2);
    print("" + score, 108, 60, 6, 4);
    const left = TIME_LIMIT - (t() - started);
    rectfill(20, 130, 200 * left / TIME_LIMIT, 6, 2);
  } else {
    cls(1);
    print("TIME!", 100, 40, 4, 2);
    print("YOU TAPPED " + score + " TIMES", 76, 80, 2);
    print("PRESS B FOR THE TITLE", 78, 110, 3);
  }
}
```

That works, and for a small game it is all you need. But every new screen adds a branch to two functions, and soon the title's
code is tangled up with the game's.

So the console has `scene()`. A scene is an object with its own `init`, `update` and `draw`. `scene(thing)` hands the loop to it.
Each screen becomes its own little game that knows nothing about the others.

```demo title="Scenes with scene()"
// The same three screens, each as its own object.
const TIME_LIMIT = 5;

let score = 0;

const title = {
  update() { if (btnp("a")) scene(play, "fade"); },      // "fade" goes through black
  draw() {
    cls(10);
    print("TAP RACE", 88, 50, 6, 2);
    print("PRESS A TO START", 88, 90, 2);
  },
};

const play = {
  init() { score = 0; this.started = t(); },             // runs each time the scene starts
  update() {
    if (btnp("a")) score++;
    if (t() - this.started > TIME_LIMIT) scene(over);
  },
  draw() {
    cls(8);
    print("TAP A AS FAST AS YOU CAN", 72, 30, 2);
    print("" + score, 108, 60, 6, 4);
    rectfill(20, 130, 200 * (1 - (t() - this.started) / TIME_LIMIT), 6, 2);
  },
};

const over = {
  update() { if (btnp("b")) scene(title, "fade"); },
  draw() {
    cls(1);
    print("TIME!", 100, 40, 4, 2);
    print("YOU TAPPED " + score + " TIMES", 76, 80, 2);
    print("PRESS B FOR THE TITLE", 78, 110, 3);
  },
};

function init() { scene(title); }
```

Inside a scene, `this` means "this scene", so `this.started` is a number that belongs to the play screen alone. In a real project
each scene gets its own file. Skyline Courier wires its two scenes together in a dozen lines:
[see it in main.js](open:skyline/main.js?find=onStart). If you also write a plain `update()` in `main.js`, it runs first on every
frame, whatever the scene. Orbit Garden uses that for its pause button: [see it in main.js](open:orbit/main.js?find=still%20runs%20first).

## Input as intent

Here is an idea that pays off more and more as a game grows.

The hero's code should not ask "is the left arrow down?". It should ask "does the player want to go left?". Those sound the same,
but the second one can be answered by a keyboard, a gamepad, a mouse, a recorded replay, or a computer player, and the hero never
knows the difference.

So read the buttons in *one* place, and turn them into a small object that says what the player **intends**. Everything else reads
that object.

```demo title="Input as intent"
// The square only ever reads "want". Buttons fill it in, and when you
// leave the buttons alone for a while, a robot fills it in instead.
const IDLE_FRAMES = 90;      // frames without a button before the robot takes over
const SPEED = 1.5;

const want = { x: 0, y: 0, dash: false };     // the intent
const hero = { x: 120, y: 80, dash: 0 };
let idle = 0;

function readButtons() {
  want.x = (btn("right") ? 1 : 0) - (btn("left") ? 1 : 0);     // -1, 0 or 1
  want.y = (btn("down") ? 1 : 0) - (btn("up") ? 1 : 0);
  want.dash = btnp("a");
}

function readRobot() {
  want.x = sgn(cos(t() * 0.9));          // wander in a slow box shape
  want.y = sgn(sin(t() * 0.7));
  want.dash = frame() % 80 === 0;
}

function update() {
  readButtons();
  idle = want.x || want.y || want.dash ? 0 : idle + 1;
  if (idle > IDLE_FRAMES) readRobot();

  // From here on nobody knows or cares where "want" came from.
  if (want.dash) hero.dash = 10;
  const speed = hero.dash > 0 ? SPEED * 3 : SPEED;
  if (hero.dash > 0) hero.dash--;
  hero.x = clamp(hero.x + want.x * speed, 8, W - 8);
  hero.y = clamp(hero.y + want.y * speed, 28, H - 8);
}

function draw() {
  cls(1);
  rectfill(hero.x - 6, hero.y - 6, 12, 12, hero.dash > 0 ? 6 : 9);
  print("ARROWS MOVE, A DASHES. OR JUST WAIT.", 4, 4, 2);
  print("WANT  X " + want.x + "  Y " + want.y, 4, 12, 6);
  print(idle > IDLE_FRAMES ? "THE ROBOT IS PLAYING" : "YOU ARE PLAYING", 130, 12, idle > IDLE_FRAMES ? 12 : 7);
}
```

`(btn("right") ? 1 : 0) - (btn("left") ? 1 : 0)` is a line worth learning by heart. It gives 1 for right, -1 for left, and 0 for
neither or both. One number now means "which way", and you can multiply a speed by it.

Hollowlight has a whole file for this. Keyboard, gamepad and mouse all fill in one `pad` object, and the rest of the game reads
only that: [see it in input.js](open:hollowlight/input.js?find=readInput).

## The order inside update()

When `update()` grows, keep it in the same order every time. It saves a great many small bugs.

1. **Read input** into intent.
2. **Decide**: timers count down, enemies choose what to do, the hero's state changes.
3. **Move** everything, and deal with walls.
4. **Check** what touched what: coins, hits, doors.
5. **Clean up**: remove the dead, spawn the new, check for winning and losing.

Then `draw()` paints: background, world, characters, effects, and the score last.

Hollowlight's main scene is written to be read as exactly this list. It owns no rules. It only calls everybody else in order:
[see it in scenes/play.js](open:hollowlight/scenes/play.js?find=conductor).

## What to read next

- [Maths: moving and aiming](design-math.md): where things are, how far, and which way.
- [Maths: blending, chance and grids](design-numbers.md): smooth movement, dice and grids.
- [Physics](design-physics.md) and [The jump](design-jump.md): speed, gravity, and a jump worked out from first principles.
- [The map of this section](design-index.md) says which page helps with which kind of game.
