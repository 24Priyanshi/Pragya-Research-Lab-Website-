import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';

import { createReadStream, existsSync, statSync } from 'node:fs';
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

// The public address is read from the environment so the lab lead can change
// it (custom domain or not) without editing code. Default: GitHub Pages user site.
const site = process.env.SITE_URL || 'https://pragyaai.github.io';

export default defineConfig({
  site,
  output: 'static',
  build: { format: 'directory', inlineStylesheets: 'always' },
  trailingSlash: 'ignore',
  integrations: [
    icon(),
    devSearchIndex(),
    sitemap({ filter: (page) => !page.includes('/search') }),
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
  },
  prefetch: false,
  devToolbar: { enabled: false },
});
