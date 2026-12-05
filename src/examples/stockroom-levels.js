// =====================================================================
//  stockroom-levels.js: the 36 rooms of "Tuck Away", as text
// ---------------------------------------------------------------------
//  Six worlds of six rooms. Each world brings one new rule, and its
//  first room is built so the rule shows itself without any words:
//
//    1 Loading Bay    crates and marks
//    2 Cold Store     ice: a pushed block slides until something stops it
//    3 Cellar         holes: Tuck cannot cross, a block dropped in makes floor
//    4 Sorting Line   one-way floor: step on it only the way it points
//    5 Vault          plates and doors: doors open while every plate is held down
//    6 Brewery        barrels: they roll until something stops them
//
//  LEGEND says what each character in a row means, as two characters:
//  the floor kind, then the thing standing on it ("-" for nothing).
//
//  "par" is the fewest moves the room can be solved in. It is not a
//  guess: stockroom-verify.js runs the game's own solver over every room
//  and fails if a room cannot be solved or a par here is wrong.
//
//      node src/examples/stockroom-verify.js
//
//  Rooms may be up to 13 cells wide and 8 tall.
// =====================================================================

export const LEGEND = {
  about: 'Each character of a level row is looked up here. The answer is two characters: the floor, then the thing on it.',
  floors: { ' ': 'outside', '#': 'wall', '.': 'floor', x: 'mark', '~': 'ice', o: 'hole', _: 'plate', D: 'door', '<': 'one-way left', '>': 'one-way right', '^': 'one-way up', v: 'one-way down' },
  things: { '-': 'nothing', '@': 'Tuck', c: 'crate', b: 'barrel' },
  chars: {
    ' ': ' -', '#': '#-', '.': '.-', x: 'x-', '~': '~-', o: 'o-', _: '_-', D: 'D-',
    '<': '<-', '>': '>-', '^': '^-', v: 'v-',
    '@': '.@', c: '.c', b: '.b',
    C: 'xc', i: '~c', j: '~b', p: '_c', t: '~@',
  },
};

