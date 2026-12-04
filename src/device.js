// =====================================================================
//  device.js: the frame the game screen sits in
// ---------------------------------------------------------------------
//  This console is played with a keyboard, a gamepad or a mouse, so the
//  screen is not dressed up as one particular machine. It sits in a
//  plain monitor frame with a strip underneath that shows what the game
//  is being told right now:
//
//    * three chips, KEYS / PAD / MOUSE: the one used last is lit;
//    * a light for each of the ten buttons, lit while it is held by
//      any device. The lights are buttons too: click or tap one to
//      press it, which is handy on a touch screen or to test a game.
//
//    const device = createDevice({ input, canvas, onRun, onStop });
//    somewhere.append(device.el);
//    device.setRunning(true);      // the power light
//    device.setShell('plum');      // the frame's colour, one of device.SHELLS
//    device.setFilter('crt');      // one of device.FILTERS
//
//  The look is in css/device.css.
// =====================================================================

/** Frame colours: [name, a colour to show on a picker button]. The first is the default. */
export const SHELLS = [
  ['slate', '#3b3f58'], ['teal', '#39ad9f'], ['cherry', '#d8424f'], ['plum', '#7a4bb0'], ['lemon', '#f7cf3a'],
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

  const chips = Object.fromEntries([['keys', 'KEYS'], ['pad', 'PAD'], ['mouse', 'MOUSE']].map(([k, label]) =>
    [k, el('span', 'chip', { 'data-device': k, title: { keys: 'Keyboard: arrows, Z, X, A, S, Enter, Shift', pad: 'A gamepad: press any button on it to connect', mouse: 'Mouse or touch on the game screen' }[k] }, [label])]));
  const lights = el('div', 'lights', {}, [
    button('light arrow', 'left', 'Left', '\u25C0'), button('light arrow', 'up', 'Up', '\u25B2'),
    button('light arrow', 'down', 'Down', '\u25BC'), button('light arrow', 'right', 'Right', '\u25B6'),
    el('span', 'gap'),
    button('light', 'a', 'A', 'A'), button('light', 'b', 'B', 'B'), button('light', 'l', 'L', 'L'), button('light', 'r', 'R', 'R'),
    el('span', 'gap'),
    button('light wide', 'select', 'Select', 'SEL'), button('light wide', 'start', 'Start', 'START'),
  ]);
  const root = el('div', 'device', { 'data-shell': SHELLS[0][0] }, [
    el('div', 'frame-top', {}, [power, el('span', 'brand', {}, ['RETRONIUM ', el('span', '', {}, ['advance'])]), el('span', 'bezel-label', {}, ['240 \u00D7 160'])]),
    screenWrap,
    el('div', 'input-bar', {}, [el('div', 'chips', {}, Object.values(chips)), lights]),
  ]);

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
    // which device spoke last: the mouse wins only while it is actually over the screen
    const who = input.pointerUsed && input.live?.inside ? 'mouse' : input.device === 'pad' ? 'pad' : 'keys';
    for (const [k, chip] of Object.entries(chips)) if ((k === who) !== chip.classList.contains('on')) chip.classList.toggle('on', k === who);
    const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
    if (!!pad !== chips.pad.classList.contains('here')) chips.pad.classList.toggle('here', !!pad);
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
