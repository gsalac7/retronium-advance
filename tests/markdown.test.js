// The Guide's Markdown reader (src/markdown.js): the ordinary parts, and the two things
// special to the Guide: ```demo blocks and open: links. Also checks every page in docs/
// renders, and that every .md link and open: link in them points at something real.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { renderMarkdown, headingsOf, parseOpen, highlightJs, slug } from '../src/markdown.js';
import { EXAMPLES } from '../src/examples/index.js';
import { Gfx } from '../src/console/gfx.js';
import { Input } from '../src/console/input.js';
import { Runtime } from '../src/console/runtime.js';
import { emptyCart } from '../src/cart.js';

globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

/** Run a demo's code the way the Guide does: as main.js of an otherwise empty project. Returns the error, or null. */
function runDemo(code, frames = 120) {
  const errors = [];
  const sound = { sound() {}, play() {}, quiet() {}, playMusic() {}, stopMusic() {}, playSfx() {}, setRam() {}, musicPlaying: false };
  const rt = new Runtime({ gfx: new Gfx(), input: new Input(), sound, onError: (e) => errors.push(e) });
  const cart = emptyCart('guide demo');
  cart.files = [{ name: 'main.js', code }];
  if (rt.boot(cart)) for (let i = 0; i < frames && rt.step(); i++);
  rt.stop();
  return errors[0] || null;
}

// ---------- ordinary Markdown ----------
let html = renderMarkdown('# Hello `world`\n\nSome **bold** and *slanted* text\nover two lines.\n\n- one\n- two\n  more\n\n1. first\n\n> a note\n\n---\n');
assert.match(html, /<h1 id="hello-world">Hello <code>world<\/code><\/h1>/);
assert.match(html, /<p>Some <b>bold<\/b> and <i>slanted<\/i> text over two lines\.<\/p>/);
assert.match(html, /<ul><li>one<\/li><li>two more<\/li><\/ul>/);
assert.match(html, /<ol><li>first<\/li><\/ol>/);
assert.match(html, /<blockquote><p>a note<\/p><\/blockquote><hr>/);
assert.equal(slug('Draw a character'), 'draw-a-character');

// the same heading twice gets two different ids, and headingsOf agrees with the page
const twice = '# A\n## Try it\n```js\n# not a heading\n```\n## Try it\n';
assert.match(renderMarkdown(twice), /id="try-it".*id="try-it-2"/s);
assert.deepEqual(headingsOf(twice).map((x) => x.id), ['a', 'try-it', 'try-it-2']);

// ---------- tables ----------
html = renderMarkdown('| Button | Key |\n|---|---|\n| A, B | `Z`, X |\n| Start | Enter |\n\nafter');
assert.match(html, /^<div class="md-table"><table><thead><tr><th>Button<\/th><th>Key<\/th><\/tr><\/thead><tbody>/);
assert.match(html, /<tr><td>A, B<\/td><td><code>Z<\/code>, X<\/td><\/tr><tr><td>Start<\/td><td>Enter<\/td><\/tr><\/tbody><\/table><\/div><p>after<\/p>$/);

// ---------- code blocks ----------
html = renderMarkdown('```js\nif (a < 2) print("hi"); // note\n```\n\n```\nplain <b>\n```');
assert.match(html, /<pre><code class="lang-js"><span class="tk-k">if<\/span> \(a &lt; <span class="tk-n">2<\/span>\) <span class="tk-f">print<\/span>\(<span class="tk-s">&quot;hi&quot;<\/span>\); <span class="tk-c">\/\/ note<\/span><\/code><\/pre>/);
assert.match(html, /<pre><code>plain &lt;b&gt;<\/code><\/pre>/);
// colouring never changes the text itself
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const sample = 'const s = `a ${b} "c"`; /* x */ let n = 0x1F + 3.5; // "q"\nfoo (1) && bar<2>';
assert.equal(strip(highlightJs(sample)), sample);

// ---------- demo blocks ----------
const game = 'let y = 0;\nfunction update() { y += 1; }\nfunction draw() { cls(1); circfill(120, y, 4, 7); }';
html = renderMarkdown('Before.\n\n```demo title="Gravity & friends"\n' + game + '\n```\n\nAfter.');
const demo = /<div class="md-demo" data-title="([^"]*)"><pre><code class="lang-js">([\s\S]*?)<\/code><\/pre><\/div>/.exec(html);
assert.ok(demo, 'a demo block becomes div.md-demo');
assert.equal(demo[1], 'Gravity &amp; friends');
assert.equal(strip(demo[2]), game, 'the game text inside a demo survives untouched');
assert.match(renderMarkdown('```demo\ncls(1)\n```'), /^<div class="md-demo"><pre>/, 'the title is optional');
assert.doesNotMatch(renderMarkdown('```js\ncls(1)\n```'), /md-demo/);
assert.equal(runDemo(game), null, 'a good demo runs');
assert.match(runDemo('function draw() { clz(1); }').message, /clz/, 'a broken demo reports its error');

