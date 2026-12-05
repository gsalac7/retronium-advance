# The example games

Fifteen games come with Retronium Advance. Each is a complete project made with the same tools you have,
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
| Tuck Away | block-pushing puzzle | 28 | state as plain data, undo and redo, levels as text, a solver that proves every room |
| Winterspark | brick-breaker | 37 | bouncing done properly: reflection, swept collision, a fixed time step |
| Emberwing | shoot-'em-up | 36 | bullet patterns from maths, object pools, a stage as a timeline, bosses |
| Tidewatch | tower defence | 30 | pathfinding with a flow field, placing things with the mouse, an economy |
| Beatline Junction | rhythm game | 34 | the music clock, timing windows, latency |
| Reedmarch | turn-based tactics | 43 | a turn as a state machine, movement ranges and A*, a combat forecast, a utility AI, undo and rewind |
| Puddlewick | cosy farm and shop sim | 49 | a game clock apart from frames, state machines from data, catching up on unwatched time, inventory and grid UI, a balanced economy, villager timetables, a versioned save |
| Moffhollow | simulation god game | 57 | utility AI with needs and smart objects, a state machine and a behaviour tree, a self-balancing food chain, a fixed time step with fast-forward, time-slicing, seeded worlds and a fingerprint, a lab that tunes numbers |
| Deepwell | explore-and-unlock platformer | 49 | a hero state machine with a transition table, abilities as flags, a world proof that finds soft locks, rooms as text on one grid, camera look-ahead and room bounds, hit-stop and telegraphs |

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

## Tuck Away

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-stockroom.md).

Tuck the mole tidies a stockroom after closing time: push every crate on to a chalk mark. 36 rooms in six worlds, each
adding one rule (ice, holes, one-way floor, plates and doors, barrels). Undo as far back as you like, ask for a hint,
and try to match par for a gold medal. Keyboard, gamepad or mouse.

What it shows:

- **The whole game as plain data**: a grid of floor plus a short list of things, and one function,
  `step(level, state, dir)`, that makes the next state from the old one. It never draws and never plays a sound.
- **Undo, redo and restart** as a history of states, with the trade-off against a history of moves explained in `history.js`.
- **Levels written as text** in `data/world1.json` to `world6.json`, read through a legend in `data/legend.json`.
- **Instant rules, smooth pictures**: every thing has a second position only for drawing that glides after the real one (`view.js`).
- **Input buffering**: quick taps wait in a short queue, so none are lost (`input.js`). A mouse click becomes a move in the same queue.
- **A breadth-first solver** with a visited set (`solver.js`). It gives hints a slice at a time while the game keeps running,
  and `node src/examples/stockroom-verify.js` uses it to prove that every room can be solved and that every par is the true fewest moves.
- **A room chooser** with medals and saved progress, where only the best move counts are saved and everything else is worked out.
- **One set of tiles, six worlds**: the same floor and wall pictures painted with a different palette per world.

## Winterspark

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-ricochet.md).
> Every brick, capsule, bed and boss is listed in [the manual](ricochet.md).

A brick-breaker in a frozen garden. Keep an ember alive on a copper warming pan and thaw 24 beds in four
zones, with ten kinds of brick, seven capsules and two bosses that throw icicles back. It looks like the
simplest game there is, and it is the one to take apart if you want to know how a moving thing really meets
a solid one. The title menu has a **Physics lab** where the game's own collision code is drawn while it runs.

Move the mouse and the pan follows it exactly; the left button launches and fires, the right button pauses.
Or use left and right (the pan has a short run-up), A to launch and fire, START to pause. SELECT shows the
physics overlay while you play.

What it shows:

- **Reflection**: `v' = v - 2(v.n)n`, derived step by step in the tutorial and drawn arrow by arrow in the lab. One formula for walls, sides and corners.
- **Swept collision**: a ray against the box grown by the ball's radius, with the rounded-corner case, so an ember never tunnels through a brick at any speed. The lab shows it beside "one big step" and "small steps".
- **Circle against box**: the closest point, which side, corners, and the push-out used when something moves on to the ball.
- **A fixed time step of its own**: an accumulator in `clock.js` gives slow motion (the world slows, the pan does not), hit-stop, and drawing in between ticks.
- **A spatial grid**: bricks live in buckets, so an ember tests two or three bricks, not a hundred and fifty.
- **A pan that steers**: angle from where the ember lands, spin from how the pan is moving, speed normalised after every bounce, and rules against flat or endless rallies.
- **Everything as data**: bricks, capsules and bosses are rows of JSON with words that switch behaviour on; the 24 beds are text grids you can read. Adding a bed is typing.
- **Flood fill**: firepot chain reactions, decided at once and shown one ring at a time.
- **Game feel**: a note that rises with the combo (`sound()`), hit-stop on the last brick, trails, pan squash, shake scaled by speed.
- **Three inputs done differently on purpose**: the mouse is the pan; buttons get acceleration and braking.

## Emberwing

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-skyfire.md).

A side-scrolling shoot-'em-up: a small fire-bird flies into a storm to relight the lighthouse. Three stages with
bosses, hundreds of bullets on screen, and a slow-move button that shows how small your real hitbox is.

What it shows:

- **Bullet patterns from maths**: aimed shots, fans, rings, spirals and waves, each a few lines of `sin` and `cos`.
- **Object pools**: bullets, enemies and sparks are reused, never made during play, and the tutorial measures why.
- **A stage as a timeline** in JSON: at this moment, this formation, on this path.
- **Paths as formulas**: straight lines, waves and curves that say where a creature is at any time.
- **A tiny hitbox behind a big picture**, grazing and a score chain.
- **Weapons and pickups as data**, a bomb with invulnerability frames, bosses as lists of phases, and a difficulty rank that follows how you play.
- **Hit-stop, slow motion, a parallax storm** with per-line scrolling, and a performance budget measured, not guessed.


## Tidewatch

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-garrison.md).

A tower defence on a beach. Creatures crawl up from their burrows and always take the shortest way round
whatever you build, so your towers are the maze. Six towers with upgrade paths, nine creatures, three beaches of
twenty waves and an endless mode after. Played with the mouse, or a cursor on the D-pad.

What it shows:

- **A flow field**: one breadth-first flood from the goal tells every creature which way to go, and is worked out again whenever you build.
- **May I build here?** A placement is refused if it would close the last way through.
- **A ghost, a range circle and the dotted path**, so every choice shows its effect before you make it.
- **One cursor for three devices**: mouse, keys and pad move the same pointer.
- **Creatures, effects and waves as data**: slow, splash and damage over time are rows in JSON, not code.
- **Targeting rules you can swap** (first, last, strongest, nearest) and **leading a target**, with the intercept maths written out.
- **The economy** and how it was balanced, with the table and the script.
- **Object pools** and sounds that do not pile up.


## Beatline Junction

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-beatline.md).

A rhythm game on the night line. Pip the owl keeps a signal box, and lanterns ride down four tracks in time with
four original songs, each with three levels. Practice mode slows a song down, and a tap test measures how late
your screen and speakers are.

What it shows:

- **The music clock**: notes are placed by where the song really is (`musicpos()`), never by counting frames, so nothing drifts.
- **Beats, bars and BPM**, and the sums that turn a time into a place on screen.
- **A chart is data**: every note is a beat and a lane in JSON, first drafted from the song's own patterns by a script.
- **Judging in milliseconds**: perfect, great, good and miss, combo, accuracy and grade.
- **Latency**: why the player hears and sees late, and a calibration screen that measures it.
- **Holds, pausing and coming back in sync**, and feedback that lands exactly on the beat.

## Reedmarch

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-skirmish.md).
> Every class, terrain, item and battle is listed in [the manual](skirmish.md).

Wren, a ferry-keeper's daughter, and her village militia take six small battlefields back from Baron Osk's
Tollmen. It is a turn-based tactics game on a square grid: each turn every unit walks and then does one
thing, then the Tollmen do the same. The battles ask for different things: rout them, hold a mill, walk a
ferryman through fog, seize a gate, beat the Baron. Your militia gain experience and levels as the campaign
goes on, and the game saves at the start of every turn.

D-pad to move the cursor, A to choose, B to go back or take a move back, L and R to hop between units, START
for the camp menu (end turn, auto turn, rewind) and SELECT to see what the computer is thinking. Or play it
all with the mouse: point, click, right-click to go back, the wheel to hop.

