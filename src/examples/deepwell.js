// =====================================================================
//  deepwell.js: "Deepwell", the example explore-and-unlock platformer
// ---------------------------------------------------------------------
//  The village well has run dry. Wren, the well-keeper's apprentice,
//  climbs down with a copper ladle to find out why. One connected world
//  of 34 rooms in four areas, five charms that each open paths you have
//  already walked past, nine creatures and three bosses. It is here to
//  show:
//
//    a state machine      the hero is ONE state and a table of which
//                         state may follow which (hero/core.js)
//    locks and keys       abilities are flags in a small save record;
//                         the same flags open doors in the world
//    a proof              logic.js searches every (room, flags) state
//                         and proves the game can be finished, in order,
//                         with no soft locks, before anyone plays it
//    a world of rooms     rooms typed as text on one grid of screens;
//                         the map screen is that grid drawn small
//    a camera             look-ahead, lazy vertical follow, room bounds
//    game feel            hit-stop, knock-back, shake, squash, coyote
//                         time and jump buffering
//
//  The project is put together from these helper files:
//    deepwell-art.js           colours, terrain, things, backdrops
//    deepwell-art-beasts.js    Wren, nine creatures, three bosses
//    deepwell-sound.js         instruments, seven tunes, sound effects
//    deepwell-rooms.js         the rooms, areas, charms and creatures (data)
//    deepwell-code-core.js     main, state, record, input, fx
//    deepwell-code-world.js    tiles, mover, world, logic, rooms, camera, backdrop
//    deepwell-code-hero.js     hero/core (the state machine) and its states
//    deepwell-code-things.js   blocks, things
//    deepwell-code-foes.js     foes/base and the nine kinds
//    deepwell-code-bosses.js   bosses/common and the three bosses
//    deepwell-code-ui.js       hud, map, menu, pause and the four scenes
//
//  docs/tutorial-deepwell.md walks through how it is built.
// =====================================================================

import { makeCart, firstMap, addMap, setCell } from './util.js';
import { addArt, T } from './deepwell-art.js';
import { addBeasts } from './deepwell-art-beasts.js';
import { addSound } from './deepwell-sound.js';
import { ROOMS, AREAS, CHARMS, FOES } from './deepwell-rooms.js';
import { MAIN, STATE, RECORD, INPUT, FX } from './deepwell-code-core.js';
import { TILES, MOVER, WORLD, LOGIC, ROOMS as ROOMS_FILE, CAMERA, BACKDROP } from './deepwell-code-world.js';
import { CORE, GROUND, AIR, OTHER, LADLE, HDRAW } from './deepwell-code-hero.js';
import { BLOCKS, THINGS } from './deepwell-code-things.js';
import { BASE, MOSSLING, SNAPPER, DRIP, LAMPFLY, SPITTER, PIKE, EMBERHOG, CINDER, WISP } from './deepwell-code-foes.js';
import { COMMON, MOSSBACK, PINCER, STOPPER } from './deepwell-code-bosses.js';
import { HUD, MAP, MENU, PAUSE, TITLE, HOWTO, PLAY, ENDING } from './deepwell-code-ui.js';

// One room per entry, and each room's rows one per line, so the room
// files read like a picture of the room in the CODE tab.
const roomsJson = (list) => '[\n' + list.map((r) => {
  const { rows, ...rest } = r;
  const head = JSON.stringify(rest).slice(0, -1);
  return '  ' + head + ',\n   "rows": [\n' + rows.map((row) => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]}';
}).join(',\n') + '\n]\n';
const json = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n';
const jsonObj = (obj) => '{\n' + Object.entries(obj).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n';

// The two backdrop maps. Layer 0 is the far picture (128 x 64 pixels,
// repeated), layer 1 the near teeth of rock: hanging at the top of the
// screen and standing at the bottom, with nothing in between. The near
// layer never moves up or down (parallaxY 0), so it is one screen tall.
// The maps are made big enough for the widest and tallest room at the
// layers' parallax, so the game can draw them WITHOUT wrap (wrapping
// costs a division for every pixel: about half a millisecond a layer).
const BACK_W = 48, BACK_H = 32;
function backdrop(cart, name, far) {
  const m = addMap(cart, name, BACK_W, BACK_H);
  for (let y = 0; y < BACK_H; y++) for (let x = 0; x < BACK_W; x++) setCell(cart, m, 0, x, y, far + (x % 16) + (y % 8) * 32);
  for (let y = 0; y < 4; y++) for (let x = 0; x < BACK_W; x++) {
    setCell(cart, m, 1, x, y, T.NEAR + (x % 16) + y * 32);
    setCell(cart, m, 1, x, 16 + y, T.NEAR + 16 + (x % 16) + y * 32);
  }
}

function build() {
  const cart = makeCart('Deepwell', {
    'main.js': MAIN,
    'state.js': STATE,
    'record.js': RECORD,
    'input.js': INPUT,
    'fx.js': FX,
    'tiles.js': TILES,
    'mover.js': MOVER,
    'world.js': WORLD,
    'logic.js': LOGIC,
    'rooms.js': ROOMS_FILE,
    'camera.js': CAMERA,
    'backdrop.js': BACKDROP,
    'blocks.js': BLOCKS,
    'things.js': THINGS,
    'hero/core.js': CORE,
    'hero/ground.js': GROUND,
    'hero/air.js': AIR,
    'hero/other.js': OTHER,
    'hero/ladle.js': LADLE,
    'hero/draw.js': HDRAW,
    'foes/base.js': BASE,
    'foes/mossling.js': MOSSLING,
    'foes/snapper.js': SNAPPER,
    'foes/drip.js': DRIP,
    'foes/lampfly.js': LAMPFLY,
    'foes/spitter.js': SPITTER,
    'foes/pike.js': PIKE,
    'foes/emberhog.js': EMBERHOG,
    'foes/cinder.js': CINDER,
    'foes/wisp.js': WISP,
    'bosses/common.js': COMMON,
    'bosses/mossback.js': MOSSBACK,
    'bosses/pincer.js': PINCER,
    'bosses/stopper.js': STOPPER,
    'ui/hud.js': HUD,
    'ui/map.js': MAP,
    'ui/menu.js': MENU,
    'ui/pause.js': PAUSE,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/play.js': PLAY,
    'scenes/ending.js': ENDING,
    'data/rooms-a.json': roomsJson(ROOMS.a),
    'data/rooms-b.json': roomsJson(ROOMS.b),
    'data/rooms-c.json': roomsJson(ROOMS.c),
    'data/rooms-d.json': roomsJson(ROOMS.d),
    'data/areas.json': json(AREAS),
    'data/charms.json': jsonObj(CHARMS),
    'data/foes.json': json(FOES),
  });
  addArt(cart);
  addBeasts(cart);
  addSound(cart);
  // The one map the game plays on. The biggest room is 30 blocks of 16
  // pixels in each direction: 60 tiles. Every room is repainted onto it.
  firstMap(cart, 'room', 60, 60);
  backdrop(cart, 'backA', T.FAR_A);
  backdrop(cart, 'backB', T.FAR_B);
  return cart;
}

export const example = {
  id: 'deepwell',
  title: 'Deepwell',
  blurb: 'An explore-and-unlock platformer: Wren climbs down a dry well into one connected world of 34 rooms. Five charms each open paths you already walked past, and the game proves before you play that it can be finished. Keyboard or gamepad.',
  tags: ['platformer', 'metroidvania', 'state machine', 'locks and keys', 'world proof', 'camera', 'bosses', 'many files'],
  build,
};
