# Editor tutorial: Write your first tune

This lesson takes you from silence to a looping piece of game music with a bass, drums, a melody and a soft chord behind them,
and then plays it from your game with one line of code. You do not need to read music, play an instrument, or know any theory.
Everything you need is explained when it comes up, and every note of every tune is written out in a table you can copy.

It teaches two things side by side: how [the Music tab](open:tab/music) works, and just enough about how music works to stop your
tune sounding like an accident. Enough, and no more.

For what each control does on its own, see the reference page, [Music and sound effects](music-editor.md).

## What you will make

- A kick drum of your own, built from a drawn wave.
- A four-bar tune called `first steps`, in four parts on five channels.
- A longer song made by arranging those bars, with a quieter middle.
- Two more small tunes to copy: a victory jingle and a slow night theme.
- The line of code that plays a song in a game.

Allow an hour. Turn the sound on: the slider with the **♪** under the game screen.

## Part 1: The words, and the screen

Open a project (the one from [Draw your first character](tutorial-art.md) is fine, or **Project → New project…**) and click the
**Music** tab. You are on the **Song** page with an empty grid.

The console's sound chip has **8 channels**. A channel is one voice, and it can make **one sound at a time**. To hear a bass, a
tune and a drum together you need three channels. This single limit shapes everything about writing music here.

Music is built from three things:

- An **instrument** is a sound: a buzzy lead, a soft bass, a drum. A project holds 32. A new one comes with eight.
- A **pattern** is a short piece of music, 32 steps long, with room for all 8 channels. A project holds 64.
- A **song** is a row of patterns played in order. A project holds 16.

And the screen, from the top:

- **The song bar:** the **Song** menu, a box for its name, the **Tempo**, a **Repeat** tick box, and the code that plays it.
- **The blocks:** the song's patterns in playing order, beside **▶ Play song**.
- **The pattern bar:** the **Pattern** menu, **▶ Play pattern**, and tools for copying and shifting notes.
- **The lanes:** eight thin strips numbered 1 to 8, one per channel. Click a number to work on that channel.
- **The piano roll:** the big grid. A piano lies on its side down the left edge. Up is higher, right is later.
- **The loudness strip**, and under it a bar that describes the note you have chosen.
- **The instrument list** on the right. New notes use whichever one is highlighted.

### Step 1: Make some noise

1. Click **square lead** in the instrument list. It plays a note.
2. Click a few of the piano keys down the left edge of the roll.
3. Hover the mouse over the editor and press the letter keys **A S D F G H J K**. Those are eight white keys in a row. **W E T Y U**
   are the black keys between them. **Z** and **X** shift the whole keyboard lower or higher.
4. Click the other instruments and play each a little. *pluck* dies away by itself. *saw strings* swells in. *hi-hat* and *snare*
   are not notes at all, but hiss.

Nothing you just did was recorded. Playing is free. Notes are only written when you click in the grid.

## Part 2: Just enough theory

### Notes and octaves

Look at the piano. The pattern of keys, two black then three black, repeats over and over. Each repeat is called an **octave**.

The white keys are named with seven letters: **C D E F G A B**, and then C again. The C is the white key just left of each pair
of black keys. The roll labels every C with a number: **C3**, **C4**, **C5**. The number is the octave, so **A4** is the A in the
octave that starts at C4. A black key takes the name of the white key below it with a sharp sign: **C#** is the black key just
above C.

A note and the same note one octave up (C4 and C5) sound like the same note, only higher. That is the one piece of magic in the
whole system, and you will use it constantly: a bass and a melody can play "the same notes" three octaves apart and never get in
each other's way.

One key to the next key, counting black ones, is the smallest step there is. An octave is twelve of them.

### A scale is a short list of notes that get along

If you play any twelve keys at random it sounds like a cat on the piano. Music usually picks a few of the twelve and sticks to
them. That short list is called a **scale**.

The easiest scale to find is **C major**: all the white keys, no black ones. It sounds bright and settled.

Start that same list from A instead of C (still only white keys) and you have **A minor**. The same seven notes, but it sounds
sadder and more serious, because a different note now feels like home. Most game music that wants adventure, caves or night
lives here.

