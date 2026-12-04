// =====================================================================
//  hollowlight-data.js: everything in "Hollowlight" that is a LIST
// ---------------------------------------------------------------------
//  Items, named synergies, creatures, bosses, floors and room shapes.
//  hollowlight.js saves each list as a .json file in the project
//  (data/items.json and so on), so in the CODE tab they are plain data
//  you can edit without touching any code. The manual in
//  docs/hollowlight.md is written from these same lists.
// =====================================================================

// ---- items ---------------------------------------------------------------
//  id      the name the code and the save file use
//  icon    which icon picture (tile 224 + icon)
//  tags    what kind of thing it is; named synergies look for TAGS, not ids
//  add     numbers added to the lamplighter's stats
//  mul     numbers the stats are multiplied by
//  gain    things handed over once, when you pick it up
//  on      what happens on an event: kill, hit, dodge, clear, hurt
//  active  for the items used with L: rooms to recharge, and what it does
export const ITEMS = [
  { id: 'nib', name: 'Brass Nib', icon: 0, tags: ['spark'], text: 'Sparks hit harder.', add: { dmg: 1 } },
  { id: 'wick', name: 'Long Wick', icon: 1, tags: ['spark'], text: 'Sparks fly further and faster.', mul: { range: 1.4, speed: 1.15 } },
  { id: 'flint', name: 'Quick Flint', icon: 2, tags: ['rapid'], text: 'Fire much faster, each spark a little weaker.', mul: { rate: 0.62, dmg: 0.75 } },
  { id: 'fat', name: 'Fat Candle', icon: 3, tags: ['big'], text: 'Big, slow, heavy sparks that shove.', add: { size: 2, knock: 0.6 }, mul: { dmg: 1.7, speed: 0.78, rate: 1.2 } },
  { id: 'needle', name: 'Needle Spark', icon: 4, tags: ['pierce'], text: 'Sparks pass through two creatures.', add: { pierce: 2 } },
  { id: 'rubber', name: 'Rubber Ember', icon: 5, tags: ['bounce'], text: 'Sparks bounce off walls twice.', add: { bounce: 2 }, mul: { range: 1.25 } },
  { id: 'fork', name: 'Forked Taper', icon: 6, tags: ['multi'], text: 'One more spark in every volley.', add: { shots: 1 }, mul: { dmg: 0.85 } },
  { id: 'seed', name: 'Splitting Seed', icon: 7, tags: ['split'], text: 'A spark that lands bursts into two smaller ones.', add: { split: 2 } },
  { id: 'compass', name: 'Moth Compass', icon: 8, tags: ['homing'], text: 'Sparks curve toward creatures.', add: { homing: 0.07 } },
  { id: 'tinder', name: 'Tinderbox', icon: 9, tags: ['fire'], text: 'Sparks set creatures alight.', add: { burn: 3 } },
  { id: 'frost', name: 'Frost Pane', icon: 10, tags: ['ice'], text: 'Sparks chill. Enough chill freezes solid.', add: { chill: 1 } },
  { id: 'thread', name: 'Copper Thread', icon: 11, tags: ['volt'], text: 'A hit arcs to two creatures nearby.', add: { chain: 2 } },
  { id: 'coal', name: 'Homesick Coal', icon: 12, tags: ['return'], text: 'Sparks fly back to you and can hit again.', add: { boomerang: 1 }, mul: { dmg: 1.1 } },
  { id: 'wax', name: 'Dripping Wax', icon: 13, tags: ['trail'], text: 'Sparks leave hot drips on the floor.', add: { trail: 1 } },
  { id: 'halo', name: 'Halo Motes', icon: 14, tags: ['orbit'], text: 'Two motes circle you, burning what they touch and eating shots.', add: { orbit: 2 } },
  { id: 'pheart', name: 'Pendulum Heart', icon: 15, tags: ['heart'], text: 'One more heart.', gain: { maxHp: 1, hp: 1 } },
  { id: 'boots', name: 'Oiled Boots', icon: 16, tags: ['dodge'], text: 'Walk faster, roll again sooner.', mul: { move: 1.15, dodgeCd: 0.7 } },
  { id: 'cloak', name: 'Cinder Cloak', icon: 17, tags: ['dodge'], text: 'Rolling throws a ring of sparks.', on: { dodge: [{ do: 'nova', n: 6, dmg: 0.6 }] } },
  { id: 'glow', name: 'Afterglow', icon: 18, tags: ['dodge'], text: 'After a roll you fire in a rush for a moment.', on: { dodge: [{ do: 'rush', frames: 100 }] } },
  { id: 'bellows', name: 'Bellows', icon: 19, tags: ['kill'], text: 'Creatures pop into a ring of sparks.', on: { kill: [{ do: 'nova', n: 5, dmg: 0.5 }] } },
  { id: 'purse', name: "Gleaner's Purse", icon: 20, tags: ['coin'], text: 'More coins, pulled in from further away.', add: { magnet: 40 }, on: { kill: [{ do: 'coin', chance: 0.35 }] } },
  { id: 'snack', name: 'Ember Snack', icon: 21, tags: ['kill', 'heart'], text: 'Now and then a creature drops a heart.', on: { kill: [{ do: 'heart', chance: 0.07 }] } },
  { id: 'keg', name: 'Powder Keg', icon: 22, tags: ['blast'], text: 'Creatures blow up when they pop.', on: { kill: [{ do: 'blast', r: 24, dmg: 1.2 }] } },
  { id: 'vesper', name: 'Vesper Bell', icon: 23, tags: ['chime'], text: 'Clearing a room mends a heart, or pays 2 coins if you are whole.', on: { clear: [{ do: 'mend' }] } },
  { id: 'glass', name: 'Glass Bell', icon: 24, tags: ['ward'], text: 'Clearing a room gives a shield that soaks one hit.', on: { clear: [{ do: 'shield' }] } },
  { id: 'thistle', name: 'Spite Thistle', icon: 25, tags: ['hurt'], text: 'Getting hurt bursts into sparks, and you stay safe longer.', add: { iframes: 30 }, on: { hurt: [{ do: 'nova', n: 10, dmg: 1 }] } },
  { id: 'cog', name: 'Lucky Cog', icon: 26, tags: ['crit'], text: 'Some sparks hit for more than double.', add: { crit: 0.15 } },
  { id: 'rear', name: 'Rear Lantern', icon: 27, tags: ['multi'], text: 'A spark also fires behind you.', add: { back: 1 } },
  { id: 'satchel', name: 'Bomb Satchel', icon: 28, tags: ['blast'], text: 'Three sparkpots now, bigger bangs, and sometimes a spare.', gain: { bombs: 3 }, add: { bombR: 8, bombDmg: 10 }, on: { clear: [{ do: 'bomb', chance: 0.3 }] } },
  { id: 'wool', name: 'Static Wool', icon: 34, tags: ['volt'], text: 'A hit sometimes stuns.', on: { hit: [{ do: 'stun', chance: 0.12, frames: 45 }] } },
  // the four active items: you hold one at a time and use it with L
  { id: 'sun', name: 'Pocket Sun', icon: 29, tags: ['active'], text: 'USE: scorch every creature and wipe their shots.', active: { charge: 3, do: 'sun' } },
  { id: 'key', name: 'Windup Key', icon: 30, tags: ['active'], text: 'USE: everything but you runs slow for four seconds.', active: { charge: 3, do: 'slow' } },
  { id: 'kettle', name: 'Tin Kettle', icon: 31, tags: ['active'], text: 'USE: a cup of tea mends one heart.', active: { charge: 4, do: 'tea' } },
  { id: 'jar', name: 'Moth Jar', icon: 32, tags: ['active'], text: 'USE: six moths chase down creatures.', active: { charge: 2, do: 'moths' } },
];

