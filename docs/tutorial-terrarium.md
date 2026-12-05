# Tutorial: how Moffhollow is built

Moffhollow is the simulation among the example games. It is a small world in a mossy hollow, a few screens
wide, where little round creatures called **moffs** live their own lives. They get hungry, sleepy, cold,
lonely, bored and curious, and each one decides for itself what to do about it. Beetles called **snibs** eat
the clover. Night gliders called **hooms** eat the snibs. You are an unseen hand: you can watch, nudge one
moff, or change the world around them. There is no way to lose.

Open the game first (**Project ▾ → Example games → Moffhollow**), press **Run** and leave it running for a
few minutes without touching anything. Then click a moff, and click it again to see its **MIND** page. Come
back here with the **CODE** tab open.

This is a big project: 49 code files and 8 data files. Read this page, and open each file as it comes up.

## What you will learn

- How a creature can choose what to do by **scoring every option** (utility AI), and why that suits a
  creature with many needs better than a state machine or a behaviour tree.
- How **needs**, **urgency curves** and **smart objects** fit together, so that adding a new thing to the
  world is one row of data.
- How stories nobody wrote come out of small rules: friendships, grudges, families. This is **emergent
  behaviour**.
- How to build an **ecosystem**: logistic growth, carrying capacity, a food chain of three levels, and the
  wave of predators and prey.
- How a **fixed time step** gives you pause, 1x, 3x and 10x that all run the same world.
- How to keep sixty thinking creatures cheap: a **spatial grid**, **flow fields** and **time-slicing**.
- How **seeds**, **determinism** and **save files** let you test a world by its fingerprint.
- How to **tune a simulation** by running it with the screen off for hundreds of days.

## A tour of the files

The project is in two halves that never mix. `sim/` is THE WORLD: pure rules and numbers. It never draws,
never plays a sound and never reads a button. `view/`, `ui/` and `scenes/` are THE WINDOW onto it. This
split is the single most important decision in the game, and most of this page leans on it.

| File | What it is |
|---|---|
| `main.js` | starts the game; its header is a map of every file |
| `state.js` | the shared objects: `world` (everything the simulation knows), `view` (what you are looking at) |
| `rng.js` | seeded random numbers: same seed, same world |
| `sim/clock.js`, `sim/weather.js` | time, seasons, light and air temperature from one tick count; rain, snow, sun, falling stars |
| `sim/terrain.js`, `sim/worldgen.js` | the grid of ground and which land joins which; a world grown from a seed |
| `sim/objects.js`, `sim/plants.js` | things in the world and what they **offer**; clover and bushes that grow, spread and die |
| `sim/needs.js` | the six needs, their curves, and moods |
| `sim/options.js` | everything a moff could do right now |
| `sim/brain.js` | scoring the options and choosing one: the utility AI |
| `sim/actions.js` | doing it, as a list of small steps |
| `sim/effects.js` | what the `fx` words in the step lists do to the world |
| `sim/move.js`, `sim/grid.js`, `sim/paths.js` | walking, "who is near me?", and flow fields |
| `sim/social.js`, `sim/family.js`, `sim/names.js` | friends and rivals; pairs, eggs, inheritance, old age; names |
| `sim/moffs.js` | making a moff, and the loop that runs them all (with its thinking budget) |
| `sim/snibs.js` | the beetles: a three-state machine |
| `sim/hooms.js` | the gliders: a behaviour tree |
| `sim/chronicle.js`, `sim/stats.js`, `sim/book.js` | the story so far, numbers for the graph, discoveries and wishes |
| `sim/powers.js` | what each of the player's tools does to the world |
| `sim/step.js` | one tick of everything, in order |
| `sim/saveload.js` | the whole world as one piece of text, and its fingerprint |
| `input.js`, `hand.js` | one pointer for mouse, keys and gamepad; using tools with it |
| `view/*.js` | the ground as quarter tiles, night by palettes, the camera, drawing, bubbles, sounds and sparkles |
| `ui/*.js` | the bars, the inspector, the brain view, the menu, the book, the chronicle, the graph, the name-maker |
| `scenes/*.js` | title (a living world), how to play, play, and the lab |
| `data/*.json` | needs, traits, things, actions, seasons, tools, name syllables, the book |

## How it was built, in order

A simulation is easy to start and hard to finish, because nothing in it can be judged on its own. A moff
that is "too hungry" only means something next to how fast clover grows. So the order of work matters more
than in most games. This is the order it went in, and why.

1. **One moff, one need, one bush.** A number that drains, a thing that fills it, and a rule that walks to
   the thing when the number is low. Circles, no art. Is it interesting to watch a creature look after itself?
2. **Six needs, and a way to choose between them.** Two needs already need a way to decide; this is where
   the kind of brain was chosen (next section).
3. **The things advertise.** Rather than teach the moff about bushes, teach the bush to say what it offers.
   After that every new thing is a row of data.
4. **The world splits off.** With ten moffs, watching is too slow to test with. So the simulation lives in
   `sim/` with no drawing, and a script runs a hundred days in seconds. Everything after was tuned with it.
5. **Many moffs.** Sixty moffs show the slow parts: "who is near me?" and paths. The spatial grid, flow
   fields and thinking budget came here, not before: optimising earlier would have been guessing.
6. **Each other.** Other moffs become smart objects: chat, tag, cuddle. Liking numbers bring friendships,
   grudges and pairs; pairs bring eggs; eggs bring inheritance.
7. **The rest of the food chain.** Snibs and hooms, so the world moves even when the moffs are calm.
8. **The hand.** Only with a world worth touching do the tools go in, each a function in `sim/powers.js`,
   so tests can use every tool without a mouse.
9. **The window.** Day and night, weather, bubbles, inspector, brain view, graph, book. The world does not
   change; only how much of it you can see.

The next sections take the systems one at a time, in roughly that order.

## Three ways to build a mind

Moffhollow has three kinds of animal, and each has a different kind of brain on purpose, so you can compare
them side by side. [Enemies and other minds](design-brains.md) introduces the first of them.

| | snib | hoom | moff |
|---|---|---|---|
| Kind of brain | **state machine** | **behaviour tree** | **utility AI** |
| Things it might do | 3 | about 6 | 25 |
| How it chooses | the current state's own rules | the first branch, top to bottom, that works | the best score |
| Good at | a few clear modes | a strict order of importance | many needs pulling against each other |
| Weak at | many modes: every pair needs a rule | weighing things up | being predictable |

A **state machine** is one number saying what the creature is doing, and a few lines per state saying when
to leave. The snib has three states: [ROAM, EAT and FLIT](open:terrarium/sim/snibs.js?find=const%20ROAM). It is
perfect for a beetle. But try it for a moff: hungry, tired, cold, lonely, bored and curious, in any mix.
Every state would need a rule for leaving to every other state: 25 actions make 600 possible arrows.