### The five safe notes

Even inside a scale, a couple of notes can rub against the others. Take those two out and you are left with five notes that
*cannot* clash, whatever order you play them in. Five notes is "penta", so this is called a **pentatonic** scale.

| Name | The five notes | Feels |
|---|---|---|
| A minor pentatonic | A C D E G | adventurous, a little sad |
| C major pentatonic | C D E G A | sunny, simple |

Look closely: they are the *same five notes*. Which one you get depends only on where the tune comes to rest. End on A and it is
minor. End on C and it is major. All five are white keys, and the two white keys you never touch are **B** and **F**.

Hear them before you use them. Press **Run** on this:

```demo title="Five notes that cannot clash"
// A minor pentatonic, up and back down. Each name is one note;
// "-" holds the note before it and "." is a short silence.

function init() {
  play(0, "A3 C4 D4 E4 G4 A4 - . A4 G4 E4 D4 C4 A3 - .", { bpm: 140, loop: true });
}

function draw() {
  cls(1);
  print("A C D E G", 84, 70, 2);
  print("THE FIVE SAFE NOTES", 62, 84, 3);
}
```

We will write the melody with those five notes. You cannot play a wrong one.

### Rhythm: steps, beats and bars

Time in the piano roll runs left to right in **steps**. A pattern is 32 steps.

- A **beat** is the pulse you would tap your foot to. One beat is 4 steps. The numbers along the top of the grid count the beats:
  1 2 3 4, 1 2 3 4.
- A **bar** is four beats, so 16 steps. A pattern holds exactly **two bars**. The heavier line down the middle of the grid is
  where the second bar begins.
- **Tempo** is how fast the beats go, in beats per minute. 120 is a brisk walk. 90 is calm. 160 is a chase.

So in this lesson "step 1" is the very start of a pattern, "step 5" is the second beat, "step 9" the third, "step 13" the fourth,
and "step 17" is the first beat of the second bar. When you click a note, the bar under the roll tells you its step.

Beats 1 and 3 feel heavy. Beats 2 and 4 feel light. Almost all the groove in popular music comes from putting something low on
the heavy beats and something sharp on the light ones. That is the drum part, and it is coming up.

### Four jobs

A full-sounding tune is four parts, each with one job. Give each job its own channel.

| Job | What it does | How it sounds | Our channel |
|---|---|---|---|
| **Bass** | says which chord we are on, and keeps time | low, plain, steady | 2 |
| **Drums** | make the pulse you can feel | thump, crack, tick | 4 and 5 |
| **Melody** | the part you hum | high, clear, the loudest | 1 |
| **Harmony** | fills the middle so it does not sound empty | soft, long, quiet | 3 |

Low, middle and high each have one part in them. When two parts fight for the same height, the tune turns to mud. When each has
its own shelf, even three simple parts sound rich.

### Chords, in one paragraph

A **chord** is three notes played together that sound like one thing: a note, the note two letters up, and the note two letters
above that. The chord of **A minor** is A, C, E. **F** is F, A, C. **C** is C, E, G. **G** is G, B, D. A chord is named after its
bottom note, which is called its **root**.

A channel can only play one note at a time, so on this console a chord is a team effort. The bass plays the root. The harmony
part plays one of the other two notes. The melody lands on a note of the chord at the important moments. Three channels, one
chord.

Our tune uses one chord per bar: **A minor, F, C, G**. It is one of the best-loved orders in all of pop music, and you will know
it when you hear it.

### Tension and release

Some chords feel like home and some feel like being away. In our four bars, A minor is home. F and C wander off. **G leans**: it
sounds unfinished, as if it wants to go somewhere. That lean is **tension**. When the tune loops and lands back on A minor, the
lean is answered. That is **release**.

That is why a four-bar loop can play for ten minutes without wearing out: every time round, it asks a small question and
answers it.

## Part 3: Instruments

Press **Instruments** at the top left of the tab (or **Edit sounds…** under the instrument list). The 32 slots are on the left.
On the right is everything about the chosen instrument, and at the bottom a piano under **Try it**.

### Step 2: Look at what you have

