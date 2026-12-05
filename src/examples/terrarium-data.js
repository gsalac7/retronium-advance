// =====================================================================
//  terrarium-data.js: everything in "Moffhollow" that is a LIST
// ---------------------------------------------------------------------
//  Needs, traits, the things in the world and what they offer, the
//  step lists of every action, seasons, tools, name syllables and the
//  book of discoveries. terrarium.js saves each list as a .json file in
//  the project (data/needs.json and so on), so in the CODE tab they are
//  plain data you can edit without touching any code.
//
//  The order of NEEDS and TRAITS matters: creatures keep their needs and
//  traits as short lists of numbers in this order (see N and TR in state.js).
// =====================================================================

// ---- needs ------------------------------------------------------------
//  decay    how much of the need drains away each tick (1 = the whole bar)
//  power    the shape of its urgency curve: urgency = weight * (1 - level) ^ power
//  weight   how much it matters next to the others
//  trait    which personality trait makes it matter more (index into TRAITS, -1 = none)
//  icon     the thought-bubble picture (tile 32 + icon)
//  col      its colour in bars and in the brain view
export const NEEDS = [
  { id: 'food', name: 'Food', decay: 0.00066, power: 1.5, weight: 1.6, trait: 1, icon: 0, col: 4 },
  { id: 'rest', name: 'Rest', decay: 0.0006, power: 2, weight: 1.0, trait: 3, icon: 1, col: 10 },
  { id: 'warm', name: 'Warmth', decay: 0, power: 3, weight: 1.5, trait: -1, icon: 2, col: 5 },
  { id: 'company', name: 'Company', decay: 0.0008, power: 1.5, weight: 0.8, trait: 4, icon: 3, col: 12 },
  { id: 'play', name: 'Play', decay: 0.0007, power: 1.3, weight: 0.7, trait: 2, icon: 4, col: 6 },
  { id: 'wonder', name: 'Wonder', decay: 0.0004, power: 1.2, weight: 0.85, trait: 5, icon: 5, col: 9 },
];

// ---- traits: each is a number from 0 to 1, and 0.5 is "ordinary" -------
//  hi / lo   the word shown when the number is high or low
export const TRAITS = [
  { id: 'brave', hi: 'brave', lo: 'shy' },
  { id: 'greedy', hi: 'greedy', lo: 'dainty' },
  { id: 'playful', hi: 'playful', lo: 'solemn' },
  { id: 'lazy', hi: 'lazy', lo: 'busy' },
  { id: 'friendly', hi: 'friendly', lo: 'aloof' },
  { id: 'curious', hi: 'curious', lo: 'wary' },
];

// ---- the things in the world, and what they OFFER ("smart objects") ----
//  tile     its picture: the top-left tile of a 16x16 block
//  life     days it lasts (0 = until something removes it)
//  offers   what a moff can do with it:
//    act    which step list in ACTIONS to run
//    gives  how much of each need it fills (a minus number is a cost)
//    if     a condition word (see objects.js): fruit, warm, night, uses...
//    cap    how many moffs can use it at once
//    risk   how frightening it is (shy moffs keep away)
export const OBJECTS = [
  { id: 'bush', name: 'berry bush', tile: 96, life: 0, offers: [{ act: 'eat', gives: { food: 0.36 }, if: 'fruit', cap: 2 }] },
  { id: 'sapling', name: 'sapling', tile: 102, life: 0, offers: [] },
  { id: 'stone', name: 'warm stone', tile: 104, life: 0, offers: [{ act: 'bask', gives: { warm: 0.5, rest: 0.08 }, if: 'warm', cap: 3 }] },
  { id: 'burrow', name: 'burrow', tile: 106, life: 0, offers: [{ act: 'sleep', gives: { rest: 0.9, warm: 0.35 }, if: 'room', cap: 4 }] },
  { id: 'hum', name: 'the Hum', tile: 108, life: 2, offers: [{ act: 'poke', gives: { wonder: 0.8 }, risk: 0.8, cap: 1 }] },
  { id: 'toy', name: 'puffball', tile: 112, life: 0, uses: 40, offers: [{ act: 'bounce', gives: { play: 0.45 }, cap: 2 }] },
  { id: 'food', name: 'seed pile', tile: 114, life: 3, uses: 6, offers: [{ act: 'snack', gives: { food: 0.4 }, cap: 2 }] },
  { id: 'shroom', name: 'glowcap', tile: 116, life: 2, offers: [{ act: 'marvel', gives: { wonder: 0.4 }, if: 'night', cap: 3 }] },
  { id: 'flower', name: 'flower', tile: 118, life: 3, offers: [{ act: 'sniff', gives: { wonder: 0.2, play: 0.05 }, cap: 1 }] },
  { id: 'reed', name: 'reeds', tile: 120, life: 0, offers: [] },
  { id: 'egg', name: 'egg', tile: 122, life: 0, offers: [] },
  { id: 'star', name: 'star bit', tile: 124, life: 1, offers: [{ act: 'marvel', gives: { wonder: 0.5, warm: 0.1 }, cap: 3 }] },
];

