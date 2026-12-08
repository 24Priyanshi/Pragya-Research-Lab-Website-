# Project status

Updated 7 Dec 2026. The design is in `Pragya Lab Website — System Design.md`.

## Checked

- `npm run build`, `npm run check`, `npm run lint`, `npm run test` pass.
- `npm run audit` (Chrome): Lighthouse mobile Home 96/100/100/100, People 100/100/100/100, Publications 99/98/100/100; pa11y 0 errors on all pages in both themes.
- Pages viewed in Chrome at desktop and 360 px. Search, cite dialog, header dropdowns, person pages and mobile menu work. Dropping a person photo replaces the placeholder.

## Not checked

- Firefox and Safari (theme crossfade, layout).
- `npm run sync:publications` against real SerpApi (no key yet).
- Home LCP is 2.6 s in Lighthouse's simulated mobile run; the target is under 2.0 s.

## For the lab to decide or supply

- 15 papers are unverified (see `scripts/out/sync-report.md` after a seed run). A `match` override is re-checked with the same title rule, so papers whose published title differs from the listed one (CT2 papers, Proportional Analogies) cannot be fixed that way.
- Real dates for the EMNLP 2023 award item (now 2023-12-06) and the video item (now the build date); which paper won the award.
- Confirm mentor/collaborator tags (inferred from bios), Danush Khanna's tags, and the draft About and "Work with us" text.
- Images: photos, project images and media logos are still missing. The logo (416 x 160) and home artwork (480 x 720) are in; larger or vector versions would be sharper.
- Is PECCAVI accepted? It is hidden.

## Differences from the design doc

- Requested after the doc was written:
  - Home, Publications, Projects and News have dropdown menus; People and Contact are plain links.
  - Search is hidden from the navbar (commented out in `src/components/Header.astro`); `/search` still works.
  - Light is the default theme.
  - Each person has a page at `/people/<slug>` instead of a side drawer.
  - All person cards share one height, with a divider line.
- "Explore projects" on the navy band is cream, not orange (contrast).
- The doc asks for at most 2 font files per page but names four families: two are preloaded, mono and Devanagari load only where used.
- Search needs JavaScript; without it `/search` links to the list pages.
- Papers without a verified type have no type label and appear only under "All".

## Added 8 Dec 2026

- Phone layout pass: centred home, two people per row (two tags each on the card), empty news picture hidden on phones.
- Gradient backdrop and raised cards (`src/styles/depth.css`).
- Floating 3D-printed logo at the top of Home (`src/lib/logo3d.ts`); the flat logo is the fallback. Lighthouse/pa11y not re-run since.
