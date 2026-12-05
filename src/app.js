// =====================================================================
//  app.js: wires the whole workshop together
// ---------------------------------------------------------------------
//  Three columns: the project list (left), the editors (middle) and the
//  console that runs the game (right). This file owns the open project,
//  saving, the menus, running the game, and showing errors. Each editor
//  is its own file in src/editors/ and only talks to the `app` object
//  defined here (the contract is described in src/editors/shared.js).
// =====================================================================

import { vimKeysOn, setVimKeys } from './editors/vim-keys.js';
import { Gfx } from './console/gfx.js';
import { Input, isEditable } from './console/input.js';
import { Sound } from './console/sound.js';
import { Runtime } from './console/runtime.js';
import { MAP_COUNT, FILE_COUNT, newMap, SONG_COUNT, SFX_COUNT, INSTRUMENT_COUNT, newInstrument } from './console/specs.js';
import { emptyCart, toJSON, fromJSON, validFileName, songUsed, sfxUsed, addMap, CART_EXT } from './cart.js';
import * as storage from './storage.js';
import { h, download, pickFile, escapeHtml } from './editors/shared.js';
import { createCodeEditor } from './editors/code.js';
import { createArtEditor } from './editors/art.js';
import { createMapEditor } from './editors/map.js';
import { createMusicEditor } from './editors/music.js';
import { createSfxEditor } from './editors/sfx.js';
import { createGuideEditor } from './editors/guide.js';
import { EXAMPLES } from './examples/index.js';
import { exportHtml } from './export.js';
import { API_DOCS, API_GROUPS, signature } from './help/api-docs.js';
import { loadSettings, applySettings, mountSettings, saveSettings } from './settings.js';
import { createDevice, SHELLS, FILTERS } from './device.js';
import { BootScreen } from './console/boot-screen.js';
import { Achievements } from './achievements.js';
import { makeResizable } from './splitters.js';
import { showWelcome } from './welcome.js';

// The look (theme, window style, fonts) is applied before anything is drawn.
const settings = loadSettings();
applySettings(settings);

const $ = (sel) => document.querySelector(sel);

// ---------- the console ----------
const canvas = $('#screen');
const gfx = new Gfx(canvas);
const input = new Input();
const sound = new Sound();
input.attach(window);
input.attachPointer(canvas);   // mouse and touch over the game screen

let cart = emptyCart('my game');
let projectId = null;
let dirty = false;
let saveTimer = null;
let animsAtLoad = 0;       // how many animations the project had when it was opened
let loadingCart = false;   // true while a project is being opened (editors may report changes then)
let problems = [];       // crashes: { message, file, line, hint }
let logs = [];
let pane = 'output';
let activeTab = 'code';

const runtime = new Runtime({
  gfx, input, sound,
  onError: (e) => { hadCrash = true; problems = [e]; editors.code.setError(e); setPane('output'); renderProject(); },
  onLog: (text) => { logs.push(text); if (logs.length > 300) logs.shift(); if (pane === 'output') renderPane(); },
  onLive: (r) => liveResult(r),
  onState: (on) => {
    liveState(on);
    $('#btn-stop').disabled = !on;
    $('#btn-pause').disabled = !on;
    $('#btn-step').disabled = true;
    $('#btn-pause').textContent = 'Pause';
    showIdle(false);
    device.setRunning(on);
    input.enabled = on && document.activeElement === canvas;
    if (pane === 'controls') renderPane();   // a game that reads the mouse moves some keys
    if (!on) sound.setRam(cart);
  },
});

// ---------- the screen frame, its start-up screen and the trophies ----------

const device = createDevice({
  input, canvas, gfx,
  // START (on screen or on a gamepad) or the power light runs the game. The game should not
  // also see that same press of START, so it is ignored until the button is let go.
  onRun: () => { run(); input.ignoreUntilReleased('start'); },
  onStop: () => stop(),
});
const idleCard = $('#screen-idle');
$('#device-slot').replaceWith(device.el);
device.screenWrap.id = 'screen-wrap';
device.screenWrap.append(idleCard);
device.setShell(settings.shell);
device.setFilter(settings.filter);

makeResizable($('#layout'));

const boot = new BootScreen(gfx);
/** Nothing is running: show the start-up animation (or a plain card if it is switched off). */
function showIdle(on) {
  if (on && settings.bootScreen) { $('#screen-idle').hidden = true; boot.start(); return; }
  boot.stop();
  $('#screen-idle').hidden = !on;
}

const awards = new Achievements((a) => { toast(`★ Trophy: ${a.title}`, 'good'); renderAwardCount(); });
function renderAwardCount() { $('#award-count').textContent = `${awards.count}/${awards.total}`; }

// ---------- small UI helpers ----------

function toast(text, kind = 'info') {
  let host = $('.toasts');
  if (!host) { host = h('div.toasts'); document.body.append(host); }
  const el = h(`div.toast.${kind}`, {}, text);
  host.append(el);
  setTimeout(() => el.classList.add('out'), 2600);
  setTimeout(() => el.remove(), 3000);
}

/** A window in the middle of the page. Returns { el, close }. */
function modal(content, { wide = false, onClose = () => {} } = {}) {
  const box = h(`div.dialog${wide ? '.wide' : ''}`, { role: 'dialog', 'aria-modal': 'true' }, content);
  const wrap = h('div.backdrop', { onmousedown: (e) => { if (e.target === wrap) close(); } }, box);
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    wrap.remove();
    onClose();
  }
  function onKey(e) {
    if (e.key === 'Escape' && [...document.querySelectorAll('.backdrop')].pop() === wrap) { e.preventDefault(); e.stopPropagation(); close(); }
  }
  document.addEventListener('keydown', onKey, true);
  document.body.append(wrap);
  return { el: box, close };
}

