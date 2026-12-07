/**
 * Token check for what Stylelint and ESLint cannot see: Tailwind arbitrary
 * values (bg-[...], p-[13px]), raw pixel font sizes and colour literals in
 * markup. Exits 1 with a list of offending lines.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const RULES = [
  { name: 'Tailwind arbitrary value', re: /(?<![\w-])-?[a-z][a-z0-9]*(?:-[a-z0-9]+)*-\[[^\]\s]+\]/, only: /class(?::list)?\s*=|@apply|classList/ },
  { name: 'raw font size', re: /font-?size\s*[:=]\s*["']?\d+(\.\d+)?(px|rem|pt)/i },
  { name: 'colour literal', re: /(?<![&\w])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgba?|hsla?)\(/i },
];

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return files(path);
    return /\.(astro|ts|css)$/.test(e.name) && e.name !== 'tokens.css' ? [path] : [];
  });
}

const problems = [];
for (const file of files('src')) {
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((line, i) => {
    for (const rule of RULES) {
      if (rule.only && !rule.only.test(line)) continue;
      if (rule.re.test(line)) problems.push(`${file}:${i + 1}  ${rule.name}: ${line.trim()}`);
    }
  });
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} token violation(s).`);
  process.exit(1);
}
console.log('Token check passed.');
