# Hollowlight: the manual

Hollowlight is the biggest example game that comes with Retronium Advance. You are a small lamplighter going
**down** a sunken clocktower, one room at a time, firing sparks at the things that moved in. Every run builds a
new tower from a seed, the items you find stack and combine, and there are four floors with a boss on each.

Open it from **Project ▾ → Example games → Hollowlight**. If you want to know how it is *built*, read
[the tutorial](tutorial-hollowlight.md). This page is about how it *plays*: every control, item, synergy,
creature and boss, with the numbers taken straight from the game's data files.

## How to play

The game works with a keyboard, a gamepad or the mouse. You never need the mouse; it is one more way to aim.

| Do this | Console button | Keyboard | Mouse |
|---|---|---|---|
| Walk | D-pad | arrow keys | (arrow keys) |
| Fire sparks | hold A | hold Z | hold the left button |
| Dodge roll | B | X | right button |
| Use your active item | L | A | |
| Drop a sparkpot | R | S | |
| Pause: items, numbers, synergies | START | Enter | |
| Big map | SELECT | Shift | |

A gamepad uses the same console buttons. The screens in the game always show the key or button for whatever
you touched last.

**Aiming.** With the keyboard or a gamepad you do not aim at all: hold fire and sparks fly at the nearest
creature (a small white bracket marks which one). Move the mouse over the screen and the game switches to
mouse aiming: a crosshair appears and sparks fly at the pointer while the left button is held. Press the
fire key again and it switches back.

**The dodge roll.** A roll lasts 14 frames, is faster than walking, and nothing can hurt you for 17 frames
from its start. You roll the way you are facing. You can roll again after 38 frames. A roll pressed a moment
too early is remembered for 8 frames, so it still happens.

**Hearts.** You start with 5 hearts and can hold at most 8. Every hit costs one heart, whatever hit you, and
then you blink and are safe for a second. On your last heart you hear a heartbeat.

**Sparkpots.** You start with 2. A sparkpot sits for most of a second and then goes off: big damage in a
circle, and it wipes creature shots caught in the blast. Blasts ignore the Tin Warden's lid.

**Doors.** When you walk into a room with creatures in it the doors shut. They open when the last creature
pops. The door to the boss looks different from the others.

**Pickups.** Coins, hearts and sparkpots fly to you when you are close, and from anywhere once the room is
clear. A heart stays on the floor if you are already full, and waits there if you come back.

**Reading the room.** Three warnings are used everywhere, and nothing attacks without one:

- A creature that **glows orange** is about to attack.
- A **red circle** on the floor is where something is about to land. Step out of it.
- A **dotted line** is the path of a charge, and a thin red line is where a clock hand will strike.

Creature shots are always pink, slow enough to walk around, and only come from things that are on the screen.

## A run, start to finish

A run is four floors. You win by popping the boss of the fourth.

| Floor | Name | Rooms grown | Fights | Extra room | Boss | Creature health | Shot speed |
|---|---|---|---|---|---|---|---|
| 1 | The Bell Loft | 7 | 6 | shop | The Grand Cuckoo | x1 | x1 |
| 2 | The Gearworks | 8 | 7 | shrine | The Wax Regent | x1.35 | x1.08 |
| 3 | The Pendulum Vault | 9 | 8 | shop | The Escapement | x1.75 | x1.15 |
| 4 | The Hollow Hour | 4 | 3 | shrine | The Hollow Hour | x2.1 | x1.2 |

"Rooms grown" counts the start room and the fighting rooms. Every floor then adds three dead-end rooms: the
boss room, a treasure room and the extra room. So floor 1 has 10 rooms and floor 4 has 7.

