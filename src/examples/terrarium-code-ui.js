// =====================================================================
//  terrarium-code-ui.js: the game code of "Moffhollow", part 8
// ---------------------------------------------------------------------
//  Panels: the bars along the top and bottom, the inspector (needs,
//  mind and life of one moff), the menu, the book, the chronicle, the
//  graph and the name-maker. They read the world and draw it as words
//  and bars; the only things they change are the window and a name.
// =====================================================================

export const HUD = String.raw`
// ui/hud.js: the two thin bars, and clicks on them.
//
//   top      season, day and hour, weather, how many moffs, energy, speed
//   bottom   the twenty tools; the chosen one is framed, the ones you
//            cannot afford yet are dimmed
//
// The world is the show, so the bars stay thin and the rest is clear.

import { world, view, T, C, SPEEDS } from '../state.js';
import { now } from '../sim/clock.js';
import { ptr, over, hint } from '../input.js';
import tools from '../data/tools.json';

const WX = { clear: 0, cloud: 1, rain: 2, snow: 3 };
const BAR_Y = H - 11;
const SPEED_X = W - 45;
export const hud = { toolT: 0 };        // frames left to show the chosen tool's hint

// A press on a bar is used here, and the hand never sees it. Returns true if taken.
export function hudPress() {
  if (!ptr.press) return false;
  if (over(0, BAR_Y, W, 11)) {
    const i = flr((ptr.x - 10) / 11);
    if (i >= 0 && i < tools.length) chooseTool(i);
    return true;
  }
  if (over(0, 0, W, 11)) {
    if (ptr.x >= SPEED_X) { view.speed = clamp(flr((ptr.x - SPEED_X) / 11), 0, 3); sfx('pick'); }
    return true;
  }
  return false;
}

export function chooseTool(i) {
  view.tool = (i + tools.length) % tools.length;
  hud.toolT = 150;
  sfx('pick');
}

export function drawHud() {
  rectfill(0, 0, W, 11, C.DARK);
  spr(T.SEASON + now.season, 2, 1);
  const hour = flr(((now.hour * 24) + 6) % 24);          // the day starts at dawn, six o'clock
  print(now.S.name + ' DAY ' + (now.day + 1) + ' ' + (hour < 10 ? '0' : '') + hour + ':00', 12, 3, C.CREAM);
  spr(T.WEATHER + WX[world.wx.k], 101, 1);
  spr(T.POP, 111, 1);
  print('' + world.moffs.length, 120, 3, C.CREAM);
  // energy: a bolt and a bar
  spr(T.BOLT, 132, 1);
  print('' + flr(world.energy), 141, 3, C.YELLOW);
  rectfill(156, 3, 36, 5, C.INK);
  rectfill(156, 3, round(36 * world.energy / world.maxEnergy), 5, C.YELLOW);
  // speed buttons: pause, 1x, 3x, 10x
  const marks = ['II', '1X', '3X', '10X'];
  for (let i = 0; i < 4; i++) {
    const x = SPEED_X + i * 11, on = view.speed === i;
    rectfill(x, 1, 10, 9, on ? C.YELLOW : C.INK);
    print(marks[i], x + 5 - textw(marks[i]) / 2, 3, on ? C.DARK : C.GREY);
  }

  // the toolbar
  rectfill(0, BAR_Y, W, 11, C.DARK);
  for (let i = 0; i < tools.length; i++) {
    const x = 10 + i * 11, tl = tools[i];
    if (i === view.tool) rectfill(x - 1, BAR_Y + 1, 10, 10, C.TAN);
    spr(T.TOOL + tl.icon, x, BAR_Y + 2);
    if (tl.cost > world.energy) for (let k = 0; k < 8; k += 2) line(x, BAR_Y + 2 + k, x + 7, BAR_Y + 2 + k, C.DARK);
  }

  // words above the toolbar: what the tool does, or what the bar under the pointer is
  if (hud.toolT > 0) hud.toolT--;
  let show = hud.toolT > 0 ? view.tool : -1;
  if (over(10, BAR_Y, tools.length * 11, 11)) show = clamp(flr((ptr.x - 10) / 11), 0, tools.length - 1);
  if (show >= 0) {
    const tl = tools[show], text = tl.name + (tl.cost ? '  ' + tl.cost + ' ENERGY' : '') + ':  ' + tl.hint;
    rectfill(0, BAR_Y - 8, textw(text) + 6, 8, C.INK);
    print(text, 3, BAR_Y - 7, C.CREAM);
  } else if (!view.sel && !view.menu) {
    const text = hint('CLICK A MOFF  WHEEL: TOOLS  DRAG: LOOK ROUND', '{A} PICK  {L} {R} TOOLS  {SELECT} SPEED  {START} MENU');
    print(text, 3, BAR_Y - 7, C.CREAM, { shadow: C.INK });
  }
}

// The news line under the top bar, and the hand's own short messages.
export function drawNews() {
  if (view.tickerT > 0) {
    view.tickerT--;
    const w = textw(view.ticker) + 6;
    rectfill(0, 11, w, 8, C.INK);
    print(view.ticker, 3, 12, view.tickerT > 20 || frame() % 4 < 2 ? C.TAN : C.GREY);
  }
  if (view.toastT > 0) {
    view.toastT--;
    const w = textw(view.toast) + 8, x = (W - w) / 2;
    panel(x, BAR_Y - 24, w, 11, C.INK, C.YELLOW);
    print(view.toast, x + 4, BAR_Y - 21, C.CREAM);
  }
}
`;

