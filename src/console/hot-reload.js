// =====================================================================
//  hot-reload.js: what a game keeps when its code changes while it runs
// ---------------------------------------------------------------------
//  Live editing loads the changed files again (see swap() in modules.js)
//  without starting the game over. This file decides, for every name a
//  file makes at its top level, whether the running game keeps what it
//  has or takes what the new code says:
//
//    function / class                 always the new one
//    let / var you did not touch      keeps its current value
//    let / var whose "= ..." changed  takes the new value (you meant it)
//    const with a number or text      always the new value (settings like SPEED)
//    a new name                       starts fresh from the new code
//    an object or list made right there, like
//        const player = { x: 20, y: 30, speed: 2 }
//                                     stays the SAME object, so every file that
//                                     imported it still shares it. Each property
//                                     keeps its live value unless its starting
//                                     value is different now (speed: 2 -> 3);
//                                     functions inside are always the new ones.
//
//  How it is done. A file's top-level names are found by a small scanner
//  (topLevel below: it only needs to tell code from strings and comments
//  and to count brackets). Each "= something" gets wrapped:
//
//    const player = { x: 0 }    ->   const player = __keep("player", { x: 0 })
//
//  and the file ends by handing over little functions that can read and
//  set its variables. When the file loads again, __keep hands back the
//  object the old code made, emptied and filled with the new starting
//  values, so loops like `for (...) pool.push(...)` build it up exactly
//  once. When every file has finished loading, the live values are put
//  back wherever the starting value turned out the same as last time.
//
//  WHAT IT CANNOT DO (the docs say this in plainer words):
//  - Things the old code made keep the code they were made with: a
//    function stored in a variable by init(), an arrow function given to
//    tween(...).then, objects with their own closures. They also keep
//    seeing the OLD file's let variables, which no longer change.
//  - The lines at the top level of a reloaded file run again. Anything
//    they do besides making values (log(), save(), adding to a list that
//    lives in a file that was NOT reloaded) happens again.
//  - A value that only the starting line can produce is thrown away when
//    the line is untouched (`let seed = rnd(100)` keeps the old seed).
//  - `let [a, b] = ...` and `let { a, b } = ...` always start fresh.
//  - Map, Set and typed arrays made with const start fresh.
//  - If the scanner cannot make sense of a file, that file simply loads
//    the plain way and starts fresh; it never breaks code that is fine.
// =====================================================================

// ---------- reading code: tokens ----------

