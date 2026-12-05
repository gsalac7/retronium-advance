// =====================================================================
//  input.js: the joypad
// ---------------------------------------------------------------------
//  Ten buttons: a D-pad, A and B, the L and R shoulder buttons, START
//  and SELECT. Input is "latched" once per game tick: update() takes a
//  snapshot of what's held, and keeps the previous snapshot so btnp()
//  can tell "just pressed" from "held".
//
//  The keyboard, the on-screen buttons and USB/Bluetooth gamepads all
//  feed the same ten buttons. A second gamepad is player 2:
//  btn("left", 2). Inside, player 2's buttons are stored as "2:left".
//
//  There is also a pointer: the mouse (or a finger, which counts as the
//  left mouse button). attachPointer(canvas) listens to it, and it is
//  latched once per tick in the same way, so mbtnp() is true for exactly
//  one tick per click however short the click was.
//
//  A game that reads the mouse gets a second keyboard layout, the one
//  PC games use: one hand on W/A/S/D, the other on the mouse. W A S D
//  are then the D-pad (the arrows still work too) and L/R move from A/S
//  to Q/E. The runtime turns it on with setWasd(), see usesMouse().
// =====================================================================

export const BUTTONS = ['left', 'right', 'up', 'down', 'a', 'b', 'l', 'r', 'start', 'select'];

export const KEYMAP = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyZ: 'a', KeyX: 'b', KeyA: 'l', KeyS: 'r',
  Enter: 'start', ShiftLeft: 'select', ShiftRight: 'select',
};

// The layout for games that use the mouse: WASD walks, so L and R step aside to Q and E.
export const MOUSE_KEYMAP = {
  ...KEYMAP,
  KeyW: 'up', KeyA: 'left', KeyS: 'down', KeyD: 'right',
  KeyQ: 'l', KeyE: 'r',
};

