// =====================================================================
//  check-demos.mjs: prove that the Guide's runnable examples really run
// ---------------------------------------------------------------------
//  The Guide's pages (docs/*.md) hold two things a reader can click:
//
//    ```demo title="A jump from two numbers"     a whole main.js that the
//    ...                                         Guide runs on the console
//    ```
//
//    [see it in hero.js](open:skyline/hero.js?find=KIND)   a link that opens
//                                                a file of an example game
//                                                at the first place the
//                                                find text appears
//
//  A demo that crashes, or a link that points at nothing, is worse than
//  no demo at all. So this script (part of `npm test`):
//
//    1. runs every demo as a one-file project for 180 frames (3 seconds)
//       without a browser, pressing buttons and moving the mouse the
//       whole time, and fails on any error, naming the page and the demo
//       (a demo that is very short or very long only gets a note);
//    2. checks every open: link names a real example, a real file in it,
//       and a find text that really occurs in that file.
//
//    node tools/check-demos.mjs            check everything
//    node tools/check-demos.mjs design-    only pages whose name starts so
// =====================================================================

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Gfx } from '../src/console/gfx.js';
import { Input, BUTTONS } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { emptyCart } from '../src/cart.js';
import { EXAMPLES } from '../src/examples/index.js';
import { parseOpen } from '../src/markdown.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

const FRAMES = 180;
const MIN_LINES = 15, MAX_LINES = 70;     // a demo should fit beside the text that explains it
const docsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs');
const only = process.argv[2] || '';

// A fenced block: three or more backticks, an info string, the body, the same fence again.
const FENCE = /^(`{3,})([^\n`]*)\n([\s\S]*?)\n\1[ \t]*$/gm;
const LINK = /\]\(open:([^)\s]+)\)/g;

/** Every demo and open: link on one page. */
export function scanPage(text) {
  const demos = [], links = [];
  let prose = '';
  let last = 0;
  for (const m of text.matchAll(FENCE)) {
    prose += text.slice(last, m.index);          // links inside code blocks are not links
    last = m.index + m[0].length;
    const info = m[2].trim();
    if (!/^demo(\s|$)/.test(info)) continue;
    const title = (info.match(/title="([^"]*)"/) || [])[1] || '(no title)';
    demos.push({ title, code: m[3], line: text.slice(0, m.index).split('\n').length });
  }
  prose += text.slice(last);
  for (const m of prose.matchAll(LINK)) links.push(m[1]);
  return { demos, links };
}

// The same cheap, repeatable "random" the example-game test uses, so a failure happens again next run.
let seed = 24680;
const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;

/** Run one demo. Returns a list of problems (empty when it is fine). */
export function runDemo(code) {
  const problems = [];

  const cart = emptyCart('guide demo');
  cart.files = [{ name: 'main.js', code }];
  const errors = [];
  const gfx = new Gfx(), input = new Input();
  const sound = { sound() {}, play() {}, quiet() {}, playMusic() {}, stopMusic() {}, playSfx() {}, setRam() {}, musicPlaying: false };
  const rt = new Runtime({ gfx, input, sound, onError: (e) => errors.push(e) });
  const say = (e) => (e && (e.message || e.text) ? `${e.message || e.text}${e.line ? ` (line ${e.line})` : ''}` : JSON.stringify(e));

  if (!rt.boot(cart)) return [...problems, `did not start: ${errors.map(say).join('; ')}`];
  let colours = 0;
  for (let i = 0; i < FRAMES; i++) {
    if (i % 10 === 0) {                           // a new handful of buttons six times a second
      for (const b of BUTTONS) input.release(b);
      input.press(BUTTONS[Math.floor(rand() * BUTTONS.length)]);
      if (rand() < 0.6) input.press(rand() < 0.5 ? 'a' : 'right');
      if (rand() < 0.3) input.press(rand() < 0.5 ? 'b' : 'left');
      input.mkeys.clear();
      if (rand() < 0.4) input.mkeys.add(0);
    }
    // the pointer wanders in a slow figure of eight, and leaves the screen now and then
    input.live = { x: Math.round(120 + Math.sin(i / 17) * 110), y: Math.round(80 + Math.sin(i / 11) * 70), inside: i % 90 < 80 };
    if (!rt.step()) { problems.push(`crashed on frame ${i}: ${errors.map(say).join('; ')}`); break; }
    if (i % 30 === 29) colours = Math.max(colours, new Set(gfx.fb).size);
  }
  rt.stop();
  if (!problems.some((p) => p.startsWith('crashed')) && colours < 2) problems.push('drew nothing (the screen was one flat colour)');
  return problems;
}

// ---- the example games, as { id: { path: code } }, for the links ----
const examples = {};
for (const ex of EXAMPLES) {
  examples[ex.id] = {};
  for (const f of ex.build().files) examples[ex.id][f.name] = f.code;
}

/** Check one "open:skyline/hero.js?find=KIND" target. Returns a problem, or '' when it is fine. */
export function checkLink(target) {
  const open = parseOpen(target);               // the Guide's own reader of these links, so the two never disagree
  if (!open) return 'is not written as open:<example>/<file>?find=<text>';
  if (open.tab) return '';
  const id = open.example, file = open.file, find = open.find;
  if (!examples[id]) return `no example game is called "${id}" (there are: ${Object.keys(examples).join(', ')})`;
  if (!(file in examples[id])) return `"${id}" has no file "${file}"`;
  if (!find) return 'has no ?find= text';
  if (!examples[id][file].includes(find)) return `the text "${find}" does not occur in ${id}/${file}`;
  return '';
}

// ---- go ----
let demoCount = 0, linkCount = 0;
const failures = [], notes = [];
for (const name of fs.readdirSync(docsDir).filter((f) => f.endsWith('.md') && f.startsWith(only)).sort()) {
  const { demos, links } = scanPage(fs.readFileSync(path.join(docsDir, name), 'utf8'));
  if (!demos.length && !links.length) continue;
  let bad = 0;
  for (const d of demos) {
    demoCount++;
    const lines = d.code.split('\n').length;
    if (lines < MIN_LINES || lines > MAX_LINES) notes.push(`${name}, demo "${d.title}": ${lines} lines (the Game design pages aim for ${MIN_LINES} to ${MAX_LINES})`);
    for (const p of runDemo(d.code)) { bad++; failures.push(`${name}, demo "${d.title}" (line ${d.line}): ${p}`); }
  }
  for (const l of links) {
    linkCount++;
    const p = checkLink(l);
    if (p) { bad++; failures.push(`${name}, link open:${l}: ${p}`); }
  }
  console.log(`${name.padEnd(26)} ${String(demos.length).padStart(3)} demos, ${String(links.length).padStart(3)} links${bad ? `   ${bad} PROBLEM${bad > 1 ? 'S' : ''}` : ''}`);
}

if (notes.length) console.log('\nnotes (not failures):\n  ' + notes.join('\n  '));
if (failures.length) {
  console.error(`\n${failures.length} problem${failures.length > 1 ? 's' : ''}:`);
  for (const f of failures) console.error('  ' + f);
  process.exit(1);
}
console.log(`\nall ${demoCount} demos ran for ${FRAMES} frames and all ${linkCount} links point at real code`);
