// =====================================================================
//  skyfire-sound.js: instruments, tunes and sound effects of "Emberwing"
// ---------------------------------------------------------------------
//  A shoot-'em-up is the noisiest kind of game there is: you fire ten
//  times a second and things pop all the time. Two rules keep it tidy:
//
//    channels 0-3   music only: tune, bass, chords, drums
//    channel 7      your own shots (the most frequent sound, kept quiet)
//    channel 6      small ticks: a shot landing, a graze, a menu move
//    channel 5      thumps: pops, explosions, getting hit, the bomb
//    channel 4      bright blips: pickups, medals, the warning chirp
//
//  Effects never touch channels 0-3, so the tune never drops a note,
//  and each KIND of sound has a channel of its own, so a kill (thump)
//  and its medal (blip) are heard together instead of cutting each
//  other off.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

// a wavetable from a formula: fn gets 0-1 around one cycle and returns -1 to 1
const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));
const TAU = Math.PI * 2;

function instruments(cart) {
  cart.instruments.fill(null);
  instrument(cart, 0, 'lead', { type: 'pulse', duty: 1, d: 5, s: 8, r: 3, vol: 9, vib: 2 });
  instrument(cart, 1, 'bass', { type: 'wave', wave: wave((p) => 0.8 * Math.sin(p * TAU) + 0.2 * Math.sin(p * TAU * 2)), d: 4, s: 10, r: 2, vol: 12 });
  instrument(cart, 2, 'pluck', { type: 'pulse', duty: 2, d: 3, s: 0, r: 2, vol: 6 });
  instrument(cart, 3, 'pad', { type: 'wave', wave: wave((p) => 0.6 * Math.sin(p * TAU) + 0.25 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 3)), a: 6, d: 8, s: 11, r: 8, vol: 7 });
  instrument(cart, 4, 'hat', { type: 'noise', d: 1, s: 0, r: 1, vol: 5 });
  instrument(cart, 5, 'drum', { type: 'noise', d: 3, s: 0, r: 2, vol: 10 });
  instrument(cart, 6, 'blip', { type: 'pulse', duty: 2, d: 3, s: 5, r: 2, vol: 10 });
  instrument(cart, 7, 'zap', { type: 'pulse', duty: 0, d: 2, s: 6, r: 1, vol: 6 });
  instrument(cart, 8, 'thump', { type: 'noise', d: 5, s: 0, r: 3, vol: 13 });
  instrument(cart, 9, 'bell', { type: 'wave', wave: wave((p) => 0.5 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.2 * Math.sin(p * TAU * 5)), d: 9, s: 2, r: 9, vol: 11 });
}

