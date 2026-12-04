// =====================================================================
//  skyline-code-c.js: "Skyline Courier" code files, part 3
// ---------------------------------------------------------------------
//  The game's own code, kept as text: the camera, the backdrop and the
//  HUD. (Part 1 has main.js and the scenes, part 2 the hero and the
//  things in the level.) No backticks or dollar-braces inside.
// =====================================================================

const camera = String.raw`
// camera.js: where the screen is looking.
//
// The camera keeps the courier near the middle, but looks a little way
// ahead in the direction they face, so you can see what is coming.

export const cam = { x: 0, lead: 0 };

const LOOK_AHEAD = 30;      // pixels

function aim(target) {
  const middle = target.x + target.w / 2 - W / 2;
  // clamp() stops the camera at both ends of the map
  return clamp(middle + cam.lead, 0, mapw() * 8 - W);
}

export function resetCam(target) {
  cam.lead = LOOK_AHEAD;
  cam.x = aim(target);
}

export function follow(target) {
  // lerp() moves a number part of the way toward another: that is what
  // makes the look-ahead swing round smoothly instead of snapping.
  cam.lead = lerp(cam.lead, target.face * LOOK_AHEAD, 0.04);
  cam.x = lerp(cam.x, aim(target), 0.25);
}
`;

const backdrop = String.raw`
// backdrop.js: everything far away, and the sunset.
//
// From back to front: bands of sky, the sun, clouds (map layer 0), a
// distant city (layer 1) and the sea (the bottom rows of layer 1).
// Far things move slower than the camera. That is "parallax", and it
// is the cheapest way to make a flat picture feel deep.

export const WATER_Y = 136;           // the sea starts on this row of the screen

const SKY = 1;              // palette 1 colours the whole backdrop
const DAY = 14, DUSK = 15;  // two spare palettes: how palette 1 looks at noon and at sunset
const BANDS = [0, 28, 54, 78, 100, 120];    // where each sky colour starts

// Blend every colour of the backdrop palette between its day and its dusk look.
// k is 0 for full day, 1 for sunset. Because the screen stores colour NUMBERS,
// changing a colour re-tints everything drawn with it, at no cost.
export function sunset(k) {
  for (let slot = 1; slot < 16; slot++) {
    const a = getpal(DAY, slot), b = getpal(DUSK, slot);
    setpal(SKY, slot, lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  }
}

// The sea's wobble: lineScroll asks for a sideways shift for every row of the
// screen. A wave that changes with the row and with time makes it shimmer;
// rows nearer the bottom (closer to us) move more.
function ripple(y) {
  return sin(t() * 2.5 + y * 0.9) * (1 + (y - WATER_Y) * 0.18);
}

export function drawBackdrop(camX, k) {
  // Sky and sun do not scroll at all, so draw them with the camera at rest.
  camera();
  for (let i = 0; i < 5; i++) {
    const c = SKY * 16 + 1 + i;
    rectfill(0, BANDS[i], W, BANDS[i + 1] - BANDS[i] + 16, c);
    // a row of every-other-pixel dots softens the edge between two bands
    if (i > 0) for (let x = i % 2; x < W; x += 2) pset(x, BANDS[i] - 1, c);
  }
  const sunY = 34 + k * 88;                  // the sun sinks as the day goes on
  circfill(186, sunY, 15, SKY * 16 + 5);     // a pale glow...
  circfill(186, sunY, 12, SKY * 16 + 6);     // ...round the sun itself

  camera(camX, 0);
  // Clouds: 0.2 of the camera's speed, repeating forever, drifting slowly on their own.
  layer(0, { parallax: 0.2, wrap: true, x: frame() * 0.08 });
  // The far city: half speed. clip() keeps it to the part of the screen above the sea...
  clip(0, 0, W, WATER_Y);
  layer(1, { parallax: 0.5 });
  // ...and the sea is the same layer again, drawn only below that line, with the wobble.
  clip(0, WATER_Y, W, H - WATER_Y);
  layer(1, { parallax: 0.5, wrap: true, lineScroll: ripple });
  clip();
}
`;

const hud = String.raw`
// hud.js: hearts, parcels, the clock, and the boxes that pop up.
//
// Call these after camera() with nothing in it, so they stay still
// while the level scrolls. Colours are from palette 0 (the HUD palette).

const HEART = 129, HEART_EMPTY = 130, PARCEL = 128;         // tile numbers from the ART tab
const INK = 1, CREAM = 2, YELLOW = 6, PANEL = 8;

// frames -> "1:07.4" (minutes, seconds, tenths)
export function clock(frames) {
  const secs = flr(frames / 60);
  return flr(secs / 60) + ":" + (secs % 60 < 10 ? "0" : "") + (secs % 60) + "." + flr((frames % 60) / 6);
}

export function drawHud(time, hearts, got, total) {
  for (let i = 0; i < 3; i++) spr(i < hearts ? HEART : HEART_EMPTY, 4 + i * 9, 4);
  spr(PARCEL, 38, 4);
  // shadow: a dark copy one pixel down and right, so the words read over any sky
  print(got + "/" + total, 49, 4, CREAM, { shadow: INK });
  const c = clock(time);
  print(c, W - 5 - textw(c), 4, CREAM, { shadow: INK });
}

function centred(text, y, colour, opts) {
  print(text, (W - textw(text, opts)) / 2, y, colour, opts);
}

// Two columns: a label on the left, a value lined up on the right.
function row(label, value, y, colour) {
  print(label, 52, y, colour);
  print(value, 188 - textw(value), y, colour);
}

export function drawPaused() {
  panel(70, 60, 100, 36, PANEL, CREAM);
  centred("Paused", 67, CREAM);
  centred("{START} CARRIES ON", 83, YELLOW, { font: "small" });
}

// level is the level scene (for its times); missed is how many parcels were left.
export function drawResults(level, missed, cost) {
  panel(40, 28, 160, 106, PANEL, CREAM);
  centred(level.newBest ? "Delivered! New best!" : "Delivered!", 36, YELLOW);
  row("Time", clock(level.time), 54, CREAM);
  row(missed === 0 ? "Every parcel!" : "Missed " + missed, "+" + clock(missed * cost), 66, missed === 0 ? 7 : 10);
  line(52, 78, 187, 78, 9);
  row("Final", clock(level.final), 83, CREAM);
  row("Best", clock(level.best), 95, YELLOW);
  centred("{A} BACK TO THE TITLE", 116, 3, { font: "small" });
}
`;

export const FILES_C = { 'camera.js': camera, 'backdrop.js': backdrop, 'hud.js': hud };
