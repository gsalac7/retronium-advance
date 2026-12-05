// =====================================================================
//  skirmish-sound.js: instruments, tunes and sound effects of "Reedmarch"
// ---------------------------------------------------------------------
//  The rule that keeps a turn-based game sounding tidy:
//
//    channels 0-3   music only: tune, bass, plucked chords, a soft drum
//    channel 7      footsteps (there are a lot of them)
//    channel 6      the menus: tick, pick, back, nope
//    channel 5      blows: hit, crit, miss, die
//    channel 4      good and bad news: heal, level up, banners, win, lose
//
//  Effects never use channels 0-3, so a long enemy phase never knocks a
//  hole in the tune.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));
const TAU = Math.PI * 2;

function instruments(cart) {
  cart.instruments.fill(null);
  instrument(cart, 0, 'flute', { type: 'wave', wave: wave((p) => 0.8 * Math.sin(p * TAU) + 0.2 * Math.sin(p * TAU * 2)), a: 2, d: 6, s: 9, r: 5, vol: 10, vib: 2 });
  instrument(cart, 1, 'bass', { type: 'wave', wave: wave((p) => 0.7 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 3)), d: 5, s: 9, r: 3, vol: 12 });
  instrument(cart, 2, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 7 });
  instrument(cart, 3, 'drum', { type: 'noise', d: 2, s: 0, r: 1, vol: 7 });
  instrument(cart, 4, 'blip', { type: 'pulse', duty: 2, d: 3, s: 4, r: 2, vol: 9 });
  instrument(cart, 5, 'thump', { type: 'noise', d: 5, s: 0, r: 3, vol: 13 });
  instrument(cart, 6, 'bell', { type: 'wave', wave: wave((p) => 0.5 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.2 * Math.sin(p * TAU * 5)), d: 9, s: 2, r: 8, vol: 11 });
  instrument(cart, 7, 'horn', { type: 'pulse', duty: 2, a: 1, d: 5, s: 8, r: 4, vol: 8 });
}

function songs(cart) {
  const part = (p, ch, text, inst, vol) => pattern(cart, p, ch, text, { inst, vol });
  const x = (text, n) => new Array(n).fill(text).join(' ');

  // "title": slow and open, in D major, like water going by
  part(0, 0, 'F#4 . . . A4 . . . D5 . . . . . C#5 . B4 . . . . . A4 . F#4 . . . . . . .', 0, 10);
  part(0, 1, 'D2 . . . . . . . A2 . . . . . . . G2 . . . . . . . D2 . . . . . . .', 1, 10);
  part(0, 2, x('D4 . A4 . F#4 . A4 .', 2) + ' ' + x('G3 . D4 . B3 . D4 .', 2), 2, 6);
  part(1, 0, 'E4 . . . G4 . . . B4 . . . . . A4 . G4 . . . F#4 . E4 . D4 . . . . . . .', 0, 10);
  part(1, 1, 'E2 . . . . . . . G2 . . . . . . . A2 . . . . . . . D2 . . . . . . .', 1, 10);
  part(1, 2, x('E4 . B4 . G4 . B4 .', 2) + ' ' + x('A3 . E4 . C#4 . E4 .', 2), 2, 6);
  song(cart, 0, 'title', { bpm: 84, order: [0, 1] });

  // "march": the battle tune. A steady drum, a tune in A minor that climbs
  part(2, 0, 'A4 . A4 B4 C5 . A4 . E5 . . D5 C5 . B4 . A4 . A4 B4 C5 . E5 . D5 . . C5 B4 . . .', 7, 9);
  part(2, 1, x('A2 . . A2 . . E2 .', 2) + ' ' + x('F2 . . F2 . . G2 .', 2), 1, 11);
  part(2, 2, x('. . E4 . . . E4 .', 2) + ' ' + x('. . C4 . . . D4 .', 2), 2, 6);
  part(3, 0, 'C5 . C5 D5 E5 . C5 . G5 . . F5 E5 . D5 . E5 . D5 C5 B4 . G#4 . A4 . . . . . . .', 7, 9);
  part(3, 1, x('C3 . . C3 . . G2 .', 2) + ' ' + x('E2 . . E2 . . A2 .', 2), 1, 11);
  part(3, 2, x('. . G4 . . . G4 .', 2) + ' ' + x('. . B3 . . . C4 .', 2), 2, 6);
  for (const p of [2, 3]) part(p, 3, 'C3 . . C5 C3 . C5 .', 3, 6);
  song(cart, 1, 'march', { bpm: 112, order: [2, 2, 3, 3] });

  // "fen": for the fog. Sparse, with long gaps
  part(4, 0, 'E4 . . . . . . . G4 . . . F#4 . . . . . . . B3 . . . . . . . . . . .', 0, 9);
  part(4, 1, 'E2 . . . . . . . . . . . . . . . C2 . . . . . . . . . . . B1 . . .', 1, 11);
  part(4, 2, '. . . . B4 . . . . . . . . . E5 . . . . . G4 . . . . . . . . . D5 .', 6, 6);
  part(5, 0, 'A4 . . . . . . . G4 . . . E4 . . . . . . . F#4 . . . . . . . . . . .', 0, 9);
  part(5, 1, 'A1 . . . . . . . . . . . . . . . B1 . . . . . . . . . . . E2 . . .', 1, 11);
  part(5, 2, '. . . . E5 . . . . . . . . . C5 . . . . . B4 . . . . . . . . . . .', 6, 6);
  for (const p of [4, 5]) part(p, 3, 'C3 . . . . . . . . . . . C3 . . .', 3, 4);
  song(cart, 2, 'fen', { bpm: 92, order: [4, 5] });

  // "keep": the last battle. Faster, lower, a drum on every beat
  part(6, 0, 'D4 D4 . F4 . D4 A4 . G4 . F4 . E4 . . . D4 D4 . F4 . A4 C5 . Bb4 . A4 . G4 . . .', 7, 10);
  part(6, 1, x('D2 . D2 .', 4) + ' ' + x('Bb1 . Bb1 .', 2) + ' ' + x('C2 . C2 .', 2), 1, 12);
  part(6, 2, x('. A3 . A3', 4) + ' ' + x('. F3 . F3', 2) + ' ' + x('. G3 . G3', 2), 2, 6);
  part(7, 0, 'F4 F4 . A4 . F4 C5 . Bb4 . A4 . G4 . . . A4 . G4 F4 E4 . C#4 . D4 . . . . . . .', 7, 10);
  part(7, 1, x('F2 . F2 .', 4) + ' ' + x('A1 . A1 .', 2) + ' ' + x('D2 . D2 .', 2), 1, 12);
  part(7, 2, x('. C4 . C4', 4) + ' ' + x('. E3 . E3', 2) + ' ' + x('. A3 . A3', 2), 2, 6);
  for (const p of [6, 7]) part(p, 3, 'C3 . C5 . C3 C3 C5 .', 3, 7);
  song(cart, 3, 'keep', { bpm: 126, order: [6, 6, 7, 7] });
}

