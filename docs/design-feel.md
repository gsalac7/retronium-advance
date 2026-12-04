# Game design: game feel

Two games can have the same rules and feel completely different. In one, hitting a crate is a number going up. In the other the
crate jolts, the screen kicks, splinters fly and there is a thump. Nothing about the rules changed. The second game simply
*told you* what happened, loudly, through your eyes and ears.

Game makers call this **game feel**, or **juice**. It is the difference between a prototype and a game, and it is cheaper than it
looks. Most of it is a few lines each, and the console has the common pieces built in: `burst()`, `shake()`, `tween()`, `ease()`
and `fade()`.

A word of warning before the fun starts. Juice makes good feedback louder. It cannot rescue a game that is not fun underneath,
and too much of it is tiring. Use it to answer one question for the player: *what just happened, and did it matter?* Big events
get big answers. Small events get small ones.

## Before and after

Start by feeling the difference. This is one tiny game twice over.

```demo title="The same hit, plain and juicy"
// A hits the crate. B switches the juice on and off.
// With juice: a pause, a shake, splinters, a white flash, a squash, a number.
const FREEZE = 4;            // frames the whole game holds still on a hit

const crate = { x: 150, y: 112, squash: 1, white: 0 };
const pops = [];
let juicy = true, freeze = 0, score = 0, swing = 0;

function hit() {
  score += 10;
  if (!juicy) return;
  freeze = FREEZE;
  shake(3, 8);
  burst(crate.x, crate.y - 14, [2, 14, 13], 14, { speed: 2.2, gravity: 0.1 });
  crate.white = 4;
  crate.squash = 0.6;
  tween(crate, { squash: 1 }, 24, "elastic");
  pops.push({ x: crate.x, y: crate.y - 34, life: 40 });
}

function update() {
  if (btnp("b")) juicy = !juicy;
  if (freeze > 0) { freeze--; return; }            // hit-stop: skip everything for a few frames
  if (btnp("a") && swing === 0) swing = 12;
  if (swing > 0 && --swing === 6) hit();           // the hammer lands half way through the swing
  if (crate.white > 0) crate.white--;
  for (let i = pops.length - 1; i >= 0; i--) { pops[i].y -= 0.5; if (--pops[i].life <= 0) pops.splice(i, 1); }
}

function draw() {
  cls(1);
  rectfill(0, 112, W, 48, 15);
  const h = 28 * crate.squash, w = 28 / crate.squash;       // squashed: shorter AND wider
  rectfill(crate.x - w / 2, crate.y - h, w, h, crate.white > 0 ? 2 : 13);
  rect(crate.x - w / 2, crate.y - h, w, h, crate.white > 0 ? 2 : 14);
  const a = swing > 0 ? -2 + min(1, (12 - swing) / 6) * 1.7 : -2;      // the hammer's angle: back, then down onto the crate
  line(104, 100, 104 + cos(a) * 32, 100 + sin(a) * 32, 3);
  circfill(104 + cos(a) * 32, 100 + sin(a) * 32, 5, 3);
  rectfill(96, 92, 10, 20, 9);
  for (const p of pops) print("+10", p.x - 6, p.y, 6);
  print(juicy ? "WITH JUICE" : "PLAIN", 4, 4, juicy ? 6 : 3);
  print("A: HIT   B: SWITCH     SCORE " + score, 60, 4, 2);
}
```

The rest of this page takes that demo apart, one ingredient at a time.

## Anticipation and follow-through

Animators have known this for a hundred years: a movement reads best in three parts.

1. **Anticipation.** A small move the *other* way first. A crouch before a jump, a pull back before a punch.
2. **The action.** Fast. Often only a few frames.
3. **Follow-through.** The body overshoots and settles.

The action itself is too quick to see. The before and after are what the eye catches, and they are what make it feel strong.

In games there is a catch. Anticipation is a *delay* between the button and the result. For an enemy, that delay is a gift: it
tells the player an attack is coming, and gives them time to dodge. For the player's own hero, keep it very short or leave it
out, and put the weight into the follow-through instead.

