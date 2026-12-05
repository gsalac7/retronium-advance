// =====================================================================
//  skirmish-data.js: everything in "Reedmarch" that is a LIST
// ---------------------------------------------------------------------
//  Unit classes, terrain, items, AI temperaments, the roster, difficulty
//  levels and the story. skirmish.js saves each one as a .json file in
//  the project (data/classes.json and so on), so in the CODE tab they
//  are plain data you can edit without touching any code. The six maps
//  are in skirmish-maps.js. docs/skirmish.md is written from these lists.
// =====================================================================

// ---- unit classes --------------------------------------------------------
//  weapon  blade / axe / pike (the triangle), bow, magic, staff (heals), none
//  range   [nearest, furthest] square it can strike, counted in steps
//  kind    how it walks: foot, horse, armour or fly (see terrain costs)
//  move    movement points per turn
//  might   the weapon's own damage, added to STR
//  base    the numbers at level 1;  grow: the chance in 100 that each
//          number goes up by one at a level-up
//  strong  kinds of unit this class does extra damage to
//  tile    which picture (tile 256 + tile * 4, two 16x16 frames each)
export const CLASSES = [
  { id: 'warden', name: 'Warden', weapon: 'blade', range: [1, 1], kind: 'foot', move: 5, might: 4, tile: 0, base: { hp: 23, str: 5, skl: 7, spd: 8, def: 4, res: 3 }, grow: { hp: 70, str: 50, skl: 50, spd: 55, def: 35, res: 30 } },
  { id: 'pike', name: 'Pikeman', weapon: 'pike', range: [1, 1], kind: 'foot', move: 4, might: 4, tile: 1, strong: ['horse'], base: { hp: 25, str: 6, skl: 5, spd: 5, def: 6, res: 1 }, grow: { hp: 80, str: 50, skl: 40, spd: 35, def: 50, res: 15 } },
  { id: 'axe', name: 'Woodcutter', weapon: 'axe', range: [1, 1], kind: 'foot', move: 5, might: 5, tile: 2, base: { hp: 27, str: 6, skl: 4, spd: 5, def: 3, res: 1 }, grow: { hp: 85, str: 60, skl: 35, spd: 40, def: 30, res: 15 } },
  { id: 'blade', name: 'Swordhand', weapon: 'blade', range: [1, 1], kind: 'foot', move: 5, might: 4, tile: 3, base: { hp: 22, str: 5, skl: 8, spd: 9, def: 3, res: 2 }, grow: { hp: 65, str: 45, skl: 60, spd: 60, def: 25, res: 20 } },
  { id: 'archer', name: 'Archer', weapon: 'bow', range: [2, 2], kind: 'foot', move: 5, might: 4, tile: 4, strong: ['fly'], base: { hp: 21, str: 5, skl: 7, spd: 6, def: 2, res: 2 }, grow: { hp: 65, str: 50, skl: 55, spd: 45, def: 25, res: 25 } },
  { id: 'rider', name: 'Rider', weapon: 'blade', range: [1, 1], kind: 'horse', move: 7, might: 4, tile: 5, base: { hp: 25, str: 6, skl: 5, spd: 7, def: 4, res: 1 }, grow: { hp: 75, str: 50, skl: 40, spd: 50, def: 35, res: 15 } },
  { id: 'knight', name: 'Knight', weapon: 'pike', range: [1, 1], kind: 'armour', move: 3, might: 5, tile: 6, strong: ['horse'], base: { hp: 29, str: 7, skl: 4, spd: 2, def: 9, res: 0 }, grow: { hp: 85, str: 55, skl: 35, spd: 20, def: 60, res: 10 } },
  { id: 'healer', name: 'Herbalist', weapon: 'staff', range: [1, 1], kind: 'foot', move: 5, might: 6, tile: 7, base: { hp: 19, str: 2, skl: 4, spd: 5, def: 1, res: 6 }, grow: { hp: 55, str: 45, skl: 40, spd: 45, def: 15, res: 55 } },
  { id: 'mage', name: 'Lampwright', weapon: 'magic', range: [1, 2], kind: 'foot', move: 5, might: 4, tile: 8, base: { hp: 20, str: 6, skl: 6, spd: 6, def: 1, res: 6 }, grow: { hp: 55, str: 60, skl: 50, spd: 45, def: 15, res: 50 } },
  { id: 'kite', name: 'Heron Rider', weapon: 'pike', range: [1, 1], kind: 'fly', move: 7, might: 4, tile: 9, strong: ['horse'], base: { hp: 22, str: 5, skl: 6, spd: 8, def: 3, res: 4 }, grow: { hp: 65, str: 50, skl: 50, spd: 55, def: 25, res: 35 } },
  { id: 'ferryman', name: 'Ferryman', weapon: 'none', range: [0, 0], kind: 'foot', move: 4, might: 0, tile: 10, base: { hp: 24, str: 0, skl: 2, spd: 5, def: 5, res: 3 }, grow: { hp: 50, str: 0, skl: 10, spd: 20, def: 20, res: 20 } },
  { id: 'baron', name: 'Baron', weapon: 'axe', range: [1, 2], kind: 'armour', move: 4, might: 6, tile: 11, base: { hp: 37, str: 8, skl: 7, spd: 5, def: 7, res: 4 }, grow: { hp: 90, str: 50, skl: 40, spd: 30, def: 40, res: 30 } },
];

