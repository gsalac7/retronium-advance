// Boots every example game without a browser and plays it for 20 seconds of
// game time with semi-random button presses. Any crash fails the test.
import assert from 'node:assert/strict';
import { Gfx } from '../src/console/gfx.js';
import { Input, BUTTONS } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { toJSON, fromJSON } from '../src/cart.js';
import { EXAMPLES } from '../src/examples/index.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

let seed = 12345;
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

for (const ex of EXAMPLES) {
  // through a save/load round trip, exactly as a player would get it
  const cart = fromJSON(JSON.parse(JSON.stringify(toJSON(ex.build()))));
  const errors = [];
  const gfx = new Gfx(), input = new Input();
  const sound = { sound() {}, play() {}, quiet() {}, playMusic() {}, stopMusic() {}, playSfx() {}, setRam() {}, musicPlaying: false };
  const rt = new Runtime({ gfx, input, sound, onError: (e) => errors.push(e) });
  assert.equal(rt.boot(cart), true, `${ex.id} failed to start: ${JSON.stringify(errors)}`);
  let maxColors = 0;
  for (let i = 0; i < 1200; i++) {
    if (i % 12 === 0) {
      for (const b of BUTTONS) input.release(b);
      input.press(BUTTONS[Math.floor(rand() * BUTTONS.length)]);
      if (rand() < 0.5) input.press(rand() < 0.5 ? 'a' : 'right');
    }
    assert.ok(rt.step(), `${ex.id} crashed on frame ${i}: ${JSON.stringify(errors)}`);
    if (i % 100 === 0) maxColors = Math.max(maxColors, new Set(gfx.fb).size);
  }
  assert.ok(maxColors >= 4, `${ex.id} should draw something (saw ${maxColors} colours)`);
  console.log(`${ex.id.padEnd(10)} ok: 1200 frames, ${cart.files.length} files, up to ${maxColors} colours on screen, ${Math.round(JSON.stringify(toJSON(cart)).length / 1024)} KB`);
}
console.log('\nall examples ran');
