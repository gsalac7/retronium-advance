// =====================================================================
//  lessons/index.js: the build-along lessons
// ---------------------------------------------------------------------
//  A build-along is a lesson where you make a whole small game in
//  steps, typing into one box in the Guide while the game runs on the
//  console. A page in docs/ shows one with a fenced block:
//
//    ```build id="acorn-rush"
//    ```
//
//  (src/markdown.js marks it up, src/editors/build-along.js brings it
//  to life.) Each lesson is one file here, plain data:
//
//    id        the name used in the block above and in saved progress
//    title     the game's name; "Keep as a project" uses it
//    blurb     one line for lists
//    intro     Markdown shown above the first step
//    controls  one line about the buttons, shown under the editor
//    start     the code in the box before step 1
//    steps     [{ title, text, hint, code, check }]
//                text    Markdown: what to add, where, and why
//                hint    one sentence, the first thing "Show me" gives
//                code    the WHOLE game after this step (the answer)
//                check   check(h) plays the game out of sight with the
//                        harness in src/help/checker.js and returns
//                        true, or one kind sentence about what is missing
//    finish    Markdown shown when the last step is done
//    cart      optional: cart() returns a project with art and sounds
//              for the game to use (built like the examples, with
//              src/examples/util.js). Without it the project is empty.
//
//  To add a lesson: write its file, list it here, and give it a page
//  in docs/ (and a line in docs/nav.json). `npm test` then checks that
//  every step's code passes its own check and fails the next one.
// =====================================================================

import acornRush from './acorn-rush.js';
import lilyLeap from './lily-leap.js';

export const LESSONS = [acornRush, lilyLeap];

/** The lesson with this id, or null. */
export const lessonById = (id) => LESSONS.find((l) => l.id === id) || null;
