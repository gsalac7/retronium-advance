// =====================================================================
//  skyline.js: the "Skyline Courier" example, a side-scrolling platformer
// ---------------------------------------------------------------------
//  Run across the rooftops, pick up the parcels and reach the mailbox
//  before the sun sets. It shows off what the Advance adds over an
//  8-bit console: four scrolling layers at different speeds, a wobbling
//  sea drawn line by line, big animated sprites, colours that change
//  while you play, and an eight-channel song.
//
//  The project is put together from a few data files:
//
//    skyline-art.js     colours and tiles (with the table of tile numbers)
//    skyline-hero.js    the courier's pictures and animations
//    skyline-level.js   the 200 x 20 map and its four layers
//    skyline-sound.js   instruments, the song, the sound effects
//    skyline-code-a.js  the game's code: main, title, level
//    skyline-code-b.js  the game's code: hero, things
//    skyline-code-c.js  the game's code: camera, backdrop, hud
// =====================================================================

import { makeCart } from './util.js';
import { colours, tiles } from './skyline-art.js';
import { hero } from './skyline-hero.js';
import { buildLevel } from './skyline-level.js';
import { sounds } from './skyline-sound.js';
import { FILES_A } from './skyline-code-a.js';
import { FILES_B } from './skyline-code-b.js';
import { FILES_C } from './skyline-code-c.js';

export const example = {
  id: 'skyline',
  title: 'Skyline Courier',
  blurb: 'A rooftop platformer with four scrolling layers, a shimmering sea, a sunset that deepens as you run, and a best time to beat.',
  tags: ['platformer', 'parallax', 'scenes', 'animation', 'save data', 'music'],
  build() {
    const cart = makeCart('Skyline Courier', { ...FILES_A, ...FILES_B, ...FILES_C });
    colours(cart);
    tiles(cart);
    hero(cart);
    buildLevel(cart);
    sounds(cart);
    return cart;
  },
};
