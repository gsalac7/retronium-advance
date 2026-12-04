// =====================================================================
//  lantern.js: "Lantern Road", the example top-down RPG
// ---------------------------------------------------------------------
//  A small but complete adventure: a village bigger than the screen, a
//  shop to step inside, a forest road, villagers with portraits, a tiny
//  quest, evening falling through palette changes, a turn-based battle,
//  a pause menu and saving. It is meant to be read as much as played:
//  the game's code is a dozen short files, one job each.
//
//  The project is put together from five helper files so none is huge:
//     lantern-art.js          palettes, world tiles, THE TILE-NUMBER TABLE
//     lantern-art-people.js   hero, villagers, monsters, portraits
//     lantern-maps.js         the four maps, drawn as text
//     lantern-sound.js        instruments, two songs, sound effects
//     lantern-code*.js        the game's own code files, kept as text
// =====================================================================

import { makeCart } from './util.js';
import { addPalettes, addTiles } from './lantern-art.js';
import { addPeople } from './lantern-art-people.js';
import { addMaps } from './lantern-maps.js';
import { addSound } from './lantern-sound.js';
import { MAIN, STATE, MAPS_FILE, LIGHT, SCENE_LIST, TITLE, ITEMS, ENEMIES, NPCS } from './lantern-code.js';
import { WORLD, HERO, NPC, QUEST, MENU, PAUSE } from './lantern-code-world.js';
import { BATTLE, BATTLE_VIEW } from './lantern-code-battle.js';

const json = (value) => JSON.stringify(value, null, 2) + '\n';

function build() {
  const cart = makeCart('lantern road', {
    'main.js': MAIN,
    'state.js': STATE,
    'maps.js': MAPS_FILE,
    'light.js': LIGHT,
    'quest.js': QUEST,
    'actors/hero.js': HERO,
    'actors/npc.js': NPC,
    'scenes/list.js': SCENE_LIST,
    'scenes/title.js': TITLE,
    'scenes/world.js': WORLD,
    'scenes/battle.js': BATTLE,
    'ui/menu.js': MENU,
    'ui/pause.js': PAUSE,
    'ui/battle-view.js': BATTLE_VIEW,
    'data/npcs.json': json(NPCS),
    'data/items.json': json(ITEMS),
    'data/enemies.json': json(ENEMIES),
  });
  addPalettes(cart);
  addTiles(cart);
  addPeople(cart);
  addMaps(cart);
  addSound(cart);
  return cart;
}

export const example = {
  id: 'lantern',
  title: 'Lantern Road',
  blurb: 'A cosy top-down RPG in a dozen small files: a village to explore, people to talk to, a quest, a turn-based battle and saving.',
  tags: ['rpg', 'maps', 'dialogue', 'battle', 'saving', 'many files'],
  build,
};
