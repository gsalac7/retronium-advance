# Music and sound effects

> New to this? There are two hands-on tutorials that go step by step: [Write your first tune](tutorial-music.md)
> and [Make sound effects that feel right](tutorial-sfx.md).

The console has a small sound chip with **8 channels**, and two tabs for filling it with noise: **Music**, for
songs, and **Sound effects**, for the coins, jumps and thuds. You do not need to read music or know any theory.
You click notes into a grid, press play, and keep what sounds good.

## A tour

Music is built from three things:

- **Instruments** are the sounds: a buzzy lead, a soft bass, a drum. A project holds 32, and a new project
  comes with a handful ready to use (a pluck, a soft bass, an organ, a hi-hat, a snare and more).
- **Patterns** are short pieces of music: 32 steps long (two bars) on 8 channels. A project holds 64.
- **Songs** are rows of patterns played one after another. A project holds 16.

The Music tab has two pages, **Song** and **Instruments**, chosen at the top left. The Song page, from top to bottom:

- **The song bar:** which **Song** you are working on, its name, its **Tempo** (beats per minute: 120 is a walking
  pace, 160 is lively) and **Repeat**, which starts the song again when it ends. On the right is the line of code
  that plays it, such as `music("theme")`.
- **The blocks:** the song's patterns in playing order, with **▶ Play song** beside them.
- **The pattern bar:** which **Pattern** you are editing, **▶ Play pattern**, and copy, paste and clear tools.
- **The lanes:** eight thin strips, one per channel, showing the whole pattern at a glance.
- **The piano roll:** the big grid. A piano lies on its side down the left; time runs left to right. It shows
  one channel at a time. The other channels' notes show faintly behind, so you can see what you are playing along with.
- **The loudness strip** under the roll, and **the instrument list** on the right: new notes use the one you choose.

In the project list on the left of the workshop, click a song, an instrument or a sound effect to jump straight to it.

## Compose your first tune

1. Open **Music** in a new project. You start on the Song page with an empty pattern.
2. Click an instrument in the list on the right. You hear it.
3. Click anywhere in the piano roll. A note appears and plays. Higher on the grid is a higher note; further
   right is later. The numbers above the grid count the beats, four steps to a beat.
4. Click a few more to make a short melody. If one is wrong, drag it somewhere else, or right-click it to remove it.
5. Press **▶ Play pattern** (or **Space**). The pattern goes round and round, and you can keep adding and moving
   notes while it plays.
6. Click the **2** beside the lanes to switch to channel 2, pick a bass instrument, and add a few long low notes.
7. Add drums on channel 3: pick *hi-hat* or *snare* and click one note on each beat.
8. Type a name such as `theme` in the box beside **Song**.
9. In your game, start it:

```js
function init() {
  music("theme");
}
```

Not sure which note you want? Click the piano keys down the left side of the roll to hear them, or play on your
computer keyboard: **A S D F G H J K** are the white keys and **W E T Y U** the black ones. **Z** and **X** move
the keyboard down or up an octave (the same note, twelve keys lower or higher).

## Patterns and the song order

Each block in the row is one stop in the song. The small number is its place in the song; the big number is the
pattern it plays. Click a block to edit its pattern below. A dashed block is a pattern with no notes yet.

| Button | What it does |
|---|---|
| **+ New pattern** | Adds a new empty pattern after the chosen block |
| **+ Repeat** | Plays the chosen pattern again here. Both blocks are the *same* pattern: change one and both change |
| **+ Variation** | Adds a copy of the chosen pattern that you can change on its own |
| **◀** **▶** | Move the chosen block earlier or later. You can also drag a block to a new place |
| **Remove** | Takes the block out of the song. The pattern itself is kept |
| **▶ from here** | Plays the song starting at the chosen block |
| **Follow** | While the song plays, shows the pattern being played |

A song can be 128 blocks long and needs at least one. The **Pattern** menu lists all 64 patterns: **♪** marks
the ones this song plays and **●** the ones that have notes, so a pattern you removed from the song can still be found.

The tools beside it work on the chosen channel, or on the whole pattern if you switch **Channel** to **All 8**:
**Copy**, **Paste** and **Clear**. The four arrows move the chosen channel's notes: **↓** **↑** by one step on
the piano, **⇊** **⇈** by an octave. To start another song, pick an empty slot in the **Song** menu.

