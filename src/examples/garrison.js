// =====================================================================
//  garrison.js: the "Tidewatch" example, a tower defence for the mouse
// ---------------------------------------------------------------------
//  Creatures crawl up the beach to your sandcastle; you build towers on
//  a grid to stop them, and on open sand the towers are also the walls
//  of a maze. It is here to teach the ideas a tower defence is made of:
//  breadth-first search and a flow field, grid snapping and a ghost
//  preview, targeting rules as functions, shots that lead a moving
//  target, effects and waves as data, an economy, object pools.
//
//  The project is put together from a few source files:
//
//    garrison-art.js        colours, tiles, towers and creatures (with the table of tile numbers)
//    garrison-sound.js      instruments, two songs, the sound effects
//    garrison-data.js       towers, creatures, maps, waves, the money rules (saved as data/*.json)
//    garrison-code-core.js  the game's code: main, state, pool, grid, path, cursor
//    garrison-code-sim.js   the rules: creeps, damage, effects, targeting, aim, shots, towers, waves, economy, fx
//    garrison-code-ui.js    build, overlay, hud, the menus and the three scenes
//
//  docs/tutorial-garrison.md walks through how it works;
//  docs/garrison.md is the manual.
// =====================================================================

import { makeCart, firstMap } from './util.js';
import { addArt } from './garrison-art.js';
import { addSound } from './garrison-sound.js';
import { TOWERS, CREEPS, MAPS, ECONOMY, WAVE_IDS, wavesFor } from './garrison-data.js';
import { CORE } from './garrison-code-core.js';
import { SIM } from './garrison-code-sim.js';
import { UI } from './garrison-code-ui.js';

// one entry per line, so the .json files are pleasant to read and edit in the CODE tab
const list = (items, indent = '  ') => '[\n' + items.map((x) => indent + JSON.stringify(x)).join(',\n') + '\n' + indent.slice(2) + ']';
// a tower is too long for one line: one line per level instead
const tower = (t) => {
  const { tiers, paths, ...head } = t;
  let text = '  {\n    ' + JSON.stringify(head).slice(1, -1) + ',\n    "tiers": ' + list(tiers, '      ');
  if (paths) text += ',\n    "paths": ' + list(paths, '      ');
  return text + '\n  }';
};
const mapText = (m) => {
  const { rows, ...head } = m;
  return '  {\n    ' + JSON.stringify(head).slice(1, -1) + ',\n    "rows": ' + list(rows, '      ') + '\n  }';
};

function build() {
  const cart = makeCart('Tidewatch', {
    ...CORE,
    ...SIM,
    ...UI,
    'data/towers.json': '[\n' + TOWERS.map(tower).join(',\n') + '\n]\n',
    'data/creeps.json': list(CREEPS) + '\n',
    'data/maps.json': '[\n' + MAPS.map(mapText).join(',\n') + '\n]\n',
    'data/waves.json': '{\n' + WAVE_IDS.map((id) => `  ${JSON.stringify(id)}: ` + list(wavesFor(id), '    ')).join(',\n') + '\n}\n',
    'data/economy.json': JSON.stringify(ECONOMY, null, 2) + '\n',
  });
  addArt(cart);
  addSound(cart);
  firstMap(cart, 'beach', 30, 20);     // one screen; the game repaints it for each beach
  return cart;
}

export const example = {
  id: 'garrison',
  title: 'Tidewatch',
  blurb: 'A tower defence played with the mouse (or a pad): creatures find the shortest way round whatever you build, so your towers are the maze. Six towers with upgrade paths, nine creatures, three beaches, 20 waves each and an endless mode.',
  tags: ['tower defence', 'mouse', 'pathfinding', 'data-driven', 'economy', 'object pools', 'many files'],
  build,
};
