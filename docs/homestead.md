# Puddlewick: the manual

Puddlewick is the example farm game: a small farm, a small town of five people, and four seasons of seven days.
This page lists what is in it, with the numbers taken straight from the game's data files.
[The tutorial](tutorial-homestead.md) explains how it is built.

Open it with **Project → Example games → Puddlewick**.

## How to play

| Do this | Console button | Keyboard | Mouse |
|---|---|---|---|
| Walk | D-pad | arrow keys | (arrow keys) |
| Use what is in your hand, talk, pick up | A | Z | click a square next to you |
| Choose from the hotbar | L, R | A, S | the wheel, or click a slot |
| Bag, recipes, log, people | B | X | right click |
| Menu: save, how to play, title | START | Enter | |

The white square shows which square you will touch, and the word above the hotbar says what will happen there.
Hold the button and walk to till, water, plant or harvest a whole row.

## A day

- A day runs from 6:00am to midnight and lasts about two minutes. The clock stops while a menu or a question is open.
- Sleep in your bed to end the day, or take a **long rest** of three days. Stay up past midnight and someone walks you home: it costs nothing.
- The game saves every morning, and whenever you choose **Save** in the menu.
- A season is 7 days; a year is 28. On the first morning of a new year the game shows a review of the year, then you carry on.

## The farm

- The **hoe** turns grass into soil, clears dry stalks (which gives hay) and lifts things you have put down.
- The **watering can** never runs dry. Wet soil is darker. A crop grows one step each night its soil is wet.
- **Rain** and **snow** water every tilled square in the morning. A **sprinkler** waters the 8 squares around it every morning.
- Seeds only grow in their own season. When the season changes, crops of the old season dry up.
- The **shipping bin** by your door sells what you put in it overnight, at 85% of the base price.

## Crops

"Nights" is how many watered nights from seed to the first harvest. A crop that regrows fruits again after one more watered night. "A season" is what one plot earns in a season, planted on the first morning, watered every night and replanted at once.

| Crop | Season | Seed | Nights | Regrows | Sells for | A season | Sold after |
|---|---|---|---|---|---|---|---|
| Radish | Spring | 8 | 2 | no | 20 | 36 |  |
| Sweet pea | Spring | 20 | 3 | yes | 13 | 32 |  |
| Strawberry | Spring | 36 | 4 | yes | 26 | 42 | the board note "Three radishes for my soup pot." |
| Tomato | Summer | 28 | 3 | yes | 22 | 60 |  |
| Corn | Summer | 30 | 4 | no | 70 | 40 |  |
| Melon | Summer | 50 | 5 | no | 120 | 70 | the board note "Three ears of corn for the hens." |
| Pumpkin | Autumn | 55 | 5 | no | 135 | 80 | the board note "Three sheaves of wheat. Running low!" |
| Carrot | Autumn | 12 | 2 | no | 30 | 54 |  |
| Wheat | Autumn | 18 | 3 | no | 46 | 56 |  |
| Frost kale | Winter | 20 | 3 | no | 48 | 56 |  |
| Winter leek | Winter | 32 | 4 | no | 82 | 50 |  |
| Snowberry | Winter | 38 | 4 | yes | 30 | 52 | the board note "Two bunches of kale." |

## Selling

- Each stall pays the base price for a thing the town has not had lately. Every one you sell takes 4% off its price (never below half). Overnight, half of that is forgotten.
- So ten radishes in one go fetch 20, 19, 18, 18, 17, 16, 15, 14, 14, 13 coins. Mix your basket.
- The bin pays a flat 85% of the base price, whatever you sold yesterday.

## Machines

| Machine | Takes | Gives | Time | Learn it from |
|---|---|---|---|---|
| Jam pot | any fruit (Strawberry, Tomato, Melon, Snowberry, Bilberry) | Jam (85 coins) | 6 hours | Oda at 2 hearts |
| Cheese press | Goat milk | Cheese (105 coins) | 8 hours | Hazel at 2 hearts |

Put a machine down on the farm, then use it while holding what it takes. A speech bubble shows when it is done. The time runs while you sleep.

## Animals

| Animal | Costs | Gives each fed morning | Names |
|---|---|---|---|
| Hen | 140 | Egg (24 coins) | Dot, Biscuit, Peep, Clover, Nutmeg, Pudding |
| Goat | 380 | Goat milk (52 coins) | Bramley, Moss, Tansy, Fig, Juniper, Oats |

