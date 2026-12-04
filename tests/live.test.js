// Headless tests for live editing: changing a game's code and art while it runs.
// (runtime.swapCode, runtime.syncAssets, and the rules in src/console/hot-reload.js)
import assert from 'node:assert/strict';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { topLevel, instrument } from '../src/console/hot-reload.js';
import { emptyCart } from '../src/cart.js';
import { EXAMPLES } from '../src/examples/index.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

function start(files, opts = {}) {
  const errors = [], logs = [], lives = [];
  const sound = { music: 0, sound() {}, play() {}, quiet() {}, playMusic() { this.music++; }, stopMusic() {}, playSfx() {}, setRam() {} };
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound, onError: (e) => errors.push(e), onLog: (l) => logs.push(l), onLive: (r) => lives.push(r), ...opts });
  const cart = emptyCart('live test');
  cart.files = Object.entries(files).map(([name, code]) => ({ name, code }));
  assert.equal(rt.boot(cart), true, JSON.stringify(errors));
  const steps = (n) => { for (let i = 0; i < n; i++) assert.ok(rt.step(), JSON.stringify(errors)); };
  return { rt, cart, errors, logs, lives, sound, steps, watch: (k) => rt.watches.get(k) };
}

// 1. The scanner: top-level names and their starting values.
{
  const src = `import x from './x.js';
let a = 1, b, c = [1, 2,
  3];
const SPEED = 2.5   // no semicolon
const re = /[/"']+/g, s = "let fake = 1", t = \`\${a + { z: 1 }.z} let nope = 2\`
var total = a
  + 2
let [p, q] = [1, 2];
export const player = { x: 0, draw() { let inner = 1; } };
function go() { const hidden = 1; }
class Foe { step() {} }
for (let i = 0; i < 3; i++) c.push(i);
export let score = 0;`;
  const got = topLevel(src).map((d) => `${d.kind} ${d.name}${d.init === null ? '' : ' = ' + d.init.replace(/\s+/g, ' ')}`);
  assert.deepEqual(got, [
    'let a = 1', 'let b', 'let c = [1, 2, 3]', 'const SPEED = 2.5', 'const re = /[/"\']+/g', 'const s = "let fake = 1"',
    'const t = `${a + { z: 1 }.z} let nope = 2`', 'var total = a + 2', 'const player = { x: 0, draw() { let inner = 1; } }',
    'function go', 'class Foe', 'let score = 0']);
  // the rewritten file has the same number of lines and still parses
  const h = instrument(src.replace(/^import.*$/m, '').replace(/^export /gm, ''));
  assert.equal(h.code.split('\n').length, src.split('\n').length);
  new Function('__keep', '__state', '__exports', h.code + h.tail);
  console.log('scanner finds top-level names');
}

