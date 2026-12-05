// =====================================================================
//  ricochet-sound.js: instruments, tunes and sound effects of "Winterspark"
// ---------------------------------------------------------------------
//  Who plays where, so a busy screen never knocks a hole in the tune:
//
//    channels 0-3   music only: tune, bass, plucked chords, ticking
//    channel 4      the combo note: one rising note per brick (the game
//                   plays these with sound(), not with a saved effect,
//                   because the pitch depends on the combo: see fx.js)
//    channel 5      thumps: firepots, a lost ember, a boss being hit
//    channel 6      taps: the pan, the hedge, stone
//    channel 7      everything else: capsules, sparks, menus, fanfares
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

const TAU = Math.PI * 2;
// a wavetable from a formula: fn gets 0-1 around one cycle and returns -1 to 1
const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));

function instruments(cart) {
  cart.instruments.fill(null);
  instrument(cart, 0, 'glass', { type: 'wave', wave: wave((p) => 0.65 * Math.sin(p * TAU) + 0.35 * Math.sin(p * TAU * 4)), d: 6, s: 2, r: 6, vol: 10 });
  instrument(cart, 1, 'bass', { type: 'wave', wave: wave((p) => 0.8 * Math.sin(p * TAU) + 0.2 * Math.sin(p * TAU * 2)), d: 5, s: 10, r: 3, vol: 12 });
  instrument(cart, 2, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 6 });
  instrument(cart, 3, 'tick', { type: 'noise', d: 1, s: 0, r: 1, vol: 4 });
  instrument(cart, 4, 'chime', { type: 'pulse', duty: 2, d: 3, s: 3, r: 4, vol: 9 });
  instrument(cart, 5, 'thump', { type: 'noise', d: 6, s: 0, r: 4, vol: 12 });
  instrument(cart, 6, 'tap', { type: 'pulse', duty: 0, d: 2, s: 0, r: 1, vol: 9 });
  instrument(cart, 7, 'horn', { type: 'wave', wave: wave((p) => (p < 0.5 ? 1 : -1) * 0.5 + 0.5 * Math.sin(p * TAU)), a: 2, d: 6, s: 9, r: 5, vol: 9 });
}

function tunes(cart) {
  const tick = 'C6 . . . C6 . . . C6 . . . C6 . C6 .';
  // ---- 0 "first frost": the title. Slow, in A minor, mostly glass. ----
  pattern(cart, 0, 0, 'A4 . . C5 . . E5 . . . D5 . C5 . . . G4 . . B4 . . D5 . . . C5 . B4 . . .', { inst: 0, vol: 11 });
  pattern(cart, 1, 0, 'F4 . . A4 . . C5 . . . B4 . A4 . . . E4 . . G#4 . . B4 . . . E5 . . . . .', { inst: 0, vol: 11 });
  pattern(cart, 0, 1, 'A2 . . . . . . . A2 . . . . . . . G2 . . . . . . . G2 . . . . . . .', { inst: 1, vol: 10 });
  pattern(cart, 1, 1, 'F2 . . . . . . . F2 . . . . . . . E2 . . . . . . . E2 . . . . . . .', { inst: 1, vol: 10 });
  song(cart, 0, 'first frost', { bpm: 92, order: [0, 1] });

  // ---- 1 "thaw": the playing tune. Brighter, C major, a walking bass. ----
  pattern(cart, 2, 0, 'E5 . G5 . C6 . G5 . E5 . G5 . A5 . G5 . F5 . A5 . C6 . A5 . G5 . . . E5 . D5 .', { inst: 0, vol: 10 });
  pattern(cart, 3, 0, 'E5 . G5 . C6 . D6 . E6 . D6 . C6 . A5 . G5 . . . A5 . B5 . C6 . . . . . . .', { inst: 0, vol: 10 });
  pattern(cart, 4, 0, 'A5 . . C6 . . E6 . D6 . C6 . A5 . . . G5 . . B5 . . D6 . C6 . B5 . G5 . . .', { inst: 0, vol: 10 });
  pattern(cart, 5, 0, 'F5 . . A5 . . C6 . B5 . A5 . F5 . . . G5 . A5 . B5 . D6 . C6 . . . . . . .', { inst: 0, vol: 10 });
  const walk = ['C3 . G3 . C3 . G3 . C3 . G3 . A2 . E3 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . B2 .',
    'C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . F2 . C3 . F2 . C3 . G2 . D3 . C3 . . .',
    'A2 . E3 . A2 . E3 . A2 . E3 . A2 . E3 . G2 . D3 . G2 . D3 . G2 . D3 . G2 . D3 .',
    'F2 . C3 . F2 . C3 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 . C3 . G3 . C3 . . .'];
  const chords = ['. . C5 . . . E5 . . . C5 . . . E5 .', '. . C5 . . . E5 . . . E5 . . . C5 .', '. . C5 . . . E5 . . . B4 . . . D5 .', '. . A4 . . . C5 . . . B4 . . . D5 .'];
  walk.forEach((w, i) => {
    pattern(cart, 2 + i, 1, w, { inst: 1, vol: 10 });
    pattern(cart, 2 + i, 2, chords[i], { inst: 2, vol: 8 });
    pattern(cart, 2 + i, 3, tick, { inst: 3, vol: 6 });
  });
  song(cart, 1, 'thaw', { bpm: 124, order: [2, 3, 2, 3, 4, 5] });

  // ---- 2 "rime": the boss tune. Low horn, a bass that will not sit still. ----
  pattern(cart, 6, 0, 'E4 . . E4 . . G4 . . . F#4 . E4 . . . D4 . . D4 . . F#4 . . . E4 . D4 . B3 .', { inst: 7, vol: 10 });
  pattern(cart, 7, 0, 'E4 . . G4 . . B4 . . . A4 . G4 . . . F#4 . . A4 . . B4 . . . . . B4 . D#5 .', { inst: 7, vol: 10 });
  pattern(cart, 6, 1, 'E2 E2 . E2 . E2 E3 . E2 E2 . E2 . E2 E3 . D2 D2 . D2 . D2 D3 . D2 D2 . D2 . D2 D3 .', { inst: 1, vol: 11 });
  pattern(cart, 7, 1, 'C2 C2 . C2 . C2 C3 . C2 C2 . C2 . C2 C3 . B1 B1 . B1 . B1 B2 . B1 B1 . B1 . B2 B2 .', { inst: 1, vol: 11 });
  for (const p of [6, 7]) pattern(cart, p, 3, 'C6 . C6 . C6 . C6 C6', { inst: 3, vol: 7 });
  song(cart, 2, 'rime', { bpm: 138, order: [6, 7] });

  // ---- 3 and 4: two short pieces that play once ----
  pattern(cart, 8, 0, 'C5 . E5 . G5 . C6 . . . G5 . C6 . E6 . . . . . D6 . . . E6 . . . . . . .', { inst: 0, vol: 11 });
  pattern(cart, 8, 1, 'C3 . . . . . . . E3 . . . . . . . G3 . . . . . . . C3 . . . . . . .', { inst: 1, vol: 10 });
  song(cart, 3, 'spring', { bpm: 120, loop: false, order: [8] });
  pattern(cart, 9, 0, 'E5 . . D5 . . C5 . . . B4 . . . A4 . . . . . . . . . . . . . . . . .', { inst: 0, vol: 10 });
  pattern(cart, 9, 1, 'A2 . . . . . . . E2 . . . . . . . A1 . . . . . . . . . . . . . . .', { inst: 1, vol: 10 });
  song(cart, 4, 'gone out', { bpm: 96, loop: false, order: [9] });
}

