// =====================================================================
//  hello-code.js: the three code files of the "Hello, Advance" example
// ---------------------------------------------------------------------
//  This is the game's own code, kept as text: it is what you see in the
//  CODE tab after opening the example. String.raw keeps every character
//  exactly as typed. (No backticks or dollar-braces inside, because
//  those would end the text early.)
// =====================================================================

const main = String.raw`
// main.js: every game starts here.
//
// "Hello, Advance" is a tiny tour of the console. Walk the gardener
// around, pick the berries, and read the code as you go:
//
//   main.js     the game loop, and the berries
//   player.js   the gardener: moving, bumping into things, animation
//   hud.js      the words on screen: both fonts, button names, pause box
//
// Files share things with "export" and "import", like below.

import { player, updatePlayer, drawPlayer } from './player.js';
import { drawHud, drawAllFound, drawPause } from './hud.js';

const BERRY = 36;           // the berry's tile number in the ART tab

// Map squares where a berry may grow (x, y in tiles, 8 pixels each).
// They were picked by looking at the garden in the MAPS tab.
const SPOTS = [[4, 5], [14, 4], [15, 9], [26, 4], [27, 10], [4, 15], [12, 15], [21, 15], [5, 9], [13, 10], [22, 11], [17, 5]];

// Everything the game needs to remember lives in one object.
const game = { berries: [], found: 0, total: 5, paused: false };

// Grow a fresh set of berries on random spots.
function plant() {
  const spots = SPOTS.slice();
  game.berries = [];
  game.found = 0;
  for (let i = 0; i < game.total; i++) {
    const [tx, ty] = spots.splice(rndi(spots.length), 1)[0];   // take one spot out of the list
    game.berries.push({ x: tx * 8, y: ty * 8, got: false });
  }
}

// init() runs once, when the game starts.
function init() {
  music("garden");          // a song from the MUSIC tab, by name
  plant();
}

// update() runs 60 times a second: buttons and rules go here.
function update() {
  if (btnp("start")) {
    game.paused = !game.paused;
    sfx("pause");
    musicvol(game.paused ? 0.3 : 1);   // turn the tune down while paused
  }
  if (game.paused) return;             // nothing moves while paused

  updatePlayer();

  for (const b of game.berries) {
    // The berry is 8x8; the gardener's body is a box around the feet.
    if (!b.got && overlap(b, { x: player.x - 1, y: player.y - 8, w: 12, h: 14 })) {
      b.got = true;
      game.found++;
      sfx(game.found === game.total ? "all found" : "pick");   // sounds from the SFX tab
      burst(b.x + 4, b.y + 4, [2, 12, 15], 14);                // sparks: cream, yellow, then red
    }
  }
  if (game.found === game.total && btnp("a")) plant();
}

// draw() runs after every update: paint the screen from back to front.
function draw() {
  cls(4);
  layer(0);                 // the garden, made in the MAPS tab (it only uses layer 0)

  for (const b of game.berries) {
    if (b.got) continue;
    const bob = sin(t() * 4 + b.x) * 1.5;    // each berry bobs gently, a little out of step
    spr(BERRY, b.x, b.y + bob);
  }
  drawPlayer();
  particles();              // draw the sparks now, so the HUD ends up on top of them

  drawHud(game);
  if (game.found === game.total) drawAllFound();
  if (game.paused) drawPause();
}
`;

