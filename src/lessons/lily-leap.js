// =====================================================================
//  lily-leap.js: the build-along "Lily Leap"
// ---------------------------------------------------------------------
//  A shorter lesson about movement: a frog that falls, jumps, hops low
//  or high, stands on lily pads, and forgives a press that came a
//  moment too late or too early. Seven steps, drawn with boxes only.
//
//  The frog can already walk when the lesson starts, so every step is
//  about one piece of jump physics. See acorn-rush.js for how a lesson
//  is put together, and tests/lessons.test.js for what is checked.
// =====================================================================

const HEAD = `// LILY LEAP
// A frog, some lily pads, and the numbers that make a jump feel good.
`;

const DRAW0 = `function draw() {
  cls(10);                          // the night sky
  rectfill(0, 148, 240, 12, 8);     // the bank
  rectfill(x, y, 12, 12, 7);        // the frog
  rectfill(x + 2, y + 2, 2, 2, 1);  // and its two eyes
  rectfill(x + 8, y + 2, 2, 2, 1);
}
`;

const WALK = `  if (btn("left")) x -= 2;
  if (btn("right")) x += 2;
  x = clamp(x, 0, W - 12);
`;

const S0 = `${HEAD}
let x = 30;        // the frog's left side
let y = 60;        // the frog's top

function update() {
${WALK}}

${DRAW0}`;

const S1 = `${HEAD}
let x = 30;        // the frog's left side
let y = 60;        // the frog's top
let vy = 0;        // how fast it moves down (minus means up)
let onGround = false;

function update() {
${WALK}
  vy += 0.3;                        // gravity pulls a little more each frame
  y += vy;
  onGround = false;
  if (y > 136) {                    // the bank is at 148 and the frog is 12 tall
    y = 136;
    vy = 0;
    onGround = true;
  }
}

${DRAW0}`;

const S2 = S1.replace(`${WALK}\n`, `${WALK}\n  if (btnp("a") && onGround) vy = -5.5;    // jump\n\n`);

const S3 = S2.replace('    // jump\n', '    // jump\n  if (btnr("a") && vy < 0) vy *= 0.4;      // let go early: a short hop\n');

const PADS = `const pads = [
  { x: 0, y: 148, w: 240 },         // the bank
  { x: 64, y: 120, w: 52 },
  { x: 140, y: 94, w: 52 },
  { x: 60, y: 68, w: 48 },
  { x: 150, y: 44, w: 52 },
];
`;

const LAND = `  vy += 0.3;                        // gravity pulls a little more each frame
  onGround = false;
  for (const p of pads) {
    const lined = x + 12 > p.x && x < p.x + p.w;    // is the frog over this pad?
    const feet = y + 12;
    // falling, with its feet above the pad now and at or past it after this frame
    if (lined && vy >= 0 && feet <= p.y && feet + vy >= p.y) {
      y = p.y - 12;                 // stand on it
      vy = 0;
      onGround = true;
    }
  }
  y += vy;
`;

const DRAW4 = DRAW0.replace('  rectfill(x, y, 12, 12, 7);        // the frog', '  for (const p of pads) rectfill(p.x, p.y, p.w, 5, 8);\n  rectfill(x, y, 12, 12, 7);        // the frog');

const S4 = `${HEAD}
let x = 30;        // the frog's left side
let y = 60;        // the frog's top
let vy = 0;        // how fast it moves down (minus means up)
let onGround = false;

${PADS}
function update() {
${WALK}
  if (btnp("a") && onGround) vy = -5.5;    // jump
  if (btnr("a") && vy < 0) vy *= 0.4;      // let go early: a short hop

${LAND}}

${DRAW4}`;

const S5 = S4
  .replace('let onGround = false;\n', 'let onGround = false;\nlet coyote = 99;   // frames since the frog last stood on something\n')
  .replace('  if (btnp("a") && onGround) vy = -5.5;    // jump\n', '  if (btnp("a") && coyote < 6) {    // jump, even a moment after leaving an edge\n    vy = -5.5;\n    coyote = 99;                    // one jump each time it stands\n  }\n')
  .replace('  y += vy;\n', '  y += vy;\n  if (onGround) coyote = 0;\n  else coyote += 1;\n');

