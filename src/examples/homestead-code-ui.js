// =====================================================================
//  homestead-code-ui.js: the game's own code files, part 4 (menus)
// ---------------------------------------------------------------------
//     ui/screen.js   which full-screen menu is open
//     ui/grid.js     a grid of cells that works with D-pad, mouse and wheel
//     ui/ask.js      a small list of choices; the bed, the bin, the trough
//     ui/bag.js      the bag: pick a stack up, put it down somewhere else
//     ui/make.js     crafting and cooking
//     ui/journal.js  the collection log and the people page
//     ui/menu.js     the tabs that hold those, and the system page
//     ui/shopui.js   buying and selling at a stall
//     ui/board.js    the town board
//     hud.js         clock, coins, hotbar, the hint
// =====================================================================

export const SCREEN = String.raw`
// ui/screen.js: which menu is open.
//
// A "screen" is an object with update() and draw(), like a scene, but it
// sits ON TOP of the play scene: the farm stays drawn behind it and the
// clock stands still. Only one is open at a time. Keeping this in its
// own tiny file lets any file open a menu without importing play.js.

export const screen = { top: null };

export function openScreen(s) {
  screen.top = s;
  if (s.enter) s.enter();
}

export function closeScreen() {
  screen.top = null;
}
`;

export const GRID = String.raw`
// ui/grid.js: one grid, three ways to point at it.
//
// The bag, the recipe list, the shop and the log are all a grid of
// same-sized cells with one of them chosen. This file is that idea once:
//
//   D-pad   moves the choice a cell at a time (and repeats if held)
//   mouse   the cell under the pointer becomes the choice; a click picks it
//   wheel   scrolls, when there are more rows than fit
//
// The trick that keeps it simple: all three only ever change ONE number,
// g.at (which cell). Drawing and choosing read g.at and do not care who
// moved it.

import { tap, over, ok, inp } from "../input.js";
import { snd } from "../fx.js";

export function makeGrid(x, y, cols, rows, size) {
  return { x, y, cols, rows, size, at: 0, top: 0 };
}

// Where cell i is on screen, or null if it is scrolled out of sight.
export function cellBox(g, i) {
  const row = flr(i / g.cols) - g.top;
  if (row < 0 || row >= g.rows) return null;
  return { x: g.x + (i % g.cols) * g.size, y: g.y + row * g.size };
}

// Call every frame. count = how many cells hold something to choose.
// Returns true on the frame the chosen cell is picked (A or a click).
// repeat: holding A picks again and again (for buying ten of a thing).
export function gridInput(g, count, repeat) {
  if (count < 1) return false;
  const was = g.at, rowsAll = ceil(count / g.cols);
  let col = g.at % g.cols, row = flr(g.at / g.cols);
  if (tap("left")) col = (col + g.cols - 1) % g.cols;
  if (tap("right")) col = (col + 1) % g.cols;
  if (tap("up")) row = max(0, row - 1);
  if (tap("down")) row = min(rowsAll - 1, row + 1);
  g.at = min(count - 1, row * g.cols + col);

  // the wheel scrolls a row at a time
  const maxTop = max(0, rowsAll - g.rows);
  g.top = clamp(g.top + sgn(mwheel()) * (mwheel() !== 0 ? 1 : 0), 0, maxTop);
  // keys: keep the chosen cell in view
  if (!inp.mouse) g.top = clamp(g.top, flr(g.at / g.cols) - g.rows + 1, flr(g.at / g.cols));

  // mouse: the cell under the pointer is the chosen one
  let click = false;
  for (let i = g.top * g.cols; i < min(count, (g.top + g.rows) * g.cols); i++) {
    const b = cellBox(g, i);
    if (b && over(b.x, b.y, g.size, g.size)) { g.at = i; click = mbtnp(0); }
  }
  if (g.at !== was) snd("move");
  return click || (repeat ? tap("a") : ok());
}

// Draw the frames, and call drawCell(i, x, y) for each cell in view.
export function drawGrid(g, cells, drawCell) {
  for (let i = g.top * g.cols; i < (g.top + g.rows) * g.cols; i++) {
    const b = cellBox(g, i);
    rectfill(b.x + 1, b.y + 1, g.size - 2, g.size - 2, i < cells ? 15 : 1);
    rect(b.x + 1, b.y + 1, g.size - 2, g.size - 2, 13);
    if (i < cells) drawCell(i, b.x + 2, b.y + 2);
  }
  const b = cellBox(g, g.at);
  if (b && cells > 0) { rect(b.x, b.y, g.size, g.size, 2); rect(b.x + 1, b.y + 1, g.size - 2, g.size - 2, 6); }
  // a scroll bar, only when there is something to scroll
  const rowsAll = ceil(cells / g.cols);
  if (rowsAll > g.rows) {
    const h = g.rows * g.size, x = g.x + g.cols * g.size + 2;
    rectfill(x, g.y, 2, h, 15);
    rectfill(x, g.y + flr(h * g.top / rowsAll), 2, ceil(h * g.rows / rowsAll), 2);
  }
}

// A stack count in the corner of a cell.
export function drawCount(n, x, y) {
  if (n > 1) print(String(n), x + 17 - textw(String(n), { font: "small" }), y + 11, 2, { font: "small", shadow: 1 });
}
`;

