// =====================================================================
//  beatline-code-menus.js: the screens around the songs
// ---------------------------------------------------------------------
//    scenes/title.js      the title and its three choices
//    scenes/howto.js      three pages of how to play
//    scenes/select.js     pick a song, a level and a mode (with previews)
//    scenes/results.js    grade, score and what to work on
//    scenes/calibrate.js  measure the player's timing offset; settings
// =====================================================================

export const TITLE = String.raw`
// scenes/title.js: the title screen.
// Even here the sky follows the music: musicpos() gives the title tune's beat.

import { scenes } from '../session.js';
import { drawBackdrop } from '../backdrop.js';
import { drawPip } from '../hud.js';
import { pulse } from '../fx.js';
import { centre, pad, readPad, tapped, footer } from '../ui.js';

const ITEMS = ['Play', 'How to play', 'Tune up'];

export const title = {
  pick: 0, t: 0,

  init() {
    musicvol(0.8);
    music('title');
    this.t = 0;
  },

  update() {
    readPad();
    this.t++;
    if (pad.up) { this.pick = (this.pick + 2) % 3; sfx('move', 7); }
    if (pad.down) { this.pick = (this.pick + 1) % 3; sfx('move', 7); }
    let go = pad.ok;
    ITEMS.forEach((_, i) => { if (tapped(70, 76 + i * 13, 100, 12)) { this.pick = i; go = true; } });
    if (go) {
      sfx('pick', 7);
      scene([scenes.select, scenes.howto, scenes.calibrate][this.pick], 'fade');
    }
    // a puff of steam from the engine's chimney
    const x = this.trainX();
    if (this.t % 6 === 0 && x > -40 && x < W) burst(x + 30, 122, [2, 3, 15], 2, { speed: 0.5, life: 30, gravity: -0.02, angle: -PI / 2, spread: 1, size: 2 });
  },

  trainX() { return (this.t * 1.5) % 520 - 60; },

  draw() {
    const m = musicpos();
    const beat = m ? m.beat : this.t / 36;       // no music yet (the browser waits for a key): fall back to frames
    drawBackdrop(beat, this.t * 0.4);
    const up = flr(pulse(beat) * 2);
    centre('BEATLINE', 16 - up, 2, { scale: 3, shadow: 10 });
    centre('JUNCTION', 44, 6, { scale: 2, shadow: 10 });
    // the night train: an engine and two coaches on a track along the bottom
    rectfill(0, 146, W, 2, 15);
    const x = this.trainX();
    aspr('coach', x - 68, 122); aspr('coach', x - 34, 122); aspr('engine', x, 122);
    particles();
    drawPip(10, 66, beat);
    ITEMS.forEach((name, i) => {
      const on = i === this.pick;
      if (on) rectfill(70, 76 + i * 13, 100, 12, 8);
      centre(name, 78 + i * 13, on ? 2 : 3);
    });
    footer('{DPAD} choose    {A} pick', 'Tap a line to pick it');
  },
};
scenes.title = title;
`;

