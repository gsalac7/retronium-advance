# Editor tutorial: Draw your first character

This lesson takes you from an empty tile sheet to a small hero who stands, breathes, walks and changes outfit, with grass under
their feet. You do not need to have drawn anything before. We go slowly, and for every drawing there is a chart you can copy one
pixel at a time.

It is a lesson in two things at once: where the buttons are in [the Art tab](open:tab/art), and the craft of *pixel art*, which is
drawing with squares so few that every one of them matters. The buttons take ten minutes. The craft takes a lifetime, but a
handful of rules gets you most of the way, and they are all here.

If you want to know what one particular control does, the reference page is [The Art tab](art-editor.md). This page is the
follow-along.

## What you will make

- A slime, 8 × 8 pixels, to learn the tools.
- A palette of your own: ten colours chosen to work together.
- A hero, 16 × 16 pixels, with an outline, shading and a face.
- Two animations: a four-step walk and a gentle idle.
- A second outfit made by changing colours, not pixels.
- Two tiles that repeat without a visible join: grass and brick.
- A dozen lines of code that put the hero on screen and walk them about.

Allow an hour or two. Your work is saved as you go, so you can stop anywhere.

## Before you start

1. Choose **Project → New project…**, give it a name and press **Create**.
2. Click the **Art** tab.

Have a look around before touching anything. There are three columns.

- **Left:** the eight **Tools**, the **Change** buttons, the sixteen **Colours** you are drawing with, and the sixteen **Palettes**.
- **Middle:** the drawing, shown large. The title above it says which tile you are on. It starts on **Tile 1**.
- **Right:** the **Tile sheet**, which is every drawing in the project on one big picture, and three small pages under it:
  **Tiles**, **Animations** and **Pictures**.

A few words we will use all the way through:

- A **pixel** is one square of the picture.
- A **tile** is a block of 8 × 8 pixels. The sheet holds 1,024 of them, 32 across, numbered from 0. The tile under tile 1 is tile 33.
- A **sprite** is one or more tiles drawn together as one thing. Our hero will be a 2 × 2 block of tiles: 16 × 16 pixels.
- A **palette** is a set of 16 colours. The project has 16 palettes, numbered 0 to 15.
- A **slot** is a place in a palette, numbered 0 to 15. A pixel does not remember a colour. It remembers a slot number, and the
  palette decides what colour that slot shows. This sounds like a detail. It turns out to be the best trick the console has.
- **Slot 0 is see-through.** It is the first square under **Colours**, the one with the checker pattern.

> Leave tile 0 blank. On maps, tile 0 means "nothing here". That is why the editor starts you on tile 1.

## Part 1: A slime in 8 × 8

A slime is the traditional first sprite because it is a blob, and nobody can say your blob is wrong.

### Step 1: The silhouette comes first

A *silhouette* is the shape of a thing filled in with one flat colour, like a shadow on a wall. It is the most important part of
any sprite. On a busy screen the player sees shapes long before they see details. If the shape reads, the sprite reads. If it
does not, no amount of shading will save it.

So we start with the shape and nothing else.

1. Under **Colours**, click the green square. It is slot 7. The note under the squares says "Palette 0, slot 7. In code this is
   colour 7."
2. The **Pencil** is already chosen (it is the first tool; its key is **B**). Draw this shape. Each `7` is a green pixel and each
   `.` is left empty. The line under the drawing shows where the pointer is, counting from `x 0, y 0` in the top-left corner.

```
........
..7777..
.777777.
77777777
77777777
77777777
77777777
.777777.
```

Made a slip? Press **Ctrl/⌘ + Z** to undo, or press **E** for the **Eraser**, rub the pixel out, and press **B** to go back to
the Pencil.

Now look at the tile sheet on the right. Your slime is there at its real size, tiny, in the second square. That is how big it
will be in the game. Get into the habit of glancing at it. A drawing can look fine at 26 times its size and turn to mush at
1 times, and the small one is the truth. If the sheet is too small to judge, the **2×** and **3×** buttons above it enlarge it.

### Step 2: An outline

An *outline* is a dark line around the edge. It does one job: it cuts the sprite out from whatever is behind it, so a green slime
still shows on green grass.