export const ASK = String.raw`
// ui/ask.js: a short list of choices.
//
// ask("Oda", [{ label: "Shop", run }, { label: "Talk", run }]) shows a
// small box; "Never mind" is always added at the end. It is drawn over
// whatever is on screen, and while it is open nothing else gets input.
//
// The three askers at the bottom (bed, bin, trough) are here because
// they are nothing but a question each.

import { game, scenes } from "../state.js";
import { tap, over, ok, back } from "../input.js";
import { ITEM, heldItem, addItem, removeItem, countItem } from "../items.js";
import { binPrice, ship } from "../shop.js";
import { snd, toast } from "../fx.js";

export const asking = { on: false, title: "", options: [], at: 0 };
const ROW = 11, TROUGH_MAX = 20;

export function ask(title, options) {
  asking.on = true;
  asking.title = title;
  asking.options = options.concat([{ label: "Never mind", run() {} }]);
  asking.at = 0;
}

function box() {
  let w = textw(asking.title);
  for (const o of asking.options) w = max(w, textw(o.label) + 10);
  const h = asking.options.length * ROW + 20;
  return { x: flr((W - w - 16) / 2), y: 134 - h, w: w + 16, h };
}

export function updateAsk() {
  const b = box(), n = asking.options.length;
  let pick = ok();
  if (tap("up")) { asking.at = (asking.at + n - 1) % n; snd("move"); }
  if (tap("down")) { asking.at = (asking.at + 1) % n; snd("move"); }
  for (let i = 0; i < n; i++) {
    if (over(b.x, b.y + 16 + i * ROW, b.w, ROW)) { asking.at = i; if (mbtnp(0)) pick = true; }
  }
  if (back()) { asking.on = false; snd("back"); return; }
  if (pick) {
    asking.on = false;                  // close first: run() may open another question
    snd(asking.at === n - 1 ? "back" : "ok");
    asking.options[asking.at].run();
  }
}

export function drawAsk() {
  const b = box();
  panel(b.x, b.y, b.w, b.h, 1, 14);
  print(asking.title, b.x + 8, b.y + 5, 6);
  asking.options.forEach((o, i) => {
    const y = b.y + 16 + i * ROW, on = i === asking.at;
    if (on) rectfill(b.x + 4, y - 1, b.w - 8, ROW - 1, 13);
    print(o.label, b.x + 12, y + 1, on ? 2 : 14);
    if (on) print(">", b.x + 6, y + 1, 6);
  });
}

// ---- three things in the world that are only a question ----

function goToBed(nights) {
  scenes.night.nights = nights;
  scene(scenes.night, "fade");
}

export function askSleep() {
  ask("Go to bed?", [
    { label: "Sleep till morning", run: () => goToBed(1) },
    { label: "Long rest (3 days)", run: () => goToBed(3) },
  ]);
}

export function askBin() {
  const held = heldItem(), options = [];
  if (held && ITEM[held.id].sell) {
    const each = binPrice(held.id);
    options.push({ label: "Ship all " + held.n + " (" + each * held.n + " coins)", run: () => { ship(held.id, held.n); snd("place"); } });
    if (held.n > 1) options.push({ label: "Ship one (" + each + " coins)", run: () => { ship(held.id, 1); snd("place"); } });
  }
  if (game.bin.length) {
    options.push({ label: "Take it all back", run: () => {
      game.bin = game.bin.filter((s) => addItem(s.id, s.n) > 0);
      snd("pick");
    } });
  }
  if (!options.length) return say("The shipping bin. Hold something you grew or made and it is sold overnight, for a little less than the stalls pay.");
  const worth = game.bin.reduce((sum, s) => sum + binPrice(s.id) * s.n, 0);
  ask(game.bin.length ? "In the bin: " + worth + " coins" : "Shipping bin", options);
}

export function askTrough() {
  const held = heldItem();
  if (held && held.id === "hay" && game.trough < TROUGH_MAX) {
    const n = min(held.n, TROUGH_MAX - game.trough);
    removeItem("hay", n);
    game.trough += n;
    snd("place");
    toast("Trough: " + game.trough + " hay");
    return;
  }
  say("The trough holds " + game.trough + " hay. Each animal eats one every morning. Hold hay and press here to fill it.");
}
`;

