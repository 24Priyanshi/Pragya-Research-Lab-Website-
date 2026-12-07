# Editing the website

You add or change **content files**; you never need to touch components. After a change, run `npm run dev` and look at http://localhost:4321. A missing or misspelled field stops the build with a message naming the file.

## Add a person

Create `src/content/people/<slug>.yaml` (slug = lower-case name with dashes, e.g. `priya-sharma`):

```yaml
name: Priya Sharma
aliases: [P. Sharma]        # other spellings used on papers
group: student              # faculty | mentor | collaborator | student | alumni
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

## Add a project

Create `src/content/projects/<slug>.md`:

```markdown
---
title: Project name
summary: One or two sentences for the card.
status: active              # active | completed
order: 6
team: [amitava-das]         # people slugs
topic: hallucination        # shows papers with this topic; or use publications: [ids]
links: {}                   # code / dataset / demo
---
The description, in Markdown.
```

Image: `src/assets/projects/<slug>.jpg` (16:10).

## Publications

Never edit `src/data/publications.json` by hand. It is written by:

- `npm run seed:publications` (from the lab's current site, no keys)
- `npm run sync:publications` (from Google Scholar, needs `SERPAPI_KEY` in a local `.env`)

Then read `scripts/out/sync-report.md`. Lab decisions (hide, selected for Home, topics, accepted/submitted status, code link, fixing a match) go in `src/content/publications-overrides.yaml`; the comments at the top of that file explain each field.

## Other text

| File | What it holds |
| --- | --- |
| `src/content/site.yaml` | name, about text, mission, menu |
| `src/content/contact.yaml` | email, address, social links, "Work with us" |
| `src/content/focus-areas.yaml` | the four indices |
| `src/content/media.yaml` | press coverage (logos: `src/assets/media/<outlet-slug>.svg`) |

Lab logo: `src/assets/brand/logo.<ext>`. Home artwork: `src/assets/brand/lab-artwork.<ext>` (replace the current file to update it).

The header dropdown menus are built automatically from these files. To list images still missing: `npm run build` then `npm run check:placeholders`.

## Colours, fonts, spacing

All in `src/styles/tokens.css`. `npm run lint` rejects hard-coded values anywhere else.