Click each of the eight in turn and play a few keys. Notice the row of four buttons near the top. Every instrument is one of
four kinds:

| Kind | What it is | What changes it |
|---|---|---|
| **Pulse** | A square wave, flicking between high and low. The classic console sound | **Width**: how much of each cycle is spent "high" |
| **Drawn wave** | One cycle of a wave that you draw, 32 steps wide, repeated very fast | the shape you draw |
| **Noise** | Random hiss. It has no note, only a colour: low keys rumble, high keys hiss | which key you play |
| **Recording** | A real sound from a file, played back faster or slower | the file |

Click **square lead** and try the four **Width** buttons while playing a key. **50%** is round and hollow, like a clarinet.
**25%** is brighter and reedier. **12.5%** is thin and nasal, good for a tune that must cut through. Put it back to **50%**.

Click **soft bass**. It is a **Drawn wave**. Press **Sine**, then **Triangle**, then **Saw**, then **Square**, playing a key
after each. The rule is printed right there: smooth shapes sound soft, jagged ones sound bright. A sine is the purest sound
there is, like a flute. A saw is buzzy, like a violin. Now drag across the picture to draw a shape of your own, and listen.
Press **Triangle** to put the bass back as it was.

### The shape of each note

Below that is **Shape of each note**: four sliders and a little picture. This is the **envelope**, and it matters as much as
the wave. It says how the loudness of one note changes from the moment it starts to the moment it is gone.

- **Attack** is how slowly the note fades in. At 0 it starts instantly, like a piano key or a drum. High values swell in, like a
  bowed string.
- **Decay** is how quickly it then falls to its resting level.
- **Sustain** is that resting level: how loud the note stays while it is held. At 0% the note dies away by itself however long
  you hold it, like a plucked string or a drum.
- **Release** is how long it rings on after the note ends.

Compare **pluck** (Sustain 0%: every note is a short "ping") with **saw strings** (a slow Attack: every note swells). They could
use the very same wave and still sound like different instruments.

Under those, **Volume** is how loud the instrument is overall, and **Vibrato** adds a gentle wobble in pitch.

### Step 3: Build a kick drum

A new project has a hi-hat and a snare but no kick, the deep thump at the bottom of a drum beat. Let us make one, because making
a drum from nothing is the best way to understand all of the above.

What is a kick? A low tone that **starts instantly**, **drops in pitch** very fast, and **is gone** in a tenth of a second.

1. Press **+ New** under the slot list. A new instrument appears in slot 08.
2. Click its name at the top, clear it, and type `kick`.
3. Press the **Drawn wave** button, then **Sine**. A pure, round tone: no buzz.
4. Under **Shape of each note** set **Attack** to the far left (it reads "2 ms"), **Decay** to 4 ("101 ms"), **Sustain** to the
   far left ("0%") and **Release** to 1 ("16 ms"). The picture becomes a sharp spike.
5. Press **− octave** once so the piano starts at C3, and tap the lowest key.

A short, low "bip". It is not a kick yet, because the pitch does not fall. The fall is added note by note in the pattern, with an
effect called **Slide down**. You will do that in step 6.

Every sharp drum sound is this recipe: Attack at zero, Sustain at zero, and Decay deciding how long it lasts.

### The drums you were given

Click **hi-hat** and **snare** and look at their sliders. Both are **Noise**. The hi-hat has a very short Decay, so it is a
"tick". The snare has a longer one, so it is a "tssh". That is the whole difference between them.

With noise, the key you play changes the colour of the hiss, not a note. High keys are thin and bright, right for a hi-hat. Keys
in the middle are fuller, right for a snare. Low keys rumble, for thunder and explosions. We will play the hat at C6 and the
snare at C5. Try others later and trust your ears.

### Recordings

The fourth kind, **Recording**, plays a sound file: a real drum, a voice, a door. Press **+ New**, press **Recording**, then
**Import a sound file…** (WAV, MP3 and OGG all work), or drop a file onto the box. Each recording can be up to 4 seconds, and all
the recordings in a project share 1 MB. The console turns it into its own crunchy format. **Recorded at** says which key plays it
unchanged; other keys play it higher or lower. We will not need one for this tune.