1. Click slot 1, the near-black square. Or press **[** and **]** to step through the slots.
2. Draw over the outer ring of green pixels so the picture looks like this:

```
........
..1111..
.177771.
17777771
17777771
17777771
17777771
.111111.
```

Notice the outline went *on top of* the edge of the shape, not outside it. In 8 × 8 there is no room outside. That cost us a ring
of green, which is why step 1 drew the blob as fat as it would go.

Two things to know about outlines:

- **Not pure black.** Slot 1 is a very dark blue-grey. A coloured dark sits more gently in the picture than black does.
- **Not always.** Big background things such as hills often look better with no outline at all. Outlines are for things the
  player must pick out quickly: heroes, enemies, coins.

### Step 3: Where is the light?

Before you shade anything, decide where the light comes from, and then never change your mind. The usual choice in games is
**above and to the left**. Everything facing up or left gets lighter. Everything facing down or right gets darker. If every sprite
in your game agrees on this, they look like they live in the same world.

1. Click slot 8, the darker green. Draw over row 6, the bottom row of green: this is the *shade*, the part turned away from the light.
2. Click slot 2, the cream. Put two pixels near the top-left, one under the other: this is the *highlight*, where the light
   bounces straight at you.
3. Click slot 1 again and give it two eyes, each two pixels tall.

```
........
..1111..
.172771.
17277771
17717171
17717171
18888881
.111111.
```

That is a finished slime: four colours, sixty-four pixels.

### Step 4: Two mistakes to dodge

**Pillow shading.** Try this, then undo it: put the dark green all the way round the inside of the outline, and the cream in the
exact middle. The slime now looks like a cushion with a button on it. That is called *pillow shading*. It happens when you shade
by following the outline inwards instead of asking where the light is. The cure is always the same: light on one side, dark on the
other.

**Banding.** When you put a line of shade right beside a line of the same shape, the two lock together into a fat stripe, and the
eye sees stripes instead of a round thing. That is *banding*. On our slime the dark green row sits directly on the outline row
below it, the same width, and at this size we get away with it. On bigger sprites, make the shade a different length from the
line it sits next to, or break it with a step.

### Step 5: The other tools, quickly

You will not need them all for the hero, but try each once on a spare tile. Click an empty square on the tile sheet first.

| Tool | Key | Try this |
|---|---|---|
| Line | L | Drag from corner to corner. |
| Rectangle | R | Drag a box. Hold **Shift** for a square. Press **R** again and it draws filled boxes (the **Filled shapes** tick box). |
| Ellipse | O | The same, for ovals. **Shift** gives a circle. |
| Fill | F | Click inside a closed shape to flood it with the chosen colour. |
| Colour picker | I | Click a pixel to draw with its colour. **Right-click does the same with any tool**, which is quicker. |
| Select | M | Drag a box round some pixels. We use this properly in Part 4. |

When you are done, press **Ctrl/⌘ + A** to select the whole tile and **Delete** to clear it, then **Esc** to let go.

## Part 2: A palette of your own

The slime used palette 0, which a new project fills with sixteen friendly, general colours. They are fine for grass and bricks.
For a character you want colours picked on purpose, so now we build a palette.

### How many colours?

Fewer than you think. A classic 16 × 16 hero uses eight to twelve. Each *material* (skin, hair, cloth) gets two or three shades,
and that is plenty. A set of shades of one material, in order from dark to light, is called a **ramp**.

Ours will be ten colours:

| Slot | What it is for | R | G | B | Type this |
|---|---|---|---|---|---|
| 1 | outline, eye | 5 | 3 | 8 | `#291841` |
| 2 | skin | 31 | 25 | 19 | `#ffcd9c` |
| 3 | skin in shade | 25 | 16 | 13 | `#cd836a` |
| 4 | hair in shade, boots | 11 | 6 | 7 | `#5a3139` |
| 5 | hair | 19 | 11 | 7 | `#9c5a39` |
| 6 | shirt in the light | 30 | 12 | 9 | `#f6624a` |
| 7 | shirt | 23 | 7 | 9 | `#bd394a` |
| 8 | shirt in shade | 15 | 4 | 10 | `#7b2052` |
| 9 | trousers | 9 | 15 | 25 | `#4a7bcd` |
| 10 | trousers in shade | 6 | 9 | 18 | `#314a94` |

