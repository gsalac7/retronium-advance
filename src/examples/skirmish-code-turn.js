// =====================================================================
//  skirmish-code-turn.js: the TURN of "Reedmarch", as a state machine
// ---------------------------------------------------------------------
//  Three files of the project. battle/turn.js is the machine itself (a
//  dozen lines); battle/you.js holds the states the player drives;
//  battle/them.js holds the states that run by themselves. This is the
//  layer between the buttons and the rules: it decides which rule
//  function to call and when, and it never does any arithmetic itself.
// =====================================================================

export const TURN = String.raw`
// battle/turn.js: the turn, as a STATE MACHINE.
//
// At any moment the battle screen is in exactly ONE state, and each state
// knows three things: what to do when it starts (enter), what to do every
// frame (update), and what to draw (board, hud). go() is the only way to
// change state. Here is the whole machine:
//
//                     +--------------------------------------------+
//                     v                                            |
//   dawn --> idle --A on your unit--> move --A on a square--> (anim) --> action
//             ^  ^                     |B                               |  |  |B: undo
//             |  +---------------------+              +--Attack/Mend----+  |  +--> move
//             |                                       v                    |
//             |                                     target --A--> (anim)   +--Satchel--> item --A--> (anim)
//             |                                       |B: back to action   +--Wait / Seize---------> (anim)
//             +----------- (anim) when it ends -------+
//
//   idle --START or A on empty ground--> menu --End turn--> (anim) --> foe --nobody left--> (anim) --> dawn
//                                         |--Auto turn--> auto --nobody left--> (anim) --> foe
//                                         |--How to play--> help --> menu
//                                         +--Rewind turn--> idle (with the board put back)
//
//   any (anim) with the battle decided --> over --A--> the result scene
//
// "(anim)" is the state that plays the animation queue and then moves on
// to whatever state it was told to. Set TRACE to true and every change of
// state is written to the Output panel: the quickest way to see the
// machine work, and to find the state you are stuck in.

export const TRACE = false;

// What the states share. Only the states write to it.
export const turn = {
  state: 'none',
  unit: null,              // the unit being moved
  reach: null,             // its flood (see range.js)
  fromX: 0, fromY: 0,      // where it stood before its move, for undo
  canUndo: true,
  foes: [], friends: [],   // who it could attack or mend from where it stands
  kind: 'attack', pick: 0, // the target state: which list, which entry
  menu: null,              // the list on screen, if any
  after: 'idle',           // where (anim) goes when the queue is empty
  snap: null,              // the board at the start of this turn, for Rewind
  peek: null,              // a unit whose reach is being shown
  scores: null,            // AI scores to draw (see debug.js)
  note: 0,                 // frames left to show the "cannot take back" note
};

const STATES = {};

export function addState(name, def) {
  STATES[name] = def;
}

export function go(name, arg) {
  if (TRACE) log('turn:', turn.state, '->', name);
  turn.state = name;
  const s = STATES[name];
  if (s.enter) s.enter(arg);
}

export function updateTurn() {
  STATES[turn.state].update();
}

// Each state may add to the board (camera on) and to the HUD (camera off).
export function drawTurnBoard() { const s = STATES[turn.state]; if (s && s.board) s.board(); }
export function drawTurnHud() { const s = STATES[turn.state]; if (s && s.hud) s.hud(); }
export function turnHint() { const s = STATES[turn.state]; return s && s.hint ? s.hint() : ''; }
export function showsCursor() { const s = STATES[turn.state]; return !!(s && s.cursor); }
`;

