// =====================================================================
//  shared.js: small helpers every editor uses
// ---------------------------------------------------------------------
//  THE EDITOR CONTRACT. Each editor file exports one function:
//
//    export function createXxxEditor(app) -> {
//      el,            the editor's root element (the app puts it on the page)
//      show(ref),     its tab was opened. ref (optional) says what to focus:
//                     { tile: 64 } { anim: 'hero walk' } { map: 1 }
//                     { song: 0 } { instrument: 2 } { sfx: 5 } { file: 'main.js', line: 12 }
//      hide(),        its tab was closed: stop any previews or playback
//      load(),        a different project was opened: forget undo history,
//                     reset selections, read everything again from app.cart
//      undo(), redo() Ctrl+Z / Ctrl+Shift+Z while the tab is open
//    }
//
//  and gets this `app` object:
//
//    app.cart                the open project (see emptyCart() in src/cart.js).
//                            Edit it in place, then call app.changed().
//    app.changed(what)       'code' | 'art' | 'maps' | 'music' | 'sfx'. Marks the
//                            project unsaved, autosaves, refreshes the project list.
//    app.sound               the console's Sound chip (src/console/sound.js)
//    app.toast(text, kind)   a small message; kind 'info' | 'good' | 'bad'
//    app.confirm({ title, body, confirm, cancel })  -> Promise<boolean>
//    app.prompt({ title, label, value })            -> Promise<string | null>
//    app.open(tab, ref)      jump to another editor: 'code' 'art' 'maps' 'music' 'sfx'
// =====================================================================

import { TILE_COUNT, SHEET_COLS, rgb15to24, CELL_TILE, CELL_FLIPX, CELL_FLIPY } from '../console/specs.js';

/**
 * A tiny DOM builder: h('button.btn.primary', { title: 'Run', onclick: fn }, 'Run').
 * Children can be strings, elements, or lists of them; null/false are skipped.
 */
export function h(spec, attrs = {}, ...kids) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) c.forEach(add); else el.append(c.nodeType ? c : String(c));
  };
  kids.forEach(add);
  return el;
}

/**
 * Undo/redo by snapshots. Give it two functions:
 *   snapshot()      -> a copy of whatever this editor edits
 *   restore(state)  -> put that copy back
 * Call undo.mark() BEFORE each change (once per brush stroke, not per pixel).
 */
export class UndoStack {
  constructor(snapshot, restore, limit = 60) {
    Object.assign(this, { snapshot, restore, limit });
    this.past = [];
    this.future = [];
  }

  clear() { this.past = []; this.future = []; }

  mark() {
    this.past.push(this.snapshot());
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  /** Throw away the last mark() (the stroke changed nothing). */
  unmark() { this.past.pop(); }

  undo() {
    if (!this.past.length) return false;
    this.future.push(this.snapshot());
    this.restore(this.past.pop());
    return true;
  }

  redo() {
    if (!this.future.length) return false;
    this.past.push(this.snapshot());
    this.restore(this.future.pop());
    return true;
  }
}

/** The 256 project colours as "rgb(r,g,b)" strings, for canvases and swatches. */
export function cssColors(cart) {
  return Array.from(cart.colors, (c) => { const [r, g, b] = rgb15to24(c); return `rgb(${r},${g},${b})`; });
}

/** The 256 project colours as 32-bit pixels (ABGR), for ImageData. Slot 0s are see-through. */
export function pixelColors(cart) {
  const out = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const [r, g, b] = rgb15to24(cart.colors[i]);
    out[i] = (i & 15) === 0 ? 0 : ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return out;
}

/**
 * Paint tile n into a 32-bit pixel buffer (`out`, `stride` pixels wide) at (ox, oy).
 * lut comes from pixelColors(). Transparent pixels are left alone.
 */
export function blitTile(out, stride, cart, lut, n, ox, oy, pal = cart.tilePal[n], flipX = false, flipY = false) {
  if (n < 0 || n >= TILE_COUNT) return;
  const base = n * 64, pb = (pal & 15) << 4, rows = out.length / stride;
  for (let y = 0; y < 8; y++) {
    const py = oy + y;
    if (py < 0 || py >= rows) continue;
    for (let x = 0; x < 8; x++) {
      const px = ox + x;
      if (px < 0 || px >= stride) continue;
      const v = cart.tiles[base + (flipY ? 7 - y : y) * 8 + (flipX ? 7 - x : x)];
      if (v) out[py * stride + px] = lut[pb | v];
    }
  }
}

/** Paint one map cell (the 16-bit value from a layer) into a pixel buffer. */
export function blitCell(out, stride, cart, lut, cell, ox, oy) {
  const t = cell & CELL_TILE;
  if (t) blitTile(out, stride, cart, lut, t, ox, oy, cell >> 12, !!(cell & CELL_FLIPX), !!(cell & CELL_FLIPY));
}

/**
 * A canvas holding a block of tiles (w x h tiles starting at tile n), at 1 pixel per pixel.
 * Handy for thumbnails: scale it up with CSS (image-rendering: pixelated).
 */
export function tilesCanvas(cart, n, w = 1, h = 1, pal) {
  const cv = document.createElement('canvas');
  cv.width = w * 8; cv.height = h * 8;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(cv.width, cv.height);
  const out = new Uint32Array(img.data.buffer), lut = pixelColors(cart);
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const t = n + tx + ty * SHEET_COLS;
    blitTile(out, cv.width, cart, lut, t, tx * 8, ty * 8, pal ?? cart.tilePal[t]);
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** Download text or bytes as a file. */
export function download(name, data, type = 'application/json') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Ask the person to pick a file. Resolves with the File, or null if they cancel. */
export function pickFile(accept) {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files[0] || null);
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