## Channels

A channel plays **one note at a time**, so a tune with a melody, a bass and drums needs three channels. Click a
lane, or its number, to edit that channel in the piano roll.

Each lane has two small buttons: **M** (mute) silences that channel while you listen, and **S** (solo) lets you
hear only that channel. They are only for listening in the editor. Your game always plays every channel.

> Sound effects borrow channels **8, 7, 6 and 5** (numbered 7, 6, 5 and 4 in code), and the music on a borrowed
> channel goes quiet until the effect ends. Keep the parts you never want interrupted, such as the melody and
> the bass, on channels **1 to 4** (0 to 3 in code).

## Notes

- **Add:** click an empty spot. Keep the button down and drag sideways to make the note longer as you place it.
- **Choose:** click a note. It gets a dark outline, and the bar under the roll shows its name and place.
- **Move:** drag it, or nudge the chosen note with the arrow keys. **Shift + ↑ / ↓** jumps an octave.
- **Stretch:** drag its right-hand end.
- **Delete:** right-click it, or choose it and press **Delete** or **Backspace**, or press **Remove**.
- **Loudness:** drag up and down in the loudness strip under the note.

Because a channel plays one note at a time, a note cannot run over the next one: placing a note in the middle
of a long one cuts the long one short. A note with three little stripes at its end is the last in its channel;
it keeps ringing into the next pattern until another note stops it.

**New notes.** At the right of the bar under the roll, **New notes: length** picks how many steps long the next
note will be, and **loudness** how loud. The length is remembered: stretch a note and the next ones match it.

**Played by and effect.** With a note chosen, the bar under the roll also offers **played by**, which gives the
note to a different instrument, and **effect**, a special way of playing it: **Slide up** or **Slide down**
(the pitch glides), **Fade out**, **Short (staccato)** (the note is clipped to half a step) or **Vibrato** (a gentle wobble).

## Instruments

Open the **Instruments** page (or press **Edit sounds…**, or double-click an instrument in the list). The 32
slots are on the left, with **+ New**, **Copy** and **Delete** under them. Everything about the chosen
instrument is on the right, and a piano under **Try it** lets you hear every change.

There are four kinds:

| Kind | What it is | Good for |
|---|---|---|
| **Pulse** | A bright, buzzy square wave, the classic game console sound. **Width** changes its character: narrow sounds thin and nasal, 50% round and hollow | melodies and blips |
| **Drawn wave** | A shape you draw yourself, repeated very fast. Drag on the picture, or start from **Sine**, **Triangle**, **Saw**, **Square**, **Organ** or **Random**. Smooth shapes sound soft, jagged ones bright | soft basses, organs, strings |
| **Noise** | Random hiss. Low notes rumble, high notes hiss | drums, wind, explosions |
| **Recording** | A recorded sound played back higher or lower | real drums, voices, anything |

**Shape of each note** is the *envelope*: how the loudness of one note changes from start to finish.

- **Attack:** how slowly the note fades in. 0 starts at once, like a piano; high values swell in, like strings.
- **Decay:** how quickly it then drops to the held level.
- **Sustain:** how loud the note stays while it is held. At 0 it dies away on its own, like a pluck.
- **Release:** how long it rings on after the note ends.

Below those, **Volume** is how loud the instrument is overall and **Vibrato** adds a gentle wobble in pitch.

The box at the top holds the instrument's name; beside it the page says how many notes and sound effects use it.

> If you delete an instrument that notes or sound effects still use, the editor asks first. Those notes are not
> removed: they play a plain beep until you give them another instrument.

## Importing a sample

A *sample* is a recording: a drum hit, a voice, a door slam.

1. On the Instruments page press **+ New**, then choose the **Recording** kind.
2. Press **Import a sound file…** and pick a file, or drop a file onto the waveform box. WAV, MP3 and OGG files work.
3. Play the piano under **Try it**. Higher keys play the recording faster and higher, lower keys slower and lower.

The console turns the file into its own format, **8-bit, mono, 22,050 Hz**, which sounds pleasantly crunchy. The limits:

- Each recording can be up to **4 seconds**. A longer file is cut, and a message tells you so.
- All the recordings in a project share **1 MB**. The small meter shows how much is used.

