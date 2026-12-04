// =====================================================================
//  orbit-scenes.js: the game code of "Orbit Garden", part 2: the scenes
// ---------------------------------------------------------------------
//  A scene is an object with its own init / update / draw. The game has
//  three: the title, the game itself, and the end screen. As in
//  orbit-code.js, each constant is one file of the project, as text.
// =====================================================================

export const TITLE = `
// scenes/title.js: the title screen. Shows the controls and the best score.

import { T, WORLD, scenes } from '../state.js';
import { drawSky } from '../stars.js';
import { resetPlanet, updatePlanet, drawPlanet } from '../planet.js';

// {A} {B} {L} {R} {START} are swapped for the real key or gamepad button
// names when printed, whichever the player touched last.
const HOW = [
  ['LEFT RIGHT', 'TURN'],
  ['{A} OR UP', 'FLY'],
  ['HOLD {B}', 'FILL THE CAN'],
  ['LET GO', 'SPLASH!'],
  ['{L} {R}', 'DASH SIDEWAYS'],
  ['{START}', 'PAUSE'],
];

const titleScene = {
  y: -40, a: 0, best: 0,

  init() {
    resetpal();       // undo any colour changes a finished game left behind
    fade(0);
    resetPlanet();
    this.best = load('best', 0);
    // the title drops in from above the screen and bounces to a stop
    this.y = -40;
    tween(this, { y: 8 }, 70, 'bounce');
    music('drift');
    musicvol(1);
  },

  update() {
    updatePlanet();
    this.a += 0.02;
    if (btnp('a') || btnp('start')) {
      sfx('blip', 6);
      scene(scenes.play, 'fade');   // fade to black, switch, fade back in
    }
  },

  draw() {
    // put the planet (the middle of the world) on the left of the screen
    camera(WORLD.cx - 60 + sin(t() * 0.3) * 6, WORLD.cy - 84);
    drawSky();
    drawPlanet(false);
    // A ship loops round the planet to show off rotation, scaling and depth:
    // on the far half of the loop it is smaller and drawn BEHIND the planet (z below 0).
    const a = this.a, depth = sin(a);
    spr(T.SHIP, WORLD.cx + cos(a) * 52 - 8, WORLD.cy + depth * 22 - 8, {
      w: 2, h: 2, rot: atan2(cos(a) * 22, -sin(a) * 52), scale: 1 + depth * 0.25, z: depth > 0 ? 6 : -6,
    });
    sprites();        // draw the waiting z sprites now, so the words go on top
    camera();

    const name = 'ORBIT GARDEN';
    print(name, (W - textw(name, { font: 'big', scale: 2 })) / 2, this.y, 6, { font: 'big', scale: 2, shadow: 11 });
    panel(121, 34, 115, 84, 1, 15);   // a dark card, so stars do not show between the letters
    for (let i = 0; i < HOW.length; i++) {
      print(HOW[i][0], 128, 40 + i * 10, 9, { shadow: 1 });
      print(HOW[i][1], 180, 40 + i * 10, 2, { shadow: 1 });
    }
    print('BEST  ' + this.best, 128, 106, 6, { shadow: 1 });
    print('DUST BUNNIES WANT TO NAP ON YOUR PETALS.', 40, 128, 3, { shadow: 1 });
    print('SPLASH THEM, AND CATCH SEEDS TO REGROW.', 42, 136, 3, { shadow: 1 });
    if (frame() % 60 < 40) {
      const go = 'Press {A} to start';
      print(go, (W - textw(go, { font: 'big' })) / 2, 148, 2, { font: 'big', shadow: 1 });
    }
  },
};

scenes.title = titleScene;
`;

