# Game design: a map of this section

The rest of the Guide tells you how to use the console: its editors, its functions, its example games. This section is about
something else. It is about **how games work**: the ideas, the maths and the physics that sit under every game, whatever it is
made with.

It is written for a curious beginner. You need to know roughly what a variable, an `if` and a function are. If you have followed
[Getting started](getting-started.md) or one of the tutorials, you know enough.

## How to read it

Every idea comes with a small game you can run.

Next to each one is a **Run on the console** button. Press it and the game plays on the real screen, the same one your own games
use. The code is in a box you can type in. Change a number, and the game changes while it runs.

That is the whole method. **Read a little, run the demo, change the numbers at the top, see what happens.** Each demo keeps its
interesting numbers at the top, with a note suggesting what to try. Break things on purpose. Set gravity to zero. Make the jump
last a whole second. You cannot harm anything: the demos are not part of your project, and your own work is left alone.

Many pages also say **see it in** one of the example games. Those links open the real code of a finished game at the line where
the idea is used, so you can see it doing a job, not just sitting in a demo.

The demos use plain shapes: boxes, circles and lines. That is on purpose. An idea is easiest to see with nothing else in the
way, and every one of them works just the same with sprites and maps.

## The pages

Read them in order if you like. Each one builds a little on those before it. Or jump straight to what you need.

| Page | What it answers |
|---|---|
| [The loop](design-loop.md) | What is a game, to the computer? Frames, `update` and `draw`, state, buttons, timers, scenes. |
| [Maths: moving and aiming](design-math.md) | Where is it, how far, which way? Coordinates, vectors, distance, angles, `sin` and `cos`, aiming, "in front or behind". |
| [Maths: blending, chance and grids](design-numbers.md) | How do I get there smoothly? `lerp`, smoothing, easing curves, random numbers, loot tables, seeds, grids. |
| [Physics](design-physics.md) | How do things move? Velocity, gravity, friction, bouncing, springs, throwing, knockback, and why the step never changes. |
| [The jump](design-jump.md) | How do I make a jump feel good? Gravity and jump speed from a height and a time, variable height, coyote time, moving platforms. |
| [Collisions: did they touch?](design-collisions.md) | Boxes, circles, hitboxes that are kinder than the picture, triggers, and many things at once. |
| [Collisions: walls and floors](design-walls.md) | How do things stop at walls? One axis at a time, tile maps, slopes, fast shots that skip walls. |
| [Game feel](design-feel.md) | Why does this feel flat? Anticipation, squash and stretch, hit-stop, shake, particles, flashes, sound, forgiveness. |
| [The camera](design-camera.md) | What should the screen show? Following, looking ahead, dead zones, platformer cameras. |
| [Enemies and other minds](design-brains.md) | How do I make things seem to think? State machines, patrols, warnings before attacks, steering, waves, difficulty. |
| [Sight, paths and crowds](design-paths.md) | Can it see me, and how does it reach me? Line of sight, finding a path through a maze, crowds that do not pile up. |
| [Worlds](design-worlds.md) | Where does it all happen? Layers, parallax, rooms, levels made by dice, items as data, saving, pacing, playtesting, finishing. |

## What to read for the game you want to make

Nobody needs all of it at once. Here is a short path for each common kind of game. Start with [The loop](design-loop.md)
whichever you choose.

### A platformer

Running and jumping, seen from the side. *Skyline Courier is one.*

