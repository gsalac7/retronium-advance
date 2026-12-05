# Tutorial: Beatline Junction

Pip the owl keeps a signal box on the night line. Lanterns ride down four tracks in time with the music, and you light each one
as it crosses the ring. Four songs, three levels each, a practice mode, and a screen that measures how late your own hands are.

This is the example to read when you want a game that stays **in step with music**. That is a different problem from every
other example. A platformer may be a frame late and nobody notices. A rhythm game that is three frames late feels broken, and
the player cannot say why.

Read [Tutorial: Hello, Advance](tutorial-hello.md) first. It helps to have written a tune in the Music tab
([Tutorial: music](tutorial-music.md)).

> **A plain warning about the sound.** This game was written by an AI that cannot hear. The songs were composed as chords and
> tunes in code and checked by *structure* (every note in the key, every bar the right length, each part on its own channel).
> Nobody has listened to them. The timing code is tested to the millisecond by robots, but only your ears can say whether the
> music is any good. If a tune sounds wrong, it is the tune that is wrong, and the Music tab is there to fix it.

## What you will learn

- **The music clock.** Why you ask the sound chip what time it is and never count frames, and how `musicpos()` answers.
- **Beats, bars and BPM**, and the three small sums that turn beats into seconds into pixels.
- **Notes that do not move.** Every note's place is worked out from two times, each frame, from nothing.
- **Charts as data:** JSON lists of `{ beat, lane, type }`, drafted from the song by a script and tuned by hand.
- **Timing windows** in milliseconds, judgement, combo, accuracy, a score out of a million, grades.
- **Latency:** the delays between the music, the player and the game, and a tap test that measures them.
- **Hold notes**, and judging the moment of letting go.
- **Feedback** of two kinds: answers to the player, and effects that are a function of the beat.
- Pausing and resuming in sync, practice at a slower tempo, levels as separate charts, best scores kept with `save()`.

## Open it and play

Choose **Project → Example games** and pick **Beatline Junction**. Press **Run** and click the game screen.

| What | Keyboard | Gamepad | Mouse or finger |
|---|---|---|---|
| The four tracks, left to right | Z, X, left arrow, right arrow | D-pad left, D-pad up, A, B | tap that quarter of the screen |
| Menus | arrows, Z to pick, X to go back | D-pad, A, B | tap the line |
| Change the mode on the song list | S | R | tap the mode line |
| Pause | Enter | START | the II button |

Press a track's button when its lantern is on the ring. A long lantern is a **hold**: keep the button down and let go when its
tail arrives. Hits build steam, misses let it out, and with no steam left the run is over. **Practice** plays at three quarters
speed and never fails you. **Watch** lets Pip play, which is the best way to see a chart before you try it.

If PERFECT seems to come early or late however hard you try, the game is not wrong and neither are you: open **Tune up** on the
title screen. That screen is half of what this tutorial is about.

## A map of the project

| File | Its job |
|---|---|
| `main.js` | Starts the game and lists the files |
| `timing.js` | The maths: beats, seconds, pixels, the windows, the score. No drawing, no state |
| `clock.js` | The song clock: asks `musicpos()`, smooths the answer |
| `songs.js` | Loads `data/songs.json` and the twelve charts; turns a chart into the notes of one run |
| `lanes.js` | Which button is which track, per device |
| `judge.js` | One play-through: hits, misses, holds, combo, steam |
| `fx.js` | Lane flashes, sparks, the PERFECT word, hit sounds, `pulse(beat)` |
| `backdrop.js` | The sky that pulses on beats and changes colour with the bars |
| `highway.js` | Draws the tracks and the notes |
| `hud.js` | Score, combo, the steam gauge, Pip |
| `options.js`, `scores.js` | What is kept with `save()` |
| `session.js`, `ui.js` | The chosen song and the scene list; menu helpers |
| `ui/pause.js` | The pause menu and the count back in |
| `scenes/` | `title`, `howto`, `select`, `play`, `results`, `calibrate` |
| `data/songs.json` | The four songs: title, tempo, length, note counts |
| `data/charts/*.json` | Twelve charts: four songs, three levels |

No code file is longer than about 130 lines. The longest is `judge.js`, and it is mostly comments.

## The thought process

This is the order the game was really built in, with the wrong turns left in.

### One question first: where is the music?

Before any game, one question had to be answered: *can a game on this console find out where the song is?* It could not.
`music("tune")` started a song and that was all you ever heard about it. So this game added one function to the console,
`musicpos()`. It is in the [API reference](api-reference.md) now, and any game can use it.

```js
const m = musicpos();
// { beat: 12.53, secs: 7.83, bpm: 96, len: 96, song: 0, pos: 1, pattern: 1, row: 18 }
```

`beat` counts quarter notes from the top of the song, with a fraction. `secs` is the same moment in seconds. It is `null` when
no song plays. And `musicpos(beat)` *moves* the playing song to a beat, which is what a pause needs.

The important thing is where the number comes from. Your sound card plays 44,100 or 48,000 samples a second and counts every one.
That count is the **audio clock**. `musicpos()` reads it. The notes of the song were scheduled on that same clock, so the answer
cannot disagree with what comes out of the speakers. (Where there is no sound card at all, in the tests, a silent stand-in clock
counts game frames instead, so a test gives the same answer every time.)

### The smallest playable version

The first version had no art, no songs and no score. It had one lane, a list of four beats, and this:

```js
const y = HIT_Y - (noteSecs - songSecs) * speed;
```

A box was drawn at `y`. That one line is the game. Everything after it is decoration and book-keeping. The technique has a
name worth searching for: **deriving state from time** (as opposed to *integrating* it, which is `y += speed`).

Why insist on it? Run this. Two lanterns fall to the same line. The left one is moved a little every update, the way a
platformer moves things. The right one is worked out from the song's time. Hold A to make the game miss updates, as a busy
phone would.

