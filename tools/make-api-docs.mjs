// Writes docs/api-reference.md from src/help/api-docs.js, so the written
// reference can never disagree with the hints in the editor.   npm run docs
import fs from 'node:fs';
import { API_DOCS, API_GROUPS, signature } from '../src/help/api-docs.js';

let md = `# API reference

Everything a game can call. This page is generated from \`src/help/api-docs.js\`
(run \`npm run docs\` after changing it); the same text appears in the editor's
hints and in the **Reference** panel under the game screen.

A few things to know first:

- **Colour numbers** are 0-255: \`palette × 16 + slot\`. Colour 37 is palette 2, slot 5.
  Slot 0 of every palette is see-through for tiles and sprites.
- **Positions** are in pixels from the top-left of the screen (240 × 160), moved by \`camera()\`.
- **Tiles** are 8 × 8 pixels and numbered 0-1023 on a sheet 32 tiles wide, so the tile
  below tile \`n\` is \`n + 32\`. Tile 0 means "nothing" on maps.
- **opts** is always an object of named extras, and always optional: \`spr(5, x, y, { flipX: true })\`.
- A **?** after a name means you can leave it out.

`;
for (const [id, title] of API_GROUPS) {
  md += `## ${title}\n\n`;
  for (const [name, d] of Object.entries(API_DOCS)) {
    if (d.group !== id) continue;
    md += `### \`${signature(name)}\`\n\n${d.doc}\n\n\`\`\`js\n${d.ex}\n\`\`\`\n\n`;
  }
}
fs.writeFileSync(new URL('../docs/api-reference.md', import.meta.url), md);
console.log('wrote docs/api-reference.md:', Object.keys(API_DOCS).length, 'entries');
