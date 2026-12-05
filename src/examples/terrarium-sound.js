// =====================================================================
//  terrarium-sound.js: instruments, tunes and sound effects of "Moffhollow"
// ---------------------------------------------------------------------
//  The world is meant to be left running, so the music is slow, soft
//  and short of notes: three tunes (day, night, frost) that the game
//  swaps between by the hour and the season, plus a title tune.
//
//    channels 0-2   music only: tune, bass, plucked chords
//    channels 4-7   sound effects (the console shares them out)
//
//  Every moff sound is a short "pip" on the same instrument at a
//  different pitch, so a busy hollow sounds like one family of voices.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));
const TAU = Math.PI * 2;

export function addSound(cart) {
  cart.instruments.fill(null);
  instrument(cart, 0, 'kalimba', { type: 'wave', wave: wave((p) => 0.7 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 4)), d: 6, s: 2, r: 6, vol: 9 });
  instrument(cart, 1, 'bass', { type: 'wave', wave: wave((p) => 0.85 * Math.sin(p * TAU) + 0.15 * Math.sin(p * TAU * 2)), d: 6, s: 8, r: 4, vol: 10 });
  instrument(cart, 2, 'pad', { type: 'wave', wave: wave((p) => 0.6 * Math.sin(p * TAU) + 0.25 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 3)), a: 8, d: 8, s: 10, r: 9, vol: 6 });
  instrument(cart, 3, 'pip', { type: 'pulse', duty: 2, d: 3, s: 3, r: 2, vol: 8 });
  instrument(cart, 4, 'puff', { type: 'noise', d: 4, s: 0, r: 3, vol: 8 });
  instrument(cart, 5, 'chime', { type: 'wave', wave: wave((p) => 0.5 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.2 * Math.sin(p * TAU * 5)), d: 9, s: 2, r: 9, vol: 10 });

  const part = (p, ch, text, inst, vol) => pattern(cart, p, ch, text, { inst, vol });

  // "day": a strolling tune in C major, lots of space
  part(0, 0, 'E5 . . G5 . . C5 . . . D5 . E5 . . . G5 . . A5 . . E5 . . . D5 . C5 . . .', 0, 9);
  part(0, 1, 'C3 . . . . . . . G2 . . . . . . . A2 . . . . . . . F2 . . . G2 . . .', 1, 9);
  part(0, 2, 'C4 . G4 . E4 . G4 . B3 . G4 . D4 . G4 . A3 . E4 . C4 . E4 . F3 . C4 . G3 . D4 .', 3, 4);
  part(1, 0, 'C5 . . E5 . . G5 . . . F5 . E5 . D5 . C5 . . . . . A4 . . . B4 . C5 . . .', 0, 9);
  part(1, 1, 'F2 . . . . . . . C3 . . . . . . . A2 . . . . . . . G2 . . . . . . .', 1, 9);
  part(1, 2, 'F3 . C4 . A3 . C4 . C4 . G4 . E4 . G4 . A3 . E4 . C4 . E4 . G3 . D4 . B3 . D4 .', 3, 4);
  song(cart, 0, 'day', { bpm: 84, order: [0, 1, 0, 1] });

  // "night": the same shape, lower and slower, on the soft pad
  part(2, 0, 'A4 . . . . . C5 . . . . . E5 . . . D5 . . . . . B4 . . . . . A4 . . .', 5, 7);
  part(2, 1, 'A2 . . . . . . . . . . . . . . . G2 . . . . . . . . . . . . . . .', 2, 8);
  part(3, 0, 'F4 . . . . . A4 . . . . . C5 . . . B4 . . . . . G4 . . . . . E4 . . .', 5, 7);
  part(3, 1, 'F2 . . . . . . . . . . . . . . . E2 . . . . . . . . . . . . . . .', 2, 8);
  song(cart, 1, 'night', { bpm: 60, order: [2, 3] });

  // "frost": bare and bright
  part(4, 0, 'E5 . . . B4 . . . G4 . . . B4 . . . D5 . . . A4 . . . F#4 . . . A4 . . .', 5, 8);
  part(4, 1, 'E2 . . . . . . . . . . . . . . . D2 . . . . . . . . . . . . . . .', 1, 8);
  part(5, 0, 'C5 . . . G4 . . . E4 . . . G4 . . . B4 . . . F#4 . . . D#4 . . . B3 . . .', 5, 8);
  part(5, 1, 'C2 . . . . . . . . . . . . . . . B1 . . . . . . . . . . . . . . .', 1, 8);
  song(cart, 2, 'frost', { bpm: 66, order: [4, 5] });

  // "title": the day tune's first phrase with a fuller bass
  part(6, 0, 'G5 . E5 . C5 . . . A5 . G5 . E5 . . . F5 . D5 . B4 . . . G5 . . . . . . .', 0, 10);
  part(6, 1, 'C3 . . . G2 . . . A2 . . . E2 . . . F2 . . . D2 . . . G2 . . . . . . .', 1, 10);
  part(6, 2, 'C4 E4 G4 E4 C4 E4 G4 E4 A3 C4 E4 C4 A3 C4 E4 C4 F3 A3 C4 A3 D4 F4 A4 F4 G3 B3 D4 B3 G3 . . .', 3, 4);
  song(cart, 3, 'title', { bpm: 96, order: [6, 0, 6, 1] });

  const fx = (n, name, inst, speed, steps) => sfx(cart, n, name, { inst, speed, steps });
  fx(0, 'pip', 3, 2, [['E5', 9], ['G5', 6]]);                               // a moff, pleased
  fx(1, 'munch', 4, 2, [['C5', 8], ['C4', 0], ['A4', 7], ['C4', 0], ['C5', 6]]);
  fx(2, 'heart', 5, 3, [['E5', 9], ['A5', 9], ['C6', 7]]);
  fx(3, 'huff', 3, 2, [['D4', 9], ['A3', 8], ['D3', 6]]);
  fx(4, 'splash', 4, 2, [['G5', 9], ['C6', 8], ['E6', 6], ['G6', 3]]);
  fx(5, 'place', 3, 2, [['C4', 9], ['G4', 8], ['C5', 6]]);
  fx(6, 'poof', 4, 3, [['E4', 9], ['C4', 6], ['A3', 3]]);
  fx(7, 'no', 3, 3, [['E3', 9], ['C3', 9]]);
  fx(8, 'tool', 3, 1, [['A5', 6]]);
  fx(9, 'hatch', 5, 3, [['C5', 9], ['E5', 9], ['G5', 9], ['C6', 9], ['E6', 6]]);
  fx(10, 'discover', 5, 4, [['G4', 10], ['C5', 10], ['E5', 10], ['G5', 10], ['C6', 10], ['G5', 6], ['C6', 8]]);
  fx(11, 'sad', 5, 6, [['E5', 8], ['D5', 7], ['B4', 6], ['A4', 5]]);
  fx(12, 'boing', 3, 2, [['C4', 9], ['G4', 8], ['E5', 7], ['C5', 4]]);
  fx(13, 'star', 5, 2, [['C6', 8], ['A5', 6], ['E5', 4]]);
  fx(14, 'honk', 3, 4, [['C3', 12], ['B2', 12], ['C3', 10]]);
  fx(15, 'sing', 5, 3, [['C5', 9], ['E5', 9], ['G5', 9], ['B5', 9], ['D6', 7]]);
  fx(16, 'gust', 4, 3, [['C4', 4], ['E4', 7], ['G4', 9], ['E4', 6], ['C4', 3]]);
  fx(17, 'nip', 3, 2, [['A5', 11], ['F5', 9], ['C5', 7]]);
  fx(18, 'pick', 3, 2, [['G4', 8], ['D5', 8]]);
}