- Buy them from Hazel. The paddock holds 6. Each eats one hay from the trough every morning; a hungry animal is not harmed, it just has nothing for you that day.
- Hold hay and use the trough to fill it (it holds 20). Hay costs 5 at Hazel's cart; dry stalks cleared with the hoe give it free.
- Pat each animal once a day. An animal you have patted 4 times sometimes gives two.

## Recipes

"By hand" can be made anywhere from the Make page; "stove" only in your house.

| Makes | Needs | Where | Known |
|---|---|---|---|
| 2 x Fence (2 coins) | 1 Wood | by hand | from the start |
| Sprinkler (15 coins) | 5 Wood | by hand | from the start |
| Jam pot (25 coins) | 8 Wood | by hand | taught by Oda at 2 hearts |
| Cheese press (30 coins) | 10 Wood | by hand | taught by Hazel at 2 hearts |
| Dandelion tea (24 coins) | 2 Dandelion | stove | from the start |
| Spring salad (45 coins) | 1 Radish, 1 Sweet pea | stove | from the start |
| Bread (34 coins) | 2 Flour | stove | from the start |
| Popcorn (90 coins) | 1 Corn | stove | from the start |
| Tomato soup (125 coins) | 2 Tomato, 1 Goat milk | stove | taught by Oda at 1 heart |
| Berry cake (185 coins) | 2 Strawberry, 1 Flour, 1 Egg, 1 Goat milk | stove | taught by Barley at 1 heart |
| Omelette (200 coins) | 2 Egg, 1 Cheese | stove | taught by Hazel at 1 heart |
| Pumpkin pie (215 coins) | 1 Pumpkin, 1 Flour, 1 Egg | stove | taught by Barley at 2 hearts |
| Fisher's stew (145 coins) | 2 Minnow, 1 Winter leek | stove | taught by Tuck at 1 heart |
| Mushroom toast (70 coins) | 1 Mushroom, 1 Bread | stove | taught by Pip at 1 heart |
| Winter hotpot (300 coins) | 1 Frost kale, 1 Winter leek, 1 Cheese | stove | taught by Hazel at 3 hearts |

## Things to find

| Item | Kind | Sells for | Where |
|---|---|---|---|
| Dandelion | forage | 8 | on the ground in town and by the pond in spring |
| Bilberry | forage | 14 | on the ground in town and by the pond in summer |
| Mushroom | forage | 18 | on the ground in town and by the pond in autumn |
| Pine cone | forage | 10 | on the ground in town and by the pond in winter |
| Wood | material | 3 | on the ground in town and by the pond, any season; also 8 coins at Oda's stall |
| Minnow | fish | 15 | Heron Pond, with the rod Tuck gives you (spring 4 in 5, summer 3 in 5, autumn 2 in 5, winter 5 in 6) |
| Pond trout | fish | 42 | Heron Pond, with the rod Tuck gives you (spring 1 in 5, summer 2 in 5, autumn 3 in 5, winter 1 in 6) |

Heron Pond is across the bridge on the east of the farm. The bridge opens on the first day of summer. To fish: hold the rod, face the water and press. When the float dips and "!" shows, press again.

## Shops

**Oda's seed stall** (open 9 to 5): Radish seeds 8 (spring), Sweet pea seeds 20 (spring), Strawberry seeds 36 (spring), Tomato seeds 28 (summer), Corn seeds 30 (summer), Melon seeds 50 (summer), Carrot seeds 12 (autumn), Wheat seeds 18 (autumn), Pumpkin seeds 55 (autumn), Frost kale seeds 20 (winter), Winter leek seeds 32 (winter), Snowberry seeds 38 (winter), Wood 8.

**Barley's bakery** (open 6 to 3): Flour 12, Bread 48, Dandelion tea 36.

**Hazel's cart** (open 7 to 6): Hen 140, Goat 380, Hay 5.

## People

Talk to everyone once a day (10 points) and give one present a day (from -10 to 40 points, by taste). 50 points make a heart; there are five. A finished board note gives its writer 30 points.

### Oda

Oh! You must be the one who took the old Puddlewick farm. I am Oda. I sell seeds, nine to five.