The R, G and B columns are the amounts of red, green and blue, each from 0 to 31. The console has 32 levels of each, which makes
32,768 colours to choose from.

### Hue shifting: why the shade is not just "darker"

Look at the shirt: slots 6, 7 and 8. Going from light to dark, red falls a long way (30, 23, 15) but blue *rises* a little
(9, 9, 10). The light red leans toward orange and the dark red leans toward purple.

That is **hue shifting**: as a colour gets darker, slide it toward a cooler colour (blue, purple), and as it gets lighter, slide
it toward a warmer one (yellow, orange). It copies the real world, where sunlight is warm and shadows are lit by the blue sky.
A ramp made only by adding black looks muddy and dead. A hue-shifted ramp looks lit.

You can see the difference without drawing anything. Press **Run** on this:

```demo title="Two ramps: straight and hue-shifted"
// The top row only gets darker. The bottom row also slides toward purple
// as it darkens and toward orange as it lightens. Which looks alive?

function init() {
  // setpal(palette, slot, red, green, blue): each amount is 0 to 31
  setpal(2, 1, 10, 3, 3);    // straight ramp: the same red with less light
  setpal(2, 2, 17, 5, 5);
  setpal(2, 3, 24, 8, 8);
  setpal(2, 4, 31, 12, 12);
  setpal(2, 5, 9, 2, 9);     // hue-shifted ramp
  setpal(2, 6, 16, 4, 9);
  setpal(2, 7, 24, 8, 8);
  setpal(2, 8, 31, 17, 9);
}

function draw() {
  cls(1);
  print("STRAIGHT", 24, 22, 2);
  print("HUE-SHIFTED", 24, 86, 2);
  for (let i = 0; i < 4; i++) {
    rectfill(24 + i * 48, 32, 48, 40, 33 + i);   // colour number = palette * 16 + slot
    rectfill(24 + i * 48, 96, 48, 40, 37 + i);
  }
}
```

The other habits that table shows:

- **The outline is dark purple**, not black. It is the "shade of everything".
- **One colour, two jobs.** Slot 4 is both the dark part of the hair and the boots. Nobody will notice, and you have saved a slot.
- **Slots 11 to 15 are left alone.** You do not have to fill a palette. Spare slots are room for a sword or a scarf later.

### Step 6: Give the hero's tiles a palette

Every tile remembers one palette as its usual one. New tiles all use palette 0, so first we tell a patch of the sheet to use
palette 1. We will take enough room for every drawing in this lesson in one go.

1. On the tile sheet, press on the first square of the *second* row and drag right and down until the title above the drawing
   says **Tile 32 · 8×4 tiles**. (Eight wide is as far as the box will stretch.)
2. Under **Palettes** on the left, click the strip numbered **1**. A new project fills it with greys.
3. Open the **Tiles** page under the sheet and press **Use palette 1 for these tiles**.

### Step 7: Mix the ten colours

1. Under **Colours**, click the second square (slot 1).
2. Click in the text box under the three sliders, select what is there, type `#291841` and press **Enter**. The square changes,
   and the **R**, **G** and **B** sliders jump to 5, 3 and 8.
3. Click the next square and type the next code from the table. Carry on to slot 10.

You can use the sliders instead of typing, or the small colour square beside the box, which opens your browser's colour chooser.
Whatever you pick snaps to the nearest colour the console can show.

When you are finished, the **Colours** row reads: checker, dark purple, two skins, two browns, three reds, two blues, and then
the leftover greys.

## Part 3: The hero

### Step 8: Pick a 16 × 16 block

On the tile sheet, press on the first square of the second row again and drag one square right and one down. The title says
**Tile 32 · 2×2 tiles**. Faint lines on the drawing show where the four tiles meet. You can ignore them and draw across.

The line under the drawing, **In code:**, now reads `spr(32, x, y, { w: 2, h: 2 })`. That is the line of code that will draw
this block. Remember where it is.

### Step 9: Plan the body

At 16 × 16 you cannot draw a person with real proportions and still fit a face. So games cheat: the head is huge. Ours is nine
rows tall out of fifteen. The body gets three rows and the legs three. This big-headed style is sometimes called *chibi*, and it
exists because a face is what makes a character feel alive, and a face needs pixels.

