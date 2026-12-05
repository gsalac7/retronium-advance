// =====================================================================
//  beatline.js: "Beatline Junction", the example rhythm game
// ---------------------------------------------------------------------
//  Pip the owl keeps a signal box on the night line. Lanterns ride down
//  four tracks in time with the music; light each one as it crosses the
//  ring. Four songs, three levels each, practice mode, a calibration
//  screen, best scores kept.
//
//  It is here to show how a game stays in step with music:
//
//    the music clock     musicpos() reads the audio clock; frames only
//                        fill the gaps (clock.js)
//    nothing moves       a note's place is worked out from two times,
//                        never added to (timing.js, highway.js)
//    charts as data      JSON lists of { beat, lane, type }, drafted
//                        from the songs by script and tuned by hand
//    judgement           timing windows in ms, holds, combo, accuracy,
//                        a score out of a million, grades (judge.js)
//    latency             a tap test that measures the player's offset
//    feedback            effects that answer the player, and effects
//                        that are a function of the beat (fx.js)
//
//  The project is put together from these helper files:
//    beatline-art.js         colours and pictures
//    beatline-songs.js       the four songs, as chords and tunes
//    beatline-sound.js       instruments; arranges the songs; effects
//    beatline-charts.js      drafts, tunes and checks the twelve charts
//    beatline-code-core.js   main, timing, clock, options, scores, songs, lanes, ui
//    beatline-code-play.js   session, judge, fx, backdrop, highway, hud, pause, play
//    beatline-code-menus.js  title, howto, select, results, calibrate
//
//  docs/tutorial-beatline.md walks through how it works.
// =====================================================================

import { makeCart } from './util.js';
import { addArt } from './beatline-art.js';
import { addSound } from './beatline-sound.js';
import { SONGS, LEVELS } from './beatline-songs.js';
import { buildCharts, chartJson } from './beatline-charts.js';
import { MAIN, TIMING, CLOCK, OPTIONS, SCORES, SONGS_FILE, LANES_FILE, UI } from './beatline-code-core.js';
import { SESSION, JUDGE, FX, BACKDROP, HIGHWAY, HUD, PAUSE, PLAY } from './beatline-code-play.js';
import { TITLE, HOWTO, SELECT, RESULTS, CALIBRATE } from './beatline-code-menus.js';

function build() {
  const files = {
    'main.js': MAIN,
    'timing.js': TIMING,
    'clock.js': CLOCK,
    'options.js': OPTIONS,
    'scores.js': SCORES,
    'songs.js': SONGS_FILE,
    'lanes.js': LANES_FILE,
    'ui.js': UI,
    'session.js': SESSION,
    'judge.js': JUDGE,
    'fx.js': FX,
    'backdrop.js': BACKDROP,
    'highway.js': HIGHWAY,
    'hud.js': HUD,
    'ui/pause.js': PAUSE,
    'scenes/title.js': TITLE,
    'scenes/howto.js': HOWTO,
    'scenes/select.js': SELECT,
    'scenes/play.js': PLAY,
    'scenes/results.js': RESULTS,
    'scenes/calibrate.js': CALIBRATE,
  };
  // The sound comes first: the charts are drafted by reading the finished patterns.
  const sounds = makeCart('Beatline Junction', {});
  addSound(sounds);
  const charts = buildCharts(sounds);
  const list = SONGS.map((def) => {
    const beats = def.order.length * 8, secs = beats * 60 / def.bpm;
    const notes = {}, stars = {};
    for (const level of LEVELS) {
      const n = charts[`${def.id}-${level}`].notes.length;
      notes[level] = n;
      stars[level] = Math.max(1, Math.min(5, Math.round(n / secs * 1.1)));     // notes per second, as 1 to 5 stars
      files[`data/charts/${def.id}-${level}.json`] = chartJson(charts[`${def.id}-${level}`]);
    }
    return { id: def.id, title: def.title, blurb: def.blurb, key: def.key, bpm: def.bpm, slow: def.slow, beats, notes, stars };
  });
  files['data/songs.json'] = '[\n' + list.map((s) => '  ' + JSON.stringify(s)).join(',\n') + '\n]\n';

  const cart = makeCart('Beatline Junction', files);
  addArt(cart);
  addSound(cart);
  return cart;
}

export const example = {
  id: 'beatline',
  title: 'Beatline Junction',
  blurb: 'A rhythm game on the night line: lanterns ride down four tracks in time with four original songs. Notes placed by the music clock, timing windows in milliseconds, holds, three levels a song, practice mode and a tap test that measures your latency.',
  tags: ['rhythm', 'music clock', 'charts as data', 'timing windows', 'latency', 'save data', 'mouse', 'many files'],
  build,
};
