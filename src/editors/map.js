// =====================================================================
//  map.js: the MAPS tab, a small and friendly tile-map editor
// ---------------------------------------------------------------------
//  A map is a grid of cells, each showing one 8x8 tile from the ART
//  tab's tile sheet. Every map has four layers that the game draws
//  bottom (0) to top (3), usually with the characters in between.
//
//  The screen:
//    top bar      which map, "Map settings" (rename, resize, copy,
//                 delete, export), zoom and view switches
//    left strip   the tools: stamp, eraser, rectangle, fill, pick, select
//    middle       the map itself
//    right side   layers, painting options (flip, palette) and the tile
//                 sheet, where you pick what to stamp
//
//  How it stays fast: only the cells you can see are drawn, into one
//  small pixel buffer that is then scaled up, and only when something
//  changed (one redraw per animation frame at most). A 256x256 map
//  costs the same to show as a tiny one.
//
//  Undo keeps copies ("snapshots") of just what a change touches: one
//  layer for a brush stroke, the whole map for a resize. The pure data
//  work (resize, flood fill, stamps, CSV) lives in map-ops.js.
// =====================================================================

import {
  TILE_COUNT, SHEET_COLS, SHEET_PX, MAP_COUNT, MAP_MAX, LAYER_COUNT, CELL_TILE, CELL_FLIPX, CELL_FLIPY, rgb15to24,
} from '../console/specs.js';
import { h, UndoStack, pixelColors, blitTile, blitCell, download, pickFile, clamp } from './shared.js';
import { resizedLayers, cellsCutOff, copyRegion, floodCells, stampCells, layerToCsv, csvToTiles } from './map-ops.js';

const ZOOMS = [1, 2, 3, 4];
const LAYER_NAMES = ['0 · back', '1', '2', '3 · front'];
const UNDO_STEPS = 100;
const UNDO_BYTES = 16 * 1024 * 1024;   // a full 256x256 map is 512 KB per snapshot, so cap by size too
// The dark colours behind the map (same family as --canvas in app.css), as ImageData pixels (ABGR).
const BG_A = 0xff30252b, BG_B = 0xff392c33, BG_RGB = [0x2b, 0x25, 0x30];

const svg = (paths) => `<svg viewBox="0 0 24 24">${paths}</svg>`;
const ICONS = {
  stamp: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>'),
  erase: svg('<path d="M9 19l-5-5L14 4l6 6-9 9z"/><path d="M9 9l6 6"/><path d="M9 19h11"/>'),
  rect: svg('<rect x="4" y="6" width="16" height="12" rx="1"/><path d="M8 10h8M8 14h8"/>'),
  fill: svg('<path d="M5 13l7-7 7 7-6 6a1.5 1.5 0 0 1-2 0z"/><path d="M12 6V3"/><path d="M5 13h14"/>'),
  pick: svg('<path d="M16 4a2.1 2.1 0 0 1 3 3l-3 3-3-3z"/><path d="M14 8l-9 9v3h3l9-9"/>'),
  select: svg('<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 3"/>'),
  undo: svg('<path d="M8 6L4 10l4 4"/><path d="M4 10h10a5 5 0 0 1 0 10h-3"/>'),
  redo: svg('<path d="M16 6l4 4-4 4"/><path d="M20 10H10a5 5 0 0 0 0 10h3"/>'),
  eye: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  eyeOff: svg('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><path d="M4 4l16 16"/>'),
};
const TOOLS = [
  ['stamp', 'B', 'Stamp: paint with the chosen tiles. Drag to keep stamping.'],
  ['erase', 'E', 'Eraser: empty the cells you drag over.'],
  ['rect', 'R', 'Rectangle: drag out an area and fill it with the stamp.'],
  ['fill', 'F', 'Fill: replace a whole patch of the same tile on this layer.'],
  ['pick', 'I', 'Pick: click a cell (or drag over a block) on the map to use it as the stamp. Right-click does the same with any tool.'],
  ['select', 'S', 'Select: drag out an area, then drag it to move it, or copy, cut, paste and delete.'],
];

