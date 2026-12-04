// =====================================================================
//  settings.js: how the workshop looks: themes, window style and fonts
// ---------------------------------------------------------------------
//  Everything on screen is coloured with CSS variables (css/app.css).
//  A THEME is a set of values for those variables. A SKIN is the shape
//  of things: "16-bit windows" (bevelled frames, pixel lettering, see
//  css/skin.css) or "Soft paper" (rounded and quiet). FONTS choose the
//  lettering of the code editor and, if you like, the whole app.
//
//  You can also change any colour of the theme you are using: those
//  changes are kept as your own "custom" colours on top of the theme.
//
//  Settings belong to the browser, not to a project: they are kept in
//  localStorage under "rna.settings".
// =====================================================================

// ---------- small colour helpers ----------

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.substr(i, 2), 16));
};
const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
/** A colour part-way from a to b (t = 0 is a, 1 is b). */
export const mix = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(A.map((v, i) => v + (B[i] - v) * t)); };
const isDark = (hex) => { const [r, g, b] = hexToRgb(hex); return 0.299 * r + 0.587 * g + 0.114 * b < 128; };

/**
 * Build a full theme from a handful of colours. Everything not given is worked out
 * (hairlines, faint text, the soft version of the accent...), so a theme stays short
 * and every theme has every variable.
 */
function theme(label, t) {
  const dark = isDark(t.paper);
  const out = {
    paper: t.paper, panel: t.panel, 'panel-2': t['panel-2'], 'panel-3': t['panel-3'],
    ink: t.ink, 'ink-soft': t['ink-soft'], 'ink-faint': t['ink-faint'] || mix(t['ink-soft'], t.paper, 0.4),
    line: t.line || mix(t['panel-3'], t.ink, dark ? 0.08 : 0.12), 'line-strong': t['line-strong'] || mix(t['panel-3'], t.ink, dark ? 0.3 : 0.35),
    accent: t.accent, 'accent-ink': t['accent-ink'] || (isDark(t.accent) ? '#fff8ee' : '#1c1408'),
    'accent-deep': t['accent-deep'] || mix(t.accent, '#000000', 0.22), 'accent-soft': t['accent-soft'] || mix(t.panel, t.accent, dark ? 0.28 : 0.25),
    good: t.good || (dark ? '#5fd08a' : '#5f8f5b'), gold: t.gold || (dark ? '#ffd166' : '#d49a2a'), blue: t.blue || (dark ? '#6fc3ff' : '#4f7fa3'),
    danger: t.danger || (dark ? '#ff7a85' : '#a03324'),
    field: t.field || (dark ? mix(t.paper, '#000000', 0.25) : mix(t.panel, '#ffffff', 0.6)),
    'code-bg': t['code-bg'], 'code-ink': t['code-ink'],
    'syn-keyword': t['syn-keyword'], 'syn-string': t['syn-string'], 'syn-number': t['syn-number'], 'syn-comment': t['syn-comment'],
    'syn-function': t['syn-function'], 'syn-def': t['syn-def'], 'syn-property': t['syn-property'], 'syn-punct': t['syn-punct'],
  };
  return { label, dark, skin: t.skin || 'pixel', vars: out };
}

// ---------- the themes ----------
// The first is the default. "Parchment" is the workshop's quiet paper look;
// six come from the first Retromium, and the last twelve are in the spirit of fantasy consoles and old machines.

