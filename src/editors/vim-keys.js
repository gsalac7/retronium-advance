// =====================================================================
//  vim-keys.js: one switch for Vim keys in every code box
// ---------------------------------------------------------------------
//  The Code tab, the demo boxes in the Guide and the build-along
//  lessons all ask this file whether Vim keys are on. Switch it in
//  Settings > Fonts (or with the VIM button under the code editor) and
//  every box that is open changes at once.
//
//  The small boxes use a CodeMirror "compartment": a slot in an
//  editor's set-up that can be swapped while it is running, so nothing
//  you typed and no undo history is lost.
// =====================================================================

import { Compartment, vim } from '../../vendor/codemirror.js';

const KEY = 'rna.vim';
let on = false;
try { on = localStorage.getItem(KEY) === 'on'; } catch { /* no storage: off */ }

const slot = new Compartment();
const views = new Set();        // the small boxes that are open
const listeners = new Set();    // (on) => void

/** Are Vim keys on? */
export const vimKeysOn = () => on;

/** What to put FIRST in an editor's extensions (Vim must see keys before the ordinary shortcuts). */
export const vimKeys = () => slot.of(on ? vim() : []);

/** Tell us about a small box so it follows the switch. */
export function followVimKeys(view) { views.add(view); return view; }

/** Be told when the switch changes. */
export function onVimKeys(fn) { listeners.add(fn); }

/** Switch Vim keys on or off, everywhere. */
export function setVimKeys(next) {
  next = !!next;
  if (next === on) return;
  on = next;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not kept */ }
  for (const view of views) {
    if (!view.dom.isConnected) { views.delete(view); continue; }   // its page was closed
    view.dispatch({ effects: slot.reconfigure(on ? vim() : []) });
  }
  for (const fn of listeners) fn(on);
}
