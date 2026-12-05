// =====================================================================
//  skirmish-code-ui.js: the five screens of "Reedmarch"
// ---------------------------------------------------------------------
//  title, howto, story, battle and result: one file of the project each,
//  each a scene object with init / update / draw (see scene() in the API
//  reference). They find each other through "scenes" in state.js.
// =====================================================================

export const TITLE = String.raw`
// scenes/title.js: the title screen, and choosing a difficulty.
//
// The picture is drawn with shapes: dusk sky, the far bank, the river
// and a ferry on its rope. Both menus are the list widget from ui/list.js.

import LEVELS from '../data/difficulty.json';
import { scenes, camp, pass, hasSave, newCampaign, C, T, PAL } from '../state.js';
import { readInput, pad } from '../input.js';
import { resetFx, centre } from '../fx.js';
import { makeList, updateList, drawList } from '../ui/list.js';
import { openChapter, tell } from './story.js';
import STORY from '../data/story.json';

let menu = null, picking = false;

function mainMenu() {
  picking = false;
  const rows = [];
  if (hasSave()) rows.push({ id: 'go', label: 'Continue', note: 'CH ' + (camp.chapter + 1) });
  rows.push({ id: 'new', label: 'New campaign' });
  rows.push({ id: 'how', label: 'How to play' });
  menu = makeList(rows, { x: 76, y: 96, w: 88 });
}

const titleScene = {
  init() {
    resetpal();
    resetFx();
    camera();
    music('title');
    mainMenu();
  },

  update() {
    readInput();
    watch('screen', 'title');
    const got = updateList(menu);
    if (picking) {
      if (got === 'back') return mainMenu();
      if (got === null) return;
      newCampaign(LEVELS.findIndex((l) => l.id === got));
      return tell(STORY.intro, { top: 'REEDMARCH', title: 'A free ferry', sub: 'and the people who kept it so' }, openChapter);
    }
    if (got === 'go') return camp.battle ? scene(scenes.battle, 'fade') : openChapter();
    if (got === 'how') { pass.back = scenes.title; return scene(scenes.howto, 'fade'); }
    if (got === 'new') {
      picking = true;
      menu = makeList(LEVELS.map((l) => ({ id: l.id, label: l.name, hint: l.text })), { x: 76, y: 96, w: 88, title: 'HOW HARD?' });
      menu.sel = 1;
    }
  },

  draw() {
    cls(C.INK);
    // dusk: bands of sky, a low sun, the far bank
    rectfill(0, 0, W, 30, C.PURPLE);
    rectfill(0, 30, W, 22, C.PINK);
    rectfill(0, 52, W, 16, C.ORANGE);
    circfill(176, 62, 14, C.YELLOW);
    rectfill(0, 68, W, 6, C.DARK);
    for (let i = 0; i < 16; i++) circfill(i * 17 + 4, 68, 5 + (i * 7) % 5, C.DARK);
    // the river, with the sun laid along it in broken lines
    rectfill(0, 74, W, 86, C.BLUE);
    for (let i = 0; i < 9; i++) {
      const y = 78 + i * 9, w = 30 - i * 2 + sin(t() * 2 + i) * 6;
      rectfill(176 - w / 2, y, w, 1, i % 2 ? C.ORANGE : C.YELLOW);
    }
    // the ferry on its rope, drifting a little
    const fx = 30 + sin(t() * 0.4) * 10, fy = 82 + sin(t() * 1.3);
    line(0, 78, 240, 80, C.INK);
    rectfill(fx, fy, 34, 5, C.BROWN);
    rectfill(fx + 2, fy + 5, 30, 2, C.INK);
    line(fx + 17, fy, fx + 17, 79, C.INK);
    spr(T.UNIT + (frame() % 48 < 24 ? 0 : 2), fx + 4, fy - 15, { w: 2, h: 2, pal: PAL.YOU });
    // reeds along the near bank
    for (let i = 0; i < 40; i++) {
      const x = i * 6 + (i * 13) % 5, h = 14 + (i * 7) % 12;
      line(x, 160, x + sin(t() + i) * 2, 160 - h, i % 3 ? C.INK : C.DARK);
    }
    centre('Reedmarch', 120, 14 + sin(t() * 1.5) * 2, C.CREAM, { font: 'big', scale: 2, shadow: C.INK });
    centre('A SMALL WAR FOR A SMALL RIVER', 120, 38, C.INK);
    drawList(menu);
  },
};

scenes.title = titleScene;
`;

