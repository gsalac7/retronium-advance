// =====================================================================
//  deepwell-sound.js: instruments, seven tunes and the sound effects
// ---------------------------------------------------------------------
//  Channels 0-3 are for music only. Effects take turns on 7, 6, 5 and 4
//  by themselves, so a noisy fight never knocks a hole in the tune.
//
//  Each area has its own short tune in its own key, slower and lower
//  the deeper you go: the ear knows where it is before the eye does.
//    0 well (title)   1 mossway   2 cistern   3 kiln   4 hush
//    5 boss           6 spring (the ending)
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));
const TAU = Math.PI * 2;

function instruments(cart) {
  cart.instruments.fill(null);
  instrument(cart, 0, 'flute', { type: 'wave', wave: wave((p) => 0.8 * Math.sin(p * TAU) + 0.2 * Math.sin(p * TAU * 2)), a: 2, d: 6, s: 8, r: 5, vol: 10, vib: 2 });
  instrument(cart, 1, 'bass', { type: 'wave', wave: wave((p) => 0.7 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 3)), d: 5, s: 9, r: 3, vol: 12 });
  instrument(cart, 2, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 7 });
  instrument(cart, 3, 'pad', { type: 'wave', wave: wave((p) => 0.6 * Math.sin(p * TAU) + 0.25 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 4)), a: 8, d: 8, s: 10, r: 9, vol: 6 });
  instrument(cart, 4, 'tick', { type: 'noise', d: 1, s: 0, r: 1, vol: 5 });
  instrument(cart, 5, 'blip', { type: 'pulse', duty: 2, d: 3, s: 5, r: 2, vol: 10 });
  instrument(cart, 6, 'thump', { type: 'noise', d: 5, s: 0, r: 3, vol: 13 });
  instrument(cart, 7, 'chime', { type: 'wave', wave: wave((p) => 0.5 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.2 * Math.sin(p * TAU * 5)), d: 9, s: 2, r: 9, vol: 11 });
  instrument(cart, 8, 'drum', { type: 'noise', d: 3, s: 0, r: 2, vol: 9 });
  instrument(cart, 9, 'buzz', { type: 'pulse', duty: 0, d: 2, s: 7, r: 1, vol: 9 });
}

