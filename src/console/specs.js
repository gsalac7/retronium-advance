// =====================================================================
//  specs.js: the "hardware" of the Retronium Advance fantasy console
// ---------------------------------------------------------------------
//  The first Retromium was an 8-bit handheld: 160x144, 4 colours per
//  sprite, 4 sound channels. Advance is its 16-bit successor, roughly
//  the class of a mid-90s/early-2000s handheld: a wider screen, 15-bit
//  colour, 16-colour tiles, four scrolling background layers, big
//  sprites that can spin and scale, and an 8-channel sound chip that
//  can play recorded samples.
//
//  Every number here is a design choice. Change one and you have built
//  a different console. docs/console-spec.md explains them in words.
// =====================================================================

// ---- screen ----
export const SCREEN_W = 240;
export const SCREEN_H = 160;
export const FPS = 60;

// ---- colour ----
// 15-bit colour: 5 bits each of red, green and blue (0-31), 32768 colours.
// The console shows 256 of them at once, arranged as 16 palettes of 16.
// A "colour number" in drawing calls is 0-255: palette * 16 + slot.
// Slot 0 of every palette is see-through when drawing tiles and sprites.
export const PALETTE_COUNT = 16;
export const PALETTE_SIZE = 16;
export const COLOR_COUNT = PALETTE_COUNT * PALETTE_SIZE;