// The console functions that read the mouse. A game whose code calls any of them is a "mouse game".
const MOUSE_CALL = /\b(mouse|mouseworld|mbtn|mbtnp|mbtnr|mwheel|cursor)\s*\(/;

/** Does this project's code read the mouse? `files` is [{ name, code }]. Only .js files count. */
export function usesMouse(files) {
  return (files || []).some((f) => /\.js$/.test(f.name) && MOUSE_CALL.test(String(f.code)));
}

// Button numbers in the browser's "standard" gamepad layout. Both the bottom/right
// face buttons and the left/top ones work as A/B, and the triggers double as L/R.
export const PAD = {
  a: [0, 3], b: [1, 2], l: [4, 6], r: [5, 7], select: [8], start: [9],
  up: [12], down: [13], left: [14], right: [15],
};

// A gamepad button counts as down when the browser says so, or (for analogue
// triggers, which some pads never report as "pressed") when it is squeezed past a third.
const padDown = (b) => !!b && (b.pressed || b.value > 0.35);

/** Which of the ten buttons one gamepad is holding, as a list of names. The left stick counts as the D-pad. */
export function padButtons(pad) {
  const out = [];
  if (!pad) return out;
  for (const [name, list] of Object.entries(PAD)) if (list.some((i) => padDown(pad.buttons[i]))) out.push(name);
  const add = (name) => { if (!out.includes(name)) out.push(name); };
  if (pad.axes[0] < -0.5) add('left');
  if (pad.axes[0] > 0.5) add('right');
  if (pad.axes[1] < -0.5) add('up');
  if (pad.axes[1] > 0.5) add('down');
  return out;
}

const livePads = () => [...(typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [])].filter(Boolean);

// Mouse buttons as games number them: 0 left, 1 right, 2 middle.
// (The browser numbers them left 0, middle 1, right 2: DOM_MOUSE swaps the last two.)
export const MOUSE_BUTTONS = ['left', 'right', 'middle'];
const DOM_MOUSE = [0, 2, 1];
const WHEEL_STEP = 50;   // pixels of scrolling that make one wheel step (a trackpad sends many small ones)

export function isEditable(el) {
  if (!el) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  return el.tagName === 'INPUT' && !['range', 'checkbox', 'button', 'file', 'color'].includes(el.type);
}

export class Input {
  constructor() {
    this.keys = new Set();    // buttons held on the keyboard
    this.codes = new Map();   // which key is giving which button (KeyA -> 'left'), so letting go of one key
                              // doesn't let go of a button another key is still holding
    this.wasd = false;        // the mouse layout (MOUSE_KEYMAP) is on
    this.virtual = new Set(); // held via on-screen buttons (or tests)
    this.tapped = new Set();  // pressed since the last tick, even if already let go (so quick taps count)
    this.cur = new Set();     // snapshot for this tick
    this.prev = new Set();    // snapshot for the previous tick
    this.enabled = false;     // only capture keys while a game has focus
    // What the player touched last: 'keys' or 'pad'. print("{A}") uses it.
    this.device = 'keys';
    this.padName = '';        // the connected gamepad's name, for the status line
    this.ignore = new Set();  // buttons to ignore until they're let go (see ignoreUntilReleased)
    this._startWas = false;   // for pads(): was START down at the last look?

    // ---- the pointer (mouse or finger) ----
    this.playing = false;     // set by the runtime: a game is running (so right-click and the wheel belong to it)
    this.canvas = null;
    this.live = { x: 0, y: 0, inside: false };   // where the pointer is right now
    this.mouse = { x: 0, y: 0, inside: false };  // snapshot for this tick
    this.mkeys = new Set();   // mouse buttons held right now (0 left, 1 right, 2 middle)
    this.mtapped = new Set(); // clicked since the last tick, even if already let go
    this.mcur = new Set();
    this.mprev = new Set();
    this.wheelAcc = 0;        // scrolling since the last tick, in steps (with fractions)
    this.wheel = 0;           // whole steps scrolled this tick: + is down/towards you, - is up/away
    this.hideCursor = false;  // the game asked to hide the system arrow (see cursor() in runtime.js)
    // True if the pointer was the last thing touched. Kept apart from `device` on purpose:
    // `device` picks the words for print("{A}"), and a nudge of the mouse must not change those.
    this.pointerUsed = false;
  }

  attach(target = window) {
    target.addEventListener('keydown', (e) => {
      const b = this.keymap[e.code];
      if (!b || !this.enabled || isEditable(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); // stop arrows from scrolling the page
      this.codes.set(e.code, b);
      this.keys.add(b);
      this.tapped.add(b);
      this.device = 'keys';
      this.pointerUsed = false;
    });
    target.addEventListener('keyup', (e) => {
      // look up what this key pressed when it went down: the layout may have changed since
      if (!this.codes.has(e.code)) return;
      this.codes.delete(e.code);
      this._heldFromCodes();
    });
    target.addEventListener('blur', () => this.releaseKeys());
  }

  /** The keyboard layout in use: KEYMAP, or MOUSE_KEYMAP for a game that reads the mouse. */
  get keymap() { return this.wasd ? MOUSE_KEYMAP : KEYMAP; }

  /** Turn the mouse layout (WASD moves, Q/E are L/R) on or off. */
  setWasd(on) {
    if (this.wasd === !!on) return;
    this.wasd = !!on;
    this.releaseKeys();   // a key held across the switch would mean something else now
  }

  /** Forget every key held on the keyboard (the window lost focus, say). */
  releaseKeys() { this.codes.clear(); this.keys.clear(); }

  _heldFromCodes() { this.keys = new Set(this.codes.values()); }

  press(b) { this.virtual.add(b); }
  release(b) { this.virtual.delete(b); }

  reset() {
    this.releaseKeys(); this.virtual.clear(); this.tapped.clear(); this.cur.clear(); this.prev.clear();
    // (this.ignore is left alone: the shell sets it just before or after starting a game)
    this.mkeys.clear(); this.mtapped.clear(); this.mcur.clear(); this.mprev.clear();
    this.wheelAcc = 0; this.wheel = 0;
    this.mouse = { ...this.live };
    this.setCursorHidden(false);
  }

  /** Pretend a button isn't held until the player lets go of it. When START on a
   *  gamepad starts the game, the game shouldn't also see that same press. */
  ignoreUntilReleased(b) { this.ignore.add(normalize(b)); }

  /**
   * For the shell (not for games): a look at the gamepads right now, without waiting for a tick.
   *   any           some button on some gamepad is down (enough to wake the sound, say)
   *   held          names of the ten buttons player 1's gamepad is holding
   *   start         START is down
   *   startPressed  START went down since the last time pads() was called
   */
  pads() {
    const pads = livePads();
    const held = padButtons(pads[0]);
    const start = held.includes('start');
    const startPressed = start && !this._startWas;
    this._startWas = start;
    return { any: pads.some((p) => p.buttons.some(padDown)), held, start, startPressed };
  }

  // ---- the pointer ----

  /**
   * Listen to the mouse and to fingers on the game screen. Call once with the <canvas>.
   * Positions are in screen pixels (0-239 across, 0-159 down) however big the canvas is shown.
   */
  attachPointer(canvas) {
    if (!canvas || !canvas.addEventListener) return;   // no real page (tests, node)
    this.canvas = canvas;
    const place = (e) => {
      const p = pointerToScreen(canvas, e.clientX, e.clientY);
      this.live = { x: p.x, y: p.y, inside: p.inside };
      this.pointerUsed = true;
    };
    // a finger has no buttons: touching is the left button
    const which = (e) => (e.pointerType === 'touch' ? 0 : DOM_MOUSE[e.button]);

    canvas.addEventListener('pointermove', place);
    canvas.addEventListener('pointerdown', (e) => {
      place(e);
      const b = which(e);
      if (b === undefined) return;                 // extra buttons (back, forward) are not ours
      this.mkeys.add(b);
      this.mtapped.add(b);
      // keep hearing about this pointer if it is dragged off the screen with the button down
      try { canvas.setPointerCapture?.(e.pointerId); } catch { /* the pointer is already gone */ }
      if (b === 2 && this.playing) e.preventDefault();   // middle button: no auto-scroll compass over a game
    });
    canvas.addEventListener('pointerup', (e) => {
      place(e);
      const b = which(e);
      if (b !== undefined) this.mkeys.delete(b);
      if (e.pointerType === 'touch') this.live.inside = false;   // the finger was lifted: nothing is over the screen
    });
    canvas.addEventListener('pointercancel', () => { this.mkeys.clear(); this.live.inside = false; });
    canvas.addEventListener('pointerleave', (e) => {
      // with a button held the pointer is "captured" and moves keep coming, so only believe this when nothing is held
      if (!this.mkeys.size || e.pointerType === 'touch') this.live.inside = false;
    });
    canvas.addEventListener('blur', () => this.mkeys.clear());
    canvas.addEventListener('wheel', (e) => {
      if (!this.playing) return;                   // no game: let the page scroll as usual
      e.preventDefault();
      const d = e.deltaY || e.deltaX;
      this.wheelAcc += e.deltaMode === 1 ? d / 3 : e.deltaMode === 2 ? d : d / WHEEL_STEP;
      this.pointerUsed = true;
    }, { passive: false });
    // While a game runs, the right button is the game's, and a finger dragged across the
    // screen moves the pointer rather than scrolling the page.
    canvas.addEventListener('contextmenu', (e) => { if (this.playing) e.preventDefault(); });
    canvas.addEventListener('touchmove', (e) => { if (this.playing) e.preventDefault(); }, { passive: false });
  }

  /** The runtime says when a game starts and stops. */
  setPlaying(on) { this.playing = !!on; this._showCursor(); }
  /** Hide (or show again) the system arrow over the game screen while a game runs. */
  setCursorHidden(hide) { this.hideCursor = !!hide; this._showCursor(); }
  _showCursor() { if (this.canvas?.style) this.canvas.style.cursor = this.playing && this.hideCursor ? 'none' : ''; }

  /** Called once per game tick, before update(). */
  update() {
    this.prev = this.cur;
    const now = new Set([...this.keys, ...this.virtual, ...this.tapped]);
    this.tapped.clear();
    const live = livePads().slice(0, 2);
    this.padName = live[0]?.id || '';
    live.forEach((pad, n) => {
      for (const name of padButtons(pad)) {
        now.add(n === 0 ? name : `2:${name}`);
        if (n === 0) { this.device = 'pad'; this.pointerUsed = false; }
      }
    });
    for (const b of this.ignore) {
      if (now.has(b)) now.delete(b);
      else this.ignore.delete(b);
    }
    this.cur = now;

    // the pointer, latched the same way
    this.mprev = this.mcur;
    this.mcur = new Set([...this.mkeys, ...this.mtapped]);
    this.mtapped.clear();
    this.mouse = { ...this.live };
    this.wheel = Math.trunc(this.wheelAcc);   // whole steps now; the leftover fraction waits for next tick
    this.wheelAcc -= this.wheel;
  }

  btn(b, player = 1) { return this.cur.has(normalize(b, player)); }
  btnp(b, player = 1) { const n = normalize(b, player); return this.cur.has(n) && !this.prev.has(n); }
  /** True on the tick a button is let go. */
  btnr(b, player = 1) { const n = normalize(b, player); return !this.cur.has(n) && this.prev.has(n); }

  mbtn(n = 0) { return this.mcur.has(mouseButton(n)); }
  mbtnp(n = 0) { const b = mouseButton(n); return this.mcur.has(b) && !this.mprev.has(b); }
  mbtnr(n = 0) { const b = mouseButton(n); return !this.mcur.has(b) && this.mprev.has(b); }
}

function mouseButton(n) {
  const i = typeof n === 'string' ? MOUSE_BUTTONS.indexOf(n.toLowerCase()) : n;
  if (i !== 0 && i !== 1 && i !== 2) {
    throw new Error(`Unknown mouse button ${JSON.stringify(n)}. Use 0 or "left", 1 or "right", 2 or "middle"`);
  }
  return i;
}

/**
 * Turn a place in the browser window into a pixel of the game screen.
 * The canvas is stretched by CSS, and in full screen it may be "letterboxed": the picture
 * keeps its 3:2 shape inside a box of another shape (object-fit: contain), with bars beside it.
 * x and y are kept on the screen (0 to width-1, 0 to height-1); `inside` says if the pointer really is.
 */
export function pointerToScreen(canvas, clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const w = canvas.width || 1, h = canvas.height || 1;
  let left = r.left, top = r.top, sx = r.width / w, sy = r.height / h;
  const fit = typeof getComputedStyle === 'function' ? getComputedStyle(canvas).objectFit : '';
  if (fit === 'contain' || fit === 'scale-down') {
    sx = sy = Math.min(sx, sy);
    left += (r.width - w * sx) / 2;
    top += (r.height - h * sy) / 2;
  }
  const fx = sx > 0 ? Math.floor((clientX - left) / sx) : -1;
  const fy = sy > 0 ? Math.floor((clientY - top) / sy) : -1;
  return {
    x: Math.min(w - 1, Math.max(0, fx)),
    y: Math.min(h - 1, Math.max(0, fy)),
    inside: fx >= 0 && fy >= 0 && fx < w && fy < h,
  };
}

function normalize(b, player = 1) {
  const name = typeof b === 'number' ? BUTTONS[b] : String(b).toLowerCase();
  if (!BUTTONS.includes(name)) {
    throw new Error(`Unknown button "${b}". Use one of: ${BUTTONS.join(', ')}`);
  }
  if (player !== 1 && player !== 2) throw new Error(`btn: player can be 1 or 2 (you gave ${JSON.stringify(player)})`);
  return player === 2 ? `2:${name}` : name;
}