Press **Song** at the top left to go back.

## Part 4: First steps, part by part

Here is the tune we are writing. Four bars, so two patterns. One chord per bar: A minor, F, then C, G.

### Step 4: Name it and set the speed

1. In the song bar, click the box that says "name it…" and type `first steps`. The code on the right becomes
   `music("first steps")`.
2. Leave **Tempo** at `120` and **Repeat** ticked.

### Step 5: The bass

The bass comes first because everything else stands on it. Ours plays on every beat: the root of the chord, the root again, then
a different note of the chord for a little bounce, then the root.

1. Click the **2** beside the lanes to work on channel 2.
2. Click **soft bass** in the instrument list.
3. In the bar under the roll, set **New notes: length** to `2`.
4. Scroll the roll down until you can see **C3** and **C2** on the piano.
5. Click these eight notes into the grid. The step is how far along; the beat numbers above the grid mark steps 1, 5, 9 and 13,
   then 17, 21, 25 and 29.

| Bar | Step | Note | Length |
|---|---|---|---|
| 1 (A minor) | 1 | A2 | 2 |
| | 5 | A2 | 2 |
| | 9 | E3 | 2 |
| | 13 | A2 | 2 |
| 2 (F) | 17 | F2 | 2 |
| | 21 | F2 | 2 |
| | 25 | C3 | 2 |
| | 29 | F2 | 2 |

Each click plays the note, so you hear it go in. Clicked the wrong square? Drag the note to the right one, or right-click it to
remove it. A chosen note can also be nudged with the arrow keys.

Press **▶ Play pattern** (or hover over the editor and press **Space**). The two bars go round and round. Leave it playing while
you work if you like: you can add and move notes as it loops. Press it again to stop.

The notes are 2 steps long with 2 steps of silence after each. Those gaps matter. A bass that never breathes sounds like a drone.

### Step 6: The drums

A drum beat is three sounds with three jobs.

- The **kick** goes on the heavy beats, 1 and 3. It is the foot tapping.
- The **snare** goes on the light beats, 2 and 4. It is the hand clapping.
- The **hi-hat** ticks in between and makes it feel like it is moving.

The kick and the snare never sound at the same moment, so they can share one channel.

1. Click the **4** beside the lanes.
2. Click **kick** in the instrument list. Set **New notes: length** to `1`.
3. Click a note at step 1 on **C3**. It stays chosen, with a dark outline, and the bar under the roll now describes it.
4. In that bar, open the **effect** menu and choose **Slide down**. The note gains a small arrow. Slide down drops the pitch by
   an octave over two steps, and *that* is what turns your "bip" into a thump.
5. Do the same at steps 9, 17 and 25: click on C3, then choose **Slide down**.
6. Click **snare** in the instrument list. Scroll up and click notes on **C5** at steps 5, 13, 21 and 29.

| Step | Instrument | Note | Length | Effect |
|---|---|---|---|---|
| 1, 9, 17, 25 | kick | C3 | 1 | Slide down |
| 5, 13, 21, 29 | snare | C5 | 1 | none |

Play the pattern. Boom, tssh, boom, tssh, under the bass. It already sounds like something.

Now the hi-hat, on a channel of its own:

1. Click the **5** beside the lanes. Click **hi-hat**.
2. In the bar under the roll, drag the **loudness** slider down to about half. A hat should be felt more than heard.
3. Click notes on **C6** at steps 3, 7, 11, 15, 19, 23, 27 and 31: exactly halfway between each pair of beats.
4. Put **loudness** back up afterwards.

| Step | Instrument | Note | Length |
|---|---|---|---|
| 3, 7, 11, 15, 19, 23, 27, 31 | hi-hat | C6 | 1 |

The hat falls *between* the beats, on what musicians call the "and": one **and** two **and** three **and** four **and**. A beat
with something on the "and" bounces.

### Step 7: The melody

Now the part people will remember. Three rules make a melody out of the five safe notes:

- **Mostly small steps.** Move to a neighbouring note more often than you leap. Leaps are spice.
- **Leave gaps.** A singer has to breathe. So does a tune. End a phrase on a long note.
- **Repeat yourself, nearly.** Play a short idea, then play it again with a different ending. The ear loves to recognise things.

1. Click the **1** beside the lanes. Click **square lead**.
2. Scroll the roll so **C5** and **C4** are in view.
3. Click in these notes. Set **New notes: length** before each group, or place a note and drag its right-hand end to stretch it.
   The length is remembered for the next note.

| Bar | Step | Note | Length |
|---|---|---|---|
| 1 (A minor) | 1 | A4 | 2 |
| | 3 | C5 | 2 |
| | 5 | E5 | 4 |
| | 9 | D5 | 2 |
| | 11 | C5 | 2 |
| | 13 | A4 | 4 |
| 2 (F) | 17 | C5 | 2 |
| | 19 | D5 | 2 |
| | 21 | C5 | 4 |
| | 25 | A4 | 6 |

Play it. Look at what it does. It climbs A, C, E: those are the three notes of the A minor chord, so the tune and the bass agree
at once. It steps back down to A. In the second bar it starts a little higher and settles on a long A, which also belongs to the
F chord underneath. Then two steps of silence: the breath.

While it plays, look at the roll. The notes of the other channels show faintly behind, so you can see the bass under the tune.

### Step 8: The second pattern

Bars 3 and 4 need a pattern of their own.

1. Press **+ New pattern** under the blocks. A second block appears, showing pattern 1, and the grid is empty.

Start with the drums, which are the same. Copying beats clicking:

2. Click the first block. Click the **4** beside the lanes. Make sure **Channel** (not **All 8**) is chosen in the pattern bar,
   and press **Copy**.
3. Click the second block and press **Paste**.
4. Do the same for channel **5**: first block, **5**, **Copy**, second block, **Paste**.

Now the bass on channel **2**, with **soft bass** and length `2`:

| Bar | Step | Note | Length |
|---|---|---|---|
| 3 (C) | 1 | C3 | 2 |
| | 5 | C3 | 2 |
| | 9 | G2 | 2 |
| | 13 | C3 | 2 |
| 4 (G) | 17 | G2 | 2 |
| | 21 | G2 | 2 |
| | 25 | D3 | 2 |
| | 29 | G2 | 2 |

And the melody on channel **1**, with **square lead**:

| Bar | Step | Note | Length |
|---|---|---|---|
| 3 (C) | 1 | G4 | 2 |
| | 3 | A4 | 2 |
| | 5 | C5 | 4 |
| | 9 | E5 | 2 |
| | 11 | D5 | 2 |
| | 13 | C5 | 4 |
| 4 (G) | 17 | E5 | 2 |
| | 19 | D5 | 2 |
| | 21 | G4 | 4 |
| | 25 | D5 | 6 |

Bar 3 has the same rhythm as bar 1, moved to fit the new chord: "repeat yourself, nearly". Bar 4 ends on a long **D**, over the G
chord. D is not home. The tune is left hanging in the air, and that is the tension. Press **▶ Play song** to hear all four bars
run into each other and loop. Feel the hanging D fall back onto the A at the top. That is the release.

### Step 9: Harmony

The tune is complete but a little bare in the middle. One long, quiet note per bar fixes that. The bass already plays each
chord's root, so the harmony plays the chord's *middle* note.

1. Click the first block. Click the **3** beside the lanes. Click **saw strings**.
2. Set **New notes: length** to `16` and drag **loudness** down to about half.
3. Add two notes to each pattern:

| Pattern | Bar | Step | Note | Length |
|---|---|---|---|---|
| 0 | 1 (A minor) | 1 | C4 | 16 |
| 0 | 2 (F) | 17 | A3 | 16 |
| 1 | 3 (C) | 1 | E4 | 16 |
| 1 | 4 (G) | 17 | B3 | 16 |

4. Put **loudness** back up.

That B in bar 4 is the only note in the whole tune that is not one of the five safe ones. It is there because it belongs to the
G chord, and it is what gives bar 4 its lean. Rules are for starting with.

