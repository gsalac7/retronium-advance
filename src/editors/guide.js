// =====================================================================
//  guide.js: the GUIDE tab, the manual inside the workshop
// ---------------------------------------------------------------------
//  The guides are the Markdown files in docs/. This tab shows them next
//  to the console, so you can read and try things at the same time:
//
//    left    the list of pages, read from docs/nav.json (groups fold),
//            with a search box over page titles and headings
//    right   the page. Links between pages stay inside the tab, with
//            Back and Forward; the last page and how far you had
//            scrolled are remembered (localStorage "rna.guide").
//
//  Three things in a page are alive (src/markdown.js marks them up):
//
//    ```demo blocks   become a small code box with "Run on the console".
//                     The game runs on the real screen as a throwaway
//                     project: your own project is not touched, and the
//                     normal Run button plays yours again. While a demo
//                     runs, typing in its box changes the game live.
//    ```build blocks  become a build-along lesson: a whole game made in
//                     checked steps, in one editor, while it runs on the
//                     console (src/editors/build-along.js, src/lessons/).
//    open: links      open an example game in the Code tab at a certain
//                     line, or switch to another tab.
//
//  It follows the editor contract in shared.js where that makes sense
//  (el, show, hide, load, undo, redo); there is nothing to undo here.
//  From the app it needs: runDemo, updateDemo, stopDemo, keepDemo,
//  openExample and open (see "the Guide's demos" in src/app.js);
//  a build-along also uses confirm and award.
// =====================================================================

import {
  EditorView, EditorState, Prec, keymap, basicSetup, indentWithTab, javascript, syntaxHighlighting, indentUnit,
} from '../../vendor/codemirror.js';
import { vimKeys, followVimKeys, unfollowVimKeys } from './vim-keys.js';
import { codeHints } from './code-hints.js';
import { codeHighlight, codeTheme } from './code.js';
import { h } from './shared.js';
import { explainError } from '../help/errors.js';
import { API_DOCS } from '../help/api-docs.js';
import { renderMarkdown, headingsOf, parseOpen } from '../markdown.js';
import { buildAlong } from './build-along.js';
import { lessonById } from '../lessons/index.js';

const STORE_KEY = 'rna.guide';
const PAGE_NAME = /^[\w-]+$/;

// A demo box is as tall as its code, up to a point; after that it scrolls.
const demoTheme = EditorView.theme({
  '&': { height: 'auto', maxHeight: '340px', backgroundColor: 'transparent' },
  '.cm-scroller': { overflow: 'auto', maxHeight: '340px' },
  '.cm-gutters': { backgroundColor: 'transparent' },
  '.cm-content': { padding: '8px 0' },
});

/** Fetch a file from docs/ as text. Always asks the server, so a page you just edited shows up. */
async function fetchDoc(file) {
  const res = await fetch(`docs/${file}`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`docs/${file} is missing`);
  return res.text();
}