export const BAG = String.raw`
// ui/bag.js: the bag page of the menu.
//
// Moving things is "pick up, put down": choose a slot and it lifts into
// your hand (carry); choose another and it lands there. Landing on the
// same kind of thing merges the stacks, on anything else swaps them
// (items.js moveSlot).
//
// With a mouse you can also DRAG: press on a slot, let go on another.
// That needs no second system: a press lifts as usual, and letting the
// button go over a different slot is treated as the "put down".
//
// The top row is the hotbar: what {L} and {R} step through while you walk.

import { game, SLOTS } from "../state.js";
import { inp } from "../input.js";
import { ITEM, drawItem, moveSlot } from "../items.js";
import { sellPrice } from "../shop.js";
import { makeGrid, gridInput, drawGrid, drawCount, cellBox } from "./grid.js";
import { snd } from "../fx.js";

const g = makeGrid(40, 38, 8, 3, 20);
let carry = -1;

export const bagTab = {
  name: "Bag",
  enter() { carry = -1; g.at = game.sel; },
  // B: put the thing in your hand back before closing the menu
  back() { if (carry < 0) return false; carry = -1; return true; },
  update() {
    const picked = gridInput(g, SLOTS);
    const drop = carry >= 0 && mbtnr(0) && g.at !== carry && inp.mouse;
    if (picked || drop) {
      if (carry < 0) { if (game.slots[g.at]) { carry = g.at; snd("pick"); } }
      else { moveSlot(carry, g.at); carry = -1; snd("place"); }
    }
  },
  draw() {
    print("hotbar", 40, 30, 3, { font: "small" });
    drawGrid(g, SLOTS, (i, x, y) => {
      const s = game.slots[i];
      if (!s || i === carry) return;
      drawItem(s.id, x, y);
      drawCount(s.n, x, y);
    });
    line(40, 58, 199, 58, 6);                       // under the hotbar row
    const s = game.slots[carry >= 0 ? carry : g.at];
    if (s) describe(s.id, s.n);
    else print(carry < 0 ? "An empty pocket." : "", 42, 104, 3);
    if (carry >= 0) {                               // the stack in your hand follows the pointer or the cursor
      const b = cellBox(g, g.at), c = game.slots[carry];
      const x = inp.mouse ? inp.x - 8 : b.x + 6, y = inp.mouse ? inp.y - 8 : b.y - 4;
      drawItem(c.id, x, y);
      drawCount(c.n, x, y);
    }
  },
};

// Name, what it is for, what it sells for. Used by the shop too.
export function describe(id, n) {
  const it = ITEM[id];
  print(it.name + (n > 1 ? "  x" + n : ""), 42, 102, 2);
  const price = sellPrice(id);
  if (price) { const tx = 198 - textw(price + ""); print(price + "", tx, 102, 6); spr(404, tx - 10, 101); }
  print(wrap(it.desc || kindText(it), 156), 42, 113, 14);
}

function kindText(it) {
  if (it.kind === "food") return "Cooked at the stove. A fine gift.";
  if (it.kind === "fish") return "Caught in Heron Pond.";
  if (it.kind === "forage") return "Found on the ground.";
  if (it.fruit) return "A fruit: the jam pot takes it.";
  return it.kind === "crop" ? "Grown on the farm." : "";
}
`;

