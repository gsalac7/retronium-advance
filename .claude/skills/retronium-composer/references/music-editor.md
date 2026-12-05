# The Music and Sound effects tabs, control by control

Every control, key and number, checked against the code. Paths are relative to the repo root; line numbers were
right when this was written, so search for the quoted label if they have drifted. The user-facing guide is
`docs/music-editor.md`; the tutorials are `docs/tutorial-music.md` and `docs/tutorial-sfx.md`.

Files:

- `src/editors/music.js`: the Music tab's Song page (song bar, blocks, pattern bar, lanes, piano roll, loudness strip, keys).
- `src/editors/music-instruments.js`: the Music tab's Instruments page.
- `src/editors/music-pattern.js`: turns tracker cells into notes with lengths (no DOM).
- `src/editors/music-util.js`: note names, instrument colours, the keyboard-piano layout, the on-screen piano, sliders.
- `src/editors/sfx.js`: the Sound effects tab.
- `src/console/sound.js`: the sound chip that plays all of it. `src/console/specs.js`: the limits.
- `src/app.js:529-537`: Ctrl/⌘ Z, Ctrl/⌘ Shift Z and Ctrl/⌘ Y for every non-code tab.

## How music is stored

- `cart.patterns` is one `Uint8Array`: 64 patterns × 8 channels × 32 rows × 4 bytes (`specs.js:85-95`).
  A cell is `[note, instrument, loudness, effect]`; `cellIndex(pattern, ch, row)` gives its offset.
- note `0` = empty (the previous note keeps ringing), `1` = note off (`NOTE_OFF`), anything else = a MIDI note.
- loudness 1-15; a stored 0 plays as 12 (`sound.js:403`, `music-pattern.js:38`).
- effect 0-5: none, slide up, slide down, fade out, short, vibrato (`specs.js:91-92`).
- A note has no stored length. It rings until the next note or note off in that channel, even across into the next
  block (`music-pattern.js:1-12`).
- `cart.songs[n] = { name, bpm, loop, order: [pattern numbers] }` (`specs.js:175`). Loading clamps bpm to 30-400 and
  the order to 128 entries (`cart.js:195-200`).

## How the chip plays it (`src/console/sound.js`)

| What | Where | Detail |
|---|---|---|
| Step length | `:325`, `:370` | `60 / clamp(bpm, 30, 400) / 4` seconds. Four steps per beat (`ROWS_PER_BEAT`) |
| Scheduling | `:34`, `:367-389` | Rows are scheduled 0.15 s ahead from a 25 ms timer, timed on the audio clock |
| Looping | `:378-386` | After the last block: back to block 0 if `loop !== false`, else stop and call `onEnd` |
| Starting point | `:318-338` | `playMusic(song, { from: block, beat, mute, onEnd })`. `beat` may fall between rows |
| Muting | `:396` | A channel is skipped when muted, or while a sound effect or `sound()` has borrowed it (`duckUntil`) |
| Slide up / down | `:400-401`, `:162` | Exponential glide of +12 / -12 semitones over 2 steps, starting at the note |
| Fade out | `:405` | Volume ramps to 0 over 4 steps from the note's start; the note is then stopped. The fade keeps going if the next note starts sooner |
| Short | `:406` | Note off half a step after the start; the instrument's release follows |
| Vibrato effect | `:402`, `:176-185` | Vibrato 8 (32 cents at 5.5 Hz), replacing the instrument's own setting for that note |
| Note loudness | `:165`, `:403` | Peak = `cellLoudness/15 × instrumentVolume/15 × 0.35 × musicvol` |
| Envelope | `:50-52`, `:164-170` | attack `0.002 + a²×0.004` s, decay `0.005 + d²×0.006` s, sustain `s/15` of peak, release `0.01 + r²×0.006` s |
| Legato vs released | `:153`, `:194-209` | A new note cuts the old one in 8 ms. A note that was already let go (note off, short, fade) keeps its tail |
| Voices | `:103-138` | pulse and wave: a 256-sample single cycle; noise: 1.5 s of sample-and-hold static, "in tune" at C5 (MIDI 72); sample: the recording at 22,050 Hz, unchanged at its **Recorded at** note |
| Empty instrument slot | `:35`, `:99` | Plays the default pulse instrument (a plain beep) |

## The Music tab: Song page

The page is laid out top to bottom (`music.js:261-273`).

### Top row (`music.js:182-187`)
- **Song / Instruments**: switches the two pages.
- **Undo / Redo** buttons. One history covers patterns, songs and instruments together (`music.js:63-79`).

### Song bar (`music.js:191-213`)
- **Song** menu: the 16 slots; used ones first, the rest under "Empty slots" (`:301-310`). Opening an empty slot
  lends it an unused empty pattern so you don't scribble on song 0's first pattern; it is given back if you leave
  it untouched (`:82-107`).
