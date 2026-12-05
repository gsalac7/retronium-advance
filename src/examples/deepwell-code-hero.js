// =====================================================================
//  deepwell-code-hero.js: the game code of "Deepwell", part 3
// ---------------------------------------------------------------------
//  Wren. hero/core.js is the state machine and the numbers; ground.js,
//  air.js and other.js hold the twelve states; ladle.js is what a swing
//  or a stomp can hit; draw.js picks the picture.
//  No backticks or dollar-braces inside the text.
// =====================================================================

export const CORE = String.raw`
// hero/core.js: Wren as a state machine.
//
// Wren is always in exactly ONE state: idle, run, jump, fall, wall,
// dash, attack, pound, climb, swim, hurt or dead. Each state is a small
// object with enter() and update(), kept in the three files beside this
// one. NEXT below is the whole rulebook of which state may follow
// which, and go() is the only door between them.
//
// Why not a handful of booleans (jumping, dashing, attacking...)?
// Twelve booleans can be set in 4096 ways and only twelve of them make
// sense. Every bug of the kind "she dashed while dead" is one of the
// other 4084. With one state and a table, those cannot be written down.

import { hero, game, F } from '../state.js';
import { pad } from '../input.js';
import { has } from '../record.js';
import { moveX, moveY } from '../mover.js';
import { touching, waterAt, flagAt } from '../tiles.js';
import { hitStop } from '../fx.js';

// The numbers that are the feel of the game. Speeds are pixels per frame.
export const TUNE = {
  RUN: 1.5, ACCEL: 0.25, GRIP: 0.3, AIR: 0.16,
  JUMP: -4.9,             // about 3.4 blocks high: a 3-block ledge is easy, 4 is impossible
  JUMP2: -4.3,            // the second jump is a little weaker
  GRAVITY: 0.22,          // while rising with the button held
  FALL: 0.34,             // otherwise: a heavier fall feels snappy
  MAX_FALL: 4.6,
  CUT: -1.6,              // let go early and the rise is cut to this
  COYOTE: 6, BUFFER: 7,   // frames of kindness after a ledge / before landing
  DASH_SPEED: 4.5, DASH_TIME: 10, DASH_REST: 22,
  SLIDE: 0.9, KICK_X: 2.3, KICK_Y: -4.5, KICK_LOCK: 9,
  CLIMB: 1.1, SWIM: 1.2, STROKE: -2.3,
  POUND: 6,
  HURT_TIME: 16, INVULN: 70,
};

// The table of transitions: from each state, the states it may lead to.
export const NEXT = {
  idle: ['run', 'jump', 'fall', 'attack', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  run: ['idle', 'jump', 'fall', 'attack', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  jump: ['jump', 'fall', 'attack', 'pound', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  fall: ['idle', 'run', 'jump', 'wall', 'attack', 'pound', 'dash', 'climb', 'swim', 'hurt', 'dead'],
  wall: ['idle', 'jump', 'fall', 'swim', 'hurt', 'dead'],
  dash: ['idle', 'fall', 'swim', 'hurt', 'dead'],
  attack: ['idle', 'fall', 'swim', 'hurt', 'dead'],
  pound: ['idle', 'jump', 'swim', 'hurt', 'dead'],
  climb: ['idle', 'jump', 'fall', 'swim', 'hurt', 'dead'],
  swim: ['jump', 'fall', 'hurt', 'dead'],
  hurt: ['idle', 'fall', 'swim', 'dead'],
  dead: [],
};

const STATES = {};
export function define(name, state) { STATES[name] = state; }

// The only way to change state. A move the table does not list is refused
// and written to the Output panel, so a mistake shows up the first time
// it happens instead of as a strange bug an hour later.
export function go(name) {
  if (!NEXT[hero.state].includes(name)) { log('hero: no way from ' + hero.state + ' to ' + name); return false; }
  const from = hero.state;
  hero.state = name;
  hero.st = 0;                        // frames spent in this state
  if (STATES[name].enter) STATES[name].enter(from);
  return true;
}

export function resetHero(x, y) {
  Object.assign(hero, {
    x, y, w: 10, h: 14, vx: 0, vy: 0, face: 1,
    state: 'fall', st: 0, ground: false, ride: null,
    coyote: 0, buffer: 0, airJumps: 0, dashes: 1, dashRest: 0, lock: 0, drop: 0,
    wallSide: 0, letGo: 0, second: false, kick: false, bounce: false,
    hp: game.rec.hearts, inv: 0, rescue: false, flash: 0,
    safeX: x, safeY: y, swung: [], trail: [], squash: 0,
  });
}

// ---- pieces the states share ----

// Lean on the stick: speed up toward the top speed, or slow to a stop.
export function steer(accel, grip) {
  if (hero.lock > 0) { hero.lock--; return; }              // just kicked off a wall: no steering yet
  if (pad.x) {
    hero.vx += clamp(pad.x * TUNE.RUN - hero.vx, -accel, accel);
    hero.face = pad.x;
  } else {
    hero.vx -= clamp(hero.vx, -grip, grip);
  }
}

export function gravity() {
  const g = hero.vy < 0 && pad.jumpHeld ? TUNE.GRAVITY : TUNE.FALL;
  hero.vy = min(hero.vy + g, TUNE.MAX_FALL);
}

// Move by the velocity; remember what was underfoot.
export function step(drop) {
  if (moveX(hero, hero.vx)) hero.vx = 0;
  const r = moveY(hero, hero.vy, drop || hero.drop > 0);
  if (r.hit) hero.vy = 0;
  hero.ground = r.ground;
  hero.ride = r.raft;
}

export const vineAt = (px, py) => flagAt(px, py, F.VINE);

// Things several states may start. Each returns true if it changed state.
export function tryJump() {
  if (hero.buffer <= 0) return false;
  if (hero.coyote > 0) {
    // down + jump on a plank: fall through it instead
    if (pad.y > 0 && hero.ground && !solid(hero.x + 1, hero.y + hero.h) && !solid(hero.x + hero.w - 2, hero.y + hero.h) && !hero.ride) {
      hero.drop = 8; hero.buffer = 0; hero.coyote = 0;
      return go('fall');
    }
    hero.second = false;
    return go('jump');
  }
  if (pad.jump && has('double') && hero.airJumps > 0) { hero.airJumps--; hero.second = true; return go('jump'); }
  return false;
}
export function tryDash() {
  return pad.dash && has('dash') && hero.dashRest <= 0 && hero.dashes > 0 && go('dash');
}
export function tryAttack() {
  if (!pad.attack) return false;
  if (!hero.ground && pad.y > 0 && has('stomp')) return go('pound');
  return go('attack');
}
export function tryClimb() {
  const cx = hero.x + hero.w / 2;
  if (pad.y < 0 && vineAt(cx, hero.y + hero.h / 2)) return go('climb');
  if (pad.down && hero.ground && vineAt(cx, hero.y + hero.h + 1)) return go('climb');
  return false;
}

// Something hurt Wren. fromX: where it came from, to be knocked the other way.
// hazard: spikes or deep water, which also carry her back to safe ground.
export function damage(n, fromX, hazard) {
  if (hero.state === 'dead' || hero.state === 'hurt' || game.trans) return false;
  if (!hazard && (hero.inv > 0 || hero.state === 'dash')) return false;
  hero.hp -= n;
  hero.inv = TUNE.INVULN;
  hero.rescue = !!hazard;
  hero.flash = 1;
  hitStop(6);
  shake(3, 10);
  sfx('hurt');
  if (hero.hp <= 0) { hero.hp = 0; sfx('die'); return go('dead'); }
  hero.vx = (hero.x + 5 < fromX ? -1 : 1) * 1.8;
  hero.vy = -2.6;
  return go('hurt');
}

// One frame of Wren.
export function updateHero() {
  hero.st++;
  hero.buffer = pad.jump ? TUNE.BUFFER : hero.buffer - 1;
  hero.coyote = hero.ground ? TUNE.COYOTE : hero.coyote - 1;
  if (hero.ground) { hero.airJumps = 1; hero.dashes = 1; }
  if (hero.dashRest > 0) hero.dashRest--;
  if (hero.drop > 0) hero.drop--;
  if (hero.inv > 0) hero.inv--;
  hero.flash = max(0, hero.flash - 0.1);
  hero.squash *= 0.8;

  STATES[hero.state].update();

  if (hero.state === 'dead') return;
  // the world's own dangers, whatever state she is in
  const cx = hero.x + hero.w / 2, cy = hero.y + hero.h / 2;
  if (waterAt(cx, cy)) {
    if (has('swim')) { if (hero.state !== 'swim' && hero.state !== 'hurt') go('swim'); }
    else { if (hero.state !== 'hurt') { sfx('splash'); burst(cx, cy, [25, 24], 14, { angle: -PI / 2, spread: 1.6, speed: 2.4, gravity: 0.12 }); } damage(1, cx, true); }
  }
  if (touching(hero, F.SPIKE)) damage(1, cx, true);
  // remember the last really safe place: both feet on solid ground, and
  // no thorns within a step either side (or a rescue would land her on them)
  const feet = hero.y + hero.h - 2;
  if (hero.ground && !hero.ride && hero.inv === 0 && (hero.state === 'idle' || hero.state === 'run')
    && solid(hero.x, hero.y + hero.h + 1) && solid(hero.x + hero.w - 1, hero.y + hero.h + 1)
    && !flagAt(hero.x - 12, feet, F.SPIKE) && !flagAt(hero.x + hero.w + 12, feet, F.SPIKE)) {
    hero.safeX = hero.x; hero.safeY = hero.y;
  }
}
`;

