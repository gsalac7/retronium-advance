// =====================================================================
//  boot-screen.js: the power-on animation shown when no game is running
// ---------------------------------------------------------------------
//  It is drawn with the same graphics chip games use, and with the same
//  tricks 16-bit consoles used at start-up: a smooth sky made of many
//  close colours, a rainbow that moves because COLOUR MEMORY is rotated
//  (the pixels never change), text that fades in by changing one
//  colour, and a shine that sweeps across the logo.
//
//  So that none of this touches the project's own colours, the boot
//  screen plugs in a little colour memory of its own while it runs and
//  puts the real one back in stop().
//
//    const boot = new BootScreen(gfx);
//    boot.start();   // when nothing is running
//    boot.stop();    // just before (or after) a game starts
// =====================================================================

import { SCREEN_W as W, SCREEN_H as H, COLOR_COUNT, rgb15, defaultColors } from './specs.js';
import { glyph } from './font.js';

// ---- how the boot screen's own 256 colours are laid out ----
// 0-127    the project's colours, to show them off: 8 from each of its 16 palettes
// 128-159  the sky: 32 steps from night blue down to a warm dusk
// 160-175  the rainbow (rotated a little every few frames)
// 176...   single colours for text, each one faded in on its own
const SKY = 128, SKY_STEPS = 32;
const RAINBOW = 160;
const WHITE = 176, SHADOW = 177, ADVANCE = 178, RULE = 179, SUB = 180, PROMPT = 181, EDGE = 182;

const LOGO = 'RETRONIUM';
const LOGO_SCALE = 3;
const LOGO_Y = 34;
const PROMPT_TEXT = 'PRESS RUN  -  OR START ON A GAMEPAD';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
// Falls, then bounces twice, each bounce smaller: the classic "bounce out" curve.
function bounce(t) {
  t = clamp01(t);
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t -= 1.5 / 2.75) * t + 0.75;
  if (t < 2.5 / 2.75) return 7.5625 * (t -= 2.25 / 2.75) * t + 0.9375;
  return 7.5625 * (t -= 2.625 / 2.75) * t + 0.984375;
}
// A colour of the rainbow as [r, g, b], each 0-31. h is 0-1 around the colour wheel.
function hue(h) {
  const f = (o) => Math.round(31 * (0.62 + 0.38 * Math.cos(2 * Math.PI * (h + o))));
  return [f(0), f(-1 / 3), f(-2 / 3)];
}