export const THEMES = {
  advance: theme('Advance', {
    paper: '#191c3a', panel: '#252a55', 'panel-2': '#2f366c', 'panel-3': '#3d4689', ink: '#eef0ff', 'ink-soft': '#aab2e6',
    accent: '#ffb53a', 'accent-ink': '#2a1c05', blue: '#6fc3ff', field: '#12152e',
    'code-bg': '#12152e', 'code-ink': '#e6ecff',
    'syn-keyword': '#ff8fb1', 'syn-string': '#a5e86e', 'syn-number': '#ffd166', 'syn-comment': '#6f78b0',
    'syn-function': '#6fc3ff', 'syn-def': '#ffe7a3', 'syn-property': '#b8c6ff', 'syn-punct': '#8f98cc',
  }),
  crystal: theme('Crystal', {
    paper: '#0e2a3a', panel: '#143a50', 'panel-2': '#1a4b66', 'panel-3': '#236484', ink: '#e8fbff', 'ink-soft': '#9fd2e0',
    accent: '#5ef0d0', 'accent-ink': '#06302a', gold: '#ffe08a', field: '#0a1f2c',
    'code-bg': '#0a1f2c', 'code-ink': '#dff6ff',
    'syn-keyword': '#ffa0c0', 'syn-string': '#b6f08a', 'syn-number': '#ffe08a', 'syn-comment': '#5a8ea0',
    'syn-function': '#7fdcff', 'syn-def': '#fff0b0', 'syn-property': '#a8e8f0', 'syn-punct': '#80b0c0',
  }),
  sakura: theme('Sakura', {
    paper: '#f6e9ee', panel: '#fff6f8', 'panel-2': '#f3dbe4', 'panel-3': '#e6c2d0', ink: '#3c2a3e', 'ink-soft': '#7d627c',
    accent: '#d6457a', blue: '#4a78b8',
    'code-bg': '#fffafc', 'code-ink': '#3c2a3e',
    'syn-keyword': '#c0306a', 'syn-string': '#3f8a55', 'syn-number': '#b0621a', 'syn-comment': '#a890a8',
    'syn-function': '#3a6fb0', 'syn-def': '#7a3fa0', 'syn-property': '#5a5a80', 'syn-punct': '#8a7088',
  }),
  parchment: theme('Parchment', {
    skin: 'soft',
    paper: '#f4ecdd', panel: '#fbf6ec', 'panel-2': '#efe5d2', 'panel-3': '#e3d6bd', line: '#d8c9ad', 'line-strong': '#b9a784',
    ink: '#3a2f28', 'ink-soft': '#75665a', 'ink-faint': '#a39483',
    accent: '#c8553d', 'accent-ink': '#fff8ee', 'accent-deep': '#a8432e', 'accent-soft': '#f3d5c8', field: '#fffdf8',
    'code-bg': '#fffaf0', 'code-ink': '#3a2f28',
    'syn-keyword': '#b0432f', 'syn-string': '#5d7f3a', 'syn-number': '#a8701a', 'syn-comment': '#a39483',
    'syn-function': '#3f6f96', 'syn-def': '#7a4f9a', 'syn-property': '#5a6a78', 'syn-punct': '#8a7a6c',
  }),
  midnight: theme('Midnight', {
    paper: '#15121f', panel: '#221d33', 'panel-2': '#2c2642', 'panel-3': '#3a3358', ink: '#e8e3f5', 'ink-soft': '#8a83a3',
    accent: '#f7c23a', blue: '#4fb0e8', 'code-bg': '#0f0d17', 'code-ink': '#d4f2c4',
    'syn-keyword': '#ff9a8a', 'syn-string': '#c4f08a', 'syn-number': '#f7c23a', 'syn-comment': '#6e6888',
    'syn-function': '#4fb0e8', 'syn-def': '#fff2a0', 'syn-property': '#a8e4f8', 'syn-punct': '#9a97a8',
  }),
  paper: theme('Paper', {
    paper: '#ece5d6', panel: '#fbf7ef', 'panel-2': '#e4dccb', 'panel-3': '#d3c9b4', ink: '#2a2438', 'ink-soft': '#766d8a',
    accent: '#c9861a', blue: '#1f6fb0', 'code-bg': '#fffdf8', 'code-ink': '#2a2438',
    'syn-keyword': '#a3283a', 'syn-string': '#2c7a3c', 'syn-number': '#b05a10', 'syn-comment': '#9a91ad',
    'syn-function': '#1f6fb0', 'syn-def': '#6a3a9a', 'syn-property': '#123a5a', 'syn-punct': '#5d5a6e',
  }),
  phosphor: theme('Phosphor', {
    paper: '#050d07', panel: '#0b1a0f', 'panel-2': '#10261a', 'panel-3': '#1a3a26', ink: '#b6f5a8', 'ink-soft': '#4f8a5a',
    accent: '#7dff6a', blue: '#4fe0c0', 'code-bg': '#030a05', 'code-ink': '#a6f0a0',
    'syn-keyword': '#e0ff8a', 'syn-string': '#7dff6a', 'syn-number': '#c8ff5a', 'syn-comment': '#3f6e48',
    'syn-function': '#6affd0', 'syn-def': '#f0ffb0', 'syn-property': '#9af0d0', 'syn-punct': '#5fa070',
  }),
  amber: theme('Amber', {
    paper: '#120a02', panel: '#1e1205', 'panel-2': '#2a1a08', 'panel-3': '#3c260c', ink: '#ffcf80', 'ink-soft': '#a0703a',
    accent: '#ffb000', blue: '#ff8a3d', 'code-bg': '#0d0701', 'code-ink': '#ffc46b',
    'syn-keyword': '#ffe0a0', 'syn-string': '#ffb000', 'syn-number': '#ff9a3d', 'syn-comment': '#7a5228',
    'syn-function': '#ffd27a', 'syn-def': '#fff0c8', 'syn-property': '#ffbf70', 'syn-punct': '#b07a40',
  }),
  synthwave: theme('Synthwave', {
    paper: '#1a0b2e', panel: '#261447', 'panel-2': '#2f1a5a', 'panel-3': '#45237a', ink: '#f6e7ff', 'ink-soft': '#9a7cc8',
    accent: '#ff4fd8', 'accent-ink': '#2a0424', blue: '#36f9f6', 'code-bg': '#12062a', 'code-ink': '#f6e7ff',
    'syn-keyword': '#ff4fd8', 'syn-string': '#ffe66d', 'syn-number': '#f97e72', 'syn-comment': '#6d5a99',
    'syn-function': '#36f9f6', 'syn-def': '#fede5d', 'syn-property': '#72f1b8', 'syn-punct': '#b893ce',
  }),
  ocean: theme('Ocean', {
    paper: '#0b1622', panel: '#102233', 'panel-2': '#163049', 'panel-3': '#1f4363', ink: '#dff1ff', 'ink-soft': '#7aa0c0',
    accent: '#5fd3ff', 'accent-ink': '#062030', gold: '#ffcf5f', 'code-bg': '#08121c', 'code-ink': '#d6ecff',
    'syn-keyword': '#ff8fa3', 'syn-string': '#a5e86e', 'syn-number': '#ffcf5f', 'syn-comment': '#4f7090',
    'syn-function': '#5fd3ff', 'syn-def': '#ffe7a3', 'syn-property': '#9fd8ff', 'syn-punct': '#8aa8c0',
  }),
  // ---- palettes in the spirit of fantasy consoles and old machines ----
  cartridge: theme('Cartridge', {
    paper: '#1d2b53', panel: '#28386b', 'panel-2': '#33467f', 'panel-3': '#43589c', ink: '#fff1e8', 'ink-soft': '#c2c3c7',
    accent: '#ff77a8', 'accent-ink': '#2b0a1a', blue: '#29adff', good: '#00e436', gold: '#ffec27', danger: '#ff004d', field: '#141d3a',
    'code-bg': '#10182f', 'code-ink': '#fff1e8',
    'syn-keyword': '#ff77a8', 'syn-string': '#00e436', 'syn-number': '#ffa300', 'syn-comment': '#83769c',
    'syn-function': '#29adff', 'syn-def': '#ffec27', 'syn-property': '#ffccaa', 'syn-punct': '#c2c3c7',
  }),
  peasoup: theme('Pea soup', {
    paper: '#9bbc0f', panel: '#b3cf2a', 'panel-2': '#8bac0f', 'panel-3': '#84a81a', line: '#5f7f16', 'line-strong': '#306230',
    ink: '#0f380f', 'ink-soft': '#27501f', 'ink-faint': '#4a6f22',
    accent: '#306230', 'accent-ink': '#d8ee70', 'accent-deep': '#0f380f', 'accent-soft': '#a5c61a',
    good: '#1f5a1f', gold: '#5a5a0a', blue: '#1f5a4a', danger: '#5a1f0f', field: '#c4dc48',
    'code-bg': '#c4dc48', 'code-ink': '#0f380f',
    'syn-keyword': '#0f380f', 'syn-string': '#2a5f4a', 'syn-number': '#5a4a0a', 'syn-comment': '#5f8a2a',
    'syn-function': '#1f4f1f', 'syn-def': '#3a3a0a', 'syn-property': '#27501f', 'syn-punct': '#3f6a1f',
  }),
  arcade: theme('Arcade', {
    paper: '#08080c', panel: '#14141c', 'panel-2': '#1e1e2a', 'panel-3': '#2c2c3e', ink: '#f4f4f4', 'ink-soft': '#9a9ab0',
    accent: '#ffd800', 'accent-ink': '#201800', blue: '#3aa0ff', good: '#3ee06a', danger: '#ff3a3a', field: '#000000',
    'code-bg': '#000000', 'code-ink': '#f0f0f0',
    'syn-keyword': '#ff3a5a', 'syn-string': '#3ee06a', 'syn-number': '#ffd800', 'syn-comment': '#6a6a80',
    'syn-function': '#3aa0ff', 'syn-def': '#ff9a2a', 'syn-property': '#c08aff', 'syn-punct': '#a0a0b0',
  }),
  dusk: theme('Dusk', {
    paper: '#2a1a3a', panel: '#3a2450', 'panel-2': '#4a2f63', 'panel-3': '#63407f', ink: '#ffe9d6', 'ink-soft': '#c9a3c0',
    accent: '#ff8e4f', 'accent-ink': '#2a1005', blue: '#8ab8ff', gold: '#ffd27a', field: '#1f1230',
    'code-bg': '#1f1230', 'code-ink': '#ffe9d6',
    'syn-keyword': '#ff7a90', 'syn-string': '#ffd27a', 'syn-number': '#ff8e4f', 'syn-comment': '#8a6a9a',
    'syn-function': '#8ab8ff', 'syn-def': '#ffc0e0', 'syn-property': '#d0b0ff', 'syn-punct': '#b090b8',
  }),
  forest: theme('Forest', {
    paper: '#14261c', panel: '#1d3628', 'panel-2': '#274634', 'panel-3': '#355c45', ink: '#e8f5dc', 'ink-soft': '#9fbf9a',
    accent: '#e8c15a', 'accent-ink': '#2a2005', blue: '#7fd0c0', good: '#8fe070', field: '#0e1c14',
    'code-bg': '#0e1c14', 'code-ink': '#e0f0d4',
    'syn-keyword': '#ff9f80', 'syn-string': '#b8e070', 'syn-number': '#e8c15a', 'syn-comment': '#5f8068',
    'syn-function': '#7fd0c0', 'syn-def': '#fff0a8', 'syn-property': '#b0e0c0', 'syn-punct': '#86a890',
  }),
  lava: theme('Lava', {
    paper: '#1c0a0a', panel: '#2c1010', 'panel-2': '#3c1614', 'panel-3': '#55201a', ink: '#ffe6d0', 'ink-soft': '#c08a78',
    accent: '#ff5a1f', 'accent-ink': '#200800', blue: '#ffa040', gold: '#ffd040', field: '#120505',
    'code-bg': '#120505', 'code-ink': '#ffdcc0',
    'syn-keyword': '#ff5a4a', 'syn-string': '#ffc040', 'syn-number': '#ff8a2a', 'syn-comment': '#7a4a40',
    'syn-function': '#ffb080', 'syn-def': '#fff0b0', 'syn-property': '#ffa0a0', 'syn-punct': '#b08070',
  }),
  slate: theme('Slate', {
    paper: '#20242a', panel: '#2a3038', 'panel-2': '#343b45', 'panel-3': '#444d5a', ink: '#e6eaf0', 'ink-soft': '#9aa4b2',
    accent: '#7ad0c0', 'accent-ink': '#06241e', blue: '#7ab0ff', field: '#181b20',
    'code-bg': '#181b20', 'code-ink': '#dde3ea',
    'syn-keyword': '#e08ac0', 'syn-string': '#a0d080', 'syn-number': '#e8b870', 'syn-comment': '#687482',
    'syn-function': '#7ab0ff', 'syn-def': '#f0d8a0', 'syn-property': '#a8c8e0', 'syn-punct': '#8894a2',
  }),
  cocoa: theme('Cocoa', {
    paper: '#2a1f1a', panel: '#3a2b24', 'panel-2': '#4a372e', 'panel-3': '#62493c', ink: '#f5e6d3', 'ink-soft': '#c0a48c',
    accent: '#e8a05a', 'accent-ink': '#2a1605', blue: '#8fc0c8', gold: '#f0d080', field: '#1f1612',
    'code-bg': '#1f1612', 'code-ink': '#f0e0cc',
    'syn-keyword': '#f08a70', 'syn-string': '#b8d088', 'syn-number': '#f0c070', 'syn-comment': '#8a7060',
    'syn-function': '#8fc0c8', 'syn-def': '#ffe8b0', 'syn-property': '#e0c0a0', 'syn-punct': '#a89080',
  }),
  grape: theme('Grape soda', {
    paper: '#241a4a', panel: '#32246a', 'panel-2': '#402e86', 'panel-3': '#553faa', ink: '#f4ecff', 'ink-soft': '#b8a6e8',
    accent: '#7dffb0', 'accent-ink': '#062a16', blue: '#7ad0ff', gold: '#ffe27a', field: '#1a1238',
    'code-bg': '#1a1238', 'code-ink': '#f0e8ff',
    'syn-keyword': '#ff8ad8', 'syn-string': '#7dffb0', 'syn-number': '#ffe27a', 'syn-comment': '#7a68b0',
    'syn-function': '#7ad0ff', 'syn-def': '#ffd0a0', 'syn-property': '#d0b8ff', 'syn-punct': '#a898d0',
  }),
  mint: theme('Mint', {
    paper: '#dff2e6', panel: '#f4fbf6', 'panel-2': '#cfe8d8', 'panel-3': '#b4d8c2', ink: '#1f3a2e', 'ink-soft': '#557a68',
    accent: '#16785c', blue: '#2a78b0',
    'code-bg': '#fafffb', 'code-ink': '#1f3a2e',
    'syn-keyword': '#b03a6a', 'syn-string': '#2a7a3a', 'syn-number': '#a8601a', 'syn-comment': '#8aa898',
    'syn-function': '#2a6fb0', 'syn-def': '#6a3fa0', 'syn-property': '#3a5a70', 'syn-punct': '#6a8878',
  }),
  frost: theme('Frost', {
    paper: '#e4ecf6', panel: '#f6f9fd', 'panel-2': '#d4e0ef', 'panel-3': '#bccde2', ink: '#1f2a44', 'ink-soft': '#5a6a8a',
    accent: '#3a6fd8', blue: '#2a8ab8',
    'code-bg': '#fbfdff', 'code-ink': '#1f2a44',
    'syn-keyword': '#a83a8a', 'syn-string': '#2a7a4a', 'syn-number': '#b0601a', 'syn-comment': '#90a0b8',
    'syn-function': '#2a5fc0', 'syn-def': '#7a3a9a', 'syn-property': '#2a5a78', 'syn-punct': '#6a7890',
  }),
  bubblegum: theme('Bubblegum', {
    paper: '#ffe3f1', panel: '#fff5fa', 'panel-2': '#ffd0e6', 'panel-3': '#f8b4d4', ink: '#4a1f4a', 'ink-soft': '#8a5a88',
    accent: '#2ab8c8', 'accent-ink': '#04282c', blue: '#5a6fe0',
    'code-bg': '#fffafd', 'code-ink': '#4a1f4a',
    'syn-keyword': '#d02a8a', 'syn-string': '#187868', 'syn-number': '#c0601a', 'syn-comment': '#c098b8',
    'syn-function': '#4a5fd0', 'syn-def': '#8a3ab0', 'syn-property': '#6a4a80', 'syn-punct': '#9a7090',
  }),
};