const S6 = S5
  .replace('let coyote = 99;   // frames since the frog last stood on something\n', 'let coyote = 99;   // frames since the frog last stood on something\nlet wish = 99;     // frames since A was pressed\n')
  .replace('  if (btnp("a") && coyote < 6) {    // jump, even a moment after leaving an edge\n    vy = -5.5;\n    coyote = 99;                    // one jump each time it stands\n  }\n',
    '  if (btnp("a")) wish = 0;          // remember the press for a moment\n  else wish += 1;\n  if (wish < 6 && coyote < 6) {     // wanted lately, and stood lately: jump\n    vy = -5.5;\n    coyote = 99;                    // one jump each time it stands\n    wish = 99;                      // and one jump for each press\n  }\n');

const S7 = S6
  .replace('let wish = 99;     // frames since A was pressed\n', 'let wish = 99;     // frames since A was pressed\nlet fly = { x: 176, y: 30 };      // the firefly, above the top pad\nlet at = 4;        // which pad it is over\nlet got = 0;\n')
  .replace('  if (onGround) coyote = 0;\n  else coyote += 1;\n', `  if (onGround) coyote = 0;
  else coyote += 1;

  if (dist(x + 6, y + 6, fly.x, fly.y) < 10) {    // the frog's middle is close to it
    got += 1;
    burst(fly.x, fly.y, [6, 2], 10);
    at = (at + 1) % pads.length;    // on to the next pad, round and round
    fly.x = pads[at].x + pads[at].w / 2;
    fly.y = pads[at].y - 14;
  }
`)
  .replace('  rectfill(x + 8, y + 2, 2, 2, 1);\n', '  rectfill(x + 8, y + 2, 2, 2, 1);\n  circfill(fly.x, fly.y, 2, 6);     // the firefly\n  print("FIREFLIES " + got, 4, 4, 2);\n');

// ---------- helpers for the checks ----------

const isNum = (h, name) => h.peek(`typeof ${name}`) === 'number';
const near = (a, b, by = 0.6) => Math.abs(a - b) <= by;
/** Let the frog come to rest. */
const settle = (h, n = 150) => h.frames(n);
/** Hold A for `hold` frames, watch for `watch` frames in all, and say how far up the frog got. */
function jump(h, hold = 30, watch = 70) {
  const y0 = h.peek('y');
  let top = y0;
  const see = () => { top = Math.min(top, h.peek('y')); };
  h.frames(hold, ['a'], see);
  h.frames(Math.max(0, watch - hold), [], see);
  return y0 - top;
}
/** The pads as the learner wrote them, the lowest one (the bank) and one to stand on. */
function padsOf(h) {
  const list = h.peek('pads.map((p) => ({ x: p.x, y: p.y, w: p.w }))');
  if (!Array.isArray(list) || list.length < 3 || list.some((p) => ![p.x, p.y, p.w].every(Number.isFinite))) return null;
  const bank = list.reduce((a, b) => (b.y > a.y ? b : a));
  const pad = list.find((p) => p !== bank && p.w >= 20 && p.w < 200 && bank.y - p.y > 12 && bank.y - p.y < 40);
  return { list, bank, pad };
}
/** Stand the frog on the right-hand end of a pad, then walk off it. Returns after the first frame in the air. */
function walkOff(h, pad) {
  h.run(`x = ${pad.x + pad.w - 3}; y = ${pad.y - 12}; vy = 0`);
  h.frames(4);
  h.frames(2, ['right']);
}

// ---------- the steps ----------

