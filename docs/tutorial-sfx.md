# Editor tutorial: Make sound effects that feel right

A game with no sound effects feels like pressing buttons on a photograph. Add a tiny "boip" to the jump and the same game feels
alive, because now it *answers* you. This lesson builds the six sounds nearly every game needs: a jump, a coin, a hit, an
explosion, a menu blip and a power-up. Each is given as a recipe, with the reason behind every ingredient, so that by the end you
can cook up your own.

It all happens in [the Sound effects tab](open:tab/sfx). You do not need to know anything about sound. If you have done
[Write your first tune](tutorial-music.md) you will recognise the instruments, but you can start here.

The reference page for both sound tabs is [Music and sound effects](music-editor.md).

## What a sound effect is

On this console a sound effect is very small and very simple:

- one **instrument**,
- played through up to **32 steps**,
- where each step has a **pitch** (how high) and a **loudness**,
- and one number, **Speed**, for how long each step lasts.

That is everything. A project holds 64 of them. There is no reverb, no echo, no layers inside an effect. All the character
comes from four choices, and they are the four ingredients of every recipe below:

| Ingredient | The question | Where you set it |
|---|---|---|
| **Wave** | Is it a clean tone, or a hiss? | **Instrument** |
| **Pitch movement** | Does it rise, fall, jump or wobble? | the **Pitch** graph |
| **Length** | A click, a blip, or a long rumble? | **Speed** and **Length** |
| **Volume shape** | Does it snap, fade or swell? | the **Loudness** graph |

## What the ear expects

Before the recipes, four rules of thumb. They are the "why" behind all of them.

**Up is good, down is bad.** A rising pitch sounds like gaining, lifting, yes. A falling pitch sounds like losing, dropping, no.
This is so deeply wired that players never have to be taught it. Hear it for yourself. Press **Run**, click the screen, and try
**Z** and **X**:

```demo title="Up means yes, down means no"
// The same note twice. Only the direction of the slide changes.

function update() {
  if (btnp("a")) sound(7, "C5", 0.18, 0.6, { slide: 12 });     // slides up an octave
  if (btnp("b")) sound(7, "C5", 0.25, 0.6, { slide: -12 });    // slides down an octave
}

function draw() {
  cls(1);
  print("Z  RISING", 90, 64, 7);
  print("X  FALLING", 90, 80, 4);
}
```

**Tones are things, noise is stuff.** A clear note sounds like an object with a purpose: a coin, a button, a magic spell. Hiss
and rumble sound like matter being bashed about: a punch, a footstep, an explosion, wind.

**Short is small, long is big.** A sound a twentieth of a second long is a tap. A whole second is an event. Match the length to
how much the moment matters, and to how often it happens. A jump you will hear a thousand times must be short. A boss dying can
take its time.

**Start loud.** Almost everything in the real world makes its loudest sound at the instant it happens and then dies away. A
sound that begins at full loudness on the very first step feels *snappy*: it seems to happen exactly when the button did. A sound
that fades in feels late, however good it is.

## A tour of the tab

Click the **Sound effects** tab.

- **Left:** the 64 slots. Used ones are at the top, with their names.
- **Top row:** **▶ Play**, a box for the name, and the code that plays this effect.
- **Second row:** **Instrument**, **Speed** and **Length**. Beside Length it tells you how long the effect lasts, such as
  "8 steps · 267 ms". A millisecond (ms) is a thousandth of a second.
- **Pitch:** a bar for each step. Taller is higher. The lines across are labelled with notes, from **C2** at the bottom to **C7**
  near the top.
- **Loudness:** a bar for each step. No bar at all is silence.
- **Starting points:** ten ready-made effects, plus **✦ Surprise me** and **Vary it**.
- **Bottom row:** **Copy**, **Paste**, **Clear**, a **Play after each change** tick box, **Undo** and **Redo**.

With **Play after each change** ticked you hear the effect every time you touch it. That is what you want while designing.
Press **Space** (with the mouse over the editor) to hear it again at any time.

