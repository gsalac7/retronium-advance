// =====================================================================
//  homestead-code-scenes.js: the game's own code files, part 5 (screens)
// ---------------------------------------------------------------------
//     scenes/title.js   the title screen
//     scenes/howto.js   three pages of how to play
//     scenes/play.js    the conductor: walking about, one frame at a time
//     scenes/night.js   the clock spinning, then the day-end summary
//     scenes/year.js    the review at the end of each year (the "win")
// =====================================================================

export const TITLE = String.raw`
// scenes/title.js: the title screen.
//
// The farm map drifts by behind the name. Three choices; "New farm" asks
// first if there is a save to lose.

import { game, scenes, newGame } from "../state.js";
import { readInput, tap, over, ok, inp } from "../input.js";
import { hasSave, loadGame } from "../save.js";
import { applyLight } from "../light.js";
import { spawnForage } from "../goals.js";
import { ask, asking, updateAsk, drawAsk } from "../ui/ask.js";
import { snd, clearFx } from "../fx.js";

let options = [], at = 0;

function begin(fresh) {
  if (fresh) {
    // The seed decides this farm's weather and forage for ever. The frame count
    // when you press is as good as dice, and the same presses give the same farm.
    newGame(1000 + frame() * 7919);
    spawnForage();
  } else if (!loadGame()) return;
  scene(scenes.play, "fade");
}

const title = {
  init() {
    options = (hasSave() ? ["Continue"] : []).concat(["New farm", "How to play"]);
    at = 0;
    clearFx();
    usemap("farm");
    game.map = "farm";
    game.tod = 600;                       // a bright morning behind the title; starting or loading sets the real time
    music("title");
  },
  update() {
    readInput();
    if (asking.on) return updateAsk();
    let pick = ok() || btnp("start");
    if (tap("up")) { at = (at + options.length - 1) % options.length; snd("move"); }
    if (tap("down")) { at = (at + 1) % options.length; snd("move"); }
    options.forEach((o, i) => { if (over(80, 96 + i * 13, 80, 13)) { at = i; if (mbtnp(0)) pick = true; } });
    if (!pick) return;
    snd("ok");
    const choice = options[at];
    if (choice === "Continue") begin(false);
    else if (choice === "How to play") { scenes.howto.from = title; scene(scenes.howto); }
    else if (hasSave()) ask("Start a new farm?", [{ label: "Yes, start over", run: () => begin(true) }]);
    else begin(true);
  },
  draw() {
    applyLight();
    cls(1);
    camera(48 + sin(t() / 6) * 40, 40 + cos(t() / 7) * 24);
    layer(0); layer(1); layer(3);
    camera();
    rectfill(0, 22, W, 46, 1);
    line(0, 22, W, 22, 14); line(0, 67, W, 67, 14);
    const name = "Puddlewick";
    print(name, flr((W - textw(name, 3)) / 2), 30 + sin(t() * 2) * 1.5, 6, { scale: 3, shadow: 13 });
    print("a small farm, a small town", flr((W - textw("a small farm, a small town")) / 2), 56, 14);
    panel(74, 90, 92, options.length * 13 + 10, 1, 14);
    options.forEach((o, i) => {
      const y = 96 + i * 13, on = i === at;
      if (on) rectfill(78, y - 2, 84, 12, 13);
      print(o, 92, y, on ? 2 : 14);
      if (on) print(">", 82, y, 6);
    });
    print(inp.mouse ? "click to choose" : "{DPAD} choose   {A} start", 4, H - 9, 2, { font: "small", shadow: 1 });
    if (asking.on) drawAsk();
  },
};

scenes.title = title;
`;