// ---- terrain -------------------------------------------------------------
//  ch      the letter used in the map files
//  cost    movement points to step ONTO it, per kind of unit (0 = cannot)
//  def     taken off every hit that lands on a unit standing here
//  avo     taken off the chance of hitting a unit standing here
//  heal    hit points given back at the start of your phase
//  wall    true if it blocks arrows, spells and sight
//  tile    which 16x16 picture (tile 64 + tile * 2)
export const TERRAIN = [
  { ch: '.', name: 'Grass', cost: { foot: 1, horse: 1, armour: 1, fly: 1 }, def: 0, avo: 0, tile: 0 },
  { ch: '=', name: 'Road', cost: { foot: 0.75, horse: 0.75, armour: 0.75, fly: 1 }, def: 0, avo: 0, tile: 1 },
  { ch: 'f', name: 'Forest', cost: { foot: 2, horse: 3, armour: 2, fly: 1 }, def: 1, avo: 20, tile: 2 },
  { ch: 'h', name: 'Hill', cost: { foot: 2, horse: 3, armour: 3, fly: 1 }, def: 2, avo: 10, tile: 3 },
  { ch: 'r', name: 'Reeds', cost: { foot: 2, horse: 2, armour: 3, fly: 1 }, def: 0, avo: 15, tile: 4 },
  { ch: '~', name: 'Water', cost: { foot: 0, horse: 0, armour: 0, fly: 1 }, def: 0, avo: 0, tile: 5 },
  { ch: 'b', name: 'Bridge', cost: { foot: 0.75, horse: 0.75, armour: 0.75, fly: 1 }, def: 0, avo: 0, tile: 7 },
  { ch: '#', name: 'Wall', cost: { foot: 0, horse: 0, armour: 0, fly: 0 }, def: 0, avo: 0, wall: true, tile: 8 },
  { ch: 'v', name: 'Mill', cost: { foot: 1, horse: 1, armour: 1, fly: 1 }, def: 2, avo: 10, heal: 4, tile: 9 },
  { ch: 'g', name: 'Gate', cost: { foot: 1, horse: 1, armour: 1, fly: 1 }, def: 2, avo: 10, heal: 3, tile: 10 },
  { ch: 'j', name: 'Jetty', cost: { foot: 0.75, horse: 0.75, armour: 0.75, fly: 1 }, def: 0, avo: 0, tile: 11 },
];

// ---- items: the militia shares one satchel -------------------------------
//  heal   hit points given back        buff   numbers added until the battle ends
export const ITEMS = [
  { id: 'poultice', name: 'Poultice', text: 'Mends 10 HP.', heal: 10 },
  { id: 'brew', name: 'Reed Brew', text: 'Mends every HP.', heal: 99 },
  { id: 'whet', name: 'Whetstone', text: '+2 STR until the battle ends.', buff: { str: 2 } },
  { id: 'feather', name: 'Heron Feather', text: '+2 MOVE until the battle ends.', buff: { mov: 2 } },
];

