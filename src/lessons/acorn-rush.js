// =====================================================================
//  acorn-rush.js: the build-along "Acorn Rush"
// ---------------------------------------------------------------------
//  A whole small game in sixteen steps: a squirrel runs along the grass
//  and catches the acorns that fall. It starts with boxes and circles,
//  so nobody has to draw anything, and near the end swaps them for a
//  sprite and two sounds that this lesson brings along (cart() below).
//
//  A lesson is plain data (src/lessons/index.js says what each part is
//  for). The rule that keeps it honest: `code` is the WHOLE game after
//  a step, it must pass that step's check, and the step before it must
//  not. tests/lessons.test.js holds every lesson to that.
//
//  Written so that typing a step into the running game never needs a
//  restart: everything the game remembers is made at the top of the
//  file with a starting value (not inside init()), which is what live
//  editing can carry over.
// =====================================================================

import { makeCart, art, sfx } from '../examples/util.js';

// ---------- the game after each step ----------

const HEAD = `// ACORN RUSH
// You build this game one small step at a time.
`;

const S0 = `${HEAD}
function update() {
}

function draw() {
}
`;

const S1 = `${HEAD}
function update() {
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
}
`;

const S2 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen

function update() {
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  rectfill(px, 124, 16, 16, 13);    // the squirrel
}
`;

const S3 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen

function update() {
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  rectfill(px, 124, 16, 16, 13);    // the squirrel
}
`;

const S4 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen

function update() {
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  rectfill(px, 124, 16, 16, 13);    // the squirrel
}
`;

const S5 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen
let ax = 120;      // the acorn: how far across,
let ay = -8;       // how far down,
let vy = 0;        // and how fast it is falling

function update() {
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen

  vy += 0.03;                       // gravity: a little faster every frame
  ay += vy;
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  circfill(ax, ay, 4, 5);           // the acorn
  rectfill(px, 124, 16, 16, 13);    // the squirrel
}
`;

const S6 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen
let ax = 120;      // the acorn: how far across,
let ay = -8;       // how far down,
let vy = 0;        // and how fast it is falling

function newAcorn() {
  ax = 8 + rnd(224);                // somewhere new each time
  ay = -8;
  vy = 0;
}

function update() {
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen

  vy += 0.03;                       // gravity: a little faster every frame
  ay += vy;
  if (ay > 140) newAcorn();         // it reached the grass
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  circfill(ax, ay, 4, 5);           // the acorn
  rectfill(px, 124, 16, 16, 13);    // the squirrel
}
`;

const S7 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen
let ax = 120;      // the acorn: how far across,
let ay = -8;       // how far down,
let vy = 0;        // and how fast it is falling
let score = 0;

function newAcorn() {
  ax = 8 + rnd(224);                // somewhere new each time
  ay = -8;
  vy = 0;
}

function update() {
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen

  vy += 0.03;                       // gravity: a little faster every frame
  ay += vy;
  // caught? it is low enough, and between the squirrel's two sides
  if (ay > 120 && ax > px - 4 && ax < px + 20) {
    score += 1;
    newAcorn();
  }
  if (ay > 140) newAcorn();         // it reached the grass
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  circfill(ax, ay, 4, 5);           // the acorn
  rectfill(px, 124, 16, 16, 13);    // the squirrel
  print("SCORE " + score, 4, 4, 2);
}
`;

const S8 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen
let acorns = [];   // every acorn in the air
let timer = 0;     // frames until the next one drops
let score = 0;

function update() {
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen

  timer -= 1;
  if (timer <= 0) {
    acorns.push({ x: 8 + rnd(224), y: -8, vy: 0 });
    timer = 60;
  }

  for (const a of acorns) {
    a.vy += 0.03;                   // gravity: a little faster every frame
    a.y += a.vy;
    // caught? it is low enough, and between the squirrel's two sides
    if (a.y > 120 && a.x > px - 4 && a.x < px + 20) {
      score += 1;
      a.gone = true;
    } else if (a.y > 140) {         // it reached the grass
      a.gone = true;
    }
  }
  acorns = acorns.filter((a) => !a.gone);   // keep the ones still falling
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  for (const a of acorns) circfill(a.x, a.y, 4, 5);
  rectfill(px, 124, 16, 16, 13);    // the squirrel
  print("SCORE " + score, 4, 4, 2);
}
`;

const S9 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen
let acorns = [];   // every acorn in the air
let timer = 0;     // frames until the next one drops
let score = 0;
let lives = 3;
let mode = "play"; // "play" or "over"

function update() {
  if (mode !== "play") return;      // game over: nothing moves

  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen

  timer -= 1;
  if (timer <= 0) {
    acorns.push({ x: 8 + rnd(224), y: -8, vy: 0 });
    timer = 60;
  }

  for (const a of acorns) {
    a.vy += 0.03;                   // gravity: a little faster every frame
    a.y += a.vy;
    // caught? it is low enough, and between the squirrel's two sides
    if (a.y > 120 && a.x > px - 4 && a.x < px + 20) {
      score += 1;
      a.gone = true;
    } else if (a.y > 140) {         // it reached the grass
      a.gone = true;
      lives -= 1;
    }
  }
  acorns = acorns.filter((a) => !a.gone);   // keep the ones still falling
  if (lives <= 0) mode = "over";
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  for (const a of acorns) circfill(a.x, a.y, 4, 5);
  rectfill(px, 124, 16, 16, 13);    // the squirrel
  print("SCORE " + score, 4, 4, 2);
  print("LIVES " + lives, 209, 4, 2);
  if (mode === "over") print("GAME OVER", 85, 60, 2, 2);
}
`;

