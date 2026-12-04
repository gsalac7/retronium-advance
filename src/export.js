// =====================================================================
//  export.js: turn a project into one web page anyone can play
// ---------------------------------------------------------------------
//  The exported .html file holds everything: the console's code, the
//  project's data and a little page around the screen. It needs no
//  server and no other files, so it can be emailed, put on any static
//  host, or uploaded to a game site as-is.
//
//  The console is written as ES modules (many files that import each
//  other). Browsers won't load those from a single file, so we glue
//  them together: fetch each source file, remove the import/export
//  words, and put them one after another in dependency order.
// =====================================================================

import { toJSON } from './cart.js';
import { SCREEN_W, SCREEN_H } from './console/specs.js';

// In dependency order: a file only uses things from files above it.
export const ENGINE_FILES = ['console/specs.js', 'console/font.js', 'console/gfx.js', 'console/input.js', 'console/sound.js',
  'console/juice.js', 'console/collide.js', 'console/dialog.js', 'help/errors.js', 'console/hot-reload.js', 'console/modules.js', 'console/runtime.js',
  'cart.js', 'player.js'];

/** Remove import/export so the file can be pasted into one big script. `import { A as B }` becomes `const B = A;`. */
export function stripModule(src) {
  const aliases = [];
  src = src.replace(/^import\s+([^'";]*?)\s+from\s*['"][^'"]+['"];?[ \t]*$/gm, (_all, what) => {
    const brace = /\{([^}]*)\}/.exec(what);
    if (brace) for (const part of brace[1].split(',')) {
      const m = /^\s*([\w$]+)\s+as\s+([\w$]+)\s*$/.exec(part);
      if (m && m[1] !== m[2]) aliases.push(`const ${m[2]} = ${m[1]};`);
    }
    return '';
  });
  src = src.replace(/^export\s+(?=(async\s+)?function|class|const|let|var)/gm, '');
  src = src.replace(/^export\s*\{[^}]*\};?[ \t]*$/gm, '');
  // each file gets its own block so its private helpers (and aliases) can't clash with another file's
  return { aliases, body: src };
}

/**
 * Glue the engine sources into one script. `sources` is { 'console/gfx.js': '...', ... }.
 * Every file's top-level names are kept in one shared scope (they import each other's
 * names directly), so top-level names must be unique across the engine: a test checks that.
 */
export function bundleEngine(sources) {
  const seen = new Set();
  const parts = ENGINE_FILES.map((f) => {
    const { aliases, body } = stripModule(sources[f]);
    const fresh = aliases.filter((a) => !seen.has(a));
    fresh.forEach((a) => seen.add(a));
    return `// ---- ${f} ----\n${fresh.join('\n')}\n${body}`;
  });
  return parts.join('\n');
}

export async function fetchEngineSources() {
  const out = {};
  await Promise.all(ENGINE_FILES.map(async (f) => {
    const res = await fetch(new URL(`./${f}`, import.meta.url));
    if (!res.ok) throw new Error(`could not read ${f}`);
    out[f] = await res.text();
  }));
  return out;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** The finished page as a string. */
export function playerHtml(cart, engineSource) {
  // "</script" inside the data would end the script tag early, so it is broken up
  const data = JSON.stringify(toJSON(cart)).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">
<title>${esc(cart.name)}</title>
<style>
  html, body { height: 100%; margin: 0; background: #1d1820; color: #e9dcc6; font: 14px system-ui, sans-serif; }
  body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
  canvas { image-rendering: pixelated; width: min(100vw, calc((100vh - 40px) * 1.5)); aspect-ratio: 3 / 2; background: #000; outline: none; }
  .note { opacity: 0.6; font-size: 12px; text-align: center; padding: 0 10px; }
  .touch { display: none; width: 100%; max-width: 560px; justify-content: space-between; padding: 6px 14px; box-sizing: border-box; user-select: none; -webkit-user-select: none; touch-action: none; }
  .touch button { width: 46px; height: 46px; border-radius: 50%; border: 0; background: #4a3f4c; color: #f4ecdd; font: 700 14px system-ui; touch-action: none; }
  .touch .pad { display: grid; grid-template-columns: repeat(3, 46px); grid-template-rows: repeat(3, 46px); }
  .touch .pad button { border-radius: 8px; }
  .touch .face { display: grid; grid-template-columns: repeat(2, 50px); gap: 6px; align-content: center; }
  .touch .wide { width: auto; height: 30px; padding: 0 12px; border-radius: 15px; font-size: 11px; }
  @media (pointer: coarse) { .touch { display: flex; } .note { display: none; } body { justify-content: flex-start; } }
</style>
</head>
<body>
<canvas id="screen" width="${SCREEN_W}" height="${SCREEN_H}" tabindex="0"></canvas>
<div class="touch" id="touch">
  <div class="pad">
    <span></span><button data-btn="up">▲</button><span></span>
    <button data-btn="left">◀</button><span></span><button data-btn="right">▶</button>
    <span></span><button data-btn="down">▼</button><span></span>
  </div>
  <div class="face">
    <button data-btn="l" class="wide">L</button><button data-btn="r" class="wide">R</button>
    <button data-btn="b">B</button><button data-btn="a">A</button>
    <button data-btn="select" class="wide">SELECT</button><button data-btn="start" class="wide">START</button>
  </div>
</div>
<div class="note">Arrows move · Z = A · X = B · A = L · S = R · Enter = Start · Shift = Select · or plug in a gamepad</div>
<script id="cart" type="application/json">${data}</script>
<script>
(function () {
"use strict";
${engineSource}
startPlayer({ canvas: document.getElementById('screen'), json: JSON.parse(document.getElementById('cart').textContent), touch: document.getElementById('touch') });
document.getElementById('screen').focus();
})();
</script>
<!-- Made with Retronium Advance -->
</body>
</html>
`;
}

/** Build the page for a project (fetches the engine's own source files). */
export async function exportHtml(cart) {
  return playerHtml(cart, bundleEngine(await fetchEngineSources()));
}
