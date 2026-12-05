#!/usr/bin/env node
// =====================================================================
//  bench.mjs: time a game's frames without a browser
// ---------------------------------------------------------------------
//  Boots a game exactly the way tests/examples.test.js does (Runtime +
//  Gfx + Input, a silent sound chip, no requestAnimationFrame), plays it
//  with the same kind of semi-random button presses, and times every
//  rt.step() (one input -> update -> draw tick). Prints mean, p50, p95,
//  p99 and max milliseconds per frame, how many frames went over the
//  16.7 ms a 60 fps frame has, and how much the heap grew.
//
//    node .claude/skills/retronium-game-programmer/scripts/bench.mjs skyfire
//    node .../bench.mjs garrison --frames 3000 --present
//    node .../bench.mjs games/homestead.rna.json        (a saved project file)
//    node .../bench.mjs                                 (lists the example ids)
//
//  Options:
//    --frames N    frames to time (default 1200 = 20 s of game time)
//    --warmup N    frames to play first and not time, so the JIT settles (default 180)
//    --seed N      seed for the button presses (default 12345, as in the tests)
//    --idle        no random presses (a title screen benchmark)
//    --tap a,start tap these buttons every other frame, the whole run: gets
//                  through menus and into play (most title screens take {A})
//    --hold right  hold these buttons down the whole run
//    --present     also run Gfx.present() (colour lookup + copy to a fake canvas);
//                  the browser's own putImageData is still not counted
//    --top N       also print the N slowest frames with their frame numbers
//    --root DIR    the repo root (default: found from this file's place)
//
//  Run with  node --expose-gc ...  for a cleaner heap number.
//  Headless numbers are a floor: the browser adds putImageData, CSS scaling
//  and the sound thread. Compare before/after on the same machine.
// =====================================================================

