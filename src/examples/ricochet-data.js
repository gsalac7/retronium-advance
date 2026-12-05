// =====================================================================
//  ricochet-data.js: the facts of "Winterspark" (they become data/*.json)
// ---------------------------------------------------------------------
//  Nothing in here is code. Bricks, capsules, bosses and all 24 beds are
//  tables and text, so adding a brick or a bed is typing, not
//  programming. The game reads them in bricks.js, powerups.js, boss.js
//  and levels.js.
//
//  A bed is rows of 13 characters, one character per brick:
//
//    .  nothing          1 2 3  ice that takes 1, 2 or 3 hits
//    #  garden stone (never breaks)     *  firepot (blows up, in chains)
//    ~  ice floe (drifts left and right) %  frostvine (grows back)
//    K  key stone        L  locked ice (opens when every key is broken)
//    ?  seed pod (always drops a capsule)
// =====================================================================

import { BRICK, CAPSULE, BOSS } from './ricochet-art.js';

// dust: the colours of the bits that fly off (palette x 16 + slot)
const ICE_DUST = [34, 36, 37], WARM_DUST = [51, 52, 53], STONE_DUST = [66, 67, 68], LEAF_DUST = [83, 84, 85], GOLD_DUST = [69, 70, 71];

export const BRICKS = [
  { ch: '1', name: 'thin ice', hint: 'ONE HIT', hp: 1, tiles: [BRICK.ICE], score: 10, need: true, dust: ICE_DUST },
  { ch: '2', name: 'thick ice', hint: 'TWO HITS', hp: 2, tiles: [BRICK.THICK_CRACKED, BRICK.THICK], score: 20, need: true, dust: ICE_DUST },
  { ch: '3', name: 'deep ice', hint: 'THREE HITS', hp: 3, tiles: [BRICK.DEEP_BROKEN, BRICK.DEEP_CRACKED, BRICK.DEEP], score: 30, need: true, dust: ICE_DUST },
  { ch: '#', name: 'garden stone', hint: 'NEVER BREAKS', hp: 1, tiles: [BRICK.STONE], score: 0, need: false, solid: true, dust: STONE_DUST },
  { ch: '*', name: 'firepot', hint: 'BLOWS UP', hp: 1, tiles: [BRICK.POT], anim: 'firepot', score: 15, need: true, explosive: true, dust: WARM_DUST },
  { ch: '~', name: 'ice floe', hint: 'DRIFTS', hp: 1, tiles: [BRICK.FLOE], score: 20, need: true, move: 0.35, dust: ICE_DUST },
  { ch: '%', name: 'frostvine', hint: 'GROWS BACK', hp: 1, tiles: [BRICK.VINE], score: 5, need: false, regen: 9, dust: LEAF_DUST },
  { ch: 'K', name: 'key stone', hint: 'OPENS THE LOCKS', hp: 1, tiles: [BRICK.KEY], score: 50, need: true, key: true, dust: GOLD_DUST },
  { ch: 'L', name: 'locked ice', hint: 'NEEDS THE KEY', hp: 1, tiles: [BRICK.LOCK], open: BRICK.ICE, score: 25, need: true, locked: true, dust: ICE_DUST },
  { ch: '?', name: 'seed pod', hint: 'DROPS A CAPSULE', hp: 1, tiles: [BRICK.POD], score: 10, need: true, gift: true, dust: LEAF_DUST },
];

// secs 0 means "happens once, now". secs count the WORLD's time, so "still air" (half speed) feels twice as long.
// weight is how often it turns up next to the others.
export const POWERUPS = [
  { id: 'wide', name: 'WIDE PAN', hint: 'A WIDER PAN', tile: CAPSULE, secs: 18, weight: 5, colour: 9 },
  { id: 'multi', name: 'THREE EMBERS', hint: 'ONE BECOMES THREE', tile: CAPSULE + 2, secs: 0, weight: 4, colour: 5 },
  { id: 'sticky', name: 'SAP', hint: 'CATCH, THEN AIM', tile: CAPSULE + 4, secs: 16, weight: 3, colour: 7 },
  { id: 'laser', name: 'SPARKS', hint: 'HOLD TO FIRE', tile: CAPSULE + 6, secs: 12, weight: 3, colour: 4 },
  { id: 'slow', name: 'STILL AIR', hint: 'THE WORLD SLOWS', tile: CAPSULE + 8, secs: 6, weight: 3, colour: 11 },
  { id: 'pierce', name: 'WHITE HEAT', hint: 'BURNS THROUGH', tile: CAPSULE + 10, secs: 8, weight: 2, colour: 6 },
  { id: 'life', name: 'SPARE EMBER', hint: 'ONE MORE EMBER', tile: CAPSULE + 12, secs: 0, weight: 1, colour: 12 },
];