export const WORLDS = [
  {
    name: 'Loading Bay', palette: 2, music: 'day shift', about: 'PUSH CRATES ON TO MARKS',
    levels: [
      { name: 'First Push', par: 3, rows: [
        '#######',
        '#.....#',
        '#@.c.x#',
        '#.....#',
        '#######'] },
      { name: 'Walk Around', par: 5, rows: [
        '########',
        '#..x...#',
        '#......#',
        '#@.c...#',
        '#......#',
        '########'] },
      { name: 'Mind the Corner', par: 8, rows: [
        '#######',
        '#x....#',
        '#.....#',
        '#..c..#',
        '#....@#',
        '#######'] },
      { name: 'A Pair', par: 15, rows: [
        '#########',
        '#...#...#',
        '#.c...x.#',
        '#@..#...#',
        '#.c...x.#',
        '#...#...#',
        '#########'] },
      { name: 'Through the Gap', par: 19, rows: [
        '#########',
        '#...#...#',
        '#.x...x.#',
        '#..c#c.@#',
        '#.......#',
        '#...#...#',
        '#########'] },
      { name: 'Top Shelf', par: 23, rows: [
        ' #######',
        '##.....#',
        '#.c#x#.#',
        '#..x.x.#',
        '#.cc...#',
        '#....@.#',
        '########'] },
    ],
  },
  {
    name: 'Cold Store', palette: 3, music: 'day shift', about: 'NEW: ICE',
    levels: [
      { name: 'Slip', par: 2, rows: [
        '##########',
        '#@.c~~~~x#',
        '##########'] },
      { name: 'Long Slide', par: 11, rows: [
        '#########',
        '#...~~~.#',
        '#...i~~.#',
        '#...~~~x#',
        '#...~~~@#',
        '#########'] },
      { name: 'Bank Shot', par: 16, rows: [
        '#########',
        '#@~~~~~x#',
        '#.~~#~~~#',
        '#.~~~~~.#',
        '#..~i~#.#',
        '#...~~~.#',
        '#########'] },
      { name: 'Pillars', par: 22, rows: [
        '  #######',
        '###~~~~~#',
        '#.~~~#~~##',
        '#@~~x~~i.#',
        '#.i#~~~~.#',
        '#.~~~~x~.#',
        '#..######',
        '####'] },
      { name: 'Black Ice', par: 25, rows: [
        '##########',
        '#x~~~~~~.#',
        '#~~#~~~i.#',
        '#~~~~~#i.#',
        '#~~~~~~~@#',
        '#x~~#~~~.#',
        '#........#',
        '##########'] },
      { name: 'Deep Freeze', par: 29, rows: [
        '###########',
        '#@~~~~~~~x#',
        '#.~~#~~~~~#',
        '#.~~i~~i#~#',
        '#.~~~x~~~~#',
        '#.~#~~~~~~#',
        '###########'] },
    ],
  },
  {
    name: 'Cellar', palette: 4, music: 'day shift', about: 'NEW: HOLES',
    levels: [
      { name: 'Mind the Gap', par: 7, rows: [
        '###########',
        '#@.c.o.c.x#',
        '###########'] },
      { name: 'The Moat', par: 13, rows: [
        '#########',
        '#...o...#',
        '#.c.o...#',
        '#.c.o.x.#',
        '#@..o...#',
        '#########'] },
      { name: 'One for the Hole', par: 18, rows: [
        '##########',
        '#....#...#',
        '#.c..o..x#',
        '#.c..#...#',
        '#@...#...#',
        '##########'] },
      { name: 'Three Ways Down', par: 24, rows: [
        '##########',
        '#........#',
        '#...o..x.#',
        '#...oc...#',
        '#...occx.#',
        '#..@.....#',
        '##########'] },
      { name: 'Twin Tunnels', par: 27, rows: [
        '##########',
        '#x.o..c..#',
        '####c.c..#',
        '#x.oc..@.#',
        '####.....#',
        '   #.....#',
        '   #######'] },
      { name: 'Thin Ice', par: 32, rows: [
        '##########',
        '#.~~~io.x#',
        '#c~~~~#..#',
        '#@i~~~o.x#',
        '#..~~~#.c#',
        '#........#',
        '##########'] },
    ],
  },
  {
    name: 'Sorting Line', palette: 5, music: 'late shift', about: 'NEW: ONE-WAY FLOOR',
    levels: [
      { name: 'No Way Back', par: 11, rows: [
        '########',
        '#x.<...#',
        '####.c.#',
        '#@.>...#',
        '########'] },
      { name: 'Turnstiles', par: 18, rows: [
        '#########',
        '#.c.>..x#',
        '#@..<...#',
        '#.c.>..x#',
        '#########'] },
      { name: 'The Long Way', par: 20, rows: [
        '#########',
        '#.x.<...#',
        '#.###...#',
        '#.c.>..@#',
        '#.......#',
        '#########'] },
      { name: 'Crossroads', par: 26, rows: [
        '#########',
        '#...v..@#',
        '#.#...#c#',
        '#.>.x.<.#',
        '#.#.c.#.#',
        '#...^...#',
        '#########'] },
      { name: 'In and Out', par: 28, rows: [
        '###########',
        '#....#....#',
        '#.c.c>..x.#',
        '#....#....#',
        '#@...<..x.#',
        '#....#....#',
        '###########'] },
      { name: 'Conveyors', par: 29, rows: [
        '#########',
        '#.......#',
        '#.>>>>x.#',
        '#.c..c.@#',
        '#.x<<<<.#',
        '#.......#',
        '#########'] },
    ],
  },
  {
    name: 'Vault', palette: 6, music: 'late shift', about: 'NEW: PLATES AND DOORS',
    levels: [
      { name: 'Doorstop', par: 7, rows: [
        '#########',
        '#._######',
        '#.c#...##',
        '#@..D.cx#',
        '#########'] },
      { name: 'Cold Feet', par: 15, rows: [
        '##########',
        '#..~~~~_##',
        '#..~~i~~@#',
        '#..~~~~~.#',
        '###D######',
        '#xc......#',
        '##########'] },
      { name: 'Both at Once', par: 18, rows: [
        '###########',
        '#..._#....#',
        '#..ccD..x.#',
        '#.@._#....#',
        '#.c..#....#',
        '#....#....#',
        '###########'] },
      { name: 'Borrowed Crate', par: 26, rows: [
        '###########',
        '#....#....#',
        '#._c.D..x.#',
        '#.xc.#....#',
        '#....#....#',
        '#@...#....#',
        '###########'] },
      { name: 'The Safe', par: 31, rows: [
        '###########',
        '#...#x#...#',
        '#._c#.#c@.#',
        '#...#D#...#',
        '#.........#',
        '#........c#',
        '###########'] },
      { name: 'Double Lock', par: 37, rows: [
        '###########',
        '#.._#x#_c.#',
        '#.c.#.#...#',
        '#.c.#D#...#',
        '#.........#',
        '#..@......#',
        '###########'] },
    ],
  },
  {
    name: 'Brewery', palette: 7, music: 'late shift', about: 'NEW: BARRELS',
    levels: [
      { name: 'Roll Out', par: 7, rows: [
        '###########',
        '#.......###',
        '#@b...o.cx#',
        '#.......###',
        '###########'] },
      { name: 'Loose Barrel', par: 14, rows: [
        '#########',
        '#.@.....#',
        '#...b.x.#',
        '#.c.....#',
        '#...#####',
        '#####'] },
      { name: 'Door Roller', par: 16, rows: [
        '###########',
        '#_.......##',
        '#..bc.#...#',
        '#.....D.x.#',
        '#..b..#...#',
        '#..@..#####',
        '#######'] },
      { name: 'Bung Hole', par: 28, rows: [
        '###########',
        '#....b...o#',
        '#...bc.@.o#',
        '#......#.x#',
        '#........##',
        '#........#',
        '##########'] },
      { name: 'Cooperage', par: 29, rows: [
        '###########',
        '#.b.......#',
        '#.@bc_D.o.#',
        '#.......#x#',
        '#.......###',
        '#########'] },
      { name: 'Last Orders', par: 39, rows: [
        '##########',
        '#.~~~~o.x#',
        '#.~~~~#..#',
        '#.i~~~obx#',
        '#....c#b.#',
        '#.....@..#',
        '##########'] },
    ],
  },
];