function confirmBox({ title, body = '', confirm = 'OK', cancel = 'Cancel' }) {
  return new Promise((resolve) => {
    let answer = false;
    const ok = h('button.btn.primary', { onclick: () => { answer = true; m.close(); } }, confirm);
    const m = modal([
      h('h2', {}, title), body ? h('p', {}, body) : null,
      h('div.actions', {}, cancel ? h('button.btn', { onclick: () => m.close() }, cancel) : null, ok),
    ], { onClose: () => resolve(answer) });
    ok.focus();
  });
}

function promptBox({ title, label = '', value = '', confirm = 'OK' }) {
  return new Promise((resolve) => {
    let answer = null;
    const field = h('input.text', { type: 'text', value, spellcheck: false });
    const done = () => { answer = field.value.trim(); m.close(); };
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); done(); } });
    const m = modal([
      h('h2', {}, title), label ? h('p', {}, label) : null, field,
      h('div.actions', {}, h('button.btn', { onclick: () => m.close() }, 'Cancel'), h('button.btn.primary', { onclick: done }, confirm)),
    ], { onClose: () => resolve(answer) });
    field.focus();
    field.select();
  });
}

// ---------- the app object the editors use ----------

const app = {
  get cart() { return cart; },
  settings,
  sound,
  toast,
  confirm: confirmBox,
  prompt: promptBox,
  changed(what = 'art') {
    dirty = true;
    $('#save-status').textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 700);
    if (what !== 'code') sound.invalidate();
    if (!loadingCart) {
      const id = { art: 'first-art', maps: 'first-map', music: 'first-song', sfx: 'first-sfx' }[what];
      if (id) awards.unlock(id);
      if (what === 'code') codeEdited = true;
      if (what === 'art' && cart.anims.length > animsAtLoad) awards.unlock('first-anim');
    }
    if (what !== 'code' || app._filesDirty) scheduleProjectRender();
    liveChanged(what);
  },
  open(tab, ref) { openTab(tab, ref); },
  run,
  saveNow,
  fileShown() { renderProject(); },
};

const editors = {
  code: createCodeEditor(app),
  art: createArtEditor(app),
  maps: createMapEditor(app),
  music: createMusicEditor(app),
  sfx: createSfxEditor(app),
  guide: createGuideEditor(app),   // the manual: not part of the project, but it lives in the same row of tabs
};
for (const [name, ed] of Object.entries(editors)) {
  ed.el.hidden = true;
  ed.el.dataset.editor = name;
  $('#editor-host').append(ed.el);
}

function openTab(tab, ref) {
  if (!editors[tab]) return;
  if (tab !== activeTab) editors[activeTab].hide();
  for (const [name, ed] of Object.entries(editors)) ed.el.hidden = name !== tab;
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
  activeTab = tab;
  editors[tab].show(ref);
  renderProject();
}
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) openTab(b.dataset.tab); });

// ---------- saving and loading ----------

async function saveNow() {
  clearTimeout(saveTimer);
  if (!projectId) { projectId = storage.newId(); storage.setCurrentId(projectId); }
  try {
    const size = await storage.saveProject(projectId, toJSON(cart));
    dirty = false;
    $('#save-status').textContent = `Saved · ${size < 1e6 ? Math.round(size / 1024) + ' KB' : (size / 1048576).toFixed(1) + ' MB'}`;
  } catch (e) {
    $('#save-status').textContent = 'Not saved!';
    toast('Could not save in this browser. Use Project → Save a project file to keep your work.', 'bad');
    console.warn(e);
  }
}

/** Make `next` the open project. id null means "not saved yet: give it a new slot". */
function setCart(next, id = null) {
  runtime.stop();
  sound.quiet();
  cart = next;
  projectId = id;
  if (id) storage.setCurrentId(id);
  problems = []; logs = [];
  sound.setRam(cart);
  $('#project-name').value = cart.name;
  showIdle(true);
  loadingCart = true;
  animsAtLoad = cart.anims.length;
  try { for (const ed of Object.values(editors)) ed.load(); } finally { loadingCart = false; }
  editors.code.setError(null);
  openTab(activeTab);
  renderPane();
  if (!id) saveNow(); else $('#save-status').textContent = 'Saved';
}

$('#project-name').addEventListener('change', (e) => {
  cart.name = e.target.value.trim().slice(0, 32) || 'untitled';
  e.target.value = cart.name;
  app.changed('code');
});

async function openFile() {
  const file = await pickFile('.json,application/json');
  if (!file) return;
  try {
    setCart(fromJSON(JSON.parse(await file.text())));
    toast(`Opened "${cart.name}"`, 'good');
  } catch (e) {
    toast(e.message.includes('Retronium') ? e.message : 'That file could not be read as a project.', 'bad');
  }
}

function downloadProject() {
  const safe = cart.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'project';
  download(safe + CART_EXT, JSON.stringify(toJSON(cart)));
  toast('Project file saved to your downloads', 'good');
  awards.unlock('saved-file');
}

async function newProject() {
  const name = await promptBox({ title: 'New project', label: 'What is the game called? (You can change it later.)', value: 'my game', confirm: 'Create' });
  if (name === null) return;
  await saveNow();
  setCart(emptyCart(name.slice(0, 32) || 'my game'));
  openTab('code');
}

