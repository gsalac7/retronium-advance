// =====================================================================
//  beatline-charts.js: the note charts, drafted by script, tuned by hand
// ---------------------------------------------------------------------
//  A chart is the list of notes the player must hit:
//
//    { "beat": 12.5, "lane": 2, "type": "tap" }
//    { "beat": 16,   "lane": 0, "type": "hold", "len": 1.5 }
//
//  `beat` counts quarter notes from the start of the song, so a chart
//  does not care how fast the song is played. Twelve charts are needed
//  (4 songs x 3 levels). Writing 1500 notes by hand is slow and easy to
//  get wrong, so each chart is made in two steps:
//
//    1. draft()  LISTENS to the song's own patterns: every note of the
//       lead channel is a candidate, high notes to the right, long notes
//       become holds, and where the tune rests the drums fill in. The
//       level decides how much of that is kept (see RULES).
//    2. TUNING   a short list of hand edits per chart, each with its
//       reason, applied on top. A script cannot tell that an ending
//       wants a big two-note finish; a person can.
//
//  check() then refuses a chart that breaks a rule (a note before the
//  music, two notes on top of each other...). It runs at build time, so
//  a bad edit cannot reach the player.
// =====================================================================

import { cellIndex, PATTERN_ROWS } from '../console/specs.js';
import { CH, INST } from './beatline-sound.js';
import { SONGS, LEVELS } from './beatline-songs.js';

export const FIRST_BEAT = 4;       // the first bar is a count-in: no notes before this beat
// A level is a promise about TIME, not about beats: on easy two notes are never closer than
// about half a second. A fast song has shorter beats, so its easy chart must skip more of them.
//   secs: the closest two notes may be   holdMin: the shortest ringing note (in beats) that becomes a hold
//   chords: two notes at once allowed    during: other notes allowed while a hold is down
const LEVEL = {
  easy: { secs: 0.5, holdMin: 2, chords: false, during: false },
  normal: { secs: 0.22, holdMin: 1.5, chords: false, during: true },
  hard: { secs: 0.09, holdMin: 1.5, chords: true, during: true },
};
/** The rules for one level of a song at this tempo. grid = gap = the finest step (in beats) that is slow enough. */
export function rules(level, bpm) {
  const grid = [0.25, 0.5, 1, 2].find((g) => g * 60 / bpm >= LEVEL[level].secs);
  return { ...LEVEL[level], grid, gap: grid };
}

/** Read a song back out of the pattern data: its tune and its drum hits, in beats. */
export function listen(cart, def) {
  const names = Object.keys(def.sections);
  const lead = [], drums = [];
  def.order.forEach((name, pos) => {
    const p = def.base + names.indexOf(name);
    let lo = 999, hi = 0;
    for (let row = 0; row < PATTERN_ROWS; row++) {
      const n = cart.patterns[cellIndex(p, CH.lead, row)];
      if (n > 1) { lo = Math.min(lo, n); hi = Math.max(hi, n); }
    }
    for (let row = 0; row < PATTERN_ROWS; row++) {
      const beat = pos * 8 + row / 4;
      const n = cart.patterns[cellIndex(p, CH.lead, row)];
      const last = lead[lead.length - 1];
      if (n >= 1 && last && last.len === 0) last.len = beat - last.beat;       // the note before stops here
      // lane by pitch within this pattern: its lowest notes on the left, its highest on the right
      if (n > 1) lead.push({ beat, midi: n, len: 0, lane: Math.min(3, Math.floor((n - lo) / (hi - lo + 1) * 4)) });
      const d = cellIndex(p, CH.drums, row);
      if (cart.patterns[d] > 1 && cart.patterns[d + 1] !== INST.stick) drums.push({ beat, kick: cart.patterns[d + 1] === INST.kick });
    }
  });
  const end = def.order.length * 8;
  for (const n of lead) if (!n.len) n.len = end - n.beat;
  return { lead, drums, end };
}