A **behaviour tree** puts the choices in a strict order and walks it from the top every tick. The hoom's
[tree](open:terrarium/sim/hooms.js?find=const%20tree) reads almost like a sentence:

```js
const tree = selector(
  sequence(scared, flyHome),
  sequence(daytime, flyHome, sleep),
  sequence(hungry, selector(
    sequence(findSnib, chaseSnib, eatSnib),
    sequence(starving, findMoff, swoop),
  )),
  prowl,
);
```

A **selector** tries its children in order until one works; a **sequence** runs its children in order and
stops at the first that fails. Because the whole tree is walked again every tick, dawn breaking or a brave
moff charging takes over at once with no "interrupt" code. That is lovely when the order never changes. But
a moff's order changes all the time: food comes first until it is fed, and then play does.

**Utility AI** throws the order away. Everything the moff could do is scored by how much good it would do
right now, and the best one wins. The ordering is not written anywhere; it falls out of the numbers. The
price is that you cannot read off what it will do, only why it did it. That is why the game has a brain view.

## Needs and their curves

Every moff carries six numbers from 0 (desperate) to 1 (content): food, rest, warmth, company, play and
wonder. They drain a little every tick, at speeds set in `data/needs.json`.

A level on its own is not enough to choose with. Half-empty food matters more than half-empty curiosity, and
a nearly empty need should shout. So each need has a **curve** that turns its level into an **urgency**,
in [one function](open:terrarium/sim/needs.js?find=export%20function%20urgency):

```js
let u = d.weight * (1 - level) ** d.power;
if (d.trait >= 0) u *= 0.5 + m.tr[d.trait];
```

Work it through for food, with weight 1.6 and power 1.5:

| Food level | 1 - level | to the power 1.5 | times 1.6 |
|---|---|---|---|
| 1.0 (full) | 0 | 0 | **0** |
| 0.75 | 0.25 | 0.125 | **0.20** |
| 0.5 | 0.5 | 0.354 | **0.57** |
| 0.1 | 0.9 | 0.854 | **1.37** |

The **power** is the shape. A big power keeps a need quiet for a long time and then makes it rise steeply:
warmth has power 3, so it goes "fine, fine, fine, FREEZING". A power near 1 is a steady background pull:
wonder has 1.2. The **weight** is how loud it can get compared to the others. The **trait** part is
personality: a greedy moff (trait 0.9) feels the same hunger 1.4 times as strongly as an ordinary one.

There is one more line, and it is the most important number in the game for keeping moffs alive:

```js
if (level < tune.CRISIS && (i === N.FOOD || i === N.WARM)) u *= 4;
```

Below 0.12, food and warmth count four times over. Without it, a moff with a very low play need and a very
low food need would sometimes choose to play and starve. With it, a need that can kill always wins. (In the
"tiny utility AI" demo below, `urgency()` uses a power of 2: try 3 and watch it wait longer to eat.)

A **mood** is not stored anywhere. [moodOf()](open:terrarium/sim/needs.js?find=export%20function%20moodOf) reads
it from the needs whenever it is wanted: scared if frightened, "hungry" or "lonely" if one need is very low,
happy or glum from a slow average called joy. A value you can work out is a value that can never be wrong.

## Smart objects: the things say what they offer

A moff does not know what a berry bush is. The bush knows. Its row in `data/objects.json` says what it
offers and what that is worth:

```js
{ id: 'bush', name: 'berry bush', tile: 96, life: 0, offers: [{ act: 'eat', gives: { food: 0.36 }, if: 'fruit', cap: 2 }] },
```

"I offer the action `eat`; it fills 0.36 of your food; only while I have fruit; two at a time." This is the
**smart object** idea, made famous by games about little people in houses, and it turns the problem inside
out: the knowledge lives in the world, not in the creature. Adding a new thing to the world is adding a row.
No creature code changes, and every creature can use it at once.

When a moff looks for something to do, [gather()](open:terrarium/sim/options.js?find=export%20function%20gather)
collects **options** from four places:

1. **Things** advertise their offers, if the moff can see them and reach them (a flood fill of the land
   gives every island a number, so a bush across the pond is skipped).
2. **The ground**: the lushest clover nearby, the pond's edge to paddle in.
3. **Other moffs** are smart objects too: chat, play tag, cuddle, court, tease, feed a baby, hear an old
   one's story. What is offered depends on how the two feel about each other.
4. **Itself**: wander, explore, nap, watch the stars, lay an egg, run away, chase off a hoom.

An option is small: which action, where, and six numbers saying what it would give (`g`). Nothing in
`options.js` chooses. That is the brain's job.

## The brain: scoring and choosing

[scoreOf()](open:terrarium/sim/brain.js?find=function%20scoreOf) is the whole of the utility AI:

```js
for (let i = 0; i < 6; i++) {
  const g = op.g[i];
  if (g === 0) continue;
  // a gain is capped at what is missing; a cost (minus) counts in full
  s += urg[i] * (g > 0 ? min(g, 1 - m.n[i]) : g);
}
s = s * op.mult / (1 + dist(m.x, m.y, op.x, op.y) / tune.REACH) + op.base;
if (m.act && m.act.key === op.key) s *= tune.COMMIT;
```

In words: for each need, how loudly it is calling, times how much this option would fill it. Then less for
being far away, a tilt for liking or fear, and a small bonus for what I am already doing.

Here is one moff's choice worked out. Food is at 0.6, so its urgency is 1.6 x 0.4^1.5 = 0.40. A bush 60
pixels away gives 0.36 food, but only 0.4 is missing, so it counts 0.36:

```
score = 0.40 x 0.36               = 0.144
      / (1 + 60 / 150)             = 0.144 / 1.4 = 0.103
```

A friend 20 pixels away offers a chat: 0.3 company, with company at 0.5 (urgency 0.8 x 0.5^1.5 = 0.28) and a
liking of 0.6 (mult 1 + 0.6 x 0.6 = 1.36):

```
score = 0.28 x 0.3 x 1.36          = 0.114
      / (1 + 20 / 150)             = 0.114 / 1.13 = 0.101
```

Neck and neck. Which brings us to choosing.

### Weighted choice among the best

The obvious rule is "take the top score". It makes every moff a robot, and it sends ten of them to the same
berry. [think()](open:terrarium/sim/brain.js?find=export%20function%20think) does this instead:

```js
for (let i = 0; i < opts.length && i < tune.TOP; i++) if (opts[i].score > 0) top.push(opts[i].score ** tune.POWER);
if (!top.length) return;
const pick = opts[weighted(top)];
```

