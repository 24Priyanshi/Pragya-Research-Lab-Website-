# Project status (handoff)

Dated 6 Dec 2026. The design is in `Pragya Lab Website — System Design.md`; this file says what exists and what is left.

## Works now

- `npm run build` passes (14 pages + Pagefind index), `npm run check` reports 0 errors, `npm run preview` serves at http://localhost:4321.
- Theme provider (`src/styles/tokens.css`, `src/lib/theme.ts`, head script, view-transition CSS), Tailwind 4 mapped to tokens only.
- Content layer: Zod schemas (`src/content.config.ts`) and seed content for people (11), news (3), projects (5), focus areas, media, contact, site text.
- Publication pipeline (`scripts/`): `npm run seed:publications` ran once. 63 papers, 45 with a verified Cite button, 15 unverified. Read `scripts/out/sync-report.md` (git-ignored; re-run the seed to regenerate it).
- Pages: Home, Publications (filters, Cite dialog), People (cards, drawer, deep links), Projects, News, Contact, Search, 404, robots.txt, sitemap.
- Audio and video copied into `public/`.

## Not done yet

1. **Not looked at in a browser.** No visual check at 1440 px / 360 px, light/dark, or in Firefox/Safari. Expect CSS fixes.
2. **Lint tooling missing**: no ESLint config, Stylelint config (with `stylelint-declaration-strict-value`) or `scripts/check-tokens.mjs`, so `npm run lint` fails.
3. **No tests**: `tests/` is empty, so `npm run test` fails. Needed: title/year/author matching, known paper -> ACL `2023.emnlp-main.155`, authors, stats, and the BibTeX byte-identity check for 10 sampled papers.
4. **Scripts missing**: `scripts/audit.mjs` (Lighthouse + pa11y against preview) and `scripts/list-placeholders.mjs` (lists `data-placeholder` slots).
5. **Docs missing**: `CONTENT.md` (how to add people/news/projects) and `docs/DEPLOY.md` (text only).
6. `sync:publications`: the SerpApi code is written but untested (no key). Mapping `legacy:` ids to Scholar `citation_id` so overrides carry over is not implemented yet.
7. Accessibility and Lighthouse passes, and the done-when checklist at the end of the design doc, have not been run.

## Decisions and conflicts to settle

- The doc says at most 2 font files per page, but it names 4 families. Inter and Inter Tight are preloaded; the mono and Devanagari files load only where those glyphs appear.
- A `match` override is re-checked with the same title rule, so a paper whose published title is longer than the listed one (e.g. the CT2 papers, Proportional Analogies) cannot be fixed with an override. The lab needs to decide how to handle these.
- Placeholder dates: the EMNLP 2023 award news item uses 2023-12-06 and the video item uses the build date. Replace both with the real dates.
- Mentor/collaborator tags are inferred from bios; Danush Khanna has none. All need lab confirmation.
- `no-JS search`: Pagefind needs JavaScript, so `/search` shows a link list instead.
- Contact page "Work with us" text is a draft.

## Rules that still apply

No keys in files (only `.env.example`), no citation counts anywhere, no hand-typed BibTeX, no hex/px values outside `tokens.css`.