// ---- actions: each is a LIST OF STEPS, run one after another ------------
//  ["go"]            walk to the target
//  ["ask"]           ask the other moff to join in (it may say no)
//  ["do", anim, n]   stay and play an animation for n ticks
//  ["fx", word]      something happens to the world (see effects.js)
//  ["gain"]          collect what the action gives
//  ["rest"]          stay asleep until rested
//  trait   the personality trait this action is an example of (petting or scolding nudges it)
//  icon    the thought bubble shown on the way there
export const ACTIONS = {
  eat: { trait: 1, icon: 0, steps: [['go'], ['do', 'eat', 46], ['fx', 'takeFruit'], ['gain']] },
  snack: { trait: 1, icon: 0, steps: [['go'], ['do', 'eat', 40], ['fx', 'useUp'], ['gain']] },
  graze: { trait: 1, icon: 6, steps: [['go'], ['do', 'eat', 36], ['fx', 'crop'], ['gain']] },
  bask: { trait: 3, icon: 2, steps: [['go'], ['do', 'sit', 110], ['gain']] },
  sleep: { trait: 3, icon: 1, steps: [['go'], ['fx', 'tuckIn'], ['rest'], ['fx', 'wake']] },
  nap: { trait: 3, icon: 1, steps: [['rest']] },
  bounce: { trait: 2, icon: 4, steps: [['go'], ['do', 'hop', 70], ['fx', 'useUp'], ['gain']] },
  paddle: { trait: 2, icon: 7, steps: [['go'], ['do', 'hop', 60], ['fx', 'splash'], ['gain']] },
  marvel: { trait: 5, icon: 5, steps: [['go'], ['do', 'look', 70], ['gain']] },
  sniff: { trait: 5, icon: 5, steps: [['go'], ['do', 'look', 44], ['gain']] },
  poke: { trait: 0, icon: 8, steps: [['go'], ['do', 'look', 50], ['fx', 'poke'], ['gain']] },
  wander: { trait: 5, icon: -1, steps: [['go'], ['do', 'idle', 24], ['gain']] },
  explore: { trait: 5, icon: 5, steps: [['go'], ['do', 'look', 36], ['gain']] },
  chat: { trait: 4, icon: 3, steps: [['go'], ['ask'], ['do', 'talk', 60], ['fx', 'bond'], ['gain']] },
  tag: { trait: 2, icon: 4, steps: [['go'], ['ask'], ['do', 'hop', 80], ['fx', 'bond'], ['gain']] },
  cuddle: { trait: 4, icon: 9, steps: [['go'], ['ask'], ['do', 'sit', 100], ['fx', 'bond'], ['gain']] },
  court: { trait: 4, icon: 9, steps: [['go'], ['ask'], ['do', 'talk', 80], ['fx', 'court'], ['gain']] },
  tease: { trait: 0, icon: 10, steps: [['go'], ['do', 'hop', 30], ['fx', 'squabble'], ['gain']] },
  tend: { trait: 4, icon: 9, steps: [['go'], ['do', 'talk', 40], ['fx', 'feed'], ['gain']] },
  listen: { trait: 5, icon: 5, steps: [['go'], ['do', 'sit', 80], ['gain']] },
  nest: { trait: 4, icon: 9, steps: [['go'], ['do', 'sit', 80], ['fx', 'layEgg'], ['gain']] },
  shoo: { trait: 0, icon: 10, steps: [['go'], ['fx', 'shoo'], ['gain']] },
  flee: { trait: -1, icon: 8, steps: [['go'], ['do', 'idle', 30]] },
  skywatch: { trait: 5, icon: 11, steps: [['do', 'look', 120], ['fx', 'stars'], ['gain']] },
  join: { trait: 4, icon: -1, steps: [['do', 'talk', 400]] },
};