async function showShelf() {
  await saveNow();
  const list = await storage.listProjects();
  const grid = h('div.shelf');
  const m = modal([h('h2', {}, 'My projects'), h('p', {}, 'Projects are kept in this browser. Download a project file now and then as a backup.'), grid], { wide: true });
  const fmt = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const draw = (items) => grid.replaceChildren(...items.map((p) => h('div.card', {
    onclick: async () => { const data = await storage.loadProject(p.id); if (data) { setCart(fromJSON(data), p.id); m.close(); } },
  },
  h('b', {}, p.name + (p.id === projectId ? '  (open now)' : '')),
  h('span.hint', {}, `${fmt(p.updated)} · ${Math.max(1, Math.round(p.size / 1024))} KB`),
  p.id === projectId ? null : h('div', {}, h('button.btn.small.danger', {
    onclick: async (e) => {
      e.stopPropagation();
      if (!await confirmBox({ title: `Delete "${p.name}"?`, body: 'This removes it from this browser for good.', confirm: 'Delete' })) return;
      await storage.deleteProject(p.id);
      draw(await storage.listProjects());
    },
  }, 'Delete')))));
  draw(list);
}

function showExamples() {
  const grid = h('div.shelf');
  const m = modal([h('h2', {}, 'Example games'), h('p', {}, 'Each one opens as a new project of your own: play it, read its code, change anything. Your current project stays in My projects.'), grid], { wide: true });
  grid.replaceChildren(...EXAMPLES.map((ex) => h('div.card', {
    onclick: async () => {
      await saveNow();
      try { setCart(ex.build()); awards.unlock('first-example'); if (awards.remember('examples', ex.id) >= EXAMPLES.length) awards.unlock('all-examples'); m.close(); openTab('code'); toast(`Opened "${ex.title}". Press Run!`, 'good'); } catch (e) { console.error(e); toast('That example failed to load: ' + e.message, 'bad'); }
    },
  }, h('b', {}, ex.title), h('span.hint', {}, ex.blurb), h('div.tags', {}, (ex.tags || []).map((t) => h('span.tag', {}, t))))));
}

async function exportGame() {
  try {
    const html = await exportHtml(cart);
    const safe = cart.name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'game';
    download(safe + '.html', html, 'text/html');
    toast('Game exported: one .html file you can put on any website', 'good');
    awards.unlock('exported');
  } catch (e) {
    console.error(e);
    toast('Export failed: ' + e.message, 'bad');
  }
}

// the Project menu
{
  const menu = $('#project-menu'), list = menu.querySelector('.menu-list');
  $('#btn-project').addEventListener('click', (e) => { e.stopPropagation(); list.hidden = !list.hidden; });
  document.addEventListener('click', () => { list.hidden = true; });
  const acts = { welcome, new: newProject, shelf: showShelf, examples: showExamples, open: openFile, download: downloadProject, export: exportGame };
  list.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) acts[b.dataset.act](); });
}

// ---------- running the game ----------

let hadCrash = false;     // did the last run end in an error?
let codeEdited = false;   // has any code been changed in this visit?

function run() {
  problems = []; logs = [];
  editors.code.setError(null);
  runtime.stop();
  sound._ensure();          // this click is what allows the browser to make sound
  const crashedBefore = hadCrash;
  const ok = runtime.boot(cart);
  renderPane();
  renderProject();
  if (ok) {
    canvas.focus(); input.enabled = true;
    awards.unlock('first-run');
    if (codeEdited) awards.unlock('first-edit');
    if (cart.files.filter((f) => f.name.endsWith('.js')).length >= 3) awards.unlock('many-files');
    // a crash last time and a clean second of play this time: the bug is fixed
    if (crashedBefore) setTimeout(() => { if (runtime.running && !problems.length) { awards.unlock('bug-fixed'); hadCrash = false; } }, 1000);
  }
}

function stop() {
  runtime.stop();
  showIdle(true);
}

// ---------- live editing: changes reach the running game without starting it over ----------
//
// Code is swapped in a moment after you stop typing; the game keeps its values (the rules are in
// src/console/hot-reload.js). Art, colours and maps are copied in as you draw. Sound data is
// shared with the console already. Only your own project is live, never a Guide demo.
// Run (Ctrl/⌘ + Enter) still starts the game from the beginning.

let live = true;
try { live = localStorage.getItem('rna.live') !== 'off'; } catch { /* no storage: stays on */ }
let liveTimer = null, liveFlash = null, liveError = null, liveArtQueued = false;
const liveOn = () => live && runtime.running && runtime.cart === cart;