export function createMapEditor(app) {
  // ---------- what the editor remembers ----------
  const st = {
    cur: 0,                 // which map
    layer: 0,               // the layer the tools edit
    visible: [true, true, true, true],
    dim: false,             // fade the layers you are not editing
    tool: 'stamp',
    zoom: 2,
    grid: true,
    big: false,             // 16x16 "big tile" grid, and stamps snap to it
    solid: false,           // tint cells whose tile has flag 0
    flipX: false, flipY: false,
    pal: -1,                // -1 = the tile's own palette, else force 0-15
    sheetZoom: 2,
  };
  let stamp = sheetStamp(1, 0, 1, 1);   // what the stamp tool paints: { w, h, cells, raw, tx, ty }
  let eff = null;                       // the stamp with options applied (made when needed)
  let sel = null;                       // selected area { x, y, w, h }
  let float = null;                     // cells lifted off the map, being moved or pasted { x, y, w, h, cells, canvas, pasted }
  let clip = null;                      // copied cells { w, h, cells }: survives switching maps
  let drag = null;                      // the mouse gesture in progress
  let mouse = null;                     // last pointer position over the map (client x, y)
  let spaceHeld = false;
  let lut = null, dimLut = null;        // colour tables for drawing
  let knownMaps = [];                   // the maps list as we last left it (to notice maps added elsewhere)
  let raf = 0, wheelAcc = 0;
  let buf = null;                       // { canvas, ctx, img, px, w, h }: the 1x pixel buffer for the visible cells

  const cart = () => app.cart;
  const map = () => cart().maps[st.cur];

  // ---------- undo ----------
  // `spec` says what the next snapshot should hold: which map, which layers, and
  // whether the list of maps (names, order) is part of it.
  let spec = { map: null, layers: [0], list: false };
  const undo = new UndoStack(() => {
    const m = spec.map;
    const layers = m.layers.map((l, i) => (spec.layers.includes(i) ? l.slice() : null));
    return {
      map: m, w: m.w, h: m.h, layers,
      list: spec.list ? cart().maps.slice() : null,
      names: spec.list || spec.names ? cart().maps.map((x) => [x, x.name]) : null,
      bytes: layers.reduce((n, l) => n + (l ? l.byteLength : 0), 0),
    };
  }, (s) => {
    if (s.list) cart().maps.splice(0, cart().maps.length, ...s.list);
    if (s.names) for (const [m, name] of s.names) m.name = name;
    if (s.layers.every(Boolean)) { s.map.w = s.w; s.map.h = s.h; }
    s.layers.forEach((l, i) => { if (l) s.map.layers[i] = l; });
    const i = cart().maps.indexOf(s.map);
    st.cur = i >= 0 ? i : clamp(st.cur, 0, cart().maps.length - 1);
  }, UNDO_STEPS);

  const ALL = [0, 1, 2, 3];
  /** Call before a change. layers: which layers it touches; list: true if maps are added, removed, renamed or resized. */
  function mark(layers = [st.layer], list = false) {
    spec = { map: map(), layers, list };
    undo.mark();
    let total = undo.past.reduce((n, s) => n + s.bytes, 0);
    while (total > UNDO_BYTES && undo.past.length > 1) total -= undo.past.shift().bytes;
  }
  function step(back) {
    if (drag) return;
    if (float) {                                   // something is being moved: put it back first
      const pasted = float.pasted;
      float = null;
      if (pasted) { redraw(); syncUI(); return; }  // a paste that was never dropped: nothing else to undo
    }
    const top = (back ? undo.past : undo.future).at(-1);
    if (!top) { app.toast(back ? 'Nothing to undo' : 'Nothing to redo'); redraw(); return; }
    // the opposite snapshot must hold the very same things, so redo can bring them back
    spec = { map: top.map, layers: ALL.filter((i) => top.layers[i]), list: !!top.list, names: !!top.names };
    if (back) undo.undo(); else undo.redo();
    sel = null;
    knownMaps = cart().maps.slice();
    app.changed('maps');
    layout(); syncUI(); redraw();
  }

  // ---------- building the screen ----------
  const btnToggle = (label, title, key, after) => h('button.btn.small', {
    title, onclick: () => { st[key] = !st[key]; after?.(); syncUI(); redraw(); },
  }, label);

  const mapSel = h('select.text.map-sel', { title: 'Which map to edit', onchange: () => setMap(+mapSel.value) });
  const settingsBtn = h('button.btn.small', {
    title: 'Rename, resize, copy or delete this map, or save it as a picture', onclick: () => toggleSettings(),
  }, 'Map settings ▾');
  const zoomSeg = h('div.seg', { title: 'Zoom (Ctrl + mouse wheel, or + and −)' },
    ZOOMS.map((z) => h('button', { onclick: () => setZoom(z) }, `${z}×`)));
  const gridBtn = btnToggle('Grid', 'Show a line around every tile (G)', 'grid');
  const bigBtn = btnToggle('Big tiles', 'Show a 16×16 grid and snap stamps to it: handy when your tiles are 2×2 blocks, as in most JRPGs (T)', 'big');
  const solidBtn = btnToggle('Solid', 'Tint the cells whose tile is marked solid (flag 0 in the ART tab)', 'solid');
  const topbar = h('div.bar', {},
    h('label.field', {}, 'Map', mapSel), settingsBtn, h('span.grow'),
    h('label.field', {}, 'Zoom', zoomSeg), gridBtn, bigBtn, solidBtn);

  // the settings panel (tucked away until asked for)
  const nameIn = h('input', { type: 'text', maxLength: 24, spellcheck: false, title: 'The name you use in code', onchange: rename });
  const wIn = h('input', { type: 'number', min: 1, max: MAP_MAX, title: 'Width in tiles (1 to 256)' });
  const hIn = h('input', { type: 'number', min: 1, max: MAP_MAX, title: 'Height in tiles (1 to 256)' });
  const dupBtn = h('button.btn.small', { title: 'Make a copy of this map', onclick: duplicate }, 'Duplicate');
  const delBtn = h('button.btn.small.danger', { title: 'Delete this map', onclick: remove }, 'Delete');
  const settings = h('div.settings.card', { hidden: true },
    h('label.field', {}, 'Name', nameIn),
    h('div.row', {},
      h('label.field', {}, 'Size', wIn), h('span.hint', {}, '×'), h('label.field', {}, hIn, 'tiles'),
      h('button.btn.small', { title: 'Change the size. What is already drawn stays in the top-left corner.', onclick: resize }, 'Resize')),
    h('div.hint', {}, 'Up to 256 × 256 tiles. One screen is 30 × 20.'),
    h('div.row', {}, dupBtn, delBtn),
    h('hr'),
    h('div.row', {}, h('button.btn.small', { title: 'Save the layers you can see as a PNG picture, in the real colours', onclick: exportPng }, 'Save as a picture (PNG)')),
    h('div.hint', {}, 'The active layer as a table of tile numbers (for spreadsheets and other tools):'),
    h('div.row', {},
      h('button.btn.small', { title: 'Save the active layer as a CSV file of tile numbers', onclick: exportCsv }, 'Export CSV'),
      h('button.btn.small', { title: 'Fill the active layer from a CSV file of tile numbers', onclick: importCsv }, 'Import CSV')));

  // tools
  const toolBtns = {};
  const tools = h('div.tools', {},
    TOOLS.map(([id, key, tip]) => (toolBtns[id] = h('button.tool', { title: `${tip} (${key})`, innerHTML: ICONS[id], onclick: () => setTool(id) }))),
    h('span.gap'),
    h('button.tool', { title: 'Undo (Ctrl+Z)', innerHTML: ICONS.undo, onclick: () => step(true) }),
    h('button.tool', { title: 'Redo (Ctrl+Shift+Z)', innerHTML: ICONS.redo, onclick: () => step(false) }));

  // the map view: a canvas the size of the window onto the map, with an invisible
  // scrolling box on top of it. The box only holds a spacer as big as the whole map,
  // so the browser gives us real scrollbars while we draw just the visible part.
  const canvas = h('canvas');
  const ctx = canvas.getContext('2d');
  const spacer = h('div.spacer');
  const scroller = h('div.scroller', { tabIndex: -1 }, spacer);
  const selBar = h('div.selbar', { hidden: true });
  const view = h('div.view.well', {}, canvas, scroller);
  const copyBtn = h('button.btn.small', { title: 'Copy the selection (Ctrl+C)', onclick: () => copySel(false) }, 'Copy');
  const cutBtn = h('button.btn.small', { title: 'Cut the selection (Ctrl+X)', onclick: () => copySel(true) }, 'Cut');
  const pasteBtn = h('button.btn.small', { title: 'Paste what you copied, also into another map (Ctrl+V). Drag it into place, then click outside it.', onclick: paste }, 'Paste');
  const clearBtn = h('button.btn.small', { title: 'Empty the selected cells (Delete)', onclick: deleteSel }, 'Delete');
  selBar.append(copyBtn, cutBtn, pasteBtn, clearBtn);

  // layers (front at the top, like a stack of sheets seen from above)
  const layerRows = [];
  const layerList = h('div.layers', {});
  for (let l = LAYER_COUNT - 1; l >= 0; l--) {
    const eye = h('button.eye', { onclick: () => { st.visible[l] = !st.visible[l]; syncUI(); redraw(); } });
    const name = h('button.name', { title: `Edit layer ${l} (press ${l})`, onclick: () => setLayer(l) }, `Layer ${LAYER_NAMES[l]}`);
    const row = h('div.layer', {}, eye, name);
    layerRows[l] = { row, eye };
    layerList.append(row);
  }
  const dimBtn = btnToggle('Dim others', 'Fade the layers you are not editing, so the active one stands out', 'dim');
  const layersCard = h('div.card', {},
    h('h3.split', {}, 'Layers', dimBtn), layerList,
    h('div.hint.pad', { title: 'Layers are drawn from 0 up, so layers 2 and 3 can be roofs and treetops that cover the characters.' },
      'Games usually draw characters between layers: ', h('code', {}, 'map(0, 1); sprites(); map(2, 3);')));

  // painting options
  const stampCv = h('canvas.stamp-cv', { width: 8, height: 8 });
  const stampInfo = h('div.hint');
  const flipXBtn = btnToggle('Flip ↔', 'Mirror the stamp left to right (X)', 'flipX', () => { eff = null; });
  const flipYBtn = btnToggle('Flip ↕', 'Turn the stamp upside down (Y)', 'flipY', () => { eff = null; });
  const palSel = h('select', { title: 'Which of the 16 palettes to paint with', onchange: () => { st.pal = +palSel.value; eff = null; syncUI(); redraw(); } },
    h('option', { value: -1 }, "tile's own"),
    Array.from({ length: 16 }, (_, i) => h('option', { value: i }, `palette ${i}`)));
  const paintCard = h('div.card', {},
    h('h3', {}, 'Stamp'),
    h('div.stamp-row', {}, h('div.stamp-box.well', {}, stampCv),
      h('div.col', {}, stampInfo, h('div.row', {}, flipXBtn, flipYBtn), h('label.field', {}, 'Colours', palSel))));

  // the tile sheet
  const sheetCv = h('canvas', { width: SHEET_PX, height: SHEET_PX });
  const sheetPick = h('div.pick');
  const sheetBox = h('div.sheet', {}, sheetCv, h('div.none', { title: 'Tile 0 is "empty": stamping it clears cells' }), sheetPick);
  const sheetScroll = h('div.sheet-scroll.well', {}, sheetBox);
  const sheetSeg = h('div.seg', { title: 'Zoom the tile sheet' }, [1, 2, 3].map((z) => h('button', { onclick: () => { st.sheetZoom = z; syncUI(); } }, `${z}×`)));
  const sheetInfo = h('div.hint.pad', {}, ' ');
  const tilesCard = h('div.card.tiles', {},
    h('h3.split', {}, h('span', { title: 'Click a tile to stamp with it. Drag over several to stamp them as one block.' }, 'Tiles'), sheetSeg),
    sheetScroll, sheetInfo);

  const side = h('div.side', {}, layersCard, paintCard, tilesCard);
  const statusL = h('span.pos');
  const statusR = h('span.about');
  // the copy / cut / paste buttons live in the status line (only with the Select tool), so they never cover the map
  const status = h('div.status', {}, selBar, statusL, h('span.grow'), statusR);
  const el = h('div.ed-map', {}, topbar, settings, h('div.main', {}, tools, view, side), status);

  // ---------- small helpers ----------
  function sheetStamp(tx, ty, w, hh) {
    const cells = new Uint16Array(w * hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) cells[y * w + x] = (ty + y) * SHEET_COLS + tx + x;
    return { w, h: hh, cells, raw: false, tx, ty };
  }
  /** A little canvas showing a block of cells, at 1 pixel per pixel. */
  function cellsCanvas(cells, w, hh) {
    const cv = document.createElement('canvas');
    cv.width = w * 8; cv.height = hh * 8;
    const c = cv.getContext('2d'), img = c.createImageData(cv.width, cv.height), px = new Uint32Array(img.data.buffer);
    for (let i = 0; i < cells.length; i++) blitCell(px, cv.width, cart(), lut, cells[i], (i % w) * 8, Math.floor(i / w) * 8);
    c.putImageData(img, 0, 0);
    return cv;
  }
  /** The stamp as it will really be painted (flips and palette applied), with a picture of it. */
  function effStamp() {
    if (!eff) {
      const cells = stampCells(stamp, st, cart().tilePal);
      eff = { w: stamp.w, h: stamp.h, cells, canvas: cellsCanvas(cells, stamp.w, stamp.h) };
    }
    return eff;
  }
  function readColours() {
    lut = pixelColors(cart());
    dimLut = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      if (!lut[i]) continue;
      const [r, g, b] = rgb15to24(cart().colors[i]);
      const mix = (v, k) => Math.round(v * 0.3 + BG_RGB[k] * 0.7);
      dimLut[i] = ((255 << 24) | (mix(b, 2) << 16) | (mix(g, 1) << 8) | mix(r, 0)) >>> 0;
    }
  }
  function drawSheet() {
    const c = sheetCv.getContext('2d'), img = c.createImageData(SHEET_PX, SHEET_PX), px = new Uint32Array(img.data.buffer);
    for (let n = 0; n < TILE_COUNT; n++) blitTile(px, SHEET_PX, cart(), lut, n, (n % SHEET_COLS) * 8, Math.floor(n / SHEET_COLS) * 8);
    c.putImageData(img, 0, 0);
  }
  const snap = (v) => (st.big ? v & ~1 : v);
  const rectOf = (a) => {   // a tidy { x, y, w, h } from two corners, clipped to the map
    const m = map();
    let x0 = clamp(Math.min(a.x0, a.x1), 0, m.w - 1), x1 = clamp(Math.max(a.x0, a.x1), 0, m.w - 1);
    let y0 = clamp(Math.min(a.y0, a.y1), 0, m.h - 1), y1 = clamp(Math.max(a.y0, a.y1), 0, m.h - 1);
    if (st.big) { x0 &= ~1; y0 &= ~1; x1 = Math.min(m.w - 1, x1 | 1); y1 = Math.min(m.h - 1, y1 | 1); }
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  };
  const inRect = (r, x, y) => !!r && x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

  /** Where the map's top-left corner sits in the view, in screen pixels. Small maps sit in the middle. */
  function origin() {
    const m = map(), T = 8 * st.zoom, vw = scroller.clientWidth, vh = scroller.clientHeight;
    const W = m.w * T, H = m.h * T;
    return {
      T, vw, vh,
      ox: W <= vw ? Math.floor((vw - W) / 2) : -Math.round(scroller.scrollLeft),
      oy: H <= vh ? Math.floor((vh - H) / 2) : -Math.round(scroller.scrollTop),
    };
  }
  /** The map cell under a screen position. */
  function cellAt(cx, cy) {
    const r = scroller.getBoundingClientRect(), o = origin(), m = map();
    const x = Math.floor((cx - r.left - o.ox) / o.T), y = Math.floor((cy - r.top - o.oy) / o.T);
    return { x, y, inside: x >= 0 && y >= 0 && x < m.w && y < m.h };
  }
  const hoverCell = () => (mouse ? cellAt(mouse.x, mouse.y) : null);

  /** Write a block of cells onto the active layer. Returns true if anything changed. */
  function put(x, y, w, hh, cells, skipEmpty) {
    const m = map(), layer = m.layers[st.layer];
    let changed = false;
    for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
      const mx = x + i, my = y + j, c = cells ? cells[j * w + i] : 0;
      if (mx < 0 || my < 0 || mx >= m.w || my >= m.h || (skipEmpty && !(c & CELL_TILE))) continue;
      if (layer[my * m.w + mx] !== c) { layer[my * m.w + mx] = c; changed = true; }
    }
    return changed;
  }
  // In a stamp of several tiles the gaps are "see-through": they leave the map alone.
  // A single empty tile is the exception, so stamping tile 0 erases.
  const stampSkips = (s) => s.w * s.h > 1;

  // ---------- drawing the map ----------
  function redraw() { if (!raf) raf = requestAnimationFrame(draw); }

  function fitCanvas() {
    const dpr = window.devicePixelRatio || 1, vw = scroller.clientWidth, vh = scroller.clientHeight;
    const w = Math.max(1, Math.round(vw * dpr)), hh = Math.max(1, Math.round(vh * dpr));
    if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; }
    canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
  }
  /** Make the scrolling area as big as the map at this zoom. */
  function layout() {
    const m = map();
    if (!m) return;
    spacer.style.width = m.w * 8 * st.zoom + 'px';
    spacer.style.height = m.h * 8 * st.zoom + 'px';
    fitCanvas();
  }

  function draw() {
    raf = 0;
    const m = map();
    if (el.hidden || !m || !scroller.clientWidth) return;
    if (!lut) readColours();
    fitCanvas();
    const dpr = canvas.width / scroller.clientWidth;
    const { T, vw, vh, ox, oy } = origin();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#211c25';
    ctx.fillRect(0, 0, vw, vh);

    // which cells can be seen
    const c0 = clamp(Math.floor(-ox / T), 0, m.w), c1 = clamp(Math.ceil((vw - ox) / T), 0, m.w);
    const r0 = clamp(Math.floor(-oy / T), 0, m.h), r1 = clamp(Math.ceil((vh - oy) / T), 0, m.h);
    const cols = c1 - c0, rows = r1 - r0;
    if (cols > 0 && rows > 0) {
      const bw = cols * 8, bh = rows * 8;
      if (!buf || buf.w < bw || buf.h < bh) {
        const cv = document.createElement('canvas');
        cv.width = Math.max(bw, buf?.w || 0); cv.height = Math.max(bh, buf?.h || 0);
        const c = cv.getContext('2d'), img = c.createImageData(cv.width, cv.height);
        buf = { canvas: cv, ctx: c, img, px: new Uint32Array(img.data.buffer), w: cv.width, h: cv.height };
      }
      const px = buf.px, stride = buf.w;
      // a soft checkerboard so empty cells read as "nothing here"
      for (let y = 0; y < bh; y++) {
        const ry = (y >> 3) + r0, base = y * stride;
        for (let x = 0; x < bw; x += 8) px.fill(((x >> 3) + c0 + ry) & 1 ? BG_A : BG_B, base + x, base + x + 8);
      }
      for (let l = 0; l < LAYER_COUNT; l++) {
        if (!st.visible[l]) continue;
        const cells = m.layers[l], table = st.dim && l !== st.layer ? dimLut : lut;
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
          const cell = cells[r * m.w + c];
          if (cell & CELL_TILE) blitCell(px, stride, cart(), table, cell, (c - c0) * 8, (r - r0) * 8);
        }
      }
      buf.ctx.putImageData(buf.img, 0, 0, 0, 0, bw, bh);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buf.canvas, 0, 0, bw, bh, ox + c0 * T, oy + r0 * T, cols * T, rows * T);

      if (st.solid) {
        const flags = cart().flags;
        ctx.fillStyle = 'rgba(232, 80, 60, 0.45)';
        for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
          for (let l = 0; l < LAYER_COUNT; l++) {
            if (st.visible[l] && (flags[m.layers[l][r * m.w + c] & CELL_TILE] & 1)) { ctx.fillRect(ox + c * T, oy + r * T, T, T); break; }
          }
        }
      }
      const lines = (every, style) => {
        ctx.strokeStyle = style; ctx.lineWidth = 1; ctx.beginPath();
        for (let c = Math.ceil(c0 / every) * every; c <= c1; c += every) { ctx.moveTo(ox + c * T + 0.5, oy + r0 * T); ctx.lineTo(ox + c * T + 0.5, oy + r1 * T); }
        for (let r = Math.ceil(r0 / every) * every; r <= r1; r += every) { ctx.moveTo(ox + c0 * T, oy + r * T + 0.5); ctx.lineTo(ox + c1 * T, oy + r * T + 0.5); }
        ctx.stroke();
      };
      if (st.grid && T >= 8) lines(1, 'rgba(255, 255, 255, 0.10)');
      if (st.big) lines(2, 'rgba(255, 255, 255, 0.30)');
    }
    ctx.strokeStyle = 'rgba(255, 248, 234, 0.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(ox - 0.5, oy - 0.5, m.w * T + 1, m.h * T + 1);

    // things floating above the map
    const box = (r, dash, colour = '#fff8ea') => {
      const x = ox + r.x * T + 0.5, y = oy + r.y * T + 0.5, w = r.w * T - 1, hh = r.h * T - 1;
      ctx.lineWidth = 1; ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.75)'; ctx.strokeRect(x, y, w, hh);
      if (dash) ctx.setLineDash([4, 4]);
      ctx.strokeStyle = colour; ctx.strokeRect(x, y, w, hh);
      ctx.setLineDash([]);
    };
    if (float) {
      ctx.drawImage(float.canvas, ox + float.x * T, oy + float.y * T, float.w * T, float.h * T);
      box(float, true);
    } else if (sel) box(sel, true);

    const hov = hoverCell();
    if (drag?.kind === 'rect' || drag?.kind === 'pick' || drag?.kind === 'select') {
      box(rectOf(drag), drag.kind !== 'rect', drag.kind === 'pick' ? '#f2c14e' : '#fff8ea');
    } else if (hov?.inside && !drag && !spaceHeld) {
      const x = snap(hov.x), y = snap(hov.y), one = st.big ? 2 : 1;
      if (st.tool === 'stamp' || st.tool === 'rect' || st.tool === 'fill') {
        const s = effStamp();
        ctx.globalAlpha = 0.75;
        ctx.drawImage(s.canvas, ox + x * T, oy + y * T, s.w * T, s.h * T);
        ctx.globalAlpha = 1;
        box({ x, y, w: s.w, h: s.h });
      } else if (st.tool === 'erase') box({ x, y, w: one, h: one }, false, '#e98b4b');
      else if (st.tool === 'pick') box({ x: hov.x, y: hov.y, w: 1, h: 1 }, false, '#f2c14e');
    }
    showStatus(hov);
  }

  function showStatus(hov) {
    const m = map();
    if (!hov?.inside) { statusL.textContent = 'Move over the map to see where you are'; return; }
    const c = m.layers[st.layer][hov.y * m.w + hov.x], t = c & CELL_TILE;
    const extra = t ? ` (palette ${c >> 12}${c & CELL_FLIPX ? ', flipped ↔' : ''}${c & CELL_FLIPY ? ', flipped ↕' : ''})` : '';
    statusL.textContent = `cell ${hov.x}, ${hov.y} · pixel ${hov.x * 8}, ${hov.y * 8} · ${t ? `tile ${t}${extra}` : 'empty'}`;
  }

  // ---------- keeping the controls in step ----------
  function syncUI() {
    const m = map(), maps = cart().maps;
    if (!m) return;
    mapSel.replaceChildren(...maps.map((x, i) => h('option', { value: i }, `${i} · ${x.name}`)));
    mapSel.value = st.cur;
    if (document.activeElement !== nameIn) nameIn.value = m.name;
    if (document.activeElement !== wIn) wIn.value = m.w;
    if (document.activeElement !== hIn) hIn.value = m.h;
    dupBtn.disabled = maps.length >= MAP_COUNT;
    dupBtn.title = dupBtn.disabled ? `A project can hold ${MAP_COUNT} maps, and this one is full` : 'Make a copy of this map';
    delBtn.disabled = maps.length <= 1;
    delBtn.title = delBtn.disabled ? 'A project always keeps at least one map' : 'Delete this map';
    [...zoomSeg.children].forEach((b, i) => b.classList.toggle('on', ZOOMS[i] === st.zoom));
    [...sheetSeg.children].forEach((b, i) => b.classList.toggle('on', i + 1 === st.sheetZoom));
    gridBtn.classList.toggle('on', st.grid);
    bigBtn.classList.toggle('on', st.big);
    solidBtn.classList.toggle('on', st.solid);
    flipXBtn.classList.toggle('on', st.flipX);
    flipYBtn.classList.toggle('on', st.flipY);
    palSel.value = st.pal;
    dimBtn.classList.toggle('on', st.dim);
    for (const [id, b] of Object.entries(toolBtns)) b.classList.toggle('on', id === st.tool);
    layerRows.forEach(({ row, eye }, l) => {
      row.classList.toggle('on', l === st.layer);
      row.classList.toggle('off', !st.visible[l]);
      eye.innerHTML = st.visible[l] ? ICONS.eye : ICONS.eyeOff;
      eye.title = st.visible[l] ? `Hide layer ${l}` : `Show layer ${l}`;
    });
    selBar.hidden = st.tool !== 'select';
    const has = !!(sel || float);
    copyBtn.disabled = cutBtn.disabled = clearBtn.disabled = !has;
    pasteBtn.disabled = !clip;
    view.dataset.tool = spaceHeld ? 'pan' : st.tool;

    statusR.replaceChildren(`${m.w} × ${m.h} tiles · ${m.w * 8} × ${m.h * 8} px · `,
      h('code', { title: 'Write this in your game\'s code to use this map' }, `usemap(${JSON.stringify(m.name)})`));

    // the tile sheet and the stamp preview
    const z = st.sheetZoom;
    sheetBox.style.width = sheetBox.style.height = SHEET_PX * z + 'px';
    sheetBox.style.setProperty('--t', 8 * z + 'px');
    sheetPick.hidden = stamp.raw;
    if (!stamp.raw) {
      Object.assign(sheetPick.style, { left: stamp.tx * 8 * z + 'px', top: stamp.ty * 8 * z + 'px', width: stamp.w * 8 * z + 'px', height: stamp.h * 8 * z + 'px' });
    }
    if (lut) {
      const s = effStamp(), k = Math.max(1, Math.min(4, Math.floor(48 / (8 * Math.max(s.w, s.h)))));
      stampCv.width = s.w * 8; stampCv.height = s.h * 8;
      stampCv.getContext('2d').drawImage(s.canvas, 0, 0);
      const fit = Math.min(k, 48 / (8 * Math.max(s.w, s.h)));
      stampCv.style.width = s.w * 8 * fit + 'px'; stampCv.style.height = s.h * 8 * fit + 'px';
    }
    const first = stamp.cells[0] & CELL_TILE;
    stampInfo.textContent = stamp.raw ? `${stamp.w} × ${stamp.h} cells picked from the map`
      : stamp.w * stamp.h > 1 ? `${stamp.w} × ${stamp.h} tiles, from tile ${first}`
        : first ? `Tile ${first}` : 'Tile 0: empty (erases)';
  }

  // ---------- choosing things ----------
  function setMap(i) {
    dropFloat();
    st.cur = clamp(i | 0, 0, cart().maps.length - 1);
    sel = null; drag = null;
    scroller.scrollLeft = scroller.scrollTop = 0;
    layout(); syncUI(); redraw();
  }
  function setLayer(l) {
    dropFloat();
    st.layer = clamp(l, 0, LAYER_COUNT - 1);
    if (!st.visible[st.layer]) st.visible[st.layer] = true;   // editing a layer you cannot see is no fun
    syncUI(); redraw();
  }
  function setTool(t) {
    if (t !== 'select') { dropFloat(); sel = null; }
    st.tool = t;
    syncUI(); redraw();
  }
  function setZoom(z, at) {
    z = clamp(z, ZOOMS[0], ZOOMS.at(-1));
    if (z === st.zoom) return;
    // keep the same spot of the map under the mouse (or the middle of the view)
    const r = scroller.getBoundingClientRect(), o = origin();
    const ax = at ? at.x - r.left : o.vw / 2, ay = at ? at.y - r.top : o.vh / 2;
    const mx = (ax - o.ox) / o.T, my = (ay - o.oy) / o.T;
    st.zoom = z;
    layout();
    scroller.scrollLeft = mx * 8 * z - ax;
    scroller.scrollTop = my * 8 * z - ay;
    syncUI(); redraw();
  }
  function setStamp(s) {
    stamp = s; eff = null;
    if (st.tool === 'erase' || st.tool === 'pick' || st.tool === 'select') setTool('stamp');
    syncUI(); redraw();
  }

  /** Eyedropper: make the stamp from what is on the map. */
  function pickFrom(r) {
    const m = map();
    if (r.w === 1 && r.h === 1) {
      // one cell: look on the active layer first, then down through the others from the top
      const order = [st.layer, ...[3, 2, 1, 0].filter((l) => l !== st.layer && st.visible[l])];
      let c = 0;
      for (const l of order) { c = m.layers[l][r.y * m.w + r.x]; if (c & CELL_TILE) break; }
      const t = c & CELL_TILE;
      st.flipX = !!(c & CELL_FLIPX); st.flipY = !!(c & CELL_FLIPY);
      st.pal = t && (c >> 12) !== cart().tilePal[t] ? c >> 12 : -1;
      setStamp(sheetStamp(t % SHEET_COLS, Math.floor(t / SHEET_COLS), 1, 1));
      // bring the tile into view on the sheet
      const z = 8 * st.sheetZoom, tx = (t % SHEET_COLS) * z, ty = Math.floor(t / SHEET_COLS) * z;
      if (tx < sheetScroll.scrollLeft || tx + z > sheetScroll.scrollLeft + sheetScroll.clientWidth) sheetScroll.scrollLeft = tx - sheetScroll.clientWidth / 2;
      if (ty < sheetScroll.scrollTop || ty + z > sheetScroll.scrollTop + sheetScroll.clientHeight) sheetScroll.scrollTop = ty - sheetScroll.clientHeight / 2;
      return;
    }
    // a block keeps each cell's own flip and palette, so the options go back to neutral
    st.flipX = st.flipY = false; st.pal = -1;
    setStamp({ w: r.w, h: r.h, cells: copyRegion(m.layers[st.layer], m.w, m.h, r.x, r.y, r.w, r.h), raw: true });
  }

  // ---------- selection: move, copy, cut, paste, delete ----------
  /** Put the floating cells down where they are. */
  function dropFloat() {
    if (!float) return;
    const f = float;
    float = null;
    if (f.pasted) mark();                        // a lifted block already has its undo step
    const changed = put(f.x, f.y, f.w, f.h, f.cells, true);
    if (f.pasted && !changed) undo.unmark();
    const m = map();
    const x0 = clamp(f.x, 0, m.w), y0 = clamp(f.y, 0, m.h), x1 = clamp(f.x + f.w, 0, m.w), y1 = clamp(f.y + f.h, 0, m.h);
    sel = x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
    app.changed('maps');
    syncUI(); redraw();
  }
  function liftSel() {
    const m = map();
    mark();
    const cells = copyRegion(m.layers[st.layer], m.w, m.h, sel.x, sel.y, sel.w, sel.h);
    put(sel.x, sel.y, sel.w, sel.h, null, false);
    float = { ...sel, cells, canvas: cellsCanvas(cells, sel.w, sel.h), pasted: false };
    sel = null;
  }
  function copySel(cut) {
    const m = map();
    if (float) clip = { w: float.w, h: float.h, cells: float.cells.slice() };
    else if (sel) clip = { w: sel.w, h: sel.h, cells: copyRegion(m.layers[st.layer], m.w, m.h, sel.x, sel.y, sel.w, sel.h) };
    else { app.toast('Select an area first: pick the Select tool and drag over the map'); return; }
    if (cut) deleteSel();
    else app.toast(`Copied ${clip.w} × ${clip.h} cells`);
    syncUI();
  }
  function deleteSel() {
    if (float) { float = null; app.changed('maps'); }       // the lifted cells are simply not put back
    else if (sel) {
      mark();
      if (put(sel.x, sel.y, sel.w, sel.h, null, false)) app.changed('maps'); else undo.unmark();
    }
    syncUI(); redraw();
  }
  function paste() {
    if (!clip) { app.toast('Nothing copied yet'); return; }
    dropFloat();
    st.tool = 'select';
    const m = map(), hov = hoverCell(), o = origin();
    // under the mouse if it is over the map, otherwise the top-left of what you can see
    let x = hov?.inside ? hov.x : Math.max(0, Math.ceil(-o.ox / o.T)), y = hov?.inside ? hov.y : Math.max(0, Math.ceil(-o.oy / o.T));
    x = snap(clamp(x, 0, Math.max(0, m.w - clip.w))); y = snap(clamp(y, 0, Math.max(0, m.h - clip.h)));
    float = { x, y, w: clip.w, h: clip.h, cells: clip.cells.slice(), canvas: cellsCanvas(clip.cells, clip.w, clip.h), pasted: true };
    sel = null;
    syncUI(); redraw();
  }
  function selectAll() {
    dropFloat();
    st.tool = 'select';
    sel = { x: 0, y: 0, w: map().w, h: map().h };
    syncUI(); redraw();
  }

  // ---------- the mouse on the map ----------
  /** Stamp or erase along the line from the last spot to (x, y), so fast drags leave no gaps. */
  function strokeTo(p) {
    const d = drag, i1 = Math.floor((p.x - d.ax) / d.sw), j1 = Math.floor((p.y - d.ay) / d.sh);
    const n = Math.max(Math.abs(i1 - d.i), Math.abs(j1 - d.j));
    for (let k = 1; k <= n; k++) {
      const i = Math.round(d.i + (i1 - d.i) * k / n), j = Math.round(d.j + (j1 - d.j) * k / n);
      strokeAt(d.ax + i * d.sw, d.ay + j * d.sh);
    }
    d.i = i1; d.j = j1;
  }
  function strokeAt(x, y) {
    if (drag.kind === 'erase') { const n = st.big ? 2 : 1; if (put(x, y, n, n, null, false)) drag.changed = true; return; }
    const s = effStamp();
    if (put(x, y, s.w, s.h, s.cells, stampSkips(s))) drag.changed = true;
  }

  function onDown(e) {
    const r = scroller.getBoundingClientRect();
    if (e.clientX - r.left >= scroller.clientWidth || e.clientY - r.top >= scroller.clientHeight) return;   // on a scrollbar
    if (drag) return;
    mouse = { x: e.clientX, y: e.clientY };
    closeSettings();
    const p = cellAt(e.clientX, e.clientY);
    const begin = (d) => { drag = d; try { scroller.setPointerCapture(e.pointerId); } catch { /* fine without it */ } e.preventDefault(); scroller.focus({ preventScroll: true }); redraw(); };

    if (e.button === 1 || (e.button === 0 && spaceHeld)) {
      begin({ kind: 'pan', sx: e.clientX, sy: e.clientY, sl: scroller.scrollLeft, st: scroller.scrollTop });
      view.dataset.tool = 'panning';
      return;
    }
    if (e.button === 2) { if (p.inside) begin({ kind: 'pick', x0: p.x, y0: p.y, x1: p.x, y1: p.y }); return; }
    if (e.button !== 0) return;
    const tool = st.tool;

    if (tool === 'select') {
      if (float && inRect(float, p.x, p.y)) { begin({ kind: 'move', dx: p.x - float.x, dy: p.y - float.y }); return; }
      dropFloat();
      if (sel && inRect(sel, p.x, p.y)) { liftSel(); begin({ kind: 'move', dx: p.x - float.x, dy: p.y - float.y }); syncUI(); return; }
      sel = null;
      if (p.inside) begin({ kind: 'select', x0: p.x, y0: p.y, x1: p.x, y1: p.y, moved: false });
      syncUI(); redraw();
      return;
    }
    if (!p.inside) return;
    if (!st.visible[st.layer]) { st.visible[st.layer] = true; syncUI(); }
    if (tool === 'stamp' || tool === 'erase') {
      const s = effStamp(), n = st.big ? 2 : 1;
      // while dragging, stamps land on a grid the size of the stamp, so blocks tile neatly
      const sw = tool === 'erase' ? n : st.big ? s.w + (s.w & 1) : s.w, sh = tool === 'erase' ? n : st.big ? s.h + (s.h & 1) : s.h;
      mark();
      begin({ kind: tool, ax: snap(p.x), ay: snap(p.y), sw, sh, i: 0, j: 0, changed: false });
      strokeAt(drag.ax, drag.ay);
    } else if (tool === 'rect' || tool === 'pick') {
      begin({ kind: tool, x0: p.x, y0: p.y, x1: p.x, y1: p.y });
    } else if (tool === 'fill') {
      const m = map(), s = effStamp(), layer = m.layers[st.layer], ax = snap(p.x), ay = snap(p.y);
      mark();
      let changed = false;
      for (const i of floodCells(layer, m.w, m.h, p.x, p.y)) {
        const x = i % m.w, y = Math.floor(i / m.w);
        const c = s.cells[(((y - ay) % s.h) + s.h) % s.h * s.w + (((x - ax) % s.w) + s.w) % s.w];
        if (stampSkips(s) && !(c & CELL_TILE)) continue;
        if (layer[i] !== c) { layer[i] = c; changed = true; }
      }
      if (changed) app.changed('maps'); else undo.unmark();
      redraw();
    }
  }

  function onMove(e) {
    mouse = { x: e.clientX, y: e.clientY };
    if (drag) {
      const p = cellAt(e.clientX, e.clientY), d = drag;
      if (d.kind === 'pan') {
        scroller.scrollLeft = d.sl - (e.clientX - d.sx);
        scroller.scrollTop = d.st - (e.clientY - d.sy);
      } else if (d.kind === 'stamp' || d.kind === 'erase') strokeTo(p);
      else if (d.kind === 'move') { float.x = snap(p.x - d.dx); float.y = snap(p.y - d.dy); }
      else { if (p.x !== d.x0 || p.y !== d.y0) d.moved = true; d.x1 = p.x; d.y1 = p.y; }
    }
    redraw();
  }

  function onUp(e) {
    if (!drag) return;
    const d = drag;
    drag = null;
    try { scroller.releasePointerCapture(e.pointerId); } catch { /* already let go */ }
    if (d.kind === 'stamp' || d.kind === 'erase') {
      if (d.changed) app.changed('maps'); else undo.unmark();
    } else if (d.kind === 'rect') {
      const r = rectOf(d), s = effStamp(), cells = new Uint16Array(r.w * r.h);
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) cells[y * r.w + x] = s.cells[(y % s.h) * s.w + (x % s.w)];
      mark();
      if (put(r.x, r.y, r.w, r.h, cells, stampSkips(s))) app.changed('maps'); else undo.unmark();
    } else if (d.kind === 'pick') {
      pickFrom(d.moved ? rectOf(d) : { x: d.x0, y: d.y0, w: 1, h: 1 });
    } else if (d.kind === 'select') {
      sel = d.moved ? rectOf(d) : null;     // a plain click means "select nothing"
    }
    syncUI(); redraw();
  }

  scroller.addEventListener('pointerdown', onDown);
  scroller.addEventListener('pointermove', onMove);
  scroller.addEventListener('pointerup', onUp);
  scroller.addEventListener('pointercancel', onUp);
  scroller.addEventListener('pointerleave', () => { if (!drag) { mouse = null; redraw(); } });
  scroller.addEventListener('contextmenu', (e) => e.preventDefault());
  scroller.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });   // no browser auto-scroll
  scroller.addEventListener('scroll', redraw);
  scroller.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;        // plain wheel: the box scrolls by itself
    e.preventDefault();
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 40) return;         // trackpad pinches arrive as many tiny nudges
    setZoom(ZOOMS[clamp(ZOOMS.indexOf(st.zoom) + (wheelAcc < 0 ? 1 : -1), 0, ZOOMS.length - 1)], { x: e.clientX, y: e.clientY });
    wheelAcc = 0;
  }, { passive: false });
  new ResizeObserver(() => { if (!el.hidden) { fitCanvas(); redraw(); } }).observe(view);

  // ---------- the mouse on the tile sheet ----------
  let sheetDrag = null;
  const sheetTile = (e) => {
    const r = sheetBox.getBoundingClientRect(), z = 8 * st.sheetZoom;
    return { x: clamp(Math.floor((e.clientX - r.left) / z), 0, SHEET_COLS - 1), y: clamp(Math.floor((e.clientY - r.top) / z), 0, SHEET_COLS - 1) };
  };
  const sheetChoose = (a, b) => setStamp(sheetStamp(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x) + 1, Math.abs(a.y - b.y) + 1));
  sheetBox.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    sheetDrag = sheetTile(e);
    try { sheetBox.setPointerCapture(e.pointerId); } catch { /* fine without it */ }
    st.flipX = st.flipY = false;                 // a fresh tile starts the right way round
    sheetChoose(sheetDrag, sheetDrag);
  });
  sheetBox.addEventListener('pointermove', (e) => {
    const t = sheetTile(e), n = t.y * SHEET_COLS + t.x;
    if (sheetDrag) sheetChoose(sheetDrag, t);
    sheetInfo.textContent = n ? `Tile ${n}${cart().flags[n] & 1 ? ' · solid' : ''} · palette ${cart().tilePal[n]}` : 'Tile 0 · empty';
  });
  const sheetEnd = () => { sheetDrag = null; };
  sheetBox.addEventListener('pointerup', sheetEnd);
  sheetBox.addEventListener('pointercancel', sheetEnd);
  sheetBox.addEventListener('pointerleave', () => { if (!sheetDrag) sheetInfo.textContent = 'Click a tile, or drag over a block of them'; });
  sheetInfo.textContent = 'Click a tile, or drag over a block of them';

  // ---------- map settings ----------
  function toggleSettings() { settings.hidden = !settings.hidden; if (!settings.hidden) syncUI(); }
  function closeSettings() { settings.hidden = true; }
  document.addEventListener('pointerdown', (e) => {
    if (settings.hidden || settings.contains(e.target) || e.target === settingsBtn || e.target.closest?.('.backdrop')) return;
    closeSettings();
    if (scroller.contains(e.target)) e.stopPropagation();   // this click only closes the panel: it must not paint
  }, true);

  /** After the list of maps or a map's size changed. */
  function mapsChanged() {
    knownMaps = cart().maps.slice();
    app.changed('maps');
    layout(); syncUI(); redraw();
  }
  function rename() {
    const m = map(), name = nameIn.value.trim().slice(0, 24);
    if (!name || name === m.name) { nameIn.value = m.name; return; }
    if (cart().maps.some((x) => x !== m && x.name === name)) {
      app.toast(`Another map is already called "${name}"`, 'bad');
      nameIn.value = m.name;
      return;
    }
    mark([], true);
    m.name = name;
    mapsChanged();
  }
  async function resize() {
    const m = map();
    const w = clamp(Math.round(+wIn.value) || m.w, 1, MAP_MAX), hh = clamp(Math.round(+hIn.value) || m.h, 1, MAP_MAX);
    wIn.value = w; hIn.value = hh;
    if (w === m.w && hh === m.h) return;
    const lost = cellsCutOff(m, w, hh);
    if (lost && !(await app.confirm({
      title: 'Cut off part of the map?',
      body: `Making "${m.name}" ${w} × ${hh} would remove ${lost} drawn ${lost === 1 ? 'cell' : 'cells'} outside the new size. You can undo it afterwards.`,
      confirm: 'Resize', cancel: 'Keep it',
    }))) { wIn.value = m.w; hIn.value = m.h; return; }
    if (map() !== m) return;
    dropFloat();
    mark(ALL, true);
    m.layers = resizedLayers(m, w, hh);
    m.w = w; m.h = hh;
    sel = null;
    mapsChanged();
  }
  function duplicate() {
    const maps = cart().maps, m = map();
    if (maps.length >= MAP_COUNT) { app.toast(`A project can hold ${MAP_COUNT} maps`, 'bad'); return; }
    dropFloat();
    let name = `${m.name} copy`.slice(0, 24);
    for (let n = 2; maps.some((x) => x.name === name); n++) name = `${m.name.slice(0, 18)} copy ${n}`;
    mark([], true);
    maps.splice(st.cur + 1, 0, { name, w: m.w, h: m.h, layers: m.layers.map((l) => l.slice()) });
    st.cur++;
    sel = null;
    mapsChanged();
    app.toast(`Made "${name}"`, 'good');
  }
  async function remove() {
    const maps = cart().maps, m = map();
    if (maps.length <= 1) { app.toast('A project always keeps at least one map'); return; }
    if (!(await app.confirm({ title: `Delete the map "${m.name}"?`, body: 'All four layers go with it. You can undo this while the project stays open.', confirm: 'Delete', cancel: 'Keep it' }))) return;
    if (map() !== m || maps.length <= 1) return;
    float = null; sel = null;
    mark([], true);
    maps.splice(st.cur, 1);
    st.cur = clamp(st.cur, 0, maps.length - 1);
    mapsChanged();
  }

  // ---------- export and import ----------
  const fileName = (ext) => `${map().name.replace(/[^\w\- ]+/g, '_') || 'map'}${ext}`;
  function exportPng() {
    const m = map(), cv = document.createElement('canvas');
    cv.width = m.w * 8; cv.height = m.h * 8;
    const c = cv.getContext('2d'), img = c.createImageData(cv.width, cv.height), px = new Uint32Array(img.data.buffer);
    for (let l = 0; l < LAYER_COUNT; l++) {
      if (!st.visible[l]) continue;
      for (let i = 0; i < m.w * m.h; i++) blitCell(px, cv.width, cart(), lut, m.layers[l][i], (i % m.w) * 8, Math.floor(i / m.w) * 8);
    }
    c.putImageData(img, 0, 0);
    cv.toBlob((blob) => { if (blob) download(fileName('.png'), blob); else app.toast('Could not make the picture', 'bad'); }, 'image/png');
  }
  function exportCsv() { download(fileName(`-layer${st.layer}.csv`), layerToCsv(map(), st.layer), 'text/csv'); }
  async function importCsv() {
    const file = await pickFile('.csv,text/csv,text/plain');
    if (!file) return;
    const t = csvToTiles(await file.text()), m = map();
    if (!t.w || !t.h) { app.toast('That file has no rows of tile numbers in it', 'bad'); return; }
    dropFloat();
    mark();
    const layer = m.layers[st.layer], pal = cart().tilePal;
    for (let y = 0; y < Math.min(t.h, m.h); y++) for (let x = 0; x < Math.min(t.w, m.w); x++) {
      const n = t.tiles[y * t.w + x];
      layer[y * m.w + x] = n | (pal[n] << 12);
    }
    app.changed('maps');
    redraw();
    app.toast(t.w > m.w || t.h > m.h ? `The table is ${t.w} × ${t.h}, bigger than the map: the extra was left out` : `Filled layer ${st.layer} from ${file.name}`, 'good');
  }

  // ---------- the keyboard ----------
  // Only while this tab is showing, nothing else has the keyboard (a text box, the
  // running game, a dialog), so shortcuts never steal keys from typing or playing.
  const mine = (e) => {
    if (el.hidden || !el.isConnected || document.querySelector('.backdrop')) return false;
    const a = document.activeElement;
    if (a && a !== document.body && !el.contains(a)) return false;
    return !e.target.closest?.('input, textarea, select');
  };
  document.addEventListener('keydown', (e) => {
    if (!mine(e)) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      const act = { c: () => copySel(false), x: () => copySel(true), v: paste, a: selectAll }[k];
      if (act && !e.altKey) { e.preventDefault(); act(); }
      return;
    }
    if (e.altKey) return;
    if (k === ' ') {
      // Space + drag pans, but only when the mouse is over the map: elsewhere Space still presses buttons
      if (mouse || drag) { e.preventDefault(); if (!spaceHeld) { spaceHeld = true; syncUI(); redraw(); } }
      return;
    }
    const tool = TOOLS.find((t) => t[1].toLowerCase() === k);
    const act = tool ? () => setTool(tool[0]) : {
      x: () => { st.flipX = !st.flipX; eff = null; },
      y: () => { st.flipY = !st.flipY; eff = null; },
      g: () => { st.grid = !st.grid; },
      t: () => { st.big = !st.big; },
      0: () => setLayer(0), 1: () => setLayer(1), 2: () => setLayer(2), 3: () => setLayer(3),
      '+': () => setZoom(st.zoom + 1), '=': () => setZoom(st.zoom + 1), '-': () => setZoom(st.zoom - 1),
      delete: deleteSel, backspace: deleteSel,
      enter: dropFloat,
      escape: () => { if (!settings.hidden) closeSettings(); else if (float) dropFloat(); else sel = null; },
    }[k];
    if (!act || drag) return;
    e.preventDefault();
    act();
    syncUI(); redraw();
  });
  document.addEventListener('keyup', (e) => {
    if (e.key !== ' ' || !spaceHeld) return;
    spaceHeld = false;
    e.preventDefault();
    if (!el.hidden) { syncUI(); redraw(); }
  });

  // ---------- the editor contract ----------
  function show(ref) {
    const maps = cart().maps;
    // A map added or removed outside this editor (the project list's "+"): old undo steps
    // must not put the old list back and silently lose it, so they forget about the list.
    if (maps.length !== knownMaps.length || maps.some((m, i) => m !== knownMaps[i])) {
      for (const s of [...undo.past, ...undo.future]) s.list = null;   // names are kept: undoing a rename is still safe
      knownMaps = maps.slice();
    }
    // the art may have changed in another tab: read tiles and colours again
    readColours();
    drawSheet();
    eff = null;
    if (float) float.canvas = cellsCanvas(float.cells, float.w, float.h);
    if (ref && Number.isInteger(ref.map) && ref.map !== st.cur) setMap(ref.map);
    st.cur = clamp(st.cur, 0, maps.length - 1);
    layout(); syncUI(); redraw();
  }
  function hide() {
    dropFloat();
    drag = null; mouse = null; spaceHeld = false;
    closeSettings();
  }
  function load() {
    undo.clear();
    Object.assign(st, { cur: 0, layer: 0, visible: [true, true, true, true], flipX: false, flipY: false, pal: -1 });
    stamp = sheetStamp(1, 0, 1, 1);
    eff = null; sel = null; float = null; clip = null; drag = null; lut = null;
    knownMaps = cart().maps.slice();
    scroller.scrollLeft = scroller.scrollTop = 0;
    if (!el.hidden) show();
  }

  return { el, show, hide, load, undo: () => step(true), redo: () => step(false) };
}
