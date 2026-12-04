// =====================================================================
//  markdown.js: a small Markdown reader for the Guide
// ---------------------------------------------------------------------
//  The guides in docs/ are plain .md files (readable on GitHub and in
//  any editor). This turns one into HTML: just the parts the docs use.
//  It works on text only (no DOM), so the tests can run it in Node, and
//  both readers share it: the Guide tab in the workshop
//  (src/editors/guide.js) and the standalone page (docs.html).
//
//  Supported: # headings (1-4), paragraphs, **bold**, *italic*, `code`,
//  [links](page.md#heading), - and 1. lists, | tables |, > quotes, ---,
//  and ``` fenced code (```js is coloured).
//
//  Three things are special to this Guide:
//
//    ```demo title="Gravity"        a complete one-file game. The Guide
//    function draw() { cls(1); }    tab turns it into an editable box
//    ```                            with a "Run on the console" button.
//
//    [see it](open:skyline/player.js?find=coyote)
//                                   opens the example game "skyline" on
//                                   player.js with the first "coyote"
//                                   selected. open:tab/art switches tab.
//
//    ```build id="acorn-rush"       a build-along lesson from src/lessons/:
//    ```                            a whole game made in checked steps.
//                                   Text inside the block is the note
//                                   shown where the lesson cannot run.
//
//  The HTML only marks these up (div.md-demo, div.md-build, a[data-open]); the reader
//  that shows the page decides what a click does.
// =====================================================================

export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** "Draw a character" -> "draw-a-character": the id a heading gets, and what #links point at. */
export const slug = (s) => String(s).toLowerCase().replace(/`/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '');

/** Hands out heading ids for one page; a repeated heading gets -2, -3 … so every id is unique. */
function idMaker() {
  const seen = new Map();
  return (text) => {
    const base = slug(text) || 'section';
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

const KEYWORDS = 'break case catch class const continue default delete do else export extends false finally for from function if import in '
  + 'instanceof let new null of return static super switch this throw true try typeof undefined var void while yield async await';
const JS_TOKEN = new RegExp([
  '(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)',                                                // 1 comment
  '("(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'|`(?:\\\\.|[^`\\\\])*`)',            // 2 string
  '\\b(0x[\\da-fA-F]+|\\d+(?:\\.\\d+)?)\\b',                                               // 3 number
  `\\b(${KEYWORDS.split(' ').join('|')})\\b`,                                              // 4 keyword
  '([A-Za-z_$][\\w$]*)(?=\\s*\\()',                                                        // 5 a function being called or defined
].join('|'), 'g');
const TOKEN_CLASS = [null, 'tk-c', 'tk-s', 'tk-n', 'tk-k', 'tk-f'];

