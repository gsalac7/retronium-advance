// =====================================================================
//  music-instruments.js: the INSTRUMENTS page of the Music tab
// ---------------------------------------------------------------------
//  On the left, the 32 instrument slots. On the right, everything about
//  the chosen one: its kind (pulse, wavetable, noise or a recording),
//  the settings for that kind, the envelope that shapes each note, and
//  a small piano to try it out.
//
//  music.js owns the undo history and the selected instrument; it hands
//  this page a few functions (see createInstrumentPage) to talk back.
// =====================================================================

import { h, pickFile, clamp } from './shared.js';
import {
  INSTRUMENT_COUNT, SAMPLE_RATE, SAMPLE_MAX, SAMPLE_MEMORY, WAVE_STEPS, newInstrument,
} from '../console/specs.js';
import { toSample } from '../console/sound.js';
import { T, instColor, fitCanvas, midiName, createPiano, slider, gesture } from './music-util.js';
import { notesUsing } from './music-pattern.js';

const KINDS = [
  ['pulse', 'Pulse', 'A bright, buzzy square wave: the classic game console sound. Good for melodies and blips.'],
  ['wave', 'Drawn wave', 'A shape you draw yourself, repeated very fast. Good for soft basses, organs and strings.'],
  ['noise', 'Noise', 'Random hiss. Good for drums, wind and explosions: low notes rumble, high notes hiss.'],
  ['sample', 'Recording', 'A recorded sound (a drum hit, a voice, anything) played back higher or lower.'],
];
const KIND_ICON = { pulse: '⊓', wave: '∿', noise: '⁘', sample: '◉' };
const DUTIES = ['12.5%', '25%', '50%', '75%'];

const WAVE_PRESETS = {
  Sine: (i) => Math.round(7.5 + 7.5 * Math.sin(i / 32 * 2 * Math.PI)),
  Triangle: (i) => (i < 16 ? i : 31 - i),
  Saw: (i) => Math.round(i * 15 / 31),
  Square: (i) => (i < 16 ? 15 : 0),
  Organ: (i) => Math.round(7.5 + 4 * Math.sin(i / 32 * 2 * Math.PI) + 3.5 * Math.sin(i / 32 * 4 * Math.PI)),
  Random: () => Math.floor(Math.random() * 16),
};

// The same sums the sound chip uses to turn 0-15 into seconds (see sound.js), for the labels.
const attackSecs = (a) => 0.002 + a * a * 0.004;
const decaySecs = (d) => 0.005 + d * d * 0.006;
const releaseSecs = (r) => 0.01 + r * r * 0.006;
const secs = (s) => (s < 1 ? `${Math.round(s * 1000)} ms` : `${s.toFixed(1)} s`);

/** How many bytes of recordings the project holds (the console has 1 MB for them). */
export const sampleBytes = (cart) => cart.instruments.reduce((sum, i) => sum + (i?.sample?.length || 0), 0);

/**
 * ctx: { app, S (shared selection: S.inst, S.octave), mark() save an undo step,
 *        changed() tell the app, select(n) choose an instrument, down(midi) / up(midi) play a note }
 */
