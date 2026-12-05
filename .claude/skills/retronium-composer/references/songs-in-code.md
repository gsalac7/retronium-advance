# Songs, instruments and sound effects in code

Three different places music can come from code, and what each can do:

| Where | Can do | Can't do |
|---|---|---|
| A game's own code (the Code tab) | Start/stop songs and effects, read the beat, play single notes and little tunes | Write patterns, songs, instruments or effects: game code has no API for that |
| This repo's example games (`src/examples/*-sound.js`) | Build every instrument, pattern, song and effect with `util.js` | — |
| A one-off Node script | Build or change a whole project and save a `.rna.json` the user opens | Merge into a project the user has open |

## 1. The game API (`src/help/api-docs.js:105-112`, `src/console/runtime.js:503-527`)

```js
music("village");          // play a song by name or number. Already playing? Does nothing (safe every frame)
music();                   // stop the music
musicvol(0.4);             // 0-1, for notes that START after this: duck under dialogue
const m = musicpos();      // { beat, secs, bpm, len, song, pos, pattern, row } or null
musicpos(16);              // jump the playing song to beat 16 (to resume after a pause)

sfx("coin");               // effect by name or number, on channels 7, 6, 5, 4 in turn
sfx("coin", 6);            // ...on a chosen channel 0-7

sound(0, "C5", 0.1, 0.6, { inst: "pluck", slide: 12 });  // one note: ch, note, secs, vol 0-1, { inst, slide semitones over secs }
play(5, "C5 E5 G5 - . C6", { bpm: 140, inst: "lead", vol: 0.7, loop: false });  // 8th-note steps: "-" holds, "." rests
quiet(5);                  // stop one channel; quiet() stops everything, music too
```

Facts that matter when composing for these:

- `musicpos().beat` counts quarter notes from the top of the song and keeps counting through loops; `len` is
  the song length in beats (`blocks × 8`). It reads the audio clock, so it never drifts (`runtime.js:389-423`).
  Rhythm games and beat-synced visuals use it: `glow = 1 - (m.beat % 1)`. See Beatline's clock
  (`src/examples/beatline-code-core.js`, search `musicpos`).
- `musicpos()` returns `null` once a song with Repeat off has finished, which is how to chain songs:

```js
// intro (Repeat off) then the loop song
let introDone = false;
function init() { music("dungeon intro"); }
function update() {
  if (!introDone && !musicpos()) { introDone = true; music("dungeon"); }
}
```

- `sound()` and `play()` borrow their channel from the music for as long as they sound (`sound.js:213-255`).
  `play()` is timed with `setTimeout`, so it is fine for jingles and blips but not for anything that must stay in
  time with the song: write those into the song instead.
- `sound()`'s `slide` glides over the whole note length. Its `inst` can be a name or a number.

## 2. Building songs in the example games (`src/examples/util.js`)

### The helpers

```js
import { instrument, pattern, song, sfx, pcm } from './util.js';

instrument(cart, i, name, over)   // util.js:122. over: { type, duty, wave, a, d, s, r, vol, vib, sample, sampleLoop, sampleNote }
pattern(cart, p, ch, text, opts)  // util.js:143. 32 steps of text; opts: { inst, vol 1-15, fx 0-5 } for every note in it
song(cart, n, name, { bpm, loop, order })   // util.js:156
sfx(cart, n, name, { inst, speed, steps: [[note, vol], ...] })  // util.js:164. note "C5" or semitones above C2
pcm(seconds, (t, i) => -1..1)     // util.js:131. a formula -> an 8-bit sample for type 'sample'
```

`pattern()` text: space-separated tokens, one per 16th-note step.

| Token | Means |
|---|---|
| `C4`, `F#3`, `Bb5` | start that note |
| `.` or `-` | nothing here: the previous note keeps ringing |
| `=` | note off |

Shorter text is repeated to fill 32 steps, so `'. . C7 .'` is a hat on every off-beat 8th. Every note in one call
gets the same instrument, loudness and effect; for mixed parts (drums), write cells directly (below).

Effect numbers for `fx`: 0 none, 1 slide up, 2 slide down, 3 fade out, 4 short, 5 vibrato.

### Real patterns from the examples

**Lantern** (`src/examples/lantern-sound.js`): two four-pattern songs on channels 0-3 (flute or brass lead, harp,
bass, drums), sound effects free to use 4-7. It uses two local helpers worth copying:

```js
// Repeat a short figure to fill one bar (16 steps).
const bar = (figure) => { const s = figure.split(' '); return Array.from({ length: 16 }, (_, i) => s[i % s.length]).join(' '); };

// One drum channel mixing kick, snare and hat: writes cells directly (lantern-sound.js:22-31).
const DRUMS = { k: ['C2', KICK], s: ['C5', SNARE], h: ['C7', HAT] };
function drums(cart, p, ch, text, vol) {
  const steps = text.trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const hit = DRUMS[steps[row % steps.length]];
    if (!hit) continue;
    cart.patterns.set([noteToMidi(hit[0]), hit[1], vol, 0], cellIndex(p, ch, row));
  }
}
```

Its lead lines are full 32-step strings, harp parts are `bar()` figures per bar, and the galloping battle bass is
`roots.map((r) => bar(`${r} . ${r} ${r}`))`.