// ---- named synergies: hold items with BOTH tags and something new happens ----
export const SYNERGIES = [
  { id: 'steam', name: 'Steam Burst', needs: ['fire', 'ice'], text: 'A creature both burning and chilled bursts into scalding steam.' },
  { id: 'wildfire', name: 'Wildfire', needs: ['fire', 'blast'], text: 'Burning creatures explode when they pop, and the blast spreads the fire.' },
  { id: 'shatter', name: 'Shatter', needs: ['ice', 'big'], text: 'Hitting a frozen creature does triple damage and throws six ice shards.' },
  { id: 'storm', name: 'Storm Halo', needs: ['orbit', 'volt'], text: 'Your motes zap the nearest creature again and again.' },
  { id: 'pinball', name: 'Pinball', needs: ['bounce', 'pierce'], text: 'Every bounce makes a spark stronger and lets it pierce afresh.' },
  { id: 'swarm', name: 'Swarm', needs: ['homing', 'split'], text: 'Split sparks keep their full strength and hunt hard.' },
  { id: 'comet', name: 'Comet', needs: ['return', 'trail'], text: 'Returning sparks drip twice as much, and catching one starts a rush.' },
  { id: 'volley', name: 'Clockwork Volley', needs: ['rapid', 'multi'], text: 'Every fifth volley also fires a ring of eight.' },
  { id: 'choir', name: 'Bell Choir', needs: ['chime', 'ward'], text: 'When your shield breaks it rings: a wave of sparks, and every creature is stunned.' },
];