function liveShow(text = '', kind = '', title = '') {
  const el = $('#live-status');
  el.textContent = text;
  el.className = `live-status ${kind}`;
  el.title = title;
}
function liveIdle() {
  const b = $('#btn-live');
  b.classList.toggle('on', live);
  b.setAttribute('aria-pressed', String(live));
  if (liveError && liveOn()) return;
  liveShow(liveOn() ? 'live' : '', '', liveOn() ? 'Changes you make show up in the running game.' : '');
}
/** The game started or stopped. While it runs, the Run button under the screen says Restart. */
function liveState(on) {
  clearTimeout(liveTimer);
  if (liveError) { liveError = null; editors.code.setLiveError(null); }
  queueMicrotask(() => {         // (the console flips "running" just after telling us)
    // Restart only when it is your own game running; during a Guide demo the button runs your project
    const mine = on && runtime.cart === cart;
    const b = $('#btn-run2');
    b.textContent = mine ? 'Restart' : 'Run';      // css/app.css draws the picture beside the word
    b.classList.toggle('restart', mine);
    b.title = mine ? 'Start the game again from the beginning (Ctrl/⌘ + Enter). Use it when a live edit leaves things in an odd state.' : 'Run your game (Ctrl/⌘ + Enter)';
    liveIdle();
  });
}
/** Something was edited: app.changed() calls this. */
function liveChanged(what) {
  if (loadingCart || !liveOn()) return;
  if (what === 'code') { clearTimeout(liveTimer); liveTimer = setTimeout(liveNow, 300); return; }
  if (liveArtQueued) return;
  liveArtQueued = true;          // a brush stroke reports many changes: copy them in one go
  setTimeout(() => {
    liveArtQueued = false;
    if (!liveOn()) return;
    runtime.syncAssets(cart);
    if (runtime.paused) runtime.redraw();
  }, 30);
}
/** Put the code as it is right now into the running game (after a pause in typing, on save, on :w). */
function liveNow() {
  clearTimeout(liveTimer);
  if (!liveOn() || !runtime.project) return;
  const files = {};
  for (const name of runtime.project.names()) files[name] = null;      // a file that was deleted
  for (const f of cart.files) files[f.name] = f.code;
  liveResult(runtime.swapCode(files));
}
function liveResult(r) {
  if (!r || r.notRunning) return;
  if (r.ok) {
    if (liveError) { liveError = null; editors.code.setLiveError(null); }
    if (!r.reloaded?.length) return liveIdle();
    // a paused game draws once now; if that crashes the change is undone and onLive has already said "went back"
    if (runtime.paused) runtime.redraw();
    if (liveError) return;
    awards.unlock('live-edit');
    liveShow('updated', 'good', 'The running game has your change.');
    clearTimeout(liveFlash);
    liveFlash = setTimeout(liveIdle, 1200);
    return;
  }
  // Half-typed code is normal: say so quietly here and on the line, not in the Output panel.
  const e = liveError = r.error || {};
  clearTimeout(liveFlash);
  const where = `${e.file || 'main.js'}${e.line ? ` line ${e.line}` : ''}`;
  liveShow(`${r.undone ? 'went back' : 'waiting'}: ${where}`, 'bad',
    `${r.undone ? 'The new code stopped the game, so it went back to the code from before.' : 'The game keeps its old code until this is fixed.'}\n${e.message || ''}${e.hint ? '\n' + e.hint : ''}\n(Click to go to the line.)`);
  editors.code.setLiveError(e);
}
$('#btn-live').addEventListener('click', () => {
  live = !live;
  try { localStorage.setItem('rna.live', live ? 'on' : 'off'); } catch { /* not kept */ }
  if (!live && liveError) { liveError = null; editors.code.setLiveError(null); }
  liveIdle();
  if (live) liveNow();
  toast(live ? 'Live editing is on: changes show up in the running game.' : 'Live editing is off: changes show up the next time you press Run.');
});
$('#live-status').addEventListener('click', () => { if (liveError) openTab('code', { file: liveError.file || 'main.js', line: liveError.line }); });
app.liveNow = liveNow;
liveIdle();

// ---------- settings: themes, colours, fonts ----------

// Extra choices the screen frame adds to Settings > Console (frame colours, screen filters).
const settingsExtras = {
  shells: Object.fromEntries(SHELLS.map(([k, color]) => [k, { label: k, color }])),
  filters: Object.fromEntries(FILTERS.map(([k, label]) => [k, { label }])),
};
const settingsHooks = [(key) => {
  if (key === 'shell') device.setShell(settings.shell);
  if (key === 'filter') device.setFilter(settings.filter);
  if (key === 'volume') { sound.setVolume(settings.volume); $('#volume').value = settings.volume; }
  if (key === 'bootScreen' && !runtime.running) showIdle(true);
  if (key === 'minimap') editors.code.setMinimap(settings.minimap);
}];      // (key) => void, called after a setting changes
function openSettings() {
  const body = h('div');
  const m = modal([h('h2', {}, 'Settings'), body, h('div.actions', {}, h('button.btn.primary', { onclick: () => m.close() }, 'Done'))], { wide: true });
  mountSettings(body, settings, {
    ...settingsExtras,
    vimOpt: { on: vimKeysOn, set: setVimKeys },
    onChange: (key) => {
      if (key === 'copied') toast('Colours copied. Paste them in Settings on another computer.', 'good');
      else if (key === 'paste-failed') toast('That does not look like copied colours.', 'bad');
      for (const fn of settingsHooks) fn(key);
    },
  });
}
$('#btn-settings').addEventListener('click', openSettings);
sound.setVolume(settings.volume);
$('#volume').value = settings.volume;
$('#volume').addEventListener('input', (e) => { settings.volume = +e.target.value; sound.setVolume(settings.volume); saveSettings(settings); });

// ---------- trophies ----------

$('#btn-awards').addEventListener('click', () => {
  const body = h('div');
  body.innerHTML = awards.listHtml();
  const m = modal([h('h2', {}, `Trophies · ${awards.count} of ${awards.total}`),
    h('p', {}, 'Little badges for things you have tried. None of them need you to be good at games.'), body,
    h('div.actions', {}, h('button.btn.primary', { onclick: () => m.close() }, 'Close'))], { wide: true });
});
renderAwardCount();
// editors that draw on canvases (piano roll, sound graphs) repaint in the new colours
window.addEventListener('rna-theme', () => { try { editors[activeTab]?.show(); } catch { /* not built yet */ } });