export const YOU = String.raw`
// battle/you.js: the states the player drives.
//
//   idle     the cursor roams; choose a unit
//   move     its range is lit; choose where it goes
//   action   it has walked; choose what it does (a list)
//   target   choose whom; the forecast shows the numbers
//   item     choose something from the satchel (a list)
//
// Notice what is NOT here: no damage sums, no path finding, no rules
// about who may do what. Every state asks battle/range.js or
// battle/act.js, shows the answer, and waits for a button.

import { B, at, spot, unitAt, living } from './board.js';
import { klass } from './units.js';
import { reachOf, canStop, threatOf, targetsFrom, patientsFrom } from './range.js';
import { astar } from './path.js';
import { doMove, undoMove, doAttack, doHeal, doItem, doSeize, doWait, canSeize, ITEM } from './act.js';
import { turn, addState, go } from './turn.js';
import { cam, cur, shade, clearShade, moveCursor, jumpCursor, hoverCell, shown, syncViews } from './view.js';
import { play } from './anim.js';
import { drawForecast } from './hud.js';
import { probe, drawScores } from './debug.js';
import { endTurn } from './them.js';
import { opts, C } from '../state.js';
import { pad, okWord, backWord } from '../input.js';
import { snd } from '../fx.js';
import { makeList, updateList, drawList } from '../ui/list.js';

// A click on the strips of text is not a click on the board.
function clickedOff() { return pad.click && hoverCell() < 0; }

function commit(events) {
  clearShade();
  play(events);
  go('anim', 'idle');
}

// L / R (or the wheel): hop to the next unit that still has a move.
function hop(d) {
  const ready = living('you').filter((u) => !u.done);
  if (!ready.length) return;
  const k = ready.findIndex((u) => u.x === cur.x && u.y === cur.y);
  const u = ready[(k + d + ready.length) % ready.length];
  jumpCursor(u.x, u.y);
  snd('tick', 6);
}

// Light up where a unit you do not control could strike.
function peekAt(u) {
  turn.peek = u;
  clearShade();
  if (u) shade.strike = threatOf(u, reachOf(u, false), false);
}

addState('idle', {
  cursor: true,
  enter() {
    turn.unit = null;
    turn.scores = null;
    peekAt(null);
    // everybody has acted: hand over without making the player open the menu
    if (!living('you').some((u) => !u.done)) endTurn();
  },
  update() {
    const moved = moveCursor();
    if (pad.next) hop(pad.next);
    if (pad.info) { opts.scores = !opts.scores; snd('tick', 6); }
    const u = unitAt(cur.x, cur.y), seen = u && shown(u) ? u : null;
    // with the overlay on, pointing at a unit asks the AI what it would do
    if (!opts.scores) turn.scores = null;
    else if (moved || pad.info || pad.next) turn.scores = seen ? probe(seen) : null;
    if (pad.menu) return go('menu');
    if (pad.back) { if (turn.peek) { peekAt(null); snd('back', 6); } return; }
    if (!pad.ok || clickedOff()) return;
    if (seen && seen.side === 'you' && !seen.done) { snd('pick', 6); return go('move', seen); }
    if (seen) { peekAt(turn.peek === seen ? null : seen); snd('tick', 6); return; }
    go('menu');
  },
  board() { drawScores(turn.scores); },
  hint() { return okWord() + ' CHOOSE  {START} MENU'; },
});

// The route under the cursor, by A*. It may only use squares the flood
// said are within reach, so its cost can never be more than the unit has.
function planRoute() {
  const u = turn.unit, i = at(cur.x, cur.y);
  shade.route = canStop(u, turn.reach, i, true)
    ? astar(spot(u), i, klass(u).kind, (c) => turn.reach.cost[c] <= u.mov)
    : null;
}

addState('move', {
  cursor: true,
  enter(u) {
    turn.unit = u;
    turn.fromX = u.x;
    turn.fromY = u.y;
    turn.reach = reachOf(u, true);
    shade.walk = turn.reach.cost.map((c, i) => canStop(u, turn.reach, i, true));
    shade.strike = threatOf(u, turn.reach, true);
    jumpCursor(u.x, u.y);
    planRoute();
  },
  update() {
    const u = turn.unit;
    if (moveCursor()) planRoute();
    if (pad.back) { snd('back', 6); clearShade(); return go('idle'); }
    if (!pad.ok || clickedOff()) return;
    if (!shade.route) { snd('nope', 6); return; }
    const res = doMove(u, shade.route);
    // UNDO RULE: a move can be taken back unless it showed you something
    // new. Otherwise you could scout the fog for free, one step at a time.
    turn.canUndo = !res.ambush && res.fresh === 0;
    clearShade();
    play(res.events);
    go('anim', res.ambush ? 'idle' : 'action');
  },
  hint() { return okWord() + ' GO  ' + backWord() + ' BACK'; },
});

addState('action', {
  enter() {
    const u = turn.unit, rows = [];
    turn.foes = targetsFrom(u, u.x, u.y, true);
    turn.friends = klass(u).weapon === 'staff' ? patientsFrom(u, u.x, u.y) : [];
    if (canSeize(u)) rows.push({ id: 'seize', label: 'Seize', hint: 'Take the gate and win.' });
    if (turn.foes.length) rows.push({ id: 'attack', label: 'Attack' });
    if (turn.friends.length) rows.push({ id: 'heal', label: 'Mend' });
    if (Object.keys(B.bag).some((id) => B.bag[id] > 0)) rows.push({ id: 'item', label: 'Satchel' });
    rows.push({ id: 'wait', label: 'Wait' });
    // beside the unit, on whichever side has more room
    const sx = u.x * 16 - cam.tx, sy = u.y * 16 - cam.ty;
    turn.menu = makeList(rows, { x: sx < 120 ? sx + 22 : sx - 62, y: sy - 6, w: 56 });
    clearShade();
    shade.strike = shade.walk = null;
    jumpCursor(u.x, u.y);
  },
  update() {
    const u = turn.unit, got = updateList(turn.menu);
    if (turn.note > 0) turn.note--;
    if (got === 'back') {
      if (!turn.canUndo) { snd('nope', 6); turn.note = 90; return; }
      undoMove(u, turn.fromX, turn.fromY);
      syncViews();
      return go('move', u);
    }
    if (got === 'attack' || got === 'heal') return go('target', got);
    if (got === 'item') return go('item');
    if (got === 'seize') return commit(doSeize(u));
    if (got === 'wait') return commit(doWait(u));
  },
  hud() {
    drawList(turn.menu);
    if (turn.note > 0) {
      panel(30, 120, 180, 13, C.INK, C.RED);
      print('NO TAKING BACK: YOU SAW SOMETHING NEW', 38, 124, C.CREAM);
    }
  },
  hint() { return okWord() + ' CHOOSE  ' + backWord() + ' UNDO'; },
});

addState('target', {
  cursor: true,
  enter(kind) {
    turn.kind = kind;
    turn.pick = 0;
    this.aim();
  },
  list() { return turn.kind === 'heal' ? turn.friends : turn.foes; },
  aim() {
    const t = this.list()[turn.pick];
    jumpCursor(t.x, t.y);
    const marks = new Array(B.w * B.h).fill(false);
    for (const o of this.list()) marks[spot(o)] = true;
    shade.strike = turn.kind === 'heal' ? null : marks;
    shade.mend = turn.kind === 'heal' ? marks : null;
  },
  update() {
    const list = this.list(), n = list.length;
    let pick = turn.pick;
    if (pad.mouse) {
      const k = list.findIndex((o) => spot(o) === hoverCell());
      if (k >= 0) pick = k;
    } else if (pad.dx || pad.dy) {
      pick = (pick + (pad.dx || pad.dy) + n) % n;
    }
    if (pick !== turn.pick) { turn.pick = pick; this.aim(); snd('tick', 6); }
    if (pad.back) { snd('back', 6); clearShade(); return go('action'); }
    if (!pad.ok) return;
    if (pad.click && hoverCell() !== spot(list[turn.pick])) return;      // click the target itself to confirm
    snd('pick', 6);
    const u = turn.unit, t = list[turn.pick];
    commit(turn.kind === 'heal' ? doHeal(u, t) : doAttack(u, t));
  },
  hud() { drawForecast(turn.unit, this.list()[turn.pick], turn.kind); },
  hint() { return (pad.mouse ? 'CLICK THE TARGET' : '{DPAD} WHO  {A} STRIKE') + '  ' + backWord() + ' BACK'; },
});

addState('item', {
  enter() {
    const rows = [];
    for (const id in B.bag) {
      if (B.bag[id] > 0) rows.push({ id, label: ITEM[id].name, note: 'x' + B.bag[id], hint: ITEM[id].text });
    }
    turn.menu = makeList(rows, { title: 'SATCHEL', y: 30 });
  },
  update() {
    const got = updateList(turn.menu);
    if (got === 'back') return go('action');
    if (got) commit(doItem(turn.unit, got));
  },
  hud() { drawList(turn.menu); },
  hint() { return okWord() + ' USE  ' + backWord() + ' BACK'; },
});
`;