export const SKINS = {
  pixel: { label: '16-bit windows', hint: 'Square, flat and chunky, with pixel lettering: a fantasy console that draws its own menus.' },
  soft: { label: 'Soft paper', hint: 'Rounded, quiet and flat.' },
};

/** Fonts for code. `size` is a comfortable starting size for each. */
export const FONTS = {
  jetbrains: { label: 'JetBrains Mono', css: "'JetBrains Mono', monospace", size: 14 },
  plex: { label: 'IBM Plex Mono', css: "'IBM Plex Mono', monospace", size: 14 },
  fira: { label: 'Fira Code', css: "'Fira Code', monospace", size: 14 },
  space: { label: 'Space Mono', css: "'Space Mono', monospace", size: 14 },
  vt323: { label: 'VT323 (pixel terminal)', css: "'VT323', monospace", size: 19 },
  pixel: { label: 'Press Start 2P (chunky)', css: "'Press Start 2P', monospace", size: 10 },
  system: { label: 'System monospace', css: 'ui-monospace, Menlo, Consolas, monospace', size: 14 },
};

/** Lettering for the rest of the app (menus, buttons, labels). */
export const UI_FONTS = {
  skin: { label: 'Whatever suits the window style' },
  system: { label: 'Plain system font', css: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  serif: { label: 'Bookish serif', css: "'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif" },
  vt323: { label: 'VT323 (pixel terminal)', css: "'VT323', monospace", scale: 1.3 },
  code: { label: 'Same as the code font' },
};

/** The colours offered in "Make it yours", in the order shown. */
export const EDITABLE = [
  ['paper', 'Background'], ['panel', 'Panels'], ['panel-2', 'Wells and tabs'], ['panel-3', 'Pressed things'],
  ['ink', 'Text'], ['ink-soft', 'Quiet text'], ['line-strong', 'Outlines'], ['accent', 'Accent'], ['accent-ink', 'Text on accent'],
  ['field', 'Text boxes'], ['code-bg', 'Code background'], ['code-ink', 'Code text'],
  ['syn-keyword', 'Code: keywords'], ['syn-string', 'Code: text in quotes'], ['syn-number', 'Code: numbers'],
  ['syn-comment', 'Code: comments'], ['syn-function', 'Code: function names'], ['syn-def', 'Code: new names'],
];

const KEY = 'rna.settings';
export const DEFAULTS = {
  theme: 'advance', skin: 'pixel', custom: {}, font: 'jetbrains', fontSize: 14, uiFont: 'skin',
  shell: 'slate', filter: 'none', volume: 0.6, bootScreen: true, minimap: true,
};

export function loadSettings() {
  try {
    const saved = JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}');
    const s = { ...DEFAULTS, ...saved, custom: { ...(saved.custom || {}) } };
    if (!THEMES[s.theme]) s.theme = DEFAULTS.theme;
    if (!SKINS[s.skin]) s.skin = THEMES[s.theme].skin;
    if (!FONTS[s.font]) s.font = DEFAULTS.font;
    if (!UI_FONTS[s.uiFont]) s.uiFont = 'skin';
    return s;
  } catch {
    return { ...DEFAULTS, custom: {} };
  }
}

