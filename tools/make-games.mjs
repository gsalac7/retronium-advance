// Saves each example game as a project file in ./games, so play.html has something to play
// straight away:   play.html?cart=games/lantern.rna.json
//   npm run games
// Run it again after changing an example in src/examples/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXAMPLES } from '../src/examples/index.js';
import { toJSON, CART_EXT } from '../src/cart.js';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'games');
fs.mkdirSync(out, { recursive: true });
for (const ex of EXAMPLES) {
  const text = JSON.stringify(toJSON(ex.build()));
  fs.writeFileSync(path.join(out, ex.id + CART_EXT), text);
  console.log(`games/${ex.id}${CART_EXT}  ${(text.length / 1024).toFixed(0)} KB`);
}
