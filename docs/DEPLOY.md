# Deployment notes (for later, done by the lab lead)

Nothing here is set up. These are notes only.

1. Likely host: GitHub Pages for `pragyaai/pragyaai.github.io`, built with the official Astro action (`withastro/action`).
2. The build command is `npm run build` (static files in `dist/`, including the search index). Use Node 20.3 or newer.
3. For a custom domain, set the `SITE_URL` environment variable at build time and update `url` in `src/content/site.yaml`.
4. Optional later: a weekly workflow running `npm run sync:publications`, with `SERPAPI_KEY` and `S2_API_KEY` stored as repository secrets. Review the report before publishing its changes.
5. Never commit a `.env` file.
