/**
 * `npm run audit`: Lighthouse (mobile) and pa11y against `npm run preview`.
 * Build first. Uses the Chrome or Edge already installed; set CHROME_PATH if
 * it is somewhere unusual.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
import pa11y from 'pa11y';

const BASE = 'http://localhost:4321';
const SCORED = ['/', '/people/', '/publications/'];
const ALL = [...SCORED, '/research/', '/news/', '/contact/', '/search/', '/people/amitava-das/'];
const MIN = 95;

const chromePath = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!chromePath) throw new Error('Chrome or Edge not found. Set CHROME_PATH.');

const up = () => fetch(BASE).then((r) => r.ok).catch(() => false);
let server = null;
if (!(await up())) {
  server = spawn('npx', ['astro', 'preview', '--port', '4321'], { shell: true, stdio: 'ignore' });
  for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 500));
}
if (!(await up())) throw new Error('Preview server did not start. Run `npm run build` first.');

if ((await (await fetch(BASE)).text()).includes('/@vite/client')) {
  throw new Error('Port 4321 is serving `npm run dev`. Stop it first: scores are only meaningful on the built site.');
}

mkdirSync('audit-report', { recursive: true });
let failed = false;
const chrome = await launch({ chromePath, chromeFlags: ['--headless=new'] });
try {
  console.log('Lighthouse, mobile (performance / accessibility / best practices / SEO)');
  for (const path of SCORED) {
    const { lhr } = await lighthouse(BASE + path, { port: chrome.port, output: 'json', logLevel: 'error' });
    const scores = ['performance', 'accessibility', 'best-practices', 'seo'].map((k) =>
      Math.round(lhr.categories[k].score * 100),
    );
    const lcp = lhr.audits['largest-contentful-paint'].displayValue;
    const cls = lhr.audits['cumulative-layout-shift'].displayValue;
    console.log(`  ${path.padEnd(16)} ${scores.join(' / ')}   LCP ${lcp}, CLS ${cls}`);
    writeFileSync(`audit-report/${path.replaceAll('/', '') || 'home'}.json`, JSON.stringify(lhr));
    if (scores.some((s) => s < MIN)) failed = true;
  }
} finally {
  await Promise.resolve(chrome.kill()).catch(() => {});
}

console.log('\npa11y (WCAG 2 AA), both themes');
for (const path of ALL) {
  for (const theme of ['light', 'dark']) {
    const result = await pa11y(BASE + path, {
      standard: 'WCAG2AA',
      chromeLaunchConfig: { executablePath: chromePath },
      // Each run is a fresh profile; pick the theme by setting the attribute the head script writes.
      actions: theme === 'dark' ? ['click element [data-theme-toggle]', 'wait for element html[data-theme="dark"] to be added'] : [],
      wait: 600,
    });
    const errors = result.issues.filter((i) => i.type === 'error');
    console.log(`  ${path.padEnd(16)} ${theme.padEnd(5)} ${errors.length} error(s)`);
    for (const e of errors.slice(0, 5)) console.log(`      ${e.code}\n      ${e.selector}: ${e.message}`);
    if (errors.length) failed = true;
  }
}

if (server) {
  if (process.platform === 'win32') spawn('taskkill', ['/pid', String(server.pid), '/t', '/f']);
  else server.kill();
}
process.exitCode = failed ? 1 : 0;
