import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';

import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

/** `npm run dev` has no search index of its own, so it serves the one from the last `npm run build`. */
function devSearchIndex() {
  const dir = fileURLToPath(new URL('./dist/pagefind/', import.meta.url));
  return {
    name: 'dev-search-index',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use('/pagefind', (req, res, next) => {
          const file = normalize(join(dir, decodeURIComponent(req.url.split('?')[0])));
          if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) return next();
          if (extname(file) === '.js') res.setHeader('Content-Type', 'text/javascript');
          createReadStream(file).pipe(res);
        });
      },
    },
  };
}

// Where the site is published. The deploy workflow fills both from the GitHub Pages
// settings, so moving to a custom domain needs no code change. Locally: the top level.
const site = process.env.SITE_URL || 'https://pragyaai.github.io';
const trimmed = (process.env.BASE_PATH || '').replace(/^\/+|\/+$/g, '');
const base = trimmed ? `/${trimmed}/` : '/';

/**
 * When the site lives in a sub-folder (https://name.github.io/repo/), links written
 * as "/publications" in pages and content need that folder in front. Done once here,
 * on the built HTML, so nobody has to remember it when writing content.
 */
function prefixLinks() {
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
    );
  return {
    name: 'prefix-links',
    hooks: {
      'astro:build:done': ({ dir }) => {
        if (base === '/') return;
        for (const file of walk(fileURLToPath(dir))) {
          const html = readFileSync(file, 'utf8').replace(
            /(\s(?:href|src|action|poster|data-audio)=")(\/(?!\/)[^"]*)"/g,
            (all, attr, url) => (url.startsWith(base) ? all : `${attr}${base}${url.slice(1)}"`),
          );
          writeFileSync(file, html);
        }
      },
    },
  };
}

export default defineConfig({
  site,
  base,
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'always' },
  trailingSlash: 'ignore',
  integrations: [
    icon(),
    devSearchIndex(),
    prefixLinks(),
    sitemap({ filter: (page) => !page.includes('/search') }),
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
  },
  prefetch: false,
  devToolbar: { enabled: false },
});