export const HOWTO = String.raw`
// scenes/howto.js: how to play, three cards. The same cards are shown
// from the camp menu in the middle of a battle (see "help" in them.js),
// which is why the drawing is a function of its own.

import { scenes, pass, C, T, PAL } from '../state.js';
import { readInput, pad, okWord, backWord } from '../input.js';
import { centre } from '../fx.js';

export const HELP_PAGES = 3;
let page = 0;

function lines(list, x, y) {
  list.forEach((row, k) => {
    print(row[0], x, y + k * 11, C.YELLOW);
    print(row[1], x + 66, y + k * 11, C.CREAM);
  });
}

export function drawHelp(n) {
  panel(8, 12, 224, 136, C.INK, C.TAN);
  centre(['How to play', 'Who beats whom', 'How to win'][n], 120, 18, C.TAN, { font: 'big' });
  if (n === 0) {
    // the right words for whatever the player is holding
    lines(pad.mouse ? [
      ['POINT', 'MOVE THE MOUSE OVER A SQUARE'],
      ['CLICK', 'CHOOSE A UNIT, A SQUARE, A TARGET'],
      ['RIGHT-CLICK', 'GO BACK, OR TAKE A MOVE BACK'],
      ['WHEEL', 'HOP TO THE NEXT UNIT'],
      ['CLICK GRASS', 'THE CAMP MENU: END TURN, REWIND...'],
      ['HOLD', 'HURRY THE ANIMATIONS'],
    ] : [
      ['{DPAD}', 'MOVE THE CURSOR'],
      ['{A}', 'CHOOSE A UNIT, A SQUARE, A TARGET'],
      ['{B}', 'GO BACK, OR TAKE A MOVE BACK'],
      ['{L} {R}', 'HOP TO THE NEXT UNIT'],
      ['{START}', 'THE CAMP MENU: END TURN, REWIND...'],
      ['{SELECT}', 'SHOW WHAT THE COMPUTER IS THINKING'],
    ], 20, 36);
    print(wrap('EACH TURN EVERY ONE OF YOUR UNITS MAY WALK AND THEN DO ONE THING. THEN THE TOLLMEN DO THE SAME.', 200), 20, 106, C.GREY);
  } else if (n === 1) {
    // the weapon triangle, drawn as three icons and three arrows
    const pts = [[120, 40], [156, 86], [84, 86]], names = ['BLADE', 'AXE', 'PIKE'];
    pts.forEach((p, k) => {
      const q = pts[(k + 1) % 3];
      line(p[0], p[1] + 4, lerp(p[0], q[0], 0.8), lerp(p[1], q[1], 0.8) + 4, C.GREEN);
      spr(T.ICON + k, p[0] - 4, p[1]);
      centre(names[k], p[0], p[1] + 10, C.CREAM);
    });
    centre('BEATS', 120, 62, C.GREEN);
    print(wrap('BLADE BEATS AXE, AXE BEATS PIKE, PIKE BEATS BLADE: +15 TO HIT AND +1 DAMAGE.', 200), 20, 104, C.GREY);
    print(wrap('BOWS STRIKE FROM 2 SQUARES AND DROP HERONS. PIKES STOP HORSES. LAMP-FIRE IGNORES ARMOUR.', 200), 20, 122, C.GREY);
  } else {
    lines([
      ['ROUT', 'BEAT EVERY TOLLMAN'],
      ['HOLD', 'KEEP THEM OFF THE FLAG UNTIL THE LAST TURN'],
      ['ESCORT', 'WALK ODO TO THE FLAG'],
      ['SEIZE', 'WREN STANDS ON THE FLAG AND SEIZES IT'],
      ['BOSS', 'BEAT THE ONE WITH THE STAR'],
    ], 20, 36);
    print(wrap('IF WREN FALLS THE BATTLE IS LOST. ANYONE ELSE WHO FALLS IS BACK FOR THE NEXT ONE.', 200), 20, 96, C.GREY);
    print(wrap('FORESTS AND HILLS MAKE YOU HARDER TO HIT. ROADS ARE QUICK. STAND ON A MILL OR A GATE TO MEND.', 200), 20, 116, C.GREY);
  }
  centre((n + 1) + '/' + HELP_PAGES + '   ' + okWord() + ' NEXT   ' + backWord() + ' CLOSE', 120, 138, C.TAN);
}

const howtoScene = {
  init() { page = 0; },
  update() {
    readInput();
    watch('screen', 'howto');
    if (pad.dx) page = (page + pad.dx + HELP_PAGES) % HELP_PAGES;
    if (pad.ok) page++;
    if (pad.back || pad.menu || page >= HELP_PAGES) { page = HELP_PAGES - 1; scene(pass.back || scenes.title, 'fade'); }
  },
  draw() {
    cls(C.BLUE);
    drawHelp(min(page, HELP_PAGES - 1));
  },
};

scenes.howto = howtoScene;
`;