const S10 = `${HEAD}
let px = 112;      // where the squirrel is, across the screen
let acorns = [];   // every acorn in the air
let timer = 0;     // frames until the next one drops
let score = 0;
let lives = 3;
let mode = "play"; // "play" or "over"

function newGame() {
  acorns = [];
  timer = 0;
  score = 0;
  lives = 3;
  mode = "play";
}

function update() {
  if (mode !== "play") {            // game over: nothing moves
    if (btnp("a")) newGame();
    return;
  }

  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
  px = clamp(px, 0, W - 16);        // stay on the screen

  timer -= 1;
  if (timer <= 0) {
    acorns.push({ x: 8 + rnd(224), y: -8, vy: 0 });
    timer = 60;
  }

  for (const a of acorns) {
    a.vy += 0.03;                   // gravity: a little faster every frame
    a.y += a.vy;
    // caught? it is low enough, and between the squirrel's two sides
    if (a.y > 120 && a.x > px - 4 && a.x < px + 20) {
      score += 1;
      a.gone = true;
    } else if (a.y > 140) {         // it reached the grass
      a.gone = true;
      lives -= 1;
    }
  }
  acorns = acorns.filter((a) => !a.gone);   // keep the ones still falling
  if (lives <= 0) mode = "over";
}

function draw() {
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
  for (const a of acorns) circfill(a.x, a.y, 4, 5);
  rectfill(px, 124, 16, 16, 13);    // the squirrel
  print("SCORE " + score, 4, 4, 2);
  print("LIVES " + lives, 209, 4, 2);
  if (mode === "over") {
    print("GAME OVER", 85, 60, 2, 2);
    print("Press {A} to play again", 78, 84, 2);
  }
}
`;

const S11 = S10.replace('    timer = 60;', '    timer = max(20, 60 - score * 2);    // sooner and sooner');

const S12 = S11
  .replace('let mode = "play"; // "play" or "over"\n', 'let mode = "play"; // "play" or "over"\nlet hop = { y: 0 };  // a little jump for joy\n')
  .replace('      score += 1;\n      a.gone = true;\n', '      score += 1;\n      a.gone = true;\n      burst(a.x, a.y, [6, 5], 8);             // sparks\n      hop.y = -8;                             // up...\n      tween(hop, { y: 0 }, 20, "bounce");     // ...and back down\n')
  .replace('      lives -= 1;\n', '      lives -= 1;\n      shake(3, 12);\n')
  .replace('  rectfill(px, 124, 16, 16, 13);    // the squirrel', '  rectfill(px, 124 + hop.y, 16, 16, 13);    // the squirrel');

const S13 = S12
  .replace('      burst(a.x, a.y, [6, 5], 8);             // sparks\n', '      burst(a.x, a.y, [6, 5], 8);             // sparks\n      sfx("catch");\n')
  .replace('      shake(3, 12);\n', '      shake(3, 12);\n      sfx("miss");\n')
  .replace('  for (const a of acorns) circfill(a.x, a.y, 4, 5);', '  for (const a of acorns) spr(3, a.x - 4, a.y - 4);')
  .replace('  rectfill(px, 124 + hop.y, 16, 16, 13);    // the squirrel', '  spr(1, px, 124 + hop.y, { w: 2, h: 2 });   // the squirrel');

const S14 = S13
  .replace('let mode = "play"; // "play" or "over"', 'let mode = "title";  // "title", "play" or "over"')
  .replace('  if (mode !== "play") {            // game over: nothing moves', '  if (mode !== "play") {            // title or game over: nothing moves')
  .replace('  if (mode === "over") {', '  if (mode === "title") {\n    print("ACORN RUSH", 81, 50, 6, 2);\n    print("Press {A} to start", 88, 80, 2);\n  }\n  if (mode === "over") {');

const S15 = S14
  .replace('let hop = { y: 0 };  // a little jump for joy\n', 'let hop = { y: 0 };  // a little jump for joy\nlet best = load("best", 0);   // the best score ever, kept between visits\n')
  .replace('  if (lives <= 0) mode = "over";\n', '  if (lives <= 0) {\n    mode = "over";\n    if (score > best) {\n      best = score;\n      save("best", best);\n    }\n  }\n')
  .replace('  print("LIVES " + lives, 209, 4, 2);\n', '  print("LIVES " + lives, 209, 4, 2);\n  print("BEST " + best, 104, 4, 6);\n');

const S16 = S15
  .replace('    if (btnp("a")) newGame();', '    if (btnp("a") || mbtnp()) newGame();')
  .replace('  if (btn("right")) px += 3;\n  px = clamp', '  if (btn("right")) px += 3;\n  if (mbtn()) px = mouse().x - 8;   // hold the mouse button: follow the pointer\n  px = clamp')
  .replace('print("Press {A} to start", 88, 80, 2);', 'print("Press {A} or click to start", 70, 80, 2);')
  .replace('print("Press {A} to play again", 78, 84, 2);', 'print("Press {A} or click to play again", 60, 84, 2);');

// ---------- helpers for the checks ----------

const isNum = (h, name) => h.peek(`typeof ${name}`) === 'number';
/** Is something drawn at x, y that is not just the background of that row? */
const drawnAt = (h, x, y) => h.pixel(x, y) !== h.pixel((x + 120) % 240, y);
/** A clean playing field (steps 9 and later): no acorns, none coming soon. */
const play = (h, extra = '') => h.run(`mode = "play"; lives = 3; score = 0; acorns = []; timer = 500; ${extra}`);
const CATCH = 'px = 100; acorns = [{ x: 108, y: 119, vy: 2 }]';     // an acorn about to land on the squirrel
const MISS = 'px = 0; acorns = [{ x: 200, y: 139, vy: 2 }]';        // an acorn about to hit the grass far away
/** Where the squirrel was drawn in the last frame, as a list of y values (a box or a sprite). */
const squirrelYs = (h) => [
  ...h.called('rectfill').filter((a) => a[2] === 16 && a[3] === 16).map((a) => a[1]),
  ...h.called('spr').filter((a) => a[3]?.w === 2).map((a) => a[2]),
];
/** How many acorns drop in five seconds when the score is s. */
function drops(h, s) {
  play(h, 'px = 0; timer = 1');
  let n = 0;
  h.frames(300, [], () => {
    h.run(`score = ${s}; lives = 99`);
    n += h.peek('acorns.filter((a) => !a.__seen).map((a) => (a.__seen = true)).length') || 0;
  });
  return n;
}