// ---- AI temperaments -----------------------------------------------------
//  Every unit the computer plays runs the SAME scoring code (battle/ai.js).
//  A temperament is only this row of weights:
//    goal    what it walks toward: foe (nearest enemy), lord (their leader),
//            target (the map's marked square), post (where it started),
//            ally (a wounded friend)
//    step    points per movement point of progress toward the goal
//    dmg     points per HP of damage it expects to deal
//    kill    extra points, times the chance the blow kills
//    taken   points LOST per HP it expects to take in the counter-attack
//    threat  points lost per enemy that could reach the square next turn
//    cover   points per point of terrain defence under its feet
//    heal    points per HP mended
export const TEMPERS = [
  { id: 'hunter', goal: 'foe', step: 1.2, dmg: 1, kill: 12, taken: 0.3, threat: 0, cover: 0.5, heal: 1 },
  { id: 'sniper', goal: 'foe', step: 0.8, dmg: 1, kill: 10, taken: 1.2, threat: 1.5, cover: 1, heal: 1 },
  { id: 'guard', goal: 'post', step: 2, dmg: 1, kill: 10, taken: 0.5, threat: 0, cover: 1, heal: 1 },
  { id: 'raider', goal: 'target', step: 3, dmg: 0.6, kill: 6, taken: 0.2, threat: 0, cover: 0.2, heal: 1 },
  { id: 'stalker', goal: 'lord', step: 2, dmg: 1, kill: 14, taken: 0.2, threat: 0, cover: 0.3, heal: 1 },
  { id: 'medic', goal: 'ally', step: 1, dmg: 0, kill: 0, taken: 1.5, threat: 2.5, cover: 1, heal: 1.5 },
  { id: 'statue', goal: 'post', step: 50, dmg: 1, kill: 10, taken: 0.2, threat: 0, cover: 0, heal: 1 },
  // the four the "Auto turn" button gives your own side
  { id: 'steady', goal: 'foe', step: 1, dmg: 1, kill: 12, taken: 0.8, threat: 0.8, cover: 1, heal: 1 },
  { id: 'leader', goal: 'foe', step: 0.6, dmg: 1, kill: 12, taken: 1.6, threat: 2.5, cover: 1.5, heal: 1 },
  { id: 'runner', goal: 'target', step: 1, dmg: 0, kill: 0, taken: 1, threat: 6, cover: 0.2, heal: 0 },
  { id: 'seizer', goal: 'target', step: 1.5, dmg: 1, kill: 12, taken: 1.5, threat: 3, cover: 1, heal: 1 },
];

// ---- the militia ---------------------------------------------------------
//  joins  the chapter (1-6) they first appear in     lvl  their level then
//  auto   the temperament "Auto turn" gives them
export const ROSTER = [
  { id: 'wren', name: 'Wren', cls: 'warden', joins: 1, lvl: 1, auto: 'leader', lord: true },
  { id: 'tam', name: 'Tam', cls: 'pike', joins: 1, lvl: 1, auto: 'steady' },
  { id: 'brill', name: 'Brill', cls: 'archer', joins: 1, lvl: 1, auto: 'sniper' },
  { id: 'hobb', name: 'Hobb', cls: 'axe', joins: 2, lvl: 2, auto: 'steady' },
  { id: 'ione', name: 'Ione', cls: 'healer', joins: 2, lvl: 2, auto: 'medic' },
  { id: 'kes', name: 'Kes', cls: 'kite', joins: 3, lvl: 3, auto: 'steady' },
  { id: 'dace', name: 'Dace', cls: 'rider', joins: 4, lvl: 4, auto: 'steady' },
  { id: 'marl', name: 'Marl', cls: 'mage', joins: 4, lvl: 4, auto: 'sniper' },
  { id: 'burr', name: 'Burr', cls: 'knight', joins: 5, lvl: 5, auto: 'steady' },
  { id: 'sedge', name: 'Sedge', cls: 'blade', joins: 5, lvl: 5, auto: 'steady' },
];