export const PLAY = `
// scenes/play.js: the game itself. It mostly calls the other files in the
// right order, then draws the score display on top.

import { T, WORLD, game, cam, hud, scenes, resetGame, mult, updateFloaters, drawFloaters } from '../state.js';
import { drawSky } from '../stars.js';
import { ship, resetShip, updateShip, updateShots, drawShip } from '../ship.js';
import { resetPlanet, updatePlanet, drawPlanet } from '../planet.js';
import { resetThings, updateThings, drawThings, drawArrows } from '../things.js';

const DAY = 1200;   // frames in a "day": 20 seconds

// "DAY 2" slides down from the top, waits, then slides away again.
// The second tween is started by the first one's "then", so they never overlap.
function banner() {
  hud.bannerY = -16;
  tween(hud, { bannerY: 24 }, 30, {
    ease: 'back',
    then: () => tween(hud, { bannerY: -16 }, 30, { ease: 'in', delay: 70 }),
  });
}

// The camera looks a little ahead of the ship and glides instead of snapping.
function follow() {
  const tx = clamp(ship.x + ship.vx * 12 - W / 2, 0, WORLD.w - W);
  const ty = clamp(ship.y + ship.vy * 12 - H / 2, 0, WORLD.h - H);
  cam.x = lerp(cam.x, tx, 0.08);
  cam.y = lerp(cam.y, ty, 0.08);
}

function endGame() {
  game.over = true;
  if (game.score > game.best) {
    game.best = game.score;
    game.newBest = true;
    save('best', game.best);     // kept in the browser, so it is still there tomorrow
  }
  music();
  sfx('lose', 7);
  scene(scenes.over, 'fade');
}

function drawHud() {
  for (let i = 0; i < 5; i++) spr(i < game.petals ? T.PETAL_ON : T.PETAL_OFF, 3 + i * 9, 3);
  // five pips: seeds caught toward the next petal
  for (let i = 0; i < 5; i++) rectfill(5 + i * 9, 13, 5, 2, i < game.seeds % 5 ? 7 : 15);

  const score = '' + game.score;
  print(score, W - 4 - textw(score, { font: 'big' }), 4 + hud.pop, 2, { font: 'big', shadow: 1 });
  if (mult() > 1) print('X' + mult(), W - 14, 15, 6, { shadow: 1 });

  const day = 'Day ' + game.day;
  print(day, (W - textw(day, { font: 'big' })) / 2, hud.bannerY, 6, { font: 'big', shadow: 1 });

  if (game.paused) {
    panel(72, 58, 96, 40, 1, 13);
    print('Paused', 102, 66, 2, { font: 'big' });
    print('{START} TO CARRY ON', (W - textw('{START} TO CARRY ON')) / 2, 82, 3);
  }
}

const playScene = {
  init() {
    resetpal();
    fade(0);
    resetGame();
    resetShip();
    resetPlanet();
    resetThings();
    cam.x = (WORLD.w - W) / 2;
    cam.y = (WORLD.h - H) / 2;
    music('garden');
    musicvol(1);
    banner();
  },

  update() {
    if (btnp('start') && !game.over) {
      game.paused = !game.paused;
      musicvol(game.paused ? 0.25 : 1);    // the tune steps back while paused
      sfx('blip', 6);
    }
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
  },

  draw() {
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
    // the white flash: game.flash is 0 nearly always, so this usually does nothing
    fade(game.flash, 31, 31, 31);
  },
};

scenes.play = playScene;
`;

export const OVER = `
// scenes/over.js: the garden has dozed off. Shows the score and the best one.

import { T, WORLD, game, scenes } from '../state.js';
import { drawSky } from '../stars.js';
import { planet, updatePlanet, drawPlanet } from '../planet.js';

const overScene = {
  shown: 0, wait: 0,

  init() {
    resetpal();
    fade(0);
    // count the score up from zero instead of just showing it
    this.shown = 0;
    tween(this, { shown: game.score }, 70);
    this.wait = 40;         // ignore buttons for a moment, in case B was still being mashed
    music('drift');
    musicvol(1);
  },

  update() {
    updatePlanet();
    // confetti for a new best score
    if (game.newBest && frame() % 14 === 0) {
      burst(WORLD.cx + rnd(200) - 100, WORLD.cy - 70, [6, 12, 9, 7], 10, { speed: 1.5, life: 60, gravity: 0.04, size: 2 });
    }
    if (this.wait > 0) { this.wait--; return; }
    if (btnp('a')) { sfx('blip', 6); scene(scenes.play, 'fade'); }
    else if (btnp('start')) { sfx('blip', 6); scene(scenes.title, 'fade'); }
  },

  draw() {
    camera(WORLD.cx - W / 2, WORLD.cy - 90);
    drawSky();
    drawPlanet(true);      // true = eyes shut
    // three dust bunnies snoozing on the planet, riding round with it
    for (let i = 0; i < 3; i++) {
      const a = planet.rot + i * 2.1 - 1.2, snore = sin(t() * 2 + i) * 0.08;
      spr(T.BUNNY, WORLD.cx + cos(a) * 30 - 8, WORLD.cy + sin(a) * 30 - 8, { w: 2, h: 2, rot: a + PI / 2, scaleX: 1 + snore, scaleY: 1 - snore, z: 3 });
    }
    sprites();
    particles();
    camera();

    const head = 'The garden dozed off';
    print(head, (W - textw(head, { font: 'big' })) / 2, 8, 12, { font: 'big', shadow: 1 });
    const line = 'SCORE ' + round(this.shown) + '     BEST ' + game.best;
    print(line, (W - textw(line)) / 2, 24, 2, { shadow: 1 });
    if (game.newBest && frame() % 30 < 20) print('A NEW BEST!', (W - textw('A NEW BEST!')) / 2, 34, 6, { shadow: 1 });
    if (this.wait === 0) {
      const again = '{A} PLANT AGAIN     {START} TITLE';
      print(again, (W - textw(again)) / 2, 148, 9, { shadow: 1 });
    }
  },
};

scenes.over = overScene;
`;
