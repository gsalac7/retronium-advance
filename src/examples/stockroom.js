// =====================================================================
//  stockroom.js: "Tuck Away", the example block-pushing puzzle
// ---------------------------------------------------------------------
//  Tuck the mole tidies a stockroom after closing time: push every crate
//  on to a chalk mark. 36 rooms in six worlds, each world adding one
//  rule (ice, holes, one-way floor, plates and doors, barrels). It is
//  here to show:
//
//    state as plain data   a grid plus a list of things; a move makes a
//                          new state from the old one and a direction
//    undo, redo, restart   a history of states (and why not of moves)
//    levels as text        rows of characters in data files, with a legend
//    logic, then drawing   the rules jump; the pictures glide after them
//    input buffering       quick taps wait in a short queue
//    a solver              breadth-first search over states, with a
//                          visited set, for hints and for "par"
//    a level select        progress, best scores and medals, saved
//    all three inputs      keyboard, gamepad, and mouse
//
//  The project is put together from these helper files:
//    stockroom-art.js          colours and pictures (and the tile table)
//    stockroom-sound.js        instruments, three tunes, sound effects
//    stockroom-levels.js       the legend and the 36 rooms, as text
//    stockroom-code-rules.js   state, rules, solver, levels, history, progress
//    stockroom-code-view.js    tiles, board, view, input, hud, hint, fx
//    stockroom-code-scenes.js  main, the five scenes, the two pop-up boxes
//    stockroom-verify.js       a tool: proves every room can be solved
//                              (node src/examples/stockroom-verify.js)
//
//  docs/tutorial-stockroom.md walks through how it works.
// =====================================================================

import { makeCart, firstMap } from './util.js';
import { addArt } from './stockroom-art.js';
import { addSound } from './stockroom-sound.js';
import { LEGEND, WORLDS } from './stockroom-levels.js';
import { STATE, RULES, SOLVER, LEVELS_FILE, HISTORY, PROGRESS } from './stockroom-code-rules.js';
import { TILES, BOARD, VIEW, INPUT, HUD, HINT, FX } from './stockroom-code-view.js';
import { MAIN, TITLE, HOWTO, SELECT, PLAY, PAUSE, CARD, FINALE } from './stockroom-code-scenes.js';

// A world as a .json file that is pleasant to read in the CODE tab: one
// level row per line, lined up, so the room can be seen in the text.
function worldJson(world) {
  const levels = world.levels.map((l) => `    { "name": ${JSON.stringify(l.name)}, "par": ${l.par}, "rows": [\n`
    + l.rows.map((r) => '      ' + JSON.stringify(r)).join(',\n') + '\n    ] }');
  return `{\n  "name": ${JSON.stringify(world.name)},\n  "palette": ${world.palette},\n  "music": ${JSON.stringify(world.music)},\n`
    + `  "about": ${JSON.stringify(world.about)},\n  "levels": [\n${levels.join(',\n')}\n  ]\n}\n`;
}

function legendJson() {
  const block = (o) => '{\n' + Object.entries(o).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n  }';
  return `{\n  "about": ${JSON.stringify(LEGEND.about)},\n  "floors": ${block(LEGEND.floors)},\n  "things": ${block(LEGEND.things)},\n  "chars": ${block(LEGEND.chars)}\n}\n`;
}

function build() {
  const files = {
    'main.js': MAIN,
    'state.js': STATE,
    'rules.js': RULES,
    'solver.js': SOLVER,
    'levels.js': LEVELS_FILE,
    'history.js': HISTORY,
    'progress.js': PROGRESS,
    'tiles.js': TILES,
    'board.js': BOARD,
    'view.js': VIEW,
    'input.js': INPUT,
    'hud.js': HUD,
    'hint.js': HINT,
    'fx.js': FX,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/select.js': SELECT,
    'scenes/play.js': PLAY,
    'scenes/finale.js': FINALE,
    'ui/pause.js': PAUSE,
    'ui/card.js': CARD,
    'data/legend.json': legendJson(),
  };
  WORLDS.forEach((w, i) => { files[`data/world${i + 1}.json`] = worldJson(w); });
  const cart = makeCart('Tuck Away', files);
  addArt(cart);
  addSound(cart);
  firstMap(cart, 'room', 30, 20);     // one screen of map; the game repaints it for every room
  return cart;
}

export const example = {
  id: 'stockroom',
  title: 'Tuck Away',
  blurb: 'A block-pushing puzzle: Tuck the mole tidies a stockroom, one crate at a time. 36 rooms in six worlds (ice, holes, one-way floor, plates and doors, barrels), undo and redo, hints from a solver that proves every room, medals for matching par. Keyboard, gamepad or mouse.',
  tags: ['puzzle', 'state as data', 'undo', 'levels as text', 'solver', 'level select', 'save data', 'mouse', 'many files'],
  build,
};
