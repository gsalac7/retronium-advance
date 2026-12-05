// =====================================================================
//  ricochet.js: "Winterspark", the example brick-breaker
// ---------------------------------------------------------------------
//  Keep an ember alive on a copper warming pan and thaw a frozen garden:
//  24 beds in four zones, ten kinds of brick, seven capsules, two bosses.
//  It is here to teach the physics of a bouncing ball properly:
//
//    position + velocity   and a fixed time step (clock.js)
//    reflection            v' = v - 2(v.n)n (physics.js)
//    circle against box    the closest point, sides and corners
//    tunnelling            and the swept test that stops it
//    a spatial grid        so twelve embers do not ask 150 bricks each
//    a pan that steers     angle by where it lands, spin by how it moves
//    data-driven design    bricks, capsules, bosses and beds are tables
//    flood fill            firepot chain reactions
//    game feel             combo pitch, hit-stop, trails, squash, shake
//    a physics lab         four pages where all of the above is drawn live
//
//  The project is put together from these helper files:
//    ricochet-art.js         colours and pictures (and the tile table)
//    ricochet-sound.js       instruments, five tunes, sound effects
//    ricochet-data.js        bricks, capsules, bosses, the 24 beds
//    ricochet-code-core.js   main, state, rng, input, clock, physics, grid, levels
//    ricochet-code-play.js   bricks, explode, collide, steer, balls, paddle, powerups, boss, world
//    ricochet-code-ui.js     fx, debug, hud, and the scenes
//    ricochet-code-lab.js    the physics lab's four pages
//
//  docs/tutorial-ricochet.md walks through how and why it is built;
//  docs/ricochet.md is the manual.
// =====================================================================

import { makeCart } from './util.js';
import { addArt } from './ricochet-art.js';
import { addSound } from './ricochet-sound.js';
import { BRICKS, POWERUPS, BOSSES, ZONES, LAB as LAB_LEVEL, json, levelsJson, checkLevels } from './ricochet-data.js';
import { MAIN, STATE, RNG, INPUT, CLOCK, PHYSICS, GRID_FILE, LEVELS } from './ricochet-code-core.js';
import { BRICKS_FILE, EXPLODE, COLLIDE, STEER, BALLS, PADDLE, POWERUPS_FILE, BOSS_FILE, WORLD } from './ricochet-code-play.js';
import { FX, DEBUG, HUD, TITLE, HOWTO, PLAY, OVER } from './ricochet-code-ui.js';
import { LAB, LAB_LIVE, LAB_REFLECT, LAB_CLOSEST, LAB_TUNNEL } from './ricochet-code-lab.js';

function build() {
  checkLevels();        // a bed with a row of the wrong width should fail here, not in the player's hands
  const files = {
    'main.js': MAIN,
    'state.js': STATE,
    'rng.js': RNG,
    'input.js': INPUT,
    'clock.js': CLOCK,
    'physics.js': PHYSICS,
    'grid.js': GRID_FILE,
    'levels.js': LEVELS,
    'bricks.js': BRICKS_FILE,
    'explode.js': EXPLODE,
    'collide.js': COLLIDE,
    'steer.js': STEER,
    'balls.js': BALLS,
    'paddle.js': PADDLE,
    'powerups.js': POWERUPS_FILE,
    'boss.js': BOSS_FILE,
    'world.js': WORLD,
    'fx.js': FX,
    'debug.js': DEBUG,
    'hud.js': HUD,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/play.js': PLAY,
    'scenes/over.js': OVER,
    'lab/lab.js': LAB,
    'lab/live.js': LAB_LIVE,
    'lab/reflect.js': LAB_REFLECT,
    'lab/closest.js': LAB_CLOSEST,
    'lab/tunnel.js': LAB_TUNNEL,
    'data/bricks.json': json(BRICKS),
    'data/powerups.json': json(POWERUPS),
    'data/bosses.json': json(BOSSES),
    'data/lab.json': JSON.stringify(LAB_LEVEL, null, 2) + '\n',
  };
  for (const z of ZONES) files[z.file] = levelsJson(z);
  const cart = makeCart('Winterspark', files);
  addArt(cart);
  addSound(cart);
  return cart;
}

export const example = {
  id: 'ricochet',
  title: 'Winterspark',
  blurb: 'A brick-breaker that teaches its own physics: keep an ember alive on a warming pan and thaw a frozen garden. 24 beds, ten kinds of brick, seven capsules, two bosses, and a physics lab where the normals, the swept path and the velocity are drawn live. Mouse, keyboard or gamepad.',
  tags: ['brick-breaker', 'physics', 'swept collision', 'spatial grid', 'levels as text', 'game feel', 'mouse', 'many files'],
  build,
};