- **name it…**: up to 24 characters. Games use `music("name")`.
- **Tempo**: 30-400 bpm (quarter notes). Tooltip: 120 is a walking pace, 160 lively.
- **Repeat**: when ticked the song starts again from its first block (`loop`).
- The code hint on the right: `music("name")` or `music(n)` (`:297-299`).

### Blocks: the song order (`music.js:215-229`, `:313-365`)
- One button per block: small number = place in the song, big number = the pattern it plays. Dashed = empty
  pattern. Click to edit; drag to reorder.
- **▶ Play song** / **■ Stop** (from block 1).
- **+ New pattern**: a fresh empty pattern after the chosen block.
- **+ Repeat**: the *same* pattern again (edit one, both change).
- **+ Variation**: a copy into a free pattern, editable on its own.
- **◀ ▶**: move the chosen block. **Remove**: take it out (the pattern itself is kept; a song keeps at least 1 block).
- **▶ from here**: play the song from the chosen block. **Follow**: the view follows the playing pattern.
- Limits: 128 blocks (`MAX_ORDER`, `:42`); new patterns come from the 64 (`:335-350`).

### Pattern bar (`music.js:233-247`, `:369-417`)
- **Pattern** menu: all 64; ♪ = in this song, ● = has notes.
- **▶ Play pattern** (or Space): loops the chosen pattern at the song's tempo; it follows if you pick another.
- **Channel / All 8**: the scope for Copy, Paste and Clear.
- **Copy, Paste, Clear**: one channel or the whole pattern. The clipboard lasts until the project changes.
- **⇊ ↓ ↑ ⇈**: transpose the chosen channel's notes by -12, -1, +1, +12 semitones. Refused (with a message) if a
  note would leave C1-C7. Always applies to the chosen channel, whatever the scope.
- There is no tool to shift notes in time, select several notes, or change a whole channel's loudness at once.

### Lanes (`music.js:251-252`, `:439-464`, `:609-624`)
- Eight thin strips, one per channel, each a mini piano roll in instrument colours. Click a lane or its number to
  edit that channel.
- **M** mute and **S** solo per channel. Editor-only: games always play all channels. Solo wins over mute.

### Piano roll (`music.js:475-525`, `:626-730`)
- Range C1-C7 (MIDI 24-96, `:34`), 12 px per semitone; time runs left to right, 32 steps. Beat numbers 1-4 per bar
  across the top; heavier line every 16 steps.
- Other channels' notes show faintly behind the chosen one.
- A note's label shows its name and an effect mark: ↗ slide up, ↘ slide down, ◣ fade out, · short, ∿ vibrato (`:41`).
- An "open" note (nothing stops it before the pattern ends) shows three stripes at its end (`:503-504`).
- Mouse: click the piano keys to hear them; click empty grid to add a note (with the chosen instrument, the
  New-notes length and loudness); drag sideways while adding to set its length; click a note to choose it; drag
  it to move (in time and pitch); drag its right end to stretch; right-click to delete.
- A note can't overlap the next one in its channel: placing a note inside a long one cuts the long one short
  (`music-pattern.js:51-68`). Removing a note leaves a note off so an earlier note doesn't grow (`:70-80`).

### Loudness strip (`music.js:527-536`, `:732-750`)
- One bar per note; drag up and down to set 1-15.

### Under the roll: the note inspector (`music.js:538-567`)
- With nothing chosen: a hint, then **New notes: length** (1, 2, 3, 4, 6, 8, 12, 16 or 32 steps; it also follows
  the last note you stretched) and **loudness** (1-15) for new notes.
- With a note chosen: its name, step and length; **played by** (any non-empty instrument); **effect** (No effect,
  Slide up, Slide down, Fade out, Short (staccato), Vibrato); **Remove**.

### Instrument list on the right (`music.js:569-575`)
- Click to choose the instrument for new notes (you hear C4). Double-click or **Edit sounds…** opens the Instruments page.

### Keys on the Song page (`music.js:788-827`)
Active while the mouse is over the tab or focus is inside it, not while typing in a box, a dialog is open or
the game screen has the keyboard (`music-util.js:63-74`).

| Key | Does |
|---|---|
| Space | Play the pattern on loop, or stop whatever is playing |
| A W S E D F T G Y H U J K | Piano: C to the next C (white keys A S D F G H J K; black W E T Y U), with the chosen instrument and loudness. Notes take turns on channels 8, 7, 6, 5 (`:39`) |
| Z / X | Keyboard octave down / up (C1-C6 range for the left key, `:776-779`) |
| ← → | Move the chosen note a step earlier / later |
| ↑ ↓ | Move it a semitone; with Shift, an octave |
| Delete, Backspace | Remove the chosen note |
| Esc | Unchoose |
| Ctrl/⌘ Z; Ctrl/⌘ Shift Z or Ctrl/⌘ Y | Undo; redo (`app.js:529-537`) |

Clicking a note to audition it plays on channel 8 (`AUDITION`, `music.js:38`).

## The Music tab: Instruments page (`src/editors/music-instruments.js`)