function songs(cart) {
  const part = (p, ch, text, inst, vol) => pattern(cart, p, ch, text, { inst, vol });
  const x = (text, n) => new Array(n).fill(text).join(' ');

  // "well": the title. Slow drops of a chime over a pad.
  part(0, 0, 'E5 . . . B4 . . . G5 . . . . . F#5 . E5 . . . . . . . D5 . . . B4 . . .', 7, 9);
  part(0, 1, 'E2 . . . . . . . . . . . . . . . C2 . . . . . . . . . . . . . . .', 1, 9);
  part(0, 2, 'G3 . . . . . . . . . . . . . . . E3 . . . . . . . . . . . . . . .', 3, 9);
  part(1, 0, 'A4 . . . E5 . . . C5 . . . . . B4 . A4 . . . . . . . B4 . . . D#5 . . .', 7, 9);
  part(1, 1, 'A1 . . . . . . . . . . . . . . . B1 . . . . . . . . . . . . . . .', 1, 9);
  part(1, 2, 'C4 . . . . . . . . . . . . . . . B3 . . . . . . . . . . . . . . .', 3, 9);
  song(cart, 0, 'well', { bpm: 84, order: [0, 1] });

  // "mossway": a walking tune in G, light on its feet
  part(2, 0, 'G4 . B4 . D5 . . B4 . . A4 . G4 . . . E4 . G4 . C5 . . B4 . . A4 . D4 . . .', 0, 10);
  part(2, 1, 'G2 . . G2 . . D3 . G2 . . . D2 . . . C2 . . C2 . . G2 . D2 . . . D2 . F#2 .', 1, 11);
  part(2, 2, x('B3 D4 G4 D4', 4) + ' ' + x('C4 E4 G4 E4', 2) + ' ' + x('A3 D4 F#4 D4', 2), 2, 6);
  part(3, 0, 'B4 . D5 . G5 . . F#5 . . E5 . D5 . . . C5 . E5 . D5 . . B4 . . A4 . G4 . . .', 0, 10);
  part(3, 1, 'E2 . . E2 . . B2 . E2 . . . B1 . . . C2 . . C2 . . D2 . G2 . . . D2 . . .', 1, 11);
  part(3, 2, x('B3 E4 G4 E4', 4) + ' ' + x('C4 E4 G4 E4', 2) + ' ' + x('B3 D4 G4 D4', 2), 2, 6);
  for (const p of [2, 3]) part(p, 3, '. . C6 . . . C6 .', 4, 5);
  song(cart, 1, 'mossway', { bpm: 108, order: [2, 3] });

  // "cistern": drips and long notes in D minor
  part(4, 0, 'D5 . . . . . A4 . F5 . . . . . E5 . D5 . . . . . . . C5 . . . A4 . . .', 0, 10);
  part(4, 1, 'D2 . . . . . . . . . A1 . . . . . Bb1 . . . . . . . . . F2 . . . . .', 1, 11);
  part(4, 2, 'A5 . . . . D6 . . . . . . F5 . . . . . Bb5 . . . . F6 . . . . . . D6 .', 7, 6);
  part(5, 0, 'F5 . . . . . D5 . A5 . . . . . G5 . F5 . . . . . . . E5 . . . C#5 . . .', 0, 10);
  part(5, 1, 'G1 . . . . . . . . . D2 . . . . . A1 . . . . . . . . . E2 . . . . .', 1, 11);
  part(5, 2, 'G5 . . . . Bb5 . . . . . . D6 . . . . . A5 . . . . E6 . . . . . . C#6 .', 7, 6);
  song(cart, 2, 'cistern', { bpm: 92, order: [4, 5] });

  // "kiln": a hammering bass in E minor
  part(6, 0, 'E4 . G4 . B4 . . A4 . G4 . . F#4 . . . E4 . G4 . C5 . . B4 . A4 . . B4 . . .', 0, 10);
  part(6, 1, x('E2 E2 . E3', 4) + ' ' + x('C2 C2 . C3', 2) + ' ' + x('B1 B1 . B2', 2), 1, 12);
  part(6, 2, 'B4 . . B4 . . B4 . . B4 . . A4 . A4 . G4 . . G4 . . G4 . . F#4 . . F#4 . F#4 .', 2, 6);
  part(7, 0, 'G4 . B4 . D5 . . C5 . B4 . . A4 . . . F#4 . A4 . D#5 . . C5 . B4 . . B4 . . .', 0, 10);
  part(7, 1, x('G1 G1 . G2', 4) + ' ' + x('A1 A1 . A2', 2) + ' ' + x('B1 B1 . B2', 2), 1, 12);
  part(7, 2, 'D5 . . D5 . . D5 . . D5 . . C5 . C5 . C5 . . C5 . . C5 . . B4 . . B4 . B4 .', 2, 6);
  for (const p of [6, 7]) part(p, 3, 'C3 . C6 . C4 . C6 C6', 8, 7);
  song(cart, 3, 'kiln', { bpm: 124, order: [6, 7] });

  // "hush": almost nothing. Two notes, a long way apart.
  part(8, 0, 'B4 . . . . . . . . . . . F#5 . . . . . . . . . . . E5 . . . D5 . . .', 7, 8);
  part(8, 1, 'B1 . . . . . . . . . . . . . . . G1 . . . . . . . . . . . . . . .', 1, 10);
  part(8, 2, 'F#3 . . . . . . . . . . . . . . . D3 . . . . . . . . . . . . . . .', 3, 10);
  part(9, 0, 'A4 . . . . . . . . . . . E5 . . . . . . . . . . . D5 . . . C#5 . . .', 7, 8);
  part(9, 1, 'A1 . . . . . . . . . . . . . . . F#1 . . . . . . . . . . . . . . .', 1, 10);
  part(9, 2, 'E3 . . . . . . . . . . . . . . . C#3 . . . . . . . . . . . . . . .', 3, 10);
  song(cart, 4, 'hush', { bpm: 76, order: [8, 9] });

  // "boss": fast, with a drum
  part(10, 0, 'A4 A4 . A4 C5 . A4 . E5 . D5 . C5 . B4 . A4 A4 . A4 C5 . A4 . F5 . E5 . D5 . C5 .', 9, 9);
  part(10, 1, x('A2 .', 6) + ' ' + x('G2 .', 2) + ' ' + x('F2 .', 6) + ' ' + x('G2 .', 2), 1, 12);
  part(10, 2, 'E4 . . E4 . . E4 . . E4 . . D4 . D4 . C4 . . C4 . . C4 . . C4 . . D4 . D4 .', 2, 7);
  part(11, 0, 'D5 D5 . D5 F5 . D5 . A5 . G5 . F5 . E5 . E5 E5 . E5 G#5 . E5 . B5 . A5 . G#5 . E5 .', 9, 9);
  part(11, 1, x('D2 .', 6) + ' ' + x('C2 .', 2) + ' ' + x('E2 .', 8), 1, 12);
  part(11, 2, 'A4 . . A4 . . A4 . . A4 . . G4 . G4 . B4 . . B4 . . B4 . . B4 . . G#4 . G#4 .', 2, 7);
  for (const p of [10, 11]) part(p, 3, 'C3 . C6 . C4 . C6 . C3 . C6 . C4 . C6 C6', 8, 8);
  song(cart, 5, 'boss', { bpm: 144, order: [10, 10, 11, 11] });

  // "spring": the water comes back. Bright, in C.
  part(12, 0, 'C5 . E5 . G5 . . . E5 . G5 . C6 . . . A5 . . G5 . . E5 . F5 . . E5 D5 . . .', 0, 11);
  part(12, 1, 'C2 . . . G2 . . . C2 . . . E2 . . . F2 . . . C2 . . . G1 . . . G2 . . .', 1, 11);
  part(12, 2, x('E4 G4 C5 G4', 4) + ' ' + x('F4 A4 C5 A4', 2) + ' ' + x('D4 G4 B4 G4', 2), 2, 7);
  part(13, 0, 'E5 . G5 . C6 . . . B5 . G5 . E5 . . . F5 . . A5 . . C6 . B5 . . G5 C6 . . .', 0, 11);
  part(13, 1, 'A1 . . . E2 . . . A1 . . . C2 . . . F1 . . . F2 . . . G1 . . . C2 . . .', 1, 11);
  part(13, 2, x('E4 A4 C5 A4', 4) + ' ' + x('F4 A4 C5 A4', 2) + ' ' + x('D4 G4 B4 G4', 1) + ' E4 G4 C5 G4', 2, 7);
  song(cart, 6, 'spring', { bpm: 112, order: [12, 13] });
}