// 2. One file: state kept, changed starting value taken, const replaced, new function body used, init not run again.
{
  const main = (o = {}) => `const SPEED = ${o.speed ?? 1};
let x = ${o.x ?? 10};
let y = 5;
let fresh${o.extra ?? ''};
let inits = 0;
const player = { hp: ${o.hp ?? 3}, coins: 0, name: "ann", hello() { return ${o.hello ?? '"hi"'}; } };
const pool = [];
for (let i = 0; i < 4; i++) pool.push({ on: false });
function init() { inits++; fresh = "made in init"; player.coins = 7; player.found = true; pool[0].on = true; scene(room, "fade"); music(0); }
const room = { n: 0, update() { this.n++; }, draw() { watch("room", ${o.room ?? '"old"'}); } };
function update() { x += SPEED; y++; }
function draw() { cls(0); watch("x", x); watch("y", y); watch("fresh", fresh); watch("inits", inits); watch("hp", player.hp);
  watch("coins", player.coins); watch("found", player.found); watch("hello", player.hello()); watch("pool", pool.length + ":" + pool[0].on);
  watch("n", room.n); ${o.draw ?? ''} }`;
  const g = start({ 'main.js': main() });
  g.steps(40);
  assert.equal(g.watch('x'), 50);
  const room = g.rt.current, frame = g.rt.frame;
  assert.ok(room && g.watch('room') === 'old');
  g.rt.gfx.camera(12, 0);
  g.rt.juice.tween({ v: 0 }, { v: 1 }, 600);

  // change a const, a function body, a method and one property of an object
  let r = g.rt.swapCode({ 'main.js': main({ speed: 3, hp: 9, hello: '"yo"', room: '"new"', draw: 'watch("drawn", "new draw");' }) });
  assert.deepEqual(r, { ok: true, reloaded: ['main.js'] });
  g.steps(1);
  assert.equal(g.watch('x'), 53, 'x kept its value and moved by the new SPEED');
  assert.equal(g.watch('y'), 46, 'untouched let kept');
  assert.equal(g.watch('fresh'), 'made in init', 'a let set by init() is kept');
  assert.equal(g.watch('inits'), 1, 'init() is not run again');
  assert.equal(g.watch('drawn'), 'new draw', 'new function body used');
  assert.equal(g.watch('hp'), 9, 'a property whose starting value changed takes the new one');
  assert.equal(g.watch('coins'), 7, 'other properties keep their live values');
  assert.equal(g.watch('found'), true, 'a property the game added is kept');
  assert.equal(g.watch('hello'), 'yo', 'methods are the new ones');
  assert.equal(g.watch('pool'), '4:true', 'a list filled by a top-level loop is built once and keeps its contents');
  assert.equal(g.rt.current, room, 'the scene object is the same object');
  assert.equal(g.watch('room'), 'new', 'and it draws with the new code');
  assert.equal(g.watch('n'), 11, 'scene state kept (it started when the 30-frame fade ended)');
  assert.equal(g.rt.frame, frame + 1, 'frame count carries on');
  assert.equal(g.rt.gfx.camX, 12, 'camera kept');
  assert.equal(g.rt.juice.tweens?.length ?? 1, 1, 'tweens kept');
  assert.equal(g.sound.music, 1, 'music not restarted');

  // change a let's starting value: it takes the new value; everything else stays
  r = g.rt.swapCode({ 'main.js': main({ speed: 3, hp: 9, x: 100, extra: ' = "now set"' }) });
  assert.equal(r.ok, true);
  g.steps(1);
  assert.equal(g.watch('x'), 103);
  assert.equal(g.watch('y'), 47);
  assert.equal(g.watch('fresh'), 'now set');
  assert.equal(g.watch('coins'), 7);

  // the same text again: nothing reloads
  assert.deepEqual(g.rt.swapCode({ 'main.js': main({ speed: 3, hp: 9, x: 100, extra: ' = "now set"' }) }), { ok: true, reloaded: [] });
  console.log('live edit keeps state in one file');

  // 3. A syntax error, and a crash while the file loads, leave the old game running.
  r = g.rt.swapCode({ 'main.js': main({ speed: 3 }) + '\nfunction broken( {' });
  assert.equal(r.ok, false);
  assert.match(r.error.message, /SyntaxError/);
  assert.equal(r.error.file, 'main.js');
  r = g.rt.swapCode({ 'main.js': main({ speed: 3 }) + '\npool.length = 0; player.coins = -1; nothingHere();' });
  assert.equal(r.ok, false);
  assert.match(r.error.message, /nothingHere is not defined/);
  assert.equal(r.error.line, main().split('\n').length + 1);
  assert.ok(r.error.hint);
  g.steps(1);
  assert.equal(g.watch('x'), 106, 'old code still running');
  assert.equal(g.watch('coins'), 7, 'kept objects were put back as they were');
  assert.equal(g.watch('pool'), '4:true');
  assert.equal(g.errors.length, 0);
  assert.equal(g.rt.running, true);

  // 4. A mistake that only shows when the code runs: the swap is undone, the game carries on.
  r = g.rt.swapCode({ 'main.js': main({ speed: 3, hp: 9, x: 100, extra: ' = "now set"', draw: 'playr.x;' }) });
  assert.equal(r.ok, true);
  g.steps(2);
  assert.equal(g.lives.length, 1);
  assert.equal(g.lives[0].undone, true);
  assert.match(g.lives[0].error.message, /playr is not defined/);
  assert.match(g.lives[0].error.hint, /player/);
  assert.equal(g.watch('x'), 112);
  assert.equal(g.rt.running, true);
  assert.equal(g.errors.length, 0);
  console.log('broken edits leave the old game running');
}

