// =====================================================================
//  lantern-code-battle.js: the game's own code files, part 3 (the battle)
// ---------------------------------------------------------------------
//     scenes/battle.js    a small turn-based fight: the rules
//     ui/battle-view.js   how the fight is drawn
//  See lantern-code.js for how these texts become project files.
// =====================================================================

export const BATTLE = String.raw`
// scenes/battle.js: a turn-based fight.
//
// The rules are tiny on purpose, so the SHAPE is easy to see and grow:
//
//   phase "menu"    the player picks Attack / Guard / Item / Run
//   phase "target"  with two foes standing, pick which one to hit
//   phase "busy"    things are animating; buttons do nothing
//   phase "over"    won, lost or fled; we are about to leave
//
// Nothing happens instantly. An action starts a tween or two for the
// movement and uses later(frames, job) to say what comes next. That
// little timer list is what strings a whole round together:
//   Wren acts -> each living foe acts in turn -> back to the menu.

import { scenes, go } from "./list.js";
import { game, useTonic } from "../state.js";
import { cellToPixel } from "../maps.js";
import { makeMenu, moveMenu, drawMenu, picked } from "../ui/menu.js";
import { drawBattle } from "../ui/battle-view.js";
import bestiary from "../data/enemies.json";

const menu = makeMenu(["Attack", "Guard", "Item", "Run"]);
const wren = { x: 0, y: 44, homeX: 186, flash: 0, striking: false };
let foes = [];        // { name, hp, atk, sprite, x, y, homeX, flash, scale }
let phase = "busy";
let guarding = false;
let target = 0;       // which foe the cursor is on
let message = "";
let timers = [];      // { left, job }: jobs waiting for their moment
let pops = [];        // damage numbers floating up

function later(frames, job) { timers.push({ left: frames, job }); }
function tell(text) { message = text; }
function standing() { return foes.filter((f) => f.hp > 0); }

function pop(text, x, y, colour) {
  const p = { text: String(text), x, y, colour, left: 45 };
  pops.push(p);
  tween(p, { y: y - 14 }, 30);
}

// ---- hitting and being hit: all the "juice" lives in these two ----

function hurtFoe(f, amount) {
  f.hp = max(0, f.hp - amount);
  f.flash = 12;
  sfx("hit");
  shake(3, 8);
  burst(f.x + 16, f.y + 16, [2, 6, 5, 4], 14, { speed: 2, life: 20 });
  pop(amount, f.x + 12, f.y + 6, 6);
  if (f.hp === 0) tween(f, { scale: 0 }, 25, { ease: "in", delay: 12 });   // shrink away
}

function hurtWren(amount) {
  game.hp = max(0, game.hp - amount);
  wren.flash = 12;
  sfx("hurt");
  shake(4, 10);
  burst(wren.x + 16, wren.y + 24, [2, 5, 4], 10, { speed: 1.5, life: 20 });
  pop(amount, wren.x + 12, wren.y - 4, 2);
}

// ---- Wren's turn ----

function attack(f) {
  phase = "busy";
  tell("Wren strikes the " + f.name + "!");
  wren.striking = true;
  // dash in, land the blow at the far end of the dash, walk back
  tween(wren, { x: f.x + 40 }, 10, { ease: "in", then: () => {
    hurtFoe(f, 4 + rndi(3));
    wren.striking = false;
    tween(wren, { x: wren.homeX }, 16);
  } });
  later(55, afterWren);
}

function choose(what) {
  if (what === "Attack") {
    const left = standing();
    if (left.length === 1) return attack(left[0]);
    phase = "target";
    target = foes.indexOf(left[0]);
    sfx("confirm");
    tell("Strike which one? ({B} goes back)");
  }
  if (what === "Guard") {
    guarding = true;
    phase = "busy";
    sfx("confirm");
    tell("Wren braces. Blows will hurt half as much.");
    later(35, foesTurn);
  }
  if (what === "Item") {
    const healed = useTonic();
    if (!healed) {
      sfx("cancel");
      return tell(game.items.tonic ? "Wren feels fine already." : "No tonics left.");
    }
    phase = "busy";
    sfx("heal");
    burst(wren.x + 16, wren.y + 30, [2, 7, 8], 18, { speed: 1, life: 40, gravity: -0.03 });
    pop("+" + healed, wren.x + 8, wren.y - 2, 7);
    tell("Wren drinks a tonic.");
    later(45, foesTurn);
  }
  if (what === "Run") {
    phase = "busy";
    if (rnd() < 0.6) {
      phase = "over";
      sfx("flee");
      tell("Wren slips away!");
      tween(wren, { x: 260 }, 30, "in");
      later(35, () => go("world"));
    } else {
      sfx("cancel");
      tell("No way past!");
      later(40, foesTurn);
    }
  }
}

function afterWren() {
  if (standing().length === 0) return win();
  foesTurn();
}

// ---- the foes' turn: one after another, 50 frames apart ----

function foesTurn() {
  phase = "busy";
  const left = standing();
  left.forEach((f, i) => later(i * 50, () => foeAttack(f)));
  later(left.length * 50, endRound);
}

function foeAttack(f) {
  if (game.hp <= 0) return;
  tell("The " + f.name + " attacks!");
  tween(f, { x: f.homeX + 26 }, 8, { ease: "in", then: () => {
    let amount = f.atk + rndi(2);
    if (guarding) amount = ceil(amount / 2);
    hurtWren(amount);
    tween(f, { x: f.homeX }, 14);
  } });
}

function endRound() {
  guarding = false;
  if (game.hp <= 0) return lose();
  phase = "menu";
  tell("What will Wren do?");
}

// ---- endings ----

function win() {
  phase = "over";
  game.flags[game.fight.flag] = true;     // the world reads this: the Bramble is gone for good
  music();
  sfx("win");
  tell("Victory! The road is clear.");
  later(110, () => go("world"));
}

// Losing is gentle: Wren wakes up in the village, patched up.
function lose() {
  phase = "over";
  music();
  tell("Wren stumbles... everything goes dark.");
  later(110, () => {
    const p = cellToPixel(15, 10);
    Object.assign(game, { map: "village", x: p.x, y: p.y, dir: "down", hp: game.maxHp });
    game.note = "Wren wakes beside the lantern post. Mara has patched up every scratch.";
    go("world");
  });
}

export const battle = {
  init() {
    usemap("glade");
    camera();
    music("battle");
    foes = game.fight.foes.map((id, i) => ({ ...bestiary[id], homeX: 34 + i * 58, x: -48, y: 36 + i * 22, flash: 0, scale: 1 }));
    foes.forEach((f, i) => tween(f, { x: f.homeX }, 30, { ease: "back", delay: i * 8 }));
    Object.assign(wren, { x: 260, flash: 0, striking: false });
    tween(wren, { x: wren.homeX }, 30);
    timers = [];
    pops = [];
    guarding = false;
    menu.at = 0;
    phase = "busy";
    tell(foes.map((f) => f.name).join(" and ") + " block the road!");
    later(60, endRound);
  },

  update() {
    // run the jobs whose time has come (collected first: a job may add new ones)
    const due = timers.filter((tm) => --tm.left <= 0);
    timers = timers.filter((tm) => tm.left > 0);
    for (const tm of due) tm.job();

    for (const f of foes) f.flash = max(0, f.flash - 1);
    wren.flash = max(0, wren.flash - 1);
    pops = pops.filter((p) => --p.left > 0);

    if (phase === "menu") {
      moveMenu(menu);
      if (btnp("a")) choose(picked(menu));
    } else if (phase === "target") {
      const left = standing();
      if (btnp("left") || btnp("right") || btnp("up") || btnp("down")) {
        target = foes.indexOf(left[(left.indexOf(foes[target]) + 1) % left.length]);
        sfx("move");
      }
      if (btnp("a")) attack(foes[target]);
      else if (btnp("b")) { phase = "menu"; sfx("cancel"); tell("What will Wren do?"); }
    }
  },

  // Drawing is in its own file (ui/battle-view.js); it only needs to look at these.
  draw() {
    drawBattle({ foes, wren, menu, phase, target, message, pops, guarding });
  },
};

scenes.battle = battle;
`;

