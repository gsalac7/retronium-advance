// =====================================================================
//  skyline-code-a.js: "Skyline Courier" code files, part 1
// ---------------------------------------------------------------------
//  The game's own code, kept as text: main.js and the two scenes.
//  (Part 2 has the hero and the things, part 3 the camera, the backdrop
//  and the HUD.) String.raw keeps every character exactly as typed; there are
//  no backticks or dollar-braces inside because those would end the text.
// =====================================================================

const main = String.raw`
// main.js: every game starts here.
//
// Skyline Courier is split into small files, one job each:
//
//   main.js           this file: sets things up and shows the title
//   scenes/title.js   the title screen
//   scenes/level.js   the level: rules, order of drawing, winning
//   hero.js           the courier: running, jumping, animation
//   things.js         parcels, pigeons and the mailbox
//   camera.js         where the screen is looking
//   backdrop.js       sky, clouds, far city, sea, and the sunset
//   hud.js            hearts, parcel count, clock, the result box
//
// A "scene" is an object with its own init, update and draw.
// scene(title) hands the game loop to it, so main.js stays tiny.

import { title } from './scenes/title.js';
import { level } from './scenes/level.js';

function init() {
  font("big");
  usemap("skyline");        // the map from the MAPS tab
  collidelayers(2);         // only layer 2 has walls; the far-away layers must not block anyone

  // The two scenes lead to each other. Two files cannot import each
  // other (whichever loads first would get nothing), so main.js, which
  // knows both, tells each one what comes next.
  title.onStart = () => scene(level, "fade");
  level.onDone = () => scene(title, "fade");

  scene(title);
}
`;

const title = String.raw`
// scenes/title.js: the title screen.
//
// Behind the words the camera glides along the whole level and back,
// which also shows the sunset from start to finish.

import { sunset, drawBackdrop } from '../backdrop.js';
import { clock } from '../hud.js';

export const title = {
  onStart: null,            // main.js fills this in: what to do when the player presses A
  best: 0,
  glide: 0,

  init() {
    this.best = load("best", 0);      // saved by the level; 0 means "never finished"
    this.glide = 0;
    fade(0);
    music("skyline");                 // asking for the song that is already playing changes nothing
  },

  update() {
    this.glide += 1;
    if (btnp("a") || btnp("start")) {
      sfx("select");
      this.onStart();
    }
  },

  draw() {
    // sin() swings between -1 and 1; turn that into "how far along the level", 0 to 1
    const along = (1 - cos(this.glide * 0.004)) / 2;
    const x = along * (mapw() * 8 - W);

    sunset(along);
    drawBackdrop(x, along);
    camera(x, 0);
    layer(2);
    layer(3);
    camera();               // back to the screen's own corner for the words

    print("SKYLINE", 20, 22, 2, { font: "big", scale: 3, shadow: 1 });
    print("COURIER", 20, 48, 6, { font: "big", scale: 3, shadow: 1 });
    print("EVERY PARCEL COUNTS. BEAT THE SUNSET!", 22, 76, 2, { font: "small", shadow: 1 });

    panel(52, 112, 136, this.best ? 34 : 22, 8, 2);
    if (flr(t() * 2) % 2 === 0 || this.glide < 30) {
      const msg = "Press {A} to start";
      print(msg, (W - textw(msg)) / 2, 119, 2);
    }
    if (this.best) {
      const msg = "BEST TIME " + clock(this.best);
      print(msg, (W - textw(msg, { font: "small" })) / 2, 134, 6, { font: "small" });
    }
  },
};
`;

const level = String.raw`
// scenes/level.js: the level itself.
//
// update() applies the rules in order; draw() paints back to front:
// backdrop, level, things, the courier, the foreground layer, the HUD.

import { hero, resetHero, updateHero, hurtHero, drawHero } from '../hero.js';
import { things, resetThings, updateThings, drawThings } from '../things.js';
import { cam, resetCam, follow } from '../camera.js';
import { sunset, drawBackdrop, WATER_Y } from '../backdrop.js';
import { drawHud, drawResults, drawPaused } from '../hud.js';

const START_X = 20, START_Y = 92;     // standing on the first roof
const MISS_COST = 60;                 // each parcel left behind adds 1 second (60 frames)

export const level = {
  onDone: null,             // main.js fills this in: where to go after the result box
  time: 0,                  // frames played so far
  done: 0,                  // 0 while playing; counts up once the mailbox is reached
  paused: false,
  final: 0, best: 0, newBest: false,

  init() {
    resetThings();
    resetHero(START_X, START_Y);
    resetCam(hero);
    this.time = 0;
    this.done = 0;
    this.paused = false;
    this.best = load("best", 0);
    this.newBest = false;
    music("skyline");
  },

  update() {
    if (this.done) return this.afterGoal();

    if (btnp("start")) { this.paused = !this.paused; sfx("select"); }
    if (this.paused) return;

    this.time++;
    updateHero(true);
    updateThings();
    follow(hero);

    // Fell into the sea: lose a heart and go back to the last safe roof.
    if (hero.y > WATER_Y + 4) {
      burst(hero.x + 5, WATER_Y + 2, [30, 29, 28], 24, { angle: -PI / 2, spread: 1.6, speed: 3, gravity: 0.15 });
      sfx("splash");
      hero.hurt = 0;                  // the sea always counts, even while blinking
      hurtHero(0);
      hero.x = hero.safeX; hero.y = hero.safeY; hero.vx = 0; hero.vy = 0;
    }
    // Out of hearts: start the level again (the scene fades to itself).
    if (hero.hearts <= 0) scene(this, "fade");

    if (things.goal && overlap(hero, things.goal)) this.finish();
  },

  finish() {
    this.done = 1;
    this.final = this.time + (things.total - things.got) * MISS_COST;
    this.newBest = !this.best || this.final < this.best;
    if (this.newBest) { this.best = this.final; save("best", this.final); }   // kept for next time
    sfx("goal");
    burst(things.goal.x + 8, things.goal.y + 6, [6, 5, 4, 10], 40, { speed: 2.5, life: 50, gravity: 0.05, size: 2 });
    shake(2, 12);
  },

  // After the mailbox: the courier comes to rest, then A goes back to the title.
  afterGoal() {
    this.done++;
    updateHero(false);                // false: ignore the buttons
    follow(hero);
    if (this.done > 45 && (btnp("a") || btnp("start"))) this.onDone();
  },

  draw() {
    // How late in the day is it? 0 at the start, 1 at the mailbox.
    const day = things.goal ? clamp(hero.x / things.goal.x, 0, 1) : 0;
    sunset(day);

    drawBackdrop(cam.x, day);         // layers 0 and 1, far away
    camera(cam.x, 0);
    layer(2);                         // the roofs you stand on
    drawThings();
    drawHero();
    layer(3);                         // railings, plants and lamps: in FRONT of the courier
    particles();

    // fade() blends the whole screen toward a colour: a red flash when hurt,
    // otherwise a warm tint that grows with the sunset.
    if (hero.flash > 0) fade(hero.flash * 0.45, 31, 6, 6);
    else fade(day * 0.14, 31, 14, 6);

    camera();                         // the HUD stays put, so reset the camera first
    drawHud(this.time, hero.hearts, things.got, things.total);
    if (this.paused) drawPaused();
    if (this.done > 45) drawResults(this, things.total - things.got, MISS_COST);
  },
};
`;

export const FILES_A = { 'main.js': main, 'scenes/title.js': title, 'scenes/level.js': level };