/** The first draft of one chart, straight from the song. */
export function draft(cart, def, level) {
  const R = rules(level, def.bpm), { lead, drums, end } = listen(cart, def);
  const notes = [];
  let run = 0;
  const near = (beat, d) => notes.some((n) => Math.abs(n.beat - beat) < d);
  // is this lane free for a note here? (not on top of, or a breath away from, another note in it)
  const free = (lane, beat, len) => !notes.some((n) => n.lane === lane && beat < n.beat + (n.len || 0) + R.gap && n.beat < beat + len + R.gap);
  const place = (beat, lane, len) => {
    if (beat < FIRST_BEAT || beat > end - 2) return false;
    // easy: nothing else while a hold is down
    if (!R.during && notes.some((n) => n.len && beat < n.beat + n.len + R.gap && n.beat < beat + len + R.gap)) return false;
    const l = [0, 1, 2, 3].filter((x) => free(x, beat, len)).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0];
    if (l === undefined) return false;
    notes.push(len ? { beat, lane: l, type: 'hold', len } : { beat, lane: l, type: 'tap' });
    return true;
  };

  // 1. the tune: keep what falls on this level's grid, and not too close together
  let last = -9, lastLane = -1;
  for (const n of lead) {
    if (n.beat % R.grid !== 0 || n.beat - last < R.gap) continue;
    let lane = n.lane;
    // three quick notes in one lane is a "jack": hard on one finger, so the third steps aside
    run = lane === lastLane && n.beat - last <= 0.5 ? run + 1 : 0;
    if (run >= 2) { lane = lane < 3 ? lane + 1 : lane - 1; run = 0; }
    const len = n.len >= R.holdMin ? Math.max(1, Math.floor((n.len - 0.5) / R.grid) * R.grid) : 0;
    if (place(n.beat, lane, Math.min(len, end - 1 - n.beat))) { last = n.beat; lastLane = lane; }
  }
  // 2. where the tune rests, the drums fill in (kick on the left hand, snare on the right)
  for (const d of drums) {
    const wanted = level === 'easy' ? d.beat % 4 === 0 : d.beat % Math.max(0.5, R.grid) === 0;
    if (wanted && !near(d.beat, Math.max(R.gap, level === 'hard' ? 0.5 : 1))) place(d.beat, d.kick ? (d.beat % 8 < 4 ? 1 : 0) : (d.beat % 8 < 4 ? 2 : 3), 0);
  }
  // 3. hard only: strong beats become two notes at once (every bar; every half bar in a slow song)
  if (R.chords) {
    const every = def.bpm < 110 ? 2 : 4;
    for (const n of notes.filter((x) => x.beat % every === 0 && x.type === 'tap')) {
      if (!notes.some((x) => x !== n && x.beat === n.beat)) place(n.beat, 3 - n.lane, 0);
    }
  }
  return notes.sort((a, b) => a.beat - b.beat || a.lane - b.lane);
}

// ---- hand tuning ----
// ['add', beat, lane, len?]   ['del', beat, lane]   ['move', beat, lane, newLane]   ['len', beat, lane, newLen]
// (len 0 turns a hold into a tap.) Kept short on purpose: every line has a reason.
export const TUNING = {
  // Warm-up: the draft leaves the count-in bar almost empty. A few plain beats there
  // teach the pulse before the tune comes in. (Normal and hard get theirs from the drum fill.)
  'morning-easy': [['add', 5, 1], ['add', 6, 2], ['add', 7, 1]],
  'harbour-easy': [['add', 5, 2], ['add', 6, 1], ['add', 7, 2]],
  'nightmail-easy': [['add', 6, 2]],                 // this song's easy grid is two beats wide
  'storm-easy': [['add', 6, 1]],
  // The last long note of each hard chart is held with BOTH hands: a script cannot know
  // that an ending wants weight, so these four were added by hand.
  'morning-hard': [['add', 92, 0, 2.5]],
  'harbour-hard': [['add', 108, 0, 2.5]],
  'nightmail-hard': [['add', 124, 3, 2.5]],
  'storm-hard': [['add', 140, 2, 2.5]],
};

