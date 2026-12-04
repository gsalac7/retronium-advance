// placeholder: replaced by the real example
import { makeCart } from './util.js';
export const example = { id: 'lantern', title: 'lantern', blurb: 'coming soon', tags: [], build: () => makeCart('lantern', { 'main.js': 'function draw() { cls(10); rectfill(0,0,9,9,4); rectfill(9,0,9,9,6); print("lantern", 100, 76, 2); }' }) };
