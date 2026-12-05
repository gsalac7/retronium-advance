// =====================================================================
//  garrison-sound.js: instruments, two songs and the sound effects
// ---------------------------------------------------------------------
//  "shore" plays on the title screen: slow, three channels. "tide" plays
//  during a game: the same key, quicker, with a drum channel. Both stay
//  on channels 0 to 3; sound effects take turns on channels 7, 6, 5 and
//  4, so they never cut into the music.
//
//  The game fires a LOT of sounds (every shot, every pop), so the
//  effects are short and soft, and fx.js refuses to play the same one
//  twice within a few frames.
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';
import { cellIndex, PATTERN_ROWS } from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';

const LEAD = 0, PLUCK = 1, BASS = 2, HAT = 3, SNARE = 4, KICK = 5, CHIME = 6, BUZZ = 7, SOFT = 8;

// The drum channel mixes three instruments, so it is written one letter per
// step: k kick, s snare, h hi-hat, . nothing.
function drums(cart, p, ch, text) {
  const kit = { k: ['C2', KICK, 12], s: ['C4', SNARE, 8], h: ['C6', HAT, 5] };
  const steps = text.trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const hit = kit[steps[row % steps.length]], i = cellIndex(p, ch, row);
    cart.patterns.fill(0, i, i + 4);
    if (hit) { cart.patterns[i] = noteToMidi(hit[0]); cart.patterns[i + 1] = hit[1]; cart.patterns[i + 2] = hit[2]; }
  }
}

// One bar (16 steps) of a rolling bass and of a broken chord.
const bass = (root, fifth) => `${root}2 . . ${root}2 . . ${fifth}2 . ${root}2 . . ${root}3 . . ${fifth}2 .`;
const arp = (a, b, c) => `${a} . ${b} ${c} . ${b} `.repeat(3).trim().split(' ').slice(0, 16).join(' ');
const CHORDS = {
  D: [bass('D', 'A'), arp('D4', 'F#4', 'A4')],
  G: [bass('G', 'D'), arp('G4', 'B4', 'D5')],
  Bm: [bass('B', 'F#'), arp('B3', 'D4', 'F#4')],
  A: [bass('A', 'E'), arp('A3', 'C#4', 'E4')],
  Em: [bass('E', 'B'), arp('E4', 'G4', 'B4')],
};
const BEAT = 'k . h . s . h h k . h k s . h .';
const FILL = 'k . h . s . h . k k s . s s s .';

// "tide": each pattern is two bars: [the two chords, the tune, the second bar's drums].
const TIDE = [
  [['D', 'G'], 'F#5 . . A5 . . D6 . . . A5 . F#5 . . .  G5 . . B5 . . D6 . E6 . D6 . B5 . . .', BEAT],
  [['Bm', 'A'], 'F#5 . . B5 . . D6 . . . C#6 . B5 . . .  E5 . . A5 . . C#6 . . . B5 . A5 . . .', FILL],
  [['D', 'G'], 'A5 . . . F#5 . A5 . D6 . . . F#6 . E6 .  D6 . . . B5 . G5 . B5 . . . D6 . . .', BEAT],
  [['Em', 'A'], 'E5 . G5 . B5 . . . E6 . . D6 . . B5 .  C#6 . . . A5 . . . E5 . A5 . C#6 . E6 .', FILL],
];
// "shore": no drums, long notes.
const SHORE = [
  [['D', 'Bm'], 'F#5 . . . . . A5 . . . . . D6 . . .  B5 . . . . . F#5 . . . . . D5 . . .'],
  [['G', 'A'], 'G5 . . . . . B5 . . . . . D6 . . .  C#6 . . . . . A5 . . . E5 . . . . .'],
];

