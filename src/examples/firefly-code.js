// =====================================================================
//  firefly-code.js: the two code files of the "Firefly Jar" example
// ---------------------------------------------------------------------
//  This is the game's own code, kept as text: it is what you see in the
//  CODE tab after opening the example. String.raw keeps every character
//  exactly as typed. (No backticks or dollar-braces inside, because
//  those would end the text early.)
// =====================================================================

const main = String.raw`
// main.js: every game starts here.
//
// "Firefly Jar" is a small game played with the MOUSE. Move the jar
// over a firefly and click to catch it. When the jar is full, let
// them all go again.
//
//   main.js        the jar, the rules, the sky and the words on screen
//   fireflies.js   the fireflies: drifting, blinking, being caught
//
// It also works without a mouse, so nobody is left out:
//
//                    mouse            keyboard / gamepad
//   move the jar     move             D-pad
//   catch            left click       A
//   let them go      right click      B
//   earlier/later    wheel            L and R
//
// On a touch screen a tap is a left click, and tapping a full jar
// lets the fireflies go.

import { flies, addFly, updateFlies, drawFlies, nearest } from './fireflies.js';

const JAR = 32;             // tile numbers in the ART tab
const MOON = 36;
const ROOM = 8;             // how many fireflies fit in the jar
const REACH = 12;           // how close (in pixels) the jar must be to catch one

// Everything about the jar. x, y is its middle. "inside" lists who is in it.
const jar = { x: 120, y: 90, size: 1, inside: [], freed: 0 };

let byMouse = false;        // is the jar following the mouse right now?
let last = { x: 0, y: 0 };  // where the mouse was one frame ago
let hour = 2;               // 0 is dusk, 4 is the middle of the night

// The sky's colours at dusk and at deep night, as red, green, blue (0-31 each).
// Slot 3 is the top of the sky, slot 4 the glow near the hills, slot 5 the hills.
const SKY = [
  { slot: 3, dusk: [10, 7, 16], night: [2, 2, 8] },
  { slot: 4, dusk: [24, 12, 13], night: [4, 5, 13] },
  { slot: 5, dusk: [7, 6, 12], night: [2, 4, 8] },
];

// Repaint the sky for the hour. Nothing is redrawn: setpal() changes a
// colour, and everything painted with that colour changes with it.
function paintSky() {
  for (const c of SKY) {
    const k = hour / 4;
    setpal(0, c.slot, lerp(c.dusk[0], c.night[0], k), lerp(c.dusk[1], c.night[1], k), lerp(c.dusk[2], c.night[2], k));
  }
}

function init() {
  music("lullaby");
  cursor(false);            // hide the arrow: the jar itself shows where the mouse is
  paintSky();
  for (let i = 0; i < 7; i++) addFly();
}

function update() {
  // mouse() says where the pointer is on the screen, in pixels, and
  // whether it is over the screen at all.
  const m = mouse();

  // Whoever moved last holds the jar: the mouse, or the D-pad.
  if (m.inside && (m.x !== last.x || m.y !== last.y)) byMouse = true;
  last = m;
  let dx = 0, dy = 0;
  if (btn("left")) dx -= 1;
  if (btn("right")) dx += 1;
  if (btn("up")) dy -= 1;
  if (btn("down")) dy += 1;
  if (dx !== 0 || dy !== 0) byMouse = false;

  if (byMouse) {
    // lerp() moves the jar part of the way each frame, so it glides after the mouse
    jar.x = lerp(jar.x, m.x, 0.35);
    jar.y = lerp(jar.y, m.y, 0.35);
  } else {
    jar.x += dx * 2;
    jar.y += dy * 2;
  }

  // mbtnp() is true only on the frame a mouse button goes down. With no
  // name it means the left button; a finger on a touch screen counts too.
  const click = mbtnp();
  if (click) {              // a tap has no "moving there" first, so jump to it
    byMouse = true;
    jar.x = m.x;
    jar.y = m.y;
  }
  jar.x = clamp(jar.x, 10, W - 10);
  jar.y = clamp(jar.y, 26, 132);

  if (click || btnp("a")) {
    if (jar.inside.length >= ROOM) letGo();
    else scoop();
  }
  if (mbtnp("right") || btnp("b")) letGo();

  // mwheel() is how far the wheel turned this frame: 1 down, -1 up, 0 mostly.
  let turn = mwheel();
  if (btnp("r")) turn += 1;
  if (btnp("l")) turn -= 1;
  const next = clamp(hour + sgn(turn), 0, 4);
  if (turn !== 0 && next !== hour) {
    hour = next;
    paintSky();
    sfx("hour");
  }

  updateFlies();
  // new fireflies wander in from the edges, a few more late at night
  if (flies.length < 5 + hour && frame() % 45 === 0) addFly();
}

// Try to catch the firefly nearest the jar.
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

// Open the lid: everyone in the jar flies off.
function letGo() {
  if (jar.inside.length === 0) return;
  for (const f of jar.inside) {
    jar.freed += f.rare ? 3 : 1;                // the green ones are rare: worth 3
    addFly(jar.x, jar.y - 6, f.rare);           // back to the meadow, starting at the jar
  }
  burst(jar.x, jar.y - 8, [2, 10, 11], 6 * jar.inside.length, { angle: -PI / 2, spread: 2, speed: 1.6, life: 40 });
  jar.inside = [];
  sfx("free");
}

function draw() {
  cls(3);
  layer(0);                                     // sky, hills and grass from the MAPS tab
  spr(MOON, 188, 18, { w: 2, h: 2 });

  drawFlies();
  drawJar();
  particles();                                  // sparks go under the words

  drawHud();
}

function drawJar() {
  // the fireflies inside: little lights bobbing about, each at its own pace
  jar.inside.forEach((f, i) => {
    const a = t() * (1.5 + i * 0.3) + i * 2;
    const x = jar.x + cos(a) * 3, y = jar.y + 2 + sin(a * 1.3) * 3;
    pset(x, y, f.glow);
    pset(x, y + 1, f.glow + 1);
  });
  // the picture is 16x16 and (x, y) is its middle; "scale" grows it around the middle
  spr(JAR, jar.x - 8, jar.y - 8, { w: 2, h: 2, scale: jar.size });
}

function drawHud() {
  camera();                                     // words stay put even if a game scrolls
  rectfill(0, 0, W, 12, 1);
  print("Firefly Jar", 5, 2, 2, { font: "big" });
  const count = "IN JAR " + jar.inside.length + "/" + ROOM + "   SET FREE " + jar.freed;
  print(count, W - 5 - textw(count, { font: "small" }), 4, 10, { font: "small" });

  rectfill(0, 148, W, 12, 1);
  let hint;
  if (jar.inside.length >= ROOM) hint = byMouse ? "THE JAR IS FULL: CLICK TO LET THEM GO" : "THE JAR IS FULL: {B} LETS THEM GO";
  else if (byMouse) hint = "CLICK: CATCH   RIGHT CLICK: LET GO   WHEEL: TIME";
  else hint = "{DPAD} MOVE   {A} CATCH   {B} LET GO   {L}/{R} TIME";
  print(hint, (W - textw(hint, { font: "small" })) / 2, 152, 2, { font: "small" });
}
`;

