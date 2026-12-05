// =====================================================================
//  modules.js: lets a game be written as many files
// ---------------------------------------------------------------------
//  A project's code is a set of files: main.js plus whatever you add
//  (player.js, scenes/title.js, data/items.json ...). Files share things
//  with the normal JavaScript words:
//
//    // player.js
//    export const player = { x: 0, y: 0 };
//    export function movePlayer() { ... }
//
//    // main.js
//    import { player, movePlayer } from './player.js';
//
//  The console doesn't hand these files to the browser's own module
//  loader (that would need a web server for every game). Instead each
//  file is rewritten a little and run as a function:
//
//    import { a, b as c } from './x.js'   ->  let { a, b: c } = __require('./x.js')
//    export function f() {}               ->  function f() {}   (+ remembered as an export)
//    export const n = 1                   ->  const n = 1       (+ remembered as an export)
//
//  Every rewrite keeps the same number of lines, so when something
//  crashes, the line number in the error is the line in YOUR file.
//
//  A file runs the first time something imports it, and only once.
//  .json files can be imported too:  import items from './data/items.json'
//
//  Live editing (swap, further down) runs changed files again while the
//  game carries on; hot-reload.js decides what they keep.
// =====================================================================

import { instrument, hotSession } from './hot-reload.js';

const ID = '[A-Za-z_$][\\w$]*';

/** "scenes/../player.js" style paths -> "player.js". `from` is the importing file. */
export function resolvePath(from, spec) {
  if (!spec.startsWith('.')) return spec.replace(/^\/+/, '');
  const parts = from.split('/').slice(0, -1);
  for (const p of spec.split('/')) {
    if (p === '.' || p === '') continue;
    if (p === '..') parts.pop(); else parts.push(p);
  }
  return parts.join('/');
}

// Turn the inside of an import/export { ... } list into an object pattern.
const bindings = (list, sep) => list.split(',').map((s) => s.trim()).filter(Boolean)
  .map((s) => { const m = s.split(/\s+as\s+/); return m.length === 2 ? `${m[0]}${sep}${m[1]}` : s; }).join(', ');
// keep line numbers: put back the newlines a multi-line statement had
const pad = (original, replacement) => replacement + '\n'.repeat((original.match(/\n/g) || []).length);

/**
 * Rewrite one file. Returns { code, imports: [paths], exports: [names] }.
 * The result has exactly as many lines as the original.
 */