export const MAKE = String.raw`
// ui/make.js: crafting and cooking.
//
// A recipe is a row of data/recipes.json: what it makes, what it needs,
// and where ("hand" anywhere, "stove" only at home). This page lists the
// recipes you know and checks three things before it lets you make one:
// are you in the right place, do you have everything, is there room.
// Only then does anything leave the bag (all or nothing).

import { game } from "../state.js";
import { ITEM, drawItem, countItem, removeItem, addItem, roomFor } from "../items.js";
import { makeGrid, gridInput, drawGrid, drawCount } from "./grid.js";
import { snd, toast } from "../fx.js";
import recipes from "../data/recipes.json";

const g = makeGrid(40, 30, 8, 2, 20);
const known = () => recipes.filter((r) => game.recipes.includes(r.id));

// "" if it can be made right now, else the reason why not
export function cannotMake(r) {
  if (r.at === "stove" && game.map !== "home") return "Needs the stove at home.";
  for (const id in r.needs) if (countItem(id) < r.needs[id]) return "You need more " + ITEM[id].name + ".";
  if (roomFor(r.id) < (r.n || 1)) return "Your bag is full.";
  return "";
}

export function make(r) {
  if (cannotMake(r)) return false;
  for (const id in r.needs) removeItem(id, r.needs[id]);
  addItem(r.id, r.n || 1);
  return true;
}

export const makeTab = {
  name: "Make",
  enter() { g.at = 0; },
  update() {
    const list = known();
    if (!gridInput(g, list.length, true)) return;
    const r = list[g.at], why = cannotMake(r);
    if (why) { toast(why, 90); snd("nope"); return; }
    make(r);
    snd("craft");
    toast("Made " + (r.n > 1 ? r.n + " x " : "") + ITEM[r.id].name, 80);
  },
  draw() {
    const list = known();
    drawGrid(g, list.length, (i, x, y) => {
      drawItem(list[i].id, x, y);
      drawCount(list[i].n || 1, x, y);
      if (cannotMake(list[i])) rectfill(x, y + 15, 16, 1, 4);        // a red line: not right now
    });
    const r = list[g.at];
    if (!r) return;
    print(ITEM[r.id].name, 42, 76, 2);
    print(r.at === "stove" ? "at the stove" : "by hand", 198 - textw(r.at === "stove" ? "at the stove" : "by hand"), 76, r.at === "stove" && game.map !== "home" ? 4 : 3);
    let x = 42;
    for (const id in r.needs) {                    // each thing it needs, with have / need
      drawItem(id, x, 87);
      const have = countItem(id), txt = have + "/" + r.needs[id];
      print(txt, x + 17, 93, have >= r.needs[id] ? 7 : 4, { font: "small" });
      x += 20 + textw(txt, { font: "small" }) + 4;
    }
    print(wrap(cannotMake(r) || "{A} or click to make it.", 156), 42, 108, 14);
    print("Friends teach new recipes.", 42, 128, 3, { font: "small" });
  },
};
`;