function songs(cart) {
  const part = (p, ch, text, inst, vol) => pattern(cart, p, ch, text, { inst, vol });
  const x = (text, n) => new Array(n).fill(text).join(' ');
  const BEAT = 'C3 . C6 . C4 . C6 . C3 . C6 C6 C4 . C6 .';

  // "hearth" (title, ending): bells over a pad, in F major
  part(0, 0, 'F4 . . . C5 . . . A4 . . . . . G4 . E4 . . . C5 . . . G4 . . . . . . .', 9, 10);
  part(0, 1, 'F2 . . . . . . . . . . . . . . . C2 . . . . . . . . . . . . . . .', 1, 9);
  part(0, 2, 'A3 . . . . . . . . . . . . . . . G3 . . . . . . . . . . . . . . .', 3, 9);
  part(1, 0, 'D4 . . . A4 . . . F4 . . . . . E4 . C4 . . . G4 . . . E4 . . . C5 . . .', 9, 10);
  part(1, 1, 'D2 . . . . . . . . . . . . . . . C2 . . . . . . . . . . . . . . .', 1, 9);
  part(1, 2, 'F3 . . . . . . . . . . . . . . . E3 . . . . . . . . . . . . . . .', 3, 9);
  song(cart, 0, 'hearth', { bpm: 84, order: [0, 1] });

  // "dusk" (stage 1): bright and steady, in C major
  part(2, 0, 'E5 . G5 . C6 . . B5 . A5 . G5 . . E5 . F5 . A5 . C6 . . B5 . A5 . F5 . . . .', 0, 10);
  part(2, 1, x('C2 . C3 C2', 4) + ' ' + x('F2 . F3 F2', 4), 1, 11);
  part(2, 2, x('E4 G4 C5 G4', 4) + ' ' + x('F4 A4 C5 A4', 4), 2, 6);
  part(3, 0, 'D5 . F5 . A5 . . G5 . F5 . D5 . . B4 . G5 . B5 . D6 . . C6 . B5 . G5 . . . .', 0, 10);
  part(3, 1, x('D2 . D3 D2', 4) + ' ' + x('G2 . G3 G2', 4), 1, 11);
  part(3, 2, x('D4 F4 A4 F4', 4) + ' ' + x('D4 G4 B4 G4', 4), 2, 6);
  for (const p of [2, 3]) part(p, 3, BEAT, 5, 7);
  song(cart, 1, 'dusk', { bpm: 132, order: [2, 3] });

  // "canyon" (stage 2): rolling, in A minor
  part(4, 0, 'A4 . C5 . E5 . A5 . . . G5 . E5 . C5 . F5 . . . E5 . D5 . C5 . . . B4 . . .', 0, 10);
  part(4, 1, x('A2 A2 . A3', 4) + ' ' + x('F2 F2 . F3', 4), 1, 11);
  part(4, 2, x('A3 E4 A4 C5', 4) + ' ' + x('F3 C4 F4 A4', 4), 2, 6);
  part(5, 0, 'G4 . B4 . D5 . G5 . . . F5 . D5 . B4 . E5 . . . G#5 . B5 . E5 . . . . . . .', 0, 10);
  part(5, 1, x('G2 G2 . G3', 4) + ' ' + x('E2 E2 . E3', 4), 1, 11);
  part(5, 2, x('G3 D4 G4 B4', 4) + ' ' + x('E3 B3 E4 G#4', 4), 2, 6);
  for (const p of [4, 5]) part(p, 3, BEAT, 5, 7);
  song(cart, 2, 'canyon', { bpm: 138, order: [4, 5] });

  // "eye" (stage 3): urgent, in D minor
  part(6, 0, 'D5 . . F5 . . A5 . D6 . . C6 . . A5 . Bb5 . . A5 . . F5 . G5 . . F5 . . E5 .', 0, 10);
  part(6, 1, x('D2 . D2 D3', 4) + ' ' + x('Bb1 . Bb1 Bb2', 2) + ' ' + x('C2 . C2 C3', 2), 1, 12);
  part(6, 2, x('D4 A4 D5 A4', 4) + ' ' + x('Bb3 F4 Bb4 F4', 2) + ' ' + x('C4 G4 C5 G4', 2), 2, 6);
  part(7, 0, 'F5 . . A5 . . C6 . F6 . . E6 . . C6 . A5 . . C#6 . . E6 . A5 . . . . . . .', 0, 10);
  part(7, 1, x('F2 . F2 F3', 4) + ' ' + x('A1 . A1 A2', 4), 1, 12);
  part(7, 2, x('F4 A4 C5 A4', 4) + ' ' + x('A3 C#4 E4 C#4', 4), 2, 6);
  for (const p of [6, 7]) part(p, 3, 'C3 . C6 C6 C4 . C6 . C3 C3 C6 . C4 . C6 C6', 5, 8);
  song(cart, 3, 'eye', { bpm: 146, order: [6, 7] });

  // "boss": a pounding bass and a tune that keeps climbing
  part(8, 0, 'E4 E4 . E4 G4 . E4 . B4 . A4 . G4 . F#4 . E4 E4 . E4 G4 . E4 . C5 . B4 . A4 . G4 .', 0, 11);
  part(8, 1, x('E2 . E2 .', 3) + ' D2 . D2 . ' + x('C2 . C2 .', 3) + ' D2 . D2 .', 1, 12);
  part(8, 2, 'B3 . . B3 . . B3 . . B3 . . A3 . A3 . G3 . . G3 . . G3 . . G3 . . A3 . A3 .', 2, 7);
  part(9, 0, 'A4 A4 . A4 C5 . A4 . E5 . D5 . C5 . B4 . B4 B4 . B4 D#5 . B4 . F#5 . E5 . D#5 . B4 .', 0, 11);
  part(9, 1, x('A2 . A2 .', 3) + ' G2 . G2 . ' + x('B1 . B1 .', 4), 1, 12);
  part(9, 2, 'E4 . . E4 . . E4 . . E4 . . D4 . D4 . F#4 . . F#4 . . F#4 . . F#4 . . D#4 . D#4 .', 2, 7);
  for (const p of [8, 9]) part(p, 3, 'C3 . C6 . C4 . C6 C3 C3 . C6 . C4 . C6 C6', 5, 9);
  song(cart, 4, 'boss', { bpm: 150, order: [8, 8, 9, 9] });
}

