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
//
//  Vim's ":w" and ":run" are shared by every box, so each box says
//  what they mean for it when it signs up (followVimKeys). The Code tab
//  saves and plays your project; a Guide demo runs the demo.
// =====================================================================

import { Compartment, vim, Vim } from '../../vendor/codemirror.js';

const KEY = 'rna.vim';
let on = false;
try { on = localStorage.getItem(KEY) === 'on'; } catch { /* no storage: off */ }

const slot = new Compartment();
const views = new Set();        // the small boxes that are open
const listeners = new Set();    // (on) => void
const commands = new WeakMap(); // view -> { write, run }: what :w and :run do in that box

// cm.cm6 is the CodeMirror view the command was typed in
const exIn = (cm, name) => commands.get(cm?.cm6)?.[name]?.();
Vim.defineEx('write', 'w', (cm) => exIn(cm, 'write'));
Vim.defineEx('run', 'run', (cm) => exIn(cm, 'run'));

/** Are Vim keys on? */
export const vimKeysOn = () => on;

/** What to put FIRST in an editor's extensions (Vim must see keys before the ordinary shortcuts). */
export const vimKeys = () => slot.of(on ? vim() : []);

/**
 * Tell us about a box so it follows the switch. `cmds` says what :w and :run do in it
 * ({ write, run }; leave one out and that command does nothing there).
 * Pass `follow: false` for an editor that rebuilds its own state (the Code tab).
 */
export function followVimKeys(view, cmds = {}, { follow = true } = {}) {
  if (follow) views.add(view);
  commands.set(view, cmds);
  return view;
}

/** A box is closing: stop holding on to it. */
export function unfollowVimKeys(view) { views.delete(view); commands.delete(view); }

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