export const JOURNAL = String.raw`
// ui/journal.js: two pages that only show things.
//
//   Log     every crop, good, forage, fish and dish, once you have held it
//   Folk    hearts, whether you have talked or given today, the forecast
//
// Neither stores anything of its own: they read game.log and
// game.friends, which other files fill in as you play.

import { game } from "../state.js";
import { P } from "../tiles.js";
import { ITEM, logList, drawItem } from "../items.js";
import { makeGrid, gridInput, drawGrid } from "./grid.js";
import { FOLK, hearts, todayWith, whereText } from "../villagers.js";
import { weatherOn, WEATHER_WORDS } from "../weather.js";
import { dateText, year } from "../clock.js";
import { pondOpen } from "../goals.js";

const g = makeGrid(40, 40, 8, 3, 20);

export const foundCount = () => logList().filter((it) => game.log[it.id]).length;

export const logTab = {
  name: "Log",
  enter() { g.at = 0; g.top = 0; },
  update() { gridInput(g, logList().length); },
  draw() {
    const list = logList();
    print("Found " + foundCount() + " of " + list.length, 42, 30, 6);
    drawGrid(g, list.length, (i, x, y) => {
      if (game.log[list[i].id]) drawItem(list[i].id, x, y);
      else print("?", x + 6, y + 4, 3);
    });
    const it = list[g.at], n = game.log[it.id] || 0;
    print(n ? it.name : "Not found yet", 42, 104, n ? 2 : 3);
    if (n) print("You have had " + n + ". Worth about " + it.sell + " coins.", 42, 115, 14);
    else print(hintFor(it), 42, 115, 14);
  },
};

function hintFor(it) {
  if (it.kind === "crop") return "Something to grow.";
  if (it.kind === "food") return "Something to cook.";
  if (it.kind === "fish") return "Something from the pond.";
  if (it.kind === "forage") return "Something lying about, in its season.";
  return "Something made on the farm.";
}

const ICON = { sun: P.SUN, cloud: P.CLOUD, rain: P.RAIN, snow: P.SNOW };

export const folkTab = {
  name: "Folk",
  update() {},
  draw() {
    FOLK.forEach((v, i) => {
      const y = 28 + i * 17, f = todayWith(v.id), met = game.friends[v.id] && game.friends[v.id].met;
      spr(P.FOLK + v.sprite * 4, 40, y, { w: 2, h: 2 });
      print(met ? v.name : "???", 60, y + 1, 2);
      for (let h = 0; h < 5; h++) spr(h < hearts(v.id) ? P.HEART : P.HEART_EMPTY, 104 + h * 9, y + 1);
      print((f.talked ? "talked " : "") + (f.gifted ? "gift " : ""), 152, y + 2, 7, { font: "small" });
      print(whereText(v), 60, y + 10, 3, { font: "small" });
    });
    const y = 116;
    line(40, y - 3, 199, y - 3, 13);
    print(dateText() + ", year " + year(), 42, y, 14);
    const tomorrow = weatherOn(game.day + 1);
    spr(ICON[tomorrow], 42, y + 9, { w: 2, h: 2 });
    print("Tomorrow: " + WEATHER_WORDS[tomorrow], 62, y + 13, 2);
    // under "Tomorrow", not beside the date: the date is long enough to run into it
    if (!pondOpen()) print("bridge opens in summer", 62, y + 22, 3, { font: "small" });
  },
};
`;

export const MENU = String.raw`
// ui/menu.js: the tabbed menu, and its last page.
//
// Five pages share one frame. Each page is an object with name, update()
// and draw() (and, if it wants, enter() and back()). The frame draws the
// tabs, switches page on {L} {R} or a click, and closes on {B} unless
// the page says it used the press itself.

import { game, scenes } from "../state.js";
import { tap, over, ok, back, inp } from "../input.js";
import { openScreen, closeScreen } from "./screen.js";
import { bagTab } from "./bag.js";
import { makeTab } from "./make.js";
import { logTab, folkTab, foundCount } from "./journal.js";
import { saveGame, saveSize, VERSION } from "../save.js";
import { snd, toast } from "../fx.js";

const X = 30, Y = 8, PW = 180, PH = 138;
const OPTIONS = ["Back to the farm", "Save", "How to play", "Save and go to the title"];
let line0 = 0;

const systemTab = {
  name: "Menu",
  enter() { line0 = 0; },
  update() {
    let pick = ok();
    if (tap("up")) { line0 = (line0 + OPTIONS.length - 1) % OPTIONS.length; snd("move"); }
    if (tap("down")) { line0 = (line0 + 1) % OPTIONS.length; snd("move"); }
    OPTIONS.forEach((o, i) => { if (over(X + 8, 32 + i * 13, PW - 16, 13)) { line0 = i; if (mbtnp(0)) pick = true; } });
    if (!pick) return;
    snd("ok");
    if (line0 === 0) closeScreen();
    if (line0 === 1) { saveGame(); toast("Saved."); }
    if (line0 === 2) { closeScreen(); scenes.howto.from = scenes.play; scene(scenes.howto); }
    if (line0 === 3) { saveGame(); closeScreen(); scene(scenes.title, "fade"); }
  },
  draw() {
    OPTIONS.forEach((o, i) => {
      const y = 32 + i * 13, on = i === line0;
      if (on) rectfill(X + 8, y - 2, PW - 16, 12, 13);
      print(o, X + 20, y, on ? 2 : 14);
      if (on) print(">", X + 12, y, 6);
    });
    line(X + 10, 88, X + PW - 10, 88, 13);
    const s = game.stats;
    print("Earned " + s.earned + "   Picked " + s.picked, X + 12, 94, 14);
    print("Shipped " + s.shipped + "   Fish " + s.caught + "   Gifts " + s.gifts, X + 12, 105, 14);
    print("Log " + foundCount() + "   Requests " + game.done.length + " of 12", X + 12, 116, 14);
    print("saved every morning. format v" + VERSION + ", " + (saveSize() / 1024).toFixed(1) + " kb", X + 12, 131, 3, { font: "small" });
  },
};

const TABS = [bagTab, makeTab, logTab, folkTab, systemTab];
let tab = 0;

function show(i) {
  tab = (i + TABS.length) % TABS.length;
  if (TABS[tab].enter) TABS[tab].enter();
  snd("page");
}

const menu = {
  update() {
    if (btnp("l")) show(tab - 1);
    if (btnp("r")) show(tab + 1);
    TABS.forEach((t, i) => { if (i !== tab && over(X + 6 + i * 34, Y + 3, 33, 12) && mbtnp(0)) show(i); });
    if (btnp("start")) { closeScreen(); snd("back"); return; }
    if (back()) {
      if (TABS[tab].back && TABS[tab].back()) return;
      closeScreen();
      snd("back");
      return;
    }
    TABS[tab].update();
  },
  draw() {
    panel(X, Y, PW, PH, 1, 14);
    TABS.forEach((t, i) => {
      const x = X + 6 + i * 34, on = i === tab;
      rectfill(x, Y + 4, 33, 12, on ? 13 : 15);
      print(t.name, x + flr((33 - textw(t.name)) / 2), Y + 6, on ? 2 : 3);
    });
    line(X + 4, Y + 16, X + PW - 5, Y + 16, 13);
    TABS[tab].draw();
    if (!inp.mouse) print("{L} {R} pages   {B} close", X + 8, Y + PH + 3, 2, { font: "small", shadow: 1 });
  },
};

// openMenu("bag"), openMenu("make"), openMenu("menu")
export function openMenu(name) {
  tab = max(0, TABS.findIndex((t) => t.name.toLowerCase() === name));
  openScreen(menu);
  if (TABS[tab].enter) TABS[tab].enter();
  snd("page");
}
`;

