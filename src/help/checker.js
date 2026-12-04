// =====================================================================
//  checker.js: mark a build-along step by playing the game out of sight
// ---------------------------------------------------------------------
//  A Harness is a second, hidden console: its own runtime, screen,
//  buttons and mouse, with no sound and no canvas. Nothing it does can
//  be seen or heard, and the game on the real screen is not touched.
//  A step's check(h) drives it like a robot player:
//
//    h.frames(60, ['right'])     hold RIGHT for one second
//    h.tap('a')                  press A for one frame, let go for one
//    h.mouse(120, 80, true)      put the pointer there, left button held
//    h.click()                   one click where the pointer is
//    h.pixel(120, 80)            which colour number is at (120, 80)?
//    h.count(6)  h.box(6)        how many pixels are colour 6, and where
//    h.snap([0, 0, 240, 16])     a fingerprint of part of the screen
//    h.printed('12')             did the last frame print text with "12" in it?
//    h.called('spr')             the spr() calls of the last frame: [[n, x, y, opts], ...]
//    h.sounds                    names of the sound effects played so far
//    h.peek('score')             read a variable (or any expression) in the learner's code
//    h.run('score = 5')          change one
//    h.watch('hp')               a value the game showed with watch()
//    h.particles  h.shaking  h.tweens      is any juice going on?
//    h.reboot()                  off and on again (save() data survives)
//
//  check(h) returns true when the step is done, or one kind sentence
//  about what is still missing. grade() wraps it: it starts the code,
//  catches crashes and always answers { pass, message }.
//
//  It runs the same way in the browser (the Guide's Check button) and
//  in Node (tests/lessons.test.js), because the console itself does.
// =====================================================================

import { Gfx } from '../console/gfx.js';
import { Input } from '../console/input.js';
import { Runtime } from '../console/runtime.js';
import { SCREEN_W, SCREEN_H } from '../console/specs.js';
import { emptyCart } from '../cart.js';

// Outside a browser there is no animation clock. The harness never uses one (it steps frames by
// hand), but the runtime asks for one when a game starts.
if (typeof globalThis.requestAnimationFrame !== 'function') {
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = () => {};
}

const WATCHED = ['cls', 'rect', 'rectfill', 'circ', 'circfill', 'line', 'pset', 'print', 'spr'];   // drawing calls a check can ask about
const WHOLE = [0, 0, SCREEN_W, SCREEN_H];
let nextId = 0;

export class Harness {
  /** code: the learner's main.js. cart: a project to borrow art and sounds from (a lesson may bring some). */
  constructor(code, { cart = null } = {}) {
    const id = nextId++;
    this.hook = `__rnaPeek${id}`;
    this.source = String(code ?? '');
    this.cart = cart || emptyCart('check');
    this.cart.name = `build check ${id}`;       // its own drawer for save(), emptied in dispose()
    // The extra last line lets peek() and run() see the game's own variables. It comes after the
    // learner's code, so the line numbers in error messages are still theirs.
    this.cart.files = [{ name: 'main.js', code: `${this.source}\n;globalThis.${this.hook} = (__s) => eval(__s);` }];
    this.error = null;
    this.logs = [];
    this.sounds = [];
    this.calls = {};

    this.gfx = new Gfx();
    for (const name of WATCHED) {
      const real = this.gfx[name];
      this.gfx[name] = (...args) => { (this.calls[name] ||= []).push(args); return real.apply(this.gfx, args); };
    }
    this.input = new Input();
    // Only the robot's buttons count: a real gamepad lying on the desk must not change the mark.
    this.input.update = function update() {
      this.prev = this.cur;
      this.cur = new Set([...this.virtual, ...this.tapped]);
      this.tapped.clear();
      this.mprev = this.mcur;
      this.mcur = new Set([...this.mkeys, ...this.mtapped]);
      this.mtapped.clear();
      this.mouse = { ...this.live };
      this.wheel = 0;
    };
    const sounds = this.sounds;
    const silent = {
      sound() {}, play() {}, quiet() {}, stopMusic() {}, setRam() {}, musicPlaying: false,
      playMusic(song) { sounds.push(`music:${song?.name ?? ''}`); },
      playSfx(fx) { sounds.push(fx?.name ?? ''); },
    };
    // live: false runs the code exactly as written (no live-editing rewrite is needed in here)
    this.rt = new Runtime({ gfx: this.gfx, input: this.input, sound: silent, live: false, onLog: (t) => this.logs.push(t), onError: (e) => { this.error ??= e; } });
  }