export function saveSettings(s) {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(s)); } catch { /* private window: just not kept */ }
}

/** The colours in force: the theme's, with your own changes on top. */
export function colours(s) {
  return { ...(THEMES[s.theme] || THEMES[DEFAULTS.theme]).vars, ...s.custom };
}

/** Put the settings on the page. Safe to call as often as you like. */
export function applySettings(s, root = document.documentElement) {
  const t = THEMES[s.theme] || THEMES[DEFAULTS.theme];
  const vars = colours(s);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(`--${k}`, v);
  const dark = isDark(vars.paper);
  root.dataset.base = dark ? 'dark' : 'light';
  root.dataset.skin = s.skin;
  root.dataset.theme = s.theme;
  root.style.setProperty('--shadow', dark
    ? '0 1px 2px rgba(0, 0, 0, 0.4), 0 4px 14px rgba(0, 0, 0, 0.3)'
    : '0 1px 2px rgba(70, 50, 30, 0.12), 0 4px 14px rgba(70, 50, 30, 0.08)');
  root.style.colorScheme = dark ? 'dark' : 'light';

  const font = FONTS[s.font] || FONTS[DEFAULTS.font];
  root.style.setProperty('--mono', font.css);
  root.style.setProperty('--code-size', `${s.fontSize}px`);

  // lettering for the app itself: empty means "let the skin decide" (see css/skin.css)
  const ui = s.uiFont === 'code' ? { css: font.css, scale: s.fontSize / 14 } : UI_FONTS[s.uiFont];
  if (ui?.css) { root.style.setProperty('--ui-font', ui.css); root.dataset.uiFont = s.uiFont; } else { root.style.removeProperty('--ui-font'); delete root.dataset.uiFont; }
  root.style.setProperty('--ui-scale', String(ui?.scale || 1));

  // canvases that draw with theme colours (the piano roll...) listen for this
  globalThis.dispatchEvent?.(new Event('rna-theme'));
  return t;
}