export const HOWTO = String.raw`
// scenes/howto.js: how to play, in three short pages.
// The little demo on page 1 uses the real noteY() and the title tune's
// real beat, so the lantern crosses the line exactly on a beat.

import { scenes } from '../session.js';
import { drawBackdrop } from '../backdrop.js';
import { WINDOWS, noteY, HIT_Y } from '../timing.js';
import { device } from '../lanes.js';
import { centre, pad, readPad, tapped, footer } from '../ui.js';

const KEYS = {
  keys: 'Tracks:   Z    X    Left    Right',
  pad: 'Tracks:  D-pad Left, Up,  (A),  (B)',
  touch: 'Tap the quarter of the screen under a track',
};

function page1(beat) {
  centre('Lanterns ride down four tracks.', 24);
  centre('Press a track when its lantern', 36);
  centre('is ON the ring.', 46);
  // one lantern every four beats; it is on the ring when the beat is a multiple of 4
  const due = ceil(beat / 4) * 4, x = 108;
  rectfill(x, 58, 24, 70, 1);
  spr(4, x, 114, { w: 3, pal: 3 });
  const y = 118 - (due - beat) * 22;
  if (y > 56) spr(1, x, flr(y) - 4, { w: 3, pal: 3 });
  if (due - beat > 3.8 || due - beat < 0.05) print('NOW!', 140, 114, 6);
  centre(KEYS[device()], 134, 3);
}

function page2() {
  centre('How close were you?', 22);
  WINDOWS.forEach((w, i) => {
    print(w.name, 60, 38 + i * 12, w.colour);
    print('within ' + w.ms + ' ms', 120, 38 + i * 12, 3);
  });
  print('MISS', 60, 74, 4); print('later than that', 120, 74, 3);
  centre('A LONG lantern: hold the button,', 94);
  centre('and let go when its tail arrives.', 104);
  rectfill(113, 118, 14, 16, 4 * 16 + 6); spr(1, 108, 114, { w: 3, pal: 4 }); spr(1, 108, 130, { w: 3, pal: 4 });
}

function page3() {
  centre('Hits build STEAM. Misses let it out.', 24);
  centre('No steam left, and the run is over.', 34);
  centre('{START} pauses. The song counts you', 54);
  centre('back in: 3, 2, 1.', 64);
  centre('Practice mode plays at 3/4 speed', 84);
  centre('and never fails you.', 94);
  centre('If PERFECT feels early or late,', 114, 6);
  centre('visit Tune up on the title screen.', 124, 6);
}

const PAGES = [page1, page2, page3];

export const howto = {
  page: 0, t: 0,
  init() { this.page = 0; this.t = 0; },
  update() {
    readPad();
    this.t++;
    const m = mouse();
    const tap = mbtnp() && m.inside;
    if (pad.left && this.page > 0) { this.page--; sfx('move', 7); }
    else if (pad.right || pad.ok || tap) {
      if (++this.page >= PAGES.length) { this.page = PAGES.length - 1; scene(scenes.title, 'fade'); } else sfx('move', 7);
    }
    if (pad.back) scene(scenes.title, 'fade');
  },
  draw() {
    const m = musicpos();
    const beat = m ? m.beat : this.t / 36;
    drawBackdrop(beat, 0);
    panel(8, 6, 224, 140, 0, 15);
    print('HOW TO PLAY  ' + (this.page + 1) + '/' + PAGES.length, 14, 10, 6, { font: 'small' });
    PAGES[this.page](beat);
    footer('{A} next    {B} back', 'Tap for the next page');
  },
};
scenes.howto = howto;
`;