$('#btn-run').addEventListener('click', run);
$('#btn-run2').addEventListener('click', run);
$('#btn-stop').addEventListener('click', stop);
$('#btn-pause').addEventListener('click', () => {
  runtime.setPaused(!runtime.paused);
  $('#btn-pause').textContent = runtime.paused ? 'Resume' : 'Pause';
  $('#btn-step').disabled = !runtime.paused;
  canvas.focus();
});
$('#btn-step').addEventListener('click', () => { if (runtime.running && runtime.paused) runtime.step(); });
$('#btn-full').addEventListener('click', () => { $('#screen-wrap').requestFullscreen?.(); canvas.focus(); });

// The game only gets the keyboard while the screen has focus, so typing in an
// editor never moves the player (and playing never types into your code).
canvas.addEventListener('focus', () => { input.enabled = runtime.running; });
canvas.addEventListener('blur', () => { input.enabled = false; input.releaseKeys(); });
canvas.addEventListener('mousedown', () => canvas.focus());

document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key === 'Enter') { e.preventDefault(); run(); return; }
  if (e.key === 'Escape' && document.activeElement === canvas && runtime.running && !document.fullscreenElement) { stop(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveNow(); return; }
  // undo / redo for the art, map and sound editors (the code editor has its own)
  if (mod && e.key.toLowerCase() === 'z' && activeTab !== 'code' && !isEditable(e.target) && !e.target.closest('.cm-editor')) {
    e.preventDefault();
    if (e.shiftKey) editors[activeTab].redo(); else editors[activeTab].undo();
  }
  if (mod && e.key.toLowerCase() === 'y' && activeTab !== 'code' && !isEditable(e.target) && !e.target.closest('.cm-editor')) {
    e.preventDefault();
    editors[activeTab].redo();
  }
});

setInterval(() => {
  const s = runtime.stats;
  $('#stat').textContent = runtime.running ? `${s.fps} fps · ${(s.updateMs + s.drawMs).toFixed(1)} ms` : (input.padName ? 'gamepad ready' : '');
  if (runtime.running && pane === 'output' && runtime.watches.size) renderPane();
  // the gamepad light, and trophies for things a running game did
  const pad = $('#pad-status');
  pad.textContent = input.padName ? 'gamepad ready · START runs' : 'no gamepad';
  pad.classList.toggle('on', !!input.padName);
  if (runtime.running) {
    if (runtime.watches.size || logs.length) awards.unlock('used-watch');
    if (input.device === 'pad' && input.padName) awards.unlock('used-pad');
    if (input.pointerUsed) awards.unlock('used-mouse');
    try { if (localStorage.getItem(`rna.save.${cart.name}`)) awards.unlock('saved-progress'); } catch { /* no storage */ }
  }
}, 400);
// Pressing anything on a gamepad hands the controls to the running game, even if you had
// clicked into an editor (unless a dialog is open or you are typing).
setInterval(() => {
  if (!runtime.running || document.activeElement === canvas || document.querySelector('.backdrop')) return;
  if (input.pads().any && !isEditable(document.activeElement)) canvas.focus();
}, 120);
window.addEventListener('gamepadconnected', (e) => toast(`Gamepad connected: ${e.gamepad.id.split('(')[0].trim()}`, 'good'));

// ---------- the panel under the screen ----------

function setPane(name) {
  pane = name;
  for (const b of document.querySelectorAll('#console-tabs button')) b.classList.toggle('on', b.dataset.pane === name);
  renderPane();
}
$('#console-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-pane]'); if (b) setPane(b.dataset.pane); });

function renderPane() {
  const body = $('#console-body');
  const count = $('#problem-count');
  count.hidden = !problems.length;
  count.textContent = problems.length;
  if (pane === 'output') {
    const kids = problems.map((p) => h('div.problem', {},
      h('button.where', { onclick: () => openTab('code', { file: p.file || 'main.js', line: p.line }) }, `${p.file || 'main.js'}${p.line ? `, line ${p.line}` : ''}`),
      h('div.msg', {}, p.message),
      p.hint ? h('div.tip', {}, p.hint) : null));
    if (runtime.watches.size) {
      kids.push(h('div.watch', {}, [...runtime.watches].flatMap(([k, v]) => [h('b', {}, k), h('span', {}, typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : typeof v === 'object' ? JSON.stringify(v) : String(v))])));
    }
    kids.push(...logs.slice(-200).map((l) => h('div.line', {}, l)));
    if (!kids.length) kids.push(h('div.hint', {}, 'Nothing yet. Errors show up here with the file and line; log("hello") prints here; watch("hp", hp) shows a live value.'));
    kids.push(h('label.field', { style: { marginTop: '10px' } }, h('input', { type: 'checkbox', checked: runtime.showHitboxes, onchange: (e) => { runtime.showHitboxes = e.target.checked; } }), 'Show hitboxes (boxes drawn with hitbox())'));
    const atEnd = body.scrollTop + body.clientHeight >= body.scrollHeight - 30;
    body.replaceChildren(...kids);
    if (atEnd && logs.length) body.scrollTop = body.scrollHeight;
  } else if (pane === 'controls') {
    const keyName = (code) => code.replace('Arrow', '').replace('Key', '').replace('ShiftLeft', 'Shift');
    // a game that reads the mouse uses the WASD layout (input.js): show every key that works
    const keymap = input.keymap;
    const rows = ['up', 'down', 'left', 'right', 'a', 'b', 'l', 'r', 'start', 'select'].map((b) => {
      const keys = Object.entries(keymap).filter(([code, v]) => v === b && code !== 'ShiftRight').map(([code]) => h('kbd', {}, keyName(code)));
      const padNames = { a: 'A (bottom) or Y', b: 'B (right) or X', l: 'L1 / L2', r: 'R1 / R2', start: 'Start', select: 'Select / Back' };
      return [h('span', {}, keys.flatMap((k, i) => (i ? [' ', k] : [k]))), h('span', {}, [h('b', {}, b.toUpperCase()), ` · gamepad: ${padNames[b] || 'D-pad or left stick'}`])];
    });
    body.replaceChildren(...[
      h('p.hint', { style: { marginTop: 0 } }, 'Click the game screen first so it has the keyboard. A gamepad works as soon as you press a button on it.'),
      input.wasd && h('p.hint', {}, 'This game uses the mouse, so W A S D move as well as the arrows, and L and R are on Q and E.'),
      h('div.keys-help', {}, rows.flat()),
      h('p.hint', {}, h('kbd', {}, 'Esc'), ' stops the game. ', h('kbd', {}, 'Ctrl/⌘ Enter'), ' runs it from anywhere.'),
    ].filter(Boolean));
  } else {
    const search = h('input.text.ref-search', { type: 'text', placeholder: 'Search the console functions…', spellcheck: false });
    const out = h('div');
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const kids = [];
      for (const [id, title] of API_GROUPS) {
        const names = Object.keys(API_DOCS).filter((n) => API_DOCS[n].group === id && (!q || n.toLowerCase().includes(q) || API_DOCS[n].doc.toLowerCase().includes(q)));
        if (!names.length) continue;
        kids.push(h('div.ref-group', {}, title));
        for (const n of names) kids.push(h('div.ref-item', {}, h('code', {}, signature(n)), h('p', {}, API_DOCS[n].doc), h('pre', {}, API_DOCS[n].ex)));
      }
      out.replaceChildren(...(kids.length ? kids : [h('div.hint', {}, 'Nothing matches.')]));
    };
    search.addEventListener('input', draw);
    body.replaceChildren(search, out);
    draw();
  }
}