// rest and tell are in ticks (60 a second). "rage" replaces numbers once half the hearts are gone.
export const BOSSES = [
  { id: 'owl', name: 'THE RIME OWL', hp: 10, tile: BOSS.OWL, speed: 0.55, rest: 150, tell: 45, moves: ['aim'],
    rage: { speed: 0.85, rest: 110, moves: ['aim', 'fan'] } },
  { id: 'hoar', name: 'OLD HOARFROST', hp: 16, tile: BOSS.HOAR, speed: 0.75, rest: 130, tell: 40, moves: ['aim', 'wall'],
    rage: { speed: 1.1, rest: 95, moves: ['fan', 'wall', 'aim'] } },
];

// ---- the 24 beds, six to a zone ----

const GATE = [
  { name: 'FIRST FROST', tip: 'WHERE THE EMBER LANDS ON THE PAN DECIDES WHERE IT GOES', rows: [
    '.............',
    '.11111111111.',
    '.11111?11111.',
    '.11111111111.'] },
  { name: 'THICK AND THIN', tip: 'DARKER ICE TAKES TWO HITS', rows: [
    '.............',
    '2222222222222',
    '.11111111111.',
    '..111111111..',
    '...1?111?1...'] },
  { name: 'GARDEN STONES', tip: 'STONE NEVER BREAKS: GO ROUND', rows: [
    '.............',
    '11111.1.11111',
    '1111#.?.#1111',
    '11111.1.11111',
    '..##.....##..',
    '.11111111111.'] },
  { name: 'SEED POD', tip: 'A MOVING PAN PUTS SPIN ON THE EMBER', rows: [
    '......1......',
    '.....111.....',
    '....11?11....',
    '...1122211...',
    '..112222211..',
    '...1122211...',
    '....11?11....',
    '.....111.....',
    '......1......'] },
  { name: 'FIREPOTS', tip: 'A FIREPOT TAKES ITS NEIGHBOURS WITH IT', rows: [
    '.............',
    '111*11111*111',
    '1111111111111',
    '11*111*111*11',
    '1111111111111',
    '111*11111*111'] },
  { name: 'THE GATE', tip: 'BREAK MANY BEFORE TOUCHING THE PAN: THE COMBO MULTIPLIES', rows: [
    '#11111?11111#',
    '#22222222222#',
    '.111*111*111.',
    '.11111111111.',
    '..#..111..#..',
    '..1111*1111..'] },
];

const ORCHARD = [
  { name: 'DRIFTING FLOES', tip: 'FLOES DRIFT. AIM WHERE THEY WILL BE', rows: [
    '.............',
    '1111111111111',
    '..~.....~....',
    '1111111111111',
    '....~.....~..',
    '.1111?1?1111.'] },
  { name: 'LOCK AND KEY', tip: 'BREAK THE GOLD KEY STONE TO OPEN THE LOCKS', rows: [
    '......K......',
    '.............',
    '.LLLLLLLLLLL.',
    '.L111111111L.',
    '.L1?11111?1L.',
    '.L111111111L.',
    '.LLLLLLLLLLL.'] },
  { name: 'FROSTVINE', tip: 'VINES GROW BACK. YOU DO NOT HAVE TO CLEAR THEM', rows: [
    '.............',
    '111111?111111',
    '2222222222222',
    '.............',
    '%%%%%...%%%%%'] },
  { name: 'DEEP ICE', tip: 'THE DARKEST ICE TAKES THREE HITS', rows: [
    '.............',
    '..333...333..',
    '..323...323..',
    '..333...333..',
    '.............',
    '1111*111*1111',
    '.11111111111.'] },
  { name: 'POWDER TRAIL', tip: 'ONE SPARK IS ENOUGH', rows: [
    '3333333333333',
    '3***********3',
    '3*222222222*3',
    '3*2?11111?2*3',
    '3*222222222*3',
    '3***********3',
    '3333333333333'] },
  { name: 'THE RIME OWL', tip: 'HIT THE OWL. MIND THE ICICLES: THEY SHRINK THE PAN', boss: 'owl', rows: [
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '..1.1.1.1.1..',
    '.1.1.1?1.1.1.'] },
];

const POND = [
  { name: 'STEPPING STONES', tip: 'GAPS LET THE EMBER GET BEHIND', rows: [
    '.............',
    '1.1.1.1.1.1.1',
    '.2.2.2.2.2.2.',
    '1.1.1.1.1.1.1',
    '.#.#.?.?.#.#.',
    '1.1.1.1.1.1.1',
    '.2.2.2.2.2.2.'] },
  { name: 'PACK ICE', tip: 'SAP HOLDS THE EMBER SO YOU CAN AIM', rows: [
    '..~......~...',
    '2222222222222',
    '....~....~...',
    '1111111111111',
    '.~.....~.....',
    '..11*1?1*11..'] },
  { name: 'THE VAULT', tip: 'THE KEYS ARE OUTSIDE THE VAULT', rows: [
    '..K.......K..',
    '.............',
    '..#LLLLLLL#..',
    '..#2222222#..',
    '..#2*2?2*2#..',
    '..#2222222#..',
    '..#########..'] },
  { name: 'HEDGE MAZE', tip: 'CUT A VINE AND SLIP THROUGH BEFORE IT GROWS BACK', rows: [
    '..?...?...?..',
    '1111111111111',
    '%%%%%.%.%%%%%',
    '2222222222222',
    '%%.%%%%%%%.%%',
    '1111111111111'] },
  { name: 'FIRE AND ICE', tip: 'FIREPOTS LIGHT EACH OTHER CORNER TO CORNER TOO', rows: [
    '*.3.3.3.3.3.*',
    '.*.2.2.2.2.*.',
    '..*.1.1.1.*..',
    '...*.1?1.*...',
    '....*.1.*....',
    '.....*.*.....',
    '......*......'] },
  { name: 'LOW TIDE', tip: 'WHITE HEAT BURNS STRAIGHT THROUGH', rows: [
    '3333333333333',
    '.~....~....~.',
    '#..#..#..#..#',
    '2222222222222',
    '..~....~.....',
    '11?1111111?11'] },
];

