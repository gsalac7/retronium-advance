# Reedmarch: the manual

Reedmarch is the turn-based tactics game among the example games. Wren, a ferry-keeper's daughter, and a
village militia take six small battlefields back from Baron Osk's Tollmen. This page lists everything in
it: the controls, the rules, the units, the ground, the satchel and the six battles. To learn how it is
built, read [the tutorial](tutorial-skirmish.md).

## Controls

| Do this | Keyboard or gamepad | Mouse |
|---|---|---|
| Move the cursor | D-pad (hold it to repeat) | point at a square |
| Choose a unit, a square, a target | A | left click |
| Go back, or take a move back | B | right click |
| Hop to the next unit that can still move | L and R | the wheel |
| Open the camp menu | START | click an empty square |
| Show what the computer is thinking | SELECT | the camp menu's "AI scores" |
| Hurry the animations | hold A | hold the left button |
| Pause while the Tollmen move | START | |

Pointing at the edge of the screen with the mouse scrolls the battlefield.

## A turn

A turn has two halves. In yours, every unit may **walk once and then do one thing**: Attack, Mend (the
Herbalist), use something from the Satchel, Seize (Wren, on the gate), or Wait. A unit that has acted goes
grey. When everyone has acted, the Tollmen take their half. Then a new turn begins.

- **Undo.** After a walk, B (or a right click) puts the unit back where it was, as long as the walk did
  not show you anything new in the fog.
- **Rewind turn** in the camp menu puts the whole battle back to the start of this turn. The dice come
  back too, so the same moves roll the same numbers.
- **Auto turn** lets the militia play this turn by themselves, with the same computer brain the Tollmen
  use. B stops it.
- **Save and quit.** The game saves at the start of every one of your turns. Continue on the title screen
  brings you back to that moment.

## Fights

Before you strike, the **forecast** panel shows both sides' numbers. These are the rules it uses:

| Number | How it is worked out |
|---|---|
| Damage | STR + weapon might, minus DEF (RES against lamp-fire) and the ground's defence; at least 1 |
| Hit | 80 + 2 x SKL - 2 x their SPD - the ground's avoid; 5 to 100 |
| Critical | 2 x (SKL - their SPD), 0 to 30; a critical blow does double damage |
| Twice | a unit 4 or more SPD faster than the other strikes a second time |
| Counter | the defender strikes back if the attacker stands within its own range |

**The weapon triangle**: blade beats axe, axe beats pike, pike beats blade. The winner gets +15 to hit and
+1 damage, and the loser -15 and -1. The forecast shows a green up arrow or a red down arrow beside the damage.

**Strong against**: pikes do double weapon might against horses, bows against herons.

**Line of sight**: a walled square between two units blocks any attack from further than the next
square. Water, trees and hills do not block.

## Experience

Only your militia learn; the ferryman Odo and the Tollmen do not.

| Action | Experience |
|---|---|
| Beat a foe | 40 + 5 x (their level - yours), +30 for the Baron |
| Land a blow without beating them | 12 + 3 x (their level - yours) |
| Fight and land nothing | 1 |
| Mend a friend | 14 |

The amount is multiplied by the difficulty's experience rate and kept between 1 and 100. 100 experience
is a level. On a level-up each of the six numbers goes up by one with the chance its class's "growth"
says. Level 20 is the top.

A unit that falls is out of that battle only. If you win, everyone keeps what they learned.

## Difficulty

| | Foes' HP | Foes' hit | Rewinds | Experience |
|---|---|---|---|---|
| Gentle | -4 | -15 | 9 | x 1.3 |
| Fair | as made | as made | 3 | x 1 |
| Grim | +3 | +10 | 0 | x 0.9 |

A lost battle can be tried again at once, and nothing is lost. A new try throws new dice.

## The militia

| Name | Class | Joins in chapter | Starts at level |
|---|---|---|---|
| Wren (the leader: if she falls, the battle is lost) | Warden | 1 | 1 |
| Tam | Pikeman | 1 | 1 |
| Brill | Archer | 1 | 1 |
| Hobb | Woodcutter | 2 | 2 |
| Ione | Herbalist | 2 | 2 |
| Kes | Heron Rider | 3 | 3 |
| Dace | Rider | 4 | 4 |
| Marl | Lampwright | 4 | 4 |
| Burr | Knight | 5 | 5 |
| Sedge | Swordhand | 5 | 5 |

In chapter 3 the ferryman **Odo** walks with you. He cannot fight, and he walks himself when you choose
Auto turn.

## Classes

Base numbers at level 1. Growths are the chance in a hundred that a number goes up on a level-up.