export const BATTLE_VIEW = String.raw`
// ui/battle-view.js: drawing the battle.
//
// Kept apart from the rules in scenes/battle.js. The battle hands over
// one object describing the moment, and this file only looks at it:
//   { foes, wren, menu, phase, target, message, pops, guarding }

import { game } from "../state.js";
import { drawMenu } from "./menu.js";

// Palette 15 is all cream. Drawing a sprite with it on alternate frames
// is the classic "hit flash".
function white(who) {
  return who.flash % 4 > 1 ? 15 : undefined;
}

export function drawBattle(b) {
  cls(1);
  camera();
  layer(0);          // the "glade" map is the backdrop: one screen of grass and trees
  layer(1);
  layer(2);

  b.foes.forEach((f, i) => {
    if (f.scale < 0.05) return;                      // beaten and shrunk away
    const bob = sin(t() * 3 + i * 2) * 2;
    spr(f.sprite, f.x, f.y + bob, { w: 4, h: 4, scale: f.scale, pal: white(f) });
    if (f.hp > 0) print(f.name + " " + f.hp, f.x, f.y - 11, 2, { shadow: 1 });
  });
  // tile 520 is Wren ready, 524 is Wren mid-stride; drawn flipped to face the foes
  spr(b.wren.striking ? 524 : 520, b.wren.x, b.wren.y, { w: 4, h: 6, flipX: true, pal: white(b.wren) });
  if (b.phase === "target") {
    const f = b.foes[b.target];
    spr(832, f.x - 10 + (frame() % 30 < 15 ? 0 : 2), f.y + 12);
  }
  particles();       // sparks go over the fighters but under the panels
  for (const p of b.pops) print(p.text, p.x, p.y, p.colour, { shadow: 1 });

  panel(6, 4, 228, 16);
  print(b.message, 12, 8, 2);
  drawMenu(b.menu, 6, 104, 66, b.phase === "menu");
  panel(76, 104, 158, 53);
  print("Wren", 84, 111, 6);
  print("HP " + game.hp + "/" + game.maxHp, 84, 123, 2);
  rectfill(148, 124, 76, 5, 15);
  rectfill(148, 124, 76 * game.hp / game.maxHp, 5, game.hp > 8 ? 7 : 4);
  spr(833, 84, 137);
  print("Tonic x" + game.items.tonic, 95, 137, 2);
  if (b.guarding) print("Guarding", 170, 137, 9);
}
`;
