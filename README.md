# Retronium Advance

A 16-bit-style fantasy console that runs in the browser, with the tools to make games for it: a multi-file code
editor, a pixel-art and animation editor, a layered map editor, a music editor and a sound-effect editor.
It is a static website: no server, no accounts, no build step.

Retronium Advance is the bigger sibling of [Retromium](https://github.com/gsalac7/Retromium), an 8-bit console
made for learning. Advance trades the lessons for horsepower: enough for a full role-playing game.

## The console

| | |
|---|---|
| Screen | 240 × 160, 60 frames a second |
| Colour | 15-bit; 256 on screen as 16 palettes of 16; live palette changes and screen fades |
| Tiles | 1,024 tiles of 8 × 8, 16 colours each |
| Sprites | blocks of up to 8 × 8 tiles (64 × 64 px); flip, scale, rotate, depth-sort |
| Maps | 16 maps of up to 256 × 256 tiles, 4 layers each; parallax, wrap and per-line scroll |
| Sound | 8 channels; 32 instruments (pulse, wavetable, noise, 8-bit samples) with envelopes |
| Music | 64 patterns × 8 channels, 16 songs, 64 sound effects |
| Buttons | D-pad, A, B, L, R, Start, Select; keyboard, gamepad, touch (in exported games) |
| Code | JavaScript in up to 64 files with `import` / `export`, plus JSON data files |

Full details: [docs/console-spec.md](docs/console-spec.md).

## Try it

```sh
node serve.js
```

then open <http://localhost:8378>. (Any static file server works; browsers just won't load ES modules from `file://`.)
Pick **Project → Example games…**, press **Run**, click the screen and play.

## A taste

```js
// main.js
import { hero, moveHero } from './hero.js';

function init() { usemap("village"); music("village"); }

function update() { moveHero(); }

function draw() {
  cls(0);
  camera(hero.x - 112, hero.y - 68);
  layer(0, { parallax: 0.5 });           // far hills drift slowly
  layer(1);
  aspr("hero walk", hero.x, hero.y, { flipX: hero.left, z: hero.y });
  sprites();                             // depth-sorted characters
  layer(2);                              // roofs and tree tops cover them
  camera();
  print("Press {A} to talk", 8, 148, 2, { font: "big", shadow: 1 });
}
```

## Documentation

Open the **Guide** tab in the app (it sits beside the console, and its demos run on the game screen), or read the Markdown directly:

- [Getting started](docs/getting-started.md)
- [The example games](docs/examples.md)
- [Themes and settings](docs/settings.md)
- [Making a bigger game](docs/making-a-game.md) (how to organise an RPG)
- [Game design](docs/design-index.md): how games work, with runnable demos. [The loop](docs/design-loop.md) · Maths ([moving and aiming](docs/design-math.md), [blending, chance and grids](docs/design-numbers.md)) · [Physics](docs/design-physics.md) · [The jump](docs/design-jump.md) · Collisions ([did they touch?](docs/design-collisions.md), [walls and floors](docs/design-walls.md)) · [Game feel](docs/design-feel.md) · [The camera](docs/design-camera.md) · [Enemies](docs/design-brains.md) · [Sight, paths and crowds](docs/design-paths.md) · [Worlds](docs/design-worlds.md)
- Editors: [Code](docs/code-editor.md) · [Art](docs/art-editor.md) · [Maps](docs/map-editor.md) · [Music and sound effects](docs/music-editor.md)
- [Console specification](docs/console-spec.md) · [API reference](docs/api-reference.md) · [Project files](docs/project-files.md)
- [Putting it on the web](docs/deploying.md)

## Sharing games

- **Project → Save a project file** downloads a `.rna.json` with everything in it.
- **Project → Export the game as a web page…** makes one self-contained `.html` that plays anywhere.
- `play.html?cart=games/your-game.rna.json` plays a project file hosted next to the console.
- `npm run build` gathers the whole workshop into `site/` for any static host.

See [docs/deploying.md](docs/deploying.md).

## Working on the console itself

```sh
npm test        # console core, export bundle, every example played for 20 seconds, live editing, and every Guide demo and build-along step, all without a browser
npm run docs    # regenerate docs/api-reference.md
npm run games   # save the example games into games/ for play.html
```

No dependencies are needed to run or test it (Node 18+ for the tests and the little dev server).
`CLAUDE.md` has the ground rules and a map of the source.

## Where things are

```
index.html, play.html, docs.html   the workshop, the bare player, the guide on a page of its own
css/                               the shared look + one file per editor
src/console/                       the "hardware": graphics, sound, input, game loop, multi-file loader
src/editors/                       one file per editor tab
src/examples/                      the example games, written as code
src/cart.js, storage.js            the project format and the in-browser shelf
src/export.js, player.js           single-file export and the editor-less player
docs/                              the guides (Markdown)
tests/                             headless tests
```

## Credits

Forked from Retromium. Code editing by [CodeMirror 6](https://codemirror.net/) (MIT), bundled in `vendor/`.
Fonts in `fonts/` are under the SIL Open Font License.
