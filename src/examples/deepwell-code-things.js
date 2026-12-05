// =====================================================================
//  deepwell-code-things.js: the game code of "Deepwell", part 4
// ---------------------------------------------------------------------
//  The things in a room that are not alive: blocks that break and gates
//  that open (blocks.js), and charms, hearts, wellstones, levers, rafts
//  and the spring (things.js). No backticks or dollar-braces inside.
// =====================================================================

export const BLOCKS = String.raw`
// blocks.js: blocks that break, gates and doors that open.
//
// These are ordinary map tiles. Changing the world is always the same
// two steps: change the tile with mset (so it looks and collides right
// NOW) and write a fact in the save record (so the room is painted the
// same way next time). Skip the second step and the block grows back.

import { game, hero, T, BLOCK } from './state.js';
import { give, has } from './record.js';
import { setBlock } from './tiles.js';
import { banner } from './fx.js';

export function breakBlock(bx, by) {
  const room = game.room, ch = room.rows[by] && room.rows[by][bx];
  if (ch !== 'b' && ch !== 'c') return false;
  const list = game.rec.broken[room.id] || (game.rec.broken[room.id] = []);
  // A soft block breaks alone. A cracked floor gives way all at once:
  // every 'c' joined to this one goes too (a FLOOD FILL), so a stomp
  // anywhere on it opens the whole hole and the way back up is never
  // half blocked.
  const todo = [[bx, by]];
  while (todo.length) {
    const [x, y] = todo.pop();
    const cell = y * room.rows[0].length + x;
    if (!room.rows[y] || room.rows[y][x] !== ch || list.includes(cell)) continue;
    list.push(cell);
    setBlock(x, y, 0);
    burst(x * BLOCK + 8, y * BLOCK + 8, [23, 20, 19, 18], 10, { speed: 2.2, life: 26, gravity: 0.15, size: 2 });
    if (ch === 'c') todo.push([x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
  }
  sfx('break');
  shake(ch === 'c' ? 3 : 1, ch === 'c' ? 10 : 5);
  // a broken floor can be one of the world's locks: the room file says which flag it sets
  const g = room.gives && room.gives[ch];
  if (g && g.flag) give(g.flag);
  return true;
}

// Swap every block typed with one character for a tile (0 clears it).
export function paintAll(ch, tile) {
  const rows = game.room.rows;
  let n = 0;
  for (let by = 0; by < rows.length; by++) for (let bx = 0; bx < rows[0].length; bx++) if (rows[by][bx] === ch) {
    setBlock(bx, by, tile);
    burst(bx * BLOCK + 8, by * BLOCK + 8, [23, 19], 8, { speed: 1.4, life: 22 });
    n++;
  }
  return n;
}

export function openGates() {
  if (paintAll('G', 0)) { sfx('door'); shake(2, 8); }
}

// The key door: touch it with the key and it is gone for good.
let nagged = 0;
export function tryDoors() {
  const room = game.room, cy = hero.y + hero.h / 2;
  if (nagged > 0) nagged--;
  if (has('open_' + room.id)) return;
  const at = (x, y) => { const r = room.rows[flr(y / BLOCK)]; return r && r[flr(x / BLOCK)] === 'D'; };
  if (!at(hero.x - 3, cy) && !at(hero.x + hero.w + 2, cy) && !at(hero.x + 5, hero.y + hero.h + 3)) return;
  if (has('key')) {
    give('open_' + room.id);
    paintAll('D', 0);
    sfx('door'); shake(3, 14);
    banner('The door opens', '', 120);
  } else if (nagged === 0) {
    nagged = 240;
    sfx('nope');
    banner('Locked', 'It wants a key', 120);
  }
}
`;

