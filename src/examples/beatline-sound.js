// =====================================================================
//  beatline-sound.js: instruments, the songs and the sound effects
// ---------------------------------------------------------------------
//  The songs in beatline-songs.js are chords plus a tune. This file
//  turns each one into a full arrangement on six channels:
//
//    channel 0  lead      the tune (the note charts are drafted from it)
//    channel 1  harmony   the chord's notes one after another (an arpeggio)
//    channel 2  pad       one long chord note, or the second note of a stab
//    channel 3  bass      the chord's root, in one of six rhythms
//    channel 4  drums     kick, snare and the count-in sticks
//    channel 5  hats      hi-hats
//
//  Channels 6 and 7 are kept free for sound effects. A rhythm game must
//  never let a hit sound cut a note out of the music, so the game always
//  names one of those two channels when it calls sfx().
//
//  Every part is a 16-step bar written with letters for "which note of
//  the chord" (o root, 5 fifth, ...), so one bar of bass works under any
//  chord. Songs 0-3 are the four songs, 4-7 the same songs at three
//  quarters speed for practice (same patterns, lower bpm), 8 the title
//  tune and 9 the metronome of the calibration screen.
// =====================================================================

import { instrument, song, sfx, pcm } from './util.js';
import { cellIndex, PATTERN_ROWS } from '../console/specs.js';
import { noteToMidi } from '../console/sound.js';
import { SONGS, TITLE_TUNE } from './beatline-songs.js';

export const CH = { lead: 0, harmony: 1, pad: 2, bass: 3, drums: 4, hats: 5 };
export const INST = { lead: 0, flute: 1, pluck: 2, strings: 3, bass: 4, pick: 5, kick: 6, snare: 7, hat: 8, stick: 9, chime: 10, tick: 11, organ: 12, brass: 13, buzz: 14, open: 15 };
export const CLICK_PATTERN = 52, CLICK_BPM = 100;

const TAU = Math.PI * 2;
const PC = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

