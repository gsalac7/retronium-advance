// =====================================================================
//  util.js: helpers for building the example projects in code
// ---------------------------------------------------------------------
//  The example games are made the same way you would make one in the
//  editors, but written down as text so they can live in the source
//  tree: pixel art as rows of characters, maps as "ASCII art", tunes as
//  note names. Each helper fills in part of a project (see cart.js).
// =====================================================================

import { emptyCart, freeMapName, addMap as addCartMap } from '../cart.js';
import {
  SHEET_COLS, TILE_COUNT, hexTo15, cellOf, cellIndex, newMap, newInstrument, newSfx, PATTERN_ROWS, NOTE_OFF, SFX_STEPS,
  SFX_BASE_NOTE, SAMPLE_RATE, SAMPLE_MAX, LAYER_COUNT, MAP_COUNT,
} from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

/** A new project with these code files: { 'main.js': '...', 'player.js': '...' }. */
export function makeCart(name, files) {
  const cart = emptyCart(name);
  cart.files = Object.entries(files).map(([n, code]) => ({ name: n, code: code.replace(/^\n/, '') }));
  cart.files.sort((a, b) => (a.name === 'main.js' ? -1 : b.name === 'main.js' ? 1 : a.name.localeCompare(b.name)));
  return cart;
}

/** Set a palette from up to 16 "#rrggbb" colours. Slot 0 is the see-through one. */
export function palette(cart, p, hexes) {
  hexes.forEach((hex, i) => { if (hex) cart.colors[p * 16 + i] = hexTo15(hex); });
}

// one art character -> a slot number: . or space = 0, then 1-9, a-f
const slot = (ch) => (ch === '.' || ch === ' ' ? 0 : parseInt(ch, 16) || 0);

/**
 * Draw pixel art onto the tile sheet, starting at tile n. `rows` is a list of strings,
 * one character per pixel (. = see-through, 1-9 and a-f = palette slots 1-15).
 * Any size works: 16 characters wide covers 2 tiles, and so on. Every tile it touches
 * is set to use palette `pal`.
 */
export function art(cart, n, pal, rows) {
  const ox = (n % SHEET_COLS) * 8, oy = Math.floor(n / SHEET_COLS) * 8;
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const px = ox + x, py = oy + y;
      const t = (py >> 3) * SHEET_COLS + (px >> 3);
      if (px >= SHEET_COLS * 8 || t >= TILE_COUNT) return;
      cart.tiles[t * 64 + (py & 7) * 8 + (px & 7)] = slot(ch);
      cart.tilePal[t] = pal;
    });
  });
}

/** Fill one whole tile with a single slot (handy for sky and floor colours). */
export function fillTile(cart, n, pal, value) {
  cart.tiles.fill(value, n * 64, n * 64 + 64);
  cart.tilePal[n] = pal;
}

/** Set tile flags: flags(cart, { 5: [0], 9: [0, 2] }) switches on flag 0 of tile 5, flags 0 and 2 of tile 9. */
export function flags(cart, table) {
  for (const [n, bits] of Object.entries(table)) cart.flags[n] = [].concat(bits).reduce((f, b) => f | (1 << b), 0);
}

/** Flag a w x h block of tiles starting at n (for 16x16 "big tiles"). */
export function flagBlock(cart, n, w, h, bits) {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) flags(cart, { [n + x + y * SHEET_COLS]: bits });
}

/**
 * Add a map and return its number. An example's code finds its maps by name, so where the
 * Maps tab would quietly pick another name ("cave 2") or refuse, this stops the build instead.
 */
export function addMap(cart, name, w, h) {
  if (freeMapName(cart.maps, name) !== name) throw new Error(`addMap("${name}"): another map already has that name (or it is longer than 24 letters), and usemap() would never find this one`);
  const m = addCartMap(cart, newMap(name, w, h));
  if (m < 0) throw new Error(`addMap("${name}"): a project can hold ${MAP_COUNT} maps. Keep rooms as data and stamp them into one map with mset() instead.`);
  return m;
}

/** Replace map 0 (every project starts with one) with a map of this name and size. */
export function firstMap(cart, name, w, h) {
  cart.maps[0] = newMap(name, w, h);
  return 0;
}

/**
 * Fill part of a map layer from text. Each character is looked up in `legend`:
 *   a number          that tile (using the tile's own palette)
 *   { tile, pal, flipX, flipY }
 *   missing / '.'     left alone
 * opts.cell = 2 makes every character a 2x2 block of tiles (a 16x16 "big tile"):
 * the legend then gives the block's top-left tile on the sheet.
 * opts.x / opts.y place the text's top-left corner (in characters).
 */