export const INSPECTOR = String.raw`
// ui/inspector.js: one moff, up close.
//
// Three pages, because 90 x 130 pixels cannot hold everything at once:
//
//   NEEDS   who it is, how it feels, what it is doing, its six needs
//   MIND    why it is doing it (ui/brainview.js draws this page)
//   LIFE    family, friends, and its own life story
//
// Clicking the tabs, or clicking the moff again, turns the page.

import { world, view, T, C, STAGE_NAME, N } from '../state.js';
import { moff } from '../sim/moffs.js';
import { moodOf } from '../sim/needs.js';
import { ageIn } from '../sim/family.js';
import { friendsOf, rivalsOf } from '../sim/social.js';
import { dayOf } from '../sim/clock.js';
import { ptr, over } from '../input.js';
import { drawMind } from './brainview.js';
import needs from '../data/needs.json';
import traits from '../data/traits.json';

export const BOX = { x: 148, y: 20, w: 90, h: 118 };
const TABS = ['NEEDS', 'MIND', 'LIFE'];

// Words for what each action looks like from outside.
const DOING = {
  eat: 'EATING BERRIES', snack: 'HAVING A SNACK', graze: 'GRAZING', bask: 'BASKING', sleep: 'GOING TO BED',
  nap: 'NAPPING', bounce: 'BOUNCING', paddle: 'PADDLING', marvel: 'MARVELLING', sniff: 'SNIFFING A FLOWER',
  poke: 'POKING THE HUM', wander: 'POTTERING', explore: 'EXPLORING', chat: 'CHATTING', tag: 'PLAYING TAG',
  cuddle: 'CUDDLING', court: 'COURTING', tease: 'TEASING', tend: 'FEEDING A BABY', listen: 'HEARING A STORY',
  nest: 'NESTING', shoo: 'CHASING A HOOM', flee: 'RUNNING AWAY', skywatch: 'WATCHING THE STARS', join: 'JOINING IN',
};
export function doing(m) {
  if (m.held) return 'DANGLING';
  if (!m.act) return 'THINKING';
  let s = DOING[m.act.a] || m.act.a;
  const w = m.act.w ? moff(m.act.w) : null;
  if (w && m.act.a !== 'tend') s += ' : ' + w.name;
  return s;
}

// The traits worth mentioning: the ones well away from ordinary.
export function traitWords(m) {
  const out = [];
  for (let i = 0; i < 6; i++) {
    if (m.tr[i] > 0.62) out.push(traits[i].hi);
    else if (m.tr[i] < 0.38) out.push(traits[i].lo);
  }
  return out.length ? out.join(', ') : 'quite ordinary';
}

export function inspectorPress() {
  if (!view.sel || !ptr.press || !over(BOX.x, BOX.y - 8, BOX.w, BOX.h + 8)) return false;
  if (ptr.y < BOX.y + 1) { view.page = clamp(flr((ptr.x - BOX.x) / 30), 0, 2); sfx('pick'); }
  return true;
}

export function drawInspector() {
  const m = view.sel ? moff(view.sel) : null;
  if (!m) { view.sel = 0; return; }
  const { x, y, w, h } = BOX;
  for (let i = 0; i < 3; i++) {
    const on = view.page === i;
    rectfill(x + i * 30, y - 8, 29, 9, on ? C.CREAM : C.DARK);
    print(TABS[i], x + i * 30 + 15 - textw(TABS[i]) / 2, y - 6, on ? C.INK : C.GREY);
  }
  panel(x, y, w, h, C.CREAM, C.INK);
  print(m.name, x + 5, y + 4, C.INK, { font: 'big' });
  if (m.mate) spr(T.HEART, x + w - 11, y + 5);          // a small heart: it has a partner
  if (view.page === 0) needsPage(m, x + 5, y + 15);
  else if (view.page === 1) drawMind(m, x + 5, y + 15);
  else lifePage(m, x + 5, y + 15);
}

function needsPage(m, x, y) {
  print(STAGE_NAME[m.stage] + ', ' + flr(ageIn(m)) + ' DAYS', x, y, C.BROWN);
  print(moodOf(m), x, y + 8, C.INK);
  print(doing(m), x, y + 16, C.TEAL);
  for (let i = 0; i < 6; i++) {
    const by = y + 26 + i * 10;
    spr(T.EMOTE + needs[i].icon, x, by);
    rectfill(x + 11, by + 2, 66, 5, C.TAN);
    rectfill(x + 11, by + 2, round(66 * m.n[i]), 5, needs[i].col);
  }
  if (m.hp < 0.99) {
    print('HEALTH', x, y + 88, C.RED);
    rectfill(x + 28, y + 88, round(49 * m.hp), 4, C.RED);
  }
  print(wrap(traitWords(m), 80), x, y + 95, C.BROWN);
}

function nameOf(id) { const o = moff(id); return o ? o.name : 'GONE'; }

function lifePage(m, x, y) {
  let ly = y;
  const line = (text, c) => { print(text, x, ly, c); ly += 7; };
  line('GEN ' + m.gen + ', ' + m.kids + (m.kids === 1 ? ' CHILD' : ' CHILDREN'), C.BROWN);
  if (m.pa) line('PARENTS ' + nameOf(m.pa) + ' + ' + nameOf(m.pb), C.BROWN);
  if (m.mate) line('PAIRED WITH ' + nameOf(m.mate), C.PINK);
  const fr = friendsOf(m).filter((id) => id !== m.mate && moff(id)).map(nameOf);
  if (fr.length) for (const l of wrap('FRIENDS ' + fr.join(' '), 80).split('\n')) line(l, C.GREEN);
  if (!fr.length && !m.mate) line('NO FRIENDS YET', C.GREY);
  const rv = rivalsOf(m).filter((id) => moff(id)).map(nameOf);
  if (rv.length) line('RIVALS ' + rv.join(' '), C.RED);
  ly += 2;
  // the life story, newest last, as much as fits
  const lines = [];
  for (const [t, text] of m.notes) for (const l of wrap('D' + dayOf(t) + ' ' + text, 80).split('\n')) lines.push(l);
  const room = flr((y + 98 - ly) / 7);
  for (const l of lines.slice(-room)) line(l, C.INK);
}
`;