/** Colour a piece of JavaScript: returns HTML with <span class="tk-…"> around comments, strings, numbers, keywords and calls. */
export function highlightJs(code) {
  let out = '', last = 0;
  for (const m of String(code).matchAll(JS_TOKEN)) {
    out += escapeHtml(code.slice(last, m.index));
    const kind = [1, 2, 3, 4, 5].find((i) => m[i] !== undefined);
    out += `<span class="${TOKEN_CLASS[kind]}">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + escapeHtml(code.slice(last));
}

/**
 * Take an "open:" link apart. The part after "open:" is one of
 *   tab/<tabId>                         -> { tab }
 *   <exampleId>/<path>?find=<text>      -> { example, file, find }   (file defaults to main.js; find is optional)
 * Returns null if it makes no sense. In the find text write %20 for a space and %29 for ")".
 */
export function parseOpen(target) {
  const m = /^([\w-]+)(?:\/([^?#]*))?(?:\?(.*))?$/.exec(String(target).replace(/^open:/, ''));
  if (!m) return null;
  if (m[1] === 'tab') return m[2] ? { tab: m[2] } : null;
  let find = '';
  for (const part of (m[3] || '').split('&')) {
    if (!part.startsWith('find=')) continue;
    try { find = decodeURIComponent(part.slice(5)); } catch { find = part.slice(5); }
  }
  return { example: m[1], file: m[2] || 'main.js', find };
}

/** Where a link in a guide page leads. `reader` is the page that shows guides when you are not in the workshop. */
function linkHtml(label, href, reader) {
  // (href arrives already HTML-escaped, so it is safe inside the attribute)
  const md = /^(?:\.\/)?([\w-]+)\.md(?:#([\w-]+))?$/.exec(href);
  if (md) return `<a href="${reader}?page=${md[1]}${md[2] ? '#' + md[2] : ''}" data-page="${md[1]}"${md[2] ? ` data-hash="${md[2]}"` : ''}>${label}</a>`;
  if (/^#[\w-]+$/.test(href)) return `<a href="${href}" data-hash="${href.slice(1)}">${label}</a>`;
  if (/^open:/.test(href)) {
    const target = href.slice(5);
    // the plain href is what works outside the workshop: it opens the workshop and does the same thing there
    return `<a class="md-open" href="index.html#open/${target}" data-open="${target}" title="Opens in the workshop">${label}</a>`;
  }
  if (/^javascript:/i.test(href)) return label;
  const ext = /^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '';
  return `<a href="${href}"${ext}>${label}</a>`;
}

/** Inline bits: `code`, **bold**, *italic*, [text](link). */
function inline(text, reader) {
  const codes = [];
  text = escapeHtml(text).replace(/`([^`]+)`/g, (_m, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  // links first, kept aside like code, so * or _ inside an address is never read as emphasis
  const links = [];
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, href) => { links.push([label, href]); return `\u0001${links.length - 1}\u0001`; });
  const emphasis = (s) => s
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(>])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  text = emphasis(text).replace(/\u0001(\d+)\u0001/g, (_m, i) => linkHtml(emphasis(links[i][0]), links[i][1], reader));
  return text.replace(/\u0000(\d+)\u0000/g, (_m, i) => `<code>${codes[i]}</code>`);
}

const FENCE = /^```\s*([\w-]*)\s*(.*)$/;
const HEADING = /^(#{1,4})\s+(.*?)\s*#*\s*$/;

/**
 * Markdown text -> HTML text.
 *   reader: the page .md links point at when they are followed as ordinary links (default 'docs.html')
 */
export function renderMarkdown(md, { reader = 'docs.html' } = {}) {
  const lines = String(md).replace(/\r/g, '').split('\n');
  const idFor = idMaker();
  const il = (s) => inline(s, reader);
  let html = '', i = 0;
  const para = [];
  const flush = () => { if (para.length) { html += `<p>${il(para.join(' '))}</p>`; para.length = 0; } };
  const isItem = (l) => /^\s*([-*]|\d+\.)\s+/.test(l);
  while (i < lines.length) {
    const line = lines[i];
    const fence = FENCE.exec(line);
    if (fence) {
      flush();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]);
      i++;
      const lang = fence[1].toLowerCase(), text = code.join('\n');
      const coloured = ['js', 'javascript', 'json', 'demo'].includes(lang) ? highlightJs(text) : escapeHtml(text);
      const pre = `<pre><code${lang ? ` class="lang-${lang === 'demo' ? 'js' : lang}"` : ''}>${coloured}</code></pre>`;
      if (lang === 'build') {
        // a build-along lesson (src/lessons/): the Guide tab puts the lesson here; anywhere else this note shows
        const id = /id\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/.exec(fence[2]);
        const note = text.trim() || 'This is a build-along: you type a game in step by step while it runs beside you. It needs the console, so it works in the workshop.';
        html += `<div class="md-build" data-lesson="${escapeHtml(id ? id[1] ?? id[2] ?? id[3] : '')}"><p>${il(note.replace(/\n/g, ' '))}</p></div>`;
        continue;
      }
      if (lang === 'demo') {
        const title = /title\s*=\s*(?:"([^"]*)"|'([^']*)'|(\S+))/.exec(fence[2]);
        html += `<div class="md-demo"${title ? ` data-title="${escapeHtml(title[1] ?? title[2] ?? title[3])}"` : ''}>${pre}</div>`;
      } else html += pre;
      continue;
    }
    const hm = HEADING.exec(line);
    if (hm) { flush(); html += `<h${hm[1].length} id="${idFor(hm[2])}">${il(hm[2])}</h${hm[1].length}>`; i++; continue; }
    if (isItem(line)) {
      flush();
      const ordered = /^\s*\d+\./.test(line);
      html += ordered ? '<ol>' : '<ul>';
      while (i < lines.length && (isItem(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && lines[i].trim()))) {
        if (isItem(lines[i])) html += `<li>${il(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''))}`;
        else html += ' ' + il(lines[i].trim());
        i++;
        if (i >= lines.length || isItem(lines[i]) || !lines[i].trim()) html += '</li>';
      }
      html += ordered ? '</ol>' : '</ul>';
      continue;
    }
    if (/^\|/.test(line) && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1] || '')) {
      flush();
      const row = (l) => l.replace(/^\||\|\s*$/g, '').split('|').map((c) => c.trim());
      // the wrapper lets a wide table scroll sideways instead of squashing the page
      html += `<div class="md-table"><table><thead><tr>${row(line).map((c) => `<th>${il(c)}</th>`).join('')}</tr></thead><tbody>`;
      i += 2;
      while (i < lines.length && /^\|/.test(lines[i])) html += `<tr>${row(lines[i++]).map((c) => `<td>${il(c)}</td>`).join('')}</tr>`;
      html += '</tbody></table></div>';
      continue;
    }
    if (/^>\s?/.test(line)) {
      flush();
      const q = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      html += `<blockquote><p>${il(q.join(' '))}</p></blockquote>`;
      continue;
    }
    if (/^---+\s*$/.test(line)) { flush(); html += '<hr>'; i++; continue; }
    if (!line.trim()) { flush(); i++; continue; }
    para.push(line.trim());
    i++;
  }
  flush();
  return html;
}

/** The headings of a page, in order: [{ level, text, id }] (ids match renderMarkdown). Used for the search box. */
export function headingsOf(md) {
  const out = [], idFor = idMaker();
  let fenced = false;
  for (const line of String(md).replace(/\r/g, '').split('\n')) {
    if (/^```/.test(line)) { fenced = !fenced; continue; }
    if (fenced) continue;
    const hm = HEADING.exec(line);
    if (hm) out.push({ level: hm[1].length, text: hm[2].replace(/[`*]/g, ''), id: idFor(hm[2]) });
  }
  return out;
}
