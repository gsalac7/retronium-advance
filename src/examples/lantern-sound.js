// =====================================================================
//  lantern-sound.js: instruments, two songs and the sound effects
// ---------------------------------------------------------------------
//  Both songs use channels 0-3 only: melody, harp, bass, drums. Sound
//  effects take turns on channels 4-7, so they never cut the music off.
//
//  A pattern is 2 bars of sixteen steps. Each song is four patterns:
//     "village"  patterns 0-3   calm, G major, flute over a slow harp
//     "battle"   patterns 4-7   quick, A minor, brass over a racing harp
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';
import { cellIndex, PATTERN_ROWS } from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

const sine = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin((i / 32) * 2 * Math.PI)));
const triangle = Array.from({ length: 32 }, (_, i) => (i < 16 ? i : 31 - i));

const FLUTE = 0, HARP = 1, BASS = 2, HAT = 3, SNARE = 4, KICK = 5, BRASS = 6, BLIP = 7, CHIME = 8;

// One drum line mixes three instruments, which util's pattern() can't do, so this
// writes the pattern cells itself: k = kick, s = snare, h = hi-hat, . = nothing.
const DRUMS = { k: ['C2', KICK], s: ['C5', SNARE], h: ['C7', HAT] };
function drums(cart, p, ch, text, vol) {
  const steps = text.trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const hit = DRUMS[steps[row % steps.length]];
    if (!hit) continue;
    cart.patterns.set([noteToMidi(hit[0]), hit[1], vol, 0], cellIndex(p, ch, row));
  }
}

// Repeat a short figure to fill one bar (16 steps).
const bar = (figure) => { const s = figure.split(' '); return Array.from({ length: 16 }, (_, i) => s[i % s.length]).join(' '); };