// ---- difficulty ----------------------------------------------------------
//  foeHp / foeHit  added to every enemy's HP and chance to hit
//  rewinds         how many times per battle you may take a whole turn back
//  xp              your experience is multiplied by this
export const LEVELS = [
  { id: 'gentle', name: 'Gentle', text: 'Softer foes, nine rewinds.', foeHp: -4, foeHit: -15, rewinds: 9, xp: 1.3 },
  { id: 'fair', name: 'Fair', text: 'As it was meant. Three rewinds.', foeHp: 0, foeHit: 0, rewinds: 3, xp: 1 },
  { id: 'grim', name: 'Grim', text: 'Tougher foes and no rewinds.', foeHp: 3, foeHit: 10, rewinds: 0, xp: 0.9 },
];

// ---- the story: said with say() around each battle -----------------------
//  Each line is [who, text]. An empty who is the storyteller.
export const STORY = {
  intro: [
    ['', 'The Reedmarch is a wet, quiet country. One river, nine villages, and a ferry that has never charged a coin.'],
    ['', 'This spring Baron Osk sent his Tollmen down from the hills. They put a chain across the ferry road and a price on every crossing.'],
    ['Wren', 'My mother kept this ferry free for thirty years. I am not going to be the one who lets it go.'],
  ],
  before: [
    [['Tam', 'Three of them on the ferry road, Wren. Two with axes.'], ['Wren', 'Then keep your pike away from the axes and leave those two to me. Brill, stay behind us and shoot.'], ['Brill', 'Staying behind is the part I am best at.']],
    [['Hobb', 'They mean to burn the mill! Without it nobody downriver eats this winter.'], ['Ione', 'I have bandages and bad tea. Stand next to me if you are hurt.'], ['Wren', 'Hold the mill until the river folk get here. Six turns. Do not let one of them stand on that doorstep.']],
    [['Odo', 'Fog like this, I could walk the fen blindfold. It is the Tollmen in it that worry me.'], ['Kes', 'My heron sees further than you do. I will scout ahead.'], ['Wren', 'Get Odo to the jetty. If the ferryman is lost, so is the ferry.']],
    [['Dace', 'The tollbridge. One gate, two walls, and every coin they have squeezed out of us behind it.'], ['Marl', 'Walls stop arrows. They do not stop lamp-fire, if I can see my mark.'], ['Wren', 'I only have to reach the gate. Clear me a road.']],
    [['Sedge', 'They burnt the granary last night. They are still in there, laughing.'], ['Burr', 'Let them come out past me, then. Slowly, if they like. I am not quick.'], ['Wren', 'More will come up the east road. Finish these before they do.']],
    [['Wren', 'Osk! Come down and count your tolls!'], ['Osk', 'A ferry girl and her reed-cutters. You have walked a long way to pay what you owe.'], ['Wren', 'Leave the rest if you must. When the Baron falls, they all go home.']],
  ],
  after: [
    [['Tam', 'They ran. They actually ran.'], ['Wren', 'They will come back with friends. So will we.']],
    [['Hobb', 'The wheel is still turning. Hear that?'], ['Ione', 'Sit down, all of you. Tea. It is bad, but it is hot.']],
    [['Odo', 'The jetty. Never thought I would be glad to see those rotten planks.'], ['Kes', 'The ferry runs tonight. Free, as ever.']],
    [['Dace', 'The gate is ours. Look at the chain: half the Reedmarch paid for that.'], ['Wren', 'Then half the Reedmarch gets it back.']],
    [['Burr', 'Is that all of them? I had only just got going.'], ['Sedge', 'One place left for them to hide. The keep.']],
    [['Osk', 'A ferry... all this, for a ferry...'], ['Wren', 'For a FREE ferry. Go home, Baron.']],
  ],
  ending: [
    ['', 'The Tollmen went back up into the hills, and the chain across the ferry road was cut up for boat hooks.'],
    ['', 'Wren keeps the ferry now. It has still never charged a coin.'],
  ],
};
