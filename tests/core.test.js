// Headless tests for the console core: run with `npm test` (no browser needed).
import assert from 'node:assert/strict';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime, apiNames } from '../src/console/runtime.js';
import { transform, resolvePath } from '../src/console/modules.js';
import { emptyCart, toJSON, fromJSON } from '../src/cart.js';
import { cellOf, newInstrument, cellIndex } from '../src/console/specs.js';
import { API_DOCS } from '../src/help/api-docs.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const errors = [], logs = [];
export function makeRuntime() {
  const gfx = new Gfx();
  const input = new Input();
  const sound = { calls: [], sound(...a) { this.calls.push(['sound', ...a]); }, play() {}, quiet() {}, playMusic(s) { this.calls.push(['music', s]); }, stopMusic() {}, playSfx(f) { this.calls.push(['sfx', f]); }, setRam() {} };
  const rt = new Runtime({ gfx, input, sound, onError: (e) => errors.push(e), onLog: (l) => logs.push(l) });
  return { gfx, input, rt, sound };
}
const project = (files) => { const c = emptyCart('test'); c.files = Object.entries(files).map(([name, code]) => ({ name, code })); return c; };

// 1. The starter project boots and draws.
{
  const { gfx, input, rt } = makeRuntime();
  assert.equal(rt.boot(emptyCart()), true, JSON.stringify(errors));
  input.press('right');
  for (let i = 0; i < 120; i++) assert.ok(rt.step(), JSON.stringify(errors));
  assert.ok(new Set(gfx.fb).size >= 3, 'starter should draw a few colours');
  console.log('starter project ran 120 frames');
}

// 2. Multi-file projects: imports, exports, default exports, folders, JSON, live bindings.
{
  const { rt } = makeRuntime();
  logs.length = 0; errors.length = 0;
  const cart = project({
    'main.js': `import { player, step as movePlayer } from './actors/player.js';
import Title, { VERSION } from './scenes/title.js';
import items from './data/items.json';
import * as util from './util.js';
import { count, bump } from './util.js';
function init() { bump(); log(VERSION, items.potion.heal, util.twice(4), Title.name, count, util.count); }
function update() { movePlayer(); }
function draw() { cls(0); pset(player.x, 10, 2); }`,
    'actors/player.js': `import { twice } from '../util.js';
export const player = { x: 0 };
export function step() { player.x += twice(1); }`,
    'scenes/title.js': `export const VERSION = "v1";
export default { name: "title" };`,
    'data/items.json': '{ "potion": { "heal": 20 } }',
    'util.js': `export let count = 0;
export function bump() { count++; }
export const twice = (n) => n * 2;`,
  });
  assert.equal(rt.boot(cart), true, JSON.stringify(errors));
  for (let i = 0; i < 5; i++) assert.ok(rt.step(), JSON.stringify(errors));
  // destructured imports are copies (documented); namespace imports stay live
  assert.equal(logs[0], 'v1 20 8 title 0 1');
  assert.equal(rt.gfx.fb[10 * 240 + 10], 2, 'player moved 2px per frame for 5 frames');
  console.log('multi-file project ok:', logs[0]);
}

// 3. Errors name the right file and line.
{
  const { rt } = makeRuntime();
  errors.length = 0;
  rt.boot(project({
    'main.js': `import { hurt } from './enemy.js';\nfunction update() {\n  hurt();\n}\n`,
    'enemy.js': `// enemies\nexport function hurt() {\n  let hp = 3;\n  missingThing();\n}\n`,
  }));
  rt.step();
  assert.equal(errors.length, 1);
  assert.equal(errors[0].file, 'enemy.js');
  assert.equal(errors[0].line, 4, `expected line 4, got ${errors[0].line}`);
  console.log('runtime error place ok:', errors[0].file, errors[0].line, '-', errors[0].message);

  errors.length = 0;
  rt.boot(project({ 'main.js': `import { nope } from './nothere.js';` }));
  assert.match(errors[0].message, /no file with that name/);
  errors.length = 0;
  rt.boot(project({ 'main.js': `import './bad.js';`, 'bad.js': `let a = ;` }));
  assert.equal(errors[0].file, 'bad.js');
  assert.match(errors[0].message, /SyntaxError/);
  console.log('missing file + syntax error reported:', errors[0].message);
}