Our hero faces right. One drawing facing right is enough, because the console can mirror it for free when they walk left.

### Step 10: Draw them

Here is the whole hero. Read it like a map: each character is one pixel, `.` is empty, a digit is that slot, and `a` is slot 10.
The top row is left empty on purpose. You will see why in Part 4.

```
................
.....111111.....
....15555441....
...1555544441...
...1554422221...
...1544222121...
...1443222121...
...1443322221...
....14333221....
....11111111....
...1667877781...
...1667877781...
...1667277781...
....19999aa1....
....199119a1....
....14411441....
```

Do not copy it top to bottom like a printer. Build it in the order an artist would, so you see it come alive:

1. **Silhouette.** Pick slot 7 and block in the whole shape: every pixel that is not a `.`. Check the tiny version on the sheet.
   It should look like a keyhole with feet. That is a person.
2. **Outline.** Pick slot 1 and draw every `1` around the edge.
3. **Flat colours.** One material at a time, in its middle shade: skin with slot 2, hair with 5, shirt with 7, trousers with 9,
   boots with 4. The **Fill** tool (**F**) is quick for the larger patches, but watch that the patch is closed or the colour leaks.
4. **Shade.** Light comes from the upper left, so the dark shades go on the right and underneath: slot 4 down the right of the
   hair, slot 3 at the back of the face, slot 8 on the right edge of the shirt, slot 10 on the right of the trousers.
5. **Light.** Slot 6 on the two left columns of the shirt.
6. **Details.** The eye, the arm and the hand, described next.

Remember that right-click picks up the colour under the pointer. Once a few colours are on the drawing you will hardly visit the
**Colours** row at all.

### Step 11: A face in six pixels

Find the two `1`s inside the face, in rows 5 and 6. That is the eye: two dark pixels, one above the other. That is the whole
face. There is no mouth and no nose.

- **Eyes carry everything.** At this size a mouth is one pixel, and one pixel of mouth reads as a scar or a moustache. Leave it out.
- **Tall eyes look friendly** and wide eyes look sleepy or cross. Two pixels tall is the classic choice.
- **Put the eye where they are looking.** It is one pixel in from the right edge of the face, because the hero faces right. Move
  it one to the left and they stare at you instead. Try it, then undo.
- **Skin needs room.** There are skin pixels on both sides of the eye and a clear row above and below. An eye touching the hair
  or the outline disappears into it.

The `3`s to the left of the face are skin in shade, where the hair overhangs. They also separate the face from the hair, so the
head does not look like a helmet.

### Step 12: The arm, and checking for bands

Down the middle of the shirt there is a column of `8` with a `2` under it. That is the near arm hanging at the hero's side, drawn
in the dark shirt colour so it stands out from the chest, with a hand at the end. Three pixels, and they have an arm.

Now look for banding. The light part of the shirt is two columns wide and the shade on the right is one wide. They are different
widths, so they do not lock into stripes. If you had made the light, the middle and the shade all two columns wide, the shirt
would read as a flag.

Step back, look at the small version on the sheet, and fix anything that bothers you. This is your hero now.

## Part 4: Make them move

An **animation** is a few drawings shown one after another, quickly. Each drawing is called a *frame*; this editor calls them
**pictures**. Ours will be the same hero with different legs, so we copy the first drawing and change the copy.

Where the drawings will live, all in the block you gave palette 1:

| Tile | Drawing |
|---|---|
| 32 | standing (done) |
| 34 | stride, near leg forward |
| 36 | passing, legs together |
| 38 | stride, near leg back |
| 96 | standing, breathing out |

### Step 13: Copy the hero to a new spot

1. With tile 32's block still picked and nothing selected, press **Ctrl/⌘ + C**. A message says "Copied 16×16 pixels."
2. On the tile sheet, drag a 2 × 2 block starting at the *third* square of the second row. The title says **Tile 34 · 2×2 tiles**.
3. Press **Ctrl/⌘ + V**. The copy appears with a dashed box round it. It is *floating*: you could still nudge it with the arrow keys.
4. Press **Enter** to put it down.
5. Press **Esc** to let go of the dashed box.