import { pathToFileURL, fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name);
  if (i < 0) return dflt;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const flag = (name) => {
  const i = args.indexOf('--' + name);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(opt('root', path.join(here, '..', '..', '..', '..')));
const FRAMES = Math.max(1, +opt('frames', 1200) | 0);
const WARMUP = Math.max(0, +opt('warmup', 180) | 0);
let seed = +opt('seed', 12345) | 0;
const TOP = Math.max(0, +opt('top', 0) | 0);
const IDLE = flag('idle');
const list = (v) => (v ? v.split(',').map((b) => b.trim()).filter(Boolean) : []);
const TAP = list(opt('tap', '')), HOLD = list(opt('hold', ''));
const PRESENT = flag('present');
const target = args[0];

const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const [{ Gfx }, { Input, BUTTONS }, { Runtime }, { toJSON, fromJSON }, { EXAMPLES }] = await Promise.all([
  load('src/console/gfx.js'), load('src/console/input.js'), load('src/console/runtime.js'),
  load('src/cart.js'), load('src/examples/index.js'),
]);

if (!target) {
  console.log('usage: bench.mjs <example id | project.json> [--frames N] [--warmup N] [--idle] [--present] [--top N]');
  console.log('examples: ' + EXAMPLES.map((e) => e.id).join(', '));
  process.exit(0);
}

// The cart goes through a save/load round trip, as in the tests and as a player gets it.
let cart;
if (target.endsWith('.json')) {
  cart = fromJSON(JSON.parse(readFileSync(path.resolve(target), 'utf8')));
} else {
  const ex = EXAMPLES.find((e) => e.id === target);
  if (!ex) { console.error(`no example "${target}". Try: ${EXAMPLES.map((e) => e.id).join(', ')}`); process.exit(1); }
  cart = fromJSON(JSON.parse(JSON.stringify(toJSON(ex.build()))));
}

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

// A stand-in canvas, so present() does its real per-pixel work. putImageData is a no-op here.
const fakeCanvas = {
  getContext: () => ({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    putImageData() {},
  }),
};

const errors = [];
const gfx = new Gfx(PRESENT ? fakeCanvas : null), input = new Input();
const sound = { sound() {}, play() {}, quiet() {}, playMusic() {}, stopMusic() {}, playSfx() {}, setRam() {}, musicPlaying: false };
const rt = new Runtime({ gfx, input, sound, onError: (e) => errors.push(e), live: false });
if (!rt.boot(cart)) { console.error('the game did not start:', errors[0]); process.exit(1); }

// The same press pattern as tests/examples.test.js: a new random button every 12 frames.
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
function pressSome(i) {
  if (!IDLE && i % 12 === 0) {
    for (const b of BUTTONS) input.release(b);
    input.press(BUTTONS[Math.floor(rand() * BUTTONS.length)]);
    if (rand() < 0.5) input.press(rand() < 0.5 ? 'a' : 'right');
  }
  for (const b of HOLD) input.press(b);
  for (const b of TAP) { if (i % 2 === 0) input.press(b); else input.release(b); }
}
for (const b of [...TAP, ...HOLD]) if (!BUTTONS.includes(b)) { console.error(`no button "${b}". Buttons: ${BUTTONS.join(', ')}`); process.exit(1); }

function fail(i) {
  console.error(`the game stopped on frame ${i}:`, errors[0]);
  process.exit(1);
}

for (let i = 0; i < WARMUP; i++) { pressSome(i); if (!rt.step()) fail(i); }

globalThis.gc?.();
const heap0 = process.memoryUsage().heapUsed;
const total = new Float64Array(FRAMES), upd = new Float64Array(FRAMES), drw = new Float64Array(FRAMES);
for (let i = 0; i < FRAMES; i++) {
  pressSome(WARMUP + i);
  const t0 = performance.now();
  const ok = rt.step();
  total[i] = performance.now() - t0;
  if (!ok) fail(WARMUP + i);
  upd[i] = rt.stats.updateMs;
  drw[i] = rt.stats.drawMs;
}
const heap1 = process.memoryUsage().heapUsed;

function summary(a) {
  const s = Float64Array.from(a).sort();
  const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i];
  return { mean: sum / a.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: s[s.length - 1] };
}
const f = (v) => v.toFixed(3).padStart(8);
const row = (name, a) => {
  const s = summary(a);
  console.log(`${name.padEnd(8)}${f(s.mean)}${f(s.p50)}${f(s.p95)}${f(s.p99)}${f(s.max)}`);
  return s;
};

const BUDGET = 1000 / 60;
const how = [IDLE ? 'no random input' : 'random input', TAP.length && 'tapping ' + TAP.join('+'), HOLD.length && 'holding ' + HOLD.join('+'), PRESENT && 'present() included'].filter(Boolean).join(', ');
console.log(`${cart.name}: ${FRAMES} frames timed after ${WARMUP} warm-up; ${how}`);
console.log(`${''.padEnd(8)}${'mean'.padStart(8)}${'p50'.padStart(8)}${'p95'.padStart(8)}${'p99'.padStart(8)}${'max'.padStart(8)}   (ms)`);
const s = row('step', total);
row('update', upd);
row('draw', drw);
let over = 0;
for (let i = 0; i < FRAMES; i++) if (total[i] > BUDGET) over++;
console.log(`budget  mean uses ${(s.mean / BUDGET * 100).toFixed(1)}% of a 16.7 ms frame; ${over} frame(s) over budget`);
console.log(`heap    ${((heap1 - heap0) / 1024).toFixed(0)} KB grown over the timed frames${globalThis.gc ? '' : ' (run with --expose-gc for a steadier number)'}`);
if (rt.watches.size) console.log('watch   ' + [...rt.watches].map(([k, v]) => `${k}=${typeof v === 'number' ? +v.toFixed(3) : JSON.stringify(v)}`).join('  '));
if (TOP) {
  const idx = [...total.keys()].sort((a, b) => total[b] - total[a]).slice(0, TOP);
  console.log('slowest ' + idx.map((i) => `#${WARMUP + i}: ${total[i].toFixed(2)} ms`).join(', '));
}
