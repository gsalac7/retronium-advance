// =====================================================================
//  achievements.js: little badges for making milestones
// ---------------------------------------------------------------------
//  They are earned by doing things (drawing a first picture, fixing a
//  crash, saving a project), not by being good at games. Each one points
//  at the next thing worth trying. Progress is kept in localStorage.
//
//  This module only keeps the list and remembers what has been earned.
//  The shell decides when something happened and calls unlock():
//
//    const awards = new Achievements((a) => toast(`${a.icon} ${a.title}`));
//    awards.unlock('first-run');
//    if (awards.remember('examples', name) >= total) awards.unlock('all-examples');
//    dialog.innerHTML = awards.listHtml();
// =====================================================================

const KEY = 'rna.achievements';

// Grouped in the order a beginner usually meets them.
export const ACHIEVEMENTS = [
  // getting started
  { id: 'first-run', icon: '▶', title: 'Power on', how: 'Run a game.' },
  { id: 'first-edit', icon: '✎', title: 'Hello, code', how: 'Change some code and run it.' },
  { id: 'live-edit', icon: '⚡', title: 'Live wire', how: 'Change the code while the game is running and watch it update.' },
  { id: 'first-example', icon: '⎙', title: 'Cart collector', how: 'Open one of the example games.' },
  { id: 'all-examples', icon: '⧉', title: 'Game library', how: 'Open every example game.' },
  { id: 'build-along', icon: '🌰', title: 'Built it myself', how: 'Finish a build-along lesson in the Guide, every step.' },
  // debugging
  { id: 'bug-fixed', icon: '🐞', title: 'Bug squasher', how: 'Fix a crash: run a game again after it stopped with an error, and have it work.' },
  { id: 'used-watch', icon: '👁', title: 'Detective', how: 'Use watch() or log() in a running game.' },
  // pictures and sound
  { id: 'first-art', icon: '▦', title: 'Pixel pusher', how: 'Draw something in Art.' },
  { id: 'first-anim', icon: '🎞', title: 'Animator', how: 'Make an animation.' },
  { id: 'first-map', icon: '▤', title: 'Level designer', how: 'Paint tiles on a map.' },
  { id: 'first-song', icon: '♫', title: 'Composer', how: 'Add notes to a song in Music.' },
  { id: 'first-sfx', icon: '♪', title: 'Sound maker', how: 'Make a sound effect.' },
  // bigger games
  { id: 'many-files', icon: '🗂', title: 'Many hands', how: 'Have a project with 3 or more code files.' },
  { id: 'saved-progress', icon: '💾', title: 'Save point', how: 'Run a game that uses save() to remember something.' },
  { id: 'used-pad', icon: '🎮', title: 'Pad player', how: 'Play a game with a gamepad.' },
  { id: 'used-mouse', icon: '🖱', title: 'Point and click', how: 'Run a game that uses the mouse.' },
  // keeping and sharing
  { id: 'saved-file', icon: '⬇', title: 'Backed up', how: 'Save your project to a file.' },
  { id: 'exported', icon: '🚀', title: 'Shipped it', how: 'Export a game as its own web page.' },
];

const store = {
  get() { try { return JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}') || {}; } catch { return {}; } },
  set(v) { try { globalThis.localStorage?.setItem(KEY, JSON.stringify(v)); } catch { /* not kept */ } },
};

export class Achievements {
  /** onUnlock(achievement) runs once, the moment one is earned. */
  constructor(onUnlock = () => {}) {
    this.onUnlock = onUnlock;
    this.data = store.get();          // { got: { id: date }, seen: { listName: [values] } }
    this.data.got ??= {};
    this.data.seen ??= {};
  }

  has(id) { return !!this.data.got[id]; }
  get count() { return ACHIEVEMENTS.filter((a) => this.has(a.id)).length; }
  get total() { return ACHIEVEMENTS.length; }

  /** Earn one. Returns true the first time, false if it was already earned (or isn't a real id). */
  unlock(id) {
    const a = ACHIEVEMENTS.find((x) => x.id === id);
    if (!a || this.has(id)) return false;
    this.data.got[id] = new Date().toISOString().slice(0, 10);
    store.set(this.data);
    this.onUnlock(a);
    return true;
  }

  /** Remember distinct things (e.g. which examples were opened); returns how many so far. */
  remember(list, value) {
    const seen = new Set(this.data.seen[list] ?? []);
    seen.add(value);
    this.data.seen[list] = [...seen];
    store.set(this.data);
    return seen.size;
  }

  /** HTML for the achievements dialog. */
  listHtml() {
    return `<div class="awards">${ACHIEVEMENTS.map((a) => {
      const got = this.data.got[a.id];
      return `<div class="award${got ? ' got' : ''}"><span class="award-icon">${got ? a.icon : '?'}</span>`
        + `<span class="award-text"><b>${a.title}</b><span>${a.how}${got ? ` <i>· ${got}</i>` : ''}</span></span></div>`;
    }).join('')}</div>`;
  }
}