// ---------- the Settings window ----------

const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const options = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}"${k === cur ? ' selected' : ''}>${esc(v.label)}</option>`).join('');

/**
 * Fill `el` with the settings controls. `s` is changed in place and saved on every change.
 * extras: { shells, filters } (name -> { label, ... }) from the handheld, and onChange(key).
 */
export function mountSettings(el, s, { shells = null, filters = null, vimOpt = null, onChange = () => {} } = {}) {
  const swatch = (k, t) => {
    const v = t.vars;
    return `<button class="theme-swatch${k === s.theme ? ' on' : ''}" data-theme="${k}" title="${esc(t.label)}" style="background:${v.paper};color:${v.ink};border-color:${v['line-strong']}">
      <span class="bar" style="background:${v.panel}"><i style="background:${v.accent}"></i><i style="background:${v.blue}"></i><i style="background:${v['syn-string']}"></i></span>
      <b>${esc(t.label)}</b></button>`;
  };
  const draw = () => {
    const cur = colours(s);
    const changed = Object.keys(s.custom).length;
    el.innerHTML = `
      <div class="set-tabs seg" role="tablist">
        ${[['look', 'Themes'], ['colours', 'Theme editor'], ['fonts', 'Fonts'], ['console', 'Console']].map(([k, l]) => `<button data-page="${k}" class="${k === page ? 'on' : ''}">${l}</button>`).join('')}
      </div>
      <div class="set-page" ${page === 'look' ? '' : 'hidden'}>
        <div class="section-title">Theme</div>
        <div class="theme-swatches">${Object.entries(THEMES).map(([k, t]) => swatch(k, t)).join('')}</div>
        <div class="section-title">Window style</div>
        <div class="set-skins">${Object.entries(SKINS).map(([k, v]) => `<label class="set-choice${k === s.skin ? ' on' : ''}"><input type="radio" name="skin" value="${k}"${k === s.skin ? ' checked' : ''}><b>${v.label}</b><span class="hint">${v.hint}</span></label>`).join('')}</div>
        <p class="hint">Any theme works with either window style. Open <b>Theme editor</b> to change single colours.</p>
      </div>
      <div class="set-page" ${page === 'colours' ? '' : 'hidden'}>
        <p class="hint">You are changing <b>${esc(THEMES[s.theme].label)}</b>. Click a colour to change it; everything updates as you go.
          ${changed ? `${changed} changed.` : 'Nothing changed yet.'}</p>
        <div class="set-colours">${EDITABLE.map(([k, label]) => `<label class="set-colour${k in s.custom ? ' changed' : ''}"><input type="color" data-colour="${k}" value="${cur[k]}"><span>${label}</span></label>`).join('')}</div>
        <div class="set-preview"><pre><span style="color:var(--syn-comment)">// a taste of your colours</span>
<span style="color:var(--syn-keyword)">function</span> <span style="color:var(--syn-def)">draw</span>() {
  <span style="color:var(--syn-function)">print</span>(<span style="color:var(--syn-string)">"Hello!"</span>, <span style="color:var(--syn-number)">8</span>, <span style="color:var(--syn-number)">8</span>);
}</pre></div>
        <div class="row">
          <button class="btn" data-act="reset-colours"${changed ? '' : ' disabled'}>Back to the theme's own colours</button>
          <button class="btn" data-act="copy-theme" title="Copy these colours as text, to keep or share">Copy</button>
          <button class="btn" data-act="paste-theme" title="Use colours copied from here earlier">Paste</button>
        </div>
      </div>
      <div class="set-page" ${page === 'fonts' ? '' : 'hidden'}>
        <div class="section-title">Code</div>
        <label class="field set-row"><span>Font</span><select data-k="font">${options(FONTS, s.font)}</select></label>
        <label class="field set-row"><span>Size</span><input type="range" min="10" max="26" data-k="fontSize" value="${s.fontSize}"><b data-out="size">${s.fontSize}px</b></label>
        <div class="set-preview"><pre class="set-fontdemo">if (btnp("a")) sfx("coin");   // 0O 1lI {}[]</pre></div>
        <label class="field set-row"><input type="checkbox" data-k="minimap"${s.minimap !== false ? ' checked' : ''}><span>Show the minimap: the whole file in miniature, beside the code</span></label>
        <div class="section-title">Menus, buttons and labels</div>
        <label class="field set-row"><span>Font</span><select data-k="uiFont">${options(UI_FONTS, s.uiFont)}</select></label>
        <p class="hint">Pixel fonts look the part; plain ones are easier on the eyes for long sessions.</p>
${vimOpt ? `<div class="section-title">Keys</div>
        <label class="field set-row"><input type="checkbox" data-vim${vimOpt.on() ? ' checked' : ''}><span>Vim keys in every code box: the Code tab, Guide examples and build-along lessons</span></label>
        <p class="hint">Esc for commands, i to type. In the Code tab <code>:w</code> saves and <code>:run</code> plays.</p>` : ''}
      </div>
      <div class="set-page" ${page === 'console' ? '' : 'hidden'}>
        ${shells ? `<div class="section-title">Frame colour</div>
        <div class="set-shells">${Object.entries(shells).map(([k, v]) => `<button class="set-shell${k === s.shell ? ' on' : ''}" data-shell-pick="${k}" title="${esc(v.label || k)}" style="background:${v.color || v.body || '#888'}"></button>`).join('')}</div>` : ''}
        ${filters ? `<div class="section-title">Screen</div>
        <label class="field set-row"><span>Looks like</span><select data-k="filter">${options(filters, s.filter)}</select></label>` : ''}
        <label class="field set-row"><span>Volume</span><input type="range" min="0" max="1" step="0.05" data-k="volume" value="${s.volume}"></label>
        <label class="field set-row"><input type="checkbox" data-k="bootScreen"${s.bootScreen ? ' checked' : ''}><span>Show the start-up animation when no game is running</span></label>
      </div>`;
  };
  let page = 'look';
  const commit = (key) => { saveSettings(s); applySettings(s); onChange(key); };

  el.classList.add('settings');
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.page) { page = b.dataset.page; draw(); }
    else if (b.dataset.theme) { s.theme = b.dataset.theme; s.skin = THEMES[s.theme].skin; s.custom = {}; commit('theme'); draw(); }
    else if (b.dataset.shellPick) { s.shell = b.dataset.shellPick; commit('shell'); draw(); }
    else if (b.dataset.act === 'reset-colours') { s.custom = {}; commit('theme'); draw(); }
    else if (b.dataset.act === 'copy-theme') {
      const text = JSON.stringify({ theme: s.theme, skin: s.skin, custom: s.custom });
      try { await navigator.clipboard.writeText(text); onChange('copied'); } catch { globalThis.prompt?.('Copy this text:', text); }
    } else if (b.dataset.act === 'paste-theme') {
      let text = '';
      try { text = await navigator.clipboard.readText(); } catch { text = globalThis.prompt?.('Paste the copied colours here:') || ''; }
      try {
        const got = JSON.parse(text);
        if (THEMES[got.theme]) s.theme = got.theme;
        if (SKINS[got.skin]) s.skin = got.skin;
        s.custom = {};
        for (const [k] of EDITABLE) if (/^#[0-9a-f]{6}$/i.test(got.custom?.[k] || '')) s.custom[k] = got.custom[k];
        commit('theme'); draw();
      } catch { onChange('paste-failed'); }
    }
  });
  // "input" fires while dragging in the colour picker and the sliders, so the page follows live
  el.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.colour) {
      const k = t.dataset.colour;
      if (t.value.toLowerCase() === THEMES[s.theme].vars[k].toLowerCase()) delete s.custom[k]; else s.custom[k] = t.value;
      t.closest('.set-colour').classList.toggle('changed', k in s.custom);
      commit('theme');
    } else if (t.name === 'skin') { s.skin = t.value; commit('skin'); draw(); }
    else if ('vim' in t.dataset) { vimOpt.set(t.checked); onChange('vim'); }
    else if (t.dataset.k) {
      const k = t.dataset.k;
      s[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value;
      if (k === 'font') { s.fontSize = FONTS[s.font].size; draw(); }
      if (k === 'fontSize') el.querySelector('[data-out=size]').textContent = `${s.fontSize}px`;
      commit(k);
    }
  });
  draw();
}
