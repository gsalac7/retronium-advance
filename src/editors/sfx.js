// =====================================================================
//  sfx.js: the SOUND EFFECTS tab
// ---------------------------------------------------------------------
//  A sound effect is one instrument played through up to 32 quick
//  steps, each with its own pitch and loudness: a coin is two high
//  notes fading out, a laser is a pitch sliding down fast.
//
//  The 64 slots are listed on the left. On the right are two bar
//  graphs you draw on with the mouse (pitch on top, loudness below),
//  and a row of ready-made starting points so nobody has to begin
//  from silence.
// =====================================================================

import { h, UndoStack, clamp } from './shared.js';
import { SFX_COUNT, SFX_STEPS, SFX_PITCHES, SFX_BASE_NOTE, newSfx } from '../console/specs.js';
import { sfxUsed } from '../cart.js';
import { T, tint, instColor, fitCanvas, midiName, isTyping, trackActive, gesture } from './music-util.js';

const GUT = 34;                 // room for note names left of the graphs
const PITCH_H = 192, VOL_H = 80;
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// Ready-made effects: [label, kind of instrument it likes, speed, pitches, volumes].
// Pitches are semitones above C2, like the data itself.
const PRESETS = [
  ['Coin', 'pulse', 3, [47, 47, 52, 52, 52, 52, 52, 52], [12, 12, 13, 11, 9, 7, 5, 3]],
  ['Jump', 'pulse', 2, [22, 25, 28, 31, 34, 37, 40, 43, 46, 48], [11, 11, 11, 10, 10, 9, 8, 7, 5, 3]],
  ['Hit', 'noise', 2, [34, 28, 22, 16, 12, 8], [15, 13, 10, 7, 4, 2]],
  ['Laser', 'pulse', 1, [60, 57, 54, 51, 47, 43, 39, 35, 31, 27, 23, 19, 15, 11], [12, 12, 12, 11, 11, 10, 10, 9, 8, 7, 6, 5, 4, 3]],
  ['Explosion', 'noise', 4, [26, 22, 24, 18, 20, 15, 16, 12, 13, 9, 10, 7, 6, 5, 4, 3], [15, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]],
  ['Power-up', 'pulse', 3, [24, 28, 31, 36, 29, 33, 36, 41, 34, 38, 41, 46, 39, 43, 46, 51], [10, 10, 10, 10, 10, 10, 10, 10, 11, 11, 11, 11, 11, 11, 9, 6]],
  ['Menu blip', 'pulse', 2, [43, 43, 48], [9, 7, 4]],
  ['Cancel', 'pulse', 3, [36, 36, 31, 31, 26, 26], [10, 9, 8, 7, 5, 3]],
  ['Door', 'noise', 5, [10, 8, 6, 5, 4, 4, 3, 3, 16, 6], [6, 7, 8, 8, 7, 6, 5, 4, 12, 5]],
  ['Step', 'noise', 2, [18, 12, 8], [8, 5, 2]],
];