Under the waveform:

- **Recorded at** is the note the recording itself is at. Playing that note plays it unchanged.
- **Loop** repeats the recording for as long as the note is held, for steady tones.
- **Replace…** swaps in another file; **Remove recording** empties the instrument.

For a recording you usually want Attack 0 and Sustain 100%, so it plays just as it was recorded.

## Sound effects

A sound effect is one instrument played through up to 32 quick steps, each with its own pitch and loudness.
A coin is two high notes fading out; a laser is a pitch sliding down fast. A project holds 64.

1. Open **Sound effects** and click an empty slot in the list on the left.
2. Under **Starting points**, press one: **Coin**, **Jump**, **Hit**, **Laser**, **Explosion**, **Power-up**,
   **Menu blip**, **Cancel**, **Door** or **Step**. It plays straight away.
3. Not quite right? **Vary it** changes the effect a little each time you press it. **✦ Surprise me** fills the
   slot with something random.
4. Shape it by hand. Drag across the **Pitch** graph (higher bars are higher notes) and the **Loudness** graph
   (an empty bar is silence). Most effects start loud and fade away.
5. Set **Instrument** (the sound it is played with), **Speed** (how long each step lasts, in 60ths of a second:
   small is fast and snappy) and **Length** (how many of the 32 steps are played).
6. Check the name in the box at the top. A starting point names an unnamed slot after itself, such as `coin`.
   The code beside it, such as `sfx("coin")`, is what you write in your game.

**▶ Play** (or **Space**) plays the effect. With **Play after each change** ticked you hear it every time you
change something; untick it for some peace. **Copy**, **Paste** and **Clear** work on the whole slot; pasting
keeps the slot's own name. Effects use the same instruments as music, so new sounds are made on the Music tab.

## Undo and redo

**↶ Undo** and **↷ Redo**, or **Ctrl/⌘ + Z** and **Ctrl/⌘ + Shift + Z**, step back and forward through your changes.
One drag or one slider move is one step. The Music tab keeps one history for songs, patterns and instruments
together; Sound effects has its own. Opening a different project clears both.

## Keys

The keys work while the mouse is over the editor. They are ignored while you are typing in a name box, and
while the game screen has the keyboard, because Z, X, A and S are the game's buttons.

| Key | Where | Does |
|---|---|---|
| Space | Music, Song page | Play the pattern round and round, or stop |
| Space | Sound effects | Play the effect |
| A S D F G H J K, W E T Y U | Music | Play the white and the black piano keys with the chosen instrument |
| Z, X | Music | Keyboard one octave lower, higher |
| ← → ↑ ↓ | Song page | Move the chosen note a step earlier or later, a key up or down |
| Shift + ↑ / ↓ | Song page | Move the chosen note up, down an octave |
| Delete, Backspace | Song page | Remove the chosen note |
| Esc | Song page | Let go of the chosen note |
| Ctrl/⌘ + Z | both tabs | Undo |
| Ctrl/⌘ + Shift + Z, Ctrl/⌘ + Y | both tabs | Redo |

## Using it from code

```js
music("theme");        // play a song, by name or number
music();               // stop the music
musicvol(0.4);         // music loudness, 0 to 1: quieter behind dialogue

sfx("coin");           // play a sound effect, by name or number
sfx("coin", 5);        // ...on a channel you choose (0-7)

sound(0, "C5", 0.1, 0.6, { inst: "pluck" });   // one note: channel, note, seconds, loudness, instrument
play(0, "C4 E4 G4 - . C5", { bpm: 140 });      // a little tune: "-" holds a note, "." is a rest
quiet();               // stop everything, music included
```

Asking for the song that is already playing does nothing, so `music("theme")` is safe to call every frame. Code counts channels
from 0, so the editor's channel 1 is channel `0` in code. The full signatures are `music(song?)`, `musicvol(v)`,
`sfx(n, ch?)`, `sound(ch, note, secs?, vol?, opts?)`, `play(ch, notes, opts?)` and `quiet(ch?)`.

See the [API reference](api-reference.md) for every function, the [Console specification](console-spec.md) for
the sound chip's limits, and [Getting started](getting-started.md) if you have not made a game yet.