function effects(cart) {
  // each step is [note, loudness 0-15]; speed is how many frames one step lasts
  const fx = (n, name, inst, speed, steps) => sfx(cart, n, name, { inst, speed, steps });
  fx(0, 'shot', 7, 1, [['A5', 5], ['E5', 4], ['A4', 2]]);
  fx(1, 'hit', 4, 1, [[40, 8], [30, 5], [22, 3]]);
  fx(2, 'pop', 8, 2, [[34, 12], [26, 11], [18, 9], [10, 6], [4, 3]]);
  fx(3, 'boom', 8, 3, [[30, 15], [36, 15], [24, 14], [16, 12], [10, 10], [6, 8], [3, 5], [1, 3]]);
  fx(4, 'graze', 4, 1, [[60, 7], [56, 4]]);
  fx(5, 'power', 6, 3, [['C5', 10], ['E5', 10], ['G5', 11], ['C6', 11], ['C6', 5]]);
  fx(6, 'medal', 6, 2, [['B5', 9], ['E6', 10], ['E6', 4]]);
  fx(7, 'weapon', 9, 3, [['G5', 11], ['B5', 11], ['D6', 12], ['G6', 12], ['G6', 5]]);
  fx(8, 'bomb', 8, 4, [[12, 15], [20, 15], [28, 15], [36, 14], [30, 13], [22, 12], [14, 10], [8, 8], [4, 6], [2, 4], [1, 2]]);
  fx(9, 'hurt', 8, 3, [[26, 15], [20, 14], [14, 12], [9, 10], [5, 7], [2, 4]]);
  fx(10, 'tell', 7, 2, [['C5', 6], ['E5', 7], ['G5', 8], ['B5', 8]]);
  fx(11, 'extend', 9, 4, [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 12], ['E6', 13], ['G6', 12], ['C7', 10], ['C7', 5]]);
  fx(12, 'blip', 6, 3, [['C5', 9], ['G5', 9]]);
  fx(13, 'ok', 6, 3, [['G5', 10], ['C6', 11], ['C6', 5]]);
  fx(14, 'roar', 1, 4, [['C3', 14], ['B2', 14], ['A2', 14], ['F2', 13], ['D2', 12], ['C2', 10], ['C2', 6]]);
  fx(15, 'clear', 9, 5, [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 12], ['G5', 11], ['C6', 12], ['E6', 13], ['G6', 13], ['C7', 12], ['C7', 6]]);
  fx(16, 'over', 0, 7, [['A4', 12], ['F4', 12], ['D4', 11], ['A3', 11], ['F3', 10], ['D3', 9], ['D3', 4]]);
  fx(17, 'phase', 8, 3, [[40, 14], [30, 14], [20, 13], [30, 12], [20, 10], [10, 8], [4, 5]]);
  fx(18, 'cancel', 6, 1, [['E7', 6], ['B6', 5], ['E7', 3]]);
}

/** Put all the sound of the game into the project. */
export function addSound(cart) {
  instruments(cart);
  songs(cart);
  effects(cart);
}