> Do not skip the **Esc**. While the dashed box is there, dragging inside it moves the pixels in the box instead of starting a
> new selection. It catches everybody once.

### Step 14: The first stride

A walk has two kinds of moment. In a **stride** the legs are as far apart as they go. In a **passing** pose one leg swings past
the other and the body rises a little, because it is standing on one straight leg.

1. Press **M** for the **Select** tool. Drag a box over the bottom three rows, from the left edge to the right edge. The line under
   the drawing says "Selected 16×3."
2. Press **Delete**. The legs are gone. Press **Esc**.
3. Press **B** and draw the new legs in rows 13, 14 and 15:

```
....1aa99991....
...1aa1..1991...
..1441....1441..
```

The leg at the back is drawn in the dark blue (`a`) and the leg in front in the light blue (`9`). The dark one is the *far* leg,
the one on the other side of the body. That small difference is what lets the eye tell the legs apart when they swap.

### Step 15: The passing pose

1. Pick tile 32's block on the sheet, press **Ctrl/⌘ + C**, pick a 2 × 2 block at the *fifth* square of the second row
   (**Tile 36 · 2×2 tiles**), press **Ctrl/⌘ + V**, **Enter**, **Esc**.
2. Press **M**. Drag a box from the top-left corner down to the end of row 12, the last row of shirt. It says "Selected 16×13."
3. Press the **↑** arrow key once. The head and body move up one pixel, into the empty row we left at the top. Press **Enter**,
   then **Esc**.
4. Drag a box over the bottom four rows, press **Delete**, then **Esc**.
5. Press **B** and draw rows 12 to 15:

```
....19999aa1....
.....1999a1.....
.....199aa1.....
.....144441.....
```

That one-pixel rise is the *bob*. Without it a walk looks like sliding. With it, the hero has weight.

### Step 16: The second stride

This is the first stride with the legs swapped, so copy that one.

1. Pick tile 34's block, **Ctrl/⌘ + C**, pick a 2 × 2 block at the *seventh* square of the second row (**Tile 38 · 2×2 tiles**),
   **Ctrl/⌘ + V**, **Enter**, **Esc**.
2. With the Pencil, change the colours in rows 13 and 14 so the light leg is now at the back:

```
....1999aaa1....
...1991..1aa1...
```

The boots in row 15 stay as they are.

### Step 17: Set up the walk

1. Pick tile 34's block (the first stride).
2. Open the **Animations** page under the tile sheet.
3. Press **+ New animation (2×2 tiles)**. Type the name `hero walk` and press **Create**. The name is what you will write in code.
4. Pick tile 36's block on the sheet and press **+ Add the picked tiles as a picture**.
5. Pick tile 38's block and press it again.
6. Pick tile 36's block once more and press it again.

Under **Pictures** there are now four thumbnails: stride, passing, stride, passing. Four pictures from three drawings. The same
passing pose is used twice, and at this size nobody can tell.

Scroll down to the **Preview**. Your hero is walking on the spot at the console's real speed. Press **4×** or **8×** to see it
bigger and **Pause** to stop it.

**Speed** is how many game frames each picture stays up. The game runs at 60 frames a second, so the starting value of 8 means
7.5 pictures a second, and the page tells you so. That is a brisk walk. Try 6 for a trot and 12 for a stroll, then put it back
to 8.

If a leg jumps about, click its thumbnail to draw on that picture, and switch on **Onion skin** above the drawing (key **N**).
It shows the picture before this one faintly underneath, so you can see exactly how far each pixel moved.

### Step 18: An idle

A character who stands perfectly still looks like a cardboard cut-out. An *idle* animation is the cure: a tiny movement that
says "I am alive and waiting". The cheapest one is breathing.

1. Pick tile 32's block, **Ctrl/⌘ + C**. On the sheet, pick a 2 × 2 block at the first square of the *fourth* row, straight under
   the hero with one row between. The title says **Tile 96 · 2×2 tiles**. Then **Ctrl/⌘ + V**, **Enter**, **Esc**.
2. Press **M** and drag a box over rows 1 to 9: the whole head. Press the **↓** arrow key once, then **Enter**, then **Esc**. The
   head has sunk one pixel into the shoulders.