export const GROUND = String.raw`
// hero/ground.js: the states with feet on the floor: idle, run, attack.

import { hero } from '../state.js';
import { pad } from '../input.js';
import { TUNE, define, go, steer, gravity, step, tryJump, tryDash, tryAttack, tryClimb } from './core.js';
import { strike } from './ladle.js';
import { puff } from '../fx.js';

// Shared by idle and run: everything you can start from the floor.
function onFloor() {
  steer(TUNE.ACCEL, TUNE.GRIP);
  gravity();
  step();
  if (!hero.ground) return go('fall');          // walked off a ledge (coyote time still allows a jump)
  return tryJump() || tryDash() || tryAttack() || tryClimb();
}

define('idle', {
  update() {
    if (onFloor()) return;
    if (pad.x) go('run');
  },
});

define('run', {
  update() {
    if (onFloor()) return;
    if (!pad.x && hero.vx === 0) return go('idle');
    if (hero.st % 14 === 7) puff(hero.x + 5, hero.y + hero.h, 2);      // a little dust every other step
  },
});

// A swing of the ladle: 14 frames, on the ground or in the air.
// Frames 3-9 can hit; before that is the wind-up, after it the recovery.
define('attack', {
  enter() {
    hero.swung = [];                  // each swing may hit each creature once
    sfx('swing');
  },
  update() {
    if (hero.ground) hero.vx *= 0.8;  // planted: slide to a stop
    else steer(TUNE.AIR, 0);
    gravity();
    step();
    if (hero.st >= 3 && hero.st <= 9) {
      strike({ x: hero.face > 0 ? hero.x + hero.w - 2 : hero.x - 16, y: hero.y - 3, w: 18, h: 19 });
    }
    if (hero.st >= 14) go(hero.ground ? 'idle' : 'fall');
  },
});
`;

