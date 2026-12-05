// =====================================================================
//  runtime.js: the "CPU": loads a project and runs the game loop
// ---------------------------------------------------------------------
//  1. Copy the project's data (tiles, colours, maps...) into RAM. The
//     game can change RAM (mset to open a door, setpal for nightfall)
//     without touching the project you're editing. Like a ROM cartridge
//     versus the console's memory.
//  2. Compile the project's code files (see modules.js), handing them
//     the console API (cls, spr, btn...).
//  3. Run a FIXED-TIMESTEP loop: update() exactly 60 times per second
//     no matter how fast the monitor refreshes, then draw() and present.
//  4. Scenes: scene(title) hands the loop to an object with its own
//     init/update/draw (a title screen, a level, a battle).
//     Your global update/draw (if you have them) still run first.
//  5. Live editing: swapCode() loads changed code files into the running
//     game and syncAssets() copies changed art, maps and colours in,
//     both without starting over. (Sound data is shared with the
//     editors, so it is always live.)
// =====================================================================

import { explainError } from '../help/errors.js';
import { SCREEN_W, SCREEN_H, FPS, rgb15, PATTERN_ROWS, ROWS_PER_BEAT } from './specs.js';
import { Juice } from './juice.js';
import { usesMouse } from './input.js';
import { collisionApi } from './collide.js';
import { Dialog } from './dialog.js';
import { compileProject, errorPlace } from './modules.js';

const STEP_MS = 1000 / FPS;
const FADE_FRAMES = 30;   // a scene fade: 15 frames to black, 15 back

const GFX_FUNCS = ['cls', 'camera', 'clip', 'pset', 'pget', 'line', 'rect', 'rectfill', 'circ', 'circfill', 'panel',
  'print', 'textw', 'wrap', 'font', 'spr', 'sprites', 'layer', 'map', 'usemap', 'mapw', 'maph', 'mget', 'mset', 'mcell',
  'fget', 'fset', 'sget', 'sset', 'setpal', 'getpal', 'copypal', 'resetpal', 'fade'];
const JUICE_FUNCS = ['burst', 'particles', 'tween', 'ease', 'shake'];

/** Copy a project into console memory. The game works on this copy. */
export function cartToRam(cart) {
  return {
    name: cart.name || 'untitled',
    colors: cart.colors.slice(),
    romColors: cart.colors.slice(),     // what resetpal() goes back to
    tiles: cart.tiles.slice(),
    tilePal: cart.tilePal.slice(),
    flags: cart.flags.slice(),
    maps: cart.maps.map((m) => ({ name: m.name, w: m.w, h: m.h, layers: m.layers.map((l) => l.slice()) })),
    anims: cart.anims.map((a) => ({ ...a, frames: a.frames.slice() })),
    // sound data is only read, never changed by games, so it is shared with the editors
    instruments: cart.instruments,
    patterns: cart.patterns,
    songs: cart.songs,
    sfx: cart.sfx,
  };
}

// save() / load() keep data between play sessions. In a browser that's
// localStorage (one slot per project name); anywhere else, plain memory.
const memoryStore = new Map();
const storage = {
  get: (k) => { try { return globalThis.localStorage ? globalThis.localStorage.getItem(k) : memoryStore.get(k) ?? null; } catch { return memoryStore.get(k) ?? null; } },
  set: (k, v) => { try { if (globalThis.localStorage) return globalThis.localStorage.setItem(k, v); } catch { /* storage is full or blocked */ } memoryStore.set(k, v); },
};

export class Runtime {
  // live: false runs files exactly as written, with no live editing (exported games, play.html).
  // onLive(result) hears about a swap that had to be undone a moment later (see _undoSwap).
  constructor({ gfx, input, sound, onError = () => {}, onLog = () => {}, onState = () => {}, onLive = () => {}, live = true }) {
    Object.assign(this, { gfx, input, sound, onError, onLog, onState, onLive, live });
    this.running = false;
    this.frame = 0;
    this._tick = this._tick.bind(this);
    this.paused = false;
    this.showHitboxes = false;
    this.watches = new Map();  // watch(name, value) from the game
    this.hitboxes = [];
    this.stats = { fps: 0, updateMs: 0, drawMs: 0 };
    this._fpsCount = 0;
    this._fpsTime = 0;
    this.juice = new Juice(gfx);
    this.dialog = new Dialog(gfx, sound);
    this.current = null;       // the scene object, if the game uses scene()
    this.sceneFade = null;
  }