const steps = [
  {
    title: 'Gravity, and ground to land on',
    text: `The frog can walk already, but it hangs in the air like a picture on a wall. Things fall, so give it a falling
speed. Two variables at the top, under \`y\`:

\`\`\`js
let vy = 0;        // how fast it moves down (minus means up)
let onGround = false;
\`\`\`

and at the end of \`update()\`:

\`\`\`js
  vy += 0.3;                        // gravity pulls a little more each frame
  y += vy;
  onGround = false;
  if (y > 136) {                    // the bank is at 148 and the frog is 12 tall
    y = 136;
    vy = 0;
    onGround = true;
  }
\`\`\`

\`vy\` is the frog's *velocity*: how far it moves down each frame. Gravity is one small number added to it every frame, so a
fall starts slow and gets faster. The \`if\` is the ground: when the frog would sink into the bank, put it back on top and
stop its fall. \`onGround\` remembers whether it is standing. The next step needs that.

Type the lines and the frog drops. Press **Restart** to watch the fall again.`,
    hint: 'Two lets at the top. The other eight lines go at the end of update(), after the clamp line.',
    code: S1,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'vy')) return 'Give the frog a falling speed. At the top: let vy = 0;';
      const y0 = h.peek('y');
      h.frames(8);
      const y1 = h.peek('y');
      settle(h);
      const y = h.peek('y');
      if (!(y > y0 + 5)) return 'The frog is still hanging in the air. At the end of update(): vy += 0.3; and then y += vy;';
      if (y > 137) return 'The frog fell through the bank and kept going. Catch it: if (y > 136) { y = 136; vy = 0; onGround = true; }';
      if (!near(y, 136)) return 'The frog should come to rest with its feet on the bank, at y = 136.';
      if (!(y1 - y0 < 20)) return 'The frog drops like a stone. Gravity should be a small number: vy += 0.3;';
      if (h.peek('onGround') !== true) return 'It lands. Now remember that it is standing: onGround = true; inside the if (and onGround = false; just above it).';
      return true;
    },
  },
  {
    title: 'Jump',
    text: `A jump is one line. In \`update()\`, after the \`clamp\` line and **before** the gravity lines:

\`\`\`js
  if (btnp("a") && onGround) vy = -5.5;    // jump
\`\`\`

Jumping is just a sudden speed upwards. Up is minus, because \`y\` counts down from the top of the screen. After that the
gravity you wrote does everything: it eats away at the speed until the frog stops rising, then pulls it back down. That curve
is why jumps in games look right.

Two things keep it honest. \`btnp\` is true only on the frame A goes down, so holding the button does not bounce for ever.
And \`onGround\` means no jumping in mid-air.

A is the Z key. Click the game screen first. Try changing -5.5 and 0.3 and feel how the jump changes: a bigger first number
jumps higher, a bigger gravity makes it snappier.`,
    hint: 'The line goes between the walking and the gravity, so the new speed is used in the same frame.',
    code: S2,
    check(h) {
      settle(h);
      const rise = jump(h, 30);
      if (rise < 12) return 'I pressed A and the frog stayed on the bank. Before the gravity lines: if (btnp("a") && onGround) vy = -5.5;';
      settle(h, 30);
      if (!near(h.peek('y'), 136)) return 'The frog jumps but does not come back to the bank. Keep the gravity and ground lines from the last step.';
      // a second press in mid-air must not help
      const y0 = h.peek('y');
      let top = y0;
      const see = () => { top = Math.min(top, h.peek('y')); };
      h.frames(1, ['a'], see); h.frames(9, [], see); h.frames(1, ['a'], see); h.frames(50, [], see);
      if (y0 - top > rise + 6) return 'The frog can jump again in mid-air. Only jump when it is standing: btnp("a") && onGround';
      settle(h, 30);
      let low = 999;
      h.frames(110, ['a'], (i) => { if (i > 60) low = Math.min(low, h.peek('y')); });
      if (low < 134) return 'Holding A makes the frog bounce for ever. Use btnp (pressed just now), not btn (held).';
      return true;
    },
  },
  {
    title: 'Short hops and high jumps',
    text: `Every jump is the same height now. In the games you know, a quick tap is a small hop and a long press is a full
jump. That gives the player control, and it is one more line, straight after the jump line:

\`\`\`js
  if (btnr("a") && vy < 0) vy *= 0.4;      // let go early: a short hop
\`\`\`

\`btnr\` has an r for "released": it is true on the frame the button comes up. If the frog is still going up at that moment
(\`vy < 0\`), most of its upward speed is taken away, so it tops out early. Hold the button all the way and nothing is cut.

The 0.4 is how much speed is kept. Try 0 (stops dead, feels stiff) and 0.8 (hardly any difference).`,
    hint: 'One line, right under the jump line.',
    code: S3,
    check(h) {
      settle(h);
      const big = jump(h, 30);
      settle(h, 30);
      const small = jump(h, 2);
      if (big < 30) return 'A long press should still give the full jump. Check the jump line is still: if (btnp("a") && onGround) vy = -5.5;';
      if (small < 4) return 'A quick tap should still be a small hop, not nothing. Keep some of the speed: vy *= 0.4;';
      if (small > big * 0.7) return 'A quick tap jumps as high as a long press. When A is let go on the way up, cut the speed: if (btnr("a") && vy < 0) vy *= 0.4;';
      return true;
    },
  },
  {
    title: 'Lily pads',
    text: `Now somewhere to jump to. This is the biggest step of the lesson, and **Show me** has the answer if it tangles.

Each pad is a bundle of numbers: where it is and how wide. The bank becomes the first pad, so one rule covers everything.
Add the list above \`update()\`:

\`\`\`js
const pads = [
  { x: 0, y: 148, w: 240 },         // the bank
  { x: 64, y: 120, w: 52 },
  { x: 140, y: 94, w: 52 },
  { x: 60, y: 68, w: 48 },
  { x: 150, y: 44, w: 52 },
];
\`\`\`

In \`update()\`, **replace** the gravity and ground lines (from \`vy += 0.3\` to the end) with:

\`\`\`js
  vy += 0.3;                        // gravity pulls a little more each frame
  onGround = false;
  for (const p of pads) {
    const lined = x + 12 > p.x && x < p.x + p.w;    // is the frog over this pad?
    const feet = y + 12;
    // falling, with its feet above the pad now and at or past it after this frame
    if (lined && vy >= 0 && feet <= p.y && feet + vy >= p.y) {
      y = p.y - 12;                 // stand on it
      vy = 0;
      onGround = true;
    }
  }
  y += vy;
\`\`\`

And draw the pads, in \`draw()\` just before the frog:

\`\`\`js
  for (const p of pads) rectfill(p.x, p.y, p.w, 5, 8);
\`\`\`

The \`if\` asks four things. Is the frog lined up with the pad? Is it falling (\`vy >= 0\`)? Are its feet above the pad now?
Would they be at or below it after this frame's move? Only then does it land. Because of "is it falling", the frog can jump
**up through** a pad from underneath and land on top, which is how platforms work in most games.

Walk off the end of a pad and nothing says yes, so \`onGround\` stays false and gravity takes over.`,
    hint: 'The old "if (y > 136)" block goes away: the bank is now the first pad in the list.',
    code: S4,
    check(h) {
      h.frames(1);
      if (h.peek('typeof pads') === 'undefined') return 'Make the list of pads above update(): const pads = [ { x: 0, y: 148, w: 240 }, ... ];';
      const p = padsOf(h);
      if (!p) return 'pads should be a list of at least three pads, each with x, y and w: { x: 64, y: 120, w: 52 }';
      if (!p.pad) return 'I need a pad the frog can reach from the bank: one about 28 above it, like { x: 64, y: 120, w: 52 }';
      const { bank, pad } = p;
      h.run(`x = ${pad.x + 10}; y = ${pad.y - 50}; vy = 0`);
      h.frames(60);
      if (h.peek('y') > pad.y) return 'The frog fell straight through a pad. Inside the loop, land when lined && vy >= 0 && feet <= p.y && feet + vy >= p.y';
      if (!near(h.peek('y'), pad.y - 12)) return 'The frog should stand with its feet on the pad: y = p.y - 12;';
      if (h.pixel(pad.x + pad.w - 4, pad.y + 2) === h.pixel(pad.x + pad.w - 4, pad.y - 8)) return 'The frog is standing on a pad I cannot see. In draw(): for (const p of pads) rectfill(p.x, p.y, p.w, 5, 8);';
      h.run(`x = ${bank.x + 4}; y = ${pad.y - 12}; vy = 0`);
      h.frames(80);
      if (near(h.peek('y'), pad.y - 12)) return 'The frog stands in the air beside a pad. Set onGround = false; before the loop, and only land when it is lined up: x + 12 > p.x && x < p.x + p.w';
      if (!near(h.peek('y'), bank.y - 12)) return 'After leaving a pad the frog should fall to the bank and stop there. Is the bank the first pad in the list?';
      h.run(`x = ${pad.x + 10}`);
      h.frames(2);
      jump(h, 30, 80);
      if (!near(h.peek('y'), pad.y - 12)) return 'From underneath, the frog should jump up through a pad and land on top. Only land while it is falling: vy >= 0';
      return true;
    },
  },
  {
    title: 'Coyote time',
    text: `Run off the end of a pad and press jump a hair too late: nothing. It feels unfair, because to your eyes you were
still on the pad. Good platform games quietly forgive this. The trick is named after the cartoon coyote who runs off a cliff
and does not fall until he looks down.

Instead of "is it standing right now?", ask "was it standing in the last few frames?". Add a counter at the top:

\`\`\`js
let coyote = 99;   // frames since the frog last stood on something
\`\`\`

Keep it up to date at the very end of \`update()\`:

\`\`\`js
  if (onGround) coyote = 0;
  else coyote += 1;
\`\`\`

And change the jump line to use it:

\`\`\`js
  if (btnp("a") && coyote < 6) {    // jump, even a moment after leaving an edge
    vy = -5.5;
    coyote = 99;                    // one jump each time it stands
  }
\`\`\`

Six frames is a tenth of a second: too short to see, long enough to feel fair. Setting \`coyote = 99\` after a jump matters,
or for those six frames the frog could jump a second time in the air.`,
    hint: 'A let at the top, two lines at the very end of update(), and the jump line grows curly brackets.',
    code: S5,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'coyote')) return 'Make the counter at the top: let coyote = 99;';
      const p = padsOf(h);
      if (!p?.pad) return 'Keep the list of pads from the last step: the first one is the bank, the second is at { x: 64, y: 120, w: 52 }.';
      walkOff(h, p.pad);
      if (h.peek('onGround') !== false) return 'I could not walk the frog off the end of a pad to test this. Is the walking code still there?';
      h.frames(2);
      h.frames(1, ['a']);
      if (!(h.peek('vy') < 0)) return 'I pressed A three frames after the frog left the edge, and it did not jump. Jump when btnp("a") && coyote < 6, and count: if (onGround) coyote = 0; else coyote += 1;';
      settle(h);
      walkOff(h, p.pad);
      h.frames(8);
      h.frames(1, ['a']);
      if (h.peek('vy') < 0) return 'The frog can still jump long after it left the edge. The window is short: coyote < 6';
      settle(h);
      h.frames(1, ['a']); h.frames(1); h.frames(1, ['a']);
      if (h.peek('vy') < -4) return 'The frog can jump twice in a row. When it jumps, close the window: coyote = 99;';
      settle(h);
      if (jump(h, 30) < 30) return 'An ordinary jump from the ground should still work.';
      return true;
    },
  },
  {
    title: 'A press a moment early',
    text: `The opposite mistake is just as common: pressing jump a moment **before** landing. The frog is still in the air,
so the press is thrown away, and the player feels the game ignored them.

The cure is the same idea turned round: remember the press for a few frames. Another counter at the top:

\`\`\`js
let wish = 99;     // frames since A was pressed
\`\`\`

Then **replace** the jump block with:

\`\`\`js
  if (btnp("a")) wish = 0;          // remember the press for a moment
  else wish += 1;
  if (wish < 6 && coyote < 6) {     // wanted lately, and stood lately: jump
    vy = -5.5;
    coyote = 99;                    // one jump each time it stands
    wish = 99;                      // and one jump for each press
  }
\`\`\`

Now a jump happens when two things were both true lately: the player asked for one, and the frog had something under it.
Neither has to be true on the exact same frame. Players never notice this is there. They only notice when it is missing.`,
    hint: 'The jump no longer asks btnp directly. btnp only resets wish, and the jump asks wish < 6.',
    code: S6,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'wish')) return 'Make the second counter at the top: let wish = 99;';
      const p = padsOf(h);
      if (!p) return 'Keep the list of pads from the earlier step.';
      const drop = `x = ${p.bank.x + 4}; y = ${p.bank.y - 12 - 60}; vy = 0; coyote = 99; wish = 99`;
      // how many frames does this fall take?
      h.run(drop);
      let lands = -1;
      h.frames(90, [], (i) => { if (h.peek('onGround') === true) { lands = i; return false; } return true; });
      if (lands < 14) return 'I could not time a fall to test this. Is the gravity still vy += 0.3?';
      const jumpedAfterPressAt = (frame) => {
        h.run(drop);
        let jumped = false;
        h.frames(frame);
        h.frames(1, ['a']);
        h.frames(lands - frame + 12, [], () => { if (h.peek('vy') < -3) jumped = true; });
        return jumped;
      };
      if (!jumpedAfterPressAt(lands - 3)) return 'I pressed A three frames before the frog landed, and it did not jump when it touched down. Remember the press: if (btnp("a")) wish = 0; else wish += 1; and jump when wish < 6 && coyote < 6';
      if (jumpedAfterPressAt(lands - 13)) return 'A press from long before the landing still made it jump. Only for a moment: wish < 6';
      settle(h);
      const rise = jump(h, 30);
      if (rise < 30) return 'An ordinary jump from the ground should still work.';
      settle(h, 40);
      let low = 999;
      h.frames(110, ['a'], (i) => { if (i > 60) low = Math.min(low, h.peek('y')); });
      if (low < p.bank.y - 14) return 'Holding A makes the frog jump again and again. When it jumps, use the press up: wish = 99;';
      return true;
    },
  },
  {
    title: 'Something to reach',
    text: `The frog moves well now. Give it a reason to: a firefly that waits above a pad and flits to the next one when it
is caught.

Three variables at the top:

\`\`\`js
let fly = { x: 176, y: 30 };      // the firefly, above the top pad
let at = 4;        // which pad it is over
let got = 0;
\`\`\`

At the very end of \`update()\`:

\`\`\`js
  if (dist(x + 6, y + 6, fly.x, fly.y) < 10) {    // the frog's middle is close to it
    got += 1;
    burst(fly.x, fly.y, [6, 2], 10);
    at = (at + 1) % pads.length;    // on to the next pad, round and round
    fly.x = pads[at].x + pads[at].w / 2;
    fly.y = pads[at].y - 14;
  }
\`\`\`

And at the end of \`draw()\`:

\`\`\`js
  circfill(fly.x, fly.y, 2, 6);     // the firefly
  print("FIREFLIES " + got, 4, 4, 2);
\`\`\`

\`dist\` measures how far apart two points are. The frog's middle is 6 across and 6 down from its corner. \`%\` is "the
remainder after dividing": counting 0, 1, 2, 3, 4 and then back to 0, so the firefly goes round the pads for ever.

That is the whole lesson. Every number in this file changes how the frog feels: gravity, jump speed, the 0.4, the two sixes.
Keep it as a project and tune them until it feels like yours.`,
    hint: 'Three lets, one if block at the end of update(), two lines at the end of draw().',
    code: S7,
    check(h) {
      h.frames(1);
      if (!isNum(h, 'got')) return 'Count the fireflies. At the top: let got = 0;';
      const f = h.peek('({ x: fly.x, y: fly.y })');
      if (!f || !Number.isFinite(f.x) || !Number.isFinite(f.y)) return 'Make the firefly at the top: let fly = { x: 176, y: 30 };';
      if (h.pixel(f.x, f.y) === h.pixel(f.x + 14, f.y - 6)) return 'I cannot see the firefly. At the end of draw(): circfill(fly.x, fly.y, 2, 6);';
      h.frames(40);
      if (h.peek('got') !== 0) return 'The firefly was caught while the frog was nowhere near it. Check the distance: dist(x + 6, y + 6, fly.x, fly.y) < 10';
      h.run(`x = ${f.x - 6}; y = ${f.y - 6}; vy = 0`);
      h.frames(3);
      const got = h.peek('got');
      if (got < 1) return 'The frog touched the firefly and nothing was counted. At the end of update(): if (dist(x + 6, y + 6, fly.x, fly.y) < 10) { got += 1; ... }';
      const g = h.peek('({ x: fly.x, y: fly.y })');
      if (got > 1 || (g.x === f.x && g.y === f.y)) return 'The firefly should move on when it is caught, or it is counted every frame. Give it a new place: fly.x = pads[at].x + pads[at].w / 2; fly.y = pads[at].y - 14;';
      h.run('got = 37');
      h.frames(1);
      if (!h.printed('37')) return 'Show the count: at the end of draw(), print("FIREFLIES " + got, 4, 4, 2);';
      return true;
    },
  },
];

export default {
  id: 'lily-leap',
  title: 'Lily Leap',
  blurb: 'A frog and the physics of a good jump: gravity, short hops, lily pads and two kinds of forgiveness. 7 steps.',
  intro: `This one is about how movement **feels**. You start with a frog that can walk, and add one piece of jump physics
at a time. After every step, play with the frog for a moment before moving on: the point is in your hands, not on the page.`,
  controls: 'Arrow keys or a gamepad walk. A is the Z key and jumps. Click the game screen first so it has the keyboard.',
  start: S0,
  steps,
  finish: `You built the movement that sits under every platform game: a velocity, gravity, a jump you can shorten, pads to
land on, and two small kindnesses (coyote time and the early press) that players feel without ever seeing.

Press **Keep as a project** to make it yours. Then try: more pads, a pad that moves, a second firefly, or a faster fall
(add a little extra to \`vy\` while it is above 0) for a snappier jump.`,
};