As you move the mouse over a graph, a note at the top right reads out the step you are on, like "step 3: E5, loudness 9".
Use it to hit an exact value.

## Recipe 1: The jump

**The feeling:** springy, light, a little cheeky. It is the sound you will hear most, so it must never get tiring.

| Ingredient | Choice | Why |
|---|---|---|
| Wave | a pulse (*square lead*) | a clean tone: this is the hero doing something on purpose |
| Pitch | rising smoothly, about two octaves | up is "lifting off" |
| Length | about a third of a second | long enough to notice, short enough to hear a thousand times |
| Volume | loud at once, fading through the second half | the push is at the start; the rest is air |

### Make it from a starting point

1. Click the first slot in the list, **00**.
2. Under **Starting points**, press **Jump**. It plays, and the slot names itself `jump`.

Look at what you were given. **Instrument** is *square lead*. **Speed** is 2 and **Length** is "10 steps · 333 ms". The pitch bars
climb like a staircase from just under C4 to C6. The loudness bars are level and then slope away.

### Now make one by hand

Starting points are fine, but drawing one yourself is how the four ingredients become real.

1. Click the slot **06**, further down the list. It is empty.
2. Set **Length** to `8`.
3. On the **Pitch** graph, press at the left edge about a third of the way up (the readout says about **C4**) and drag to the
   eighth bar, three quarters of the way up (about **C6**). You have drawn a ramp. Since the slot was silent, the editor also
   gave the eight steps some loudness so you can hear it.
4. On the **Loudness** graph, drag from high on the left to low on the right. Now it fades.
5. Set **Speed** to `2`.
6. Click the name box and type `hop`.

Now play with it, one ingredient at a time, and listen to what each does:

- **Speed** `1`: a tiny flea-hop. **Speed** `4`: a big floaty moon-jump. The same notes; only the time changed.
- **Instrument** *thin lead*: sharper and more nasal. *soft bass*: round and cartoonish. *organ*: a spring.
- Redraw the pitch so it rises and then dips at the end: now it sounds like a jump *and* a landing.

Put it back to something you like. You have just designed a sound.

> A sound effect ignores its instrument's envelope (the Attack, Decay, Sustain and Release sliders on the Music tab). The
> **Loudness** graph does that job here, step by step. The instrument's **Volume** slider still counts.

## Recipe 2: The coin

**The feeling:** bright, tidy, rewarding. A small prize.

| Ingredient | Choice | Why |
|---|---|---|
| Wave | a pulse | a tone: a coin is an object |
| Pitch | two high notes, the second higher, with a **jump** between them, not a slide | two clean notes say "ding-ding", and a step up is a small "yes" |
| Length | under half a second | it must not hold up the game |
| Volume | loud start, long fade on the second note | the fade is the coin ringing |

1. Click slot **01** and press **Coin**.

Look at the pitch graph: two bars at **B5**, then six bars at **E6**. That is all a coin is. The first note is short, the
second is held while the loudness runs down beneath it. **Speed** is 3 and the whole thing lasts 400 ms.

Why those two notes? They are five keys apart on the piano, a gap that sounds open and bright. Try moving the second note:

- Draw the last six bars a little lower, level with the first two. One flat "beep": a machine, not a prize.
- Draw them *below* the first two. The coin now sounds like a mistake. Up is good, down is bad.

Press **Ctrl/⌘ + Z** until it is a coin again.

## Recipe 3: The hit

**The feeling:** a short, dry thump. Something solid met something else.

| Ingredient | Choice | Why |
|---|---|---|
| Wave | **noise** | impacts are stuff, not notes |
| Pitch | falling fast | a blow starts bright (the crack) and ends dull (the thud) |
| Length | very short: a fifth of a second | a hit that lingers feels soft |
| Volume | full on the first step, nearly gone by the last | all the force is at the start |

1. Click slot **02** and press **Hit**.

**Instrument** is now a noise instrument, *hi-hat*, and the bars on both graphs tumble downhill. Six steps at Speed 2: 200 ms.