// 3b. Two files may import each other (world <-> battle), as long as they use each other inside functions.
{
  const { rt } = makeRuntime();
  logs.length = 0; errors.length = 0;
  assert.equal(rt.boot(project({
    'main.js': `import { world } from './world.js';\nfunction init() { log(world.go()); }`,
    'world.js': `import { battle } from './battle.js';\nexport const world = { name: "world", go() { return battle.back(); } };`,
    'battle.js': `import { world } from './world.js';\nexport const battle = { back() { return "back to " + world.name; } };`,
  })), true, JSON.stringify(errors));
  assert.equal(logs[0], 'back to world');
  console.log('files that import each other ok');
}

// 4. transform keeps line counts; paths resolve.
{
  const src = `import {\n  a,\n  b as c\n} from './x.js';\nexport function f() {}\nexport const k = 1;\nexport { a, c as d };\n`;
  const t = transform(src, 'dir/main.js');
  assert.equal(t.code.split('\n').length, src.split('\n').length);
  assert.deepEqual(t.imports, ['dir/x.js']);
  assert.deepEqual(t.exports, ['f', 'k', 'a', 'd']);
  assert.equal(resolvePath('scenes/a/b.js', '../../util.js'), 'util.js');
  console.log('transform ok');
}

// 5. Graphics: palettes, layers with flip + parallax + wrap, sprites (plain, flipped, scaled, rotated, sorted).
{
  const { gfx, rt } = makeRuntime();
  const cart = project({ 'main.js': 'function draw() {}' });
  // tile 1: left half slot 1, right half slot 2
  for (let i = 0; i < 64; i++) cart.tiles[64 + i] = (i % 8) < 4 ? 1 : 2;
  cart.tilePal[1] = 3;
  cart.maps[0].layers[0][0] = cellOf(1, 3);
  cart.maps[0].layers[0][1] = cellOf(1, 5, true);
  rt.boot(cart);
  gfx.cls(0); gfx.layer(0);
  assert.equal(gfx.fb[0], 3 * 16 + 1); assert.equal(gfx.fb[7], 3 * 16 + 2);
  assert.equal(gfx.fb[8], 5 * 16 + 2, 'flipped cell with its own palette'); assert.equal(gfx.fb[15], 5 * 16 + 1);
  gfx.cls(0); gfx.camera(16, 0); gfx.layer(0, { parallax: 0.5 });
  assert.equal(gfx.fb[0], 5 * 16 + 2, 'parallax 0.5 scrolls half as far');
  gfx.cls(0); gfx.camera(0, 0); gfx.layer(0, { wrap: true, x: -8 });
  assert.equal(gfx.fb[8], 3 * 16 + 1, 'wrap + offset');
  gfx.cls(0); gfx.spr(1, 100, 50); gfx.spr(1, 120, 50, { flipX: true, pal: 7 });
  assert.equal(gfx.fb[50 * 240 + 100], 49); assert.equal(gfx.fb[50 * 240 + 120], 7 * 16 + 2);
  gfx.cls(0); gfx.spr(1, 100, 50, { scale: 2 });
  assert.equal(gfx.fb[46 * 240 + 96], 49, 'scaled x2 around its middle'); assert.equal(gfx.fb[61 * 240 + 111], 50);
  gfx.cls(0); gfx.spr(1, 100, 50, { rot: Math.PI });
  assert.equal(gfx.fb[50 * 240 + 100], 50, 'rotated half a turn');
  gfx.cls(0); gfx.spr(1, 10, 10, { z: 5, pal: 1 }); gfx.spr(1, 10, 10, { z: 1, pal: 2 }); gfx.sprites();
  assert.equal(gfx.fb[10 * 240 + 10], 17, 'higher z is drawn last');
  gfx.setpal(2, 3, 31, 0, 0); assert.deepEqual(gfx.getpal(2, 3), [31, 0, 0]);
  gfx.resetpal(); assert.notDeepEqual(gfx.getpal(2, 3), [31, 0, 0]);
  gfx.clip(0, 0, 10, 10); gfx.cls(0); gfx.rectfill(0, 0, 240, 160, 9); assert.equal(gfx.fb[11], 0); assert.equal(gfx.fb[9], 9); gfx.clip();
  assert.ok(gfx.textw('Hello', { font: 'big' }) > gfx.textw('Hello', { font: 'small' }));
  console.log('graphics ok');
}

