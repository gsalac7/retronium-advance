// =====================================================================
//  homestead-sound.js: instruments, six tunes and the sound effects
// ---------------------------------------------------------------------
//  Cosy means soft: slow attacks, no hard drums, effects that are short
//  and pitched like little bells. The songs use channels 0-2 (melody,
//  harp, bass) and leave 3 for a quiet shaker; effects take 4-7.
//
//  Each tune is two patterns (four bars) that loop:
//    title 0-1     spring 2-3 (C major)     summer 4-5 (G major)
//    autumn 6-7 (A minor)     winter 8-9 (D major, slow, bells)
//    night 10 (a lullaby while the clock spins)
// =====================================================================

import { instrument, pattern, song, sfx } from './util.js';

const sine = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin((i / 32) * 2 * Math.PI)));
const triangle = Array.from({ length: 32 }, (_, i) => (i < 16 ? i : 31 - i));
// a sine with a little of its octave mixed in: rounder than a square, brighter than a flute
const reed = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 5 * Math.sin((i / 32) * 2 * Math.PI) + 2.5 * Math.sin((i / 16) * 2 * Math.PI)));

const FLUTE = 0, HARP = 1, BASS = 2, SHAKER = 3, BELL = 4, BLIP = 5, THUD = 6, REED = 7;

// Repeat a short figure to fill one bar (16 steps).
const bar = (figure) => { const s = figure.split(' '); return Array.from({ length: 16 }, (_, i) => s[i % s.length]).join(' '); };
// A broken chord as a harp figure: up and back, one note every other step.
const arp = (a, b, c) => bar(`${a} . ${b} . ${c} . ${b} .`);
// A bass bar: the root, then its fifth halfway through.
const low = (root, fifth) => `${root} . . . . . . . ${fifth} . . . . . . .`;

// [melody (32 steps), [harp bar 1, harp bar 2], [bass bar 1, bass bar 2]] per pattern
const TUNES = {
  title: { bpm: 88, lead: FLUTE, first: 0, parts: [
    ['G5 . . . E5 . . . C5 . D5 . E5 . . . F5 . . . D5 . . . G4 . . . . . . .', [arp('C4', 'E4', 'G4'), arp('F3', 'A3', 'C4')], [low('C3', 'G2'), low('F2', 'G2')]],
    ['A5 . . . G5 . . . E5 . F5 . G5 . . . E5 . . . D5 . . . C5 . . . . . . .', [arp('A3', 'C4', 'E4'), arp('G3', 'B3', 'D4')], [low('A2', 'E2'), low('G2', 'C3')]],
  ] },
  spring: { bpm: 100, lead: FLUTE, first: 2, parts: [
    ['E5 . G5 . C6 . G5 . E5 . . . D5 . E5 . F5 . A5 . C6 . A5 . G5 . . . . . . .', [arp('C4', 'E4', 'G4'), arp('F3', 'A3', 'C4')], [low('C3', 'G2'), low('F2', 'C3')]],
    ['D5 . F5 . A5 . F5 . D5 . . . E5 . F5 . G5 . . . E5 . C5 . D5 . . . . . . .', [arp('D4', 'F4', 'A4'), arp('G3', 'B3', 'D4')], [low('D3', 'A2'), low('G2', 'D3')]],
  ] },
  summer: { bpm: 112, lead: REED, first: 4, shaker: true, parts: [
    ['B4 . D5 . G5 . . . A5 . G5 . E5 . D5 . E5 . G5 . B5 . . . A5 . . . . . . .', [arp('G3', 'B3', 'D4'), arp('C4', 'E4', 'G4')], [low('G2', 'D3'), low('C3', 'D3')]],
    ['G5 . . . E5 . D5 . B4 . D5 . E5 . . . D5 . B4 . A4 . B4 . G4 . . . . . . .', [arp('E3', 'G3', 'B3'), arp('D4', 'F#4', 'A4')], [low('E2', 'B2'), low('D3', 'A2')]],
  ] },
  autumn: { bpm: 88, lead: REED, first: 6, parts: [
    ['A4 . . . C5 . E5 . D5 . . . C5 . B4 . C5 . . . A4 . . . E4 . . . . . . .', [arp('A3', 'C4', 'E4'), arp('F3', 'A3', 'C4')], [low('A2', 'E2'), low('F2', 'C3')]],
    ['F5 . . . E5 . C5 . D5 . . . B4 . G4 . A4 . . . . . . . . . . . E5 . . .', [arp('G3', 'B3', 'D4'), arp('A3', 'C4', 'E4')], [low('G2', 'D3'), low('A2', 'E2')]],
  ] },
  winter: { bpm: 76, lead: BELL, first: 8, parts: [
    ['F#5 . . . . . A5 . D6 . . . . . A5 . B5 . . . . . G5 . F#5 . . . . . . .', [arp('D4', 'F#4', 'A4'), arp('G3', 'B3', 'D4')], [low('D3', 'A2'), low('G2', 'D3')]],
    ['E5 . . . . . G5 . B5 . . . . . G5 . A5 . . . . . E5 . D5 . . . . . . .', [arp('E4', 'G4', 'B4'), arp('A3', 'C#4', 'E4')], [low('E3', 'B2'), low('A2', 'D3')]],
  ] },
  night: { bpm: 70, lead: BELL, first: 10, parts: [
    ['E5 . . . . . . . C5 . . . . . . . D5 . . . . . . . G4 . . . . . . .', [arp('C4', 'E4', 'G4'), arp('G3', 'B3', 'D4')], [low('C3', 'G2'), low('G2', 'G2')]],
  ] },
};

