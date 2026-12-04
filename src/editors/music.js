// =====================================================================
//  music.js: the MUSIC tab, a small friendly music maker
// ---------------------------------------------------------------------
//  Music on the console is built from three things:
//
//    INSTRUMENTS  the sounds (their own page: see music-instruments.js)
//    PATTERNS     two bars of music: 8 channels, 32 steps each
//    SONGS        a row of patterns played one after another
//
//  This page shows the song as a row of blocks at the top. Click a
//  block to edit that pattern below: eight thin lanes give an overview
//  of all the channels, and the piano roll shows the chosen channel,
//  where you click to add notes and drag to stretch or move them.
//
//  The data is stored tracker-style (see music-pattern.js for how bars
//  with a length become "note" and "note off" cells).
// =====================================================================

import { h, UndoStack, clamp } from './shared.js';
import {
  CHANNELS, PATTERN_ROWS, PATTERN_COUNT, SONG_COUNT, FX_NAMES, cellIndex, newInstrument,
} from '../console/specs.js';
import { songUsed } from '../cart.js';
import { T, tint, instColor, fitCanvas, midiName, isBlack, isTyping, trackActive, KEY_NOTES, gesture } from './music-util.js';
import {
  notesOf, placeNote, removeNote, setLength, transpose, patternUsed, channelUsed,
  copyChannel, pasteChannel, copyPattern, pastePattern, CH_BYTES,
} from './music-pattern.js';
import { createInstrumentPage } from './music-instruments.js';

// ---- the piano roll's measurements (CSS pixels) ----
const GUT = 60;                 // the piano keys / lane buttons on the left
const ROW_H = 12;               // one semitone
const LO = 24, HI = 96;         // C1 to C7
const PITCHES = HI - LO + 1;
const LANE_H = 15, VOL_H = 46, HEAD_H = 14;
const ROWS = PATTERN_ROWS;
const AUDITION = 7;             // the channel used to let you hear a note as you place it
const KEY_CHANNELS = [7, 6, 5, 4];   // computer-keyboard notes take turns on these
const FX_LABELS = ['No effect', 'Slide up', 'Slide down', 'Fade out', 'Short (staccato)', 'Vibrato'];
const FX_MARK = ['', '↗', '↘', '◣', '·', '∿'];
const MAX_ORDER = 128;

