// =====================================================================
//  skyfire.js: "Emberwing", the example scrolling shoot-'em-up
// ---------------------------------------------------------------------
//  A small fire-bird flies into a storm to relight the lighthouse:
//  three side-scrolling stages, ten kinds of storm creature, three
//  mid-bosses and three bosses, four weapons with four levels each.
//  It is here to show how a "bullet hell" shooter is put together:
//
//    bullet patterns      aimed shots, fans, rings, spirals, weaving
//                         streams, rushing and hooking bullets, walls
//                         with a gap: each one a few lines of sin/cos
//    object pools         400 bullets, 96 shots, 48 creatures and 300
//                         sparks with nothing made or thrown away in play
//    a level as data      a timeline: at time T spawn formation F on path P
//    paths                lines, sine waves, Bezier curves, splines, perches
//    tiny hitboxes        a 3-pixel circle inside a 16-pixel bird, shown
//                         while the focus button is held
//    scoring that tempts  grazing, a multiplier chain, medals
//    bosses as data       a list of phases, every attack telegraphed
//    feel                 hit-stop, slow motion, a bomb with safe frames
//    difficulty rank      the game leans on good players and eases off
//    a parallax sky       layers in bands, per-line scrolling for the sea
//
//  The project is put together from these helper files:
//    skyfire-art.js            colours, pictures and the three backdrops
//    skyfire-sound.js          instruments, five tunes, sound effects
//    skyfire-data.js           creatures, weapons, paths, bosses, stages
//    skyfire-code-core.js      main, state, rng, pool, input, fx, scoring, rank
//    skyfire-code-bullets.js   patterns, emitters, bullets, paths, shots
//    skyfire-code-world.js     enemies, boss, level, items, player
//    skyfire-code-ui.js        sky, hud, table, overlays, the five scenes
//
//  docs/tutorial-skyfire.md walks through how it works;
//  docs/skyfire.md is the manual.
// =====================================================================

import { makeCart } from './util.js';
import { addArt } from './skyfire-art.js';
import { addSound } from './skyfire-sound.js';
import { ENEMIES, WEAPONS, PATHS, FORMATIONS, BOSSES, STAGES, STAGE1, STAGE2, STAGE3 } from './skyfire-data.js';
import { MAIN, STATE, RNG, POOL, INPUT, FX, SCORING, RANK } from './skyfire-code-core.js';
import { PATTERNS, EMITTERS, BULLETS, PATHS as PATHS_FILE, SHOTS } from './skyfire-code-bullets.js';
import { ENEMIES as ENEMIES_FILE, BOSS, LEVEL, ITEMS, PLAYER } from './skyfire-code-world.js';
import { SKY, HUD, TABLE, OVERLAYS, TITLE, HOWTO, PLAY, ENTRY, WIN } from './skyfire-code-ui.js';

// Data files are written out so they are pleasant to read and edit in the CODE tab:
// a list has one entry per line, and a table of named things has one name per line.
const one = (x) => JSON.stringify(x).replace(/"(\w+)":/g, '"$1": ').replace(/,(?=\S)/g, ', ');
const list = (items) => '[\n' + items.map((x) => '  ' + one(x)).join(',\n') + '\n]\n';
const table = (obj) => '{\n' + Object.entries(obj).map(([k, v]) => '  ' + JSON.stringify(k) + ': ' + one(v)).join(',\n') + '\n}\n';
// bigger things (a weapon and its levels, a boss and its phases) get one inner list entry per line too
const deep = (items, key) => '[\n' + items.map((x) => {
  const { [key]: inner, ...head } = x;
  return '  ' + one(head).slice(0, -1) + ', "' + key + '": [\n' + inner.map((p) => '    ' + one(p)).join(',\n') + '\n  ]}';
}).join(',\n') + '\n]\n';

function build() {
  const cart = makeCart('Emberwing', {
    'main.js': MAIN,
    'state.js': STATE,
    'rng.js': RNG,
    'pool.js': POOL,
    'input.js': INPUT,
    'fx.js': FX,
    'scoring.js': SCORING,
    'rank.js': RANK,
    'patterns.js': PATTERNS,
    'emitters.js': EMITTERS,
    'bullets.js': BULLETS,
    'paths.js': PATHS_FILE,
    'shots.js': SHOTS,
    'enemies.js': ENEMIES_FILE,
    'boss.js': BOSS,
    'level.js': LEVEL,
    'items.js': ITEMS,
    'player.js': PLAYER,
    'sky.js': SKY,
    'hud.js': HUD,
    'table.js': TABLE,
    'overlays.js': OVERLAYS,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/play.js': PLAY,
    'scenes/entry.js': ENTRY,
    'scenes/win.js': WIN,
    'data/enemies.json': list(ENEMIES),
    'data/weapons.json': deep(WEAPONS, 'levels'),
    'data/paths.json': table(PATHS),
    'data/formations.json': table(FORMATIONS),
    'data/bosses.json': deep(BOSSES, 'phases'),
    'data/stages.json': deep(STAGES, 'bands'),
    'data/stage1.json': list(STAGE1),
    'data/stage2.json': list(STAGE2),
    'data/stage3.json': list(STAGE3),
  });
  addArt(cart);      // also makes the three maps: dusk, canyon, eye
  addSound(cart);
  return cart;
}

export const example = {
  id: 'skyfire',
  title: 'Emberwing',
  blurb: 'A side-scrolling shoot-\'em-up: a small fire-bird flies into a storm to relight the lighthouse. Bullet patterns from sin and cos, object pools, a stage written as a timeline, bosses as lists of phases, grazing and a score chain. Keyboard, gamepad or mouse.',
  tags: ['shoot-\'em-up', 'bullet patterns', 'object pools', 'levels as data', 'bosses', 'parallax', 'many files'],
  build,
};
