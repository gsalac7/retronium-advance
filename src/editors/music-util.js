// =====================================================================
//  music-util.js: small things the MUSIC and SOUND EFFECTS tabs share
// ---------------------------------------------------------------------
//  Note names, the colour each instrument is drawn in, a sharp canvas
//  on any screen, the "play notes with your computer keyboard" layout,
//  and a little on-screen piano.
// =====================================================================

import { h } from './shared.js';

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
/** 60 -> "C4" */
export const midiName = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export const isBlack = (m) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);

// The page's theme colours, for drawing on canvases. They are read from the CSS variables in
// css/app.css the first time they are needed, and again after the theme changes (settings.js
// sends a "rna-theme" event), so canvases always match whatever theme is on.
const CSS_NAMES = {
  paper: '--paper', panel: '--panel', panel2: '--panel-2', panel3: '--panel-3', line: '--line', lineStrong: '--line-strong',
  ink: '--ink', inkSoft: '--ink-soft', inkFaint: '--ink-faint', accent: '--accent', accentSoft: '--accent-soft', white: '--field',
  gold: '--gold',
};
let themeCache = null;
globalThis.addEventListener?.('rna-theme', () => { themeCache = null; });
function themeColours() {
  if (!themeCache) {
    const css = getComputedStyle(document.documentElement);
    themeCache = {};
    for (const [k, v] of Object.entries(CSS_NAMES)) themeCache[k] = css.getPropertyValue(v).trim() || '#888';
  }
  return themeCache;
}
export const T = {};
for (const k of Object.keys(CSS_NAMES)) Object.defineProperty(T, k, { get: () => themeColours()[k], enumerable: true });
/** A theme colour with see-through-ness, e.g. tint('line', 0.45). */
export const tint = (name, alpha) => `color-mix(in srgb, ${T[name]} ${Math.round(alpha * 100)}%, transparent)`;

/** Every instrument slot gets its own colour, so you can tell at a glance what plays a note. */
export const instColor = (i, alpha = 1) => `hsla(${(i * 47 + 12) % 360}, 52%, ${i % 2 ? 46 : 52}%, ${alpha})`;

/** Size a canvas in CSS pixels and get a context that draws sharply on high-density screens. */
export function fitCanvas(cv, w, hgt) {
  const dpr = Math.min(3, globalThis.devicePixelRatio || 1);
  w = Math.max(1, Math.round(w)); hgt = Math.max(1, Math.round(hgt));
  const pw = Math.round(w * dpr), ph = Math.round(hgt * dpr);
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  cv.style.width = w + 'px'; cv.style.height = hgt + 'px';
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, hgt);
  return ctx;
}

/** Is the person typing into a box right now? (Then letter keys must not play notes.) */
export function isTyping(target) {
  if (!target || !target.closest) return false;
  if (target.closest('textarea, select, [contenteditable], .cm-editor')) return true;
  const input = target.closest('input');
  return !!input && !['range', 'checkbox', 'radio', 'button'].includes(input.type);
}

/**
 * "Is this editor the one being used?" Keys only work for an editor while it is on
 * screen, no dialog is open, and the mouse is over it or something inside it has focus.
 */
export function trackActive(el) {
  let inside = false;
  el.addEventListener('pointerenter', () => { inside = true; });
  el.addEventListener('pointerleave', () => { inside = false; });
  // (never while the game screen has the keyboard: Z, X, A and S are its buttons)
  return () => !el.hidden && el.isConnected && !document.querySelector('.backdrop') && document.activeElement?.id !== 'screen'
    && (inside || (el.contains(document.activeElement) && document.activeElement !== document.body));
}

// The usual "piano on a computer keyboard": the home row is the white keys, the row above the black ones.
export const KEY_NOTES = { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12 };
const KEY_LABELS = Object.fromEntries(Object.entries(KEY_NOTES).map(([code, n]) => [n, code.slice(3)]));

/**
 * An on-screen piano, two octaves wide. opts: { octave(): the octave of the left-most C,
 * down(midi), up(midi) }. Returns { el, refresh(), light(midi, on) }.
 */
export function createPiano(opts) {
  const el = h('div.mk-piano', { title: 'Click or drag across the keys to hear the instrument' });
  const keys = new Map();
  let held = null;
  const release = () => { if (held !== null) { opts.up(held); light(held, false); held = null; } };
  const press = (m) => { if (m === held) return; release(); held = m; light(m, true); opts.down(m); };
  function light(m, on) { keys.get(m)?.classList.toggle('down', on); }
  function refresh() {
    keys.clear();
    const base = (opts.octave() + 1) * 12, kids = [];
    let white = 0;
    const whites = 15;       // two octaves and the C on top
    for (let m = base; m <= base + 24; m++) {
      const black = isBlack(m), letter = KEY_LABELS[m - base];
      const key = h(`div.mk-key${black ? '.black' : ''}`, {
        style: { left: black ? `calc(${white / whites * 100}% - ${100 / whites * 0.3}%)` : `${white / whites * 100}%`, width: `${100 / whites * (black ? 0.6 : 1)}%` },
        onpointerdown: (e) => { e.preventDefault(); press(m); },
        onpointerenter: (e) => { if (e.buttons & 1) press(m); },
      }, h('span.mk-name', {}, m % 12 === 0 ? midiName(m) : ''), letter ? h('span.mk-letter', {}, letter) : null);
      keys.set(m, key);
      kids.push(key);
      if (!black) white++;
    }
    el.replaceChildren(...kids);
  }
  el.addEventListener('pointerup', release);
  el.addEventListener('pointerleave', release);
  el.addEventListener('pointercancel', release);
  refresh();
  return { el, refresh, light };
}

/**
 * One undo step per gesture: call start() on every small change (each slider tick, each
 * typed letter) and end() when the gesture is over; only the first start() saves a snapshot.
 */
export function gesture(mark) {
  let open = false;
  return { start() { if (!open) { mark(); open = true; } }, end() { open = false; } };
}

/** A labelled slider row. set(value) is called while dragging; one undo step per drag. */
export function slider(label, title, min, max, value, mark, set, show = (v) => v) {
  const g = gesture(mark);
  const out = h('span.mk-val', {}, String(show(value)));
  const input = h('input', {
    type: 'range', min, max, step: 1, value, title,
    oninput: () => { g.start(); set(+input.value); out.textContent = show(+input.value); },
    onchange: () => g.end(),
  });
  return h('label.mk-slider', { title }, h('span.mk-label', {}, label), input, out);
}
