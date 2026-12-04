// =====================================================================
//  hollowlight.js: "Hollowlight", the example action roguelike
// ---------------------------------------------------------------------
//  A small lamplighter goes down a sunken clocktower one room at a time,
//  firing sparks. Floors are made fresh for every run from a seed, items
//  stack and combine, and there are four bosses. It is the biggest of
//  the examples, and it is here to show:
//
//    game feel            hit flash, knock-back, hit-stop, shake, pops
//    a rules engine       items are data; their effects meet as numbers
//    made-up floors       a connected set of rooms grown from a seed
//    state machines       eleven creatures and four bosses, each a few
//                         states with a warning before every attack
//    one map, many rooms  repainted with mset(); palettes repainted too
//    all three inputs     keyboard, gamepad, and mouse aiming
//
//  The project is put together from these helper files:
//    hollowlight-art.js            colours and pictures (and the tile table)
//    hollowlight-sound.js          instruments, six tunes, sound effects
//    hollowlight-data.js           items, synergies, creatures, floors, rooms
//    hollowlight-code-core.js      main, state, rng, input, walls, fx
//    hollowlight-code-items.js     items, effects, synergies
//    hollowlight-code-combat.js    shots, trails, bombs, eshots
//    hollowlight-code-hero.js      player, pickups
//    hollowlight-code-enemies.js   enemies/base, damage, draw, kinds, and the eleven kinds
//    hollowlight-code-bosses.js    bosses/common and the four bosses
//    hollowlight-code-world.js     floor, rooms, mood
//    hollowlight-code-ui.js        hud, pause, summary, the five scenes
//
//  docs/tutorial-hollowlight.md walks through how it works;
//  docs/hollowlight.md is the manual.
// =====================================================================

import { makeCart, firstMap } from './util.js';
import { addArt } from './hollowlight-art.js';
import { addSound } from './hollowlight-sound.js';
import { ITEMS, SYNERGIES, ENEMIES, BOSSES, FLOORS, ROOMS } from './hollowlight-data.js';
import { MAIN, STATE, RNG, INPUT, WALLS, FX } from './hollowlight-code-core.js';
import { ITEMS_FILE, EFFECTS, SYNERGIES_FILE } from './hollowlight-code-items.js';
import { SHOTS, TRAILS, BOMBS, ESHOTS } from './hollowlight-code-combat.js';
import { PLAYER, PICKUPS } from './hollowlight-code-hero.js';
import { BASE, DAMAGE, DRAW, KINDS_FILE, DUST, RATCHET, SENTRY, GLOOP, WARDEN, NEST, WISP, SOOTPOT, BOB, MOTH, JACK } from './hollowlight-code-enemies.js';
import { COMMON, CUCKOO, REGENT, ESCAPEMENT, HOUR } from './hollowlight-code-bosses.js';
import { FLOOR, ROOMS_FILE, MOOD } from './hollowlight-code-world.js';
import { HUD, PAUSE, SUMMARY, TITLE, HOWTO, PLAY, DEAD, WIN } from './hollowlight-code-ui.js';

// one entry per line, so the .json files are pleasant to read and edit in the CODE tab
const json = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n';

function build() {
  const cart = makeCart('Hollowlight', {
    'main.js': MAIN,
    'state.js': STATE,
    'rng.js': RNG,
    'input.js': INPUT,
    'walls.js': WALLS,
    'fx.js': FX,
    'items.js': ITEMS_FILE,
    'effects.js': EFFECTS,
    'synergies.js': SYNERGIES_FILE,
    'shots.js': SHOTS,
    'trails.js': TRAILS,
    'bombs.js': BOMBS,
    'eshots.js': ESHOTS,
    'player.js': PLAYER,
    'pickups.js': PICKUPS,
    'floor.js': FLOOR,
    'rooms.js': ROOMS_FILE,
    'mood.js': MOOD,
    'hud.js': HUD,
    'enemies/base.js': BASE,
    'enemies/damage.js': DAMAGE,
    'enemies/draw.js': DRAW,
    'enemies/kinds.js': KINDS_FILE,
    'enemies/dust.js': DUST,
    'enemies/ratchet.js': RATCHET,
    'enemies/sentry.js': SENTRY,
    'enemies/gloop.js': GLOOP,
    'enemies/warden.js': WARDEN,
    'enemies/nest.js': NEST,
    'enemies/wisp.js': WISP,
    'enemies/sootpot.js': SOOTPOT,
    'enemies/bob.js': BOB,
    'enemies/moth.js': MOTH,
    'enemies/jack.js': JACK,
    'bosses/common.js': COMMON,
    'bosses/cuckoo.js': CUCKOO,
    'bosses/regent.js': REGENT,
    'bosses/escapement.js': ESCAPEMENT,
    'bosses/hour.js': HOUR,
    'ui/pause.js': PAUSE,
    'ui/summary.js': SUMMARY,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/play.js': PLAY,
    'scenes/dead.js': DEAD,
    'scenes/win.js': WIN,
    'data/items.json': json(ITEMS),
    'data/synergies.json': json(SYNERGIES),
    'data/enemies.json': json(ENEMIES),
    'data/bosses.json': json(BOSSES),
    'data/floors.json': json(FLOORS),
    'data/rooms.json': json(ROOMS),
  });
  addArt(cart);
  addSound(cart);
  firstMap(cart, 'room', 30, 20);     // one screen; the game repaints it for every room
  return cart;
}

export const example = {
  id: 'hollowlight',
  title: 'Hollowlight',
  blurb: 'A cosy-spooky action roguelike: a lamplighter goes down a sunken clocktower room by room, firing sparks. Floors made from a seed, 34 items that stack and combine, eleven creatures, four bosses. Keyboard, gamepad or mouse.',
  tags: ['roguelike', 'game feel', 'items as data', 'made-up floors', 'bosses', 'mouse', 'many files'],
  build,
};
