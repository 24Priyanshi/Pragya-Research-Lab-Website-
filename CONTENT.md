# Editing the website

You add or change **content files**; you never need to touch components. After a change, run `npm run dev` and look at http://localhost:4321. A missing or misspelled field stops the build with a message naming the file.

## Add a person

Create `src/content/people/<slug>.yaml` (slug = lower-case name with dashes, e.g. `priya-sharma`):

```yaml
name: Priya Sharma
aliases: [P. Sharma]        # other spellings used on papers
group: phd                  # faculty | mentor | collaborator | phd | predoc | intern | undergraduate | alumni
role: Ph.D. Student
affiliation: BITS Pilani, Goa
coAdvisor:                  # optional
order: 4                    # position within the group
startYear: 2026             # optional
tags: [Hallucination, Alignment]
bio: >-
  Two or three sentences, shown on the person's own page.
links:                      # leave a line empty and no icon appears
  scholar:
  orcid:                    # 0000-0000-0000-000X
  website:
  github:
  linkedin:
  x:
  email:
```

The file name becomes the page address: `/people/<slug>`.

Photo: save it as `src/assets/people/<slug>.jpg` (square, at least 800 × 800, face in the upper middle). Until then the initials are shown.

**Alumni:** set `group: alumni` and add `alumni: { degree: Ph.D., year: 2027, next: Where they went }`.

## Add a news item

Create `src/content/news/<yyyy-mm-dd>-<slug>.md`:

```markdown
---
title: Our paper was accepted at ACL.
date: 2027-05-15
kind: paper                 # news | award | talk | paper | media | video
link: https://example.org   # optional
---
Optional longer text. If there is text here, the item gets its own page.
```

Image (optional): `src/assets/news/<slug>.jpg` (slug without the date).

## Research areas

`src/content/research.yaml` lists the areas and topics shown on the Research page, in the menus and as groups on the Publications page. Add a topic there, then give papers that topic (below).

A topic that is a project with its own page gets `href`, e.g. `{ id: qira, name: 'QIRA: halting tokens early', href: /research/qira }`: its link then opens that page (`src/pages/research/qira.astro`) instead of the filtered publications.

## Publications

Never edit `src/data/publications.json` by hand. It is written by:

- `npm run seed:publications` (from the lab's current site, no keys)
- `npm run sync:publications` (from Google Scholar, needs `SERPAPI_KEY` in a local `.env`)

Then read `scripts/out/sync-report.md`. Lab decisions go in `src/content/publications-overrides.yaml` (the comments at the top explain each field):

- `topics: [hallucination]` puts a paper in a research group (the first topic decides the group; ids come from `research.yaml`).
- `rank: A*` shows the boxed venue rank. `project: <url>` adds a Project button, `code: <url>` a Code button.
- `selected: true` shows it on the Home page, `hide: true` removes it.

An entry shows only the buttons it has material for (Abs, PDF, arXiv, DOI, Project, Code, Cite).

## Other text

| File | What it holds |
| --- | --- |
| `src/content/site.yaml` | name, about text, mission, menu |
| `src/content/contact.yaml` | email, address, social links, "Work with us" |
| `src/content/research.yaml` | research areas and topics |

Lab logo: `src/assets/brand/logo.png` (letters in a lighter colour on a solid plate; the 3D logo on Home is built from it).

The header dropdown menus are built automatically from these files. To list images still missing: `npm run build` then `npm run check:placeholders`.

## Colours, fonts, spacing

All in `src/styles/tokens.css`. `npm run lint` rejects hard-coded values anywhere else.