```demo title="Counted frames drift; the music clock does not"
// Hold A: the game "stutters" and skips three updates out of four.
// LEFT is moved by "y += speed" each update. RIGHT is worked out from the song time.
// The music never stutters: only the game does. Watch LEFT fall behind for good.
const BPM = 100;            // the pretend song
const SPEED = 90;           // pixels per second
const LINE = 120;

let song = 0;               // seconds of music that have really played
let yLeft = LINE;           // the counted one: starts on the line, on a beat
let frames = 0, late = 0;

function update() {
  song += 1 / 60;           // the music goes on, whatever the game does
  frames++;
  const stutter = btn("a") && frames % 4 !== 0;
  if (stutter) return;      // a slow frame: this update never happened
  yLeft += SPEED / 60;      // "one frame is 1/60 s" (it was not)
  const beatSecs = 60 / BPM;
  if (yLeft > LINE) yLeft -= SPEED * beatSecs;   // wrap: one lantern per beat
}

function draw() {
  cls(1);
  const beatSecs = 60 / BPM;
  const into = song % beatSecs;                          // seconds since the last beat
  const yRight = LINE - (beatSecs - into) * SPEED;       // pure: no memory at all
  rectfill(40, LINE, 160, 1, 15);
  rectfill(60, yLeft - 3, 30, 6, 4);
  rectfill(150, yRight - 3, 30, 6, 7);
  const flash = into < 0.08;                             // the real beat
  circfill(120, LINE, flash ? 6 : 2, flash ? 6 : 8);
  late = ((yRight - yLeft + SPEED * beatSecs * 1.5) % (SPEED * beatSecs)) - SPEED * beatSecs / 2;
  print("COUNTED", 56, 132, 4); print("FROM THE CLOCK", 134, 132, 7);
  print("HOLD A TO STUTTER", 4, 4, 2);
  print("COUNTED ONE IS OFF BY " + round(late / SPEED * 1000) + " MS", 4, 14, 6);
  print("THE DOT FLASHES ON THE BEAT", 4, 150, 3);
}
```

