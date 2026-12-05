// =====================================================================
//  garrison-data.js: everything in "Tidewatch" that is a LIST or a NUMBER
// ---------------------------------------------------------------------
//  Towers, creatures, maps, waves and the money rules. garrison.js saves
//  each as a .json file in the project (data/towers.json and so on), so
//  in the CODE tab they are plain data you can edit without touching any
//  code. The manual in docs/garrison.md and the balance table in
//  docs/tutorial-garrison.md are written from these same lists.
// =====================================================================

// ---- towers ----------------------------------------------------------------
//  kind    how it attacks: "shot" (a thing that flies and must be aimed ahead),
//          "beam" (hits at once), "pulse" (everything in range), "none" (a wall)
//  tiers   level 1 and level 2: each is the WHOLE set of numbers at that level
//  paths   the two level 3 choices
//  In a tier: cost (to build, or to upgrade to it), dmg, rate (ticks between
//  attacks, 60 ticks = 1 second at normal speed), range (pixels), speed (of
//  the shot, pixels a tick), splash (radius), air / ground (what it can hit),
//  pierce (ignores armour), effects (see effects.js).
const BOTH = { air: true, ground: true };
export const TOWERS = [
  { id: 'sling', name: 'Pebble Sling', tile: 128, kind: 'shot', shot: 3, blurb: 'CHEAP AND QUICK. HITS FLYERS.',
    tiers: [
      { name: 'Pebble Sling', cost: 20, dmg: 5, rate: 28, range: 38, speed: 3.2, ...BOTH },
      { name: 'Sling II', cost: 25, dmg: 9, rate: 24, range: 42, speed: 3.4, ...BOTH },
    ],
    paths: [
      { name: 'Twin Sling', cost: 60, dmg: 9, rate: 10, range: 44, speed: 3.6, ...BOTH, note: 'VERY FAST. POPS BUBBLES.' },
      { name: 'Long Shot', cost: 60, dmg: 26, rate: 26, range: 66, speed: 4.5, ...BOTH, note: 'HITS HARD FROM FAR AWAY.' },
    ] },
  { id: 'mortar', name: 'Urchin Mortar', tile: 130, kind: 'shot', shot: 13, blurb: 'SLOW BLAST HITS CROWDS. NO AIR.',
    tiers: [
      { name: 'Urchin Mortar', cost: 45, dmg: 9, rate: 80, range: 50, speed: 1.7, splash: 15, ground: true },
      { name: 'Mortar II', cost: 45, dmg: 16, rate: 74, range: 54, speed: 1.8, splash: 17, ground: true },
    ],
    paths: [
      { name: 'Big Bertha', cost: 110, dmg: 40, rate: 84, range: 60, speed: 1.9, splash: 23, ground: true, note: 'A HUGE BLAST.' },
      { name: 'Tar Pot', cost: 90, dmg: 18, rate: 66, range: 56, speed: 1.9, splash: 20, ground: true, note: 'THE BLAST ALSO SLOWS.',
        effects: [{ type: 'slow', mul: 0.55, ticks: 100 }] },
    ] },
  { id: 'kelp', name: 'Kelp Snare', tile: 132, kind: 'pulse', shot: 7, blurb: 'NO DAMAGE. SLOWS ALL WHO PASS.',
    tiers: [
      { name: 'Kelp Snare', cost: 30, dmg: 0, rate: 40, range: 27, ...BOTH, effects: [{ type: 'slow', mul: 0.6, ticks: 60 }] },
      { name: 'Snare II', cost: 30, dmg: 0, rate: 40, range: 31, ...BOTH, effects: [{ type: 'slow', mul: 0.5, ticks: 70 }] },
    ],
    paths: [
      { name: 'Tangle', cost: 70, dmg: 0, rate: 40, range: 34, ...BOTH, note: 'THEY BARELY MOVE.', effects: [{ type: 'slow', mul: 0.32, ticks: 80 }] },
      { name: 'Stinging Kelp', cost: 70, dmg: 4, rate: 30, range: 33, ...BOTH, pierce: true, note: 'SLOWS AND STINGS THROUGH ARMOUR.',
        effects: [{ type: 'slow', mul: 0.5, ticks: 70 }] },
    ] },
  { id: 'anemone', name: 'Anemone', tile: 134, kind: 'shot', shot: 10, blurb: 'POISON SEEPS THROUGH ARMOUR.',
    tiers: [
      { name: 'Anemone', cost: 35, dmg: 1, rate: 50, range: 40, speed: 2.8, ground: true, effects: [{ type: 'dot', dmg: 3, every: 20, ticks: 180 }] },
      { name: 'Anemone II', cost: 35, dmg: 1, rate: 44, range: 44, speed: 3, ground: true, effects: [{ type: 'dot', dmg: 5, every: 20, ticks: 200 }] },
    ],
    paths: [
      { name: 'Venom', cost: 80, dmg: 2, rate: 40, range: 48, speed: 3.2, ground: true, note: 'ONE STRONG, LASTING POISON.',
        effects: [{ type: 'dot', dmg: 12, every: 20, ticks: 260 }] },
      { name: 'Spore Cloud', cost: 80, dmg: 1, rate: 50, range: 46, speed: 2.6, splash: 16, ...BOTH, note: 'POISONS A WHOLE CROWD. FLYERS TOO.',
        effects: [{ type: 'dot', dmg: 6, every: 20, ticks: 200 }] },
    ] },
  { id: 'lamp', name: 'Lighthouse', tile: 136, kind: 'beam', shot: 6, blurb: 'FAR, HEAVY BEAM. CUTS ARMOUR.',
    tiers: [
      { name: 'Lighthouse', cost: 70, dmg: 30, rate: 110, range: 62, ...BOTH, pierce: true },
      { name: 'Lighthouse II', cost: 60, dmg: 52, rate: 104, range: 68, ...BOTH, pierce: true },
    ],
    paths: [
      { name: 'Focus Lens', cost: 130, dmg: 170, rate: 130, range: 90, ...BOTH, pierce: true, note: 'ONE ENORMOUS HIT. FOR KINGS.' },
      { name: 'Sweeping Beam', cost: 120, dmg: 46, rate: 40, range: 70, ...BOTH, pierce: true, note: 'FIRES NEARLY THREE TIMES AS OFTEN.' },
    ] },
  { id: 'wood', name: 'Driftwood', tile: 138, kind: 'none', shot: 0, blurb: 'ONLY BLOCKS. BUILD A MAZE.',
    tiers: [{ name: 'Driftwood', cost: 5, dmg: 0, rate: 0, range: 0 }] },
];

