// =====================================================================
//  code.js: the CODE tab, a multi-file code editor
// ---------------------------------------------------------------------
//  A project's code is many small files instead of one long one:
//  main.js starts the game and imports the rest (see modules.js).
//  Open files sit in a row of tabs. Each open file keeps its own
//  cursor, scroll position and undo history.
//
//  The typing surface is CodeMirror 6, loaded from vendor/codemirror.js
//  (one pre-built file: see tools/codemirror-entry.js). It gives us
//  syntax colours, bracket matching, search (Ctrl+F) and autocomplete;
//  code-hints.js adds the console's own functions to the hints.
//
//  Vim keys are optional (the VIM button under the editor, or Settings).
//  In Vim mode :w saves and :run runs the game.
//
//  While the game runs, edits reach it live (the app does that; see
//  "live editing" in app.js). Two things here help: saving (Ctrl+S, :w)
//  applies the edit at once, and holding Alt while dragging sideways on
//  a number, or scrolling over it, changes the number as you watch.
// =====================================================================

import {
  EditorView, EditorState, StateEffect, StateField, Decoration, Prec, keymap,
  basicSetup, indentWithTab, javascript, HighlightStyle, syntaxHighlighting, indentUnit, tags as t, vim,
} from '../../vendor/codemirror.js';
import { vimKeysOn, setVimKeys, onVimKeys, followVimKeys } from './vim-keys.js';
import { createMinimap } from './minimap.js';
import { codeHints } from './code-hints.js';
import { h } from './shared.js';

// ---------- syntax colours (CSS variables from css/app.css) ----------
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword], color: 'var(--syn-keyword)' },
  { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--syn-string)' },
  { tag: [t.number, t.bool, t.null], color: 'var(--syn-number)' },
  { tag: [t.lineComment, t.blockComment], color: 'var(--syn-comment)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--syn-function)' },
  { tag: [t.definition(t.variableName), t.definition(t.function(t.variableName))], color: 'var(--syn-def)' },
  { tag: t.propertyName, color: 'var(--syn-property)' },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: 'var(--syn-punct)' },
]);

const theme = EditorView.theme({
  '&': { height: '100%', color: 'var(--code-ink)', backgroundColor: 'var(--code-bg)', fontSize: '13.5px' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.55' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '10px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '.cm-gutters': { backgroundColor: 'var(--code-bg)', color: 'var(--ink-faint)', borderRight: '1px solid var(--line)' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--accent) 7%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'color-mix(in srgb, var(--accent) 12%, transparent)', color: 'var(--ink)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
    { backgroundColor: 'var(--accent-soft) !important' },
  '.cm-matchingBracket': { backgroundColor: 'var(--panel-3)', outline: '1px solid var(--line-strong)' },
  '.cm-fat-cursor': { background: 'var(--accent) !important', color: 'var(--accent-ink) !important' },
  '&:not(.cm-focused) .cm-fat-cursor': { background: 'none !important', outline: '1px solid var(--accent)' },
  '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--ink)', fontFamily: 'var(--mono)' },
  '.cm-panels-bottom': { borderTop: '1px solid var(--line-strong)' },
  '.cm-vim-panel': { padding: '2px 10px' },
  '.cm-vim-panel input': { color: 'var(--ink)', fontFamily: 'var(--mono)' },
  '.cm-error-line': { backgroundColor: 'color-mix(in srgb, var(--danger) 28%, transparent)' },
  '.cm-panels': { backgroundColor: 'var(--panel)', color: 'var(--ink)' },
  '.cm-panels-bottom': { borderTop: '1px solid var(--line)' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', color: 'var(--ink)', border: '1px solid var(--line-strong)', borderRadius: '6px', boxShadow: 'var(--shadow)' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' },
  '.cm-tooltip-autocomplete > ul': { fontFamily: 'var(--mono)' },
  '.cm-completionDetail': { color: 'var(--ink-faint)', fontStyle: 'normal', marginLeft: '6px' },
  '.cm-tooltip.cm-completionInfo, .cm-tooltip-hover': { padding: '0' },
  '.cm-api-guide': { maxWidth: '420px', padding: '8px 10px', fontFamily: 'var(--sans)', fontSize: '13px', lineHeight: '1.4', whiteSpace: 'normal' },
  '.cm-api-guide .sig': { color: 'var(--syn-punct)', marginBottom: '4px', fontFamily: 'var(--mono)' },
  '.cm-api-guide .fn, .cm-arg-helper .fn': { color: 'var(--syn-function)', fontWeight: '600' },
  '.cm-api-guide .cur': { color: 'var(--accent)' },
  '.cm-api-guide .ex': { marginTop: '6px', backgroundColor: 'var(--code-bg)', padding: '3px 6px', fontFamily: 'var(--mono)', fontSize: '12px', borderRadius: '4px', whiteSpace: 'pre-wrap' },
  '.cm-api-guide .ex span': { color: 'var(--ink-faint)' },
  '.cm-arg-helper': { padding: '2px 8px', fontFamily: 'var(--mono)', fontSize: '12.5px', color: 'var(--syn-punct)' },
  '.cm-arg-helper b': { color: 'var(--accent)', textDecoration: 'underline' },
  '.cm-searchMatch': { backgroundColor: 'color-mix(in srgb, var(--gold) 35%, transparent)' },
  '.cm-foldPlaceholder': { backgroundColor: 'var(--panel-2)', color: 'var(--ink-soft)', border: 'none' },
});

