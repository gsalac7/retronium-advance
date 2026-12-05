// =====================================================================
//  stockroom-code-scenes.js: "Tuck Away" code files, part 3: the screens
// ---------------------------------------------------------------------
//  main.js and the scenes: title, how to play, the room chooser, the
//  play scene with its two pop-up boxes (pause and the solved card),
//  and the ending.
// =====================================================================

export const MAIN = String.raw`
// main.js: every game starts here.
//
// "Tuck Away" is a block-pushing puzzle. Tuck the mole tidies a
// stockroom: push every crate on to a chalk mark. It is split into small
// files, one job each:
//
//   state.js      the one object that says where the game stands
//   rules.js      the rules: step(level, state, dir) gives the next state
//   solver.js     tries every move to find the shortest answer (for hints and par)
//   levels.js     turns the level text in data/ into something the rules can use
//   history.js    undo, redo, restart
//   progress.js   best scores, medals, which rooms are open (saved)
//   tiles.js      where each picture is on the tile sheet
//   board.js      paints the room on the map
//   view.js       smooth movement on top of the instant rules
//   input.js      keyboard, gamepad and mouse turned into moves; the buffer
//   hud.js        the top bar and the bottom buttons
//   hint.js       runs the solver a little each frame
//   fx.js         sparkles, dust, confetti, "do this a bit later"
//   scenes/       title, howto, select, play, finale
//   ui/           the pause box and the solved card
//   data/         legend.json and one file of levels per world
//
// A "scene" is an object with its own init, update and draw. scene(x)
// hands the game loop to it, so main.js stays tiny.

import { scenes } from './state.js';
import { loadProgress } from './progress.js';
import './scenes/title.js';       // each scene file adds itself to scenes
import './scenes/howto.js';
import './scenes/select.js';
import './scenes/play.js';
import './scenes/finale.js';

function init() {
  usemap("room");                 // one 30 x 20 map, repainted for every level
  loadProgress();
  scene(scenes.title);
}
`;

export const TITLE = String.raw`
// scenes/title.js: the title screen.
//
// Tuck pushes a crate across the bottom of the screen for ever, which
// also shows a new player what the game is about before a word is read.

import { scenes, device } from '../state.js';
import { T, C } from '../tiles.js';
import { readInput, pad } from '../input.js';
import { solvedTotal } from '../progress.js';
import { LEVEL_COUNT } from '../levels.js';

const titleScene = {
  t: 0,

  init() {
    this.t = 0;
    camera();
    music("title");
  },

  update() {
    readInput();
    this.t++;
    if (btnp("a") || btnp("start") || pad.click) {
      sfx("select");
      // the very first time, show how to play; after that go straight to the rooms
      scene(load("seen", false) ? scenes.select : scenes.howto, "fade");
    }
  },

  draw() {
    cls(C.PANEL);
    // a strip of floor with a wall behind it
    for (let x = 0; x < W; x += 16) {
      spr(T.WALL, x, 84, { w: 2, h: 2 });
      spr((x / 16) % 2 ? T.FLOOR2 : T.FLOOR, x, 100, { w: 2, h: 2 });
      spr((x / 16) % 2 ? T.FLOOR : T.FLOOR2, x, 116, { w: 2, h: 2 });
    }
    spr(T.MARK, 192, 100, { w: 2, h: 2 });
    // Tuck walks 288 pixels and starts again; the crate stops on the mark
    const walk = (this.t * 0.75) % 330;
    const x = min(walk, 176) - 24;
    const crateX = max(x + 15, 60);
    spr(T.CRATE, min(crateX, 192), 99, { w: 2, h: 2, pal: crateX >= 192 ? 8 : 1 });
    if (walk < 176) spr(T.TUCK_SIDE + (flr(walk / 8) % 2) * 2, x, 98, { w: 2, h: 2 });
    else spr(T.TUCK_CHEER, x, 98 - abs(sin(this.t * 0.2)) * 4, { w: 2, h: 2 });

    const name = "TUCK AWAY";
    const w = textw(name, { font: "big", scale: 3 });
    const bob = round(sin(this.t * 0.05) * 2);
    print(name, (W - w) / 2, 22 + bob, C.GOLD, { font: "big", scale: 3, shadow: C.INK });
    const sub = "a stockroom puzzle";
    print(sub, (W - textw(sub, { font: "big" })) / 2, 54, C.CREAM, { font: "big" });

    const done = solvedTotal();
    if (done > 0) {
      const text = done + " OF " + LEVEL_COUNT + " ROOMS TIDY";
      print(text, (W - textw(text)) / 2, 70, C.TEAL);
    }
    if (flr(this.t / 30) % 2 === 0) {
      const go = device.kind === "mouse" ? "Click to start" : "Press {A} to start";
      print(go, (W - textw(go, { font: "big" })) / 2, 140, C.CREAM, { font: "big", shadow: C.INK });
    }
  },
};

scenes.title = titleScene;
`;