Take the best three, square each score, and roll a weighted die
([Weighted choices](design-numbers.md#weighted-choices) shows the die). Squaring makes the gaps bigger: scores
of 0.103 and 0.101 become a near coin toss, but 0.2 against 0.1 becomes 4 to 1. The best usually wins, a
close second often does, a poor third hardly ever.

Is it worth it? The lab (see below) answers that with numbers rather than feelings. Five worlds, a hundred
days each, before and after setting `TOP` to 1:

| | TOP 3 (as shipped) | TOP 1 (always the best) |
|---|---|---|
| Average moffs | 23.6 | 13.5 |
| Starved, over 5 worlds | 20 | 68 |
| Friendships at the end | 404 | 136 |
| Berries left uneaten (average) | 29 | 46 |

Always taking the best starved three times as many moffs, *with more berries left on the bushes*. The robots
all walked to the same best bush, arrived to find it bare, and walked to the next best, together. A little
randomness spreads a crowd across the food. That is not obvious, and you would not guess it by watching
one moff.

### Interrupting, without interrupt code

A busy moff [reconsiders](open:terrarium/sim/brain.js?find=export%20function%20reconsider) every 30 ticks
using the very same scores. If something now beats its current action by `SWITCH` (1.6 times), it drops what
it is doing. So a starving moff leaves a game of tag because eating now outbids tag, and no rule anywhere
says "hunger interrupts play". `COMMIT` (a 25% bonus for the current action) and `SWITCH` together are
**hysteresis**: two different lines for starting and stopping, so a moff on the edge does not flicker
between two choices. Set both to 1.0 and moffs start two to five times as many actions a day, turning back
half way to every bush.

```demo title="A tiny utility AI"
// A creature with three needs and three things that each fill one.
// Every 20 frames it scores each thing and walks to the winner.
// Drag the things about with the mouse (or B moves the bush) and watch it think.
const REACH = 80;             // pixels at which a thing is worth half
const SPEED = 0.8;
const DRAIN = [0.0016, 0.001, 0.0013];         // food, rest, play
const things = [
  { name: "BUSH", x: 40, y: 60, need: 0, gives: 0.5, col: 7 },
  { name: "BED", x: 200, y: 60, need: 1, gives: 0.7, col: 10 },
  { name: "BALL", x: 120, y: 140, need: 2, gives: 0.5, col: 6 },
];
const me = { x: 120, y: 90, n: [0.6, 0.8, 0.5], goal: null, t: 0 };
let scores = [0, 0, 0], held = null;

function urgency(level) { return (1 - level) ** 2; }

function score(th) {
  const gain = min(th.gives, 1 - me.n[th.need]);          // capped at what is missing
  return urgency(me.n[th.need]) * gain / (1 + dist(me.x, me.y, th.x, th.y) / REACH);
}

function update() {
  const m = mouse();
  if (mbtnp()) held = things.find((th) => dist(m.x, m.y, th.x, th.y) < 10) || null;
  if (!mbtn()) held = null;
  if (held) { held.x = m.x; held.y = m.y; }
  if (btnp("b")) { things[0].x = 20 + rnd(200); things[0].y = 30 + rnd(120); }
  for (let i = 0; i < 3; i++) me.n[i] = max(0, me.n[i] - DRAIN[i]);
  if (++me.t % 20 === 0) {
    scores = things.map(score);
    me.goal = things[scores.indexOf(max(...scores))];
  }
  const g = me.goal;
  if (!g) return;
  const d = dist(me.x, me.y, g.x, g.y);
  if (d > 6) { me.x += (g.x - me.x) / d * SPEED; me.y += (g.y - me.y) / d * SPEED; }
  else me.n[g.need] = min(1, me.n[g.need] + 0.01);      // using it fills the need
}

function draw() {
  cls(1);
  things.forEach((th, i) => {
    circfill(th.x, th.y, 6, th.col);
    print(th.name + " " + scores[i].toFixed(3), th.x - 18, th.y + 9, th === me.goal ? 6 : 3);
  });
  circfill(me.x, me.y, 4, 2);
  if (me.goal) line(me.x, me.y, me.goal.x, me.goal.y, 15);
  ["FOOD", "REST", "PLAY"].forEach((n, i) => {
    print(n, 4, 4 + i * 7, 3);
    rectfill(26, 4 + i * 7, 40 * me.n[i], 4, things[i].col);
  });
  print("DRAG THINGS  B: MOVE BUSH", 120, 4, 3);
}
```

It always takes the top score: drag the bush and the bed to the same distance and watch it dither.

### The brain view: a debug overlay you ship

When a moff is selected, `brain.js` writes its reasoning into a small notebook every time it thinks (the
`jot()` function), and [the MIND page](open:terrarium/ui/brainview.js?find=export%20function%20drawMind) draws
it: six urgency bars, then the best seven options with their scores and the chance each had in the draw. It
began as a `log()` of the top three options and grew into a page because the question "why did it do
that?" came up every few minutes while tuning. If your game has a mind in it, build its brain view early.
It is cheaper than guessing.

## Actions: small lists of steps

Once chosen, an option becomes an **action**, which is a list of steps in `data/actions.json`:

```js
eat: { trait: 1, icon: 0, steps: [['go'], ['do', 'eat', 46], ['fx', 'takeFruit'], ['gain']] },
chat: { trait: 4, icon: 3, steps: [['go'], ['ask'], ['do', 'talk', 60], ['fx', 'bond'], ['gain']] },
```

Each step starts with a **verb**, and [the verbs](open:terrarium/sim/actions.js?find=const%20VERBS) are the only
code: `go` walks there, `ask` asks the other moff to join in (it may say no), `do` plays an animation for a
while, `fx` changes the world through a word in
[effects.js](open:terrarium/sim/effects.js?find=export%20const%20effects), `gain` collects the reward, and
`rest` sleeps until rested. Each tick the current step's verb either waits, moves on, or gives up. It is a
tiny state machine whose states are written as data.

Every way an action can end goes through one function, `endAction()`, which gives back the place at the
bush, climbs out of the burrow and lets go of the partner. Because there is exactly one exit, a moff can be
interrupted at any step (picked up by the hand, frightened, out-bid) without leaving a bush thinking it has
a visitor. When you add a verb, make it leave through the same door.

### Where stories come from

Here is a rule that is in no design document. When a moff arrives at a bush and the last berry has just
gone, it holds a small grudge against whoever is eating:

```js
function tooLate(m, o) {
  for (const other of world.moffs) {
    if (other !== m && other.act && other.act.o === o.id && other.act.using) {
      bump(m, other, -0.07);
```

That is all. But in a hungry winter two moffs who keep meeting at the same bush slowly fall out, the
chronicle says "Pobadle and Dot fell out", and from then on one teases the other. Nobody wrote a feud. This
is **emergent behaviour**: small rules meeting each other. You cannot design the stories directly, only the
rules they grow from, and then you watch.

Feelings themselves are one number per pair, from -1 to 1. [Friendship](open:terrarium/sim/social.js?find=export%20const%20FRIEND)
is a name for a number: two moffs are friends once both have drifted above 0.5, and stop being friends below
0.3, not 0.5. That gap is hysteresis again. Without it, a pair hovering at 0.5 would "become friends" and
"drift apart" in the chronicle every few minutes.

## Families: inheritance, mutation and names

A pair with a burrow, a full stomach and some peace lays an egg. Every line of
[canNest()](open:terrarium/sim/family.js?find=export%20function%20canNest) is a brake on the population: not in
winter, not at night, not hungry, not more than five young, not near a crowded burrow, not above 64 moffs.
Remove one in the lab and watch the numbers change.

Each child takes each of its six traits from [one parent or the other](open:terrarium/sim/family.js?find=export%20function%20inherit),
plus a small **mutation**:

```js
for (let i = 0; i < 6; i++) tr.push(clamp((chance(0.5) ? a.tr[i] : b.tr[i]) + bell() * tune.MUTATE, 0.02, 0.98));
```

`bell()` adds three random numbers, which bunch up in the middle: mostly small changes, now and then a big one.

The first version **blended** the parents instead: each trait halfway between mother and father. It sounds
fair, and it is a trap. Every child is more average than its parents, and after a few generations the
whole hollow had the same personality. Copying one parent keeps the variety, and mutation adds new variety.
Nothing says which traits are good; the hollow decides by who lives to have young. Try it:

```demo title="Blend or copy"
// 60 creatures, one trait each (0 to 1). Each generation, random pairs
// have two young each. A switches between BLEND (average the parents)
// and COPY (take one parent's number) plus a small MUTATION.
const MUTATE = 0.05;          // size of the random change
const N = 60;
let pop, gen, blend = true, t = 0;

function bell() { return (rnd(1) + rnd(1) + rnd(1)) * 2 / 3 - 1; }
function reset() { pop = []; for (let i = 0; i < N; i++) pop.push(rnd(1)); gen = 0; }
reset();

function nextGen() {
  const kids = [];
  while (kids.length < N) {
    const a = pick(pop), b = pick(pop);
    const v = blend ? (a + b) / 2 : (rnd(1) < 0.5 ? a : b);
    kids.push(clamp(v + bell() * MUTATE, 0, 1));
  }
  pop = kids; gen++;
}

function update() {
  if (btnp("a") || mbtnp()) { blend = !blend; reset(); }
  if (++t % 30 === 0) nextGen();
}

function draw() {
  cls(1);
  print((blend ? "BLEND" : "COPY ONE PARENT") + "   GENERATION " + gen, 4, 4, 2);
  print("A: SWITCH AND START AGAIN", 4, 12, 3);
  const bins = new Array(20).fill(0);
  for (const v of pop) bins[min(19, flr(v * 20))]++;
  for (let i = 0; i < 20; i++) { const h = min(120, bins[i] * 4); rectfill(20 + i * 10, 140 - h, 8, h, blend ? 4 : 7); }
  line(20, 141, 220, 141, 15);
  print("SHY", 20, 146, 3); print("BRAVE", 200, 146, 3);
  let mean = 0, spread = 0;
  for (const v of pop) mean += v / N;
  for (const v of pop) spread += abs(v - mean) / N;
  print("VARIETY " + spread.toFixed(3), 150, 24, 6);
}
```

Names are built the same way, from scraps. [makeName()](open:terrarium/sim/names.js?find=export%20function%20makeName)
takes a start, sometimes a middle and an end from `data/syllables.json`: 22 starts, 10 middles and 14 ends
give over 3,000 names from 46 scraps of sound. A child often keeps one syllable of a parent's name, so
families sound related: Wimlo and Wimkin, children of Wimsh. The player's name-maker in the menu uses the
same three dials, because the console has no keyboard for typing.

## The ecosystem

### Growth and carrying capacity

Clover is the bottom of the food chain. Each cell holds a number from 0 to 250, and it grows by the
**logistic** rule, the most useful sum in ecology
([see it in plants.js](open:terrarium/sim/plants.js?find=export%20function%20growClover)):

```js
const g = tune.CLOVER_RATE * season * wet * v * (1 - v / cap);
```

Read it as two parts. `v` says a little clover grows slowly, because there is not much to grow from.
`(1 - v / cap)` says a cell near its limit grows slowly too, because there is no room left. In between it
grows fastest, which gives the S-shaped curve you see in the demo. `cap` is the **carrying capacity**: what
the ground can hold, by terrain (`CLOVER_CAP = [0, 40, 250, 170, 20]` for water, sand, grass, moss, rock).

Worked through for grass with `CLOVER_RATE` 0.012 in spring (season 1, dry ground):

| v | v (1 - v / 250) | growth per visit |
|---|---|---|
| 10 | 9.6 | 0.12 |
| 125 | 62.5 | 0.75 |
| 240 | 9.6 | 0.12 |

Cells hold whole numbers, so a growth of 0.75 is added as a 75% chance of one more. That one line keeps
small growth from rounding down to nothing forever.

```demo title="Logistic growth"
// Clover in 40 cells, each growing by the logistic rule:
//   growth = RATE * amount * (1 - amount / CAP)
// A: a hungry beetle eats half of every cell. Watch the S-shaped regrowth.
const RATE = 0.03;            // growth per frame at its fastest
const CAP = 100;              // the carrying capacity: the most a cell can hold
const cells = [];
for (let i = 0; i < 40; i++) cells.push(1 + rnd(4));
const history = [];

function update() {
  if (btnp("a") || mbtnp()) for (let i = 0; i < 40; i++) cells[i] *= 0.5;
  if (btnp("b")) for (let i = 0; i < 40; i++) cells[i] = 1;
  for (let i = 0; i < 40; i++) cells[i] += RATE * cells[i] * (1 - cells[i] / CAP);
  let total = 0;
  for (const c of cells) total += c;
  history.push(total / 40);
  if (history.length > 220) history.shift();
}

function draw() {
  cls(1);
  print("A: EAT HALF   B: START BARE", 4, 4, 3);
  for (let i = 0; i < 40; i++) {
    const h = cells[i] / CAP * 40;
    rectfill(10 + i * 5.5, 56 - h, 4, h, 7);
  }
  line(10, 15, 230, 15, 15);
  print("CAP", 208, 8, 15);
  rect(10, 66, 222, 86, 15);
  for (let x = 1; x < history.length; x++) {
    line(10 + x, 150 - history[x - 1] / CAP * 82, 11 + x, 150 - history[x] / CAP * 82, 6);
  }
  print("AVERAGE OVER TIME", 14, 70, 3);
}
```

Notice that eating half of a full field barely slows it: the regrowth is fastest at half full. That is why
grazing a meadow down to half is sustainable and grazing it bare is not.

Bare ground is seeded from a lush neighbour, so clover **spreads**. Bushes fruit by chance, drop seeds when
heavy with berries, and die of old age after two weeks or so, so the groves wander about the map. One
debugging story lives here. With a crowd of hungry moffs, every berry was eaten before a bush was heavy
enough to seed, so no new bushes grew, and after a month the old ones had died and the hollow starved. Only
a long run shows a slide that slow. The fix is in
[effects.js](open:terrarium/sim/effects.js?find=SEED_CARRY): now and then a moff that eats a berry carries a
seed off and drops it. Moffs plant the bushes they eat from, as real animals do.

### A food chain of three levels

| Level | Who | Eats | Held back by |
|---|---|---|---|
| 1 | clover, berries | sun and rain | carrying capacity, seasons |
| 2 | snibs, moffs | clover; berries and clover | food, winter, hooms |
| 3 | hooms | snibs (and, if starving, a nip at a lone moff) | snibs |

Snibs split in two after enough meals, so with plenty of clover they multiply fast. Hooms gain a day of
fat for every five snibs, raise a young one when fat, and leave when starving. A new hoom flies in when
there are many snibs and an empty sky.

This gives the oldest pattern in ecology, the **predator-prey cycle**: snibs boom, so hooms boom; hooms eat
the snibs down, so hooms starve and leave; with few hunters the snibs boom again. Open the menu's GRAPHS
page after a few days: the green and purple lines chase each other. Here are the same two equations on
their own, simplified:

```demo title="Predator and prey"
// Beetles and the gliders that eat them, as two numbers.
// Beetles grow toward what the clover can feed (CLOVER); gliders grow
// by catching beetles and slowly die without them.
// L and R change how much clover there is. A starts again.
let CLOVER = 60;              // the carrying capacity for beetles
const GROW = 0.02;            // beetle growth per step, when there are few
const HUNT = 0.004;           // how easily a glider finds a beetle
const SLOW = 0.01;            // a full glider stops hunting so hard
const FEED = 0.3;             // gliders made per beetle eaten
const DIE = 0.01;             // gliders lost per step
let b, g, hist;

function reset() { b = 40; g = 4; hist = []; }
reset();

function update() {
  if (btnp("a") || mbtnp()) reset();
  if (btnp("r")) CLOVER = min(120, CLOVER + 10);
  if (btnp("l")) CLOVER = max(20, CLOVER - 10);
  for (let k = 0; k < 3; k++) {
    const caught = HUNT * b / (1 + SLOW * b) * g;     // a glider can only eat so fast
    b += GROW * b * (1 - b / CLOVER) - caught;
    g += FEED * caught - DIE * g;
    b = max(b, 0.5); g = max(g, 0.2);
  }
  hist.push([b, g]);
  if (hist.length > 228) hist.shift();
}

function draw() {
  cls(1);
  print("L/R CLOVER " + CLOVER + "    A: START AGAIN", 4, 4, 3);
  line(6, 150 - CLOVER, 234, 150 - CLOVER, 15);
  for (let x = 1; x < hist.length; x++) {
    line(5 + x, 150 - hist[x - 1][0], 6 + x, 150 - hist[x][0], 6);
    line(5 + x, 150 - hist[x - 1][1] * 3, 6 + x, 150 - hist[x][1] * 3, 11);
  }
  print("BEETLES " + flr(b), 4, 152, 6);
  print("GLIDERS " + flr(g) + " (DRAWN 3X TALL)", 90, 152, 11);
}
```

Press L until CLOVER is 30: the two lines settle down and stay level. Press R up to 80 or more: they swing
wildly, and the beetles nearly die out at the bottom of each swing. More food makes the world *less*
steady. Ecologists call this the **paradox of enrichment**, and you can see it in the game too: a summer of
lush clover is often followed by a crash.

What happens if you take the top level away? Setting `MAX` in `sim/hooms.js` to 0 and running the lab:
the snib average went from about 14 to 34, pressed against their own cap of 70 every summer, and they ate
the clover the moffs graze on. Take the middle level down instead (snib `MAX` to 20) and the hooms halve.
Every level holds up the one above it and holds down the one below.

### Resources that run out, and a safety net

Nothing in Moffhollow is unlimited: berries, clover, seed piles (six meals), toys (forty bounces), even the
player's energy. That is what makes the numbers rise and fall rather than climb forever. But a toy must
never leave you with nothing to watch, so there is one rule that is not nature at all:
[wanderersArrive()](open:terrarium/sim/family.js?find=export%20function%20wanderersArrive). If fewer than four
moffs are left at dawn, three strangers come over the hill. Call it what it is, a safety net, and keep it
out of the way: in the five 100-day worlds of the tuning table it fired twice, both times in the same world.

## Space: the grid, flow fields and crowds

Sixty moffs each asking "who is within 100 pixels of me?" by checking every other moff is 3,600 distance
sums a tick. The [spatial grid](open:terrarium/sim/grid.js?find=export%20function%20near) drops every moff
into a 32-pixel bucket once a tick, and a question only looks in the buckets around the asker. It is
rebuilt from nothing every tick, which is simpler than keeping it up to date and costs almost nothing.

Finding paths is the same kind of problem. Most moffs are walking to the same few places: the good bush,
the warm stone, home. So paths are stored the other way round. A **flow field** belongs to a
**destination**: one number per cell saying "from here, step this way", made by one breadth-first flood
outward from the target ([build() in paths.js](open:terrarium/sim/paths.js?find=function%20build)). After
that, any number of moffs anywhere follow it for the price of one lookup each. The last forty fields are
kept in a cache. [One flood, many chasers](design-paths.md#one-flood-many-chasers) explains the flood itself.

A small push away from anyone closer than nine pixels (**separation**, see [Crowds](design-paths.md#crowds))
stops a crowd at one bush melting into a single moff.

## Time: the fixed step, speeds and slicing

### One tick at a time

The world only ever moves by calling [tick()](open:terrarium/sim/step.js?find=export%20function%20tick), and
each call moves it by exactly the same amount. The order inside it is the order things happen in:

```js
world.tick++;
tickClock();           // 1. what time is it? (everything below asks)
tickWeather();         // 2. the sky
rebuildGrid();         // 3. who is where (for "who is near me?")
growClover();          // 4. plants: a slice of the map
tendObjects();         //    and a slice of the things
updateMoffs();         // 5. the moffs: needs, thinking, acting, walking
```

Speed is never "bigger steps". [runWorld()](open:terrarium/scenes/play.js?find=export%20function%20runWorld)
runs *more* steps:

```js
view.acc += SPEEDS[view.speed] * TICKS_PER_FRAME;
let n = 0;
while (view.acc >= 1 && n < MAX_TICKS) { tick(); view.acc -= 1; n++; }
```

At 1x that is a third of a tick each frame (20 ticks a second). At 3x, one a frame. At 10x, three and a
third: three ticks on most frames, four on every third. The leftover fraction is kept in `view.acc`, and it
also says how far we are between two ticks, so creatures are drawn part of the way from where they were to
where they are. The world ticks 20 times a second but moves smoothly at 60.

Why not just make one step ten times bigger at 10x? Because a big step is a different world. A moff that
walks 13 pixels in one step can step over a corner of the pond. A need that drains in one gulp can skip
past the crisis line. Even a bouncing ball changes:

```demo title="A fixed step at three speeds"
// Two balls bounce under gravity, losing nothing at the floor.
// Left: a FIXED step, run 1, 3 or 10 times a frame.
// Right: ONE step per frame, made 1, 3 or 10 times bigger.
// A changes the speed. It was dropped from the line: can it ever go higher?
const GRAVITY = 0.05, FLOOR = 150, START = 40;
const SPEEDS = [1, 3, 10];
let speed = 0;
const fixed = { y: START, vy: 0, top: START }, big = { y: START, vy: 0, top: START };

function stepBall(b, dt) {
  const was = b.vy;
  b.vy += GRAVITY * dt;        // gravity changes the speed...
  b.y += b.vy * dt;            // ...and the speed changes the height
  if (b.y > FLOOR) { b.y = FLOOR - (b.y - FLOOR); b.vy = -abs(b.vy); }
  if (was < 0 && b.vy >= 0) b.top = min(b.top, b.y);     // the highest it has ever bounced
}

function update() {
  if (btnp("a") || mbtnp()) {
    speed = (speed + 1) % 3;
    for (const b of [fixed, big]) { b.y = START; b.vy = 0; b.top = START; }
  }
  const n = SPEEDS[speed];
  for (let i = 0; i < n; i++) stepBall(fixed, 1);     // n small, equal steps
  stepBall(big, n);                                    // one step n times as big
}

function draw() {
  cls(1);
  print("A OR CLICK: SPEED " + SPEEDS[speed] + "X", 4, 4, 2);
  line(0, START, W, START, 15);
  line(0, FLOOR + 4, W, FLOOR + 4, 15);
  [fixed, big].forEach((b, s) => {
    const x = s ? 180 : 60;
    print(s ? "BIGGER STEP" : "FIXED STEP", x - 22, 16, s ? 4 : 7);
    print("HIGHEST " + flr(FLOOR - b.top), x - 20, 26, 3);
    circfill(x, min(b.y, FLOOR), 4, s ? 4 : 7);
  });
}
```

At 10x the bigger-step ball bounces 25 pixels higher than it was dropped from: energy out of nowhere. The
fixed-step ball does at 10x exactly what it does at 1x, only faster. [Pause, and slow
motion](design-loop.md#pause-and-slow-motion) covers the simpler half of this idea.

`MAX_TICKS` (6) is a safety valve. If a frame is ever very slow, the game would owe more ticks next frame,
which makes that frame slow, which owes more ticks: a **spiral of death**. So no frame runs more than six,
and any debt beyond that is dropped. The world just runs a little slow for a moment.

### Time-slicing

Some work must happen every tick for every moff: getting hungrier and walking, because they must be smooth.
Thinking is dear, so [the moff loop](open:terrarium/sim/moffs.js?find=THINK_BUDGET) rations it:

- a moff with nothing to do thinks, but only `THINK_BUDGET` (4) of them per tick; the rest wait a tick,
  and nobody notices a twentieth of a second;
- a busy moff reconsiders once every 30 ticks, and each moff's turn falls on a different tick, decided by
  its id (`(tick + m.id * 7) % 30`);
- growing up and dying are checked for a sixteenth of the moffs each tick.

Plants are sliced too: `growClover()` visits 64 cells a tick and goes round the whole map every 24 ticks.
`tendObjects()` looks at one sixteenth of the things each tick. None of these need to be exact to the tick,
and slicing turns a cost that would spike (sixty moffs finishing breakfast together) into a flat one. The
lab scene slices the other way round: it runs 100 ticks a frame, so the console stays alive while it works.

With 64 moffs, measured in node on a laptop, a whole frame (simulation and drawing) costs:

| Speed | Ticks per frame | Average | Worst |
|---|---|---|---|
| paused | 0 | 0.52 ms | 0.8 ms |
| 1x | 1/3 | 0.59 ms | 1.1 ms |
| 3x | 1 | 0.62 ms | 2.2 ms |
| 10x | 3 1/3 | 0.91 ms | 2.6 ms |

Drawing costs about half a millisecond whatever the population, because only what is on screen is drawn
(see `view/drawworld.js`: **culling**, and **level of detail** for things off screen, which get no sprite,
no bubble and no sound but still live at full detail).

## Seeds, determinism and the save file

### Same seed, same world

The built-in `rnd()` is different every time, which is right for a sparkle and wrong for a world. The
simulation only ever uses the generator in [rng.js](open:terrarium/rng.js?find=export%20function%20rand), whose
whole state is one number, `world.rs`. So the whole future of the world is decided by one number, and
because `world.rs` lives *in* the world, saving the world saves the dice too.

The world grows from its seed in [worldgen.js](open:terrarium/sim/worldgen.js?find=function%20percentile).
Three sheets of smooth **value noise** are laid over the grid: height, damp and stoniness. Low ground is
water, its rim is sand, stony ground is rock, damp ground is moss. The trick that makes every seed a good
world: the lines are not fixed numbers but **percentiles**. "The lowest 13% of cells are water" gives every
world a pond and never an ocean, whatever the noise did.

[Seeds: random, but the same every time](design-numbers.md#seeds-random-but-the-same-every-time) and
[Letting the computer build](design-worlds.md#letting-the-computer-build) go further.

### A fingerprint for the whole world

Because everything the simulation knows is inside one object, saving is nearly one line:
[pack()](open:terrarium/sim/saveload.js?find=export%20function%20pack) turns `world` into JSON, with the two big
grids packed into strings of hex first. A five-day-old world saves to about 32 KB.

The same text makes a **fingerprint**. [worldHash()](open:terrarium/sim/saveload.js?find=export%20function%20worldHash)
runs the FNV-1a sum over it: a number that changes if anything at all in the world changes. Two worlds with
the same hash are, as near as makes no difference, the same world. That one function makes three tests
possible:

| Test | How | Result |
|---|---|---|
| Determinism | same seed, same 30 tool uses at the same ticks, twice | same hash |
| Determinism through the console | boot the whole game twice, press the same buttons for 3,000 frames | same hash |
| Save and load | save; run 3,000 ticks; hash. Load; run 3,000 ticks; hash | same hash |

### The bug the fingerprint found

The second test failed. Two runs, the same button presses, different hashes, every time, and always the
same two different hashes. A difference that repeats is a clue: something was being remembered between the
two runs that should not have been.

The game was booted twice in one node process, so anything outside `world` survived from the first run.
The suspects were the caches: things worked out *from* the world and kept for speed. The flow-field cache
in `paths.js` remembers which terrain version its fields were built for, and throws them away when
`world.tver` changes. But every new world starts at `tver` 1. A second world with the same version number
happily reused the first world's arrows, and moffs set off along paths drawn for a different map. In the
real game it happened whenever you made a new world or loaded a save without restarting: moffs would
sometimes walk into a bank and give up.

The fix is [forgetFields()](open:terrarium/sim/paths.js?find=export%20function%20forgetFields), called by
`newWorld()` and `unpack()`, next to the `forgetRegions()` that the region labels already had. The lesson
is general: **a cache keyed on a counter is only as good as the counter**. And without a hash test this bug
would have shown up as "moffs are a bit dim sometimes", which nobody would ever have tracked down.

## Tuning: the lab

You cannot tell whether a number is right by watching one world for a minute. Is the hollow growing,
steady, or slowly dying? So the simulation is run with the screen off, many worlds at a time, and boiled
down to a table. The game has a small version built in, [the lab scene](open:terrarium/scenes/lab.js?find=PER_FRAME):
four worlds, a year each.

For real tuning it was run outside the console, in node, where a hundred days take a few seconds. The
script boots the project's `sim/` files without any drawing (the same way the tests do), runs each seed,
counts things eight times a day, and prints one row per world. Its heart, simplified:

```js
for (const seed of seeds) {
  newWorld(seed);
  for (let d = 0; d < days; d++) {
    for (let q = 0; q < 8; q++) {
      run(DAY / 8);
      const p = world.moffs.length;
      lo = min(lo, p); hi = max(hi, p); sum += p; n++;
    }
  }
  print(seed, lo, sum / n, hi, world.moffs.length, world.count.born, world.count.died, ...);
}
```

It takes `name=value` pairs on the command line and sets them in the `tune` blocks before running (every
file with numbers worth tuning exports one: `brain.tune`, `family.tune`, `plants.tune`...). Change one
number, run five seeds, compare the rows. Always five seeds: one world is a story, five is a trend.

Here is the as-shipped game over 200 days on five seeds, the test the game must pass:

| Seed | Moffs: min / avg / max / end | Born | Died | Snibs | Hooms | ms per tick |
|---|---|---|---|---|---|---|
| 1 | 4 / 13 / 26 / 8 | 62 | 64 | 12 | 1.6 | 0.029 |
| 2 | 6 / 26 / 43 / 38 | 142 | 114 | 12 | 1.5 | 0.046 |
| 3 | 10 / 45 / 64 / 56 | 241 | 195 | 13 | 1.5 | 0.074 |
| 4 | 0 / 10 / 21 / 7 | 61 | 73 | 14 | 1.5 | 0.026 |
| 5 | 10 / 48 / 64 / 56 | 252 | 206 | 19 | 1.5 | 0.078 |

Every world is alive after 200 days. Seed 4 fell to nothing once and was rescued by wanderers; seeds 3 and 5
pressed against the cap of 64. A good table for a toy is one where every row is different and none is
empty. The `ms per tick` column grows with the population, which is the cost of sixty brains, and stays
far below the 16 ms a frame allows.

Some numbers to know, and what happens when you move them:

| Number | Where | As shipped | Lower | Higher |
|---|---|---|---|---|
| `REACH` | `brain.tune` | 150 | moffs stay near home, crowd the nearest bush | they trek across the map for a slightly better berry |
| `COMMIT` / `SWITCH` | `brain.tune` | 1.25 / 1.6 | dithering, turning back halfway | stubborn: a starving moff finishes its game of tag |
| `TOP` | `brain.tune` | 3 | robots, crowds, starving | random, dreamy, unreadable |
| `CLOVER_RATE` | `plants.tune` | 0.012 | snibs crash, then moffs | snib booms, then hoom booms |
| `CRISIS` | `needs.tune` | 0.12 | needless deaths | moffs panic about food at half full |

## The player's hand

You are a hand, not a person in the world. Everything the hand does goes through
[usePower()](open:terrarium/sim/powers.js?find=export%20function%20usePower), and every power returns true
only if it did something, so energy is only spent on a use that worked. `hand.js` decides what was clicked
and what it costs; `powers.js` decides what it does. That split means the tests use every tool by calling
`usePower()` directly, and the twenty tools are tested by the real pointer too.

Some tools are about the world (plant a bush, sow clover, paint water, call rain, a gust that scatters
seeds) and some are about one moff. The most interesting are **pet** and **scold**. They do not command
anything. A pet nudges whichever trait the moff is showing *right now* up a little; a scold nudges it down:

```js
pet(x, y, m) {
  const tr = actTrait(m);
  if (tr >= 0) m.tr[tr] = min(0.98, m.tr[tr] + 0.04);
```

Pet a moff while it is poking the Hum and it becomes a little braver; scold one while it teases and it
becomes a little less bold. Its children inherit the result. This is **designing a toy rather than a
game**: no goal, a few verbs with honest effects, and a world that answers back. The book of discoveries
gives light direction (it only ever notices, never asks), and a wish that comes true makes the hand a
little stronger.

Mouse first, with a full alternative: the D-pad drives a cursor that stands in for the mouse
([input.js](open:terrarium/input.js?find=export%20function%20readInput)), it speeds up as you hold it, and
pushing it against the edge scrolls the world. Whichever device was used last decides the hints on screen.
See [Input as intent](design-loop.md#input-as-intent).

## The window: night without redrawing

The screen stores colour *numbers*, so `setpal()` recolours everything drawn with a number at once.
[applyAmbient()](open:terrarium/view/ambient.js?find=export%20function%20applyAmbient) rebuilds the world's
palettes from their drawn colours whenever the light changes by a twentieth: tinted for the season, then
blended toward moonlight blue. The interface and the thought bubbles keep their colours and glow at night.

## Debugging a world you cannot see all of

A simulation hides its bugs. A crash is easy; the hard ones are "the hollow feels a bit dead after a week".
The tools that found the real problems in this game:

- **The brain view.** Nearly every "why is it doing that?" is answered by clicking the moff, turning to
  MIND, and reading the scores. Try it on the night-time rule: without it, moffs went to sleep one by one
  at random hours, because each had a slightly different rest level. The fix is one line in `urgency()`:
  at night, rest counts as no more than half full, so the whole hollow feels sleepy together. Select a moff
  at dusk and watch REST jump up its list of urgencies.
- **`watch()`.** Put `watch("thinks", load_.thinks)` and `watch("waits", load_.waits)` in the play scene's
  update to see the thinking budget at work. If `waits` climbs every tick, the budget is too small.
- **Pause and Step.** Press **Pause** under the screen, then **Step** to move one frame at a time. At 1x a
  tick happens every third frame, so you can watch a single tick: a `go` step become a `do` step, a berry
  count drop by one. It is the best way to check the order of things in `tick()`.
- **Live editing.** Every `tune` block is a `const` object, and live editing keeps such an object but takes
  a changed number in it ([What the game keeps](code-editor.md#what-the-game-keeps)). So you can hold Alt
  and drag `REACH` while the world runs and watch the moffs widen their wanderings.
- **Screenshots of every screen.** The first title screen was dark blue: it ran 900 ticks (three quarters
  of a day: night) before anyone looked. It now runs 240.
- **The headless run.** The first 6,000-frame run of the whole game crashed on frame 396 with "undefined is
  not iterable" in `scenes/howto.js`: the last page of How to Play moved the page number past the end, and
  `draw()` ran once more before the scene changed. The error named the file and line.

See also [Live editing](code-editor.md#live-editing) and [Debugging helpers](code-editor.md#debugging-helpers).

## Things to try

Each of these was done to a copy of the game and run before being written down. Start at the top.

### 1. Make the moffs into robots

In `sim/brain.js`, change `TOP: 3` to `TOP: 1`. Run it at 10x for a few days and open GRAPHS. You should
see fewer moffs and more berries left on bushes than before; the lab table above says why.

### 2. Take away the commitment

Set `COMMIT: 1.0` and `SWITCH: 1.0` in the same block and watch a moff's MIND page. Moffs started two to
five times as many actions a day (17 to 26 became 32 to 99). Find the values where the dithering stops.

### 3. A new smart object: a honeycomb

Add a row to `data/objects.json`, reusing the seed pile's picture for now:

```js
{ "id": "honey", "name": "honeycomb", "tile": 114, "life": 4, "uses": 8, "offers": [{ "act": "snack", "gives": { "food": 0.5, "play": 0.1 }, "cap": 3 }] },
```

Then put six in every new world, in `sim/worldgen.js` next to the flowers:
`scatter('honey', 6, [TERR.MOSS, TERR.GRASS]);`. No moff code changes, and on the first day moffs are
already snacking on them. Hint: to let the player place them too, add a tool row to `data/tools.json` and a
line `honey: (x, y) => put('honey', x, y),` to `powers` in `sim/powers.js`. The bar has room for exactly
20 tools, so swap one out (this last part is left for you; the rest was tested).

### 4. A new discovery

Add `{ "id": "crowd", "name": "A crowd", "text": "Eight moffs in one spot.", "test": "crowd" }` to the
discoveries in `data/book.json`. Then teach `sim/book.js` the word: import `countNear` from `./grid.js` and
add `crowd: () => world.moffs.some((m) => countNear(m.x, m.y, 40) >= 8),` to `TESTS`. In three test worlds it
was found on days 1, 11 and 12.

### 5. A new action: singing at dusk

This needs one row of data, one option and one effect word.

- In `data/actions.json`: `"sing": { "trait": 2, "icon": 4, "steps": [["do", "talk", 60], ["fx", "sing"], ["gain"]] },`
- In `sim/options.js`, a gain list `const SING = G(0, 0, 0, 0.15, 0.1, 0.15);` and, next to `nap`,
  `if (now.light < 0.6 && now.light > 0.2) opt(out, 'sing', 'sing', 0, 0, m.x, m.y, SING, 1);`
- In `sim/effects.js`, a word that cheers up everyone near:
  `sing(m) { for (const n of near(m.x, m.y, 50, around)) if (n !== m) n.n[N.COMPANY] = min(1, n.n[N.COMPANY] + 0.05); emit('sing', m.x, m.y); },`

`emit('sing')` already has a sound and a puff in `view/fx.js`. Seven to ten songs were sung in three days.
Add `sing: 'SINGING'` to `DOING` in `ui/inspector.js` so the inspector has words for it.

### 6. Shake the food chain

In `sim/snibs.js` set `MAX: 70` to `MAX: 20`. Run the lab, or watch GRAPHS for a couple of weeks. The
hooms, with less to eat, fell from about 1.5 to under 1 on average. Then set `MAX` in `sim/hooms.js` to 0
and watch the snibs fill their cap every summer.

### 7. A new line on the graph: hatchings

Add `born: []` to `hist` in `newWorld()` (in `sim/worldgen.js`). In `sim/stats.js`, inside `sample()`, count
the hatchings since the last sample:

```js
push(h.born, world.count.born - (world.lastBorn || 0));
world.lastBorn = world.count.born;
```

and add `['born', 'HATCHED', C.PINK]` to `SERIES` in `ui/graph.js`. The pink spikes come in spring and
summer, and never in Frost. (A world saved before this change has no `hist.born`; start a new one.)

## How I would take this further

- **A fourth link: moffs that catch snibs.** When a moff is hungry, offer a `catch` option aimed at the
  nearest snib, chase it the way `go` chases a moff, and remove it on arrival. What happens to the hooms
  when moffs compete for their prey?
- **Run the lab on every change.** A test that fails when the average population over five seeds moves by
  more than a quarter would catch tuning mistakes the moment they are made.

## What I would do differently

- **Write the hash test on day one.** The stale-cache bug would have been caught the day the cache was
  written, instead of near the end.
- **Ids for every creature.** Moffs and hooms have ids but snibs do not, which is why nothing can chase a
  particular snib (the fourth link above is harder than it should be). Give every creature an id from the start.

## What to read next

[Enemies and other minds](design-brains.md), [Sight, paths and crowds](design-paths.md), [Blending, chance
and grids](design-numbers.md), [The loop](design-loop.md), [Saving](design-worlds.md#saving) and [the gliding
camera](design-camera.md#locked-or-smooth).
