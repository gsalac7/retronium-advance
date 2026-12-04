// =====================================================================
//  splitters.js: drag the bars between the columns to resize them
// ---------------------------------------------------------------------
//  The workshop is three columns: project | editors | console. Their
//  widths are two CSS variables on the layout (--left-w and --right-w,
//  see css/app.css). This adds a thin bar on each boundary: drag it to
//  resize, double-click it to go back to the usual size, or focus it
//  and use the arrow keys. Your sizes are remembered in this browser.
// =====================================================================

const KEY = 'rna.layout';
const LIMITS = { left: [120, 460], right: [240, 1000] };
const MIN_MIDDLE = 280;    // the editors never get narrower than this

export function makeResizable(layout) {
  let sizes = {};
  try { sizes = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* start fresh */ }

  const bars = {
    left: Object.assign(document.createElement('div'), { className: 'splitter', title: 'Drag to resize the project list · double-click to reset' }),
    right: Object.assign(document.createElement('div'), { className: 'splitter', title: 'Drag to resize the game screen · double-click to reset' }),
  };
  for (const b of Object.values(bars)) { b.tabIndex = 0; b.setAttribute('role', 'separator'); b.setAttribute('aria-orientation', 'vertical'); }
  layout.append(bars.left, bars.right);

  /** The widths the columns really have right now (after the browser's own clamping). */
  const actual = () => {
    const kids = [...layout.children].filter((k) => !k.classList.contains('splitter'));
    return { left: kids[0].getBoundingClientRect().width, right: kids[kids.length - 1].getBoundingClientRect().width };
  };
  const clamp = (side, w) => {
    const total = layout.getBoundingClientRect().width;
    const other = actual()[side === 'left' ? 'right' : 'left'];
    return Math.round(Math.max(LIMITS[side][0], Math.min(LIMITS[side][1], total - other - MIN_MIDDLE, w)));
  };
  function apply() {
    for (const side of ['left', 'right']) {
      if (sizes[side]) layout.style.setProperty(`--${side}-w`, `${sizes[side]}px`); else layout.style.removeProperty(`--${side}-w`);
    }
    place();
    // canvases size themselves to their boxes: tell everyone the boxes changed
    window.dispatchEvent(new Event('resize'));
  }
  function place() {
    const a = actual();
    bars.left.style.left = `${a.left}px`;
    bars.right.style.left = `${layout.getBoundingClientRect().width - a.right}px`;
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sizes)); } catch { /* not kept */ } };

  for (const side of ['left', 'right']) {
    const bar = bars[side];
    bar.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      bar.setPointerCapture(e.pointerId);
      bar.classList.add('dragging');
      document.body.classList.add('resizing');
      const box = layout.getBoundingClientRect();
      const move = (ev) => {
        sizes[side] = clamp(side, side === 'left' ? ev.clientX - box.left : box.right - ev.clientX);
        apply();
      };
      const up = () => {
        bar.classList.remove('dragging');
        document.body.classList.remove('resizing');
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
        save();
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
    bar.addEventListener('dblclick', () => { delete sizes[side]; apply(); save(); });
    bar.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const step = (e.key === 'ArrowRight' ? 16 : -16) * (side === 'left' ? 1 : -1);
      sizes[side] = clamp(side, actual()[side] + step);
      apply(); save();
    });
  }
  window.addEventListener('resize', place);
  apply();
  return { reset() { sizes = {}; apply(); save(); } };
}