- **Start room.** Empty. Catch your breath.
- **Fighting rooms.** One group of creatures from that floor's list (below). About three in ten drop a heart, a sparkpot or a coin when cleared.
- **Treasure room** (yellow on the map). One free item on a pedestal.
- **Shop** (green, floors 1 and 3). Two items at 10 coins each on floor 1 and 14 on floor 3, a heart for 4 and a sparkpot for 3. Walk into a thing to buy it.
- **Shrine** (blue, floors 2 and 4). Two items; take one and the other fades. It costs one heart of health, unless you are on your last heart, when it is free.
- **Boss room** (red). Always hangs off the room furthest from the start. The boss drops 12 coins and a heart, and then two items appear (take one) with the stairs down. After the fourth boss there are no stairs: you have won.

You never find the same item twice in one run, and an item you were offered and left behind does not come
back on that floor.

**The map.** The small map in the corner shows rooms you have visited and outlines of their neighbours.
SELECT opens a big one with a key to the colours.

**The seed.** Every run has a seed number, shown on the pause screen and on the summary. The seed decides the
shape of every floor, what is in every room and which items are offered. On the title screen press L or R to
play the last seed again; on the summary screen press B.

**Dying** shows a summary (floor reached, rooms cleared, creatures popped, time, the seed, what you carried)
and one button starts a new run. The title screen remembers your best floor, runs, wins and every item you
have ever held.

## Items

There are 34 items: 30 that work all the time and 4 that you use with L.

Items are **added up**, not switched on. A spark carries every trick you hold at once: with Needle Spark,
Rubber Ember and Tinderbox, each spark pierces, bounces *and* sets things alight. Effects that make sparks
(rings on a kill, on a roll, on being hurt) make ordinary sparks, so they carry all your tricks too.

The last column is what the item does to the numbers. "x" means multiply. *Time between volleys* is in
frames, so a smaller number is faster. You begin with damage 3, 15 frames between volleys, and one spark.

| Item | Tags | In the game's words | Numbers |
|---|---|---|---|
| Brass Nib | spark | Sparks hit harder. | damage +1 |
| Long Wick | spark | Sparks fly further and faster. | range x1.4; spark speed x1.15 |
| Quick Flint | rapid | Fire much faster, each spark a little weaker. | time between volleys x0.62; damage x0.75 |
| Fat Candle | big | Big, slow, heavy sparks that shove. | spark size +2; shove +0.6; damage x1.7; spark speed x0.78; time between volleys x1.2 |
| Needle Spark | pierce | Sparks pass through two creatures. | pierce +2 |
| Rubber Ember | bounce | Sparks bounce off walls twice. | bounces +2; range x1.25 |
| Forked Taper | multi | One more spark in every volley. | sparks per volley +1; damage x0.85 |
| Splitting Seed | split | A spark that lands bursts into two smaller ones. | split +2 |
| Moth Compass | homing | Sparks curve toward creatures. | homing +0.07 |
| Tinderbox | fire | Sparks set creatures alight. | burn +3 |
| Frost Pane | ice | Sparks chill. Enough chill freezes solid. | chill +1 |
| Copper Thread | volt | A hit arcs to two creatures nearby. | arcs +2 |
| Homesick Coal | return | Sparks fly back to you and can hit again. | return +1; damage x1.1 |
| Dripping Wax | trail | Sparks leave hot drips on the floor. | drips +1 |
| Halo Motes | orbit | Two motes circle you, burning what they touch and eating shots. | motes +2 |
| Pendulum Heart | heart | One more heart. | +1 heart container; heals 1 |
| Oiled Boots | dodge | Walk faster, roll again sooner. | walk speed x1.15; roll wait x0.7 |
| Cinder Cloak | dodge | Rolling throws a ring of sparks. | on dodge: ring of 6 sparks at 60% damage |
| Afterglow | dodge | After a roll you fire in a rush for a moment. | on dodge: a rush (wait between volleys x0.6, walk x1.15) for 100 frames |
| Bellows | kill | Creatures pop into a ring of sparks. | on kill: ring of 5 sparks at 50% damage |
| Gleaner's Purse | coin | More coins, pulled in from further away. | pickup reach +40; on kill: 35% extra coin |
| Ember Snack | kill, heart | Now and then a creature drops a heart. | on kill: 7% heart |
| Powder Keg | blast | Creatures blow up when they pop. | on kill: blast, radius 24, 120% damage |
| Vesper Bell | chime | Clearing a room mends a heart, or pays 2 coins if you are whole. | on clear: mend 1 heart (or 2 coins) |
| Glass Bell | ward | Clearing a room gives a shield that soaks one hit. | on clear: one-hit shield |
| Spite Thistle | hurt | Getting hurt bursts into sparks, and you stay safe longer. | safe frames after a hit +30; on hurt: ring of 10 sparks at 100% damage |
| Lucky Cog | crit | Some sparks hit for more than double. | crit chance +0.15 |
| Rear Lantern | multi | A spark also fires behind you. | rear sparks +1 |
| Bomb Satchel | blast | Three sparkpots now, bigger bangs, and sometimes a spare. | sparkpot size +8; sparkpot damage +10; +3 sparkpots; on clear: 30% spare sparkpot |
| Static Wool | volt | A hit sometimes stuns. | on hit: 12% stun for 45 frames |