**Homestead** (`src/examples/homestead-sound.js`): six cosy tunes, each two patterns, from a `TUNES` table of
`{ bpm, lead, first, parts: [[melody, [harp bar 1, harp bar 2], [bass bar 1, bass bar 2]], ...] }`. Helpers:
`arp(a, b, c)` = `bar(`${a} . ${b} . ${c} . ${b} .`)` and `low(root, fifth)` = root for 8 steps, fifth for 8.
Soft instruments throughout (sine flute, a "reed" wave = sine plus its octave, 25% harp with sustain 0), no kick,
a shaker at loudness 3-4.

**Beatline** (`src/examples/beatline-sound.js` + `beatline-songs.js`): songs written as *sections* with two
chords per pattern and a 32-step melody, then arranged by script: bass, arpeggio, pad and drums are bars of
chord letters (`o` root, `3` third, `5` fifth, `O` octave) placed in the right octave for each chord. One bar of
bass works under any chord. Also shows:
- kick, stick and tick as `pcm()` samples (a sample starts at full loudness on its first step, so it is the
  most precise click);
- the same patterns reused at a slower bpm as a second song (practice mode);
- songs with `loop: false` whose end the game detects through `musicpos()` returning `null`;
- channels 6 and 7 kept free, and the game always names one of them in `sfx()`.

### Patterns worth adding when you need them

A drum kit whose kick uses the slide-down effect (the fourth number is the effect):

```js
const KIT = { k: ['C3', KICK, 13, 2], s: ['C5', SNARE, 10, 0], h: ['C7', HAT, 5, 0] };
function drums(cart, p, ch, text) {
  const steps = text.trim().split(/\s+/);
  for (let row = 0; row < PATTERN_ROWS; row++) {
    const hit = KIT[steps[row % steps.length]];
    if (hit) cart.patterns.set([noteToMidi(hit[0]), hit[1], hit[2], hit[3]], cellIndex(p, ch, row));
  }
}
drums(cart, 0, 3, 'k . . . s . . . k . k . s . . .');
```

An echo channel: copy one channel through a run of patterns, `delay` steps later, wrapping the end of the last
pattern round to the start of the first (so the loop join stays seamless):

```js
function echo(cart, order, from, to, delay, { inst, vol = 5 } = {}) {
  const cells = order.flatMap((p) => Array.from({ length: PATTERN_ROWS }, (_, r) => cart.patterns.slice(cellIndex(p, from, r), cellIndex(p, from, r) + 4)));
  const n = cells.length;
  order.forEach((p, k) => {
    for (let r = 0; r < PATTERN_ROWS; r++) {
      const c = cells[(k * PATTERN_ROWS + r - delay + n) % n];
      const i = cellIndex(p, to, r);
      cart.patterns.set(c, i);
      if (c[0] > NOTE_OFF) { if (inst !== undefined) cart.patterns[i + 1] = inst; cart.patterns[i + 2] = vol; }
    }
  });
}
echo(cart, [0, 1], 0, 6, 3, { inst: ECHO, vol: 5 });   // channel 0 echoed on channel 6, 3 steps late
```

A two-bar melody written with a `|` between bars for readability: `pattern(cart, p, 0, text.replace(/\|/g, ' '), opts)`
(Beatline's `steps()` does the same).

All three snippets need `import { cellIndex, PATTERN_ROWS, NOTE_OFF } from '../console/specs.js'` and
`import { noteToMidi } from '../console/sound.js'`. They were run against the real `util.js` and survive a
`toJSON` / `fromJSON` round trip.

### House style for a `*-sound.js` file

- Header block: what the file holds, which channels each song uses, which pattern numbers belong to which song,
  key and tempo of each. Comment the *why* (why this instrument, why channels 0-3).
- Instruments as named constants (`const FLUTE = 0, HARP = 1, ...`) and waves as named arrays.
- Songs as data, built in a loop. Effects as a table of `[name, inst, speed, steps]`.
- Keep the music on channels 0-3 unless the game always picks its effect channel.
- Register a new example in `src/examples/index.js` and describe it in `docs/examples.md`; run `npm test`
  (every example is played headless for 20 s).
- Remember the Beatline note: these songs were written by something that cannot listen. Say so where it matters.

## 3. A project file from a script

`tools/make-games.mjs` shows the way: build a cart in Node and save `toJSON(cart)`. A scratch script (outside the
repo, or in the session scratchpad) can do the same for a user's song:

```js
import { makeCart, instrument, pattern, song, sfx } from '/abs/path/to/retronium-advance/src/examples/util.js';
import { toJSON, fromJSON } from '/abs/path/to/retronium-advance/src/cart.js';
import fs from 'node:fs';

const cart = makeCart('my song', { 'main.js': 'function init() { music("meadow"); }\n' });
instrument(cart, 0, 'lead', { type: 'pulse', duty: 2, d: 5, s: 9, r: 3, vol: 10 });
pattern(cart, 0, 0, 'C5 . E5 . G5 . . . E5 . . . C5 . = .', { inst: 0, vol: 11 });
song(cart, 0, 'meadow', { bpm: 112, order: [0] });
fs.writeFileSync('meadow.rna.json', JSON.stringify(toJSON(cart)));
```

The user opens it with **Project → Open a project file…** (`docs/project-files.md`); it becomes a new project.
To add a song to an existing project, read their saved file with `fromJSON(JSON.parse(text))`, add patterns in
free slots, and save it under a new name; they open that copy. Ask before doing either.
