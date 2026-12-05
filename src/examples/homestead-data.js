// =====================================================================
//  homestead-data.js: every fact of "Puddlewick" that is not code
// ---------------------------------------------------------------------
//  Items, crops, recipes, machines, animals, shop stock, villagers (with
//  their timetables and lines), places, board requests and seasons. Each
//  list becomes a data/*.json file of the project, so a player can read
//  and change them in the CODE tab without touching a line of code.
//
//  Prices were tuned with a small script (it is printed in
//  docs/tutorial-homestead.md under "Balancing the economy").
//
//  icon = which 16x16 picture of the item sheet (homestead-art-items.js).
// =====================================================================

// kind: tool, crop, good (from animals and machines), forage, fish, food, mat (materials), place (can be put down)
export const ITEMS = [
  { id: 'hoe', name: 'Hoe', icon: 0, kind: 'tool', desc: 'Turns grass into soil. Also digs things up.' },
  { id: 'can', name: 'Watering can', icon: 1, kind: 'tool', desc: 'Waters soil. It never runs dry.' },
  { id: 'rod', name: 'Fishing rod', icon: 2, kind: 'tool', desc: 'Face water and cast. Press again when it bites.' },
  { id: 'radish', name: 'Radish', icon: 4, kind: 'crop', sell: 20 },
  { id: 'pea', name: 'Sweet pea', icon: 5, kind: 'crop', sell: 13 },
  { id: 'strawberry', name: 'Strawberry', icon: 6, kind: 'crop', sell: 26, fruit: true },
  { id: 'tomato', name: 'Tomato', icon: 7, kind: 'crop', sell: 22, fruit: true },
  { id: 'corn', name: 'Corn', icon: 8, kind: 'crop', sell: 70 },
  { id: 'melon', name: 'Melon', icon: 9, kind: 'crop', sell: 120, fruit: true },
  { id: 'pumpkin', name: 'Pumpkin', icon: 10, kind: 'crop', sell: 135 },
  { id: 'carrot', name: 'Carrot', icon: 11, kind: 'crop', sell: 30 },
  { id: 'wheat', name: 'Wheat', icon: 12, kind: 'crop', sell: 46 },
  { id: 'kale', name: 'Frost kale', icon: 13, kind: 'crop', sell: 48 },
  { id: 'leek', name: 'Winter leek', icon: 14, kind: 'crop', sell: 82 },
  { id: 'snowberry', name: 'Snowberry', icon: 15, kind: 'crop', sell: 30, fruit: true },
  { id: 'egg', name: 'Egg', icon: 16, kind: 'good', sell: 24 },
  { id: 'milk', name: 'Goat milk', icon: 17, kind: 'good', sell: 52 },
  { id: 'cheese', name: 'Cheese', icon: 18, kind: 'good', sell: 105 },
  { id: 'jam', name: 'Jam', icon: 19, kind: 'good', sell: 85 },
  { id: 'hay', name: 'Hay', icon: 20, kind: 'mat', sell: 3, desc: 'Put it in the trough for the animals.' },
  { id: 'wood', name: 'Wood', icon: 21, kind: 'mat', sell: 3, desc: 'Fallen branches. For building things.' },
  { id: 'fence', name: 'Fence', icon: 22, kind: 'place', sell: 2, desc: 'Put it down on the farm. The hoe lifts it.' },
  { id: 'sprinkler', name: 'Sprinkler', icon: 23, kind: 'place', sell: 15, desc: 'Waters the 8 tiles around it every morning.' },
  { id: 'pot', name: 'Jam pot', icon: 24, kind: 'place', sell: 25, desc: 'Put it down, then give it fruit.' },
  { id: 'press', name: 'Cheese press', icon: 25, kind: 'place', sell: 30, desc: 'Put it down, then give it milk.' },
  { id: 'dandelion', name: 'Dandelion', icon: 26, kind: 'forage', sell: 8 },
  { id: 'bilberry', name: 'Bilberry', icon: 27, kind: 'forage', sell: 14, fruit: true },
  { id: 'mushroom', name: 'Mushroom', icon: 28, kind: 'forage', sell: 18 },
  { id: 'pinecone', name: 'Pine cone', icon: 29, kind: 'forage', sell: 10 },
  { id: 'minnow', name: 'Minnow', icon: 30, kind: 'fish', sell: 15 },
  { id: 'trout', name: 'Pond trout', icon: 31, kind: 'fish', sell: 42 },
  { id: 'flour', name: 'Flour', icon: 32, kind: 'mat', sell: 6 },
  { id: 'bread', name: 'Bread', icon: 33, kind: 'food', sell: 34 },
  { id: 'salad', name: 'Spring salad', icon: 34, kind: 'food', sell: 45 },
  { id: 'omelette', name: 'Omelette', icon: 35, kind: 'food', sell: 200 },
  { id: 'cake', name: 'Berry cake', icon: 36, kind: 'food', sell: 185 },
  { id: 'soup', name: 'Tomato soup', icon: 37, kind: 'food', sell: 125 },
  { id: 'popcorn', name: 'Popcorn', icon: 38, kind: 'food', sell: 90 },
  { id: 'pie', name: 'Pumpkin pie', icon: 39, kind: 'food', sell: 215 },
  { id: 'stew', name: "Fisher's stew", icon: 40, kind: 'food', sell: 145 },
  { id: 'tea', name: 'Dandelion tea', icon: 41, kind: 'food', sell: 24 },
  { id: 'toast', name: 'Mushroom toast', icon: 42, kind: 'food', sell: 70 },
  { id: 'hotpot', name: 'Winter hotpot', icon: 43, kind: 'food', sell: 300 },
];

