// =====================================================================
//  gfx.js: the graphics chip
// ---------------------------------------------------------------------
//  The screen is an array of numbers: one byte per pixel, each a colour
//  NUMBER (0-255) that points into colour memory, where the 256 real
//  15-bit colours live. This is called an "indexed framebuffer".
//
//  All drawing functions write colour numbers. Once per frame, present()
//  looks every number up in colour memory and pushes real colours to the
//  <canvas>. Because the lookup happens last, changing a colour with
//  setpal() changes everything already drawn with it: that is how 16-bit
//  games did fades, flashes, day/night and shimmering water for free.
//
//  Drawing is "immediate": things appear in the order you call them, so
//  later calls cover earlier ones. Background layers, sprites, shapes and
//  text can be mixed in any order. Sprites given a depth (z) are the one
//  exception: they wait in a list and are drawn sorted (see spr()).
// =====================================================================

import {
  SCREEN_W as W, SCREEN_H as H, TILE_COUNT, SHEET_COLS, SHEET_PX, LAYER_COUNT, SORTED_SPRITES,
  CELL_TILE, CELL_FLIPX, CELL_FLIPY, cellOf, rgb15, COLOR_COUNT,
} from './specs.js';
import { glyph, buttonWords, FONTS } from './font.js';

const mod = (a, n) => ((a % n) + n) % n;

export class Gfx {
  constructor(canvas = null) {
    this.fb = new Uint8Array(W * H);          // the framebuffer: colour numbers
    this.lut = new Uint32Array(COLOR_COUNT);  // colour number -> real screen pixel, rebuilt each frame
    this.ram = null;                          // project memory (tiles, colours, maps), set by the runtime
    this.pad = false;                         // true: print("{A}") names the gamepad button, not the key
    this.wasd = false;                        // true: the keys are the mouse layout, so "{L}" is Q and "{DPAD}" is WASD
    this.filter = '';                         // screen filter: '' (none), 'lcd' or 'dmg' (see setFilter)
    this.reset();
    if (canvas) {
      canvas.width = W;
      canvas.height = H;
      this.ctx = canvas.getContext('2d');
      this.image = this.ctx.createImageData(W, H);
      this.out = new Uint32Array(this.image.data.buffer);
    }
  }

  /** Back to power-on state (camera, clip, fade, font, waiting sprites). */
  reset() {
    this.camX = 0; this.camY = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.cx0 = 0; this.cy0 = 0; this.cx1 = W; this.cy1 = H;   // clip rectangle
    this.fadeAmount = 0; this.fadeTo = 0;                      // 0 = no fade; fadeTo is a 15-bit colour
    this.fontName = 'small';
    this.mapIndex = 0;
    this.queue = [];                                           // sprites waiting to be sorted by z
    this.collideLayers = [0, 1, 2, 3];
  }