export function createGuideEditor(app) {
  // ---------- what is remembered between visits ----------
  let state = { page: null, scroll: {}, folded: [] };
  try { state = { ...state, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') }; } catch { /* nothing kept */ }
  if (!state.scroll || typeof state.scroll !== 'object') state.scroll = {};
  if (!Array.isArray(state.folded)) state.folded = [];
  const remember = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch { /* private mode */ } };

  let nav = null;             // docs/nav.json: [{ group, pages: [[name, title], ...] }]
  let navLoading = null;
  const pages = new Map();    // page name -> its Markdown text (fetched once per visit)
  let current = null;         // the page on screen
  let shown = false;          // is the Guide tab the open tab?
  let loadTicket = 0;         // so a slow page that arrives late cannot replace a newer one
  const trail = [];           // Back / Forward: [{ page, hash, scroll }]
  let trailAt = -1;
  let index = null;           // the search index, built the first time you search
  const typed = new Map();    // "page#n" -> what you typed into that demo box (kept until the workshop is closed)
  let boxes = [];             // the demo boxes on the current page
  let live = null;            // the demo box that owns the console right now
  // the same thing for boxes made in other files (build-along.js): one box at a time has the console
  const owner = {
    has: (box) => live === box,
    take(box) { if (live && live !== box) live.release(); live = box; },
    drop(box) { if (live === box) live = null; },
  };

  // ---------- the pieces on screen ----------
  const search = h('input.text.guide-search', { type: 'search', placeholder: 'Search the Guide…', spellcheck: false, 'aria-label': 'Search the Guide' });
  const list = h('div.guide-list');
  const navEl = h('aside.guide-nav', { 'aria-label': 'Guide pages' }, search, list);

  const backBtn = h('button.btn.small', { title: 'Back to the page you were on before (Alt + ←)', onclick: () => step(-1) }, '←');
  const fwdBtn = h('button.btn.small', { title: 'Forward again (Alt + →)', onclick: () => step(1) }, '→');
  const pagesBtn = h('button.btn.small.guide-pages-btn', { title: 'Show or hide the list of pages', onclick: () => el.classList.toggle('nav-open') }, '☰ Pages');
  const crumb = h('div.guide-crumb');
  const ownWindow = h('a.guide-own', { target: '_blank', rel: 'noopener', title: 'Open this page in a window of its own' }, '↗');
  const bar = h('div.guide-bar', {}, pagesBtn, backBtn, fwdBtn, crumb, ownWindow);
  const article = h('article.md');
  const scroller = h('div.guide-scroll', { tabIndex: -1 }, article);
  // (the extra frame is there because a narrow-column rule in css/guide.css can restyle what is inside .ed-guide, not .ed-guide itself)
  const el = h('div.ed-guide', {}, h('div.guide-frame', {}, navEl, h('section.guide-main', {}, bar, scroller)));

  const titleOf = (page) => {
    for (const g of nav || []) for (const [name, title] of g.pages) if (name === page) return { title, group: g.group };
    return { title: /^#\s+(.*)$/m.exec(pages.get(page) || '')?.[1] || page, group: '' };
  };

  // ---------- the list of pages ----------

  function loadNav() {
    navLoading ||= fetchDoc('nav.json').then((text) => {
      const data = JSON.parse(text);
      nav = (Array.isArray(data) ? data : []).filter((g) => g && Array.isArray(g.pages))
        .map((g) => ({ group: String(g.group || ''), pages: g.pages.filter((p) => Array.isArray(p) && PAGE_NAME.test(p[0])).map(([name, title]) => [name, String(title || name)]) }));
    }).catch((e) => { console.warn('The Guide could not read docs/nav.json:', e); nav = []; });
    return navLoading;
  }

  function renderNav() {
    const q = search.value.trim().toLowerCase();
    if (q) return renderResults(q);
    const kids = [];
    for (const g of nav || []) {
      const folded = state.folded.includes(g.group);
      kids.push(h(`button.guide-group${folded ? '.folded' : ''}`, {
        'aria-expanded': String(!folded),
        title: folded ? 'Show these pages' : 'Hide these pages',
        onclick: () => {
          state.folded = folded ? state.folded.filter((x) => x !== g.group) : [...state.folded, g.group];
          remember();
          renderNav();
        },
      }, h('span.fold', {}, folded ? '▸' : '▾'), g.group));
      if (!folded) for (const [name, title] of g.pages) kids.push(h(`button.item${name === current ? '.on' : ''}`, { onclick: () => go(name) }, title));
    }
    if (nav && !nav.length) kids.push(h('div.guide-empty', {}, 'The list of pages could not be loaded.'));
    const top = list.scrollTop;
    list.replaceChildren(...kids);
    list.scrollTop = top;
  }

  // ---------- search: page titles and headings ----------

  /** Read every page once and note its headings. Only happens when you first use the search box. */
  function buildIndex() {
    // wait for the page list first: searching before it arrives must not keep an empty index for good
    index ||= loadNav().then(() => Promise.all((nav || []).flatMap((g) => g.pages.map(async ([name, title]) => {
      try {
        if (!pages.has(name)) pages.set(name, await fetchDoc(`${name}.md`));
        return { name, title, headings: headingsOf(pages.get(name)).filter((x) => x.level > 1) };
      } catch { return { name, title, headings: [] }; }
    }))));
    return index;
  }

  async function renderResults(q) {
    const entries = await buildIndex();
    if (search.value.trim().toLowerCase() !== q) return;    // you kept typing
    const kids = [];
    for (const p of entries) {
      const pageHit = p.title.toLowerCase().includes(q);
      const hits = p.headings.filter((x) => x.text.toLowerCase().includes(q));
      if (!pageHit && !hits.length) continue;
      kids.push(h(`button.item.page${p.name === current ? '.on' : ''}`, { onclick: () => pick(p.name) }, p.title));
      for (const x of hits.slice(0, 8)) kids.push(h('button.item.sub', { onclick: () => pick(p.name, x.id) }, x.text));
    }
    if (!kids.length) kids.push(h('div.guide-empty', {}, 'No page or heading matches. Try a shorter word.'));
    list.replaceChildren(...kids);
    list.scrollTop = 0;
  }
  const pick = (page, hash) => go(page, hash);
  search.addEventListener('input', renderNav);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && search.value) { e.stopPropagation(); search.value = ''; renderNav(); }
    if (e.key === 'Enter') list.querySelector('button.item')?.click();
  });

  // ---------- showing a page ----------

  /** Put #guide/<page> in the address bar (without adding to the browser's history), so the page can be bookmarked. */
  function setAddress() {
    if (!shown || !current) return;
    try { history.replaceState(null, '', `#guide/${current}`); } catch { /* not allowed here */ }
  }

  function scrollToHash(hash) {
    const target = hash && [...article.querySelectorAll('[id]')].find((n) => n.id === hash);
    if (!target) return false;
    // measure from the scroller itself (offsetTop would count the bar above it too)
    const y = target.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
    scroller.scrollTop = Math.max(0, y - 8);
    target.classList.remove('flash');
    void target.offsetWidth;      // restart the little highlight if it was already playing
    target.classList.add('flash');
    return true;
  }

  /**
   * Show a page. hash: a heading id to jump to. push: add it to Back/Forward.
   * scroll: where to put the page (a number), or 'kept' for where you last left it; the default is the top.
   */
  async function go(page, hash = null, { push = true, scroll = null } = {}) {
    if (!PAGE_NAME.test(page || '')) return;
    el.classList.remove('nav-open');
    if (trail[trailAt]) trail[trailAt].scroll = scroller.scrollTop;
    if (push && !(trail[trailAt]?.page === page && trail[trailAt]?.hash === hash)) {
      trail.splice(trailAt + 1);
      trail.push({ page, hash, scroll: 0 });
      trailAt = trail.length - 1;
    }
    renderBar();

    if (page !== current) {
      if (current) state.scroll[current] = scroller.scrollTop;
      const ticket = ++loadTicket;
      let md = pages.get(page);
      if (md === undefined) {
        try { md = await fetchDoc(`${page}.md`); pages.set(page, md); } catch { md = null; }
        if (ticket !== loadTicket) return;
      }
      current = page;
      state.page = page;
      // unfold the group the page is in, so the list shows where you are
      const group = (nav || []).find((g) => g.pages.some(([name]) => name === page))?.group;
      if (group !== undefined) state.folded = state.folded.filter((x) => x !== group);
      renderPage(md);
      renderNav();
      renderBar();
    }
    if (!(hash && scrollToHash(hash))) scroller.scrollTop = scroll === 'kept' ? (state.scroll[page] || 0) : (scroll || 0);
    state.scroll[page] = scroller.scrollTop;
    remember();
    setAddress();
  }

  function step(by) {
    const to = trail[trailAt + by];
    if (!to) return;
    if (trail[trailAt]) trail[trailAt].scroll = scroller.scrollTop;
    trailAt += by;
    go(to.page, null, { push: false, scroll: to.scroll });
  }

  function renderBar() {
    backBtn.disabled = trailAt <= 0;
    fwdBtn.disabled = trailAt >= trail.length - 1;
    if (!current) return;
    const { title, group } = titleOf(current);
    crumb.replaceChildren(...(group ? [h('span.group', {}, group), h('span.sep', {}, '›')] : []), h('b', {}, title));
    ownWindow.href = `docs.html?page=${current}`;
  }

  function renderPage(md) {
    for (const b of boxes) b.destroy();
    boxes = [];
    if (md === null) {
      article.innerHTML = '<h1>Page not found</h1><p>That page is not in the Guide. Pick one from the list.</p>';
      return;
    }
    article.innerHTML = renderMarkdown(md);
    article.querySelectorAll('.md-demo').forEach((node, n) => { boxes.push(demoBox(node, `${current}#${n}`)); });
    article.querySelectorAll('.md-build').forEach((node) => { boxes.push(buildAlong(node, lessonById(node.dataset.lesson), { app, owner })); });
  }

  // Clicks on links: pages and headings stay in the tab, open: links do their thing, the rest behave as usual.
  article.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    if (a.dataset.open) { e.preventDefault(); followOpen(a.dataset.open); return; }
    if (a.dataset.page) { e.preventDefault(); go(a.dataset.page, a.dataset.hash || null); return; }
    if (a.dataset.hash) { e.preventDefault(); go(current, a.dataset.hash); }
  });

  function followOpen(target) {
    const o = parseOpen(target);
    if (!o) return app.toast('That link does not lead anywhere.', 'bad');
    if (o.tab) return o.tab === 'guide' ? null : app.open(o.tab);
    app.openExample(o);
  }

  // remember how far down the page you are
  let scrollTimer = null;
  scroller.addEventListener('scroll', () => {
    if (!shown || !current) return;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { if (shown && current) { state.scroll[current] = scroller.scrollTop; remember(); } }, 250);
  });

  el.addEventListener('keydown', (e) => {
    if (!e.altKey || e.target.closest('.cm-editor')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  // ---------- demo boxes ----------

  /** Turn div.md-demo (a code block) into an editable box that can run on the console. */
  function demoBox(node, key) {
    const original = node.querySelector('code').textContent;
    const title = node.dataset.title || '';
    let status = 'idle';        // 'idle' | 'running' | 'stopped' (it hit an error: fixing the code starts it again)
    let timer = null;

    const runBtn = h('button.btn.small.primary', { title: 'Play this on the game screen. Your own project is not changed. (Ctrl/⌘ + Enter in the box)', onclick: () => run(true) }, '▶ Run on the console');
    const stopBtn = h('button.btn.small', { title: 'Stop the demo', disabled: true, onclick: () => app.stopDemo() }, '■ Stop');
    const resetBtn = h('button.btn.small', { title: 'Put back the code as the page has it', disabled: true, onclick: () => setCode(original) }, 'Reset');
    const keepBtn = h('button.btn.small', { title: 'Make a new project that starts with this code', onclick: () => app.keepDemo(code(), title) }, 'Keep as a project');
    const note = h('span.demo-note');
    const errEl = h('div.demo-error', { hidden: true, role: 'status' });
    const host = h('div.demo-code');
    const box = h('div.demo-box', {},
      h('div.demo-head', {}, h('span.demo-tag', {}, 'Try it'), title ? h('b', {}, title) : null, note),
      host,
      h('div.demo-actions', {}, runBtn, stopBtn, resetBtn, keepBtn),
      errEl);
    node.replaceWith(box);

    const view = followVimKeys(new EditorView({
      parent: host,
      state: EditorState.create({
        doc: typed.get(key) ?? original,
        extensions: [
          vimKeys(),     // first, so Vim sees keys before the ordinary shortcuts (Settings > Fonts)
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { run(true); return true; } }])),
          basicSetup,
          keymap.of([indentWithTab]),
          indentUnit.of('  '),
          EditorState.tabSize.of(2),
          javascript(), codeHints(),
          syntaxHighlighting(codeHighlight),
          codeTheme, demoTheme,
          EditorView.lineWrapping,
          EditorView.updateListener.of((u) => { if (u.docChanged) edited(); }),
        ],
      }),
    }), { run: () => run(true) });   // Vim :run plays this demo, not your project
    // Ctrl/⌘ + Enter anywhere else runs your project; inside the box it runs the demo and must stop there.
    box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') e.stopPropagation(); });

    const code = () => view.state.doc.toString();
    function setCode(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); }

    function paint() {
      box.classList.toggle('running', status === 'running');
      runBtn.textContent = status === 'running' ? '↻ Start again' : '▶ Run on the console';
      stopBtn.disabled = status !== 'running';
      resetBtn.disabled = code() === original;
      note.textContent = status === 'running' ? 'running · what you type shows up straight away' : status === 'stopped' ? 'stopped · fix the code and it starts again' : '';
    }

    /** Show a problem in plain words: the friendly hint first, the browser's own message under it. */
    function showError(e, carriesOn = false) {
      if (!e) { errEl.hidden = true; return; }
      let err = typeof e === 'string' ? { message: e } : e;
      if (err instanceof Error) err = { message: `${err.name}: ${err.message}` };
      if (!err.hint && err.message) err = { ...err, hint: explainError(err.message, code(), Object.keys(API_DOCS)) };
      errEl.replaceChildren(
        h('b', {}, err.line ? `Line ${err.line}` : 'This did not run'),
        ...(err.hint ? [h('div.tip', {}, err.hint)] : []),
        h('div.msg', {}, String(err.message || err)),
        ...(carriesOn ? [h('div.tip', {}, 'The game carries on with the code from before. Fix this and it picks up the change.')] : []));
      errEl.hidden = false;
    }

    const hooks = {
      onError(e) { status = 'stopped'; showError(e); paint(); },
      onProblem(e) { showError(e, true); },          // the new code could not be used; the old code keeps running
      onOk() { showError(null); },
      onStop() { if (status === 'running') status = 'idle'; paint(); },
      onEnd() { status = 'idle'; if (live === api) live = null; clearTimeout(timer); paint(); },
    };

    function run(focusScreen) {
      clearTimeout(timer);
      showError(null);
      if (live && live !== api) live.release();
      live = api;
      // (starting first stops whatever was playing, which calls onStop: so the status is set afterwards)
      status = app.runDemo(code(), hooks, { focus: focusScreen, title }) ? 'running' : 'stopped';
      paint();
    }

    function edited() {
      typed.set(key, code());
      if (code() === original) typed.delete(key);
      paint();
      if (live !== api || status === 'idle') return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (live !== api) return;
        // swap the code inside the running game if the console can; otherwise start it again
        if (!(status === 'running' && app.updateDemo(code()))) run(false);
      }, 300);
    }

    const api = {
      release() { status = 'idle'; clearTimeout(timer); paint(); },
      // The page is being replaced. A demo that is playing keeps playing; it only loses its box.
      destroy() { clearTimeout(timer); if (live === api) live = null; unfollowVimKeys(view); view.destroy(); },
    };
    paint();
    return api;
  }

  // ---------- the editor contract ----------

  return {
    el,

    /** The tab was opened. ref: { page, hash } to go somewhere; otherwise back to where you were. */
    async show(ref) {
      const first = !shown;
      shown = true;
      // in a narrow window the row of tabs scrolls: make sure the Guide tab itself can be seen
      document.querySelector('#tabs [data-tab="guide"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await loadNav();
      if (!shown) return;
      if (ref?.page) { await go(ref.page, ref.hash || null); return; }
      if (!current) {
        const start = PAGE_NAME.test(state.page || '') ? state.page : nav[0]?.pages[0]?.[0];
        if (!start) { renderNav(); article.innerHTML = '<h1>The Guide is empty</h1><p>docs/nav.json lists no pages.</p>'; return; }
        await go(start, null, { scroll: 'kept' });
      } else if (first) {
        // a hidden element forgets how far it was scrolled: put the page back where it was
        scroller.scrollTop = state.scroll[current] || 0;
        setAddress();
      }
    },

    hide() {
      if (current) { state.scroll[current] = scroller.scrollTop; remember(); }
      shown = false;
      el.classList.remove('nav-open');
      // the address goes back to plain, so reloading does not jump into the Guide by surprise
      try { if (location.hash.startsWith('#guide/')) history.replaceState(null, '', location.pathname + location.search); } catch { /* not allowed here */ }
    },

    // a different project was opened: the Guide does not depend on the project
    load() {},
    undo() {}, redo() {},

    /** Follow the target of an "open:" link (the part after "open:"), wherever it came from. */
    follow: followOpen,

    /** The page on screen (for tests and the developer console). */
    get page() { return current; },
  };
}