  /** Insert the cartridge and power on. Returns false if the game crashed on start. */
  boot(cart) {
    this.stop();
    this.ram = cartToRam(cart);
    this.cart = cart;          // which project is in the slot (the workshop checks this before live edits)
    this.project = null;
    this._undo = null;
    // For live editing: a second copy of the art and maps as they were in the project, so
    // syncAssets() can tell what YOU changed from what the game changed (mset, sset).
    this.rom = this.live ? { tiles: this.ram.tiles.slice(), tilePal: this.ram.tilePal.slice(), flags: this.ram.flags.slice(), maps: cartToRam(cart).maps } : null;
    this.animByName = new Map(this.ram.anims.map((a) => [a.name, a]));
    this.gfx.ram = this.ram;
    this.gfx.reset();
    this.gfx.sceneFade = 0;
    this.gfx.cls(0);
    this.sound.setRam?.(this.ram);
    this.juice.reset();
    this.dialog.reset();
    this.current = null;
    this.sceneFade = null;
    this.frame = 0;
    this.musicNow = -1;
    this.paused = false;
    this.watches.clear();
    this.hitboxes = [];
    this.input.reset();

    try {
      this.project = compileProject(cart.files, this._api(), { live: this.live });
      this._noticeMouse();
      this._loading = true;
      this.fns = this.project.run('main.js');
      this._loading = false;
    } catch (e) {
      this._loading = false;
      this.fns = null;
      this._fail(e);
      return false;
    }
    this.running = true;
    this.input.setPlaying?.(true);    // from now on right-click and the wheel over the screen belong to the game
    this.onState(true);
    if (!this._call('init')) return false;
    this.last = performance.now();
    this.acc = 0;
    this.raf = requestAnimationFrame(this._tick);
    return true;
  }

  stop() {
    const was = this.running;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.sound.quiet?.();
    this.input.reset();
    this.input.setPlaying?.(false);
    this.cursorSpr = null;
    if (was) this.onState(false);
  }

  /** Advance exactly one tick (input -> update -> draw). Used by tests and the STEP button. */
  step() {
    this.input.update();
    this.gfx.pad = this.input.device === 'pad';
    if (!this._update()) return false;
    if (!this._draw()) return false;
    this.gfx.present();
    return true;
  }

  /** Draw the current frame again without moving the game on (after a live edit while paused). */
  redraw() {
    if (!this.running) return false;
    if (!this._draw()) return false;
    this.gfx.present();
    return true;
  }

  // ---- live editing ----

  /**
   * Change the code of the running game. `files` maps file name -> new text, as an object or a Map;
   * give only the files that changed, or all of them (null as the text means "deleted").
   * The changed files, and the files that import them, load again; the game keeps its values by
   * the rules in hot-reload.js. init() is NOT run again; the scene, music, camera, palettes,
   * tweens and frame count stay as they are.
   * Returns { ok: true, reloaded: [file names] } or { ok: false, error: { message, file, line, hint } }.
   * On an error the old code keeps running: a half-typed line never stops the game.
   *
   * A mistake that only shows when the code RUNS (a misspelt name inside update) cannot be seen
   * here. So for the next two seconds of play, if the game crashes, the swap is undone instead
   * (_undoSwap) and onLive() is told why.
   */
  swapCode(files) {
    if (!this.running || !this.project || !this.fns) return { ok: false, notRunning: true, error: { message: 'The game is not running.', file: null, line: null, hint: 'Press Run to start it.' } };
    const changes = files instanceof Map ? new Map(files) : new Map(Object.entries(files || {}));
    const before = new Map();
    for (const name of changes.keys()) before.set(name, this.project.source(name) ?? null);
    let r;
    try {
      r = this._swap(changes);
    } catch (e) {
      return { ok: false, error: this._describe(e, (name) => (changes.has(name) ? changes.get(name) : this.project.source(name))) };
    }
    if (r.reloaded.length) this._undo = { before, tried: changes, until: this.frame + 120 };
    return { ok: true, reloaded: r.reloaded };
  }