export function addSound(cart) {
  instrument(cart, FLUTE, 'flute', { type: 'wave', wave: sine, a: 2, d: 5, s: 11, r: 5, vol: 11, vib: 3 });
  instrument(cart, HARP, 'harp', { type: 'pulse', duty: 1, a: 0, d: 6, s: 0, r: 3, vol: 7 });
  instrument(cart, BASS, 'bass', { type: 'wave', wave: triangle, a: 0, d: 6, s: 12, r: 3, vol: 12 });
  instrument(cart, HAT, 'hat', { type: 'noise', a: 0, d: 2, s: 0, r: 1, vol: 5 });
  instrument(cart, SNARE, 'snare', { type: 'noise', a: 0, d: 4, s: 0, r: 2, vol: 8 });
  instrument(cart, KICK, 'kick', { type: 'wave', wave: triangle, a: 0, d: 3, s: 0, r: 1, vol: 13 });
  instrument(cart, BRASS, 'brass', { type: 'pulse', duty: 2, a: 0, d: 3, s: 10, r: 3, vol: 9 });
  instrument(cart, BLIP, 'blip', { type: 'pulse', duty: 2, a: 0, d: 2, s: 9, r: 1, vol: 9 });
  instrument(cart, CHIME, 'chime', { type: 'wave', wave: sine, a: 0, d: 6, s: 6, r: 6, vol: 12 });

  // ---- village: G | Em | C | D | G | Em | C D | G ----
  const calm = [
    ['D5 . . . B4 . G4 . A4 . B4 . . . . . E5 . . . D5 . B4 . G4 . . . . . . .', ['G3 . B3 . D4 . B3 .', 'E3 . G3 . B3 . G3 .'], ['G2 . . . . . . . D2 . . . G2 . . .', 'E2 . . . . . . . B1 . . . E2 . . .']],
    ['C5 . . . E5 . G5 . E5 . . . D5 . C5 . D5 . . . . . A4 . D5 . . . F#5 . . .', ['C3 . E3 . G3 . E3 .', 'D3 . F#3 . A3 . F#3 .'], ['C2 . . . . . . . G2 . . . C2 . . .', 'D2 . . . . . . . A2 . . . D2 . . .']],
    ['G5 . . . D5 . B4 . D5 . . . . . G4 . E5 . . . G5 . E5 . B4 . . . . . . .', ['G3 . B3 . D4 . B3 .', 'E3 . G3 . B3 . G3 .'], ['G2 . . . . . . . D2 . . . G2 . . .', 'E2 . . . . . . . B1 . . . E2 . . .']],
    ['C5 . E5 . G5 . E5 . D5 . F#5 . A5 . F#5 . G5 . . . . . . . D5 . . . G4 . . .', ['C3 . E3 . G3 . E3 . D3 . F#3 . A3 . F#3 .', 'G3 . B3 . D4 . B3 .'], ['C2 . . . . . . . D2 . . . . . . .', 'G2 . . . . . . . D2 . . . G2 . . .']],
  ];
  calm.forEach(([lead, harp, bass], i) => {
    pattern(cart, i, 0, lead, { inst: FLUTE, vol: 11 });
    pattern(cart, i, 1, harp.map(bar).join(' '), { inst: HARP, vol: 7 });
    pattern(cart, i, 2, bass.join(' '), { inst: BASS, vol: 10 });
    drums(cart, i, 3, 'k . . . h . . . s . . . h . h .', 6);
  });
  song(cart, 0, 'village', { bpm: 92, order: [0, 1, 2, 3] });

  // ---- battle: Am | F | G | Am | Am | F | G | E ----
  const fight = [
    ['A4 . C5 . E5 . A5 . G5 . E5 . C5 . E5 . F5 . . . C5 . A4 . C5 . F5 . . . E5 .', ['A3 C4 E4 C4', 'F3 A3 C4 A3'], ['A2', 'F2']],
    ['D5 . G5 . B5 . G5 . D5 . B4 . D5 . G5 . A5 . . . E5 . . . C5 . E5 . A4 . . .', ['G3 B3 D4 B3', 'A3 C4 E4 C4'], ['G2', 'A2']],
    ['A4 . C5 . E5 . A5 . C6 . A5 . E5 . C5 . F5 . A5 . C6 . A5 . F5 . . . E5 . F5 .', ['A3 C4 E4 C4', 'F3 A3 C4 A3'], ['A2', 'F2']],
    ['G5 . B5 . D6 . B5 . G5 . . . F5 . G5 . G#5 . . . E5 . . . B4 . E5 . G#5 . B5 .', ['G3 B3 D4 B3', 'E3 G#3 B3 G#3'], ['G2', 'E2']],
  ];
  fight.forEach(([lead, harp, roots], i) => {
    pattern(cart, 4 + i, 0, lead, { inst: BRASS, vol: 11 });
    pattern(cart, 4 + i, 1, harp.map(bar).join(' '), { inst: HARP, vol: 8 });
    // a galloping bass: long, short-short on the chord's root note
    pattern(cart, 4 + i, 2, roots.map((r) => bar(`${r} . ${r} ${r}`)).join(' '), { inst: BASS, vol: 11 });
    drums(cart, 4 + i, 3, 'k . h . s . h k k . h . s . h h', 9);
  });
  song(cart, 1, 'battle', { bpm: 150, order: [4, 5, 6, 7] });

  // ---- sound effects: [note, loudness 0-15] steps; speed = game frames per step ----
  sfx(cart, 0, 'step', { inst: HAT, speed: 2, steps: [['C4', 6], ['C3', 3]] });
  sfx(cart, 1, 'move', { inst: BLIP, speed: 2, steps: [['E5', 8], ['E5', 3]] });
  sfx(cart, 2, 'confirm', { inst: BLIP, speed: 3, steps: [['C5', 9], ['G5', 9], ['C6', 8], ['C6', 3]] });
  sfx(cart, 3, 'cancel', { inst: BLIP, speed: 3, steps: [['G4', 9], ['D4', 8], ['A3', 5]] });
  sfx(cart, 4, 'hit', { inst: SNARE, speed: 2, steps: [['C5', 14], ['G4', 13], ['C4', 11], ['G3', 8], ['C3', 5], ['C3', 2]] });
  sfx(cart, 5, 'hurt', { inst: BRASS, speed: 3, steps: [['A3', 12], ['F3', 11], ['D3', 9], ['C3', 6], ['C3', 3]] });
  sfx(cart, 6, 'heal', { inst: CHIME, speed: 4, steps: [['C5', 9], ['E5', 9], ['G5', 9], ['C6', 8], ['E6', 6], ['E6', 3]] });
  sfx(cart, 7, 'door', { inst: BASS, speed: 3, steps: [['C3', 12], ['G2', 10], ['C3', 5], ['E3', 9], ['E3', 4]] });
  sfx(cart, 8, 'light', { inst: CHIME, speed: 5, steps: [['G4', 8], ['C5', 9], ['E5', 10], ['G5', 11], ['C6', 12], ['E6', 11], ['G6', 9], ['C7', 7], ['C7', 4], ['C7', 2]] });
  sfx(cart, 9, 'win', { inst: BRASS, speed: 6, steps: [['C5', 11], ['E5', 11], ['G5', 11], ['C6', 12], ['G5', 0], ['G5', 10], ['C6', 12], ['C6', 10], ['C6', 6], ['C6', 3]] });
  sfx(cart, 10, 'flee', { inst: BLIP, speed: 2, steps: [['C5', 8], ['A4', 8], ['F4', 8], ['A4', 7], ['C5', 7], ['F5', 6], ['A5', 4]] });
}