// stages: nights of water each stage needs (their sum is the days to the first harvest).
// regrow: nights of water until it fruits again (left out: one harvest, then the plant is gone).
// look: which "growing" picture it uses (leaf, bush, root, tall). ripe: its ripe picture (0-11).
export const CROPS = [
  { id: 'radish', season: 0, seed: 8, stages: [1, 1], look: 'root', ripe: 0 },
  { id: 'pea', season: 0, seed: 20, stages: [1, 2], regrow: 1, look: 'bush', ripe: 1 },
  { id: 'strawberry', season: 0, seed: 36, stages: [2, 2], regrow: 1, look: 'leaf', ripe: 2 },
  { id: 'tomato', season: 1, seed: 28, stages: [1, 2], regrow: 1, look: 'bush', ripe: 3 },
  { id: 'corn', season: 1, seed: 30, stages: [2, 2], look: 'tall', ripe: 4 },
  { id: 'melon', season: 1, seed: 50, stages: [2, 3], look: 'leaf', ripe: 5 },
  { id: 'pumpkin', season: 2, seed: 55, stages: [2, 3], look: 'leaf', ripe: 6 },
  { id: 'carrot', season: 2, seed: 12, stages: [1, 1], look: 'root', ripe: 7 },
  { id: 'wheat', season: 2, seed: 18, stages: [1, 2], look: 'tall', ripe: 8 },
  { id: 'kale', season: 3, seed: 20, stages: [1, 2], look: 'leaf', ripe: 9 },
  { id: 'leek', season: 3, seed: 32, stages: [2, 2], look: 'tall', ripe: 10 },
  { id: 'snowberry', season: 3, seed: 38, stages: [2, 2], regrow: 1, look: 'bush', ripe: 11 },
];

