// =====================================================================
//  minimap.js: the whole file, tiny, down the right of the code editor
// ---------------------------------------------------------------------
//  Every line of the file is drawn two pixels tall, each letter one
//  pixel wide, in the colours the editor uses (comments dim, text in
//  quotes green and so on). A lighter band shows the part you can see
//  in the editor. Click or drag in the map to go there.
//
//  If the file is too long to fit, the map scrolls along with you, the
//  way a long page's scroll bar does.
//
//  It is one canvas beside the editor. Switch it off in
//  Settings > Fonts > Show the minimap. In a narrow editor it hides
//  itself to leave room for the code.
// =====================================================================

import { EditorView } from '../../vendor/codemirror.js';

const WIDTH = 84;          // CSS pixels
const LINE = 2;            // height of one line in the map
const GAP = 1;             // space between lines
const MAX_COLS = 78;       // letters drawn per line
const NARROW = 460;        // the editor must be at least this wide to get a map

const KEYWORDS = new Set(('function return if else for while do const let var export import from new class extends '
  + 'switch case break continue default of in true false null undefined this typeof try catch finally throw async await').split(' '));

/** Split one line into runs: [startColumn, length, kind]. Kinds match the theme's --syn-* colours. */
export function runsOf(text) {
  const out = [];
  const n = Math.min(text.length, MAX_COLS);
  let i = 0;
  while (i < n) {
    const ch = text[i];
    if (ch === ' ' || ch === '\t') { i++; continue; }
    let j = i + 1, kind = 'ink';
    if (ch === '/' && text[i + 1] === '/') { j = n; kind = 'comment'; }
    else if (ch === '"' || ch === "'" || ch === '`') {
      while (j < n && text[j] !== ch) j += text[j] === '\\' ? 2 : 1;
      j = Math.min(n, j + 1); kind = 'string';
    } else if (/[0-9]/.test(ch)) { while (j < n && /[\w.]/.test(text[j])) j++; kind = 'number'; }
    else if (/[A-Za-z_$]/.test(ch)) {
      while (j < n && /[\w$]/.test(text[j])) j++;
      const word = text.slice(i, j);
      kind = KEYWORDS.has(word) ? 'keyword' : text[j] === '(' ? 'function' : 'ink';
    } else kind = 'punct';
    out.push([i, j - i, kind]);
    i = j;
  }
  return out;
}

/**
 * Put a minimap beside `view` inside `host` (which becomes a row: editor, then map).
 * Returns { refresh(), setOn(bool), setError(lineOrNull) }.
 */
export function createMinimap(view, host, { on = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'minimap';
  canvas.title = 'The whole file. Click or drag to jump.';
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  const ctx = canvas.getContext('2d');
  let wanted = on, queued = false, errorLine = null, top = 0, step = LINE + GAP;

  const colours = () => {
    const cs = getComputedStyle(host);
    const v = (name) => cs.getPropertyValue(name).trim() || '#888';
    return {
      bg: v('--code-bg'), ink: v('--code-ink'), comment: v('--syn-comment'), string: v('--syn-string'), number: v('--syn-number'),
      keyword: v('--syn-keyword'), function: v('--syn-function'), punct: v('--syn-punct'), accent: v('--accent'), line: v('--line-strong'),
    };
  };

  function draw() {
    queued = false;
    const show = wanted && host.clientWidth >= NARROW;
    canvas.hidden = !show;
    if (!show) return;
    const h = canvas.clientHeight, dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    if (!h) return;
    if (canvas.width !== WIDTH * dpr || canvas.height !== Math.round(h * dpr)) { canvas.width = WIDTH * dpr; canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const c = colours();
    ctx.fillStyle = c.bg;
    ctx.fillRect(0, 0, WIDTH, h);

    const doc = view.state.doc;
    const total = doc.lines * step;
    // which lines the editor shows now
    const sc = view.scrollDOM;
    const first = doc.lineAt(view.lineBlockAtHeight(sc.scrollTop).from).number;
    const last = doc.lineAt(view.lineBlockAtHeight(sc.scrollTop + sc.clientHeight).from).number;
    // a long file: slide the map so the band keeps pace with the editor
    const room = Math.max(0, sc.scrollHeight - sc.clientHeight);
    top = total > h && room ? (sc.scrollTop / room) * (total - h) : 0;

    // the band for what you can see
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = c.ink;
    ctx.fillRect(0, (first - 1) * step - top, WIDTH, Math.max(step, (last - first + 1) * step));
    ctx.globalAlpha = 1;

    const from = Math.max(1, Math.floor(top / step) + 1), to = Math.min(doc.lines, Math.ceil((top + h) / step) + 1);
    const iter = doc.iterLines(from, to + 1);
    for (let n = from; n <= to && !iter.next().done; n++) {
      const y = (n - 1) * step - top;
      for (const [col, len, kind] of runsOf(iter.value)) {
        ctx.fillStyle = c[kind];
        ctx.globalAlpha = kind === 'ink' || kind === 'punct' ? 0.7 : 0.9;
        ctx.fillRect(4 + col, y, len, LINE);
      }
      if (n === errorLine) { ctx.globalAlpha = 1; ctx.fillStyle = c.accent; ctx.fillRect(0, y - 1, 3, LINE + 2); }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = c.line;
    ctx.fillRect(0, 0, 1, h);
  }

  const refresh = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  // click or drag: put that line in the middle of the editor
  const go = (e) => {
    const y = e.clientY - canvas.getBoundingClientRect().top;
    const doc = view.state.doc;
    const n = Math.max(1, Math.min(doc.lines, Math.floor((y + top) / step) + 1));
    view.dispatch({ effects: EditorView.scrollIntoView(doc.line(n).from, { y: 'center' }) });
  };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); go(e); e.preventDefault(); });
  canvas.addEventListener('pointermove', (e) => { if (e.buttons & 1) go(e); });
  canvas.addEventListener('wheel', (e) => { view.scrollDOM.scrollTop += e.deltaY; e.preventDefault(); }, { passive: false });

  view.scrollDOM.addEventListener('scroll', refresh, { passive: true });
  globalThis.addEventListener('rna-theme', refresh);
  if (globalThis.ResizeObserver) new ResizeObserver(refresh).observe(host);
  refresh();

  return {
    refresh,
    setOn(next) { wanted = !!next; refresh(); },
    setError(line) { errorLine = line || null; refresh(); },
  };
}
