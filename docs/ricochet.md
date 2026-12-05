# Winterspark: the manual

Winterspark is the example brick-breaker. Keep an ember alive on a copper warming pan and thaw a frozen garden, one bed at a
time. This page lists what is in it. [The tutorial](tutorial-ricochet.md) explains how it is built.

Open it with **Project ▾ → Example games → Winterspark**.

## Playing

| | Mouse | Keyboard or gamepad |
|---|---|---|
| Move the pan | move the mouse | left and right |
| Launch, fire sparks, let go of a held ember | left button | A |
| Pause | right button | START |
| See the physics | | SELECT |

- The **middle** of the pan sends the ember straight up. The **ends** send it out sideways. A **moving** pan adds spin.
- Every brick broken before an ember touches the pan again adds to the **combo**. Every three bricks the multiplier goes up by
  one, to a top of 8. Touching the pan ends the combo.
- You start with three embers and can hold five. Losing an ember also loses your capsules.
- Clearing a bed pays 100 points plus 10 for each brick of your best combo there.
- The title screen's **Continue** line starts on any bed you have reached (with the score back at nothing). The best score and
  the furthest bed are saved.

## Bricks

| In a level | Name | What it does |
|---|---|---|
| `1` | thin ice | one hit. 10 points |
| `2` | thick ice | two hits. 20 points |
| `3` | deep ice | three hits. 30 points |
| `#` | garden stone | never breaks. Go round |
| `*` | firepot | blows up, taking two hits off everything next to it, and lights every firepot it touches |
| `~` | ice floe | drifts left and right until it meets something |
| `%` | frostvine | grows back nine seconds after it is cut. You do not need to clear it |
| `K` | key stone | break every key on the bed and the locks open. 50 points |
| `L` | locked ice | cannot be broken until the keys are gone; then it is thin ice |
| `?` | seed pod | always drops a capsule |

## Capsules

An ordinary brick drops one about one time in eight. Catch it on the pan.

| Capsule | Lasts | What it does |
|---|---|---|
| Wide pan | 18 seconds | the pan is half as wide again |
| Three embers | at once | every ember in flight becomes three (twelve at most) |
| Sap | 16 seconds | embers stick where they land. Aim, then press to let go. It lets go by itself after a moment |
| Sparks | 12 seconds | hold the button to fire two bolts. They break bricks and icicles |
| Still air | about 12 seconds | the world runs at half speed. The pan does not |
| White heat | 8 seconds | the ember burns straight through whatever it breaks |
| Spare ember | at once | one more ember, up to five |

## The beds

| Zone | Beds | New here |
|---|---|---|
| The Gate | 1 First Frost, 2 Thick and Thin, 3 Garden Stones, 4 Seed Pod, 5 Firepots, 6 The Gate | thick ice, stone, pods, firepots |
| The Orchard | 7 Drifting Floes, 8 Lock and Key, 9 Frostvine, 10 Deep Ice, 11 Powder Trail, 12 The Rime Owl | floes, keys and locks, vines, deep ice, a boss |
| The Pond | 13 Stepping Stones, 14 Pack Ice, 15 The Vault, 16 Hedge Maze, 17 Fire and Ice, 18 Low Tide | the same bricks in harder shapes |
| The Glasshouse | 19 Panes, 20 Clockwork, 21 Thorn Wall, 22 Furnace, 23 Last Night, 24 Old Hoarfrost | everything, and the last boss |

## The bosses

Both glide along the top of the bed. Hit them with the ember from below or from the side. Before every move they stop, glare
and shake: that is your warning. An icicle that lands on the pan shrinks it for five seconds; it never costs an ember. Sparks
shoot icicles down.

| Boss | Bed | Hits | Moves | When half its hits are gone |
|---|---|---|---|---|
| The Rime Owl | 12 | 10 | throws one icicle at the pan | faster, and adds a fan of three |
| Old Hoarfrost | 24 | 16 | an icicle at the pan; builds a wall of ice | faster: fan, wall, icicle |

## The physics lab

On the title menu. Four pages; L and R (or a click on the strip at the top) turn them, B (or the right button) goes back.

1. **See it think.** The real game with its thinking drawn on: velocity, the swept path, surface normals, the grid cells
   searched. Up and down slow time.
2. **Reflection.** `v' = v - 2(v.n)n` drawn arrow by arrow on a surface you can tilt.
3. **Circle and box.** The nearest point, sides, corners, and what happens inside.
4. **Tunnelling.** A fast ember and a thin brick: one big step, small steps, and a swept test, side by side.
