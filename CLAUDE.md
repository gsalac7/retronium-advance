# CLAUDE.md

Retronium Advance is a 16-bit-style fantasy console that runs in the browser, with code, art, map, music and
sound-effect editors around it. It is a fork of Retromium (the 8-bit original, in `../Retromium`; never edit that
from here). The owner uses it to build a JRPG and likes simple, warm, plain-spoken design.

## Commands

```sh
npm run dev      # serve at http://localhost:8378 (ES modules won't load from file://)
npm test         # headless: console core, export bundle, every example game played for 20 s, live editing, the Guide pages, every demo and build-along step
npm run docs     # rewrite docs/api-reference.md from src/help/api-docs.js
npm run games    # save the example games as project files in ./games (for play.html)
npm run build    # copy the static site into ./site for hosting
npm run vendor   # rebuild vendor/codemirror.js (needs `npm install` first; rarely needed)
```

Run `npm test` after any change to the console, the project format or the examples.

## Ground rules

- **A static site with no build step.** Vanilla ES modules loaded by the browser. No frameworks, bundlers or
  runtime dependencies; the only bundled code is CodeMirror in `vendor/`. No server-side anything.
- **Readable code that teaches.** Every file starts with a header block saying what it is. Comment the *why*.
- **A console with personality.** The screen frame with its input lights, start-up screen, themes and trophies are part of the product; keep them.
- **Friendly, warm UI.** Plain-word labels, tooltips, few controls on screen, advanced things tucked away.
  Shared look lives in `css/app.css` (variables + `.btn .tool .seg .field .card .item .well`).
- **Hardware limits are fixed** in `src/console/specs.js` and described in `docs/console-spec.md`. Don't quietly change them.
- **The API has one source of truth:** `src/help/api-docs.js`. A test fails if a function exists without docs
  or the other way round. After changing it run `npm run docs`.
- **Docs must match behaviour.** A user-facing change updates the matching page in `docs/`.
- Never publish, deploy or push without asking. The `upstream` remote points at the original Retromium repo
  with pushing disabled on purpose.

## Where things live

- `src/console/` the "hardware": `specs` (limits), `gfx` (indexed framebuffer, layers, affine sprites), `sound`
  (8 channels, instruments), `input`, `runtime` (game loop + the API handed to games), `modules` (multi-file
  import/export), `font`, `dialog`, `juice`, `collide`.
- `src/cart.js` the project format (in memory and as JSON). `src/storage.js` IndexedDB shelf.
- `src/settings.js` themes, the theme editor and fonts (colours are CSS variables; `css/skin.css` is the 16-bit window style).
  `src/device.js` + `css/device.css` the screen frame and input lights; `src/splitters.js` resizable columns; `src/console/boot-screen.js` its start-up animation; `src/achievements.js` trophies.
- `src/app.js` the workshop shell; `src/welcome.js` the window a first visit sees. `src/editors/` one file per tab (`minimap.js` and `vim-keys.js` are shared helpers); `shared.js` documents the editor contract.
- `src/export.js` + `src/player.js` single-file game export and the editor-less player (`play.html`).
- `src/examples/` the example games, built in code with `util.js` helpers. Register new ones in `index.js`.
- `docs/` Markdown guides, listed in `docs/nav.json`. They are shown in the workshop's Guide tab
  (`src/editors/guide.js` + `css/guide.css`) and on their own by `docs.html`; both use `src/markdown.js`.
  In a guide page a ```` ```demo ```` block is a one-file game the reader can run on the console, and a link
  to `open:<exampleId>/<file>?find=<text>` (or `open:tab/<tab>`) opens that example in the Code tab.
- `src/lessons/` the build-along lessons (a whole game made in checked steps; `index.js` says how one is written).
  A ```` ```build id="..." ```` block in a guide page shows one (`src/editors/build-along.js`); `src/help/checker.js`
  marks a step by playing the code out of sight. `tests/lessons.test.js` checks every step's answer.

## When adding things

- **New console function:** add it in `runtime.js` (`_api`), document it in `api-docs.js`, run `npm run docs`,
  and use it in an example.
- **New example game:** its own file(s) in `src/examples/`, registered in `index.js`, described in `docs/examples.md`.
- Commits use a short imperative subject ("Add …", "Fix …") and a plain-English body.