export const HOWTO = String.raw`
// scenes/howto.js: how to play, in three short pages.
//
// The same pages are reached from the title and from the menu, so the
// scene remembers where to go back to in "from". The control names are
// written with {A} {B} tokens: print() turns them into the right key or
// gamepad button by itself, and the mouse gets its own line.

import { scenes } from "../state.js";
import { readInput, ok, back, inp } from "../input.js";
import { drawItem } from "../items.js";
import { P } from "../tiles.js";
import { snd } from "../fx.js";

const PAGES = [
  { title: "Your day", lines: [
    "{DPAD}  walk",
    "{A}  use what is in your hand, talk, pick up",
    "{L} {R}  choose from the hotbar",
    "{B}  open your bag    {START}  menu, save",
    "Mouse: click a square next to you. Wheel: hotbar.",
    "The white square shows what you will touch, and a word says what will happen.",
  ] },
  { title: "The farm", lines: [
    "Hoe the grass. Plant seeds. Water them.",
    "Crops grow at night, if their soil is wet. Rain does the watering for you.",
    "Sleep in your bed to end the day. The clock stops in menus.",
    "Sell at the stalls in town, or drop things in the bin by your door.",
    "Seeds only grow in their own season.",
  ] },
  { title: "The town", lines: [
    "Everyone keeps a timetable. Stalls open when their keeper is there.",
    "Talk every day. Give presents. Friends teach recipes.",
    "The board has small jobs. Take as long as you like.",
    "You cannot lose. A missed day costs nothing. Stay up too late and you just wake up at home.",
  ] },
];
let page = 0;

const howto = {
  from: null,
  init() { page = 0; },
  update() {
    readInput();
    if (back()) { snd("back"); scene(howto.from || scenes.title); return; }
    if (ok() || mbtnp(0) || btnp("right")) {
      snd("page");
      if (++page >= PAGES.length) scene(howto.from || scenes.title);
    }
    if (btnp("left") && page > 0) { page--; snd("page"); }
  },
  draw() {
    cls(1);
    panel(6, 6, W - 12, H - 12, 13, 14);
    const p = PAGES[min(page, PAGES.length - 1)];
    print(p.title, 16, 14, 6, { scale: 2 });
    print((page + 1) + " / " + PAGES.length, W - 40, 18, 14);
    [["hoe", "radish_seed", "can"], ["radish", "egg", "jam"], ["bread", "strawberry", "trout"]][min(page, 2)].forEach((id, i) => drawItem(id, 150 + i * 18, 12));
    let y = 38;
    for (const text of p.lines) {
      const lines = wrap(text, W - 40);
      print(lines, 18, y, 2);
      y += lines.split("\n").length * 9 + 5;
    }
    print(inp.mouse ? "click: next    right click: back" : "{A} next    {B} back", 16, H - 20, 14);
  },
};

scenes.howto = howto;
`;

export const PLAY = String.raw`
// scenes/play.js: the conductor.
//
// This file owns no rules. Its update() decides WHO gets this frame:
//
//   a question on screen?   only the question          (clock stopped)
//   a menu open?            only the menu              (clock stopped)
//   fishing?                only the float             (clock runs)
//   otherwise               the clock, the hotbar, the farmer, the button
//
// and its draw() paints back to front. If you wonder "when does X
// happen in a frame?", the answer is a line in this file.

import { game, scenes, HOTBAR } from "../state.js";
import { P } from "../tiles.js";
import { readInput, back, inp } from "../input.js";
import { clock, advance, MIDNIGHT } from "../clock.js";
import { MAPS, enterMap, follow, view } from "../world.js";
import { applyLight } from "../light.js";
import { drawWeather } from "../weather.js";
import { updateHero, drawHero, hero } from "../hero.js";
import { findTarget, useTarget, drawTarget } from "../tools.js";
import { updateAnimals, drawAnimals } from "../animals.js";
import { fishing, updateFishing, drawFishing } from "../fishing.js";
import { drawVillagers } from "../villagers.js";
import { drawForage } from "../goals.js";
import { isDone } from "../machines.js";
import { FARM_W, TS } from "../state.js";
import { screen } from "../ui/screen.js";
import { asking, updateAsk, drawAsk } from "../ui/ask.js";
import { openMenu } from "../ui/menu.js";
import { drawHud, hotbarSlotAt, selectSlot } from "../hud.js";
import { updateFx, drawFloats, drawToast, toast, snd, clearFx } from "../fx.js";

let dark = 0;          // counts down after walking through a door: the new place fades in

function travel(exit) {
  if (exit.door) snd("door");
  enterMap(exit.to, exit.tx, exit.ty, exit.dir);
  toast(MAPS[exit.to].title, 100);
  dark = 12;
}

const play = {
  init() {
    clearFx();
    clock.speed = 1;
    screen.top = null;
    asking.on = false;
    fishing.on = false;
    enterMap(game.map);
    applyLight(true);
    dark = 0;
  },

  update() {
    readInput();
    updateFx();
    if (dark > 0) dark--;
    if (asking.on) return updateAsk();
    if (screen.top) return screen.top.update();

    // time passes only when the farmer is free to act
    advance();
    if (game.tod >= MIDNIGHT) {
      say("Midnight. Your eyes will not stay open... Someone with a lantern walks you home.");
      scenes.night.nights = 1;
      scene(scenes.night, "fade");
      return;
    }
    if (game.map === "farm") updateAnimals();
    if (fishing.on) return updateFishing(btnp("a") || mbtnp(0), back());

    // the hotbar: shoulder buttons, the wheel, or a click on a slot
    if (btnp("l")) { selectSlot(game.sel - 1); snd("move"); }
    if (btnp("r")) { selectSlot(game.sel + 1); snd("move"); }
    if (mwheel() !== 0) { selectSlot(game.sel + sgn(mwheel())); snd("move"); }
    const slot = hotbarSlotAt();
    if (slot >= 0 && mbtnp(0)) { selectSlot(slot); snd("move"); return; }

    if (btnp("start")) return openMenu("menu");
    if (back()) return openMenu("bag");

    const exit = updateHero();
    if (exit) return travel(exit);
    follow();
    findTarget();
    useTarget(btnp("a") || (inp.mouse && mbtnp(0)), btn("a") || (inp.mouse && mbtn(0)));
  },

  draw() {
    applyLight();
    cls(1);
    camera(view.x, view.y);
    layer(0);
    layer(1);
    drawForage();
    drawTarget();
    drawVillagers();
    if (game.map === "farm") drawAnimals();
    drawHero();
    sprites();                     // everyone with a z, sorted, BEFORE the tree tops
    layer(3);
    if (game.map === "farm") {     // a bubble over every machine that has finished
      for (const key in game.objs) {
        if (isDone(game.objs[key])) spr(P.READY, (key % FARM_W) * TS + 4, flr(key / FARM_W) * TS - 8 + sin(t() * 4) * 1.5);
      }
    }
    drawFishing();
    particles();
    drawFloats();
    camera();
    if (!MAPS[game.map].indoors) drawWeather();
    fade(dark / 12);
    if (screen.top) screen.top.draw();           // a menu covers the screen: no HUD under it
    else drawHud(asking.on);
    drawToast();
    if (asking.on) drawAsk();
  },
};

scenes.play = play;
`;