- **Slot list** (`:127-137`): 32 slots with number, colour dot, name and a kind icon (⊓ pulse, ∿ wave, ⁘ noise, ◉ recording).
- **+ New** (first empty slot, named "instrument N"), **Copy** (into the first empty slot; refused if the recording
  memory would overflow), **Delete** (asks first if notes or effects use it; those then play a plain beep) (`:88-125`).
- **Name** box (24 characters) and a "Used by N notes and M sound effects" hint (`:156-166`). Games can name it:
  `sound(0, "C4", 0.2, 0.7, { inst: "name" })`.
- **Kind**: Pulse, Drawn wave, Noise, Recording (`:21-26`, `:168-174`).
- **Width** (pulse only): 12.5%, 25%, 50%, 75% (`:28`, `:178-185`). 25% and 75% sound the same.
- **Wave shape** (wave only, `:216-257`): 32 columns × 16 levels; drag to draw. **Start from:** Sine, Triangle, Saw,
  Square, Organ, Random (`:30-37`).
- **Recording** (sample only, `:293-338`): drop a file on the waveform or **Import a sound file…** (WAV, MP3, OGG,
  FLAC, M4A; mixed to mono, resampled to 22,050 Hz 8-bit, cut at 4 s or the memory left, `:261-291`);
  **Replace…**, **Remove recording**, **Loop** (repeat while the note is held), **Recorded at** (C1-C7: the note
  that plays it unchanged), a length readout and the 1 MB memory meter. Importing into a slot still called
  "instrument N" or "pulse" renames it after the file.
- **Shape of each note** (`:192-208`): sliders 0-15 with live readouts, and a picture:
  - Attack: 2 ms (0) to about 0.9 s (15).
  - Decay: 5 ms to about 1.4 s.
  - Sustain: 0-100% of the peak (0 = a pluck that dies away).
  - Release: 10 ms to about 1.4 s.
  - Volume: overall loudness of the instrument. Vibrato: 0-15 (depth 4 cents per step, 5.5 Hz).
- **Try it** (`:56-65`): a two-octave on-screen piano, − octave / + octave, and the computer keyboard.

The defaults every new project gets (`specs.js:154-169`): 0 square lead, 1 thin lead, 2 soft bass, 3 saw strings,
4 organ, 5 pluck, 6 hi-hat, 7 snare. No kick: the tutorial builds one (sine wave, attack 0, decay 4, sustain 0,
release 1, played with **Slide down**).

## The Sound effects tab (`src/editors/sfx.js`)

### Data (`specs.js:97-100`, `:171-174`)
`{ name, speed (1-60), inst (0-31), len (1-32), pitch[32] (0-63), vol[32] (0-15) }`. Pitch is semitones above C2
(`SFX_BASE_NOTE = 36`), so the range is C2 to D#7. Total time = `speed × len / 60` seconds.

### Controls
- **Slot list** (`:210-217`): 64 slots, used ones first. A slot counts as used if it has a name or any loudness.
- **▶ Play** (or Space): always plays on channel 8 (code channel 7, `:61`) and shows a gold playhead.
- **name it…** (24 characters) and the code hint `sfx("name")` (`:86-92`).
- **Instrument** (`:95`), **Speed** 1-60 sixtieths of a second per step (`:99-103`), **Length** 1-32 steps with
  the total time beside it (`:104-108`, `:230-232`).
- **Pitch** graph (`:110`): drag to draw. Note names at every C. A step with no loudness is drawn hollow.
  Drawing into a silent slot first fills the loudness bars with 10 so you can hear it (`:311-312`).
- **Loudness** graph: drag to draw; dragging to the bottom gives silence (`:294-295`).
- Hovering a graph reads out "step N: note, loudness L" (`:297`).
- **Starting points** (`:25-36`, `:124-129`): Coin, Jump, Hit, Laser, Explosion, Power-up, Menu blip, Cancel, Door,
  Step. Each picks an instrument of the kind it likes (pulse or noise) if the project has one, sets speed and
  steps, and names an unnamed slot after itself.
- **✦ Surprise me** (`:168-178`): random length 3-20, a sloped and maybe wobbling pitch, a random fade, any instrument.
- **Vary it** (`:180-191`): shifts all pitches by -3..+3, jitters some pitches and loudnesses, sometimes speed ±1.
- **Copy / Paste / Clear** (whole slot; paste keeps the slot's own name), **Play after each change** tick box,
  **Undo / Redo** (its own history) (`:130-137`).

### How an effect really plays (`sound.js:282-310`)
- Channel: the one given, else 7, 6, 5, 4 in turn.
- The voice starts at the first step with loudness; each later step sets pitch and loudness exactly at its time
  (no glide between steps).
- The instrument's envelope and vibrato are not used (it is held at full sustain); its kind, wave/duty/recording
  and Volume are.
- The channel's music is silenced for the effect's length.

## Undo, redo, and where data shows up elsewhere

- Music and Sound effects keep separate undo histories; loading another project clears them.
- The workshop's project list jumps to a song, instrument or effect (`music.js:865-869`, `sfx.js:342-345`).
