// =====================================================================
//  dialog.js: say("Hello!"), the RPG-style text box
// ---------------------------------------------------------------------
//  say(text) puts a box at the bottom of the screen and types the text
//  out letter by letter in the big font. The A button shows it all at
//  once, then moves on. Several say() calls wait in line.
//
//  say("...", { who: "Mira", portrait: 64 }) adds a name tab and a
//  32x32 portrait (a 4x4 block of tiles starting at tile 64).
//
//  While a box is open the game holds still: the console doesn't call
//  update() until the player has read everything. draw() keeps running,
//  so the world stays on screen behind the box.
// =====================================================================

import { SCREEN_W, SCREEN_H } from './specs.js';

const LINES = 3;
const BOX_H = LINES * 10 + 10;
const FONT = { font: 'big' };

export class Dialog {
  constructor(gfx, sound) {
    this.gfx = gfx;
    this.sound = sound;
    this.reset();
  }

  reset() {
    this.queue = [];      // pages waiting
    this.shown = 0;       // letters of the current page typed so far
    this.age = 0;
  }

  get open() { return this.queue.length > 0; }

  /** say(text, { who, portrait, pal, top, speed, sound, bg, fg, border }) */
  say(text, opts = {}) {
    if (text === undefined || text === null) throw new Error('say: give it something to say, like say("Hello!")');
    const o = typeof opts === 'string' ? { who: opts } : (opts ?? {});
    const hasPortrait = o.portrait !== undefined && o.portrait !== null;
    const width = SCREEN_W - 24 - (hasPortrait ? 38 : 0);
    const lines = this.gfx.wrap(String(text), width, FONT).split('\n');
    for (let i = 0; i < lines.length; i += LINES) {
      this.queue.push({
        lines: lines.slice(i, i + LINES), who: o.who ? String(o.who) : '', top: !!o.top, speed: o.speed ?? 1, blip: o.sound !== false,
        portrait: hasPortrait ? o.portrait : null, pal: o.pal,
        bg: o.bg ?? 1, fg: o.fg ?? 2, border: o.border ?? 2,
      });
    }
  }

  /** One frame: type more letters; A shows everything, then moves to the next page. */
  step(input) {
    const page = this.queue[0];
    if (!page) return;
    this.age++;
    const total = page.lines.join('').length;
    // A or B moves on; so does a click or tap on the screen, for games played with the mouse
    if (input.btnp('a') || input.btnp('b') || input.mbtnp?.(0)) {
      if (this.shown < total) this.shown = total;
      else { this.queue.shift(); this.shown = 0; this.age = 0; }
      return;
    }
    if (this.shown < total) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(total, this.shown + page.speed);
      if (page.blip && Math.floor(this.shown) !== before && before % 3 === 0) this.sound.sound?.(7, 'C6', 0.02, 0.15);
    }
  }

  draw() {
    const page = this.queue[0];
    if (!page) return;
    const g = this.gfx, cx = g.camX, cy = g.camY, sx = g.shakeX, sy = g.shakeY;
    g.camera(0, 0);
    g.shakeX = g.shakeY = 0;
    const x = 6, w = SCREEN_W - 12, y = page.top ? 6 : SCREEN_H - BOX_H - 6;
    g.panel(x, y, w, BOX_H, page.bg, page.border);
    let tx = x + 7;
    if (page.portrait !== null) {
      g.spr(page.portrait, x + 4, y + 4, { w: 4, h: 4, pal: page.pal });
      tx += 36;
    }
    if (page.who) {                                  // the speaker's name on a little tab
      const tw = g.textw(page.who, FONT) + 8;
      const ty = page.top ? y + BOX_H - 2 : y - 10;
      g.panel(x + 6, ty, tw, 12, page.bg, page.border);
      g.print(page.who, x + 10, ty + 2, page.fg, FONT);
    }
    let left = Math.floor(this.shown);
    page.lines.forEach((line, i) => {
      const part = line.slice(0, Math.max(0, left));
      left -= line.length;
      g.print(part, tx, y + 6 + i * 10, page.fg, FONT);
    });
    // all typed: a blinking arrow says "press A"
    if (this.shown >= page.lines.join('').length && this.age % 40 < 24) {
      const ax = x + w - 10, ay = y + BOX_H - 8;
      g.rectfill(ax - 2, ay, 5, 1, page.fg);
      g.rectfill(ax - 1, ay + 1, 3, 1, page.fg);
      g.pset(ax, ay + 2, page.fg);
    }
    g.camera(cx, cy);
    g.shakeX = sx;
    g.shakeY = sy;
  }
}
