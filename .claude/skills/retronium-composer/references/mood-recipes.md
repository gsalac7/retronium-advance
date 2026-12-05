# Mood recipes

Original tunes, one per mood, checked by script: every pattern is exactly 32 steps, every note is in the
stated key (or a listed extra), and every note sits inside the piano roll (C1-C7). The strings were also built
into a project with `util.js` and saved, so they paste straight into code. They were not *heard*: play them,
trust your ears, and change what doesn't sing.

How to read a recipe:

- **Code**: one string per pattern for `pattern(cart, p, ch, text.replace(/\|/g, ' '), { inst, vol })`. The `|`
  only separates the two bars. `.` lets the note ring, `=` is note off.
- **Editor**: `step note (length)` for each note, steps counted 1-32 as the editor does. Notes use the
  editor's sharp names (it shows Bb as A#, Eb as D#, Ab as G#). A length that runs to step 32 means the note is
  "open" and rings on into the next block, which is intended.
- Channel numbers are the editor's (1-8); code channels are one less.
- Loudness is the per-note loudness (1-15): in the editor, set **loudness** under the roll before clicking notes in.

## The starter kit

Recipes use the eight instruments every new project already has (`specs.js:154-169`) plus a few to add on the
Instruments page with **+ New**. Slots 8 and up are suggestions; use any free slot. Settings are
Attack/Decay/Sustain/Release/Volume/Vibrato, each 0-15.

| Name | Slot | Kind | Settings | Use |
|---|---|---|---|---|
| square lead | 0 (built in) | Pulse 50% | 0/4/10/3, vol 12 | bright lead |
| thin lead | 1 (built in) | Pulse 25% | 0/4/8/3, vol 12 | nasal, nervous lead |
| soft bass | 2 (built in) | Drawn wave, triangle | 0/6/12/3, vol 12 | warm bass |
| saw strings | 3 (built in) | Drawn wave, saw | 4/6/11/6, vol 9 | pads, counter-lines |
| organ | 4 (built in) | Drawn wave, organ | 0/4/13/3, vol 10 | stabs, chords |
| pluck | 5 (built in) | Pulse 25% | 0/5/0/2, vol 12 | harp, arpeggios |
| hi-hat | 6 (built in) | Noise | 0/2/0/1, vol 8 | play at C7 |
| snare | 7 (built in) | Noise | 0/5/0/2, vol 11 | play at C5 |
| kick | 8 | Drawn wave, **Sine** | 0/4/0/1, vol 14 | play at C3 with **Slide down** |
| flute | 9 | Drawn wave, **Sine** | 2/5/11/5, vol 10, vibrato 2 | soft lead |
| bell | 10 | Drawn wave, **Sine** | 0/7/4/7, vol 11 | chimes, night and cave leads |
| brass | 11 | Pulse 50% | 1/4/10/3, vol 10, vibrato 1 | fanfares, heroic lead |
| shaker | 12 | Noise | 0/2/0/1, vol 4 | play at C6, quiet |
| echo | 13 | Pulse 25% | 0/5/6/4, vol 8 | echo channel |
| crash | 14 | Noise | 0/10/0/8, vol 8 | play low (C4) with **Fade out** |

In code, the same kit:

```js
const sine = Array.from({ length: 32 }, (_, i) => Math.round(7.5 + 7.5 * Math.sin((i / 32) * 2 * Math.PI)));
instrument(cart, 8, 'kick', { type: 'wave', wave: sine, a: 0, d: 4, s: 0, r: 1, vol: 14 });
instrument(cart, 9, 'flute', { type: 'wave', wave: sine, a: 2, d: 5, s: 11, r: 5, vol: 10, vib: 2 });
instrument(cart, 10, 'bell', { type: 'wave', wave: sine, a: 0, d: 7, s: 4, r: 7, vol: 11 });
instrument(cart, 11, 'brass', { type: 'pulse', duty: 2, a: 1, d: 4, s: 10, r: 3, vol: 10, vib: 1 });
instrument(cart, 12, 'shaker', { type: 'noise', a: 0, d: 2, s: 0, r: 1, vol: 4 });
instrument(cart, 13, 'echo', { type: 'pulse', duty: 1, a: 0, d: 5, s: 6, r: 4, vol: 8 });
instrument(cart, 14, 'crash', { type: 'noise', a: 0, d: 10, s: 0, r: 8, vol: 8 });
```

(`duty` is 0-3 for 12.5/25/50/75%. A project built with `makeCart` starts with the eight built-ins too.)

## Drum letters

Drum grids are 16 steps per bar, repeated to fill the pattern: `k` kick (kick at C3, **Slide down**),
`s` snare (C5), `h` hi-hat (C7), `.` nothing. Kick, snare and hat can share one channel because they never
sound on the same step. In code use the `drums()` helper from `songs-in-code.md`; in the editor, place each
letter as a 1-step note with that instrument.


## Cosy village

F major, **96 bpm**, Repeat **on**. Song order: `0 1 2 3` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: F | Dm; 1: Bb | C; 2: F | Dm; 3: Gm C | F.