  /** Copy the framebuffer to the canvas ("vblank"), looking up every colour number. */
  present() {
    if (!this.ctx || !this.ram) return;
    const { fb, out, lut } = this;
    const colors = this.ram.colors;
    const k = this.fadeAmount, fr = this.fadeTo & 31, fg = (this.fadeTo >> 5) & 31, fbl = (this.fadeTo >> 10) & 31;
    const dark = 1 - (this.sceneFade || 0);
    for (let i = 0; i < COLOR_COUNT; i++) {
      const c = colors[i];
      let r = c & 31, g = (c >> 5) & 31, b = (c >> 10) & 31;
      if (k > 0) { r += (fr - r) * k; g += (fg - g) * k; b += (fbl - b) * k; }
      if (dark < 1) { r *= dark; g *= dark; b *= dark; }      // a scene(..., "fade") in progress
      // 5 bits -> 8 bits per part; pixels are stored as ABGR on little-endian machines
      lut[i] = ((255 << 24) | ((b * 255 / 31) << 16) | ((g * 255 / 31) << 8) | (r * 255 / 31)) >>> 0;
    }
    if (!this.filter) {
      for (let i = 0; i < fb.length; i++) out[i] = lut[fb[i]];
    } else {
      this._presentFiltered();
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  /**
   * Screen filters, applied when the frame is shown (the game never knows):
   *   "none"  the plain picture.
   *   "crt"   scanlines. Those are drawn by CSS over the canvas, nothing changes here.
   *   "lcd"   ghosting: each pixel moves only part of the way to its new colour
   *           every frame, like the slow screens of old handhelds.
   *   "dmg"   four pea greens, picked by how bright each colour is.
   */
  setFilter(name = 'none') {
    this.filter = name === 'lcd' || name === 'dmg' ? name : '';   // '' = nothing to do in present()
    this.ghost = null;
  }

  _presentFiltered() {
    const { fb, out, lut } = this;
    if (this.filter === 'dmg') {
      // Games change colour memory while they run (setpal, fades), so the greens are
      // chosen from the colours as they are THIS frame: 256 small sums, then the
      // usual lookup for every pixel.
      for (let i = 0; i < COLOR_COUNT; i++) {
        const c = lut[i];
        const lum = (c & 255) * 77 + ((c >> 8) & 255) * 150 + ((c >> 16) & 255) * 29;   // brightness, 0-65280
        lut[i] = DMG_GREENS[lum >> 14];
      }
      for (let i = 0; i < fb.length; i++) out[i] = lut[fb[i]];
      return;
    }
    // lcd: keep what the screen showed last frame and move 55% of the way to the new picture
    const n = fb.length;
    let gh = this.ghost;
    if (!gh) {
      gh = this.ghost = new Float32Array(n * 3);
      for (let i = 0, j = 0; i < n; i++, j += 3) { const c = lut[fb[i]]; gh[j] = c & 255; gh[j + 1] = (c >> 8) & 255; gh[j + 2] = (c >> 16) & 255; }
    }
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const c = lut[fb[i]];
      const r = gh[j] += ((c & 255) - gh[j]) * 0.55;
      const g = gh[j + 1] += (((c >> 8) & 255) - gh[j + 1]) * 0.55;
      const b = gh[j + 2] += (((c >> 16) & 255) - gh[j + 2]) * 0.55;
      out[i] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }
  }

  // ---------- internal helpers (screen space) ----------

  _sx(x) { return Math.floor(x - this.camX + this.shakeX); }
  _sy(y) { return Math.floor(y - this.camY + this.shakeY); }

  _plot(x, y, c) {
    if (x >= this.cx0 && y >= this.cy0 && x < this.cx1 && y < this.cy1) this.fb[y * W + x] = c;
  }

  // A horizontal run of pixels, clipped.
  _span(y, x0, x1, c) {
    if (y < this.cy0 || y >= this.cy1) return;
    if (x0 > x1) [x0, x1] = [x1, x0];
    x0 = Math.max(this.cx0, x0);
    x1 = Math.min(this.cx1 - 1, x1);
    if (x0 <= x1) this.fb.fill(c, y * W + x0, y * W + x1 + 1);
  }

  get map_() { return this.ram?.maps[this.mapIndex] || null; }

  // ---------- screen, camera, colour ----------

  cls(c = 0) { this.fb.fill(c & 255); }

  camera(x = 0, y = 0) {
    this.camX = Math.floor(x);
    this.camY = Math.floor(y);
  }

  /** Only draw inside this box (screen pixels). clip() with nothing removes it. */
  clip(x, y, w, h) {
    if (x === undefined) { this.cx0 = 0; this.cy0 = 0; this.cx1 = W; this.cy1 = H; return; }
    this.cx0 = Math.max(0, Math.floor(x)); this.cy0 = Math.max(0, Math.floor(y));
    this.cx1 = Math.min(W, Math.floor(x + w)); this.cy1 = Math.min(H, Math.floor(y + h));
  }

  /** Change one colour in colour memory. setpal(p, slot, r, g, b), each part 0-31. */
  setpal(p, slot, r, g, b) {
    if (g === undefined) this.ram.colors[((p & 15) << 4) | (slot & 15)] = r & 0x7fff; // a packed 15-bit colour
    else this.ram.colors[((p & 15) << 4) | (slot & 15)] = rgb15(clamp31(r), clamp31(g), clamp31(b));
  }

  /** The colour in a palette slot, as [r, g, b] with each part 0-31. */
  getpal(p, slot) {
    const c = this.ram.colors[((p & 15) << 4) | (slot & 15)];
    return [c & 31, (c >> 5) & 31, (c >> 10) & 31];
  }

  /** Copy a whole palette of 16 colours onto another. */
  copypal(from, to) {
    const c = this.ram.colors;
    for (let i = 0; i < 16; i++) c[((to & 15) << 4) | i] = c[((from & 15) << 4) | i];
  }

  /** Put a palette (or all of them) back to how the project saved it. */
  resetpal(p) {
    const rom = this.ram.romColors;
    if (p === undefined) this.ram.colors.set(rom);
    else for (let i = 0; i < 16; i++) this.ram.colors[((p & 15) << 4) | i] = rom[((p & 15) << 4) | i];
  }

  /** Blend the whole screen toward a colour: fade(0) is normal, fade(1) is fully that colour. */
  fade(amount = 0, r = 0, g = 0, b = 0) {
    this.fadeAmount = Math.min(1, Math.max(0, +amount || 0));
    this.fadeTo = rgb15(clamp31(r), clamp31(g), clamp31(b));
  }

  // ---------- shapes ----------

  pset(x, y, c = 2) { this._plot(this._sx(x), this._sy(y), c & 255); }

  pget(x, y) {
    const sx = this._sx(x), sy = this._sy(y);
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) return 0;
    return this.fb[sy * W + sx];
  }