  /** Power on. False if the code could not start. */
  boot() {
    const mouse = this.input.live;
    const ok = this.rt.boot(this.cart);
    this.rt.stop();                 // no clock of its own: frames are stepped by hand
    this.input.live = mouse;
    return ok && !this.error;
  }

  /** Off and on again. Everything starts over except what the game kept with save(). */
  reboot() { return this.boot(); }

  /**
   * Run n frames, holding the buttons in `hold` (names like 'left', 'a').
   * each(i) runs after every frame; return false from it to stop early.
   * False if the game crashed.
   */
  frames(n = 1, hold = [], each = null) {
    for (const b of hold) this.input.press(b);
    for (let i = 0; i < n && !this.error; i++) {
      this.calls = {};
      this.rt.step();
      if (each && !this.error && each(i) === false) break;
    }
    for (const b of hold) this.input.release(b);
    return !this.error;
  }

  /** Press a button for one frame, then let go for one frame. */
  tap(button) { return this.frames(1, [button]) && this.frames(1); }

  /** Put the pointer at x, y on the game screen. down: is the left button held? */
  mouse(x, y, down = false) {
    this.input.live = { x: Math.round(x), y: Math.round(y), inside: true };
    if (down) this.input.mkeys.add(0); else this.input.mkeys.delete(0);
  }

  /** Take the pointer off the screen and let go of its buttons. */
  mouseAway() { this.input.live = { ...this.input.live, inside: false }; this.input.mkeys.clear(); }

  /** One click (button 0 left, 1 right, 2 middle): down for a frame, up for a frame. */
  click(button = 0) {
    this.input.mkeys.add(button);
    const ok = this.frames(1);
    this.input.mkeys.delete(button);
    return ok && this.frames(1);
  }

  // ---- looking at the screen ----

  /** The colour number at x, y (0-255: palette × 16 + slot). */
  pixel(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= SCREEN_W || y >= SCREEN_H) return -1;
    return this.gfx.fb[y * SCREEN_W + x];
  }

  _each([rx, ry, rw, rh] = WHOLE, fn) {
    const x0 = Math.max(0, Math.floor(rx)), y0 = Math.max(0, Math.floor(ry));
    const x1 = Math.min(SCREEN_W, Math.floor(rx + rw)), y1 = Math.min(SCREEN_H, Math.floor(ry + rh));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) fn(this.gfx.fb[y * SCREEN_W + x], x, y);
  }

  /** How many pixels of `colour` are on screen, or inside [x, y, w, h]. */
  count(colour, area = WHOLE) {
    let n = 0;
    this._each(area, (c) => { if (c === colour) n++; });
    return n;
  }

  /** The different colour numbers on screen (or inside an area), as a list. */
  colours(area = WHOLE) {
    const seen = new Set();
    this._each(area, (c) => seen.add(c));
    return [...seen];
  }

  /** The smallest box around every pixel of `colour`: { x, y, w, h, cx, cy }, or null if there is none. */
  box(colour, area = WHOLE) {
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
    this._each(area, (c, x, y) => { if (c === colour) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } });
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  /** A fingerprint of an area of the screen: two snaps are equal exactly when the pixels are. */
  snap(area = WHOLE) {
    let a = 2166136261, n = 0;
    this._each(area, (c) => { a = Math.imul(a ^ c, 16777619) >>> 0; n++; });
    return `${n}:${a}`;
  }

  // ---- looking at what the last frame did ----

  /** The calls the last frame made to a drawing function, as a list of argument lists. */
  called(name) { return this.calls[name] || []; }

  /** Did the last frame print() something with this text in it? */
  printed(text) { return this.called('print').some((args) => String(args[0]).includes(String(text))); }

  get particles() { return this.rt.juice.parts.length; }
  get shaking() { return this.rt.juice.shakeFrames > 0; }
  get tweens() { return this.rt.juice.tweens.length; }

  // ---- looking inside the code ----

  /** The value of a variable or expression in the learner's code; undefined if it cannot be read. */
  peek(expr) {
    try { return globalThis[this.hook]?.(expr); } catch { return undefined; }
  }

  /**
   * Run a line inside the learner's code, usually to set a scene up: h.run('px = 30; score = 0').
   * Throws if it cannot (a name that does not exist, or one made with const): grade() turns that
   * into a gentle message about names.
   */
  run(code) {
    const f = globalThis[this.hook];
    if (!f) throw new Error('the code is not running');
    try { f(code); } catch (e) { throw new Error(`"${code}" did not work (${e.message})`); }
    return true;
  }

  /** A value the game showed with watch(name, value). */
  watch(name) { return this.rt.watches.get(String(name)); }

  /** Does the code mention this text? Comments do not count. */
  uses(text) { return this.source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '').includes(text); }

  /** Tidy up: forget the peek hook and anything the game saved. */
  dispose() {
    this.rt.stop();
    delete globalThis[this.hook];
    try { globalThis.localStorage?.removeItem(`rna.save.${this.cart.name}`); } catch { /* no storage */ }
  }
}

