// =====================================================================
//  terrarium.js: "Moffhollow", the example simulation god game
// ---------------------------------------------------------------------
//  A small world in a mossy hollow, bigger than the screen, where little
//  creatures called moffs live their own lives. They get hungry, sleepy,
//  cold, lonely, bored and curious, and choose for themselves what to do
//  about it. Beetles eat the clover; night gliders eat the beetles. You
//  are an unseen hand: watch, nudge one moff, or change the world. It is
//  here to show:
//
//    utility AI          needs, urgency curves, scored options
//    smart objects       things in the world advertise what they offer
//    three kinds of mind a state machine, a behaviour tree, utility AI
//    emergent stories    friendships, families, a chronicle nobody wrote
//    an ecosystem        logistic growth, a food chain, boom and bust
//    a fixed time step   pause, 1x, 3x, 10x: always the same world
//    time-slicing        flow fields, a spatial grid, rationed thinking
//    seeds and saves     one number grows a world; the world saves whole
//
//  The project is put together from these helper files:
//    terrarium-art.js           colours and pictures (the tile table is there)
//    terrarium-sound.js         instruments, four tunes, sound effects
//    terrarium-data.js          needs, traits, things, actions, seasons, tools, book
//    terrarium-code-core.js     main, state, rng, music
//    terrarium-code-world.js    clock, terrain, worldgen, objects, plants, weather
//    terrarium-code-mind.js     needs, grid, paths, move, options, brain, actions, effects
//    terrarium-code-life.js     social, names, family, moffs, snibs, hooms, chronicle, stats, book
//    terrarium-code-step.js     powers, step, saveload
//    terrarium-code-view.js     tiles, ambient, camera, drawworld, emotes, fx
//    terrarium-code-hand.js     input, hand
//    terrarium-code-ui.js       hud, inspector, brainview, menu, pages, graph, namer
//    terrarium-code-scenes.js   title, howto, play, lab
//
//  docs/tutorial-terrarium.md walks through how it works and why.
// =====================================================================

import { makeCart, firstMap } from './util.js';
import { addArt } from './terrarium-art.js';
import { addSound } from './terrarium-sound.js';
import { NEEDS, TRAITS, OBJECTS, ACTIONS, SEASONS, TOOLS, SYLLABLES, DISCOVERIES, WISHES } from './terrarium-data.js';
import { MAIN, STATE, RNG, MUSIC } from './terrarium-code-core.js';
import { CLOCK, TERRAIN, WORLDGEN, OBJECTS as OBJECTS_FILE, PLANTS, WEATHER } from './terrarium-code-world.js';
import { NEEDS as NEEDS_FILE, GRID, PATHS, MOVE, OPTIONS, BRAIN, ACTIONS as ACTIONS_FILE, EFFECTS } from './terrarium-code-mind.js';
import { SOCIAL, NAMES, FAMILY, MOFFS, SNIBS, HOOMS, CHRONICLE, STATS, BOOK } from './terrarium-code-life.js';
import { POWERS, STEP, SAVELOAD } from './terrarium-code-step.js';
import { TILES, AMBIENT, CAMERA, DRAWWORLD, EMOTES, FX } from './terrarium-code-view.js';
import { INPUT, HAND } from './terrarium-code-hand.js';
import { HUD, INSPECTOR, BRAINVIEW, MENU, PAGES, GRAPH, NAMER } from './terrarium-code-ui.js';
import { TITLE, HOWTO, PLAY, LAB } from './terrarium-code-scenes.js';

// one entry per line, so the .json files are pleasant to read and edit in the CODE tab
const json = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n';
const table = (obj) => '{\n' + Object.entries(obj).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n';

function build() {
  const cart = makeCart('Moffhollow', {
    'main.js': MAIN,
    'state.js': STATE,
    'rng.js': RNG,
    'music.js': MUSIC,
    'input.js': INPUT,
    'hand.js': HAND,
    'sim/clock.js': CLOCK,
    'sim/terrain.js': TERRAIN,
    'sim/worldgen.js': WORLDGEN,
    'sim/objects.js': OBJECTS_FILE,
    'sim/plants.js': PLANTS,
    'sim/weather.js': WEATHER,
    'sim/needs.js': NEEDS_FILE,
    'sim/grid.js': GRID,
    'sim/paths.js': PATHS,
    'sim/move.js': MOVE,
    'sim/options.js': OPTIONS,
    'sim/brain.js': BRAIN,
    'sim/actions.js': ACTIONS_FILE,
    'sim/effects.js': EFFECTS,
    'sim/social.js': SOCIAL,
    'sim/names.js': NAMES,
    'sim/family.js': FAMILY,
    'sim/moffs.js': MOFFS,
    'sim/snibs.js': SNIBS,
    'sim/hooms.js': HOOMS,
    'sim/chronicle.js': CHRONICLE,
    'sim/stats.js': STATS,
    'sim/book.js': BOOK,
    'sim/powers.js': POWERS,
    'sim/step.js': STEP,
    'sim/saveload.js': SAVELOAD,
    'view/tiles.js': TILES,
    'view/ambient.js': AMBIENT,
    'view/camera.js': CAMERA,
    'view/drawworld.js': DRAWWORLD,
    'view/emotes.js': EMOTES,
    'view/fx.js': FX,
    'ui/hud.js': HUD,
    'ui/inspector.js': INSPECTOR,
    'ui/brainview.js': BRAINVIEW,
    'ui/menu.js': MENU,
    'ui/pages.js': PAGES,
    'ui/graph.js': GRAPH,
    'ui/namer.js': NAMER,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/play.js': PLAY,
    'scenes/lab.js': LAB,
    'data/needs.json': json(NEEDS),
    'data/traits.json': json(TRAITS),
    'data/objects.json': json(OBJECTS),
    'data/actions.json': table(ACTIONS),
    'data/seasons.json': json(SEASONS),
    'data/tools.json': json(TOOLS),
    'data/syllables.json': table(SYLLABLES),
    'data/book.json': '{\n"discoveries": ' + json(DISCOVERIES) + ',\n"wishes": ' + json(WISHES) + '}\n',
  });
  addArt(cart);
  addSound(cart);
  firstMap(cart, 'hollow', 96, 64);     // 48 x 32 cells of 16 pixels; the game paints it from the world
  return cart;
}

export const example = {
  id: 'terrarium',
  title: 'Moffhollow',
  blurb: 'A simulation god game: small creatures with needs, moods, friends and families live in a hollow bigger than the screen while you watch, nudge them, or change the world. Utility AI, a food chain, seasons, and a lab that runs whole worlds with the screen off.',
  tags: ['simulation', 'utility AI', 'ecosystem', 'emergent stories', 'fixed time step', 'mouse', 'many files'],
  build,
};