export function addSound(cart) {
  instrument(cart, FLUTE, 'flute', { type: 'wave', wave: sine, a: 2, d: 5, s: 11, r: 5, vol: 10, vib: 2 });
  instrument(cart, HARP, 'harp', { type: 'pulse', duty: 1, a: 0, d: 6, s: 0, r: 3, vol: 6 });
  instrument(cart, BASS, 'bass', { type: 'wave', wave: triangle, a: 1, d: 6, s: 11, r: 4, vol: 11 });
  instrument(cart, SHAKER, 'shaker', { type: 'noise', a: 0, d: 2, s: 0, r: 1, vol: 3 });
  instrument(cart, BELL, 'bell', { type: 'wave', wave: sine, a: 0, d: 7, s: 4, r: 7, vol: 11 });
  instrument(cart, BLIP, 'blip', { type: 'wave', wave: triangle, a: 0, d: 3, s: 6, r: 2, vol: 9 });
  instrument(cart, THUD, 'thud', { type: 'noise', a: 0, d: 3, s: 0, r: 2, vol: 7 });
  instrument(cart, REED, 'reed', { type: 'wave', wave: reed, a: 1, d: 5, s: 10, r: 4, vol: 9, vib: 2 });

  Object.entries(TUNES).forEach(([name, tune], n) => {
    tune.parts.forEach(([lead, harp, bass], i) => {
      const p = tune.first + i;
      pattern(cart, p, 0, lead, { inst: tune.lead, vol: 10 });
      pattern(cart, p, 1, harp.join(' '), { inst: HARP, vol: 6 });
      pattern(cart, p, 2, bass.join(' '), { inst: BASS, vol: 9 });
      if (tune.shaker) pattern(cart, p, 3, '. . C6 . . . C6 C6', { inst: SHAKER, vol: 4 });
    });
    song(cart, n, name, { bpm: tune.bpm, order: tune.parts.map((_, i) => tune.first + i) });
  });

  // ---- sound effects: [note, loudness 0-15] steps; speed = game frames per step ----
  const fx = [
    ['move', BLIP, 2, [['E5', 6], ['E5', 2]]],
    ['ok', BLIP, 3, [['C5', 8], ['G5', 8], ['G5', 3]]],
    ['back', BLIP, 3, [['G4', 7], ['D4', 6], ['D4', 2]]],
    ['nope', BLIP, 4, [['E4', 6], ['C4', 6], ['C4', 2]]],
    ['till', THUD, 2, [['C4', 10], ['G3', 8], ['C3', 5], ['C3', 2]]],
    ['water', THUD, 2, [['C6', 4], ['E6', 5], ['G6', 5], ['E6', 4], ['C6', 3], ['G5', 2]]],
    ['plant', BLIP, 2, [['G4', 7], ['C5', 7], ['C5', 2]]],
    ['pop', BELL, 2, [['C5', 9], ['E5', 10], ['G5', 10], ['C6', 9], ['C6', 4]]],
    ['pick', BELL, 2, [['G5', 8], ['C6', 9], ['C6', 3]]],
    ['coin', BELL, 3, [['B5', 9], ['E6', 10], ['E6', 6], ['E6', 3]]],
    ['door', BASS, 3, [['C3', 10], ['G2', 8], ['E3', 7], ['E3', 3]]],
    ['heart', BELL, 4, [['E5', 8], ['G5', 9], ['C6', 10], ['E6', 9], ['E6', 5], ['E6', 2]]],
    ['craft', BLIP, 3, [['C4', 8], ['C4', 0], ['E4', 8], ['E4', 0], ['G4', 9], ['C5', 9], ['C5', 4]]],
    ['splash', THUD, 2, [['G5', 8], ['C5', 7], ['G4', 5], ['C4', 3]]],
    ['bite', BLIP, 2, [['C6', 10], ['C6', 0], ['C6', 10], ['C6', 4]]],
    ['cluck', REED, 2, [['A4', 7], ['E5', 8], ['A4', 5]]],
    ['bleat', REED, 3, [['E4', 8], ['F4', 8], ['E4', 7], ['F4', 6], ['E4', 4]]],
    ['morning', FLUTE, 6, [['C5', 8], ['E5', 9], ['G5', 9], ['E5', 8], ['G5', 9], ['C6', 10], ['C6', 6], ['C6', 3]]],
    ['place', THUD, 2, [['C3', 9], ['C3', 4]]],
    ['page', BLIP, 2, [['C5', 6], ['E5', 6], ['E5', 2]]],
  ];
  fx.forEach(([name, inst, speed, steps], i) => sfx(cart, i, name, { inst, speed, steps }));
}
