import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';

// The public address is read from the environment so the lab lead can change
// it (custom domain or not) without editing code. Default: GitHub Pages user site.
const site = process.env.SITE_URL || 'https://pragyaai.github.io';

export default defineConfig({
  site,
  output: 'static',
  build: { format: 'directory' },
  trailingSlash: 'ignore',
  integrations: [
    icon(),
    sitemap({ filter: (page) => !page.includes('/search') }),
  ],
  vite: {
    plugins: [tailwindcss()],
    build: { assetsInlineLimit: 0 },
  },
  prefetch: false,
});
