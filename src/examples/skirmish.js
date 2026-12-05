// =====================================================================
//  skirmish.js: "Reedmarch", the example turn-based tactics game
// ---------------------------------------------------------------------
//  A ferry-keeper's daughter and her militia take six small battlefields
//  back from a baron's toll collectors. Square grid, two sides, one unit
//  at a time. It is here to show:
//
//    a turn as a state machine   idle, move, action, target, anim ...
//    rules apart from pictures   the board changes at once; an animation
//                                queue acts it out afterwards
//    flood fill and A*           movement range with terrain costs, and
//                                the route under the cursor
//    a combat formula            with a forecast panel and seeded dice
//    utility AI                  every move scored; temperaments are data
//    one list widget             every menu in the game
//    fog of war, undo, rewind    and saving in the middle of a battle
//
//  The project is put together from these helper files:
//    skirmish-art.js           colours and pictures, drawn by code
//    skirmish-sound.js         instruments, four tunes, sound effects
//    skirmish-data.js          classes, terrain, items, AI, roster, story
//    skirmish-maps.js          the six battlefields
//    skirmish-code-core.js     main, state, input, fx, ui/list
//    skirmish-code-rules.js    rng and battle/: board, units, range, path,
//                              combat, fog, setup, act, phase
//    skirmish-code-ai.js       battle/ai and battle/aiturn
//    skirmish-code-view.js     battle/: view, anim, draw, hud, debug
//    skirmish-code-turn.js     battle/: turn, you, them
//    skirmish-code-ui.js       scenes/: title, howto, story, battle, result
//
//  docs/tutorial-skirmish.md walks through how it works;
//  docs/skirmish.md is the manual.
// =====================================================================

import { makeCart, firstMap } from './util.js';
import { addArt } from './skirmish-art.js';
import { addSound } from './skirmish-sound.js';
import { CLASSES, TERRAIN, ITEMS, TEMPERS, ROSTER, LEVELS, STORY } from './skirmish-data.js';
import { MAPS } from './skirmish-maps.js';
import { MAIN, STATE, INPUT, FX, LIST } from './skirmish-code-core.js';
import { RNG, BOARD, UNITS, RANGE, PATH, COMBAT, FOG, SETUP, ACT, PHASE } from './skirmish-code-rules.js';
import { AI, AITURN } from './skirmish-code-ai.js';
import { VIEW, ANIM, DRAW, HUD, DEBUG } from './skirmish-code-view.js';
import { TURN, YOU, THEM } from './skirmish-code-turn.js';
import { TITLE, HOWTO, STORY_FILE, BATTLE, RESULT } from './skirmish-code-ui.js';

// one entry per line, so the .json files are pleasant to read and edit in the CODE tab
const json = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n';
// an object with one key per line; a list inside it gets one entry per line too
const rows = (v) => (Array.isArray(v) && v.length ? '[\n' + v.map((r) => '    ' + JSON.stringify(r)).join(',\n') + '\n  ]' : JSON.stringify(v));
const sheet = (o) => '{\n' + Object.entries(o).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + rows(v)).join(',\n') + '\n}\n';

function build() {
  const files = {
    'main.js': MAIN,
    'state.js': STATE,
    'rng.js': RNG,
    'input.js': INPUT,
    'fx.js': FX,
    'ui/list.js': LIST,
    'battle/board.js': BOARD,
    'battle/units.js': UNITS,
    'battle/range.js': RANGE,
    'battle/path.js': PATH,
    'battle/combat.js': COMBAT,
    'battle/fog.js': FOG,
    'battle/setup.js': SETUP,
    'battle/act.js': ACT,
    'battle/phase.js': PHASE,
    'battle/ai.js': AI,
    'battle/aiturn.js': AITURN,
    'battle/turn.js': TURN,
    'battle/you.js': YOU,
    'battle/them.js': THEM,
    'battle/view.js': VIEW,
    'battle/anim.js': ANIM,
    'battle/draw.js': DRAW,
    'battle/hud.js': HUD,
    'battle/debug.js': DEBUG,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/story.js': STORY_FILE,
    'scenes/battle.js': BATTLE,
    'scenes/result.js': RESULT,
    'data/classes.json': json(CLASSES),
    'data/terrain.json': json(TERRAIN),
    'data/items.json': json(ITEMS),
    'data/ai.json': json(TEMPERS),
    'data/roster.json': json(ROSTER),
    'data/difficulty.json': json(LEVELS),
    'data/story.json': sheet(STORY),
  };
  MAPS.forEach((m, i) => { files['data/map' + (i + 1) + '.json'] = sheet(m); });
  const cart = makeCart('Reedmarch', files);
  addArt(cart);
  addSound(cart);
  firstMap(cart, 'field', 40, 26);      // 20 x 13 squares of 16 pixels; repainted for every battle
  return cart;
}

export const example = {
  id: 'skirmish',
  title: 'Reedmarch',
  blurb: 'A turn-based tactics game: a ferry-keeper\'s daughter and her militia against the Baron\'s Tollmen, over six battlefields. Movement ranges, a combat forecast, an enemy that scores every move, fog of war, rewind. Keyboard, gamepad or mouse.',
  tags: ['tactics', 'turn-based', 'state machine', 'pathfinding', 'utility AI', 'mouse', 'many files'],
  build,
};