export function transform(source, file = 'main.js') {
  const imports = [];
  const hoisted = [];   // exported functions: available even before the file finishes running
  const late = [];      // exported const/let/class and renamed exports: set at the end
  const req = (spec) => { const p = resolvePath(file, spec); imports.push(p); return `__require(${JSON.stringify(p)}, ${JSON.stringify(file)})`; };

  let code = String(source);

  // import { a, b as c } from './x.js'  |  import d from './x.js'  |  import d, { a } from  |  import * as ns from
  code = code.replace(new RegExp(`^([ \\t]*)import\\s+([^'";]*?)\\s+from\\s*(['"])([^'"]+)\\3[ \\t]*;?`, 'gm'), (all, ind, what, _q, spec) => {
    const r = req(spec);
    const parts = [];
    let rest = what.trim();
    const brace = /\{([^}]*)\}/.exec(rest);
    if (brace) { parts.push(`{ ${bindings(brace[1], ': ')} }`); rest = rest.replace(brace[0], ''); }
    const star = /\*\s+as\s+([A-Za-z_$][\w$]*)/.exec(rest);
    if (star) { parts.push(star[1]); rest = rest.replace(star[0], ''); }
    const def = rest.replace(/,/g, '').trim();
    if (def) parts.push(`{ default: ${def} }`);
    if (!parts.length) return pad(all, `${ind}${r};`);
    // Each import is also filled in a second time once every file has finished loading (__late).
    // That is what lets two files import each other: whichever ran first saw the other
    // half-finished, and gets the real values on the second pass.
    const again = `__require(${JSON.stringify(resolvePath(file, spec))}, ${JSON.stringify(file)})`;
    return pad(all, ind + parts.map((p, i) => (p.startsWith('{')
      ? `let ${p} = ${i ? again : r}; __late(() => { (${p} = ${again}); });`
      : `const ${p} = ${i ? again : r};`)).join(' '));
  });
  // import './x.js'   (just run it)
  code = code.replace(/^([ \t]*)import\s*(['"])([^'"]+)\2[ \t]*;?/gm, (all, ind, _q, spec) => `${ind}${req(spec)};`);

  // export function f / export async function f / export function* f
  code = code.replace(new RegExp(`^([ \\t]*)export\\s+((?:async\\s+)?function\\s*\\*?\\s*)(${ID})`, 'gm'), (_all, ind, kw, name) => {
    hoisted.push(name);
    return `${ind}${kw}${name}`;
  });
  // export class C
  code = code.replace(new RegExp(`^([ \\t]*)export\\s+(class\\s+)(${ID})`, 'gm'), (_all, ind, kw, name) => {
    late.push([name, name]);
    return `${ind}${kw}${name}`;
  });
  // export const a = ..., export let b   (and lists: export const W = 15, H = 10;)
  code = code.replace(new RegExp(`^([ \\t]*)export\\s+(const|let|var)\\s+(${ID})`, 'gm'), (all, ind, kw, name, at, whole) => {
    for (const n of [name, ...namesAfter(whole, at + all.length)]) late.push([n, n]);
    return `${ind}${kw} ${name}`;
  });
  // export default <something>
  code = code.replace(/^([ \t]*)export\s+default\s+/gm, (_all, ind) => `${ind}__exports.default = `);
  // export { a, b as c }
  code = code.replace(/^([ \t]*)export\s*\{([^}]*)\}[ \t]*;?/gm, (all, ind, list) => {
    for (const s of list.split(',').map((x) => x.trim()).filter(Boolean)) {
      const m = s.split(/\s+as\s+/);
      late.push([m[1] || m[0], m[0]]);
    }
    return pad(all, ind);
  });

  // `export let x` can change later, so exports are "getters": they read the variable when asked.
  const getter = ([as, name]) => `Object.defineProperty(__exports, ${JSON.stringify(as)}, { get: () => ${name}, enumerable: true, configurable: true });`;
  const head = hoisted.map((n) => `__exports.${n} = ${n};`).join(' ');
  const tail = late.map(getter).join(' ');
  return { code, head, tail, imports, exports: [...hoisted, ...late.map((l) => l[0])] };
}

/**
 * The other names in a declaration list, read from just after the first name:
 * for `export const W = 15, H = 10;` it returns ['H']. Commas inside brackets,
 * strings and comments don't count. The list ends at a `;`, or at the end of a
 * line that doesn't finish with a comma.
 */
function namesAfter(code, i) {
  const names = [];
  let depth = 0, last = '';
  while (i < code.length) {
    const ch = code[i];
    if (ch === '"' || ch === "'" || ch === '`') {          // skip a string
      for (i++; i < code.length && code[i] !== ch; i++) if (code[i] === '\\') i++;
      i++; last = ch; continue;
    }
    if (ch === '/' && code[i + 1] === '/') { while (i < code.length && code[i] !== '\n') i++; continue; }
    if (ch === '/' && code[i + 1] === '*') { const e = code.indexOf('*/', i + 2); i = e < 0 ? code.length : e + 2; continue; }
    if ('([{'.includes(ch)) depth++;
    else if (')]}'.includes(ch)) { if (--depth < 0) break; }
    else if (depth <= 0 && ch === ';') break;
    else if (depth <= 0 && ch === '\n' && last !== ',' && last !== '=') break;
    else if (depth <= 0 && ch === ',') {
      const m = new RegExp(`^\\s*(${ID})\\s*(?=[=,;\\n]|$)`).exec(code.slice(i + 1, i + 200));
      if (m) names.push(m[1]);
    }
    if (!/\s/.test(ch)) last = ch;
    i++;
  }
  return names;
}

// How many lines the wrapper adds above the file's own first line.
// (The browser's `new Function` adds 2 for its "function anonymous(...) {" header; we add 2.)
export const HEADER_LINES = 4;

/**
 * Compile a whole project. `files` is [{ name, code }].
 * `api` is the console API object; every name in it becomes a plain word in every file.
 * Returns { run(entry), swap(changes), names(), source(name) }.
 *   run    executes the entry file and returns its { init, update, draw }
 *          (plain functions in the file, or exports).
 *   swap   live editing: loads changed files again while the game keeps its values (see below).
 * `live: true` prepares the files for swap() (see hot-reload.js); without it files run exactly
 * as written, which is what exported games and play.html do.
 * Throws errors carrying .file and .line when they can be worked out.
 */
export function compileProject(files, api, { live = false } = {}) {
  let sources = new Map(files.map((f) => [f.name, String(f.code)]));   // what is running: file name -> text
  let mods = new Map();          // file name -> { name, exports, entry, ... } for every file that has run
  let entryName = 'main.js';
  const compiled = new Map();    // file name -> { code, fn, t, decls }: unchanged files are not compiled twice
  const importsCache = new Map();
  const apiNames = Object.keys(api);

  // './player' works like './player.js'
  const resolve = (src, path) => (src.has(path) ? path : (!/\.\w+$/.test(path) && src.has(path + '.js') ? path + '.js' : null));

  function prepare(name, code) {
    const hit = compiled.get(name);
    if (hit && hit.code === code && hit.entry === (name === entryName)) return hit;
    const t = transform(code, name);
    const isEntry = name === entryName;
    // The file's code sits inside a block, so it may reuse API names (`let t = 0`) without errors.
    const body = (inner, extra) => `"use strict"; const { ${apiNames.join(', ')} } = __api;\n{ ${t.head}\n${inner}\n;${t.tail}${extra}`
      + (isEntry ? ' return { init: typeof init === "function" ? init : __exports.init, update: typeof update === "function" ? update : __exports.update, draw: typeof draw === "function" ? draw : __exports.draw };' : '')
      + `\n}\n//# sourceURL=${sourceName(name)}`;
    const make = (text) => new Function('__api', '__require', '__exports', '__late', '__keep', '__state', text);   // eslint-disable-line no-new-func
    const out = { code, t, entry: isEntry, fn: null, decls: null };
    if (live) {
      // the live-editing version of the file; if our rewriting broke it, quietly use the plain one
      try { const h = instrument(t.code); out.fn = make(body(h.code, h.tail)); out.decls = h.decls; } catch { out.fn = null; }
    }
    if (!out.fn) {
      try {
        out.fn = make(body(t.code, ''));
      } catch (e) {
        e.file = name;
        e.line = syntaxErrorLine(code);
        e.noStack = true;
        throw e;
      }
    }
    compiled.set(name, out);
    return out;
  }

  // Run `entry` and everything it imports. Files in `reuse` are not run again; `olds` are the
  // records from before a swap (their values are carried over by the hot session).
  function load(src, reuse, olds) {
    const cache = new Map(reuse);
    const late = [];        // import lines to fill in again once everything has loaded
    const fresh = [];
    const session = live ? hotSession() : null;

    function require(path, from) {
      const name = resolve(src, path);
      if (!name) {
        const near = [...src.keys()].find((n) => n.split('/').pop() === path.split('/').pop());
        const err = new Error(`${from || 'The game'} imports "${path}", but there is no file with that name.` + (near ? ` Did you mean "./${relative(from, near)}"?` : ''));
        err.file = from; err.noStack = true;
        throw err;
      }
      if (cache.has(name)) return cache.get(name).exports;
      const code = src.get(name);
      const mod = { name, exports: {} };
      cache.set(name, mod);
      fresh.push(name);
      if (name.endsWith('.json')) {
        try { mod.exports.default = JSON.parse(code); } catch (e) {
          const err = new Error(`${name} is not valid JSON: ${e.message}`);
          err.file = name; err.noStack = true;
          throw err;
        }
        return mod.exports;
      }
      const p = prepare(name, code);
      mod.decls = p.decls;
      const keep = p.decls ? session.keeper(mod, olds?.get(name)) : undefined;
      mod.entry = p.fn(api, require, mod.exports, (f) => late.push(f), keep, (s) => { mod.state = s; });
      return mod.exports;
    }

    try {
      require(entryName, null);
      for (const f of late) f();
      session?.commit();
    } catch (e) {
      session?.rollback();
      throw e;
    }
    const e = cache.get(entryName).entry || {};
    return { cache, fresh, replaced: session?.replaced || new Map(), fns: { init: e.init || null, update: e.update || null, draw: e.draw || null } };
  }

  // Which files does this one import? (Only reads the import lines; cached.)
  function importsOf(src, name) {
    if (!name.endsWith('.js')) return [];
    const code = src.get(name);
    let hit = importsCache.get(name);
    if (!hit || hit.code !== code) { hit = { code, list: transform(code, name).imports }; importsCache.set(name, hit); }
    // a path that no longer resolves (its file was renamed or deleted) is kept with .js on, so it still
    // matches the changed file's name and the importing file reloads and reports the missing file
    return hit.list.map((p) => resolve(src, p) || (/\.\w+$/.test(p) ? p : `${p}.js`));
  }

  return {
    run(entry = 'main.js') {
      if (!sources.has(entry)) {
        const err = new Error(`This project has no ${entry}. Every game starts from main.js.`);
        err.noStack = true;
        throw err;
      }
      entryName = entry;
      const r = load(sources, new Map(), null);
      mods = r.cache;
      return r.fns;
    },

    /**
     * Live editing. `changes` is a Map of file name -> new text (null = the file was deleted);
     * files not named, or named with the text they already have, count as unchanged.
     * The changed files and every file that imports them (directly or through others) run
     * again; all other files are left exactly as they are. What the reloaded files keep is
     * decided in hot-reload.js. Returns { fns, reloaded: [names], replaced: Map old -> new object }.
     * If anything goes wrong it throws, and the game is still running its old code.
     */
    swap(changes) {
      const next = new Map(sources);
      const dirty = new Set();
      for (const [name, code] of changes) {
        if (code === null || code === undefined) { if (next.delete(name)) dirty.add(name); continue; }
        if (next.get(name) !== String(code)) { next.set(name, String(code)); dirty.add(name); }
      }
      if (!dirty.size) return { fns: null, reloaded: [], replaced: new Map() };
      for (let grew = true; grew;) {
        grew = false;
        for (const name of next.keys()) {
          if (!dirty.has(name) && importsOf(next, name).some((p) => dirty.has(p))) { dirty.add(name); grew = true; }
        }
      }
      // a changed file nothing uses yet: remember its text, nothing to run
      if (!dirty.has(entryName)) { sources = next; return { fns: null, reloaded: [], replaced: new Map() }; }
      // compile first, so a typing mistake is found before any file runs
      for (const name of dirty) if (mods.has(name) && next.has(name) && name.endsWith('.js')) prepare(name, next.get(name));
      const r = load(next, [...mods].filter(([name]) => !dirty.has(name)), mods);
      sources = next;
      mods = r.cache;
      return { fns: r.fns, reloaded: r.fresh, replaced: r.replaced };
    },

    names: () => [...sources.keys()],
    source: (name) => sources.get(name),
  };
}

// Names for the browser's stack traces. A prefix keeps them apart from real files.
const PREFIX = 'cart:///';
const sourceName = (file) => PREFIX + file.split('/').map(encodeURIComponent).join('/');

function relative(from, to) {
  if (!from) return to;
  const a = from.split('/').slice(0, -1), b = to.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++;
  return '../'.repeat(a.length - i) + b.slice(i).join('/');
}

/**
 * Where did this error happen? Reads the browser's stack trace and returns
 * { file, line } in the project's own files, or {} if it can't tell.
 */
export function errorPlace(e) {
  if (e?.noStack || e?.line) return { file: e.file ?? null, line: e.line ?? null };
  const stack = String(e?.stack || '');
  // Chrome/Edge/Safari/Firefox all print "cart:///file.js:LINE:COL"
  const m = /cart:\/\/\/([^\s:)]+):(\d+):\d+/.exec(stack);
  if (!m) return { file: e?.file ?? null, line: null };
  const line = parseInt(m[2], 10) - HEADER_LINES;
  return { file: decodeURIComponent(m[1]), line: line > 0 ? line : null };
}

/**
 * The browser says "SyntaxError" but not where, when code is built from text.
 * It does report a line when the same code is loaded as a <script>, so we
 * load it that way once, wrapped in a function that is never called.
 * Returns the line number, or null when it can't tell (outside a browser).
 */
export function syntaxErrorLine(source) {
  // Browsers do report a line when the code is loaded as a <script>, so try that first.
  if (typeof document !== 'undefined' && typeof window !== 'undefined') {
    try {
      let line = null;
      const onErr = (ev) => { line = ev.lineno; ev.preventDefault(); ev.stopImmediatePropagation(); };
      window.addEventListener('error', onErr, true);
      const s = document.createElement('script');
      // wrapped in a function that is never called: we only want it parsed
      s.textContent = `(async function*(){\n${transform(source).code}\n})`;
      document.head.appendChild(s);
      s.remove();
      window.removeEventListener('error', onErr, true);
      if (line && line > 1) return line - 1;
    } catch { /* fall through to the slow way */ }
  }
  return null;
}