function effects(cart) {
  const list = [
    ['pan', 6, 2, [['C4', 11], ['G4', 9], ['C5', 5]]],
    ['wall', 6, 2, [['A4', 7], ['A4', 3]]],
    ['stone', 6, 2, [['F5', 9], ['C6', 7], ['F5', 3]]],
    ['crack', 4, 2, [['E5', 8], ['B4', 6]]],
    ['boom', 5, 3, [['C4', 14], ['G3', 13], ['C3', 12], ['G2', 10], ['C2', 7], ['C2', 3]]],
    ['capsule', 4, 3, [['G5', 10], ['C6', 11], ['E6', 11], ['G6', 10], ['G6', 4]]],
    ['launch', 4, 2, [['C5', 9], ['E5', 9], ['A5', 8]]],
    ['lost', 5, 5, [['E3', 13], ['C3', 12], ['A2', 11], ['E2', 9], ['E2', 4]]],
    ['bolt', 6, 1, [['C7', 8], ['G6', 7], ['C6', 5], ['G5', 3]]],
    ['unlock', 4, 3, [['E5', 10], ['A5', 10], ['E6', 11], ['A6', 11], ['A6', 5]]],
    ['chill', 5, 3, [['B5', 11], ['F5', 10], ['B4', 9], ['F4', 6]]],
    ['bosshit', 5, 2, [['G3', 13], ['D4', 12], ['G4', 9], ['D4', 5]]],
    ['move', 6, 2, [['E5', 7]]],
    ['pick', 4, 2, [['E5', 9], ['A5', 10], ['A5', 4]]],
    ['clear', 4, 4, [['C5', 11], ['E5', 11], ['G5', 11], ['C6', 12], ['E6', 12], ['G6', 12], ['C7', 11], ['C7', 5]]],
    ['life', 4, 3, [['C6', 10], ['G6', 11], ['C7', 11], ['C7', 5]]],
    ['regrow', 0, 3, [['C4', 6], ['E4', 6], ['G4', 5]]],
    ['warn', 7, 4, [['D#4', 10], ['D#4', 0], ['D#4', 10], ['D#4', 0]]],
  ];
  list.forEach(([name, inst, speed, steps], i) => sfx(cart, i, name, { inst, speed, steps }));
}

export function addSound(cart) {
  instruments(cart);
  tunes(cart);
  effects(cart);
}