export const SELECT = String.raw`
// scenes/select.js: choose a song, a level and a mode.
//
// Rest on a song for a moment and it starts to play: a preview. The
// sky follows the preview's beat, so you can SEE how fast a song is
// before you choose it.

import { scenes, session, MODES, MODE_NAMES } from '../session.js';
import { songs, LEVELS } from '../songs.js';
import { bestOf } from '../scores.js';
import { drawBackdrop } from '../backdrop.js';
import { centre, pad, readPad, tapped, footer, button } from '../ui.js';
import { device } from '../lanes.js';

const PREVIEW_AFTER = 25;      // frames to rest on a song before it plays

export const select = {
  song: 0, level: 0, mode: 0, rest: 0, t: 0,

  init() { this.rest = 0; this.t = 0; musicvol(0.7); },

  update() {
    readPad();
    this.t++;
    const before = this.song;
    if (pad.up) this.song = (this.song + songs.length - 1) % songs.length;
    if (pad.down) this.song = (this.song + 1) % songs.length;
    if (pad.left) this.level = max(0, this.level - 1);
    if (pad.right) this.level = min(2, this.level + 1);
    if (btnp('l')) this.mode = (this.mode + 2) % 3;
    if (btnp('r') || btnp('select') || tapped(118, 112, 118, 12)) this.mode = (this.mode + 1) % 3;
    songs.forEach((_, i) => { if (tapped(4, 20 + i * 22, 108, 20)) this.song = i; });
    LEVELS.forEach((_, j) => { if (tapped(118, 60 + j * 17, 118, 16)) this.level = j; });
    if (pad.up || pad.down || pad.left || pad.right || btnp('l') || btnp('r') || mbtnp()) sfx('move', 7);
    if (this.song !== before) this.rest = 0;

    // the preview: start it after a short rest, and start it again when it ends
    const s = songs[this.song];
    if (++this.rest === PREVIEW_AFTER || (this.rest > PREVIEW_AFTER && !musicpos())) music(s.id);

    const touch = device() === 'touch';
    if (pad.ok || (touch && tapped(190, 132, 46, 12))) {
      session.song = s; session.level = LEVELS[this.level]; session.mode = MODES[this.mode];
      sfx('whistle', 7);
      scene(scenes.play, 'fade');
    }
    if (pad.back || (touch && tapped(4, 132, 46, 12))) { sfx('back', 7); scene(scenes.title, 'fade'); }
  },

  draw() {
    const m = musicpos();
    drawBackdrop(m ? m.beat : this.t / 36, this.t * 0.3);
    const small = { font: 'small' };
    print('CHOOSE A LINE', 6, 6, 6);
    songs.forEach((s, i) => {
      const on = i === this.song, y = 20 + i * 22;
      panel(4, y, 108, 20, on ? 8 : 0, on ? 6 : 15);
      print(s.title, 10, y + 3, on ? 2 : 3);
      const secs = round(s.beats * 60 / s.bpm);
      print(s.bpm + ' BPM   ' + flr(secs / 60) + ':' + String(secs % 60).padStart(2, '0') + '   ' + s.key.toUpperCase(), 10, y + 12, on ? 6 : 3, small);
    });
    const s = songs[this.song];
    panel(116, 20, 120, 108, 0, 15);
    print(wrap(s.blurb.toUpperCase(), 110, small), 121, 25, 2, small);
    LEVELS.forEach((level, j) => {
      const on = j === this.level, y = 60 + j * 17;
      if (on) rectfill(118, y, 116, 16, 8);
      print(level.toUpperCase(), 122, y + 2, on ? 2 : 3, small);
      for (let k = 0; k < 5; k++) spr(k < s.stars[level] ? 12 : 13, 160 + k * 8, y);
      const b = bestOf(s.id, level);
      print(s.notes[level] + ' NOTES   ' + (b ? 'BEST ' + b.grade + ' ' + b.score + (b.full ? ' FC' : '') : 'NOT PLAYED'), 122, y + 9, b ? 6 : 3, small);
    });
    print('MODE: ' + MODE_NAMES[MODES[this.mode]].toUpperCase(), 122, 113, this.mode ? 6 : 2, small);
    if (device() !== 'touch') print('{R} CHANGES THE MODE', 122, 120, 3, small);
    if (device() === 'touch') {
      button('BACK', 4, 132, 46, false); button('GO!', 190, 132, 46, true);
    }
    footer('{DPAD} song, level   {A} go   {B} back', 'Tap a song, a level, the mode');
  },
};
scenes.select = select;
`;