export const HOWTO = String.raw`
// scenes/howto.js: three short pages of how to play.
//
// Shown by itself the first time the game is started, and from the pause
// box after that. scenes.howto.back says which scene to return to.

import { scenes, device } from '../state.js';
import { T, C, MEDAL_PAL } from '../tiles.js';
import { readInput, pad } from '../input.js';

const PAGES = [
  { title: "Tidy up", lines: ["Push every crate on", "to a chalk mark."] },
  { title: "No harm done", lines: [] },
  { title: "Medals", lines: ["Par is the fewest moves", "anyone could use.", "", "Match it for gold."] },
];

const howtoScene = {
  back: null,         // the scene to return to (null: carry on to the rooms)
  page: 0,
  t: 0,

  init() {
    this.page = this.t = 0;
    camera();
  },

  update() {
    readInput();
    this.t++;
    if (btnp("b") && this.page > 0) { this.page--; sfx("step"); return; }
    if (!(btnp("a") || btnp("start") || pad.click)) return;
    sfx("select");
    if (++this.page < PAGES.length) return;
    save("seen", true);
    const to = this.back || scenes.select;
    this.back = null;
    scene(to, "fade");
  },

  draw() {
    cls(C.PANEL);
    const p = PAGES[min(this.page, PAGES.length - 1)], mouseOn = device.kind === "mouse";
    panel(16, 12, W - 32, 124, C.INK, C.PANEL2);
    print(p.title, 28, 22, C.GOLD, { font: "big", scale: 2 });
    p.lines.forEach((l, i) => print(l, 28, 46 + i * 11, C.CREAM, { font: "big" }));

    if (this.page === 0) {
      // a tiny picture of the idea: Tuck, a crate, an arrow, a mark
      const x = 44, y = 78, step = flr(this.t / 12) % 2;
      for (let i = 0; i < 6; i++) spr(i % 2 ? T.FLOOR2 : T.FLOOR, x + i * 16, y, { w: 2, h: 2 });
      spr(T.MARK, x + 80, y, { w: 2, h: 2 });
      const go = (this.t % 120) / 120 * 48;
      spr(T.TUCK_SIDE + step * 2, x + go, y - 2, { w: 2, h: 2 });
      spr(T.CRATE, x + 16 + go, y - 1, { w: 2, h: 2 });
      print(mouseOn ? "Click beside Tuck to step that way." : "{DPAD} walks. Walk into a crate to push it.", 28, 104, C.TEAL);
      print("You can push, never pull. One crate at a time.", 28, 114, C.GREY);
    } else if (this.page === 1) {
      const rows = mouseOn
        ? [[T.UNDO, "UNDO takes a move back"], [T.UNDO, "REDO puts it forward again"], [T.RESTART, "AGAIN starts the room over"], [T.BULB, "HINT shows the next move"]]
        : [[T.UNDO, "{B} takes a move back (hold it!)"], [T.UNDO, "{A} puts it forward again"], [T.RESTART, "{R} starts the room over"], [T.BULB, "{L} shows the next move"]];
      rows.forEach(([icon, text], i) => {
        spr(icon, 30, 46 + i * 14, { flipX: i === 1 });
        print(text, 44, 46 + i * 14, C.CREAM, { font: "big" });
      });
      print(mouseOn ? "The buttons are along the bottom." : "{START} opens the menu.", 28, 112, C.TEAL);
    } else {
      [3, 2, 1].forEach((m, i) => spr(T.MEDAL, 150 + i * 20, 96, { pal: MEDAL_PAL[m], scale: 2 }));
      print("Every room can be solved: a program checked.", 28, 114, C.GREY);
    }
    const next = (mouseOn ? "Click" : "{A}") + (this.page === PAGES.length - 1 ? " to play" : " for more");
    print(next, W - 20 - textw(next), 142, C.CREAM);
    print((this.page + 1) + " / " + PAGES.length, 20, 142, C.GREY);
  },
};

scenes.howto = howtoScene;
`;

