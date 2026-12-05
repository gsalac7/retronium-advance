// =====================================================================
//  hollowlight-sound.js: instruments, tunes and sound effects of "Hollowlight"
// ---------------------------------------------------------------------
//  The rule that keeps the game sounding tidy:
//
//    channels 0-3   music only: bell tune, bass, plucked chords, ticking
//    channel 7      the player's own spark (it fires several times a second)
//    channel 6      sparks landing, shields pinging, doors, menus
//    channel 5      thumps: something popped, something exploded, you got hurt
//    channel 4      bright blips: coins, pickups, the rising "kill" note
//
//  Because effects never use channels 0-3, a busy fight never knocks a
//  hole in the tune. And because each KIND of sound has its own channel,
//  a kill is always two sounds at once (a thump and a blip): that
//  layering is most of why it feels punchy.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

// a wavetable from a formula: fn gets 0-1 around one cycle and returns -1 to 1
const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));
const TAU = Math.PI * 2;

function instruments(cart) {
  cart.instruments.fill(null);
  instrument(cart, 0, 'bell', { type: 'wave', wave: wave((p) => 0.6 * Math.sin(p * TAU) + 0.4 * Math.sin(p * TAU * 3)), d: 7, s: 3, r: 7, vol: 10 });
  instrument(cart, 1, 'bass', { type: 'wave', wave: wave((p) => 0.8 * Math.sin(p * TAU) + 0.2 * Math.sin(p * TAU * 2)), d: 5, s: 10, r: 3, vol: 12 });
  instrument(cart, 2, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 7 });
  instrument(cart, 3, 'pad', { type: 'wave', wave: wave((p) => 0.6 * Math.sin(p * TAU) + 0.25 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 3)), a: 7, d: 8, s: 11, r: 8, vol: 7 });
  instrument(cart, 4, 'tick', { type: 'noise', d: 1, s: 0, r: 1, vol: 6 });
  instrument(cart, 5, 'blip', { type: 'pulse', duty: 2, d: 3, s: 5, r: 2, vol: 10 });
  instrument(cart, 6, 'thump', { type: 'noise', d: 5, s: 0, r: 3, vol: 13 });
  instrument(cart, 7, 'zap', { type: 'pulse', duty: 0, d: 2, s: 7, r: 1, vol: 9 });
  instrument(cart, 8, 'chime', { type: 'wave', wave: wave((p) => 0.5 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.2 * Math.sin(p * TAU * 5)), d: 9, s: 2, r: 9, vol: 11 });
  instrument(cart, 9, 'drum', { type: 'noise', d: 3, s: 0, r: 2, vol: 10 });
  // for the title theme: a bright brass lead that swells a little, and a soft horn under it
  instrument(cart, 10, 'brass', { type: 'pulse', duty: 2, a: 1, d: 5, s: 11, r: 4, vol: 12, vib: 2 });
  instrument(cart, 11, 'horn', { type: 'wave', wave: wave((p) => 0.55 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 4)), a: 4, d: 7, s: 10, r: 6, vol: 8 });
}

