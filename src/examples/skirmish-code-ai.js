// =====================================================================
//  skirmish-code-ai.js: the computer player of "Reedmarch"
// ---------------------------------------------------------------------
//  Two files of the project: battle/ai.js scores every square a unit
//  could walk to and everything it could do there, and battle/aiturn.js
//  plays a whole phase with it, one unit at a time. Like the rules, none
//  of this draws or waits, so the tests can play battles at full speed.
// =====================================================================

export const AI = String.raw`
// battle/ai.js: a computer player that weighs its options.
//
// This is a UTILITY AI. It has no rules like "if a weak enemy is near,
// attack". Instead, for ONE unit it lists every option it has:
//
//     every square it can stop on  x  { wait, attack each enemy in
//                                       reach from there, heal a friend }
//
// gives each option a SCORE (a "utility": how much it likes it), and
// takes the best. The score is a sum of small, separate opinions:
//
//     + dmg    x  damage it expects to deal
//     + kill   x  the chance the blow kills
//     - taken  x  damage it expects to take back
//     + step   x  how much nearer the square is to its goal
//     + cover  x  how good the ground is
//     - threat x  how many enemies could strike that square next turn
//     + heal   x  hit points mended
//
// The multipliers are the unit's TEMPERAMENT, one row of data/ai.json.
// A hunter and a guard run this same code; only the numbers differ.

import TEMPERS from '../data/ai.json';
import { B, spot } from './board.js';
import { klass, canFight } from './units.js';
import { flood, reachOf, canStop, targetsFrom, patientsFrom, threatOf } from './range.js';
import { forecast, expect, killChance } from './combat.js';
import { healPower } from './act.js';

export const TEMPER = {};
for (const row of TEMPERS) TEMPER[row.id] = row;

// Things worked out once per phase and shared by every unit of the side.
const memo = { side: '', danger: [], fields: {} };

// Call at the start of a side's phase.
export function planPhase(side) {
  memo.side = side;
  memo.fields = {};
  // DANGER: for every square, how many enemy units could strike it on
  // their next turn. One flood per enemy, done once, used by everyone.
  const danger = new Array(B.w * B.h).fill(0);
  for (const e of B.units) {
    if (e.dead || e.side === side || !canFight(e)) continue;
    const hot = threatOf(e, reachOf(e, false), false);
    for (let i = 0; i < hot.length; i++) if (hot[i]) danger[i]++;
  }
  memo.danger = danger;
}

// THE GOAL FIELD: the walking distance from every square to the unit's
// goal, by ONE flood that starts at the goal and spreads outward. "Is
// this square nearer the goal?" is then just a look-up, for any number of
// squares. Units of the same kind with the same goal share a field.
function goalField(u, w) {
  const kind = klass(u).kind;
  const foes = B.units.filter((o) => !o.dead && o.side !== u.side);
  let goal = w.goal, starts = [];
  if (goal === 'target' && B.target < 0) goal = 'foe';
  let key = goal + kind;
  if (goal === 'post') {
    starts = [(u.post % 1000) + flr(u.post / 1000) * B.w];
    key += u.id;
  } else if (goal === 'target') {
    starts = [B.target];
  } else if (goal === 'lord') {
    const vips = foes.filter((o) => o.lord || o.guest || o.boss);
    starts = (vips.length ? vips : foes).map(spot);
  } else if (goal === 'ally') {
    const friends = B.units.filter((o) => !o.dead && o.side === u.side && o !== u && canFight(o));
    const hurt = friends.filter((o) => o.hp < o.max);
    starts = (hurt.length ? hurt : friends).map(spot);
    key += u.id;
  } else {
    starts = foes.map(spot);
  }
  if (!starts.length) starts = [spot(u)];
  // friends move during the phase, so a field made from THEIR squares goes
  // stale (the plan is only remade when the OTHER side changes): make it fresh
  if (goal === 'ally') return flood(starts, kind, Infinity, null).cost;
  if (!memo.fields[key])memo.fields[key] = flood(starts, kind, Infinity, null).cost;
  return memo.fields[key];
}

// How good is attacking tgt from (x, y)?
function attackScore(u, tgt, x, y, w) {
  const f = forecast(u, tgt, x, y);
  const dealt = expect(f.me, tgt.hp), kill = killChance(f.me, tgt.hp);
  // a counter-attack only comes if the target lives through the first blow
  const taken = expect(f.them, u.hp) * (1 - kill);
  const vip = tgt.lord || tgt.guest || tgt.boss ? 1.5 : 1;     // leaders are worth more
  return (w.dmg * dealt + w.kill * kill) * vip - w.taken * taken;
}

// Squares worth a great deal by themselves: the gate for a seizing Wren,
// the jetty for Odo, the mill for a Tollman (and for Wren, who holds it).
function prize(u, i) {
  if (i !== B.target) return false;
  return (B.goal === 'seize' && u.lord) || (B.goal === 'escort' && u.guest) || (B.goal === 'defend' && (u.side === 'foe' || u.lord));
}

// Score everything u could do. Gives back:
//   best    { i, act, target, score }: the option it would take
//   cells   for every square it can stop on, the best score found there
//           (the debug overlay draws these)
//   reach   the flood, so the caller can read the walk out of it
// think() changes nothing: it is safe to call just to LOOK.
export function think(u) {
  if (memo.side !== u.side) planPhase(u.side);       // the plan on the table is the other side's
  const w = TEMPER[u.ai] || TEMPER.hunter;
  const reach = reachOf(u, false), field = goalField(u, w);
  const here = field[spot(u)], cells = {};
  let best = null;
  for (let i = 0; i < reach.cost.length; i++) {
    if (!canStop(u, reach, i, false)) continue;
    const x = i % B.w, y = flr(i / B.w), land = B.land[i];
    const nearer = field[i] === Infinity || here === Infinity ? 0 : here - field[i];
    // what the SQUARE is worth, whatever the unit then does on it
    let base = w.step * nearer + w.cover * (land.def + land.avo / 10) - w.threat * memo.danger[i];
    base -= reach.cost[i] * 0.01;                 // all else equal, the shorter walk
    if (prize(u, i)) base += 1000;
    else if (i === B.target && u.side === 'you' && B.goal !== 'defend') base -= 30;   // do not block the square a friend must reach
    let top = { i, act: B.goal === 'seize' && u.lord && i === B.target ? 'seize' : 'wait', target: null, score: base };
    for (const tgt of targetsFrom(u, x, y, false)) {
      const s = base + attackScore(u, tgt, x, y, w);
      if (s > top.score && top.act !== 'seize') top = { i, act: 'attack', target: tgt, score: s };
    }
    if (klass(u).weapon === 'staff') {
      for (const friend of patientsFrom(u, x, y)) {
        const s = base + w.heal * min(healPower(u), friend.max - friend.hp);
        if (s > top.score) top = { i, act: 'heal', target: friend, score: s };
      }
    }
    cells[i] = top.score;
    if (!best || top.score > best.score) best = top;
  }
  return { best, cells, reach };
}
`;

