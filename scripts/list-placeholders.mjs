/** Lists every image slot still showing a placeholder. Run after `npm run build`. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

if (!existsSync('dist')) {
  console.error('No dist/ folder. Run `npm run build` first.');
  process.exit(1);
}

function pages(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pages(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
}

const slots = new Set();
for (const file of pages('dist')) {
  for (const [tag] of readFileSync(file, 'utf8').matchAll(/<[^>]*data-placeholder="true"[^>]*>/g)) {
    slots.add(tag.match(/data-slot="([^"]+)"/)?.[1] ?? 'unnamed');
  }
}

console.log(`${slots.size} image slot(s) still use a placeholder (drop the file into src/assets/<slot>.<ext>):`);
for (const slot of [...slots].sort()) console.log(`  src/assets/${slot}`);