const isWord = (c) => (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c === '_' || c === '$' || c > '\x7f';
const isDigit = (c) => c >= '0' && c <= '9';
// words after which a "/" starts a regular expression, and words that leave an expression unfinished
const WORD_OPS = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await', 'extends']);
const RESERVED = new Set(['let', 'const', 'var', 'function', 'class', 'if', 'for', 'while', 'return', 'new', 'this', 'null', 'true', 'false', 'typeof', 'void', 'delete', 'in', 'of', 'instanceof', 'switch', 'case', 'break', 'continue', 'do', 'else', 'try', 'catch', 'finally', 'throw', 'import', 'export', 'default', 'yield', 'await', 'async', 'super', 'extends', 'static', 'eval', 'arguments', 'undefined']);

function templateEnd(code, i) {
  const n = code.length;
  let j = i + 1;
  while (j < n) {
    const c = code[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '`') return j + 1;
    if (c === '$' && code[j + 1] === '{') {
      let depth = 1;
      j += 2;
      while (j < n && depth) {
        const d = code[j];
        if (d === '`') { j = templateEnd(code, j); continue; }
        if (d === '"' || d === "'") { j = stringEnd(code, j); continue; }
        if (d === '{') depth++; else if (d === '}') depth--;
        j++;
      }
      continue;
    }
    j++;
  }
  return n;
}

function stringEnd(code, i) {
  const q = code[i], n = code.length;
  let j = i + 1;
  while (j < n && code[j] !== q && code[j] !== '\n') { if (code[j] === '\\') j++; j++; }
  return Math.min(n, j + 1);
}

// Where the regular expression starting at i ends, or -1 if this "/" is a division after all.
function regexEnd(code, i) {
  const n = code.length;
  let j = i + 1, inClass = false;
  while (j < n && code[j] !== '\n') {
    const c = code[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    else if (c === '/' && !inClass) { j++; while (j < n && isWord(code[j])) j++; return j; }
    j++;
  }
  return -1;
}

/**
 * Cut code into tokens: { type: 'word' | 'num' | 'str' | 'regex' | 'punct' | 'op', text, from, to, nl }.
 * nl is true when the token is the first on its line. Comments are skipped.
 */
export function tokens(code) {
  const out = [];
  const n = code.length;
  let i = 0, nl = true, prev = null;
  const push = (type, from, to) => { prev = { type, from, to, nl, text: code.slice(from, to) }; out.push(prev); nl = false; };
  while (i < n) {
    const c = code[i];
    if (c === '\n') { nl = true; i++; continue; }
    if (c <= ' ') { i++; continue; }
    if (c === '/' && code[i + 1] === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && code[i + 1] === '*') {
      const e = code.indexOf('*/', i + 2), end = e < 0 ? n : e + 2;
      if (code.slice(i, end).includes('\n')) nl = true;
      i = end; continue;
    }
    if (c === '"' || c === "'") { const j = stringEnd(code, i); push('str', i, j); i = j; continue; }
    if (c === '`') { const j = templateEnd(code, i); push('str', i, j); i = j; continue; }
    if (isDigit(c) || (c === '.' && isDigit(code[i + 1] || ''))) {
      let j = i + 1;
      while (j < n && (isWord(code[j]) || code[j] === '.')) j++;
      push('num', i, j); i = j; continue;
    }
    if (isWord(c)) { let j = i + 1; while (j < n && isWord(code[j])) j++; push('word', i, j); i = j; continue; }
    if ('()[]{};,'.includes(c)) { push('punct', i, i + 1); i++; continue; }
    if (c === '/') {
      const valueBefore = prev && (prev.type === 'num' || prev.type === 'str' || prev.type === 'regex'
        || (prev.type === 'word' && !WORD_OPS.has(prev.text)) || prev.text === ')' || prev.text === ']');
      const end = valueBefore ? -1 : regexEnd(code, i);
      if (end > 0) { push('regex', i, end); i = end; continue; }
    }
    let j = i + 1;
    while (j < n && '+-*%=<>&|^!~?:.'.includes(code[j])) j++;
    push('op', i, j); i = j;
  }
  return out;
}

// ---------- reading code: the names a file makes at its top level ----------

const isOpen = (t) => t.type === 'punct' && '([{'.includes(t.text);
const isClose = (t) => t.type === 'punct' && ')]}'.includes(t.text);
// "=" (and things glued to it like "=-" or "=!"), but not "==", "===" or "=>"
const isAssign = (t) => t && t.type === 'op' && t.text[0] === '=' && t.text[1] !== '=' && t.text[1] !== '>';
// does this token leave the expression unfinished, so the next line carries on?
const leavesOpen = (t) => (t.type === 'op' && t.text !== '++' && t.text !== '--') || (t.type === 'word' && WORD_OPS.has(t.text));
// can this token, first on a line, carry on the expression from the line above?
const carriesOn = (t) => (t.type === 'op' && !['!', '~', '++', '--'].includes(t.text))
  || (t.type === 'punct' && (t.text === '(' || t.text === '['))
  || (t.type === 'str' && t.text[0] === '`') || (t.type === 'word' && (t.text === 'in' || t.text === 'instanceof'));

// From token j, find the end of one expression (stops at a "," or ";" or the end of the statement).
function exprEnd(toks, j) {
  const start = j;
  let depth = 0;
  while (j < toks.length) {
    const t = toks[j];
    if (depth === 0) {
      if (t.type === 'punct' && (t.text === ',' || t.text === ';')) break;
      if (isClose(t)) break;
      if (j > start && t.nl && !leavesOpen(toks[j - 1]) && !carriesOn(t)) break;
    }
    if (isOpen(t)) depth++; else if (isClose(t)) depth--;
    j++;
  }
  return j;
}

/**
 * The top-level declarations of a file, in order:
 *   { kind: 'let' | 'var' | 'const' | 'class' | 'function', name, init, from, to }
 * init is the text after "=" (null if there is none); from/to are where it sits in the code.
 * `__exports.default = ...` (what `export default` becomes) is listed as a const named "default".
 */
export function topLevel(code) {
  const toks = tokens(code);
  const out = [];
  let depth = 0;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (isOpen(t)) { depth++; continue; }
    if (isClose(t)) { depth--; continue; }
    if (depth !== 0 || t.type !== 'word') continue;
    const before = toks[i - 1];
    const starts = !before || t.nl || before.text === ';' || before.text === '}' || ['export', 'default', 'async'].includes(before.text);

    if ((t.text === 'class' || t.text === 'function') && starts) {
      let k = i + 1;
      if (toks[k]?.text === '*') k++;
      if (toks[k]?.type === 'word' && !RESERVED.has(toks[k].text)) out.push({ kind: t.text, name: toks[k].text, init: null });
      continue;
    }
    if (t.text === '__exports' && toks[i + 1]?.text === '.' && toks[i + 2]?.text === 'default' && isAssign(toks[i + 3])) {
      const e = exprEnd(toks, i + 4);
      if (e > i + 4) out.push(withInit({ kind: 'const', name: 'default' }, code, toks[i + 3].from + 1, toks[e - 1].to));
      i = e - 1;
      continue;
    }
    if (t.text !== 'let' && t.text !== 'const' && t.text !== 'var') continue;
    if (before && before.text === '.') continue;      // obj.let: not a declaration

    // let a = 1, b, [c, d] = pair;
    let j = i + 1;
    for (;;) {
      const nameTok = toks[j];
      if (!nameTok) break;
      if (nameTok.type === 'word' && !RESERVED.has(nameTok.text)) {
        const d = { kind: t.text, name: nameTok.text, init: null };
        j++;
        if (isAssign(toks[j])) {
          const e = exprEnd(toks, j + 1);
          if (e > j + 1) { withInit(d, code, toks[j].from + 1, toks[e - 1].to); out.push(d); }
          j = e;
        } else out.push(d);
      } else if (nameTok.text === '[' || nameTok.text === '{') {
        // a pattern: skip it and what it is set to (those names always start fresh)
        let d = 0;
        do { if (isOpen(toks[j])) d++; else if (isClose(toks[j])) d--; j++; } while (j < toks.length && d > 0);
        if (isAssign(toks[j])) j = exprEnd(toks, j + 1);
      } else break;
      if (toks[j]?.text === ',') { j++; continue; }
      break;
    }
    i = j - 1;
  }
  return out;
}

function withInit(d, code, from, to) {
  while (from < to && code[from] <= ' ') from++;
  d.from = from; d.to = to; d.init = code.slice(from, to);
  return d;
}

// Starting values that can never be an object: no need to wrap those.
const PLAIN_VALUE = /^(?:-?[\d.][\w.]*|true|false|null|undefined|(['"])(?:\\.|(?!\1)[^\\\n])*\1)$/;
const FUNCTION_VALUE = /^(?:async\s+)?(?:function\b|class\b|\([^()]*\)\s*=>|[A-Za-z_$][\w$]*\s*=>)/;

/**
 * Rewrite a file (already through modules.js transform) for live editing.
 * Returns { code, tail, decls }: code has the __keep(...) wrappers (same line count),
 * tail is the hand-over of the file's variables, decls is a Map name -> declaration.
 */
export function instrument(code) {
  const list = topLevel(code);
  const decls = new Map();
  const cuts = [];
  for (const d of list) {
    decls.set(d.name, d);
    if (d.kind === 'function' || d.init === null) continue;
    if (PLAIN_VALUE.test(d.init) || FUNCTION_VALUE.test(d.init) || d.init.startsWith('__require(')) continue;
    cuts.push([d.to, ')'], [d.from, `__keep(${JSON.stringify(d.name)}, `]);
  }
  cuts.sort((a, b) => b[0] - a[0] || (a[1] === ')' ? -1 : 1));
  let out = code;
  for (const [at, text] of cuts) out = out.slice(0, at) + text + out.slice(at);

  const hand = [];
  for (const d of decls.values()) {
    if (d.kind === 'function') continue;
    const ref = d.name === 'default' ? '__exports.default' : d.name;
    const set = d.kind === 'let' || d.kind === 'var' ? `, (__v) => { ${ref} = __v; }` : '';
    hand.push(`${JSON.stringify(d.name)}: [() => ${ref}${set}]`);
  }
  return { code: out, tail: ` __state({ ${hand.join(', ')} });`, decls };
}

// ---------- keeping values ----------

/** Objects and lists whose contents can be kept: not functions, Maps, Sets, typed arrays, frozen things. */
function isContainer(v) {
  if (v === null || typeof v !== 'object') return false;
  if (!Object.isExtensible(v) || Object.isFrozen(v)) return false;
  if (Array.isArray(v)) return true;
  if (ArrayBuffer.isView(v)) return false;
  return !(v instanceof Map || v instanceof Set || v instanceof WeakMap || v instanceof WeakSet
    || v instanceof Date || v instanceof RegExp || v instanceof Promise || v instanceof ArrayBuffer || v instanceof Error);
}

const take = (o) => (Array.isArray(o) ? o.slice() : { proto: Object.getPrototypeOf(o), desc: Object.getOwnPropertyDescriptors(o) });

function put(o, c) {
  if (Array.isArray(o)) {
    o.length = 0;
    for (let i = 0; i < c.length; i++) o[i] = c[i];
    return;
  }
  for (const k of Reflect.ownKeys(o)) delete o[k];
  Object.defineProperties(o, c.desc);
  if (Object.getPrototypeOf(o) !== c.proto) Object.setPrototypeOf(o, c.proto);
}

// A value written down as text, to see later whether it is still the same. null = cannot tell.
function str(v) {
  try { return JSON.stringify(v, (_k, x) => (typeof x === 'function' ? undefined : x)) ?? 'undefined'; } catch { return null; }
}
// What an object looks like now: a list is one text; an object is one text per property.
function snap(o) {
  if (Array.isArray(o)) return str(o);
  const m = new Map();
  for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(o))) {
    if ('value' in d && typeof d.value !== 'function') m.set(k, str(d.value));
  }
  return m;
}

// `live` was kept and `built` is its twin from the new code: give live the new functions, all the way down.
function refreshFns(live, built, depth = 0) {
  if (live === built || depth > 5 || !isContainer(live) || !isContainer(built)) return;
  if (Array.isArray(live) !== Array.isArray(built)) return;
  if (Array.isArray(live)) {
    if (live.length === built.length) for (let i = 0; i < live.length; i++) refreshFns(live[i], built[i], depth + 1);
    return;
  }
  const bd = Object.getOwnPropertyDescriptors(built);
  for (const k of Object.keys(bd)) {
    const b = bd[k], l = Object.getOwnPropertyDescriptor(live, k);
    if (!l) continue;
    try {
      if (b.get || b.set) Object.defineProperty(live, k, b);
      else if (typeof b.value === 'function') { if (typeof l.value === 'function') live[k] = b.value; }
      else if ('value' in l) refreshFns(l.value, b.value, depth + 1);
    } catch { /* a read-only property: leave it */ }
  }
  const lp = Object.getPrototypeOf(live), bp = Object.getPrototypeOf(built);
  if (lp !== bp && lp && bp && lp.constructor?.name === bp.constructor?.name) { try { Object.setPrototypeOf(live, bp); } catch { /* stays */ } }
}

const read = (mod, name) => { try { return mod.state[name][0](); } catch { return undefined; } };

/**
 * One loading of the project (the first, or a live swap).
 *   keeper(mod, old)  the __keep function for a file; `old` is the same file's record from before, if any
 *   commit()          every file loaded fine: put live values back, carry variables over
 *   rollback()        loading failed: put kept objects back exactly as they were
 *   replaced          after commit: Map of old object -> new object for names that changed hands
 */
export function hotSession() {
  const pending = [];      // objects handed back by __keep, with their live contents set aside
  const loaded = [];       // [mod, old]
  const session = {
    replaced: new Map(),

    keeper(mod, old) {
      mod.made = new Map();
      loaded.push([mod, old]);
      return (name, fresh) => {
        if (!isContainer(fresh)) return fresh;
        const was = old?.made?.get(name);
        const cur = was && old.state ? read(old, name) : undefined;
        // still the very object the old code made on this line (not swapped for another since)?
        if (cur && cur === was && cur !== fresh && isContainer(cur) && Array.isArray(cur) === Array.isArray(fresh)) {
          const live = take(cur);
          put(cur, take(fresh));
          pending.push({ mod, old, name, obj: cur, live });
          mod.made.set(name, cur);
          return cur;
        }
        mod.made.set(name, fresh);
        return fresh;
      };
    },

    commit() {
      // 1. write down what everything looks like fresh from the new code
      for (const [mod] of loaded) {
        mod.s1 = new Map();
        for (const [name, obj] of mod.made) mod.s1.set(name, snap(obj));
      }
      // 2. kept objects get their live values back where the starting value is the same as last time
      const kept = new Set();
      for (const p of pending) {
        kept.add(p.mod.name + '\n' + p.name);
        const sameText = p.old.decls?.get(p.name)?.init === p.mod.decls?.get(p.name)?.init;
        merge(p.obj, p.live, p.old.s1?.get(p.name), p.mod.s1.get(p.name), sameText);
      }
      for (const [mod, old] of loaded) {
        if (!old || !old.state || !mod.state) continue;
        for (const [name, d] of mod.decls) {
          const od = old.decls.get(name);
          if (!od || !(name in old.state) || !(name in mod.state)) continue;
          const before = read(old, name);
          // 3. let / var: untouched ones keep their value
          if ((d.kind === 'let' || d.kind === 'var') && (od.kind === 'let' || od.kind === 'var') && od.init === d.init
            && !kept.has(mod.name + '\n' + name)) {
            // a value init() made from a list of functions and such is kept whole: see the limits above
            try { mod.state[name][1](before); } catch { /* not a variable any more */ }
          }
          // 4. classes: things already made from the old class get the new methods
          if (d.kind === 'class' && od.kind === 'class') {
            const C = read(mod, name);
            const protos = [...(old.protos?.get(name) || []), typeof before === 'function' ? before.prototype : null].filter(Boolean);
            if (typeof C === 'function' && C.prototype) {
              for (const p of protos) {
                for (const k of Reflect.ownKeys(C.prototype)) {
                  if (k !== 'constructor') { try { Object.defineProperty(p, k, Object.getOwnPropertyDescriptor(C.prototype, k)); } catch { /* fixed */ } }
                }
              }
              (mod.protos ||= new Map()).set(name, protos);
            }
          }
          const after = read(mod, name);
          if (before && typeof before === 'object' && after && typeof after === 'object' && before !== after) session.replaced.set(before, after);
        }
      }
    },

    rollback() {
      for (const p of pending.reverse()) { try { put(p.obj, p.live); } catch { /* best effort */ } }
    },
  };
  return session;
}

// obj holds what the new code built; live is what the game had. Decide property by property.
function merge(obj, live, sOld, sNew, sameText) {
  if (Array.isArray(obj)) {
    const same = sOld != null && typeof sOld === 'string' ? sOld === sNew : sameText;
    if (!same) return;
    const built = obj.slice();
    put(obj, live);
    if (built.length === obj.length) for (let i = 0; i < built.length; i++) refreshFns(obj[i], built[i], 1);
    return;
  }
  const built = take(obj);
  const was = sOld instanceof Map ? sOld : null;
  const now = sNew instanceof Map ? sNew : new Map();
  const out = {};
  for (const k of new Set([...Reflect.ownKeys(built.desc), ...Reflect.ownKeys(live.desc)])) {
    const b = built.desc[k], l = live.desc[k];
    const code = b && (b.get || b.set || typeof b.value === 'function');
    // was it in the code before, with the same starting value as now?
    const known = was ? was.has(k) : !!b;
    const same = known && (was && was.get(k) !== null ? was.get(k) === now.get(k) : sameText);
    if (code) out[k] = b;                                  // functions: always the new ones
    else if (b && l) {
      if (same) { out[k] = l; if ('value' in l) refreshFns(l.value, b.value, 1); } else out[k] = b;
    } else if (l) { if (!known) out[k] = l; }               // the game added it while running: keep. Removed from the code: gone.
    else if (!same) out[k] = b;                             // new in the code (or changed); if the game deleted it, it stays deleted
  }
  put(obj, { proto: built.proto, desc: out });
}
