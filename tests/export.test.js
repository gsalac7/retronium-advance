// The exported single-file game: the glued-together engine must be valid JavaScript
// with no clashing names, and must boot a project.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ENGINE_FILES, bundleEngine, playerHtml } from '../src/export.js';
import { emptyCart } from '../src/cart.js';

const sources = Object.fromEntries(ENGINE_FILES.map((f) => [f, fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8')]));
const engine = bundleEngine(sources);
assert.ok(!/^\s*(import|export)\s/m.test(engine.replace(/\/\/.*$/gm, '').replace(/`[\s\S]*?`/g, '``')), 'no import/export left in the bundle');

// run it with a fake page
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
const listeners = {};
const win = { addEventListener: (t, f) => { (listeners[t] ||= []).push(f); } };
const canvas = { width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) };
const cart = emptyCart('export test');
const html = playerHtml(cart, engine);
const json = JSON.parse(/<script id="cart" type="application\/json">([\s\S]*?)<\/script>/.exec(html)[1]);
// eslint-disable-next-line no-new-func
const boot = new Function('window', 'canvas', 'json', `"use strict";\n${engine}\nreturn startPlayer({ canvas, json });`);
const p = boot(win, canvas, json);
assert.equal(p.runtime.running, true, 'exported game boots');
for (let i = 0; i < 60; i++) assert.ok(p.runtime.step());
assert.ok(new Set(p.gfx.fb).size >= 3);
console.log('export bundle ok:', Math.round(html.length / 1024), 'KB for an empty project');
