// =====================================================================
//  stockroom-sound.js: instruments, three tunes and the sound effects
// ---------------------------------------------------------------------
//  A puzzle game is played slowly and for a long time, so the music is
//  kept soft and unhurried, and loops without a hard edge:
//
//    "title"       a gentle waltz-like tune for the title and the rooms list
//    "day shift"   worlds 1 to 3: a light plucked tune over a walking bass
//    "late shift"  worlds 4 to 6: the same idea, lower and in a minor key
//
//  Music uses channels 0 to 3 only. Sound effects take turns on channels
//  7, 6, 5 and 4, so an effect never cuts a hole in the tune.
//
//  Effects are the game's voice: every action answers back. Walking is a
//  soft tick, a push is a low scrape, a refused move is a dull thump, a
//  crate reaching a mark is a bright two-note chime.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';
import { cellIndex, PATTERN_ROWS } from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

const LEAD = 0, PLUCK = 1, BASS = 2, HAT = 3, SNARE = 4, KICK = 5, CHIME = 6, BUZZ = 7, PAD = 8;

// The drum channel mixes three instruments, so it is written one letter
// per step: k kick, s snare, h hi-hat, . nothing.
function drums(cart, p, ch, text) {
  const kit = { k: ['C2', KICK, 11], s: ['C4', SNARE, 7], h: ['C6', HAT, 4] };
  const steps = text.trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const hit = kit[steps[row % steps.length]], i = cellIndex(p, ch, row);
    cart.patterns.fill(0, i, i + 4);
    if (hit) { cart.patterns[i] = noteToMidi(hit[0]); cart.patterns[i + 1] = hit[1]; cart.patterns[i + 2] = hit[2]; }
  }
}

// One bar (16 steps) of walking bass on a chord's root and fifth.
const walk = (root, fifth) => `${root}2 . . . ${fifth}2 . . . ${root}2 . . . ${fifth}2 . ${root}2 .`;
// One bar of a slow broken chord.
const broken = (a, b, c) => `${a} . ${b} . ${c} . ${b} . `.repeat(2);

// Each pattern is two bars: [bass, chords, tune, drums].
const TITLE = [
  [walk('C', 'G') + ' ' + walk('A', 'E'), broken('C4', 'E4', 'G4') + broken('A3', 'C4', 'E4'),
    'E5 . . . G5 . . . C6 . . . B5 . G5 .  A5 . . . . . . . E5 . . . . . . .'],
  [walk('F', 'C') + ' ' + walk('G', 'D'), broken('F3', 'A3', 'C4') + broken('G3', 'B3', 'D4'),
    'F5 . . . A5 . . . C6 . . . A5 . F5 .  G5 . . . B5 . . . D6 . . . . . . .'],
  [walk('C', 'G') + ' ' + walk('A', 'E'), broken('C4', 'E4', 'G4') + broken('A3', 'C4', 'E4'),
    'G5 . E5 . C5 . E5 . G5 . . . C6 . . .  B5 . A5 . E5 . A5 . C6 . . . . . . .'],
  [walk('F', 'C') + ' ' + walk('G', 'D'), broken('F3', 'A3', 'C4') + broken('G3', 'B3', 'D4'),
    'A5 . . . F5 . . . C6 . A5 . F5 . . .  D6 . . . B5 . . . G5 . . . . . . .'],
];
const DAY = [
  [walk('G', 'D') + ' ' + walk('E', 'B'), 'D5 . G5 . B5 . G5 . D5 . G5 . B5 . D6 .  E5 . G5 . B5 . G5 . E5 . G5 . B5 . E6 .'],
  [walk('C', 'G') + ' ' + walk('D', 'A'), 'C5 . E5 . G5 . E5 . C5 . E5 . G5 . C6 .  D5 . F#5 . A5 . F#5 . D5 . . . A5 . . .'],
  [walk('G', 'D') + ' ' + walk('E', 'B'), 'B5 . . . G5 . . . D6 . B5 . G5 . . .  E6 . . . B5 . . . G5 . B5 . E6 . . .'],
  [walk('C', 'G') + ' ' + walk('D', 'A'), 'C6 . G5 . E5 . G5 . C6 . . . E6 . . .  D6 . . . A5 . . . F#5 . A5 . D5 . . .'],
];
const LATE = [
  [walk('A', 'E') + ' ' + walk('F', 'C'), 'A4 . C5 . E5 . C5 . A4 . C5 . E5 . A5 .  F4 . A4 . C5 . A4 . F4 . A4 . C5 . F5 .'],
  [walk('D', 'A') + ' ' + walk('E', 'B'), 'D5 . F5 . A5 . F5 . D5 . . . A5 . . .  E5 . G#5 . B5 . G#5 . E5 . . . B5 . . .'],
  [walk('A', 'E') + ' ' + walk('F', 'C'), 'E5 . . . C5 . . . A5 . E5 . C5 . . .  C6 . . . A5 . . . F5 . A5 . C6 . . .'],
  [walk('D', 'A') + ' ' + walk('E', 'B'), 'F5 . D5 . A4 . D5 . F5 . . . A5 . . .  G#5 . . . E5 . . . B4 . E5 . G#5 . . .'],
];
const SOFT = 'k . . . h . . . s . . . h . h .';