export const SELECT = String.raw`
// scenes/select.js: choose a room.
//
// All 36 rooms on one screen: a row per world, a square per room. Each
// square shows its medal, or a lock. The box at the bottom tells you
// about the square you are on.

import { game, scenes, device } from '../state.js';
import { T, C, MEDAL_PAL, MEDAL_NAME } from '../tiles.js';
import { readInput, pad, over, clicked } from '../input.js';
import { WORLDS, PER_WORLD, levelDef } from '../levels.js';
import { bestOf, medalOf, levelOpen, worldOpen, solvedIn, solvedTotal, firstUnsolved, OPEN_AT } from '../progress.js';

const X0 = 78, Y0 = 20, CW = 26, CH = 17;       // where the grid starts, and the size of a square

const selectScene = {
  at: 0,              // the room the cursor is on
  t: 0,
  nope: 0,            // frames left of the "locked" wobble

  init() {
    camera();
    music("title");
    // come back to the room just played; the first time, to the first one not solved yet
    this.at = game.level ? game.index : firstUnsolved();
    this.t = 0;
  },

  update() {
    readInput();
    this.t++;
    if (this.nope > 0) this.nope--;
    let col = this.at % PER_WORLD, row = flr(this.at / PER_WORLD);
    const was = this.at;
    if (btnp("left")) col = max(0, col - 1);
    if (btnp("right")) col = min(PER_WORLD - 1, col + 1);
    if (btnp("up")) row = max(0, row - 1);
    if (btnp("down")) row = min(WORLDS.length - 1, row + 1);
    this.at = row * PER_WORLD + col;

    // the mouse: the square under the pointer is the chosen one
    let click = false;
    for (let n = 0; n < WORLDS.length * PER_WORLD; n++) {
      const x = X0 + (n % PER_WORLD) * CW, y = Y0 + flr(n / PER_WORLD) * CH;
      if (over(x, y, CW - 1, CH - 1)) this.at = n;
      if (clicked(x, y, CW - 1, CH - 1)) { this.at = n; click = true; }
    }
    if (this.at !== was) sfx("step");

    if (btnp("b")) { sfx("undo"); scene(scenes.title, "fade"); return; }
    if (btnp("select") || clicked(W - 62, 2, 60, 12)) {
      sfx("select");
      scenes.howto.back = selectScene;
      scene(scenes.howto, "fade");
      return;
    }
    if (btnp("a") || btnp("start") || click) {
      if (!levelOpen(this.at)) { sfx("bump"); this.nope = 12; return; }
      sfx("select");
      game.index = this.at;
      game.fresh = true;                  // tells the play scene to open the room when it starts
      scene(scenes.play, "fade");
    }
  },

  draw() {
    cls(C.PANEL);
    print("Rooms", 6, 4, C.GOLD, { font: "big" });
    const count = solvedTotal() + " / " + WORLDS.length * PER_WORLD;
    print(count, 44, 6, C.GREY);
    const help = device.kind === "mouse" ? "HOW TO PLAY" : "{SELECT} HOW TO PLAY";
    print(help, W - 4 - textw(help), 6, over(W - 62, 2, 60, 12) ? C.CREAM : C.GREY);

    WORLDS.forEach((world, w) => {
      const y = Y0 + w * CH, open = worldOpen(w);
      print(world.name.toUpperCase(), 6, y + 5, open ? C.CREAM : C.PANEL2);
      for (let i = 0; i < PER_WORLD; i++) {
        const n = w * PER_WORLD + i, x = X0 + i * CW;
        const here = n === this.at, wobble = here && this.nope > 0 ? round(sin(this.nope * 2) * 2) : 0;
        const can = levelOpen(n), medal = medalOf(n);
        rectfill(x + wobble, y, CW - 1, CH - 1, can ? world.palette * 16 + (medal ? 5 : 7) : C.INK);
        if (!can) spr(T.LOCK, x + 9 + wobble, y + 4);
        else {
          print(String(i + 1), x + 4, y + 5, C.CREAM, { font: "big", shadow: C.INK });
          spr(medal ? T.MEDAL : T.MEDAL_NONE, x + 14, y + 4, { pal: MEDAL_PAL[medal] });
        }
        if (here) rect(x - 1 + wobble, y - 1, CW + 1, CH + 1, flr(this.t / 8) % 2 ? C.WHITE : C.GOLD);
      }
    });

    // the box at the bottom: about the chosen room
    const w = flr(this.at / PER_WORLD), i = this.at % PER_WORLD, world = WORLDS[w];
    const { def } = levelDef(this.at);
    panel(4, 124, W - 8, 34, C.INK, C.PANEL2);
    if (!levelOpen(this.at)) {
      const why = worldOpen(w) ? "Solve the room before this one first." :
        "Solve " + OPEN_AT + " rooms in " + WORLDS[w - 1].name + " to open this floor. (" + solvedIn(w - 1) + " so far)";
      print(wrap(why, W - 24, { font: "big" }), 12, 130, C.GREY, { font: "big" });
      return;
    }
    print((w + 1) + "-" + (i + 1), 12, 131, C.GOLD);
    print(def.name, 30, 130, C.CREAM, { font: "big" });
    const best = bestOf(this.at), medal = medalOf(this.at);
    const score = "PAR " + def.par + (best === undefined ? "" : "   BEST " + best + "  " + MEDAL_NAME[medal].toUpperCase());
    print(score, 12, 146, best === undefined ? C.GREY : C.TEAL);
    const go = device.kind === "mouse" ? "CLICK TO PLAY" : "{A} PLAY";
    print(go, W - 12 - textw(go), 146, C.CREAM);
    if (i === 0 && best === undefined) print(world.about, W - 12 - textw(world.about), 131, C.GREY);
  },
};

scenes.select = selectScene;
`;