export const AIR = String.raw`
// hero/air.js: the states off the floor: jump, fall, wall, dash, pound.

import { hero } from '../state.js';
import { pad } from '../input.js';
import { has } from '../record.js';
import { gripAt } from '../tiles.js';
import { moveY } from '../mover.js';
import { TUNE, define, go, steer, gravity, step, tryJump, tryDash, tryAttack, tryClimb } from './core.js';
import { stomp } from './ladle.js';
import { puff } from '../fx.js';

// Rising. The three ways in (floor, wall kick, second jump, bounce) differ
// only in the starting speed, so they share one state.
define('jump', {
  enter() {
    hero.vy = hero.bounce ? -3.9 : hero.kick ? TUNE.KICK_Y : hero.second ? TUNE.JUMP2 : TUNE.JUMP;
    if (!hero.bounce) sfx(hero.kick ? 'kick' : hero.second ? 'jump2' : 'jump');
    if (hero.second) burst(hero.x + 5, hero.y + hero.h, [40, 44], 8, { angle: PI / 2, spread: 1.2, speed: 1.4, life: 16 });
    else puff(hero.x + 5, hero.y + hero.h, 4);
    hero.kick = hero.bounce = false;
    hero.buffer = 0; hero.coyote = 0;
    hero.squash = -0.3;               // stretch tall for a moment
  },
  update() {
    steer(TUNE.AIR, 0);
    // let go early: a tap is a hop, a hold is a leap
    if (!pad.jumpHeld && hero.vy < TUNE.CUT) hero.vy = TUNE.CUT;
    gravity();
    step();
    if (tryJump() || tryDash() || tryAttack() || tryClimb()) return;
    if (hero.vy >= 0) go('fall');
  },
});

define('fall', {
  update() {
    steer(TUNE.AIR, 0);
    gravity();
    const speed = hero.vy;
    step();
    if (hero.ground) {
      if (speed > 2) { sfx('land'); puff(hero.x + 5, hero.y + hero.h, 5); hero.squash = 0.3; }
      return go(pad.x ? 'run' : 'idle');        // a buffered jump fires from there on the very next frame
    }
    if (tryJump() || tryDash() || tryAttack() || tryClimb()) return;
    // sliding down a wall: only with the charm, only while pushing into it
    if (has('wall') && pad.x && hero.vy > 0 && gripAt(hero, pad.x)) go('wall');
  },
});

define('wall', {
  enter() {
    hero.wallSide = pad.x;
    hero.face = pad.x;
    hero.letGo = 0;
    hero.airJumps = 1; hero.dashes = 1;         // a wall is as good as a floor for getting these back
    hero.vx = 0;
  },
  update() {
    hero.vy = min(hero.vy + 0.15, TUNE.SLIDE);  // a slow, steady slide
    const r = moveY(hero, hero.vy, false);
    hero.ground = r.ground;
    if (hero.st % 6 === 0) puff(hero.x + (hero.wallSide > 0 ? hero.w : 0), hero.y + 4, 1);
    if (hero.ground) return go('idle');
    if (!gripAt(hero, hero.wallSide)) return go('fall');
    // a few frames of grace before letting go, so "away + jump" in either order still kicks
    hero.letGo = pad.x === hero.wallSide ? 0 : hero.letGo + 1;
    if (hero.buffer > 0) {
      hero.vx = -hero.wallSide * TUNE.KICK_X;
      hero.face = -hero.wallSide;
      hero.lock = TUNE.KICK_LOCK;               // steering is off for a moment, so the kick carries
      hero.kick = true;
      return go('jump');
    }
    if (hero.letGo > 6) go('fall');
  },
});

// A burst sideways. Gravity is off and nothing alive can hurt her.
define('dash', {
  enter() {
    if (pad.x) hero.face = pad.x;
    hero.dashes--;
    hero.dashRest = TUNE.DASH_REST;
    hero.vx = hero.face * TUNE.DASH_SPEED;
    hero.vy = 0;
    hero.trail = [];
    sfx('dash');
  },
  update() {
    hero.vy = 0;
    const x = hero.x;
    step();
    hero.vy = 0;
    hero.trail.push({ x: hero.x, y: hero.y });
    if (hero.st >= TUNE.DASH_TIME || hero.x === x) {
      hero.vx = hero.face * TUNE.RUN;
      go(hero.ground ? 'idle' : 'fall');
    }
  },
});

// The stomp: hang for a moment (the warning to yourself), then straight down.
define('pound', {
  enter() {
    hero.vx = 0; hero.vy = -1.5;
    sfx('tell');
  },
  update() {
    if (hero.st < 8) hero.vy *= 0.7;
    else hero.vy = TUNE.POUND;
    step();
    if (hero.st < 8) return;
    const hit = stomp(hero.ground);
    if (hit === 'bounce') { hero.bounce = true; hero.airJumps = 1; hero.inv = max(hero.inv, 24); return go('jump'); }
    if (hero.ground && hit !== 'broke') { hero.squash = 0.4; go('idle'); }   // broke through: keep falling
  },
});
`;

