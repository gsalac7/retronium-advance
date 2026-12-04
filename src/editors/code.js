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
// =====================================================================

import {
  EditorView, EditorState, StateEffect, StateField, Decoration, Prec, keymap,
  basicSetup, indentWithTab, javascript, HighlightStyle, syntaxHighlighting, indentUnit, tags as t,
} from '../../vendor/codemirror.js';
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

export function createCodeEditor(app) {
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
    Prec.highest(keymap.of([
      { key: 'Mod-Enter', run: () => { app.run(); return true; } },
      { key: 'Mod-s', run: () => { app.saveNow(); return true; }, preventDefault: true },
    ])),
    basicSetup,
    keymap.of([indentWithTab]),
    indentUnit.of('  '),
    EditorState.tabSize.of(2),
    name.endsWith('.js') ? [javascript(), codeHints()] : [],
    syntaxHighlighting(highlight),
    theme,
    errorLineField,
    EditorView.lineWrapping,
    EditorView.updateListener.of((u) => {
      if (u.selectionSet || u.docChanged) showFoot();
      if (!u.docChanged || loading) return;
      const f = fileOf(current);
      if (!f) return;
      f.code = u.state.doc.toString();
      if (error && error.file === current) { error = null; view.dispatch({ effects: setErrorLine.of(null) }); renderTabs(); }
      app.changed('code');
    }),
  ];

  const view = new EditorView({ parent: host, state: EditorState.create({ doc: '' }) });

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
      error ? h('span.err', { onclick: () => showFile(error.file || 'main.js', error.line) }, `Stopped: ${error.file || ''}${error.line ? ` line ${error.line}` : ''}`) : h('span', {}, ''),
      h('span', { style: { marginLeft: 'auto' } }, 'Run: Ctrl/⌘ + Enter · Find: Ctrl/⌘ + F'),
    );
  }

  return {
    el,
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

    /** Show where the game crashed (or clear it with null). */
    setError(err) {
      error = err && (err.file || err.line) ? { file: err.file || 'main.js', line: err.line, message: err.message } : null;
      if (current) view.dispatch({ effects: setErrorLine.of(error && error.file === current ? error.line : null) });
      renderTabs();
      showFoot();
    },
  };
}