```demo title="Anticipation and follow-through"
// A makes the block lunge. B switches the wind-up and settle off.
// The bar at the bottom shows the three parts.
const WINDUP = 12;           // frames of pulling back first
const LUNGE = 6;             // frames of the fast part
const SETTLE = 16;           // frames of overshoot and recovery

let x = 40, phase = "idle", timer = 0, plain = false;

function update() {
  if (btnp("b")) plain = !plain;
  if (phase === "idle") {
    if (btnp("a")) { phase = plain ? "lunge" : "windup"; timer = 0; }
    return;
  }
  timer++;
  if (phase === "windup" && timer >= WINDUP) { phase = "lunge"; timer = 0; }
  else if (phase === "lunge") {
    x += 14;
    if (timer >= LUNGE) { phase = plain ? "idle" : "settle"; timer = 0; }
  } else if (phase === "settle" && timer >= SETTLE) phase = "idle";
  if (phase === "idle" && x > 150) x = 40;
}

function draw() {
  cls(1);
  rectfill(0, 110, W, 50, 15);
  let lean = 0, w = 16, h = 24;
  if (phase === "windup") { lean = -8 * ease(timer / WINDUP, "out"); h = 24 - 8 * ease(timer / WINDUP, "out"); w = 20; }
  if (phase === "lunge") { w = 30; h = 18; }
  if (phase === "settle") { lean = 10 * (1 - ease(timer / SETTLE, "elastic")); }
  rectfill(x + lean - w / 2, 110 - h, w, h, phase === "lunge" ? 6 : 9);
  const parts = [["windup", WINDUP, 12], ["lunge", LUNGE, 6], ["settle", SETTLE, 7]];
  let bx = 20;
  for (const [name, frames, c] of parts) {
    rectfill(bx, 136, frames * 5, 6, phase === name ? c : 3);
    if (phase === name) line(bx + timer * 5, 132, bx + timer * 5, 146, 2);
    print(name.toUpperCase(), bx, 148, c);
    bx += frames * 5 + 2;
  }
  print(plain ? "PLAIN: JUST THE LUNGE" : "WIND-UP, LUNGE, SETTLE", 4, 4, 2);
  print("A: LUNGE   B: SWITCH", 4, 12, 3);
}
```

The plain version covers the same distance in the same six frames. It looks like a glitch. The full version looks like a
creature that *meant* to do it.

