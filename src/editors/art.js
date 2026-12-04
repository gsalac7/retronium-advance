// =====================================================================
//  art.js: the ART tab (tiles, sprites, colours and animations)
// ---------------------------------------------------------------------
//  Three columns:
//    left    the drawing tools, the 16 colours of the palette you are
//            working with, a colour mixer, and the 16 palettes
//    middle  the drawing: the block of tiles you picked, zoomed large
//    right   the whole tile sheet (click or drag to pick a block), and
//            under it three small pages: Tiles (palette + flags),
//            Animations, and Pictures (import / export PNG)
//
//  How it is put together:
//    - `st` holds what is picked right now (tiles, tool, colour...).
//      The project's art itself lives in app.cart and is edited in place.
//    - Drawing never touches the page's elements. A stroke changes
//      numbers in cart.tiles and asks for a repaint; one
//      requestAnimationFrame callback then repaints the two canvases.
//    - Undo keeps whole copies of the art tables (they are small:
//      about 70 KB), one copy per stroke or action.
//    - A moved or pasted piece "floats" above the tiles (st.float)
//      until it is dropped, so it can be nudged without eating what
//      is underneath.
//
//  The pixel maths (lines, ellipses, fill, colour matching) is in
//  art-pixels.js.
// =====================================================================

import { h, UndoStack, pixelColors, blitTile, tilesCanvas, download, pickFile, clamp } from './shared.js';
import { TILE_COUNT, SHEET_COLS, SHEET_PX, ANIM_COUNT, FPS, rgb15, rgb15toHex, hexTo15 } from '../console/specs.js';
import {
  linePoints, rectPoints, ellipsePoints, floodFill, flipH, flipV, rotateCW, shiftWrap, matchToPalette, buildPalette,
} from './art-pixels.js';

const MAX_BLOCK = 8;         // a sprite is at most 8x8 tiles
const MAX_FRAMES = 64;       // per animation (the project format's limit)
const CHECK_A = '#2b2530', CHECK_B = '#352e3b';   // the "see-through" checker (matches --canvas)

// Small line drawings for the tool buttons (24x24, drawn with the .tool svg style).
const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const ICON = {
  pencil: svg('<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>'),
  eraser: svg('<path d="M4 15l8-9 7 6-6 7H8z"/><path d="M9 10l6 6"/><path d="M4 20h16"/>'),
  line: svg('<path d="M5 19L19 5"/>'),
  rect: svg('<rect x="4" y="6" width="16" height="12"/>'),
  ellipse: svg('<ellipse cx="12" cy="12" rx="8" ry="6"/>'),
  fill: svg('<path d="M4 13l7-7 7 7-6 6a1.4 1.4 0 0 1-2 0z"/><path d="M11 6V3"/><path d="M20 16c0 0 1.5 2 1.5 3a1.5 1.5 0 0 1-3 0c0-1 1.5-3 1.5-3z"/>'),
  picker: svg('<path d="M15 5l4 4-2.5 2.5-4-4z"/><path d="M13 8l-8 8v3h3l8-8"/>'),
  select: svg('<rect x="4" y="5" width="16" height="14" stroke-dasharray="3 3"/>'),
  flipH: svg('<path d="M12 3v18" stroke-dasharray="2 3"/><path d="M9 8l-5 4 5 4z"/><path d="M15 8l5 4-5 4z"/>'),
  flipV: svg('<path d="M3 12h18" stroke-dasharray="2 3"/><path d="M8 9l4-5 4 5z"/><path d="M8 15l4 5 4-5z"/>'),
  rotate: svg('<path d="M19 12a7 7 0 1 1-2.2-5.1"/><path d="M19 4v4h-4"/>'),
};

const TOOLS = [
  ['pencil', 'B', 'Pencil: draw with the chosen colour. With any tool, right-click picks the colour under the pointer'],
  ['eraser', 'E', 'Eraser: make pixels see-through (slot 0)'],
  ['line', 'L', 'Line: drag from one end to the other'],
  ['rect', 'R', 'Rectangle: drag corner to corner. Hold Shift for a square. Press R again to switch between outline and filled'],
  ['ellipse', 'O', 'Ellipse: drag corner to corner. Hold Shift for a circle. Press O again to switch between outline and filled'],
  ['fill', 'F', 'Fill: flood an area with the chosen colour'],
  ['picker', 'I', 'Colour picker: click a pixel to draw with its colour (right-click does the same with any tool)'],
  ['select', 'M', 'Select: drag a box, then drag inside it to move (hold Alt to move a copy). Ctrl+C copy, Ctrl+X cut, Ctrl+V paste, Delete to clear, Esc to let go'],
];
const TOOL_KEYS = Object.fromEntries(TOOLS.map(([id, key]) => [key.toLowerCase(), id]));
const TOOL_TIPS = {
  pencil: 'Drag to draw.', eraser: 'Drag to rub out.', line: 'Drag to draw a line.',
  rect: 'Drag corner to corner. Shift makes a square.', ellipse: 'Drag corner to corner. Shift makes a circle.',
  fill: 'Click an area to fill it.', picker: 'Click a pixel to use its colour.',
  select: 'Drag a box. Drag inside the box to move it. Arrow keys nudge it.',
};