// 5. Many files: shared objects stay shared, importers see new values and functions, JSON updates.
{
  const files = {
    'main.js': `import { hero, step, SPEED } from './hero.js';
import * as lib from './lib.js';
import items from './data/items.json';
import { bag } from './bag.js';
let ticks = 0;
function init() { hero.x = 50; bag.push("key"); }
function update() { ticks++; step(); }
function draw() { watch("x", hero.x); watch("speed", SPEED); watch("heal", items.potion.heal); watch("ticks", ticks); watch("bag", bag.join()); watch("twice", lib.twice(4)); watch("same", lib.who() === hero); }`,
    'hero.js': `import { twice } from './lib.js';
export const SPEED = 1;
export const hero = { x: 0, hp: 5 };
export function step() { hero.x += SPEED; }`,
    'lib.js': `import { hero } from './hero.js';
export const twice = (n) => n * 2;
export function who() { return hero; }`,
    'bag.js': 'export const bag = [];\nexport let untouched = Math.random();',
    'data/items.json': '{ "potion": { "heal": 20 } }',
  };
  const g = start(files);
  g.steps(10);
  assert.equal(g.watch('x'), 60);
  // change hero.js: it and its importers (lib.js, main.js) reload; bag.js is left alone
  let r = g.rt.swapCode({ 'hero.js': files['hero.js'].replace('SPEED = 1', 'SPEED = 4').replace('hp: 5', 'hp: 8') });
  assert.equal(r.ok, true);
  assert.deepEqual(r.reloaded.slice().sort(), ['hero.js', 'lib.js', 'main.js']);
  g.steps(1);
  assert.equal(g.watch('x'), 64, 'hero kept its place and uses the new speed');
  assert.equal(g.watch('speed'), 4, 'the importer sees the new const');
  assert.equal(g.watch('ticks'), 11, "the importer's own variables are kept");
  assert.equal(g.watch('same'), true, 'every file still shares one hero');
  assert.equal(g.watch('bag'), 'key', 'a file that was not reloaded is untouched');
  // a JSON file changes
  r = g.rt.swapCode({ 'data/items.json': '{ "potion": { "heal": 35 } }' });
  assert.deepEqual(r.reloaded.slice().sort(), ['data/items.json', 'main.js']);
  g.steps(1);
  assert.equal(g.watch('heal'), 35);
  assert.equal(g.watch('x'), 68);
  // bad JSON: refused, old data stays
  r = g.rt.swapCode({ 'data/items.json': '{ "potion": ' });
  assert.equal(r.ok, false);
  assert.equal(r.error.file, 'data/items.json');
  // a new file, imported by a changed one; a Map works as well as an object
  r = g.rt.swapCode(new Map([['extra.js', 'export const BONUS = 100;'], ['lib.js', files['lib.js'].replace('n * 2', 'n * 2 + BONUS') + "\nimport { BONUS } from './extra.js';"]]));
  assert.equal(r.ok, true, JSON.stringify(r));
  g.steps(1);
  assert.equal(g.watch('twice'), 108);
  assert.equal(g.watch('x'), 72);
  // importing a file that is not there: refused
  r = g.rt.swapCode({ 'extra.js': null });
  assert.equal(r.ok, false);
  assert.match(r.error.message, /no file with that name/);
  g.steps(1);
  assert.equal(g.watch('twice'), 108);
  console.log('live edit across files keeps shared objects shared');
}

// 6. Classes: things already made get the new methods. Default exports are kept like consts.
{
  const files = (speak) => ({
    'main.js': `import { Foe } from './foe.js';
import title from './title.js';
let foes;
function init() { foes = [new Foe(), new Foe()]; scene(title); }
function draw() { watch("says", foes.map((f) => f.speak()).join()); }`,
    'foe.js': `export class Foe { constructor() { this.hp = 3; } speak() { return ${speak}; } }`,
    'title.js': `export default { t: 0, update() { this.t++; }, draw() { watch("t", this.t); watch("title", ${speak}); } };`,
  });
  const g = start(files('"grr"'));
  g.steps(5);
  const title = g.rt.current;
  assert.equal(g.rt.swapCode(files('"boo" + this.hp')).ok, true);
  g.steps(1);
  assert.equal(g.watch('says'), 'boo3,boo3');
  assert.equal(g.rt.current, title);
  assert.equal(g.watch('t'), 6);
  console.log('classes and default exports update in place');
}

