# Deployment

`.github/workflows/deploy.yml` publishes the site to GitHub Pages on every push to `main`.
The address is read from **Settings > Pages**, so no code changes when it moves.

## Now: temporary address

1. Optional: rename the repository (for example `pragya-ai-lab`). The address becomes
   `https://24priyanshi.github.io/<repository-name>/`.
2. Repository **Settings > Pages > Source: GitHub Actions** (owner only).
3. Push to `main`. Follow the run in the **Actions** tab.

## Later: custom domain

1. Buy the domain.
2. **Settings > Pages > Custom domain**: enter it and save.
3. At the domain provider, add the DNS records shown in GitHub's custom-domain guide
   (for `www`: a CNAME to `24priyanshi.github.io`; for the bare domain: GitHub's A records).
4. Once the check passes, tick **Enforce HTTPS**.
5. **Actions > Deploy to GitHub Pages > Run workflow**, so the site is rebuilt for the new address.
6. Update `url` in `src/content/site.yaml`.

## Also

- Protect `main` (require a pull request with one approval).
- Never commit a `.env` file. A weekly publication sync can be added later with
  `SERPAPI_KEY` and `S2_API_KEY` stored as repository secrets.