// at: "hand" can be made anywhere, "stove" only in the farmhouse.
// start: known from day one. The others are taught by villagers (see gifts in VILLAGERS).
export const RECIPES = [
  { id: 'fence', at: 'hand', n: 2, needs: { wood: 1 }, start: true },
  { id: 'sprinkler', at: 'hand', needs: { wood: 5 }, start: true },
  { id: 'pot', at: 'hand', needs: { wood: 8 } },
  { id: 'press', at: 'hand', needs: { wood: 10 } },
  { id: 'tea', at: 'stove', needs: { dandelion: 2 }, start: true },
  { id: 'salad', at: 'stove', needs: { radish: 1, pea: 1 }, start: true },
  { id: 'bread', at: 'stove', needs: { flour: 2 }, start: true },
  { id: 'popcorn', at: 'stove', needs: { corn: 1 }, start: true },
  { id: 'soup', at: 'stove', needs: { tomato: 2, milk: 1 } },
  { id: 'cake', at: 'stove', needs: { strawberry: 2, flour: 1, egg: 1, milk: 1 } },
  { id: 'omelette', at: 'stove', needs: { egg: 2, cheese: 1 } },
  { id: 'pie', at: 'stove', needs: { pumpkin: 1, flour: 1, egg: 1 } },
  { id: 'stew', at: 'stove', needs: { minnow: 2, leek: 1 } },
  { id: 'toast', at: 'stove', needs: { mushroom: 1, bread: 1 } },
  { id: 'hotpot', at: 'stove', needs: { kale: 1, leek: 1, cheese: 1 } },
];

// Machines turn one thing into another after some game minutes. takes: an item id, or "fruit" for anything marked fruit.
export const MACHINES = [
  { id: 'pot', takes: 'fruit', gives: 'jam', minutes: 360 },
  { id: 'press', takes: 'milk', gives: 'cheese', minutes: 480 },
];

// A fed animal gives its goods every morning (animals.js). names: given in turn as you buy more.
export const ANIMALS = [
  { id: 'hen', name: 'Hen', cost: 140, gives: 'egg', names: ['Dot', 'Biscuit', 'Peep', 'Clover', 'Nutmeg', 'Pudding'] },
  { id: 'goat', name: 'Goat', cost: 380, gives: 'milk', names: ['Bramley', 'Moss', 'Tansy', 'Fig', 'Juniper', 'Oats'] },
];

// What each stall sells. season: only then (left out: always). after: only once that board request is done.
export const SHOPS = [
  { id: 'oda', title: "Oda's seed stall", stock: [
    { item: 'radish_seed', season: 0 }, { item: 'pea_seed', season: 0 }, { item: 'strawberry_seed', season: 0, after: 'spring1' },
    { item: 'tomato_seed', season: 1 }, { item: 'corn_seed', season: 1 }, { item: 'melon_seed', season: 1, after: 'summer1' },
    { item: 'carrot_seed', season: 2 }, { item: 'wheat_seed', season: 2 }, { item: 'pumpkin_seed', season: 2, after: 'autumn1' },
    { item: 'kale_seed', season: 3 }, { item: 'leek_seed', season: 3 }, { item: 'snowberry_seed', season: 3, after: 'winter1' },
    { item: 'wood', price: 8 },
  ] },
  { id: 'barley', title: "Barley's bakery", stock: [{ item: 'flour', price: 12 }, { item: 'bread', price: 48 }, { item: 'tea', price: 36 }] },
  { id: 'hazel', title: "Hazel's cart", stock: [{ animal: 'hen' }, { animal: 'goat' }, { item: 'hay', price: 5 }] },
];

// Named spots. x, y are in big tiles. hide: someone standing here is indoors (not drawn).
export const PLACES = {
  'town.gate': { map: 'town', x: 11, y: 1 },
  'oda.home': { map: 'town', x: 4, y: 3, hide: true },
  'oda.stall': { map: 'town', x: 3, y: 3, face: 'down' },
  'barley.home': { map: 'town', x: 17, y: 3, hide: true },
  'barley.stall': { map: 'town', x: 20, y: 3, face: 'down' },
  'hazel.home': { map: 'town', x: 3, y: 12, hide: true },
  'hazel.stall': { map: 'town', x: 16, y: 10, face: 'down' },
  'town.well': { map: 'town', x: 9, y: 8, face: 'left' },
  'town.well2': { map: 'town', x: 8, y: 9, face: 'up' },
  'town.bench': { map: 'town', x: 14, y: 11, face: 'up' },
  'town.bench2': { map: 'town', x: 13, y: 10, face: 'right' },
  'town.board': { map: 'town', x: 13, y: 7, face: 'left' },
  'town.out': { map: 'town', x: 11, y: 1, hide: true },
  'farm.gate': { map: 'farm', x: 3, y: 18, hide: true },
  'farm.fence': { map: 'farm', x: 6, y: 9, face: 'up' },
  'pond.gate': { map: 'pond', x: 1, y: 5, hide: true },
  'pond.dock': { map: 'pond', x: 9, y: 6, face: 'up' },
};

