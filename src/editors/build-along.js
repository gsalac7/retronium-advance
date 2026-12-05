// =====================================================================
//  build-along.js: a lesson in the Guide where you make a whole game
// ---------------------------------------------------------------------
//  A page in docs/ holds a ```build id="acorn-rush" block; the Guide
//  (guide.js) hands that spot to buildAlong() below, which shows one of
//  the lessons in src/lessons/:
//
//    the strip      one dot per step: done, here, or not reached yet
//    the step       what to add, where, and why (Markdown)
//    the box        ONE editor. Its code carries over from step to step,
//                   so by the last step it holds the whole game.
//    Check          plays the code out of sight (src/help/checker.js) and
//                   answers "Yes!" or one sentence about what is missing
//    Show me        a hint first, then the lines this step changes, then
//                   (if you ask) the answer goes into the box
//    Next / Back    Next opens once the step is checked
//
//  The game runs on the real console the whole time, as a throwaway
//  project exactly like a ```demo box (see "the Guide" in src/app.js).
//  It starts with your first keystroke and every change after that is
//  swapped into the running game, so it never starts over on its own:
//  the score and the squirrel stay where they were. A half-typed line
//  cannot stop it either; the old code carries on until the new code
//  makes sense, and the problem is shown in plain words under the box.
//
//  Your place and your code are kept in localStorage under
//  "rna.build.<lesson id>", so closing the page loses nothing.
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
import { grade, diffLines } from '../help/checker.js';
import { renderMarkdown, highlightJs } from '../markdown.js';

export const BUILD_KEY = (id) => `rna.build.${id}`;

// Taller than a demo box: this one ends up holding a whole game.
const buildTheme = EditorView.theme({
  '&': { height: 'auto', maxHeight: '440px', backgroundColor: 'transparent' },
  '.cm-scroller': { overflow: 'auto', maxHeight: '440px' },
  '.cm-gutters': { backgroundColor: 'transparent' },
  '.cm-content': { padding: '8px 0' },
});

const PRAISE = ['Yes! That works.', 'Yes! Just right.', 'Yes! That is it.', 'Yes! Nicely done.'];

/**
 * Put a lesson where `node` is.
 *   lesson   one of src/lessons/ (or null: the page asked for a lesson that does not exist)
 *   app      the workshop (runDemo, updateDemo, stopDemo, keepDemo, confirm, award)
 *   owner    who has the console among the Guide's boxes: { take(box), has(box), drop(box) }
 * Returns { release(), destroy() }, the same as a demo box.
 */