// ---------- the project list (left) ----------

let projectRenderQueued = false;
function scheduleProjectRender() {
  if (projectRenderQueued) return;
  projectRenderQueued = true;
  setTimeout(() => { projectRenderQueued = false; renderProject(); }, 250);
}

async function addFile() {
  if (cart.files.length >= FILE_COUNT) return toast(`A project can hold ${FILE_COUNT} files.`, 'bad');
  let name = await promptBox({ title: 'New file', label: 'A name ending in .js (code) or .json (data). Use a slash for folders, like scenes/title.js', value: 'player.js', confirm: 'Create' });
  if (name === null) return;
  if (!/\.\w+$/.test(name)) name += '.js';
  if (!validFileName(name)) return toast('Use letters, numbers, - and _ in file names, ending in .js or .json', 'bad');
  if (cart.files.some((f) => f.name === name)) return toast('There is already a file with that name.', 'bad');
  const base = name.split('/').pop().replace(/\.\w+$/, '');
  const code = name.endsWith('.json') ? '{\n  \n}\n'
    : `// ${name}\n// Share things with other files using "export", and bring them in with:\n//   import { ${base} } from './${name}';\n\nexport const ${/^[A-Za-z_$][\w$]*$/.test(base) ? base : 'thing'} = {\n  \n};\n`;
  cart.files.push({ name, code });
  cart.files.sort((a, b) => (a.name === 'main.js' ? -1 : b.name === 'main.js' ? 1 : a.name.localeCompare(b.name)));
  editors.code.filesChanged();
  app.changed('code');
  openTab('code', { file: name });
}

async function renameFile(f) {
  const name = await promptBox({ title: `Rename ${f.name}`, label: 'Files that import it will need their import line updated too.', value: f.name, confirm: 'Rename' });
  if (name === null || name === f.name) return;
  if (!validFileName(name)) return toast('Use letters, numbers, - and _ in file names, ending in .js or .json', 'bad');
  if (cart.files.some((x) => x.name === name)) return toast('There is already a file with that name.', 'bad');
  const from = f.name;
  f.name = name;
  editors.code.filesChanged([from, name]);
  app.changed('code');
  renderProject();
}

async function deleteFile(f) {
  if (!await confirmBox({ title: `Delete ${f.name}?`, body: 'The file is removed from the project. This cannot be undone.', confirm: 'Delete' })) return;
  cart.files = cart.files.filter((x) => x !== f);
  editors.code.filesChanged();
  app.changed('code');
  renderProject();
}

