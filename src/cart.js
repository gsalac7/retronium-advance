// =====================================================================
//  cart.js: the project ("cart") format
// ---------------------------------------------------------------------
//  A project is everything a game needs: code files, the tile sheet,
//  colours, maps, animations, instruments, music and sound effects.
//
//  In memory the big tables are typed arrays (compact and fast). Saved
//  to a file it is plain JSON; the tables are squeezed with run-length
//  encoding ("12 zeros" instead of twelve separate zeros) and written
//  as base64 text. An empty project is a few kilobytes; a full game is
//  usually well under a megabyte.
// =====================================================================

import {
  TILE_COUNT, COLOR_COUNT, MAP_COUNT, MAP_MAX, LAYER_COUNT, PATTERN_BYTES, PATTERN_COUNT, SONG_COUNT, SFX_COUNT, SFX_STEPS,
  SFX_PITCHES, INSTRUMENT_COUNT, INSTRUMENT_TYPES, WAVE_STEPS, SAMPLE_MAX, ANIM_COUNT, FILE_COUNT,
  defaultColors, defaultInstruments, newInstrument, newSfx, newSong, newMap, DEFAULT_WAVE,
} from './console/specs.js';

export const CART_FORMAT = 'retronium-advance-project';
export const CART_VERSION = 1;
export const CART_EXT = '.rna.json';

export const STARTER_CODE = `// main.js: every game starts here.
// init() runs once, update() 60 times a second, draw() after every update.

let x = 120, y = 80;

function init() {
  font("big");
}

function update() {
  if (btn("left")) x -= 1;
  if (btn("right")) x += 1;
  if (btn("up")) y -= 1;
  if (btn("down")) y += 1;
  if (btnp("a")) sound(0, "C5", 0.1);
}

function draw() {
  cls(10);
  print("Hello, Advance!", 78, 30, 2);
  circfill(x, y, 8, 6);
}
`;

export function emptyCart(name = 'untitled') {
  return {
    name,
    files: [{ name: 'main.js', code: STARTER_CODE }],
    colors: defaultColors(),                         // 256 colours, 15 bits each
    tiles: new Uint8Array(TILE_COUNT * 64),          // pixel values 0-15
    tilePal: new Uint8Array(TILE_COUNT),             // each tile's usual palette (0-15)
    flags: new Uint8Array(TILE_COUNT),               // 8 flag bits per tile
    maps: [newMap('map 0')],
    anims: [],
    instruments: defaultInstruments(),
    patterns: new Uint8Array(PATTERN_BYTES),
    songs: Array.from({ length: SONG_COUNT }, () => newSong()),
    sfx: Array.from({ length: SFX_COUNT }, () => newSfx()),
  };
}

/** A deep copy of a project (typed arrays and all). */
export function cloneCart(cart) {
  return fromJSON(toJSON(cart));
}

// ---------- packing ----------

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(str) {
  const s = atob(str || '');
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

// Run-length encoding: pairs of (how many, value). Works on bytes or 16-bit words.
function rle(arr) {
  const wide = arr instanceof Uint16Array;
  const out = [];
  for (let i = 0; i < arr.length;) {
    const v = arr[i];
    let n = 1;
    while (i + n < arr.length && arr[i + n] === v && n < (wide ? 65535 : 255)) n++;
    if (wide) out.push(n & 255, n >> 8, v & 255, v >> 8); else out.push(n, v);
    i += n;
  }
  return toBase64(Uint8Array.from(out));
}
function unrle(str, size, wide = false) {
  const out = wide ? new Uint16Array(size) : new Uint8Array(size);
  const b = fromBase64(str);
  let o = 0;
  if (wide) {
    for (let i = 0; i + 3 < b.length && o < size; i += 4) {
      const n = b[i] | (b[i + 1] << 8), v = b[i + 2] | (b[i + 3] << 8);
      out.fill(v, o, Math.min(size, o + n)); o += n;
    }
  } else {
    for (let i = 0; i + 1 < b.length && o < size; i += 2) { out.fill(b[i + 1], o, Math.min(size, o + b[i])); o += b[i]; }
  }
  return out;
}

const int = (v, lo, hi, def) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : def);
const hexBytes = (arr) => Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (str, size, max) => Array.from({ length: size }, (_, i) => Math.min(max, parseInt((str || '').substr(i * 2, 2), 16) || 0));

