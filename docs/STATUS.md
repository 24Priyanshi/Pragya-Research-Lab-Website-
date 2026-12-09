# Project status

Updated 9 Dec 2026.

## Direction (after the review with the professor)

Clean, plain white, blunt text. Research tab based on the professor's list; publications grouped by research area, no counts anywhere. The old Civilizing AI content, pyramid image, projects, press strip, stats and gradients are removed. Logo and favicon come from the lab's newer site (plum tile, cream lettering).

## Checked

- `npm run build`, `check`, `lint`, `test` pass. Pages viewed in Chrome at laptop and phone widths.

## For the lab to supply or confirm

- **Topics:** 30 of the 63 papers got a topic from clear words in their title; the others are under "Other publications" until the lab adds `topics` (see the overrides file).
- **Ranks:** A*/A/B come from the lab's earlier site (29 papers). Others have no box.
- **Buttons:** Abs and Cite exist for most papers; PDF/arXiv/DOI where known. The "Project" and "Code" buttons appear once `project:` / `code:` is added to a paper.
- 15 papers are unverified (no Cite, arXiv or status), see `scripts/out/sync-report.md` after a seed run.
- The About text on Home is a draft written from the professor's list.
- News dates: the EMNLP 2023 award item uses the conference date; confirm it and the paper that won.
- Mentor and collaborator tags are inferred from bios; Danush Khanna has none.
- Photos are still placeholders.
- The logo file includes a tagline in the lab's newer site; it is cropped off here.
- Search is hidden from the navbar (commented out in `Header.astro`); `/search` still works.

## Not checked

Firefox and Safari; the Google Scholar sync (no key yet).