With noise, the pitch graph does not choose a note. It chooses the *colour* of the hiss. High bars are thin and sharp, like
"tss". Low bars are dark and heavy, like "fff". Sweeping from high to low in a fraction of a second is what makes it a smack.

Two things to try:

- Change **Instrument** to *snare*. It is the same kind of noise, but that instrument's Volume is set higher, so the hit lands
  harder. When a noise effect feels weak, this is the first thing to check.
- Redraw the pitch bars all low. Now it is a body blow. All high: a slap, or a sword on a shield.

In a real game, make two: a light one for the hero's attack landing, a heavy one for the hero being hurt. Players learn to tell
"I hit" from "I got hit" by sound long before they look.

## Recipe 4: The explosion

**The feeling:** big, messy, and it takes a moment to finish.

| Ingredient | Choice | Why |
|---|---|---|
| Wave | **noise** | the most "stuff" there is |
| Pitch | low, falling, and **wobbling** on the way down | the wobble is the rumble: debris, echoes, things still breaking |
| Length | about a second | long means big |
| Volume | full at the start, one long even fade to nothing | a blast, then the dust settling |

1. Click slot **03** and press **Explosion**.

Sixteen steps at Speed 4, a little over a second. The loudness is one long, even slope from the top to the bottom. The
pitch is the interesting part: it does not slide down smoothly, it goes *down, up a bit, down, up a bit*, each time lower. A
smooth fall would sound like a "pew". The zigzag is what makes it crumble.

Try **Speed** `8`: a distant, heavy boom. **Speed** `2`: a firecracker. Length is size.

## Recipe 5: The menu blip

**The feeling:** almost nothing. A polite tick that says "I heard you".

| Ingredient | Choice | Why |
|---|---|---|
| Wave | a pulse | clean and neutral |
| Pitch | one middle-high note, with a tiny step up at the end | a hint of "yes" without being a fanfare |
| Length | a tenth of a second | the player may hear it twenty times in a row |
| Volume | **quiet**, fading | interface sounds should sit under everything else |

1. Click slot **04** and press **Menu blip**.

Three steps: **G5**, **G5**, **C6**. Speed 2. A hundred milliseconds, and never louder than 9 out of 15.

The lesson here is restraint. The sounds a player hears most should be the smallest and the quietest. Save the loud, long ones
for moments that deserve them, or nothing will feel special.

A menu needs a family: one sound for moving, one for choosing, one for backing out. Make them relatives.

- **Move:** the blip.
- **Confirm:** copy the blip into a new slot (**Copy**, click a slot, **Paste**), and draw the last bar higher. More "yes".
- **Cancel:** press the **Cancel** starting point in another slot. It is three notes stepping *down*.

## Recipe 6: The power-up

**The feeling:** a little celebration. Something just got better.

| Ingredient | Choice | Why |
|---|---|---|
| Wave | a pulse | bright and musical |
| Pitch | a run of quick notes that climbs, then climbs again from a higher start | rising, and *keeps* rising: more and more |
| Length | most of a second | it is a reward, so it may take its time |
| Volume | steady, growing a touch, with a short fade at the very end | it should sound confident all the way up |

1. Click slot **05** and press **Power-up**.

Sixteen steps at Speed 3: 800 ms. Look at the pitch graph. It is four little staircases of four notes, and each staircase
starts higher than the one before. The first is **C4, E4, G4, C5**: the notes of a chord, played one at a time. A chord played
as a run like that is called an **arpeggio**, and it is why this sounds like music and not like a siren.

Compare it with the jump. Both rise. The jump is one smooth swoop, so it sounds like *movement*. The power-up is separate notes
from a chord, so it sounds like a *fanfare*. The same direction, a different meaning.

For a "level complete" sound that is longer still, use a short song with **Repeat** unticked. See the victory jingle in
[Write your first tune](tutorial-music.md).

## Finding your own

Three buttons do a lot of the searching for you.

- **Vary it** nudges the pitches and loudness of the current effect by a small random amount. Press it several times. When one
  sounds better, keep it. When one sounds worse, press **Ctrl/⌘ + Z**.