export const PLAY = String.raw`
// scenes/play.js: playing a room.
//
// This file is the meeting point. Each frame it:
//
//   1. reads the player's hands (input.js)
//   2. takes ONE move out of the buffer if Tuck is ready, and asks the
//      rules for the next state (rules.js). The state changes at once.
//   3. compares the old state with the new one to decide what to play
//      and show (a push, a slide, a splash of sparks on a mark)
//   4. lets the drawing positions catch up (view.js)
//
// Undo, redo and restart skip step 2: they fetch a state from history.js
// and the drawing glides to it like any other change.

import { game, scenes, device } from '../state.js';
import { T, C, CELL, AREA } from '../tiles.js';
import { levelDef, parseLevel, PER_WORLD, LEVEL_COUNT } from '../levels.js';
import { step, isSolved, isStuck, marksDone, doorsOpen, DIRS } from '../rules.js';
import { remember, undo, redo, clearHistory } from '../history.js';
import { pad, readInput, pushMove, clearMoves, clickToMove } from '../input.js';
import { paintBoard, drawBoard, updateDoors, origin } from '../board.js';
import { view, snapView, updateView, tuckArrived, allArrived, drawThings } from '../view.js';
import { drawTop, drawBar, barClick, drawToast } from '../hud.js';
import { hint, askHint, updateHint, hintMoved, clearHint } from '../hint.js';
import { later, cancelLater, updateFx, sparkle, dust, confetti } from '../fx.js';
import { recordSolve, medalOf, medalFor, solvedTotal } from '../progress.js';
import { pause } from '../ui/pause.js';
import { card } from '../ui/card.js';

let world = null;         // the world this room belongs to (its colours and tune)
let party = false;        // solved, and the celebration has started

// Get room number n ready to play.
function openLevel(n) {
  const found = levelDef(n);
  world = found.world;
  game.index = n;
  game.level = parseLevel(found.def);
  game.state = game.level.start;
  game.solved = game.stuck = game.hinted = game.fresh = party = false;
  clearHistory();
  clearMoves();
  clearHint();
  cancelLater();
  paintBoard(game.level, world.palette);
  snapView(game.state);
  pause.open = card.open = false;
}

// The middle of a cell, on the screen (for sparks and dust).
const mid = (t) => ({ x: origin.x + t.x * CELL + 8, y: origin.y + t.y * CELL + 8 });

// Try one step. This is the only place the rules are asked for a move.
function tryMove(dir) {
  view.face = dir;
  const before = game.state;
  const result = step(game.level, before, dir);
  if (!result) {                          // refused: lean into it, thump, stay put
    view.nudge = 6;
    sfx("bump");
    const at = mid(before.things[0]);
    dust(at.x + DIRS[dir].x * 8, at.y + DIRS[dir].y * 8, 3);
    return;
  }
  remember(before);                       // so undo can come back here
  game.state = result.state;
  hintMoved(dir);
  feedback(before, result);
  judge();
}

// Decide what the player hears and sees, by comparing before and after.
function feedback(before, result) {
  const level = game.level, after = result.state;
  if (result.pushed < 0) sfx("step");
  else {
    const at = mid(after.things[result.pushed]);
    const slid = result.slid > 1;
    // how long the picture takes to arrive: 8 frames a cell walking, 4 sliding
    const frames = slid ? result.slid * 4 + 4 : 8;
    sfx(slid ? "slide" : "push");
    if (result.sank) later(frames + 8, () => { sfx("sink"); shake(2, 8); dust(at.x, at.y, 10); });
    else if (marksDone(level, after) > marksDone(level, before)) later(frames, () => { sfx("mark"); sparkle(at.x, at.y); });
    else if (slid) later(frames, () => { sfx("thud"); shake(1, 5); dust(at.x, at.y); });
  }
  const open = doorsOpen(level, after);
  if (open !== doorsOpen(level, before)) later(4, () => sfx(open ? "open" : "shut"));
}

// After any change of state: is it solved? is it hopeless?
function judge() {
  const wasStuck = game.stuck;
  game.solved = isSolved(game.level, game.state);
  game.stuck = !game.solved && isStuck(game.level, game.state);
  if (game.stuck && !wasStuck) later(12, () => sfx("stuck"));
}

// Undo, redo and restart all end the same way: a state fetched from somewhere.
function jumpTo(state, sound) {
  if (!state) return;
  game.state = state;
  clearMoves();
  clearHint();
  cancelLater();
  sfx(sound);
  judge();
}

function restart() {
  if (game.state === game.level.start) return;
  remember(game.state);                   // restart is a move like any other: undo takes it back
  jumpTo(game.level.start, "restart");
}

function celebrate() {
  party = true;
  view.cheer = 1;
  sfx("solved");
  confetti();
  const n = game.index, moves = game.state.moves, par = game.level.par;
  const isBest = recordSolve(n, moves);
  const last = n === LEVEL_COUNT - 1 || (isBest && solvedTotal() === LEVEL_COUNT);
  later(55, () => card.show({ moves, par, medal: medalFor(moves, par), isBest, last, hinted: game.hinted }));
}

// Where to after the pause box or the solved card. The room itself is only
// swapped when the screen is dark, in init() below, so nobody sees it jump.
function leave(to) {
  if (to === "next") game.index += 1;
  if (to === "next" || to === "again") game.fresh = true;
  const target = { next: playScene, again: playScene, finale: scenes.finale, howto: scenes.howto }[to] || scenes.select;
  scene(target, "fade");
}

const playScene = {
  init() {
    camera();
    if (game.fresh || !game.level) openLevel(game.index);
    music(world.music);
  },

  update() {
    readInput();
    updateFx();
    const level = game.level;
    if (pause.open) {
      const pick = pause.update();
      if (pick === "again") restart();
      if (pick === "howto") scenes.howto.back = playScene;
      if (pick === "howto" || pick === "rooms") leave(pick);
      return;
    }
    if (card.open) {
      const pick = card.update();
      if (pick) leave(pick);
      updateView(game.state, 1);
      return;
    }
    if (!party) this.act(level);
    const answer = updateHint();
    if (answer === "none") sfx("stuck");
    else if (answer === "found") sfx("hint");

    // take one move from the buffer when Tuck has finished the last one
    if (!game.solved && tuckArrived(game.state)) {
      const dir = pad.queue.shift() || pad.held;
      if (dir) tryMove(dir);
    }
    updateView(game.state, 1 + pad.queue.length);
    updateDoors(level, game.state);
    if (game.solved && !party && allArrived(game.state)) celebrate();
  },

  // buttons that are not moves
  act(level) {
    const press = barClick();
    if (pad.pause || press === "pause") { pause.show(); sfx("select"); return; }
    if (pad.undo || press === "undo") jumpTo(undo(game.state), "undo");
    else if (pad.redo || press === "redo") jumpTo(redo(game.state), "redo");
    else if (pad.restart || press === "restart") restart();
    else if (pad.hint || press === "hint") { game.hinted = true; askHint(level, game.state); }
    else if (pad.click && pad.click.y >= AREA.top && pad.click.y < AREA.top + AREA.height) {
      const cx = flr((pad.click.x - origin.x) / CELL), cy = flr((pad.click.y - origin.y) / CELL);
      const dir = clickToMove(cx, cy, game.state.things[0]);
      if (dir) pushMove(dir);
    }
  },

  draw() {
    const level = game.level, state = game.state;
    cls(world.palette * 16 + 1);
    drawBoard(level, state);
    drawThings(level, state);
    if (hint.dir && !game.solved) {
      const d = DIRS[hint.dir], s = view.sprites[0], bob = sin(frame() * 0.2) * 2;
      const turn = { up: 0, right: PI / 2, down: PI, left: -PI / 2 }[hint.dir];
      spr(T.HINT, s.x + d.x * (14 + bob), s.y + d.y * (14 + bob), { w: 2, h: 2, rot: turn });
    }
    camera();
    const n = game.index;
    drawTop((flr(n / PER_WORLD) + 1) + "-" + (n % PER_WORLD + 1), level.name, state.moves, level.par, medalOf(n));
    drawBar();
    if (hint.busy) drawToast("Thinking" + ".".repeat(flr(frame() / 10) % 4), C.GOLD);
    else if (hint.text) drawToast(hint.text, hint.dead ? C.RED : C.GOLD);
    else if (game.stuck) drawToast(device.kind === "mouse" ? "Jammed! Click UNDO" : "Jammed! {B} takes it back", C.RED);
    if (pause.open) pause.draw();
    if (card.open) card.draw();
  },
};

scenes.play = playScene;
`;