  _swap(changes) {
    this._loading = true;       // scene(), music() and say() at the top of a file must not restart things
    let r;
    try { r = this.project.swap(changes); } finally { this._loading = false; }
    if (r.fns) this.fns = r.fns;
    this._noticeMouse();   // an edit may have added (or taken out) the game's first mouse() call
    // a scene object that was made anew (rather than kept): carry on in the new one
    if (r.replaced.has(this.current)) this.current = r.replaced.get(this.current);
    if (this.sceneFade && r.replaced.has(this.sceneFade.next)) this.sceneFade.next = r.replaced.get(this.sceneFade.next);
    return r;
  }

  // A game that reads the mouse gets the WASD keyboard layout (input.js says why). Looked for in the
  // code rather than waited for at the first mouse() call, so the keys are right from the first frame.
  _noticeMouse() {
    const p = this.project;
    const on = usesMouse(p.names().map((name) => ({ name, code: p.source(name) })));
    this.input.setWasd?.(on);
    this.gfx.wasd = on;
  }

  // The game crashed just after a live edit: go back to the code from before and carry on.
  _undoSwap(e) {
    const u = this._undo;
    if (!u || this.frame > u.until || this._loading) return false;
    this._undo = null;
    const error = this._describe(e, (name) => (u.tried.has(name) ? u.tried.get(name) : this.project.source(name)));
    try { this._swap(u.before); } catch { return false; }
    this.onLive({ ok: false, undone: true, error });
    return true;
  }

  /**
   * Copy what changed in the Art and Maps tabs into the running game. Only the pixels, colours
   * and map cells that are different from the project as it was are copied, so a door the game
   * opened with mset() stays open and a setpal() nightfall stays dark.
   */
  syncAssets(cart = this.cart) {
    const ram = this.ram, rom = this.rom;
    if (!ram || !rom || !cart) return false;
    const copy = (src, was, now) => { for (let i = 0; i < src.length; i++) if (src[i] !== was[i]) { was[i] = src[i]; now[i] = src[i]; } };
    copy(cart.colors, ram.romColors, ram.colors);
    copy(cart.tiles, rom.tiles, ram.tiles);
    copy(cart.tilePal, rom.tilePal, ram.tilePal);
    copy(cart.flags, rom.flags, ram.flags);
    cart.maps.forEach((m, i) => {
      const was = rom.maps[i], now = ram.maps[i];
      if (!was || !now || was.w !== m.w || was.h !== m.h || was.layers.length !== m.layers.length) {
        // a new map, or one that changed size: take it whole
        rom.maps[i] = { name: m.name, w: m.w, h: m.h, layers: m.layers.map((l) => l.slice()) };
        ram.maps[i] = { name: m.name, w: m.w, h: m.h, layers: m.layers.map((l) => l.slice()) };
        return;
      }
      was.name = now.name = m.name;
      m.layers.forEach((l, k) => copy(l, was.layers[k], now.layers[k]));
    });
    rom.maps.length = ram.maps.length = cart.maps.length;
    ram.anims = cart.anims.map((a) => ({ ...a, frames: a.frames.slice() }));
    this.animByName = new Map(ram.anims.map((a) => [a.name, a]));
    // sound data is shared with the editors already; this only matters if a whole list was replaced
    ram.instruments = cart.instruments; ram.patterns = cart.patterns; ram.songs = cart.songs; ram.sfx = cart.sfx;
    return true;
  }

  setPaused(on) {
    this.paused = !!on;
    if (!on) this.last = performance.now();
    this.sound.ctx?.[on ? 'suspend' : 'resume']?.();
  }

  _update() {
    this.hitboxes = [];
    const t0 = performance.now();
    // a say() box is open: the game waits while the player reads
    const ok = this.dialog.open
      ? (this.dialog.step(this.input), this._fadeIn(), this._juiceStep())
      : this._call('update') && this._sceneUpdate() && this._juiceStep();
    this.stats.updateMs = performance.now() - t0;
    if (ok) this.frame++;
    return ok;
  }