const GLASSHOUSE = [
  { name: 'PANES', tip: 'A STEEP ANGLE GETS INSIDE A FRAME', rows: [
    '2222222222222',
    '1...1...1...1',
    '1.?.1.*.1.?.1',
    '1...1...1...1',
    '1111111111111',
    '1.1.1.1.1.1.1'] },
  { name: 'CLOCKWORK', tip: 'TWO KEYS, TWO GAPS', rows: [
    'K.....?.....K',
    '..~.......~..',
    'LLLL.LLL.LLLL',
    '2222222222222',
    '1111111111111'] },
  { name: 'THORN WALL', tip: 'SPARKS CUT VINES FROM BELOW', rows: [
    '1111111111111',
    '1*1111*1111*1',
    '1111111111111',
    '.............',
    '%%%#%%%%%#%%%',
    '%%%#%%%%%#%%%'] },
  { name: 'FURNACE', tip: 'A BLAST TAKES TWO HITS OFF EVERYTHING NEXT TO IT', rows: [
    '#33333333333#',
    '#3*********3#',
    '#33333333333#',
    '..2.2.2.2.2..',
    '.1.1.1?1.1.1.'] },
  { name: 'LAST NIGHT', tip: 'EVERYTHING YOU HAVE LEARNT', rows: [
    '3.3.3.K.3.3.3',
    '.~.........~.',
    '#LL#L...L#LL#',
    '2222222222222',
    '%%%%.....%%%%',
    '1*1*1...1*1*1'] },
  { name: 'OLD HOARFROST', tip: 'IT BUILDS WALLS AND THROWS ICE. KEEP HITTING', boss: 'hoar', rows: [
    '.............',
    '.............',
    '.............',
    '.............',
    '.............',
    '#...........#',
    '.............',
    '..2.2.?.2.2..',
    '...1.1.1.1...'] },
];

export const ZONES = [
  { file: 'data/levels-1-gate.json', name: 'THE GATE', levels: GATE },
  { file: 'data/levels-2-orchard.json', name: 'THE ORCHARD', levels: ORCHARD },
  { file: 'data/levels-3-pond.json', name: 'THE POND', levels: POND },
  { file: 'data/levels-4-glasshouse.json', name: 'THE GLASSHOUSE', levels: GLASSHOUSE },
];

// The physics lab's own bed: stone to bounce off, and vines, which grow back,
// so the lab never runs out of things to hit.
export const LAB = { name: 'PHYSICS LAB', tip: '', rows: [
  '.............',
  '..%%%...%%%..',
  '.............',
  '.#....#....#.',
  '.............',
  '....%%.%%....'] };

// ---- writing them out, and catching typos while the project is being built ----

// one entry per line, so the .json files are pleasant to read and edit in the CODE tab
export const json = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n]\n';

// A file of beds, with every row on its own line so the bed looks like the bed.
export function levelsJson(zone) {
  const one = (l) => {
    const head = Object.entries(l).filter(([k]) => k !== 'rows').map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(', ');
    return '    { ' + head + ', "rows": [\n' + l.rows.map((r) => '      ' + JSON.stringify(r)).join(',\n') + ' ] }';
  };
  return '{ "zone": ' + JSON.stringify(zone.name) + ', "levels": [\n' + zone.levels.map(one).join(',\n') + '\n] }\n';
}

export function checkLevels() {
  const known = new Set(['.', ...BRICKS.map((b) => b.ch)]);
  for (const l of [LAB, ...ZONES.flatMap((z) => z.levels)]) {
    if (l.rows.length > 12) throw new Error(`ricochet: "${l.name}" has more than 12 rows`);
    l.rows.forEach((r, i) => {
      if (r.length !== 13) throw new Error(`ricochet: "${l.name}" row ${i} is ${r.length} wide, not 13`);
      for (const ch of r) if (!known.has(ch)) throw new Error(`ricochet: "${l.name}" row ${i} has an unknown brick "${ch}"`);
    });
    const all = l.rows.join('');
    if (all.includes('L') && !all.includes('K')) throw new Error(`ricochet: "${l.name}" has locks but no key`);
    if (l.boss && !BOSSES.some((b) => b.id === l.boss)) throw new Error(`ricochet: "${l.name}" names an unknown boss`);
  }
}