// ---------- the red line where the game crashed ----------
const setErrorLine = StateEffect.define();
const errorLineField = StateField.define({
  create: () => Decoration.none,
  update(deco, tr) {
    deco = deco.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(setErrorLine)) continue;
      if (e.value == null || e.value > tr.state.doc.lines) deco = Decoration.none;
      else deco = Decoration.set([Decoration.line({ class: 'cm-error-line' }).range(tr.state.doc.line(e.value).from)]);
    }
    return deco;
  },
  provide: (f) => EditorView.decorations.from(f),
});

// (the Guide's demo boxes wear the same colours: see src/editors/guide.js)
export { highlight as codeHighlight, theme as codeTheme };

// ---------- Alt + drag (or Alt + scroll) on a number changes it ----------
// With live editing the running game follows along, so tuning a speed or a colour is a
// matter of dragging until it feels right. Whole numbers move by 1, decimals by their
// last digit (0.25 moves by 0.01); hold Shift as well for steps ten times bigger.
function numberAt(view, x, y) {
  const pos = view.posAtCoords({ x, y });
  if (pos === null) return null;
  const line = view.state.doc.lineAt(pos);
  const re = /\d+(?:\.\d+)?|\.\d+/g;
  for (let m; (m = re.exec(line.text));) {
    const from = m.index, to = from + m[0].length;
    if (pos - line.from < from || pos - line.from > to) continue;
    const before = line.text[from - 1] || '';
    if (/[\w$.#]/.test(before) || /[\w$]/.test(line.text[to] || '')) return null;      // part of a name (x2) or 0xff
    // a minus sign counts as part of the number only where it cannot be a subtraction
    const lead = line.text.slice(0, from).trimEnd();
    const negative = lead.endsWith('-') && (lead.length === 1 || /[(\[{,=:;+\-*/%<>&|!?]\s*$/.test(lead.slice(0, -1)) || /\breturn\s*$/.test(lead.slice(0, -1)));
    const start = negative ? line.from + lead.length - 1 : line.from + from;
    const decimals = (m[0].split('.')[1] || '').length;
    return { from: start, to: line.from + to, value: (negative ? -1 : 1) * parseFloat(m[0]), decimals, canBeNegative: negative || !lead.endsWith('-') };
  }
  return null;
}

function tweakNumbers(onTweak) {
  let last = 0;
  const write = (view, n, value) => {
    if (value < 0 && !n.canBeNegative) value = 0;
    const text = value.toFixed(n.decimals);
    view.dispatch({ changes: { from: n.from, to: n.to, insert: text }, userEvent: 'input.tweak' });
    n.to = n.from + text.length;
    n.value = value;
    // straight to the running game, but not more than about 30 times a second
    const now = performance.now();
    if (now - last > 33) { last = now; onTweak(); }
  };
  const step = (n, e) => (n.decimals ? 10 ** -n.decimals : 1) * (e.shiftKey ? 10 : 1);
  return EditorView.domEventHandlers({
    mousedown(e, view) {
      if (!e.altKey || e.button !== 0) return false;
      const n = numberAt(view, e.clientX, e.clientY);
      if (!n) return false;
      e.preventDefault();
      const x0 = e.clientX, v0 = n.value;
      document.body.style.cursor = 'ew-resize';
      const move = (ev) => { const v = v0 + Math.round((ev.clientX - x0) / 4) * step(n, ev); if (v.toFixed(n.decimals) !== n.value.toFixed(n.decimals)) write(view, n, v); };
      const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); document.body.style.cursor = ''; onTweak(); };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
      return true;
    },
    wheel(e, view) {
      if (!e.altKey || !e.deltaY) return false;
      const n = numberAt(view, e.clientX, e.clientY);
      if (!n) return false;
      e.preventDefault();
      write(view, n, n.value + (e.deltaY < 0 ? 1 : -1) * step(n, e));
      return true;
    },
  });
}

export function createCodeEditor(app) {
  let vimOn = vimKeysOn();

  const tabsEl = h('div.file-tabs');
  const host = h('div.code-host');
  const foot = h('div.code-foot');
  const el = h('div.ed-code', {}, tabsEl, host, foot);

  let open = [];              // names of files with a tab
  let current = null;         // the file being shown
  const states = new Map();   // file name -> its EditorState (cursor + undo history live in there)
  let error = null;           // { file, line, message } from the last crash
  let loading = false;

  const fileOf = (name) => app.cart.files.find((f) => f.name === name);

  const extensions = (name) => [
    vimOn ? vim() : [],     // must come first so Vim sees keys before the ordinary shortcuts
    Prec.highest(keymap.of([
      { key: 'Mod-Enter', run: () => { app.run(); return true; } },
      { key: 'Mod-s', run: () => { app.saveNow(); app.liveNow?.(); return true; }, preventDefault: true },
    ])),
    basicSetup,
    keymap.of([indentWithTab]),
    indentUnit.of('  '),
    EditorState.tabSize.of(2),
    name.endsWith('.js') ? [javascript(), codeHints()] : [],
    syntaxHighlighting(highlight),
    theme,
    errorLineField,
    name.endsWith('.js') ? tweakNumbers(() => app.liveNow?.()) : [],
    EditorView.lineWrapping,
    EditorView.updateListener.of((u) => {
      if (u.selectionSet || u.docChanged) showFoot();
      if (u.docChanged || u.geometryChanged || u.viewportChanged) minimap?.refresh();
      if (!u.docChanged || loading) return;
      const f = fileOf(current);
      if (!f) return;
      f.code = u.state.doc.toString();
      if (error && error.file === current) { error = null; view.dispatch({ effects: setErrorLine.of(null) }); renderTabs(); showFoot(); }
      app.changed('code');
    }),
  ];

  const view = new EditorView({ parent: host, state: EditorState.create({ doc: '' }) });
  // Vim's own commands for the two things you do most: :w saves, :run plays
  followVimKeys(view, { write: () => { app.saveNow(); app.liveNow?.(); }, run: () => app.run() }, { follow: false });
  // the whole file in miniature, down the right-hand side (src/editors/minimap.js)
  const minimap = createMinimap(view, host, { on: app.settings?.minimap !== false });

  function stateFor(name) {
    if (!states.has(name)) states.set(name, EditorState.create({ doc: fileOf(name)?.code ?? '', extensions: extensions(name) }));
    return states.get(name);
  }

  function showFile(name, line) {
    if (!fileOf(name)) name = 'main.js';
    if (current && fileOf(current)) states.set(current, view.state);
    if (!open.includes(name)) open.push(name);
    current = name;
    loading = true;
    view.setState(stateFor(name));
    view.dispatch({ effects: setErrorLine.of(error && error.file === name ? error.line : null) });
    loading = false;
    if (line) {
      const doc = view.state.doc;
      const l = doc.line(Math.max(1, Math.min(line, doc.lines)));
      view.dispatch({ selection: { anchor: l.from }, effects: EditorView.scrollIntoView(l.from, { y: 'center' }) });
    }
    minimap.setError(error && error.file === name ? error.line : null);
    renderTabs();
    showFoot();
    app.fileShown?.(name);
  }

  function closeTab(name) {
    open = open.filter((n) => n !== name);
    if (!open.length) open = ['main.js'];
    if (current === name) { current = null; showFile(open[open.length - 1]); } else renderTabs();
  }

  function renderTabs() {
    tabsEl.replaceChildren(...open.map((name) => h(`div.ftab${name === current ? '.on' : ''}${error?.file === name ? '.err' : ''}`,
      { title: name, onclick: () => showFile(name) },
      name,
      open.length > 1 ? h('button', { title: 'Close this tab (the file stays in the project)', onclick: (e) => { e.stopPropagation(); closeTab(name); } }, '×') : null)));
  }

  function showFoot() {
    const pos = view.state.selection.main.head;
    const line = view.state.doc.lineAt(pos);
    foot.replaceChildren(
      h('span', {}, `${current}`),
      h('span', {}, `line ${line.number}, column ${pos - line.from + 1}`),
      error ? h('span.err', { title: error.live ? `The running game keeps its old code until this is fixed. ${error.message || ''}` : error.message || '', onclick: () => showFile(error.file || 'main.js', error.line) }, `${error.live ? 'Not live yet' : 'Stopped'}: ${error.file || ''}${error.line ? ` line ${error.line}` : ''}`) : h('span', {}, ''),
      h('span', { style: { marginLeft: 'auto' } }, vimOn ? 'Run: Ctrl/⌘ + Enter or :run · Save: :w' : 'Run: Ctrl/⌘ + Enter · Find: Ctrl/⌘ + F'),
      h(`button.btn.small${vimOn ? '.on' : ''}`, { title: 'Vim keys: move and edit the way the Vim editor does (Esc for commands, i to type). Click to switch on or off.', onclick: () => setVim(!vimOn) }, vimOn ? 'VIM on' : 'VIM'),
    );
  }

  /** Switch Vim keys on or off. Each file's editor is rebuilt (its undo history starts again). */
  let fromButton = false;
  function setVim(on) { fromButton = true; setVimKeys(on); fromButton = false; }
  onVimKeys((on) => {
    vimOn = on;
    const keep = current;
    const head = view.state.selection.main.head;
    if (keep && fileOf(keep)) fileOf(keep).code = view.state.doc.toString();
    states.clear();
    current = null;
    if (keep) showFile(keep);
    if (keep) view.dispatch({ selection: { anchor: Math.min(head, view.state.doc.length) } });
    // only take the keyboard when the VIM button under this editor was pressed, not the Settings tick box
    if (!fromButton) return;
    view.focus();
    app.toast(vimOn ? 'Vim keys on. Press i to type, Esc for commands, :w to save, :run to play.' : 'Vim keys off.');
  });

  return {
    el,
    setVim,
    /** Show or hide the minimap (Settings > Fonts). */
    setMinimap(on) { minimap.setOn(on); },
    get vim() { return vimOn; },
    show(ref) {
      if (ref?.file) showFile(ref.file, ref.line);
      else if (!current) showFile('main.js');
      view.requestMeasure();
      if (ref?.file) view.focus();
    },
    hide() {},
    load() {
      states.clear();
      open = ['main.js'];
      current = null;
      error = null;
      showFile('main.js');
    },
    // Ctrl+Z is handled by CodeMirror itself while it has the keyboard
    undo() {}, redo() {},

    get currentFile() { return current; },
    focus() { view.focus(); },

    /**
     * For "open:" links in the Guide: show `file` and select the first place `text` appears
     * (scrolled to the middle). Returns false if the text is not in the file.
     */
    reveal(file, text) {
      showFile(file);
      const at = text ? view.state.doc.toString().indexOf(text) : -1;
      if (at >= 0) view.dispatch({ selection: { anchor: at, head: at + text.length }, effects: EditorView.scrollIntoView(at, { y: 'center' }) });
      view.focus();
      return at >= 0 || !text;
    },

    /** The project's file list changed (a file was added, renamed or deleted). */
    filesChanged(renamed) {
      if (renamed) {
        const [from, to] = renamed;
        if (states.has(from)) { states.set(to, states.get(from)); states.delete(from); }
        open = open.map((n) => (n === from ? to : n));
        if (current === from) current = to;
      }
      open = open.filter((n) => fileOf(n));
      for (const n of [...states.keys()]) if (!fileOf(n)) states.delete(n);
      if (!open.length) open = ['main.js'];
      if (!fileOf(current)) { current = null; showFile(open[open.length - 1]); } else { renderTabs(); showFoot(); }
    },

    /** Live editing could not use the code as it is now: mark the line, more quietly than a crash. null clears it. */
    setLiveError(err) {
      if (!err && !error?.live) return;       // never wipe out a real crash report
      this.setError(err);
      if (error) { error.live = true; showFoot(); }
    },

    /** Show where the game crashed (or clear it with null). */
    setError(err) {
      error = err && (err.file || err.line) ? { file: err.file || 'main.js', line: err.line, message: err.message } : null;
      if (current) view.dispatch({ effects: setErrorLine.of(error && error.file === current ? error.line : null) });
      minimap.setError(error && error.file === current ? error.line : null);
      renderTabs();
      showFoot();
    },
  };
}