Notice the three little stripes on the end of the last note in each pattern. They mean nothing stops this note, so it rings on
into the next pattern until a new note on that channel replaces it. For a pad that is exactly right.

### Step 10: Balance

Play the song and listen to each part in turn. Every lane has two small buttons: **M** mutes that channel, and **S** plays it
alone ("solo"). They only affect what you hear in the editor. Use **S** on the bass and drums together to check the groove, then
switch them off.

Loudness is what makes a mix. The melody should be the loudest thing. The harmony should be something you would only notice if
it stopped. There are two places to set it:

- **Per note:** drag up and down in the **loudness** strip under the roll, below the note.
- **Per instrument:** the **Volume** slider on the **Instruments** page changes every note that instrument plays.

If the bass drowns the tune, pull *soft bass* down a little on the Instruments page. If the hi-hat is tiring, pull it down
further. When in doubt, turn things down, not up.

## Part 5: From four bars to a song

### Step 11: Arrange the blocks

Four bars that loop for ever are a fine start, and many classic games shipped with little more. But a small change every so often
keeps the ear awake. The simplest change is to take something away.

The row of blocks is the song's running order. Each block shows the pattern it plays. Right now it reads **0 1**. We will make
it **0 1 0 1 2 3**, where 2 and 3 are copies of 0 and 1 without the melody.

1. Click the first block (pattern 0). Press **+ Repeat**. The row reads 0 0 1: the same pattern, played twice.
2. Press **▶** (the small arrow beside **Remove**, not the Play button) to move the chosen block one place later: 0 1 0.
3. Click the second block (pattern 1). Press **+ Repeat**, then **▶**: 0 1 0 1.
4. Click the third block (pattern 0). Press **+ Variation**, then **▶**: 0 1 0 1 2. A variation is a *copy* you can change
   without touching the original.
5. With that new block still chosen, click the **1** beside the lanes and press **Clear** in the pattern bar. The melody is gone
   from pattern 2 only.
6. Click the fourth block (pattern 1). Press **+ Variation**, then **▶**: 0 1 0 1 2 3. Click **1** and press **Clear** again.

Press **▶ Play song**. The tune plays twice, then drops to bass, drums and strings for four bars, and then the melody comes back
in at the top. The return feels like an arrival, because you made the listener wait for it. That is tension and release again,
on a bigger scale.

The difference between the two buttons matters:

- **+ Repeat** makes a second block that is *the same pattern*. Change one and both change.
- **+ Variation** makes a *new pattern* that starts as a copy.

You can also drag blocks into a new order. **Remove** takes a block out of the song but keeps its pattern.

### Step 12: Where it loops

With **Repeat** ticked, a song that reaches its last block starts again from its **first** block. There is no separate "loop
from here" marker. So write the song so that its beginning is something you are happy to hear every time round. Ours is: it
loops straight back into the full tune.

Untick **Repeat** for music that should play once and stop: a jingle, a game-over tune.

### Step 13: Leave room for sound effects

Sound effects need channels too, and they borrow them from the music. Each effect takes over one of channels **8, 7, 6 and 5**
in turn, and whatever the music was playing on that channel goes quiet until the effect is over.

So the rule is:

- Put the parts you never want interrupted on channels **1 to 4**. Ours are there: melody, bass, harmony, kick and snare.
- Put the parts nobody will miss for half a second on channels **5 to 8**. Our hi-hat is on 5.
- Better still, leave some of 5 to 8 empty. We have left three.

This is why the tune was laid out the way it was from the start.

### Step 14: Play it in your game

Open the **Code** tab. In `main.js`, find the `init()` function and add one line:

```js
function init() {
  music("first steps");     // the song's name in the Music tab
}
```

Press **Run**. That is all there is to it. A few more things you can do:

```js
music("win");              // change to another song
music();                   // stop the music
musicvol(0.4);             // quieter, from 0 to 1: good behind talking
```

- `music("first steps")` finds the song by the name in the song bar. Rename it there and you must rename it here.
- Asking for the song that is already playing does nothing, so it is safe to call `music(...)` every frame.
- Code counts channels from 0, so the editor's channel 1 is channel 0 in code.