export const PAUSE = String.raw`
// ui/pause.js: the menu box over the room.
//
// Not a scene: the play scene keeps drawing behind it and simply stops
// taking moves while pause.open is true. update() returns the id of the
// thing that was chosen, and play.js decides what that means.

import { C } from '../tiles.js';
import { device } from '../state.js';
import { pad, over, clicked } from '../input.js';

const ITEMS = [["resume", "Carry on"], ["again", "Start this room again"], ["howto", "How to play"], ["rooms", "Choose a room"]];
const X = 50, Y = 36, WIDE = 140, ROW = 16;

export const pause = {
  open: false,
  at: 0,

  show() {
    this.open = true;
    this.at = 0;
  },

  update() {
    const was = this.at;
    if (btnp("up")) this.at = (this.at + ITEMS.length - 1) % ITEMS.length;
    if (btnp("down")) this.at = (this.at + 1) % ITEMS.length;
    let click = false;
    ITEMS.forEach((_, i) => {
      if (over(X + 6, Y + 22 + i * ROW, WIDE - 12, ROW - 2)) this.at = i;
      if (clicked(X + 6, Y + 22 + i * ROW, WIDE - 12, ROW - 2)) { this.at = i; click = true; }
    });
    if (this.at !== was) sfx("step");
    if (pad.pause || btnp("b")) { this.open = false; sfx("undo"); return null; }
    if (!(btnp("a") || click)) return null;
    sfx("select");
    this.open = false;
    return ITEMS[this.at][0];
  },

  draw() {
    panel(X, Y, WIDE, 28 + ITEMS.length * ROW, C.INK, C.GOLD);
    print("Tea break", X + 10, Y + 8, C.GOLD, { font: "big" });
    ITEMS.forEach(([, words], i) => {
      const y = Y + 22 + i * ROW, here = i === this.at;
      if (here) rectfill(X + 6, y, WIDE - 12, ROW - 2, C.PANEL2);
      print(words, X + 12, y + 3, here ? C.WHITE : C.CREAM, { font: "big" });
    });
  },
};
`;