// ---------- links ----------
html = renderMarkdown('[a](code-editor.md) [b](./art-editor.md#the-palette) [c](#top) [d](https://example.com/x_y_z) [`e`](open:skyline/player.js?find=coyote) [f](open:tab/art)');
assert.match(html, /<a href="docs\.html\?page=code-editor" data-page="code-editor">a<\/a>/);
assert.match(html, /<a href="docs\.html\?page=art-editor#the-palette" data-page="art-editor" data-hash="the-palette">b<\/a>/);
assert.match(html, /<a href="#top" data-hash="top">c<\/a>/);
assert.match(html, /<a href="https:\/\/example\.com\/x_y_z" target="_blank" rel="noopener">d<\/a>/);
assert.match(html, /<a class="md-open" href="index\.html#open\/skyline\/player\.js\?find=coyote" data-open="skyline\/player\.js\?find=coyote"[^>]*><code>e<\/code><\/a>/);
assert.match(html, /data-open="tab\/art"/);
assert.doesNotMatch(renderMarkdown('[x](javascript:alert(1))'), /href="javascript/);
assert.doesNotMatch(renderMarkdown('<img src=x onerror=alert(1)>'), /<img/);

assert.deepEqual(parseOpen('skyline/player.js?find=coyote'), { example: 'skyline', file: 'player.js', find: 'coyote' });
assert.deepEqual(parseOpen('open:lantern/scenes/town.js?find=function%20enter%28'), { example: 'lantern', file: 'scenes/town.js', find: 'function enter(' });
assert.deepEqual(parseOpen('hello'), { example: 'hello', file: 'main.js', find: '' });
assert.deepEqual(parseOpen('tab/maps'), { tab: 'maps' });
assert.equal(parseOpen('tab'), null);
assert.equal(parseOpen('../etc'), null);

// ---------- the real pages ----------
const docs = new URL('../docs/', import.meta.url);
const nav = JSON.parse(fs.readFileSync(new URL('nav.json', docs), 'utf8'));
const listed = nav.flatMap((g) => g.pages.map(([name]) => name));
const files = fs.readdirSync(docs).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
for (const name of listed) assert.ok(files.includes(name), `docs/nav.json lists "${name}" but docs/${name}.md does not exist`);
const built = new Map();   // example id -> its files (built once, only if a page links into it)
const TABS = ['code', 'art', 'maps', 'music', 'sfx', 'guide'];
let demos = 0, opens = 0;
const missing = new Set();   // links to pages that do not exist (yet)
for (const name of files) {
  const md = fs.readFileSync(new URL(`${name}.md`, docs), 'utf8');
  const out = renderMarkdown(md);
  assert.ok(out.length > 0, `${name}.md renders`);
  // every demo in the Guide must start and play for two seconds without an error
  for (const m of out.matchAll(/<div class="md-demo"[^>]*><pre><code[^>]*>([\s\S]*?)<\/code><\/pre><\/div>/g)) {
    demos++;
    const err = runDemo(strip(m[1]));
    assert.equal(err, null, `${name}.md: demo ${demos} stops with ${err?.message}${err?.line ? ` (line ${err.line})` : ''}`);
  }
  for (const m of out.matchAll(/data-page="([\w-]+)"/g)) if (!files.includes(m[1])) missing.add(`${name}.md -> ${m[1]}.md`);
  for (const m of out.matchAll(/data-open="([^"]+)"/g)) {
    opens++;
    const o = parseOpen(m[1].replace(/&amp;/g, '&'));
    assert.ok(o, `${name}.md: cannot read the link open:${m[1]}`);
    if (o.tab) { assert.ok(TABS.includes(o.tab), `${name}.md: open:tab/${o.tab} is not a tab`); continue; }
    const ex = EXAMPLES.find((e) => e.id === o.example);
    assert.ok(ex, `${name}.md: open:${m[1]} names an example game that does not exist`);
    if (!built.has(ex.id)) built.set(ex.id, ex.build().files);
    const file = built.get(ex.id).find((f) => f.name === o.file);
    assert.ok(file, `${name}.md: open:${m[1]}: ${ex.id} has no file ${o.file}`);
    if (o.find) assert.ok(file.code.includes(o.find), `${name}.md: open:${m[1]}: "${o.find}" is not in ${o.file}`);
  }
}
// Every link between guide pages must lead to a page that exists.
assert.ok(!missing.size, `links to guide pages that do not exist:\n  ${[...missing].join('\n  ')}`);
console.log(`markdown ok: ${files.length} guide pages render (${demos} demos, ${opens} open links)`);
