// =====================================================================
//  font.js: the two built-in pixel fonts
// ---------------------------------------------------------------------
//  Old consoles had no fonts. Text was drawn from little bitmaps just
//  like sprites. Advance has two:
//
//    "small"  3x5 pixels, capitals only. Fits 60 letters across the
//             screen: good for scores and debug text.
//    "big"    5x7 pixels with lowercase, each letter only as wide as it
//             needs to be. Easier to read: good for dialogue and menus.
//
//  A glyph is { w, h, bits }: bits is w*h numbers, 1 = ink.
// =====================================================================

const SMALL = {
  ' ': '000 000 000 000 000',
  '!': '010 010 010 000 010',
  '"': '101 101 000 000 000',
  '#': '101 111 101 111 101',
  '$': '011 110 010 011 110',
  '%': '101 001 010 100 101',
  '&': '010 101 010 101 011',
  "'": '010 010 000 000 000',
  '(': '001 010 010 010 001',
  ')': '100 010 010 010 100',
  '*': '000 101 010 101 000',
  '+': '000 010 111 010 000',
  ',': '000 000 000 010 100',
  '-': '000 000 111 000 000',
  '.': '000 000 000 000 010',
  '/': '001 001 010 100 100',
  '0': '111 101 101 101 111',
  '1': '010 110 010 010 111',
  '2': '111 001 111 100 111',
  '3': '111 001 011 001 111',
  '4': '101 101 111 001 001',
  '5': '111 100 111 001 111',
  '6': '111 100 111 101 111',
  '7': '111 001 001 010 010',
  '8': '111 101 111 101 111',
  '9': '111 101 111 001 111',
  ':': '000 010 000 010 000',
  ';': '000 010 000 010 100',
  '<': '001 010 100 010 001',
  '=': '000 111 000 111 000',
  '>': '100 010 001 010 100',
  '?': '111 001 011 000 010',
  '@': '010 101 111 100 011',
  'A': '010 101 111 101 101',
  'B': '110 101 110 101 110',
  'C': '011 100 100 100 011',
  'D': '110 101 101 101 110',
  'E': '111 100 110 100 111',
  'F': '111 100 110 100 100',
  'G': '011 100 101 101 011',
  'H': '101 101 111 101 101',
  'I': '111 010 010 010 111',
  'J': '001 001 001 101 010',
  'K': '101 101 110 101 101',
  'L': '100 100 100 100 111',
  'M': '101 111 111 101 101',
  'N': '110 101 101 101 101',
  'O': '010 101 101 101 010',
  'P': '110 101 110 100 100',
  'Q': '010 101 101 110 011',
  'R': '110 101 110 101 101',
  'S': '011 100 010 001 110',
  'T': '111 010 010 010 010',
  'U': '101 101 101 101 111',
  'V': '101 101 101 010 010',
  'W': '101 101 111 111 101',
  'X': '101 101 010 101 101',
  'Y': '101 101 010 010 010',
  'Z': '111 001 010 100 111',
  '[': '110 100 100 100 110',
  '\\': '100 100 010 001 001',
  ']': '011 001 001 001 011',
  '^': '010 101 000 000 000',
  '_': '000 000 000 000 111',
  '`': '100 010 000 000 000',
  "'": '010 010 000 000 000',
  '{': '011 010 110 010 011',
  '|': '010 010 010 010 010',
  '}': '110 010 011 010 110',
  '~': '000 001 111 100 000',
};

// The big font, packed: 95 characters (space to ~), 5 columns each, one
// byte per column with the lowest bit at the top. (The classic layout
// used by tiny LCD screens.)
const BIG = '000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500008070300001C2241000041221C002A1C7F1C2A08083E080800807030000808080808000060600020100804023E5149453E00427F400072494949462141494D331814127F1027454545393C4A49493141211109073649494936464949291E0000140000004034000000081422411414141414004122140802015909063E415D594E7C1211127C7F494949363E414141227F4141413E7F494949417F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43007F4141410204081020004141417F04020102044040404040000307080020545478407F284444383844444428384444287F385454541800087E090218A4A4A47C7F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C440008364100000077000000413608000201020402';

const smallGlyphs = new Map();
for (const [ch, bits] of Object.entries(SMALL)) {
  smallGlyphs.set(ch, { w: 3, h: 5, bits: Uint8Array.from(bits.replace(/ /g, ''), (b) => (b === '1' ? 1 : 0)) });
}

const bigGlyphs = new Map();
for (let i = 0; i < 95; i++) {
  const cols = [];
  for (let c = 0; c < 5; c++) cols.push(parseInt(BIG.substr((i * 5 + c) * 2, 2), 16));
  // trim empty columns so "i" and "l" are narrow; a space is 3 wide
  let a = 0, b = 4;
  while (a < 4 && cols[a] === 0) a++;
  while (b > a && cols[b] === 0) b--;
  const used = i === 0 ? [0, 0, 0] : cols.slice(a, b + 1);
  const w = used.length, bits = new Uint8Array(w * 8);
  for (let x = 0; x < w; x++) for (let y = 0; y < 8; y++) bits[y * w + x] = (used[x] >> y) & 1;
  bigGlyphs.set(String.fromCharCode(32 + i), { w, h: 8, bits });
}

export const FONTS = {
  small: { glyphs: smallGlyphs, lineHeight: 7, upper: true },
  big: { glyphs: bigGlyphs, lineHeight: 10, upper: false },
};

/** The glyph for a character in a font; unknown characters become "?". */
export function glyph(ch, font = 'small') {
  const f = FONTS[font] || FONTS.small;
  return f.glyphs.get(ch) || (f.upper && f.glyphs.get(ch.toUpperCase())) || f.glyphs.get('?');
}

// print("{A} to jump") shows the right name for whatever the player is holding.
const KEY_NAMES = { A: 'Z', B: 'X', L: 'A', R: 'S', START: 'ENTER', SELECT: 'SHIFT', DPAD: 'ARROWS' };
// ...and for a game that reads the mouse, whose keyboard layout is WASD + Q/E (see input.js)
const WASD_NAMES = { ...KEY_NAMES, L: 'Q', R: 'E', DPAD: 'WASD' };
const PAD_NAMES = { A: '(A)', B: '(B)', L: '[L]', R: '[R]', START: 'START', SELECT: 'SELECT', DPAD: 'D-PAD' };
export function buttonWords(text, pad = false, wasd = false) {
  if (!text.includes('{')) return text;
  const names = pad ? PAD_NAMES : wasd ? WASD_NAMES : KEY_NAMES;
  return text.replace(/\{(A|B|L|R|START|SELECT|DPAD)\}/g, (_, k) => names[k]);
}