export function createArtEditor(app) {
  const C = () => app.cart;

  // ---------- what is picked right now ----------
  const st = {
    sel: { tx: 1, ty: 0, tw: 1, th: 1 },   // the block of tiles being drawn on
    tool: 'pencil',
    filled: false,          // rectangles and ellipses: outline or filled
    pal: 0,                 // the working palette (0-15)
    slot: 2,                // the colour slot being drawn with (0-15)
    previewPal: false,      // show the block in the working palette instead of each tile's own
    grid: true,
    onion: false,
    zoom: 16, fit: true,    // drawing zoom: screen pixels per art pixel
    sheetZoom: 1, sheetGrid: true,
    marquee: null,          // the dashed selection box { x, y, w, h } in block pixels
    float: null,            // a lifted or pasted piece { x, y, w, h, data, marked, before }
    clip: null,             // what Copy remembered { w, h, data }
    page: 'tiles',          // which small page is open on the right
    anim: -1, frame: 0,     // the open animation and its picked picture
    animZoom: 4, playing: true,
    importMode: 'match', exportScale: 1, lastImport: '',
    hover: null,
  };
  let visible = false;
  let stroke = null;          // the mouse drag in progress
  let colourEditing = false;  // a slider is being dragged: one undo step for the whole drag
  let raf = 0, dirtyCanvas = true, dirtySheet = true;
  let animRaf = 0, animStart = 0, animShown = -1;

  const selTile = () => st.sel.ty * SHEET_COLS + st.sel.tx;
  const bw = () => st.sel.tw * 8;
  const bh = () => st.sel.th * 8;
  const tileAt = (x, y) => (st.sel.ty + (y >> 3)) * SHEET_COLS + st.sel.tx + (x >> 3);
  const selTiles = () => {
    const out = [];
    for (let y = 0; y < st.sel.th; y++) for (let x = 0; x < st.sel.tw; x++) out.push((st.sel.ty + y) * SHEET_COLS + st.sel.tx + x);
    return out;
  };
  const getPx = (x, y) => (x < 0 || y < 0 || x >= bw() || y >= bh() ? 0 : C().tiles[tileAt(x, y) * 64 + (y & 7) * 8 + (x & 7)]);
  const setPx = (x, y, v) => { if (x >= 0 && y >= 0 && x < bw() && y < bh()) C().tiles[tileAt(x, y) * 64 + (y & 7) * 8 + (x & 7)] = v; };
  const snapBlock = () => {
    const w = bw(), hh = bh(), out = new Uint8Array(w * hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) out[y * w + x] = getPx(x, y);
    return out;
  };
  const putBlock = (d) => { const w = bw(), hh = bh(); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) setPx(x, y, d[y * w + x]); };
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

  // ---------- undo ----------
  const undo = new UndoStack(
    () => {
      const c = C();
      return { tiles: c.tiles.slice(), tilePal: c.tilePal.slice(), flags: c.flags.slice(), colors: c.colors.slice(), anims: JSON.stringify(c.anims) };
    },
    (s) => {
      const c = C();
      c.tiles.set(s.tiles); c.tilePal.set(s.tilePal); c.flags.set(s.flags); c.colors.set(s.colors);
      c.anims = JSON.parse(s.anims);
    },
  );

  /** Something in the project changed: save it and repaint. */
  function commit() {
    app.changed('art');
    invalidate();
    refreshThumbs();
  }

  // =====================================================================
  //  The page
  // =====================================================================

  // ----- left column: tools -----
  const toolButtons = {};
  const toolGrid = h('div.art-toolgrid', {}, TOOLS.map(([id, key, tip]) => (toolButtons[id] = h('button.tool', {
    title: `${tip} (${key})`, 'aria-label': tip.split(':')[0], innerHTML: ICON[id], onclick: () => setTool(id),
  }))));
  const filledBox = h('input', { type: 'checkbox', onchange: (e) => { st.filled = e.target.checked; } });
  const rotateBtn = h('button.tool', { innerHTML: ICON.rotate, 'aria-label': 'Rotate', onclick: () => transform('rotate') });
  const changeGrid = h('div.art-toolgrid', {},
    h('button.tool', { title: 'Flip left to right (H)', 'aria-label': 'Flip left to right', innerHTML: ICON.flipH, onclick: () => transform('flipH') }),
    h('button.tool', { title: 'Flip top to bottom (V)', 'aria-label': 'Flip top to bottom', innerHTML: ICON.flipV, onclick: () => transform('flipV') }),
    rotateBtn,
    h('span'),
    [['←', -1, 0, 'left'], ['↑', 0, -1, 'up'], ['↓', 0, 1, 'down'], ['→', 1, 0, 'right']].map(([glyph, dx, dy, word]) => h('button.tool', {
      title: `Nudge one pixel ${word} (arrow key). The whole block wraps around; a selection just moves.`, 'aria-label': `Nudge ${word}`, onclick: () => nudge(dx, dy),
    }, glyph)));

  // ----- left column: colours -----
  const slotButtons = Array.from({ length: 16 }, (_, i) => h('button.art-slot', { onclick: () => setSlot(i), 'aria-label': `Colour slot ${i}` }));
  const slotGrid = h('div.art-slots', {}, slotButtons);
  const colourNote = h('div.hint');
  const sliders = ['Red', 'Green', 'Blue'].map((name, k) => {
    const range = h('input', { type: 'range', min: 0, max: 31, step: 1, title: `${name}: 0 to 31 (the console has 32 levels of each)`, 'aria-label': name });
    const num = h('span.art-num');
    range.addEventListener('input', () => {
      const v = [0, 1, 2].map((j) => +sliders[j].range.value);
      editColour(rgb15(v[0], v[1], v[2]));
    });
    range.addEventListener('change', endColourEdit);
    return { range, num, row: h('label.art-slider', {}, h('span.art-rgb', {}, name[0]), range, num), k };
  });
  const hexField = h('input.text', {
    type: 'text', maxLength: 7, spellcheck: false, title: 'The colour as a web colour, like #c8553d. It snaps to the nearest colour the console can show.', 'aria-label': 'Hex colour',
    onchange: (e) => {
      let t = e.target.value.trim().replace(/^#/, '');
      if (/^[0-9a-f]{3}$/i.test(t)) t = [...t].map((ch) => ch + ch).join('');
      if (/^[0-9a-f]{6}$/i.test(t)) { editColour(hexTo15(t)); endColourEdit(); } else { app.toast('Type a colour like #c8553d', 'bad'); syncColourEditor(); }
    },
  });
  const pickerField = h('input.art-picker', {
    type: 'color', title: 'Pick any colour. It snaps to the nearest of the console\'s 32,768 colours.', 'aria-label': 'Colour picker',
    oninput: (e) => editColour(hexTo15(e.target.value)), onchange: endColourEdit,
  });
  const palButtons = Array.from({ length: 16 }, (_, i) => h('button.art-pal', { onclick: () => setPal(i, true) }, h('span.num', {}, String(i)), h('span.strip')));
  const copyPalSelect = h('select.text', {
    title: 'Copy all 16 colours of this palette onto another one',
    onchange: (e) => { const to = +e.target.value; e.target.value = ''; if (to >= 0) copyPalette(to); },
  });

  const left = h('div.art-left.scroll', {},
    h('div.section-title', {}, 'Tools'),
    toolGrid,
    h('label.field', { title: 'Rectangles and ellipses: draw them filled in instead of as outlines' }, filledBox, 'Filled shapes'),
    h('div.section-title', {}, 'Change'),
    changeGrid,
    h('div.section-title', {}, 'Colours'),
    slotGrid,
    colourNote,
    sliders.map((s) => s.row),
    h('div.row.art-hexrow', {}, hexField, pickerField),
    h('div.section-title', {}, 'Palettes'),
    h('div.art-pals', {}, palButtons),
    copyPalSelect,
  );

  // ----- middle column: the drawing -----
  const blockTitle = h('b.art-blocktitle');
  const zoomLabel = h('span.art-num');
  const gridBtn = h('button.btn.small', { title: 'Show or hide the pixel grid (G)', onclick: () => toggle('grid') }, 'Grid');
  const onionBtn = h('button.btn.small', {
    title: 'Onion skin (N): while drawing a picture of the open animation, show the picture before it faintly underneath',
    onclick: () => toggle('onion'),
  }, 'Onion skin');
  const fitBtn = h('button.btn.small', { title: 'Make the drawing as large as fits', onclick: () => { st.fit = true; fitZoom(); syncTop(); invalidate(); } }, 'Fit');
  const cv = h('canvas.art-canvas', { tabIndex: -1 });
  const ctx = cv.getContext('2d');
  const stage = h('div.art-stage.well', {}, cv);
  const buf = document.createElement('canvas');       // the block at 1 pixel per pixel
  const bufCtx = buf.getContext('2d');
  const statusLine = h('span.hint.grow');
  const previewNote = h('div.art-note');
  const sprHint = h('code.art-code');
  const tileZeroNote = h('div.hint', { hidden: true }, 'Heads up: on maps, tile 0 means "nothing here", so keep it blank and start your art at tile 1.');

  const middle = h('div.art-middle', {},
    h('div.row.art-top', {},
      blockTitle, h('span.grow'),
      h('button.btn.small', { title: 'Zoom out (-)', 'aria-label': 'Zoom out', onclick: () => zoomBy(-1) }, '−'), zoomLabel,
      h('button.btn.small', { title: 'Zoom in (+)', 'aria-label': 'Zoom in', onclick: () => zoomBy(1) }, '+'),
      fitBtn, gridBtn, onionBtn),
    stage,
    previewNote,
    h('div.row.art-foot', {}, statusLine),
    h('div.row.art-foot', {}, h('span.hint', {}, 'In code:'), sprHint,
      h('button.btn.small', { title: 'Copy this line so you can paste it into your code', onclick: () => copyText(sprHint.textContent) }, 'Copy')),
    tileZeroNote,
  );

  // ----- right column: the sheet and the small pages -----
  const sheetCv = h('canvas.art-sheet');
  const sheetCtx = sheetCv.getContext('2d');
  const sheetWell = h('div.art-sheetwell.well', {}, sheetCv);
  const sheetBuf = document.createElement('canvas');
  sheetBuf.width = sheetBuf.height = SHEET_PX;
  const sheetBufCtx = sheetBuf.getContext('2d');
  const sheetImg = sheetBufCtx.createImageData(SHEET_PX, SHEET_PX);
  const sheet32 = new Uint32Array(sheetImg.data.buffer);
  const sheetInfo = h('span.hint.grow');
  const sheetZoomSeg = h('div.seg', { title: 'How large to show the sheet' }, [1, 2, 3].map((z) => h('button', {
    dataset: { z }, onclick: () => { st.sheetZoom = z; syncSheetBar(); invalidate(); requestAnimationFrame(scrollSheetToSel); },
  }, `${z}×`)));
  const sheetGridBtn = h('button.btn.small', { title: 'Show or hide the lines between tiles on the sheet', onclick: () => { st.sheetGrid = !st.sheetGrid; syncSheetBar(); invalidate(); } }, 'Grid');
  const pageSeg = h('div.seg.art-pages', {}, [['tiles', 'Tiles'], ['anims', 'Animations'], ['io', 'Pictures']].map(([id, label]) => h('button', {
    dataset: { page: id }, onclick: () => setPage(id),
    title: { tiles: 'The palette and flags of the picked tiles', anims: 'Make and preview animations', io: 'Bring in a picture, or save your art as a PNG' }[id],
  }, label)));
  const pageHost = h('div.art-page');

  const right = h('div.art-right.scroll', {},
    h('div.row.art-sheetbar', {}, h('span.section-title', {}, 'Tile sheet'), h('span.grow'), sheetZoomSeg, sheetGridBtn),
    sheetWell,
    h('div.row', {}, sheetInfo),
    pageSeg,
    pageHost,
  );

  const el = h('div.ed-art', {}, left, middle, right);

  // =====================================================================
  //  Keeping the page in step with `st`
  // =====================================================================

  function syncTools() {
    for (const [id, b] of Object.entries(toolButtons)) b.classList.toggle('on', id === st.tool);
    filledBox.checked = st.filled;
    cv.style.cursor = st.tool === 'select' ? 'crosshair' : st.tool === 'picker' ? 'copy' : 'crosshair';
    // "Rotate" on the whole block only makes sense when it is square
    const ok = !!st.marquee || st.sel.tw === st.sel.th;
    rotateBtn.disabled = !ok;
    rotateBtn.style.opacity = ok ? '' : '0.4';
    rotateBtn.title = ok ? 'Rotate a quarter turn clockwise (T)' : 'Rotate needs a square: pick a square block of tiles, or select an area first';
    setStatus();
  }

  function syncTop() {
    const { tw, th } = st.sel, n = selTile();
    blockTitle.textContent = tw * th === 1 ? `Tile ${n}` : `Tile ${n} · ${tw}×${th} tiles`;
    blockTitle.title = `${tw * 8}×${th * 8} pixels, starting at column ${st.sel.tx}, row ${st.sel.ty} of the sheet`;
    zoomLabel.textContent = `${st.zoom}×`;
    gridBtn.classList.toggle('on', st.grid);
    onionBtn.classList.toggle('on', st.onion);
    fitBtn.classList.toggle('on', st.fit);
    sprHint.textContent = tw * th === 1 ? `spr(${n}, x, y)` : `spr(${n}, x, y, { w: ${tw}, h: ${th} })`;
    sprHint.title = sprHint.textContent;
    tileZeroNote.hidden = n !== 0;
    syncPreviewNote();
  }

  function syncPreviewNote() {
    const pals = [...new Set(selTiles().map((t) => C().tilePal[t]))];
    const differs = st.previewPal && !(pals.length === 1 && pals[0] === st.pal);
    previewNote.hidden = !differs;
    if (!differs) return;
    previewNote.replaceChildren(
      h('span', {}, `Trying palette ${st.pal}. ${pals.length === 1 ? `These tiles use palette ${pals[0]}` : 'These tiles use different palettes'}, so nothing has changed yet.`),
      h('button.btn.small.primary', { title: 'Make this the usual palette of every picked tile', onclick: usePalette }, `Use palette ${st.pal}`),
      h('button.btn.small', { title: 'Go back to showing the tiles in their own palettes', onclick: () => setPal(C().tilePal[selTile()], false) }, 'Stop trying'),
    );
  }

  function setStatus() {
    const p = st.hover;
    const where = p && p.x >= 0 && p.y >= 0 && p.x < bw() && p.y < bh() ? `x ${p.x}, y ${p.y} · ` : '';
    const m = st.marquee ? `Selected ${st.marquee.w}×${st.marquee.h}. ` : '';
    statusLine.textContent = `${where}${m}${TOOL_TIPS[st.tool]} Right-click picks a colour.`;
  }

  function syncSheetBar() {
    for (const b of sheetZoomSeg.children) b.classList.toggle('on', +b.dataset.z === st.sheetZoom);
    sheetGridBtn.classList.toggle('on', st.sheetGrid);
    for (const b of pageSeg.children) b.classList.toggle('on', b.dataset.page === st.page);
  }

  const css = (c15) => rgb15toHex(c15);

  /** Repaint the swatches, palette strips and the colour mixer from the project. */
  function syncColours() {
    const colors = C().colors, base = st.pal * 16;
    slotButtons.forEach((b, i) => {
      b.style.setProperty('--c', css(colors[base + i]));
      b.classList.toggle('on', i === st.slot);
      b.classList.toggle('clear', i === 0);
      b.title = i === 0
        ? 'Slot 0: see-through in tiles and sprites. Its colour only shows when you use colour number ' + base + ' in code, like cls(' + base + ').'
        : `Slot ${i} (colour number ${base + i} in code). Keys [ and ] step through the slots.`;
    });
    palButtons.forEach((b, p) => {
      const stops = Array.from({ length: 16 }, (_, i) => `${css(colors[p * 16 + i])} ${i * 6.25}% ${(i + 1) * 6.25}%`);
      b.lastChild.style.background = `linear-gradient(90deg, ${stops.join(', ')})`;
      b.classList.toggle('on', p === st.pal);
      b.title = `Palette ${p}: click to work with these colours`;
    });
    copyPalSelect.replaceChildren(
      h('option', { value: '' }, `Copy palette ${st.pal} onto…`),
      ...Array.from({ length: 16 }, (_, p) => (p === st.pal ? null : h('option', { value: p }, `palette ${p}`))));
    copyPalSelect.value = '';
    syncColourEditor();
  }

  function syncColourEditor() {
    const n = st.pal * 16 + st.slot, c = C().colors[n];
    const parts = [c & 31, (c >> 5) & 31, (c >> 10) & 31];
    sliders.forEach((s, k) => { s.range.value = parts[k]; s.num.textContent = parts[k]; });
    if (document.activeElement !== hexField) hexField.value = css(c);
    pickerField.value = css(c);
    colourNote.textContent = st.slot === 0
      ? `Palette ${st.pal}, slot 0: see-through when drawn in tiles.`
      : `Palette ${st.pal}, slot ${st.slot}. In code this is colour ${n}.`;
  }

  // =====================================================================
  //  Choosing things
  // =====================================================================

  function setTool(id) {
    if (st.tool !== id && id !== 'select') dropFloat();
    st.tool = id;
    syncTools();
    invalidate();
  }

  function setSlot(i) {
    st.slot = clamp(i, 0, 15);
    syncColours();
  }

  /** Work with palette p. `preview` shows the picked tiles in it without changing them. */
  function setPal(p, preview) {
    st.pal = clamp(p, 0, 15);
    st.previewPal = !!preview;
    syncColours();
    syncPreviewNote();
    if (st.page === 'tiles') renderPage();
    invalidate();
  }

  /** Pick a block of tiles to draw on. */
  function setSel(tx, ty, tw = 1, th = 1, { scroll = false } = {}) {
    dropFloat();
    tw = clamp(tw, 1, MAX_BLOCK); th = clamp(th, 1, MAX_BLOCK);
    tx = clamp(tx, 0, SHEET_COLS - tw); ty = clamp(ty, 0, SHEET_COLS - th);
    const s = st.sel;
    if (s.tx === tx && s.ty === ty && s.tw === tw && s.th === th) { if (scroll) scrollSheetToSel(); return; }
    st.sel = { tx, ty, tw, th };
    st.marquee = null;
    // work with the palette these tiles already use
    st.pal = C().tilePal[selTile()];
    st.previewPal = false;
    if (st.fit) fitZoom();
    syncTop(); syncTools(); syncColours();
    if (st.page !== 'anims') renderPage(); else syncFrames();
    invalidate();
    if (scroll) scrollSheetToSel();
  }
  const selectTile = (n, tw = 1, th = 1, opts) => setSel(n % SHEET_COLS, Math.floor(n / SHEET_COLS), tw, th, opts);

  function scrollSheetToSel() {
    const z = st.sheetZoom, s = st.sel;
    const x0 = s.tx * 8 * z, y0 = s.ty * 8 * z, x1 = x0 + s.tw * 8 * z, y1 = y0 + s.th * 8 * z;
    if (x0 < sheetWell.scrollLeft || x1 > sheetWell.scrollLeft + sheetWell.clientWidth) sheetWell.scrollLeft = Math.max(0, x0 - 16);
    if (y0 < sheetWell.scrollTop || y1 > sheetWell.scrollTop + sheetWell.clientHeight) sheetWell.scrollTop = Math.max(0, y0 - 16);
  }

  function toggle(what) {
    st[what] = !st[what];
    syncTop();
    invalidate();
  }

  function fitZoom() {
    const w = stage.clientWidth - 20, hh = stage.clientHeight - 20;
    if (w <= 0 || hh <= 0) return;
    st.zoom = clamp(Math.floor(Math.min(w / bw(), hh / bh())), 2, 48);
  }
  function zoomBy(d) {
    st.fit = false;
    const steps = [2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48];
    let i = steps.findIndex((s) => s >= st.zoom);
    if (i < 0) i = steps.length - 1;
    if (d > 0 && steps[i] > st.zoom) i--;
    st.zoom = steps[clamp(i + d, 0, steps.length - 1)];
    // keep very large blocks from making a gigantic canvas
    while (st.zoom > 2 && Math.max(bw(), bh()) * st.zoom > 2048) st.zoom--;
    syncTop();
    invalidate();
  }
  new ResizeObserver(() => { if (st.fit && visible) { fitZoom(); syncTop(); invalidate(); } }).observe(stage);

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); app.toast('Copied: ' + text, 'good'); } catch { app.toast('Could not copy. Select the text and copy it by hand.', 'bad'); }
  }

  // =====================================================================
  //  Colours and palettes
  // =====================================================================

  function editColour(c15) {
    if (!colourEditing) { undo.mark(); colourEditing = true; }
    C().colors[st.pal * 16 + st.slot] = c15 & 0x7fff;
    syncColours();
    invalidate();
  }
  function endColourEdit() {
    if (!colourEditing) return;
    colourEditing = false;
    commit();
  }

  function copyPalette(to) {
    undo.mark();
    const colors = C().colors;
    for (let i = 0; i < 16; i++) colors[to * 16 + i] = colors[st.pal * 16 + i];
    syncColours();
    commit();
    app.toast(`Palette ${st.pal} copied onto palette ${to}`, 'good');
  }

  /** "Use this palette for these tiles." */
  function usePalette() {
    dropFloat();
    const tiles = selTiles().filter((t) => C().tilePal[t] !== st.pal);
    if (tiles.length) {
      undo.mark();
      for (const t of tiles) C().tilePal[t] = st.pal;
    }
    st.previewPal = false;
    syncPreviewNote();
    renderPage();
    if (tiles.length) commit(); else invalidate();
  }

  /**
   * When you try a palette on blank tiles and start drawing, you clearly mean
   * to use it, so blank tiles quietly take the working palette. Returns what
   * it changed so a stroke that draws nothing can put it back.
   */
  function adoptPalette() {
    const changed = [];
    if (!st.previewPal) return changed;
    const { tiles, tilePal } = C();
    for (const t of selTiles()) {
      if (tilePal[t] === st.pal) continue;
      let blank = true;
      for (let i = t * 64; i < t * 64 + 64; i++) if (tiles[i]) { blank = false; break; }
      if (blank) { changed.push([t, tilePal[t]]); tilePal[t] = st.pal; }
    }
    return changed;
  }

  // =====================================================================
  //  Drawing with the mouse
  // =====================================================================

  function eventPixel(e) {
    const r = cv.getBoundingClientRect();
    return { x: Math.floor((e.clientX - r.left) * bw() / r.width), y: Math.floor((e.clientY - r.top) * bh() / r.height) };
  }
  const inside = (p, m) => m && p.x >= m.x && p.y >= m.y && p.x < m.x + m.w && p.y < m.y + m.h;

  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.button !== 2) return;
    if (stroke) return;
    e.preventDefault();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
    cv.setPointerCapture(e.pointerId);
    const p = eventPixel(e);
    if (e.button === 2) { pickAt(p); stroke = { tool: 'picker' }; return; }   // right-click: pick a colour
    startStroke(p, e);
  });
  cv.addEventListener('pointermove', (e) => {
    const p = eventPixel(e);
    if (!st.hover || st.hover.x !== p.x || st.hover.y !== p.y) { st.hover = p; setStatus(); invalidate('canvas'); }
    if (stroke) moveStroke(p, e);
  });
  const finish = (e) => { if (stroke) endStroke(eventPixel(e)); };
  cv.addEventListener('pointerup', finish);
  cv.addEventListener('pointercancel', finish);
  cv.addEventListener('pointerleave', () => { if (!stroke) { st.hover = null; setStatus(); invalidate('canvas'); } });

  function pickAt(p) {
    if (p.x < 0 || p.y < 0 || p.x >= bw() || p.y >= bh()) return;
    const f = st.float;
    let v = getPx(p.x, p.y);
    if (f && inside(p, f) && f.data[(p.y - f.y) * f.w + (p.x - f.x)]) v = f.data[(p.y - f.y) * f.w + (p.x - f.x)];
    setSlot(v);
  }

  function startStroke(p, e) {
    const t = st.tool;
    if (t === 'picker') { pickAt(p); stroke = { tool: 'picker' }; return; }
    if (t === 'select') {
      if (inside(p, st.marquee)) { stroke = { tool: 'move', lx: p.x, ly: p.y, copy: e.altKey }; return; }
      dropFloat();
      st.marquee = null;
      stroke = { tool: 'marquee', ax: clamp(p.x, 0, bw() - 1), ay: clamp(p.y, 0, bh() - 1), dragged: false };
      syncTools();
      invalidate('canvas');
      return;
    }
    dropFloat();
    undo.mark();
    stroke = { tool: t, x0: p.x, y0: p.y, lx: p.x, ly: p.y, before: snapBlock(), adopted: adoptPalette(), v: t === 'eraser' ? 0 : st.slot };
    if (t === 'fill') floodFill(getPx, setPx, bw(), bh(), p.x, p.y, stroke.v);
    else moveStroke(p, e);
    invalidate();
  }

  function moveStroke(p, e) {
    const s = stroke;
    const plot = (x, y) => setPx(x, y, s.v);
    if (s.tool === 'pencil' || s.tool === 'eraser') {
      linePoints(s.lx, s.ly, p.x, p.y, plot);
      s.lx = p.x; s.ly = p.y;
    } else if (s.tool === 'line' || s.tool === 'rect' || s.tool === 'ellipse') {
      // shapes are redrawn from scratch on every move, over a copy of how the block looked before
      putBlock(s.before);
      let { x, y } = p;
      if (e.shiftKey && s.tool !== 'line') {       // Shift: keep it square
        const side = Math.max(Math.abs(x - s.x0), Math.abs(y - s.y0));
        x = s.x0 + Math.sign(x - s.x0 || 1) * side; y = s.y0 + Math.sign(y - s.y0 || 1) * side;
      }
      if (s.tool === 'line') linePoints(s.x0, s.y0, x, y, plot);
      else if (s.tool === 'rect') rectPoints(s.x0, s.y0, x, y, st.filled, plot);
      else ellipsePoints(s.x0, s.y0, x, y, st.filled, plot);
    } else if (s.tool === 'marquee') {
      const x = clamp(p.x, 0, bw() - 1), y = clamp(p.y, 0, bh() - 1);
      if (x !== s.ax || y !== s.ay) s.dragged = true;
      if (s.dragged) st.marquee = { x: Math.min(x, s.ax), y: Math.min(y, s.ay), w: Math.abs(x - s.ax) + 1, h: Math.abs(y - s.ay) + 1 };
      setStatus();
      invalidate('canvas');
      return;
    } else if (s.tool === 'move') {
      const dx = p.x - s.lx, dy = p.y - s.ly;
      if (!dx && !dy) return;
      if (!st.float) lift(s.copy);
      moveFloat(dx, dy);
      s.lx = p.x; s.ly = p.y;
    } else return;
    invalidate();
  }

  function endStroke() {
    const s = stroke;
    stroke = null;
    if (s.tool === 'marquee') { if (!s.dragged) st.marquee = null; syncTools(); invalidate('canvas'); return; }
    if (!s.before) return;      // picker and move: nothing more to do
    if (same(snapBlock(), s.before)) {
      // the stroke changed nothing: forget it, so undo does not seem "stuck"
      for (const [t, pal] of s.adopted) C().tilePal[t] = pal;
      undo.unmark();
      invalidate();
      return;
    }
    if (s.adopted.length) { syncPreviewNote(); if (st.page === 'tiles') renderPage(); }
    commit();
  }

  // =====================================================================
  //  Selections: lift, move, drop, copy, paste
  // =====================================================================

  /** Cut the selected area out of the tiles so it can be moved about. */
  function lift(copy = false) {
    const m = st.marquee;
    if (!m || st.float) return;
    undo.mark();
    const before = snapBlock();
    const data = new Uint8Array(m.w * m.h);
    for (let y = 0; y < m.h; y++) {
      for (let x = 0; x < m.w; x++) {
        data[y * m.w + x] = getPx(m.x + x, m.y + y);
        if (!copy) setPx(m.x + x, m.y + y, 0);
      }
    }
    st.float = { x: m.x, y: m.y, w: m.w, h: m.h, data, marked: true, before };
  }

  function moveFloat(dx, dy) {
    const f = st.float;
    // never let it slide completely out of reach
    f.x = clamp(f.x + dx, 1 - f.w, bw() - 1);
    f.y = clamp(f.y + dy, 1 - f.h, bh() - 1);
    st.marquee = { x: f.x, y: f.y, w: f.w, h: f.h };
  }

  /** Put the floating piece down onto the tiles. See-through pixels do not cover what is below. */
  function dropFloat() {
    const f = st.float;
    if (!f) return;
    st.float = null;
    let before = f.before;
    if (!f.marked) { undo.mark(); before = snapBlock(); }
    const adopted = adoptPalette();
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const v = f.data[y * f.w + x]; if (v) setPx(f.x + x, f.y + y, v); }
    // keep the dashed box, trimmed to what is still on the block
    const x0 = Math.max(0, f.x), y0 = Math.max(0, f.y), x1 = Math.min(bw(), f.x + f.w), y1 = Math.min(bh(), f.y + f.h);
    st.marquee = x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
    if (same(snapBlock(), before)) { for (const [t, pal] of adopted) C().tilePal[t] = pal; undo.unmark(); invalidate(); } else commit();
  }

  function copySelection() {
    const f = st.float, m = st.marquee;
    if (f) st.clip = { w: f.w, h: f.h, data: f.data.slice() };
    else if (m) {
      const data = new Uint8Array(m.w * m.h);
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) data[y * m.w + x] = getPx(m.x + x, m.y + y);
      st.clip = { w: m.w, h: m.h, data };
    } else st.clip = { w: bw(), h: bh(), data: snapBlock() };
    app.toast(`Copied ${st.clip.w}×${st.clip.h} pixels. Pick any tile and press Ctrl+V to paste.`, 'good');
  }

  function deleteSelection() {
    if (st.float) {
      // a lifted piece is already cut out of the tiles: dropping nothing deletes it
      const f = st.float;
      st.float = null;
      st.marquee = null;
      if (f.marked) commit(); else invalidate();
      syncTools();
      return;
    }
    const m = st.marquee;
    if (!m) { app.toast('Select an area first (M), or press Ctrl+A to select the whole block.', 'info'); return; }
    undo.mark();
    const before = snapBlock();
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) setPx(m.x + x, m.y + y, 0);
    if (same(snapBlock(), before)) undo.unmark(); else commit();
  }

  function paste() {
    if (!st.clip) { app.toast('Nothing to paste yet. Copy something first (Ctrl+C).', 'info'); return; }
    const at = st.marquee ? { x: st.marquee.x, y: st.marquee.y } : { x: 0, y: 0 };
    dropFloat();
    const c = st.clip;
    st.float = { x: clamp(at.x, 0, bw() - 1), y: clamp(at.y, 0, bh() - 1), w: c.w, h: c.h, data: c.data.slice(), marked: false };
    st.marquee = { x: st.float.x, y: st.float.y, w: c.w, h: c.h };
    st.tool = 'select';
    syncTools();
    invalidate();
    if (c.w > bw() || c.h > bh()) app.toast('The pasted piece is larger than this block, so it will be cut off at the edges.', 'info');
  }

  function selectAll() {
    dropFloat();
    st.marquee = { x: 0, y: 0, w: bw(), h: bh() };
    st.tool = 'select';
    syncTools();
    invalidate('canvas');
  }

  function deselect() {
    dropFloat();
    st.marquee = null;
    syncTools();
    invalidate('canvas');
  }

  /** Flip or rotate the selection if there is one, otherwise the whole block. */
  function transform(kind) {
    if (stroke) return;
    const fn = { flipH, flipV, rotate: rotateCW }[kind];
    if (st.marquee || st.float) {
      if (!st.float) lift();
      const f = st.float;
      f.data = fn(f.data, f.w, f.h);
      if (kind === 'rotate') {
        // turn about the middle, so four turns bring it home
        const cx = f.x + f.w / 2, cy = f.y + f.h / 2;
        [f.w, f.h] = [f.h, f.w];
        f.x = Math.round(cx - f.w / 2); f.y = Math.round(cy - f.h / 2);
      }
      moveFloat(0, 0);
      invalidate();
      return;
    }
    if (kind === 'rotate' && bw() !== bh()) { app.toast('Rotate needs a square: pick a square block of tiles, or select an area first.', 'info'); return; }
    undo.mark();
    const before = snapBlock();
    putBlock(fn(before, bw(), bh()));
    if (same(snapBlock(), before)) undo.unmark(); else commit();
  }

  /** Arrow keys: move the selection one pixel, or slide the whole block with wrap-around. */
  function nudge(dx, dy) {
    if (stroke) return;
    if (st.marquee || st.float) {
      if (!st.float) lift();
      moveFloat(dx, dy);
      invalidate();
      return;
    }
    undo.mark();
    const before = snapBlock();
    putBlock(shiftWrap(before, bw(), bh(), dx, dy));
    if (same(snapBlock(), before)) undo.unmark(); else commit();
  }

  // =====================================================================
  //  Painting the two canvases
  // =====================================================================

  function invalidate(what = 'all') {
    if (what !== 'sheet') dirtyCanvas = true;
    if (what !== 'canvas') dirtySheet = true;
    if (!raf && visible) raf = requestAnimationFrame(paint);
  }

  function paint() {
    raf = 0;
    if (!visible) return;
    const lut = pixelColors(C());
    if (dirtyCanvas) { dirtyCanvas = false; paintCanvas(lut); }
    if (dirtySheet) { dirtySheet = false; paintSheet(lut); }
  }

  function checker(c, w, hh, cell) {
    c.fillStyle = CHECK_A;
    c.fillRect(0, 0, w, hh);
    c.fillStyle = CHECK_B;
    for (let y = 0, j = 0; y < hh; y += cell, j++) for (let x = (j & 1) * cell; x < w; x += cell * 2) c.fillRect(x, y, cell, cell);
  }

  /** The picture that comes before the one being drawn, for the onion skin (or null). */
  function onionTile() {
    const a = C().anims[st.anim];
    if (!st.onion || !a || a.frames.length < 2 || a.w !== st.sel.tw || a.h !== st.sel.th) return null;
    const n = selTile();
    let i = a.frames[st.frame] === n ? st.frame : a.frames.indexOf(n);
    if (i < 0 || (i === 0 && !a.loop)) return null;
    const prev = a.frames[(i - 1 + a.frames.length) % a.frames.length];
    return prev === n ? null : prev;
  }

  function fillBlock(c, n, w, hh, lut, pal) {
    const img = c.createImageData(w * 8, hh * 8), out = new Uint32Array(img.data.buffer), cart = C();
    for (let ty = 0; ty < hh; ty++) for (let tx = 0; tx < w; tx++) {
      const t = n + tx + ty * SHEET_COLS;
      if (t < TILE_COUNT) blitTile(out, w * 8, cart, lut, t, tx * 8, ty * 8, pal ?? cart.tilePal[t]);
    }
    return { img, out };
  }

  function paintCanvas(lut) {
    const w = bw(), hh = bh(), cart = C();
    const dpr = window.devicePixelRatio || 1, S = st.zoom * dpr;
    const W = Math.round(w * S), H = Math.round(hh * S);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    cv.style.width = w * st.zoom + 'px';
    cv.style.height = hh * st.zoom + 'px';
    if (buf.width !== w || buf.height !== hh) { buf.width = w; buf.height = hh; }
    ctx.imageSmoothingEnabled = false;
    checker(ctx, W, H, 4 * S);

    const ghost = onionTile();
    if (ghost !== null) {
      bufCtx.putImageData(fillBlock(bufCtx, ghost, st.sel.tw, st.sel.th, lut).img, 0, 0);
      ctx.globalAlpha = 0.3;
      ctx.drawImage(buf, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    const { img, out } = fillBlock(bufCtx, selTile(), st.sel.tw, st.sel.th, lut, st.previewPal ? st.pal : undefined);
    const f = st.float;
    if (f) {
      for (let y = Math.max(0, f.y); y < Math.min(hh, f.y + f.h); y++) {
        for (let x = Math.max(0, f.x); x < Math.min(w, f.x + f.w); x++) {
          const v = f.data[(y - f.y) * f.w + (x - f.x)];
          if (v) out[y * w + x] = lut[((st.previewPal ? st.pal : cart.tilePal[tileAt(x, y)]) << 4) | v];
        }
      }
    }
    bufCtx.putImageData(img, 0, 0);
    ctx.drawImage(buf, 0, 0, W, H);

    // pixel grid (only when pixels are big enough for it to help), then tile edges
    const line = Math.max(1, Math.round(dpr));
    if (st.grid && st.zoom >= 5) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      for (let x = 1; x < w; x++) if (x % 8) ctx.fillRect(Math.round(x * S), 0, line, H);
      for (let y = 1; y < hh; y++) if (y % 8) ctx.fillRect(0, Math.round(y * S), W, line);
    }
    ctx.fillStyle = 'rgba(255,240,210,0.42)';
    for (let x = 8; x < w; x += 8) ctx.fillRect(Math.round(x * S), 0, line, H);
    for (let y = 8; y < hh; y += 8) ctx.fillRect(0, Math.round(y * S), W, line);

    const m = st.marquee;
    if (m) {
      ctx.lineWidth = line;
      const r = [Math.round(m.x * S) + line / 2, Math.round(m.y * S) + line / 2, Math.round(m.w * S) - line, Math.round(m.h * S) - line];
      ctx.setLineDash([]);
      ctx.strokeStyle = '#1d1820';
      ctx.strokeRect(...r);
      ctx.setLineDash([4 * line, 4 * line]);
      ctx.strokeStyle = '#fff8ea';
      ctx.strokeRect(...r);
      ctx.setLineDash([]);
    }
    const p = st.hover;
    if (p && !stroke && p.x >= 0 && p.y >= 0 && p.x < w && p.y < hh) {
      ctx.lineWidth = line;
      ctx.strokeStyle = 'rgba(255,248,234,0.8)';
      ctx.strokeRect(Math.round(p.x * S) + line / 2, Math.round(p.y * S) + line / 2, Math.round(S) - line, Math.round(S) - line);
    }
  }

  function renderSheetBuf(lut) {
    const cart = C();
    sheet32.fill(0);
    for (let t = 0; t < TILE_COUNT; t++) blitTile(sheet32, SHEET_PX, cart, lut, t, (t % SHEET_COLS) * 8, Math.floor(t / SHEET_COLS) * 8);
    sheetBufCtx.putImageData(sheetImg, 0, 0);
  }

  function paintSheet(lut) {
    renderSheetBuf(lut);
    const dpr = window.devicePixelRatio || 1, z = st.sheetZoom, S = z * dpr, W = Math.round(SHEET_PX * S);
    if (sheetCv.width !== W) { sheetCv.width = sheetCv.height = W; }
    sheetCv.style.width = sheetCv.style.height = SHEET_PX * z + 'px';
    sheetCtx.imageSmoothingEnabled = false;
    checker(sheetCtx, W, W, 4 * S);
    sheetCtx.drawImage(sheetBuf, 0, 0, W, W);
    const line = Math.max(1, Math.round(dpr));
    if (st.sheetGrid) {
      sheetCtx.fillStyle = z === 1 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.09)';
      for (let i = 1; i < SHEET_COLS; i++) { sheetCtx.fillRect(Math.round(i * 8 * S), 0, line, W); sheetCtx.fillRect(0, Math.round(i * 8 * S), W, line); }
    }
    const s = st.sel;
    const r = [Math.round(s.tx * 8 * S), Math.round(s.ty * 8 * S), Math.round(s.tw * 8 * S), Math.round(s.th * 8 * S)];
    sheetCtx.lineWidth = line * 3;
    sheetCtx.strokeStyle = '#1d1820';
    sheetCtx.strokeRect(...r);
    sheetCtx.lineWidth = line;
    sheetCtx.strokeStyle = '#fff8ea';
    sheetCtx.strokeRect(...r);
    if (!sheetInfo.dataset.hover) sheetInfo.textContent = sheetText();
  }

  const sheetText = () => 'Click a tile, or drag to pick up to 8×8 tiles.';

  // ----- picking tiles on the sheet -----
  let sheetDrag = null;
  const sheetTile = (e) => {
    const r = sheetCv.getBoundingClientRect();
    return { x: clamp(Math.floor((e.clientX - r.left) * SHEET_COLS / r.width), 0, SHEET_COLS - 1), y: clamp(Math.floor((e.clientY - r.top) * SHEET_COLS / r.height), 0, SHEET_COLS - 1) };
  };
  const sheetPick = (p) => {
    const a = sheetDrag;
    const x = clamp(p.x, a.x - (MAX_BLOCK - 1), a.x + MAX_BLOCK - 1), y = clamp(p.y, a.y - (MAX_BLOCK - 1), a.y + MAX_BLOCK - 1);
    setSel(Math.min(a.x, x), Math.min(a.y, y), Math.abs(x - a.x) + 1, Math.abs(y - a.y) + 1);
  };
  sheetCv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    sheetCv.setPointerCapture(e.pointerId);
    sheetDrag = sheetTile(e);
    sheetPick(sheetDrag);
  });
  sheetCv.addEventListener('pointermove', (e) => {
    const p = sheetTile(e);
    sheetInfo.dataset.hover = '1';
    sheetInfo.textContent = `Tile ${p.y * SHEET_COLS + p.x} (column ${p.x}, row ${p.y})`;
    if (sheetDrag) sheetPick(p);
  });
  const sheetEnd = () => { sheetDrag = null; };
  sheetCv.addEventListener('pointerup', sheetEnd);
  sheetCv.addEventListener('pointercancel', sheetEnd);
  sheetCv.addEventListener('pointerleave', () => { delete sheetInfo.dataset.hover; sheetInfo.textContent = sheetText(); });

  // =====================================================================
  //  The small pages on the right
  // =====================================================================

  function setPage(id) {
    st.page = id;
    syncSheetBar();
    renderPage();
    startAnimLoop();
  }

  function renderPage() {
    if (st.page === 'tiles') pageHost.replaceChildren(...tilesPage());
    else if (st.page === 'anims') pageHost.replaceChildren(...animsPage());
    else pageHost.replaceChildren(...ioPage());
  }

  // ----- Tiles: palette and flags -----
  function tilesPage() {
    const cart = C(), tiles = selTiles();
    const pals = [...new Set(tiles.map((t) => cart.tilePal[t]))].sort((a, b) => a - b);
    const many = tiles.length > 1;
    const usesIt = pals.length === 1 && pals[0] === st.pal;
    const flagRows = Array.from({ length: 8 }, (_, bit) => {
      const on = tiles.filter((t) => cart.flags[t] & (1 << bit)).length;
      const box = h('input', {
        type: 'checkbox', checked: on === tiles.length, indeterminate: on > 0 && on < tiles.length,
        onchange: (e) => {
          undo.mark();
          for (const t of tiles) cart.flags[t] = e.target.checked ? cart.flags[t] | (1 << bit) : cart.flags[t] & ~(1 << bit);
          commit();
          renderPage();
        },
      });
      const mixed = on > 0 && on < tiles.length;
      return h('label.field', {
        title: (bit === 0 ? 'Solid tiles block movement: solid(x, y) and move() treat them as walls.' : `Flag ${bit} means whatever you decide: water, ladder, door, tall grass…`)
          + (mixed ? ' (Only some of the picked tiles have it: the dash means "mixed".)' : ''),
      }, box, bit === 0 ? '0 · solid (walls)' : `${bit}${mixed ? ' · some' : ''}`);
    });
    return [
      h('div.section-title', {}, 'Palette'),
      h('div', {}, pals.length === 1
        ? `${many ? 'These tiles use' : 'This tile uses'} palette ${pals[0]}.`
        : `These tiles use different palettes (${pals.join(', ')}).`),
      h('button.btn', { disabled: usesIt, title: 'Make the working palette (picked on the left) the usual palette of every picked tile', onclick: usePalette },
        usesIt ? `Already using palette ${st.pal}` : `Use palette ${st.pal} for ${many ? 'these tiles' : 'this tile'}`),
      h('div.hint', {}, 'Pick another palette on the left to try it on. Nothing changes until you press the button. Maps and spr() can still choose a different palette per use.'),
      h('div.section-title', {}, 'Flags'),
      h('div.art-flags', {}, flagRows),
      h('div.hint', {}, 'Flags are notes your code can read: fget(tile, 1), or flagat(x, y, 1) on a map.'),
    ];
  }

  // ----- Animations -----
  let framesHost = null, animCv = null, animInfo = null, animList = null;

  function uniqueAnimName(want, skip = -1) {
    const names = new Set(C().anims.filter((_, i) => i !== skip).map((a) => a.name));
    let name = want.trim().slice(0, 24) || 'anim';
    for (let k = 2; names.has(name); k++) name = `${want.trim().slice(0, 20) || 'anim'} ${k}`;
    return name;
  }

  async function newAnim() {
    const cart = C();
    if (cart.anims.length >= ANIM_COUNT) { app.toast(`A project can hold ${ANIM_COUNT} animations.`, 'bad'); return; }
    const { tw, th } = st.sel, n = selTile();
    const name = await app.prompt({
      title: 'New animation', value: uniqueAnimName('anim ' + cart.anims.length), confirm: 'Create',
      label: `Each picture will be ${tw}×${th} tiles (${tw * 8}×${th * 8} pixels), starting with tile ${n}. The name is what you write in code: aspr("name", x, y).`,
    });
    if (name === null) return;
    const final = uniqueAnimName(name);
    undo.mark();
    cart.anims.push({ name: final, w: tw, h: th, frames: [n], speed: 8, loop: true });
    st.anim = cart.anims.length - 1; st.frame = 0;
    commit();
    renderPage();
    startAnimLoop();
    if (final !== name.trim().slice(0, 24)) app.toast(`Named it "${final}" (names must be different from each other).`, 'info');
  }

  function openAnim(i, { select = true } = {}) {
    const a = C().anims[i];
    if (!a) return;
    st.anim = i; st.frame = 0;
    if (select) selectTile(a.frames[0], a.w, a.h, { scroll: true });
    if (st.page === 'anims') renderPage();
    restartAnim();
    invalidate('canvas');
  }

  /** Change the open animation in one undo step. */
  function editAnim(fn, { rebuild = true } = {}) {
    const a = C().anims[st.anim];
    if (!a) return;
    undo.mark();
    fn(a);
    st.frame = clamp(st.frame, 0, a.frames.length - 1);
    commit();
    if (rebuild) renderPage();
    invalidate('canvas');
  }

  function addFrame() {
    const a = C().anims[st.anim];
    if (!a) return;
    if (a.frames.length >= MAX_FRAMES) { app.toast(`An animation can have ${MAX_FRAMES} pictures.`, 'bad'); return; }
    const s = st.sel;
    if (s.tx + a.w > SHEET_COLS || s.ty + a.h > SHEET_COLS) { app.toast(`A ${a.w}×${a.h} picture does not fit there: it would hang off the edge of the sheet.`, 'bad'); return; }
    const n = selTile();
    editAnim((x) => { x.frames.splice(st.frame + 1, 0, n); st.frame += 1; });
    if (s.tw !== a.w || s.th !== a.h) selectTile(n, a.w, a.h);
  }

  function animsPage() {
    const cart = C();
    st.anim = cart.anims.length ? clamp(st.anim, 0, cart.anims.length - 1) : -1;
    const a = cart.anims[st.anim];
    animList = h('div.list.art-animlist', {}, cart.anims.map((x, i) => h(`button.item${i === st.anim ? '.on' : ''}`, {
      onclick: () => openAnim(i), title: `Open "${x.name}"`,
    }, h('span.art-thumb', {}, tilesCanvas(cart, x.frames[0], x.w, x.h)), h('span.grow', {}, x.name),
    h('span.num', {}, `${x.w}×${x.h} · ${x.frames.length}`))));
    const top = [
      cart.anims.length ? animList : h('div.hint', {}, 'No animations yet. Pick the tiles of the first picture on the sheet (say 2×2 for a 16×16 hero), then press the button.'),
      h('button.btn', { onclick: newAnim, title: 'Start an animation whose pictures are the size of the picked block, with that block as its first picture' },
        `+ New animation (${st.sel.tw}×${st.sel.th} tiles)`),
    ];
    framesHost = animCv = animInfo = null;
    if (!a) return top;

    const perSecond = () => `= ${Math.round(FPS / a.speed * 10) / 10} pictures a second`;
    const speedNote = h('span.hint', {}, perSecond());
    framesHost = h('div.art-frames');
    animCv = h('canvas', { width: a.w * 8, height: a.h * 8, style: { width: a.w * 8 * st.animZoom + 'px', height: a.h * 8 * st.animZoom + 'px' } });
    animInfo = h('span.hint');
    const playBtn = h('button.btn.small', {
      title: 'Play or pause the preview',
      onclick: () => { st.playing = !st.playing; playBtn.textContent = st.playing ? 'Pause' : 'Play'; restartAnim(); },
    }, st.playing ? 'Pause' : 'Play');
    const code = `aspr(${JSON.stringify(a.name)}, x, y)`;
    const page = [
      ...top,
      h('div.section-title', {}, 'This animation'),
      h('label.field', {}, 'Name', h('input', {
        type: 'text', value: a.name, maxLength: 24, spellcheck: false, title: 'The name you use in code',
        onchange: (e) => {
          const name = uniqueAnimName(e.target.value, st.anim);
          if (name === a.name) { e.target.value = a.name; return; }
          editAnim((x) => { x.name = name; });
        },
      })),
      h('div.row', {},
        h('label.field', { title: 'How many game frames each picture stays up. The game runs at 60 frames a second, so 6 means 10 pictures a second.' }, 'Speed',
          h('input', {
            type: 'number', min: 1, max: 120, value: a.speed,
            onchange: (e) => {
              const v = clamp(Math.round(+e.target.value) || a.speed, 1, 120);
              e.target.value = v;
              if (v !== a.speed) editAnim((x) => { x.speed = v; }, { rebuild: false });
              speedNote.textContent = perSecond();
            },
          })),
        speedNote),
      h('label.field', { title: 'Loop: start again after the last picture. Off: play once and stay on the last picture.' },
        h('input', { type: 'checkbox', checked: a.loop !== false, onchange: (e) => { editAnim((x) => { x.loop = e.target.checked; }, { rebuild: false }); restartAnim(); } }), 'Loop'),
      h('div.section-title', {}, `Pictures (each ${a.w}×${a.h} tiles)`),
      framesHost,
      h('div.row', {},
        h('button.btn.small', { title: 'Move the picked picture one place earlier', disabled: st.frame <= 0, onclick: () => editAnim((x) => { const i = st.frame; [x.frames[i - 1], x.frames[i]] = [x.frames[i], x.frames[i - 1]]; st.frame = i - 1; }) }, '◀ Earlier'),
        h('button.btn.small', { title: 'Move the picked picture one place later', disabled: st.frame >= a.frames.length - 1, onclick: () => editAnim((x) => { const i = st.frame; [x.frames[i + 1], x.frames[i]] = [x.frames[i], x.frames[i + 1]]; st.frame = i + 1; }) }, 'Later ▶'),
        h('button.btn.small.danger', { title: 'Take the picked picture out of the animation (its tiles stay on the sheet)', disabled: a.frames.length < 2, onclick: () => editAnim((x) => { x.frames.splice(st.frame, 1); }) }, 'Remove')),
      h('button.btn', { onclick: addFrame, title: 'Pick a block on the sheet, then press this to add it after the picked picture' }, '+ Add the picked tiles as a picture'),
      h('div.section-title', {}, 'Preview'),
      h('div.art-preview.well', {}, animCv),
      h('div.row', {}, playBtn,
        h('div.seg', { title: 'How large to show the preview' }, [1, 2, 4, 8].map((z) => h(`button${z === st.animZoom ? '.on' : ''}`, { onclick: () => { st.animZoom = z; renderPage(); } }, `${z}×`))),
        animInfo),
      h('div.row.art-foot', {}, h('span.hint', {}, 'In code:'), h('code.art-code', {}, code),
        h('button.btn.small', { title: 'Copy this line so you can paste it into your code', onclick: () => copyText(code) }, 'Copy')),
      h('button.btn.small.danger', {
        title: 'Remove this animation from the project (its tiles stay on the sheet)',
        onclick: async () => {
          if (!await app.confirm({ title: `Delete the animation "${a.name}"?`, body: 'Its tiles stay on the sheet. You can undo this with Ctrl+Z.', confirm: 'Delete' })) return;
          undo.mark();
          C().anims.splice(st.anim, 1);
          st.anim = Math.min(st.anim, C().anims.length - 1); st.frame = 0;
          commit();
          renderPage();
        },
      }, 'Delete this animation'),
    ];
    syncFrames();
    animShown = -1;
    return page;
  }

  /** Rebuild the row of picture thumbnails of the open animation. */
  function syncFrames() {
    const cart = C(), a = cart.anims[st.anim];
    if (!framesHost || !a) return;
    framesHost.replaceChildren(...a.frames.map((n, i) => h(`button.art-frame${i === st.frame ? '.on' : ''}`, {
      title: `Picture ${i + 1}: tile ${n}. Click to draw on it.`,
      onclick: () => { st.frame = i; selectTile(n, a.w, a.h, { scroll: true }); renderPage(); invalidate('canvas'); },
    }, tilesCanvas(cart, n, a.w, a.h), h('span', {}, String(i + 1)))));
  }

  /** After the art changes: refresh the little pictures that show it. */
  function refreshThumbs() {
    if (st.page !== 'anims') return;
    syncFrames();
    if (animList) {
      const cart = C();
      [...animList.children].forEach((item, i) => { const x = cart.anims[i]; if (x) item.firstChild.replaceChildren(tilesCanvas(cart, x.frames[0], x.w, x.h)); });
    }
    animShown = -1;
  }

  // ----- the live preview: plays at the console's real speed -----
  function restartAnim() { animStart = performance.now(); animShown = -1; startAnimLoop(); }
  function startAnimLoop() {
    if (!animRaf && visible && st.page === 'anims') animRaf = requestAnimationFrame(animTick);
  }
  function animTick(now) {
    animRaf = 0;
    const a = C().anims[st.anim];
    if (!visible || st.page !== 'anims' || !a || !animCv || !animCv.isConnected) return;
    // the same sum the console does: one picture every `speed` game frames, at 60 frames a second
    const ticks = Math.floor((now - animStart) / (1000 / FPS) / Math.max(1, a.speed));
    let i = st.playing ? (a.loop === false ? Math.min(a.frames.length - 1, ticks) : ticks % a.frames.length) : clamp(st.frame, 0, a.frames.length - 1);
    if (!Number.isFinite(i) || i < 0) i = 0;
    if (i !== animShown) {
      animShown = i;
      const c = animCv.getContext('2d');
      c.putImageData(fillBlock(c, a.frames[i], a.w, a.h, pixelColors(C())).img, 0, 0);
      animInfo.textContent = `picture ${i + 1} of ${a.frames.length}`;
    }
    animRaf = requestAnimationFrame(animTick);
  }

  // ----- Pictures: import and export -----
  function ioPage() {
    const n = selTile();
    const modeSeg = h('div.col.art-modes', {}, [
      ['match', `Match the picture to palette ${st.pal}`, 'Every pixel becomes the nearest of the 15 colours already in the working palette. The palette does not change.'],
      ['build', `Build palette ${st.pal} from the picture`, 'Finds the (up to) 15 colours that best sum up the picture and writes them into the working palette. Other tiles using that palette change colour too.'],
    ].map(([id, label, tip]) => h('label.field', { title: tip }, h('input', {
      type: 'radio', name: 'art-import-mode', checked: st.importMode === id, onchange: () => { st.importMode = id; },
    }), label)));
    return [
      h('div.section-title', {}, 'Bring in a picture'),
      modeSeg,
      h('button.btn', {
        title: 'Choose a PNG (or any picture your browser can open)',
        onclick: async () => { const file = await pickFile('image/*'); if (file) importImage(file); },
      }, 'Choose a picture…'),
      h('div.hint', {}, `It lands with its top-left corner on the picked tile (tile ${n}). See-through pixels stay see-through. You can also drop a picture file onto the drawing.`),
      st.lastImport ? h('div.art-note', {}, st.lastImport) : null,
      h('div.section-title', {}, 'Save as PNG'),
      h('div.row', {},
        h('button.btn', { title: 'Download the whole 256×256 sheet as a PNG with a see-through background', onclick: () => exportPng(false) }, 'Whole sheet'),
        h('button.btn', { title: 'Download just the picked tiles as a PNG', onclick: () => exportPng(true) }, 'Picked tiles'),
        h('label.field', { title: 'Make the saved picture larger (each pixel becomes a square of this size)' }, 'Size',
          h('select', { onchange: (e) => { st.exportScale = +e.target.value; } }, [1, 2, 4, 8].map((s) => h('option', { value: s, selected: s === st.exportScale }, `${s}×`))))),
      h('div.hint', {}, 'Each tile is saved in its own palette, in real colours.'),
    ];
  }

  /**
   * Put a picture onto the sheet at the picked tile. `source` is a File or Blob.
   * mode 'match' uses the working palette as it is; 'build' first makes the
   * palette from the picture. Returns a sentence saying what happened.
   */
  async function importImage(source, mode = st.importMode) {
    let bmp;
    try { bmp = await createImageBitmap(source); } catch { app.toast('That file could not be opened as a picture.', 'bad'); return null; }
    dropFloat();
    const cart = C(), s = st.sel;
    const roomW = SHEET_PX - s.tx * 8, roomH = SHEET_PX - s.ty * 8;
    const w = Math.min(bmp.width, roomW), hh = Math.min(bmp.height, roomH);
    const tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = hh;
    const tctx = tmp.getContext('2d', { willReadFrequently: true });
    tctx.drawImage(bmp, 0, 0);
    const rgba = tctx.getImageData(0, 0, w, hh).data;

    undo.mark();
    let note = '';
    if (mode === 'build') {
      const { colors, total } = buildPalette(rgba, 15);
      colors.forEach((c, i) => { cart.colors[st.pal * 16 + 1 + i] = c; });
      note = total > 15 ? ` It had ${total} colours, so they were boiled down to 15 in palette ${st.pal}.` : ` Its ${total} colour${total === 1 ? '' : 's'} went into palette ${st.pal}.`;
    }
    const slots = matchToPalette(rgba, cart.colors.subarray(st.pal * 16, st.pal * 16 + 16));
    const x0 = s.tx * 8, y0 = s.ty * 8;
    for (let y = 0; y < hh; y++) {
      for (let x = 0; x < w; x++) {
        const sx = x0 + x, sy = y0 + y;
        cart.tiles[((sy >> 3) * SHEET_COLS + (sx >> 3)) * 64 + (sy & 7) * 8 + (sx & 7)] = slots[y * w + x];
      }
    }
    // the tiles it covers now belong to the working palette, or they would show in the wrong colours
    const tw = Math.ceil(w / 8), th = Math.ceil(hh / 8);
    for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) cart.tilePal[(s.ty + ty) * SHEET_COLS + s.tx + tx] = st.pal;

    const clipped = w < bmp.width || hh < bmp.height;
    const msg = `Brought in ${w}×${hh} pixels (${tw}×${th} tiles) at tile ${selTile()}.`
      + (clipped ? ` The picture is ${bmp.width}×${bmp.height}, larger than the room left on the sheet, so the ${[w < bmp.width ? 'right' : '', hh < bmp.height ? 'bottom' : ''].filter(Boolean).join(' and ')} was cut off.` : '')
      + note
      + (tw > MAX_BLOCK || th > MAX_BLOCK ? ' Only the first 8×8 tiles are picked for drawing.' : '');
    bmp.close?.();
    st.lastImport = msg;
    st.previewPal = false;
    setSel(s.tx, s.ty, tw, th);
    syncTop(); syncColours();
    commit();
    renderPage();
    app.toast(clipped ? 'Picture brought in, but part of it was cut off (see the note).' : 'Picture brought in.', clipped ? 'info' : 'good');
    return msg;
  }

  function exportPng(onlySel, scale = st.exportScale) {
    dropFloat();
    renderSheetBuf(pixelColors(C()));
    const s = st.sel;
    const [sx, sy, w, hh] = onlySel ? [s.tx * 8, s.ty * 8, s.tw * 8, s.th * 8] : [0, 0, SHEET_PX, SHEET_PX];
    const out = document.createElement('canvas');
    out.width = w * scale; out.height = hh * scale;
    const octx = out.getContext('2d');
    octx.imageSmoothingEnabled = false;
    octx.drawImage(sheetBuf, sx, sy, w, hh, 0, 0, out.width, out.height);
    const safe = (C().name || 'project').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'project';
    const name = onlySel ? `${safe}-tile-${selTile()}.png` : `${safe}-tiles.png`;
    return new Promise((resolve) => out.toBlob((blob) => {
      if (blob) { download(name, blob, 'image/png'); app.toast(`Saved ${name} to your downloads`, 'good'); }
      resolve({ name, blob, width: out.width, height: out.height });
    }, 'image/png'));
  }

  // dropping a picture file onto the drawing imports it
  stage.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  stage.addEventListener('drop', (e) => {
    const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
    if (!file) return;
    e.preventDefault();
    importImage(file);
  });

  // =====================================================================
  //  Keyboard
  // =====================================================================

  function onKey(e) {
    if (!visible || el.hidden || document.querySelector('.backdrop')) return;
    const t = e.target;
    if (t instanceof Element) {
      if (t.closest('#screen, textarea, select, .cm-editor, [contenteditable="true"]')) return;
      const input = t.closest('input');
      if (input) {
        // sliders and checkboxes should not swallow the shortcuts; text boxes should
        if (input.type !== 'checkbox' && input.type !== 'range' && input.type !== 'radio') return;
        if (e.key.startsWith('Arrow') || e.key === ' ') return;
        // the app skips Ctrl+Z when a form control has the focus, so do it here
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) api.redo(); else api.undo(); return; }
      }
    }
    const mod = e.ctrlKey || e.metaKey, key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const done = () => { e.preventDefault(); };
    if (mod) {
      if (String(window.getSelection?.() || '') && key === 'c') return;    // let people copy text they highlighted
      if (key === 'c') { copySelection(); done(); } else if (key === 'x') { if (st.float || st.marquee) { copySelection(); deleteSelection(); } else app.toast('Select an area first, then cut.'); done(); } else if (key === 'v') { paste(); done(); } else if (key === 'a') { selectAll(); done(); }
      return;
    }
    if (e.altKey) return;
    if (TOOL_KEYS[key]) {
      const id = TOOL_KEYS[key];
      if (st.tool === id && (id === 'rect' || id === 'ellipse')) st.filled = !st.filled;
      setTool(id);
      return done();
    }
    switch (key) {
      case 'ArrowLeft': nudge(-1, 0); break;
      case 'ArrowRight': nudge(1, 0); break;
      case 'ArrowUp': nudge(0, -1); break;
      case 'ArrowDown': nudge(0, 1); break;
      case 'h': transform('flipH'); break;
      case 'v': transform('flipV'); break;
      case 't': transform('rotate'); break;
      case 'g': toggle('grid'); break;
      case 'n': toggle('onion'); break;
      case '[': setSlot((st.slot + 15) % 16); break;
      case ']': setSlot((st.slot + 1) % 16); break;
      case '+': case '=': zoomBy(1); break;
      case '-': case '_': zoomBy(-1); break;
      case 'Delete': case 'Backspace': deleteSelection(); break;
      case 'Enter': if (!st.float) return; dropFloat(); break;
      case 'Escape': if (!st.marquee && !st.float) return; deselect(); break;
      default: return;
    }
    done();
  }
  document.addEventListener('keydown', onKey);

  // =====================================================================
  //  The editor contract
  // =====================================================================

  function refreshAll() {
    const cart = C();
    st.anim = cart.anims.length ? clamp(st.anim, 0, cart.anims.length - 1) : -1;
    if (cart.anims[st.anim]) st.frame = clamp(st.frame, 0, cart.anims[st.anim].frames.length - 1);
    if (st.fit) fitZoom();
    syncTools(); syncTop(); syncSheetBar(); syncColours();
    renderPage();
    invalidate();
    startAnimLoop();
  }

  function afterUndo() {
    st.marquee = null;
    if (!st.previewPal) st.pal = C().tilePal[selTile()];
    app.changed('art');
    refreshAll();
  }

  const api = {
    el,
    show(ref) {
      visible = true;
      if (ref && ref.tile !== undefined) selectTile(clamp(ref.tile | 0, 0, TILE_COUNT - 1), 1, 1);
      if (ref && ref.anim !== undefined) {
        const i = C().anims.findIndex((a) => a.name === ref.anim);
        if (i >= 0) { st.page = 'anims'; openAnim(i); }
      }
      refreshAll();
      restartAnim();
      requestAnimationFrame(() => { if (st.fit) { fitZoom(); syncTop(); invalidate(); } scrollSheetToSel(); });
    },
    hide() {
      dropFloat();
      endColourEdit();
      visible = false;
      stroke = null;
      cancelAnimationFrame(raf); raf = 0;
      cancelAnimationFrame(animRaf); animRaf = 0;
    },
    load() {
      undo.clear();
      stroke = null; colourEditing = false;
      Object.assign(st, {
        sel: { tx: 1, ty: 0, tw: 1, th: 1 }, marquee: null, float: null, previewPal: false,
        pal: C().tilePal[1], slot: 2, anim: C().anims.length ? 0 : -1, frame: 0, lastImport: '',
      });
      if (visible) refreshAll();
    },
    undo() {
      if (stroke) return;
      endColourEdit();
      if (st.float) {
        // a piece is in the air: undo means "put it back where it came from"
        const f = st.float;
        st.float = null;
        if (f.marked) { undo.undo(); undo.future.pop(); }
        afterUndo();
        return;
      }
      if (undo.undo()) afterUndo(); else app.toast('Nothing more to undo', 'info');
    },
    redo() {
      if (stroke) return;
      dropFloat();
      if (undo.redo()) afterUndo(); else app.toast('Nothing more to redo', 'info');
    },
    // extras, handy for other parts of the app and for automated checks
    importImage,
    exportPng,
    get state() { return st; },
  };

  syncTools(); syncSheetBar();
  return api;
}
