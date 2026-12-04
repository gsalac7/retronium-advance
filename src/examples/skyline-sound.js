// =====================================================================
//  skyline-sound.js: instruments, the song and the sound effects
// ---------------------------------------------------------------------
//  The song uses four channels, each with its own instrument:
//
//    channel 0  lead    a square wave with a little wobble (vibrato)
//    channel 1  chords  a plucked arpeggio: the notes of a chord in turn
//    channel 2  bass    a WAVE instrument (a drawn waveform), soft and round
//    channel 3  drums   NOISE instruments: kick, snare and hi-hat
//
//  Sound effects take turns on channels 7, 6, 5 and 4, so they never
//  cut into the music. Open the MUSIC and SFX tabs to see all of this.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';
import { cellIndex, PATTERN_ROWS } from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

const LEAD = 0, PLUCK = 1, BASS = 2, HAT = 3, SNARE = 4, KICK = 5, CHIME = 6, BUZZ = 7;

// The drum channel mixes three instruments, so it is written one letter per
// step: k kick, s snare, h hi-hat, . nothing. (util's pattern() uses one instrument per call.)
function drums(cart, p, ch, text) {
  const kit = { k: ['C2', KICK, 13], s: ['C4', SNARE, 10], h: ['C6', HAT, 6] };
  const steps = text.trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const hit = kit[steps[row % steps.length]], i = cellIndex(p, ch, row);
    cart.patterns.fill(0, i, i + 4);
    if (hit) { cart.patterns[i] = noteToMidi(hit[0]); cart.patterns[i + 1] = hit[1]; cart.patterns[i + 2] = hit[2]; }
  }
}

// One bar (16 steps) of bass: the chord's root note bouncing between two octaves.
const bass = (root, turn) => `${root}2 . ${root}2 . ${root}3 . ${root}2 . ${root}2 . ${root}2 . ${root}3 . ${turn} .`;
// One bar of arpeggio: up and down the three notes of the chord.
const arp = (a, b, c) => `${a} ${b} ${c} ${b} `.repeat(4);
const CHORDS = {
  F: [bass('F', 'C3'), arp('F4', 'A4', 'C5')],
  G: [bass('G', 'D3'), arp('G4', 'B4', 'D5')],
  Em: [bass('E', 'B2'), arp('E4', 'G4', 'B4')],
  Am: [bass('A', 'E3'), arp('A4', 'C5', 'E5')],
  C: [bass('C', 'G2'), arp('C4', 'E4', 'G4')],
};
const BEAT = 'k . h . s . h . k k h . s . h .';
const FILL = 'k . h . s . h . k . s . s s s s';

// Each pattern is two bars: [the two chords, the tune, the second bar's drums].
const PATTERNS = [
  [['F', 'G'], 'A5 . C6 . F6 . E6 . . . C6 . A5 . . .  B5 . D6 . G6 . F6 . . . D6 . B5 . . .', BEAT],
  [['Em', 'Am'], 'G5 . B5 . E6 . D6 . . . B5 . G5 . B5 .  C6 . . . A5 . . . E5 . A5 . C6 . E6 .', BEAT],
  [['F', 'G'], 'F6 . . E6 . . C6 . A5 . C6 . F6 . . .  G6 . . F6 . . D6 . B5 . D6 . G6 . . .', BEAT],
  [['C', 'C'], 'E6 . . . C6 . G5 . C6 . E6 . G6 . . .  E6 . D6 . C6 . . . . . . . G5 . C6 .', FILL],
  [['Am', 'F'], 'A5 . . . C6 . . . E6 . . D6 . . C6 .  A5 . . . C6 . . . F6 . . E6 . . C6 .', BEAT],
  [['C', 'G'], 'G5 . . . C6 . . . E6 . . D6 . . C6 .  D6 . . . B5 . . . G5 . A5 . B5 . D6 .', FILL],
];

export function sounds(cart) {
  instrument(cart, LEAD, 'lead', { type: 'pulse', duty: 2, a: 0, d: 5, s: 9, r: 3, vol: 10, vib: 2 });
  instrument(cart, PLUCK, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 9 });
  instrument(cart, BASS, 'round bass', { type: 'wave', d: 5, s: 11, r: 2, vol: 13 });
  instrument(cart, HAT, 'hi-hat', { type: 'noise', d: 1, s: 0, r: 1, vol: 7 });
  instrument(cart, SNARE, 'snare', { type: 'noise', d: 4, s: 0, r: 2, vol: 11 });
  instrument(cart, KICK, 'kick', { type: 'noise', d: 3, s: 0, r: 1, vol: 13 });
  instrument(cart, CHIME, 'chime', { type: 'pulse', duty: 0, d: 6, s: 4, r: 4, vol: 11 });
  instrument(cart, BUZZ, 'buzz', { type: 'pulse', duty: 3, d: 3, s: 10, r: 2, vol: 11 });

  PATTERNS.forEach(([[first, second], tune, lastBar], p) => {
    pattern(cart, p, 0, tune, { inst: LEAD, vol: 12 });
    pattern(cart, p, 1, CHORDS[first][1] + CHORDS[second][1], { inst: PLUCK, vol: 6 });
    pattern(cart, p, 2, `${CHORDS[first][0]} ${CHORDS[second][0]}`, { inst: BASS, vol: 12 });
    drums(cart, p, 3, `${BEAT} ${lastBar}`);
  });
  song(cart, 0, 'skyline', { bpm: 132, order: [0, 1, 2, 3, 4, 5, 2, 3] });

  // [note, loudness 0-15] for each step; speed is game frames per step
  sfx(cart, 0, 'jump', { inst: LEAD, speed: 2, steps: [['C4', 8], ['E4', 9], ['G4', 9], ['C5', 8], ['E5', 5]] });
  sfx(cart, 1, 'collect', { inst: CHIME, speed: 3, steps: [['B5', 11], ['E6', 12], ['E6', 8], ['E6', 4]] });
  sfx(cart, 2, 'hurt', { inst: BUZZ, speed: 3, steps: [['A3', 13], ['F3', 13], ['D3', 12], ['A2', 11], ['F2', 8]] });
  sfx(cart, 3, 'stomp', { inst: SNARE, speed: 2, steps: [['G4', 12], ['C4', 11], ['G3', 9], ['C3', 5]] });
  sfx(cart, 4, 'splash', { inst: SNARE, speed: 3, steps: [['C5', 9], ['A4', 11], ['F4', 10], ['D4', 8], ['C4', 6], ['A3', 4]] });
  sfx(cart, 5, 'goal', { inst: CHIME, speed: 5, steps: [['C5', 12], ['E5', 12], ['G5', 12], ['C6', 13], ['E6', 13], ['G6', 13], ['E6', 10], ['G6', 13], ['G6', 9], ['G6', 5]] });
  sfx(cart, 6, 'select', { inst: CHIME, speed: 3, steps: [['E5', 10], ['A5', 11], ['A5', 5]] });
}