export const SHOPUI = String.raw`
// ui/shopui.js: a stall.
//
// Two pages over the same grid helper: BUY shows what the stall has
// today (shop.js stockOf), SELL shows your bag with today's price for
// each thing. Hold {A} to buy or sell several. The price you see for a
// thing you are selling drops as you sell it: that is the glut at work,
// and seeing it move is how the player learns the rule.

import { game, SLOTS } from "../state.js";
import { P } from "../tiles.js";
import { tap, over, back, inp } from "../input.js";
import { ITEM, drawItem } from "../items.js";
import { SHOPS, stockOf, buyPrice, buy, sellPrice, sellOne } from "../shop.js";
import { KIND } from "../animals.js";
import { makeGrid, gridInput, drawGrid, drawCount } from "./grid.js";
import { openScreen, closeScreen } from "./screen.js";
import { describe } from "./bag.js";
import { snd, toast } from "../fx.js";

const X = 30, Y = 8, PW = 180, PH = 138;
const buyGrid = makeGrid(40, 38, 8, 3, 20), sellGrid = makeGrid(40, 38, 8, 3, 20);
let shopId = "", selling = false;

function flip() { selling = !selling; snd("page"); }

const shopScreen = {
  update() {
    if (btnp("l") || btnp("r")) flip();
    if (mbtnp(0) && over(X + 6, Y + 4, 44, 12) && selling) flip();
    if (mbtnp(0) && over(X + 52, Y + 4, 44, 12) && !selling) flip();
    if (back() || btnp("start")) { closeScreen(); snd("back"); return; }
    if (selling) {
      if (!gridInput(sellGrid, SLOTS, true)) return;
      const s = game.slots[sellGrid.at];
      if (!s) return;
      if (sellOne(s.id)) snd("coin"); else { snd("nope"); toast("They do not buy that.", 80); }
    } else {
      const stock = stockOf(shopId);
      if (!gridInput(buyGrid, stock.length, true)) return;
      const why = buy(stock[buyGrid.at]);
      if (why) { snd("nope"); toast(why, 80); } else snd("coin");
    }
  },
  draw() {
    panel(X, Y, PW, PH, 1, 14);
    [["Buy", !selling], ["Sell", selling]].forEach(([name, on], i) => {
      const x = X + 6 + i * 46;
      rectfill(x, Y + 4, 44, 12, on ? 13 : 15);
      print(name, x + flr((44 - textw(name)) / 2), Y + 6, on ? 2 : 3);
    });
    const coins = game.coins + "";
    print(coins, X + PW - 10 - textw(coins), Y + 6, 6);
    spr(P.COIN, X + PW - 21 - textw(coins), Y + 5);
    line(X + 4, Y + 16, X + PW - 5, Y + 16, 13);
    print(SHOPS[shopId].title, 42, 28, 14);
    if (selling) drawSell(); else drawBuy();
    if (!inp.mouse) print("{L} {R} buy or sell   hold {A}   {B} leave", X + 8, Y + PH + 3, 2, { font: "small", shadow: 1 });
  },
};

function drawBuy() {
  const stock = stockOf(shopId);
  drawGrid(buyGrid, stock.length, (i, x, y) => {
    const e = stock[i];
    if (e.animal) spr(e.animal === "hen" ? P.HEN : P.GOAT, x, y, { w: 2, h: 2 });
    else drawItem(e.item, x, y);
    if (buyPrice(e) > game.coins) rectfill(x, y + 15, 16, 1, 4);
  });
  const e = stock[buyGrid.at];
  if (!e) return;
  const name = e.animal ? KIND[e.animal].name : ITEM[e.item].name, price = buyPrice(e) + "";
  print(name, 42, 102, 2);
  print(price, 198 - textw(price), 102, buyPrice(e) > game.coins ? 4 : 6);
  spr(P.COIN, 188 - textw(price), 101);
  const about = e.animal ? "Lives in your paddock (" + game.animals.length + " of 6). Feed it hay; it gives " + ITEM[KIND[e.animal].gives].name.toLowerCase() + "."
    : ITEM[e.item].desc || "";
  print(wrap(about, 156), 42, 113, 14);
}

function drawSell() {
  drawGrid(sellGrid, SLOTS, (i, x, y) => {
    const s = game.slots[i];
    if (!s) return;
    drawItem(s.id, x, y);
    drawCount(s.n, x, y);
  });
  const s = game.slots[sellGrid.at];
  if (!s) return;
  describe(s.id, s.n);
  const base = ITEM[s.id].sell || 0;
  if (base && sellPrice(s.id) < base) print("they have plenty: was " + base, 42, 135, 5, { font: "small" });
}

export function openShop(id) {
  shopId = id;
  selling = false;
  buyGrid.at = 0;
  openScreen(shopScreen);
  snd("page");
}
`;