// ---------- the steps ----------

const steps = [
  {
    title: 'Paint the sky and the grass',
    text: `Every game has a function called \`draw()\`. The console runs it 60 times a second, and each time it paints the whole
screen again from nothing. Right now it is empty, so the screen is black.

Put these two lines **inside** \`draw()\`, between its curly brackets:

\`\`\`js
  cls(9);                           // the sky
  rectfill(0, 140, 240, 20, 7);     // the grass
\`\`\`

\`cls\` clears the screen to one colour. Colours are numbers: 9 is blue. \`rectfill\` paints a filled box. Its numbers are:
how far across it starts, how far down, how wide, how tall, and the colour (7 is green). The screen is 240 across and 160 down,
and it counts from the top left corner.

The game is on the console as you type. Change the 9 to another number and watch.`,
    hint: 'Both lines go between the { and the } of draw(). Mind the semicolons at the ends.',
    code: S1,
    check(h) {
      h.frames(2);
      const sky = h.pixel(120, 20), grass = h.pixel(120, 150);
      if (sky === 0 && grass === 0) return 'The screen is still black. Inside draw(), start with cls(9); to paint the sky.';
      if (sky === grass) return 'I can see the sky, but no grass yet. After cls, add rectfill(0, 140, 240, 20, 7);';
      if (h.pixel(4, 156) !== grass || h.pixel(235, 142) !== grass) return 'The grass does not reach across the whole bottom of the screen. Try rectfill(0, 140, 240, 20, 7);';
      if (h.pixel(120, 120) !== sky) return 'The grass is covering the sky. It should start 140 down and be 20 tall: rectfill(0, 140, 240, 20, 7);';
      return true;
    },
  },
  {
    title: 'A squirrel made of a box',
    text: `The squirrel will move, so the game has to **remember** where it is. A *variable* is a name for a number the game
remembers. Add this line near the top, above \`update()\`:

\`\`\`js
let px = 112;      // where the squirrel is, across the screen
\`\`\`

Then draw the squirrel at that place. This goes at the end of \`draw()\`, after the grass:

\`\`\`js
  rectfill(px, 124, 16, 16, 13);    // the squirrel
\`\`\`

It is only a brown box for now. A real squirrel comes later. What matters is that the box is drawn at \`px\`, not at a fixed
number: change \`px\` and the box moves. Try it: change 112 to 30.

Order matters in \`draw()\`. Later lines paint on top of earlier ones, so the squirrel comes after the sky.`,
    hint: 'The let line goes outside the functions, at the top. The rectfill line goes inside draw(), last.',
    code: S2,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'px')) return 'Make a variable for where the squirrel is. Near the top of the file: let px = 112;';
      h.run('px = 30');
      h.frames(1);
      if (!drawnAt(h, 38, 132)) return 'I do not see the squirrel yet. At the end of draw(), add rectfill(px, 124, 16, 16, 13);';
      h.run('px = 180');
      h.frames(1);
      if (!drawnAt(h, 188, 132) || drawnAt(h, 38, 132)) return 'The box does not follow px. Use px as the first number: rectfill(px, 124, 16, 16, 13);';
      return true;
    },
  },
  {
    title: 'Move with the D-pad',
    text: `\`update()\` is the other function every game has. It also runs 60 times a second, just before \`draw()\`, and it is
where the rules go. Put these two lines inside \`update()\`:

\`\`\`js
  if (btn("left")) px -= 3;
  if (btn("right")) px += 3;
\`\`\`

\`btn("left")\` asks: is LEFT held down right now? If it is, \`px -= 3\` takes 3 away from \`px\`. That happens 60 times a
second, so the squirrel slides along.

Click the game screen so it has the keyboard, then hold the arrow keys. A gamepad works too.`,
    hint: 'Each line is an if, a question in round brackets, then what to do. They go inside update().',
    code: S3,
    check(h) {
      h.frames(1);
      h.run('px = 100');
      h.frames(20, ['right']);
      const right = h.peek('px');
      if (!(right > 100)) return 'I held RIGHT and the squirrel stayed where it was. Inside update(): if (btn("right")) px += 3;';
      h.frames(20, ['left']);
      const left = h.peek('px');
      if (!(left < right)) return 'RIGHT works. LEFT does not yet: if (btn("left")) px -= 3;';
      h.frames(10);
      if (h.peek('px') !== left) return 'The squirrel moves on its own when nothing is pressed. Only change px inside an if (btn(...)).';
      return true;
    },
  },
  {
    title: 'Stay on the screen',
    text: `Hold LEFT long enough and the squirrel walks off the edge and is gone. One more line in \`update()\`, **after** the
two button lines, keeps it in:

\`\`\`js
  px = clamp(px, 0, W - 16);        // stay on the screen
\`\`\`

\`clamp(value, low, high)\` hands the value back, unless it is below \`low\` or above \`high\`: then it hands back the edge
instead. \`W\` is the width of the screen, 240. The squirrel is 16 wide and \`px\` is its left side, so the furthest it may
go is \`W - 16\`.`,
    hint: 'The clamp line comes after the two btn lines, so it tidies up whatever they did.',
    code: S4,
    check(h) {
      h.frames(1);
      h.frames(150, ['left']);
      if (h.peek('px') < 0) return 'The squirrel walked off the left edge. After the button lines: px = clamp(px, 0, W - 16);';
      h.frames(200, ['right']);
      const px = h.peek('px');
      if (px > 224) return 'It stops on the left but not on the right. The top limit is W - 16: px = clamp(px, 0, W - 16);';
      if (!(px > 150)) return 'Now the squirrel cannot reach the right side. The limits are 0 and W - 16.';
      return true;
    },
  },
  {
    title: 'An acorn falls',
    text: `Now something to catch. An acorn needs three numbers. Add them at the top, under \`px\`:

\`\`\`js
let ax = 120;      // the acorn: how far across,
let ay = -8;       // how far down,
let vy = 0;        // and how fast it is falling
\`\`\`

At the end of \`update()\`:

\`\`\`js
  vy += 0.03;                       // gravity: a little faster every frame
  ay += vy;
\`\`\`

And in \`draw()\`, just before the squirrel:

\`\`\`js
  circfill(ax, ay, 4, 5);           // the acorn
\`\`\`

Here is the idea that makes things feel real. The acorn has a place (\`ay\`) and a speed (\`vy\`, its *velocity*). Each frame
the speed grows a little, and the place moves by the speed. So it starts slowly and ends fast, like anything you drop.

It starts at -8, just above the screen. It only falls once for now: press **Restart** to see it again.`,
    hint: 'Three let lines at the top, two lines at the end of update(), one circfill in draw().',
    code: S5,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'ay') || !isNum(h, 'ax') || !isNum(h, 'vy')) return 'The acorn needs three numbers at the top: let ax = 120; let ay = -8; let vy = 0;';
      h.run('ay = 0; vy = 0');
      h.frames(30);
      const y1 = h.peek('ay');
      if (!(y1 > 0)) return 'The acorn is not falling yet. At the end of update(): vy += 0.03; and then ay += vy;';
      h.frames(30);
      const y2 = h.peek('ay');
      if (!(y2 - y1 > y1 * 1.5)) return 'It falls at a steady speed. Let it speed up: add to vy every frame (vy += 0.03;) and move by vy (ay += vy;).';
      h.run('ax = 60; ay = 80; vy = 0');
      h.frames(1);
      if (!drawnAt(h, 60, 80)) return 'The acorn is falling, but I cannot see it. In draw(): circfill(ax, ay, 4, 5);';
      return true;
    },
  },
  {
    title: 'Back to the top',
    text: `One acorn is not much of a game. When it reaches the grass, send it back up, somewhere new.

A *function* is a set of lines with a name, so you can run them from more than one place. Add this one above \`update()\`:

\`\`\`js
function newAcorn() {
  ax = 8 + rnd(224);                // somewhere new each time
  ay = -8;
  vy = 0;
}
\`\`\`

and use it at the end of \`update()\`:

\`\`\`js
  if (ay > 140) newAcorn();         // it reached the grass
\`\`\`

\`rnd(224)\` is a random number from 0 up to 224, so \`8 + rnd(224)\` is somewhere between 8 and 232: never half off the
screen. Setting \`vy\` back to 0 matters too. Without it the next acorn would start at full speed.`,
    hint: 'newAcorn is a new function of its own, between the let lines and update(). The if line is the last line of update().',
    code: S6,
    check(h) {
      h.frames(1);
      const seen = new Set();
      for (let i = 0; i < 4; i++) {
        h.run('ay = 139; vy = 3');
        h.frames(3);
        if (!(h.peek('ay') < 40)) return 'The acorn reached the grass and kept going. At the end of update(): if (ay > 140) newAcorn();';
        if (!(h.peek('vy') < 1)) return 'The new acorn starts at full speed. In newAcorn(), set vy = 0; as well.';
        seen.add(Math.round(h.peek('ax')));
      }
      const xs = [...seen];
      if (xs.length < 2) return 'Every acorn starts in the same place. In newAcorn(): ax = 8 + rnd(224);';
      if (xs.some((x) => !(x >= 0 && x <= 240))) return 'Some acorns start off the side of the screen. Keep them inside: ax = 8 + rnd(224);';
      return true;
    },
  },
  {
    title: 'Catch it',
    text: `Time for the rule that makes it a game. First a score, at the top with the other variables:

\`\`\`js
let score = 0;
\`\`\`

Then the catch. In \`update()\`, put this **above** the \`if (ay > 140)\` line:

\`\`\`js
  // caught? it is low enough, and between the squirrel's two sides
  if (ay > 120 && ax > px - 4 && ax < px + 20) {
    score += 1;
    newAcorn();
  }
\`\`\`

And show the score, at the end of \`draw()\`:

\`\`\`js
  print("SCORE " + score, 4, 4, 2);
\`\`\`

\`&&\` means "and": all three questions must be true. Is the acorn down at the squirrel's height? Is it to the right of the
squirrel's left side? Is it to the left of its right side? The -4 and +20 give 4 pixels of kindness on each side, because the
acorn is 4 wide from its middle. Checking whether two things touch is called *collision*, and most of it is this: compare
some numbers.`,
    hint: 'The catch must come before the "reached the grass" line, or the grass wins first.',
    code: S7,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'score')) return 'Make a score at the top: let score = 0;';
      h.run('score = 0; px = 100; ax = 108; ay = 119; vy = 2');
      h.frames(3);
      const s = h.peek('score');
      if (s < 1) return 'An acorn landed right on the squirrel and the score stayed at 0. Check the if: ay > 120 && ax > px - 4 && ax < px + 20';
      if (s > 1 || !(h.peek('ay') < 60)) return 'One acorn was counted more than once. After score += 1; call newAcorn(); so it goes back to the top.';
      h.run('score = 0; px = 0; ax = 200; ay = 119; vy = 2');
      h.frames(14);
      if (h.peek('score') !== 0) return 'An acorn far away from the squirrel still scored. Check both sides: ax > px - 4 && ax < px + 20';
      h.run('score = 37; ay = 20; vy = 0');
      h.frames(1);
      if (!h.printed('37')) return 'The catch works. Now show the score: at the end of draw(), print("SCORE " + score, 4, 4, 2);';
      return true;
    },
  },
  {
    title: 'Lots of acorns',
    text: `This is the biggest step, so take your time. If it gets tangled, **Show me** has the whole answer, and reading it
is a fine way to learn.

One acorn at a time is too easy. To have many, keep them in a *list*. Each acorn becomes a small bundle of its own numbers:
\`{ x, y, vy }\`.

At the top, **replace** the three acorn lines (\`ax\`, \`ay\`, \`vy\`) with:

\`\`\`js
let acorns = [];   // every acorn in the air
let timer = 0;     // frames until the next one drops
\`\`\`

Delete the whole \`newAcorn\` function. In \`update()\`, replace everything after the \`clamp\` line with:

\`\`\`js
  timer -= 1;
  if (timer <= 0) {
    acorns.push({ x: 8 + rnd(224), y: -8, vy: 0 });
    timer = 60;
  }

  for (const a of acorns) {
    a.vy += 0.03;                   // gravity: a little faster every frame
    a.y += a.vy;
    // caught? it is low enough, and between the squirrel's two sides
    if (a.y > 120 && a.x > px - 4 && a.x < px + 20) {
      score += 1;
      a.gone = true;
    } else if (a.y > 140) {         // it reached the grass
      a.gone = true;
    }
  }
  acorns = acorns.filter((a) => !a.gone);   // keep the ones still falling
\`\`\`

In \`draw()\`, replace the \`circfill\` line with:

\`\`\`js
  for (const a of acorns) circfill(a.x, a.y, 4, 5);
\`\`\`

The rules are the same as before. \`for (const a of acorns)\` runs them once for every acorn, calling each one \`a\` in turn.
The timer counts down, and at 0 \`push\` adds a new acorn and the timer starts again at 60 frames, which is one second.
An acorn that is caught or lands is marked \`gone\`, and the last line keeps only the ones that are not.`,
    hint: 'Where the old code said ax, ay and vy, the new code says a.x, a.y and a.vy, inside a for loop.',
    code: S8,
    check(h) {
      h.frames(1);
      if (h.peek('Array.isArray(acorns)') !== true) return 'Make the list at the top: let acorns = []; (it replaces ax, ay and vy).';
      let most = 0;
      h.frames(240, [], () => { most = Math.max(most, h.peek('acorns.length') || 0); });
      if (most < 1) return 'No acorns are dropping. Count a timer down in update(), and at 0: acorns.push({ x: 8 + rnd(224), y: -8, vy: 0 });';
      if (most < 2) return 'Only one acorn falls at a time. Push a new one every 60 frames: timer -= 1; if (timer <= 0) { acorns.push(...); timer = 60; }';
      h.frames(600);
      if (h.peek('acorns.length') > 12) return 'Acorns that land are never taken out, so the list grows for ever. Mark them a.gone = true; and then acorns = acorns.filter((a) => !a.gone);';
      h.run('score = 0; px = 100; acorns = [{ x: 108, y: 119, vy: 2 }]; timer = 500');
      h.frames(3);
      if (h.peek('score') !== 1) return 'An acorn landed on the squirrel, and the score should have gone up by exactly 1. Inside the loop: if (a.y > 120 && a.x > px - 4 && a.x < px + 20) { score += 1; a.gone = true; }';
      h.run('acorns = [{ x: 60, y: 60, vy: 0 }, { x: 180, y: 60, vy: 0 }]; timer = 500');
      h.frames(1);
      if (h.pixel(60, 61) === h.pixel(120, 61) || h.pixel(180, 61) === h.pixel(120, 61)) return 'The acorns are there but not all of them are drawn. In draw(): for (const a of acorns) circfill(a.x, a.y, 4, 5);';
      return true;
    },
  },
  {
    title: 'Three lives, then game over',
    text: `A game needs a way to lose, or catching means nothing. Two more variables at the top:

\`\`\`js
let lives = 3;
let mode = "play"; // "play" or "over"
\`\`\`

Dropping an acorn costs a life. Inside the loop, in the \`else if\` part, under \`a.gone = true;\`:

\`\`\`js
      lives -= 1;
\`\`\`

At the very end of \`update()\`:

\`\`\`js
  if (lives <= 0) mode = "over";
\`\`\`

And as the **first** line of \`update()\`:

\`\`\`js
  if (mode !== "play") return;      // game over: nothing moves
\`\`\`

Then tell the player, at the end of \`draw()\`:

\`\`\`js
  print("LIVES " + lives, 209, 4, 2);
  if (mode === "over") print("GAME OVER", 85, 60, 2, 2);
\`\`\`

\`mode\` is a word that says what the game is doing right now. \`return\` leaves a function early, so when the mode is not
"play" none of the rules run and everything stands still. The last 2 in the GAME OVER line makes the letters twice as big.

If your game is already over while you are still typing, press **Restart**.`,
    hint: 'Five small places: two lets, lives -= 1 in the else if, two lines in update() (first and last), two prints.',
    code: S9,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'lives')) return 'Make the lives at the top: let lives = 3;';
      if (h.peek('typeof mode') !== 'string') return 'Make the mode at the top: let mode = "play";';
      if (h.peek('lives') !== 3 || h.peek('mode') !== 'play') return 'The game should start with lives at 3 and mode at "play".';
      h.run(`lives = 3; score = 0; timer = 500; ${MISS}`);
      h.frames(3);
      if (h.peek('lives') !== 2) return 'An acorn hit the grass, and that should cost exactly one life. In the else if part, under a.gone = true; add lives -= 1;';
      const printsPlaying = h.called('print').length;
      h.run('lives = 37');
      h.frames(1);
      if (!h.printed('37')) return 'Show the lives: in draw(), print("LIVES " + lives, 209, 4, 2);';
      h.run(`lives = 1; ${MISS}`);
      h.frames(3);
      if (h.peek('mode') !== 'over') return 'The last life is gone but the game carries on. At the end of update(): if (lives <= 0) mode = "over";';
      h.run('px = 100');
      h.frames(20, ['right']);
      if (h.peek('px') !== 100) return 'After game over the squirrel can still run about. Make the first line of update(): if (mode !== "play") return;';
      if (h.called('print').length <= printsPlaying) return 'The game stops, but nothing tells the player why. In draw(): if (mode === "over") print("GAME OVER", 85, 60, 2, 2);';
      return true;
    },
  },
  {
    title: 'Play again',
    text: `Game over should not be the end. Pressing A starts a fresh game.

A fresh game means putting every number back, so give that a name. Add this function above \`update()\`:

\`\`\`js
function newGame() {
  acorns = [];
  timer = 0;
  score = 0;
  lives = 3;
  mode = "play";
}
\`\`\`

Change the first line of \`update()\` into this:

\`\`\`js
  if (mode !== "play") {            // game over: nothing moves
    if (btnp("a")) newGame();
    return;
  }
\`\`\`

And change the game over line in \`draw()\` so it says how:

\`\`\`js
  if (mode === "over") {
    print("GAME OVER", 85, 60, 2, 2);
    print("Press {A} to play again", 78, 84, 2);
  }
\`\`\`

\`btnp\` is \`btn\` with a p for "pressed": it is true only on the frame the button goes down, not the whole time it is held.
That is what you want for starting, jumping and menus. A is the Z key. Writing \`{A}\` inside text shows the right name for
whatever the player is holding: Z on a keyboard, the button's own name on a gamepad.`,
    hint: 'The one-line if at the top of update() grows into four lines with curly brackets.',
    code: S10,
    check(h) {
      h.frames(1);
      play(h, 'mode = "over"; score = 7; lives = 0; acorns = [{ x: 50, y: 50, vy: 0 }, { x: 90, y: 50, vy: 0 }]');
      h.frames(3);
      if (h.peek('mode') !== 'over') return 'The game should stay over until A is pressed.';
      h.tap('a');
      if (h.peek('mode') !== 'play') return 'I pressed A on the game over screen and nothing happened. At the top of update(): if (mode !== "play") { if (btnp("a")) newGame(); return; }';
      if (h.peek('score') !== 0 || h.peek('lives') !== 3) return 'A new game should start from nothing. In newGame(): score = 0; and lives = 3;';
      if (h.peek('acorns.length') > 1) return 'The old acorns are still falling in the new game. In newGame(): acorns = [];';
      return true;
    },
  },
  {
    title: 'Faster and faster',
    text: `A game that never changes gets dull, and one that starts hard scares people off. So start gentle and tighten slowly.

Find the line \`timer = 60;\` and change it to:

\`\`\`js
    timer = max(20, 60 - score * 2);    // sooner and sooner
\`\`\`

With a score of 0 the wait is still 60 frames. Every catch takes 2 frames off it. \`max(20, ...)\` picks the larger of the two
numbers, so the wait never drops below 20: without that floor, at 30 points the wait would be nothing and acorns would pour
out every frame.

This one line is the whole difficulty of the game. Try other numbers and feel the difference.`,
    hint: 'Only one line changes: the one that sets the timer after a push.',
    code: S11,
    check(h) {
      h.frames(1);
      const slow = drops(h, 0), fast = drops(h, 20), top = drops(h, 500);
      if (slow < 3) return 'Hardly any acorns drop at the start now. With a score of 0 the wait should still be about 60 frames.';
      if (fast < slow + 2) return 'Acorns come just as slowly at 20 points as at 0. Let the score shorten the wait: timer = max(20, 60 - score * 2);';
      if (top > 100) return 'At a high score the wait drops to nothing and acorns pour out every frame. Keep a floor under it: timer = max(20, 60 - score * 2);';
      return true;
    },
  },
  {
    title: 'Juice',
    text: `The rules are done. Now make it **feel** good. Game makers call this *juice*: small reactions that tell the player
"that mattered". The console has three ready-made.

One more variable at the top:

\`\`\`js
let hop = { y: 0 };  // a little jump for joy
\`\`\`

Where an acorn is caught, under \`a.gone = true;\`:

\`\`\`js
      burst(a.x, a.y, [6, 5], 8);             // sparks
      hop.y = -8;                             // up...
      tween(hop, { y: 0 }, 20, "bounce");     // ...and back down
\`\`\`

Where one is dropped, under \`lives -= 1;\`:

\`\`\`js
      shake(3, 12);
\`\`\`

And draw the squirrel with the hop added to its height:

\`\`\`js
  rectfill(px, 124 + hop.y, 16, 16, 13);    // the squirrel
\`\`\`

\`burst\` throws out 8 sparks that fade from yellow (6) to orange (5). \`shake\` rattles the whole screen by up to 3 pixels
for 12 frames. \`tween\` slides a number to a new value over some frames: here \`hop.y\` goes from -8 back to 0 in 20 frames,
with a bounce at the end. \`tween\` needs the number to live inside an object, which is why \`hop\` is written \`{ y: 0 }\`.

None of this changes the rules. Play it with and without, and notice how different it feels.`,
    hint: 'Three lines after a catch, one after a miss, and + hop.y in the squirrel\'s rectfill.',
    code: S12,
    check(h) {
      h.frames(1);
      play(h, CATCH);
      h.frames(1);
      if (h.peek('score') !== 1) return 'The catch itself stopped working. Check the lines you added sit inside the same curly brackets as score += 1;';
      if (!h.particles) return 'No sparks when an acorn is caught. Under a.gone = true; add burst(a.x, a.y, [6, 5], 8);';
      if (h.peek('typeof hop') !== 'object') return 'Make the hop at the top: let hop = { y: 0 };';
      if (!(h.peek('hop.y') < 0)) return 'The squirrel does not hop when it catches one. After the burst: hop.y = -8;';
      if (!squirrelYs(h).some((y) => y < 124)) return 'hop.y changes, but the squirrel is still drawn at 124. Add the hop to it: rectfill(px, 124 + hop.y, 16, 16, 13);';
      h.frames(45);
      if (Math.abs(h.peek('hop.y')) > 0.01) return 'The squirrel hops up and never comes down. After hop.y = -8; add tween(hop, { y: 0 }, 20, "bounce");';
      play(h, MISS);
      h.frames(2);
      if (!h.shaking) return 'Nothing shakes when an acorn is dropped. Under lives -= 1; add shake(3, 12);';
      return true;
    },
  },
  {
    title: 'A real squirrel, and sounds',
    text: `Time to swap the box for a picture. A picture you can move around is called a *sprite*. Sprites live on the tile
sheet in the **Art** tab, and each 8 × 8 square of the sheet has a number. This lesson brought two drawings with it: a
squirrel starting at tile 1, and an acorn at tile 3. It also brought two sound effects, named "catch" and "miss".

In \`draw()\`, change the acorn line and the squirrel line to:

\`\`\`js
  for (const a of acorns) spr(3, a.x - 4, a.y - 4);
\`\`\`

\`\`\`js
  spr(1, px, 124 + hop.y, { w: 2, h: 2 });   // the squirrel
\`\`\`

And two sounds in \`update()\`: after the \`burst\` line,

\`\`\`js
      sfx("catch");
\`\`\`

and after the \`shake\` line,

\`\`\`js
      sfx("miss");
\`\`\`

\`spr(tile, x, y)\` draws a tile with its top left corner at x, y. A circle is drawn from its middle, so the acorn moves 4
left and 4 up to sit in the same place. The squirrel is 2 tiles wide and 2 tall, which is what \`{ w: 2, h: 2 }\` says.
\`sfx\` plays a sound effect by its name.

When you finish and keep this game as your own project, you can redraw the squirrel in the Art tab and change the sounds
in the Sound effects tab.`,
    hint: 'Two lines change in draw(), and two short sfx lines are added in update().',
    code: S13,
    check(h) {
      h.frames(1);
      play(h, 'acorns = [{ x: 60, y: 60, vy: 0 }]');
      h.frames(1);
      const sprs = h.called('spr');
      if (!sprs.some((a) => a[0] === 1)) return 'The squirrel is still a box. In draw(): spr(1, px, 124 + hop.y, { w: 2, h: 2 });';
      if (!sprs.some((a) => a[0] === 1 && a[3]?.w === 2 && a[3]?.h === 2)) return 'Only a corner of the squirrel shows. It is 2 tiles wide and 2 tall: spr(1, px, 124 + hop.y, { w: 2, h: 2 });';
      if (!sprs.some((a) => a[0] === 3)) return 'The acorns are still circles. In draw(): for (const a of acorns) spr(3, a.x - 4, a.y - 4);';
      if (h.called('rectfill').some((a) => a[2] === 16 && a[3] === 16)) return 'The brown box is still being drawn as well. Take that rectfill line out: the sprite replaces it.';
      play(h, CATCH);
      h.frames(2);
      if (!h.sounds.includes('catch')) return 'A catch makes no sound yet. After the burst line: sfx("catch");';
      play(h, MISS);
      h.frames(2);
      if (!h.sounds.includes('miss')) return 'A dropped acorn makes no sound yet. After the shake line: sfx("miss");';
      return true;
    },
  },
  {
    title: 'A title screen',
    text: `Right now the game begins the moment it is switched on, ready or not. A title screen gives the player a breath,
and a name to remember.

You already built the machinery: \`mode\`. It only needs a third word. Change its line at the top to:

\`\`\`js
let mode = "title";  // "title", "play" or "over"
\`\`\`

and at the end of \`draw()\`, above the game over part, add:

\`\`\`js
  if (mode === "title") {
    print("ACORN RUSH", 81, 50, 6, 2);
    print("Press {A} to start", 88, 80, 2);
  }
\`\`\`

That is all. \`update()\` already says "if the mode is not play, wait for A and then start a new game", and the title is
not play. Parts of a game like this (title, playing, game over) are often called *scenes* or *states*, and one variable that
names the current one is the simplest way to have them.

You changed the starting value of \`mode\`, so the running game takes it at once and jumps to the title.`,
    hint: 'One word changes at the top, and one if with two prints is added to draw().',
    code: S14,
    check(h) {
      h.frames(1);
      if (h.peek('mode') !== 'title') return 'The game should start on the title. At the top: let mode = "title";';
      h.frames(120, ['right']);
      if (h.peek('acorns.length') > 0 || h.peek('lives') !== 3) return 'The game is already playing behind the title. The top of update() should say: if (mode !== "play") { if (btnp("a")) newGame(); return; }';
      const prints = h.called('print').length;
      h.tap('a');
      if (h.peek('mode') !== 'play') return 'I pressed A on the title and the game did not start.';
      if (prints <= h.called('print').length) return 'Nothing on the screen says this is the title. In draw(): if (mode === "title") { print("ACORN RUSH", 81, 50, 6, 2); print("Press {A} to start", 88, 80, 2); }';
      return true;
    },
  },
  {
    title: 'A best score that stays',
    text: `A best score gives people a reason to play once more. It has to outlive the game: still be there tomorrow.
\`save\` and \`load\` do that. They keep a value under a name, in the player's browser.

At the top:

\`\`\`js
let best = load("best", 0);   // the best score ever, kept between visits
\`\`\`

At the end of \`update()\`, grow the game over line into:

\`\`\`js
  if (lives <= 0) {
    mode = "over";
    if (score > best) {
      best = score;
      save("best", best);
    }
  }
\`\`\`

And show it in \`draw()\`, with the other two numbers:

\`\`\`js
  print("BEST " + best, 104, 4, 6);
\`\`\`

\`load("best", 0)\` means: give me what was saved as "best", or 0 if nothing was saved yet. When a game ends with a higher
score, \`save\` writes the new best down. Play a round, press **Restart**, and the best score is still there.`,
    hint: 'One let with load at the top, the save inside the game over if, and one more print.',
    code: S15,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'best')) return 'Make the best score at the top: let best = load("best", 0);';
      if (h.peek('best') !== 0) return 'With nothing saved yet, best should start at 0: let best = load("best", 0);';
      play(h, `score = 12; lives = 1; ${MISS}`);
      h.frames(3);
      if (h.peek('mode') !== 'over') return 'The game should still end when the last life goes.';
      if (h.peek('best') !== 12) return 'The game ended on 12 points, and that should be the new best. When the game ends: if (score > best) { best = score; save("best", best); }';
      h.reboot();
      h.frames(1);
      if (h.peek('best') !== 12) return 'I switched the console off and on, and the best score was forgotten. Write it down with save("best", best); and read it back with let best = load("best", 0);';
      play(h, `score = 3; lives = 1; ${MISS}`);
      h.frames(3);
      if (h.peek('best') !== 12) return 'A game that ended on 3 replaced a best score of 12. Only save when score > best.';
      h.run('best = 47');
      h.frames(1);
      if (!h.printed('47')) return 'It is remembered. Now show it: in draw(), print("BEST " + best, 104, 4, 6);';
      return true;
    },
  },
  {
    title: 'The mouse too',
    text: `Last step. Not everybody likes arrow keys, and on a phone or tablet there are none. Let the squirrel follow the
mouse while its button is held (a finger on a touch screen counts as the mouse).

In \`update()\`, under the two \`btn\` lines and **above** the \`clamp\` line:

\`\`\`js
  if (mbtn()) px = mouse().x - 8;   // hold the mouse button: follow the pointer
\`\`\`

Let a click start the game as well. Change the \`btnp\` line near the top of \`update()\` to:

\`\`\`js
    if (btnp("a") || mbtnp()) newGame();
\`\`\`

And tell the player, by changing the two messages in \`draw()\`:

\`\`\`js
    print("Press {A} or click to start", 70, 80, 2);
\`\`\`

\`\`\`js
    print("Press {A} or click to play again", 60, 84, 2);
\`\`\`

\`mouse()\` gives the pointer's place on the game screen, and \`mouse().x\` is how far across. Taking 8 off puts the middle
of the squirrel under the pointer. \`mbtn()\` and \`mbtnp()\` are \`btn\` and \`btnp\` for the mouse button. \`||\` means "or".
Because the new line sits above \`clamp\`, the squirrel still cannot leave the screen.

That is a whole game. Press **Check** one last time.`,
    hint: 'One new line above clamp, "|| mbtnp()" added to the start line, and two messages reworded.',
    code: S16,
    check(h) {
      h.frames(1);
      h.mouse(150, 100);
      h.click();
      if (h.peek('mode') !== 'play') return 'I clicked on the title and the game did not start. Near the top of update(): if (btnp("a") || mbtnp()) newGame();';
      play(h, 'px = 20');
      h.frames(3);
      if (h.peek('px') !== 20) return 'The squirrel follows the pointer even when the button is not held. Only follow while it is: if (mbtn()) px = mouse().x - 8;';
      h.mouse(150, 100, true);
      h.frames(3);
      const px = h.peek('px');
      if (!(px >= 130 && px <= 150)) return 'I held the mouse button over the screen and the squirrel did not come. Above the clamp line: if (mbtn()) px = mouse().x - 8;';
      h.mouse(239, 100, true);
      h.frames(3);
      if (h.peek('px') > 224) return 'The mouse can drag the squirrel off the edge. Put the mouse line above the clamp line.';
      h.mouse(150, 100, false);
      h.run('px = 100');
      h.frames(10, ['left']);
      if (!(h.peek('px') < 100)) return 'The arrow keys stopped working. Keep the two btn lines as well as the mouse line.';
      return true;
    },
  },
];