What it shows:

- **A turn as a state machine**: twelve small states (idle, move, action, target, anim, foe and the rest), one `go()` to change state, and a trace switch that logs every change.
- **Flood fill and A***: movement ranges by Dijkstra's algorithm with terrain costs, the route under the cursor by A*, and a guess that is never too high.
- **A combat formula with a forecast**: the panel, the fight and the computer all call the same `forecast()`, so the numbers shown are the numbers used. Weapon triangle, line of sight, double strikes and criticals.
- **Seeded dice**: one number holds the whole future, which gives rewind, saving in the middle of a battle and repeatable tests.
- **A utility AI**: every square and action scored by a sum of weighted opinions; temperaments (hunter, sniper, guard, raider...) are rows in `data/ai.json`, and an overlay prints the scores on the map.
- **Rules apart from pictures**: actions change the board at once and return events; an animation queue acts them out, so the computer and the tests never wait.
- **Data-driven**: classes, terrain, items, temperaments, roster, difficulty, story and six maps drawn as text, all JSON.
- **One list widget** for every menu, one `pad` for keyboard, gamepad and mouse, fog of war, undo that will not let you scout, experience and level-ups.
- **Many small files**: 30 code files and 13 data files in folders.

## Puddlewick

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-homestead.md).
> Every crop, recipe and villager is listed in [the manual](homestead.md).

A small farm at the edge of a small town. Till, plant and water, then sleep while the crops grow. Sell at the stalls,
where prices drop if you sell too much of one thing, or drop things in the shipping bin. Five villagers keep their own
timetables; talk and give presents to earn hearts, recipes and gifts. Hens, goats, a jam pot, a cheese press, a stove
and a pond. Four seasons of seven days, about fifteen minutes each, and a review at the end of every year. It cannot
be lost. Keyboard, gamepad or mouse.

What it shows:

- **A game clock decoupled from frames**: game minutes pile up at a speed (1 walking, 0 in menus, 90 asleep), and
  `advance()` in `clock.js` is the only place time moves.
- **Crops as data-driven state machines**: a crop is `{ kind, stage, age }` plus a row of `data/crops.json`;
  `growOne()` in `crops.js` is the whole rulebook and never names a crop.
- **Catching up on time you did not watch**, three ways: the night is stepped (`dayend.js`), machines store the minute
  they will be done (`machines.js`), and villagers are worked out from the clock (`villagers.js`).
- **A changeable world stored small**: soil, crops and objects are three lists; the map is only a picture of them, and
  the save packs the soil with run-length text.
- **One answer to "what would A do here?"** for the facing tile and the mouse (`tools.js`), so the hint and the button
  can never disagree.
- **An inventory** with all-or-nothing stacks, a hotbar, drag and drop, and one grid helper that works with the
  D-pad, the mouse and the wheel (`items.js`, `ui/grid.js`).
- **Everything as JSON**: items, crops, recipes, machines, animals, shops, places, villagers, requests and seasons.
- **An economy** balanced with a script (in the tutorial), and prices that answer back when you sell too much (`shop.js`).
- **Seeded weather with a forecast**, villager lines and forage from `hash(seed, day, salt)`: the same after a reload.
- **A versioned save** with step-by-step migration from older formats (`save.js`).

## Moffhollow

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-terrarium.md).

A hollow bigger than the screen, full of moffs: small round creatures with six needs, moods, likes, friends,
rivals and families. You mostly watch. Click a moff to read its needs, its mind (every choice it weighed and how
much it liked each one) and its life story. When you want to, reach in: pick a moff up and carry it, feed it, calm
it, introduce two moffs, dig a pond, plant clover, bring rain or a warm spell. Every power costs energy, which
refills slowly, so you nudge rather than rule. Snibs eat the clover and hooms hunt the snibs; seasons turn and
the book of discoveries fills up. Run it at 1x, 3x or 10x, or open the lab, which plays four worlds for a year each with the
screen off and prints what happened. It cannot be won or lost. Mouse, keyboard or gamepad.

What it shows:

- **Utility AI**: each moff scores every option nearby with `scoreOf()` in `sim/brain.js`, where how much a
  thing helps is weighed by how urgent each need is (`urgency()` in `sim/needs.js`), then picks one of the best
  three by weight, so moffs are sensible but not all the same.
- **Smart objects**: bushes, ponds and beds say what they offer in `data/objects.json`; the moff code never names
  a bush.
- **Hysteresis**: a busy moff only changes its mind when something is clearly better (COMMIT and SWITCH in
  `brain.js`), so it does not dither.
- **Three kinds of brain** side by side: utility AI for moffs, a state machine for snibs (`sim/snibs.js`), a
  behaviour tree for hooms (`sim/hooms.js`).
- **Actions as data**: steps such as `go`, `do`, `fx` and `gain` in `data/actions.json`, run by a small
  interpreter in `sim/actions.js`.
- **An ecosystem**: clover that grows logistically, and a three-step food chain that rises and falls with the
  seasons.
- **A fixed time step**: the world moves only in `tick()` (`sim/step.js`); speed means more ticks per frame, never
  bigger ones, and brains are rationed per tick (time-slicing).
- **A seeded, repeatable world**: one random generator, a save that is plain JSON, and `worldHash()` to prove
  that two runs are the same.
- **A window into a mind**: the MIND page draws every option the moff weighed and its share of the choice.
- **One pointer for every device**: the mouse, the D-pad cursor and a gamepad all drive the same hand.

## Deepwell

> There is a full walk-through of how this game is built, with exercises: [the tutorial](tutorial-deepwell.md).

The village well has run dry, and Wren, the well-keeper's apprentice, climbs down with a copper ladle to find out
why. Below is one connected world of 34 rooms in four areas: the Mossway, the Cistern, the Kiln and the Hush.
Five charms are hidden in it (a wall grip, a dash, swimming, a stomp and a second jump), and each one opens paths
you have already walked past. Nine kinds of creature warn you before they strike, three bosses each test the
charm found just before them, wellstones save the game, and the map fills in as you go, with a count of what you
have found and a speedrun clock. The game teaches with pictures of buttons, not sentences, and before you play
it proves that the world can be finished.

D-pad to move, A to jump (and swim, and kick off walls), B to swing the ladle, R (or L) to dash, down and B in the air to
stomp, SELECT for the map, START to pause. Menus can be clicked with the mouse.

What it shows:

- **A state machine with a table**: Wren is always in one of twelve states, and `NEXT` in `hero/core.js` lists
  which state may follow which. `go()` is the only way to change state, and it refuses (and logs) any move the
  table does not list.
- **Abilities are flags**: the save record in `record.js` holds a list of words like `'dash'` and `'boss1'`.
  The hero asks `has('dash')` before dashing, and `rooms.js` asks the same question before painting a gate.
  Rooms are repainted from their text plus the record, so saving is one call and nothing gets out of step.
- **A world proof**: `logic.js` searches every (room, flags) state from the start, then walks backwards from the
  ending to find soft locks. It also checks the charms come in order and that each one is needed. The title
  screen says `WORLD CHECKED` or `WORLD CHECK FAILED`.
- **Rooms as text on one grid**: every room in `data/rooms-*.json` is typed one character per 16-pixel block and
  says where it sits on a grid of screens. Walking off an edge leads to whichever room owns the next cell, and
  the map screen is the same grid drawn small.
- **A platformer camera**: `camera.js` looks ahead the way Wren faces, follows up and down lazily (but hurries
  near the edges) and stays inside the room.
- **Feel**: coyote time and a jump buffer, a heavier fall, one-way planks and rafts in `mover.js`, hit-stop
  that keeps your button presses, knock-back, blinking invulnerability, squash and stretch, and screen shake.
- **Telegraphs**: every creature in `foes/` stops and shakes before it attacks, and rests afterwards. That rest
  is the opening.

## How the examples are stored

Unlike your own projects, the examples are built by code in `src/examples/` each time you open one: the art is
typed out as rows of characters and the tunes as lists of notes. That keeps them small and easy to compare
between versions, and `npm test` plays each one for twenty seconds to make sure it still runs. You never need
to work that way yourself; the editors do the same job with a mouse.

To add an example of your own to the menu, see `src/examples/index.js`.
