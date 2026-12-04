// placeholder: replaced by the real example
import { makeCart } from './util.js';
export const example = { id: 'skyline', title: 'skyline', blurb: 'coming soon', tags: [], build: () => makeCart('skyline', { 'main.js': 'function draw() { cls(10); rectfill(0,0,9,9,4); rectfill(9,0,9,9,6); print("skyline", 100, 76, 2); }' }) };