  // Bresenham's line algorithm: step along the line using only whole numbers.
  line(x0, y0, x1, y1, c = 2) {
    x0 = this._sx(x0); y0 = this._sy(y0); x1 = this._sx(x1); y1 = this._sy(y1);
    c &= 255;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy, guard = 4096;
    while (guard-- > 0) {
      this._plot(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  rect(x, y, w, h, c = 2) {
    w = Math.floor(w); h = Math.floor(h);
    if (w <= 0 || h <= 0) return;
    const x0 = this._sx(x), y0 = this._sy(y), x1 = x0 + w - 1, y1 = y0 + h - 1;
    c &= 255;
    this._span(y0, x0, x1, c);
    this._span(y1, x0, x1, c);
    for (let yy = Math.max(y0 + 1, this.cy0); yy < Math.min(y1, this.cy1); yy++) { this._plot(x0, yy, c); this._plot(x1, yy, c); }
  }

  rectfill(x, y, w, h, c = 2) {
    w = Math.floor(w); h = Math.floor(h);
    if (w <= 0 || h <= 0) return;
    const x0 = this._sx(x), y0 = this._sy(y);
    c &= 255;
    for (let yy = Math.max(this.cy0, y0); yy <= Math.min(this.cy1 - 1, y0 + h - 1); yy++) this._span(yy, x0, x0 + w - 1, c);
  }

  // Midpoint circle algorithm: work out one eighth of the circle, mirror it 8 ways.
  circ(x, y, r, c = 2) {
    const cx = this._sx(x), cy = this._sy(y);
    r = Math.floor(r); c &= 255;
    let px = r, py = 0, err = 1 - r;
    while (px >= py) {
      this._plot(cx + px, cy + py, c); this._plot(cx - px, cy + py, c);
      this._plot(cx + px, cy - py, c); this._plot(cx - px, cy - py, c);
      this._plot(cx + py, cy + px, c); this._plot(cx - py, cy + px, c);
      this._plot(cx + py, cy - px, c); this._plot(cx - py, cy - px, c);
      py++;
      if (err < 0) err += 2 * py + 1;
      else { px--; err += 2 * (py - px) + 1; }
    }
  }

  circfill(x, y, r, c = 2) {
    const cx = this._sx(x), cy = this._sy(y);
    r = Math.floor(r); c &= 255;
    let px = r, py = 0, err = 1 - r;
    while (px >= py) {
      this._span(cy + py, cx - px, cx + px, c);
      this._span(cy - py, cx - px, cx + px, c);
      this._span(cy + px, cx - py, cx + py, c);
      this._span(cy - px, cx - py, cx + py, c);
      py++;
      if (err < 0) err += 2 * py + 1;
      else { px--; err += 2 * (py - px) + 1; }
    }
  }

  /**
   * A window frame: a filled box with a two-line border. Handy for menus.
   * panel(x, y, w, h, fill, border). It ignores the camera, like a HUD.
   */
  panel(x, y, w, h, fill = 1, border = 2) {
    const cx = this.camX, cy = this.camY, sx = this.shakeX, sy = this.shakeY;
    this.camX = this.camY = this.shakeX = this.shakeY = 0;
    this.rectfill(x + 1, y + 1, w - 2, h - 2, fill);
    this.rect(x + 1, y, w - 2, h, border);
    this.rect(x, y + 1, w, h - 2, border);
    this.rect(x + 2, y + 2, w - 4, h - 4, fill);
    this.camX = cx; this.camY = cy; this.shakeX = sx; this.shakeY = sy;
  }

  // ---------- text ----------

  /** Choose the font for print(): "small" (3x5 capitals) or "big" (5x7 with lowercase). */
  font(name) {
    if (name === undefined) return this.fontName;
    if (!FONTS[name]) throw new Error(`font: there are two fonts, "small" and "big" (you gave ${JSON.stringify(name)})`);
    this.fontName = name;
    return name;
  }

  /**
   * Draw text. Returns the x position after the text.
   * opts is a scale number, or { scale, font, shadow } where shadow is a colour drawn 1 pixel down-right.
   */
  print(text, x = 0, y = 0, c = 2, opts) {
    const o = typeof opts === 'object' && opts ? opts : { scale: opts };
    const fontName = o.font && FONTS[o.font] ? o.font : this.fontName;
    const font = FONTS[fontName];
    const scale = Math.max(1, Math.floor(o.scale || 1));
    text = buttonWords(String(text), this.pad, this.wasd);
    if (o.shadow !== undefined && o.shadow !== null) this._text(text, this._sx(x) + scale, this._sy(y) + scale, o.shadow & 255, fontName, font, scale);
    return this._text(text, this._sx(x), this._sy(y), c & 255, fontName, font, scale) + this.camX - this.shakeX;
  }

  _text(text, startX, cy, c, fontName, font, scale) {
    let cx = startX;
    for (const ch of text) {
      if (ch === '\n') { cx = startX; cy += font.lineHeight * scale; continue; }
      const g = glyph(ch, fontName);
      for (let gy = 0; gy < g.h; gy++) {
        for (let gx = 0; gx < g.w; gx++) {
          if (!g.bits[gy * g.w + gx]) continue;
          if (scale === 1) this._plot(cx + gx, cy + gy, c);
          else for (let s = 0; s < scale; s++) this._span(cy + gy * scale + s, cx + gx * scale, cx + gx * scale + scale - 1, c);
        }
      }
      cx += (g.w + 1) * scale;   // the glyph, then 1 pixel of space
    }
    return cx;
  }

  /** Width in pixels of a piece of text (its longest line). opts as in print(). */
  textw(text, opts) {
    const o = typeof opts === 'object' && opts ? opts : { scale: opts };
    const fontName = o.font && FONTS[o.font] ? o.font : this.fontName;
    const lineW = (l) => [...l].reduce((w, ch) => w + glyph(ch, fontName).w + 1, 0);
    const longest = Math.max(...buttonWords(String(text), this.pad, this.wasd).split('\n').map(lineW));
    return longest ? (longest - 1) * Math.max(1, Math.floor(o.scale || 1)) : 0;
  }

  /** Break text into lines no wider than `width` pixels. Returns the text with line breaks added. */
  wrap(text, width, opts) {
    const out = [];
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const tryLine = line ? line + ' ' + word : word;
        if (line && this.textw(tryLine, opts) > width) { out.push(line); line = word; } else line = tryLine;
      }
      out.push(line);
    }
    return out.join('\n');
  }

  // ---------- sprites ----------

  /**
   * Draw a sprite: tile n from the sheet, with its top-left corner at (x, y).
   * opts:
   *   w, h          size in tiles (1-8 each). 2 means 16 pixels.
   *   flipX, flipY  mirror it
   *   pal           use this palette (0-15) instead of the tiles' own
   *   scale         1 = normal, 2 = double... (or scaleX / scaleY separately)
   *   rot           turn it, in radians, around its middle (or around ox, oy)
   *   z             depth: the sprite waits and is drawn sorted, low z first
   */
  spr(n, x, y, opts) {
    if (!this.ram) return;
    const o = opts || NO_OPTS;
    if (o.z !== undefined && o.z !== null && !this._flushing) {
      if (this.queue.length >= SORTED_SPRITES) return;   // the hardware limit: extra sorted sprites vanish
      this.queue.push({ n, x, y, o: { ...o }, camX: this.camX, camY: this.camY, i: this.queue.length });
      return;
    }
    n = Math.floor(n);
    const tw = Math.min(8, Math.max(1, o.w | 0 || 1)), th = Math.min(8, Math.max(1, o.h | 0 || 1));
    const scX = o.scaleX ?? o.scale ?? 1, scY = o.scaleY ?? o.scale ?? 1;
    if (o.rot || scX !== 1 || scY !== 1) return this._sprAffine(n, x, y, tw, th, o, scX, scY);

    const { tiles, tilePal } = this.ram;
    const sx = this._sx(x), sy = this._sy(y);
    const pw = tw * 8, ph = th * 8;
    if (sx >= this.cx1 || sy >= this.cy1 || sx + pw <= this.cx0 || sy + ph <= this.cy0) return;
    const fb = this.fb, fx = !!o.flipX, fy = !!o.flipY, hasPal = o.pal !== undefined && o.pal !== null;
    const y0 = Math.max(this.cy0, sy), y1 = Math.min(this.cy1, sy + ph);
    const x0 = Math.max(this.cx0, sx), x1 = Math.min(this.cx1, sx + pw);
    for (let py = y0; py < y1; py++) {
      const v = fy ? ph - 1 - (py - sy) : py - sy;
      const rowTile = n + (v >> 3) * SHEET_COLS, rowIn = (v & 7) * 8;
      for (let px = x0; px < x1; px++) {
        const u = fx ? pw - 1 - (px - sx) : px - sx;
        const t = rowTile + (u >> 3);
        if (t < 0 || t >= TILE_COUNT) continue;
        const pix = tiles[t * 64 + rowIn + (u & 7)];
        if (pix) fb[py * W + px] = ((hasPal ? o.pal & 15 : tilePal[t]) << 4) | pix;
      }
    }
  }

  // Scaled and/or rotated sprite. For every screen pixel in the sprite's bounding
  // box we work BACKWARDS to "which sprite pixel lands here?" (an inverse transform),
  // the same trick the real hardware's affine sprites used.
  _sprAffine(n, x, y, tw, th, o, scX, scY) {
    if (!scX || !scY) return;
    const { tiles, tilePal } = this.ram;
    const pw = tw * 8, ph = th * 8;
    const ox = o.ox ?? pw / 2, oy = o.oy ?? ph / 2;            // the pivot, in sprite pixels
    const cx = x - this.camX + this.shakeX + ox, cy = y - this.camY + this.shakeY + oy;  // the pivot on screen
    const rot = o.rot || 0, cos = Math.cos(rot), sin = Math.sin(rot);
    // the furthest any corner can be from the pivot
    const rx = Math.max(ox, pw - ox) * Math.abs(scX), ry = Math.max(oy, ph - oy) * Math.abs(scY);
    const reach = Math.ceil(Math.sqrt(rx * rx + ry * ry)) + 1;
    const x0 = Math.max(this.cx0, Math.floor(cx - reach)), x1 = Math.min(this.cx1, Math.ceil(cx + reach));
    const y0 = Math.max(this.cy0, Math.floor(cy - reach)), y1 = Math.min(this.cy1, Math.ceil(cy + reach));
    const fb = this.fb, fx = !!o.flipX, fy = !!o.flipY, hasPal = o.pal !== undefined && o.pal !== null;
    for (let py = y0; py < y1; py++) {
      const dy = py + 0.5 - cy;
      for (let px = x0; px < x1; px++) {
        const dx = px + 0.5 - cx;
        // undo the rotation, then the scale
        let u = Math.floor((dx * cos + dy * sin) / scX + ox);
        let v = Math.floor((-dx * sin + dy * cos) / scY + oy);
        if (u < 0 || v < 0 || u >= pw || v >= ph) continue;
        if (fx) u = pw - 1 - u;
        if (fy) v = ph - 1 - v;
        const t = n + (u >> 3) + (v >> 3) * SHEET_COLS;
        if (t < 0 || t >= TILE_COUNT) continue;
        const pix = tiles[t * 64 + (v & 7) * 8 + (u & 7)];
        if (pix) fb[py * W + px] = ((hasPal ? o.pal & 15 : tilePal[t]) << 4) | pix;
      }
    }
  }

  /** Draw the sprites that were given a z, lowest z first. The runtime also does this after draw(). */
  sprites() {
    if (!this.queue.length) return;
    const q = this.queue;
    this.queue = [];
    q.sort((a, b) => (a.o.z - b.o.z) || (a.i - b.i));
    const cx = this.camX, cy = this.camY;
    this._flushing = true;
    for (const s of q) { this.camX = s.camX; this.camY = s.camY; this.spr(s.n, s.x, s.y, s.o); }
    this._flushing = false;
    this.camX = cx; this.camY = cy;
  }

  // ---------- tile maps ----------

  /** Choose which of the project's maps layer(), mget() and solid() use. A number or a name. */
  usemap(m) {
    if (m === undefined) return this.mapIndex;
    const maps = this.ram.maps;
    const i = typeof m === 'string' ? maps.findIndex((mp) => mp.name === m) : Math.floor(m);
    if (i < 0 || i >= maps.length) {
      throw new Error(`usemap: there is no map ${JSON.stringify(m)}. This project has: ${maps.map((mp, k) => `${k} "${mp.name}"`).join(', ') || 'no maps'}`);
    }
    this.mapIndex = i;
    return i;
  }

  mapw() { return this.map_?.w ?? 0; }
  maph() { return this.map_?.h ?? 0; }

  /**
   * Draw one background layer (0-3) of the current map, scrolled by the camera.
   * opts:
   *   parallax      how much of the camera's movement this layer follows:
   *                 1 = normal, 0.5 = half speed (looks far away), 0 = fixed.
   *                 parallaxY sets up/down separately.
   *   x, y          extra scroll in pixels (for drifting clouds, etc.)
   *   wrap          repeat the layer forever in both directions
   *   pal           draw every tile with this palette
   *   lineScroll    a function (screenY) => extra x scroll for that row of pixels:
   *                 wavy water, heat haze, the "mode 7"-style horizon tricks
   */
  layer(n = 0, opts) {
    const map = this.map_;
    if (!map) return;
    n = Math.floor(n);
    if (n < 0 || n >= LAYER_COUNT) throw new Error(`layer: layers are numbered 0 to ${LAYER_COUNT - 1} (you gave ${n})`);
    const o = opts || NO_OPTS;
    const cells = map.layers[n], tiles = this.ram.tiles, fb = this.fb;
    const px = o.parallax ?? 1, py = o.parallaxY ?? px;
    const scx = Math.floor(this.camX * px + (o.x || 0)) - this.shakeX;
    const scy = Math.floor(this.camY * py + (o.y || 0)) - this.shakeY;
    const wrap = !!o.wrap, mw = map.w * 8, mh = map.h * 8, mapW = map.w;
    const hasPal = o.pal !== undefined && o.pal !== null, pal = (o.pal & 15) << 4;
    const ls = typeof o.lineScroll === 'function' ? o.lineScroll : null;
    for (let y = this.cy0; y < this.cy1; y++) {
      let my = y + scy;
      if (wrap) my = mod(my, mh); else if (my < 0 || my >= mh) continue;
      const row = (my >> 3) * mapW, ty = my & 7;
      const sx = scx + (ls ? Math.floor(ls(y)) || 0 : 0);
      for (let x = this.cx0; x < this.cx1; x++) {
        let mx = x + sx;
        if (wrap) mx = mod(mx, mw); else if (mx < 0 || mx >= mw) continue;
        const cell = cells[row + (mx >> 3)];
        const t = cell & CELL_TILE;
        if (t === 0) continue;
        const u = cell & CELL_FLIPX ? 7 - (mx & 7) : mx & 7;
        const v = cell & CELL_FLIPY ? 7 - ty : ty;
        const pix = tiles[t * 64 + v * 8 + u];
        if (pix) fb[y * W + x] = (hasPal ? pal : (cell >> 12) << 4) | pix;
      }
    }
  }

  /** Draw several layers at once, bottom first. map() draws all four; map(0, 1) draws layers 0 to 1. */
  map(first = 0, last = LAYER_COUNT - 1, opts) {
    for (let n = first; n <= last; n++) this.layer(n, opts);
  }

  _cellIndex(x, y) {
    const m = this.map_;
    x = Math.floor(x); y = Math.floor(y);
    if (!m || x < 0 || y < 0 || x >= m.w || y >= m.h) return -1;
    return y * m.w + x;
  }

  /** The tile number on map cell (x, y) of a layer (default layer 0). 0 means empty. */
  mget(x, y, layer = 0) {
    const i = this._cellIndex(x, y);
    return i < 0 ? 0 : this.map_.layers[layer & 3][i] & CELL_TILE;
  }

  /** Put tile n on map cell (x, y). opts: { pal, flipX, flipY }. Without pal, the tile's own palette is used. */
  mset(x, y, n, layer = 0, opts) {
    const i = this._cellIndex(x, y);
    if (i < 0) return;
    n = Math.floor(n) & CELL_TILE;
    const o = opts || NO_OPTS;
    this.map_.layers[layer & 3][i] = cellOf(n, o.pal ?? this.ram.tilePal[n], o.flipX, o.flipY);
  }

  /** Everything about a map cell: { tile, pal, flipX, flipY }. */
  mcell(x, y, layer = 0) {
    const i = this._cellIndex(x, y);
    const c = i < 0 ? 0 : this.map_.layers[layer & 3][i];
    return { tile: c & CELL_TILE, pal: c >> 12, flipX: !!(c & CELL_FLIPX), flipY: !!(c & CELL_FLIPY) };
  }

  /** Tile flags: 8 on/off switches per tile (flag 0 means "solid"). */
  fget(n, bit) {
    const f = this.ram ? this.ram.flags[n & CELL_TILE] : 0;
    return bit === undefined ? f : ((f >> bit) & 1) === 1;
  }

  fset(n, bit, value) {
    const flags = this.ram.flags;
    n &= CELL_TILE;
    if (value === undefined) flags[n] = bit & 255;
    else flags[n] = value ? flags[n] | (1 << bit) : flags[n] & ~(1 << bit);
  }

  /** Read a pixel of the tile sheet (256x256): the slot number 0-15. */
  sget(x, y) {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.ram || x < 0 || y < 0 || x >= SHEET_PX || y >= SHEET_PX) return 0;
    return this.ram.tiles[((y >> 3) * SHEET_COLS + (x >> 3)) * 64 + (y & 7) * 8 + (x & 7)];
  }

  /** Write a pixel of the tile sheet while the game runs: draw your own tiles from code. */
  sset(x, y, v) {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.ram || x < 0 || y < 0 || x >= SHEET_PX || y >= SHEET_PX) return;
    this.ram.tiles[((y >> 3) * SHEET_COLS + (x >> 3)) * 64 + (y & 7) * 8 + (x & 7)] = v & 15;
  }
}

const NO_OPTS = Object.freeze({});
// The four greens of the "dmg" filter, darkest first, as ABGR screen pixels.
const DMG_GREENS = new Uint32Array([0xff0f380f, 0xff306230, 0xff0fac8b, 0xff0fbc9b]);
const clamp31 = (v) => Math.min(31, Math.max(0, Math.round(+v || 0)));