export const NIGHT = String.raw`
// scenes/night.js: going to bed.
//
// Two halves:
//   asleep    the clock runs at SLEEP_SPEED until 6:00, with nothing else
//             going on: FAST-FORWARD is just a bigger number in clock.speed
//   summary   dayend.js does the night(s) in one call and hands back a
//             report, which is listed here. The farm is saved. Press to get up.
//
// "nights" is set by whoever sends you to bed: 1 for a sleep, 3 for a
// long rest. Passing out at midnight comes here too, with nothing lost.

import { game, scenes } from "../state.js";
import { P } from "../tiles.js";
import { readInput, ok, hint } from "../input.js";
import { clock, advance, timeText, dateText, year, MIDNIGHT, DAY_START, SEASON_NAMES } from "../clock.js";
import { passNights } from "../dayend.js";
import { today, weatherOn, WEATHER_WORDS } from "../weather.js";
import { saveGame } from "../save.js";
import { ITEM, drawItem } from "../items.js";
import { snd, clearFx } from "../fx.js";

const SLEEP_SPEED = 90;            // game minutes pass about 13 times a frame
const ICON = { sun: P.SUN, cloud: P.CLOUD, rain: P.RAIN, snow: P.SNOW };
let report = null, age = 0;

const night = {
  nights: 1,
  init() {
    report = null;
    age = 0;
    clearFx();
    clock.speed = SLEEP_SPEED;
    music("night");
    // you always wake up at home, by the bed
    game.map = "home"; game.x = 10 * 16 + 3; game.y = 2 * 16 + 8; game.dir = "down";
  },
  update() {
    readInput();
    age++;
    if (!report) {
      advance();
      if (game.tod < MIDNIGHT + DAY_START) return;
      clock.speed = 0;
      report = passNights(night.nights);       // <- the whole night happens on this line
      saveGame();
      snd("morning");
      age = 0;
      return;
    }
    if (age > 20 && (ok() || mbtnp(0))) {
      snd("ok");
      // a year has turned and its review has not been shown yet
      scene(year() - 1 > game.yearSeen ? scenes.year : scenes.play, "fade");
    }
  },
  draw() {
    resetpal();
    cls(report ? 13 : 10);
    if (!report) {
      for (let i = 0; i < 30; i++) pset((i * 71) % W, (i * 43) % 90, (i + flr(t() * 2)) % 5 ? 2 : 9);     // stars, some twinkling
      circfill(190, 34, 12, 2); circfill(185, 31, 11, 10);                                               // a moon
      print(timeText(), flr((W - textw(timeText(), 2)) / 2), 70, 2, 2);
      print("z z z", 108 + sin(t() * 2) * 3, 96, 9);
      return;
    }
    panel(14, 8, W - 28, H - 16, 1, 14);
    spr(ICON[today()], 22, 13, { w: 2, h: 2 });
    print(dateText() + ", year " + year(), 42, 14, 6);
    print(WEATHER_WORDS[today()] + " today", 42, 24, 14, { font: "small" });
    print("tomorrow: " + WEATHER_WORDS[weatherOn(game.day + 1)], 130, 24, 3, { font: "small" });
    let y = 36;
    const row = (text, c) => { print(wrap(text, W - 60), 24, y, c || 2); y += wrap(text, W - 60).split("\n").length * 9 + 2; };
    if (report.newSeason >= 0) row(SEASON_NAMES[report.newSeason] + " is here. Last season's crops have dried: the hoe turns them into hay.", 6);
    if (report.shipped.length) {
      report.shipped.slice(0, 6).forEach((s, i) => { drawItem(s.id, 24 + i * 30, y - 2); print("x" + s.n, 41 + i * 30, y + 5, 2, { font: "small" }); });
      y += 17;
      row("The bin sold for " + report.coins + " coins.", 6);
    } else row("Nothing was in the shipping bin.", 3);
    if (report.grew) row(report.grew + (report.grew === 1 ? " crop grew" : " crops grew") + (report.ripe ? ", " + report.ripe + " ready to pick." : "."));
    else if (report.ripe) row(report.ripe + " ready to pick.");
    if (report.thirsty) row(report.thirsty + " went thirsty and waited.", 5);
    if (report.fed + report.hungry) row(report.hungry ? report.hungry + " of your animals found the trough empty." : "The animals are fed and have something for you.", report.hungry ? 5 : 2);
    if (today() === "rain" || today() === "snow") row("It is wet out: the soil is watered for you.", 9);
    print("Saved.", 24, H - 22, 3, { font: "small" });
    if (age > 20) print(hint("Get up"), W - 30 - textw(hint("Get up")), H - 24, 2);
  },
};

scenes.night = night;
`;