export const OTHER = String.raw`
// hero/other.js: climb, swim, hurt and dead.

import { hero } from '../state.js';
import { pad } from '../input.js';
import { waterAt } from '../tiles.js';
import { moveX, moveY } from '../mover.js';
import { TUNE, define, go, gravity, step, vineAt } from './core.js';

define('climb', {
  enter() {
    hero.vx = hero.vy = 0;
    hero.x = flr((hero.x + hero.w / 2) / 16) * 16 + 3;       // centre on the vine
    hero.airJumps = 1; hero.dashes = 1;
  },
  update() {
    hero.vy = pad.y * TUNE.CLIMB;
    const r = moveY(hero, hero.vy, true);
    hero.vy = 0;
    const cx = hero.x + hero.w / 2;
    if (hero.buffer > 0) {
      if (pad.y > 0) return go('fall');
      hero.vx = pad.x * TUNE.RUN; hero.second = false;
      return go('jump');
    }
    if (r.ground && pad.y > 0) return go('idle');
    // off the end of the vine: at the top her feet land on the vine's top block
    if (!vineAt(cx, hero.y + hero.h / 2) && !vineAt(cx, hero.y + hero.h - 1)) go('fall');
  },
});

define('swim', {
  enter() {
    hero.vy *= 0.4;
    sfx('splash');
    burst(hero.x + 5, hero.y + 4, [25, 24], 10, { angle: -PI / 2, spread: 1.6, speed: 2, gravity: 0.12 });
  },
  update() {
    hero.airJumps = 1; hero.dashes = 1;
    if (pad.x) hero.face = pad.x;
    hero.vx += clamp(pad.x * TUNE.SWIM - hero.vx, -0.12, 0.12);
    hero.vy = clamp(hero.vy + 0.05 + pad.y * 0.12, -1.8, 1.3);     // sink slowly; the stick pushes up or down
    const cx = hero.x + hero.w / 2;
    if (hero.buffer > 0) {
      hero.buffer = 0;
      // at the surface a stroke becomes a real jump out of the water
      if (!waterAt(cx, hero.y - 4)) { hero.second = false; return go('jump'); }
      hero.vy = TUNE.STROKE;
      sfx('move');
    }
    if (moveX(hero, hero.vx)) hero.vx = 0;
    if (moveY(hero, hero.vy, true).hit) hero.vy = 0;
    hero.ground = false;
    if (hero.st % 20 === 0) burst(cx, hero.y, [25], 1, { angle: -PI / 2, spread: 0.4, speed: 0.5, life: 30, gravity: -0.01 });
    if (!waterAt(cx, hero.y + hero.h / 2)) go('fall');
  },
});

// Knocked back, no control. After a hazard she is carried to safe ground.
define('hurt', {
  update() {
    gravity();
    step();
    if (hero.st < TUNE.HURT_TIME) return;
    if (hero.rescue) { hero.x = hero.safeX; hero.y = hero.safeY; hero.vx = hero.vy = 0; hero.rescue = false; }
    go(hero.ground ? 'idle' : 'fall');
  },
});

// Nothing leads out of dead: play.js watches for it and wakes Wren at the last wellstone.
define('dead', {
  enter() { hero.vx = 0; hero.vy = -3; },
  update() {
    hero.vy = min(hero.vy + 0.2, 3);
    hero.y += hero.vy;
  },
});
`;

