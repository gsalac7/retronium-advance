// =====================================================================
//  homestead.js: "Puddlewick", the example farm and shop game
// ---------------------------------------------------------------------
//  A small farm, a small town, a pond. Till, plant, water, sleep; sell at
//  the stalls; make friends who keep timetables; keep hens and goats;
//  cook; fill in a collection log. Four seasons of seven days, about
//  fifteen minutes each. It cannot be lost. It is here to show:
//
//    a game clock          minutes, days, seasons; pause; fast-forward
//    state machines        a crop is three numbers and one table row
//    time you did not see  stepping the night; timestamps for machines
//    a world you change    data is the truth, the map is its picture
//    tools and targets     "what would A do here?" for keys and mouse
//    an inventory          stacks, a hotbar, one grid for pad/mouse/wheel
//    everything as data    items, crops, recipes, shops, people as JSON
//    an economy            prices that answer to what you sell
//    people on timetables  where someone is, worked out from the clock
//    a big save            packed, versioned, migrated
//
//  The project is put together from these helper files:
//    homestead-data.js          every fact (becomes data/*.json)
//    homestead-art.js           palettes, world tiles, THE TILE TABLE
//    homestead-art-people.js    farmer, villagers, animals, HUD pictures
//    homestead-art-items.js     44 item icons
//    homestead-maps.js          farm, home, town, pond as text
//    homestead-sound.js         instruments, six tunes, sound effects
//    homestead-code-core.js     main, state, rng, clock, weather, light, input, fx, save
//    homestead-code-farm.js     world, farm, crops, machines, animals, fishing, hero, tools
//    homestead-code-town.js     items, shop, paths, villagers, goals, dayend
//    homestead-code-ui.js       the menus and the HUD
//    homestead-code-scenes.js   title, howto, play, night, year
//
//  docs/tutorial-homestead.md walks through how it works;
//  docs/homestead.md is the manual.
// =====================================================================

import { makeCart } from './util.js';
import { addPalettes, addWorldArt, T } from './homestead-art.js';
import { addPeople, P } from './homestead-art-people.js';
import { addItems, ICONS } from './homestead-art-items.js';
import { addMaps } from './homestead-maps.js';
import { addSound } from './homestead-sound.js';
import { ITEMS, CROPS, RECIPES, MACHINES, ANIMALS, SHOPS, PLACES, VILLAGERS, REQUESTS, SEASONS } from './homestead-data.js';
import { MAIN, STATE, RNG, CLOCK, WEATHER, LIGHT, INPUT, FX, SAVE } from './homestead-code-core.js';
import { WORLD, FARM, CROPS_FILE, MACHINES_FILE, ANIMALS_FILE, FISHING, HERO, TOOLS } from './homestead-code-farm.js';
import { ITEMS_FILE, SHOP, PATHS, VILLAGERS_FILE, GOALS, DAYEND } from './homestead-code-town.js';
import { SCREEN, GRID, ASK, BAG, MAKE, JOURNAL, MENU, SHOPUI, BOARD, HUD } from './homestead-code-ui.js';
import { TITLE, HOWTO, PLAY, NIGHT, YEAR } from './homestead-code-scenes.js';

// one entry per line, so the .json files are pleasant to read and edit in the CODE tab
const json = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n';
const jsonObject = (o) => '{\n' + Object.entries(o).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n';

// tiles.js is written from the art files' own tables, so the game's tile numbers can never drift from the sheet.
const table = (o) => '{\n' + Object.entries(o).map(([k, v]) => `  ${k}: ${v},`).join('\n') + '\n}';
const TILES = `// tiles.js: where each picture is on the tile sheet.
//
// The world is made of BIG tiles: 16x16 pixels, a 2x2 block of the
// console's 8x8 tiles. Each number here is the top-left tile of one.
// (This file is written out by the project's builder from the same
// tables the art is drawn from. In your own game you would type it.)

// world tiles: ground, buildings, furniture, machines, crops
export const T = ${table(T)};

// people, animals and the pictures the HUD needs
export const P = ${table(P)};

// the first item icon; items.js works out the rest
export const ICONS = ${ICONS};
`;

function build() {
  const cart = makeCart('Puddlewick', {
    'main.js': MAIN,
    'state.js': STATE,
    'tiles.js': TILES,
    'rng.js': RNG,
    'clock.js': CLOCK,
    'weather.js': WEATHER,
    'light.js': LIGHT,
    'input.js': INPUT,
    'fx.js': FX,
    'save.js': SAVE,
    'world.js': WORLD,
    'farm.js': FARM,
    'crops.js': CROPS_FILE,
    'machines.js': MACHINES_FILE,
    'animals.js': ANIMALS_FILE,
    'fishing.js': FISHING,
    'hero.js': HERO,
    'tools.js': TOOLS,
    'items.js': ITEMS_FILE,
    'shop.js': SHOP,
    'paths.js': PATHS,
    'villagers.js': VILLAGERS_FILE,
    'goals.js': GOALS,
    'dayend.js': DAYEND,
    'hud.js': HUD,
    'ui/screen.js': SCREEN,
    'ui/grid.js': GRID,
    'ui/ask.js': ASK,
    'ui/bag.js': BAG,
    'ui/make.js': MAKE,
    'ui/journal.js': JOURNAL,
    'ui/menu.js': MENU,
    'ui/shopui.js': SHOPUI,
    'ui/board.js': BOARD,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/play.js': PLAY,
    'scenes/night.js': NIGHT,
    'scenes/year.js': YEAR,
    'data/items.json': json(ITEMS),
    'data/crops.json': json(CROPS),
    'data/recipes.json': json(RECIPES),
    'data/machines.json': json(MACHINES),
    'data/animals.json': json(ANIMALS),
    'data/shops.json': json(SHOPS),
    'data/places.json': jsonObject(PLACES),
    'data/villagers.json': json(VILLAGERS),
    'data/requests.json': json(REQUESTS),
    'data/seasons.json': json(SEASONS),
  });
  addPalettes(cart);
  addWorldArt(cart);
  addPeople(cart);
  addItems(cart);
  addMaps(cart);
  addSound(cart);
  return cart;
}

export const example = {
  id: 'homestead',
  title: 'Puddlewick',
  blurb: 'A cosy farm and shop game: till, plant, water and sleep through four short seasons; sell at stalls whose prices answer back; befriend five villagers who keep timetables; hens, goats, jam and cheese. Keyboard, gamepad or mouse. It cannot be lost.',
  tags: ['farm sim', 'game clock', 'data-driven', 'inventory', 'economy', 'schedules', 'saving', 'mouse', 'many files'],
  build,
};