3. Pick tile 32's block. On the **Animations** page press **+ New animation (2×2 tiles)** and call it `hero idle`.
4. Pick tile 96's block and press **+ Add the picked tiles as a picture**.
5. Set **Speed** to `30`. The page says "= 2 pictures a second".

Watch the preview. One pixel, twice a second, and the hero breathes. Idles should be slow and small. If you notice it, it is
too much.

Both animations are now in the project list on the left of the workshop, under **Art**. Click one to come straight back to it.

## Part 5: A second outfit for free

Here is the trick promised at the start. The hero's pixels do not store colours, only slot numbers. Draw the same pixels with a
different palette and you get a different-looking hero, without touching a single pixel. This is called a **palette swap**. It is
how old games made a red guard and a blue guard, a fire slime and an ice slime, a hero and a poisoned hero.

1. Pick tile 32's block. Under **Palettes**, palette **1** is highlighted.
2. Open the menu at the bottom of the left column, **Copy palette 1 onto…**, and choose **palette 2**. Palette 2 is now a twin.
3. Click the strip for palette **2**. A note appears under the drawing: "Trying palette 2. These tiles use palette 1, so nothing
   has changed yet." You are only *looking* at the hero in palette 2.
4. Change the three shirt colours of palette 2. Click the slot, then type the code:

| Slot | R | G | B | Type this |
|---|---|---|---|---|
| 6 | 12 | 25 | 12 | `#62cd62` |
| 7 | 7 | 18 | 12 | `#399462` |
| 8 | 4 | 11 | 12 | `#205a62` |

The shirt on the drawing turns green as you type. The ramp is hue-shifted again: the dark green leans toward blue.

5. Press **Stop trying** in the note. The hero goes back to red. Nothing about the tiles has changed. Palette 2 is simply waiting.

In code, the outfit is one option: `{ pal: 2 }`. You will use it in Part 7.

> Changing a colour changes every pixel that uses that slot of that palette, everywhere in the project, at once. That is the
> power of it, and also the reason to give a character a palette of their own instead of borrowing the grass's.

## Part 6: Tiles that repeat

Ground, walls and water are single tiles stamped side by side hundreds of times. A tile that does this well is called
*seamless*: you cannot see where one copy ends and the next begins. A tile that does it badly shows a grid of lines across your
whole world.

### Step 19: Grass

1. On the tile sheet click the third square of the top row. The title says **Tile 2**. It uses palette 0, the general one, and the
   **Colours** row changes back to match.
2. Press **F** for **Fill**, click slot 7 (green), and click the drawing. The whole tile is green.
3. Press **B**, click slot 8 (dark green), and add six single pixels as tufts:

```
77777777
77877777
77777787
77777777
78777777
77777877
77777777
77787777
```

Three rules for a tile that repeats:

- **Scatter, do not line up.** No two tufts share a row or a column. Details in a line turn into stripes when the tile repeats.
- **Keep the contrast low.** Ground is behind everything. If it shouts, the hero is harder to see.
- **Nothing big.** One large flower in the tile becomes a polka-dot wallpaper on a map. Put the flower in a second grass tile and
  use it now and then.

### Step 20: Check the seams

The edges of a tile are where it goes wrong, and the edges are the one place you cannot see while drawing. So we move them to
the middle.

1. With tile 2 picked and nothing selected, press the **→** arrow key four times and the **↓** arrow key four times. (The arrow
   buttons under **Change** do the same.) The whole tile slides, and what leaves one edge comes back on the opposite one.
2. Look at the middle of the drawing. What used to be the four corners now meet there. Is there a cross, a gap, two tufts jammed
   together? Fix it right there with the Pencil.
3. Slide it back with four **←** and four **↑**. Or leave it. It is the same tile either way.

The real test comes in the Maps tab, where you can fill a whole screen with it in one drag. That is in
[Build a level](tutorial-maps.md).

### Step 21: Brick

1. Click the fourth square of the top row: **Tile 3**.
2. Draw this. Slot 4 is brick red, slot 5 is the orange light on top of each brick, and `d` is slot 13, the brown mortar between them.