export const STORY_FILE = String.raw`
// scenes/story.js: the story between battles.
//
// say() does nearly all of it. It opens a text box that types itself
// out, and while a box is open the console does not call update() at
// all. So this scene's init() queues every line, and the first time
// update() runs again the player has read the lot: time to move on.

import STORY from '../data/story.json';
import { MAPS } from '../battle/setup.js';
import { scenes, camp, pass, C } from '../state.js';
import { centre } from '../fx.js';

const GOALS = { rout: 'Rout the Tollmen', defend: 'Hold the mill', escort: 'Bring Odo to the jetty', seize: 'Seize the gate', boss: 'Beat Baron Osk' };

// Show a title card, say some lines, then call next().
export function tell(lines, card, next) {
  pass.story = { lines, card, next };
  scene(scenes.story, 'fade');
}

// The card and the talk before the next battle, then the battle.
export function openChapter() {
  const def = MAPS[camp.chapter];
  tell(STORY.before[camp.chapter], {
    top: 'CHAPTER ' + (camp.chapter + 1), title: def.name,
    sub: GOALS[def.goal] + (def.goal === 'defend' ? ' for ' : ' within ') + def.turns + ' turns', hint: def.hint,
  }, () => scene(scenes.battle, 'fade'));
}

// The talk after a battle that was won: then the next chapter, or the end.
export function closeChapter(chapter) {
  const card = { top: 'CHAPTER ' + (chapter + 1), title: MAPS[chapter].name, sub: 'Won.' };
  if (chapter + 1 < MAPS.length) return tell(STORY.after[chapter], card, openChapter);
  tell(STORY.after[chapter].concat(STORY.ending), card, () => { pass.result = { end: true }; scene(scenes.result, 'fade'); });
}

const storyScene = {
  init() {
    camera();
    music('title');
    for (const [who, text] of pass.story.lines) say(text, who ? { who } : {});
  },
  update() {
    watch('screen', 'story');
    if (!talking()) pass.story.next();
  },
  draw() {
    const card = pass.story.card;
    cls(C.INK);
    rectfill(0, 22, 240, 1, C.BROWN);
    rectfill(0, 84, 240, 1, C.BROWN);
    centre(card.top, 120, 30, C.TAN);
    centre(card.title, 120, 42, C.CREAM, { font: 'big', scale: 2 });
    centre(card.sub.toUpperCase(), 120, 66, C.YELLOW);
    if (card.hint) centre(card.hint.toUpperCase(), 120, 76, C.GREY);
  },
};

scenes.story = storyScene;
`;

export const BATTLE = String.raw`
// scenes/battle.js: the battle screen. It owns no rules and no states:
// it starts a battle (or picks one up from the save), then every frame
// reads the pad, runs the turn machine and draws back to front.

import { B, living } from '../battle/board.js';
import { startBattle, MAPS } from '../battle/setup.js';
import { restore } from '../battle/phase.js';
import { turn, go, updateTurn, drawTurnBoard, drawTurnHud, turnHint, showsCursor } from '../battle/turn.js';
import '../battle/you.js';
import '../battle/them.js';
import { cam, cur, views, paintBoard, syncViews, updateCamera, snapCamera, clearShade } from '../battle/view.js';
import { play, clearAnim } from '../battle/anim.js';
import { drawBoard, shimmer } from '../battle/draw.js';
import { drawStrips } from '../battle/hud.js';
import { scenes, camp, C } from '../state.js';
import { readInput, pad } from '../input.js';
import { resetFx, updateFx, drawFloats, drawBanner, centre } from '../fx.js';
import { mix } from '../rng.js';

let paused = false;
const BUSY = ['anim', 'foe', 'auto'];        // states with nothing to choose: START pauses them

const battleScene = {
  init() {
    resetFx();
    clearAnim();
    clearShade();
    for (const id in views) delete views[id];
    paused = false;
    const resumed = !!camp.battle;
    if (resumed) restore(camp.battle);
    // The dice depend only on the campaign, the chapter and how many
    // battles you have lost. A lost battle tried again gets NEW dice:
    // with the old ones, the same moves would lose the same way for ever.
    else startBattle(camp.chapter, camp.roster, camp.level, mix(camp.seed, camp.chapter * 100 + camp.tries), camp.bag);
    paintBoard();
    syncViews();
    const lord = living('you').find((u) => u.lord) || B.units[0];
    cur.x = lord.x;
    cur.y = lord.y;
    cam.tx = cam.ty = 0;
    snapCamera();
    music(MAPS[B.chapter].song);
    Object.assign(turn, { unit: null, menu: null, peek: null, scores: null, note: 0 });
    if (resumed) return go('dawn');
    play([{ k: 'phase', side: 'you', turn: 1 }]);
    go('anim', 'dawn');
  },

  update() {
    readInput();
    // watch() shows a value live in the Output panel: here, where the turn machine is
    watch('screen', 'battle');
    watch('turn state', turn.state);
    if (pad.menu && (paused || BUSY.includes(turn.state))) { paused = !paused; return; }
    if (paused) return;
    updateTurn();
    updateCamera();
    updateFx();
    shimmer();
  },

  draw() {
    cls(C.INK);
    camera(round(cam.x), round(cam.y));
    drawBoard(showsCursor(), drawTurnBoard);
    particles();
    drawFloats();
    camera();
    drawStrips(turnHint());
    drawTurnHud();
    drawBanner();
    if (paused) {
      panel(80, 62, 80, 30, C.INK, C.TAN);
      centre('Paused', 120, 67, C.CREAM, { font: 'big' });
      centre('{START} CARRY ON', 120, 80, C.GREY);
    }
  },
};

scenes.battle = battleScene;
`;