const fireflies = String.raw`
// fireflies.js: the fireflies in the meadow.
//
// Each one is a small object in the "flies" list. The drawing is two
// 8x8 pictures (tiles 38 and 39, wings up and wings down). The same
// drawing is shown with three palettes: 0 glows yellow, 1 glows green
// (the rare kind) and 2 is the dull colour between blinks.

export const flies = [];

const WINGS = [38, 39];

// Add a firefly. With no place given it wanders in from the left or right edge.
export function addFly(x, y, rare) {
  const fromEdge = x === undefined;
  if (fromEdge) {
    x = rnd(1) < 0.5 ? -6 : W + 6;
    y = 30 + rnd(90);
    rare = rnd(1) < 0.15;                       // about one in seven is the rare green kind
  }
  flies.push({
    x, y,
    rare,
    glow: rare ? 26 : 10,                       // its light: colour 10 is palette 0 slot 10, 26 is palette 1 slot 10
    homeY: fromEdge ? y : 30 + rnd(90),         // the height it likes to float at
    dir: x < W / 2 ? 1 : -1,                    // drifting right (1) or left (-1)
    speed: 0.15 + rnd(0.25),
    wobble: rnd(10),                            // so they don't all bob in step
    shy: fromEdge ? 0 : 90,                     // just set free: can't be caught for a moment
  });
}

export function updateFlies() {
  for (const f of flies) {
    f.wobble += 0.03;
    if (f.shy > 0) f.shy--;
    f.x += f.dir * f.speed + sin(f.wobble * 1.7) * 0.3;
    // float gently towards the height it likes, bobbing on the way
    f.y += (f.homeY - f.y) * 0.02 + cos(f.wobble * 2.3) * 0.25;
    // turn round at the edges of the meadow
    if (f.x < 6) f.dir = 1;
    if (f.x > W - 6) f.dir = -1;
  }
}

// Is this firefly's light on right now? Each blinks slowly at its own pace.
function lit(f) {
  return sin(f.wobble * 1.3) > -0.3;
}

export function drawFlies() {
  for (const f of flies) {
    const on = lit(f);
    const pal = !on ? 2 : f.rare ? 1 : 0;
    // (x, y) is the middle of the firefly; the picture starts 4 pixels up and left
    spr(anim(WINGS, 6), f.x - 4, f.y - 4, { pal, flipX: f.dir < 0 });
    if (on) {
      // four specks of light around the tail
      pset(f.x - 3, f.y + 1, f.glow + 1);
      pset(f.x + 2, f.y + 1, f.glow + 1);
      pset(f.x, f.y + 4, f.glow + 1);
      pset(f.x - 1, f.y - 2, f.glow + 1);
    }
  }
}

// The firefly closest to (x, y), if one is within "reach" pixels. Otherwise nothing.
export function nearest(x, y, reach) {
  let best = null, bestD = reach;
  for (const f of flies) {
    if (f.shy > 0) continue;
    const d = dist(x, y, f.x, f.y);
    if (d <= bestD) { best = f; bestD = d; }
  }
  return best;
}
`;

export const FILES = { 'main.js': main, 'fireflies.js': fireflies };