```
5555555d
4444444d
4444444d
dddddddd
555d5555
444d4444
444d4444
dddddddd
```

Two rows of bricks, with the second row shifted by half a brick. The mortar runs along the *bottom* and *right* edge of the tile
only. The tile next door supplies the mortar on the other two sides, so the line is never doubled. The light is on the top of each
brick because, as ever, the light comes from above.

3. Bricks are walls. Open the **Tiles** page under the sheet and tick **0 · solid (walls)**. That is a *flag*: a note on the tile
   that code can read. Flag 0 is the one the console understands by itself. The function `move()` will not let anything walk
   through a tile that has it.

## Part 7: Put the hero on screen

Click the **Code** tab, open `main.js`, select everything in it, and paste this over the top:

```js
// main.js: the hero from the Art tutorial, walking left and right.

const hero = { x: 112, y: 96, left: false, moving: false, outfit: 1 };

function update() {
  hero.moving = false;
  if (btn("left")) { hero.x -= 1; hero.left = true; hero.moving = true; }
  if (btn("right")) { hero.x += 1; hero.left = false; hero.moving = true; }
  if (btnp("a")) hero.outfit = hero.outfit === 1 ? 2 : 1;   // palette 1 or palette 2
}

function draw() {
  cls(9);
  for (let x = 0; x < 240; x += 8) spr(2, x, 112);          // a strip of grass to stand on
  aspr(hero.moving ? "hero walk" : "hero idle", hero.x, hero.y, { flipX: hero.left, pal: hero.outfit });
}
```

Press **Run** and click the game screen. The arrow keys walk. **Z** (the A button) changes the shirt.

What each line is doing:

- `update()` runs 60 times a second. `btn("left")` is true while the left arrow is held. We move the hero, remember which way
  they face, and remember that they moved this frame.
- `btnp("a")` is true only on the frame the button goes down, so one press is one change of outfit.
- `cls(9)` clears the screen to colour 9, the light blue of palette 0.
- `spr(2, x, 112)` draws tile 2, the grass, and the loop repeats it across the screen every 8 pixels. If you can see lines between
  the copies, go back to step 20.
- `aspr(name, x, y, options)` draws whichever picture of an animation is due right now. We ask for the walk while moving and the
  idle otherwise.
- `flipX: hero.left` mirrors the drawing when the hero faces left. That is why we only drew them facing right.
- `pal: hero.outfit` draws the same tiles with palette 1 or palette 2. That is the palette swap.

The hero's feet are on row 15 of the drawing, so at `y: 96` they stand on the line `y = 112`, exactly where the grass starts.

You can see the same ideas in a finished game. In *Hello, Advance* the gardener has three outfits made this way:
[the line that draws the gardener](open:hello/player.js?find=player.outfit).

## When it does not look right

| What you see | The likely cause | Try |
|---|---|---|
| The sprite is a smudge at real size | The silhouette is unclear | Fill it with one colour and look at the shape alone |
| It looks like a cushion | Pillow shading | Pick a light direction; all the dark goes on the far side |
| It looks striped | Banding | Make neighbouring bands different widths |
| It looks flat and grey | A ramp made by only darkening | Hue shift: darker and cooler, lighter and warmer |
| It looks noisy | Too many colours, or single stray pixels | Fewer shades; join lone pixels into small groups |
| The face looks wrong | Too much face | Take things away until only the eyes are left |
| A pasted copy has the wrong colours | The new tiles use another palette | Pick them, click the right palette, press **Use palette …** |
| Dragging moves pixels instead of selecting | A dashed box is still there | Press **Esc** first |
| The walk slides | No bob | Raise the body one pixel on the passing pictures |
| The map shows a grid of lines | The tile's edges do not match | Slide the tile with the arrow keys and fix the middle |

## Where next

- [Build a level](tutorial-maps.md): paint the grass and brick onto a map and let the hero walk on it.
- [Write your first tune](tutorial-music.md) and [Make sound effects that feel right](tutorial-sfx.md): give them something to hear.
- [The Art tab](art-editor.md): every control, including bringing in a picture you drew elsewhere and saving the sheet as a PNG.
- [Tutorial: Hello, Advance](tutorial-hello.md): a whole small game that uses a walk, three outfits and solid tiles.