// 6. Collision, named animations, named sounds, save data.
{
  const { rt, sound } = makeRuntime();
  logs.length = 0; errors.length = 0;
  const cart = project({ 'main.js': `
const p = { x: 0, y: 0, w: 8, h: 8 };
function init() {
  usemap("cave");
  const hit = move(p, 40, 0);
  log(p.x, hit.x, solid(20, 4), mapw(), anim("blink", 4), flagat(20, 4, 0));
  collidelayers(0); log(solid(20, 4)); collidelayers();
  aspr("blink", 10, 10); music("theme"); sfx("coin");
  save("best", { score: 12 }); log(load("best").score, load("nothing", 7));
}` });
  cart.maps.push({ name: 'cave', w: 10, h: 10, layers: [0, 1, 2, 3].map(() => new Uint16Array(100)) });
  cart.maps[1].layers[1][2] = cellOf(5);
  cart.flags[5] = 1;
  cart.anims.push({ name: 'blink', w: 1, h: 1, frames: [7, 8], speed: 4, loop: true });
  cart.songs[2].name = 'theme'; cart.sfx[9].name = 'coin';
  assert.equal(rt.boot(cart), true, JSON.stringify(errors));
  assert.deepEqual(logs, ['8 true true 10 7 true', 'false', '12 7']);
  assert.equal(sound.calls.find((c) => c[0] === 'music')[1], cart.songs[2]);
  assert.equal(sound.calls.find((c) => c[0] === 'sfx')[1], cart.sfx[9]);
  console.log('collision, animations, named sounds, save data ok');
}

// 7. Projects survive a save/load round trip.
{
  const a = emptyCart('round trip');
  a.files.push({ name: 'lib/util.js', code: 'export const x = 1;' });
  for (let i = 0; i < a.tiles.length; i += 7) a.tiles[i] = i % 16;
  a.colors[37] = 0x1234; a.tilePal[9] = 4; a.flags[9] = 0x81;
  a.maps.push({ name: 'big', w: 200, h: 150, layers: [0, 1, 2, 3].map(() => new Uint16Array(30000)) });
  a.maps[1].layers[2][29999] = cellOf(1023, 15, true, true);
  a.anims.push({ name: 'run', w: 2, h: 3, frames: [1, 3, 5], speed: 6, loop: false });
  a.instruments[9] = newInstrument('voice', { type: 'sample', sample: Int8Array.from([0, 50, -50, 127, -128]), sampleLoop: true, sampleNote: 48 });
  a.patterns[cellIndex(3, 7, 31)] = 60;
  a.songs[1] = { name: 'town', bpm: 96, loop: false, order: [3, 3, 4] };
  a.sfx[5] = { name: 'zap', speed: 2, inst: 6, len: 4, pitch: a.sfx[5].pitch.map((_, i) => i), vol: a.sfx[5].vol.map((_, i) => i % 16) };
  const json = JSON.stringify(toJSON(a));
  const b = fromJSON(JSON.parse(json));
  for (const k of ['tiles', 'colors', 'tilePal', 'flags', 'patterns', 'files', 'anims', 'songs', 'sfx']) assert.deepEqual(b[k], a[k], k);
  assert.deepEqual(b.maps[1].layers[2], a.maps[1].layers[2]);
  assert.deepEqual(b.instruments[9], a.instruments[9]);
  assert.deepEqual(b.instruments[0], a.instruments[0]);
  console.log('project round trip ok,', json.length, 'bytes; empty project is', JSON.stringify(toJSON(emptyCart())).length, 'bytes');
}