export const RESULT = String.raw`
// scenes/result.js: what happens after a battle: won, lost, or the end
// of the whole campaign. One scene, three small cards.

import ITEMS from '../data/items.json';
import { MAPS } from '../battle/setup.js';
import { scenes, camp, pass, saveCamp, C, T, PAL } from '../state.js';
import { readInput, pad, okWord } from '../input.js';
import { centre, snd } from '../fx.js';
import { makeList, updateList, drawList } from '../ui/list.js';
import { closeChapter } from './story.js';
import { unitTile } from '../battle/draw.js';
import { CLS } from '../battle/units.js';

let menu = null, age = 0;

const resultScene = {
  init() {
    camera();
    age = 0;
    const r = pass.result;
    if (r.end) music('title');
    else music();
    menu = r.end || r.win ? null : makeList([{ id: 'again', label: 'Try again' }, { id: 'title', label: 'Back to the title' }], { y: 96 });
  },

  update() {
    readInput();
    watch('screen', 'result');
    age++;
    const r = pass.result;
    if (menu) {
      const got = updateList(menu);
      if (got === 'again') scene(scenes.battle, 'fade');
      if (got === 'title' || got === 'back') scene(scenes.title, 'fade');
      return;
    }
    if (age < 30 || !pad.ok) return;
    snd('pick', 6);
    if (r.end) return scene(scenes.title, 'fade');
    closeChapter(r.chapter);
  },

  draw() {
    const r = pass.result;
    cls(C.INK);
    if (r.end) {
      centre('The ferry runs free', 120, 22, C.YELLOW, { font: 'big', scale: 2 });
      centre('SIX BATTLES WON IN ' + camp.turns + ' TURNS', 120, 48, C.CREAM);
      // the whole militia in a row, with their levels
      camp.roster.forEach((m, k) => {
        const x = 24 + k * 20;
        spr(unitTile(CLS[m.cls]) + (flr(frame() / 24 + k) % 2 ? 2 : 0), x, 70, { w: 2, h: 2, pal: PAL.YOU });
        centre('L' + m.lvl, x + 8, 90, C.TAN);
      });
      centre('THANK YOU FOR PLAYING', 120, 112, C.GREY);
    } else if (r.win) {
      centre('Chapter ' + (r.chapter + 1) + ' won', 120, 20, C.YELLOW, { font: 'big', scale: 2 });
      centre(MAPS[r.chapter].name.toUpperCase() + ' IN ' + r.turns + ' TURNS', 120, 46, C.CREAM);
      let y = 62;
      const gifts = Object.keys(r.gift).map((id) => r.gift[id] + ' ' + ITEMS.find((it) => it.id === id).name.toUpperCase());
      if (gifts.length) { centre('INTO THE SATCHEL: ' + gifts.join(', '), 120, y, C.GREEN); y += 12; }
      if (r.fresh.length) centre('JOINING THE MILITIA: ' + r.fresh.join(' AND ').toUpperCase(), 120, y, C.SKY);
    } else {
      centre('Defeat', 120, 30, C.RED, { font: 'big', scale: 2 });
      centre(r.why.toUpperCase(), 120, 56, C.CREAM);
      centre('NOTHING IS LOST: THE MILITIA ARE AS THEY WERE BEFORE THE BATTLE', 120, 70, C.GREY);
    }
    if (menu) drawList(menu);
    else if (age >= 30 && frame() % 40 < 28) centre(okWord() + ' CARRY ON', 120, 140, C.CREAM);
  },
};

scenes.result = resultScene;
`;
