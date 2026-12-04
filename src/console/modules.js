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
// =====================================================================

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
  // export const a = ..., export let b
  code = code.replace(new RegExp(`^([ \\t]*)export\\s+(const|let|var)\\s+(${ID})`, 'gm'), (_all, ind, kw, name) => {
    late.push([name, name]);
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

// How many lines the wrapper adds above the file's own first line.
// (The browser's `new Function` adds 2 for its "function anonymous(...) {" header; we add 2.)
export const HEADER_LINES = 4;

/**
 * Compile a whole project. `files` is [{ name, code }].
 * `api` is the console API object; every name in it becomes a plain word in every file.
 * Returns { run(entry) } where run executes the entry file and returns its
 * { init, update, draw } (plain functions in the file, or exports).
 * Throws errors carrying .file and .line when they can be worked out.
 */
export function compileProject(files, api) {
  const byName = new Map(files.map((f) => [f.name, f]));
  const cache = new Map();
  const apiNames = Object.keys(api);
  const running = [];
  const late = [];        // import lines to fill in again once everything has loaded

  function require(path, from) {
    if (cache.has(path)) return cache.get(path).exports;
    let file = byName.get(path);
    if (!file && !/\.\w+$/.test(path)) file = byName.get(path + '.js');   // './player' works like './player.js'
    if (!file) {
      const near = [...byName.keys()].find((n) => n.split('/').pop() === path.split('/').pop());
      const err = new Error(`${from || 'The game'} imports "${path}", but there is no file with that name.` + (near ? ` Did you mean "./${relative(from, near)}"?` : ''));
      err.file = from; err.noStack = true;
      throw err;
    }
    const mod = { exports: {} };
    cache.set(file.name, mod);
    cache.set(path, mod);
    if (file.name.endsWith('.json')) {
      try { mod.exports.default = JSON.parse(file.code); } catch (e) {
        const err = new Error(`${file.name} is not valid JSON: ${e.message}`);
        err.file = file.name; err.noStack = true;
        throw err;
      }
      return mod.exports;
    }
    const t = transform(file.code, file.name);
    const isEntry = running.length === 0;
    // The file's code sits inside a block, so it may reuse API names (`let t = 0`) without errors.
    const body = `"use strict"; const { ${apiNames.join(', ')} } = __api;\n{ ${t.head}\n${t.code}\n;${t.tail}`
      + (isEntry ? ' return { init: typeof init === "function" ? init : __exports.init, update: typeof update === "function" ? update : __exports.update, draw: typeof draw === "function" ? draw : __exports.draw };' : '')
      + `\n}\n//# sourceURL=${sourceName(file.name)}`;
    let fn;
    try {
      // eslint-disable-next-line no-new-func
      fn = new Function('__api', '__require', '__exports', '__late', body);
    } catch (e) {
      e.file = file.name;
      e.line = syntaxErrorLine(file.code);
      e.noStack = true;
      throw e;
    }
    running.push(file.name);
    try {
      mod.entry = fn(api, require, mod.exports, (f) => late.push(f));
    } finally {
      running.pop();
    }
    return mod.exports;
  }

  return {
    run(entry = 'main.js') {
      if (!byName.has(entry)) {
        const err = new Error(`This project has no ${entry}. Every game starts from main.js.`);
        err.noStack = true;
        throw err;
      }
      require(entry, null);
      for (const f of late) f();
      const e = cache.get(entry).entry || {};
      return { init: e.init || null, update: e.update || null, draw: e.draw || null };
    },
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