// A small repeatable "random", so a check gives the same answer every time it is pressed.
function seeded(seed = 20261) {
  let s = seed;
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
}

const where = (e) => (e?.line ? ` on line ${e.line}` : '');

/**
 * Mark one step. check(h) returns true or a sentence. Always returns
 *   { pass, message, error? }       error: { message, line, hint } when the code itself is broken
 * opts: { cart } a project with the lesson's art and sounds, { success } the words for a pass.
 */
export function grade(check, code, { cart = null, success = 'Yes! That works.' } = {}) {
  if (!String(code ?? '').trim()) return { pass: false, message: 'There is no code yet. Type the lines from the step into the box and press Check again.' };
  const h = new Harness(code, { cart });
  const random = Math.random;
  Math.random = seeded();
  try {
    if (!h.boot()) return broken(h, 'The code has a mistake');
    let verdict;
    try {
      verdict = check(h);
    } catch (e) {
      if (h.error) return broken(h);
      return { pass: false, message: `I could not test that: ${e.message}. Check that the names in your code are spelled the way the step spells them.` };
    }
    if (h.error) return broken(h);
    if (verdict === true) return { pass: true, message: success };
    return { pass: false, message: typeof verdict === 'string' && verdict ? verdict : 'Not quite yet. Read the step once more and compare it with your code.' };
  } finally {
    Math.random = random;
    h.dispose();
  }
}

function broken(h, what = 'The code stopped with an error') {
  const e = h.error || { message: 'It did not start.' };
  return {
    pass: false,
    error: e,
    message: `${what}${where(e)}, so I could not check it yet. ${e.hint || e.message}`,
  };
}

/**
 * The lines that differ between two versions of a file, for "Show me": a list of
 *   { kind: 'same' | 'add' | 'del' | 'gap', text, line }
 * with only `context` unchanged lines kept around each change ('gap' stands for the rest).
 */
export function diffLines(before, after, context = 1) {
  const a = String(before).split('\n'), b = String(after).split('\n');
  // longest common subsequence, the plain table way (these files are a few dozen lines)
  const lcs = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
  const all = [];
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) { all.push({ kind: 'same', text: b[j], line: j + 1 }); i++; j++; }
    else if (i < a.length && (j >= b.length || lcs[i + 1][j] >= lcs[i][j + 1])) { all.push({ kind: 'del', text: a[i], line: null }); i++; }
    else { all.push({ kind: 'add', text: b[j], line: j + 1 }); j++; }
  }
  const keep = all.map((x) => x.kind !== 'same');
  all.forEach((x, n) => { if (x.kind !== 'same') for (let k = Math.max(0, n - context); k <= Math.min(all.length - 1, n + context); k++) keep[k] = true; });
  const out = [];
  all.forEach((x, n) => {
    if (keep[n]) out.push(x);
    else if (out.length && out[out.length - 1].kind !== 'gap') out.push({ kind: 'gap', text: '', line: null });
  });
  if (out.length && out[out.length - 1].kind === 'gap') out.pop();
  return out;
}