export function createMusicEditor(app) {
  // What is selected. Shared with the instruments page (it reads S.inst and S.octave).
  const S = { page: 'song', song: 0, pos: 0, pat: 0, ch: 0, inst: 0, vol: 12, len: 2, sel: -1, follow: true, octave: 4, scope: 'channel' };
  const mute = new Array(CHANNELS).fill(false), solo = new Array(CHANNELS).fill(false);
  const gate = new Array(CHANNELS).fill(false);   // what the sound chip reads: true = silent
  let playing = null;        // null | 'song' | 'pattern'
  let playObj = null;        // the song object handed to the chip while we are playing
  let raf = 0;
  let clip = null;           // { kind: 'channel' | 'pattern', bytes }
  let gridW = 480, cellW = 15;
  let keyDown = -1;          // the piano key lit on the roll
  let drag = null;

  const cart = () => app.cart;
  const pt = () => app.cart.patterns;
  const song = () => app.cart.songs[S.song];

  // ---------- undo ----------

  const undo = new UndoStack(
    () => ({
      patterns: pt().slice(),
      songs: cart().songs.map((s) => ({ ...s, order: s.order.slice() })),
      // recordings are never changed in place (only swapped), so sharing them between snapshots is safe
      instruments: cart().instruments.map((i) => i && { ...i, wave: i.wave.slice() }),
    }),
    (st) => {
      pt().set(st.patterns);
      st.songs.forEach((s, i) => Object.assign(cart().songs[i], s, { order: s.order.slice() }));
      st.instruments.forEach((inst, i) => { cart().instruments[i] = inst && { ...inst, wave: inst.wave.slice() }; });
      S.pos = clamp(S.pos, 0, song().order.length - 1);
      S.sel = -1;
      app.changed('music');
      refresh();
    },
  );
  const mark = () => undo.mark();

  // ---------- untouched song slots ----------
  // Every song slot starts out pointing at pattern 0, so an untouched slot would show (and
  // let you scribble over) the first song's opening pattern. When you open such a slot it is
  // lent an empty pattern instead; if you leave without writing anything, it is put back.

  let lent = -1;             // the song slot that was lent an empty pattern
  // An empty pattern no real song plays. lowest: nicer numbers for one you are about to write in.
  function freePattern(lowest, alsoAvoid = []) {
    const taken = new Set(alsoAvoid);
    cart().songs.forEach((s, i) => { if (songUsed(cart(), i)) s.order.forEach((p) => taken.add(p)); });
    for (let k = 0; k < PATTERN_COUNT; k++) {
      const p = lowest ? k : PATTERN_COUNT - 1 - k;
      if (!taken.has(p) && !patternUsed(pt(), p)) return p;
    }
    return -1;
  }
  function lend() {
    if (songUsed(cart(), S.song) || !patternUsed(pt(), 0)) return;
    const p = freePattern(true);
    if (p >= 0) { song().order = [p]; lent = S.song; S.pos = 0; S.pat = p; }
  }
  function returnLent() {
    const s = cart().songs[lent];
    if (s && !s.name && s.order.length === 1 && !patternUsed(pt(), s.order[0])) s.order = [0];
    lent = -1;
  }

  /** Call after every edit. */
  function changed() {
    app.changed('music');
  }

  // ---------- playing ----------

  function applyGate() {
    const anySolo = solo.some(Boolean);
    for (let c = 0; c < CHANNELS; c++) {
      const g = anySolo ? !solo[c] : mute[c];
      if (g && !gate[c] && playing) app.sound.noteOff(c, 0, true);
      gate[c] = g;
    }
  }

  function stop() {
    if (playing && app.sound.song?.song === playObj) app.sound.stopMusic();
    playing = null; playObj = null;
    cancelAnimationFrame(raf);
    showPlayhead(null);
    refreshPlayButtons();
  }

  function play(kind, from = 0) {
    stop();
    // the pattern loop borrows the song's tempo, and follows along if you pick another pattern
    playObj = kind === 'song' ? song() : { get bpm() { return song().bpm; }, loop: true, order: [S.pat] };
    playing = kind;
    applyGate();
    app.sound.playMusic(playObj, { from, mute: gate, onEnd: () => { if (playing) stop(); } });
    if (!app.sound.musicPlaying) { playing = null; playObj = null; app.toast('This browser could not start the sound.', 'bad'); return; }
    refreshPlayButtons();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(tick);
  }

  function tick() {
    if (!playing) return;
    // something else took over the chip (the game was run, or it was silenced): we are no longer playing
    if (app.sound.song?.song !== playObj) { playing = null; playObj = null; showPlayhead(null); refreshPlayButtons(); return; }
    const at = app.sound.position();
    if (at) {
      if (playing === 'song' && S.follow && (at.pattern !== S.pat || at.pos !== S.pos)) {
        S.pos = at.pos; S.pat = at.pattern; S.sel = -1;
        refreshOrder(); refreshPatternBar(); drawPattern();
      }
      showPlayhead(at);
    }
    raf = requestAnimationFrame(tick);
  }

  // ---------- hearing a note as you click it ----------

  let auditionAt = 0, auditionTimer = 0, auditionOn = false;
  function audition(midi, inst = S.inst, vol = S.vol) {
    if (playing) return;       // the loop will play it for you
    clearTimeout(auditionTimer);
    app.sound.noteOn(AUDITION, midi, inst, vol / 15);
    auditionAt = performance.now(); auditionOn = true;
  }
  function auditionOff() {
    if (!auditionOn) return;
    auditionOn = false;
    // even the quickest click should give a note long enough to hear
    auditionTimer = setTimeout(() => app.sound.noteOff(AUDITION), Math.max(0, 180 - (performance.now() - auditionAt)));
  }

  // ---------- the top row ----------

  const el = h('div.ed-music', { tabIndex: -1 });
  const active = trackActive(el);

  const pageBtn = { song: h('button', { onclick: () => setPage('song'), title: 'Write songs and patterns' }, 'Song'), inst: h('button', { onclick: () => setPage('inst'), title: 'Design the sounds the notes are played with' }, 'Instruments') };
  const top = h('div.mu-top', {},
    h('div.seg', {}, pageBtn.song, pageBtn.inst),
    h('span.grow'),
    h('button.btn.small.quiet', { title: 'Undo (Ctrl/⌘ Z)', onclick: () => api.undo() }, h('i.ico.i-undo'), 'Undo'),
    h('button.btn.small.quiet', { title: 'Redo (Ctrl/⌘ Shift Z)', onclick: () => api.redo() }, h('i.ico.i-redo'), 'Redo'));

  // ---------- song bar ----------

  const songSel = h('select', { title: 'Which of the 16 songs to work on', onchange: () => selectSong(+songSel.value) });
  const nameG = gesture(mark);
  const nameIn = h('input', {
    type: 'text', maxLength: 24, spellcheck: false, placeholder: 'name it…', title: 'The song\'s name. Games start it with music("name")',
    oninput: () => { nameG.start(); song().name = nameIn.value.trim(); changed(); refreshHint(); },
    onchange: () => { nameG.end(); refreshSongBar(); },
  });
  const bpmG = gesture(mark);
  const bpmIn = h('input', {
    type: 'number', min: 30, max: 400, title: 'Tempo: beats per minute. 120 is a walking pace; 160 is lively.',
    oninput: () => { const v = Math.round(+bpmIn.value); if (v >= 30 && v <= 400) { bpmG.start(); song().bpm = v; changed(); } },
    onchange: () => { bpmG.end(); bpmIn.value = song().bpm; },
  });
  const loopIn = h('input', { type: 'checkbox', onchange: () => { mark(); song().loop = loopIn.checked; changed(); } });
  const playSongBtn = h('button.btn.primary', { title: 'Play the whole song from the start', onclick: () => (playing === 'song' ? stop() : play('song', 0)) });
  const fromBtn = h('button.btn.small', { title: 'Play the song starting at the chosen block', onclick: () => play('song', S.pos) }, '▶ from here');
  const followIn = h('input', { type: 'checkbox', checked: true, onchange: () => { S.follow = followIn.checked; } });
  const codeHint = h('code.mu-code', { title: 'Write this in your game to play the song' });
  const songBar = h('div.mu-songbar.row', {},
    h('label.field', {}, 'Song', songSel), nameIn,
    h('label.field', {}, 'Tempo', bpmIn),
    h('label.field', { title: 'Start again from the first block when the song ends' }, loopIn, 'Repeat'),
    h('span.grow'), codeHint);

  const orderEl = h('div.mu-blocks');
  const orderBar = h('div.mu-order', {},
    h('div.col.mu-orderplay', {}, playSongBtn),
    h('div.mu-ordermain', {},
      orderEl,
      h('div.row.mu-ordertools', {},
        h('button.btn.small', { title: 'Add a new empty pattern after the chosen block', onclick: () => addBlock('new') }, '+ New pattern'),
        h('button.btn.small', { title: 'Play the chosen pattern again here (both blocks are the same pattern: change one and both change)', onclick: () => addBlock('repeat') }, '+ Repeat'),
        h('button.btn.small', { title: 'Add a copy of the chosen pattern that you can change on its own', onclick: () => addBlock('copy') }, '+ Variation'),
        h('span.mu-sep'),
        h('button.btn.small', { title: 'Move the chosen block earlier', onclick: () => moveBlock(-1) }, '◀'),
        h('button.btn.small', { title: 'Move the chosen block later', onclick: () => moveBlock(1) }, '▶'),
        h('button.btn.small.danger', { title: 'Take the chosen block out of the song (the pattern itself is kept)', onclick: removeBlock }, 'Remove'),
        h('span.grow'), fromBtn,
        h('label.field', { title: 'While the song plays, show the pattern being played' }, followIn, 'Follow'))));

  // ---------- pattern bar ----------

  const patSel = h('select', { title: 'Which of the 64 patterns to edit. ● marks patterns that have notes, ♪ the ones this song plays.', onchange: () => selectPattern(+patSel.value) });
  const playPatBtn = h('button.btn', { title: 'Play this pattern round and round (Space)', onclick: () => (playing === 'pattern' ? stop() : play('pattern')) });
  const scopeBtn = { channel: h('button', { onclick: () => setScope('channel'), title: 'Copy, paste and clear work on the chosen channel' }, 'Channel'), pattern: h('button', { onclick: () => setScope('pattern'), title: 'Copy, paste and clear work on all 8 channels of this pattern' }, 'All 8') };
  const patBar = h('div.mu-patbar.row', {},
    h('label.field', {}, 'Pattern', patSel), playPatBtn,
    h('span.mu-sep'),
    h('div.seg.small', {}, scopeBtn.channel, scopeBtn.pattern),
    h('button.btn.small', { onclick: doCopy, title: 'Copy' }, 'Copy'),
    h('button.btn.small', { onclick: doPaste, title: 'Paste what you copied here' }, 'Paste'),
    h('button.btn.small', { onclick: doClear, title: 'Remove the notes' }, 'Clear'),
    h('span.mu-sep'),
    h('button.btn.small', { onclick: () => doTranspose(-12), title: 'Move this channel\'s notes down an octave' }, '⇊'),
    h('button.btn.small', { onclick: () => doTranspose(-1), title: 'Move this channel\'s notes down one step' }, '↓'),
    h('button.btn.small', { onclick: () => doTranspose(1), title: 'Move this channel\'s notes up one step' }, '↑'),
    h('button.btn.small', { onclick: () => doTranspose(12), title: 'Move this channel\'s notes up an octave' }, '⇈'));

  // ---------- lanes, roll, volume ----------

  const laneHeads = h('div.mu-laneheads');
  const lanesCv = h('canvas', { title: 'All 8 channels of this pattern. Click a lane to edit it below.' });
  const headCv = h('canvas');
  const rollCv = h('canvas.mu-rollcv');
  const volCv = h('canvas', { title: 'How loud each note is. Drag up and down.' });
  const heads = { lanes: h('div.mu-playhead'), roll: h('div.mu-playhead'), vol: h('div.mu-playhead') };
  const rollScroll = h('div.mu-roll', {}, h('div.mu-rollinner', {}, rollCv, heads.roll));
  const inspect = h('div.mu-inspect.row');
  const sideList = h('div.list.mu-instlist');

  const songPage = h('div.mu-page', {},
    songBar, orderBar, patBar,
    h('div.mu-work', {},
      h('div.mu-pattern', {},
        h('div.mu-strip', {}, laneHeads, h('div.mu-rel', {}, lanesCv, heads.lanes)),
        h('div.mu-strip', {}, h('div.mu-gut.hint', {}, 'beat'), headCv),
        rollScroll,
        h('div.mu-strip', {}, h('div.mu-gut.hint', { title: 'How loud each note is' }, 'loudness'), h('div.mu-rel', {}, volCv, heads.vol)),
        inspect),
      h('div.mu-side', {},
        h('div.section-title', { title: 'New notes are played by the chosen instrument' }, 'Instrument'),
        h('div.scroll.grow', {}, sideList),
        h('button.btn.small', { title: 'Change how the instruments sound, or make new ones', onclick: () => setPage('inst') }, 'Edit sounds…'))));

  const instPage = createInstrumentPage({
    app, S, mark, changed,
    select: (n) => { S.inst = n; instPage.refresh(); refreshSide(); },
    down: (m) => app.sound.noteOn(AUDITION, m, S.inst, S.vol / 15),
    up: () => app.sound.noteOff(AUDITION),
    octave: (d) => setOctave(S.octave + d),
  });

  el.append(top, songPage, instPage.el);

  // ---------- song and order ----------

  function selectSong(n) {
    if (playing) stop();
    returnLent();
    S.song = clamp(n, 0, SONG_COUNT - 1);
    // an untouched slot starts on its own empty pattern, not on another song's first pattern
    lend();
    S.pos = 0; S.pat = song().order[0] ?? 0; S.sel = -1;
    refresh();
  }

  function refreshHint() {
    codeHint.textContent = song().name ? `music("${song().name}")` : `music(${S.song})`;
  }

  function refreshSongBar() {
    const used = [], empty = [];
    for (let i = 0; i < SONG_COUNT; i++) (songUsed(cart(), i) || i === S.song ? used : empty).push(i);
    const opt = (i) => h('option', { value: i, selected: i === S.song }, `${i}: ${cart().songs[i].name || (songUsed(cart(), i) ? 'no name yet' : 'empty')}`);
    songSel.replaceChildren(...used.map(opt), ...(empty.length ? [h('optgroup', { label: 'Empty slots' }, empty.map(opt))] : []));
    if (document.activeElement !== nameIn) nameIn.value = song().name || '';
    if (document.activeElement !== bpmIn) bpmIn.value = song().bpm;
    loopIn.checked = song().loop !== false;
    refreshHint();
  }

  let dragFrom = -1;
  function refreshOrder(playPos = -1) {
    const order = song().order;
    orderEl.replaceChildren(...order.map((p, i) => h(`button.mu-block${i === S.pos && p === S.pat ? '.on' : ''}${i === playPos ? '.playing' : ''}${patternUsed(pt(), p) ? '' : '.blank'}`, {
      title: `Block ${i + 1} plays pattern ${p}. Click to edit it; drag to move it.`,
      draggable: true,
      onclick: () => { S.pos = i; S.pat = p; S.sel = -1; if (playing === 'pattern') playObj.order[0] = p; refreshOrder(); refreshPatternBar(); drawPattern(); },
      ondragstart: (e) => { dragFrom = i; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(i)); },
      ondragover: (e) => { if (dragFrom >= 0) e.preventDefault(); },
      ondrop: (e) => { e.preventDefault(); if (dragFrom >= 0 && dragFrom !== i) reorder(dragFrom, i); dragFrom = -1; },
      ondragend: () => { dragFrom = -1; },
    }, h('span.mu-blocknum', {}, String(i + 1)), h('b', {}, String(p)))));
    orderEl.querySelector('.playing, .on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function reorder(from, to) {
    mark();
    const order = song().order, [p] = order.splice(from, 1);
    order.splice(to, 0, p);
    S.pos = to; S.pat = p;
    changed(); refreshOrder(); refreshPatternBar(); drawPattern();
  }

  function addBlock(how) {
    const order = song().order;
    if (order.length >= MAX_ORDER) return app.toast(`A song can be ${MAX_ORDER} blocks long.`, 'bad');
    let p = S.pat;
    if (how !== 'repeat') {
      p = freePattern(true, order);
      if (p < 0) return app.toast(`All ${PATTERN_COUNT} patterns are in use.`, 'bad');
    }
    mark();
    if (how === 'copy') pastePattern(pt(), p, copyPattern(pt(), S.pat));
    const at = order[S.pos] === S.pat ? S.pos + 1 : order.length;
    order.splice(at, 0, p);
    S.pos = at; S.pat = p; S.sel = -1;
    if (playing === 'pattern') playObj.order[0] = p;
    changed(); refresh();
  }

  function moveBlock(d) {
    const to = S.pos + d;
    if (to < 0 || to >= song().order.length) return;
    reorder(S.pos, to);
  }

  function removeBlock() {
    const order = song().order;
    if (order.length <= 1) return app.toast('A song needs at least one block.', 'info');
    mark();
    order.splice(S.pos, 1);
    S.pos = Math.min(S.pos, order.length - 1); S.pat = order[S.pos]; S.sel = -1;
    changed(); refresh();
  }

  // ---------- pattern tools ----------

  function selectPattern(p) {
    S.pat = clamp(p, 0, PATTERN_COUNT - 1); S.sel = -1;
    const at = song().order.indexOf(S.pat);
    if (at >= 0 && song().order[S.pos] !== S.pat) S.pos = at;
    if (playing === 'pattern') playObj.order[0] = S.pat;
    refreshOrder(); refreshPatternBar(); drawPattern();
  }

  function refreshPatternBar() {
    const inSong = new Set(song().order);
    patSel.replaceChildren(...Array.from({ length: PATTERN_COUNT }, (_, p) => h('option', { value: p, selected: p === S.pat },
      `${p}${inSong.has(p) ? ' ♪' : ''}${patternUsed(pt(), p) ? ' ●' : ''}`)));
    for (const k of ['channel', 'pattern']) scopeBtn[k].classList.toggle('on', S.scope === k);
  }
  function setScope(k) { S.scope = k; refreshPatternBar(); }

  function refreshPlayButtons() {
    playSongBtn.textContent = playing === 'song' ? '■ Stop' : '▶ Play song';
    playPatBtn.textContent = playing === 'pattern' ? '■ Stop' : '▶ Play pattern';
    playPatBtn.classList.toggle('on', playing === 'pattern');
  }

  function doCopy() {
    clip = S.scope === 'channel' ? { kind: 'channel', bytes: copyChannel(pt(), S.pat, S.ch) } : { kind: 'pattern', bytes: copyPattern(pt(), S.pat) };
    app.toast(S.scope === 'channel' ? `Copied channel ${S.ch + 1}` : `Copied pattern ${S.pat}`, 'good');
  }
  function doPaste() {
    if (!clip) return app.toast('Nothing copied yet: press Copy first.', 'info');
    mark();
    if (clip.kind === 'channel') pasteChannel(pt(), S.pat, S.ch, clip.bytes); else pastePattern(pt(), S.pat, clip.bytes);
    S.sel = -1;
    changed(); afterNotes();
    app.toast(clip.kind === 'channel' ? `Pasted into channel ${S.ch + 1}` : `Pasted over pattern ${S.pat}`, 'good');
  }
  function doClear() {
    const whole = S.scope === 'pattern';
    if (!(whole ? patternUsed(pt(), S.pat) : channelUsed(pt(), S.pat, S.ch))) return;
    mark();
    const a = cellIndex(S.pat, whole ? 0 : S.ch, 0);
    pt().fill(0, a, a + CH_BYTES * (whole ? CHANNELS : 1));
    S.sel = -1;
    changed(); afterNotes();
  }
  function doTranspose(semis) {
    if (!channelUsed(pt(), S.pat, S.ch)) return;
    mark();
    if (!transpose(pt(), S.pat, S.ch, semis, LO, HI)) { undo.unmark(); return app.toast(`Some notes would fall off the ${semis > 0 ? 'top' : 'bottom'} of the piano.`, 'info'); }
    changed(); afterNotes();
  }

  // Notes changed: the "used" dots and blocks may need updating too.
  function afterNotes() { refreshSongBar(); refreshOrder(); refreshPatternBar(); drawPattern(); }

  // ---------- drawing ----------

  function layout() {
    const w = rollScroll.clientWidth;
    if (!w) return false;
    gridW = Math.max(160, w - GUT); cellW = gridW / ROWS;
    return true;
  }

  function gridLines(c, hgt, faint = true) {
    for (let r = 0; r <= ROWS; r++) {
      if (!faint && r % 4) continue;
      c.fillStyle = r % 16 === 0 ? T.lineStrong : r % 4 === 0 ? T.line : tint('line', 0.45);
      c.fillRect(Math.round(r * cellW), 0, 1, hgt);
    }
  }

  function drawLanes() {
    const c = fitCanvas(lanesCv, gridW, CHANNELS * LANE_H);
    for (let ch = 0; ch < CHANNELS; ch++) {
      const y = ch * LANE_H;
      c.fillStyle = ch === S.ch ? T.accentSoft : ch % 2 ? T.panel2 : T.white;
      c.fillRect(0, y, gridW, LANE_H);
      const notes = notesOf(pt(), S.pat, ch);
      // each lane is a tiny piano roll of its own, squeezed to fit its notes
      let lo = 127, hi = 0;
      for (const n of notes) { lo = Math.min(lo, n.note); hi = Math.max(hi, n.note); }
      const span = Math.max(12, hi - lo);
      c.globalAlpha = gate[ch] ? 0.3 : 1;
      for (const n of notes) {
        c.fillStyle = instColor(n.inst);
        const yy = y + 2 + (1 - (n.note - lo) / span) * (LANE_H - 8);
        c.fillRect(n.row * cellW + 1, yy, Math.max(2, n.len * cellW - 2), 4);
      }
      c.globalAlpha = 1;
    }
    gridLines(c, CHANNELS * LANE_H, false);
    for (const [i, row] of [...laneHeads.children].entries()) {
      row.classList.toggle('on', i === S.ch);
      row.children[1].classList.toggle('on', mute[i]);
      row.children[2].classList.toggle('on', solo[i]);
    }
  }

  function drawHead() {
    const c = fitCanvas(headCv, gridW, HEAD_H);
    c.font = '10px system-ui, sans-serif'; c.textBaseline = 'middle';
    for (let b = 0; b < ROWS / 4; b++) {
      c.fillStyle = b % 4 === 0 ? T.ink : T.inkFaint;
      c.fillText(String(b % 4 + 1), b * 4 * cellW + 3, HEAD_H / 2 + 1);
    }
  }

  function drawRoll() {
    const W = GUT + gridW, H = PITCHES * ROW_H;
    const c = fitCanvas(rollCv, W, H);
    // the grid: black-key rows are a little darker, like a piano lying on its side
    for (let m = HI; m >= LO; m--) {
      const y = (HI - m) * ROW_H;
      c.fillStyle = isBlack(m) ? T.panel2 : T.white;
      c.fillRect(GUT, y, gridW, ROW_H);
      c.fillStyle = m % 12 === 0 ? T.lineStrong : tint('line', 0.5);
      c.fillRect(GUT, y + ROW_H - 1, gridW, 1);
    }
    c.save(); c.translate(GUT, 0); gridLines(c, H); c.restore();

    // the other channels, faintly, so you can see what you are playing along with
    c.fillStyle = tint('ink', 0.13);
    for (let ch = 0; ch < CHANNELS; ch++) {
      if (ch === S.ch) continue;
      for (const n of notesOf(pt(), S.pat, ch)) {
        c.fillRect(GUT + n.row * cellW + 1, (HI - clamp(n.note, LO, HI)) * ROW_H + 3, n.len * cellW - 2, ROW_H - 6);
      }
    }

    // this channel's notes
    c.font = '9px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left';
    for (const n of notesOf(pt(), S.pat, S.ch)) {
      const x = GUT + n.row * cellW + 1, y = (HI - clamp(n.note, LO, HI)) * ROW_H + 1, w = Math.max(3, n.len * cellW - 2), hgt = ROW_H - 2;
      c.fillStyle = instColor(n.inst, 0.5 + 0.5 * n.vol / 15);
      c.beginPath(); c.roundRect(x, y, w, hgt, 3); c.fill();
      // a note nothing stops keeps ringing into the next pattern: its end is left open
      if (n.open) { c.fillStyle = T.white; for (let k = 0; k < 3; k++) c.fillRect(x + w - 2 - k * 3, y + 1, 1, hgt - 2); }
      if (n.row === S.sel) { c.strokeStyle = T.ink; c.lineWidth = 2; c.beginPath(); c.roundRect(x, y, w, hgt, 3); c.stroke(); }
      c.fillStyle = '#fff';
      if (w > 30) c.fillText(midiName(n.note) + (n.fx ? ' ' + FX_MARK[n.fx] : ''), x + 4, y + hgt / 2 + 0.5);
      else if (n.fx && w > 10) c.fillText(FX_MARK[n.fx], x + 3, y + hgt / 2 + 0.5);
    }

    // the piano down the side
    for (let m = HI; m >= LO; m--) {
      const y = (HI - m) * ROW_H, black = isBlack(m);
      c.fillStyle = m === keyDown ? T.accentSoft : T.white;
      c.fillRect(0, y, GUT - 1, ROW_H);
      if (black) { c.fillStyle = m === keyDown ? T.accent : T.ink; c.fillRect(0, y, GUT * 0.58, ROW_H - 1); }
      else {
        c.fillStyle = T.line; c.fillRect(0, y + ROW_H - 1, GUT - 1, 1);
        c.fillStyle = m % 12 === 0 ? T.ink : T.inkFaint;
        c.font = `${m % 12 === 0 ? '600 ' : ''}9px system-ui, sans-serif`; c.textAlign = 'right';
        c.fillText(midiName(m), GUT - 5, y + ROW_H / 2 + 0.5);
      }
    }
    c.fillStyle = T.lineStrong; c.fillRect(GUT - 1, 0, 1, H);
  }

  function drawVol() {
    const c = fitCanvas(volCv, gridW, VOL_H);
    c.fillStyle = T.white; c.fillRect(0, 0, gridW, VOL_H);
    gridLines(c, VOL_H);
    for (const n of notesOf(pt(), S.pat, S.ch)) {
      const hgt = n.vol / 15 * (VOL_H - 4);
      c.fillStyle = n.row === S.sel ? T.accent : instColor(n.inst, 0.85);
      c.fillRect(n.row * cellW + 2, VOL_H - hgt, Math.max(3, Math.min(cellW, 14) - 4), hgt);
    }
  }

  function refreshInspect() {
    const n = S.sel >= 0 ? notesOf(pt(), S.pat, S.ch).find((x) => x.row === S.sel) : null;
    const volG = gesture(mark);
    // what the next note you click in will be like (the length also follows the last note you stretched)
    const newVol = h('span.row.mu-newnote', {},
      h('label.field', { title: 'How many steps long the notes you add will be. Dragging a note longer or shorter changes this too.' }, 'New notes: length',
        h('select', { onchange: (e) => { S.len = +e.target.value; } }, [1, 2, 3, 4, 6, 8, 12, 16, 32].concat([1, 2, 3, 4, 6, 8, 12, 16, 32].includes(S.len) ? [] : [S.len]).sort((a, b) => a - b)
          .map((v) => h('option', { value: v, selected: v === S.len }, String(v))))),
      h('label.field', { title: 'How loud the notes you add will be' }, 'loudness',
        h('input', { type: 'range', min: 1, max: 15, value: S.vol, oninput: (e) => { S.vol = +e.target.value; } })));
    if (!n) {
      S.sel = -1;
      inspect.replaceChildren(
        h('span.hint', { title: 'Click the grid to add a note and drag sideways to make it longer. Click a note to choose it, drag it to move it, drag its right end to stretch it. Right-click (or Delete) removes it. Arrow keys nudge the chosen note.' }, 'Click to add · drag to move · right-click removes'),
        h('span.grow'), newVol);
      return;
    }
    const setNote = (k, v) => { volG.start(); pt()[cellIndex(S.pat, S.ch, n.row) + k] = v; changed(); drawPattern(false); volG.end(); };
    const instSel = h('select', { title: 'The instrument that plays this note', onchange: () => setNote(1, +instSel.value) },
      cart().instruments.map((inst, i) => (inst || i === n.inst ? h('option', { value: i, selected: i === n.inst }, inst ? inst.name : `(empty slot ${i})`) : null)));
    const fxSel = h('select', { title: 'A special way of playing this note', onchange: () => setNote(3, +fxSel.value) },
      FX_NAMES.map((_, i) => h('option', { value: i, selected: i === n.fx }, FX_LABELS[i] || FX_NAMES[i])));
    inspect.replaceChildren(
      h('b.mu-notename', {}, midiName(n.note)),
      h('span.hint', {}, `step ${n.row + 1}, ${n.len} long`),
      h('label.field', {}, 'played by', instSel),
      h('label.field', {}, 'effect', fxSel),
      h('button.btn.small.danger', { title: 'Remove this note (Delete)', onclick: deleteSelected }, 'Remove'),
      h('span.grow'), newVol);
  }

  function refreshSide() {
    sideList.replaceChildren(...cart().instruments.map((inst, i) => (inst && h(`button.item${i === S.inst ? '.on' : ''}`, {
      title: `${inst.name}: new notes will use it. Double-click to change how it sounds.`,
      onclick: () => { S.inst = i; refreshSide(); audition(60); auditionOff(); },
      ondblclick: () => setPage('inst'),
    }, h('span.mu-dot', { style: { background: instColor(i) } }), h('span.name', {}, inst.name)))).filter(Boolean));
  }

  /** Redraw everything that shows this pattern's notes. */
  function drawPattern(inspector = true) {
    if (!layout()) return;
    drawLanes(); drawHead(); drawRoll(); drawVol();
    if (inspector) refreshInspect();
  }

  function showPlayhead(at) {
    const on = !!at && at.pattern === S.pat;
    for (const hd of Object.values(heads)) {
      hd.hidden = !on;
      if (on) { hd.style.left = `${(hd === heads.roll ? GUT : 0) + at.row * cellW}px`; hd.style.width = `${cellW}px`; }
    }
    const pos = at && playing === 'song' ? at.pos : -1;
    if (pos !== showPlayhead.pos) {
      showPlayhead.pos = pos;
      [...orderEl.children].forEach((b, i) => b.classList.toggle('playing', i === pos));
      if (pos >= 0) orderEl.children[pos]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  // Bring this channel's notes into view (or middle C when it is empty).
  function scrollToNotes(force = false) {
    const notes = notesOf(pt(), S.pat, S.ch);
    const view = rollScroll.clientHeight;
    if (!view) return;
    const ys = notes.map((n) => (HI - clamp(n.note, LO, HI)) * ROW_H);
    if (!force && ys.some((y) => y >= rollScroll.scrollTop && y < rollScroll.scrollTop + view - ROW_H)) return;
    const mid = ys.length ? (Math.min(...ys) + Math.max(...ys)) / 2 : (HI - 62) * ROW_H;
    rollScroll.scrollTop = mid - view / 2;
  }

  // ---------- lane headers: number, mute, solo ----------

  laneHeads.replaceChildren(...Array.from({ length: CHANNELS }, (_, ch) => h('div.mu-lanehead', {},
    h('button.mu-lanenum', { title: `Channel ${ch + 1}: click to edit it`, onclick: () => selectChannel(ch) }, String(ch + 1)),
    h('button.mu-ms', { title: 'Mute: silence this channel while you listen', onclick: () => { mute[ch] = !mute[ch]; applyGate(); drawLanes(); } }, 'M'),
    h('button.mu-ms', { title: 'Solo: hear only this channel', onclick: () => { solo[ch] = !solo[ch]; applyGate(); drawLanes(); } }, 'S'))));

  function selectChannel(ch) {
    if (ch === S.ch) return;
    S.ch = clamp(ch, 0, CHANNELS - 1); S.sel = -1;
    drawPattern(); scrollToNotes();
  }
  lanesCv.addEventListener('pointerdown', (e) => {
    const r = lanesCv.getBoundingClientRect();
    selectChannel(Math.floor((e.clientY - r.top) / LANE_H));
  });

  // ---------- the piano roll: mouse ----------

  function rollAt(e) {
    const r = rollCv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    return { x, row: clamp(Math.floor((x - GUT) / cellW), 0, ROWS - 1), midi: clamp(HI - Math.floor(y / ROW_H), LO, HI) };
  }
  const hitNote = (p) => notesOf(pt(), S.pat, S.ch).find((n) => clamp(n.note, LO, HI) === p.midi && p.row >= n.row && p.row < n.row + n.len);
  const nearEnd = (n, p) => n.len * cellW > 12 && GUT + (n.row + n.len) * cellW - p.x < 6;
  const restore = () => pasteChannel(pt(), S.pat, S.ch, drag.snap);

  // Make sure there is an instrument to play new notes with.
  function currentInstrument() {
    const list = cart().instruments;
    if (list[S.inst]) return S.inst;
    let n = list.findIndex(Boolean);
    if (n < 0) { n = 0; list[0] = newInstrument('square lead'); }
    S.inst = n; refreshSide();
    return n;
  }

  rollCv.addEventListener('contextmenu', (e) => e.preventDefault());
  rollCv.addEventListener('pointerdown', (e) => {
    const p = rollAt(e);
    if (p.x < GUT) {                       // a piano key: just play it
      if (e.button) return;
      rollCv.setPointerCapture(e.pointerId);
      drag = { kind: 'key' }; keyDown = p.midi;
      audition(p.midi); drawRoll();
      return;
    }
    const hit = hitNote(p);
    if (e.button === 2) {
      if (hit) { mark(); removeNote(pt(), S.pat, S.ch, hit.row); S.sel = -1; changed(); afterNotes(); }
      return;
    }
    if (e.button) return;
    rollCv.setPointerCapture(e.pointerId);
    const snap = copyChannel(pt(), S.pat, S.ch);
    if (hit) {
      S.sel = hit.row;
      drag = { kind: nearEnd(hit, p) ? 'resize' : 'move', snap, note: hit, row0: p.row, midi0: p.midi, last: '', dirty: false };
      audition(hit.note, hit.inst, hit.vol);
    } else {
      mark();
      const inst = currentInstrument();
      const len = placeNote(pt(), S.pat, S.ch, p.row, p.midi, inst, S.vol, S.len);
      S.sel = p.row;
      drag = { kind: 'new', snap, row: p.row, midi: p.midi, inst, len, dirty: true, stretched: false };
      audition(p.midi, inst);
    }
    drawPattern();
  });

  rollCv.addEventListener('pointermove', (e) => {
    const p = rollAt(e);
    if (!drag) {
      const hit = p.x >= GUT && hitNote(p);
      rollCv.style.cursor = p.x < GUT ? 'pointer' : hit ? (nearEnd(hit, p) ? 'ew-resize' : 'grab') : 'crosshair';
      return;
    }
    if (drag.kind === 'key') {
      if (p.midi !== keyDown) { keyDown = p.midi; audition(p.midi); drawRoll(); }
    } else if (drag.kind === 'new') {
      const len = Math.max(1, p.row - drag.row + 1);
      if (!drag.stretched && p.row === drag.row) return;       // a plain click keeps the usual length
      drag.stretched = true;
      restore();
      drag.len = placeNote(pt(), S.pat, S.ch, drag.row, drag.midi, drag.inst, S.vol, len);
      drawPattern(false);
    } else if (drag.kind === 'resize') {
      const len = Math.max(1, p.row - drag.note.row + 1);
      if (len === drag.last) return;
      if (!drag.dirty) { mark(); drag.dirty = true; }
      drag.last = len;
      restore();
      drag.len = setLength(pt(), S.pat, S.ch, drag.note.row, len);
      drawPattern(false);
    } else if (drag.kind === 'move') {
      const n = drag.note;
      const row = clamp(n.row + p.row - drag.row0, 0, ROWS - 1), midi = clamp(n.note + p.midi - drag.midi0, LO, HI);
      const key = `${row}:${midi}`;
      if (key === drag.last || (!drag.dirty && row === n.row && midi === n.note)) return;
      if (!drag.dirty) { mark(); drag.dirty = true; }
      const heard = drag.last && +drag.last.split(':')[1];
      drag.last = key;
      restore();
      removeNote(pt(), S.pat, S.ch, n.row);
      placeNote(pt(), S.pat, S.ch, row, midi, n.inst, n.vol, n.len, n.fx);
      S.sel = row;
      if (midi !== (heard || n.note)) audition(midi, n.inst, n.vol);
      drawPattern(false);
    }
  });

  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null;
    auditionOff();
    if (d.kind === 'key') { keyDown = -1; drawRoll(); return; }
    // remember a stretched length for the next note; a new note squeezed short by a neighbour doesn't count
    if (d.len && (d.kind === 'resize' || (d.kind === 'new' && d.len > S.len))) S.len = d.len;
    if (d.dirty) { changed(); afterNotes(); } else refreshInspect();
  }
  rollCv.addEventListener('pointerup', endDrag);
  rollCv.addEventListener('pointercancel', endDrag);

  // ---------- the loudness lane: mouse ----------

  let volDrag = false;
  function volAt(e) {
    const r = volCv.getBoundingClientRect();
    const row = clamp(Math.floor((e.clientX - r.left) / cellW), 0, ROWS - 1);
    const vol = clamp(Math.round((1 - (e.clientY - r.top) / VOL_H) * 15), 1, 15);
    const n = notesOf(pt(), S.pat, S.ch).find((x) => row >= x.row && row < x.row + x.len);
    if (!n || n.vol === vol) return;
    if (!volDrag) { mark(); volDrag = true; }
    pt()[cellIndex(S.pat, S.ch, n.row) + 2] = vol;
    S.sel = n.row;
    drawPattern(false);
  }
  volCv.addEventListener('pointerdown', (e) => { if (e.button) return; volCv.setPointerCapture(e.pointerId); volDrag = false; volCv.dataset.down = '1'; volAt(e); });
  volCv.addEventListener('pointermove', (e) => { if (volCv.dataset.down) volAt(e); });
  const volEnd = () => { delete volCv.dataset.down; if (volDrag) { volDrag = false; changed(); } refreshInspect(); };
  volCv.addEventListener('pointerup', volEnd);
  volCv.addEventListener('pointercancel', volEnd);

  // ---------- keys ----------

  function deleteSelected() {
    if (S.sel < 0) return;
    mark();
    removeNote(pt(), S.pat, S.ch, S.sel);
    S.sel = -1;
    changed(); afterNotes();
  }

  // Arrow keys nudge the chosen note.
  function nudge(dRow, dMidi) {
    const n = notesOf(pt(), S.pat, S.ch).find((x) => x.row === S.sel);
    if (!n) return;
    const row = clamp(n.row + dRow, 0, ROWS - 1), midi = clamp(n.note + dMidi, LO, HI);
    if (row === n.row && midi === n.note) return;
    mark();
    removeNote(pt(), S.pat, S.ch, n.row);
    placeNote(pt(), S.pat, S.ch, row, midi, n.inst, n.vol, n.len, n.fx);
    S.sel = row;
    if (dMidi) { audition(midi, n.inst, n.vol); auditionOff(); }
    changed(); afterNotes();
  }

  function setOctave(o) {
    S.octave = clamp(o, 1, 6);
    instPage.refreshPiano();
  }

  const held = new Map();     // key code -> { ch, midi } for notes played from the computer keyboard
  function releaseKeys() {
    for (const { ch, midi } of held.values()) { app.sound.noteOff(ch); instPage.lightKey(midi, false); }
    held.clear();
    if (keyDown >= 0 && !drag) { keyDown = -1; if (S.page === 'song') drawRoll(); }
  }

  function onKeyDown(e) {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.code in KEY_NOTES) {
      e.preventDefault();
      if (e.repeat || held.has(e.code)) return;
      const midi = (S.octave + 1) * 12 + KEY_NOTES[e.code];
      const used = new Set([...held.values()].map((v) => v.ch));
      const ch = KEY_CHANNELS.find((c) => !used.has(c)) ?? KEY_CHANNELS[0];
      held.set(e.code, { ch, midi });
      app.sound.noteOn(ch, midi, S.inst, S.vol / 15);
      instPage.lightKey(midi, true);
      if (S.page === 'song') { keyDown = midi; drawRoll(); }
      return;
    }
    if (e.code === 'KeyZ' || e.code === 'KeyX') { e.preventDefault(); setOctave(S.octave + (e.code === 'KeyZ' ? -1 : 1)); app.toast(`Keyboard octave: C${S.octave}`); return; }
    if (S.page !== 'song') return;
    if (e.code === 'Space') { e.preventDefault(); if (playing) stop(); else play('pattern'); return; }
    if (S.sel < 0) return;
    const step = e.shiftKey ? 12 : 1;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); nudge(0, step); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); nudge(0, -step); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-1, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); nudge(1, 0); }
    else if (e.key === 'Escape') { S.sel = -1; drawPattern(); }
  }
  function onKeyUp(e) {
    const k = held.get(e.code);
    if (k) {
      held.delete(e.code);
      app.sound.noteOff(k.ch);
      instPage.lightKey(k.midi, false);
      if (keyDown === k.midi && !drag) { keyDown = -1; if (S.page === 'song' && !el.hidden) drawRoll(); }
    }
    // Space on a focused button would "click" it when the key comes up: we already used it for play/stop
    if (e.code === 'Space' && active() && S.page === 'song' && !isTyping(e.target)) e.preventDefault();
  }
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', releaseKeys);

  new ResizeObserver(() => { if (!el.hidden && S.page === 'song') drawPattern(false); }).observe(rollScroll);

  // ---------- pages ----------

  function setPage(page) {
    S.page = page;
    for (const k of ['song', 'inst']) pageBtn[k].classList.toggle('on', k === page);
    songPage.hidden = page !== 'song';
    instPage.el.hidden = page !== 'inst';
    if (page === 'inst') instPage.refresh(); else { lend(); refresh(); scrollToNotes(); }
  }

  /** Redraw the page that is showing, from the project. */
  function refresh() {
    if (S.page === 'inst') { instPage.refresh(); return; }
    refreshSongBar(); refreshOrder(); refreshPatternBar(); refreshPlayButtons(); refreshSide(); drawPattern();
  }

  function reset() {
    stop();
    releaseKeys();
    undo.clear();
    clip = null;
    mute.fill(false); solo.fill(false); gate.fill(false);
    Object.assign(S, { song: 0, pos: 0, pat: 0, ch: 0, sel: -1, vol: 12, len: 2, octave: 4 });
    lent = -1;
    const first = cart().songs.findIndex((_, i) => songUsed(cart(), i));
    S.song = Math.max(0, first);
    S.pat = song().order[0] ?? 0;
    S.inst = Math.max(0, cart().instruments.findIndex(Boolean));
    // start on the first channel that has notes
    for (let ch = 0; ch < CHANNELS; ch++) if (channelUsed(pt(), S.pat, ch)) { S.ch = ch; break; }
  }

  const api = {
    el,
    show(ref) {
      if (ref && Number.isInteger(ref.instrument)) { S.inst = clamp(ref.instrument, 0, cart().instruments.length - 1); setPage('inst'); return; }
      if (ref && Number.isInteger(ref.song)) { S.page = 'song'; selectSong(ref.song); }
      setPage(S.page);
    },
    hide() { stop(); releaseKeys(); auditionOff(); returnLent(); },
    load() { reset(); setPage('song'); },
    undo() { if (!undo.undo()) app.toast('Nothing to undo'); },
    redo() { if (!undo.redo()) app.toast('Nothing to redo'); },
    // for importing a sound file without the file picker (dropping a file on the waveform uses it too)
    importAudio: (file) => instPage.importAudio(file),
  };
  reset();
  setPage('song');
  return api;
}