A few things worth knowing:

- **Burn** does its damage every half second for three seconds. **Chill** slows a creature to about half speed; enough chill freezes it solid for nearly two seconds (big creatures need more; bosses only slow).
- **Pierce** lets a spark pass through that many creatures. **Split** throws two half-strength sparks from where a spark lands. **Arcs** jump from a hit creature to others within a few squares for half damage.
- **Motes** circle you, burn what they touch for 60% of your damage, and eat creature shots.
- **Drips** are small hot puddles. Flying creatures are above them.
- Sparks made by other effects are shorter-lived, and a ring made by a ring made by a ring stops there, so the screen never fills up for ever.

### Active items

You hold one at a time; picking up another replaces it. It arrives charged, and recharges by clearing rooms.
The charge is drawn as small pips next to its picture at the top of the screen.

| Item | Use | Recharge |
|---|---|---|
| Pocket Sun | scorch every creature and wipe their shots. | 3 rooms |
| Windup Key | everything but you runs slow for four seconds. | 3 rooms |
| Tin Kettle | a cup of tea mends one heart. | 4 rooms |
| Moth Jar | six moths chase down creatures. | 2 rooms |

## Synergies

Most combining needs no rule at all: it falls out of the adding-up. On top of that there are 9 named
**synergies**. Each needs two *tags*. Hold any item with the first tag and any item with the second, and the
synergy switches on with a blue banner. The pause screen lists the ones you have.

| Synergy | Needs | What it does | Items that carry those tags |
|---|---|---|---|
| Steam Burst | fire + ice | A creature both burning and chilled bursts into scalding steam. | Tinderbox **with** Frost Pane |
| Wildfire | fire + blast | Burning creatures explode when they pop, and the blast spreads the fire. | Tinderbox **with** Powder Keg or Bomb Satchel |
| Shatter | ice + big | Hitting a frozen creature does triple damage and throws six ice shards. | Frost Pane **with** Fat Candle |
| Storm Halo | orbit + volt | Your motes zap the nearest creature again and again. | Halo Motes **with** Copper Thread or Static Wool |
| Pinball | bounce + pierce | Every bounce makes a spark stronger and lets it pierce afresh. | Rubber Ember **with** Needle Spark |
| Swarm | homing + split | Split sparks keep their full strength and hunt hard. | Moth Compass **with** Splitting Seed |
| Comet | return + trail | Returning sparks drip twice as much, and catching one starts a rush. | Homesick Coal **with** Dripping Wax |
| Clockwork Volley | rapid + multi | Every fifth volley also fires a ring of eight. | Quick Flint **with** Forked Taper or Rear Lantern |
| Bell Choir | chime + ward | When your shield breaks it rings: a wave of sparks, and every creature is stunned. | Vesper Bell **with** Glass Bell |