// ---- creatures -------------------------------------------------------------
//  hp       before the wave's multiplier        spd     pixels a tick
//  bounty   shells for popping it               lives   what it costs you if it gets in
//  r        how big a target it is (pixels)     threat  what it "costs" when endless mode shops for a wave
//  armour   taken off every hit (never below 1) shield  bubbles: each soaks one whole hit
//  fly      goes straight over the maze         split   what comes out when it pops
//  heal     mends the creatures around it
export const CREEPS = [
  { id: 'crab', name: 'Scuttler', tip: 'PLAIN AND STEADY.', anim: 'scuttler', size: 2, mini: 16, hp: 20, spd: 0.36, bounty: 3, lives: 1, r: 5, threat: 4,
    text: 'Plain and steady. Anything stops it.' },
  { id: 'flea', name: 'Sand Flea', tip: 'FAST BUT WEAK.', anim: 'flea', size: 1, mini: 256, hp: 8, spd: 0.8, bounty: 2, lives: 1, r: 3, threat: 3,
    text: 'Fast and weak. Slow it down, or use quick towers.' },
  { id: 'hermit', name: 'Hermit', tip: 'ARMOURED: USE BIG HITS OR POISON.', anim: 'hermit', size: 2, mini: 17, hp: 44, spd: 0.25, bounty: 6, lives: 1, r: 6, armour: 4, threat: 8,
    text: 'Armour takes 4 off every hit. Use big hits, poison or the lighthouse.' },
  { id: 'gull', name: 'Gull', tip: 'FLIES STRAIGHT OVER YOUR MAZE.', anim: 'gull', size: 2, mini: 18, hp: 18, spd: 0.5, bounty: 4, lives: 1, r: 5, fly: true, threat: 6,
    text: 'Flies straight to the castle, over your maze. Mortars cannot reach it.' },
  { id: 'jelly', name: 'Jelly', tip: 'POPS INTO THREE SMALL ONES.', anim: 'jelly', size: 2, mini: 258, hp: 36, spd: 0.3, bounty: 4, lives: 2, r: 6, threat: 8,
    split: { kind: 'jellet', n: 3 }, text: 'Pops into three quick jellets. Splash damage tidies up.' },
  { id: 'jellet', name: 'Jellet', tip: '', anim: 'jellet', size: 1, mini: 258, hp: 9, spd: 0.55, bounty: 1, lives: 1, r: 3, threat: 0, child: true,
    text: 'What a jelly leaves behind.' },
  { id: 'nurse', name: 'Nurse Shrimp', tip: 'HEALS ITS FRIENDS. POP IT FIRST.', anim: 'nurse', size: 2, mini: 19, hp: 30, spd: 0.34, bounty: 7, lives: 1, r: 5, threat: 9,
    heal: { r: 28, pct: 0.07, every: 45 }, text: 'Mends everything near it. Aim for the STRONG or pop it first.' },
  { id: 'clam', name: 'Bubble Clam', tip: 'BUBBLES SOAK WHOLE HITS: USE QUICK TOWERS.', anim: 'clam', size: 2, mini: 20, hp: 28, spd: 0.32, bounty: 7, lives: 1, r: 6, shield: 4, threat: 9,
    text: 'Four bubbles, each soaks one whole hit. Many small hits beat one big one.' },
  { id: 'king', name: 'King Crab', tip: 'HUGE. COSTS TEN LIVES.', anim: 'king', size: 3, mini: 21, hp: 520, spd: 0.17, bounty: 60, lives: 10, r: 9, armour: 2, boss: true, threat: 90,
    text: 'Enormous, armoured, and worth ten lives. Poison and the Focus Lens.' },
];