// timetable: [hour, place]. "At this hour, set off for this place." The first entry is where the day starts.
// gifts: what they give you when your friendship reaches that many hearts.
export const VILLAGERS = [
  {
    id: 'oda', name: 'Oda', sprite: 0, shop: 'oda', opens: '9 to 5',
    timetable: [[6, 'oda.home'], [8.5, 'oda.stall'], [17, 'town.well'], [19.5, 'oda.home']],
    loves: ['jam', 'tea', 'melon'], likes: ['dandelion', 'salad', 'strawberry'], hates: ['minnow', 'trout'],
    gifts: [{ hearts: 1, recipe: 'soup', say: 'My mother made tomato soup every summer. Here, I wrote it down.' },
      { hearts: 2, recipe: 'pot', say: 'You should make jam! A pot is only a few planks. Like this.' },
      { hearts: 4, item: 'melon_seed', n: 4, say: 'I kept the best melon seeds back. They are yours.' }],
    hello: 'Oh! You must be the one who took the old Puddlewick farm. I am Oda. I sell seeds, nine to five.',
    lines: ['Plant, water, wait. That is all there is to it. Mostly.', 'If the soil is dark, it has had its drink today.',
      'Sell me too much of one thing and I pay less for it. Give it a few days.', 'The bin by your house saves a walk, but I pay better here.'],
    rain: ['Rain! The seeds are singing. So am I, a little.'],
    season: [['Radishes are quick. Two nights and they are ready.'], ['Tomatoes keep giving if you keep watering.'],
      ['Pumpkins are slow. Worth it.'], ['Kale laughs at the frost.']],
    warm: ['It is good to have that farm lived in again.'],
  },
  {
    id: 'barley', name: 'Barley', sprite: 1, shop: 'barley', opens: '6 to 3',
    timetable: [[6, 'barley.stall'], [15, 'town.bench'], [18.5, 'barley.home']],
    loves: ['cake', 'pie', 'wheat'], likes: ['egg', 'milk', 'flour', 'bread'], hates: ['pinecone'],
    gifts: [{ hearts: 1, recipe: 'cake', say: 'Strawberries, flour, an egg, milk. That is my berry cake. Do not tell.' },
      { hearts: 2, recipe: 'pie', say: 'You are ready for pumpkin pie. Here is how.' },
      { hearts: 4, item: 'bread', n: 5, say: 'Still warm. Take them.' }],
    hello: 'Morning! Barley. I bake. Up before the hens, in bed before the owls.',
    lines: ['Flour is cheap here. Bread is two bags and a hot stove.', 'Cook at the stove in your house. It always pays more than raw.',
      'I close at three. Bakers keep odd hours.', 'An egg changes everything.'],
    rain: ['Good baking weather. Everyone wants a warm bun.'],
    season: [['Spring salad: a radish and a pea. Even I can make that.'], ['Popcorn! One ear of corn and a stove.'],
      ['Bring me wheat in autumn and I will be your friend for life.'], ['Hotpot weather.']],
    warm: ['You have flour on your nose. It suits you.'],
  },
  {
    id: 'hazel', name: 'Hazel', sprite: 2, shop: 'hazel', opens: '7 to 6',
    timetable: [[6, 'hazel.home'], [7, 'hazel.stall'], [13, 'town.well2'], [14, 'hazel.stall'], [18, 'hazel.home']],
    loves: ['cheese', 'hotpot', 'pumpkin'], likes: ['hay', 'corn', 'carrot'], hates: ['jam'],
    gifts: [{ hearts: 1, recipe: 'omelette', say: 'Two eggs and a bit of cheese. Best breakfast there is.' },
      { hearts: 2, recipe: 'press', say: 'Milk keeps a day. Cheese keeps a year. Build a press, like so.' },
      { hearts: 3, recipe: 'hotpot', say: 'My winter hotpot. Kale, leek, cheese.' }],
    hello: 'Hazel. Hens and goats, and hay to keep them. Your paddock has room for six.',
    lines: ['Keep hay in the trough. A fed animal gives something every morning.', 'Pat them. They remember.',
      'A hungry hen is not angry. She just has nothing to give.', 'Pip is my nephew. If he is a bother, send him home.'],
    rain: ['The goats hate rain. They stand in it anyway, looking cross.'],
    season: [['Dry stalks from old crops make hay. Dig them up with the hoe.'], ['Corn. The hens would thank you. So would I.'],
      ['Fill the trough before a long rest.'], ['Animals do not mind the snow.']],
    warm: ['You have a way with them. I can tell.'],
  },
  {
    id: 'tuck', name: 'Tuck', sprite: 3,
    timetable: [[6, 'pond.dock'], [16, 'pond.gate'], [17, 'town.bench2'], [21, 'town.out']],
    loves: ['stew', 'trout', 'popcorn'], likes: ['minnow', 'bread', 'leek'], hates: ['dandelion'],
    gifts: [{ hearts: 0, item: 'rod', n: 1, say: 'I have a spare rod. Face the water, cast, and wait for the splash.' },
      { hearts: 1, recipe: 'stew', say: "Two minnows and a leek. Fisher's stew. Keeps you warm." },
      { hearts: 3, item: 'trout', n: 3, say: 'Good catch today. Too many for one.' }],
    hello: 'Tuck. I fish Heron Pond, past the bridge on your farm. It opens when the spring floods go down.',
    lines: ['When the float dips, press. Not before.', 'Miss one? There are more fish than days.',
      'Branches wash up by the pond. Good wood.', 'I am at the dock till four, then the bench in town.'],
    rain: ['Fish bite better in the rain. So I am told. By fish.'],
    season: [['The bridge opens in summer.'], ['Bilberries by the pond now.'], ['Mushrooms after rain.'], ['Trout sleep deep in winter.']],
    warm: ['Quiet company is the best kind.'],
  },
  {
    id: 'pip', name: 'Pip', sprite: 4,
    timetable: [[6, 'hazel.home'], [8, 'town.well'], [11, 'town.out'], [11.5, 'farm.fence'], [14.5, 'farm.gate'], [15, 'town.board'], [19, 'hazel.home']],
    loves: ['strawberry', 'popcorn', 'snowberry', 'cake'], likes: ['bilberry', 'egg', 'pinecone'], hates: ['kale', 'leek'],
    gifts: [{ hearts: 1, recipe: 'toast', say: 'I invented a food. Mushroom on toast. You can have it.' },
      { hearts: 2, item: 'sprinkler', n: 2, say: 'I made these. They mostly work.' },
      { hearts: 4, item: 'snowberry_seed', n: 4, say: 'I found these. They grow in snow!' }],
    hello: 'Hi! I am Pip. I know everything about this town. Ask me anything. Not sums.',
    lines: ['The board by the path has jobs. Nobody minds how long you take.', 'Things you find for the first time go in your log.',
      'You can hold the button and walk to water a whole row.', 'A sprinkler waters all eight squares around it.'],
    rain: ['Puddles! That is why it is called Puddlewick.'],
    season: [['Flowers and branches turn up around town every morning.'], ['The pond is open! Tuck lets me hold the net.'],
      ['Everything goes orange. Even the grass.'], ['Winter crops are real. Ask Oda.']],
    warm: ['You are my second best friend. The first is a goat.'],
  },
];