export function addSound(cart) {
  instrument(cart, LEAD, 'lead', { type: 'pulse', duty: 2, a: 1, d: 6, s: 7, r: 4, vol: 8, vib: 1 });
  instrument(cart, PLUCK, 'pluck', { type: 'pulse', duty: 1, d: 5, s: 0, r: 2, vol: 8 });
  instrument(cart, BASS, 'round bass', { type: 'wave', d: 6, s: 8, r: 3, vol: 11 });
  instrument(cart, HAT, 'hi-hat', { type: 'noise', d: 1, s: 0, r: 1, vol: 5 });
  instrument(cart, SNARE, 'brush', { type: 'noise', d: 3, s: 0, r: 2, vol: 7 });
  instrument(cart, KICK, 'kick', { type: 'noise', d: 3, s: 0, r: 1, vol: 11 });
  instrument(cart, CHIME, 'chime', { type: 'pulse', duty: 0, d: 7, s: 3, r: 5, vol: 10 });
  instrument(cart, BUZZ, 'buzz', { type: 'pulse', duty: 3, d: 3, s: 9, r: 2, vol: 9 });
  instrument(cart, PAD, 'soft pad', { type: 'wave', a: 3, d: 8, s: 6, r: 6, vol: 6 });

  // patterns 0-3: title
  TITLE.forEach(([bass, chords, tune], p) => {
    pattern(cart, p, 0, tune, { inst: LEAD, vol: 10 });
    pattern(cart, p, 1, chords, { inst: PAD, vol: 7 });
    pattern(cart, p, 2, bass, { inst: BASS, vol: 10 });
  });
  song(cart, 0, 'title', { bpm: 96, order: [0, 1, 2, 3] });

  // patterns 4-7: day shift; 8-11: late shift
  [[DAY, 4, 'day shift', 112], [LATE, 8, 'late shift', 100]].forEach(([tune, first, name, bpm], n) => {
    tune.forEach(([bass, notes], i) => {
      pattern(cart, first + i, 0, notes, { inst: PLUCK, vol: 9 });
      pattern(cart, first + i, 2, bass, { inst: BASS, vol: 10 });
      drums(cart, first + i, 3, SOFT);
    });
    song(cart, 1 + n, name, { bpm, order: [first, first + 1, first + 2, first + 3, first, first + 1, first + 3, first + 2] });
  });

  // [note, loudness 0-15] for each step; speed is game frames per step
  sfx(cart, 0, 'step', { inst: HAT, speed: 2, steps: [['C5', 5], ['C4', 2]] });
  sfx(cart, 1, 'push', { inst: SNARE, speed: 2, steps: [['C3', 9], ['E3', 8], ['C3', 6], ['A2', 3]] });
  sfx(cart, 2, 'bump', { inst: KICK, speed: 3, steps: [['G2', 10], ['C2', 6]] });
  sfx(cart, 3, 'slide', { inst: HAT, speed: 2, steps: [['C6', 4], ['D6', 6], ['E6', 7], ['F6', 7], ['G6', 6], ['A6', 5], ['B6', 4], ['C7', 2]] });
  sfx(cart, 4, 'thud', { inst: KICK, speed: 2, steps: [['E3', 11], ['C3', 9], ['G2', 5]] });
  sfx(cart, 5, 'sink', { inst: BUZZ, speed: 3, steps: [['G3', 9], ['E3', 9], ['C3', 8], ['G2', 7], ['C2', 5]] });
  sfx(cart, 6, 'mark', { inst: CHIME, speed: 4, steps: [['G5', 11], ['C6', 12], ['C6', 7], ['C6', 3]] });
  sfx(cart, 7, 'open', { inst: PLUCK, speed: 3, steps: [['C4', 9], ['E4', 9], ['G4', 9], ['C5', 8]] });
  sfx(cart, 8, 'shut', { inst: PLUCK, speed: 3, steps: [['C5', 9], ['G4', 9], ['E4', 9], ['C4', 8]] });
  sfx(cart, 9, 'undo', { inst: PLUCK, speed: 2, steps: [['E5', 8], ['C5', 7], ['A4', 4]] });
  sfx(cart, 10, 'redo', { inst: PLUCK, speed: 2, steps: [['A4', 8], ['C5', 7], ['E5', 4]] });
  sfx(cart, 11, 'restart', { inst: PLUCK, speed: 2, steps: [['G5', 8], ['E5', 8], ['C5', 8], ['G4', 7], ['C4', 5]] });
  sfx(cart, 12, 'select', { inst: CHIME, speed: 3, steps: [['E5', 9], ['A5', 10], ['A5', 4]] });
  sfx(cart, 13, 'hint', { inst: CHIME, speed: 3, steps: [['C6', 9], ['E6', 9], ['G6', 10], ['G6', 4]] });
  sfx(cart, 14, 'stuck', { inst: BUZZ, speed: 5, steps: [['E3', 10], ['E3', 4], ['C3', 10], ['C3', 6], ['C3', 3]] });
  sfx(cart, 15, 'solved', { inst: CHIME, speed: 5, steps: [['C5', 11], ['E5', 11], ['G5', 11], ['C6', 12], ['G5', 9], ['C6', 12], ['E6', 13], ['E6', 9], ['E6', 5]] });
  sfx(cart, 16, 'medal', { inst: CHIME, speed: 3, steps: [['G6', 12], ['C7', 12], ['C7', 7], ['C7', 3]] });
}