const SKY_TOP = [3, 3, 9], SKY_MID = [9, 5, 14], SKY_LOW = [22, 10, 12];
function skyColor(i) {
  const t = i / (SKY_STEPS - 1);
  const [a, b, u] = t < 0.6 ? [SKY_TOP, SKY_MID, t / 0.6] : [SKY_MID, SKY_LOW, (t - 0.6) / 0.4];
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

export class BootScreen {
  constructor(gfx) {
    this.gfx = gfx;
    this.active = false;
    this.raf = 0;
    this._loop = this._loop.bind(this);
    // A stand-in for project memory holding only what present() and print() need.
    this.ram = { colors: new Uint16Array(COLOR_COUNT), romColors: new Uint16Array(COLOR_COUNT), boot: true };
  }

  start() {
    const g = this.gfx;
    if (!this.active) {
      // remember what was plugged in, so stop() can put it back untouched
      this.saved = { ram: g.ram, fadeAmount: g.fadeAmount, fadeTo: g.fadeTo, sceneFade: g.sceneFade, fontName: g.fontName };
    }
    this._loadColors(this.saved.ram?.boot ? null : this.saved.ram);
    g.ram = this.ram;
    this.active = true;
    this.t = 0;
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this._loop);
    this.draw(0);
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    cancelAnimationFrame(this.raf);
    const g = this.gfx, s = this.saved;
    // Only hand memory back if ours is still plugged in: a game that has just
    // started has already plugged in its own, and that must not be undone.
    if (g.ram === this.ram) {
      g.ram = s.ram?.boot ? null : s.ram;
      g.fadeAmount = s.fadeAmount; g.fadeTo = s.fadeTo; g.sceneFade = s.sceneFade; g.fontName = s.fontName;
      g.clip();
    }
    this.saved = null;
  }

  // Fill our colour memory: a sample of the project's palettes plus our own colours.
  _loadColors(projectRam) {
    const from = projectRam?.romColors || projectRam?.colors || defaultColors();
    const c = this.ram.colors;
    for (let p = 0; p < 16; p++) for (let j = 0; j < 8; j++) c[p * 8 + j] = from[p * 16 + 1 + j * 2];
    for (let i = 0; i < SKY_STEPS; i++) c[SKY + i] = rgb15(...skyColor(i).map(Math.round));
    c[WHITE] = rgb15(31, 31, 30);
    c[SHADOW] = rgb15(2, 1, 5);
    c[EDGE] = rgb15(1, 1, 4);
    this.ram.romColors.set(c);
  }

  // Set one of our colours part-way (k = 0-1) from the sky behind row y to a target colour.
  _fadeIn(slot, y, target, k) {
    const from = skyColor(Math.min(SKY_STEPS - 1, Math.floor(y / (H / SKY_STEPS))));
    k = clamp01(k);
    this.ram.colors[slot] = rgb15(Math.round(lerp(from[0], target[0], k)), Math.round(lerp(from[1], target[1], k)), Math.round(lerp(from[2], target[2], k)));
  }

  _loop(now) {
    if (!this.active) return;
    this.t += Math.min(4, (now - this.last) / (1000 / 60));   // in 60ths of a second, whatever the display's speed
    this.last = now;
    this.draw(this.t);
    this.raf = requestAnimationFrame(this._loop);
  }

  /** Draw the screen as it looks t frames (60ths of a second) after power-on. */
  draw(t) {
    const g = this.gfx;
    if (g.ram !== this.ram) return;   // a game took over
    const c = this.ram.colors;
    g.camera(0, 0);
    g.shakeX = 0; g.shakeY = 0;
    g.clip();
    g.sceneFade = 0;
    g.fade(1 - clamp01(t / 24), 0, 0, 0);   // the whole picture comes up from black

    // ---- sky: 32 close colours, with a dotted row between neighbours to soften the steps ----
    const band = H / SKY_STEPS;
    for (let i = 0; i < SKY_STEPS; i++) {
      g.rectfill(0, i * band, W, band, SKY + i);
      if (i > 0) for (let x = (i & 1); x < W; x += 2) g.pset(x, i * band, SKY + i - 1);
    }

    // ---- rainbow colours: turn the wheel slowly (this is "colour cycling") ----
    const turn = t / 240;
    for (let i = 0; i < 16; i++) c[RAINBOW + i] = rgb15(...hue(i / 16 - turn));

    // ---- the logo drops in and bounces ----
    const big = { font: 'big', scale: LOGO_SCALE };
    const logoW = g.textw(LOGO, big);
    const x0 = Math.floor((W - logoW) / 2);
    const y = Math.round(lerp(-30, LOGO_Y, bounce((t - 10) / 62)));
    g.print(LOGO, x0 + 2, y + 2, SHADOW, big);
    g.print(LOGO, x0 - 1, y, EDGE, big); g.print(LOGO, x0 + 1, y, EDGE, big);
    g.print(LOGO, x0, y - 1, EDGE, big); g.print(LOGO, x0, y + 1, EDGE, big);
    // Each row of the big letters gets the next rainbow colour, and each letter
    // starts one colour further on, so the bands run diagonally.
    const rows = 8;
    let lx = x0;
    [...LOGO].forEach((ch, i) => {
      for (let r = 0; r < rows; r++) {
        g.clip(0, y + r * LOGO_SCALE, W, LOGO_SCALE);
        g.print(ch, lx, y, RAINBOW + ((i * 2 + r) & 15), big);
      }
      lx += (glyph(ch, 'big').w + 1) * LOGO_SCALE;
    });
    // a soft highlight along the top of every letter
    g.clip(0, y, W, 1);
    g.print(LOGO, x0, y, WHITE, big);
    // The shine: a slanted white bar that crosses the logo once it has landed, then now and again.
    const st = t - 78;
    if (st >= 0) {
      const sweep = (st % 300) / 34;   // 0-1 during a pass, then a long rest
      if (sweep < 1) {
        const sx = x0 - 30 + sweep * (logoW + 50);
        for (let r = 0; r < rows; r++) {
          g.clip(Math.round(sx) - r * 2 + 14, y + r * LOGO_SCALE, 9, LOGO_SCALE);
          g.print(LOGO, x0, y, WHITE, big);
        }
      }
    }
    g.clip();

    // ---- "ADVANCE" slides in under it, between two thin lines ----
    const at = (t - 66) / 26;
    if (at > 0) {
      const word = 'A D V A N C E';
      const ww = g.textw(word, { font: 'big' });
      const ax = Math.round(lerp(W + 4, (W - ww) / 2, easeOut(at)));
      const ay = LOGO_Y + 31;
      this._fadeIn(ADVANCE, ay, [31, 27, 15], at * 1.5);
      this._fadeIn(RULE, ay, [25, 16, 13], at);
      const reach = Math.round(26 * easeOut(at - 0.5));
      g.rectfill((W - ww) / 2 - 8 - reach, ay + 3, reach, 1, RULE);
      g.rectfill((W + ww) / 2 + 8, ay + 3, reach, 1, RULE);
      g.print(word, ax + 1, ay + 1, SHADOW, { font: 'big' });
      g.print(word, ax, ay, ADVANCE, { font: 'big' });
    }

    // ---- subtitle fades in ----
    if (t > 96) {
      const sub = '16-BIT FANTASY CONSOLE';
      this._fadeIn(SUB, 84, [22, 21, 27], (t - 96) / 30);
      g.print(sub, Math.floor((W - g.textw(sub, { font: 'small' })) / 2), 84, SUB, { font: 'small' });
    }

    // ---- the project's palettes: 16 little columns that rise one after another ----
    const colW = 11, gap = 3, sw = 2;
    const stripX = Math.floor((W - (16 * colW + 15 * gap)) / 2), stripY = 104;
    for (let p = 0; p < 16; p++) {
      const k = easeOut((t - 118 - p * 3) / 18);
      if (k <= 0) continue;
      const shown = Math.round(8 * k);
      const px = stripX + p * (colW + gap);
      g.rectfill(px - 1, stripY + (8 - shown) * sw - 1, colW + 2, shown * sw + 2, EDGE);
      for (let j = 0; j < shown; j++) g.rectfill(px, stripY + (7 - j) * sw, colW, sw, p * 8 + j);
    }

    // ---- the prompt breathes in and out ----
    if (t > 185) {
      const pulse = 0.7 + 0.3 * Math.cos((t - 185) / 14);   // never fully gone, so it can always be read
      this._fadeIn(PROMPT, 136, [31, 30, 26], clamp01((t - 185) / 20) * pulse);
      g.print(PROMPT_TEXT, Math.floor((W - g.textw(PROMPT_TEXT, { font: 'small' })) / 2), 136, PROMPT, { font: 'small' });
    }

    g.present();
  }
}