export function buildAlong(node, lesson, { app, owner }) {
  if (!lesson) {
    const missing = h('div.demo-box.build-box', {}, h('div.build-result.bad', {}, `This page asks for a lesson called "${node.dataset.lesson || ''}", and there is none with that name.`));
    node.replaceWith(missing);
    return { release() {}, destroy() {} };
  }
  const N = lesson.steps.length;
  const lessonCart = () => (lesson.cart ? lesson.cart() : null);

  // ---------- what is remembered ----------
  let saved = { step: 0, passed: 0, code: null, done: false };
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem(BUILD_KEY(lesson.id)) || '{}') }; } catch { /* nothing kept */ }
  saved.passed = Math.max(0, Math.min(N, saved.passed | 0));
  saved.step = Math.max(0, Math.min(N - 1, Math.min(saved.step | 0, saved.passed)));
  if (typeof saved.code !== 'string') saved.code = null;
  const remember = () => {
    try { localStorage.setItem(BUILD_KEY(lesson.id), JSON.stringify({ ...saved, code: code() })); } catch { /* private mode */ }
  };

  let status = 'idle';        // 'idle' | 'running' | 'stopped' (it hit an error: fixing the code starts it again)
  let timer = null;           // waiting for a pause in typing
  let saveTimer = null;
  let result = null;          // { pass, message } from the last Check of this step
  let showing = 0;            // Show me: 0 closed, 1 the hint, 2 the lines

  // ---------- the pieces on screen ----------
  const count = h('span.demo-note');
  const strip = h('div.build-strip', { role: 'list', 'aria-label': 'The steps of this lesson' });
  const stepTitle = h('h3.build-title');
  const stepText = h('div.build-text');
  const stepEl = h('div.build-step', {}, stepTitle, stepText);
  const note = h('span.build-note');
  const host = h('div.demo-code');
  const errEl = h('div.demo-error', { hidden: true, role: 'status' });
  const resultEl = h('div.build-result', { hidden: true, role: 'status' });
  const showEl = h('div.build-show', { hidden: true });

  const checkBtn = h('button.btn.small.primary', { title: 'Play your code out of sight for a moment and see if this step is done (Ctrl/⌘ + Enter in the box)', onclick: check }, '✓ Check');
  const showBtn = h('button.btn.small', { title: 'Stuck? A hint first, then the lines, then the answer if you want it', onclick: () => { showing = showing ? 0 : 1; paintShow(); } }, 'Show me');
  const runBtn = h('button.btn.small', { onclick: () => run(true) });
  const backBtn = h('button.btn.small', { title: 'The step before this one', onclick: () => goTo(saved.step - 1) }, '← Back');
  const nextBtn = h('button.btn.small', { onclick: () => goTo(saved.step + 1) }, 'Next →');
  const actions = h('div.demo-actions.build-actions', {}, checkBtn, showBtn, runBtn, h('span.grow'), backBtn, nextBtn);

  const finishEl = h('div.build-finish', { hidden: true });
  const againBtn = h('button.build-again', { title: 'Forget your progress in this lesson and begin at step 1', onclick: startAgain }, 'Start this lesson again');
  const foot = h('div.build-foot', {}, h('span', {}, lesson.controls || ''), againBtn);

  const introEl = h('div.build-intro');
  introEl.innerHTML = renderMarkdown(lesson.intro || '');
  const box = h('div.demo-box.build-box', {},
    h('div.demo-head', {}, h('span.demo-tag', {}, 'Build along'), h('b', {}, lesson.title), count),
    introEl, strip, stepEl,
    h('div.build-label', { title: 'Everything you have typed so far. It carries over from step to step.' }, h('b', {}, 'Your game'), note),
    host, errEl, resultEl, showEl, actions, finishEl, foot);
  node.replaceWith(box);

  const view = followVimKeys(new EditorView({
    parent: host,
    state: EditorState.create({
      doc: saved.code ?? lesson.start,
      extensions: [
          vimKeys(),     // first, so Vim sees keys before the ordinary shortcuts (Settings > Fonts)
        Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { check(); return true; } }])),
        basicSetup,
        keymap.of([indentWithTab]),
        indentUnit.of('  '),
        EditorState.tabSize.of(2),
        javascript(), codeHints(),
        syntaxHighlighting(codeHighlight),
        codeTheme, buildTheme,
        EditorView.lineWrapping,
        EditorView.updateListener.of((u) => { if (u.docChanged) edited(); }),
      ],
    }),
  }), { run: () => run(true), write: () => check() });   // in this box Vim :run plays the lesson and :w checks the step
  // Ctrl/⌘ + Enter anywhere else runs your project; inside the box it checks the step and must stop there.
  box.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') e.stopPropagation(); });

  function code() { return view.state.doc.toString(); }
  function setCode(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); }

  // ---------- painting ----------

  function paint() {
    const cur = saved.step, step = lesson.steps[cur];
    const done = saved.passed >= N;
    count.textContent = done ? `all ${N} steps done` : `step ${cur + 1} of ${N}`;
    introEl.hidden = cur !== 0;

    strip.replaceChildren(...lesson.steps.map((s, i) => {
      const state = i < saved.passed ? 'done' : i === saved.passed ? 'open' : 'locked';
      return h(`button.build-dot.${state}${i === cur ? '.cur' : ''}`, {
        role: 'listitem',
        disabled: state === 'locked',
        'aria-current': i === cur ? 'step' : null,
        title: `Step ${i + 1}: ${s.title}${state === 'done' ? ' (done)' : state === 'locked' ? ' (finish the steps before it first)' : ''}`,
        onclick: () => goTo(i),
      }, state === 'done' ? '✓' : String(i + 1));
    }));

    stepTitle.textContent = `Step ${cur + 1}: ${step.title}`;
    stepTitle.classList.toggle('done', cur < saved.passed);
    stepText.innerHTML = renderMarkdown(step.text);

    box.classList.toggle('running', status === 'running');
    runBtn.textContent = status === 'idle' ? '▶ Start the game' : '↻ Restart the game';
    runBtn.title = status === 'idle'
      ? 'Play your code on the game screen. Your own project is not changed.'
      : 'Start the game from the beginning: for when it is over, or its numbers have got in a muddle';
    note.textContent = status === 'running' ? 'on the console now · it changes as you type'
      : status === 'stopped' ? 'stopped · fix the code and it starts again'
        : 'starts on the console when you type';

    backBtn.disabled = cur === 0;
    const passedHere = cur < saved.passed;
    nextBtn.hidden = cur === N - 1;
    nextBtn.disabled = !passedHere;
    nextBtn.classList.toggle('primary', passedHere);
    checkBtn.classList.toggle('primary', !passedHere);
    nextBtn.title = passedHere ? `On to step ${cur + 2}: ${lesson.steps[cur + 1]?.title || ''}` : 'Press Check first. When the step is done, this opens.';

    resultEl.hidden = !result;
    if (result) {
      resultEl.className = `build-result ${result.pass ? 'good' : 'bad'}`;
      resultEl.replaceChildren(h('b', {}, result.pass ? '✓ ' : 'Not yet. '), result.message);
    }
    paintShow();
    paintFinish();
  }

  function paintShow() {
    const cur = saved.step, step = lesson.steps[cur];
    showEl.hidden = !showing;
    showBtn.classList.toggle('on', !!showing);
    if (!showing) return;
    const kids = [h('div.build-hint', {}, h('b', {}, 'A hint. '), step.hint)];
    if (showing === 1) {
      kids.push(h('button.btn.small', { onclick: () => { showing = 2; paintShow(); } }, 'Show me the lines'));
    } else {
      // what this step changes: the answer to the step before, set against this one
      const before = cur ? lesson.steps[cur - 1].code : lesson.start;
      const pre = h('pre.build-diff');
      pre.innerHTML = diffLines(before, step.code, 1).map((d) => (d.kind === 'gap'
        ? '<span class="gap">  ⋮</span>'
        : `<span class="${d.kind}">${d.kind === 'add' ? '+ ' : d.kind === 'del' ? '- ' : '  '}${highlightJs(d.text) || ' '}</span>`)).join('\n');
      kids.push(
        h('div.build-key', {}, h('span.add', {}, '+ lines to add'), h('span.del', {}, '- lines to take out'), h('span', {}, 'the rest is there to show where')),
        pre,
        h('button.btn.small', { title: 'Replace the code in the box with the whole game as it should be after this step', onclick: useAnswer }, 'Put the answer in the box'));
    }
    showEl.replaceChildren(...kids);
  }

  function paintFinish() {
    const done = saved.passed >= N;
    finishEl.hidden = !done;
    if (!done || finishEl.childElementCount) return;
    const words = h('div.build-finish-text');
    words.innerHTML = renderMarkdown(lesson.finish || '');
    finishEl.replaceChildren(
      h('div.build-cheer', {}, `★ You built ${lesson.title}!`),
      words,
      h('div.build-finish-actions', {},
        h('button.btn.primary', { title: 'Make a new project of your own that holds this game, with its art and sounds', onclick: () => app.keepDemo(code(), lesson.title, lessonCart()) }, 'Keep as a project'),
        h('button.btn', { onclick: () => run(true) }, '▶ Play it')));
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
      ...(carriesOn ? [h('div.tip', {}, 'The game carries on with the code from before. Keep typing: it picks up the change when the line is finished.')] : []));
    errEl.hidden = false;
  }

  // ---------- the game on the console ----------

  const hooks = {
    onError(e) { status = 'stopped'; showError(e); paint(); },
    onProblem(e) { showError(e, true); },          // the new code could not be used; the old code keeps running
    onOk() { showError(null); },
    onStop() { if (status === 'running') status = 'idle'; paint(); },
    onEnd() { status = 'idle'; owner.drop(api); clearTimeout(timer); paint(); },
  };

  function run(focusScreen) {
    clearTimeout(timer);
    showError(null);
    owner.take(api);
    // (starting first stops whatever was playing, which calls onStop: so the status is set afterwards)
    status = app.runDemo(code(), hooks, { focus: focusScreen, title: lesson.title, cart: lessonCart() }) ? 'running' : 'stopped';
    paint();
  }

  function edited() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(remember, 400);
    if (result) { result = null; paint(); }
    clearTimeout(timer);
    timer = setTimeout(() => {
      // swap the code inside the running game if the console can; otherwise (not started yet, or stopped) start it
      if (owner.has(api) && status === 'running' && app.updateDemo(code())) return;
      // never stop a game you are playing (maybe paused mid-level) just because you typed in a lesson
      if (!owner.has(api) && app.gameBusy?.()) return;
      run(false);
    }, 350);
  }

  // ---------- checking and moving on ----------

  function check() {
    const cur = saved.step, step = lesson.steps[cur];
    const r = grade(step.check, code(), { cart: lessonCart(), success: cur === N - 1 ? 'Yes! That was the last step.' : PRAISE[cur % PRAISE.length] });
    result = r;
    if (r.pass && saved.passed < cur + 1) {
      saved.passed = cur + 1;
      if (saved.passed >= N && !saved.done) { saved.done = true; app.award?.('build-along'); }
    }
    if (r.pass) showing = 0;
    remember();
    paint();
    if (r.pass && saved.passed >= N) finishEl.scrollIntoView({ block: 'nearest' });
  }

  function goTo(i) {
    if (i < 0 || i >= N || i > saved.passed || i === saved.step) return;
    saved.step = i;
    result = null;
    showing = 0;
    remember();
    paint();
    stepEl.scrollIntoView({ block: 'start' });
  }

  async function useAnswer() {
    const step = lesson.steps[saved.step];
    if (code() !== step.code && !await app.confirm({
      title: 'Put the answer in the box?',
      body: 'The code in the box is replaced by the whole game as it should be after this step. Ctrl/⌘ + Z in the box brings your own code back.',
      confirm: 'Use the answer',
    })) return;
    setCode(step.code);
    view.focus();
  }

  async function startAgain() {
    if (!await app.confirm({
      title: `Start "${lesson.title}" again?`,
      body: 'Your progress in this lesson and the code in the box are forgotten, and you begin at step 1. Projects you kept are not touched.',
      confirm: 'Start again',
    })) return;
    saved = { step: 0, passed: 0, code: null, done: saved.done };
    result = null;
    showing = 0;
    finishEl.replaceChildren();
    setCode(lesson.start);
    clearTimeout(timer);
    if (owner.has(api) && status !== 'idle') run(false);
    remember();
    paint();
    box.scrollIntoView({ block: 'start' });
  }

  const api = {
    release() { status = 'idle'; clearTimeout(timer); paint(); },
    // The page is being replaced. A game that is playing keeps playing; it only loses its box.
    destroy() { clearTimeout(timer); clearTimeout(saveTimer); remember(); owner.drop(api); unfollowVimKeys(view); view.destroy(); },
  };
  paint();
  return api;
}