function renderProject() {
  const host = $('#project');
  const kids = [];
  const section = (title, onAdd, addTitle) => kids.push(h('h3', {}, title, onAdd ? h('button', { title: addTitle, onclick: onAdd }, '+') : null));
  const item = (label, icon, on, onclick, extra = {}) => h(`button.item${on ? '.on' : ''}${extra.cls || ''}`, { onclick, title: extra.title || label, ondblclick: extra.ondblclick },
    h(`span.icon.ico.i-${icon}`), h('span.name', {}, label), extra.tail || null);

  // code files, grouped by folder
  section('Code', addFile, 'Add a code or data file');
  const errFile = problems[0] ? (problems[0].file || 'main.js') : null;
  let lastFolder = '';
  for (const f of cart.files) {
    const parts = f.name.split('/'), folder = parts.slice(0, -1).join('/');
    if (folder !== lastFolder) { if (folder) kids.push(h('div.folder', {}, '▾ ' + folder + '/')); lastFolder = folder; }
    const tail = f.name === 'main.js' ? null : h('span', {},
      h('button.x', { title: 'Rename', onclick: (e) => { e.stopPropagation(); renameFile(f); } }, '✎'),
      h('button.x', { title: 'Delete', onclick: (e) => { e.stopPropagation(); deleteFile(f); } }, '×'));
    kids.push(item(parts.pop(), f.name.endsWith('.json') ? 'json' : 'file', activeTab === 'code' && editors.code.currentFile === f.name,
      () => openTab('code', { file: f.name }), { cls: (folder ? '.indent' : '') + (errFile === f.name ? '.err' : ''), title: f.name, tail }));
  }

  section('Art');
  kids.push(item('Tile sheet & palettes', 'tiles', activeTab === 'art', () => openTab('art')));
  for (const a of cart.anims) kids.push(item(a.name, 'anim', false, () => openTab('art', { anim: a.name }), { cls: '.indent', title: `Animation "${a.name}": ${a.frames.length} frames of ${a.w * 8}×${a.h * 8}` }));

  section('Maps', cart.maps.length < MAP_COUNT ? async () => {
    const name = await promptBox({ title: 'New map', label: 'A name for the map (you use it in code: usemap("name")).', value: `map ${cart.maps.length}`, confirm: 'Create' });
    if (name === null) return;
    const wanted = (name.trim() || `map ${cart.maps.length}`).slice(0, 24);
    const i = addMap(cart, newMap(wanted));
    if (i < 0) { toast(`A project can hold ${MAP_COUNT} maps`); return; }
    if (cart.maps[i].name !== wanted) toast(`Called it "${cart.maps[i].name}": another map is already called "${wanted}"`);
    app.changed('maps');
    openTab('maps', { map: i });
  } : null, 'Add a map');
  cart.maps.forEach((m, i) => kids.push(item(m.name, 'map', false, () => openTab('maps', { map: i }), { title: `${m.name}: ${m.w}×${m.h} tiles` })));

  section('Music');
  let anySong = false;
  for (let i = 0; i < SONG_COUNT; i++) if (songUsed(cart, i)) { anySong = true; kids.push(item(cart.songs[i].name || `song ${i}`, 'note', false, () => openTab('music', { song: i }))); }
  if (!anySong) kids.push(h('div.empty', {}, 'No songs yet'));
  kids.push(h('div.folder', {}, 'Instruments'));
  for (let i = 0; i < INSTRUMENT_COUNT; i++) if (cart.instruments[i]) kids.push(item(cart.instruments[i].name, 'wave', false, () => openTab('music', { instrument: i }), { cls: '.indent' }));

  section('Sound effects');
  let anySfx = false;
  for (let i = 0; i < SFX_COUNT; i++) if (sfxUsed(cart, i)) { anySfx = true; kids.push(item(cart.sfx[i].name || `sfx ${i}`, 'spark', false, () => openTab('sfx', { sfx: i }))); }
  if (!anySfx) kids.push(h('div.empty', {}, 'No sound effects yet'));

  const top = host.scrollTop;
  host.replaceChildren(...kids);
  host.scrollTop = top;
}

// ---------- the Guide: demos, "open" links and its address ----------
//
// A demo from the Guide (a ```demo block, see src/editors/guide.js) runs on the real console as
// a throwaway project. The open project (`cart`) is never touched or saved over: pressing Run
// plays your own game again, exactly as before. Rather than thread "is this a demo?" through
// run() and the console's callbacks above, the few places a demo must hear about are wrapped here.

let demo = null;        // { cart, hooks } while a demo is playing on the console
let demoBox = null;     // the hooks of the last demo box, until something else uses the console
let demoSwap = null;    // the console's own swapCode (change the code of a running game), if it has one

{
  const boot = runtime.boot.bind(runtime), onError = runtime.onError, onState = runtime.onState;
  // anything else starting (your project, usually) takes the console away from the demo
  runtime.boot = (c) => {
    if (demoBox && c !== demo?.cart) { demoBox.onEnd?.(); demoBox = null; demo = null; }
    return boot(c);
  };
  // a demo's mistakes are shown under its box in the Guide, not on your code
  runtime.onError = (e) => { if (demo) demo.hooks.onError?.(e); else onError(e); };
  runtime.onState = (on) => {
    onState(on);
    if (on || !demo) return;
    const d = demo;
    d.hooks.onStop?.();
    // forget the demo once this stop has been dealt with (a crash reports its error right after stopping)
    queueMicrotask(() => { if (demo === d && !runtime.running) demo = null; });
  };
  // Live editing (runtime.swapCode): new code that crashes within two seconds is undone by the
  // console, which reports it through onLive. For a demo that message belongs under its box too.
  const onLive = runtime.onLive;
  runtime.onLive = (r) => {
    if (!demo) return onLive?.(r);
    if (r && r.ok === false) demo.hooks.onProblem?.(r.error);
  };
  // While a demo plays, typing in the Code tab must not put your project's code into the demo.
  if (typeof runtime.swapCode === 'function') {
    demoSwap = runtime.swapCode.bind(runtime);
    runtime.swapCode = (...args) => (demo && runtime.running ? { ok: true } : demoSwap(...args));
  }
}

/**
 * Play `code` (a whole one-file game) on the console as a temporary project.
 * hooks: { onError(e), onProblem(e), onOk(), onStop(), onEnd() } tell the demo box what happened.
 * opts: { focus, title, cart } where cart is a ready-made project to run the code in (default: an empty one).
 * Returns false if it stopped with an error straight away.
 */
