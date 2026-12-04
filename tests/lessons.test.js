// Headless tests for the build-along lessons (src/lessons/) and the checker that marks them
// (src/help/checker.js). A lesson is only worth following if its own answers pass, and a check
// is only worth having if it can fail. So for every step of every lesson:
//   - the step's answer code passes the step's check
//   - the code from the step before FAILS it (with a sentence, not a crash)
//   - empty code and code with a typing mistake get a kind message, never an exception
//   - the answer runs 300 frames with buttons and the mouse going, without an error
//   - typing the answer into the running game (a live edit from the step before) does not crash it
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Gfx } from '../src/console/gfx.js';
import { Input, BUTTONS } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { emptyCart } from '../src/cart.js';
import { LESSONS, lessonById } from '../src/lessons/index.js';
import { Harness, grade, diffLines } from '../src/help/checker.js';
import { renderMarkdown } from '../src/markdown.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const silent = { sound() {}, play() {}, quiet() {}, playMusic() {}, stopMusic() {}, playSfx() {}, setRam() {}, musicPlaying: false };
const cartFor = (lesson, code) => {
  const cart = lesson.cart ? lesson.cart() : emptyCart(lesson.title);
  cart.files = [{ name: 'main.js', code }];
  return cart;
};
const mark = (lesson, step, code) => grade(step.check, code, { cart: lesson.cart?.() });

// ---------- the harness itself ----------
{
  const h = new Harness(`let n = 0, big = { v: 1 };
function update() { if (btn("right")) n += 1; if (mbtnp()) n += 100; watch("n", n); }
function draw() { cls(3); rectfill(10, 20, 30, 40, 6); print("N " + n, 2, 2, 2); }`);
  assert.equal(h.boot(), true);
  h.frames(5, ['right']);
  assert.equal(h.peek('n'), 5);
  assert.equal(h.watch('n'), 5);
  h.frames(3);
  assert.equal(h.peek('n'), 5, 'buttons are let go after frames()');
  h.run('n = 40; big.v = 7');
  assert.equal(h.peek('n + big.v'), 47);
  assert.throws(() => h.run('nothing = 1'), /did not work/);
  assert.equal(h.peek('nothing'), undefined);
  h.mouse(100, 50);
  h.click();
  assert.equal(h.peek('n'), 140, 'one click is seen exactly once');
  assert.equal(h.pixel(0, 100), 3);
  assert.equal(h.pixel(10, 20), 6);
  assert.equal(h.count(6), 30 * 40);
  assert.deepEqual(h.box(6), { x: 10, y: 20, w: 30, h: 40, cx: 24.5, cy: 39.5 });
  assert.ok(h.colours().includes(3) && h.colours().includes(6));
  assert.notEqual(h.snap([0, 0, 50, 50]), h.snap([100, 100, 50, 50]));
  assert.equal(h.snap([100, 100, 50, 50]), h.snap([150, 100, 50, 50]));
  assert.ok(h.printed('140'));
  assert.equal(h.called('rectfill').length, 1);
  assert.ok(h.uses('rectfill') && !h.uses('circfill'));
  h.dispose();
  console.log('the checking harness presses, clicks, looks and peeks');
}

// grade(): messages, never exceptions
{
  const check = (h) => { h.frames(2); return h.peek('typeof score') === 'number' ? true : 'Make a score.'; };
  assert.deepEqual(grade(check, 'let score = 0;'), { pass: true, message: 'Yes! That works.' });
  assert.equal(grade(check, 'function draw() {}').message, 'Make a score.');
  assert.match(grade(check, '').message, /no code yet/);
  const typo = grade(check, 'let score = 0;\nfunction draw() { cls(1;\n}');
  assert.equal(typo.pass, false);
  assert.ok(typo.error && typo.message.length > 20);
  const crash = grade(check, 'let score = 0;\nfunction update() { scoer += 1; }');
  assert.equal(crash.pass, false);
  assert.match(crash.message, /line 2/);
  assert.match(crash.message, /score/, 'the plain-words hint suggests the right name');
  const confused = grade((h) => { h.run('lives = 3'); return true; }, 'let score = 0;');
  assert.equal(confused.pass, false);
  assert.match(confused.message, /names in your code/);
  // a check is repeatable: random numbers are the same every time it runs, and Math.random is put back
  const random = Math.random;
  const roll = () => grade((h) => String(h.peek('rnd(1000)')), 'function draw() {}').message;
  assert.equal(roll(), roll());
  assert.equal(Math.random, random);
  console.log('grading answers with a sentence for empty, broken and crashing code');
}

// diffLines(): what "Show me" shows
{
  const d = diffLines('a\nb\nc\nd\ne\nf', 'a\nb\nX\nd\ne\nf\ng', 1);
  assert.deepEqual(d.map((x) => `${x.kind[0]}${x.text}`), ['sb', 'dc', 'aX', 'sd', 'g', 'sf', 'ag']);
  assert.deepEqual(diffLines('a\nb', 'a\nb'), []);
}

// ---------- every lesson, every step ----------
assert.ok(LESSONS.length >= 2);
assert.equal(lessonById('nope'), null);
let seed = 13579;
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const nav = JSON.parse(fs.readFileSync(new URL('../docs/nav.json', import.meta.url), 'utf8'));

