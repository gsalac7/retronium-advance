// =====================================================================
//  sound.js: the 8-channel sound chip
// ---------------------------------------------------------------------
//  Eight channels, each playing one note at a time. Unlike the first
//  Retromium (where channel 0 was always a pulse wave and channel 3
//  always noise), any channel can play any INSTRUMENT. A project has up
//  to 32 instruments, each one of four kinds:
//
//    pulse   a square-ish wave; "duty" changes how thin it sounds
//    wave    a wavetable: 32 steps you draw yourself (bass, organ, strings)
//    noise   random static (drums, wind, explosions)
//    sample  a recorded sound, 8-bit mono (voices, real drums, anything)
//
//  Every instrument also has an ENVELOPE (attack, decay, sustain,
//  release) that shapes how each note swells and fades.
//
//  How it works inside: every instrument becomes a small sound buffer.
//  A note is that buffer played faster or slower (higher or lower), fed
//  through a volume knob that follows the envelope. That is exactly how
//  sample-based sound chips worked, and it means one kind of "voice"
//  handles all four instrument kinds.
//
//  Music and sound effects share the channels. A sound effect borrows a
//  channel; the music on it goes quiet until the effect ends.
// =====================================================================

import {
  CHANNELS, PATTERN_ROWS, ROWS_PER_BEAT, NOTE_OFF, cellIndex, SFX_BASE_NOTE, SAMPLE_RATE, WAVE_STEPS, newInstrument,
} from './specs.js';

const NOTE_OFFSETS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DUTIES = [0.125, 0.25, 0.5, 0.75];
const CYCLE = 256;          // samples in one cycle of a pulse or wavetable buffer
const LOOKAHEAD = 0.15;     // how far ahead (seconds) the music sequencer schedules notes
const FALLBACK = newInstrument('beep');

/** "C4" -> 60, "F#3" -> 54, "Bb5" -> 82. Numbers are treated as MIDI note numbers. */
export function noteToMidi(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(String(note).trim());
  if (!m) throw new Error(`Bad note "${note}" (try "C4", "F#3" or "Bb5")`);
  const accidental = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (parseInt(m[3], 10) + 1) * 12 + NOTE_OFFSETS[m[1].toUpperCase()] + accidental;
}
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const midiToName = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

// Envelope numbers (0-15) -> seconds. Squared, so small numbers give fine control.
const attackSecs = (a) => 0.002 + a * a * 0.004;
const decaySecs = (d) => 0.005 + d * d * 0.006;
const releaseSecs = (r) => 0.01 + r * r * 0.006;