export const RESULTS = String.raw`
// scenes/results.js: how the run went, and one thing to work on.

import { scenes, session, MODE_NAMES } from '../session.js';
import { drawBackdrop } from '../backdrop.js';
import { drawPip } from '../hud.js';
import { fx } from '../fx.js';
import { WINDOWS } from '../timing.js';
import { centre, pad, readPad, footer, button, tapped } from '../ui.js';
import { device } from '../lanes.js';

const GRADE_COLOUR = { S: 6, A: 7, B: 9, C: 11, D: 5, F: 4 };

export const results = {
  shown: { score: 0 }, t: 0,

  init() {
    this.t = 0;
    this.r = session.result;
    this.shown.score = 0;
    tween(this.shown, { score: session.result.score }, 70, 'out');      // the score counts up
    musicvol(0.7);
    music('title');
    fx.cheer = 0; fx.sad = 0;
  },

  update() {
    readPad();
    this.t++;
    const r = session.result, touch = device() === 'touch';
    // Pip is pleased with a B or better
    if (!r.failed && r.acc >= 0.8) fx.cheer = 2; else fx.sad = 2;
    if (this.t < 20) return;
    if (pad.ok || (touch && tapped(190, 132, 46, 12))) { sfx('whistle', 7); scene(scenes.play, 'fade'); }
    if (pad.back || (touch && tapped(4, 132, 46, 12))) { sfx('back', 7); scene(scenes.select, 'fade'); }
  },

  draw() {
    const r = session.result, s = session.song, small = { font: 'small' };
    const m = musicpos();
    const beat = m ? m.beat : this.t / 36;
    drawBackdrop(beat, this.t * 0.3);
    panel(6, 6, 228, 124, 0, 15);
    print(s.title, 14, 12, 2);
    print(session.level.toUpperCase() + '   ' + MODE_NAMES[session.mode].toUpperCase(), 14, 23, 6, small);
    // the grade drops in with a bounce
    const drop = ease(min(1, this.t / 30), 'bounce');
    print(r.grade, 22, flr(-30 + drop * 66), GRADE_COLOUR[r.grade], { scale: 5, shadow: 10 });
    if (r.failed) print('OFF THE RAILS', 14, 84, 4, small);
    else if (r.full) print('FULL COMBO!', 16, 84, 6, small);
    if (r.isBest && this.t % 40 < 28) print('NEW BEST!', 16, 94, 2);

    print('SCORE', 96, 34, 3, small);
    print(String(round(this.shown.score)).padStart(7, '0'), 96, 42, 2, 2);
    const rows = [...WINDOWS.map((w) => [w.name, r.counts[w.name], w.colour]), ['MISS', r.counts.MISS, 4]];
    rows.forEach(([name, n, c], i) => {
      print(name, 96, 64 + i * 10, c); print(String(n), 160, 64 + i * 10, 2);
    });
    print('ACCURACY ' + (r.acc * 100).toFixed(1) + '%', 96, 106, 2, small);
    print('BEST COMBO ' + r.maxCombo + ' OF ' + r.total, 96, 114, 2, small);
    // one piece of advice, from the average of how early or late the hits were
    const ms = round(r.mean);
    const tip = !r.counts.PERFECT && !r.counts.GREAT && !r.counts.GOOD ? 'PRESS A TRACK WHEN ITS LANTERN IS ON THE RING'
      : abs(ms) < 15 ? 'YOUR TIMING IS CENTRED. NICE.' : 'YOUR HITS WERE ' + abs(ms) + ' MS ' + (ms > 0 ? 'LATE' : 'EARLY') + ' ON AVERAGE: TRY TUNE UP';
    print(tip, 14, 121, 3, small);
    drawPip(188, 20, beat, 1);
    if (device() === 'touch') { button('SONGS', 4, 132, 46, false); button('AGAIN', 190, 132, 46, true); }
    footer('{A} play it again    {B} song list', 'Tap AGAIN or SONGS');
  },
};
scenes.results = results;
`;

