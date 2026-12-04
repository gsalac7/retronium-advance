// =====================================================================
//  music-pattern.js: reading and changing the notes of a pattern
// ---------------------------------------------------------------------
//  The console stores music the way a tracker does: each channel of a
//  pattern is 32 cells, one per 16th note, and a cell either starts a
//  note, says "stop the note" (NOTE_OFF) or is empty. A note has no
//  stored length: it rings until the next note or NOTE_OFF.
//
//  The piano roll shows notes as bars with a length, so this file
//  translates between the two views. It has no DOM in it, which keeps
//  it easy to test.
// =====================================================================

import { cellIndex, PATTERN_ROWS, CHANNELS, NOTE_OFF, CELL_BYTES } from '../console/specs.js';

const ROWS = PATTERN_ROWS;
export const CH_BYTES = ROWS * CELL_BYTES;
export const PAT_BYTES = CH_BYTES * CHANNELS;

const noteAtRow = (pt, p, ch, row) => pt[cellIndex(p, ch, row)];
function put(pt, p, ch, row, note = 0, inst = 0, vol = 0, fx = 0) {
  const i = cellIndex(p, ch, row);
  pt[i] = note; pt[i + 1] = inst; pt[i + 2] = vol; pt[i + 3] = fx;
}

/**
 * The notes of one channel as bars: [{ row, note, inst, vol, fx, len, open }].
 * len is how many steps it rings; open means nothing stops it before the pattern ends.
 */
export function notesOf(pt, p, ch) {
  const out = [];
  let last = null;
  for (let row = 0; row < ROWS; row++) {
    const i = cellIndex(p, ch, row), v = pt[i];
    if (!v) continue;
    if (last && !last.len) last.len = row - last.row;
    if (v === NOTE_OFF) continue;
    last = { row, note: v, inst: pt[i + 1], vol: pt[i + 2] || 12, fx: pt[i + 3], len: 0, open: false };
    out.push(last);
  }
  if (last && !last.len) { last.len = ROWS - last.row; last.open = true; }
  return out;
}

// The row of the next real note after `row` (or the end of the pattern).
function nextNote(pt, p, ch, row) {
  for (let r = row + 1; r < ROWS; r++) if (noteAtRow(pt, p, ch, r) > NOTE_OFF) return r;
  return ROWS;
}

/**
 * Make the note that starts at `row` ring for `len` steps (it cannot run over the next
 * note). Written as a NOTE_OFF where it ends, unless a note starts right there.
 * Returns the length it really got.
 */
export function setLength(pt, p, ch, row, len) {
  const next = nextNote(pt, p, ch, row);
  len = Math.max(1, Math.min(len, next - row));
  for (let r = row + 1; r < next; r++) if (noteAtRow(pt, p, ch, r) === NOTE_OFF) put(pt, p, ch, r);
  if (row + len < next) put(pt, p, ch, row + len, NOTE_OFF);
  return len;
}

/** Put a note down. Whatever was ringing there is cut short, as on the real chip. */
export function placeNote(pt, p, ch, row, note, inst, vol, len, fx = 0) {
  put(pt, p, ch, row, note, inst, Math.max(1, Math.min(15, vol)), fx);
  return setLength(pt, p, ch, row, len);
}

/**
 * Take a note away. If an earlier note was ringing up to here, a NOTE_OFF takes the
 * removed note's place so that earlier note does not suddenly become longer.
 */
export function removeNote(pt, p, ch, row) {
  const next = nextNote(pt, p, ch, row);
  for (let r = row + 1; r < next; r++) if (noteAtRow(pt, p, ch, r) === NOTE_OFF) put(pt, p, ch, r);
  let ringing = false;
  for (let r = row - 1; r >= 0; r--) { const v = noteAtRow(pt, p, ch, r); if (v) { ringing = v > NOTE_OFF; break; } }
  put(pt, p, ch, row, ringing ? NOTE_OFF : 0);
}

/** Move every note of a channel up or down. Returns false (and changes nothing) if a note would leave lo..hi. */
export function transpose(pt, p, ch, semis, lo, hi) {
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const v = noteAtRow(pt, p, ch, r);
    if (v <= NOTE_OFF) continue;
    if (v + semis < lo || v + semis > hi) return false;
    rows.push(r);
  }
  for (const r of rows) pt[cellIndex(p, ch, r)] += semis;
  return true;
}

export function channelUsed(pt, p, ch) {
  for (let r = 0; r < ROWS; r++) if (noteAtRow(pt, p, ch, r) > NOTE_OFF) return true;
  return false;
}
export function patternUsed(pt, p) {
  for (let ch = 0; ch < CHANNELS; ch++) if (channelUsed(pt, p, ch)) return true;
  return false;
}

export const copyChannel = (pt, p, ch) => pt.slice(cellIndex(p, ch, 0), cellIndex(p, ch, 0) + CH_BYTES);
export const pasteChannel = (pt, p, ch, bytes) => pt.set(bytes.subarray(0, CH_BYTES), cellIndex(p, ch, 0));
export const copyPattern = (pt, p) => pt.slice(cellIndex(p, 0, 0), cellIndex(p, 0, 0) + PAT_BYTES);
export const pastePattern = (pt, p, bytes) => pt.set(bytes.subarray(0, PAT_BYTES), cellIndex(p, 0, 0));

/** How many notes in all the patterns use instrument n. */
export function notesUsing(pt, n) {
  let count = 0;
  for (let i = 0; i < pt.length; i += CELL_BYTES) if (pt[i] > NOTE_OFF && pt[i + 1] === n) count++;
  return count;
}