export function toJSON(cart) {
  return {
    format: CART_FORMAT,
    version: CART_VERSION,
    name: cart.name,
    files: cart.files.map((f) => ({ name: f.name, code: f.code })),
    colors: Array.from(cart.colors, (c) => c.toString(16).padStart(4, '0')).join(''),
    tiles: rle(cart.tiles),
    tilePal: rle(cart.tilePal),
    flags: rle(cart.flags),
    maps: cart.maps.map((m) => ({ name: m.name, w: m.w, h: m.h, layers: m.layers.map((l) => rle(l)) })),
    anims: cart.anims.map((a) => ({ name: a.name, w: a.w, h: a.h, frames: a.frames.slice(), speed: a.speed, loop: a.loop !== false })),
    instruments: cart.instruments.map((i) => (i ? {
      name: i.name, type: i.type, duty: i.duty, wave: hexBytes(i.wave), a: i.a, d: i.d, s: i.s, r: i.r, vol: i.vol, vib: i.vib,
      ...(i.sample?.length ? { sample: toBase64(new Uint8Array(i.sample.buffer, i.sample.byteOffset, i.sample.length)), sampleLoop: !!i.sampleLoop, sampleNote: i.sampleNote } : {}),
    } : null)),
    patterns: rle(cart.patterns),
    songs: cart.songs.map((s) => ({ name: s.name || '', bpm: s.bpm, loop: s.loop !== false, order: s.order.slice() })),
    sfx: cart.sfx.map((f) => [f.name || '', f.speed, f.inst, f.len, hexBytes(f.pitch), hexBytes(f.vol)]),
  };
}

function instrumentFromJSON(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const i = newInstrument(String(raw.name ?? 'instrument').slice(0, 24));
  i.type = INSTRUMENT_TYPES.includes(raw.type) ? raw.type : 'pulse';
  i.duty = int(raw.duty, 0, 3, 2);
  i.wave = typeof raw.wave === 'string' ? unhex(raw.wave, WAVE_STEPS, 15) : DEFAULT_WAVE.slice();
  for (const k of ['a', 'd', 's', 'r', 'vol', 'vib']) i[k] = int(raw[k], 0, 15, i[k]);
  if (raw.sample) {
    const b = fromBase64(raw.sample).subarray(0, SAMPLE_MAX);
    i.sample = new Int8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    i.sampleLoop = !!raw.sampleLoop;
    i.sampleNote = int(raw.sampleNote, 0, 127, 60);
  }
  return i;
}

// ---- maps ----
// usemap("name") finds a map by its name, so no two maps may share one, and a
// project holds at most MAP_COUNT of them. Every way of adding a map (the Maps
// tab, the sidebar, the example builders, loading a file) goes through here.

/** A name no map has yet: `wanted` itself if it is free, else "wanted 2", "wanted 3"... (always 24 letters at most). */
export function freeMapName(maps, wanted) {
  const base = String(wanted).trim().slice(0, 24) || 'map';
  let name = base;
  for (let n = 2; maps.some((m) => m.name === name); n++) name = `${base.slice(0, 23 - String(n).length)} ${n}`;
  return name;
}

/** Put a map into the project at position `at` (the end if left out), under a free name. Returns its number, or -1 if the project already holds MAP_COUNT maps. */
export function addMap(cart, map, at = cart.maps.length) {
  if (cart.maps.length >= MAP_COUNT) return -1;
  map.name = freeMapName(cart.maps, map.name);
  cart.maps.splice(at, 0, map);
  return at;
}

/** Is this a file name the project can hold? Letters, digits, - _ . and / for folders. */
export function validFileName(name) {
  return /^[\w\-.]+(\/[\w\-.]+)*\.(js|json|txt)$/.test(name) && !name.includes('..') && name.length <= 60;
}