export const CARD = String.raw`
// ui/card.js: the card that drops in when a room is solved.
//
// It shows the moves, the par and the medal, and offers what to do next.
// Like the pause box it is not a scene; update() returns what was chosen.

import { T, C, MEDAL_PAL, MEDAL_NAME } from '../tiles.js';
import { device } from '../state.js';
import { over, clicked } from '../input.js';

const X = 40, WIDE = 160, TALL = 92;

export const card = {
  open: false,
  y: -100,            // tweened: the card drops in from above
  pop: 0,             // tweened: the medal grows from nothing
  info: null,
  at: 0,
  items: [],

  show(info) {
    this.open = true;
    this.info = info;
    this.items = [info.last ? ["finale", "Onward"] : ["next", "Next"], ["again", "Again"], ["rooms", "Rooms"]];
    this.at = 0;
    this.y = -100;
    this.pop = 0;
    tween(this, { y: 28 }, 26, "back");
    tween(this, { pop: 1 }, 24, { ease: "elastic", delay: 22, then: () => sfx("medal") });
  },

  update() {
    if (this.y < 20) return null;                 // still dropping in: ignore stray presses
    const was = this.at, n = this.items.length, slot = flr((WIDE - 12) / n);
    if (btnp("left")) this.at = (this.at + n - 1) % n;
    if (btnp("right")) this.at = (this.at + 1) % n;
    let click = false;
    this.items.forEach((_, i) => {
      const x = X + 6 + i * slot, y = this.y + TALL - 20;
      if (over(x, y, slot - 2, 14)) this.at = i;
      if (clicked(x, y, slot - 2, 14)) { this.at = i; click = true; }
    });
    if (this.at !== was) sfx("step");
    if (btnp("b")) { sfx("select"); return "rooms"; }
    if (btnp("r")) { sfx("select"); return "again"; }
    if (!(btnp("a") || btnp("start") || click)) return null;
    sfx("select");
    return this.items[this.at][0];
  },

  draw() {
    const o = this.info, y = round(this.y);
    panel(X, y, WIDE, TALL, C.INK, C.GOLD);
    const head = o.medal === 3 ? "Perfect!" : "Tidy!";
    print(head, X + 12, y + 9, C.GOLD, { font: "big", scale: 2 });
    print("MOVES", X + 12, y + 34, C.GREY);
    print(String(o.moves), X + 40, y + 32, C.CREAM, { font: "big" });
    print("PAR", X + 12, y + 46, C.GREY);
    print(String(o.par), X + 40, y + 44, C.CREAM, { font: "big" });
    if (o.isBest) print("NEW BEST", X + 12, y + 58, C.TEAL);
    else if (o.hinted) print("WITH A HINT", X + 12, y + 58, C.GREY);
    if (this.pop > 0) {
      spr(T.MEDAL, X + 118, y + 34, { pal: MEDAL_PAL[o.medal], scale: 3 * this.pop });
      const name = MEDAL_NAME[o.medal].toUpperCase();
      print(name, X + 122 - textw(name) / 2, y + 58, C.CREAM);
    }
    const n = this.items.length, slot = flr((WIDE - 12) / n);
    this.items.forEach(([, words], i) => {
      const x = X + 6 + i * slot, by = y + TALL - 20, here = i === this.at;
      rectfill(x, by, slot - 2, 14, here ? C.PANEL2 : C.PANEL);
      print(words, x + flr((slot - 2 - textw(words, { font: "big" })) / 2), by + 3, here ? C.WHITE : C.CREAM, { font: "big" });
    });
  },
};
`;

