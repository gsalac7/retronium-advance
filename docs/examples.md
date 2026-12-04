# The example games

Five small games come with Retronium Advance. Each is a complete project made with the same tools you have,
and each was written to be read: short files, plenty of comments, nothing hidden.

Open one from **Project ▾ → Example games**. It becomes a project of your own, so change anything you like;
opening the example again gives you a fresh copy.

A good way to learn from one: press **Run**, play for a minute, then open `main.js` and follow the `import`
lines to see which file does what. Change a number, press Run again, see what happened.

| Game | Kind | Files | Start here if you want to learn… |
|---|---|---|---|
| Hello, Advance | one-screen walkabout | 3 | the basics: sprites, a map, buttons, sound |
| Skyline Courier | platformer | 8 | scrolling layers, jumping, scenes, saving a best time |
| Lantern Road | top-down RPG | 17 | many maps, talking, menus, a battle, save games |
| Orbit Garden | arcade | 9 | rotating and scaling sprites, colour tricks, samples |
| Firefly Jar | one-screen mouse game | 2 | the mouse: pointing, clicking, the wheel |

## Hello, Advance

Walk a little gardener around a meadow, pick five berries, and press L or R to change outfit.

What it shows:

- **Three files** that import each other: `main.js` runs the game, `player.js` is the gardener, `hud.js` draws the bars at the top and bottom.
- **Animations** made in the Art tab and drawn with `aspr()`, and a 16 × 16 sprite built from a 2 × 2 block of tiles.
- **One art, many colours**: the outfits are the same tiles drawn with different palettes.
- **A map with two layers** and solid tiles (flag 0), with `move()` doing the bumping into things.
- **Both fonts**, a sound effect by name, a short looping tune.
- The HUD shows whether a keyboard or a gamepad was used last.

## Skyline Courier

Run across the rooftops, collect every parcel and reach the flag as fast as you can.

What it shows:

- **Four scrolling layers** drawn with `layer()`, each following the camera by a different amount (parallax), so far buildings drift slowly behind near ones.
- **Per-line scrolling** for the shimmering sea, and **palette changes** with `setpal()` that slowly turn day into sunset.
- **Platformer movement**: gravity, a jump that goes higher the longer you hold the button, and a little forgiveness when you press jump just after leaving a ledge or just before landing.
- **Scenes** (`scenes/title.js`, `scenes/level.js`): one file per screen of the game.
- **A camera** that leads the player and stays inside the map.
- **Save data**: the best time is kept with `save()` and `load()`.
- Music on the low channels with sound effects over the top.

## Lantern Road

A cosy role-playing game: a village, a road, a few people with things to say, one errand and one fight.
This is the closest in shape to a full 16-bit RPG, and the one to take apart before starting your own.

What it shows:

- **Many small files in folders** (`actors/`, `scenes/`, `ui/`, `data/`), with one shared `state.js` that every file imports.
- **Data in JSON files**: people, items and enemies live in `data/*.json`, so changing the story means editing data, not code.
- **Several maps** joined by exits, switched with `usemap()`, and characters drawn between the layers so roofs and treetops pass in front.
- **Depth sorting**: sprites lower on the screen overlap those above (`z` in `spr()`).
- **Talking** with `say()` and portraits, and a quest that remembers what you have done.
- **Menus** built from one small reusable list (`ui/menu.js`), and a pause menu.
- **A turn-based battle** as its own scene.
- **Time of day** by tinting palettes, with a lantern that lights up at night.
- **Save games** with `save()` and `load()`, offered from the title screen.

## Orbit Garden

Fly a watering ship around a smiling planet and splash the dust bunnies before they settle on its petals.

What it shows:

- **Rotating and scaling sprites**: the ship turns to face where it is going, bunnies tumble, things pop in and out by scaling.
- **Colour cycling**: aurora and twinkling stars are made by changing colours with `setpal()`, never redrawing art.
- **Fades and flashes** with `fade()`.
- **Sampled sound**: a couple of instruments are recordings built in code alongside the drawn wavetables.
- **Juice**: particles, screen shake and tweens from the built-in helpers.
- A title scene, a play scene and a game-over scene, with a high score saved between visits.

## Firefly Jar

A meadow at night. Move a jar with the mouse, click to catch the fireflies drifting past, and when the jar is
full let them all go again. Roll the wheel to make the evening earlier or later.

What it shows:

- **The mouse**: `mouse()` for where the pointer is, `mbtnp()` for clicks (left and right), `mwheel()` for the wheel,
  and `cursor(false)` to hide the arrow because the jar itself is the pointer.
- **Nobody locked out**: the D-pad moves the jar too, A catches, B lets go, and L and R change the hour. Whoever
  moved last holds the jar, and the hint line at the bottom changes to match. A tap on a touch screen is a click.
- **One drawing, three palettes**: yellow fireflies, rare green ones, and the dull colour between blinks.
- **A sky that changes colour** with `setpal()`, from dusk to deep night.
- A `tween()` for the jar's little pop, `burst()` for sparks, a lullaby and four sound effects.

## How the examples are stored

Unlike your own projects, the examples are built by code in `src/examples/` each time you open one: the art is
typed out as rows of characters and the tunes as lists of notes. That keeps them small and easy to compare
between versions, and `npm test` plays each one for twenty seconds to make sure it still runs. You never need
to work that way yourself; the editors do the same job with a mouse.

To add an example of your own to the menu, see `src/examples/index.js`.