export const YEAR = String.raw`
// scenes/year.js: a year in Puddlewick.
//
// A cosy game has no "you win" moment unless it makes one. This is it:
// on the first morning of each new year the game stops to look back at
// what you did, then hands the farm back for as long as you like.
// Nothing is scored against a target. It is a photograph, not an exam.

import { game, scenes } from "../state.js";
import { P } from "../tiles.js";
import { readInput, ok, hint } from "../input.js";
import { year } from "../clock.js";
import { FOLK, hearts } from "../villagers.js";
import { foundCount } from "../ui/journal.js";
import { logList } from "../items.js";
import { saveGame } from "../save.js";
import { snd } from "../fx.js";

let age = 0;

const yearScene = {
  init() {
    age = 0;
    game.yearSeen = year() - 1;
    saveGame();
    music("title");
    snd("heart");
  },
  update() {
    readInput();
    age++;
    if (age % 9 === 0 && age < 240) burst(rnd(W), rnd(40), [6, 5, 12, 2], 3, { speed: 0.6, life: 50, gravity: 0.03 });
    if (age > 40 && (ok() || mbtnp(0))) { snd("ok"); scene(scenes.play, "fade"); }
  },
  draw() {
    resetpal();
    cls(13);
    panel(10, 8, W - 20, H - 16, 1, 14);
    const head = "Year " + game.yearSeen + " in Puddlewick";
    print(head, flr((W - textw(head, 2)) / 2), 16, 6, { scale: 2, shadow: 13 });
    const s = game.stats, rows = [
      ["Coins earned", s.earned], ["Crops picked", s.picked], ["Things shipped", s.shipped], ["Fish caught", s.caught],
      ["Board requests", game.done.length + " of 12"], ["Collection log", foundCount() + " of " + logList().length], ["Animals", game.animals.length],
    ];
    rows.forEach(([label, value], i) => {
      if (age < 10 + i * 8) return;                      // the lines arrive one by one
      print(label, 24, 40 + i * 11, 14);
      print(value + "", 150 - textw(value + ""), 40 + i * 11, 2);
    });
    FOLK.forEach((v, i) => {
      spr(P.FOLK + v.sprite * 4, 164, 38 + i * 17, { w: 2, h: 2 });
      print(hearts(v.id) + "", 184, 44 + i * 17, 2);
      spr(P.HEART, 192, 43 + i * 17);
    });
    print("The farm is yours for as long as you like.", 24, 122, 7);
    if (age > 40) print(hint("Keep farming"), 24, 135, 2);
  },
};

scenes.year = yearScene;
`;