  _draw() {
    const t0 = performance.now();
    const g = this.gfx;
    [g.shakeX, g.shakeY] = this.juice.shakeOffset();
    this.juice.drewParticles = false;
    g.queue.length = 0;
    const ok = this._call('draw') && this._run(this.current?.draw, this.current);
    if (ok) {
      g.sprites();                                   // any z-sorted sprites not drawn yet
      if (!this.juice.drewParticles) this.juice.particles();
    }
    g.shakeX = g.shakeY = 0;
    if (!ok) return false;
    g.clip();
    this.dialog.draw();
    this._drawCursor();
    const f = this.sceneFade;
    g.sceneFade = f ? (f.t < FADE_FRAMES / 2 ? f.t / (FADE_FRAMES / 2) : (FADE_FRAMES - f.t) / (FADE_FRAMES / 2)) : 0;
    this.stats.drawMs = performance.now() - t0;
    if (this.showHitboxes) {
      const cx = g.camX, cy = g.camY;
      g.camera(0, 0);
      for (const h of this.hitboxes) g.rect(h.x, h.y, h.w, h.h, h.c);
      g.camera(cx, cy);
    }
    return true;
  }

  // cursor(tile) asked for a picture as the mouse pointer: it goes on top of everything, camera or not.
  _drawCursor() {
    const c = this.cursorSpr, m = this.input.mouse;
    if (!c || !m?.inside) return;
    const g = this.gfx, cx = g.camX, cy = g.camY;
    g.camera(0, 0);
    g.spr(c.tile, m.x - c.hotX, m.y - c.hotY, c.opts);
    g.camera(cx, cy);
  }