| Class | Weapon | Range | Moves as | Move | HP | STR | SKL | SPD | DEF | RES |
|---|---|---|---|---|---|---|---|---|---|---|
| Warden | blade | 1 | foot | 5 | 23 | 5 | 7 | 8 | 4 | 3 |
| Pikeman | pike | 1 | foot | 4 | 25 | 6 | 5 | 5 | 6 | 1 |
| Woodcutter | axe | 1 | foot | 5 | 27 | 6 | 4 | 5 | 3 | 1 |
| Swordhand | blade | 1 | foot | 5 | 22 | 5 | 8 | 9 | 3 | 2 |
| Archer | bow | 2 | foot | 5 | 21 | 5 | 7 | 6 | 2 | 2 |
| Rider | blade | 1 | horse | 7 | 25 | 6 | 5 | 7 | 4 | 1 |
| Knight | pike | 1 | armour | 3 | 29 | 7 | 4 | 2 | 9 | 0 |
| Herbalist | staff (mends) | 1 | foot | 5 | 19 | 2 | 4 | 5 | 1 | 6 |
| Lampwright | lamp-fire (magic) | 1-2 | foot | 5 | 20 | 6 | 6 | 6 | 1 | 6 |
| Heron Rider | pike | 1 | fly | 7 | 22 | 5 | 6 | 8 | 3 | 4 |
| Ferryman | none | - | foot | 4 | 24 | 0 | 2 | 5 | 5 | 3 |
| Baron | axe (thrown) | 1-2 | armour | 4 | 37 | 8 | 7 | 5 | 7 | 4 |

A Herbalist mends a wounded friend on the next square by her STR + 6.

## The ground

The movement cost is what one step onto that square costs. "-" means it cannot go there.

| Ground | Foot | Horse | Armour | Fly | Defence | Avoid | Other |
|---|---|---|---|---|---|---|---|
| Grass | 1 | 1 | 1 | 1 | 0 | 0 | |
| Road, Bridge, Jetty | 0.75 | 0.75 | 0.75 | 1 | 0 | 0 | |
| Forest | 2 | 3 | 2 | 1 | 1 | 20 | |
| Hill | 2 | 3 | 3 | 1 | 2 | 10 | |
| Reeds | 2 | 2 | 3 | 1 | 0 | 15 | |
| Water | - | - | - | 1 | 0 | 0 | |
| Wall | - | - | - | - | 0 | 0 | blocks sight and arrows |
| Mill | 1 | 1 | 1 | 1 | 2 | 10 | mends 4 HP at the start of your turn |
| Gate | 1 | 1 | 1 | 1 | 2 | 10 | mends 3 HP at the start of your turn |

You can walk through your own units, but not through the Tollmen.

## The satchel

The satchel is shared by the whole militia. Using an item is the unit's action for the turn.

| Item | What it does |
|---|---|
| Poultice | mends 10 HP |
| Reed Brew | mends every HP |
| Whetstone | +2 STR until the battle ends |
| Heron Feather | +2 move until the battle ends |

You start with two Poultices. Each battle won puts more into the satchel.

## The six battles

| | Battle | To win | Turns | Fog | Into the satchel |
|---|---|---|---|---|---|
| 1 | The Ferry Road | beat every Tollman | 14 | no | 2 Poultice |
| 2 | Mill at Low Water | keep them off the mill until the turns run out | 6 | no | Poultice, Whetstone |
| 3 | Fog on the Fen | walk Odo to the jetty (he must end his move there) | 14 | yes | 2 Poultice, Heron Feather |
| 4 | The Tollbridge | Wren stands on the gate and Seizes it | 18 | no | Reed Brew, Poultice |
| 5 | The Burnt Granary | beat every Tollman; more ride in on turns 3 and 5 | 16 | no | Reed Brew, 2 Poultice |
| 6 | Osk's Keep | beat Baron Osk | 22 | no | |

In every battle, if Wren falls the battle is lost. In chapter 3 it is also lost if Odo falls, and in
chapter 2 if a Tollman ends their turn on the mill. Running out of turns loses every battle except the mill,
where it wins.

**Fog** (chapter 3): your units see 3 squares around them, the Heron Rider 5, and walls block sight.
Tollmen in the fog are not drawn and cannot be targeted. Walking into one you could not see stops you on
the square before it ("Ambush!"), and that unit's turn is over.

## How the Tollmen think

Every Tollman scores every square it could walk to and every attack it could make from there, and takes
the best. Each has a **temperament**, a row of weights in `data/ai.json`:

| Temperament | What it likes |
|---|---|
| hunter | walk at the nearest enemy and hit hard |
| sniper | the same, but keep out of reach and in cover |
| guard | stay near where it started |
| statue | never leave its post, but strike anyone who comes close |
| raider | make for the flag |
| stalker | go for Wren (or Odo) above everyone else |
| medic | stay near hurt friends, out of danger, and mend |

Your own units have temperaments too (leader, steady, sniper, medic, runner, seizer), used only by Auto turn.
Switch on **AI scores** to see the numbers on the map.