*Hello, Advance* starts its tune the same way: [see its `init()`](open:hello/main.js?find=music).

## Part 6: Two more tunes to copy

Each needs a fresh song. Open the **Song** menu in the song bar and pick a slot under **Empty slots**. The editor gives it an
empty pattern of its own.

### A victory jingle

A jingle is a tune that plays once. This one runs straight up the C major chord (C, E, G, C), which is about the happiest thing
a square wave can do, and finishes with the three chords that end half the songs ever written.

Name it `win`. Set **Tempo** to `150` and **untick Repeat**.

| Channel | Instrument | Step | Note | Length |
|---|---|---|---|---|
| 1 | square lead | 1 | C5 | 2 |
| | | 3 | E5 | 2 |
| | | 5 | G5 | 2 |
| | | 7 | C6 | 4 |
| | | 13 | G5 | 2 |
| | | 15 | C6 | 8 |
| 2 | soft bass | 1 | C3 | 6 |
| | | 7 | F3 | 6 |
| | | 13 | G3 | 2 |
| | | 15 | C3 | 8 |

The bass goes C, F, G, C: home, away, lean, home. The G at step 13 is the shortest note in the tune, a quick intake of breath
before the last note lands.

In code: `music("win")` when the level is finished.

### A slow night theme

One pattern that loops, for a cave or a village after dark. The bass walks slowly downhill, A, G, F, E, which always sounds
like something old and a little sad.

Name it `night walk`. Set **Tempo** to `90` and leave **Repeat** ticked.

| Channel | Instrument | Step | Note | Length | Effect |
|---|---|---|---|---|---|
| 2 | soft bass | 1 | A2 | 8 | |
| | | 9 | G2 | 8 | |
| | | 17 | F2 | 8 | |
| | | 25 | E2 | 8 | |
| 1 | thin lead | 1 | E5 | 4 | |
| | | 5 | C5 | 2 | |
| | | 7 | A4 | 2 | |
| | | 9 | D5 | 4 | |
| | | 13 | G4 | 4 | |
| | | 17 | C5 | 4 | |
| | | 21 | A4 | 2 | |
| | | 23 | C5 | 2 | |
| | | 25 | E5 | 8 | Vibrato |
| 5 | hi-hat, loudness low | 5, 13, 21, 29 | C6 | 1 | |

For the last melody note, click it and choose **Vibrato** in the **effect** menu. A long note that wobbles a little sounds
sung, not switched on. The other effects are worth a try on long notes too: **Fade out** lets a note die away, and
**Short (staccato)** clips it to a dot.

There are no kick and snare here on purpose. Taking the drums away is the quickest way to make music feel calm. One soft hat on
beats 2 and 4 is enough to keep time.

## When it does not sound right

| What you hear | The likely cause | Try |
|---|---|---|
| A note sounds sour | It is outside the scale | Move it to the nearest of A, C, D, E, G |
| It sounds like mud | Two parts are at the same height | Move one up or down an octave: choose the channel and press **⇈** or **⇊** |
| It sounds empty | Nothing in the middle | Add one long, quiet harmony note per bar |
| It will not sit still | No steady pulse | Kick on beats 1 and 3, bass on every beat |
| It is tiring | Everything is loud, all the time | Turn parts down; add a section with something missing |
| The melody rambles | No repetition | Reuse the rhythm of bar 1 in bar 3 |
| A note cuts off another | One channel, one note at a time | Put the second note on another channel |
| The drum does not thump | The kick has no **Slide down** | Choose the note; set **effect** |
| The tune drops out when you jump | A sound effect borrowed its channel | Keep the tune on channels 1 to 4 |
| No sound at all | The volume slider, or a lane's **M** | Check the **♪** slider under the screen |

## Where next

- [Make sound effects that feel right](tutorial-sfx.md): the jump, the coin and the thud, made with the same instruments.
- [Music and sound effects](music-editor.md): every control and key on both tabs.
- [API reference](api-reference.md): `music()`, `musicvol()`, and `play()` and `sound()` for notes made in code.
- [Tutorial: Hello, Advance](tutorial-hello.md): a small game with a two-pattern song you can open and pick apart.