export function fromJSON(obj) {
  if (!obj || obj.format !== CART_FORMAT) throw new Error('This file is not a Retronium Advance project.');
  if (obj.version > CART_VERSION) throw new Error('This project was made by a newer version of Retronium Advance.');
  const cart = emptyCart(String(obj.name || 'untitled').slice(0, 32));

  if (Array.isArray(obj.files) && obj.files.length) {
    cart.files = obj.files.slice(0, FILE_COUNT)
      .filter((f) => f && typeof f.name === 'string')
      .map((f) => ({ name: f.name, code: String(f.code ?? '') }));
    if (!cart.files.some((f) => f.name === 'main.js')) cart.files.unshift({ name: 'main.js', code: STARTER_CODE });
  }
  if (typeof obj.colors === 'string' && obj.colors.length >= COLOR_COUNT * 4) {
    for (let i = 0; i < COLOR_COUNT; i++) cart.colors[i] = (parseInt(obj.colors.substr(i * 4, 4), 16) || 0) & 0x7fff;
  }
  cart.tiles = unrle(obj.tiles, TILE_COUNT * 64).map((v) => v & 15);
  cart.tilePal = unrle(obj.tilePal, TILE_COUNT).map((v) => v & 15);
  cart.flags = unrle(obj.flags, TILE_COUNT);
  if (Array.isArray(obj.maps) && obj.maps.length) {
    cart.maps = [];
    obj.maps.slice(0, MAP_COUNT).forEach((m, k) => {
      const w = int(m?.w, 1, MAP_MAX, 30), h = int(m?.h, 1, MAP_MAX, 20);
      addMap(cart, {   // a file with two maps of one name gets "cave" and "cave 2", so usemap() can reach both
        name: String(m?.name ?? `map ${k}`), w, h,
        layers: Array.from({ length: LAYER_COUNT }, (_, l) => unrle(m?.layers?.[l], w * h, true)),
      });
    });
  }
  if (Array.isArray(obj.anims)) {
    cart.anims = obj.anims.slice(0, ANIM_COUNT).filter((a) => a && Array.isArray(a.frames)).map((a) => ({
      name: String(a.name ?? 'anim').slice(0, 24), w: int(a.w, 1, 8, 1), h: int(a.h, 1, 8, 1),
      frames: a.frames.slice(0, 64).map((f) => int(f, 0, TILE_COUNT - 1, 0)), speed: int(a.speed, 1, 120, 8), loop: a.loop !== false,
    }));
  }
  if (Array.isArray(obj.instruments)) {
    cart.instruments = Array.from({ length: INSTRUMENT_COUNT }, (_, i) => instrumentFromJSON(obj.instruments[i]));
  }
  cart.patterns = unrle(obj.patterns, PATTERN_BYTES);
  if (Array.isArray(obj.songs)) {
    cart.songs = cart.songs.map((def, i) => {
      const s = obj.songs[i];
      if (!s || !Array.isArray(s.order) || !s.order.length) return def;
      return { name: String(s.name ?? '').slice(0, 24), bpm: int(s.bpm, 30, 400, 120), loop: s.loop !== false, order: s.order.slice(0, 128).map((n) => int(n, 0, PATTERN_COUNT - 1, 0)) };
    });
  }
  if (Array.isArray(obj.sfx)) {
    cart.sfx = cart.sfx.map((def, i) => {
      const raw = obj.sfx[i];
      if (!Array.isArray(raw)) return def;
      const [name, speed, inst, len, pitch, vol] = raw;
      return {
        name: String(name ?? '').slice(0, 24), speed: int(speed, 1, 60, 4), inst: int(inst, 0, INSTRUMENT_COUNT - 1, 0), len: int(len, 1, SFX_STEPS, 8),
        pitch: unhex(pitch, SFX_STEPS, SFX_PITCHES - 1), vol: unhex(vol, SFX_STEPS, 15),
      };
    });
  }
  return cart;
}

/** Roughly how big the project is when saved, in bytes. */
export const cartSize = (cart) => JSON.stringify(toJSON(cart)).length;

/**
 * Which song slots have something in them (for the project browser)?
 * A named song counts, and so does one whose pattern list was changed. Every untouched
 * slot points at pattern 0, so notes in pattern 0 only make song 0 count.
 */
export function songUsed(cart, n) {
  const s = cart.songs[n];
  if (!s) return false;
  if (s.name || s.order.length > 1 || s.order[0] !== 0) return true;
  if (n !== 0) return false;
  const size = PATTERN_BYTES / PATTERN_COUNT;
  for (let i = 0; i < size; i += 4) if (cart.patterns[i]) return true;
  return false;
}
export const sfxUsed = (cart, n) => !!cart.sfx[n] && (!!cart.sfx[n].name || cart.sfx[n].vol.some((v) => v));