export const BOARD = String.raw`
// ui/board.js: the town board.
//
// Up to three notes, read from data/requests.json for this season. Each
// asks for some of one thing and pays coins and friendship. There is no
// timer on a note: the only "deadline" is that the board changes with
// the season, and nothing is lost when it does.

import { game } from "../state.js";
import { P } from "../tiles.js";
import { tap, over, ok, back } from "../input.js";
import { ITEM, drawItem, countItem } from "../items.js";
import { openRequests, handIn } from "../goals.js";
import { FOLK } from "../villagers.js";
import { openScreen, closeScreen } from "./screen.js";
import { snd, toast } from "../fx.js";

const X = 30, Y = 14, PW = 180, ROW = 34;
let at = 0;

const boardScreen = {
  update() {
    const list = openRequests();
    if (back() || btnp("start")) { closeScreen(); snd("back"); return; }
    if (!list.length) { if (ok() || mbtnp(0)) closeScreen(); return; }
    at = min(at, list.length - 1);
    let pick = ok();
    if (tap("up")) { at = (at + list.length - 1) % list.length; snd("move"); }
    if (tap("down")) { at = (at + 1) % list.length; snd("move"); }
    list.forEach((r, i) => { if (over(X + 6, Y + 20 + i * ROW, PW - 12, ROW - 2)) { at = i; if (mbtnp(0)) pick = true; } });
    if (!pick) return;
    if (!handIn(list[at])) { snd("nope"); toast("You need " + list[at].n + " x " + ITEM[list[at].want].name + ".", 90); }
  },
  draw() {
    const list = openRequests();
    panel(X, Y, PW, 24 + max(1, list.length) * ROW, 13, 14);
    print("Town board", X + 10, Y + 6, 2);
    print(game.done.length + " of 12 done", X + PW - 10 - textw(game.done.length + " of 12 done", { font: "small" }), Y + 8, 14, { font: "small" });
    if (!list.length) print("Nothing pinned up. New notes next season.", X + 10, Y + 26, 14);
    list.forEach((r, i) => {
      const y = Y + 20 + i * ROW, on = i === at, who = FOLK.find((v) => v.id === r.who);
      rectfill(X + 6, y, PW - 12, ROW - 2, 2);                     // a note pinned to the board
      if (on) rect(X + 5, y - 1, PW - 10, ROW, 6);
      print(wrap(r.text, PW - 60), X + 10, y + 3, 1);
      print("- " + who.name, X + 10, y + 22, 13, { font: "small" });
      drawItem(r.want, X + PW - 46, y + 2);
      const have = countItem(r.want);
      print(have + "/" + r.n, X + PW - 28, y + 7, have >= r.n ? 8 : 4);
      print(r.coins + "", X + PW - 14 - textw(r.coins + ""), y + 21, 5);
      spr(P.COIN, X + PW - 25 - textw(r.coins + ""), y + 20);
    });
  },
};

export function openBoard() {
  at = 0;
  openScreen(boardScreen);
  snd("page");
}
`;

