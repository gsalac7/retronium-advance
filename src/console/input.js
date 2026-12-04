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
// =====================================================================

export const BUTTONS = ['left', 'right', 'up', 'down', 'a', 'b', 'l', 'r', 'start', 'select'];

export const KEYMAP = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down',
  KeyZ: 'a', KeyX: 'b', KeyA: 'l', KeyS: 'r',
  Enter: 'start', ShiftLeft: 'select', ShiftRight: 'select',
};

// Button numbers in the browser's "standard" gamepad layout. Both the bottom/right
// face buttons and the left/top ones work as A/B, and the triggers double as L/R.
const PAD = {
  a: [0, 3], b: [1, 2], l: [4, 6], r: [5, 7], select: [8], start: [9],
  up: [12], down: [13], left: [14], right: [15],
};

export function isEditable(el) {
  if (!el) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  return el.tagName === 'INPUT' && !['range', 'checkbox', 'button', 'file', 'color'].includes(el.type);
}

export class Input {
  constructor() {
    this.keys = new Set();    // held on the keyboard
    this.virtual = new Set(); // held via on-screen buttons (or tests)
    this.tapped = new Set();  // pressed since the last tick, even if already let go (so quick taps count)
    this.cur = new Set();     // snapshot for this tick
    this.prev = new Set();    // snapshot for the previous tick
    this.enabled = false;     // only capture keys while a game has focus
    // What the player touched last: 'keys' or 'pad'. print("{A}") uses it.
    this.device = 'keys';
    this.padName = '';        // the connected gamepad's name, for the status line
  }

  attach(target = window) {
    target.addEventListener('keydown', (e) => {
      const b = KEYMAP[e.code];
      if (!b || !this.enabled || isEditable(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); // stop arrows from scrolling the page
      this.keys.add(b);
      this.tapped.add(b);
      this.device = 'keys';
    });
    target.addEventListener('keyup', (e) => {
      const b = KEYMAP[e.code];
      if (b) this.keys.delete(b);
    });
    target.addEventListener('blur', () => this.keys.clear());
  }

  press(b) { this.virtual.add(b); }
  release(b) { this.virtual.delete(b); }

  reset() {
    this.keys.clear(); this.virtual.clear(); this.tapped.clear(); this.cur.clear(); this.prev.clear();
  }

  /** Called once per game tick, before update(). */
  update() {
    this.prev = this.cur;
    const now = new Set([...this.keys, ...this.virtual, ...this.tapped]);
    this.tapped.clear();
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const live = [...pads].filter(Boolean).slice(0, 2);
    this.padName = live[0]?.id || '';
    live.forEach((pad, n) => {
      const add = (name) => { now.add(n === 0 ? name : `2:${name}`); if (n === 0) this.device = 'pad'; };
      for (const [name, list] of Object.entries(PAD)) if (list.some((i) => pad.buttons[i]?.pressed)) add(name);
      if (pad.axes[0] < -0.5) add('left');
      if (pad.axes[0] > 0.5) add('right');
      if (pad.axes[1] < -0.5) add('up');
      if (pad.axes[1] > 0.5) add('down');
    });
    this.cur = now;
  }

  btn(b, player = 1) { return this.cur.has(normalize(b, player)); }
  btnp(b, player = 1) { const n = normalize(b, player); return this.cur.has(n) && !this.prev.has(n); }
  /** True on the tick a button is let go. */
  btnr(b, player = 1) { const n = normalize(b, player); return !this.cur.has(n) && this.prev.has(n); }
}

function normalize(b, player = 1) {
  const name = typeof b === 'number' ? BUTTONS[b] : String(b).toLowerCase();
  if (!BUTTONS.includes(name)) {
    throw new Error(`Unknown button "${b}". Use one of: ${BUTTONS.join(', ')}`);
  }
  if (player !== 1 && player !== 2) throw new Error(`btn: player can be 1 or 2 (you gave ${JSON.stringify(player)})`);
  return player === 2 ? `2:${name}` : name;
}
