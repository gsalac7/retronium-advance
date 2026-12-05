// =====================================================================
//  stockroom-verify.js: prove that every room of "Tuck Away" can be solved
// ---------------------------------------------------------------------
//  A puzzle with a room that cannot be solved is broken, and nobody can
//  tell by looking. So this tool takes the game exactly as it is built
//  (the same rules.js, solver.js and levels.js the player gets), runs
//  the game's own breadth-first solver on all 36 rooms, and checks:
//
//    1. every room can be solved at all;
//    2. the "par" written in stockroom-levels.js is the true fewest moves;
//    3. playing the solver's answer through the rules really does end
//       with every mark covered (the solver is not trusted blindly);
//    4. no room is bigger than the screen has space for.
//
//      node src/examples/stockroom-verify.js           check, exit 1 on a problem
//      node src/examples/stockroom-verify.js --moves   also print each answer
//
//  It is not a game file and not part of the cart: it is run by hand (or
//  by a test) after changing a level or a rule. Change a rule, and the
//  pars this prints are the new truth to copy into stockroom-levels.js.
// =====================================================================

import { compileProject } from '../console/modules.js';
import { example } from './stockroom.js';

const MAX_W = 13, MAX_H = 8;

/** Load the game's thinking files and hand back their exports. */
export function loadRules() {
  const cart = example.build();
  // a tiny main.js of our own that imports the three files and passes them out
  const probe = "import * as rules from './rules.js';\nimport * as solver from './solver.js';\nimport * as levels from './levels.js';\nglobalThis.__stockroom = { rules, solver, levels };";
  const files = cart.files.filter((f) => f.name !== 'main.js').concat([{ name: 'main.js', code: probe }]);
  // the only console words those files use are a few maths ones
  const api = { max: Math.max, min: Math.min, flr: Math.floor, ceil: Math.ceil, abs: Math.abs };
  compileProject(files, api).run('main.js');
  const out = globalThis.__stockroom;
  delete globalThis.__stockroom;
  return out;
}

/** Solve every room. Returns [{ n, world, name, par, best, states, ms, path, problem }]. */
export function verifyAll() {
  const { rules, solver, levels } = loadRules();
  const rows = [];
  for (let n = 0; n < levels.LEVEL_COUNT; n++) {
    const { world, def } = levels.levelDef(n);
    const level = levels.parseLevel(def);
    const t0 = performance.now();
    const search = solver.solve(level);
    const row = { n, world: world.name, name: def.name, par: def.par, best: search.path ? search.path.length : null, states: search.seen, ms: Math.round(performance.now() - t0), path: search.path, problem: '' };
    if (level.w > MAX_W || level.h > MAX_H) row.problem = `is ${level.w} x ${level.h}; the most that fits is ${MAX_W} x ${MAX_H}`;
    else if (search.status !== 'found') row.problem = 'cannot be solved';
    else if (row.best !== def.par) row.problem = `par says ${def.par} but the fewest moves is ${row.best}`;
    else {
      // play the answer back through the rules, one step at a time
      let state = level.start;
      for (const dir of search.path) {
        const r = rules.step(level, state, dir);
        if (!r) { row.problem = 'the answer contains a move the rules refuse'; break; }
        state = r.state;
      }
      if (!row.problem && !rules.isSolved(level, state)) row.problem = 'the answer does not solve it';
    }
    rows.push(row);
  }
  return rows;
}

// Run as a tool (not when a test imports it).
if (process.argv[1] && process.argv[1].endsWith('stockroom-verify.js')) {
  const showMoves = process.argv.includes('--moves');
  const rows = verifyAll();
  let world = '';
  for (const r of rows) {
    if (r.world !== world) { world = r.world; console.log('\n' + world); }
    console.log(`  ${String(r.n % 6 + 1)}  ${r.name.padEnd(18)} par ${String(r.best ?? '-').padStart(3)}   ${String(r.states).padStart(6)} states  ${String(r.ms).padStart(4)} ms${r.problem ? '   PROBLEM: ' + r.problem : ''}`);
    if (showMoves && r.path) console.log('       ' + r.path.map((d) => d[0]).join(''));
  }
  const bad = rows.filter((r) => r.problem);
  const total = rows.reduce((sum, r) => sum + r.states, 0);
  if (bad.length) { console.error(`\n${bad.length} room${bad.length > 1 ? 's have' : ' has'} a problem`); process.exit(1); }
  console.log(`\nall ${rows.length} rooms can be solved, and every par is the true fewest moves (${total} states searched)`);
}
