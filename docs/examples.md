# The example games

Six games come with Retronium Advance. Each is a complete project made with the same tools you have,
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
| Hollowlight | action roguelike | 52 | game feel, items as data that combine, floors made from a seed, bosses |

## Hello, Advance

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-hello.md).

Walk a little gardener around a meadow, pick five berries, and press L or R to change outfit.

What it shows:

- **Three files** that import each other: `main.js` runs the game, `player.js` is the gardener, `hud.js` draws the bars at the top and bottom.
- **Animations** made in the Art tab and drawn with `aspr()`, and a 16 × 16 sprite built from a 2 × 2 block of tiles.
- **One art, many colours**: the outfits are the same tiles drawn with different palettes.
- **A map** with solid tiles (flag 0), with `move()` doing the bumping into things.
- **Both fonts**, a sound effect by name, a short looping tune.
- The HUD shows whether a keyboard or a gamepad was used last.

## Skyline Courier

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-skyline.md).

Run across the rooftops, collect every parcel and reach the mailbox as fast as you can.

What it shows:

- **Four scrolling layers** drawn with `layer()`, each following the camera by a different amount (parallax), so far buildings drift slowly behind near ones.
- **Per-line scrolling** for the shimmering sea, and **palette changes** with `setpal()` that slowly turn day into sunset.
- **Platformer movement**: gravity, a jump that goes higher the longer you hold the button, and a little forgiveness when you press jump just after leaving a ledge or just before landing.
- **Scenes** (`scenes/title.js`, `scenes/level.js`): one file per screen of the game.
- **A camera** that leads the player and stays inside the map.
- **Save data**: the best time is kept with `save()` and `load()`.
- Music on the low channels with sound effects over the top.

## Lantern Road

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-lantern.md).

A cosy role-playing game: a village, a road, a few people with things to say, one errand and one fight.
This is the closest in shape to a full 16-bit RPG, and the one to take apart before starting your own.

What it shows:

- **Many small files in folders** (`actors/`, `scenes/`, `ui/`, `data/`), with one shared `state.js` that every file imports.
- **Data in JSON files**: people, items and enemies live in `data/*.json`, so changing what people say means editing data, not code.
- **Several maps** joined by exits, switched with `usemap()`, and characters drawn between the layers so roofs and treetops pass in front.
- **Depth sorting**: sprites lower on the screen overlap those above (`z` in `spr()`).
- **Talking** with `say()` and portraits, and a quest that remembers what you have done.
- **Menus** built from one small reusable list (`ui/menu.js`), and a pause menu.
- **A turn-based battle** as its own scene.
- **Time of day** by tinting palettes, with a lantern that lights up at night.
- **Save games** with `save()` and `load()`, offered from the title screen.

## Orbit Garden

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-orbit.md).

Fly a watering ship around a smiling planet and splash the dust bunnies before they settle on its petals.

What it shows:

- **Rotating and scaling sprites**: the ship turns to face where you steer it, and drifts, bunnies tumble, things pop in and out by scaling.
- **Colour cycling**: aurora and twinkling stars are made by changing colours with `setpal()`, never redrawing art.
- **Fades and flashes** with `fade()`.
- **Sampled sound**: three instruments (kick, pluck and chirp) are recordings built in code alongside the drawn wavetables.
- **Juice**: particles, screen shake and tweens from the built-in helpers.
- A title scene, a play scene and a game-over scene, with a high score saved between visits.

## Firefly Jar

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-firefly.md).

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

## Hollowlight

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-hollowlight.md).
> Every item, synergy, creature and boss is listed in [the manual](hollowlight.md).

A small lamplighter goes down a sunken clocktower, one room at a time, firing sparks at the things that moved
in. Each run builds a new tower from a seed: four floors, a treasure room and a shop or shrine on each, and a
boss at the bottom of every one. The items you find stack and combine. It is the biggest example by a long
way, and the one to take apart if you want your own game to *feel* good to play.

D-pad to walk, hold A to fire (sparks find the nearest creature), B to roll, L for your active item, R for a
sparkpot, START for your items and SELECT for the map. Or aim with the mouse: left button fires at the
pointer, right button rolls.

What it shows:

- **Game feel**: hit flash, knock-back, hit-stop, scaled screen shake, a seven-part pop when a creature dies, pickups that fly to you, and layered sound. The tutorial names each trick with its line of code.
- **Items as data**: 34 items are rows in `data/items.json`. A small rules engine adds them up, so pierce, bounce, split, homing, burn, chill and the rest all work on the same spark, and nine named synergies switch on from pairs of tags.
- **Floors made from a seed**: rooms grown on a grid so they are always connected, with the boss hung off the furthest one. The same seed gives the same tower.
- **One map, many rooms**: a single screen-sized map repainted with `mset()` for each room, with pillars (solid) and pits (a second tile flag), and palettes repainted per floor with `setpal()`.
- **State machines**: eleven creatures and four bosses, each a few states with a warning before every attack. Bosses are lists of moves, with phases.
- **All three inputs**: keyboard, gamepad, and mouse aiming with a `cursor()` crosshair. The mouse is never needed.
- **Object pools**: sparks, shots and pickups are capped and reused, so a screen full of them stays fast.
- **Save data**: best floor, runs, wins and every item you have ever found, shown on the title screen.
- **Many small files**: 46 code files and 6 data files in folders, none much over 200 lines.

## How the examples are stored

Unlike your own projects, the examples are built by code in `src/examples/` each time you open one: the art is
typed out as rows of characters and the tunes as lists of notes. That keeps them small and easy to compare
between versions, and `npm test` plays each one for twenty seconds to make sure it still runs. You never need
to work that way yourself; the editors do the same job with a mouse.

To add an example of your own to the menu, see `src/examples/index.js`.