// 7b. The mouse: a fake canvas shown at 2x, a quick click between two ticks, the wheel, the camera.
{
  const { gfx, input, rt } = makeRuntime();
  logs.length = 0; errors.length = 0;
  const heard = {};
  const canvas = {
    width: 240, height: 160, style: {},
    addEventListener: (type, fn) => { heard[type] = fn; },
    getBoundingClientRect: () => ({ left: 100, top: 50, width: 480, height: 320 }),
    setPointerCapture() {},
  };
  let prevented = 0;
  const fire = (type, over = {}) => heard[type]({ clientX: 0, clientY: 0, button: 0, pointerId: 1, pointerType: 'mouse', preventDefault() { prevented++; }, ...over });
  input.attachPointer(canvas);
  fire('contextmenu'); fire('wheel', { deltaY: 100 });
  assert.equal(prevented, 0, 'no game running: right-click and the wheel are left to the page');

  assert.equal(rt.boot(project({ 'main.js': `
function init() { cursor(false); }
function update() {
  const m = mouse(), w = mouseworld();
  log([m.x, m.y, m.inside, mbtn(), mbtnp(), mbtnr(), mbtn("right"), mbtnp(1), mwheel(), w.x, w.y].join(" "));
}
function draw() { cls(0); camera(1000, 500); }` })), true, JSON.stringify(errors));
  assert.equal(canvas.style.cursor, 'none', 'cursor(false) hides the arrow while the game runs');
  const tick = () => { assert.ok(rt.step(), JSON.stringify(errors)); return logs[logs.length - 1]; };

  assert.equal(tick(), '0 0 false false false false false false 0 0 0', 'nothing yet');
  fire('pointermove', { clientX: 100 + 2 * 37 + 1, clientY: 50 + 2 * 21 });       // screen pixel (37, 21)
  assert.equal(tick(), '37 21 true false false false false false 0 1037 521', 'position in screen pixels, and under the camera');
  // a click that starts and ends between two ticks still counts, once
  fire('pointerdown', { clientX: 300, clientY: 150 }); fire('pointerup', { clientX: 300, clientY: 150 });
  assert.equal(tick(), '100 50 true true true false false false 0 1100 550', 'quick click: held and just pressed for one tick');
  assert.equal(tick(), '100 50 true false false true false false 0 1100 550', 'then let go');
  assert.equal(tick(), '100 50 true false false false false false 0 1100 550');
  // holding: pressed once, then just held; the right button is number 1 (the browser calls it 2)
  fire('pointerdown', { clientX: 300, clientY: 150, button: 2 });
  assert.equal(tick(), '100 50 true false false false true true 0 1100 550');
  assert.equal(tick(), '100 50 true false false false true false 0 1100 550');
  fire('pointerup', { clientX: 300, clientY: 150, button: 2 });
  fire('contextmenu'); assert.equal(prevented, 1, 'the right-click menu is held back while a game runs');
  // the wheel: one notch down, then a small trackpad nudge that adds up over two ticks
  fire('wheel', { deltaY: 100 });
  assert.equal(tick().split(' ')[8], '2');
  fire('wheel', { deltaY: -30 }); assert.equal(tick().split(' ')[8], '0');
  fire('wheel', { deltaY: -30 }); assert.equal(tick().split(' ')[8], '-1');
  // off the edge: x and y stay on the screen, inside turns false
  fire('pointermove', { clientX: 5000, clientY: 10 });
  assert.equal(tick().split(' ').slice(0, 3).join(' '), '239 0 false');
  // a finger is the left button, and lifting it leaves the screen
  fire('pointerdown', { clientX: 120, clientY: 70, pointerType: 'touch', button: 0 });
  assert.equal(tick().split(' ').slice(0, 5).join(' '), '10 10 true true true');
  fire('pointerup', { clientX: 120, clientY: 70, pointerType: 'touch', button: 0 });
  assert.equal(tick().split(' ').slice(0, 6).join(' '), '10 10 false false false true');
  assert.equal(input.pointerUsed, true); assert.equal(input.device, 'keys', 'the mouse does not change the button names');

  // cursor(tile) draws the tile at the pointer, on top, ignoring the camera
  const cart = project({ 'main.js': 'function init() { cursor(1, { hotX: 4, hotY: 4 }); }\nfunction draw() { cls(0); camera(300, 300); }' });
  cart.tiles.fill(3, 64, 128);
  assert.equal(rt.boot(cart), true, JSON.stringify(errors));
  fire('pointermove', { clientX: 100 + 2 * 60, clientY: 50 + 2 * 40 });
  rt.step();
  assert.equal(gfx.fb[40 * 240 + 60], cart.tilePal[1] * 16 + 3, 'cursor tile under the pointer');
  assert.equal(gfx.fb[40 * 240 + 70], 0);
  rt.stop();
  assert.equal(canvas.style.cursor, '', 'the arrow comes back when the game stops');

  // friendly errors
  errors.length = 0;
  rt.boot(project({ 'main.js': 'function update() { mbtn("thumb"); }' })); rt.step();
  assert.match(errors[0].message, /Unknown mouse button "thumb"/);
  errors.length = 0;
  rt.boot(project({ 'main.js': 'function init() { cursor("arrow"); }' }));
  assert.match(errors[0].message, /cursor: give it a tile number/);
  console.log('mouse ok: position, quick click, right button, wheel, touch, cursor');
}