The details, for the curious:

- **Steam Burst**: the burn and the chill are both used up, in a blast of twice your damage plus 4.
- **Wildfire**: the blast is 1.5 times your damage and sets alight whatever it reaches, which can then pop and blast in turn.
- **Shatter**: the triple damage is for sparks, and uses up the freeze. The six shards are sparks at half damage.
- **Storm Halo**: every three quarters of a second, a bolt for 80% of your damage. It carries burn and chill.
- **Pinball**: each bounce is +30% damage and a little more range.
- **Swarm**: split sparks do full damage instead of half, and home in.
- **Comet**: a returning spark drips every 4 frames instead of 8; catching it gives 40 frames of faster fire.
- **Clockwork Volley**: the ring of eight is at 60% damage.
- **Bell Choir**: the wave is 12 sparks at full damage; creatures are stunned for a second and a half (bosses, briefly).

## Creatures

There are 11 kinds. Health is for floor 1; multiply by the floor's number in the table above.
Touching any creature costs a heart, except while it is in the air.

| Creature | Kind | Health | Floors | The tell | How to beat it |
|---|---|---|---|---|---|
| Dustmote | chaser | 6 | 1, 2, 3 | Stops and squashes flat for a third of a second. | It then hops in a straight line. Step sideways, shoot it while it waddles. |
| Ratchet | charger | 14 | 1, 2, 3, 4 | Stops, shakes, and a dotted line shows where it will dash. | Get off the line. It is dizzy for a second after hitting a wall: that is your opening. |
| Candle Sentry | turret | 12 | 1, 2, 3, 4 | Its flame swells and glows orange for half a second. | It never moves. Fight from behind a pillar, or simply keep walking across its aim. |
| Gloop | splitter | 12 | 1, 2, 3, 4 | Squashes down before every hop. | It splits into two quick Glooplets. Pop it far from you, then mop up. |
| Tin Warden | shield-bearer | 18 | 2, 3, 4 | Lifts its lid and glows before a short bash. | Sparks ping off the lid. It turns slowly: roll past it and shoot its back, or use blasts, drips, motes and arcs, which ignore the lid. |
| Cuckoo Nest | spawner | 22 | 1, 2, 3, 4 | Rattles for most of a second before a Dustmote hops out. | Break the nest first. It keeps at most three Dustmotes out. |
| Blink Wisp | teleporter | 10 | 2, 3, 4 | A ring marks where it will appear; it glows, then fires four ways. | Stand diagonal to the ring (or straight on, every other time) and shoot it as it lands. |
| Sootpot | bomber | 12 | 2, 3, 4 | Puffs up, then a red circle shows where its ember will land. | Walk out of the circle. It backs away from you, so corner it. |
| Tick and Tock | orbiting pair | 10 | 3, 4 | Both bobs glow and pull in tight before swinging out wide. | Back off when they glow. Pop one and the other comes hopping at you alone. |
| Lampmoth | flyer | 7 | 1, 2, 3, 4 | Hovers still and glows before a fan of three shots. | It flies over pits. The fan is slow: slip between two shots. |
| Spring Jack | jumper | 12 | 2, 3, 4 | Crouches, then leaps: a red circle marks the landing. | Leave the circle and stand between the ring of shots it throws on landing. |

## Bosses

Each boss has a list of moves it goes through in order, with a rest between moves, and a harder list for each
later phase. When a phase changes, the boss roars and **all its shots are wiped**: use the breath.