export function tune(notes, edits, id) {
  const find = (beat, lane) => {
    const i = notes.findIndex((n) => n.beat === beat && n.lane === lane);
    if (i < 0) throw new Error(`beatline: tuning for ${id} wants a note at beat ${beat}, lane ${lane}, and there is none`);
    return i;
  };
  for (const [op, beat, lane, x] of edits) {
    if (op === 'add') {
      if (notes.some((n) => n.beat === beat && n.lane === lane)) continue;      // the draft already has it
      notes.push(x ? { beat, lane, type: 'hold', len: x } : { beat, lane, type: 'tap' });
    } else if (op === 'del') notes.splice(find(beat, lane), 1);
    else if (op === 'move') notes[find(beat, lane)].lane = x;
    else if (op === 'len') {
      const n = notes[find(beat, lane)];
      if (x) { n.type = 'hold'; n.len = x; } else { n.type = 'tap'; delete n.len; }
    } else throw new Error(`beatline: unknown tuning step "${op}"`);
  }
  return notes.sort((a, b) => a.beat - b.beat || a.lane - b.lane);
}

/** The rules every chart must keep. Returns a list of problems (empty when it is fine). */
export function check(notes, level, end, bpm) {
  const R = rules(level, bpm), bad = [];
  const free = [0, 0, 0, 0];
  let prev = -9;
  notes.forEach((n, i) => {
    const at = `note ${i} (beat ${n.beat}, lane ${n.lane})`;
    if (!Number.isInteger(n.lane) || n.lane < 0 || n.lane > 3) return bad.push(`${at}: no such lane`);
    if (n.type !== 'tap' && n.type !== 'hold') bad.push(`${at}: type must be tap or hold`);
    if ((n.type === 'hold') !== (n.len > 0)) bad.push(`${at}: only a hold has a len`);
    if (n.beat * 4 % 1 !== 0 || (n.len || 0) * 4 % 1 !== 0) bad.push(`${at}: not on a 16th note`);
    if (n.beat < FIRST_BEAT) bad.push(`${at}: before the count-in is over`);
    if (n.beat + (n.len || 0) > end - 1) bad.push(`${at}: after the song has ended`);
    if (n.beat < prev) bad.push(`${at}: out of order`);
    if (n.beat !== prev && n.beat - prev < R.gap) bad.push(`${at}: closer than ${R.gap} beats to the note before`);
    if (n.beat < free[n.lane]) bad.push(`${at}: its lane is still busy`);
    free[n.lane] = n.beat + (n.len || 0) + 0.25;       // a finger needs a 16th to lift and press again
    const down = notes.filter((m) => m.beat <= n.beat && n.beat <= m.beat + (m.len || 0)).length;
    if (down > (R.chords ? 2 : R.during ? 2 : 1)) bad.push(`${at}: needs ${down} fingers at once`);
    if (!R.chords && notes.some((m) => m !== n && m.beat === n.beat)) bad.push(`${at}: two notes at once on ${level}`);
    prev = n.beat;
  });
  return bad;
}

/** A chart as JSON text, one bar per line so it can be read (and edited) in the CODE tab. */
export function chartJson(chart) {
  const bars = new Map();
  for (const n of chart.notes) {
    const b = Math.floor(n.beat / 4);
    bars.set(b, [...(bars.get(b) || []), JSON.stringify(n).replace(/([{,])"(\w+)":/g, '$1 "$2": ').replace(/}$/, ' }')]);
  }
  const head = `{ "song": ${JSON.stringify(chart.song)}, "level": ${JSON.stringify(chart.level)}, "notes": [\n`;
  return head + [...bars.values()].map((b) => '  ' + b.join(', ')).join(',\n') + '\n] }\n';
}

/** All twelve charts: { "morning-easy": { song, level, notes } ... }. */
export function buildCharts(cart) {
  const out = {};
  for (const def of SONGS) for (const level of LEVELS) {
    const id = `${def.id}-${level}`;
    const notes = tune(draft(cart, def, level), TUNING[id] || [], id);
    const bad = check(notes, level, def.order.length * 8, def.bpm);
    if (bad.length) throw new Error(`beatline: chart ${id} breaks the rules:\n  ${bad.join('\n  ')}`);
    out[id] = { song: def.id, level, notes };
  }
  return out;
}
