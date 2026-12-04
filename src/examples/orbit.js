// =====================================================================
//  orbit.js: "Orbit Garden", an arcade example game
// ---------------------------------------------------------------------
//  You fly a little watering ship around a planet in bloom and splash
//  the dust bunnies that drift in for a nap. It is here to show off:
//
//    sprites that turn and scale   the ship, the 64x64 planet, petals
//                                  swung round an off-centre pivot
//    depth sorting with z          a moon passing behind and in front
//    palette tricks                twinkling stars, a flowing aurora,
//                                  a blush and a white flash when hit
//    scrolling map layers          three star layers with parallax,
//                                  one rippled with lineScroll
//    samples and wavetables        a kick, a plucked string and a chirp
//                                  made from formulas, plus a 6-channel tune
//
//  The project is put together from four helper files:
//    orbit-art.js     colours, pixel art, the star map (and the table of
//                     which tile number holds what)
//    orbit-sound.js   instruments, songs, sound effects
//    orbit-code.js    the game's code files: main, state, stars, ship, planet, things
//    orbit-scenes.js  the game's three scenes: title, play, over
// =====================================================================

import { makeCart } from './util.js';
import { addArt } from './orbit-art.js';
import { addSound } from './orbit-sound.js';
import { MAIN, STATE, STARS, SHIP, PLANET, THINGS } from './orbit-code.js';
import { TITLE, PLAY, OVER } from './orbit-scenes.js';

function build() {
  const cart = makeCart('Orbit Garden', {
    'main.js': MAIN,
    'state.js': STATE,
    'stars.js': STARS,
    'ship.js': SHIP,
    'planet.js': PLANET,
    'things.js': THINGS,
    'scenes/title.js': TITLE,
    'scenes/play.js': PLAY,
    'scenes/over.js': OVER,
  });
  addArt(cart);
  addSound(cart);
  return cart;
}

export const example = {
  id: 'orbit',
  title: 'Orbit Garden',
  blurb: 'Fly a watering ship around a planet in bloom and splash the dust bunnies before they nap on its petals. Spinning, scaling sprites, colour cycling and sampled sound.',
  tags: ['arcade', 'rotating sprites', 'palette tricks', 'samples'],
  build,
};