export const BRAINVIEW = String.raw`
// ui/brainview.js: the MIND page. Why did it do that?
//
// When a moff is chosen, brain.js writes its reasoning into "debug"
// every time it thinks (see jot() there). This page draws that notebook:
//
//   the six URGENCIES   how loudly each need is calling, as bars
//   the best OPTIONS    what it could do, each with its score, and the
//                       chance it had of being picked from the top three
//
// This is the most useful screen in the game for tuning: when a moff
// does something odd, the reason is right there as numbers.

import { world, debug, view, C, T } from '../state.js';
import { moff } from '../sim/moffs.js';
import needs from '../data/needs.json';

const SHORT = ['FOOD', 'REST', 'WARM', 'FRND', 'PLAY', 'WNDR'];

export function drawMind(m, x, y) {
  if (debug.id !== m.id || !debug.opts.length) {
    print(wrap('WAITING FOR ' + m.name + ' TO STOP AND THINK...', 80), x, y, C.BROWN);
    return;
  }
  // the urgencies: a bar per need, longest = loudest
  let top = 0;
  for (let i = 0; i < 6; i++) top = max(top, debug.urg[i]);
  for (let i = 0; i < 6; i++) {
    const by = y + i * 6;
    print(SHORT[i], x, by, C.BROWN);
    rectfill(x + 18, by + 1, max(1, round(58 * debug.urg[i] / max(top, 0.01))), 4, needs[i].col);
  }
  const ago = flr((world.tick - debug.tick) / 20);
  print(debug.why.toUpperCase() + ', ' + ago + 'S AGO', x, y + 38, C.INK);
  // the options, best first
  for (let i = 0; i < debug.opts.length; i++) {
    const op = debug.opts[i], oy = y + 46 + i * 7;
    if (op.picked) rectfill(x - 2, oy - 1, 82, 7, C.YELLOW);
    // "tag" three times is three different playmates: say who
    const who = op.w && moff(op.w) ? ' ' + moff(op.w).name : '';
    print((op.a + who).slice(0, 10), x, oy, op.picked ? C.INK : C.BROWN);
    print(op.score.toFixed(2), x + 42, oy, C.INK);
    if (op.share > 0) print(round(op.share * 100) + '%', x + 63, oy, C.TEAL);
  }
}
`;