function songs(cart) {
  const part = (p, ch, text, inst, vol) => pattern(cart, p, ch, text, { inst, vol });
  const x = (text, n) => new Array(n).fill(text).join(' ');
  const TICK = '. . . . C6 . . . . . . . C6 . . .';

  // "loft" (floor 1): a slow, curious tune in A minor
  part(0, 0, 'A4 . . C5 . . E5 . . . D5 . C5 . B4 . A4 . . C5 . . F5 . . . E5 . D5 . C5 .', 0, 10);
  part(0, 1, 'A2 . . . . . A2 . E2 . . . . . . . F2 . . . . . F2 . C3 . . . . . . .', 1, 11);
  part(0, 2, 'A3 . E4 . A4 . E4 . A3 . E4 . A4 . E4 . F3 . C4 . F4 . C4 . F3 . C4 . F4 . C4 .', 2, 7);
  part(1, 0, 'D5 . . F5 . . A5 . . . G5 . F5 . E5 . E5 . . G#5 . . B5 . . . A5 . G#5 . E5 .', 0, 10);
  part(1, 1, 'D2 . . . . . D2 . A2 . . . . . . . E2 . . . . . E2 . B2 . . . . . . .', 1, 11);
  part(1, 2, 'D3 . A3 . D4 . A3 . D3 . A3 . D4 . A3 . E3 . B3 . E4 . B3 . E3 . B3 . E4 . B3 .', 2, 7);
  for (const p of [0, 1]) part(p, 3, TICK, 4, 6);
  song(cart, 0, 'loft', { bpm: 100, order: [0, 1] });

  // "gears" (floor 2): tick-tock all the way through, in D minor
  part(2, 0, 'D5 . F5 . A5 . . . G5 . F5 . E5 . . . D5 . F5 . Bb5 . . . A5 . G5 . F5 . . .', 0, 10);
  part(2, 1, x('D2 . D3 .', 4) + ' ' + x('Bb1 . Bb2 .', 4), 1, 11);
  part(2, 2, 'A4 . . D5 . . A4 . . D5 . . A4 . D5 . Bb4 . . D5 . . Bb4 . . D5 . . Bb4 . D5 .', 2, 7);
  part(3, 0, 'C5 . E5 . G5 . . . F5 . E5 . D5 . . . A4 . C#5 . E5 . . . G5 . E5 . C#5 . . .', 0, 10);
  part(3, 1, x('C2 . C3 .', 4) + ' ' + x('A1 . A2 .', 4), 1, 11);
  part(3, 2, 'G4 . . C5 . . G4 . . C5 . . G4 . C5 . A4 . . C#5 . . A4 . . C#5 . . A4 . C#5 .', 2, 7);
  for (const p of [2, 3]) part(p, 3, 'C6 . C5 . C6 . C5 .', 4, 6);
  song(cart, 1, 'gears', { bpm: 116, order: [2, 3] });

  // "vault" (floor 3): slow and wide, in E minor
  part(4, 0, 'E5 . . . . . G5 . F#5 . . . . . B4 . . . . . . . . . E5 . . . D5 . . .', 0, 10);
  part(4, 1, 'E2 . . . . . . . . . . . B2 . . . C2 . . . . . . . . . . . G2 . . .', 1, 11);
  part(4, 2, x('E3 B3 E4 G4 B4 G4 E4 B3', 2) + ' ' + x('C3 G3 C4 E4 G4 E4 C4 G3', 2), 2, 6);
  part(5, 0, 'C5 . . . . . E5 . D5 . . . . . A4 . . . . . . . . . B4 . . . D#5 . . .', 0, 10);
  part(5, 1, 'A2 . . . . . . . . . . . E2 . . . B2 . . . . . . . . . . . F#2 . . .', 1, 11);
  part(5, 2, x('A2 E3 A3 C4 E4 C4 A3 E3', 2) + ' ' + x('B2 F#3 B3 D#4 F#4 D#4 B3 F#3', 2), 2, 6);
  for (const p of [4, 5]) part(p, 3, '. . . . . . . . C6 . . . . . . .', 4, 5);
  song(cart, 2, 'vault', { bpm: 96, order: [4, 5] });

  // "boss": faster, with a drum on the noise channel
  part(6, 0, 'A4 A4 . A4 C5 . A4 . E5 . D5 . C5 . B4 . A4 A4 . A4 C5 . A4 . F5 . E5 . D5 . C5 .', 0, 11);
  part(6, 1, x('A2 .', 6) + ' ' + x('G2 .', 2) + ' ' + x('F2 .', 6) + ' ' + x('G2 .', 2), 1, 12);
  part(6, 2, 'E4 . . E4 . . E4 . . E4 . . D4 . D4 . C4 . . C4 . . C4 . . C4 . . D4 . D4 .', 2, 8);
  part(7, 0, 'D5 D5 . D5 F5 . D5 . A5 . G5 . F5 . E5 . E5 E5 . E5 G#5 . E5 . B5 . A5 . G#5 . E5 .', 0, 11);
  part(7, 1, x('D2 .', 6) + ' ' + x('C2 .', 2) + ' ' + x('E2 .', 8), 1, 12);
  part(7, 2, 'A4 . . A4 . . A4 . . A4 . . G4 . G4 . B4 . . B4 . . B4 . . B4 . . G#4 . G#4 .', 2, 8);
  for (const p of [6, 7]) part(p, 3, 'C3 . C6 . C4 . C6 . C3 . C6 . C4 . C6 C6', 9, 8);
  song(cart, 3, 'boss', { bpm: 140, order: [6, 6, 7, 7] });

  // "hour" (the last floor): a low drone that keeps starting and stopping
  part(8, 0, 'D5 . . . A4 . . . F5 . . . E5 . . . D5 . . . A4 . . . G#4 . . . . . . .', 0, 10);
  part(8, 1, 'D2 . . D2 . . D2 . . . D2 . . . . . D2 . . D2 . . D2 . . . C#2 . . . . .', 1, 12);
  part(8, 2, x('D4 A4 D5 A4', 4) + ' ' + x('D4 G#4 D5 G#4', 4), 2, 6);
  part(9, 0, 'F5 . . . D5 . . . A5 . . . G5 . . . F5 . . . E5 . . . C#5 . . . . . . .', 0, 10);
  part(9, 1, 'Bb1 . . Bb1 . . Bb1 . . . Bb1 . . . . . A1 . . A1 . . A1 . . . A1 . . . . .', 1, 12);
  part(9, 2, x('D4 F4 Bb4 F4', 4) + ' ' + x('C#4 E4 A4 E4', 4), 2, 6);
  for (const p of [8, 9]) part(p, 3, 'C6 . . . C6 . C6 .', 4, 6);
  song(cart, 4, 'hour', { bpm: 108, order: [8, 9] });

  // "still": bells over a soft pad, for the title, the summary and the ending
  part(10, 0, 'A4 . . . E5 . . . C5 . . . . . . . G4 . . . D5 . . . B4 . . . . . . .', 8, 10);
  part(10, 1, 'A2 . . . . . . . . . . . . . . . G2 . . . . . . . . . . . . . . .', 1, 9);
  part(10, 2, 'E4 . . . . . . . . . . . . . . . D4 . . . . . . . . . . . . . . .', 3, 9);
  part(11, 0, 'F4 . . . C5 . . . A4 . . . . . . . E4 . . . B4 . . . G#4 . . . . . . .', 8, 10);
  part(11, 1, 'F2 . . . . . . . . . . . . . . . E2 . . . . . . . . . . . . . . .', 1, 9);
  part(11, 2, 'C4 . . . . . . . . . . . . . . . B3 . . . . . . . . . . . . . . .', 3, 9);
  song(cart, 5, 'still', { bpm: 80, order: [10, 11] });

  // "theme": the title screen. Grand, but something you can hum on the way down the stairs.
  // D minor, the big-film chords i - bVI - bIII - bVII (Dm Bb F C). The whole tune grows from
  // one bar: a pickup that leaps up a fourth, two steps up, and a fall back ("da-DAA da-DAAA da-da").
  //   12  A   the motif on Dm, then its echo on Bb
  //   13  A   the motif a third higher on F; it stops on C, a question
  //   14  A'  the motif on Gm, then an A major chord that pulls hard back home (the answer)
  //   15  B   long notes climbing over Bb and C, the horn and drums push
  //   16  B   the top note of the whole tune (D6) once, then A major back to the start
  // Channels: 0 brass lead, 1 bass jumping octaves, 2 plucked chords (A) or horn (B), 3 drums.
  const arp = (a, b, c) => x(`${a} ${b} ${c} ${b}`, 4);
  const oct = (lo, hi) => x(`${lo} . ${hi} .`, 4);
  const BEAT = 'C3 . . . C5 . . . C3 . C3 . C5 . . .';
  const DRIVE = 'C3 . C3 . C5 . . . C3 . C3 . C5 . C5 .';
  part(12, 0, 'A4 . . D5 . . E5 . F5 . . . E5 . D5 . F5 . . D5 . . Bb4 . C5 . . . D5 . . .', 10, 12);
  part(13, 0, 'C5 . . F5 . . G5 . A5 . . . G5 . F5 . E5 . . . . . . . G5 . . . E5 . . .', 10, 12);
  part(14, 0, 'D5 . . G5 . . A5 . Bb5 . . . A5 . G5 . E5 . . F5 . . E5 . C#5 . . . A4 . . .', 10, 12);
  part(15, 0, 'D5 . . . F5 . . . Bb5 . . . A5 . G5 . G5 . . . E5 . . . C6 . . . Bb5 . A5 .', 10, 12);
  part(16, 0, 'A5 . . . . . F5 . D6 . . . . . . . C#6 . . . A5 . . . E5 . . . C#5 . . .', 10, 12);
  part(12, 1, oct('D2', 'D3') + ' ' + oct('Bb1', 'Bb2'), 1, 11);
  part(13, 1, oct('F2', 'F3') + ' ' + oct('C2', 'C3'), 1, 11);
  part(14, 1, oct('G1', 'G2') + ' ' + oct('A1', 'A2'), 1, 11);
  part(15, 1, oct('Bb1', 'Bb2') + ' ' + oct('C2', 'C3'), 1, 11);
  part(16, 1, oct('D2', 'D3') + ' ' + oct('A1', 'A2'), 1, 11);
  part(12, 2, arp('D4', 'F4', 'A4') + ' ' + arp('D4', 'F4', 'Bb4'), 2, 6);
  part(13, 2, arp('C4', 'F4', 'A4') + ' ' + arp('C4', 'E4', 'G4'), 2, 6);
  part(14, 2, arp('D4', 'G4', 'Bb4') + ' ' + arp('C#4', 'E4', 'A4'), 2, 6);
  part(15, 2, 'D4 . . . . . . . F4 . . . . . . . E4 . . . . . . . G4 . . . . . . .', 11, 8);
  part(16, 2, 'F4 . . . . . . . A4 . . . . . . . E4 . . . . . . . C#5 . . . . . . .', 11, 8);
  for (const p of [12, 13]) part(p, 3, BEAT + ' ' + BEAT, 9, 8);
  part(14, 3, BEAT + ' C3 . . . C5 . . . C5 . C5 . C5 C5 C5 C5', 9, 8);    // a roll into the B part
  part(15, 3, DRIVE + ' ' + DRIVE, 9, 8);
  part(16, 3, DRIVE + ' C3 . . . C5 . . . C5 C5 C5 C5 C5 C5 C5 C5', 9, 8); // and back to the top
  song(cart, 6, 'theme', { bpm: 120, order: [12, 13, 12, 14, 15, 16] });
}