  _tick(now) {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this._tick);
    if (this.paused) { this.last = now; this.acc = 0; return; }
    this.acc += Math.min(now - this.last, 100); // if the tab was hidden, don't try to catch up forever
    this.last = now;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < 4) {
      this.acc -= STEP_MS;
      steps++;
      this.input.update();
      this.gfx.pad = this.input.device === 'pad';
      if (!this._update()) return;
    }
    if (steps > 0) {
      if (!this._draw()) return;
      this.gfx.present();
      this._fpsCount++;
      if (now - this._fpsTime >= 1000) {
        this.stats.fps = Math.round(this._fpsCount * 1000 / (now - this._fpsTime));
        this._fpsCount = 0;
        this._fpsTime = now;
      }
    }
  }

  _call(name) { return this._run(this.fns && this.fns[name]); }

  // Run one of the game's functions; a crash stops the game and reports the error.
  _run(fn, self) {
    if (typeof fn !== 'function') return true;
    try {
      fn.call(self);
      return true;
    } catch (e) {
      if (this._undoSwap(e)) return true;    // a live edit went wrong: the old code is back, carry on
      this._fail(e);
      return false;
    }
  }

  // ---- scenes ----

  /** scene(obj): switch to obj now. scene(obj, "fade"): fade to black, switch, fade back in. */
  _scene(obj, how) {
    if (obj === undefined) return this.current;
    if (obj !== null && typeof obj !== 'object') {
      throw new Error('scene: give it an object with update() and draw() in it, like scene(titleScreen)');
    }
    if (how === 'fade') {
      if (this.sceneFade?.next === obj) return obj;     // already fading there
      this.sceneFade = { next: obj, t: 0, switched: false };
      return obj;
    }
    if (how !== undefined) throw new Error(`scene: the 2nd thing can only be "fade" (you gave ${JSON.stringify(how)})`);
    this.sceneFade = null;
    this.current = obj;
    obj?.init?.();
    return obj;
  }

  // A say() from a new scene's init() must not leave the screen black behind the box:
  // the second half of a fade (the fade back in) carries on while the player reads.
  _fadeIn() {
    const f = this.sceneFade;
    if (f?.switched && ++f.t >= FADE_FRAMES) this.sceneFade = null;
  }

  _sceneUpdate() {
    const f = this.sceneFade;
    if (!f) return this._run(this.current?.update, this.current);
    // While fading, the scenes stand still. Halfway (screen fully dark) the new one starts.
    f.t++;
    if (!f.switched && f.t >= FADE_FRAMES / 2) {
      f.switched = true;
      this.current = f.next;
      if (!this._run(f.next?.init, f.next)) return false;
    }
    if (f.t >= FADE_FRAMES) this.sceneFade = null;
    return true;
  }

  // Particles, tweens and shake move on by one frame; then() callbacks of finished tweens run.
  _juiceStep() {
    for (const then of this.juice.step()) if (!this._run(then)) return false;
    return true;
  }

  // ---- the music clock ----

  /**
   * musicpos(): where the playing song is: { song, pos, pattern, row, beat, secs, bpm, len }, or null
   * when no song plays. `beat` counts quarter notes from the top of the song with a fraction (it
   * keeps counting when the song loops); `secs` is the same thing in seconds; `len` is the song's
   * length in beats; pos / pattern / row say where that is in the MUSIC tab.
   *
   * The time comes from the AUDIO clock (sound.musicTime), not from counted frames: a slow frame
   * does not make it late. Where there is no sound hardware (the tests, a browser with no audio)
   * a silent clock stands in, counted in game frames from the frame music() was called, so
   * headless play is exact and repeatable.
   *
   * musicpos(beat) moves the playing song to that beat (to carry on after a pause) and returns
   * the new position.
   */
  _musicpos(seek) {
    const i = this.musicNow, song = this.ram?.songs?.[i], snd = this.sound;
    if (!song) return null;
    const bpm = Math.min(400, Math.max(30, song.bpm || 120));      // the same limits the sound chip uses
    const len = song.order.length * PATTERN_ROWS / ROWS_PER_BEAT;
    const real = !!snd.ctx && typeof snd.musicTime === 'function';
    if (seek !== undefined) {
      const b = Math.max(0, +seek || 0);
      if (real) snd.playMusic(song, { beat: b });
      else this.musicFrame = this.frame - b * 60 / bpm * FPS;
    }
    const secs = real ? snd.musicTime() : (this.frame - this.musicFrame) / FPS;
    if (secs === null) return null;                                // the song ended, or was never heard
    const beat = secs * bpm / 60;
    if (!real && song.loop === false && beat >= len) { this.musicNow = -1; return null; }
    const r = Math.floor(Math.max(0, beat) * ROWS_PER_BEAT);
    const pos = Math.floor(r / PATTERN_ROWS) % song.order.length;
    return { song: i, pos, pattern: song.order[pos] ?? 0, row: r % PATTERN_ROWS, beat, secs, bpm, len };
  }

  _fail(e) {
    this.stop();
    const { message, file, line, hint } = this._describe(e);
    this.onError({ message, file, line, hint });
    this._drawError(message, file, line, hint);
  }

  // An error as { message, file, line, hint }. `sourceOf(name)` gives a file's text, for the hint.
  _describe(e, sourceOf = (name) => this.project?.source(name) ?? this.cart?.files?.find((f) => f.name === name)?.code) {
    const message = `${e?.name || 'Error'}: ${e?.message ?? e}`;
    const { file, line } = errorPlace(e);
    // a plain-English explanation, e.g. "Did you mean player?"
    const hint = explainError(message, sourceOf(file || 'main.js') || '', Object.keys(this._apiNames || {}));
    return { message, file, line, hint };
  }

  _drawError(message, file, line, hint) {
    const g = this.gfx;
    if (!g.ram) return;
    g.reset();
    g.sceneFade = 0;
    // the game's own colours can't be trusted any more: borrow the first few slots
    g.ram.colors[0] = rgb15(5, 4, 7); g.ram.colors[1] = rgb15(25, 10, 7); g.ram.colors[2] = rgb15(31, 30, 27); g.ram.colors[3] = rgb15(29, 23, 9);
    g.cls(0);
    g.rectfill(0, 0, SCREEN_W, 14, 1);
    g.print('The game stopped', 6, 3, 2, { font: 'big' });
    const where = file ? `${file}${line ? `, line ${line}` : ''}` : '';
    let y = 20;
    if (where) { g.print(where, 6, y, 3, { font: 'big' }); y += 12; }
    for (const l of g.wrap(message, SCREEN_W - 12, { font: 'big' }).split('\n').slice(0, 5)) { g.print(l, 6, y, 2, { font: 'big' }); y += 10; }
    y += 4;
    if (hint) for (const l of g.wrap(hint, SCREEN_W - 12, { font: 'big' }).split('\n')) { if (y > SCREEN_H - 12) break; g.print(l, 6, y, 3, { font: 'big' }); y += 10; }
    g.present();
  }

  // Everything a game's code can call. This is the console's whole "API".
  _api() {
    const g = this.gfx, snd = this.sound, inp = this.input;
    const api = {};
    for (const f of GFX_FUNCS) api[f] = g[f].bind(g);
    for (const f of JUICE_FUNCS) api[f] = this.juice[f].bind(this.juice);
    const byName = (list, n, what) => {
      if (typeof n !== 'string') return n | 0;
      const i = list.findIndex((x) => x && x.name === n);
      if (i < 0) throw new Error(`${what}: nothing is named ${JSON.stringify(n)}. Names in this project: ${list.map((x) => x?.name).filter(Boolean).join(', ') || '(none yet)'}`);
      return i;
    };
    const findAnim = (name, fn) => {
      const a = this.animByName.get(name);
      if (!a) throw new Error(`${fn}: there is no animation named ${JSON.stringify(name)}. This project has: ${[...this.animByName.keys()].join(', ') || '(none yet)'}`);
      return a;
    };
    const animFrame = (a, start, speed) => {
      const i = Math.floor(Math.max(0, this.frame - start) / Math.max(1, speed ?? a.speed));
      return a.loop === false ? Math.min(a.frames.length - 1, i) : i % a.frames.length;
    };
    Object.assign(api, {
      scene: (obj, how) => (this._loading && this.running && obj !== undefined ? obj : this._scene(obj, how)),   // (not while a live edit loads)

      // ---- animations made in the ART tab ----
      // aspr("hero walk", x, y, { flipX }) draws the right frame for this moment
      aspr: (name, x, y, opts) => {
        const a = findAnim(name, 'aspr'), o = opts || {};
        const i = o.frame !== undefined ? ((o.frame | 0) % a.frames.length + a.frames.length) % a.frames.length : animFrame(a, o.start || 0, o.speed);
        g.spr(a.frames[i], x, y, { w: a.w, h: a.h, ...o });
      },
      // anim([1, 2, 3, 2], 8) or anim("hero walk"): which tile to show right now
      anim: (frames, speed, start = 0) => {
        if (typeof frames === 'string') { const a = findAnim(frames, 'anim'); return a.frames[animFrame(a, start, speed)]; }
        if (!Array.isArray(frames) || !frames.length) throw new Error('anim: give it a list of tile numbers, like anim([1, 2, 3, 2]), or the name of an animation');
        return frames[Math.floor(Math.max(0, this.frame - start) / Math.max(1, speed ?? 8)) % frames.length];
      },
      // has a play-once animation that began on frame `start` reached its end?
      animdone: (name, start = 0) => {
        const a = findAnim(name, 'animdone');
        return this.frame - start >= a.frames.length * a.speed;
      },

      // ---- sound ----
      sound: (ch, note, secs, vol, opts) => snd.sound?.(ch, note, secs, vol, opts && typeof opts.inst === 'string' ? { ...opts, inst: byName(this.ram.instruments, opts.inst, 'sound') } : opts),
      play: (ch, notes, opts) => snd.play?.(ch, notes, opts && typeof opts.inst === 'string' ? { ...opts, inst: byName(this.ram.instruments, opts.inst, 'play') } : opts),
      quiet: (ch) => snd.quiet?.(ch),
      // music(n) or music("town") plays a song from the MUSIC tab; music() stops it
      music: (n = -1) => {
        if (this._loading && this.running) return;                 // a live edit is loading: the music plays on
        if (n === null || n === -1) { this.musicNow = -1; return snd.stopMusic?.(); }
        const i = byName(this.ram.songs, n, 'music');
        if (!this.ram.songs[i]) throw new Error(`music(${n}): songs are numbered 0 to ${this.ram.songs.length - 1}`);
        if (this.musicNow === i && (snd.musicPlaying || (!snd.ctx && this._musicpos()))) return;   // already playing: don't restart it
        this.musicNow = i;
        this.musicFrame = this.frame;     // for musicpos() where there is no sound hardware
        snd.playMusic?.(this.ram.songs[i]);
      },
      // musicpos() says where the song is, by the audio clock; musicpos(beat) jumps the song to a beat
      musicpos: (beat) => (this._loading && this.running && beat !== undefined ? null : this._musicpos(beat)),
      musicvol: (v = 1) => { snd.musicVolume = Math.min(1, Math.max(0, +v || 0)); },
      // sfx(n) or sfx("coin") plays a sound effect from the SFX tab
      sfx: (n, ch) => {
        const i = byName(this.ram.sfx, n, 'sfx');
        const fx = this.ram.sfx[i];
        if (!fx) throw new Error(`sfx(${n}): sound effects are numbered 0 to ${this.ram.sfx.length - 1}`);
        snd.playSfx?.(fx, ch);
      },

      // ---- save data ----
      save: (key, value) => {
        const k = `rna.save.${this.ram.name}`;
        const all = JSON.parse(storage.get(k) || '{}');
        if (value === null || value === undefined) delete all[key];
        else all[key] = value;
        storage.set(k, JSON.stringify(all));
      },
      load: (key, fallback = null) => {
        const all = JSON.parse(storage.get(`rna.save.${this.ram.name}`) || '{}');
        return key in all ? all[key] : fallback;
      },

      // ---- debugging ----
      watch: (name, value) => { this.watches.set(String(name), value); },
      hitbox: (x, y, w, h, c = 4) => {
        if (this.showHitboxes) this.hitboxes.push({ x: Math.floor(x - g.camX), y: Math.floor(y - g.camY), w, h, c });
      },
      log: (...args) => this.onLog(args.map((a) => (typeof a === 'object' ? safeJson(a) : String(a))).join(' ')),

      // ---- input ----
      btn: (b, player) => inp.btn(b, player),
      btnp: (b, player) => inp.btnp(b, player),
      btnr: (b, player) => inp.btnr(b, player),
      gamepad: () => inp.device === 'pad',

      // ---- mouse (a finger on a touch screen counts as the left button) ----
      // where the pointer is, in screen pixels: { x, y, inside }
      mouse: () => ({ ...inp.mouse }),
      // the same place in the game world, under the camera as it is set right now
      mouseworld: () => ({ x: inp.mouse.x + g.camX, y: inp.mouse.y + g.camY, inside: inp.mouse.inside }),
      mbtn: (n) => inp.mbtn(n),
      mbtnp: (n) => inp.mbtnp(n),
      mbtnr: (n) => inp.mbtnr(n),
      mwheel: () => inp.wheel,
      // cursor(tile, opts) draws a tile as the pointer; cursor(false) only hides the arrow; cursor() brings it back
      cursor: (tile, opts) => {
        if (tile === undefined || tile === null || tile === true) { this.cursorSpr = null; inp.setCursorHidden(false); return; }
        if (tile !== false && !(Number.isInteger(tile) && tile >= 0)) {
          throw new Error(`cursor: give it a tile number to use as the pointer, false to hide the arrow, or nothing to get the arrow back (you gave ${JSON.stringify(tile)})`);
        }
        if (opts !== undefined && (opts === null || typeof opts !== 'object')) throw new Error('cursor: the 2nd thing is an object of extras, like cursor(40, { hotX: 4, hotY: 4 })');
        const { hotX = 0, hotY = 0, ...rest } = opts || {};
        this.cursorSpr = tile === false ? null : { tile, hotX, hotY, opts: rest };
        inp.setCursorHidden(true);
      },

      ...collisionApi(g),
      // say("Hi!") opens a text box; talking() is true while one is showing
      say: (text, opts) => (this._loading && this.running ? undefined : this.dialog.say(text, opts)),
      talking: () => this.dialog.open,

      // ---- colour, time, maths ----
      rgb: (r, gr, b) => rgb15(r, gr, b),
      t: () => this.frame / FPS,
      frame: () => this.frame,
      rnd: (n = 1) => Math.random() * n,
      rndi: (n) => Math.floor(Math.random() * n),
      pick: (list) => list[Math.floor(Math.random() * list.length)],
      flr: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs,
      min: Math.min, max: Math.max, sqrt: Math.sqrt,
      sin: Math.sin, cos: Math.cos, atan2: Math.atan2, PI: Math.PI,
      sgn: (v) => (v < 0 ? -1 : 1),
      clamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
      lerp: (a, b, k) => a + (b - a) * k,
      dist: (x0, y0, x1, y1) => Math.hypot(x1 - x0, y1 - y0),
      W: SCREEN_W,
      H: SCREEN_H,
    });
    this._apiNames = api;
    return api;
  }
}

/** The names of everything in the API (for the editor's hints and the tests). */
export function apiNames() {
  const stub = new Proxy({}, { get: () => () => {} });
  const g = new Proxy({}, { get: (_t, k) => (k === 'queue' ? [] : () => {}) });
  const rt = new Runtime({ gfx: g, input: stub, sound: stub });
  return Object.keys(rt._api());
}

function safeJson(v) {
  try { return JSON.stringify(v); } catch { return String(v); }
}