export const MENU = String.raw`
// ui/menu.js: the pause menu, and the pages it opens.
//
// While the menu is open the world stands still. Each line is a word and
// a job; the lines that make no sense right now are left out.

import { world, view, scenes, meta, saveMeta, toast, C } from '../state.js';
import { saveWorld } from '../sim/saveload.js';
import { moff } from '../sim/moffs.js';
import { ptr, over, hint } from '../input.js';
import { drawBook, drawChronicle, pageInput } from './pages.js';
import { drawGraph } from './graph.js';
import { openNamer, namerUpdate, drawNamer } from './namer.js';

const ui = { at: 0, items: [] };

function items() {
  const out = [['CARRY ON', () => (view.menu = null)], ['BOOK OF DISCOVERIES', () => (view.menu = 'book')],
    ['CHRONICLE', () => (view.menu = 'chron')], ['GRAPHS', () => (view.menu = 'graph')]];
  const m = moff(view.sel);
  if (m) out.push(['RENAME ' + m.name.toUpperCase(), () => openNamer(m)]);
  out.push(['SAVE THE WORLD', () => { saveWorld(); toast('THE WORLD IS SAVED'); view.menu = null; }]);
  out.push(['HOW TO PLAY', () => { view.menu = null; scenes.back = scenes.play; scene(scenes.howto); }]);
  out.push(['SAVE AND LEAVE', () => { saveWorld(); view.menu = null; scene(scenes.title, 'fade'); }]);
  return out;
}

export function openMenu() { view.menu = 'main'; ui.at = 0; sfx('pick'); }

export function menuUpdate() {
  if (view.menu === 'name') return namerUpdate();
  if (view.menu !== 'main') { if (pageInput()) view.menu = 'main'; return; }
  ui.items = items();
  if (btnp('up')) ui.at = (ui.at + ui.items.length - 1) % ui.items.length;
  if (btnp('down')) ui.at = (ui.at + 1) % ui.items.length;
  const top = menuTop();
  if (ptr.mouse && over(60, top, 120, ui.items.length * 10)) ui.at = flr((ptr.y - top) / 10);
  if (ptr.back || ptr.menu) { view.menu = null; sfx('pick'); return; }
  if (ptr.press && (!ptr.mouse || over(60, top, 120, ui.items.length * 10))) { sfx('pick'); ui.items[ui.at][1](); }
}

function menuTop() { return 80 - ui.items.length * 5; }

export function drawMenu() {
  if (view.menu === 'book') return drawBook();
  if (view.menu === 'chron') return drawChronicle();
  if (view.menu === 'graph') return drawGraph();
  if (view.menu === 'name') return drawNamer();
  ui.items = items();
  const top = menuTop();
  panel(56, top - 16, 128, ui.items.length * 10 + 24, C.DARK, C.TAN);
  print('PAUSED', 120 - textw('PAUSED') / 2, top - 11, C.TAN);
  ui.items.forEach(([label], i) => {
    const y = top + i * 10;
    if (i === ui.at) rectfill(60, y - 2, 120, 9, C.TAN);
    print(label, 120 - textw(label) / 2, y, i === ui.at ? C.INK : C.CREAM);
  });
  const h = hint('CLICK TO CHOOSE', '{A} CHOOSE  {B} BACK');
  print(h, 120 - textw(h) / 2, top + ui.items.length * 10 + 1, C.GREY);
}
`;