The motif is three rising notes and a held one (A-C-F, then E held). Bar 2 repeats its rhythm a chord higher; bar 4 stops on C over the C chord (a question). The second half repeats bar 1, climbs to the tune's one high C6 in bar 6, and comes home to a long F with a breath before the loop. No kick or snare: cosy means soft.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | flute | 10 |
| harp | 2 | pluck | 6 |
| bass | 3 | soft bass | 9 |

**Code**

```js
const village_lead = [
  'A4 . . . C5 . F5 . E5 . . . C5 . . . | D5 . . . F5 . A5 . G5 . . . F5 . . .',
  'F5 . . . D5 . Bb4 . C5 . D5 . . . . . | E5 . . . G5 . . . C5 . . . . . . .',
  'A4 . . . C5 . F5 . E5 . . . C5 . . . | D5 . . . F5 . A5 . C6 . . . A5 . . .',
  'Bb5 . . . G5 . . . E5 . . . D5 . E5 . | F5 . . . . . . . . . . . = . . .',
];
const village_harp = [
  'F3 . A3 . C4 . A3 . F3 . A3 . C4 . A3 . | D3 . F3 . A3 . F3 . D3 . F3 . A3 . F3 .',
  'Bb2 . D3 . F3 . D3 . Bb2 . D3 . F3 . D3 . | C3 . E3 . G3 . E3 . C3 . E3 . G3 . E3 .',
  'F3 . A3 . C4 . A3 . F3 . A3 . C4 . A3 . | D3 . F3 . A3 . F3 . D3 . F3 . A3 . F3 .',
  'G3 . Bb3 . D4 . Bb3 . C3 . E3 . G3 . E3 . | F3 . A3 . C4 . A3 . F3 . A3 . C4 . A3 .',
];
const village_bass = [
  'F2 . . . . . . . C3 . . . . . . . | D2 . . . . . . . A2 . . . . . . .',
  'Bb1 . . . . . . . F2 . . . . . . . | C2 . . . . . . . G2 . . . . . . .',
  'F2 . . . . . . . C3 . . . . . . . | D2 . . . . . . . A2 . . . . . . .',
  'G2 . . . . . . . C2 . . . . . . . | F2 . . . . . . . C2 . . . . . . .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 A4 (4) · 5 C5 (2) · 7 F5 (2) · 9 E5 (4) · 13 C5 (4) · 17 D5 (4) · 21 F5 (2) · 23 A5 (2) · 25 G5 (4) · 29 F5 (4)
- lead, pattern 1 (channel 1): 1 F5 (4) · 5 D5 (2) · 7 A#4 (2) · 9 C5 (2) · 11 D5 (6) · 17 E5 (4) · 21 G5 (4) · 25 C5 (8)
- lead, pattern 2 (channel 1): 1 A4 (4) · 5 C5 (2) · 7 F5 (2) · 9 E5 (4) · 13 C5 (4) · 17 D5 (4) · 21 F5 (2) · 23 A5 (2) · 25 C6 (4) · 29 A5 (4)
- lead, pattern 3 (channel 1): 1 A#5 (4) · 5 G5 (4) · 9 E5 (4) · 13 D5 (2) · 15 E5 (2) · 17 F5 (12)
- harp, pattern 0 (channel 2): 1 F3 (2) · 3 A3 (2) · 5 C4 (2) · 7 A3 (2) · 9 F3 (2) · 11 A3 (2) · 13 C4 (2) · 15 A3 (2) · 17 D3 (2) · 19 F3 (2) · 21 A3 (2) · 23 F3 (2) · 25 D3 (2) · 27 F3 (2) · 29 A3 (2) · 31 F3 (2)
- harp, pattern 1 (channel 2): 1 A#2 (2) · 3 D3 (2) · 5 F3 (2) · 7 D3 (2) · 9 A#2 (2) · 11 D3 (2) · 13 F3 (2) · 15 D3 (2) · 17 C3 (2) · 19 E3 (2) · 21 G3 (2) · 23 E3 (2) · 25 C3 (2) · 27 E3 (2) · 29 G3 (2) · 31 E3 (2)
- harp, pattern 2 (channel 2): 1 F3 (2) · 3 A3 (2) · 5 C4 (2) · 7 A3 (2) · 9 F3 (2) · 11 A3 (2) · 13 C4 (2) · 15 A3 (2) · 17 D3 (2) · 19 F3 (2) · 21 A3 (2) · 23 F3 (2) · 25 D3 (2) · 27 F3 (2) · 29 A3 (2) · 31 F3 (2)
- harp, pattern 3 (channel 2): 1 G3 (2) · 3 A#3 (2) · 5 D4 (2) · 7 A#3 (2) · 9 C3 (2) · 11 E3 (2) · 13 G3 (2) · 15 E3 (2) · 17 F3 (2) · 19 A3 (2) · 21 C4 (2) · 23 A3 (2) · 25 F3 (2) · 27 A3 (2) · 29 C4 (2) · 31 A3 (2)
- bass, pattern 0 (channel 3): 1 F2 (8) · 9 C3 (8) · 17 D2 (8) · 25 A2 (8)
- bass, pattern 1 (channel 3): 1 A#1 (8) · 9 F2 (8) · 17 C2 (8) · 25 G2 (8)
- bass, pattern 2 (channel 3): 1 F2 (8) · 9 C3 (8) · 17 D2 (8) · 25 A2 (8)
- bass, pattern 3 (channel 3): 1 G2 (8) · 9 C2 (8) · 17 F2 (8) · 25 C2 (8)

**Shaker** on channel 4 (code 3): `shaker`, C6, loudness 4, every pattern: `. . C6 . . . C6 C6` repeated (in the editor: steps 3, 7, 8, 11, 15, 16, and so on, each 1 step long).

## Heroic overworld

D major with a borrowed C (Mixolydian colour), **132 bpm**, Repeat **on**. Song order: `0 1 2 3` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: D | C; 1: G | D; 2: Bm | G; 3: A | A.

The hook is the dotted leap A4 to D5 (a rising fourth, the most "forward!" interval), then a climb to A5. The C major chord in bar 2 (a flat seventh in D) gives the open, adventurous lift. Pattern 3 ends on two bars of A (the V chord) with the bass climbing C#3-E3, so the loop lands back on D like an arrival. Use the fill drum bar (snare 16ths) only in the last pattern.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | brass | 11 |
| counter | 2 | saw strings | 7 |
| bass | 3 | soft bass | 11 |

**Code**

```js
const heroic_lead = [
  'A4 . . D5 . . . . E5 . F#5 . A5 . . . | G5 . . . E5 . C5 . . . E5 . G5 . . .',
  'B5 . . A5 . . G5 . D5 . . . G5 . A5 . | F#5 . . . . . . . D5 . . . = . . .',
  'F#5 . . . D5 . B4 . . . D5 . F#5 . . . | G5 . . . B5 . . . A5 . G5 . D5 . . .',
  'E5 . . . A5 . . . C#6 . . . B5 . A5 . | E5 . . . . . . . C#5 . . . E5 . . .',
];
const heroic_counter = [
  'F#4 . . . . . . . . . . . . . . . | E4 . . . . . . . . . . . . . . .',
  'D4 . . . . . . . . . . . . . . . | F#4 . . . . . . . . . . . . . . .',
  'D4 . . . . . . . . . . . . . . . | D4 . . . . . . . . . . . . . . .',
  'C#4 . . . . . . . . . . . . . . . | E4 . . . . . . . C#4 . . . . . . .',
];
const heroic_bass = [
  'D2 . D3 . D2 . D3 . D2 . D3 . A2 . D3 . | C2 . C3 . C2 . C3 . C2 . C3 . G2 . C3 .',
  'G2 . G3 . G2 . G3 . G2 . G3 . D3 . G3 . | D2 . D3 . D2 . D3 . A2 . D3 . A2 . A2 .',
  'B1 . B2 . B1 . B2 . B1 . B2 . F#2 . B2 . | G2 . G3 . G2 . G3 . G2 . G3 . D3 . G3 .',
  'A1 . A2 . A1 . A2 . A1 . A2 . E2 . A2 . | A1 . A2 . A1 . A2 . E2 . E2 . C#3 . E3 .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 A4 (3) · 4 D5 (5) · 9 E5 (2) · 11 F#5 (2) · 13 A5 (4) · 17 G5 (4) · 21 E5 (2) · 23 C5 (4) · 27 E5 (2) · 29 G5 (4)
- lead, pattern 1 (channel 1): 1 B5 (3) · 4 A5 (3) · 7 G5 (2) · 9 D5 (4) · 13 G5 (2) · 15 A5 (2) · 17 F#5 (8) · 25 D5 (4)
- lead, pattern 2 (channel 1): 1 F#5 (4) · 5 D5 (2) · 7 B4 (4) · 11 D5 (2) · 13 F#5 (4) · 17 G5 (4) · 21 B5 (4) · 25 A5 (2) · 27 G5 (2) · 29 D5 (4)
- lead, pattern 3 (channel 1): 1 E5 (4) · 5 A5 (4) · 9 C#6 (4) · 13 B5 (2) · 15 A5 (2) · 17 E5 (8) · 25 C#5 (4) · 29 E5 (4)
- counter, pattern 0 (channel 2): 1 F#4 (16) · 17 E4 (16)
- counter, pattern 1 (channel 2): 1 D4 (16) · 17 F#4 (16)
- counter, pattern 2 (channel 2): 1 D4 (16) · 17 D4 (16)
- counter, pattern 3 (channel 2): 1 C#4 (16) · 17 E4 (8) · 25 C#4 (8)
- bass, pattern 0 (channel 3): 1 D2 (2) · 3 D3 (2) · 5 D2 (2) · 7 D3 (2) · 9 D2 (2) · 11 D3 (2) · 13 A2 (2) · 15 D3 (2) · 17 C2 (2) · 19 C3 (2) · 21 C2 (2) · 23 C3 (2) · 25 C2 (2) · 27 C3 (2) · 29 G2 (2) · 31 C3 (2)
- bass, pattern 1 (channel 3): 1 G2 (2) · 3 G3 (2) · 5 G2 (2) · 7 G3 (2) · 9 G2 (2) · 11 G3 (2) · 13 D3 (2) · 15 G3 (2) · 17 D2 (2) · 19 D3 (2) · 21 D2 (2) · 23 D3 (2) · 25 A2 (2) · 27 D3 (2) · 29 A2 (2) · 31 A2 (2)
- bass, pattern 2 (channel 3): 1 B1 (2) · 3 B2 (2) · 5 B1 (2) · 7 B2 (2) · 9 B1 (2) · 11 B2 (2) · 13 F#2 (2) · 15 B2 (2) · 17 G2 (2) · 19 G3 (2) · 21 G2 (2) · 23 G3 (2) · 25 G2 (2) · 27 G3 (2) · 29 D3 (2) · 31 G3 (2)
- bass, pattern 3 (channel 3): 1 A1 (2) · 3 A2 (2) · 5 A1 (2) · 7 A2 (2) · 9 A1 (2) · 11 A2 (2) · 13 E2 (2) · 15 A2 (2) · 17 A1 (2) · 19 A2 (2) · 21 A1 (2) · 23 A2 (2) · 25 E2 (2) · 27 E2 (2) · 29 C#3 (2) · 31 E3 (2)

**Drums** (channel 4): `k . . . s . . . k . k . s . . .` then `k . . . s . . . k . k . s . s s` per pattern, repeating; in the last pattern make bar 2 `k . . . s . . . s . s s s s s s`. **Hats** (channel 5): hi-hat `. . C7 .` repeated, loudness 4.

## Sad / farewell

D minor (harmonic minor C# at the cadences), **72 bpm**, Repeat **on**. Song order: `0 1 2 3` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: Dm | Bb; 1: Gm | A; 2: Dm | F; 3: Gm A | Dm.

Each phrase is a sigh: a long note, then a step down onto a chord tone (E5 to D5, C5 to Bb4). Bar 2 is bar 1 moved down a third (a falling sequence). Bar 6 rises to C6 over the F major chord: one moment of warmth, then it falls back. No drums; a slow attack on the strings. Give the last melody note **Vibrato** if your flute has none.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | flute (vibrato 4) | 10 |
| strings | 2 | saw strings | 7 |
| bass | 3 | soft bass | 8 |

**Code**

```js
const sad_lead = [
  'A5 . . . . . F5 . E5 . . . D5 . . . | F5 . . . . . D5 . C5 . . . Bb4 . . .',
  'G5 . . . Bb5 . . . A5 . . . G5 . . . | E5 . . . . . . . C#5 . . . . . = .',
  'A5 . . . . . F5 . E5 . . . D5 . . . | C6 . . . . . A5 . G5 . . . F5 . . .',
  'Bb5 . . . A5 . G5 . A5 . . . C#5 . . . | D5 . . . . . . . . . . . = . . .',
];
const sad_strings = [
  'F4 . . . . . . . . . . . . . . . | F4 . . . . . . . . . . . . . . .',
  'D4 . . . . . . . . . . . . . . . | C#4 . . . . . . . . . . . . . . .',
  'F4 . . . . . . . . . . . . . . . | F4 . . . . . . . . . . . . . . .',
  'D4 . . . . . . . C#4 . . . . . . . | D4 . . . . . . . . . . . . . . .',
];
const sad_bass = [
  'D2 . . . . . . . . . . . . . . . | Bb1 . . . . . . . . . . . . . . .',
  'G1 . . . . . . . . . . . . . . . | A1 . . . . . . . . . . . . . . .',
  'D2 . . . . . . . . . . . . . . . | F2 . . . . . . . . . . . . . . .',
  'G1 . . . . . . . A1 . . . . . . . | D2 . . . . . . . . . . . . . . .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 A5 (6) · 7 F5 (2) · 9 E5 (4) · 13 D5 (4) · 17 F5 (6) · 23 D5 (2) · 25 C5 (4) · 29 A#4 (4)
- lead, pattern 1 (channel 1): 1 G5 (4) · 5 A#5 (4) · 9 A5 (4) · 13 G5 (4) · 17 E5 (8) · 25 C#5 (6)
- lead, pattern 2 (channel 1): 1 A5 (6) · 7 F5 (2) · 9 E5 (4) · 13 D5 (4) · 17 C6 (6) · 23 A5 (2) · 25 G5 (4) · 29 F5 (4)
- lead, pattern 3 (channel 1): 1 A#5 (4) · 5 A5 (2) · 7 G5 (2) · 9 A5 (4) · 13 C#5 (4) · 17 D5 (12)
- strings, pattern 0 (channel 2): 1 F4 (16) · 17 F4 (16)
- strings, pattern 1 (channel 2): 1 D4 (16) · 17 C#4 (16)
- strings, pattern 2 (channel 2): 1 F4 (16) · 17 F4 (16)
- strings, pattern 3 (channel 2): 1 D4 (8) · 9 C#4 (8) · 17 D4 (16)
- bass, pattern 0 (channel 3): 1 D2 (16) · 17 A#1 (16)
- bass, pattern 1 (channel 3): 1 G1 (16) · 17 A1 (16)
- bass, pattern 2 (channel 3): 1 D2 (16) · 17 F2 (16)
- bass, pattern 3 (channel 3): 1 G1 (8) · 9 A1 (8) · 17 D2 (16)

## Tense / danger

E Phrygian (E F G A B C D) with a tritone A#, **144 bpm**, Repeat **on**. Song order: `0 1` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: E (with F) | E; 1: E | E.

The bass never leaves E for long, and its one neighbour is F, a half step above: the Phrygian "something is wrong" sound. The lead is two notes a half step apart (B and C), so it can't settle. The pad holds G, then moves to A# (a tritone against E) and B. The kick plays a heartbeat (two close hits), hats tick every step very quietly. Pattern 1 lifts the lead up a fourth to raise the stakes.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | thin lead | 9 |
| bass | 3 | pulse bass: square lead copy, sustain 6, decay 3 | 11 |
| pad | 2 | saw strings | 6 |

**Code**

```js
const danger_lead = [
  'B4 . . . . . C5 . . . B4 . . . . . | B4 . . . . . C5 . . . D5 . C5 . B4 .',
  'E5 . . . . . F5 . . . E5 . . . . . | E5 . . . F5 . G5 . F5 . E5 . D5 . C5 .',
];
const danger_bass = [
  'E2 . E2 . E2 . E2 . F2 . F2 . E2 . E2 . | E2 . E2 . E2 . E2 . G2 . F2 . E2 . D2 .',
  'E2 . E2 . E2 . E2 . F2 . F2 . E2 . E2 . | E2 . E2 . E2 . E2 . G2 . F2 . E2 . D2 .',
];
const danger_pad = [
  'G4 . . . . . . . . . . . . . . . | G4 . . . . . . . A#4 . . . . . . .',
  'G4 . . . . . . . . . . . . . . . | A#4 . . . . . . . B4 . . . . . . .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 B4 (6) · 7 C5 (4) · 11 B4 (6) · 17 B4 (6) · 23 C5 (4) · 27 D5 (2) · 29 C5 (2) · 31 B4 (2)
- lead, pattern 1 (channel 1): 1 E5 (6) · 7 F5 (4) · 11 E5 (6) · 17 E5 (4) · 21 F5 (2) · 23 G5 (2) · 25 F5 (2) · 27 E5 (2) · 29 D5 (2) · 31 C5 (2)
- bass, pattern 0 (channel 3): 1 E2 (2) · 3 E2 (2) · 5 E2 (2) · 7 E2 (2) · 9 F2 (2) · 11 F2 (2) · 13 E2 (2) · 15 E2 (2) · 17 E2 (2) · 19 E2 (2) · 21 E2 (2) · 23 E2 (2) · 25 G2 (2) · 27 F2 (2) · 29 E2 (2) · 31 D2 (2)
- bass, pattern 1 (channel 3): 1 E2 (2) · 3 E2 (2) · 5 E2 (2) · 7 E2 (2) · 9 F2 (2) · 11 F2 (2) · 13 E2 (2) · 15 E2 (2) · 17 E2 (2) · 19 E2 (2) · 21 E2 (2) · 23 E2 (2) · 25 G2 (2) · 27 F2 (2) · 29 E2 (2) · 31 D2 (2)
- pad, pattern 0 (channel 2): 1 G4 (16) · 17 G4 (8) · 25 A#4 (8)
- pad, pattern 1 (channel 2): 1 G4 (16) · 17 A#4 (8) · 25 B4 (8)

**Drums** (channel 4): `k . k . . . . . k . k . . . . .` then `k . k . . . . . k . k . . . s .` per pattern, repeating. **Hats** (channel 5): hi-hat `C7` repeated, loudness 3.

## Mysterious cave

D whole-tone (D E F# G# A# C), **80 bpm**, Repeat **on**. Song order: `0 1` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: D drone; 1: C drone.

A whole-tone scale has no "home" note, so the tune floats without resolving. The drone moves down a whole step between the two patterns, which feels like going deeper rather than going somewhere. Drips are single high notes at irregular places. Leave lots of silence.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | bell | 9 |
| bass | 2 | soft bass | 7 |
| drips | 5 | bell, effect Short | 5 |

**Code**

```js
const cave_lead = [
  'D5 . . . . . F#5 . . . G#5 . . . . . | A#5 . . . . . G#5 . . . . . E5 . . .',
  'D5 . . . . . F#5 . . . G#5 . . . C6 . | A#5 . . . . . . . . . . . = . . .',
];
const cave_bass = [
  'D2 . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
  'C2 . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
];
const cave_drips = [
  '. . . . . . . . . . . . . . C7 . | . . . . . . A#6 . . . . . . . . .',
  '. . . . . . . . . . . G#6 . . . . | . . . . . . . . . . C7 . . . . .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 D5 (6) · 7 F#5 (4) · 11 G#5 (6) · 17 A#5 (6) · 23 G#5 (6) · 29 E5 (4)
- lead, pattern 1 (channel 1): 1 D5 (6) · 7 F#5 (4) · 11 G#5 (4) · 15 C6 (2) · 17 A#5 (12)
- bass, pattern 0 (channel 2): 1 D2 (32)
- bass, pattern 1 (channel 2): 1 C2 (32)
- drips, pattern 0 (channel 5): 15 C7 (8) · 23 A#6 (10)
- drips, pattern 1 (channel 5): 12 G#6 (15) · 27 C7 (6)

Echo the lead on channel 7 (code 6), 3 steps late, loudness 4, with `echo` (pulse 25%): in code with `echo(cart, [p0, p1], 0, 6, 3, { inst: ECHO, vol: 4 })`; in the editor, Copy channel 1, Paste on channel 7, drag every note 3 steps right and lower the loudness strip. A note that would pass step 32 belongs at the start of the next block instead (here none does).

## Victory fanfare

C major, **150 bpm**, Repeat **off**. Song order: `0` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: C F | G C.

Two arpeggios climb (C-E-G, then F-A-C), the second higher than the first; bar 2 pauses on B and D (the G chord, the lean) and lands on a long C6. The harmony shadows the lead below it, mostly in sixths and thirds. Repeat off: it plays once. In code: `music("win")`, then go back to the level song when `musicpos()` is `null`.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | brass | 12 |
| harmony | 2 | square lead | 8 |
| bass | 3 | soft bass | 10 |

**Code**

```js
const fanfare_lead = [
  'C5 . E5 . G5 . . . F5 . A5 . C6 . . . | B5 . . . D6 . . . C6 . . . . . = .',
];
const fanfare_harmony = [
  'E4 . G4 . C5 . . . A4 . C5 . F5 . . . | G5 . . . B5 . . . E5 . . . . . = .',
];
const fanfare_bass = [
  'C3 . . . C3 . . . F2 . . . F2 . . . | G2 . . . G2 . . . C2 . . . . . = .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 C5 (2) · 3 E5 (2) · 5 G5 (4) · 9 F5 (2) · 11 A5 (2) · 13 C6 (4) · 17 B5 (4) · 21 D6 (4) · 25 C6 (6)
- harmony, pattern 0 (channel 2): 1 E4 (2) · 3 G4 (2) · 5 C5 (4) · 9 A4 (2) · 11 C5 (2) · 13 F5 (4) · 17 G5 (4) · 21 B5 (4) · 25 E5 (6)
- bass, pattern 0 (channel 3): 1 C3 (4) · 5 C3 (4) · 9 F2 (4) · 13 F2 (4) · 17 G2 (4) · 21 G2 (4) · 25 C2 (6)

**Drums** (channel 4): `s . . . . . . . . . . . s s s s` then `k . . . . . . . k . . . . . . .` per pattern, repeating.

A crash on channel 5: `crash` (noise, decay 10, sustain 0, release 8) at C4, step 17, effect **Fade out**.

## Boss battle

A harmonic minor, **168 bpm**, Repeat **on**. Song order: `0 1 2 3` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: Am | F; 1: Dm | E; 2: Am | F; 3: Dm | E.

The octave-jumping bass riff is the engine; its turn at the end of each bar (G-G# into A, E-F into F) keeps it pushing. The lead uses the raised G# over E for the harmonic-minor bite and puts a B against the F chord (a tritone) on purpose. The arpeggio runs 16th notes, one chord note per step, quietly on channel 6 where an effect may borrow it without the song falling apart. The drum line mixes hats into the kick/snare channel to save a channel: snare on beats 2 and 4, kick on beat 1, just before beat 2, and twice on beat 3.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | square lead | 11 |
| bass | 3 | soft bass | 12 |
| arp | 6 | pluck | 5 |

**Code**

```js
const boss_lead = [
  'A5 . . . E5 . . . A5 . B5 . C6 . . . | B5 . . . A5 . F5 . . . E5 . F5 . . .',
  'D6 . . . . . C6 . B5 . A5 . . . F5 . | E5 . . . . . . . G#5 . . . B5 . . .',
  'C6 . . . B5 . A5 . E6 . . . D6 . C6 . | D6 . . . C6 . A5 . F5 . . . A5 . . .',
  'F5 . . . A5 . D6 . F6 . . . E6 . D6 . | E6 . . . . . . . G#5 . . . B5 . D6 .',
];
const boss_bass = [
  'A2 . A3 . A2 . A3 . A2 . A3 . G3 . G#3 . | F2 . F3 . F2 . F3 . F2 . F3 . E3 . F3 .',
  'D2 . D3 . D2 . D3 . D2 . D3 . E3 . F3 . | E2 . E3 . E2 . E3 . G#2 . B2 . E3 . G#3 .',
  'A2 . A3 . A2 . A3 . A2 . A3 . G3 . G#3 . | F2 . F3 . F2 . F3 . F2 . F3 . E3 . F3 .',
  'D2 . D3 . D2 . D3 . D2 . D3 . E3 . F3 . | E2 . E3 . E2 . E3 . G#2 . B2 . E3 . G#3 .',
];
const boss_arp = [
  'A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 E5 C5 | F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4',
  'D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A4 F4 | E4 G#4 B4 G#4 E4 G#4 B4 G#4 E4 G#4 B4 G#4 E4 G#4 B4 G#4',
  'A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 E5 C5 A4 C5 E5 C5 | F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4 F4 A4 C5 A4',
  'D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A4 F4 D4 F4 A4 F4 | E4 G#4 B4 G#4 E4 G#4 B4 G#4 E4 G#4 B4 G#4 E4 G#4 B4 G#4',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 A5 (4) · 5 E5 (4) · 9 A5 (2) · 11 B5 (2) · 13 C6 (4) · 17 B5 (4) · 21 A5 (2) · 23 F5 (4) · 27 E5 (2) · 29 F5 (4)
- lead, pattern 1 (channel 1): 1 D6 (6) · 7 C6 (2) · 9 B5 (2) · 11 A5 (4) · 15 F5 (2) · 17 E5 (8) · 25 G#5 (4) · 29 B5 (4)
- lead, pattern 2 (channel 1): 1 C6 (4) · 5 B5 (2) · 7 A5 (2) · 9 E6 (4) · 13 D6 (2) · 15 C6 (2) · 17 D6 (4) · 21 C6 (2) · 23 A5 (2) · 25 F5 (4) · 29 A5 (4)
- lead, pattern 3 (channel 1): 1 F5 (4) · 5 A5 (2) · 7 D6 (2) · 9 F6 (4) · 13 E6 (2) · 15 D6 (2) · 17 E6 (8) · 25 G#5 (4) · 29 B5 (2) · 31 D6 (2)
- bass, pattern 0 (channel 3): 1 A2 (2) · 3 A3 (2) · 5 A2 (2) · 7 A3 (2) · 9 A2 (2) · 11 A3 (2) · 13 G3 (2) · 15 G#3 (2) · 17 F2 (2) · 19 F3 (2) · 21 F2 (2) · 23 F3 (2) · 25 F2 (2) · 27 F3 (2) · 29 E3 (2) · 31 F3 (2)
- bass, pattern 1 (channel 3): 1 D2 (2) · 3 D3 (2) · 5 D2 (2) · 7 D3 (2) · 9 D2 (2) · 11 D3 (2) · 13 E3 (2) · 15 F3 (2) · 17 E2 (2) · 19 E3 (2) · 21 E2 (2) · 23 E3 (2) · 25 G#2 (2) · 27 B2 (2) · 29 E3 (2) · 31 G#3 (2)
- bass, pattern 2 (channel 3): 1 A2 (2) · 3 A3 (2) · 5 A2 (2) · 7 A3 (2) · 9 A2 (2) · 11 A3 (2) · 13 G3 (2) · 15 G#3 (2) · 17 F2 (2) · 19 F3 (2) · 21 F2 (2) · 23 F3 (2) · 25 F2 (2) · 27 F3 (2) · 29 E3 (2) · 31 F3 (2)
- bass, pattern 3 (channel 3): 1 D2 (2) · 3 D3 (2) · 5 D2 (2) · 7 D3 (2) · 9 D2 (2) · 11 D3 (2) · 13 E3 (2) · 15 F3 (2) · 17 E2 (2) · 19 E3 (2) · 21 E2 (2) · 23 E3 (2) · 25 G#2 (2) · 27 B2 (2) · 29 E3 (2) · 31 G#3 (2)
- arp (channel 6), every step a 1-step note: pattern 0: `A4 C5 E5 C5` four times, then `F4 A4 C5 A4` four times; pattern 1: `D4 F4 A4 F4` four times, then `E4 G#4 B4 G#4` four times; pattern 2: `A4 C5 E5 C5` four times, then `F4 A4 C5 A4` four times; pattern 3: `D4 F4 A4 F4` four times, then `E4 G#4 B4 G#4` four times. Faster to place one bar and use Copy/Paste, or write it in code.

**Drums** (channel 4): `k . h k s . h . k k h . s . h h` per pattern, repeating.

## Shop

G major, **116 bpm**, Repeat **on**. Song order: `0 1` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: G | Em; 1: Am D | G.

Swing without a swing setting: every pair is written long-short (3 steps + 1 step), as in G5 (3) A5 (1). Bar 2 is bar 1 moved down a third. The bass walks in quarter notes through the chord; organ stabs on the off-beats are cut short (a note then a note off one step later in code, or the Short effect in the editor). The final D5 is a pickup that leads back to G5.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | square lead | 10 |
| bass | 3 | soft bass | 10 |
| stabs | 2 | organ, effect Short | 7 |

**Code**

```js
const shop_lead = [
  'G5 . . A5 B5 . . G5 D5 . . . . . . . | E5 . . F#5 G5 . . E5 B4 . . . . . . .',
  'C5 . . E5 A5 . . . F#5 . . E5 D5 . . . | G5 . . . . . . . = . . . D5 . . .',
];
const shop_bass = [
  'G2 . . . B2 . . . D3 . . . B2 . . . | E2 . . . G2 . . . B2 . . . G2 . . .',
  'A2 . . . C3 . . . D3 . . . F#2 . . . | G2 . . . D3 . . . G2 . . . D2 . . .',
];
const shop_stabs = [
  '. . B3 = . . B3 = . . B3 = . . B3 = | . . G3 = . . G3 = . . G3 = . . G3 =',
  '. . C4 = . . C4 = . . A3 = . . A3 = | . . B3 = . . B3 = . . B3 = . . B3 =',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 G5 (3) · 4 A5 (1) · 5 B5 (3) · 8 G5 (1) · 9 D5 (8) · 17 E5 (3) · 20 F#5 (1) · 21 G5 (3) · 24 E5 (1) · 25 B4 (8)
- lead, pattern 1 (channel 1): 1 C5 (3) · 4 E5 (1) · 5 A5 (4) · 9 F#5 (3) · 12 E5 (1) · 13 D5 (4) · 17 G5 (8) · 29 D5 (4)
- bass, pattern 0 (channel 3): 1 G2 (4) · 5 B2 (4) · 9 D3 (4) · 13 B2 (4) · 17 E2 (4) · 21 G2 (4) · 25 B2 (4) · 29 G2 (4)
- bass, pattern 1 (channel 3): 1 A2 (4) · 5 C3 (4) · 9 D3 (4) · 13 F#2 (4) · 17 G2 (4) · 21 D3 (4) · 25 G2 (4) · 29 D2 (4)
- stabs, pattern 0 (channel 2): 3 B3 (1) · 7 B3 (1) · 11 B3 (1) · 15 B3 (1) · 19 G3 (1) · 23 G3 (1) · 27 G3 (1) · 31 G3 (1)
- stabs, pattern 1 (channel 2): 3 C4 (1) · 7 C4 (1) · 11 A3 (1) · 15 A3 (1) · 19 B3 (1) · 23 B3 (1) · 27 B3 (1) · 31 B3 (1)

**Drums** (channel 4): `k . . . s . . . k . . k s . . .` per pattern, repeating. **Hats** (channel 5): hi-hat `C7 . . C7` repeated, loudness 4.

## Game over

C minor, **76 bpm**, Repeat **off**. Song order: `0` (pattern numbers counted from this song's first pattern). Chords per pattern: 0: Ab G | Cm.

A slow fall from G5 to B4 over Ab and G (the "bVI to V" darkening), then a long C. The harmony holds C5 against the Ab chord, B4 against G (the leading note), then drops to Eb4, so the last chord is a bare C minor (C and Eb, no fifth). Repeat off. For a longer tail, give the lead a high Release (10+) rather than the Fade out effect, which always lasts 4 steps.

| Part | Channel | Instrument | Loudness |
|---|---|---|---|
| lead | 1 | flute | 10 |
| harmony | 2 | saw strings | 7 |
| bass | 3 | soft bass | 9 |

**Code**

```js
const gameover_lead = [
  'G5 . . . F5 . Eb5 . D5 . . . B4 . . . | C5 . . . . . . . . . . . . . = .',
];
const gameover_bass = [
  'Ab2 . . . . . . . G2 . . . . . . . | C2 . . . . . . . . . . . . . = .',
];
const gameover_harmony = [
  'C5 . . . . . . . B4 . . . . . . . | Eb4 . . . . . . . . . . . . . = .',
];
```

**Editor**

- lead, pattern 0 (channel 1): 1 G5 (4) · 5 F5 (2) · 7 D#5 (2) · 9 D5 (4) · 13 B4 (4) · 17 C5 (14)
- bass, pattern 0 (channel 3): 1 G#2 (8) · 9 G2 (8) · 17 C2 (14)
- harmony, pattern 0 (channel 2): 1 C5 (8) · 9 B4 (8) · 17 D#4 (14)

## Moods without a full recipe

The SKILL.md mood table covers these; quick starting points:

- **Title screen**: take the game's main theme (for a JRPG, often the heroic recipe) and build it in layers over
  four blocks: block 1 bass and pad only, block 2 adds the arpeggio, block 3 adds drums, block 4 the full lead.
  Use **+ Variation** for each layer and **Clear** the parts not yet playing.
- **Night**: the cosy village recipe at 66 bpm with `bell` instead of `flute`, the harp's loudness at 4,
  the shaker removed, and every other lead note deleted so the tune has gaps.
- **Underwater**: F Lydian (F G A B C D E). Alternate F and G major chords every two bars. Arpeggio on `soft bass`
  or `flute` placed on steps 1, 4, 7, 10, 13 of each bar (groups of three against the beat: the sway), a `flute`
  lead with vibrato 5, no noise instruments at all.