const playerFile = String.raw`
// player.js: the gardener you walk around.
//
// The drawing is two 16x16 pictures in the ART tab (tiles 32 and 34).
// The ART tab's animation list joins them into an animation called
// "walk", and aspr("walk", ...) shows the right picture for the moment.

// x, y, w, h describe a small box around the FEET. Using the feet (not
// the whole body) lets the head overlap a hedge behind it, which looks
// right when you see the world from above.
export const player = { x: 115, y: 100, w: 10, h: 6, flip: false, moving: false, outfit: 0 };

// Three outfits: the same drawing shown with palettes 1, 2 and 3.
// Palettes are edited in the ART tab.
export const OUTFITS = [
  { name: "BERRY", pal: 1 },
  { name: "SKY", pal: 2 },
  { name: "MOSS", pal: 3 },
];

export function updatePlayer() {
  let dx = 0, dy = 0;
  if (btn("left")) dx -= 1;
  if (btn("right")) dx += 1;
  if (btn("up")) dy -= 1;
  if (btn("down")) dy += 1;

  // move() slides the box along, but stops at tiles that have flag 0
  // ("solid") switched on in the ART tab: the hedge, the pond, the stones.
  move(player, dx, dy);

  player.moving = dx !== 0 || dy !== 0;
  if (dx !== 0) player.flip = dx < 0;        // face the way we walk

  // L and R change outfit. btnp is true only on the frame the button goes down.
  if (btnp("r")) wear(player.outfit + 1);
  if (btnp("l")) wear(player.outfit - 1);
}

function wear(n) {
  player.outfit = (n + OUTFITS.length) % OUTFITS.length;   // wrap around at both ends
  sfx("swap");
  // A puff in the new shirt colour. A colour number is palette x 16 + slot;
  // slot 4 is the shirt in every outfit palette.
  const pal = OUTFITS[player.outfit].pal;
  burst(player.x + 5, player.y - 2, [pal * 16 + 4, pal * 16 + 5], 10, { speed: 1 });
}

export function drawPlayer() {
  // a small shadow under the feet (colour 5 is the dark grass green)
  rectfill(player.x, player.y + 4, 10, 2, 5);
  rectfill(player.x + 1, player.y + 6, 8, 1, 5);

  // The picture is 16x16, so it starts 3 pixels left of and 10 above the feet box.
  const opts = { flipX: player.flip, pal: OUTFITS[player.outfit].pal };
  if (!player.moving) opts.frame = 0;        // standing still: hold the first picture
  aspr("walk", player.x - 3, player.y - 10, opts);
}
`;

const hud = String.raw`
// hud.js: the words and boxes on top of the game.
//
// The console has two fonts: "big" (easy to read, has lowercase) and
// "small" (capitals only, fits a lot on one line).
// Colours here are from palette 0: 1 is dark ink, 2 is cream, 12 yellow.

import { player, OUTFITS } from './player.js';

export function drawHud(game) {
  camera();                                   // this game never scrolls, but a HUD should always start like this

  // top bar: the title in the big font, the score on the right
  rectfill(0, 0, W, 16, 1);
  print("Hello, Advance!", 6, 4, 2, { font: "big" });
  spr(36, 196, 4);                            // the berry tile works as an icon too
  print(game.found + "/" + game.total, 208, 4, 12, { font: "big" });

  // bottom bar, in the small font. {DPAD}, {L}, {START} and friends turn into
  // the right word for what the player is holding: "ARROWS" on a keyboard,
  // "D-PAD" on a gamepad.
  rectfill(0, 144, W, 16, 1);
  print("{DPAD} WALK  {L}/{R} OUTFIT  {START} PAUSE", 4, 147, 2, { font: "small" });
  print("OUTFIT: " + OUTFITS[player.outfit].name, 4, 154, 9, { font: "small" });

  // gamepad() tells you which one that is, if you ever need to know yourself
  const device = gamepad() ? "GAMEPAD" : "KEYBOARD";
  print(device, W - 4 - textw(device, { font: "small" }), 154, 12, { font: "small" });
}

// A message in a box, centred. panel() draws the box; it always ignores the camera.
function box(title, hint, y) {
  panel(44, y, 152, 40, 1, 2);
  print(title, (W - textw(title, { font: "big" })) / 2, y + 9, 2, { font: "big" });
  print(hint, (W - textw(hint, { font: "small" })) / 2, y + 25, 12, { font: "small" });
}

export function drawAllFound() {
  box("You found them all!", "{A} PLANTS SOME MORE", 24);
}

export function drawPause() {
  box("Paused", "{START} CARRIES ON", 60);
}
`;

export const FILES = { 'main.js': main, 'player.js': playerFile, 'hud.js': hud };