// ---- creatures ---------------------------------------------------------------
//  hp, r (size of its body), spd (pixels a frame), mass (how hard it is to shove),
//  coins (most it can drop). tell / beat are for the manual.
export const ENEMIES = [
  { id: 'dust', name: 'Dustmote', tile: 160, pal: 3, hp: 6, r: 5, spd: 0.5, mass: 1, coins: 1, role: 'chaser',
    tell: 'Stops and squashes flat for a third of a second.', beat: 'It then hops in a straight line. Step sideways, shoot it while it waddles.' },
  { id: 'ratchet', name: 'Ratchet', tile: 162, pal: 4, hp: 14, r: 6, spd: 0.4, mass: 2, coins: 2, role: 'charger',
    tell: 'Stops, shakes, and a dotted line shows where it will dash.', beat: 'Get off the line. It is dizzy for a second after hitting a wall: that is your opening.' },
  { id: 'sentry', name: 'Candle Sentry', tile: 164, pal: 5, hp: 12, r: 5, spd: 0, mass: 99, coins: 2, role: 'turret',
    tell: 'Its flame swells and glows orange for half a second.', beat: 'It never moves. Fight from behind a pillar, or simply keep walking across its aim.' },
  { id: 'gloop', name: 'Gloop', tile: 166, pal: 5, hp: 12, r: 6, spd: 1.3, mass: 1.5, coins: 2, role: 'splitter',
    tell: 'Squashes down before every hop.', beat: 'It splits into two quick Glooplets. Pop it far from you, then mop up.' },
  { id: 'warden', name: 'Tin Warden', tile: 168, pal: 4, hp: 18, r: 6, spd: 0.38, mass: 3, coins: 3, role: 'shield-bearer',
    tell: 'Lifts its lid and glows before a short bash.', beat: 'Sparks ping off the lid. It turns slowly: roll past it and shoot its back, or use blasts, drips, motes and arcs, which ignore the lid.' },
  { id: 'nest', name: 'Cuckoo Nest', tile: 170, pal: 4, hp: 22, r: 6, spd: 0, mass: 99, coins: 3, role: 'spawner',
    tell: 'Rattles for most of a second before a Dustmote hops out.', beat: 'Break the nest first. It keeps at most three Dustmotes out.' },
  { id: 'wisp', name: 'Blink Wisp', tile: 172, pal: 6, hp: 10, r: 5, spd: 0.3, mass: 1, coins: 2, role: 'teleporter',
    tell: 'A ring marks where it will appear; it glows, then fires four ways.', beat: 'Stand diagonal to the ring (or straight on, every other time) and shoot it as it lands.' },
  { id: 'sootpot', name: 'Sootpot', tile: 174, pal: 3, hp: 12, r: 6, spd: 0.45, mass: 1.5, coins: 2, role: 'bomber',
    tell: 'Puffs up, then a red circle shows where its ember will land.', beat: 'Walk out of the circle. It backs away from you, so corner it.' },
  { id: 'bob', name: 'Tick and Tock', tile: 176, pal: 4, hp: 10, r: 5, spd: 0.34, mass: 2, coins: 2, role: 'orbiting pair',
    tell: 'Both bobs glow and pull in tight before swinging out wide.', beat: 'Back off when they glow. Pop one and the other comes hopping at you alone.' },
  { id: 'moth', name: 'Lampmoth', tile: 178, pal: 5, hp: 7, r: 5, spd: 0.7, mass: 0.8, coins: 1, role: 'flyer', fly: true,
    tell: 'Hovers still and glows before a fan of three shots.', beat: 'It flies over pits. The fan is slow: slip between two shots.' },
  { id: 'jack', name: 'Spring Jack', tile: 180, pal: 3, hp: 12, r: 6, spd: 0, mass: 2, coins: 2, role: 'jumper',
    tell: 'Crouches, then leaps: a red circle marks the landing.', beat: 'Leave the circle and stand between the ring of shots it throws on landing.' },
];

