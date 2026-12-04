// =====================================================================
//  player.js: just the console, no editors
// ---------------------------------------------------------------------
//  Used by play.html and by exported games. Give it a <canvas> and a
//  project and it runs the game, with on-screen buttons for phones.
// =====================================================================

import { Gfx } from './console/gfx.js';
import { Input } from './console/input.js';
import { Sound } from './console/sound.js';
import { Runtime } from './console/runtime.js';
import { fromJSON } from './cart.js';

/** Start a game. `json` is a saved project (the contents of a .rna.json file). */
export function startPlayer({ canvas, json, touch = null, onError = null }) {
  const cart = fromJSON(json);
  const gfx = new Gfx(canvas);
  const input = new Input();
  const sound = new Sound();
  input.attach(window);
  input.attachPointer(canvas);   // the mouse, and fingers on the screen itself
  input.enabled = true;
  const runtime = new Runtime({
    gfx, input, sound,
    onError: (e) => { console.error(`${e.file || 'main.js'}${e.line ? ':' + e.line : ''} ${e.message}`); onError?.(e); },
    onLog: (t) => console.log(t),
    live: false,      // a finished game: files run exactly as written, no live editing
  });
  // browsers only allow sound after the first key press or tap
  const wake = () => sound._ensure();
  window.addEventListener('keydown', wake, { once: true });
  window.addEventListener('pointerdown', wake, { once: true });
  if (touch) {
    for (const b of touch.querySelectorAll('[data-btn]')) {
      const name = b.dataset.btn;
      const down = (e) => { e.preventDefault(); input.press(name); input.device = 'pad'; };
      const up = (e) => { e.preventDefault(); input.release(name); };
      b.addEventListener('pointerdown', down);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointerleave', up);
      b.addEventListener('pointercancel', up);
    }
  }
  runtime.boot(cart);
  return { runtime, cart, gfx, input, sound, restart: () => runtime.boot(cart) };
}