/** "Am" -> { root: 9, third: 3, fifth: 7 }: the root as a pitch class, the others as semitones above it. */
export function chord(name) {
  const m = /^([A-G][#b]?)(m?)$/.exec(name);
  if (!m) throw new Error(`beatline: bad chord "${name}"`);
  return { root: PC[m[1]], third: m[2] ? 3 : 4, fifth: 7 };
}

// One bar (16 steps) of each ready-made part. Letters are chord notes, "." is nothing.
const BASS = {
  two: 'o . . . . . . . o . . . 5 . . .',
  bounce: 'o . O . o . O . o . O . 5 . O .',
  walk: 'o . . . 3 . . . 5 . . . 3 . . .',
  drive: 'o . o . o . o . o . o . o . 5 .',
  gallop: 'o . o o o . o o o . o o o . 5 5',
  long: 'o . . . . . . . . . . . . . . .',
};
const ARP = {
  none: '.',
  eight: 'o . 3 . 5 . 3 . o . 3 . 5 . O .',
  broken: 'o . 5 . 3 . 5 . o . 5 . 3 . 5 .',
  up: 'o 3 5 3 o 3 5 3 o 3 5 O 5 3 5 3',
  fast: 'o 5 O 5 3 5 O 5 o 5 O 5 3 5 O 5',
  stab: '. . 5 . . . 5 . . . 5 . . . 5 .',
};
const DRUMS = {
  soft: ['k . . . s . . . k . k . s . . .', 'h . h . h . h . h . h . h . h .'],
  softfill: ['k . . . s . . . k . s . s . s s', 'h . h . h . h . h . . . . . . .'],
  brush: ['k . . . . . . . s . . . . . . .', '. . h . . . h . . . h . . . h .'],
  hop: ['k . . . s . . k . . k . s . . .', '. . h . . . h . . . h . . . h .'],
  hopfill: ['k . . . s . . k . . s . s s . s', '. . h . . . h . . . . . . . . .'],
  drive: ['k . . . s . k . k . . . s . . .', 'h . h . h . h . h . h . h . x .'],
  drivefill: ['k . . . s . k . k . s . s s s s', 'h . h . h . h . h . . . . . . .'],
  rush: ['k . . k s . . . k . k . s . . k', 'h h h h h h h h h h h h h h x .'],
  rushfill: ['k . . k s . . . k . s s k . s s', 'h h h h h h h h . . . . . . . .'],
  half: ['k . . . . . . . s . . . . . . .', 'h . . . h . . . h . . . h . . .'],
  count: ['c . . . c . . . c . . . c . . .', '.'],
  end: ['k . . . . . . . . . . . . . . .', 'x . . . . . . . . . . . . . . .'],
};
const KIT = { k: [60, INST.kick, 14], s: [60, INST.snare, 11], c: [84, INST.stick, 11], h: [84, INST.hat, 6], x: [84, INST.open, 7] };

// Write one cell of a pattern: note (a MIDI number), instrument, loudness 1-15, effect.
function put(cart, p, ch, row, note, inst, vol, fx = 0) {
  const i = cellIndex(p, ch, row);
  cart.patterns[i] = note; cart.patterns[i + 1] = inst; cart.patterns[i + 2] = vol; cart.patterns[i + 3] = fx;
}
const steps = (text) => text.replace(/\|/g, ' ').trim().split(/\s+/);

// A chord-letter bar onto a channel. `low` is the lowest note the root may take:
// the root lands in the octave starting there, so a bass line never jumps about.
function part(cart, p, ch, bar, text, chordName, low, inst, vol, fx = 0) {
  const c = chord(chordName), root = low + ((c.root - low) % 12 + 12) % 12;
  const at = { o: 0, 3: c.third, 5: c.fifth, O: 12 };
  const s = steps(text);
  for (let i = 0; i < 16; i++) {
    const letter = s[i % s.length];
    if (letter in at) put(cart, p, ch, bar * 16 + i, root + at[letter], inst, vol, fx);
  }
}

function drumBar(cart, p, bar, name) {
  if (!DRUMS[name]) throw new Error(`beatline: no drum bar called "${name}"`);
  DRUMS[name].forEach((text, k) => {
    const s = steps(text);
    for (let i = 0; i < 16; i++) {
      const hit = KIT[s[i % s.length]];
      if (hit) put(cart, p, k ? CH.hats : CH.drums, bar * 16 + i, hit[0], hit[1], hit[2]);
    }
  });
}

/** Build every pattern of one song. Returns { section name: pattern number }. */
export function arrange(cart, def) {
  const numbers = {};
  Object.entries(def.sections).forEach(([name, sec], k) => {
    const p = def.base + k;
    numbers[name] = p;
    const tune = sec.mel ? steps(sec.mel) : [];
    if (sec.mel && tune.length !== PATTERN_ROWS) throw new Error(`beatline: ${def.id}/${name} has ${tune.length} steps, not ${PATTERN_ROWS}`);
    tune.forEach((s, row) => {
      if (s === '=') put(cart, p, CH.lead, row, 1, 0, 0);               // 1 is "note off"
      else if (s !== '.') put(cart, p, CH.lead, row, noteToMidi(s), INST[def.lead], 12);
    });
    const arp = sec.arp ?? def.arp, bass = sec.bass ?? def.bass, drums = sec.drums ?? def.drums, pad = sec.pad ?? def.pad;
    sec.chords.forEach((name2, bar) => {
      part(cart, p, CH.bass, bar, BASS[bass], name2, 36, bass === 'gallop' || bass === 'drive' ? INST.pick : INST.bass, 12);
      if (arp === 'stab') {            // two short notes together make a chord "chop" on the off-beats
        part(cart, p, CH.harmony, bar, ARP.stab, name2, 55, INST.organ, 8, 4);
        part(cart, p, CH.pad, bar, ARP.stab.replace(/5/g, '3'), name2, 55, INST.organ, 8, 4);
      } else {
        part(cart, p, CH.harmony, bar, ARP[arp], name2, 55, INST.pluck, 7);
        if (pad) part(cart, p, CH.pad, bar, '3 . . . . . . . . . . . . . . .', name2, 55, INST.strings, 8);
      }
      drumBar(cart, p, bar, drums[bar]);
    });
  });
  return numbers;
}

export function addSound(cart) {
  const sine = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin(i / 32 * TAU)));
  const saw = Array.from({ length: 32 }, (_, i) => Math.round(i * 15 / 31));
  const organ = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 4 * Math.sin(i / 32 * TAU) + 3.5 * Math.sin(i / 32 * 2 * TAU)));
  instrument(cart, INST.lead, 'lead', { type: 'pulse', duty: 2, d: 5, s: 9, r: 3, vol: 10, vib: 2 });
  instrument(cart, INST.flute, 'flute', { type: 'wave', wave: sine, a: 1, d: 5, s: 11, r: 4, vol: 12, vib: 3 });
  instrument(cart, INST.pluck, 'pluck', { type: 'pulse', duty: 1, d: 4, s: 0, r: 2, vol: 8 });
  instrument(cart, INST.strings, 'strings', { type: 'wave', wave: saw, a: 4, d: 6, s: 10, r: 6, vol: 6 });
  instrument(cart, INST.bass, 'round bass', { type: 'wave', d: 5, s: 11, r: 2, vol: 13 });
  instrument(cart, INST.pick, 'pick bass', { type: 'pulse', duty: 2, d: 4, s: 6, r: 2, vol: 10 });
  // The kick is a recorded sound made by a formula: a sine that drops in pitch as it fades.
  instrument(cart, INST.kick, 'kick', { type: 'sample', sample: pcm(0.16, (t) => Math.sin(TAU * (50 * t + 120 / 35 * (1 - Math.exp(-35 * t)))) * (1 - t / 0.16) ** 2), sampleNote: 60, d: 0, s: 15, r: 1, vol: 14 });
  instrument(cart, INST.snare, 'snare', { type: 'noise', d: 4, s: 0, r: 2, vol: 10 });
  instrument(cart, INST.hat, 'hi-hat', { type: 'noise', d: 1, s: 0, r: 1, vol: 6 });
  instrument(cart, INST.open, 'open hat', { type: 'noise', d: 4, s: 0, r: 3, vol: 6 });
  // Sticks and ticks are samples too: a sample starts at full loudness on its very first
  // step, so the ear can place it to the millisecond. That is what a metronome needs.
  instrument(cart, INST.stick, 'stick', { type: 'sample', sample: pcm(0.04, (t) => Math.sin(TAU * 1100 * t) * (1 - t / 0.04) ** 2), sampleNote: 84, d: 0, s: 15, r: 1, vol: 12 });
  instrument(cart, INST.tick, 'tick', { type: 'sample', sample: pcm(0.02, (t) => Math.sin(TAU * 2200 * t) * (1 - t / 0.02) ** 3), sampleNote: 60, d: 0, s: 15, r: 1, vol: 7 });
  instrument(cart, INST.chime, 'chime', { type: 'pulse', duty: 0, d: 6, s: 4, r: 4, vol: 10 });
  instrument(cart, INST.organ, 'organ', { type: 'wave', wave: organ, d: 3, s: 8, r: 2, vol: 9 });
  instrument(cart, INST.brass, 'brass', { type: 'pulse', duty: 3, a: 1, d: 4, s: 10, r: 3, vol: 10, vib: 1 });
  instrument(cart, INST.buzz, 'buzz', { type: 'pulse', duty: 3, d: 3, s: 10, r: 2, vol: 9 });

  SONGS.forEach((def, n) => {
    const numbers = arrange(cart, def);
    const order = def.order.map((name) => numbers[name]);
    song(cart, n, def.id, { bpm: def.bpm, loop: false, order });
    song(cart, n + 4, `${def.id} slow`, { bpm: def.slow, loop: false, order });   // practice: same notes, fewer beats a minute
  });
  const t = arrange(cart, TITLE_TUNE);
  song(cart, 8, 'title', { bpm: TITLE_TUNE.bpm, loop: true, order: TITLE_TUNE.order.map((name) => t[name]) });
  // The metronome: a stick on every beat, a higher one on the first beat of each bar.
  for (let row = 0; row < PATTERN_ROWS; row += 4) put(cart, CLICK_PATTERN, 0, row, row % 16 === 0 ? 91 : 84, INST.stick, 14);
  song(cart, 9, 'click', { bpm: CLICK_BPM, loop: true, order: [CLICK_PATTERN] });

  // [note, loudness 0-15] per step; speed is game frames per step
  sfx(cart, 0, 'tick', { inst: INST.tick, speed: 2, steps: [['C4', 12]] });
  sfx(cart, 1, 'shine', { inst: INST.chime, speed: 2, steps: [['E6', 9], ['B6', 8], ['B6', 4]] });
  sfx(cart, 2, 'miss', { inst: INST.buzz, speed: 3, steps: [['D3', 9], ['A2', 8], ['A2', 4]] });
  sfx(cart, 3, 'move', { inst: INST.pluck, speed: 2, steps: [['A5', 9], ['A5', 4]] });
  sfx(cart, 4, 'pick', { inst: INST.chime, speed: 3, steps: [['E5', 10], ['A5', 11], ['E6', 9], ['E6', 4]] });
  sfx(cart, 5, 'back', { inst: INST.pluck, speed: 3, steps: [['E5', 9], ['B4', 8], ['B4', 3]] });
  sfx(cart, 6, 'clear', { inst: INST.chime, speed: 5, steps: [['C5', 11], ['E5', 11], ['G5', 11], ['C6', 12], ['E6', 12], ['G6', 12], ['E6', 9], ['G6', 12], ['G6', 8], ['G6', 4]] });
  sfx(cart, 7, 'fail', { inst: INST.buzz, speed: 6, steps: [['A3', 11], ['F3', 11], ['D3', 10], ['A2', 10], ['A2', 6], ['A2', 3]] });
  sfx(cart, 8, 'count', { inst: INST.stick, speed: 2, steps: [[48, 13]] });
  sfx(cart, 9, 'whistle', { inst: INST.flute, speed: 4, steps: [['E6', 10], ['E6', 11], ['G6', 11], ['G6', 11], ['G6', 8], ['G6', 4]] });
}
