// =====================================================================
//  device.js: the handheld the game screen sits in
// ---------------------------------------------------------------------
//  A fantasy console needs a console. This builds the little landscape
//  handheld: screen behind a dark glass bezel, L and R on the shoulders,
//  a D-pad, A and B, START and SELECT and a speaker grille. Every button
//  really works (mouse or touch), and lights up when the matching key or
//  gamepad button is held, so you can see what the game is being told.
//
//    const device = createDevice({ input, canvas, onRun, onStop });
//    somewhere.append(device.el);
//    device.setRunning(true);      // the power light
//    device.setShell('plum');      // one of device.SHELLS
//    device.setFilter('crt');      // one of device.FILTERS
//
//  The look is in css/device.css. Sizes follow the width of the place
//  the device is put in, so it fits a narrow or a wide column.
// =====================================================================

/** Shell colours: [name, a colour to show on a picker button]. The first is the default. */
export const SHELLS = [
  ['teal', '#39ad9f'], ['cherry', '#d8424f'], ['plum', '#7a4bb0'], ['lemon', '#f7cf3a'],
  ['lime', '#8fcf3e'], ['pearl', '#ddd8cc'], ['graphite', '#3c3849'], ['ice', 'rgba(120, 95, 200, 0.5)'],
];

/** Screen filters: [name, label]. "lcd" and "dmg" also need gfx.setFilter (done here if you pass gfx). */
export const FILTERS = [
  ['none', 'Sharp'], ['crt', 'TV scanlines'], ['lcd', 'Handheld LCD'], ['dmg', 'Pea green'],
];

const PAD_START = 9;   // START in the browser's "standard" gamepad layout

const el = (tag, cls, attrs = {}, kids = []) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const button = (cls, name, label, text = '') =>
  el('button', cls, { type: 'button', 'data-btn': name, 'aria-label': label, tabindex: '-1' }, text ? [text] : []);

/**
 * Build the handheld.
 *   input    the console's Input (press/release are called; keys, virtual and cur are read)
 *   canvas   the game's <canvas>; it is moved inside the device
 *   onRun    called when START (on screen or on a gamepad) or the power light is pressed while nothing runs
 *   onStop   called when the power light is pressed while a game runs
 *   gfx      optional: if given, setFilter() also tells the graphics chip
 */
export function createDevice({ input, canvas, onRun = () => {}, onStop = () => {}, gfx = null }) {
  let running = false;

  // ---- the parts ----
  const led = el('span', 'led');
  const power = el('button', 'power', { type: 'button', tabindex: '-1', title: 'Power: run the game, or stop it', 'aria-label': 'Power' },
    [led, el('span', 'power-word', {}, ['POWER'])]);
  const fx = el('div', 'screen-fx');
  const screenWrap = el('div', 'screen-wrap', { 'data-filter': 'none' });
  if (canvas) screenWrap.append(canvas);
  screenWrap.append(fx);

  const bezel = el('div', 'bezel', {}, [
    el('div', 'bezel-top', {}, [power, el('span', 'bezel-label', {}, ['16-BIT COLOR DISPLAY'])]),
    screenWrap,
    el('div', 'brand', {}, ['RETRONIUM', el('span', '', {}, ['advance'])]),
  ]);

  const dpad = el('div', 'dpad', {}, [
    button('up', 'up', 'Up'), button('left', 'left', 'Left'), el('div', 'center'),
    button('right', 'right', 'Right'), button('down', 'down', 'Down'),
  ]);
  const ab = el('div', 'ab', {}, [button('', 'b', 'B', 'B'), button('', 'a', 'A', 'A')]);
  const startsel = el('div', 'startsel', {}, [
    el('div', '', {}, [button('', 'select', 'Select'), el('span', '', {}, ['SELECT'])]),
    el('div', '', {}, [button('', 'start', 'Start'), el('span', '', {}, ['START'])]),
  ]);
  const speaker = el('div', 'speaker', { 'aria-hidden': 'true' }, Array.from({ length: 6 }, () => el('span')));

  const body = el('div', 'body', {}, [
    bezel,
    el('div', 'controls', {}, [dpad, el('div', 'middle', {}, [startsel, speaker]), ab]),
  ]);
  const shell = el('div', 'shell', {}, [
    button('shoulder l', 'l', 'L', 'L'), button('shoulder r', 'r', 'R', 'R'), body,
  ]);
  const root = el('div', 'device', { 'data-shell': SHELLS[0][0] }, [shell]);

  // ---- the buttons press the real joypad ----
  const buttons = [...root.querySelectorAll('[data-btn]')];
  for (const b of buttons) {
    const name = b.dataset.btn;
    let held = false;   // did THIS button press the joypad? (START with no game running calls onRun instead)
    const up = () => { if (held) { held = false; input.release(name); } };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();                       // keep the keyboard where it was (usually the game screen)
      try { b.setPointerCapture?.(e.pointerId); } catch { /* fine */ }   // a finger that slides off still lets go properly
      if (name === 'start' && !running) { onRun(); return; }
      held = true;
      input.press(name);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) b.addEventListener(type, up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());   // a long press on a phone
  }
  power.addEventListener('pointerdown', (e) => e.preventDefault());
  power.addEventListener('click', () => (running ? onStop() : onRun()));

  // ---- light up whatever is held, and let START on a gamepad switch the console on ----
  let padStartWasDown = false;
  function watch() {
    requestAnimationFrame(watch);
    if (!root.isConnected) return;
    for (const b of buttons) {
      const name = b.dataset.btn;
      // keys and on-screen presses are known straight away; the gamepad only once the game has read it
      const down = input.virtual.has(name) || input.keys.has(name) || (running && input.cur.has(name));
      if (down !== b.classList.contains('pressed')) b.classList.toggle('pressed', down);
    }
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    const startDown = !!pad?.buttons[PAD_START]?.pressed;
    if (startDown && !padStartWasDown && !running && !document.querySelector('.backdrop')) onRun();
    padStartWasDown = startDown;
  }
  requestAnimationFrame(watch);

  return {
    el: root,
    screenWrap,
    SHELLS,
    FILTERS,
    /** Glow the power light while a game runs. */
    setRunning(on) {
      running = !!on;
      root.classList.toggle('running', running);
    },
    /** Change the colour of the shell. Unknown names fall back to the first one. */
    setShell(name) {
      const known = SHELLS.some(([n]) => n === name) ? name : SHELLS[0][0];
      root.dataset.shell = known;
      return known;
    },
    /** Change the screen filter: the glass (CSS) here, the pixels in gfx if it was given. */
    setFilter(name) {
      const known = FILTERS.some(([n]) => n === name) ? name : 'none';
      screenWrap.dataset.filter = known;
      gfx?.setFilter(known);
      return known;
    },
  };
}