export function createInstrumentPage(ctx) {
  const { app, S } = ctx;
  const listEl = h('div.list.mi-slots');
  const editEl = h('div.mi-edit.scroll');
  const piano = createPiano({ octave: () => S.octave, down: ctx.down, up: ctx.up });
  const octLabel = h('b');
  const pianoBox = h('div.mi-play', {},
    h('div.row', {},
      h('span.section-title', { style: { padding: 0 } }, 'Try it'),
      h('button.btn.small', { title: 'One octave lower (Z)', onclick: () => ctx.octave(-1) }, '− octave'),
      octLabel,
      h('button.btn.small', { title: 'One octave higher (X)', onclick: () => ctx.octave(1) }, '+ octave'),
      h('span.hint', {}, 'or play on your keyboard: ', h('kbd', {}, 'A'), ' ', h('kbd', {}, 'S'), ' ', h('kbd', {}, 'D'), ' … are the white keys, ', h('kbd', {}, 'W'), ' ', h('kbd', {}, 'E'), ' … the black ones')),
    piano.el);
  const el = h('div.mi', {},
    h('div.mi-left', {},
      h('div.section-title', {}, 'Instruments'),
      h('div.scroll.grow', {}, listEl),
      h('div.row.mi-listbtns', {},
        h('button.btn.small', { title: 'Make a new instrument in the first empty slot', onclick: add }, '+ New'),
        h('button.btn.small', { title: 'Make a copy of this instrument', onclick: duplicate }, 'Copy'),
        h('button.btn.small.danger', { title: 'Delete this instrument', onclick: remove }, 'Delete'))),
    h('div.mi-right', {}, editEl, pianoBox));

  const cur = () => app.cart.instruments[S.inst];
  let redraw = () => {};      // repaints the little pictures of the open instrument

  function usage(n) {
    const notes = notesUsing(app.cart.patterns, n);
    const fx = app.cart.sfx.filter((f) => f.inst === n && f.vol.slice(0, f.len).some((v) => v)).length;
    return { notes, fx };
  }
  const usageText = ({ notes, fx }) => [notes ? `${notes} note${notes === 1 ? '' : 's'}` : '', fx ? `${fx} sound effect${fx === 1 ? '' : 's'}` : ''].filter(Boolean).join(' and ');

  // ---------- the slot list ----------

  function add() {
    const n = app.cart.instruments.findIndex((i) => !i);
    if (n < 0) return app.toast(`All ${INSTRUMENT_COUNT} instrument slots are in use.`, 'bad');
    ctx.mark();
    app.cart.instruments[n] = newInstrument(`instrument ${n}`);
    ctx.changed();
    ctx.select(n);
  }

  function duplicate() {
    const src = cur();
    if (!src) return app.toast('Pick an instrument to copy first.', 'info');
    const n = app.cart.instruments.findIndex((i) => !i);
    if (n < 0) return app.toast(`All ${INSTRUMENT_COUNT} instrument slots are in use.`, 'bad');
    if (src.sample && sampleBytes(app.cart) + src.sample.length > SAMPLE_MEMORY) return app.toast('There is not enough recording memory left to copy this one.', 'bad');
    ctx.mark();
    app.cart.instruments[n] = { ...src, name: (src.name + ' copy').slice(0, 24), wave: src.wave.slice() };
    ctx.changed();
    ctx.select(n);
  }

  async function remove() {
    const n = S.inst, inst = cur();
    if (!inst) return;
    const use = usage(n);
    if (use.notes || use.fx) {
      const ok = await app.confirm({
        title: `Delete "${inst.name}"?`,
        body: `${usageText(use)} use${use.notes + use.fx === 1 ? 's' : ''} it. They will play a plain beep until you give them another instrument.`,
        confirm: 'Delete',
      });
      if (!ok) return;
    }
    ctx.mark();
    app.cart.instruments[n] = null;
    ctx.changed();
    refresh();
  }

  function drawList() {
    listEl.replaceChildren(...app.cart.instruments.map((inst, n) => h(`button.item${n === S.inst ? '.on' : ''}${inst ? '' : '.empty'}`, {
      title: inst ? `${inst.name}: click to choose it. New notes use the chosen instrument.` : 'An empty slot',
      onclick: () => ctx.select(n),
    },
    h('span.num', {}, String(n).padStart(2, '0')),
    h('span.mu-dot', { style: { background: inst ? instColor(n) : 'transparent' } }),
    h('span.name', {}, inst ? inst.name : 'empty'),
    inst ? h('span.mi-kind', {}, KIND_ICON[inst.type]) : null)));
    listEl.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }

  // ---------- the editor for one instrument ----------

  function drawEdit() {
    const inst = cur(), n = S.inst;
    redraw = () => {};
    octLabel.textContent = `C${S.octave}`;
    piano.refresh();
    if (!inst) {
      editEl.replaceChildren(h('div.mi-empty', {},
        h('p', {}, `Slot ${n} is empty.`),
        h('button.btn.primary', { onclick: () => { ctx.mark(); app.cart.instruments[n] = newInstrument(`instrument ${n}`); ctx.changed(); refresh(); } }, 'Make an instrument here')));
      return;
    }
    const set = (key, value) => { inst[key] = value; ctx.changed(); redraw(); };
    const painters = [];
    redraw = () => painters.forEach((p) => p());

    // name
    const nameG = gesture(ctx.mark);
    const name = h('input.text.mi-name', {
      type: 'text', value: inst.name, maxLength: 24, spellcheck: false, title: 'The instrument\'s name. Games can use it: sound(0, "C4", 0.2, 0.7, { inst: "name" })',
      oninput: () => { nameG.start(); inst.name = name.value; ctx.changed('name'); const lab = listEl.children[n]?.querySelector('.name'); if (lab) lab.textContent = name.value; },
      onchange: () => { nameG.end(); if (!inst.name.trim()) { inst.name = `instrument ${n}`; name.value = inst.name; ctx.changed(); drawList(); } },
    });
    const use = usage(n);
    const head = h('div.row', {},
      h('span.mu-dot.big', { style: { background: instColor(n) } }), name,
      h('span.hint', {}, use.notes || use.fx ? `Used by ${usageText(use)}` : 'Not used yet'));

    // kind
    const kindHint = h('div.hint');
    const kind = h('div.seg', {}, KINDS.map(([id, label, about]) => h(`button${inst.type === id ? '.on' : ''}`, {
      title: about,
      onclick: () => { if (inst.type === id) return; ctx.mark(); inst.type = id; ctx.changed(); refresh(); },
    }, `${KIND_ICON[id]} ${label}`)));
    kindHint.textContent = KINDS.find((k) => k[0] === inst.type)[2];

    // what is special about this kind
    let special = null;
    if (inst.type === 'pulse') {
      special = h('div.card.mi-card', {}, h('h3', {}, 'Width'),
        h('div.row.pad', {},
          h('div.seg', {}, DUTIES.map((label, d) => h(`button${inst.duty === d ? '.on' : ''}`, {
            title: 'How much of each cycle the wave spends "up"',
            onclick: () => { ctx.mark(); inst.duty = d; ctx.changed(); refresh(); },
          }, label))),
          h('span.hint', {}, 'Narrow sounds thin and nasal, 50% sounds round and hollow.')));
    } else if (inst.type === 'wave') {
      special = waveCard(inst, painters);
    } else if (inst.type === 'sample') {
      special = sampleCard(inst, painters);
    }

    // envelope
    const envCv = h('canvas.mi-env');
    painters.push(() => drawEnvelope(envCv, inst));
    const isSample = inst.type === 'sample';
    const env = h('div.card.mi-card', {}, h('h3', {}, 'Shape of each note'),
      h('div.mi-envrow', {},
        h('div.col.mi-sliders', {},
          slider('Attack', 'How slowly the note fades in', 0, 15, inst.a, ctx.mark, (v) => set('a', v), (v) => secs(attackSecs(v))),
          slider('Decay', 'How quickly it then drops to the held level', 0, 15, inst.d, ctx.mark, (v) => set('d', v), (v) => secs(decaySecs(v))),
          slider('Sustain', 'How loud the note stays while it is held (0 = it dies away on its own, like a pluck)', 0, 15, inst.s, ctx.mark, (v) => set('s', v), (v) => `${Math.round(v / 15 * 100)}%`),
          slider('Release', 'How long it rings on after the note ends', 0, 15, inst.r, ctx.mark, (v) => set('r', v), (v) => secs(releaseSecs(v)))),
        h('div.col', {}, envCv,
          isSample ? h('div.hint', {}, 'For a recording you usually want Attack 0 and Sustain 100%.') : null)),
      h('div.mi-envrow', {},
        h('div.col.mi-sliders', {},
          slider('Volume', 'How loud this instrument is overall', 0, 15, inst.vol, ctx.mark, (v) => set('vol', v)),
          slider('Vibrato', 'A gentle wobble in pitch (0 = none)', 0, 15, inst.vib, ctx.mark, (v) => set('vib', v)))));

    editEl.replaceChildren(...[head, h('div.col.mi-kindrow', {}, kind, kindHint), special, env].filter(Boolean));
    redraw();
  }

  // ----- drawn wave -----

  function waveCard(inst, painters) {
    const W = 288, H = 112, sw = W / WAVE_STEPS, sh = H / 16;
    const cv = h('canvas.mi-wave', { title: 'Drag to draw one cycle of the wave' });
    painters.push(() => {
      const c = fitCanvas(cv, W, H);
      c.fillStyle = T.white; c.fillRect(0, 0, W, H);
      c.strokeStyle = T.line; c.lineWidth = 1;
      for (let i = 0; i <= WAVE_STEPS; i += 4) { c.beginPath(); c.moveTo(i * sw + 0.5, 0); c.lineTo(i * sw + 0.5, H); c.stroke(); }
      c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
      c.fillStyle = instColor(S.inst, 0.75);
      for (let i = 0; i < WAVE_STEPS; i++) {
        const y = (15 - inst.wave[i]) * sh + sh / 2;
        c.fillRect(i * sw + 1, Math.min(y, H / 2), sw - 2, Math.abs(H / 2 - y) || 1);
      }
      c.fillStyle = T.ink;
      for (let i = 0; i < WAVE_STEPS; i++) c.fillRect(i * sw + 1, (15 - inst.wave[i]) * sh + sh / 2 - 1.5, sw - 2, 3);
    });
    let last = null;
    const at = (e) => { const r = cv.getBoundingClientRect(); return { i: clamp(Math.floor((e.clientX - r.left) / r.width * WAVE_STEPS), 0, WAVE_STEPS - 1), v: clamp(15 - Math.floor((e.clientY - r.top) / r.height * 16), 0, 15) }; };
    const paint = (e) => {
      const p = at(e), from = last || p;
      // fill in every step between the last mouse position and this one, so fast strokes leave no gaps
      const steps = Math.abs(p.i - from.i);
      for (let k = 0; k <= steps; k++) {
        const t = steps ? k / steps : 1;
        inst.wave[Math.round(from.i + (p.i - from.i) * t)] = Math.round(from.v + (p.v - from.v) * t);
      }
      last = p;
      ctx.changed(); redraw();
    };
    cv.addEventListener('pointerdown', (e) => { if (e.button) return; cv.setPointerCapture(e.pointerId); ctx.mark(); last = null; paint(e); });
    cv.addEventListener('pointermove', (e) => { if (last && (e.buttons & 1)) paint(e); });
    const end = () => { last = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    return h('div.card.mi-card', {}, h('h3', {}, 'Wave shape'),
      h('div.row.pad', { style: { alignItems: 'flex-start' } }, cv,
        h('div.col', {}, h('span.hint', {}, 'Start from:'),
          h('div.mi-presets', {}, Object.entries(WAVE_PRESETS).map(([label, fn]) => h('button.btn.small', {
            onclick: () => { ctx.mark(); inst.wave = Array.from({ length: WAVE_STEPS }, (_, i) => clamp(fn(i), 0, 15)); ctx.changed(); redraw(); },
          }, label))),
          h('span.hint', {}, 'Smooth shapes sound soft, jagged ones sound bright.'))));
  }

  // ----- recording -----

  async function importAudio(file, inst = cur()) {
    if (!file || !inst) return false;
    try {
      const actx = app.sound._ensure();
      if (!actx) throw new Error('no sound');
      const audio = await actx.decodeAudioData(await file.arrayBuffer());
      // mix every channel down to one
      const mono = new Float32Array(audio.length);
      for (let c = 0; c < audio.numberOfChannels; c++) {
        const d = audio.getChannelData(c);
        for (let i = 0; i < mono.length; i++) mono[i] += d[i] / audio.numberOfChannels;
      }
      const room = SAMPLE_MEMORY - (sampleBytes(app.cart) - (inst.sample?.length || 0));
      if (room < 256) { app.toast('The 1 MB of recording memory is full. Remove another recording first.', 'bad'); return false; }
      const sample = toSample(mono, audio.sampleRate, Math.min(SAMPLE_MAX, room));
      if (!sample.length) { app.toast('That file has no sound in it.', 'bad'); return false; }
      const cut = audio.duration > sample.length / SAMPLE_RATE + 0.05;
      ctx.mark();
      inst.sample = sample;
      inst.type = 'sample';
      if (/^(instrument \d+|pulse)$/.test(inst.name)) inst.name = file.name.replace(/\.\w+$/, '').slice(0, 24) || inst.name;
      ctx.changed();
      refresh();
      app.toast(cut ? `Imported the first ${(sample.length / SAMPLE_RATE).toFixed(1)} seconds (a recording can be up to ${SAMPLE_MAX / SAMPLE_RATE} s, and all of them share 1 MB).` : `Imported "${file.name}"`, cut ? 'info' : 'good');
      return true;
    } catch (e) {
      console.warn(e);
      app.toast('That file could not be read as sound. Try a WAV, MP3 or OGG file.', 'bad');
      return false;
    }
  }

  function sampleCard(inst, painters) {
    const W = 420, H = 72;
    const cv = h('canvas.mi-samplecv');
    painters.push(() => {
      const c = fitCanvas(cv, W, H);
      c.fillStyle = T.white; c.fillRect(0, 0, W, H);
      c.strokeStyle = T.line; c.beginPath(); c.moveTo(0, H / 2 + 0.5); c.lineTo(W, H / 2 + 0.5); c.stroke();
      const s = inst.sample;
      if (!s?.length) {
        c.fillStyle = T.inkFaint; c.font = '13px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText('No recording yet: import a sound file, or drop one here', W / 2, H / 2 - 8);
        return;
      }
      c.fillStyle = instColor(S.inst);
      for (let x = 0; x < W; x++) {
        const a = Math.floor(x / W * s.length), b = Math.max(a + 1, Math.floor((x + 1) / W * s.length));
        let lo = 127, hi = -128;
        for (let i = a; i < b; i++) { if (s[i] < lo) lo = s[i]; if (s[i] > hi) hi = s[i]; }
        const y0 = H / 2 - hi / 128 * H / 2, y1 = H / 2 - lo / 128 * H / 2;
        c.fillRect(x, y0, 1, Math.max(1, y1 - y0));
      }
    });
    const used = sampleBytes(app.cart), len = inst.sample?.length || 0;
    const kb = (b) => (b < 10240 ? (b / 1024).toFixed(1) : Math.round(b / 1024));
    const drop = h('div.mi-drop', {
      ondragover: (e) => { e.preventDefault(); drop.classList.add('over'); },
      ondragleave: () => drop.classList.remove('over'),
      ondrop: (e) => { e.preventDefault(); drop.classList.remove('over'); const f = e.dataTransfer?.files?.[0]; if (f) importAudio(f, inst); },
    }, cv);
    const note = h('select', {
      title: 'The note the recording itself is at. Playing this note plays it unchanged.',
      onchange: () => { ctx.mark(); inst.sampleNote = +note.value; ctx.changed(); },
    }, Array.from({ length: 73 }, (_, i) => h('option', { value: 24 + i, selected: 24 + i === (inst.sampleNote ?? 60) }, midiName(24 + i))));
    return h('div.card.mi-card', {}, h('h3', {}, 'Recording'),
      h('div.col.pad', {}, drop,
        h('div.row', {},
          h('button.btn.small', { title: 'Choose a sound file (WAV, MP3, OGG…). It is turned into the console\'s 8-bit format.', onclick: async () => importAudio(await pickFile('audio/*,.wav,.mp3,.ogg,.flac,.m4a'), inst) }, len ? 'Replace…' : 'Import a sound file…'),
          len ? h('button.btn.small.danger', { onclick: () => { ctx.mark(); inst.sample = null; ctx.changed(); refresh(); } }, 'Remove recording') : null,
          h('label.field', { title: 'Repeat the recording for as long as the note is held (for steady tones)' },
            h('input', { type: 'checkbox', checked: !!inst.sampleLoop, onchange: (e) => { ctx.mark(); inst.sampleLoop = e.target.checked; ctx.changed(); } }), 'Loop'),
          h('label.field', {}, 'Recorded at', note)),
        h('div.row', {},
          h('span.hint', {}, len ? `${(len / SAMPLE_RATE).toFixed(2)} seconds · ${kb(len)} KB` : `Up to ${SAMPLE_MAX / SAMPLE_RATE} seconds each.`),
          h('span.mi-mem', { title: 'All recordings in a project share 1 MB' }, h('span', { style: { width: `${Math.min(100, used / SAMPLE_MEMORY * 100)}%` } })),
          h('span.hint', {}, `${kb(used)} KB of ${SAMPLE_MEMORY / 1024} KB used`))));
  }

  // ----- envelope picture -----

  function drawEnvelope(cv, inst) {
    const W = 230, H = 84, pad = 6;
    const c = fitCanvas(cv, W, H);
    c.fillStyle = T.white; c.fillRect(0, 0, W, H);
    // widths follow the slider numbers rather than real seconds, so short settings stay visible
    const seg = (v) => 6 + v * 3.2;
    const top = pad, bottom = H - pad - 10, sus = bottom - (bottom - top) * inst.s / 15;
    const x0 = pad, x1 = x0 + seg(inst.a), x2 = x1 + seg(inst.d), x3 = x2 + 40, x4 = x3 + seg(inst.r);
    c.beginPath(); c.moveTo(x0, bottom); c.lineTo(x1, top); c.lineTo(x2, sus); c.lineTo(x3, sus); c.lineTo(x4, bottom); c.closePath();
    c.fillStyle = instColor(S.inst, 0.25); c.fill();
    c.strokeStyle = instColor(S.inst); c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
    c.strokeStyle = T.line; c.lineWidth = 1; c.setLineDash([3, 3]);
    c.beginPath(); c.moveTo(x3 + 0.5, top); c.lineTo(x3 + 0.5, bottom); c.stroke(); c.setLineDash([]);
    c.fillStyle = T.inkSoft; c.font = '10px system-ui, sans-serif'; c.textAlign = 'left';
    c.fillText('note starts', x0, H - 3);
    c.textAlign = 'center'; c.fillText('note ends', clamp(x3, 80, W - 26), H - 3);
  }

  function refresh() { drawList(); drawEdit(); }

  return { el, refresh, importAudio, lightKey: piano.light, refreshPiano: () => { octLabel.textContent = `C${S.octave}`; piano.refresh(); } };
}