// ---- maps ------------------------------------------------------------------
//  15 x 8 squares.   .  sand: walk and build      =  wet road: walk only
//                    ^  dune: build only          #  rock: neither
//                    S  a burrow (way in)         G  the castle (way out)
export const MAPS = [
  { id: 'sands', name: 'Open Sands', shells: 120, text: 'NO ROAD AT ALL: BUILD THE MAZE YOURSELF.',
    rows: [
      '...............',
      '.....#.........',
      '...............',
      'S..............',
      '..............G',
      '.........#.....',
      '...............',
      '...............',
    ] },
  { id: 'canal', name: 'Crab Canal', shells: 100, text: 'A FIXED ROAD. EVERY BUILDING SPOT COUNTS.',
    rows: [
      '^^^^^^^^^^^^^^^',
      'S====^^^=====^^',
      '^^^^=^#^=^^^=^^',
      '^^#^=^^^=^^^=^^',
      '^^^^=^^^=^#^=^^',
      '^^^^=====^^^=^^',
      '^^^^^^^^^^^^==G',
      '^^^^^^^^^^^^^^^',
    ] },
  { id: 'inlets', name: 'Twin Inlets', shells: 130, text: 'TWO WAYS IN. WATCH BOTH, OR JOIN THEM UP.',
    rows: [
      '...............',
      'S......#.......',
      '.......#.......',
      '....##.....#...',
      '....##.....#..G',
      '.......#.......',
      'S......#.......',
      '...............',
    ] },
];