export function addSound(cart) {
  instrument(cart, LEAD, 'whistle', { type: 'pulse', duty: 2, a: 1, d: 5, s: 8, r: 4, vol: 9, vib: 2 });
  instrument(cart, PLUCK, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 8 });
  instrument(cart, BASS, 'round bass', { type: 'wave', d: 5, s: 10, r: 2, vol: 12 });
  instrument(cart, HAT, 'hi-hat', { type: 'noise', d: 1, s: 0, r: 1, vol: 6 });
  instrument(cart, SNARE, 'snare', { type: 'noise', d: 4, s: 0, r: 2, vol: 9 });
  instrument(cart, KICK, 'kick', { type: 'noise', d: 3, s: 0, r: 1, vol: 12 });
  instrument(cart, CHIME, 'chime', { type: 'pulse', duty: 0, d: 6, s: 4, r: 4, vol: 10 });
  instrument(cart, BUZZ, 'buzz', { type: 'pulse', duty: 3, d: 3, s: 9, r: 2, vol: 10 });
  instrument(cart, SOFT, 'soft', { type: 'wave', d: 3, s: 0, r: 2, vol: 8 });

  TIDE.forEach(([[first, second], tune, lastBar], p) => {
    pattern(cart, p, 0, tune, { inst: LEAD, vol: 10 });
    pattern(cart, p, 1, `${CHORDS[first][1]} ${CHORDS[second][1]}`, { inst: PLUCK, vol: 5 });
    pattern(cart, p, 2, `${CHORDS[first][0]} ${CHORDS[second][0]}`, { inst: BASS, vol: 10 });
    drums(cart, p, 3, `${BEAT} ${lastBar}`);
  });
  SHORE.forEach(([[first, second], tune], i) => {
    const p = TIDE.length + i;
    pattern(cart, p, 0, tune, { inst: CHIME, vol: 10 });
    pattern(cart, p, 1, `${CHORDS[first][1]} ${CHORDS[second][1]}`, { inst: PLUCK, vol: 4 });
    pattern(cart, p, 2, `${first[0]}2 . . . . . . . ${first[0]}3 . . . . . . . ${second[0]}2 . . . . . . . ${second[0]}3 . . . . . . .`, { inst: BASS, vol: 9 });
  });
  song(cart, 0, 'tide', { bpm: 116, order: [0, 1, 2, 3, 0, 1, 2, 3] });
  song(cart, 1, 'shore', { bpm: 84, order: [4, 5] });

  // [note, loudness 0-15] for each step; speed is game frames per step
  sfx(cart, 0, 'shoot', { inst: SOFT, speed: 1, steps: [['G5', 6], ['D5', 4], ['A4', 2]] });
  sfx(cart, 1, 'thump', { inst: KICK, speed: 2, steps: [['C3', 9], ['G2', 6]] });
  sfx(cart, 2, 'zap', { inst: BUZZ, speed: 1, steps: [['C7', 7], ['G6', 7], ['C6', 6], ['G5', 4], ['C5', 2]] });
  sfx(cart, 3, 'swish', { inst: HAT, speed: 3, steps: [['C5', 3], ['E5', 5], ['G5', 4], ['C6', 2]] });
  sfx(cart, 4, 'boom', { inst: SNARE, speed: 2, steps: [['G3', 10], ['C3', 9], ['G2', 7], ['C2', 4]] });
  sfx(cart, 5, 'pop', { inst: PLUCK, speed: 2, steps: [['E5', 8], ['B5', 7], ['E6', 4]] });
  sfx(cart, 6, 'ting', { inst: CHIME, speed: 2, steps: [['B6', 7], ['F#6', 4]] });
  sfx(cart, 7, 'leak', { inst: BUZZ, speed: 4, steps: [['A3', 12], ['F3', 12], ['D3', 11], ['A2', 9]] });
  sfx(cart, 8, 'build', { inst: PLUCK, speed: 3, steps: [['D4', 10], ['A4', 10], ['D5', 9], ['D5', 4]] });
  sfx(cart, 9, 'up', { inst: CHIME, speed: 3, steps: [['D5', 10], ['F#5', 10], ['A5', 11], ['D6', 11], ['D6', 5]] });
  sfx(cart, 10, 'sell', { inst: CHIME, speed: 3, steps: [['A5', 9], ['E5', 9], ['A4', 7]] });
  sfx(cart, 11, 'deny', { inst: BUZZ, speed: 4, steps: [['E3', 9], ['E3', 0], ['E3', 9]] });
  sfx(cart, 12, 'tick', { inst: PLUCK, speed: 2, steps: [['A5', 6]] });
  sfx(cart, 13, 'pick', { inst: CHIME, speed: 3, steps: [['E5', 9], ['A5', 10], ['A5', 4]] });
  sfx(cart, 14, 'horn', { inst: LEAD, speed: 6, steps: [['D4', 10], ['D4', 10], ['A4', 11], ['A4', 11], ['A4', 6]] });
  sfx(cart, 15, 'clear', { inst: CHIME, speed: 4, steps: [['D5', 10], ['A5', 10], ['D6', 11], ['F#6', 11], ['F#6', 5]] });
  sfx(cart, 16, 'win', { inst: CHIME, speed: 6, steps: [['D5', 12], ['F#5', 12], ['A5', 12], ['D6', 13], ['F#6', 13], ['A6', 13], ['F#6', 10], ['A6', 13], ['A6', 9], ['A6', 5]] });
  sfx(cart, 17, 'lose', { inst: LEAD, speed: 8, steps: [['A4', 12], ['F4', 12], ['D4', 12], ['Bb3', 11], ['A3', 11], ['A3', 7], ['A3', 3]] });
}