function effects(cart) {
  // each step is [note, loudness 0-15]; speed is how many frames one step lasts
  const fx = (n, name, inst, speed, steps) => sfx(cart, n, name, { inst, speed, steps });
  fx(0, 'shot', 7, 1, [['G5', 9], ['E5', 8], ['C5', 6], ['G4', 3]]);
  fx(1, 'hit', 4, 1, [[40, 10], [30, 7], [22, 4]]);
  fx(2, 'kill', 6, 2, [[34, 14], [26, 13], [18, 11], [12, 8], [6, 5], [2, 2]]);
  fx(3, 'bigkill', 6, 3, [[30, 15], [36, 15], [24, 14], [16, 12], [10, 10], [6, 8], [3, 5], [1, 3]]);
  fx(4, 'coin', 5, 2, [['B5', 9], ['E6', 10], ['E6', 4]]);
  fx(5, 'heart', 0, 3, [['E5', 10], ['G5', 11], ['C6', 12], ['C6', 5]]);
  fx(6, 'item', 8, 4, [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 12], ['E6', 13], ['G6', 12], ['C7', 10], ['C7', 5]]);
  fx(7, 'hurt', 6, 3, [[26, 15], [20, 14], [14, 12], [9, 10], [5, 7], [2, 4]]);
  fx(8, 'ouch', 5, 3, [['E4', 13], ['C4', 12], ['G3', 10], ['E3', 6]]);
  fx(9, 'roll', 4, 1, [[18, 5], [26, 7], [34, 8], [42, 7], [50, 5], [56, 3]]);
  fx(10, 'clear', 8, 4, [['G5', 11], ['C6', 12], ['E6', 12], ['G6', 13], ['G6', 6]]);
  fx(11, 'lock', 6, 2, [[14, 11], [8, 9], [14, 6]]);
  fx(12, 'tell', 7, 2, [['C5', 6], ['E5', 7], ['G5', 8], ['B5', 8]]);
  fx(13, 'boom', 6, 3, [[20, 15], [28, 15], [18, 14], [12, 13], [8, 11], [5, 9], [3, 6], [1, 3]]);
  fx(14, 'fuse', 4, 2, [[50, 6], [44, 4]]);
  fx(15, 'ping', 5, 1, [['E7', 9], ['B6', 8], ['E7', 5]]);
  fx(16, 'zap', 7, 1, [['C7', 8], ['G6', 8], ['C7', 7], ['E6', 5]]);
  fx(17, 'freeze', 0, 2, [['B6', 9], ['G6', 9], ['E6', 8], ['B5', 6]]);
  fx(18, 'steam', 4, 2, [[56, 8], [50, 9], [44, 8], [38, 6], [32, 3]]);
  fx(19, 'buy', 5, 3, [['C6', 10], ['G6', 11], ['G6', 5]]);
  fx(20, 'nope', 5, 3, [['E3', 10], ['C3', 10]]);
  fx(21, 'roar', 1, 4, [['C3', 14], ['B2', 14], ['A2', 14], ['F2', 13], ['D2', 12], ['C2', 10], ['C2', 6]]);
  fx(22, 'blink', 0, 2, [['C6', 7], ['F#6', 8], ['C7', 7], ['F#7', 4]]);
  fx(23, 'land', 6, 2, [[10, 13], [6, 11], [3, 8], [1, 4]]);
  fx(24, 'blip', 5, 3, [['C5', 9], ['G5', 9]]);
  fx(25, 'beat', 1, 4, [['C2', 13], ['C2', 0], ['C2', 9]]);
  fx(26, 'shield', 8, 2, [['C7', 10], ['G6', 10], ['E6', 9], ['C6', 7], ['G5', 5]]);
  fx(27, 'active', 0, 3, [['C5', 11], ['G5', 12], ['C6', 12], ['G6', 11], ['C7', 8]]);
  fx(28, 'syn', 8, 3, [['E5', 11], ['A5', 12], ['C#6', 12], ['E6', 13], ['A6', 13], ['C#7', 11], ['E7', 9], ['E7', 4]]);
  fx(29, 'die', 0, 7, [['A4', 12], ['F4', 12], ['D4', 11], ['A3', 11], ['F3', 10], ['D3', 9], ['D3', 4]]);
  fx(30, 'win', 8, 6, [['C5', 11], ['E5', 11], ['G5', 12], ['C6', 12], ['G5', 11], ['C6', 12], ['E6', 13], ['G6', 13], ['C7', 12], ['C7', 6]]);
  fx(31, 'spawn', 0, 2, [['F#5', 5], ['C6', 6], ['F#6', 4]]);
  fx(32, 'beam', 7, 2, [['C3', 12], ['C4', 12], ['C3', 11], ['C4', 10], ['C3', 8], ['C4', 6], ['C3', 4]]);
  fx(33, 'stairs', 0, 4, [['C6', 10], ['A5', 10], ['F5', 10], ['D5', 10], ['A4', 9], ['F4', 8], ['D4', 6]]);
}

/** Put all the sound of the game into the project. */
export function addSound(cart) {
  instruments(cart);
  songs(cart);
  effects(cart);
}
