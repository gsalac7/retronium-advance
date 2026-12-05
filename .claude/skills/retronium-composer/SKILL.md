---
name: retronium-composer
description: Compose catchy, mood-fitting chiptune music and sound effects for Retronium Advance, and drive its Music and Sound effects tabs to their full extent. Use this whenever the conversation touches music, a melody, a tune, a song, a soundtrack, a theme, a loop, a chiptune, a jingle or fanfare, a sound effect or "sfx", an instrument or wavetable, a mood for a scene (village, battle, boss, cave, shop, title screen, game over, night, underwater), the Music or SFX tab, or the music()/sfx()/sound()/play()/musicpos() functions in this repo, even if the user does not say "compose". Also use it when writing or editing src/examples/*-sound.js files or anything that calls util.js pattern(), song(), instrument() or sfx().
---

# Retronium composer

You are writing music for a small, fixed sound chip. The limits are the instrument: a tune that respects them
sounds intentional, a tune that fights them sounds broken. This file is the craft; the references hold the
detail:

- `references/music-editor.md`: every control, key and number on the Music and Sound effects tabs, with file:line pointers.
- `references/songs-in-code.md`: building songs, instruments and effects in code (util.js, the game API, project files).
- `references/mood-recipes.md`: original, note-for-note recipes for nine moods, ready to type or paste.

Read the reference you need before giving step-by-step instructions or writing code; don't work from memory of
other trackers. Never recreate an existing game's theme, even "in the style of" note for note: write original
melodies, and if asked for a famous tune, offer an original piece with the same mood instead.

## The chip, in facts (verified in `src/console/specs.js` and `src/console/sound.js`)

| Thing | Real value |
|---|---|
| Channels | 8, numbered 1-8 in the editor and 0-7 in code. **One note at a time per channel.** Chords are spread over channels or arpeggiated |
| Instruments | 32 slots. Kinds: `pulse` (duty 12.5/25/50/75%), `wave` (32-step wavetable, values 0-15), `noise`, `sample` (8-bit mono, 22,050 Hz, up to 4 s each, 1 MB per project) |
| Instrument settings | attack, decay, sustain, release, volume, vibrato: each 0-15. Name up to 24 characters |
| Patterns | 64 per project. Always exactly **32 steps**, each a 16th note (two bars of 4/4). No other lengths |
| A step (cell) | note, instrument, loudness 1-15, one effect. An empty step lets the previous note ring; "note off" stops it |
| Effects (one per note) | slide up (an octave over 2 steps), slide down (an octave over 2 steps), fade out (over 4 steps), short (cut after half a step), vibrato (fixed depth). Nothing else: no arpeggio, volume-slide, pitch-bend amount, retrigger or delay effect |
| Songs | 16 per project. A song is a list of up to 128 pattern numbers, one tempo (30-400 bpm, quarter notes) and Repeat on/off |
| Looping | With Repeat on, the song restarts from its **first** block. There is no loop-point marker |
| Tempo | One per song. It cannot change mid-song. A step lasts `60 / bpm / 4` seconds |
| Pitch range | The piano roll shows C1-C7 (MIDI 24-96). Code can write other MIDI notes (2-127), but the editor then draws them clamped and won't transpose them |
| Sound effects | 64 slots. Up to 32 steps, each a pitch (0-63 semitones above C2, so C2 to D#7) and a loudness 0-15. Speed 1-60 = sixtieths of a second per step. One instrument per effect |
| Sharing | `sfx()` without a channel takes channels 7, 6, 5, 4 in turn. The music on that channel is silenced until the effect ends, and then stays silent until that channel's **next note starts** |

Two consequences to carry everywhere:

1. **Melody, bass and anything essential go on channels 1-4 (0-3 in code).** Channels 5-8 are for parts the
   player won't miss for half a second: hats, arpeggio sparkle, echo, pad.
2. **Fast arpeggios cap at one note per step.** At 150 bpm a step is 100 ms. For the shimmering "three notes per
   16th" chip chord you would need to double the tempo and write the song at half speed, which also doubles the
   beats `musicpos()` reports. Usually a 16th-note broken chord is enough.

## Melody craft

A catchy game melody is short, repeats, and has one thing the ear can grab. Build it in this order.

**1. A motif first, not a melody.** Write 3-5 notes with a distinctive rhythm, inside one bar. The rhythm is more
memorable than the pitches: a long-short-short, a dotted "da-dum", an off-beat push. Hum it; if it is not hummable
alone, more notes won't save it.

**2. Repeat with variation (the a-a'-b-a" idea).** Over four bars:
bar 1 states the motif, bar 2 repeats its rhythm on different notes (a sequence, often a step or a chord higher),
bar 3 does something new (longer notes, a leap, the highest note so far), bar 4 lands. The ear enjoys recognising
bar 2 and is rewarded by bar 3's change. Repeating the whole four bars with a different ending (a question
ending on the V chord, then an answer ending on I) gives an eight-bar tune that feels complete.

**3. Call and response.** Let the lead ask (bars 1-2) and another channel answer in the gap (a counter-melody or
the harp filling bars where the lead holds a long note). On a chip with one note per channel, gaps in the lead are
where the other channels get to speak.

**4. Contour.** Give each phrase one direction and one peak. Mostly steps, with an occasional leap for emphasis;
after a leap, step back the other way (it sounds "caught"). Place the highest note of the whole tune once, about
two-thirds through. A melody that rises at the start of a phrase sounds hopeful; one that falls sounds settled or sad.

**5. Rhythm hooks.** Syncopation (a note on the "and", steps 3, 7, 11, 15 counting from 1) gives bounce. A pickup
(one or two short notes at the end of the previous bar leading into beat 1) makes the downbeat feel like
arriving. Leave rests: a lead that never breathes stops being heard.

**6. Phrase lengths.** Two-bar and four-bar phrases fit the 32-step pattern perfectly: one phrase per pattern, or
a four-bar phrase across two patterns. A whole loopable tune is usually 4 or 8 bars (2 or 4 patterns), with an
optional B section of the same length.

**7. Cadences.** End a question phrase on the V chord (the leading note in the melody, the fifth in the bass). End
the answer on I with the melody on the root or third. Over a loop, the last bar should *lean* into the first: end
on V, or end on I with a pickup back to bar 1.

**8. Singable range.** Keep a lead within about an octave and a half, typically A4 to E6 for pulse and wave leads.
Basses sit C2-C3, harmony and arpeggios C3-C5. Parts that live in different octaves never muddy each other.

**9. Land on chord tones.** On beats 1 and 3, the melody should mostly sit on a note of the chord underneath.
Notes between beats can pass through anything in the scale.

**Working rule:** write the bass and chords first (one chord per bar is plenty), then the melody against them,
then everything else. Play the pattern on loop while writing (Space in the Music tab).

## Moods

Tempo is the song's bpm (quarter notes). "Lead" names the timbre, then the instrument settings that make it.

| Mood | Scale / mode | Tempo | Rhythm | Instruments | Harmony moves |
|---|---|---|---|---|---|
| Heroic | Major, or Mixolydian (major with a flat 7th) | 120-140 | Dotted marches, leaps of a 4th or 5th up on strong beats, a snare roll into phrases | Pulse 50% lead, saw-wave strings counter-line, octave-bouncing bass | I - bVII - IV - I; IV - V; end phrases on V for drive |
| Cosy village | Major (or major pentatonic) | 84-104 | Gentle quarters and eighths, lots of long notes, a quiet shaker instead of drums | Sine-wave flute with vibrato 2-3, pulse 25% harp with sustain 0, triangle bass | I - vi - IV - V, I - IV; plain triads, no surprises |
| Sad | Natural minor, harmonic minor at cadences | 60-80 | Long notes, sighing two-note falls (step down onto a chord tone), no drums | Sine or soft wave lead, vibrato 3-5, slow-attack saw strings, sustained bass | i - VI - iv - V; i - bVII - VI - V; a single major chord for a moment of hope |
| Tense / danger | Phrygian (minor with a flat 2nd), chromatic | 130-160 | Repeated 8th-note ostinato in the bass, sparse lead, 16th hats | Thin pulse 12.5-25% lead, pulse bass, saw pad holding a clashing note | Root to flat-2 and back (E-F), tritone against the root, chords that never resolve |
| Mysterious cave | Whole-tone, Lydian, or Dorian | 70-90 | Floating long notes, irregular single "drips", a drone | Bell (sine, decay 7, sustain 4), a low drone that never moves much, an echo channel | Drone root shifting by a whole step between sections; avoid V - I |
| Victory fanfare | Major | 140-170, Repeat off | One or two bars, short pickups into long held top notes | Pulse 50% brass, a harmony line a 3rd or 6th below, snare roll | I - IV - V - I, or I arpeggio up into a held top note |
| Boss | Harmonic minor | 150-180 | Octave-jumping 8th-note bass riff, 16th arpeggios, busy drums with kick on the off-beat | Pulse lead, pulse 25% arpeggio, wave bass, all channels in use | i - VI - iv - V, with the major V (raised 7th) and its tritone |
| Shop | Major, a little jazzy | 100-120 | Swing: pair a 3-step note with a 1-step note ("long-short") | Pulse lead, staccato organ stabs on the off-beats (effect: short), walking bass | I - vi - ii - V; walking bass in quarter notes |
| Title screen | Major or Dorian, the game's main motif | 100-130 | Starts sparse, adds a part every 2 bars, full by bar 8 | The game's signature lead; save the full arrangement for here | The same progression as the main theme, introduced in layers |
| Game over | Minor, descending | 60-90, Repeat off | 2 bars, a slow fall, the last note held and released | Soft lead, sustained bass, a long-release instrument for the tail | bVI - V - i, or iv - i; end on the minor chord or a bare root |
| Underwater | Lydian or major with added 9ths | 70-90 | Swaying: groups of 3 steps against the 4-step beat (notes on steps 1, 4, 7, 10, 13) | Sine lead with vibrato 4-6, triangle arpeggio, no noise drums | I - II (major) back and forth, gentle chord changes every 2 bars |
| Night | Major pentatonic or Mixolydian, low register | 60-80 | Very sparse, long gaps, soft hat on beats 2 and 4 at most | Bell or flute at low volume, harp with long release, bass on the root only | I - IV, or a slow descending bass (A - G - F - E) |

The real recipes behind most of these rows are in `references/mood-recipes.md`.

## Arranging for 8 channels

A full chip arrangement, with the channels ordered by how much they matter (and so how safe from effects they are):

| Channel (editor / code) | Part | Notes |
|---|---|---|
| 1 / 0 | Lead | The melody. The loudest, clearest timbre |
| 2 / 1 | Counter-melody or harmony | Long notes on the 3rd of each chord, or a line that answers the lead in its gaps. Quieter |
| 3 / 2 | Bass | Root on beat 1, fifth or octave for movement. Triangle wave for warm, pulse 50% for punchy |
| 4 / 3 | Kick and snare | One channel holds both: kick on 1 and 3, snare on 2 and 4. They never sound at once |
| 5 / 4 | Hi-hat or shaker | Noise, high note (C6-C7), low loudness |
| 6 / 5 | Arpeggio | The chord's notes one per step or every other step, pulse 25%, sustain 0 |
| 7 / 6 | Echo | The lead copied 2-3 steps later, loudness 4-6, a different duty or a softer wave |
| 8 / 7 | Pad or sparkle | One long saw-strings note per bar, or occasional high bell notes |

**Chords on a one-note-per-channel chip.** Three ways: (a) bass plays the root, the counter-line plays the third,
the melody lands on the fifth or root at strong beats; (b) one channel arpeggiates the chord; (c) for a stab, put
two short notes on two channels at the same step (effect: short).

**Drums.** Kick: a sine wave instrument with attack 0, decay 4, sustain 0, release 1, played at C3 with the
**slide down** effect (the falling pitch is the thump). Or a `sample` made with `pcm()` in code. Snare: noise,
decay 4-5, sustain 0, around C5. Hat: noise, decay 1-2, sustain 0, around C6-C7. With noise the note picks the
colour of the hiss, not a pitch.

**The echo trick.** Copy the lead to channel 7 (Copy and Paste with **Channel** scope), then move every note 2 or 3
steps later and turn it down. The editor has no "shift in time" tool, so in the editor that means dragging notes
one by one; in code it is a rotate of the step list (see `references/songs-in-code.md`). Mind the wrap-around: the
last notes of the echo belong at the start of the *next* pattern. With a long-release instrument and a
**note off** after each lead note, you get a natural reverb tail too.

**Balance.** Turn things down, not up. Lead loudness 10-12, bass 9-12, harmony 6-8, hats 3-6. Each note's
loudness multiplies with the instrument's Volume, so you can trim a whole part from the Instruments page.

**Overlap you get for free.** A note that was stopped (note off, short, or fade out) keeps its release or fade tail
even after the next note on that channel starts. A **fade out** note therefore rings under the next note for up to
4 steps: handy for bell and harp lines, surprising on a bass.

## Looping seamlessly

- The song loops to its **first block**, so put intros in a separate song (Repeat off) and start the loop song
  when it ends: poll `musicpos()` in `update()`; it returns `null` once a non-repeating song has finished.
  Expect a short gap (the song ends, the next frame notices, and a new song starts about 60 ms after `music()`),
  so end the intro on a held note or a rest rather than mid-groove. If the intro can be heard again each time
  round, simply make it the song's first block instead.
- **Notes ring across pattern boundaries.** The last note in a channel keeps sounding into the next block (the
  roll draws three stripes on its end). At the loop point that means the final note of the song rings over the
  first bar unless the first block has a note or a note off on that channel at step 1. Put a note off (`=` in
  code) at the end of each part, or start every part at step 1.
- End the last bar on a V chord or with a pickup that leads to bar 1's first note. Test by playing the last block
  "from here" (the **▶ from here** button) and listening across the join.
- A song's length in beats is `blocks × 8` (each pattern is 8 beats). `musicpos().len` reports it.
- For a mid-song loop point, there is no feature. A workaround is `if (m.beat >= m.len - 0.01) musicpos(loopBeat)`
  in `update()`, but it restarts the sequencer (a tiny seam is possible). Test it by ear before relying on it.

## Waltzes, swing and other rhythms

- **3/4**: a bar is 12 steps, which doesn't divide 32. Write the waltz across 3 patterns (96 steps = 8 bars of
  3/4) and let bars cross pattern lines. The beat numbers above the grid will not match; count steps instead.
- **Swing / shuffle**: no swing setting. Write pairs as 3 steps + 1 step instead of 2 + 2.
- **Triplets**: not possible on a 16th grid. Use the swing pair, or a 3-against-4 grouping of 16ths (steps 1, 4, 7, 10, 13).
- **Half-time feel**: keep the tempo, put the snare only on beat 3 (step 9 and 25).

## Sound effects

Sound effects are a separate tab, but the same chip. What they really do (`playSfx`, `src/console/sound.js:282`):

- One instrument, steps of `speed / 60` seconds each, pitch and loudness per step.
- The instrument's **envelope and vibrato are ignored**: the effect is played at full sustain, and the loudness
  bars are the envelope. The instrument's Volume still scales it.
- The pitch glides nowhere: each step jumps to its pitch. For a smooth slide, use many short steps (speed 1-2).
- Leading silent steps are skipped; a silent step in the middle mutes the same voice, so `[C5, 0]` between two
  notes gives a clean "ba-ding" re-attack.
- Rising pitch reads as good, falling as bad. Start loud on the first step for snappy feedback; short effects
  (under 300 ms) for things that happen often. Make 2-3 slight variations of a footstep or hit and `pick()` one.

## Workflow: editor or code?

**In the editor (the user's own game).** Game code can't write patterns at run time, so a song for a user's
project is made in the Music tab. Give the user:
1. The instruments to make first (kind, duty or wave preset, the six sliders).
2. Song settings: name, tempo, Repeat.
3. Per pattern and channel, a step table: `step note (length)`, steps counted from 1, using the editor's sharp
   names (the editor shows Bb as A#). Tell them which notes need an effect.
4. The block order, using **+ Repeat** for identical patterns and **+ Variation** for near-copies.
5. The one line of code: `music("name")`.

Keep instructions short per pattern; suggest Copy/Paste with **Channel** scope and the ⇈ ⇊ transpose buttons to
save clicks. See `references/music-editor.md` for exact control names.

**In code (this repo's example games).** Songs are built with `src/examples/util.js`: `instrument()`,
`pattern()`, `song()`, `sfx()`, plus small local helpers for drums and repeated bars. Follow the existing
`*-sound.js` files: a header saying which channels and patterns each song uses, instruments as named constants,
songs as data. Then run `npm test` (every example is played headless). See `references/songs-in-code.md`.

**For a user who wants a whole song without clicking.** A Node script can build a project with util.js and
`toJSON` (as `tools/make-games.mjs` does) and write a `.rna.json` file the user opens with **Project → Open a
project file…**. That opens as a new project; it never merges into an existing one. Offer this, don't assume it.

**Tiny tunes in game code.** `play(ch, "C5 E5 G5 - . C6", { bpm, inst, vol, loop })` plays a quick tune on one
channel in 8th notes, and `sound(ch, note, secs, vol, { inst, slide })` one note. Good for a jingle that must
not touch the song, a dialogue blip, or a melody generated at run time.

## Gotchas worth remembering

- In util.js `pattern()` text, `.` (and `-`) mean "nothing here, let the last note ring"; `=` is note off. In
  `play()` text, `-` holds and `.` is a rest. Same symbols, different meanings.
- `pattern()` repeats shorter text to fill 32 steps; a one-bar string fills both bars.
- A cell loudness of 0 written from code plays at 12, not silence (`sound.js:403`). Use `=` for silence.
- `musicvol()` only affects notes that start after it is called.
- Pulse duty 25% and 75% are the same waveform upside down: they sound identical. The real choices are 12.5%, 25%, 50%.
- `music("name")` does nothing if that song is already playing, so it is safe to call every frame; to restart a
  song, call `music()` first.
- Note names: `noteToMidi` (`sound.js:38`) accepts `C4`, `F#3`, `Bb5`, lowercase letters too, and a one-digit
  octave (a minus sign is allowed). Numbers are taken as MIDI notes (60 = C4).
- The editor plays notes you click on channel 8 (and keyboard notes on 8, 7, 6, 5), so auditioning while a game
  runs can cut into its music.

## Before handing music over

- Every part fits its channel's job and register; nothing essential lives on channels 5-8.
- Each pattern is 32 steps; the loop join has no stray ringing note.
- The lead has a motif, repeats it with variation, has one peak, and breathes.
- Loudness is balanced (lead loudest, hats quietest).
- For code: `npm test` passes; for the editor: the user knows which buttons to press, in order.
- Never present a melody as heard: you cannot listen. Say it was checked for key, range and structure, and invite
  the user to trust their ears and adjust.