// 7. Not running, and a console built without live editing (exported games).
{
  const g = start({ 'main.js': 'let n = 0;\nfunction update() { n++; }\nfunction draw() { watch("n", n); }' }, { live: false });
  g.steps(3);
  const r = g.rt.swapCode({ 'main.js': 'let n = 0;\nfunction update() { n += 10; }\nfunction draw() { watch("n", n); }' });
  assert.equal(r.ok, true, 'still swaps code, though nothing is kept');
  g.steps(1);
  assert.equal(g.watch('n'), 10);
  g.rt.stop();
  assert.equal(g.rt.swapCode({ 'main.js': '' }).ok, false);
}

// 8. Art, colours and maps edited while the game runs.
{
  const g = start({ 'main.js': 'function init() { mset(1, 1, 9); setpal(0, 3, 31, 0, 0); sset(0, 0, 5); }\nfunction draw() { watch("cell", mget(2, 2)); watch("door", mget(1, 1)); }' });
  g.steps(1);
  const { cart, rt } = g;
  cart.tiles[100] = 7; cart.colors[5] = 0x1234; cart.maps[0].layers[0][2 * cart.maps[0].w + 2] = 4; cart.flags[3] = 1;
  cart.anims.push({ name: 'walk', w: 1, h: 1, frames: [1, 2], speed: 4, loop: true });
  assert.equal(rt.syncAssets(), true);
  g.steps(1);
  assert.equal(rt.ram.tiles[100], 7);
  assert.equal(rt.ram.tiles[0], 5, 'a pixel the game drew stays');
  assert.equal(rt.ram.colors[5], 0x1234);
  assert.notEqual(rt.ram.colors[3], cart.colors[3], 'a colour the game changed stays');
  assert.equal(rt.ram.flags[3], 1);
  assert.equal(g.watch('cell') & 0x3ff, 4);
  assert.equal(g.watch('door') & 0x3ff, 9, 'a cell the game changed stays');
  assert.ok(rt.animByName.has('walk'));
  console.log('art, colours and maps update live');
}

// 9. Every example game: reload every file mid-game (each with a harmless change) and keep playing.
for (const ex of EXAMPLES) {
  const cart = ex.build();
  const errors = [], lives = [];
  const sound = { sound() {}, play() {}, quiet() {}, playMusic() {}, stopMusic() {}, playSfx() {}, setRam() {}, musicPlaying: false };
  const input = new Input();
  const rt = new Runtime({ gfx: new Gfx(), input, sound, onError: (e) => errors.push(e), onLive: (r) => lives.push(r) });
  assert.equal(rt.boot(cart), true, JSON.stringify(errors));
  const play = (n) => { for (let i = 0; i < n; i++) { if (i % 20 === 0) { input.release('a'); input.release('start'); input.press(i % 40 ? 'a' : 'start'); } assert.ok(rt.step(), `${ex.id}: ${JSON.stringify(errors)}`); } };
  play(300);
  const scene = rt.current, frame = rt.frame;
  const t0 = performance.now();
  const all = Object.fromEntries(cart.files.map((f) => [f.name, f.name.endsWith('.json') ? f.code + '\n' : f.code + '\n// edited']));
  const r = rt.swapCode(all);
  const ms = performance.now() - t0;
  assert.equal(r.ok, true, `${ex.id}: ${JSON.stringify(r.error)}`);
  assert.equal(rt.frame, frame);
  if (scene) assert.ok(rt.current, `${ex.id} lost its scene`);
  play(300);
  // then one file at a time
  for (const f of cart.files) {
    const r2 = rt.swapCode({ [f.name]: f.code });
    assert.equal(r2.ok, true, `${ex.id} ${f.name}: ${JSON.stringify(r2.error)}`);
    play(20);
  }
  assert.equal(lives.length, 0, `${ex.id}: a swap was undone: ${JSON.stringify(lives[0])}`);
  console.log(`${ex.id.padEnd(11)} live: all ${cart.files.length} files reloaded in ${ms.toFixed(1)} ms, then one by one, still playing`);
}
console.log('\nlive editing ok');
