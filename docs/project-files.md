# Project files

## Where projects are kept

Retronium Advance has no server. Your projects are stored by your browser, on your computer, in a small database
(IndexedDB) that belongs to the site's address. They are saved automatically about a second after each change.

- **Project → My projects…** lists everything saved in this browser. Click one to open it; **Delete** removes it.
- Projects do not follow you to another browser or computer, and clearing the browser's site data removes them.
  A project file is how you move or back up your work.

## Saving and opening project files

- **Project → Save a project file** downloads `your-game.rna.json`.
- **Project → Open a project file…** opens one as a new project (it never overwrites an existing project).

A project file is everything in one place: code, tiles, colours, maps, animations, instruments, music and sound
effects. It is plain JSON, so it can be emailed, kept in git, or put on a website and played with
`play.html?cart=your-game.rna.json` (see [Putting it on the web](deploying.md)).

## Exporting a finished game

**Project → Export the game as a web page…** downloads one `.html` file containing the console and your game.
It needs nothing else: double-click it to play, send it to a friend, or upload it to any website or game
portal that accepts HTML games. It includes on-screen buttons for phones.

An exported game does not include the editors. Keep the project file as well: it is the "source".

## What is inside a project file

```json
{
  "format": "retronium-advance-project",
  "version": 1,
  "name": "my game",
  "files": [{ "name": "main.js", "code": "..." }],
  "colors": "…256 colours, 4 hex digits each (15-bit)…",
  "tiles": "…", "tilePal": "…", "flags": "…",
  "maps": [{ "name": "village", "w": 60, "h": 40, "layers": ["…", "…", "…", "…"] }],
  "anims": [{ "name": "hero walk", "w": 2, "h": 3, "frames": [64, 66], "speed": 8, "loop": true }],
  "instruments": [{ "name": "square lead", "type": "pulse", "duty": 2, "wave": "…", "a": 0, "d": 4, "s": 10, "r": 3, "vol": 12, "vib": 0 }],
  "patterns": "…",
  "songs": [{ "name": "theme", "bpm": 120, "loop": true, "order": [0, 1] }],
  "sfx": [["coin", 3, 0, 6, "…pitches…", "…volumes…"]]
}
```

The long `"…"` values are the big tables (tile pixels, map cells, pattern cells), squeezed with run-length
encoding and written as base64 text. `src/cart.js` is the single place that reads and writes this format.
Because the code files are stored as ordinary text inside the JSON, changes to code show up sensibly in git diffs.

## Save data is separate

What a *game* saves with `save()` (high scores, progress) is kept in the player's browser under the project's
name. It is not part of the project file, and renaming a project starts it with fresh save data.