- **✦ Surprise me** fills the slot with something completely random. Most are nonsense. One in ten is a sound you would never
  have thought of. It is a good way to stock a game with odd little noises.
- **Copy** and **Paste** move an effect to another slot, so you can experiment on a copy. The slot keeps its own name.

The other four starting points are worth a listen too: **Laser** (a pulse falling very fast), **Cancel**, **Door** (low noise
with a click at the end) and **Step** (three steps of quiet, low noise).

## Layering: two small sounds make one big one

One effect is one instrument. But two effects can play at the same moment on two channels, and the ear hears them as one
richer sound. The classic pair is a **noise** for the texture and a **tone** for the weight.

Our explosion has plenty of crumble but no punch in the chest. Let us add a low thud.

1. Click the empty slot **08**.
2. Set **Instrument** to *soft bass*, **Length** to `8` and **Speed** to `3`.
3. On the **Pitch** graph, drag from the left at about **G3** (a third of the way up) down to the bottom at the eighth bar.
4. On the **Loudness** graph, drag from the very top on the left down to near the bottom on the right.
5. Name it `boom`.

On its own it is a dull "bwomp". Played with the explosion, it is the thump that makes the explosion feel heavy. In code, start
them together, each on its own channel:

```js
sfx("explosion", 7);
sfx("boom", 6);
shake(3, 10);        // and shake the screen a little: sound and picture together
```

Other pairs that work: a *hit* plus a very short high blip for a critical strike. A *coin* plus a quiet *menu blip* a moment
later for a sparkle.

## Variation: the cure for a sound heard too often

Any sound played exactly the same way fifty times in a minute starts to grate. Footsteps and hits are the worst for it. The fix
is to have a few near-identical versions and choose one at random each time.

1. Make the effect, say a footstep: click an empty slot and press **Step**. Name it `step a`.
2. Press **Copy**. Click the next empty slot, press **Paste**, then press **Vary it** once or twice. Name it `step b`.
3. Do it once more for `step c`.

Then in code:

```js
sfx(pick(["step a", "step b", "step c"]));
```

`pick()` chooses one item from a list at random. Three versions is enough for the ear to stop noticing the repeat.

## Channels: who gets to be heard

The sound chip has 8 channels and each plays one thing at a time. The music lives on them too. So it is worth knowing exactly
what happens when you ask for a sound.

**If you only give a name**, effects take turns on four channels. In code they are numbered 7, 6, 5 and 4. (The Music tab
counts from 1, so there they are channels 8, 7, 6 and 5.) The first effect uses 7, the next 6, then 5, then 4, then round to 7
again.

```js
sfx("coin");         // takes the next channel in turn
```

Two things follow from that:

- **Four effects can overlap.** A fifth one started while four are still sounding cuts off the oldest.
- **Music on a borrowed channel goes quiet** until the effect ends. That is why the music lesson keeps the tune and the bass
  on the Music tab's channels 1 to 4, which effects never borrow.

**If you give a channel as well**, the effect plays there, and replaces whatever effect was on that channel.

```js
sfx("coin", 5);      // always on channel 5
```

That is useful in two ways.

**For sounds that repeat quickly.** Give a footstep or a rapid-fire shot one fixed channel. Each new one cleanly replaces the
last, and the fast sound can never flood all four channels and drown everything else.

```js
if (walking && frame() % 16 === 0) sfx(pick(["step a", "step b", "step c"]), 4);
```

**For deciding what matters.** The console has no built-in idea of an "important" sound: the newest one simply wins. If you
want a rule such as "a coin must never cut off the explosion", write it down in a few lines. Give each kind of sound its own
channel, and remember when the big one will be finished:

```js
let busyUntil = 0;                       // the frame when the big sound is over

function loud(name, frames) {            // a sound that must not be interrupted
  sfx(name, 7);
  busyUntil = frame() + frames;
}

function soft(name) {                    // a sound that waits its turn
  if (frame() >= busyUntil) sfx(name, 7);
}
```

`frame()` counts the frames since the game began, 60 a second. Speed times Length is the effect's length in frames, so the
explosion (Speed 4, Length 16) is `loud("explosion", 64)`.

