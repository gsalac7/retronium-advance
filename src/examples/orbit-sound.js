// =====================================================================
//  orbit-sound.js: the instruments, songs and sound effects of "Orbit Garden"
// ---------------------------------------------------------------------
//  Shows the three ways the sound chip can make a tone:
//    wavetables  32 hand-shaped steps (the bell, the bass, the pad, the whine)
//    samples     short recordings, here made from formulas with pcm()
//                (a kick drum, a plucked string, a bird-like chirp)
//    noise       hiss, for the hi-hat and the soft "puff" sounds
//
//  The music uses channels 0-5. The game plays its sound effects on
//  channels 6 and 7 so an effect never knocks out part of the tune.
// =====================================================================

import { instrument, pcm, pattern, song, sfx } from './util.js';

// A wavetable from a formula: fn gets 0-1 around one cycle and returns -1 to 1.
const wave = (fn) => Array.from({ length: 32 }, (_, i) => Math.max(0, Math.min(15, Math.round(7.5 + 7.5 * fn(i / 32)))));
const TAU = Math.PI * 2;

function instruments(cart) {
  cart.instruments.fill(null);   // start clean: this game brings all of its own

  instrument(cart, 0, 'glass bell', { type: 'wave', wave: wave((p) => 0.65 * Math.sin(p * TAU) + 0.35 * Math.sin(p * TAU * 3)), a: 0, d: 7, s: 4, r: 7, vol: 11, vib: 2 });
  instrument(cart, 1, 'moss bass', { type: 'wave', wave: wave((p) => 0.8 * Math.sin(p * TAU) + 0.2 * Math.sin(p * TAU * 2)), a: 0, d: 5, s: 11, r: 3, vol: 13 });

  // SAMPLE 1: a kick drum. A sine wave whose pitch drops very fast, fading out.
  const kick = pcm(0.22, (t) => Math.sin(TAU * (48 * t + 5 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 13));
  instrument(cart, 2, 'kick', { type: 'sample', sample: kick, sampleNote: 48, a: 0, d: 0, s: 15, r: 4, vol: 14 });

  // SAMPLE 2: a plucked string. Start with a burst of noise one wave long, then keep
  // replaying it while averaging neighbours: the harsh edge melts into a pure tone,
  // just like a real string settling down. (This trick is called Karplus-Strong.)
  const period = 84;                       // 22050 / 84 = 262.5 Hz, which is middle C
  let seed = 3;
  const ring = Array.from({ length: period }, () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1);
  const pluck = pcm(0.6, (t, i) => {
    const k = i % period, out = ring[k];
    ring[k] = (ring[k] + ring[(k + 1) % period]) * 0.497;
    return out * 0.9;
  });
  instrument(cart, 3, 'pluck', { type: 'sample', sample: pluck, sampleNote: 60, a: 0, d: 0, s: 15, r: 6, vol: 11 });

  instrument(cart, 4, 'tick', { type: 'noise', a: 0, d: 1, s: 0, r: 1, vol: 6 });
  instrument(cart, 5, 'dew pad', { type: 'wave', wave: wave((p) => 0.55 * Math.sin(p * TAU) + 0.3 * Math.sin(p * TAU * 2) + 0.15 * Math.sin(p * TAU * 3)), a: 8, d: 8, s: 12, r: 9, vol: 7 });

  // SAMPLE 3: a chirp, a bit like a small bird saying "pip!". The pitch swoops up, and a
  // second, wobbling layer on top gives it a throat.
  const chirp = pcm(0.2, (t) => {
    const phase = TAU * (900 * t + 1800 * t * t);              // rises from 900 Hz
    const body = Math.sin(phase) + 0.45 * Math.sin(phase * 2) + 0.2 * Math.sin(phase * 3.02);
    return body * 0.55 * Math.sin(Math.PI * t / 0.2) ** 0.6 * (0.8 + 0.2 * Math.sin(TAU * 38 * t));
  });
  instrument(cart, 6, 'chirp', { type: 'sample', sample: chirp, sampleNote: 72, a: 0, d: 0, s: 15, r: 3, vol: 12 });

  instrument(cart, 7, 'whine', { type: 'wave', wave: wave((p) => (p < 0.5 ? p * 4 - 1 : 1 - (p - 0.5) * 4) * 0.6 + 0.4 * Math.sin(p * TAU * 4)), a: 1, d: 4, s: 13, r: 2, vol: 8 });
  instrument(cart, 8, 'blip', { type: 'pulse', duty: 1, a: 0, d: 3, s: 6, r: 2, vol: 10 });
  instrument(cart, 9, 'puff', { type: 'noise', a: 0, d: 4, s: 0, r: 3, vol: 11 });
}

function songs(cart) {
  // Each pattern is two bars of 16th notes. "." lets the last note ring on.
  const KICK = 'C3 . . . . . . . C3 . . . . . C3 .';
  const TICK = '. . C6 . . . C6 . . . C6 . . . C6 C6';
  const part = (p, ch, text, inst, vol, fx) => pattern(cart, p, ch, text, { inst, vol, fx });

  // pattern 0: C major, then A minor
  part(0, 0, 'E5 . . G5 . . C6 . B5 . G5 . E5 . . . E5 . . A5 . . C6 . B5 . A5 . E5 . . .', 0, 11);
  part(0, 1, 'C2 . . C2 . . G2 . C2 . . C2 . . G2 . A2 . . A2 . . E2 . A2 . . A2 . . E2 .', 1, 12);
  part(0, 4, 'C4 E4 G4 C5 G4 E4 C4 E4 G4 C5 G4 E4 C4 E4 G4 E4 A3 C4 E4 A4 E4 C4 A3 C4 E4 A4 E4 C4 A3 C4 E4 C4', 3, 7);
  part(0, 5, 'G4 . . . . . . . . . . . . . . . E4 . . . . . . . . . . . . . . .', 5, 9);
  // pattern 1: F major, then G major
  part(1, 0, 'F5 . . A5 . . C6 . A5 . F5 . C5 . . . D5 . . G5 . . B5 . D6 . B5 . G5 . . .', 0, 11);
  // pattern 2: the same chords with a different tune on top, so the loop is longer
  part(2, 0, 'A5 . G5 . F5 . . C6 . . A5 . F5 . G5 . G5 . . D5 . G5 . B5 . . D6 . . . . .', 0, 11);
  for (const p of [1, 2]) {
    part(p, 1, 'F2 . . F2 . . C3 . F2 . . F2 . . C3 . G2 . . G2 . . D3 . G2 . . G2 . . D3 .', 1, 12);
    part(p, 4, 'F3 A3 C4 F4 C4 A3 F3 A3 C4 F4 C4 A3 F3 A3 C4 A3 G3 B3 D4 G4 D4 B3 G3 B3 D4 G4 D4 B3 G3 B3 D4 B3', 3, 7);
    part(p, 5, 'A4 . . . . . . . . . . . . . . . B4 . . . . . . . . . . . . . . .', 5, 9);
  }
  for (const p of [0, 1, 2]) {
    part(p, 2, KICK, 2, 13);
    part(p, 3, TICK, 4, 8);
  }
  song(cart, 0, 'garden', { bpm: 112, order: [0, 1, 0, 2] });

  // "drift": a sleepy tune for the title and the end. Just pad, bass and a slow pluck.
  part(3, 5, 'E4 . . . . . . . . . . . . . . . C4 . . . . . . . . . . . . . . .', 5, 10);
  part(3, 1, 'C2 . . . . . . . G2 . . . . . . . A2 . . . . . . . E2 . . . . . . .', 1, 10);
  part(3, 4, 'C4 . G4 . E5 . G4 . C5 . G4 . E4 . G4 . A3 . E4 . C5 . E4 . A4 . E4 . C4 . E4 .', 3, 9);
  part(4, 5, 'F4 . . . . . . . . . . . . . . . D4 . . . . . . . . . . . . . . .', 5, 10);
  part(4, 1, 'F2 . . . . . . . C3 . . . . . . . G2 . . . . . . . D3 . . . . . . .', 1, 10);
  part(4, 4, 'F3 . C4 . A4 . C4 . F4 . C4 . A3 . C4 . G3 . D4 . B4 . D4 . G4 . D4 . B3 . D4 .', 3, 9);
  part(4, 0, '. . . . . . . . C6 . . . A5 . . . . . . . . . . . D6 . . . B5 . . .', 0, 7);
  song(cart, 1, 'drift', { bpm: 84, order: [3, 4] });
}

function effects(cart) {
  // Each step is [note, loudness 0-15]; speed is how many frames a step lasts.
  sfx(cart, 0, 'shoot', { inst: 8, speed: 2, steps: [['C6', 11], ['G5', 10], ['D5', 8], ['A4', 5]] });
  sfx(cart, 1, 'blast', { inst: 7, speed: 2, steps: [['C4', 13], ['G4', 13], ['C5', 13], ['G5', 12], ['C6', 10], ['G6', 7], ['C7', 4]] });
  sfx(cart, 2, 'charge', { inst: 0, speed: 3, steps: [['E6', 10], ['B6', 12], ['B6', 6]] });
  sfx(cart, 3, 'pop', { inst: 3, speed: 2, steps: [['E5', 14], ['C5', 12], ['G4', 9], ['G4', 4]] });
  sfx(cart, 4, 'pickup', { inst: 6, speed: 3, steps: [['C6', 12], ['E6', 12], ['G6', 11], ['C7', 8]] });   // the chirp sample
  sfx(cart, 5, 'ouch', { inst: 9, speed: 3, steps: [[30, 14], [24, 13], [18, 11], [12, 9], [8, 6], [4, 3]] });
  sfx(cart, 6, 'bump', { inst: 1, speed: 2, steps: [['G3', 13], ['C3', 11], ['G2', 7]] });
  sfx(cart, 7, 'dash', { inst: 9, speed: 1, steps: [[20, 6], [28, 8], [36, 10], [44, 9], [52, 6], [58, 3]] });
  sfx(cart, 8, 'bloom', { inst: 0, speed: 4, steps: [['C5', 11], ['E5', 11], ['G5', 11], ['C6', 12], ['E6', 12], ['G6', 9]] });
  sfx(cart, 9, 'lose', { inst: 0, speed: 7, steps: [['G5', 12], ['E5', 12], ['C5', 11], ['A4', 11], ['F4', 10], ['D4', 9], ['C4', 8], ['C4', 4]] });
  sfx(cart, 10, 'blip', { inst: 3, speed: 4, steps: [['C5', 12], ['G5', 12]] });
  sfx(cart, 11, 'day', { inst: 3, speed: 4, steps: [['G4', 11], ['C5', 11], ['E5', 12], ['E5', 6]] });
}

/** Put all the sound of the game into the project. */
export function addSound(cart) {
  instruments(cart);
  songs(cart);
  effects(cart);
}