// ---- waves -----------------------------------------------------------------
//  Written short here: "crab*8/40@120" is 8 scuttlers, one every 40 ticks,
//  the first after 120 ticks. garrison.js turns each into
//  { "kind": "crab", "n": 8, "gap": 40, "delay": 120 } for data/waves.json.
//  On a map with two burrows the groups take turns: the first group uses
//  burrow 0, the second burrow 1, and so on (or say :0 / :1 at the end).
const WAVES = {
  sands: [
    'crab*6/50',
    'crab*10/40',
    'crab*6/40 flea*6/22@240',
    'flea*14/18',
    'hermit*4/70 crab*8/40@120',
    'gull*6/45 crab*8/40@200',
    'jelly*5/70 flea*10/18@300',
    'hermit*6/60 gull*6/40@200',
    'nurse*3/120 crab*14/30',
    'king*1/1 crab*10/40@120',
    'clam*6/60 flea*12/16@200',
    'jelly*8/50 nurse*2/200@100',
    'gull*14/28 hermit*6/60',
    'clam*8/45 crab*16/24@100',
    'hermit*10/40 nurse*4/100@60 flea*16/14@500',
    'jelly*10/40 gull*10/30@200',
    'clam*10/40 hermit*8/50@150 nurse*3/150@200',
    'flea*30/10 gull*12/26@150 crab*20/22@400',
    'jelly*12/36 clam*10/40@100 hermit*10/44@300 nurse*4/120@200',
    'king*2/400 clam*8/50@100 gull*12/30@300 hermit*10/40@500',
  ],
  canal: [
    'crab*6/50',
    'crab*8/36 flea*4/24@320',
    'flea*12/20',
    'crab*12/30 hermit*2/90@200',
    'gull*5/50 crab*8/40@120',
    'hermit*6/60 flea*8/20@260',
    'jelly*5/64 crab*8/36@240',
    'clam*4/70 gull*6/40@160',
    'nurse*3/110 hermit*6/50@40',
    'king*1/1 flea*14/20@200',
    'jelly*8/48 gull*8/36@220',
    'clam*8/50 crab*14/26@140',
    'hermit*10/44 nurse*3/140@80',
    'gull*16/26 flea*16/14@200',
    'jelly*10/40 clam*6/60@120',
    'hermit*12/38 nurse*4/100@60 gull*8/40@400',
    'flea*36/9 crab*20/22@260',
    'clam*12/36 jelly*8/50@120 nurse*3/160@200',
    'hermit*14/34 gull*14/26@200 clam*8/44@420 nurse*4/110@300',
    'king*2/360 jelly*10/40@120 gull*12/30@340 clam*10/40@560',
  ],
  inlets: [
    'crab*5/50 crab*5/50@60',
    'crab*8/40 flea*6/24@200',
    'flea*8/20 flea*8/20@120',
    'hermit*3/80 crab*10/36@60',
    'crab*10/34 gull*5/50@200',
    'jelly*3/80 jelly*3/80@40',
    'hermit*5/60 flea*12/18@160',
    'clam*4/70 gull*6/44@120',
    'nurse*2/160 crab*12/30@40 nurse*2/160@200:0',
    'king*1/1 crab*12/36@160',
    'gull*8/36 gull*8/36@80',
    'clam*6/56 jelly*6/56@100',
    'hermit*8/50 hermit*8/50@40 nurse*3/150@120',
    'flea*20/12 crab*16/26@120 gull*8/34@320',
    'jelly*8/44 clam*8/44@80',
    'hermit*10/40 gull*12/28@160 nurse*4/110@80:0',
    'clam*10/40 flea*24/10@200 clam*6/50@300:1',
    'jelly*10/38 hermit*10/40@100 gull*10/30@360',
    'clam*10/40 jelly*10/40@80 nurse*4/120@160 hermit*10/40@240',
    'king*1/1 king*1/1@240 gull*12/30@200 clam*10/44@420 hermit*10/40@520',
  ],
};

// one group of text -> one object
function group(text) {
  const m = /^(\w+)\*(\d+)\/(\d+)(?:@(\d+))?(?::(\d))?$/.exec(text);
  if (!m) throw new Error(`garrison: cannot read the wave group "${text}"`);
  const g = { kind: m[1], n: +m[2], gap: +m[3] };
  if (m[4]) g.delay = +m[4];
  if (m[5]) g.lane = +m[5];
  return g;
}
export const wavesFor = (id) => WAVES[id].map((line) => line.split(/\s+/).map(group));
export const WAVE_IDS = Object.keys(WAVES);

// ---- the money rules and the difficulty curve ---------------------------------
//  Every number that decides how rich the player is and how tough a wave is.
//  The balance table in the tutorial is worked out from these.
export const ECONOMY = {
  lives: 20,
  sellBack: 0.7,          // selling gives back this share of everything spent on the tower
  clearBase: 10,          // shells for clearing a wave: clearBase + clearPerWave x wave number
  clearPerWave: 2,
  interest: 0.05,         // and this share of the shells you kept unspent...
  interestCap: 25,        // ...but never more than this
  hpGrowth: 1.13,        // each wave's creatures have this many times the hp of the wave before
  endlessGrowth: 1.07,    // after the last wave it grows this much faster again
  endlessBudget: 150,     // "threat" points endless mode has to spend on its first wave
  endlessStep: 14,        // and how many more for each wave after
};