A plan that works for most games:

| Channel in code | Give it to |
|---|---|
| 7 | the hero: jump, hurt, attack |
| 6 | the world: explosions, doors, enemies |
| 5 | pick-ups and the interface: coins, blips |
| 4 | constant quiet things: footsteps |
| 0 to 3 | music only |

## Playing them from code

Open the **Code** tab. Sounds belong at the moment something *happens*, which nearly always means next to a `btnp()` or inside
an `if` that has just come true. Here is a small game loop with all six:

```js
// main.js: one button, one sound.

function update() {
  if (btnp("a")) sfx("jump");
  if (btnp("b")) sfx("coin");
  if (btnp("l")) sfx("hit");
  if (btnp("r")) { sfx("explosion", 7); sfx("boom", 6); shake(3, 10); }
  if (btnp("up") || btnp("down")) sfx("menu blip");
  if (btnp("start")) sfx("power-up");
}

function draw() {
  cls(1);
  print("Z X A S, ARROWS, ENTER", 8, 8, 2);
}
```

Press **Run**, click the game screen, and play your sound board.

Things worth knowing:

- **The name is the one in the name box.** `sfx("power-up")` needs the hyphen, exactly as the tab shows it. The code beside the
  name box is always right, so copy from there. A number works too: `sfx(0)` is slot 00.
- **Use `btnp`, not `btn`.** `btnp("a")` is true for one frame when the button goes down. `btn("a")` is true for as long as it is
  held, and would start the sound again 60 times a second, which is a buzz.
- **Play it when the thing happens, on that very frame.** A jump sound one moment late feels like a slow game.
- **`quiet()`** stops every channel, music included. `quiet(7)` stops one.
- **`sound()` makes a note without the editor**, for sounds that must change as you play: a pitch that rises with each coin in
  a streak, for instance.

```js
sound(5, 72 + streak, 0.08, 0.6, { inst: "pluck" });   // a little higher every time
```

The first number is the channel. The second is the note: 72 is C5, and each 1 is one key higher. Then the length in seconds,
the loudness from 0 to 1, and which instrument.

*Skyline Courier* is full of small sounds placed like this: [its jump](open:skyline/hero.js?find=sfx).

## A checklist for every sound

- Is it **loud on the first step**?
- Is it **as short as it can be** and still be recognised?
- Does its **direction** match its meaning: up for good, down for bad?
- Is it a **tone** for a thing, or **noise** for stuff?
- If the player hears it constantly, is it **quiet**, and are there **variations**?
- Play it with the **music** running. Can you still hear both?
- Close your eyes. Can you tell what just happened?

## When it does not sound right

| What you hear | The likely cause | Try |
|---|---|---|
| Nothing | No loudness bars, or **Length** stops before them | Draw on the **Loudness** graph; check the **♪** slider under the screen |
| It feels late | It fades in | Make the first loudness bar the tallest |
| It is harsh or tiring | Too loud, too long, or too high | Lower the loudness bars; shorten it; try a rounder instrument |
| A noise effect is feeble | A quiet instrument | Switch **Instrument** from *hi-hat* to *snare* |
| It sounds like a mistake | The pitch falls | Make it rise |
| It sounds like a toy | Every sound is a clean pulse | Use noise for impacts, and layer a low tone under big ones |
| The music drops out | An effect borrowed the tune's channel | Keep the tune on the Music tab's channels 1 to 4 |
| Sounds cut each other off | More than four at once, or a shared channel | Give fast repeating sounds one fixed channel |
| `sfx("name")` is silent | The name does not match | Copy the code shown beside the name box |

## Where next

- [Write your first tune](tutorial-music.md): make new instruments for your effects, and music to go under them.
- [Music and sound effects](music-editor.md): every control on both tabs.
- [API reference](api-reference.md): `sfx()`, `sound()`, `play()` and `quiet()` in full.
- [Tutorial: Skyline Courier](tutorial-skyline.md): a platformer with a sound for everything the courier does.