- **Day:** 6:00am home, then 8:30am the stall, then 5:00pm the well, then 7:30pm home.
- **Loves** Jam, Dandelion tea, Melon. **Likes** Dandelion, Spring salad, Strawberry. **Dislikes** Minnow, Pond trout.
- **Gives:** at 1 heart, the tomato soup recipe; at 2 hearts, the jam pot recipe; at 4 hearts, 4 x Melon seeds.

### Barley

Morning! Barley. I bake. Up before the hens, in bed before the owls.

- **Day:** 6:00am the stall, then 3:00pm the bench, then 6:30pm home.
- **Loves** Berry cake, Pumpkin pie, Wheat. **Likes** Egg, Goat milk, Flour, Bread. **Dislikes** Pine cone.
- **Gives:** at 1 heart, the berry cake recipe; at 2 hearts, the pumpkin pie recipe; at 4 hearts, 5 x Bread.

### Hazel

Hazel. Hens and goats, and hay to keep them. Your paddock has room for six.

- **Day:** 6:00am home, then 7:00am the stall, then 1:00pm the well, then 2:00pm the stall, then 6:00pm home.
- **Loves** Cheese, Winter hotpot, Pumpkin. **Likes** Hay, Corn, Carrot. **Dislikes** Jam.
- **Gives:** at 1 heart, the omelette recipe; at 2 hearts, the cheese press recipe; at 3 hearts, the winter hotpot recipe.

### Tuck

Tuck. I fish Heron Pond, past the bridge on your farm. It opens when the spring floods go down.

- **Day:** 6:00am the pond dock, then 4:00pm the pond path, then 5:00pm the bench, then 9:00pm out of town.
- **Loves** Fisher's stew, Pond trout, Popcorn. **Likes** Minnow, Bread, Winter leek. **Dislikes** Dandelion.
- **Gives:** when you first talk, 1 x Fishing rod; at 1 heart, the fisher's stew recipe; at 3 hearts, 3 x Pond trout.

### Pip

Hi! I am Pip. I know everything about this town. Ask me anything. Not sums.

- **Day:** 6:00am home, then 8:00am the well, then 11:00am out of town, then 11:30am your farm, by the fence, then 2:30pm your farm gate, then 3:00pm the town board, then 7:00pm home.
- **Loves** Strawberry, Popcorn, Snowberry, Berry cake. **Likes** Bilberry, Egg, Pine cone. **Dislikes** Frost kale, Winter leek.
- **Gives:** at 1 heart, the mushroom toast recipe; at 2 hearts, 2 x Sprinkler; at 4 hearts, 4 x Snowberry seeds.

## The town board

Three notes a season, with no time limits. Hand them in at the board in town.

| Season | Note | From | Wants | Pays |
|---|---|---|---|---|
| Spring | Three radishes for my soup pot. | Oda | 3 Radish | 60; Oda now sells strawberry seeds. |
| Spring | Two dandelions. Trying a new tea. | Barley | 2 Dandelion | 40 |
| Spring | ONE STRAWBERRY PLEASE. From Pip. | Pip | 1 Strawberry | 50 |
| Summer | Three ears of corn for the hens. | Hazel | 3 Corn | 220; Oda now sells melon seeds. |
| Summer | Two minnows, for bait. | Tuck | 2 Minnow | 70 |
| Summer | Two bilberries for a tart. | Barley | 2 Bilberry | 70 |
| Autumn | Three sheaves of wheat. Running low! | Barley | 3 Wheat | 180; Oda now sells pumpkin seeds. |
| Autumn | A jar of jam. Any fruit. | Oda | 1 Jam | 150 |
| Autumn | A mushroom for the stew. | Tuck | 1 Mushroom | 60 |
| Winter | Two bunches of kale. | Hazel | 2 Frost kale | 140; Oda now sells snowberry seeds. |
| Winter | Three pine cones. It is for a secret. | Pip | 3 Pine cone | 60 |
| Winter | One cheese, for the midwinter table. | Oda | 1 Cheese | 190 |

## Seasons

| Season | Chance of rain | Forage | Fish (minnow : trout) |
|---|---|---|---|
| Spring | 30% | Dandelion | 4 : 1 |
| Summer | 20% | Bilberry | 3 : 2 |
| Autumn | 35% | Mushroom | 2 : 3 |
| Winter | 30% (snow) | Pine cone | 5 : 1 |

The first morning of a farm is always sunny. Tomorrow's weather is on the Folk page of the menu and on the night summary.