export const THINGS = String.raw`
// things.js: charms, hearts, wellstones, levers, rafts, the spring.
//
// Every thing is a small object in one list with a one-letter kind (the
// same letter that places it in the room text). KINDS maps that letter
// to what it does each frame and how it is drawn: a table instead of a
// long if-else, so adding a new kind of thing is adding one entry.

import CHARMS from './data/charms.json';
import { game, hero, T, C, PAL } from './state.js';
import { has, give, took, take, saveGame } from './record.js';
import { rafts, fallAndSlide } from './mover.js';
import { banner, sparks } from './fx.js';
import { openGates } from './blocks.js';

export const things = [];

const RAFT_TRIP = 150;       // frames for a raft to cross once
const bob = (th) => sin((th.t + th.x) * 0.07) * 2;

function collect(th, title, text, sound) {
  th.gone = true;
  banner(title, text, 260);
  sfx(sound);
  sparks(th.x + 8, th.y + 8, [C.WHITE, C.CYAN, C.YELLOW], 24);
  game.stop = 24;                            // a long hit-stop: the world holds its breath
}

const pickup = (tile, onTake) => ({
  update(th) { if (overlap(hero, th)) onTake(th); },
  draw(th) {
    if ((th.t >> 3) % 4 === 0) circ(th.x + 8, th.y + 8 + bob(th), 9, C.GLOW);
    spr(tile, th.x, th.y + bob(th), { w: 2, h: 2 });
  },
});

const KINDS = {
  A: pickup(T.CHARM, (th) => { const c = CHARMS[th.flag]; give(th.flag); collect(th, c.name, c.how, 'charm'); }),
  '+': pickup(T.HEART, (th) => { take(th.id); game.rec.hearts++; hero.hp = game.rec.hearts; collect(th, 'Heart drop', 'One more heart', 'heart'); }),
  '*': pickup(T.TEMPER, (th) => { take(th.id); game.rec.dmg++; collect(th, 'Tempered ladle', 'It hits harder', 'heart'); }),
  K: pickup(T.KEY, (th) => { give('key'); collect(th, 'The well key', 'For the door at the bottom of the shaft', 'key'); }),

  // a small heart dropped by a creature: falls, waits, fades
  h: {
    update(th) {
      fallAndSlide(th, 0.2);
      if (th.t > 600) th.gone = true;
      if (overlap(hero, th) && hero.hp < game.rec.hearts) { hero.hp++; th.gone = true; sfx('pop'); sparks(th.x + 4, th.y + 4, [C.RED, C.PINK], 8); }
    },
    draw(th) { if (th.t < 480 || th.t % 8 < 4) spr(T.HUD_HEART, th.x, th.y); },
  },

  // The wellstone: touching it heals, moves the respawn point and writes the save.
  S: {
    update(th) {
      if (th.lit > 0) th.lit--;
      if (th.t === 1) th.away = !overlap(hero, th);      // waking up on a stone is not a new visit
      if (!overlap(hero, th)) { th.away = true; return; }
      if (!th.away) return;                  // one save per visit, not sixty a second
      th.away = false;
      th.lit = 90;
      hero.hp = game.rec.hearts;
      Object.assign(game.rec, { room: game.room.id, sx: th.x + 3, sy: th.y + 2 });
      saveGame();
      sfx('save');
      sparks(th.x + 8, th.y + 4, [C.CYAN, C.WHITE], 16);
    },
    draw(th) {
      spr(th.lit > 0 || game.rec.room === game.room.id ? T.SAVE_LIT : T.SAVE, th.x, th.y, { w: 2, h: 2 });
      if (th.lit > 30) print('SAVED', th.x - 2, th.y - 8 - (90 - th.lit) / 6, C.CYAN, { shadow: C.INK });
    },
  },

  L: {
    update() {},
    draw(th) { spr(has(th.flag) ? T.LEVER_ON : T.LEVER, th.x, th.y, { w: 2, h: 2 }); },
    hit(th) {
      if (has(th.flag)) return false;
      give(th.flag);
      sfx('lever');
      if (game.room.gate === th.flag) openGates();
      else banner('Something opened', 'far away', 120);
      return true;
    },
  },

  // Rafts glide between two points and carry whoever stands on them.
  '-': { update(th) { glide(th, 1, 0); }, draw: drawRaft },
  '|': { update(th) { glide(th, 0, -1); }, draw: drawRaft },

  E: {
    update(th) { if (overlap(hero, th) && !game.won) { game.won = true; sfx('win'); sparks(th.x + 8, th.y + 4, [C.CYAN, C.WHITE, C.SKY], 40); } },
    draw(th) { aspr('spring', th.x, th.y); if (th.t % 6 === 0) burst(th.x + 8, th.y + 2, [C.CYAN, C.WHITE], 1, { angle: -PI / 2, spread: 0.8, speed: 1.2, life: 26, gravity: 0.06 }); },
  },
};

// Ease from one end to the other and back: slow at the ends, so stepping on is easy.
function glide(th, dx, dy) {
  const k = (1 - cos(th.t * PI / RAFT_TRIP)) / 2;
  const nx = th.ox + dx * th.range * k, ny = round(th.oy + dy * th.range * k);
  if (hero.ride === th) {                    // carry Wren by exactly as much as the raft moved
    move(hero, nx - th.x, 0);
    hero.y = ny - hero.h;
  }
  th.x = nx; th.y = ny;
}
function drawRaft(th) { spr(T.RAFT, th.x, th.y, { w: 4, h: 1 }); }

export function spawnThing(ch, x, y, room, cell) {
  if (!KINDS[ch]) return;
  const th = { ch, x, y, w: 16, h: 16, t: 0, id: room.id + ':' + cell, away: true, lit: 0, vx: 0, vy: 0 };
  const g = room.gives && room.gives[ch];
  if (g && g.flag) th.flag = g.flag;
  if (ch === 'A' && has(th.flag)) return;
  if (ch === 'K' && has('key')) return;
  if ((ch === '+' || ch === '*') && took(th.id)) return;
  if (ch === '-' || ch === '|') {
    // each raft in a room starts half a cycle after the one before, so
    // two rafts in a row swing TOWARD each other and meet in the middle
    Object.assign(th, { w: 32, h: 6, ox: x, oy: y, range: (room.raft || 4) * 16, t: rafts.length * RAFT_TRIP });
    rafts.push(th);
  }
  things.push(th);
}

export function spawnDrop(x, y) {
  things.push({ ch: 'h', x, y, w: 8, h: 8, t: 0, vx: 0, vy: -2 });
}

export function updateThings() {
  for (const th of things) { th.t++; KINDS[th.ch].update(th); }
  for (let i = things.length - 1; i >= 0; i--) if (things[i].gone) things.splice(i, 1);
}

export function drawThings() {
  for (const th of things) KINDS[th.ch].draw(th);
}

// The ladle hit this box: does anything care? (Only levers, so far.)
export function hitThings(box) {
  let hit = false;
  for (const th of things) if (KINDS[th.ch].hit && overlap(box, th)) hit = KINDS[th.ch].hit(th) || hit;
  return hit;
}
`;