export const PAGES = String.raw`
// ui/pages.js: the book of discoveries and the chronicle.

import { world, view, C, T } from '../state.js';
import { dayOf } from '../sim/clock.js';
import { STATS } from '../sim/book.js';
import { ptr, hint } from '../input.js';
import book from '../data/book.json';

let scroll = 0;

// Up and down (or the wheel) scroll; any other press goes back. Returns true to close.
export function pageInput() {
  if (btnp('up')) scroll++;
  if (btnp('down')) scroll = max(0, scroll - 1);
  if (ptr.step) scroll = max(0, scroll - ptr.step);
  if (ptr.press || ptr.back || ptr.menu) { scroll = 0; sfx('pick'); return true; }
  return false;
}

function frame_(title) {
  panel(6, 6, W - 12, H - 12, C.CREAM, C.INK);
  print(title, 14, 12, C.INK, { font: 'big' });
  const h = hint('CLICK TO GO BACK', '{A} BACK');
  print(h, W - 14 - textw(h), 13, C.GREY);
}

export function drawBook() {
  frame_('Book of discoveries');
  const found = Object.keys(world.book).length;
  print(found + ' OF ' + book.discoveries.length + ' FOUND', 14, 23, C.BROWN);
  book.discoveries.forEach((d, i) => {
    const x = 14 + (i % 2) * 108, y = 32 + flr(i / 2) * 8, got = world.book[d.id] !== undefined;
    spr(got ? T.EMOTE + 11 : T.PIP, x, y - 1);
    print(got ? d.name : '? ? ?', x + 10, y, got ? C.INK : C.GREY);
  });
  print('WISHES  (EACH ONE GROWS YOUR ENERGY)', 14, 101, C.BROWN);
  book.wishes.forEach((wsh, i) => {
    const y = 109 + i * 7, got = world.wishes[wsh.id] !== undefined;
    const have = min(wsh.goal, flr(STATS[wsh.stat]()));
    print((got ? 'DONE  ' : have + '/' + wsh.goal + '  ') + wsh.text, 14, y, got ? C.GREEN : C.INK);
  });
}

export function drawChronicle() {
  frame_('Chronicle');
  const lines = [];
  for (const c of world.chron) for (const l of wrap('DAY ' + dayOf(c.t) + '  ' + c.s, W - 30).split('\n')) lines.push(l);
  const room = 16, end = max(room, lines.length - scroll);
  scroll = min(scroll, max(0, lines.length - room));
  lines.slice(max(0, end - room), end).forEach((l, i) => print(l, 14, 24 + i * 7, l.startsWith('DAY') ? C.INK : C.BROWN));
  if (lines.length > room) print(hint('WHEEL TO SCROLL', '{DPAD} SCROLL'), 14, H - 17, C.GREY);
}
`;

export const GRAPH = String.raw`
// ui/graph.js: the last twenty days as lines.
//
// Each line is scaled to its own highest point, so a line of four hooms
// and a line of seventy snibs can be compared by SHAPE. Watch for the
// predator-prey wave: snibs rise, then hooms rise, then snibs fall, then
// hooms fall, and round again (see the tutorial).

import { world, C } from '../state.js';
import { hint } from '../input.js';

const SERIES = [['pop', 'MOFFS', C.CREAM], ['snibs', 'SNIBS', C.GREEN], ['hooms', 'HOOMS', C.PURPLE], ['fruit', 'BERRIES', C.RED], ['clover', 'CLOVER', C.TEAL]];
const GX = 14, GY = 30, GW = 160, GH = 104;

export function drawGraph() {
  panel(6, 6, W - 12, H - 12, C.INK, C.TAN);
  print('The last twenty days', 14, 12, C.CREAM, { font: 'big' });
  const h = hint('CLICK TO GO BACK', '{A} BACK');
  print(h, W - 14 - textw(h), 13, C.GREY);
  rect(GX - 1, GY - 1, GW + 2, GH + 2, C.DARK);
  for (let d = 1; d < 20; d++) line(GX + d * 8, GY, GX + d * 8, GY + GH - 1, d % 8 === 0 ? C.GREY : C.DARK);
  SERIES.forEach(([key, name, col], s) => {
    const list = world.hist[key];
    let top = 1;
    for (const v of list) top = max(top, v);
    for (let i = 1; i < list.length; i++) {
      line(GX + i - 1, GY + GH - 1 - list[i - 1] / top * (GH - 2), GX + i, GY + GH - 1 - list[i] / top * (GH - 2), col);
    }
    const ly = GY + s * 20;
    print(name, 182, ly, col);
    print('NOW ' + (list.length ? list[list.length - 1] : 0), 182, ly + 7, C.GREY);
    print('TOP ' + top, 182, ly + 13, C.GREY);
  });
}
`;