export const HUD = String.raw`
// hud.js: what is always on screen.
//
//   top left    the date, the time and today's weather
//   top right   coins
//   bottom      the hotbar: the first eight slots of the bag
//   above it    the hint: the one word for what the button would do now
//
// The hotbar is also something you can click, so this file answers
// "which slot is the pointer over?" for play.js.

import { game, HOTBAR } from "./state.js";
import { P } from "./tiles.js";
import { inp, hint, over } from "./input.js";
import { ITEM, drawItem, heldItem } from "./items.js";
import { drawCount } from "./ui/grid.js";
import { dateText, timeText } from "./clock.js";
import { today } from "./weather.js";
import { target } from "./tools.js";

const BAR_X = 40, BAR_Y = 139, CELL = 20;
const ICON = { sun: P.SUN, cloud: P.CLOUD, rain: P.RAIN, snow: P.SNOW };
let nameShown = 0;            // frames left to show the held item's name after changing slot

export function hotbarSlotAt() {
  for (let i = 0; i < HOTBAR; i++) if (over(BAR_X + i * CELL, BAR_Y, CELL, CELL)) return i;
  return -1;
}

export function selectSlot(i) {
  game.sel = (i + HOTBAR) % HOTBAR;
  nameShown = 90;
}

// quiet: a question is on screen, so leave out the hint
export function drawHud(quiet) {
  // date, time, weather
  panel(2, 2, 78, 22, 1, 14);
  spr(ICON[today()], 5, 5, { w: 2, h: 2 });
  print(dateText(), 24, 5, 2);
  print(timeText(), 24, 14, game.tod >= 22 * 60 ? 5 : 14);     // the time turns orange when it is late

  const coins = game.coins + "";
  panel(W - 22 - textw(coins), 2, textw(coins) + 20, 13, 1, 14);
  spr(P.COIN, W - 18 - textw(coins), 4);
  print(coins, W - 7 - textw(coins), 5, 6);

  // hotbar
  for (let i = 0; i < HOTBAR; i++) {
    const x = BAR_X + i * CELL, s = game.slots[i], on = i === game.sel;
    rectfill(x + 1, BAR_Y + 1, CELL - 2, CELL - 2, 1);
    rect(x + 1, BAR_Y + 1, CELL - 2, CELL - 2, on ? 6 : 13);
    if (on) rect(x, BAR_Y, CELL, CELL, 2);
    if (s) { drawItem(s.id, x + 2, BAR_Y + 2); drawCount(s.n, x + 2, BAR_Y + 2); }
  }

  // the hint, or for a moment the name of what you just took in hand
  if (nameShown > 0) nameShown--;
  const held = heldItem();
  const text = quiet ? "" : target.plan ? hint(target.plan.word) : nameShown > 0 && held ? ITEM[held.id].name : "";
  if (text) {
    const w = textw(text) + 10;
    panel(flr((W - w) / 2), BAR_Y - 14, w, 13, 1, 14);
    print(text, flr((W - w) / 2) + 5, BAR_Y - 11, 2);
  }
}
`;