function effects(cart) {
  const fx = (n, name, inst, speed, steps) => sfx(cart, n, name, { inst, speed, steps });
  fx(0, 'jump', 5, 2, [['C5', 8], ['E5', 9], ['G5', 7], ['C6', 4]]);
  fx(1, 'jump2', 5, 2, [['E5', 8], ['A5', 9], ['C6', 8], ['E6', 5]]);
  fx(2, 'land', 6, 2, [[8, 8], [4, 5], [2, 2]]);
  fx(3, 'dash', 4, 1, [[20, 6], [30, 8], [40, 9], [48, 8], [54, 6], [58, 3]]);
  fx(4, 'kick', 5, 2, [['G4', 9], ['D5', 9], ['G5', 6]]);
  fx(5, 'swing', 4, 1, [[52, 7], [44, 8], [36, 6], [28, 3]]);
  fx(6, 'hit', 6, 2, [[30, 13], [22, 11], [14, 8], [8, 4]]);
  fx(7, 'kill', 6, 2, [[34, 14], [26, 13], [18, 11], [12, 8], [6, 5], [2, 2]]);
  fx(8, 'pop', 5, 2, [['E5', 9], ['B5', 10], ['E6', 8]]);
  fx(9, 'hurt', 9, 3, [['E4', 13], ['C4', 12], ['G3', 10], ['E3', 6]]);
  fx(10, 'die', 0, 7, [['A4', 12], ['F4', 12], ['D4', 11], ['A3', 11], ['F3', 10], ['D3', 9], ['D3', 4]]);
  fx(11, 'heart', 7, 3, [['E5', 10], ['G5', 11], ['C6', 12], ['E6', 12], ['E6', 5]]);
  fx(12, 'charm', 7, 5, [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 12], ['E6', 13], ['G6', 12], ['C7', 11], ['C7', 6], ['C7', 3]]);
  fx(13, 'save', 7, 4, [['G5', 9], ['D6', 10], ['G6', 10], ['G6', 4]]);
  fx(14, 'door', 6, 3, [[10, 12], [14, 12], [8, 10], [5, 8], [3, 5]]);
  fx(15, 'lever', 5, 3, [['C4', 10], ['G4', 10]]);
  fx(16, 'break', 6, 2, [[40, 12], [28, 13], [20, 11], [12, 9], [6, 6], [3, 3]]);
  fx(17, 'pound', 6, 2, [[14, 15], [10, 15], [6, 13], [4, 11], [2, 8], [1, 4]]);
  fx(18, 'splash', 4, 2, [[44, 8], [36, 9], [28, 8], [20, 6], [14, 3]]);
  fx(19, 'tell', 9, 2, [['C5', 6], ['E5', 7], ['G5', 8], ['B5', 8]]);
  fx(20, 'spit', 9, 1, [['G5', 8], ['E5', 8], ['C5', 6], ['G4', 3]]);
  fx(21, 'roar', 1, 4, [['C3', 14], ['B2', 14], ['A2', 14], ['F2', 13], ['D2', 12], ['C2', 10], ['C2', 6]]);
  fx(22, 'boom', 6, 3, [[20, 15], [28, 15], [18, 14], [12, 13], [8, 11], [5, 9], [3, 6], [1, 3]]);
  fx(23, 'select', 5, 3, [['C5', 9], ['G5', 9]]);
  fx(24, 'move', 5, 2, [['G4', 7]]);
  fx(25, 'nope', 5, 3, [['E3', 10], ['C3', 10]]);
  fx(26, 'key', 7, 3, [['A5', 10], ['E6', 11], ['A6', 11], ['A6', 5]]);
  fx(27, 'win', 7, 6, [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 12], ['G5', 11], ['C6', 12], ['E6', 13], ['G6', 13], ['C7', 12], ['C7', 6]]);
  fx(28, 'pogo', 5, 2, [['A4', 9], ['E5', 10], ['A5', 7]]);
  fx(29, 'ting', 5, 1, [['E7', 8], ['B6', 7], ['E7', 4]]);
}

export function addSound(cart) {
  instruments(cart);
  songs(cart);
  effects(cart);
}