// ---- seasons: two days each, eight days to a year -------------------------
//  grow    how fast clover grows       fruit   how fast bushes fruit
//  temp    how warm the air is (0-1)   rain    the chance that a new spell of weather is wet
//  tint    what the season does to the colours of the land: red, green, blue multipliers
export const SEASONS = [
  { id: 'spring', name: 'Budtime', grow: 1.0, fruit: 0.6, temp: 0.56, rain: 0.4, tint: [0.96, 1.04, 0.96] },
  { id: 'summer', name: 'Highsun', grow: 0.7, fruit: 1.0, temp: 0.74, rain: 0.2, tint: [1.06, 1.0, 0.86] },
  { id: 'autumn', name: 'Goldfall', grow: 0.35, fruit: 1.2, temp: 0.5, rain: 0.35, tint: [1.2, 0.92, 0.72] },
  { id: 'winter', name: 'Frost', grow: 0.04, fruit: 0, temp: 0.27, rain: 0.4, tint: [0.92, 1.0, 1.2] },
];

// ---- the player's tools -----------------------------------------------------
//  cost   energy spent per use      on   what it is used on: moff, land, sky
//  icon   tile 64 + icon
export const TOOLS = [
  { id: 'hand', name: 'Hand', cost: 0, on: 'moff', icon: 0, hint: 'Pick a moff to watch. Hold to carry it.' },
  { id: 'pet', name: 'Pet', cost: 2, on: 'moff', icon: 1, hint: 'Cheers a moff up. More of what it is doing.' },
  { id: 'scold', name: 'Scold', cost: 2, on: 'moff', icon: 2, hint: 'Less of what it is doing. It sulks.' },
  { id: 'meet', name: 'Introduce', cost: 4, on: 'moff', icon: 3, hint: 'Pick one moff, then another.' },
  { id: 'gift', name: 'Gift', cost: 5, on: 'moff', icon: 4, hint: 'A sweet berry for one moff.' },
  { id: 'bush', name: 'Plant bush', cost: 10, on: 'land', icon: 5, hint: 'A sapling. Berries in two days.' },
  { id: 'clover', name: 'Sow clover', cost: 3, on: 'land', icon: 6, hint: 'Fresh clover to graze on.' },
  { id: 'food', name: 'Seed pile', cost: 6, on: 'land', icon: 7, hint: 'Six meals, for anyone.' },
  { id: 'toy', name: 'Puffball', cost: 8, on: 'land', icon: 8, hint: 'Something to bounce on.' },
  { id: 'burrow', name: 'Burrow', cost: 14, on: 'land', icon: 9, hint: 'A dry bed for four.' },
  { id: 'stone', name: 'Warm stone', cost: 10, on: 'land', icon: 10, hint: 'Soaks up sun, gives it back.' },
  { id: 'remove', name: 'Dig up', cost: 2, on: 'land', icon: 11, hint: 'Removes the thing under the hand.' },
  { id: 'water', name: 'Paint water', cost: 2, on: 'land', icon: 12, hint: 'Turns ground into pond.' },
  { id: 'grass', name: 'Paint grass', cost: 2, on: 'land', icon: 13, hint: 'Turns anything into meadow.' },
  { id: 'sand', name: 'Paint sand', cost: 2, on: 'land', icon: 14, hint: 'Turns anything into shore.' },
  { id: 'rain', name: 'Call rain', cost: 18, on: 'sky', icon: 15, hint: 'Half a day of rain. Plants love it.' },
  { id: 'sun', name: 'Call sun', cost: 18, on: 'sky', icon: 16, hint: 'Clears the sky and warms the stones.' },
  { id: 'gust', name: 'Gust', cost: 6, on: 'land', icon: 17, hint: 'A puff of wind. Scatters seeds.' },
  { id: 'meteor', name: 'Star shower', cost: 30, on: 'sky', icon: 18, hint: 'Something to look up at.' },
  { id: 'hum', name: 'The Hum', cost: 20, on: 'land', icon: 19, hint: 'A strange thing. Who dares?' },
];