Every enemy in Hollowlight has a `tell` state before its attack for exactly this reason. The dust bunny crouches before it hops:
[see it in dust.js](open:hollowlight/enemies/dust.js?find=tell). [Enemies and other minds](design-brains.md#telegraphing) has
more on warning the player fairly.

## Squash and stretch

Things in cartoons are made of rubber. They stretch along the direction they are moving fast, and squash flat when they land.
It makes speed and weight visible.

There is one rule: **keep the amount of stuff the same**. If it gets taller, it gets thinner. If it gets flatter, it gets wider.
The easy way is one number `s` for the height, and its opposite for the width:

```js
const h = SIZE * s;
const w = SIZE / s;
```

```demo title="Squash and stretch"
// Two balls with the same bounce. The right one is made of rubber.
const STRETCH = 0.07;        // how much it stretches per unit of speed
const SQUASH = 0.55;         // its height on landing, compared with normal
const SIZE = 10, FLOOR = 136, GRAVITY = 0.2, KICK = 5;

const plain = { x: 70, y: FLOOR, vy: -KICK, s: 1, rubber: false };
const rubber = { x: 170, y: FLOOR, vy: -KICK, s: 1, rubber: true };

// A filled oval, drawn as a stack of lines. (x, y) is the middle of its BOTTOM edge.
function oval(x, y, w, h, c) {
  for (let dy = -h; dy <= h; dy++) {
    const half = w * sqrt(1 - (dy * dy) / (h * h));
    line(x - half, y - h + dy, x + half, y - h + dy, c);
  }
}

function update() {
  for (const b of [plain, rubber]) {
    b.vy += GRAVITY;
    b.y += b.vy;
    b.s = lerp(b.s, 1, 0.2);                        // always easing back to normal
    if (b.y >= FLOOR) { b.y = FLOOR; b.vy = -KICK; if (b.rubber) b.s = SQUASH; }     // landed: squash
  }
}

function draw() {
  cls(1);
  rectfill(0, FLOOR, W, H - FLOOR, 15);
  for (const b of [plain, rubber]) {
    const s = b.rubber ? b.s * (1 + abs(b.vy) * STRETCH) : 1;       // fast: stretch along the movement
    oval(b.x, b.y, SIZE / s, SIZE * s, b.rubber ? 12 : 3);
  }
  print("PLAIN", 58, 20, 3);
  print("SQUASH AND STRETCH", 134, 20, 12);
  print("HEIGHT x " + flr(rubber.s * (1 + abs(rubber.vy) * STRETCH) * 100) / 100, 134, 28, 2);
}
```

Notice the oval is drawn from its bottom edge. A squashed ball should stay on the floor and spread, not shrink toward its
middle and hover.

With sprites it is one option: `spr(n, x, y, { scaleX: 1 / s, scaleY: s })`. Orbit Garden's ship stretches when it dashes and
its planet squashes when it is hit, both with a single `tween`: [see it in ship.js](open:orbit/ship.js?find=s.stretch), and
[planet.js](open:orbit/planet.js?find=planet.squash%20=).

## Hit-stop

When a heavy blow lands in a good action game, **everything freezes** for a moment. Three or four frames, a twentieth of a
second. Then it all carries on.

You do not consciously see it. You feel it, as weight. The pause gives the eye one still picture of the moment of impact.

It is the cheapest trick on this page. One counter, and one line at the top of `update()`:

```js
if (freeze > 0) { freeze--; return; }
```

```demo title="Hit-stop"
// A swings with hit-stop. B swings without. Feel the difference.
const FREEZE = 5;            // frames to hold still. Try 2, and 12.

let freeze = 0, swing = 0, withStop = true, rock = 0, spin = 0;

function update() {
  if (freeze > 0) { freeze--; return; }            // the whole game waits
  spin += 0.08;                                    // (something moving, so you can see the pause)
  if (swing === 0 && (btnp("a") || btnp("b"))) { swing = 14; withStop = btnp("a"); }
  if (swing > 0) {
    swing--;
    if (swing === 7) {                             // the moment of impact
      if (withStop) freeze = FREEZE;
      rock = 1;
      burst(150, 84, [2, 6, 5], 10, { speed: 2 });
    }
  }
  rock *= 0.9;
}

function draw() {
  cls(1);
  rectfill(0, 112, W, 48, 15);
  for (let i = 0; i < 3; i++) circfill(40 + i * 12, 40 + sin(spin + i) * 8, 3, 9);
  const a = swing > 0 ? -2 + min(1, (14 - swing) / 7) * 1.8 : -2;
  line(110, 96, 110 + cos(a) * 36, 96 + sin(a) * 36, 2);
  rectfill(102, 88, 12, 24, 9);
  const lean = rock * 10;                          // the dummy rocks back
  line(160, 112, 160 + lean, 70, 13);
  circfill(160 + lean, 66, 9, freeze > 0 ? 2 : 14);
  print("A: WITH HIT-STOP (" + FREEZE + " FRAMES)", 4, 4, 6);
  print("B: WITHOUT", 4, 12, 3);
  if (freeze > 0) print("FROZEN", 140, 40, 2);
}
```

Scale it with the size of the event. Hollowlight freezes for 8 frames when the hero is hurt, and for 24 when the hero
falls for good: [see the counter in fx.js](open:hollowlight/fx.js?find=freeze:), and the one line that obeys it in
[scenes/play.js](open:hollowlight/scenes/play.js?find=HIT-STOP).

One thing to watch: button presses made during the freeze are lost unless you
[remember them](#forgiving-the-player). A player who presses "dodge" during a 10-frame pause should still dodge.

## Screen shake

Shaking the whole picture says "that was big" better than almost anything else. The console does it in one call:
`shake(amount, frames)` rattles the screen by up to `amount` pixels and calms down over `frames`.

It is worth seeing how it works, because the idea, a strength that **fades away by itself**, comes up all the time. Keep a
number for how shaken things are. Each frame it drains a little. When drawing, push the camera by a random amount that depends
on it.

```demo title="Screen shake, by hand"
// A: a small knock.  B: a big one.  They add up.
const MAX = 10;              // the biggest offset, in pixels
const CALM = 0.03;           // how much the shaking drains each frame

let trouble = 0;             // 0 = calm, 1 = as shaken as it gets

function update() {
  if (btnp("a")) trouble = min(1, trouble + 0.3);
  if (btnp("b")) trouble = min(1, trouble + 0.7);
  trouble = max(0, trouble - CALM);
}

function draw() {
  cls(1);
  const power = trouble * trouble * MAX;           // squared: small knocks stay small
  camera(rnd(power * 2) - power, rnd(power * 2) - power);
  for (let i = 0; i < 6; i++) {
    rectfill(20 + i * 36, 60 + (i % 2) * 20, 24, 50 - (i % 2) * 20, 9 + (i % 3));
    rect(20 + i * 36, 60 + (i % 2) * 20, 24, 50 - (i % 2) * 20, 2);
  }
  rectfill(0, 110, W, 50, 15);
  camera();                                        // back to normal for the words: the HUD does not shake
  print("A: SMALL KNOCK    B: BIG KNOCK", 4, 4, 2);
  rect(4, 14, 102, 6, 2);
  rectfill(5, 15, trouble * 100, 4, 4);
  print("OFFSET UP TO " + flr(power) + " PIXELS", 112, 14, 6);
}
```

Three bits of advice.

- **Keep the words still.** Reset the camera before drawing the score and health. A shaking HUD is unreadable.
- **Square the strength**, as the demo does. Then small knocks give a faint tremble and only the big ones really rattle.
- **Give players a way to turn it down.** Shake makes some people feel ill. A setting for it is a kindness.

Skyline Courier shakes gently when the courier is hurt: [see it in hero.js](open:skyline/hero.js?find=shake). Hollowlight sizes a
bomb's shake by the size of the blast: [see it in bombs.js](open:hollowlight/bombs.js?find=shake).

## Particles

Dust, sparks, splinters, bubbles, feathers. A **particle** is the simplest object a game has: a position, a velocity, and a
lifetime. It is born, it moves, it dies. It touches nothing and nothing touches it. Their power is in numbers.

`burst(x, y, colours, count, opts)` throws out a puff in one line, and the console moves and draws them for you. The demo makes
them by hand first, so you can see there is no magic in it, and then does the same with `burst()`.

```demo title="Particles"
// A (or a click): a puff made by hand.   B: the same with burst().
const COUNT = 16;
const SPEED = 2;
const LIFE = 36;             // frames each speck lives
const FALL = 0.06;           // gravity on the specks. Try 0, and -0.05 for smoke.

const specks = [];
let px = 80, py = 80;

function puff(x, y) {
  for (let i = 0; i < COUNT; i++) {
    const a = rnd(PI * 2), v = SPEED * (0.4 + rnd(0.6));        // a random direction and speed
    specks.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, life: LIFE * (0.6 + rnd(0.4)) });
  }
}

function update() {
  const m = mouse();
  if (m.inside) { px = m.x; py = m.y; }
  if (btnp("a") || mbtnp()) puff(px, py);
  if (btnp("b")) burst(W - px, py, [2, 6, 5, 4], COUNT, { speed: SPEED, life: LIFE, gravity: FALL });
  for (let i = specks.length - 1; i >= 0; i--) {
    const s = specks[i];
    s.vy += FALL;
    s.x += s.vx;
    s.y += s.vy;
    if (--s.life <= 0) specks.splice(i, 1);
  }
}

function draw() {
  cls(1);
  for (const s of specks) {
    const young = s.life / LIFE;                     // 1 when new, 0 when about to vanish
    circfill(s.x, s.y, young * 2, young > 0.6 ? 2 : young > 0.3 ? 6 : 4);     // shrink and darken with age
  }
  circ(px, py, 3, 3);
  print("A OR CLICK: BY HAND   B: BURST()", 4, 4, 2);
  print("SPECKS ALIVE: " + specks.length, 4, 12, 6);
}
```

What makes particles look good is **variety**. Every speck above gets a slightly different speed and lifetime. Give them all the
same numbers and you get a perfect expanding ring, which looks like a diagram.

Aim them, too. Dust from a landing goes sideways and up. Sparks from a hit fly away from whatever did the hitting. `burst()`
takes an `angle` and a `spread` for that. Skyline Courier puffs dust under the courier's feet on take-off and on landing:
[see it in hero.js](open:skyline/hero.js?find=landing%20dust).

## Flashes

For a few frames after a hit, draw the thing that was hit in solid white. It is on screen for a twentieth of a second and it is
unmistakable. It also tells the player *which* thing was hit, which matters in a crowd.

Three flashes are worth having.

- **The hit flash**: the struck thing turns white for 2 to 4 frames.
- **The blink**: after being hurt, the hero flickers and cannot be hurt again for a second or so.
- **The screen flash**: the whole picture jumps toward white (or red) and settles. `fade(amount, r, g, b)` does it. Use it rarely.

```demo title="Flashes"
// A hits the target. B hurts the hero.
const WHITE = 4;             // frames the target stays white
const BLINK = 70;            // frames the hero blinks and is safe
const SCREEN = 0.5;          // how white the screen goes when the hero is hurt (0 to 1)

let white = 0, safe = 0, screen = 0, refused = 0;

function update() {
  if (btnp("a")) { white = WHITE; burst(170, 80, [2, 6], 6); }
  if (btnp("b")) {
    if (safe > 0) refused++;                         // still blinking: this hit does not count
    else { safe = BLINK; screen = SCREEN; }
  }
  if (white > 0) white--;
  if (safe > 0) safe--;
  screen = max(0, screen - 0.04);
}

function draw() {
  cls(1);
  fade(screen, 31, 31, 31);                          // the whole screen toward white; 0 is normal
  circfill(170, 80, 18, white > 0 ? 2 : 4);          // the target: white while "white" counts down
  circfill(170, 80, 8, white > 0 ? 2 : 5);
  if (safe === 0 || flr(safe / 4) % 2 === 0) {       // the hero: skip the drawing on alternate moments
    rectfill(60, 64, 16, 32, 9);
    circfill(68, 58, 7, 14);
  }
  print("A: HIT THE TARGET     B: HURT THE HERO", 4, 4, 2);
  print(safe > 0 ? "SAFE FOR " + safe + " FRAMES" : "CAN BE HURT", 36, 110, safe > 0 ? 6 : 3);
  print("HITS THAT DID NOT COUNT: " + refused, 36, 120, 3);
}
```

The blink is doing two jobs. It shows the player they were hurt, and it protects them while they recover. Never let one mistake
cost two hearts because the enemy was still touching them on the next frame.

With sprites, a white version costs no extra art: keep one palette filled with white and draw the same tile with it, `spr(n, x, y, { pal: 9 })`.
Skyline Courier blinks its courier with the same `flr(hurt / 4) % 2` as the demo:
[see it in hero.js](open:skyline/hero.js?find=blink).

## Sound, on the frame

Sound is half of feel, and it is the half people forget. A hit with no sound feels like a miss.

Two things matter more than how good the sound is.

**It must start on the frame of the event.** The ear is far fussier about timing than the eye. A thump that comes a tenth of a
second late feels like a different event. Play the sound in the same `if` that deals with the hit, not somewhere later.

**It should not be identical every time.** The same sample, sixty times a minute, turns into a drill. Nudge the pitch up or down
a little at random, or let it follow something in the game: a higher note for a faster ball, a rising note for each coin in a
streak.

```demo title="Sound on the frame"
// A ball bounces and clicks. Turn your sound on for this one.
// Change LATE to 8 and listen to how wrong it feels.
const LATE = 0;              // frames between the bounce and its sound
const VARY = 3;              // random change of pitch, in semitones. Try 0.

const GRAVITY = 0.2, FLOOR = 130;
const ball = { x: 30, y: 60, vx: 1.2, vy: 0 };
const waiting = [];          // sounds that have been asked for but not played yet
let ring = 0;

function update() {
  ball.vy += GRAVITY;
  ball.x += ball.vx;
  ball.y += ball.vy;
  if (ball.x < 8 || ball.x > W - 8) ball.vx = -ball.vx;
  if (ball.y > FLOOR) {
    ball.y = FLOOR;
    ball.vy = -(3 + rnd(3));                              // each bounce a different height
    waiting.push({ wait: LATE, note: 55 + flr(-ball.vy * 3) + rndi(VARY + 1) });   // harder bounce: higher note
  }
  for (let i = waiting.length - 1; i >= 0; i--) {
    if (waiting[i].wait-- <= 0) {
      sound(0, waiting[i].note, 0.08, 0.5, { inst: "pluck" });     // one short note, right now
      ring = 6;
      waiting.splice(i, 1);
    }
  }
  if (ring > 0) ring--;
}

function draw() {
  cls(1);
  rectfill(0, FLOOR + 6, W, H, 15);
  circfill(ball.x, ball.y, 6, 6);
  circfill(214, 30, 10, ring > 0 ? 7 : 15);              // lights when the sound plays
  print("SOUND", 204, 44, 3);
  print("THE SOUND COMES " + LATE + " FRAMES AFTER THE BOUNCE", 4, 4, 2);
  print("PITCH VARIES BY UP TO " + VARY + " SEMITONES", 4, 12, 3);
}
```

Orbit Garden makes a rising whine while the watering can charges, with the pitch tied to how full it is. You can *hear* when to
let go: [see it in ship.js](open:orbit/ship.js?find=whine).

## Nothing just appears

A menu that pops into existence is information. A menu that slides in and settles is an *object*. The difference is a `tween`.

`tween(obj, { y: 40 }, 30, "back")` slides `obj.y` to 40 over 30 frames, with the [easing curve](design-numbers.md#easing-the-shape-of-a-movement)
you name. You say where the number should end up, and stop thinking about it.

The same goes for numbers on the HUD. When the score goes from 100 to 250, do not jump. Count up quickly. The player sees that
points *arrived*.

```demo title="Slide, do not pop"
// A opens and shuts the window. UP adds points. B switches the tweens off.
const SLIDE = 20;            // frames for the window to arrive
const COUNT_UP = 30;         // frames for the score to count up

const panel = { y: -70 };
const hud = { shown: 0 };    // the number on screen, which chases the real score
let open = false, score = 0, smooth = true;

function update() {
  if (btnp("b")) smooth = !smooth;
  if (btnp("a")) {
    open = !open;
    const y = open ? 40 : -70;
    if (smooth) tween(panel, { y }, SLIDE, open ? "back" : "in");     // arrive with a little overshoot, leave by speeding up
    else panel.y = y;
  }
  if (btnp("up")) {
    score += 150;
    if (smooth) tween(hud, { shown: score }, COUNT_UP);
    else hud.shown = score;
  }
}

function draw() {
  cls(10);
  for (let i = 0; i < 8; i++) circfill(20 + i * 30, 120 + sin(t() + i) * 6, 8, 9);
  rectfill(60, panel.y, 120, 64, 1);
  rect(60, panel.y, 120, 64, 2);
  print("A LITTLE WINDOW", 90, panel.y + 12, 2);
  print("IT CAME FROM SOMEWHERE", 76, panel.y + 30, 3);
  print("SCORE " + round(hud.shown), 4, 4, 6);
  print(smooth ? "WITH TWEENS" : "NO TWEENS", 180, 4, smooth ? 7 : 4);
  print("A: WINDOW   UP: POINTS   B: SWITCH", 4, 150, 2);
}
```

Lantern Road slides a banner in with the name of each place you enter, and then away again, by chaining two tweens:
[see it in scenes/world.js](open:lantern/scenes/world.js?find=banner). Orbit Garden's final score counts up on the game-over
screen: [see it in scenes/over.js](open:orbit/scenes/over.js?find=shown).

## Forgiving the player

The last ingredient is invisible, and it may be the most important. Players do not press buttons at the perfect frame, and they
do not line up with coins to the pixel. A game that insists on perfection feels broken. A game that quietly helps feels
*responsive*, and the player takes the credit.

[The jump](design-jump.md#small-kindnesses-coyote-time-and-jump-buffering) has the two most famous examples, coyote time and
jump buffering. Here are two more of the same family.

**Remember a press that came a little early.** If the player presses "attack" two frames before the last attack has finished,
they meant "attack again as soon as you can". Keep the press for a few frames instead of throwing it away.

```demo title="A remembered press"
// A swings. Mash it. With the memory on, a press that comes slightly
// early still counts. B switches the memory off.
const SWING = 24;            // frames one swing takes
const MEMORY = 10;           // frames an early press is remembered

let busy = 0, queued = false, kind = true, swings = 0, lost = 0;

function update() {
  if (btnp("b")) { kind = !kind; swings = lost = 0; }
  if (btnp("a")) {
    if (busy === 0) { busy = SWING; swings++; }      // free: swing at once
    else if (kind && busy <= MEMORY) queued = true;  // nearly free: remember it
    else lost++;                                     // too early: thrown away
  }
  if (busy > 0) busy--;
  if (busy === 0 && queued) {                        // the swing has finished and a press is waiting
    queued = false;
    busy = SWING;
    swings++;
  }
}

function draw() {
  cls(1);
  const a = busy > 0 ? -2 + (SWING - busy) / SWING * 2.2 : -2;
  line(120, 100, 120 + cos(a) * 34, 100 + sin(a) * 34, 2);
  rectfill(112, 92, 14, 26, 9);
  rect(40, 134, SWING * 6 + 2, 8, 2);
  rectfill(41, 135, (SWING - busy) * 6, 6, busy > 0 ? 5 : 7);                    // the swing's progress
  if (kind) rect(41 + (SWING - MEMORY) * 6, 132, MEMORY * 6, 12, 6);            // presses in here are remembered
  print(kind ? "REMEMBERS EARLY PRESSES" : "FORGETS EARLY PRESSES", 4, 4, kind ? 7 : 4);
  print("A: SWING   B: SWITCH", 4, 12, 3);
  print("SWINGS " + swings + "     PRESSES LOST " + lost, 4, 24, 2);
}
```

**Be generous about touching good things.** Coins that drift toward the hero when they are close, a pick-up box bigger than the
picture, a ledge the hero is nudged onto when it clips the corner by a pixel.

```demo title="Coins that come to you"
// Walk near the coins with the arrow keys. Change PULL to 0 to feel the difference.
const PULL = 26;             // coins start drifting toward you inside this distance
const TAKE = 6;              // and are collected inside this one

const hero = { x: 120, y: 90 };
const coins = [];
let got = 0;

function scatter() {
  for (let i = 0; i < 14; i++) coins.push({ x: 16 + rnd(208), y: 34 + rnd(116) });
}
function init() { scatter(); }

function update() {
  hero.x = clamp(hero.x + ((btn("right") ? 1.6 : 0) - (btn("left") ? 1.6 : 0)), 6, W - 6);
  hero.y = clamp(hero.y + ((btn("down") ? 1.6 : 0) - (btn("up") ? 1.6 : 0)), 30, H - 6);
  for (let i = coins.length - 1; i >= 0; i--) {
    const c = coins[i];
    const far = dist(c.x, c.y, hero.x, hero.y);
    if (far < PULL && far > 0) {                     // close: slide toward the hero, faster when nearer
      const speed = (1 - far / PULL) * 3;
      c.x += (hero.x - c.x) / far * speed;
      c.y += (hero.y - c.y) / far * speed;
    }
    if (far < TAKE) { coins.splice(i, 1); got++; burst(hero.x, hero.y, [6, 2], 6, { speed: 1 }); }
  }
  if (coins.length === 0) scatter();
}

function draw() {
  cls(1);
  circ(hero.x, hero.y, PULL, 15);
  for (const c of coins) { circfill(c.x, c.y, 3, 6); pset(c.x - 1, c.y - 1, 2); }
  rectfill(hero.x - 4, hero.y - 4, 8, 8, 9);
  print("COINS " + got, 4, 4, 6);
  print("THE RING IS HOW FAR THE PULL REACHES", 4, 12, 3);
}
```

A fair rule of thumb: be **generous with good things and strict with bad ones**. Make it easy to collect, to land, to hit. Make
the player really be touching the spike before it hurts. [Did they touch?](design-collisions.md#the-box-is-not-the-picture) has
the collision side of this.

## How much is too much?

Juice is seasoning. A few questions to ask of each effect:

- **Does it tell the player something?** A shake on every footstep says nothing. A shake when the boss lands says "move".
- **Can the player still see?** If particles hide the enemy's next attack, they are making the game worse.
- **Is the biggest effect saved for the biggest moment?** If picking up a coin shakes the screen, what is left for the final
  blow?
- **Would it be tiring after an hour?** Things that happen every second should be quiet. Things that happen once a minute can
  be loud.

A good way to work: build the game plain, with boxes, until it is fun. Then add feel in one sitting, in this order: sound,
hit flash, particles, hit-stop, shake. Stop when it feels good. You will usually stop sooner than you expected.

## What to read next

- [The camera](design-camera.md) is a large part of feel, and has a page of its own.
- [Enemies and other minds](design-brains.md): telegraphing is anticipation used as a rule of fairness.
- [Maths: blending, chance and grids](design-numbers.md) for the easing curves behind every tween.