// The town board. One list for the whole year; a season shows its own three. No time limits.
export const REQUESTS = [
  { id: 'spring1', season: 0, who: 'oda', text: 'Three radishes for my soup pot.', want: 'radish', n: 3, coins: 60, bonus: 'Oda now sells strawberry seeds.' },
  { id: 'spring2', season: 0, who: 'barley', text: 'Two dandelions. Trying a new tea.', want: 'dandelion', n: 2, coins: 40 },
  { id: 'spring3', season: 0, who: 'pip', text: 'ONE STRAWBERRY PLEASE. From Pip.', want: 'strawberry', n: 1, coins: 50 },
  { id: 'summer1', season: 1, who: 'hazel', text: 'Three ears of corn for the hens.', want: 'corn', n: 3, coins: 220, bonus: 'Oda now sells melon seeds.' },
  { id: 'summer2', season: 1, who: 'tuck', text: 'Two minnows, for bait.', want: 'minnow', n: 2, coins: 70 },
  { id: 'summer3', season: 1, who: 'barley', text: 'Two bilberries for a tart.', want: 'bilberry', n: 2, coins: 70 },
  { id: 'autumn1', season: 2, who: 'barley', text: 'Three sheaves of wheat. Running low!', want: 'wheat', n: 3, coins: 180, bonus: 'Oda now sells pumpkin seeds.' },
  { id: 'autumn2', season: 2, who: 'oda', text: 'A jar of jam. Any fruit.', want: 'jam', n: 1, coins: 150 },
  { id: 'autumn3', season: 2, who: 'tuck', text: 'A mushroom for the stew.', want: 'mushroom', n: 1, coins: 60 },
  { id: 'winter1', season: 3, who: 'hazel', text: 'Two bunches of kale.', want: 'kale', n: 2, coins: 140, bonus: 'Oda now sells snowberry seeds.' },
  { id: 'winter2', season: 3, who: 'pip', text: 'Three pine cones. It is for a secret.', want: 'pinecone', n: 3, coins: 60 },
  { id: 'winter3', season: 3, who: 'oda', text: 'One cheese, for the midwinter table.', want: 'cheese', n: 1, coins: 190 },
];

