// =====================================================================
//  welcome.js: the window that greets a first visit
// ---------------------------------------------------------------------
//  Someone opening the workshop for the first time sees code, five
//  editors and a console all at once, and the best first step (the
//  Acorn Rush build-along) is three clicks deep in the Guide. This
//  window puts that step first, with two other ways in beside it:
//  play the example that is already loaded, or start from nothing.
//
//  app.js shows it once, on a visit with no saved project, and the
//  Project menu can bring it back. It only builds the window: what
//  each choice does is handed in, so this file knows nothing about
//  projects, tabs or the console.
// =====================================================================

import { h } from './editors/shared.js';

// The lesson has 16 steps. They are drawn as a row of squares so the
// size of the job is visible at a glance: small steps, a clear end.
const LESSON_STEPS = 16;

/**
 * Show the welcome window.
 * @param {function} modal   app.js's modal(content, opts) -> { el, close }
 * @param {object}   go      what each choice does: { lesson, play, blank, examples }
 * @param {string}   playing the name of the game that is loaded now ("Hello, Advance")
 */
export function showWelcome(modal, go, playing = 'the example') {
  // Each choice closes the window first, then does its thing, so a choice
  // that opens another window (a new project's name) is not hidden behind this one.
  const pick = (fn) => () => { m.close(); fn(); };

  const steps = h('span.welcome-steps', { 'aria-hidden': 'true' },
    Array.from({ length: LESSON_STEPS }, (_, i) => h(`i${i === 0 ? '.on' : ''}`)));

  const lesson = h('button.welcome-choice.main', { onclick: pick(go.lesson) },
    h('b', {}, 'Make your first game'),
    h('span', {}, 'Build Acorn Rush, a squirrel catching falling acorns, one small step at a time. ' +
      'About an hour. You don’t need to know how to code.'),
    steps,
    h('span.go', {}, 'Start the lesson'));

  const play = h('button.welcome-choice', { onclick: pick(go.play) },
    h('b', {}, 'Play a game first'),
    h('span', {}, `${playing} is ready on the console. Walk around, then peek at how it is made.`),
    h('span.go', {}, 'Play it'));

  const blank = h('button.welcome-choice', { onclick: pick(go.blank) },
    h('b', {}, 'Start an empty project'),
    h('span', {}, 'For when you already know what you want to make.'),
    h('span.go', {}, 'New project'));

  const m = modal([
    h('h2', {}, 'Welcome to Retronium Advance'),
    h('p', {}, 'A little games console in your browser, with everything you need to make games for it. ' +
      'Nothing to install, and your work saves itself. Where would you like to start?'),
    h('div.welcome-grid', {}, lesson, play, blank),
    h('p.welcome-foot', {},
      'There are more games to play in ',
      h('button.link', { onclick: pick(go.examples) }, 'Example games'),
      '. You can open this window again from the Project menu.'),
  ], { wide: true });
  m.el.classList.add('welcome');
  lesson.focus();
  return m;
}