export const NAMER = String.raw`
// ui/namer.js: giving a moff a name of your own.
//
// The console has no keyboard for typing, so a name is built the way
// the game builds them: from three syllables (data/syllables.json).
// Turn each one like a lock's dial.

import { world, view, C } from '../state.js';
import { note } from '../sim/chronicle.js';
import { ptr, over, hint } from '../input.js';
import syl from '../data/syllables.json';

const COLS = ['start', 'mid', 'end'];
const st = { m: null, pick: [0, 0, 0], col: 0 };

export function openNamer(m) {
  st.m = m; st.col = 0;
  st.pick = [max(0, syl.start.indexOf(m.np[0])), syl.mid.indexOf(m.np[1]) + 1, max(0, syl.end.indexOf(m.np[2]))];
  view.menu = 'name';
}

// The middle syllable may be empty: index 0 means none.
function part(c, i) { return c === 1 ? (i === 0 ? '' : syl.mid[i - 1]) : syl[COLS[c]][i]; }
function size(c) { return c === 1 ? syl.mid.length + 1 : syl[COLS[c]].length; }
function turn(c, by) { st.pick[c] = (st.pick[c] + by + size(c)) % size(c); sfx('pick'); }

export function namerUpdate() {
  if (btnp('left')) st.col = (st.col + 2) % 3;
  if (btnp('right')) st.col = (st.col + 1) % 3;
  if (btnp('up')) turn(st.col, -1);
  if (btnp('down')) turn(st.col, 1);
  if (ptr.step) turn(st.col, ptr.step);
  if (ptr.press && ptr.mouse) {
    for (let c = 0; c < 3; c++) {
      if (over(50 + c * 50, 50, 40, 20)) { st.col = c; turn(c, -1); return; }
      if (over(50 + c * 50, 90, 40, 20)) { st.col = c; turn(c, 1); return; }
    }
  }
  if (ptr.back) { view.menu = 'main'; return; }
  if (ptr.press && (!ptr.mouse || over(80, 116, 80, 14))) {
    const m = st.m, np = [part(0, st.pick[0]), part(1, st.pick[1]), part(2, st.pick[2])];
    const name = np.join('');
    if (world.moffs.some((o) => o !== m && o.name === name)) { sfx('no'); return; }
    if (name !== m.name) note(m, 'Was given the name ' + name + ' by the hand.');
    m.np = np; m.name = name;
    sfx('heart');
    view.menu = null;
  }
}

export function drawNamer() {
  panel(30, 24, 180, 112, C.CREAM, C.INK);
  print('A new name', 120 - textw('A new name', { font: 'big' }) / 2, 30, C.INK, { font: 'big' });
  for (let c = 0; c < 3; c++) {
    const x = 50 + c * 50, on = c === st.col;
    print('^', x + 18, 58, C.GREY);
    if (on) rectfill(x, 70, 40, 16, C.TAN);
    const text = part(c, st.pick[c]) || '-';
    print(text, x + 20 - textw(text, { font: 'big' }) / 2, 74, C.INK, { font: 'big' });
    print('V', x + 18, 94, C.GREY);
  }
  const name = part(0, st.pick[0]) + part(1, st.pick[1]) + part(2, st.pick[2]);
  rectfill(80, 116, 80, 14, C.INK);
  print(name, 120 - textw(name, { font: 'big' }) / 2, 119, C.CREAM, { font: 'big' });
  const h = hint('CLICK ^ V TO TURN, CLICK THE NAME TO KEEP IT', '{DPAD} TURN  {A} KEEP  {B} BACK');
  print(h, 120 - textw(h) / 2, 106, C.BROWN);
}
`;