export const FINALE = String.raw`
// scenes/finale.js: every room is tidy.

import { scenes, device } from '../state.js';
import { T, C, MEDAL_PAL } from '../tiles.js';
import { readInput, pad } from '../input.js';
import { medalOf, solvedTotal } from '../progress.js';
import { LEVEL_COUNT } from '../levels.js';
import { confetti } from '../fx.js';

const finaleScene = {
  t: 0,
  medals: [0, 0, 0, 0],

  init() {
    camera();
    this.t = 0;
    this.medals = [0, 0, 0, 0];
    for (let n = 0; n < LEVEL_COUNT; n++) this.medals[medalOf(n)]++;
    music("title");
  },

  update() {
    readInput();
    if (this.t++ % 70 === 10) { confetti(); sfx("mark"); }
    if (this.t > 40 && (btnp("a") || btnp("start") || pad.click)) { sfx("select"); scene(scenes.select, "fade"); }
  },

  draw() {
    cls(C.PANEL);
    const all = solvedTotal() === LEVEL_COUNT;
    const head = all ? "Spotless!" : "Top floor!";
    print(head, (W - textw(head, { font: "big", scale: 3 })) / 2, 14, C.GOLD, { font: "big", scale: 3, shadow: C.INK });
    const words = all ? "Every room in the stockroom is tidy." : "The last room is done. Some are still waiting.";
    print(words, (W - textw(words, { font: "big" })) / 2, 46, C.CREAM, { font: "big" });
    const hop = abs(sin(this.t * 0.12)) * 8;
    spr(T.TUCK_CHEER, 112, 84 - hop, { w: 2, h: 2, scale: 3 });
    spr(T.CRATE, 48, 86, { w: 2, h: 2, scale: 2, pal: 8 });
    spr(T.CRATE, 176, 86, { w: 2, h: 2, scale: 2, pal: 8 });
    [3, 2, 1].forEach((m, i) => {
      spr(T.MEDAL, 66 + i * 44, 122, { pal: MEDAL_PAL[m], scale: 2 });
      print("x " + this.medals[m], 80 + i * 44, 122, C.CREAM, { font: "big" });
    });
    const go = device.kind === "mouse" ? "Click to go back to the rooms" : "{A} back to the rooms";
    if (this.t > 40) print(go, (W - textw(go)) / 2, 146, C.GREY);
  },
};

scenes.finale = finaleScene;
`;