export const BOSSES = [
  { id: 'cuckoo', name: 'The Grand Cuckoo', tile: 288, pal: 12, hp: 230, r: 12, mass: 99,
    tell: 'Crouches before a leap (a red circle marks the landing). Opens wide and glows before feather fans.',
    beat: 'Leave the circle, then stand between the ring shots. Phase 2 calls Dustmotes and leaps twice.' },
  { id: 'regent', name: 'The Wax Regent', tile: 292, pal: 5, hp: 330, r: 12, mass: 99,
    tell: 'Its flame flares before a spiral. Red circles mark lobbed wax. A dotted line marks its dash.',
    beat: 'Walk WITH the spiral arms. In phase 2 the spiral reverses after a pause and it dashes, leaving hot wax.' },
  { id: 'escapement', name: 'The Escapement', tile: 296, pal: 4, hp: 440, r: 13, mass: 99,
    tell: 'The hammer arms glow and slow before they reverse. It glows before bursts, and a dotted line marks its roll.',
    beat: 'Circle with the arms, or wait at the far sides where they cannot reach. Phase 2 adds rings with gaps.' },
  { id: 'hour', name: 'The Hollow Hour', tile: 300, pal: 14, hp: 600, r: 13, mass: 99,
    tell: 'Thin red lines show where the clock hands will strike. Red circles are chimes. A ring marks where it will appear.',
    beat: 'Step off the lines, keep walking through chimes, and slip through ring gaps. Three phases, each quicker.' },
];

// ---- floors -----------------------------------------------------------------
//  rooms   how many ordinary rooms (the start room is one of them)
//  extra   'shop' or 'shrine'
//  hpMul   creatures are this much tougher; shotMul: their shots this much faster
//  mood    the 15 colours palette 1 is repainted with (slot 1 first)
//  waves   the authored encounters: one is picked for each fighting room
export const FLOORS = [
  { name: 'The Bell Loft', song: 'loft', rooms: 7, extra: 'shop', boss: 'cuckoo', hpMul: 1, shotMul: 1,
    mood: ['#120d14', '#2a1c22', '#3b2830', '#4a3028', '#6b4636', '#9a6b48', '#3a2a2c', '#4b3836', '#5c4640', '#0a0810', '#241a20', '#5a3a22', '#8a5c30', '#e0b050', '#ffd870'],
    waves: [{ dust: 3 }, { dust: 4 }, { dust: 2, sentry: 1 }, { ratchet: 2 }, { gloop: 2 }, { moth: 3 }, { dust: 2, ratchet: 1 },
      { nest: 1, dust: 1 }, { sentry: 2, moth: 1 }, { gloop: 1, moth: 2 }] },
  { name: 'The Gearworks', song: 'gears', rooms: 8, extra: 'shrine', boss: 'regent', hpMul: 1.35, shotMul: 1.08,
    mood: ['#0c1214', '#16282a', '#1f3a3a', '#1f4640', '#2e6a5c', '#58a088', '#1c2c30', '#263a3c', '#32494a', '#060c0e', '#142022', '#4a3a22', '#80602c', '#e0b050', '#9af0d0'],
    waves: [{ warden: 1, dust: 3 }, { sootpot: 2, dust: 2 }, { jack: 2, moth: 2 }, { wisp: 2, ratchet: 1 }, { ratchet: 3 }, { nest: 1, sentry: 2 },
      { gloop: 3 }, { warden: 2, moth: 2 }, { sootpot: 1, jack: 1, sentry: 1 }, { wisp: 1, gloop: 2 }, { moth: 4, sentry: 1 }] },
  { name: 'The Pendulum Vault', song: 'vault', rooms: 9, extra: 'shop', boss: 'escapement', hpMul: 1.75, shotMul: 1.15,
    mood: ['#0e0c1a', '#1e1a36', '#2c2650', '#3a2c62', '#5a4490', '#8c70c8', '#221e38', '#2e2a4a', '#3c3860', '#07060f', '#18142a', '#40305a', '#6a50a0', '#e0b050', '#c8b0ff'],
    waves: [{ bob: 1, dust: 3 }, { bob: 2 }, { warden: 2, sootpot: 1 }, { wisp: 3 }, { jack: 2, ratchet: 2 }, { nest: 2, moth: 2 }, { sentry: 3, wisp: 1 },
      { gloop: 3, sootpot: 1 }, { bob: 1, wisp: 1, moth: 2 }, { warden: 1, jack: 1, sentry: 2 }, { ratchet: 3, moth: 2 }] },
  { name: 'The Hollow Hour', song: 'hour', rooms: 4, extra: 'shrine', boss: 'hour', hpMul: 2.1, shotMul: 1.2,
    mood: ['#0a0608', '#1c0c14', '#2e1220', '#4a1626', '#7a2434', '#c05048', '#18101a', '#221624', '#2e1e30', '#040204', '#140a10', '#4a3018', '#8a6020', '#ffd060', '#ffe9a0'],
    waves: [{ bob: 2, wisp: 1 }, { warden: 2, sentry: 2 }, { jack: 3, sootpot: 1 }, { wisp: 2, ratchet: 2 }, { nest: 2, gloop: 2 }, { bob: 1, warden: 1, moth: 3 }] },
];