export function asciiMap(cart, mapIndex, layer, rows, legend, opts = {}) {
  const map = cart.maps[mapIndex], cell = opts.cell || 1;
  if (!map || layer < 0 || layer >= LAYER_COUNT) throw new Error('asciiMap: no such map or layer');
  rows.forEach((row, ry) => {
    [...row].forEach((ch, rx) => {
      const e = legend[ch];
      if (e === undefined || e === null) return;
      const o = typeof e === 'number' ? { tile: e } : e;
      for (let dy = 0; dy < cell; dy++) for (let dx = 0; dx < cell; dx++) {
        const x = ((opts.x || 0) + rx) * cell + dx, y = ((opts.y || 0) + ry) * cell + dy;
        if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
        // a flipped block swaps which sheet tile lands where
        const sx = o.flipX ? cell - 1 - dx : dx, sy = o.flipY ? cell - 1 - dy : dy;
        const t = o.tile === 0 ? 0 : o.tile + sx + sy * SHEET_COLS;
        map.layers[layer][y * map.w + x] = cellOf(t, o.pal ?? cart.tilePal[t], o.flipX, o.flipY);
      }
    });
  });
}

/** Put one tile on a map cell. */
export function setCell(cart, mapIndex, layer, x, y, tile, opts = {}) {
  const map = cart.maps[mapIndex];
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return;
  map.layers[layer][y * map.w + x] = cellOf(tile, opts.pal ?? cart.tilePal[tile], opts.flipX, opts.flipY);
}

/** Add an animation: frames is a list of tile numbers (each the top-left tile of a w x h block). */
export function anim(cart, name, w, h, frames, speed = 8, loop = true) {
  cart.anims.push({ name, w, h, frames, speed, loop });
}

/** Define instrument slot i. over: { type, duty, wave, a, d, s, r, vol, vib, sample, sampleLoop, sampleNote }. */
export function instrument(cart, i, name, over = {}) {
  cart.instruments[i] = newInstrument(name, over);
  return i;
}

/**
 * Make a sample from a formula. fn(t, i) gets the time in seconds and returns -1 to 1.
 * e.g. pcm(0.2, (t) => Math.sin(t * 2 * Math.PI * 80 * (1 - t * 3)) * (1 - t / 0.2))  // a kick drum
 */
export function pcm(seconds, fn) {
  const n = Math.min(SAMPLE_MAX, Math.floor(seconds * SAMPLE_RATE));
  const out = new Int8Array(n);
  for (let i = 0; i < n; i++) out[i] = Math.max(-127, Math.min(127, Math.round(fn(i / SAMPLE_RATE, i) * 127)));
  return out;
}

/**
 * Write one channel of one pattern from text: 32 steps (16th notes) separated by spaces.
 *   C4 F#3 Bb5   a note      .   nothing (the last note keeps ringing)      =   note off
 * Shorter text is repeated to fill the pattern. opts: { inst, vol (1-15), fx (0-5) }.
 */
export function pattern(cart, p, ch, text, opts = {}) {
  const steps = String(text).trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const s = steps[row % steps.length], i = cellIndex(p, ch, row);
    if (s === '.' || s === '-') { cart.patterns.fill(0, i, i + 4); continue; }
    cart.patterns[i] = s === '=' ? NOTE_OFF : noteToMidi(s);
    cart.patterns[i + 1] = opts.inst ?? 0;
    cart.patterns[i + 2] = opts.vol ?? 12;
    cart.patterns[i + 3] = opts.fx ?? 0;
  }
}

/** Define song n: song(cart, 0, 'theme', { bpm: 120, order: [0, 0, 1, 2] }). */
export function song(cart, n, name, { bpm = 120, loop = true, order = [0] } = {}) {
  cart.songs[n] = { name, bpm, loop, order };
}

/**
 * Define sound effect n. steps is a list of [note, volume] pairs (note as "C5" or a
 * number of semitones above C2; volume 0-15), up to 32. speed = game frames per step.
 */
export function sfx(cart, n, name, { inst = 0, speed = 3, steps = [] } = {}) {
  const f = newSfx(name);
  f.inst = inst; f.speed = speed; f.len = Math.max(1, Math.min(SFX_STEPS, steps.length));
  steps.slice(0, SFX_STEPS).forEach(([note, vol], i) => {
    f.pitch[i] = Math.max(0, Math.min(63, typeof note === 'string' ? noteToMidi(note) - SFX_BASE_NOTE : note));
    f.vol[i] = vol;
  });
  cart.sfx[n] = f;
}