Let go of A and the red lantern does not catch up. It never will. The error is baked into `yLeft` and there is nothing in the
program that knows the right answer any more. The green one is right on the very next frame, because it never remembered
anything. On a real console the "stutter" is a tab in the background, a phone getting warm, a frame that took 40 ms. The
[game loop page](design-loop.md#time-is-counted-in-frames) explains that this console counts time in frames on purpose; a
rhythm game is the one kind of game where that is not good enough.

### What was added next, and why in that order

1. **A clock module.** Something had to own "what time is it in the song", so nothing else would be tempted to count.
2. **Four lanes and a chart file.** As soon as there were notes in a list, the list wanted to be data
   (**data-driven design**), so it moved into JSON.
3. **Judging.** Press near a note: how near? That needed the windows, and then misses, and then a score.
4. **A robot player**, before any art. A rhythm game is hard to test by hand because the tester's own timing is in the way.
   A robot that presses at exactly the right time must score 100 percent. If it does not, the game is wrong. This found
   bugs for the rest of the project.
5. **Real songs**, then **charts made from them** by a script.
6. **Holds**, pause, practice, calibration.
7. Art, the sky, Pip, the menus. Last, because none of it changes whether the game is correct.

### Problem: the audio clock is right, but lumpy

The audio clock moves in small steps (a few milliseconds, more in some browsers). Draw notes straight from it and they shiver.
Counted frames are silky but drift. Options:

- Use frames only. Smooth, wrong. (The demo above.)
- Use `musicpos()` only. Right, shivery.
- **Use both: advance by one frame's worth each update, then pull a fifth of the way toward `musicpos()`.**

The third is what [clock.js](open:beatline/clock.js?find=export%20function%20tickClock) does. It is the same trick as a
camera that chases the player by a fraction each frame
([smoothing](design-numbers.md#smoothing-chase-the-target-by-a-fraction)), and in other fields it is called a
**phase-locked loop**. The trade-off: after a hiccup the clock is briefly, slightly wrong while it glides back. If it is more
than a tenth of a second out, it gives up gliding and jumps.

### Problem: who writes 1500 notes?

Twelve charts were needed. Options: write them all by hand (slow, and an AI that cannot hear has no business placing notes by
feel); place them at random (always feels wrong: notes must land on sounds); or **draft them from the song itself**. The song
is already data: the lead channel says exactly when each note of the tune starts, how high it is and how long it rings. A
script reads that and writes a first draft. A person then tunes it. More on this [below](#where-the-charts-came-from).

The first draft script had a bug worth telling. It kept, for each lane, "the beat this lane is free again". Notes from the
tune were placed first, then drum notes were added in the gaps. But the drum pass started again from beat 0, and by then every
lane's "free again" was near the *end* of the song. Every drum note was refused. The charts had no warm-up bar and nobody had
noticed, because nothing crashed. It was found by printing a chart as text, one row per bar:

```
  0 intro  ................ | ................ | ................ | ................
  1 intro  ................ | ................ | ................ | ................
  2 a      ..o.........o... | ................ | o...o.....o..... | ......o.o.......
```

Bar 1 has a drum fill in the song and nothing in the chart. A table like that, made with `log()` or in a script, is often a
better debugger than a debugger. The fix was to ask the real question ("is any note in this lane too close to here?") instead
of keeping a shortcut that only works when you go forwards.

### Problem: "easy" at 160 beats a minute is not easy

The first rule for the easy level was "at most one note a beat". On the slow song that is a note every 0.63 seconds. On the
fast one it is a note every 0.38 seconds, which is not a beginner's chart at all. The hand-tuning pass caught it: three warm-up
notes that were fine on *Morning Local* failed the checker on *Storm Express*.

The lesson: **a level is a promise about seconds, not about beats.** The rules now say "easy: never closer than half a
second" and each song picks the finest grid that keeps the promise. That is why *Storm Express* on easy uses every second
beat.

### Problem: the robot was perfect and the screen said otherwise

The results screen gives one tip, from the average of how early or late your hits were. A run with no hits at all said
"YOUR TIMING IS CENTRED. NICE." The average of nothing had been left at zero, and zero looked like praise. It was seen in a
screenshot of the fail screen, not in a test. Tests check what you thought of. Screenshots check what you did not.

### Watching the clock while it runs

`scenes/play.js` calls `watch("song beat", ...)` and `watch("clock drift ms", ...)`. Open the Output panel while a song plays
and you can see the difference between the smooth clock and the audio clock, live. It should wander within a millisecond or
two. Click away to another tab for a second and come back: you will see it jump, then settle. Press **Pause** on the console and
**Step**: the beat moves on by exactly one frame's worth each step. (The console's Pause freezes the audio clock too, so the
game needs no code for it.) The [live editing](code-editor.md#live-editing) section explains changing numbers such as `PULL`
while the song plays; `watch` and the other helpers are under [debugging helpers](code-editor.md#debugging-helpers).

## Beats, bars and BPM

A **beat** is the pulse you tap your foot to. **BPM** is beats per minute. A **bar** is a group of beats, four in every song
here. A pattern in the Music tab is 32 rows; a row is a quarter of a beat (a 16th note), so a pattern is 8 beats, two bars.

Three units keep turning into each other, and [timing.js](open:beatline/timing.js?find=export%20function%20beatToSecs) holds
the sums:

```js
export function beatToSecs(beat, bpm) { return beat * 60 / bpm; }
export function secsToBeat(secs, bpm) { return secs * bpm / 60; }
export function noteY(noteSecs, songSecs, speed) {
  return HIT_Y - (noteSecs - songSecs) * speed;
}
```

Worked through for *Night Mail* at 136 BPM, a note on beat 20, with the song 8.0 seconds in and a note speed of 110 pixels a
second:

- one beat is 60 / 136 = 0.441 seconds
- beat 20 is at 20 × 0.441 = 8.82 seconds
- the note is due in 8.82 − 8.0 = 0.82 seconds
- so it is 0.82 × 110 = 90 pixels above the ring: `y = 130 − 90 = 40`

One frame later the song is at 8.0167 and the same sum gives 41.8. Nothing was added to anything.
This is [remapping](design-numbers.md#remapping-from-one-range-to-another): a time range laid onto a pixel range.

```demo title="Beats to seconds to pixels"
// UP/DOWN: tempo. LEFT/RIGHT: note speed. One note on every beat; bar lines are brighter.
// Nothing here moves: every y is worked out from the time, each frame.
const LINE = 130;
let bpm = 100, speed = 90;

function update() {
  if (btnp("up")) bpm = min(200, bpm + 10);
  if (btnp("down")) bpm = max(60, bpm - 10);
  if (btnp("right")) speed = min(200, speed + 10);
  if (btnp("left")) speed = max(40, speed - 10);
}

function draw() {
  cls(1);
  const secs = t();                       // a demo has no song: frames stand in for it
  const beatSecs = 60 / bpm;
  const beat = secs / beatSecs;           // seconds -> beats
  rectfill(84, 0, 72, H, 14);
  const first = ceil(beat), last = beat + LINE / speed / beatSecs;
  for (let b = first; b <= last; b++) {
    const y = LINE - (b * beatSecs - secs) * speed;      // beats -> seconds -> pixels
    rectfill(84, y, 72, 1, b % 4 === 0 ? 2 : 15);
    rectfill(108, y - 3, 24, 6, b % 4 === 0 ? 6 : 9);
  }
  const glow = 1 - (beat - flr(beat));    // 1 on the beat, fading
  rect(106, LINE - 5, 28, 10, glow > 0.8 ? 2 : 3);
  print("BPM " + bpm + "  (UP/DOWN)", 4, 4, 2);
  print("ONE BEAT = " + beatSecs.toFixed(3) + " S", 4, 14, 3);
  print("SPEED " + speed + " PX/S", 164, 4, 2);
  print("BEAT GAP " + round(beatSecs * speed) + " PX", 164, 14, 3);
  print("BEAT " + beat.toFixed(2), 4, 150, 6);
}
```

Raise the tempo and the notes crowd together. Raise the speed and they spread out again, but you get less time to read each
one. Players choose a note speed to suit their eyes; that is why it is a setting (`SPEEDS` in `options.js`).

The sleepers across the tracks are the beats themselves, drawn by the same sum; see
[highway.js](open:beatline/highway.js?find=sleepers).

## The clock

Here is the whole of the ticking, from [clock.js](open:beatline/clock.js?find=const%20PULL):

```js
export function tickClock() {
  if (clock.stopped || clock.over) return;
  clock.secs += DT;
  if (!clock.live && clock.secs >= clock.startAt - 0.000001) {
    music(clock.song);
    if (clock.from > 0) musicpos(clock.from);     // not from the top: jump the song to the beat
    clock.live = true;
  }
  if (clock.live) {
    const m = musicpos();
    if (!m) clock.over = true;                     // these songs do not loop: no answer means "finished"
    else {
      const err = m.secs - clock.secs;
      clock.drift = err * 1000;
      if (abs(err) > SNAP) clock.secs = m.secs;
      else clock.secs += err * PULL;
    }
  }
  clock.beat = clock.secs * clock.bpm / 60;
}
```

Three things to notice.

**The lead-in.** `startClock(song, bpm, len, leadIn)` sets the clock to a *negative* time, 1.5 seconds before beat 0. It runs
up to zero on frames alone, and the music is started when it gets there. During that run-up notes can already be drawn (a note
at 2 seconds is simply 3.5 seconds away). This is the "READY" before a song. The count back in after a pause is the same code
with a different starting beat.

**`PULL = 0.2`.** Each frame a fifth of the error is corrected. Set it to 1 and the clock is exactly the audio clock, steps and
all. Set it to 0.01 and a hiccup takes seconds to heal. **`SNAP = 0.1`** is where it stops being polite.

**The end.** The songs are set not to loop, so when the last pattern has played `musicpos()` returns `null`, and that is the
signal to stop.

## A chart is data

Open [data/charts/morning-easy.json](open:beatline/data/charts/morning-easy.json?find=hold). One bar per line:

```json
{ "song": "morning", "level": "easy", "notes": [
  { "beat": 4, "lane": 0, "type": "tap" }, { "beat": 5, "lane": 1, "type": "tap" }, ...
  { "beat": 20, "lane": 0, "type": "hold", "len": 2 },
```

`beat` is when, `lane` is which track (0 to 3), `type` is `tap` or `hold`, and a hold has a `len` in beats. That is the whole
format. The chart does not know the tempo. [songs.js](open:beatline/songs.js?find=export%20function%20prepare) turns beats
into seconds once, when a run starts, using the tempo the song will really be played at:

```js
export function prepare(chart, bpm) {
  return chart.notes.map((n) => ({
    beat: n.beat, lane: n.lane, len: n.len || 0,
    t: beatToSecs(n.beat, bpm),
    t2: beatToSecs(n.beat + (n.len || 0), bpm),
    state: 0,
  }));
}
```

This is what makes **practice mode** almost free. The Music data holds every song twice: `"morning"` at 96 BPM and
`"morning slow"` at 72, both pointing at the same patterns. Practice plays the slow one and passes 72 to `prepare`. Every note
lands later, the gaps between them grow by a third, and not one other line of the game changes. The timing windows are *not*
stretched: 35 ms is about the player's hands, not about the song, so practice is easier only because there is more time
between notes. (Some games do widen the windows when you slow the song down. That is a choice; say which you made.)

**Levels** are just more charts. Easy, normal and hard are three files per song, and `data/songs.json` carries the note counts
and a star rating worked out from notes per second.

### Where the charts came from

Not in the project you can open, but in the console's own source (`src/examples/beatline-charts.js`), is the script that made
them. It runs when the example is built. In outline:

```js
// 1. the tune: keep what falls on this level's grid, and not too close together
for (const n of lead) {
  if (n.beat % R.grid !== 0 || n.beat - last < R.gap) continue;
  let lane = n.lane;
  // three quick notes in one lane is a "jack": hard on one finger, so the third steps aside
  run = lane === lastLane && n.beat - last <= 0.5 ? run + 1 : 0;
  if (run >= 2) { lane = lane < 3 ? lane + 1 : lane - 1; run = 0; }
  const len = n.len >= R.holdMin ? Math.max(1, Math.floor((n.len - 0.5) / R.grid) * R.grid) : 0;
  if (place(n.beat, lane, Math.min(len, end - 1 - n.beat))) { last = n.beat; lastLane = lane; }
}
```

- **When:** every note the lead channel starts is a candidate. The level's grid decides which survive: every beat, every half
  beat, or every 16th.
- **Which lane:** by pitch. Within each pattern, the lowest notes of the tune go left and the highest go right, like a piano.
  When the tune climbs, your hands move right. This is the cheapest thing that makes a chart feel like its song.
- **Holds:** a note of the tune that rings for two beats or more becomes a hold, half a beat shorter than the sound so there is
  time to lift.
- **Drums fill the gaps:** where the tune rests, kick drums become notes on the left and snares on the right.
- **Hard only:** strong beats become two notes at once.

Then the **hand tuning**: a short list of edits per chart, each with its reason.

```js
'morning-easy': [['add', 5, 1], ['add', 6, 2], ['add', 7, 1]],   // teach the pulse before the tune comes in
'storm-hard': [['add', 140, 2, 2.5]],                            // the last long note is held with both hands
```

Be honest about what "hand-tuned" means here. A human chart writer listens and moves notes until they *feel* right. These
edits were made by reasoning about structure (an empty count-in bar, an ending that wants weight). They are a start. The
charts are JSON in the project: open one, play the song on Watch, and move what feels wrong. That is the real hand tuning,
and it is yours to do.

Last, a **checker** refuses any chart that breaks a rule: a note before beat 4 (the count-in), a note after the song ends, a
note in a lane that is still held, two notes closer than the level allows, more fingers at once than the level allows. It runs
when the example is built, so a bad edit stops the build instead of reaching a player. **Validate data at the door.**

```demo title="A chart is a list; the game only reads it"
// Z / X (or A / B on a pad): the two tracks. Edit CHART and run again: that is all "making a level" is.
// A hold is { beat, lane, len }. The song is pretend: frames stand in for the music clock.
const BPM = 90, SPEED = 80, LINE = 124, LOOP = 16;      // the chart repeats every 16 beats
const CHART = [
  { beat: 0, lane: 0 }, { beat: 1, lane: 1 }, { beat: 2, lane: 0 }, { beat: 3, lane: 1 },
  { beat: 4, lane: 0, len: 2 }, { beat: 7, lane: 1 }, { beat: 8, lane: 1 }, { beat: 9, lane: 0 },
  { beat: 10, lane: 1, len: 2 }, { beat: 13, lane: 0 }, { beat: 14, lane: 0 }, { beat: 15, lane: 1 },
];
let word = "", wordAge = 99;

function update() {
  wordAge++;
  const now = t() * BPM / 60;                           // the song's beat
  ["a", "b"].forEach((b, lane) => {
    if (!btnp(b)) return;
    // the nearest note in this lane, allowing for the loop
    let best = 99;
    for (const n of CHART) {
      if (n.lane !== lane) continue;
      const d = ((now - n.beat) % LOOP + LOOP * 1.5) % LOOP - LOOP / 2;
      if (abs(d) < abs(best)) best = d;
    }
    const ms = best * 60 / BPM * 1000;                  // beats -> milliseconds
    word = abs(ms) <= 35 ? "PERFECT" : abs(ms) <= 70 ? "GREAT" : abs(ms) <= 110 ? "GOOD" : "";
    if (word) wordAge = 0;
  });
}

function draw() {
  cls(1);
  const now = t() * BPM / 60, px = SPEED * 60 / BPM;    // pixels per beat
  for (let lane = 0; lane < 2; lane++) rectfill(84 + lane * 36, 0, 34, H, 14);
  for (const n of CHART) for (let k = -1; k <= 1; k++) {
    const y = LINE - (n.beat + k * LOOP - now) * px, x = 84 + n.lane * 36;
    if (n.len) rectfill(x + 10, y - n.len * px, 14, n.len * px, n.lane ? 10 : 13);
    rectfill(x + 3, y - 3, 28, 6, n.lane ? 9 : 5);
  }
  rectfill(80, LINE, 78, 1, 2);
  if (wordAge < 30) print(word, 100, 100 - min(6, wordAge), 6);
  print("Z", 98, 136, 2); print("X", 134, 136, 2);
  print("A CHART IS JUST A LIST", 4, 4, 3);
}
```

## Reading the lanes

The play screen never mentions a button. It asks [lanes.js](open:beatline/lanes.js?find=const%20PAD) whether lane 2 was
pressed, and that file knows the devices:

```js
const KEYS = [['a'], ['b'], ['left'], ['right']];
const PAD = [['left'], ['up', 'right', 'down'], ['a'], ['b']];
```

On a keyboard the four keys run left to right under two hands: Z, X, then the arrows. On a gamepad the D-pad is on the *left*,
so the same order would be backwards; the pad gets its own table, one thumb each side. Lane 1 accepts up, right or down,
because a D-pad cannot press left and right together but it can press left and up. With a mouse or a finger, each quarter of
the screen's width is a lane. This is **input as intent**
([the loop page has more](design-loop.md#input-as-intent)): the rest of the game hears "lane 2", never "the A button".

The hints under the tracks change with the device, and so do the words on every menu (`{A}` in `print` does most of that; the
arrows are tiles).

One honest limit: buttons are read once per frame, 60 times a second, so the game learns of a press up to 16.7 ms after it
happened. Every rhythm game on a 60 Hz loop has this. It is why the tightest window is 35 ms and not 10, and it is one of the
delays the tap test measures.

## Judging

The windows are a table in [timing.js](open:beatline/timing.js?find=export%20const%20WINDOWS):

```js
export const WINDOWS = [
  { name: 'PERFECT', ms: 35, worth: 1, colour: 6 },
  { name: 'GREAT', ms: 70, worth: 0.7, colour: 7 },
  { name: 'GOOD', ms: 110, worth: 0.4, colour: 9 },
];
```

`ms` is the most you may be out, early or late. `worth` is how much of a full mark the hit earns. Beyond 110 ms a press does
not count for the note at all.

Each lane has a queue of its notes in time order and a pointer to the next one. Three things can happen to that note.
Pressing, in [judge.js](open:beatline/judge.js?find=export%20function%20press):

```js
export function press(lane, now) {
  const n = run.queue[lane][run.next[lane]];
  if (!n) return false;
  const ms = (now - n.t) * 1000;
  const w = judge(ms);
  if (!w) return false;            // nothing near: a stray tap costs nothing (kinder to beginners)
  run.next[lane]++;
  if (n.len) { n.state = 1; run.held[lane] = n; } else n.state = 2;
  tally(w, lane, ms, false);
  return true;
}
```

Time passing, in [sweep](open:beatline/judge.js?find=export%20function%20sweep): once a frame, any note more than 110 ms in
the past becomes a MISS. And letting go, for holds, which comes next.

The order inside the play scene's update matters, and it is the order of cause and effect
(see [scenes/play.js](open:beatline/scenes/play.js?find=tickClock%28%29;) and
[the order inside update()](design-loop.md#the-order-inside-update)): find out the time, turn late notes into misses, *then*
judge what the player did this frame against that time.

A tap that hits nothing costs nothing. Some games punish stray taps to stop players mashing; this one forgives, because a
beginner who is punished for trying stops trying ([forgiving the player](design-feel.md#forgiving-the-player)).

```demo title="Timing windows"
// A dot crosses the line once a beat. Press A when it is ON the line.
// The bar shows where your press landed: the coloured bands are the windows.
const BPM = 80;
const WINDOWS = [["PERFECT", 35, 6], ["GREAT", 70, 7], ["GOOD", 110, 9]];
let lastMs = null, word = "", colour = 2;

function update() {
  if (!btnp("a")) return;
  const beatSecs = 60 / BPM, now = t();
  // distance to the NEAREST beat: minus is early, plus is late
  lastMs = (now - round(now / beatSecs) * beatSecs) * 1000;
  word = "MISS"; colour = 4;
  for (const [name, ms, c] of WINDOWS) if (abs(lastMs) <= ms) { word = name; colour = c; break; }
}

function draw() {
  cls(1);
  const beatSecs = 60 / BPM, now = t();
  const off = now - round(now / beatSecs) * beatSecs;          // seconds from the nearest beat
  // the sweeping dot: x is a pure function of the time
  rectfill(120, 30, 1, 30, 2);
  circfill(120 + off * 260, 45, 4, 6);
  // the windows, drawn to scale: 1 pixel = 2 ms
  for (let i = WINDOWS.length - 1; i >= 0; i--) {
    const [, ms, c] = WINDOWS[i];
    rectfill(120 - ms / 2, 90, ms, 10, c);
  }
  rectfill(120, 86, 1, 18, 2);
  if (lastMs !== null) {
    const x = 120 + clamp(lastMs, -150, 150) / 2;
    rectfill(x, 82, 1, 26, 2);
    print(word, 100, 112, colour);
    print(abs(round(lastMs)) + " MS " + (lastMs < 0 ? "EARLY" : "LATE"), 88, 124, 3);
  }
  print("PRESS A ON THE LINE", 4, 4, 2);
  print("ONE FRAME IS 16.7 MS: ABOUT 8 PIXELS HERE", 4, 150, 3);
}
```

Try to get ten PERFECTs in a row. Then notice which side you miss on. Most people are steadily late, and by a steady amount.
Hold that thought until the latency section.

### Holds, and the moment of letting go

A hold is judged twice: once when it is pressed, exactly like a tap, and once when it is
[let go](open:beatline/judge.js?find=export%20function%20release):

```js
export function release(lane, now) {
  const n = run.held[lane];
  if (!n) return;
  run.held[lane] = null;
  const ms = (now - n.t2) * 1000;
  const w = judge(ms, TAIL);       // null here can only mean "far too early": the hold was dropped
  n.state = w ? 2 : 3;
  tally(w || MISS, lane, ms, true);
}
```

`n.t2` is the time of the hold's end, and `TAIL = 2` makes the windows twice as wide: people are less exact at lifting a
finger than at pressing one. Let go far too early and the hold is dropped, a MISS. Hold on far too long and `sweep` ends it
for you as a GOOD, because clinging on is a smaller sin than giving up.

So a hold is worth **two units**, a tap one. Everything in the scoring counts units.

On screen, the head of a held note stops at the ring while its tail carries on down (`if (n.state === 1) y = HIT_Y`), so the
bar visibly drains. Its end still comes from `noteY(n.t2, ...)`.

### Combo, accuracy, score, grade

- **Combo** counts units hit in a row; a miss sets it to zero.
- **Accuracy** is what you earned out of what you could have earned so far: `worth / units`.
- **Score** tops out at 1,000,000 for every chart, so a short easy song and a long hard one can be compared:

```js
export function scoreOf(worth, maxCombo, total) {
  if (!total) return 0;
  return round(900000 * worth / total + 100000 * maxCombo / total);
}
```

Nine tenths for accuracy, one tenth for your longest unbroken run. Take a chart of 100 units with 80 PERFECT, 15 GREAT, 5
MISS and a best combo of 60: worth is 80 + 15 × 0.7 = 90.5, so the score is 900,000 × 0.905 + 100,000 × 0.6 = 874,500.
This is **normalising**: dividing by the most that was possible. See
[scoreOf](open:beatline/timing.js?find=export%20function%20scoreOf).

- **Grade** comes from the final accuracy: S from 95 percent, A from 90, B from 80, C from 70, D below. Failing is an F.

The **steam gauge** is the lose condition: see [DRAIN](open:beatline/judge.js?find=const%20DRAIN). A PERFECT adds 0.03, a
miss on easy takes 0.04, on hard 0.08; you start at 0.6. So on easy fifteen misses in a row end the run, and one good hit
buys back most of a miss. Change those two tables and you change how strict the whole game feels.

Best results are kept per song and level by [scores.js](open:beatline/scores.js?find=export%20function%20keepBest), one
object under one `save()` key. Practice and Watch runs are never saved.

## Latency: the player is not where the clock is

Here is the uncomfortable fact of the genre. Between the music and the player's ear, and between the player's finger and the
game, there are delays the game cannot see:

| Delay | Typical size |
|---|---|
| Sound card and speakers (**audio latency**) | 10 to 40 ms; wireless headphones 100 to 250 ms |
| Button, cable or radio, the once-a-frame read (**input latency**) | 10 to 40 ms |
| The screen (**display latency**) | 10 to 60 ms; a TV not in game mode, more |

Follow one beat through. The game schedules a note at song time 10.000. The player *hears* it at 10.030 (audio latency),
presses exactly then, and the game *sees* the press at 10.055 (input latency). A perfect player has just been judged 55 ms
late. With windows of 35 ms, that player can never get a PERFECT, and will rightly say the game is broken.

The game cannot measure either delay alone. But it can measure their **sum**, and the sum is all it needs. That is the tap
test in [scenes/calibrate.js](open:beatline/scenes/calibrate.js?find=the%20median): play a steady click, ask the player to
tap along, and look at how far each tap lands from the click it belongs to.

```js
tap() {
  // How far is this tap from the nearest click? Clicks are at 0, 0.6, 1.2 ... seconds.
  const t = clock.secs;
  const ms = (t - round(t / SPB) * SPB) * 1000;
  this.taps.push(ms);
  if (this.taps.length > KEEP) this.taps.shift();
  if (this.taps.length < NEED) return;
  // the median (middle value) ignores the odd wild tap, which an average would not
  const sorted = [...this.taps].sort((a, b) => a - b);
  this.measured = (sorted[flr((sorted.length - 1) / 2)] + sorted[flr(sorted.length / 2)]) / 2;
  this.spread = sorted.reduce((sum, v) => sum + abs(v - this.measured), 0) / sorted.length;
},
```

`round(t / SPB) * SPB` is the time of the nearest click, so the difference is this tap's error. The **median** of the last
sixteen is the player's offset. It is stored with `save()`, and from then on the play scene uses one line:

```js
const now = clock.secs - options.offset / 1000;
```

If your taps arrive 55 ms late, then what you just did belongs to the song as it was 55 ms ago. Both the judging and the
drawing use `now`, so the lanterns also cross the ring when you *hear* the beat.

One number for two jobs is a simplification. Strictly there are two offsets: one for judging (audio + input) and one for
drawing (audio − display). Bigger rhythm games have two sliders. One is enough to turn "broken" into "fine", and you can add
the second as an exercise.

The click is a tiny recorded sample rather than a synth note, because a sample is at full loudness on its very first step. A
sound with a soft start has no clear moment to tap to.

```demo title="A tap test"
// A click sounds once a beat. Close your eyes and press A on every click.
// After 8 taps the MIDDLE value is shown: that is your offset on this machine.
const BPM = 100, BEAT = 60 / BPM, NEED = 8, KEEP = 16;
const taps = [];
let lastBeat = -1, middle = null;

function update() {
  const now = t();
  const b = flr(now / BEAT);
  if (b !== lastBeat) { lastBeat = b; sound(0, "C6", 0.03, 0.8); }    // the click
  if (btnp("a")) {
    taps.push((now - round(now / BEAT) * BEAT) * 1000);              // ms from the nearest click
    if (taps.length > KEEP) taps.shift();
    if (taps.length >= NEED) {
      const s = [...taps].sort((x, y) => x - y);
      middle = (s[flr((s.length - 1) / 2)] + s[flr(s.length / 2)]) / 2;
    }
  }
  if (btnp("b")) { taps.length = 0; middle = null; }
}

function draw() {
  cls(1);
  print("TAP A ON EVERY CLICK      B: START AGAIN", 4, 4, 2);
  rectfill(40, 70, 160, 1, 15); rectfill(120, 62, 1, 17, 2);
  print("150 MS EARLY", 30, 82, 3); print("150 MS LATE", 160, 82, 3);
  taps.forEach((ms, i) => circfill(120 + clamp(ms, -150, 150) * 0.53, 70, 2, i === taps.length - 1 ? 6 : 9));
  if (middle === null) print("TAPS: " + taps.length + " OF " + NEED, 96, 110, 3);
  else {
    rectfill(120 + clamp(middle, -150, 150) * 0.53, 60, 1, 21, 7);
    print("YOU TAP " + abs(round(middle)) + " MS " + (middle < 0 ? "EARLY" : "LATE"), 76, 110, 7);
    print("A GAME WOULD TAKE THAT OFF BEFORE JUDGING", 30, 124, 3);
  }
  print("(THIS DEMO COUNTS FRAMES. THE GAME USES THE MUSIC CLOCK.)", 4, 150, 15);
}
```

(The demo counts frames because an empty project has no song to ask. `sound()` plays "now", which is itself a few
milliseconds late: one more reason the real screen uses a song and `musicpos()`.)

### Hit sounds, and why they are mixed with care

A tick on every hit feels wonderful, and it is a trap. The tick is played when the game *sees* the press, which is already
late by the input latency, and then it comes out of the speakers late again by the audio latency. So a tick is heard 30 to 100
ms *after* the beat it celebrates. Loud, that is a second, sloppy drummer playing over the song.

What rhythm games do about it:

- keep hit sounds **short and quiet**, more a texture than a note (this game: a 20 ms tick at low volume);
- let the player **turn them off** (Tune up has the switch);
- or play them **from the chart, not from the input**: schedule the sound on the audio clock at the note's own time, whether
  or not the player hits it, and only *mute* it on a miss. That is exact, and it is how "keysounded" rhythm games work.

There is a second, practical rule in [fx.js](open:beatline/fx.js?find=function%20blip): hit sounds go on channels 6 and 7 in
turn, and the songs only ever use channels 0 to 5. A hit sound that borrowed a music channel would cut a note out of the song
exactly when the player did something right. [Sound, on the frame](design-feel.md#sound-on-the-frame) has more on timing
sounds to actions.

## Feedback: two kinds, timed two ways

**Answers to the player** start the frame the button goes down: the lane's glow, a burst of sparks in the lane's colour, the
word PERFECT, a small jump of the combo number. They are ordinary juice ([flashes](design-feel.md#flashes),
[particles](design-feel.md#particles)), triggered by an event.

**Answers to the music** are not triggered at all. They are functions of the beat:

```js
export function pulse(beat) {
  const f = beat - flr(beat);
  return (1 - f) * (1 - f);
}
```

`f` is how far we are into the current beat, 0 to 1. `pulse` is 1 exactly on the beat and eases away to 0 just before the
next ([easing](design-numbers.md#easing-the-shape-of-a-movement)). See
[pulse](open:beatline/fx.js?find=export%20function%20pulse). The ring round the moon, the brightness of the sky, the title's
bounce and Pip's nod all read it. Because nothing is "started", nothing can be late: after a pause, a seek or a slow frame
they are simply right.

The sky goes one step further in [paintSky](open:beatline/backdrop.js?find=export%20function%20paintSky). Palette 1 is
repainted every frame with `setpal`. The **bar** number picks two of four colour moods and
[lerps](design-numbers.md#lerp-part-of-the-way-from-here-to-there) from one to the next during the second half of the bar;
the beat's pulse is added on top as brightness. That is **palette cycling**: no pixel is redrawn differently, the colours
under them change.

```demo title="A pulse that cannot be late"
// The circle and the sky are functions of the beat. Nothing is triggered, so nothing drifts.
// UP/DOWN change the tempo: the pulse follows at once. Colours change every bar (4 beats).
const MOODS = [[2, 3, 9], [8, 3, 10], [2, 8, 9], [10, 4, 6]];      // red, green, blue (0-31) for each bar
let bpm = 100, beat = 0;

function update() {
  if (btnp("up")) bpm = min(180, bpm + 10);
  if (btnp("down")) bpm = max(60, bpm - 10);
  beat += bpm / 60 / 60;          // a demo has no song; in the game this is musicpos().beat
}

function draw() {
  const into = beat - flr(beat);                     // 0 to 1 through the beat
  const pulse = (1 - into) * (1 - into);             // 1 on the beat, easing out to 0
  const bar = flr(beat / 4), k = ease(clamp((beat / 4 - bar) * 2 - 1, 0, 1), "inout");
  const a = MOODS[bar % 4], b = MOODS[(bar + 1) % 4];
  // palette 1, slot 1: this bar's colour sliding to the next bar's, plus the pulse
  setpal(1, 1, min(31, lerp(a[0], b[0], k) + pulse * 5), min(31, lerp(a[1], b[1], k) + pulse * 5), min(31, lerp(a[2], b[2], k) + pulse * 4));
  cls(17);
  circfill(120, 80, 14 + pulse * 16, 2);
  circ(120, 80, 34 + pulse * 6, 6);
  for (let i = 0; i < 4; i++) rectfill(96 + i * 14, 130, 10, 6, i === flr(beat) % 4 ? 6 : 8);
  print("BPM " + bpm + "  (UP/DOWN)", 4, 4, 2);
  print("BEAT " + (flr(beat) % 4 + 1) + " OF BAR " + (bar + 1), 4, 14, 3);
  print("PULSE " + pulse.toFixed(2), 180, 4, 6);
}
```

## Pause, and coming back in sync

Stopping is easy: remember the beat, stop the music. Coming back is the interesting half, in
[ui/pause.js](open:beatline/ui/pause.js?find=COUNT_BEATS):

```js
startClock(clock.song, clock.bpm, clock.len, beatToSecs(COUNT_BEATS, clock.bpm), pause.at);
```

The clock is set four beats *before* the place you stopped and runs up to it in silence while 3, 2, 1 counts down. Because
every note's place is a function of the clock, the lanterns slide back up the tracks and come down again, at the song's own
tempo, so you can find the pulse before you need it. When the count reaches the remembered beat, `music()` starts the song
and `musicpos(beat)` jumps it to exactly there. Notes you already hit stay hit: they are data with a `state`, not objects in
flight.

A test pauses a song three times and checks two things: that the music's beat after resuming is the beat it was paused at,
and that a robot playing through all three pauses still scores 100 percent.

The console's own **Pause** button needs no code at all. It freezes the audio clock and the frames together. The
[pause section of the loop page](design-loop.md#pause-and-slow-motion) covers ordinary pausing; music is what makes this one
special.

## The songs

Each song in the console's source is chords plus a tune, and a script arranges it on six channels:

| Channel | Part |
|---|---|
| 0 | lead: the tune (the charts are drafted from this one) |
| 1 | harmony: the chord's notes one after another |
| 2 | pad: one long chord note, or the second note of an off-beat "chop" |
| 3 | bass: the chord's root, in one of six rhythms |
| 4 | drums: kick, snare, the count-in sticks |
| 5 | hi-hats |

| Song | BPM | Key | Feel |
|---|---|---|---|
| Morning Local | 96 | C major | slow and sunny, flute lead |
| Harbour Hop | 120 | G major | bouncy, chords on the off-beats |
| Night Mail | 136 | A minor | driving, busy arpeggio |
| Storm Express | 160 | E minor | fast, with a half-time middle |

The list is in [data/songs.json](open:beatline/data/songs.json?find=Storm%20Express). Every song starts with one bar of four
stick clicks, the count-in, and the checker keeps notes out of it. Open the **Music** tab to see (and fix) all of it.

The structural checks that stand in for ears: every pitched note is in the song's key (two songs declare one borrowed note
each); the bass plays the chord's root and the tune a chord note on the first beat of every bar; lead, harmony, bass and
drums all play in every section; channels 6 and 7 stay empty; each song is between 45 and 90 seconds; the practice tempo is a
whole number.

## How it was tested

Sound aside, a rhythm game is unusually testable, because "correct" is a number.

- **The exact robot.** For every chart, a script presses each note on the frame nearest its time. It must get every unit
  PERFECT, 1,000,000 points, grade S. It does, on all twelve, at normal and practice tempo.
- **The late robot.** The same, pressing 40 ms late. Every tap must be GREAT (40 is outside 35 and inside 70) and every hold
  end PERFECT (their windows are doubled). The results screen must report an average of 40-something ms late.
- **The calibration robot** taps the click 50 ms late; Tune up must measure 50. With that saved, a 50 ms late robot must
  score all PERFECT. That closes the loop: the offset really does cancel the lateness.
- **Pause and resume**, three times in a song, still 100 percent.
- 30,000 frames of random buttons and clicks, with no crash.

The built-in **Watch** mode is the same idea made into a feature:
[autoPlay](open:beatline/judge.js?find=function%20autoPlay) calls `press(lane, n.t)` with the note's own time.

## Things to try

Each of these was applied and run before it was written down.

1. **Change the note speeds.** In `options.js`, make `SPEEDS` `[60, 110, 160, 240]`. Pick the fastest in Tune up. The notes
   are farther apart and you see fewer of them. Nothing else in the game needed to know.
2. **Tighten the windows.** In `timing.js` set PERFECT to 20 ms. Play, then look at how much harder an S is. (The late robot
   now scores all GREAT still, and a 30 ms late one would too.)
3. **Make it kinder or crueller.** In `judge.js`, change `DRAIN.easy` to `0.02`, or `0.2`. Count how many misses end a run.
4. **Mirror mode.** In `songs.js`, inside `prepare`, write `lane: 3 - n.lane`. Every chart is now left-handed. A new way to
   play, for one subtraction, because charts are data.
5. **Edit a chart.** Open `data/charts/morning-easy.json` and add `{ "beat": 9.5, "lane": 3, "type": "tap" },` after the note
   on beat 9. Run on Watch to see it. Hint: keep the notes in order of beat.
6. **A fifth mood for the sky.** In `backdrop.js` add a row to `MOODS` (six colours, each `[r, g, b]` from 0 to 31). The bar
   cycle becomes five bars long by itself.
7. **Celebrate every 25 combo.** In `judge.js`, in `tally`, after the combo grows: `if (run.combo % 25 === 0) shake(2, 8);`
   and a big `burst`. Hint: import nothing new; `shake` and `burst` are built in.
8. **Show early and late on the results screen.** In `judge.js` keep two more counters in `tally` (`if (!tail) ms < 0 ?
   run.early++ : run.late++`), return them from `result()`, and print them in `scenes/results.js`.
9. **A second offset.** Add `options.visual` and use it only in the play scene's `draw`
   (`clock.secs - options.visual / 1000`), keeping `options.offset` for judging. Add a row for it in `scenes/calibrate.js`.
10. **A whole new song.** Write two or more patterns in the Music tab, add a song that plays them (set it not to loop), write
    a chart file by hand, add an entry to `data/songs.json`, and import the chart in `songs.js`. Hint: `beats` is 8 for every
    pattern in the song's order, and no note may come before beat 4.

## How I would take this further

- **Keysounds:** give each note in the chart a sound, schedule it on the audio clock, and mute it on a miss.
- **Tempo changes in a song.** The chart maths assumes one BPM. With changes you need a table of (beat, seconds) pairs and
  must walk it to convert; `beatToSecs` is the one place that would change.
- **A chart editor inside the game:** play the song, tap along, snap the taps to the grid, save as JSON.
- **Scroll speed in beats**, not seconds, as an option, so fast songs look as dense as they are.
- A fairer **input time**: note the real time of each key press instead of the frame it was read on.

## What I would do differently

- I would write the robot players on day one, before the first chart. They were written fourth and found bugs in everything
  written before them.
- The lane-by-pitch rule is per pattern, so the same tune can sit in different lanes in two sections. Per phrase would read
  better.
- One offset is doing two jobs. I would split judging and drawing from the start; adding it later touches three files.
- And I would have somebody *listen* to the songs. Structure is not music.