// ---- room shapes -----------------------------------------------------------
//  13 x 8 squares of 16 pixels:  . floor   # pillar (stops everything)   o pit (stops feet only)
//  The squares in front of the four doors must stay floor: (6,0) (6,7) (0,3) (0,4) (12,3) (12,4).
export const ROOMS = [
  { name: 'open', rows: ['.............', '.............', '.............', '.............', '.............', '.............', '.............', '.............'] },
  { name: 'four posts', rows: ['.............', '..#.......#..', '.............', '.............', '.............', '.............', '..#.......#..', '.............'] },
  { name: 'long tables', rows: ['.............', '.............', '...ooooooo...', '.............', '.............', '...ooooooo...', '.............', '.............'] },
  { name: 'colonnade', rows: ['.............', '.#..#...#..#.', '.............', '.............', '.............', '.............', '.#..#...#..#.', '.............'] },
  { name: 'moat', rows: ['.............', '.ooooo.ooooo.', '.o.........o.', '.............', '.............', '.o.........o.', '.ooooo.ooooo.', '.............'] },
  { name: 'cross', rows: ['.............', '......#......', '......#......', '..##.....##..', '..##.....##..', '......#......', '......#......', '.............'] },
  { name: 'corners', rows: ['##.........##', '#...........#', '.............', '.............', '.............', '.............', '#...........#', '##.........##'] },
  { name: 'islands', rows: ['.............', '.oo.......oo.', '.oo..###..oo.', '.............', '.............', '.oo..###..oo.', '.oo.......oo.', '.............'] },
  { name: 'zigzag', rows: ['.............', '..###........', '........###..', '.............', '.............', '..###........', '........###..', '.............'] },
  { name: 'gear pit', rows: ['.............', '.............', '....ooooo....', '...ooooooo...', '...ooooooo...', '....ooooo....', '.............', '.............'] },
  { name: 'pews', rows: ['.............', '..#..#.#..#..', '.............', '..#..#.#..#..', '..#..#.#..#..', '.............', '..#..#.#..#..', '.............'] },
  { name: 'diamond', rows: ['.............', '......o......', '....o...o....', '..#.......#..', '..#.......#..', '....o...o....', '......o......', '.............'] },
  { name: 'gateposts', rows: ['....#...#....', '....#...#....', '.............', '.............', '.............', '.............', '....#...#....', '....#...#....'] },
  { name: 'pit corners', rows: ['ooo.......ooo', 'oo.........oo', '.............', '.....#.#.....', '.....#.#.....', '.............', 'oo.........oo', 'ooo.......ooo'] },
  { name: 'checker', rows: ['.............', '..#...o...#..', '.............', '....o...o....', '....o...o....', '.............', '..#...o...#..', '.............'] },
  { name: 'bridges', rows: ['.ooooo.ooooo.', '.ooooo.ooooo.', '.............', '.............', '.............', '.............', '.ooooo.ooooo.', '.ooooo.ooooo.'] },
];