export const AITURN = String.raw`
// battle/aiturn.js: play a phase with the AI, one unit per call.
//
// aiStep(side) lets ONE unit think and act, and gives back the events.
// The battle screen calls it, plays the events, and calls it again: that
// spreads the thinking over many frames, so even a slow computer never
// freezes. The tests call it in a tight loop instead.

import { B } from './board.js';
import { klass } from './units.js';
import { pathFrom } from './range.js';
import { think, planPhase } from './ai.js';
import { doMove, doAttack, doHeal, doSeize, doWait } from './act.js';

export const aiStats = { options: 0, plans: 0, last: null };   // how much the last unit had to weigh (for the overlay and the tests)

let planned = '';

// Which unit goes next? Fighters first, healers after: by then the
// healers know who got hurt.
function nextUnit(side) {
  const ready = B.units.filter((u) => !u.dead && !u.done && u.side === side);
  return ready.find((u) => klass(u).weapon !== 'staff') || ready[0] || null;
}

// Do what think() chose.
export function carryOut(u, plan) {
  const best = plan.best;
  const events = doMove(u, pathFrom(plan.reach, best.i)).events;
  if (best.act === 'attack') return events.concat(doAttack(u, best.target));
  if (best.act === 'heal') return events.concat(doHeal(u, best.target));
  if (best.act === 'seize') return events.concat(doSeize(u));
  return events.concat(doWait(u));
}

// One unit of this side takes its turn. Gives back its events, or null
// when the side has nobody left to move (or the battle is over).
export function aiStep(side) {
  if (B.over) return null;
  // The danger map and the goal fields are shared by the whole side, so
  // they are made once per phase, and again only when the other side has
  // changed (somebody fell or was hurt). The stamp is a cheap fingerprint
  // of the other side: if it is the same as last time, so is the plan.
  let stamp = side + B.chapter + ':' + B.turn;
  for (const o of B.units) if (!o.dead && o.side !== side) stamp += ':' + (o.y * B.w + o.x) + '.' + o.hp;
  if (planned !== stamp) { planPhase(side); planned = stamp; aiStats.plans++; }
  const u = nextUnit(side);
  if (!u) return null;
  const plan = think(u);
  aiStats.options = Object.keys(plan.cells).length;
  aiStats.last = { id: u.id, cells: plan.cells, best: plan.best.i };     // kept for the score overlay
  return carryOut(u, plan);
}

// The whole phase at once, no pictures. Used by the tests.
export function aiPhase(side) {
  let n = 0;
  while (aiStep(side)) n++;
  return n;
}
`;