export function createSfxEditor(app) {
  let cur = 0;              // the chosen slot
  let clip = null;
  let autoPlay = true;
  let playT0 = 0, playRaf = 0, playStep = -1;
  let gridW = 480, cellW = 15;
  const cart = () => app.cart;
  const fx = () => app.cart.sfx[cur];
  const copyFx = (f) => ({ ...f, pitch: f.pitch.slice(), vol: f.vol.slice() });

  const undo = new UndoStack(
    () => cart().sfx.map(copyFx),
    (st) => { st.forEach((f, i) => Object.assign(cart().sfx[i], copyFx(f))); app.changed('sfx'); refresh(); },
  );
  const mark = () => undo.mark();
  const changed = () => app.changed('sfx');

  // ---------- playing ----------

  function play() {
    const f = fx();
    cancelAnimationFrame(playRaf);
    if (!f.vol.slice(0, f.len).some((v) => v)) { playStep = -1; drawGraphs(); return app.toast('This effect is silent: draw some loudness bars first, or pick a starting point.', 'info'); }
    app.sound.playSfx(f, 7);
    playT0 = performance.now();
    const frame = () => {
      const step = Math.floor((performance.now() - playT0) / 1000 * 60 / Math.max(1, fx().speed));
      const next = step < fx().len ? step : -1;
      if (next !== playStep) { playStep = next; drawGraphs(); }
      if (next >= 0) playRaf = requestAnimationFrame(frame);
    };
    frame();
  }
  function silence() {
    cancelAnimationFrame(playRaf);
    // only hush channel 7 if our own effect is still sounding (a running game may be using it)
    if (playT0 && performance.now() - playT0 < fx().speed * fx().len / 60 * 1000 + 100) app.sound.noteOff(7, 0, true);
    playT0 = 0;
    if (playStep >= 0) { playStep = -1; drawGraphs(); }
  }
  const maybePlay = () => { if (autoPlay) play(); };

  // ---------- the page ----------

  const el = h('div.ed-sfx', { tabIndex: -1 });
  const active = trackActive(el);
  const listEl = h('div.list.sx-slots');

  const nameG = gesture(mark);
  const nameIn = h('input.text.sx-name', {
    type: 'text', maxLength: 24, spellcheck: false, placeholder: 'name it… (coin, jump)', title: 'A name lets your game say sfx("coin") instead of a number',
    oninput: () => { nameG.start(); fx().name = nameIn.value.trim(); changed(); refreshHint(); const lab = listEl.querySelector('.on .name'); if (lab) lab.textContent = fx().name || `sfx ${cur}`; },
    onchange: () => { nameG.end(); drawList(); },
  });
  const codeHint = h('code.mu-code', { title: 'Write this in your game to play the effect' });
  const playBtn = h('button.btn.primary', { title: 'Play it (Space)', onclick: play }, '▶ Play');

  const instSel = h('select', { title: 'The instrument the effect is played with (make more on the Music tab)', onchange: () => { mark(); fx().inst = +instSel.value; changed(); refreshControls(); maybePlay(); } });
  const instDot = h('span.mu-dot');
  const speedG = gesture(mark), lenG = gesture(mark);
  const speedOut = h('span.mk-val'), lenOut = h('span.mk-val');
  const speedIn = h('input', {
    type: 'range', min: 1, max: 60, title: 'How long each step lasts, in 60ths of a second. Small = fast and snappy.',
    oninput: () => { speedG.start(); fx().speed = +speedIn.value; changed(); refreshControls(false); },
    onchange: () => { speedG.end(); maybePlay(); },
  });
  const lenIn = h('input', {
    type: 'range', min: 1, max: SFX_STEPS, title: 'How many of the 32 steps are played',
    oninput: () => { lenG.start(); fx().len = +lenIn.value; changed(); refreshControls(false); drawGraphs(); },
    onchange: () => { lenG.end(); maybePlay(); },
  });

  const pitchCv = h('canvas', { title: 'Pitch of each step: drag to draw' });
  const volCv = h('canvas', { title: 'Loudness of each step: drag to draw. An empty bar is silence.' });
  const readout = h('span.hint.sx-readout');
  const graphs = h('div.sx-graphs', {},
    h('div.row', {}, h('span.section-title', { style: { padding: 0 } }, 'Pitch'), h('span.hint', {}, 'drag to draw: higher bars are higher notes'), h('span.grow'), readout),
    pitchCv,
    h('div.row', {}, h('span.section-title', { style: { padding: 0 } }, 'Loudness'), h('span.hint', {}, 'most effects start loud and fade away')),
    volCv);

  const head = h('div.row', {}, playBtn, nameIn, codeHint);
  const controls = h('div.row.sx-controls', {},
    h('label.field', {}, 'Instrument', instDot, instSel),
    h('label.field.mk-slider', {}, 'Speed', speedIn, speedOut),
    h('label.field.mk-slider', {}, 'Length', lenIn, lenOut));
  const presets = h('div.card.sx-card', {}, h('h3', {}, 'Starting points'),
    h('div.row.pad', {},
      PRESETS.map((p) => h('button.btn.small', { title: `Fill this slot with a ${p[0].toLowerCase()} sound`, onclick: () => usePreset(p) }, p[0])),
      h('span.mu-sep'),
      h('button.btn.small', { title: 'Fill this slot with something random', onclick: surprise }, '✦ Surprise me'),
      h('button.btn.small', { title: 'Change this effect a little, to find a variation you like', onclick: mutate }, 'Vary it')));
  const tools = h('div.row', {},
    h('button.btn.small', { title: 'Copy this effect', onclick: () => { clip = copyFx(fx()); app.toast('Copied', 'good'); } }, 'Copy'),
    h('button.btn.small', { title: 'Paste the copied effect into this slot', onclick: paste }, 'Paste'),
    h('button.btn.small.danger', { title: 'Empty this slot', onclick: clear }, 'Clear'),
    h('span.grow'),
    h('label.field', { title: 'Play the effect each time you change it' }, h('input', { type: 'checkbox', checked: true, onchange: (e) => { autoPlay = e.target.checked; } }), 'Play after each change'),
    h('button.btn.small.quiet', { title: 'Undo (Ctrl/⌘ Z)', onclick: () => api.undo() }, h('i.ico.i-undo'), 'Undo'),
    h('button.btn.small.quiet', { title: 'Redo (Ctrl/⌘ Shift Z)', onclick: () => api.redo() }, h('i.ico.i-redo'), 'Redo'));

  const right = h('div.sx-right.scroll', {}, head, controls, graphs, presets, tools);
  el.append(h('div.sx-left', {}, h('div.section-title', {}, 'Sound effects'), h('div.scroll.grow', {}, listEl)), right);

  // ---------- filling a slot ----------

  // Pick an instrument of the wanted kind (keep the current one if it already is).
  function instOfKind(kind) {
    const list = cart().instruments;
    if (list[fx().inst]?.type === kind) return fx().inst;
    const n = list.findIndex((i) => i?.type === kind);
    return n >= 0 ? n : fx().inst;
  }

  function fill(speed, pitch, vol, inst, name) {
    mark();
    const f = fx(), len = Math.min(SFX_STEPS, pitch.length);
    f.speed = speed; f.len = len; f.inst = inst;
    for (let i = 0; i < SFX_STEPS; i++) {
      f.pitch[i] = clamp(pitch[Math.min(i, len - 1)], 0, SFX_PITCHES - 1);
      f.vol[i] = i < len ? clamp(vol[i], 0, 15) : 0;
    }
    if (name && !f.name && !cart().sfx.some((x) => x.name === name)) f.name = name;
    changed(); refresh(); maybePlay();
  }

  function usePreset([label, kind, speed, pitch, vol]) {
    fill(speed, pitch, vol, instOfKind(kind), label.toLowerCase());
  }

  function surprise() {
    const len = rnd(3, 20), start = rnd(8, 52), slope = rnd(-4, 4), wobble = rnd(0, 1) ? rnd(2, 12) : 0, every = rnd(1, 3);
    const loud = rnd(9, 15), fade = rnd(0, 2);
    const pitch = [], vol = [];
    for (let i = 0; i < len; i++) {
      pitch.push(clamp(start + slope * i + (Math.floor(i / every) % 2 ? wobble : 0), 0, SFX_PITCHES - 1));
      vol.push(fade === 0 ? loud : Math.max(1, Math.round(loud * (fade === 1 ? 1 - i / len : Math.min(1, (len - i) / (len / 2))))));
    }
    const kinds = cart().instruments.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    fill(rnd(1, 5), pitch, vol, kinds.length ? kinds[rnd(0, kinds.length - 1)] : 0);
  }

  function mutate() {
    const f = fx();
    if (!f.vol.slice(0, f.len).some((v) => v)) return surprise();
    mark();
    const shift = rnd(-3, 3);
    for (let i = 0; i < f.len; i++) {
      f.pitch[i] = clamp(f.pitch[i] + shift + (Math.random() < 0.5 ? rnd(-2, 2) : 0), 0, SFX_PITCHES - 1);
      if (f.vol[i] && Math.random() < 0.4) f.vol[i] = clamp(f.vol[i] + rnd(-2, 2), 1, 15);
    }
    if (Math.random() < 0.25) f.speed = clamp(f.speed + (Math.random() < 0.5 ? -1 : 1), 1, 60);
    changed(); refresh(); maybePlay();
  }

  function paste() {
    if (!clip) return app.toast('Nothing copied yet: press Copy on another effect first.', 'info');
    mark();
    const name = fx().name;
    Object.assign(fx(), copyFx(clip), { name });      // the slot keeps its own name: two effects can't share one
    changed(); refresh(); maybePlay();
  }

  function clear() {
    if (!sfxUsed(cart(), cur)) return;
    mark();
    Object.assign(fx(), newSfx());
    changed(); refresh();
  }

  // ---------- drawing ----------

  function drawList() {
    const used = [], empty = [];
    for (let i = 0; i < SFX_COUNT; i++) (sfxUsed(cart(), i) ? used : empty).push(i);
    const item = (i) => h(`button.item${i === cur ? '.on' : ''}${sfxUsed(cart(), i) ? '' : '.empty'}`, { onclick: () => select(i), title: sfxUsed(cart(), i) ? `Sound effect ${i}` : `Slot ${i} is empty` },
      h('span.num', {}, String(i).padStart(2, '0')), h('span.name', {}, cart().sfx[i].name || (sfxUsed(cart(), i) ? `sfx ${i}` : 'empty')));
    listEl.replaceChildren(...used.map(item), ...(used.length && empty.length ? [h('div.sx-div')] : []), ...empty.map(item));
    listEl.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }

  function refreshHint() { codeHint.textContent = fx().name ? `sfx("${fx().name}")` : `sfx(${cur})`; }

  function refreshControls(full = true) {
    const f = fx();
    if (full) {
      instSel.replaceChildren(...cart().instruments.map((inst, i) => (inst || i === f.inst ? h('option', { value: i, selected: i === f.inst }, inst ? inst.name : `(empty slot ${i})`) : null)).filter(Boolean));
      speedIn.value = f.speed; lenIn.value = f.len;
      if (document.activeElement !== nameIn) nameIn.value = f.name || '';
      refreshHint();
    }
    instDot.style.background = instColor(f.inst);
    const total = f.speed * f.len / 60;
    speedOut.textContent = `${f.speed}`;
    lenOut.textContent = `${f.len} steps · ${total < 1 ? Math.round(total * 1000) + ' ms' : total.toFixed(1) + ' s'}`;
  }

  function layout() {
    const w = graphs.clientWidth;
    if (!w) return false;
    gridW = Math.max(160, w - GUT - 2); cellW = gridW / SFX_STEPS;   // 2: the canvas border
    return true;
  }

  function drawGraph(cv, hgt, levels, values, isPitch) {
    const f = fx(), c = fitCanvas(cv, GUT + gridW, hgt), unit = hgt / levels, color = instColor(f.inst);
    c.fillStyle = T.white; c.fillRect(GUT, 0, gridW, hgt);
    c.font = '9px system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'right';
    if (isPitch) {
      for (let p = 0; p < levels; p += 12) {         // a line and a name at every C
        const y = hgt - p * unit;
        c.fillStyle = T.line; c.fillRect(GUT, Math.round(y) - 1, gridW, 1);
        c.fillStyle = T.inkSoft; c.fillText(midiName(SFX_BASE_NOTE + p), GUT - 4, Math.min(hgt - 5, y - unit / 2));
      }
    } else {
      c.fillStyle = T.inkSoft; c.fillText('loud', GUT - 4, 6); c.fillText('quiet', GUT - 4, hgt - 6);
    }
    for (let i = 0; i < SFX_STEPS; i++) {
      const x = GUT + i * cellW, inLen = i < f.len, v = values[i];
      if (i % 4 === 0) { c.fillStyle = T.line; c.fillRect(Math.round(x), 0, 1, hgt); }
      const barH = isPitch ? (v + 1) * unit : v * unit;
      // a pitch bar with no loudness makes no sound, so it is drawn hollow
      const silent = isPitch && !f.vol[i];
      c.globalAlpha = inLen ? 1 : 0.22;
      c.fillStyle = i === playStep ? T.gold : silent ? T.panel3 : color;
      c.fillRect(x + 1, hgt - barH, Math.max(1, cellW - 2), barH);
      if (isPitch) { c.fillStyle = i === playStep ? T.ink : silent ? T.lineStrong : T.ink; c.fillRect(x + 1, hgt - barH, Math.max(1, cellW - 2), 2); }
      c.globalAlpha = 1;
    }
    // everything after the end of the effect is greyed out
    if (f.len < SFX_STEPS) { c.fillStyle = tint('panel3', 0.45); c.fillRect(GUT + f.len * cellW, 0, gridW - f.len * cellW, hgt); }
    c.fillStyle = T.accent; c.fillRect(Math.min(GUT + gridW - 2, GUT + f.len * cellW - 1), 0, 2, hgt);
  }

  function drawGraphs() {
    if (!layout()) return;
    drawGraph(pitchCv, PITCH_H, SFX_PITCHES, fx().pitch, true);
    drawGraph(volCv, VOL_H, 16, fx().vol, false);
  }

  function refresh() { drawList(); refreshControls(); drawGraphs(); }

  function select(n) {
    silence();
    cur = clamp(n, 0, SFX_COUNT - 1);
    refresh();
  }

  // ---------- drawing on the graphs with the mouse ----------

  function drawable(cv, hgt, levels, key) {
    let last = null, dirty = false;
    const at = (e) => {
      const r = cv.getBoundingClientRect();
      const i = clamp(Math.floor((e.clientX - r.left - GUT) / cellW), 0, SFX_STEPS - 1);
      const raw = (1 - (e.clientY - r.top) / hgt) * levels;
      // loudness rounds to the nearest level so dragging to the very bottom gives silence
      return { i, v: clamp(key === 'pitch' ? Math.floor(raw) : Math.round(raw), 0, levels - 1) };
    };
    const say = (p) => { readout.textContent = `step ${p.i + 1}: ${midiName(SFX_BASE_NOTE + fx().pitch[p.i])}, loudness ${fx().vol[p.i]}`; };
    const paint = (e) => {
      const p = at(e), from = last || p, f = fx(), steps = Math.abs(p.i - from.i);
      for (let k = 0; k <= steps; k++) {       // fill the steps a fast stroke jumped over
        const t = steps ? k / steps : 1, i = Math.round(from.i + (p.i - from.i) * t), v = Math.round(from.v + (p.v - from.v) * t);
        if (f[key][i] !== v) { f[key][i] = v; dirty = true; }
      }
      last = p; say(p); drawGraphs();
    };
    cv.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      cv.setPointerCapture(e.pointerId);
      mark(); dirty = false; last = null;
      const f = fx();
      // drawing a tune into a silent slot: give it some loudness so the pitches can be heard
      if (key === 'pitch' && !f.vol.some((v) => v)) { for (let i = 0; i < f.len; i++) f.vol[i] = 10; dirty = true; }
      paint(e);
    });
    cv.addEventListener('pointermove', (e) => { if (last && (e.buttons & 1)) paint(e); else say(at(e)); });
    const end = () => {
      if (!last) return;
      last = null;
      if (dirty) { changed(); drawList(); maybePlay(); } else undo.unmark();
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', () => { if (!last) readout.textContent = ''; });
  }
  drawable(pitchCv, PITCH_H, SFX_PITCHES, 'pitch');
  drawable(volCv, VOL_H, 16, 'vol');

  // ---------- keys ----------

  document.addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || !active() || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    e.preventDefault();
    if (!e.repeat) play();
  });
  // Space on a focused button would also "click" it when the key comes up; we already used it to play
  document.addEventListener('keyup', (e) => { if (e.code === 'Space' && active() && !isTyping(e.target)) e.preventDefault(); });

  new ResizeObserver(() => { if (!el.hidden) drawGraphs(); }).observe(graphs);

  const api = {
    el,
    show(ref) {
      if (ref && Number.isInteger(ref.sfx)) cur = clamp(ref.sfx, 0, SFX_COUNT - 1);
      refresh();
    },
    hide() { silence(); },
    load() {
      silence();
      undo.clear();
      clip = null;
      cur = Math.max(0, cart().sfx.findIndex((_, i) => sfxUsed(cart(), i)));
      refresh();
    },
    undo() { if (!undo.undo()) app.toast('Nothing to undo'); },
    redo() { if (!undo.redo()) app.toast('Nothing to redo'); },
  };
  refresh();
  return api;
}