| Boss | Floor | Health | The tells | How to beat it |
|---|---|---|---|---|
| The Grand Cuckoo | 1 | 230 | Crouches before a leap (a red circle marks the landing). Opens wide and glows before feather fans. | Leave the circle, then stand between the ring shots. Phase 2 calls Dustmotes and leaps twice. |
| The Wax Regent | 2 | 330 | Its flame flares before a spiral. Red circles mark lobbed wax. A dotted line marks its dash. | Walk WITH the spiral arms. In phase 2 the spiral reverses after a pause and it dashes, leaving hot wax. |
| The Escapement | 3 | 440 | The hammer arms glow and slow before they reverse. It glows before bursts, and a dotted line marks its roll. | Circle with the arms, or wait at the far sides where they cannot reach. Phase 2 adds rings with gaps. |
| The Hollow Hour | 4 | 600 | Thin red lines show where the clock hands will strike. Red circles are chimes. A ring marks where it will appear. | Step off the lines, keep walking through chimes, and slip through ring gaps. Three phases, each quicker. |

The first three bosses change phase at half health. The Hollow Hour has three phases.

## Who you meet where

Every fighting room picks one of these groups. Later floors bring new creatures and mix them.

### Floor 1: The Bell Loft

- 3 Dustmote
- 4 Dustmote
- 2 Dustmote, 1 Candle Sentry
- 2 Ratchet
- 2 Gloop
- 3 Lampmoth
- 2 Dustmote, 1 Ratchet
- 1 Cuckoo Nest, 1 Dustmote
- 2 Candle Sentry, 1 Lampmoth
- 1 Gloop, 2 Lampmoth

### Floor 2: The Gearworks

- 1 Tin Warden, 3 Dustmote
- 2 Sootpot, 2 Dustmote
- 2 Spring Jack, 2 Lampmoth
- 2 Blink Wisp, 1 Ratchet
- 3 Ratchet
- 1 Cuckoo Nest, 2 Candle Sentry
- 3 Gloop
- 2 Tin Warden, 2 Lampmoth
- 1 Sootpot, 1 Spring Jack, 1 Candle Sentry
- 1 Blink Wisp, 2 Gloop
- 4 Lampmoth, 1 Candle Sentry

### Floor 3: The Pendulum Vault

- 1 Tick and Tock pair, 3 Dustmote
- 2 Tick and Tock pairs
- 2 Tin Warden, 1 Sootpot
- 3 Blink Wisp
- 2 Spring Jack, 2 Ratchet
- 2 Cuckoo Nest, 2 Lampmoth
- 3 Candle Sentry, 1 Blink Wisp
- 3 Gloop, 1 Sootpot
- 1 Tick and Tock pair, 1 Blink Wisp, 2 Lampmoth
- 1 Tin Warden, 1 Spring Jack, 2 Candle Sentry
- 3 Ratchet, 2 Lampmoth

### Floor 4: The Hollow Hour

- 2 Tick and Tock pairs, 1 Blink Wisp
- 2 Tin Warden, 2 Candle Sentry
- 3 Spring Jack, 1 Sootpot
- 2 Blink Wisp, 2 Ratchet
- 2 Cuckoo Nest, 2 Gloop
- 1 Tick and Tock pair, 1 Tin Warden, 3 Lampmoth

## Room shapes

There are 16 room shapes, and each can turn up mirrored left-to-right or top-to-bottom: open, four posts, long tables, colonnade, moat, cross, corners, islands, zigzag, gear pit, pews, diamond, gateposts, pit corners, checker, bridges.
Pillars stop everything. Pits stop feet but not sparks, shots or anything that flies.

## Tips

- Keep moving sideways. Almost every shot in the game is aimed at where you *are*.
- Roll **through** a wall of shots, not away from it.
- The treasure room is free. Find it before the boss.
- Coins are only good in the shop, and floors 2 and 4 have none. Spend on floor 1 and 3.
- A heart left on the floor is a heart saved for later. Come back for it before the boss.
- Save a sparkpot for the Tin Warden, or for a boss's densest ring: the blast eats shots.
- Look at the pause screen after every item. The orange line shows your tricks, and the blue line your synergies.
- Two tags make a synergy, so an item you would skip can be worth taking for its tag alone.