export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.6;
    this.ram = null;                 // { instruments, patterns, songs, sfx }
    this.voices = new Array(CHANNELS).fill(null);
    this.duckUntil = new Array(CHANNELS).fill(0);   // music stays off a channel until this time
    this.buffers = new Map();        // instrument -> { key, buffer, baseFreq }
    this.song = null;                // the music sequencer's state while a song plays
    this.musicVolume = 1;
    this.tunes = new Array(CHANNELS).fill(null);    // play() timers
    this.sfxTurn = 0;
  }

  /** Point the chip at a project's sound data. */
  setRam(ram) { this.ram = ram; this.buffers.clear(); }

  /** Forget cached instrument buffers (the editors call this after you change an instrument). */
  invalidate() { this.buffers.clear(); }

  // Browsers only allow sound after a click or key press, so the audio
  // context is created the first time something actually plays.
  _ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  // ---------- instruments -> buffers ----------

  _instrument(i) {
    if (i && typeof i === 'object') return i;
    return this.ram?.instruments?.[i | 0] || FALLBACK;
  }

  // Build (or reuse) the sound buffer for an instrument.
  _buffer(inst) {
    const key = inst.type === 'pulse' ? `p${inst.duty}`
      : inst.type === 'wave' ? `w${inst.wave.join(',')}`
        : inst.type === 'noise' ? 'n' : `s${inst.sample?.length}:${inst.sampleNote}:${inst.sampleLoop ? 1 : 0}`;
    const hit = this.buffers.get(inst);
    if (hit && hit.key === key && hit.sample === inst.sample) return hit;
    const ctx = this.ctx, rate = ctx.sampleRate;
    let buffer, baseFreq, loop = true;
    if (inst.type === 'sample' && inst.sample?.length) {
      buffer = ctx.createBuffer(1, inst.sample.length, SAMPLE_RATE);
      const d = buffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = inst.sample[i] / 128;
      baseFreq = midiToFreq(inst.sampleNote ?? 60);
      loop = !!inst.sampleLoop;
    } else if (inst.type === 'noise') {
      // 1.5 seconds of "sample and hold" static. Played slower it rumbles, faster it hisses.
      buffer = ctx.createBuffer(1, Math.floor(rate * 1.5), rate);
      const d = buffer.getChannelData(0);
      let v = 0;
      for (let i = 0; i < d.length; i++) { if (i % 4 === 0) v = Math.random() * 2 - 1; d[i] = v; }
      baseFreq = midiToFreq(72);
    } else {
      buffer = ctx.createBuffer(1, CYCLE, rate);
      const d = buffer.getChannelData(0);
      if (inst.type === 'wave') {
        for (let i = 0; i < CYCLE; i++) d[i] = ((inst.wave[Math.floor(i * WAVE_STEPS / CYCLE)] ?? 7.5) - 7.5) / 7.5;
      } else {
        const duty = DUTIES[inst.duty ?? 2] ?? 0.5;
        for (let i = 0; i < CYCLE; i++) d[i] = i < CYCLE * duty ? 0.7 : -0.7;
      }
      baseFreq = rate / CYCLE;
    }
    const made = { key, buffer, baseFreq, loop, sample: inst.sample };
    this.buffers.set(inst, made);
    return made;
  }

  // ---------- one note ----------

  /**
   * Start a note on a channel. Returns the voice (or null with no sound hardware).
   * vol is 0-1. `when` is an audio-clock time (default: now).
   * opts: { slide: semitones to glide over slideSecs, slideSecs, vibrato: 0-15 }
   */
  noteOn(ch, midi, inst, vol = 1, when = 0, opts = {}) {
    const ctx = this._ensure();
    if (!ctx) return null;
    ch = Math.min(CHANNELS - 1, Math.max(0, ch | 0));
    inst = this._instrument(inst);
    const t = Math.max(when, ctx.currentTime);
    this.noteOff(ch, t, true);

    const { buffer, baseFreq, loop } = this._buffer(inst);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    const freq = midiToFreq(midi);
    const rate = inst.type === 'sample' ? freq / baseFreq * 1 : freq / baseFreq;
    src.playbackRate.setValueAtTime(rate, t);
    if (opts.slide) src.playbackRate.exponentialRampToValueAtTime(rate * 2 ** (opts.slide / 12), t + (opts.slideSecs || 0.2));

    // envelope: silence -> peak (attack) -> sustain level (decay)
    const peak = Math.max(0.0001, vol * (inst.vol ?? 12) / 15 * 0.35);
    const env = ctx.createGain();
    const A = attackSecs(inst.a ?? 0), D = decaySecs(inst.d ?? 4), S = (inst.s ?? 10) / 15;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + A);
    env.gain.linearRampToValueAtTime(peak * S, t + A + D);
    // a second knob just for the release, so letting go never fights the envelope above
    const rel = ctx.createGain();
    rel.gain.setValueAtTime(1, t);
    src.connect(env).connect(rel).connect(this.master);

    const vib = opts.vibrato ?? inst.vib ?? 0;
    let lfo = null;
    if (vib > 0 && src.detune) {
      lfo = ctx.createOscillator();
      lfo.frequency.value = 5.5;
      const depth = ctx.createGain();
      depth.gain.value = vib * 4;           // cents
      lfo.connect(depth).connect(src.detune);
      lfo.start(t);
    }
    src.start(t);
    const voice = { src, rel, lfo, inst, release: releaseSecs(inst.r ?? 3), off: Infinity };
    src.onended = () => { if (this.voices[ch] === voice) this.voices[ch] = null; };
    this.voices[ch] = voice;
    return voice;
  }

  /** Let go of the note on a channel: it fades over the instrument's release time. */
  noteOff(ch, when = 0, quick = false) {
    const v = this.voices[ch], ctx = this.ctx;
    if (!v || !ctx) return;
    const t = Math.max(when, ctx.currentTime);
    if (t >= v.off) return;
    const r = quick ? 0.008 : v.release;
    v.off = t;
    try {
      v.rel.gain.cancelScheduledValues(t);
      v.rel.gain.setValueAtTime(v.fadeLevel ?? 1, t);
      v.rel.gain.linearRampToValueAtTime(0, t + r);
      v.src.stop(t + r + 0.02);
      v.lfo?.stop(t + r + 0.02);
    } catch { /* already stopped */ }
    if (quick) this.voices[ch] = null;
  }

  // ---------- what games call ----------

  /** sound(ch, note, secs, vol, { inst, slide }): one note. */
  sound(ch, note, secs = 0.2, vol = 0.7, opts = {}) {
    const ctx = this._ensure();
    if (!ctx) return;
    const o = opts || {};
    const t = ctx.currentTime;
    this._claim(ch, t + secs);
    const v = this.noteOn(ch, noteToMidi(note), o.inst ?? 0, vol, t, { slide: o.slide, slideSecs: secs });
    if (v) this.noteOff(ch, t + secs);
  }

  /**
   * play(ch, "C4 E4 G4 - . C5", { bpm, vol, inst, loop }): a little tune.
   * Each step is an 8th note: a name plays it, "-" holds it longer, "." is a rest.
   */
  play(ch, notes, opts = {}) {
    const ctx = this._ensure();
    const steps = String(notes).trim().split(/\s+/).filter(Boolean);
    steps.forEach((s) => { if (s !== '-' && s !== '.') noteToMidi(s); });   // complain about typos right away
    if (!ctx || !steps.length) return;
    const o = opts || {};
    const stepSecs = 60 / (o.bpm || 120) / 2;
    this._stopTune(ch);
    const run = () => {
      const t0 = ctx.currentTime + 0.03;
      for (let i = 0; i < steps.length; i++) {
        if (steps[i] === '-' || steps[i] === '.') continue;
        let len = 1;
        while (steps[i + len] === '-') len++;
        const t = t0 + i * stepSecs, midi = noteToMidi(steps[i]);
        const id = setTimeout(() => {
          this.noteOn(ch, midi, o.inst ?? 0, o.vol ?? 0.7, t);
          this.noteOff(ch, t + len * stepSecs * 0.95);
        }, Math.max(0, (t - ctx.currentTime - 0.05) * 1000));
        this.tunes[ch].timers.push(id);
      }
      const total = steps.length * stepSecs;
      this.duckUntil[ch] = t0 + total;
      if (o.loop) this.tunes[ch].timers.push(setTimeout(run, total * 1000 - 20));
    };
    this.tunes[ch] = { timers: [] };
    run();
  }

  _stopTune(ch) {
    this.tunes[ch]?.timers.forEach(clearTimeout);
    this.tunes[ch] = null;
  }

  // A sound effect or sound() borrows a channel: music leaves it alone until `until`.
  _claim(ch, until) { this.duckUntil[ch] = Math.max(this.duckUntil[ch], until); }

  /** Stop one channel, or everything (music included) with no argument. */
  quiet(ch) {
    if (ch === undefined) {
      this.stopMusic();
      for (let c = 0; c < CHANNELS; c++) this.quiet(c);
      return;
    }
    this._stopTune(ch);
    this.duckUntil[ch] = 0;
    this.noteOff(ch, 0, true);
  }

  /**
   * Play a sound effect (a list of up to 32 steps, each with a pitch and a volume).
   * With no channel given, effects take turns on channels 7, 6, 5 and 4, so write your
   * music on channels 0-3 if you never want an effect to interrupt it.
   */
  playSfx(fx, ch) {
    const ctx = this._ensure();
    if (!ctx || !fx) return;
    if (ch === undefined || ch === null) ch = CHANNELS - 1 - (this.sfxTurn++ % 4);
    const stepSecs = Math.max(1, fx.speed) / 60;
    const t0 = ctx.currentTime + 0.005;
    const inst = this._instrument(fx.inst);
    // find the first sounding step: the voice starts there
    let first = 0;
    while (first < fx.len && !fx.vol[first]) first++;
    if (first >= fx.len) return;
    const total = fx.len * stepSecs;
    this._stopTune(ch);
    this._claim(ch, t0 + total);
    // sustain at full level: the effect's own volume steps are its envelope
    const flat = { ...inst, a: 0, d: 0, s: 15, r: 1, vol: 15, vib: 0 };
    this.buffers.set(flat, this._buffer(inst));
    const v = this.noteOn(ch, SFX_BASE_NOTE + fx.pitch[first], flat, 1, t0 + first * stepSecs);
    this.buffers.delete(flat);
    if (!v) return;
    const base = v.src.playbackRate.value / 2 ** (fx.pitch[first] / 12);
    for (let i = first; i < fx.len; i++) {
      const t = t0 + i * stepSecs;
      v.src.playbackRate.setValueAtTime(base * 2 ** (fx.pitch[i] / 12), t);
      v.rel.gain.setValueAtTime(fx.vol[i] / 15 * (inst.vol ?? 12) / 15, t);
    }
    v.fadeLevel = fx.vol[fx.len - 1] / 15 * (inst.vol ?? 12) / 15;
    this.noteOff(ch, t0 + total);
  }

  // ---------- music ----------

  /**
   * Start a song: { bpm, loop, order: [pattern numbers] }.
   * opts: { from: position in the order list, onRow(pos, row) for the editors' playhead }
   */
  playMusic(song, opts = {}) {
    this.stopMusic();
    const ctx = this._ensure();
    if (!ctx || !song || !this.ram) return;
    // Where to start, counted in rows from the top of the song. opts.beat (for musicpos(beat)) may
    // fall between two rows: the music then comes in on the next row, a moment later, so that the
    // song's clock carries on from exactly that beat.
    const rowSecs = 60 / Math.min(400, Math.max(30, song.bpm || 120)) / ROWS_PER_BEAT;
    const at = opts.beat !== undefined ? Math.max(0, opts.beat) * ROWS_PER_BEAT : Math.min(song.order.length - 1, opts.from || 0) * PATTERN_ROWS;
    const first = Math.ceil(at - 1e-6), total = song.order.length * PATTERN_ROWS;
    if (first >= total && song.loop === false) return;          // asked to start past the end
    const next = ctx.currentTime + 0.06 + (first - at) * rowSecs;
    this.song = {
      song, pos: Math.floor(first / PATTERN_ROWS) % song.order.length, row: first % PATTERN_ROWS,
      next, marks: [], onEnd: opts.onEnd || null,
      mute: opts.mute || null,   // optional list of true/false per channel
      t0: next - first * rowSecs,   // the audio-clock time of the song's beat 0 (see musicTime)
    };
    this.song.timer = setInterval(() => this._pump(), 25);
    this._pump();
  }

  stopMusic() {
    if (!this.song) return;
    clearInterval(this.song.timer);
    this.song = null;
    for (let c = 0; c < CHANNELS; c++) if (!this.tunes[c]) this.noteOff(c, 0, true);
  }

  get musicPlaying() { return !!this.song; }

  /**
   * Seconds of the playing song that have gone by, read from the AUDIO clock (the one the sound
   * card counts samples with), so it never drifts from what is heard. It is a little below zero
   * just before the first note. null when no song plays or there is no sound hardware.
   * (It trusts the song's speed not to change while it plays.)
   */
  musicTime() { return this.song && this.ctx ? this.ctx.currentTime - this.song.t0 : null; }

  /** Where the music is right now: { pos, row, pattern } or null. For playheads. */
  position() {
    const s = this.song;
    if (!s || !this.ctx) return null;
    const now = this.ctx.currentTime;
    while (s.marks.length > 1 && s.marks[1].t <= now) s.marks.shift();
    return s.marks[0] || null;
  }

  // Schedule every row that falls inside the look-ahead window.
  _pump() {
    const s = this.song, ctx = this.ctx;
    if (!s) return;
    const rowSecs = 60 / Math.min(400, Math.max(30, s.song.bpm || 120)) / ROWS_PER_BEAT;
    while (s.next < ctx.currentTime + LOOKAHEAD) {
      const pattern = s.song.order[s.pos] ?? 0;
      this._row(pattern, s.row, s.next, rowSecs, s.mute);
      s.marks.push({ t: s.next, pos: s.pos, row: s.row, pattern });
      s.next += rowSecs;
      if (++s.row >= PATTERN_ROWS) {
        s.row = 0;
        if (++s.pos >= s.song.order.length) {
          if (s.song.loop === false) {
            const onEnd = s.onEnd, endAt = s.next;
            clearInterval(s.timer);
            s.timer = setTimeout(() => { if (this.song === s) { this.stopMusic(); onEnd?.(); } }, Math.max(0, (endAt - ctx.currentTime) * 1000));
            return;
          }
          s.pos = 0;
        }
      }
    }
  }

  _row(pattern, row, t, rowSecs, mute) {
    const p = this.ram.patterns;
    for (let ch = 0; ch < CHANNELS; ch++) {
      const i = cellIndex(pattern, ch, row);
      const note = p[i];
      if (!note || mute?.[ch] || t < this.duckUntil[ch]) continue;
      if (note === NOTE_OFF) { this.noteOff(ch, t); continue; }
      const fx = p[i + 3];
      const opts = {};
      if (fx === 1) { opts.slide = 12; opts.slideSecs = rowSecs * 2; }
      if (fx === 2) { opts.slide = -12; opts.slideSecs = rowSecs * 2; }
      if (fx === 5) opts.vibrato = 8;
      const v = this.noteOn(ch, note, p[i + 1], (p[i + 2] || 12) / 15 * this.musicVolume, t, opts);
      if (!v) continue;
      if (fx === 3) { v.rel.gain.setValueAtTime(1, t); v.rel.gain.linearRampToValueAtTime(0, t + rowSecs * 4); v.src.stop(t + rowSecs * 4 + 0.02); v.off = t; }
      if (fx === 4) this.noteOff(ch, t + rowSecs * 0.5);
    }
  }
}

// ---------- samples ----------

/** Float audio (-1 to 1) at any rate -> the console's 8-bit mono sample format. */
export function toSample(float32, fromRate, maxLen) {
  const ratio = fromRate / SAMPLE_RATE;
  const n = Math.min(maxLen, Math.floor(float32.length / ratio));
  const out = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    // average the source samples this output sample covers (a simple low-pass)
    const a = Math.floor(i * ratio), b = Math.max(a + 1, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = a; j < b; j++) sum += float32[j] || 0;
    out[i] = Math.max(-128, Math.min(127, Math.round(sum / (b - a) * 127)));
  }
  return out;
}