export const THEM = String.raw`
// battle/them.js: the states that run by themselves, and the camp menu.
//
//   anim   play the animation queue, then go where it was told
//   dawn   your phase begins: take the snapshot, save the game
//   foe    the Tollmen's phase: one unit thinks per call
//   auto   your own phase, played by the same AI
//   menu   the camp menu (a list);  help: the how-to-play card
//   over   the battle is decided: show it, wait for a button

import { B, living } from './board.js';
import { toRoster } from './units.js';
import { MAPS } from './setup.js';
import { endPhase, snapshot, restore } from './phase.js';
import { aiStep, aiStats } from './aiturn.js';
import { turn, addState, go } from './turn.js';
import { jumpCursor, syncViews, clearShade, shown } from './view.js';
import { play, animBusy, updateAnim, clearAnim } from './anim.js';
import { drawXp } from './hud.js';
import { drawScores } from './debug.js';
import { camp, opts, scenes, pass, saveCamp, recruit, C } from '../state.js';
import { pad, okWord } from '../input.js';
import { snd, banner, centre } from '../fx.js';
import { makeList, updateList, drawList } from '../ui/list.js';
import { drawHelp, HELP_PAGES } from '../scenes/howto.js';

addState('anim', {
  enter(after) { turn.after = after; },
  update() {
    updateAnim();
    if (animBusy()) return;
    syncViews();                       // the queue is empty: views snap to the truth
    go(B.over ? 'over' : turn.after);
  },
  board() { if (opts.scores) drawScores(turn.scores); },
  hud() { drawXp(); },
  hint() { return pad.mouse ? 'HOLD THE BUTTON TO HURRY' : 'HOLD {A} TO HURRY'; },
});

// The start of your phase. The snapshot taken here is what "Rewind turn"
// goes back to, and it is also the save file: quit now and you come back
// to exactly this moment, dice and all.
addState('dawn', {
  enter() {
    turn.snap = snapshot();
    camp.battle = turn.snap;
    saveCamp();
    const lord = living('you').find((u) => u.lord);
    if (lord) jumpCursor(lord.x, lord.y);
    go('idle');
  },
  update() {},
});

// Hand the turn over. (The idle state calls this by itself when everyone has acted.)
export function endTurn() {
  clearShade();
  turn.scores = null;
  play(endPhase());
  go('anim', 'foe');
}

// One computer-played phase. While an animation is playing it only plays
// it; when the queue is empty it asks the AI for ONE more unit's turn.
function aiState(side, done) {
  return {
    update() {
      if (animBusy()) { updateAnim(); return; }
      syncViews();
      if (B.over) return go('over');
      if (side === 'you' && pad.back) return go('idle');      // B stops the auto turn
      const events = aiStep(side);
      if (!events) { turn.scores = null; return done(); }
      const u = B.units.find((o) => o.id === aiStats.last.id);
      turn.scores = opts.scores && shown(u) ? aiStats.last : null;
      play(events);
    },
    board() { drawScores(turn.scores); },
    hud() { drawXp(); },
    hint() { return side === 'you' ? '{B} STOP  {A} HURRY' : pad.mouse ? 'HOLD THE BUTTON TO HURRY' : 'HOLD {A} TO HURRY'; },
  };
}

addState('foe', aiState('foe', () => { play(endPhase()); go('anim', 'dawn'); }));
addState('auto', aiState('you', endTurn));

function campRows() {
  return [
    { id: 'end', label: 'End turn', hint: 'The Tollmen move next.' },
    { id: 'auto', label: 'Auto turn', hint: 'The militia think for themselves this turn. The same AI the Tollmen use.' },
    { id: 'rewind', label: 'Rewind turn', note: 'x' + B.rewinds, off: B.rewinds < 1, hint: 'Start this turn again. The same moves will roll the same dice.' },
    { id: 'scores', label: 'AI scores', note: opts.scores ? 'ON' : 'OFF', hint: 'Draw what the computer thinks each square is worth.' },
    { id: 'fast', label: 'Fast', note: opts.fast ? 'ON' : 'OFF', hint: 'Play every animation three times as quickly.' },
    { id: 'help', label: 'How to play' },
    { id: 'quit', label: 'Save and quit', hint: 'Back to the title. You will return to the start of this turn.' },
  ];
}

addState('menu', {
  enter(keep) {
    const sel = keep && turn.menu ? turn.menu.sel : 0;
    turn.menu = makeList(campRows(), { title: MAPS[B.chapter].name.toUpperCase(), y: 16 });
    turn.menu.sel = sel;
  },
  update() {
    const got = updateList(turn.menu);
    if (got === 'back' || pad.menu) return go('idle');
    if (got === 'end') return endTurn();
    if (got === 'auto') return go('auto');
    if (got === 'help') { turn.pick = 0; return go('help'); }
    if (got === 'scores') { opts.scores = !opts.scores; return go('menu', true); }
    if (got === 'fast') { opts.fast = !opts.fast; return go('menu', true); }
    if (got === 'quit') return scene(scenes.title, 'fade');
    if (got === 'rewind') {
      // Put the whole board back, dice included, but keep the count of
      // rewinds going down: so that number is carried across the restore.
      const left = B.rewinds - 1;
      restore(turn.snap);
      B.rewinds = left;
      clearAnim();
      syncViews();
      banner('Rewound', 'TURN ' + B.turn + ' STARTS AGAIN', C.YELLOW, 50);
      snd('word', 4);
      go('dawn');
    }
  },
  hud() { drawList(turn.menu); },
  hint() { return okWord() + ' CHOOSE'; },
});

addState('help', {
  update() {
    if (pad.dx) turn.pick = (turn.pick + pad.dx + HELP_PAGES) % HELP_PAGES;
    if (pad.ok) turn.pick++;
    if (pad.back || pad.menu || turn.pick >= HELP_PAGES) go('menu', true);
  },
  hud() { drawHelp(min(turn.pick, HELP_PAGES - 1)); },
});

// The battle is decided. Write the result into the campaign and move on.
function leave() {
  const def = MAPS[B.chapter];
  pass.result = { win: B.over.win, why: B.over.why, chapter: B.chapter, turns: B.turn, gift: def.gift, fresh: [] };
  camp.battle = null;
  if (B.over.win) {
    // the militia keep what they learned, whether they were standing at the end or not
    for (const m of camp.roster) {
      const u = B.units.find((o) => o.id === m.id);
      if (u) Object.assign(m, toRoster(u));
    }
    camp.bag = Object.assign({}, B.bag);
    for (const id in def.gift) camp.bag[id] = (camp.bag[id] || 0) + def.gift[id];
    camp.turns += B.turn;
    camp.chapter++;
    if (camp.chapter >= MAPS.length) camp.won = true;
    else pass.result.fresh = recruit();
  } else {
    camp.tries++;
  }
  saveCamp();
  scene(scenes.result, 'fade');
}

addState('over', {
  enter() {
    turn.note = 0;
    clearShade();
    music();
    snd(B.over.win ? 'win' : 'lose', 4);
  },
  update() {
    turn.note++;
    if (turn.note > 40 && (pad.ok || pad.menu)) leave();
  },
  hud() {
    const win = B.over.win, c = win ? C.YELLOW : C.RED;
    rectfill(0, 54, 240, 40, C.INK);
    rectfill(0, 55, 240, 1, c);
    rectfill(0, 92, 240, 1, c);
    centre(win ? 'Victory' : 'Defeat', 120, 60, c, { font: 'big', scale: 2 });
    centre(B.over.why.toUpperCase(), 120, 80, C.CREAM);
    if (turn.note > 40 && frame() % 40 < 28) centre(okWord() + ' CARRY ON', 120, 100, C.CREAM, { shadow: C.INK });
  },
});
`;