// ---- names are built from syllables: a start, sometimes a middle, an end ----
export const SYLLABLES = {
  start: ['Mo', 'Fi', 'Tu', 'Pa', 'Bim', 'Ol', 'Ne', 'Ru', 'Sa', 'Wim', 'Do', 'Ka', 'Li', 'Hu', 'Po', 'Ze', 'Ab', 'Gri', 'Nu', 'Ta', 'Ev', 'Yo'],
  mid: ['ba', 'li', 'mo', 'ni', 'ra', 'fo', 'du', 'pi', 'la', 'ko'],
  end: ['b', 'n', 'ff', 'p', 'sh', 'm', 'lo', 'bi', 'na', 'kin', 'dle', 'wick', 't', 'zo'],
};

// ---- the book of discoveries (things seen for the first time) and wishes ----
//  test   a word that book.js knows how to check
export const DISCOVERIES = [
  { id: 'friend', name: 'Two of a kind', text: 'Two moffs became friends.', test: 'friend' },
  { id: 'rival', name: 'Bad blood', text: 'Two moffs fell out.', test: 'rival' },
  { id: 'madeup', name: 'Making up', text: 'Two rivals became friends after all.', test: 'madeup' },
  { id: 'pair', name: 'A pair', text: 'Two moffs chose each other.', test: 'pair' },
  { id: 'hatch', name: 'New arrival', text: 'An egg hatched.', test: 'hatch' },
  { id: 'gen3', name: 'Grandmoffs', text: 'A third generation was born.', test: 'gen3' },
  { id: 'family', name: 'Full house', text: 'One pair raised three young.', test: 'family' },
  { id: 'elder', name: 'A long life', text: 'A moff grew old.', test: 'elder' },
  { id: 'pop20', name: 'A village', text: 'Twenty moffs at once.', test: 'pop20' },
  { id: 'pop30', name: 'A busy hollow', text: 'Thirty moffs at once.', test: 'pop30' },
  { id: 'biomes', name: 'Every corner', text: 'A burrow in meadow, grove, shore and crag.', test: 'biomes' },
  { id: 'winter', name: 'Through the frost', text: 'The hollow came through a winter.', test: 'winter' },
  { id: 'year', name: 'A whole year', text: 'Eight days and four seasons.', test: 'year' },
  { id: 'poke', name: 'Brave little thing', text: 'Somebody dared to poke the Hum.', test: 'poke' },
  { id: 'shoo', name: 'Not tonight', text: 'A moff chased a hoom away.', test: 'shoo' },
  { id: 'stars', name: 'Stargazers', text: 'Moffs watched a star shower.', test: 'stars' },
];

//  stat   a word that book.js knows how to count     goal   how many
export const WISHES = [
  { id: 'w_pop', text: 'A hollow of 40 moffs', stat: 'pop', goal: 40 },
  { id: 'w_friends', text: 'Twelve friendships at once', stat: 'friendships', goal: 12 },
  { id: 'w_popular', text: 'One moff with four friends', stat: 'popular', goal: 4 },
  { id: 'w_burrows', text: 'Eight burrows', stat: 'burrows', goal: 8 },
  { id: 'w_gen', text: 'A fifth generation', stat: 'gen', goal: 5 },
];