export const LADLE = String.raw`
// hero/ladle.js: what a swing or a stomp can hit.
//
// The states decide WHEN Wren hits. This file decides WHAT is hit:
// creatures, the boss, soft blocks, levers. One box in, effects out.

import { hero, game, F, BLOCK } from '../state.js';
import { foes, hurtFoe } from '../foes/base.js';
import { hitBoss } from '../bosses/common.js';
import { hitThings } from '../things.js';
import { breakBlock } from '../blocks.js';
import { flagAt } from '../tiles.js';
import { hitStop, puff } from '../fx.js';

export function strike(box) {
  let hit = false;
  for (const f of foes) {
    if (f.dead || hero.swung.includes(f) || !overlap(box, f)) continue;
    hero.swung.push(f);
    hit = hurtFoe(f, game.rec.dmg, hero.face) || hit;
  }
  if (game.boss && !hero.swung.includes(game.boss) && overlap(box, game.boss)) {
    hero.swung.push(game.boss);
    hit = hitBoss(game.rec.dmg, 'ladle') || hit;
  }
  if (!hero.swung.includes('things')) { if (hitThings(box)) { hero.swung.push('things'); hit = true; } }
  // soft blocks: test the blocks the box covers
  for (let y = box.y; y <= box.y + box.h; y += 8) for (let x = box.x; x <= box.x + box.w; x += 8) {
    if (flagAt(x, y, F.SOFT)) { breakBlock(flr(x / BLOCK), flr(y / BLOCK)); hit = true; }
  }
  if (hit) {
    hitStop(4);                                  // the freeze that makes it feel solid
    if (hero.ground) hero.vx = -hero.face * 1.2; // and a small push back
  }
  return hit;
}

// Called every frame of the fall. Returns 'bounce' (landed on something
// alive), 'broke' (went through a cracked floor) or nothing.
export function stomp(landed) {
  const feet = { x: hero.x - 2, y: hero.y + hero.h - 4, w: hero.w + 4, h: 10 };
  for (const f of foes) {
    if (f.dead || !overlap(feet, f)) continue;
    hurtFoe(f, game.rec.dmg * 2, hero.face);
    hitStop(6);
    sfx('pogo');
    return 'bounce';
  }
  if (game.boss && overlap(feet, game.boss) && hitBoss(game.rec.dmg + 2, 'pound')) { hitStop(8); sfx('pogo'); return 'bounce'; }
  if (!landed) return null;
  shake(3, 10);
  sfx('pound');
  hitStop(3);
  puff(hero.x - 4, hero.y + hero.h, 6); puff(hero.x + hero.w + 4, hero.y + hero.h, 6);
  let broke = false;
  for (const x of [hero.x, hero.x + hero.w - 1]) {
    const y = hero.y + hero.h + 2;
    if (flagAt(x, y, F.CRACK) || flagAt(x, y, F.SOFT)) { breakBlock(flr(x / BLOCK), flr(y / BLOCK)); broke = true; }
  }
  // the shock also rattles anything standing close by
  for (const f of foes) if (!f.dead && abs(f.x + f.w / 2 - hero.x - 5) < 30 && abs(f.y + f.h - hero.y - hero.h) < 10) hurtFoe(f, game.rec.dmg, sgn(f.x - hero.x));
  return broke ? 'broke' : null;
}
`;