// 7b2. A game that reads the mouse gets WASD as the D-pad and Q/E as L/R; other games keep A/S as L/R.
{
  const { gfx, input, rt } = makeRuntime();
  const heard = {};
  input.attach({ addEventListener: (type, f) => { heard[type] = f; } });
  input.enabled = true;
  const key = (type, code) => heard[type]({ code, target: null, preventDefault() {} });
  const tap = (code) => { key('keydown', code); rt.step(); const held = [...input.cur]; key('keyup', code); rt.step(); return held; };

  errors.length = 0;
  rt.boot(project({ 'main.js': 'function update() {}' }));
  assert.equal(input.wasd, false);
  assert.deepEqual(tap('KeyA'), ['l'], 'A is L in a keyboard-only game');
  assert.deepEqual(tap('KeyW'), [], 'W does nothing in a keyboard-only game');

  rt.boot(project({ 'main.js': 'function update() { const m = mouse(); }\nfunction draw() { cls(0); print("{L} {DPAD}", 0, 0, 7); }' }));
  assert.equal(input.wasd, true, 'mouse() in the code turns on the WASD layout');
  assert.deepEqual(tap('KeyW'), ['up']); assert.deepEqual(tap('KeyA'), ['left']);
  assert.deepEqual(tap('KeyS'), ['down']); assert.deepEqual(tap('KeyD'), ['right']);
  assert.deepEqual(tap('KeyQ'), ['l']); assert.deepEqual(tap('KeyE'), ['r']);
  assert.deepEqual(tap('ArrowUp'), ['up'], 'the arrows still work');
  // two keys on one button: letting go of one keeps the button held
  key('keydown', 'KeyA'); key('keydown', 'ArrowLeft'); key('keyup', 'KeyA'); rt.step();
  assert.ok(input.btn('left'), 'still held by the arrow'); key('keyup', 'ArrowLeft');
  assert.equal(gfx.wasd, true);
  assert.deepEqual(errors, []);

  // a live edit that takes the mouse out goes back to the usual layout
  rt.live = true;
  rt.boot(project({ 'main.js': 'function update() { mbtn(0); }' }));
  assert.equal(input.wasd, true);
  assert.ok(rt.swapCode({ 'main.js': 'function update() {}' }).ok);
  assert.equal(input.wasd, false);
  rt.stop();
  console.log('mouse games: WASD moves, Q/E are L/R');
}

// 7c. Letterboxed full screen (object-fit: contain) and gamepad helpers.
{
  const { pointerToScreen, padButtons } = await import('../src/console/input.js');
  globalThis.getComputedStyle = () => ({ objectFit: 'contain' });
  // a 240x160 picture inside a 1000x400 box: shown at 600x400 with 200px bars left and right
  const canvas = { width: 240, height: 160, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 400 }) };
  assert.deepEqual(pointerToScreen(canvas, 200 + 2.5 * 120, 2.5 * 80), { x: 120, y: 80, inside: true });
  assert.equal(pointerToScreen(canvas, 100, 200).inside, false, 'the black bars are not the screen');
  delete globalThis.getComputedStyle;

  const btn = (pressed = false, value = 0) => ({ pressed, value });
  const pad = { id: 'fake pad', axes: [0, 0.9], buttons: Array.from({ length: 16 }, () => btn()) };
  pad.buttons[6] = btn(false, 0.8);   // an analogue trigger that never says "pressed"
  pad.buttons[9] = btn(true, 1);
  assert.deepEqual(padButtons(pad).sort(), ['down', 'l', 'start']);
  const realNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [pad] }, configurable: true });
  const input = new Input();
  let p = input.pads();
  assert.ok(p.any && p.start && p.startPressed); assert.equal(input.pads().startPressed, false, 'only once per press');
  input.ignoreUntilReleased('start');
  input.reset(); input.update();
  assert.equal(input.btn('start'), false, 'the press that started the game is hidden from it'); assert.equal(input.btn('l'), true);
  pad.buttons[9] = btn(); input.update(); pad.buttons[9] = btn(true, 1); input.update();
  assert.equal(input.btnp('start'), true, 'after letting go, START works again');
  if (realNav) Object.defineProperty(globalThis, 'navigator', realNav); else delete globalThis.navigator;
  console.log('letterbox maths, analogue triggers, pads(), ignoreUntilReleased ok');
}

// 8. Every API function is documented, and nothing documented is missing.
{
  const names = apiNames();
  const undocumented = names.filter((n) => !API_DOCS[n]);
  const missing = Object.keys(API_DOCS).filter((n) => API_DOCS[n].kind !== 'yours' && !names.includes(n));
  assert.deepEqual(undocumented, [], 'API functions without docs');
  assert.deepEqual(missing, [], 'documented functions that do not exist');
  console.log('API docs cover all', names.length, 'names');
}

console.log('\nall core tests passed');