// ---------- the art and sounds the lesson brings ----------

const SQUIRREL = [
  '..d...d.........',
  '.ddd.ddd....55..',
  '.ddddddd...5555.',
  'ddddddddd.555555',
  'dd1ddd1dd.556655',
  'dd1ddd1dd.56..55',
  'ddddeddddd5...55',
  '.ddeeedd.55..555',
  '..ddddd..55.555.',
  '.ddeeedd.55555..',
  'ddeeeeedd5555...',
  'ddeeeeeddd55....',
  'ddeeeeedd.......',
  '.ddeeedd........',
  '.dd...dd........',
  'ddd...ddd.......',
];
const ACORN = [
  '...11...',
  '..dddd..',
  '.dddddd.',
  '.d1d1dd.',
  '.555565.',
  '.555565.',
  '..5555..',
  '...55...',
];

/** The project the lesson runs in: no code yet (the Guide puts the learner's in), a squirrel, an acorn and two sounds. */
function cart() {
  const c = makeCart('Acorn Rush', { 'main.js': S0 });
  art(c, 1, 0, SQUIRREL);     // tiles 1, 2, 33 and 34: a 16 × 16 picture
  art(c, 3, 0, ACORN);
  sfx(c, 0, 'catch', { speed: 3, steps: [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 9]] });
  sfx(c, 1, 'miss', { speed: 4, steps: [['E3', 12], ['C3', 11], ['A2', 9], ['F2', 6]] });
  return c;
}

export default {
  id: 'acorn-rush',
  title: 'Acorn Rush',
  blurb: 'A squirrel, falling acorns, three lives. A whole game from an empty file, in 16 small steps.',
  intro: `You start with an empty game and finish with a real one: a title screen, a score, three lives, sounds and a best
score that is still there tomorrow. Each step adds a few lines and one idea. Type them into the box, watch the game change on
the console, then press **Check**.`,
  controls: 'Arrow keys or a gamepad move the squirrel. A is the Z key. Click the game screen first so it has the keyboard.',
  start: S0,
  steps,
  finish: `You built **Acorn Rush**, all of it: drawing, movement, gravity, collision, lists, lives, a title, saving and
the mouse. Those same ideas are inside every game on this console.

Press **Keep as a project** and it becomes yours. Then make it your own: redraw the squirrel in the Art tab, change the
sounds, add a golden acorn worth five points, or a rock to dodge.`,
  cart,
};