function runDemo(code, hooks = {}, { focus = true, title = '', cart: lent = null } = {}) {
  runtime.stop();
  if (demoBox && demoBox !== hooks) demoBox.onEnd?.();
  sound._ensure();          // this click is what allows the browser to make sound
  // (build-along: a lesson may lend a project with art and sounds in it; see src/lessons/)
  const temp = lent || emptyCart(title || 'guide demo');
  temp.files = [{ name: 'main.js', code }];
  demoBox = hooks;
  demo = { cart: temp, hooks };
  logs = [];
  const ok = runtime.boot(temp);
  if (!ok) demo = null;
  renderPane();
  if (ok && focus) { canvas.focus(); input.enabled = true; }
  return ok;
}

/**
 * The code in a playing demo's box changed. If the console can swap code in a running game, do
 * that (the game keeps its state) and return true; otherwise return false and the box starts it again.
 */
function updateDemo(code) {
  if (!demo || !runtime.running || !demoSwap) return false;
  demo.cart.files[0].code = code;
  let res;
  try { res = demoSwap({ 'main.js': code }); } catch (e) { res = { ok: false, error: e }; }
  if (!demo) return true;     // the new code crashed the game: onError has already told the box
  if (res && res.ok === false) demo.hooks.onProblem?.(res.error); else demo.hooks.onOk?.();
  return true;
}

/** "Keep as a project": a new project of your own that starts with the demo's code. */
async function keepDemo(code, title = '', lent = null) {
  await saveNow();
  runtime.stop();
  if (demoBox) { demoBox.onEnd?.(); demoBox = null; demo = null; }
  const next = lent || emptyCart((title || 'guide demo').slice(0, 32));     // (build-along: the lesson's art and sounds come too)
  next.files = [{ name: 'main.js', code }];
  setCart(next);
  openTab('code');
  toast(`Made a new project, "${next.name}". The one you had open is in Project → My projects.`, 'good');
}

const exampleNames = new Map();     // example id -> the name its project gets
/** The welcome window: the lesson, the game on the console, or an empty project (src/welcome.js). */
function welcome() {
  showWelcome(modal, {
    lesson: () => openTab('guide', { page: 'build-acorn-rush' }),
    play: run,
    blank: newProject,
    examples: showExamples,
  }, `“${cart.name}”`);
}

/**
 * An "open:" link in the Guide: open an example game in the Code tab at `file`, with the first
 * `find` selected. If that example is the open project already, nothing is rebuilt; if you opened
 * it before, your copy on the shelf is used (so the shelf does not fill up with duplicates).
 */
async function openExample({ example, file = 'main.js', find = '' }) {
  const ex = EXAMPLES.find((e) => e.id === example);
  if (!ex) return toast(`There is no example game called "${example}".`, 'bad');
  const has = (c) => c.files.some((f) => f.name === file);
  try {
    if (!exampleNames.has(ex.id)) exampleNames.set(ex.id, ex.build().name);
    const name = exampleNames.get(ex.id);
    if (!(cart.name === name && has(cart))) {
      await saveNow();
      const kept = (await storage.listProjects()).filter((p) => p.name === name && p.id !== projectId).sort((a, b) => b.updated - a.updated)[0];
      const data = kept ? await storage.loadProject(kept.id) : null;
      const mine = data ? fromJSON(data) : null;
      if (mine && has(mine)) setCart(mine, kept.id);
      else { setCart(ex.build()); awards.unlock('first-example'); if (awards.remember('examples', ex.id) >= EXAMPLES.length) awards.unlock('all-examples'); }
      toast(`Opened "${name}". The Guide tab takes you back to the page.`, 'good');
    }
  } catch (e) { console.error(e); return toast('That example failed to load: ' + e.message, 'bad'); }
  if (!has(cart)) { openTab('code'); return toast(`"${cart.name}" has no file called ${file}.`, 'bad'); }
  openTab('code', { file });
  if (!editors.code.reveal(file, find)) toast(`"${find}" is not in ${file} any more (the code has changed).`);
}

/** Is a game other than this demo or lesson on the console? (a box then waits for its Run button instead of taking over) */
const gameBusy = () => runtime.running && !demo;
Object.assign(app, { runDemo, updateDemo, stopDemo: stop, keepDemo, openExample, gameBusy });
// build-along lessons in the Guide (src/editors/build-along.js): a trophy for finishing one
app.award = (id) => awards.unlock(id);

/** index.html#guide/<page> (or #guide/<page>#<heading>) opens the Guide there; #open/… follows an "open:" link. */
function followAddress() {
  const m = /^#(guide|open)\/(.+)$/.exec(location.hash);
  if (!m) return;
  if (m[1] === 'guide') {
    const [page, hash] = m[2].split('#');
    openTab('guide', { page, hash });
  } else {
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* not allowed here */ }
    editors.guide.follow(m[2]);
  }
}
window.addEventListener('hashchange', followAddress);

// ---------- start up ----------

window.addEventListener('beforeunload', () => { if (dirty) saveNow(); });

(async function start() {
  let loaded = false;
  try {
    const id = storage.getCurrentId();
    const data = id ? await storage.loadProject(id) : null;
    if (data) { setCart(fromJSON(data), id); loaded = true; }
  } catch (e) { console.warn('Could not open the last project:', e); }
  if (!loaded) {
    // first visit: start with the first example so there is something to play
    let first = null;
    try { first = EXAMPLES[0]?.build(); } catch (e) { console.warn(e); }
    setCart(first || emptyCart('my game'));
  }
  renderPane();
  followAddress();     // index.html#guide/<page> opens the Guide there
  // A first visit is greeted with where to start, unless a link already said where to go.
  if (!loaded && !location.hash) welcome();
})();

// for the browser's developer console, and for automated checks
window.rna = { app, runtime, gfx, input, sound, editors, get cart() { return cart; }, setCart, run, stop, openTab, newInstrument, escapeHtml, runDemo, openExample };