/** Pack red, green, blue (each 0-31) into one 15-bit colour. */
export const rgb15 = (r, g, b) => ((b & 31) << 10) | ((g & 31) << 5) | (r & 31);
/** 15-bit colour -> [r, g, b] with each part 0-255 (for the real screen). */
export const rgb15to24 = (c) => [(c & 31) * 255 / 31 | 0, ((c >> 5) & 31) * 255 / 31 | 0, ((c >> 10) & 31) * 255 / 31 | 0];
/** "#rrggbb" -> the nearest 15-bit colour. */
export function hexTo15(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return rgb15(((n >> 16) & 255) >> 3, ((n >> 8) & 255) >> 3, (n & 255) >> 3);
}
export function rgb15toHex(c) {
  return '#' + rgb15to24(c).map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ---- tiles ----
// The tile sheet: 1024 tiles of 8x8 pixels, laid out 32 across (a 256x256
// picture). Each pixel is a number 0-15 choosing a slot of a palette
// (4 bits per pixel, "4bpp"). Sprites are drawn from the same sheet.
export const TILE = 8;
export const TILE_COUNT = 1024;
export const SHEET_COLS = 32;
export const SHEET_PX = SHEET_COLS * TILE; // 256

// ---- maps ----
// A project holds up to 16 maps. Each map is up to 256x256 tiles and has
// 4 layers. One map cell is a 16-bit number, exactly like the real thing:
//   bits 0-9   tile number (0 = empty)
//   bit  10    flip left-right
//   bit  11    flip up-down
//   bits 12-15 palette (0-15)
export const MAP_COUNT = 16;
export const MAP_MAX = 256;
export const LAYER_COUNT = 4;
export const CELL_TILE = 0x03ff;
export const CELL_FLIPX = 0x0400;
export const CELL_FLIPY = 0x0800;
export const cellOf = (tile, pal = 0, flipX = false, flipY = false) =>
  (tile & CELL_TILE) | (flipX ? CELL_FLIPX : 0) | (flipY ? CELL_FLIPY : 0) | ((pal & 15) << 12);

// ---- sprites ----
// A sprite is a block of tiles from the sheet, 1x1 up to 8x8 tiles (64x64
// pixels). It can be flipped, scaled and rotated. Up to 256 sprites per
// frame can be given a depth (z) and are then sorted before drawing.
export const SPRITE_MAX_TILES = 8;
export const SORTED_SPRITES = 256;
export const ANIM_COUNT = 128;

// ---- sound ----
// 8 channels. Any channel can play any instrument.
export const CHANNELS = 8;
export const INSTRUMENT_COUNT = 32;
export const INSTRUMENT_TYPES = ['pulse', 'wave', 'noise', 'sample'];
export const WAVE_STEPS = 32;          // a wavetable is 32 steps of 0-15
export const SAMPLE_RATE = 22050;      // samples are 8-bit mono at this rate
export const SAMPLE_MAX = SAMPLE_RATE * 4;      // up to 4 seconds each
export const SAMPLE_MEMORY = 1024 * 1024;       // 1 MB of samples per project

export const PATTERN_COUNT = 64;
export const PATTERN_ROWS = 32;        // each row is a 16th note: 2 bars
export const ROWS_PER_BEAT = 4;
export const CELL_BYTES = 4;           // note, instrument, volume, effect
export const SONG_COUNT = 16;
export const NOTE_OFF = 1;
// Effects: 0 none, 1 slide up, 2 slide down, 3 fade out, 4 short, 5 vibrato
export const FX_NAMES = ['none', 'slide up', 'slide down', 'fade out', 'short', 'vibrato'];
export const PATTERN_BYTES = PATTERN_COUNT * CHANNELS * PATTERN_ROWS * CELL_BYTES;
/** Byte offset of one cell in a project's `patterns` array. */
export const cellIndex = (pattern, ch, row) => ((pattern * CHANNELS + ch) * PATTERN_ROWS + row) * CELL_BYTES;

export const SFX_COUNT = 64;
export const SFX_STEPS = 32;
export const SFX_BASE_NOTE = 36;       // pitch 0 = C2
export const SFX_PITCHES = 64;

// ---- code ----
export const FILE_COUNT = 64;

// ---- default data for new projects ----

// Palette 0: sixteen friendly general-purpose colours.
const P0 = ['#000000', '#1d1b26', '#fff8ea', '#9aa0a8', '#c8553d', '#e98b4b', '#f2c14e', '#7fb069',
  '#3f7d58', '#4ea5d9', '#2f5d8c', '#8566a8', '#d98cae', '#8a5a3c', '#e8c39e', '#54505e'];

// A ramp from dark to light through one hue: index 0 is transparent, 1 darkest.
function ramp(h) {
  const out = [0];
  for (let i = 1; i < 16; i++) {
    const l = i / 15;
    const s = 0.55 - Math.abs(l - 0.5) * 0.5;
    out.push(hsl15(h + (0.5 - l) * 24, s, 0.08 + l * 0.86));
  }
  return out;
}
function hsl15(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => {
    t = (t + 1) % 1;
    const v = t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
    return Math.round(v * 31);
  };
  return rgb15(f(h + 1 / 3), f(h), f(h - 1 / 3));
}
const gray = () => [0, ...Array.from({ length: 15 }, (_, i) => { const v = Math.round((i / 14) * 31); return rgb15(v, v, v); })];

/** The 256 starting colours: palette 0 is a general mix, 1 is grays, 2-15 are hue ramps. */
export function defaultColors() {
  const out = new Uint16Array(COLOR_COUNT);
  out.set(P0.map(hexTo15), 0);
  out.set(gray(), 16);
  const hues = [8, 28, 45, 70, 110, 150, 180, 205, 228, 255, 285, 320, 345, 25];
  hues.forEach((h, i) => out.set(ramp(h), (i + 2) * 16));
  return out;
}

export const DEFAULT_WAVE = Array.from({ length: WAVE_STEPS }, (_, i) => (i < 16 ? i : 31 - i));

/** A fresh instrument. a/d/s/r are 0-15: attack, decay and release times, sustain level. */
export const newInstrument = (name = 'pulse', over = {}) => ({
  name, type: 'pulse', duty: 2, wave: DEFAULT_WAVE.slice(),
  a: 0, d: 4, s: 10, r: 3, vol: 12, vib: 0,
  sample: null, sampleLoop: false, sampleNote: 60,
  ...over,
});

/** The instruments every new project starts with. */
export function defaultInstruments() {
  const saw = Array.from({ length: 32 }, (_, i) => Math.round(i * 15 / 31));
  const organ = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 4 * Math.sin(i / 32 * 2 * Math.PI) + 3.5 * Math.sin(i / 32 * 4 * Math.PI)));
  const list = [
    newInstrument('square lead', { duty: 2 }),
    newInstrument('thin lead', { duty: 1, s: 8 }),
    newInstrument('soft bass', { type: 'wave', d: 6, s: 12 }),
    newInstrument('saw strings', { type: 'wave', wave: saw, a: 4, d: 6, s: 11, r: 6, vol: 9 }),
    newInstrument('organ', { type: 'wave', wave: organ, s: 13, vol: 10 }),
    newInstrument('pluck', { duty: 1, d: 5, s: 0, r: 2 }),
    newInstrument('hi-hat', { type: 'noise', d: 2, s: 0, r: 1, vol: 8 }),
    newInstrument('snare', { type: 'noise', d: 5, s: 0, r: 2, vol: 11 }),
  ];
  while (list.length < INSTRUMENT_COUNT) list.push(null);
  return list;
}

export const newSfx = (name = '') => ({
  name, speed: 4, inst: 0, len: 8,
  pitch: new Array(SFX_STEPS).fill(24), vol: new Array(SFX_STEPS).fill(0),
});
export const newSong = (name = '') => ({ name, bpm: 120, loop: true, order: [0] });
export const newMap = (name = 'map', w = 60, h = 40) => ({
  name, w, h, layers: Array.from({ length: LAYER_COUNT }, () => new Uint16Array(w * h)),
});
export const newAnim = (name = 'anim') => ({ name, w: 2, h: 2, frames: [0], speed: 8, loop: true });