export const CALIBRATE = String.raw`
// scenes/calibrate.js: "Tune up". Measures how late this player's taps
// arrive, and holds the other settings.
//
// Between the music and the player there is a chain of small delays:
//
//   the sound card and speakers (wireless ones can add 150 ms)   AUDIO latency
//   the button, the cable or radio, the once-a-frame reading     INPUT latency
//
// The game cannot see either. But it can measure their sum: play a
// steady click, ask the player to tap along, and look at how far each
// tap lands from the click it belongs to. Players are consistent, so
// the MIDDLE value of a dozen taps is their offset. From then on the
// game takes that many milliseconds off the clock before judging.

import { scenes } from '../session.js';
import { clock, startClock, tickClock, stopClock } from '../clock.js';
import { options, saveOptions, SPEEDS } from '../options.js';
import { drawBackdrop } from '../backdrop.js';
import { pulse } from '../fx.js';
import { centre, pad, readPad, tapped, footer, button } from '../ui.js';
import { device } from '../lanes.js';

const BPM = 100, SPB = 60 / BPM;      // the "click" song: one click every 0.6 s
const KEEP = 16, NEED = 8;            // remember 16 taps; trust the middle once there are 8
const ROWS = ['Offset', 'Note speed', 'Hit sounds'];

export const calibrate = {
  taps: [], row: 0, measured: null, spread: 0,

  init() {
    this.taps = []; this.measured = null; this.row = 0;
    musicvol(1);
    startClock('click', BPM, 1e9, 0.5);
  },

  tap() {
    // How far is this tap from the nearest click? Clicks are at 0, 0.6, 1.2 ... seconds.
    const t = clock.secs;
    const ms = (t - round(t / SPB) * SPB) * 1000;
    this.taps.push(ms);
    if (this.taps.length > KEEP) this.taps.shift();
    if (this.taps.length < NEED) return;
    // the median (middle value) ignores the odd wild tap, which an average would not
    const sorted = [...this.taps].sort((a, b) => a - b);
    this.measured = (sorted[flr((sorted.length - 1) / 2)] + sorted[flr(sorted.length / 2)]) / 2;
    this.spread = sorted.reduce((sum, v) => sum + abs(v - this.measured), 0) / sorted.length;
  },

  update() {
    readPad();
    tickClock();
    const touch = device() === 'touch';
    if (clock.live && (btnp('a') || tapped(20, 34, 200, 40))) this.tap();
    if (pad.up) this.row = (this.row + 2) % 3;
    if (pad.down) this.row = (this.row + 1) % 3;
    ROWS.forEach((_, i) => { if (tapped(20, 92 + i * 12, 200, 12)) { if (this.row === i) pad.right = true; this.row = i; } });
    const d = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
    if (d && this.row === 0) options.offset = clamp(options.offset + d * 5, -200, 300);
    if (d && this.row === 1) options.speed = (options.speed + d + SPEEDS.length) % SPEEDS.length;
    if (d && this.row === 2) options.hitSounds = !options.hitSounds;
    if (d || pad.up || pad.down) sfx('move', 7);
    if ((btnp('start') || (touch && tapped(150, 76, 70, 12))) && this.measured !== null) {
      options.offset = round(this.measured);
      this.taps = []; this.measured = null;
      sfx('pick', 7);
    }
    if (pad.back || (touch && tapped(4, 132, 46, 12))) {
      saveOptions();
      stopClock();
      sfx('back', 7);
      scene(scenes.title, 'fade');
    }
  },

  draw() {
    // the lamp and the sky use the CORRECTED time: once the offset is right they flash with the click you hear
    const beat = (clock.secs - options.offset / 1000) / SPB;
    drawBackdrop(beat, 0);
    panel(8, 6, 224, 124, 0, 15);
    print('TUNE UP', 14, 10, 6, { font: 'small' });
    centre(device() === 'touch' ? 'Listen. Tap here on every click.' : 'Listen. Tap {A} on every click.', 20);
    // a ruler from 150 ms early to 150 ms late, with a dot for each tap
    rectfill(40, 52, 160, 1, 15); rectfill(120, 46, 1, 13, 2);
    print('EARLY', 40, 60, 3, { font: 'small' }); print('LATE', 185, 60, 3, { font: 'small' });
    this.taps.forEach((ms, i) => circfill(120 + clamp(ms, -150, 150) * 0.53, 52, i === this.taps.length - 1 ? 2 : 1, i === this.taps.length - 1 ? 6 : 9));
    circfill(216, 40, 4 + pulse(beat) * 4, 6);
    if (this.measured === null) centre('taps: ' + this.taps.length + ' of ' + NEED, 68, 3);
    else {
      const ms = round(this.measured);
      centre('You tap ' + abs(ms) + ' ms ' + (ms < 0 ? 'early' : 'late') + ' (steady to ' + round(this.spread) + ' ms)', 66, 2);
      if (device() === 'touch') button('USE IT', 150, 76, 70, true); else centre('{START} use this as the offset', 78, 6);
    }
    const values = [(options.offset > 0 ? '+' : '') + options.offset + ' ms', SPEEDS[options.speed] + ' px a second', options.hitSounds ? 'on' : 'off'];
    ROWS.forEach((name, i) => {
      const on = i === this.row, y = 92 + i * 12;
      if (on) rectfill(20, y, 200, 11, 8);
      print(name, 26, y + 2, on ? 2 : 3); print('< ' + values[i] + ' >', 120, y + 2, on ? 6 : 3);
    });
    if (device() === 'touch') button('BACK', 4, 132, 46, false);
    footer('{DPAD} change    {B} save and go back', 'Tap a setting to change it');
  },
};
scenes.calibrate = calibrate;
`;