1. [Physics](design-physics.md), as far as gravity and friction.
2. [The jump](design-jump.md). All of it. This is the heart of the game.
3. [Collisions: walls and floors](design-walls.md), for a level made of tiles.
4. [The camera](design-camera.md), for looking ahead and following landings.
5. [Game feel](design-feel.md), for dust, squash and a little shake.
6. [Enemies and other minds](design-brains.md), for patrols, and [stomping on things](design-collisions.md#which-side-did-it-touch).

Then read [Tutorial: Skyline Courier](tutorial-skyline.md) to see the whole thing put together.

### A top-down adventure or role-playing game

Walking about a world, talking, exploring. *Hello, Advance and Lantern Road are like this.*

1. [Maths: moving and aiming](design-math.md), for the diagonal-speed fix.
2. [Collisions: walls and floors](design-walls.md), for tile maps and tiles that mean something.
3. [Collisions: did they touch?](design-collisions.md), for triggers: doors, signs, things to pick up.
4. [Worlds](design-worlds.md), for layers, rooms, items as data and saving.
5. [Enemies and other minds](design-brains.md), for state machines. Villagers are state machines too.

Then [Tutorial: Lantern Road](tutorial-lantern.md), and [Making a bigger game](making-a-game.md) for how to lay out a large
project.

### A shooter or arena game

Lots of things flying about, seen from above. *Orbit Garden and Hollowlight are like this.*

1. [Maths: moving and aiming](design-math.md). All of it: angles, aiming and turning are your daily tools.
2. [Physics](design-physics.md), for drift, drag and knockback.
3. [Collisions: did they touch?](design-collisions.md), for circles, and for testing many things at once.
4. [Enemies and other minds](design-brains.md). All of it, above all telegraphing and waves.
5. [Game feel](design-feel.md). All of it. A shooter lives or dies by how a hit feels.
6. [Sight, paths and crowds](design-paths.md), once there are walls or large groups.

Then [Tutorial: Orbit Garden](tutorial-orbit.md) and [Tutorial: Hollowlight](tutorial-hollowlight.md).

### A puzzle or board game

Things on a grid, taking turns. No physics at all.

1. [Maths: blending, chance and grids](design-numbers.md), for grids, random numbers and seeds.
2. [Game feel](design-feel.md), for tweens. Pieces should slide, not teleport.
3. [Sight, paths and crowds](design-paths.md), for flooding a grid: it finds paths, counts connected groups, and checks whether
   a puzzle can be solved.
4. [Worlds](design-worlds.md), for pacing a set of levels, and saving progress.

### A game with levels made by dice

A roguelike, an endless runner, anything different every time. *Hollowlight is one.*

1. [Maths: blending, chance and grids](design-numbers.md), for seeds and weighted choices.
2. [Worlds](design-worlds.md), for caves, rooms and corridors, and items as data.
3. [Sight, paths and crowds](design-paths.md), for checking a generated level can be finished.
4. [Enemies and other minds](design-brains.md), for difficulty that grows.

### A catching, clicking or mouse game

*Firefly Jar is one.*

1. [Maths: moving and aiming](design-math.md), for distance and aiming at the pointer.
2. [Maths: blending, chance and grids](design-numbers.md), for smoothing: things that glide after the mouse.
3. [Collisions: did they touch?](design-collisions.md), for a point in a shape.
4. [Game feel](design-feel.md), for particles and tweens.

Then [Tutorial: Firefly Jar](tutorial-firefly.md).

## If something looks wrong

A few symptoms, and where the cure is.

| What you see | Read |
|---|---|
| The hero is faster diagonally | [Why diagonals are faster](design-math.md#why-diagonals-are-faster-and-the-fix) |
| A slow thing does not move at all | [Whole pixels, fractional positions](design-numbers.md#whole-pixels-fractional-positions) |
| The hero jumps many times on one press | [Buttons: held, pressed, let go](design-loop.md#buttons-held-pressed-let-go) |
| The jump feels floaty | [A heavier fall](design-jump.md#a-heavier-fall) |
| "I pressed jump!" at the edge of a ledge | [Coyote time and jump buffering](design-jump.md#small-kindnesses-coyote-time-and-jump-buffering) |
| The hero sticks to walls instead of sliding | [One axis at a time](design-walls.md#try-the-move-then-take-it-back) |
| The hero stops a few pixels short of a wall | [Stopping right at the wall](design-walls.md#stopping-right-at-the-wall) |
| Shots pass through thin walls | [Tunnelling](design-walls.md#tunnelling) |
| A ball trembles on the floor, or sinks into it | [Bouncing](design-physics.md#bouncing) |
| One touch takes all the hero's hearts | [Flashes](design-feel.md#flashes) |
| Getting hurt feels unfair | [The box is not the picture](design-collisions.md#the-box-is-not-the-picture) |
| An enemy flickers between two behaviours | [The state machine](design-brains.md#one-thing-at-a-time-the-state-machine) |
| Enemies all stand on the same spot | [Crowds](design-paths.md#crowds) |
| Enemies get stuck behind walls | [Finding a path](design-paths.md#finding-a-path) |
| The world shimmers as it scrolls | [Locked, or smooth](design-camera.md#locked-or-smooth) |
| The world bobs with every jump | [Up and down in a platformer](design-camera.md#up-and-down-in-a-platformer) |
| The score scrolls away with the level | [What a camera is](design-camera.md#what-a-camera-is) |
| Hits feel weak | [Game feel](design-feel.md), from the top |
| The game is the same on every run when it should not be, or different when it should not be | [Seeds](design-numbers.md#seeds-random-but-the-same-every-time) |
| The game is too big to finish | [Finish small](design-worlds.md#finish-small) |

## A few words you will meet

| Word | Meaning |
|---|---|
| **Frame** | One picture, and one turn of the game. There are 60 a second. |
| **State** | Everything the game remembers between frames: its variables. |
| **Vector** | Two numbers that go together, across and down: a position, a speed, a push. |
| **Velocity** | How far a thing moves each frame. Speed with a direction. |
| **Normalise** | Shrink or stretch a vector to length 1, keeping its direction. |
| **Lerp** | Blend between two numbers: `lerp(a, b, 0.5)` is half way. |
| **Easing** | Bending a steady 0-to-1 into something that starts or stops gently. |
| **Tile** | One small square picture. Maps are grids of them. |
| **Hitbox** | The invisible box used for "did it touch?", usually smaller than the picture. |
| **AABB** | A box that is not rotated. The test for two of them touching. |
| **State machine** | A thing that is always doing exactly one of a short list of behaviours. |
| **Telegraph**, **tell** | The warning an enemy gives before it attacks. |
| **Juice** | Feedback that makes an action feel good: shake, sparks, flashes, sound. |
| **Seed** | The number a "random" generator starts from. Same seed, same results. |
| **Tween** | Sliding a number from one value to another over some frames. |
| **Parallax** | Far layers scrolling slower than near ones, to look deep. |

## Where the built-in helpers are

The console already has many of these ideas as single functions, and each page says so when it gets there. Reading how they work
is still worth it, because you will know what to reach for and what to do when one does not quite fit.

| Idea | Built in as |
|---|---|
| Keeping a number in range, blending, distance | `clamp`, `lerp`, `dist` |
| Angles | `sin`, `cos`, `atan2`, `PI` |
| Random numbers | `rnd`, `rndi`, `pick` |
| Boxes touching | `overlap` |
| Walls in a tile map | `solid`, `flagat`, `move`, `collidelayers` |
| Particles, shake, smooth movement, flashes | `burst`, `shake`, `tween`, `ease`, `fade` |
| Scenes | `scene` |
| Saving | `save`, `load` |

The [API reference](api-reference.md) has every function with an example.