// One entry per season. land: the 15 colours of the land palette (slots 1-15). rain: chance of a wet day.
// forage: what turns up on the ground. fish: [id, weight] pairs. tune: the song that plays.
export const SEASONS = [
  { name: 'Spring', rain: 0.3, forage: 'dandelion', fish: [['minnow', 4], ['trout', 1]], tune: 'spring',
    land: ['#22301e', '#3a6a34', '#55913f', '#7ab84e', '#a4d468', '#5c3d24', '#7d5630', '#c9a063', '#e2c088', '#2f6f9a', '#4f9fca', '#9fd8ec', '#f08aa8', '#fff2b0', '#4a3020'] },
  { name: 'Summer', rain: 0.2, forage: 'bilberry', fish: [['minnow', 3], ['trout', 2]], tune: 'summer',
    land: ['#1c2e1c', '#2c5c2e', '#3f8236', '#5ca63e', '#86c552', '#5c3d24', '#7d5630', '#d0a868', '#e8c890', '#2a68a0', '#48a0d8', '#a8e0f4', '#f6d24a', '#fff8d0', '#4a3020'] },
  { name: 'Autumn', rain: 0.35, forage: 'mushroom', fish: [['minnow', 2], ['trout', 3]], tune: 'autumn',
    land: ['#302418', '#7a4a20', '#a8662a', '#cc8a34', '#e4b450', '#5c3d24', '#7d5630', '#c49a5c', '#dcb880', '#35658a', '#5890b4', '#a4cce0', '#d8503a', '#ffe9a0', '#4a3020'] },
  { name: 'Winter', rain: 0.3, forage: 'pinecone', fish: [['minnow', 5], ['trout', 1]], tune: 'winter',
    land: ['#26303c', '#7c93a8', '#a4b8c8', '#c8d8e4', '#eaf2f8', '#54402e', '#74583c', '#b8b0a4', '#d8d4cc', '#4a6a90', '#7098bc', '#c0dcec', '#9cc4dc', '#ffffff', '#44342a'] },
];