export const HDRAW = String.raw`
// hero/draw.js: which picture, where.
//
// The state machine pays off again here: the picture is chosen by one
// lookup on hero.state, not by untangling a dozen booleans.
// The box that bumps into walls is 10x14; the picture is 16x16, so it is
// drawn 3 pixels to the left of the box and 2 above.

import { hero, T, PAL } from '../state.js';

const FRAME = { jump: 6, fall: 7, wall: 7, dash: 2, pound: 9, hurt: 7, dead: 7, swim: 6 };
const tile = (i) => T.HERO + i * 2;

export function drawHero() {
  const x = flr(hero.x) - 3, y = flr(hero.y) - 2, flip = hero.face < 0;
  const s = hero.state;
  // after-images behind a dash
  if (s === 'dash') hero.trail.forEach((p, i) => { if (i % 2 === 0) spr(tile(2), flr(p.x) - 3, flr(p.y) - 2, { w: 2, h: 2, flipX: flip, pal: PAL.COLD }); });
  if (hero.inv > 0 && s !== 'dash' && s !== 'dead' && flr(hero.inv / 3) % 2 === 0 && hero.flash <= 0) return;   // blink while safe from harm
  const o = { w: 2, h: 2, flipX: flip };
  if (hero.flash > 0.5) o.pal = PAL.FLASH;
  // squash and stretch, pinned at the feet
  if (abs(hero.squash) > 0.03) { o.scaleX = 1 + hero.squash; o.scaleY = 1 - hero.squash; o.oy = 16; }

  if (s === 'idle') aspr('wren idle', x, y, o);
  else if (s === 'run') aspr('wren run', x, y, o);
  else if (s === 'climb') spr(tile(10 + (flr(hero.y / 6) % 2)), x, y, o);
  else if (s === 'attack') {
    spr(tile(hero.st < 8 ? 8 : 9), x, y, o);
    if (hero.st >= 3 && hero.st <= 9) spr(hero.st < 7 ? T.SLASH : T.SLASH2, x + (flip ? -12 : 12), y - 1, { w: 2, h: 2, flipX: flip });
  } else if (s === 'pound') {
    spr(tile(9), x, y, { ...o, rot: hero.st < 8 ? hero.st * 0.2 * hero.face : (PI / 2) * hero.face });
  } else if (s === 'dead') {
    spr(tile(7), x, y, { ...o, rot: hero.st * 0.2, pal: hero.st % 6 < 3 ? PAL.FLASH : PAL.HERO });
  } else if (s === 'swim') {
    spr(tile(6 + (flr(hero.st / 12) % 2)), x, y, { ...o, rot: hero.vx * 0.25 });
  } else spr(tile(FRAME[s]), x, y, o);
  hitbox(hero.x, hero.y, hero.w, hero.h);
}
`;