for (const lesson of LESSONS) {
  assert.match(lesson.id, /^[\w-]+$/);
  assert.equal(lessonById(lesson.id), lesson);
  for (const key of ['title', 'blurb', 'intro', 'start', 'finish', 'controls']) assert.ok(typeof lesson[key] === 'string' && lesson[key].trim(), `${lesson.id}: needs ${key}`);
  assert.ok(lesson.steps.length >= 6, `${lesson.id}: too few steps`);

  // it has a page in the Guide, and that page holds its block
  const page = `build-${lesson.id}`;
  assert.ok(nav.some((g) => g.pages.some(([name]) => name === page)), `${page} is not in docs/nav.json`);
  const md = fs.readFileSync(new URL(`../docs/${page}.md`, import.meta.url), 'utf8');
  assert.match(renderMarkdown(md), new RegExp(`class="md-build" data-lesson="${lesson.id}"`), `docs/${page}.md has no build block for ${lesson.id}`);

  // before step 1: the starting code runs, and does not pass step 1 already
  let before = lesson.start;
  lesson.steps.forEach((step, n) => {
    const name = `${lesson.id} step ${n + 1} "${step.title}"`;
    for (const key of ['title', 'text', 'hint', 'code']) assert.ok(typeof step[key] === 'string' && step[key].trim(), `${name}: needs ${key}`);
    assert.equal(typeof step.check, 'function', `${name}: needs check`);
    assert.notEqual(step.code, before, `${name}: its code is the same as the step before`);
    assert.doesNotMatch(step.text + step.hint, /—/, `${name}: no em dashes in the text`);
    assert.ok(renderMarkdown(step.text).includes('<pre>'), `${name}: the text should show the lines to add`);
    // every line the text shows in a code block is really in the answer
    for (const block of step.text.matchAll(/```js\n([\s\S]*?)```/g)) {
      for (const line of block[1].split('\n')) if (line.trim()) assert.ok(step.code.includes(line), `${name}: the text shows a line that is not in its code:\n${line}`);
    }

    // 1. the answer passes
    const right = mark(lesson, step, step.code);
    assert.equal(right.pass, true, `${name}: its own answer fails its check: ${right.message}`);
    assert.deepEqual(mark(lesson, step, step.code), right, `${name}: the check gave two different answers`);

    // 2. the step before does not, and says why in a sentence
    const wrong = mark(lesson, step, before);
    assert.equal(wrong.pass, false, `${name}: the code from the step before already passes, so the check tests nothing`);
    assert.ok(!wrong.error, `${name}: the code from the step before crashed instead of failing: ${wrong.message}`);
    assert.ok(wrong.message.length > 30 && !/could not test/.test(wrong.message), `${name}: not a helpful message: ${wrong.message}`);
    assert.doesNotMatch(wrong.message, /—/);

    // 3. empty code and a typing mistake get a message
    assert.equal(mark(lesson, step, '').pass, false);
    const typo = mark(lesson, step, step.code.replace(/\)(?=[^)]*$)/, ''));
    assert.equal(typo.pass, false, `${name}: code with a bracket missing passed`);
    assert.ok(typo.message.length > 20);
    const half = mark(lesson, step, step.code.slice(0, Math.floor(step.code.length * 0.6)));
    assert.equal(half.pass, false, `${name}: half the code passed`);

    // 4. the answer plays for 300 frames with everything being pressed
    const errors = [];
    const input = new Input();
    const rt = new Runtime({ gfx: new Gfx(), input, sound: silent, onError: (e) => errors.push(e) });
    assert.equal(rt.boot(cartFor(lesson, step.code)), true, `${name}: did not start: ${JSON.stringify(errors)}`);
    for (let i = 0; i < 300; i++) {
      if (i % 12 === 0) {
        for (const b of BUTTONS) input.release(b);
        input.press(BUTTONS[Math.floor(rand() * BUTTONS.length)]);
        if (rand() < 0.5) input.press('a');
        input.mkeys.clear();
        if (rand() < 0.4) input.mkeys.add(0);
      }
      input.live = { x: Math.round(120 + Math.sin(i / 17) * 110), y: Math.round(80 + Math.sin(i / 11) * 70), inside: i % 90 < 80 };
      assert.ok(rt.step(), `${name}: crashed on frame ${i}: ${JSON.stringify(errors)}`);
    }
    rt.stop();

    before = step.code;
  });

  // 5. typing each answer into the running game: the live edit is taken, and nothing crashes or is undone
  {
    const errors = [], undone = [];
    const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound: silent, onError: (e) => errors.push(e), onLive: (r) => undone.push(r) });
    assert.equal(rt.boot(cartFor(lesson, lesson.start)), true);
    for (let i = 0; i < 30; i++) rt.step();
    lesson.steps.forEach((step, n) => {
      const r = rt.swapCode({ 'main.js': step.code });
      assert.equal(r.ok, true, `${lesson.id} step ${n + 1}: the live edit was refused: ${JSON.stringify(r.error)}`);
      for (let i = 0; i < 200; i++) assert.ok(rt.step(), `${lesson.id} step ${n + 1}: crashed after a live edit: ${JSON.stringify(errors)}`);
      assert.deepEqual(undone, [], `${lesson.id} step ${n + 1}: the live edit had to be undone`);
    });
    rt.stop();
  }

  console.log(`${lesson.id}: ${lesson.steps.length} steps, each answer passes and the step before it does not`);
}

console.log('lessons OK');