function effects(cart) {
  // each step is [note, loudness 0-15]; speed is how many frames one step lasts
  const fx = (n, name, inst, speed, steps) => sfx(cart, n, name, { inst, speed, steps });
  fx(0, 'tick', 4, 2, [['E5', 6]]);
  fx(1, 'pick', 4, 2, [['C5', 8], ['G5', 9]]);
  fx(2, 'back', 4, 2, [['G4', 7], ['D4', 6]]);
  fx(3, 'nope', 4, 3, [['E3', 9], ['C3', 9]]);
  fx(4, 'step', 3, 1, [[22, 5], [14, 3]]);
  fx(5, 'hit', 5, 2, [[34, 13], [24, 11], [14, 8], [6, 4]]);
  fx(6, 'crit', 5, 2, [[44, 15], [36, 15], [26, 14], [18, 12], [10, 9], [5, 6], [2, 3]]);
  fx(7, 'miss', 3, 1, [[50, 4], [44, 5], [38, 5], [32, 4], [26, 2]]);
  fx(8, 'die', 4, 4, [['E4', 10], ['C4', 9], ['A3', 8], ['F3', 6], ['D3', 4]]);
  fx(9, 'heal', 6, 3, [['C5', 9], ['E5', 10], ['G5', 11], ['C6', 9]]);
  fx(10, 'word', 4, 3, [['G5', 9], ['B5', 9], ['D6', 8]]);
  fx(11, 'spawn', 7, 3, [['E3', 10], ['E3', 0], ['E3', 10], ['B3', 9]]);
  fx(12, 'yours', 6, 4, [['D5', 10], ['A5', 11], ['D6', 10], ['D6', 4]]);
  fx(13, 'theirs', 7, 4, [['D3', 11], ['F3', 11], ['D3', 10], ['D3', 4]]);
  fx(14, 'level', 6, 4, [['C5', 10], ['E5', 10], ['G5', 11], ['C6', 12], ['E6', 12], ['G6', 11], ['C7', 8]]);
  fx(15, 'win', 6, 6, [['G4', 11], ['C5', 11], ['E5', 12], ['G5', 12], ['E5', 11], ['G5', 12], ['C6', 13], ['C6', 6]]);
  fx(16, 'lose', 0, 7, [['A4', 11], ['F4', 11], ['D4', 10], ['A3', 10], ['F3', 9], ['D3', 7], ['D3', 3]]);
}

/** Put all the sound of the game into the project. */
export function addSound(cart) {
  instruments(cart);
  songs(cart);
  effects(cart);
}
