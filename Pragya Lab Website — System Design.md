# Pragya Lab Website — System Design

Dec 6, 2026 · @Vaiebhav

## Overview

We are rebuilding the Pragya Lab (BITS Goa) website as a light, static site: EleutherAI's visual style, Precog's navigation and home-page order, Yale NLP's people cards, and a searchable publication library like Dr. Sriparna Saha's, filled automatically from Prof. Amitava Das's Google Scholar profile. Every photo and logo is a placeholder until HD images arrive; swapping one is a file drop, not a code change.

| Reference | What we take | What we do not take |
| --- | --- | --- |
| [eleuther.ai](https://eleuther.ai/) | Visual style: dark look, big bold headings, stat row with underlines, bordered panels, a full-width "Focus Areas" band, thin section dividers | Their text, logo, green accent |
| [precog.iiit.ac.in](https://precog.iiit.ac.in/) | Top nav items (Home, Publications, Projects, News, People, Search, Contact) and the home order: lab image + about text, then Latest News (dated list + featured image + "See more"), then Selected Publications | Their colors and fonts |
| [nlp.cs.yale.edu/team](https://nlp.cs.yale.edu/team/) | People cards: circular photo, name, role, icon row, research-interest pills, raised PI card, plain-text alumni list | Their styling |
| Dr. Sriparna Saha's publication library (screenshot) | Publications page: header card, count cards by type, search + year select, type tabs, "N entries", one bordered card per paper with a type label | Citation-style numbering only |
| [pragyaai.github.io](https://pragyaai.github.io/) | All lab content: Civilizing AI and nDNA text, the four indices, people, news, media coverage, audio, video | The al-folio layout |
| [Google Scholar profile](https://scholar.google.com/citations?user=HYpfhaEAAAAJ&hl=en) | The list of publications (titles, years, venues) | Citation counts: never shown anywhere on the site |

Three rules hold everywhere:

1. **Light enough for any device.** No client framework, ≤ 40 KB of JavaScript per page, fast on a low-end Android phone and an old laptop.
2. **One theme provider.** Every color, font, size, spacing, radius, shadow and duration comes from one token file; no component contains a hard-coded value.
3. **No invented publication data.** A Cite button appears only when its BibTeX was downloaded from an authoritative source and matched to the paper; otherwise there is no Cite button.

## Working rules for the coding agent

The agent builds and runs the site on localhost only. The lab lead reviews everything locally and handles git and deployment by hand.

- **No git.** The project folder is not a git repository yet. The agent must not run `git init`, `git add`, `git commit`, `git branch`, `git push`, `gh`, or open pull requests. It may write a plain `.gitignore` file so it is ready when the lead creates the repository.
- **No deploy.** No GitHub Pages setup, no `.github/workflows/` files, no hosting or DNS changes. Deployment notes for later live in `docs/DEPLOY.md` as text only.
- **Local checks only.** Everything is verified with npm scripts on the lead's machine (table below).
- **Placeholder secrets.** Create `.env.example` with `SERPAPI_KEY=your-serpapi-key-here` and `S2_API_KEY=your-semantic-scholar-key-here`. Never create a real `.env` and never write a key into any file. Who owns the keys will be decided later.
- **Placeholder content.** Wherever a key, photo, or lab decision is missing, use the content already on pragyaai.github.io; if the current site has nothing, use a clearly marked placeholder.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server at `http://localhost:4321` |
| `npm run build` | Static build into `dist/` + Pagefind index |
| `npm run preview` | Serves `dist/` locally, as a visitor would see it |
| `npm run check` | `astro check` (types and content schemas) |
| `npm run lint` | ESLint + Stylelint, including the token rules |
| `npm run test` | Unit tests, including the publication-matching tests |
| `npm run audit` | Lighthouse and pa11y against `npm run preview` |
| `npm run seed:publications` | Builds `publications.json` from the current Pragya site (no keys needed) |
| `npm run sync:publications` | Full Google Scholar sync; exits with a clear message if `SERPAPI_KEY` is missing |

## Tech stack and architecture

Build with Astro (static output) + TypeScript + Tailwind CSS 4, built and previewed on localhost; hosting (most likely GitHub Pages at pragyaai.github.io) is set up later by the lab lead. No server, no database, no client framework, and no API calls from the browser: publication data is fetched by a scheduled job and committed as JSON, so visitors only ever download static files.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Astro 5, `output: 'static'`, `build.format: 'directory'` | Static HTML, typed content collections, zero JS by default; `/publications` and `/publications/` both resolve |
| Theme provider | `src/styles/tokens.css` + `src/lib/theme.ts` | The only place visual values live (see Theme provider section) |
| Styling | Tailwind CSS 4 whose `@theme` maps only to provider variables; default palette disabled | Utilities like `bg-surface` exist; `bg-blue-500` and `bg-[#fff]` do not |
| Content | Markdown + YAML in `src/content/`, Zod schemas | Lab members edit data files, not components |
| Publications | `scripts/sync-publications.ts`: Google Scholar list via SerpApi → matched and enriched from ACL Anthology, DBLP, Crossref, arXiv → `src/data/publications.json` | Full list without hand-typing; BibTeX only from authoritative sources |
| Search | Pagefind, indexed at build | Static full-text search over papers, people, projects, news; loads only when opened |
| Theme switching | View Transitions API (`document.startViewTransition`) with a CSS-transition fallback | One snapshot crossfade, one duration for the whole page |
| Interactivity | Vanilla TypeScript islands: theme toggle, mobile menu, search overlay, publication filters, Cite dialog, person drawer, audio button | Smallest possible JS |
| Images | `astro:assets` `<Image>` with placeholder fallback | AVIF/WebP, responsive sizes, no layout shift |
| Icons | `astro-icon` with Lucide + Simple Icons (Google Scholar, ORCID, GitHub, LinkedIn, X, YouTube) | Inline SVG colored by tokens |
| Hosting | GitHub Pages via `withastro/action` | Later, by the lead; not part of this build |
| Quality | ESLint, Stylelint, Prettier, `astro check`, Lighthouse (local), pa11y | Run locally with npm scripts by the lead before pushing |

Secrets: API keys (`SERPAPI_KEY`, `S2_API_KEY`) are read only from a local `.env` file that the lead creates; the agent ships `.env.example` with placeholders. Keys never appear in code, content files or the built site.

## Routes and navigation

The site has eight pages plus a search overlay. URLs are short and lowercase (`/publications`, `/contact`); `/publications`, `/news` and `/people` match today's URLs, so existing links keep working.

| Route | Page | Content source |
| --- | --- | --- |
| `/` | Home | `site.yaml`, `news/`, `focus-areas.yaml`, `media.yaml`, `data/publications.json` |
| `/publications` | Publication library | `data/publications.json` + `publications-overrides.yaml` |
| `/projects` | Projects index | `projects/*.md` |
| `/projects/[slug]` | One project | one `projects/*.md` |
| `/news` | News list | `news/*.md` |
| `/news/[slug]` | News post (only items with a body) | one `news/*.md` |
| `/people` | People | `people/*.yaml` |
| `/contact` | Contact and "Work with us" | `contact.yaml` |
| `/search?q=` | Search results (for direct links and no-JS) | Pagefind index |
| `/404` | Not found | static |

**Top nav (desktop, ≥ 1024 px):** lab logo + "Pragya" wordmark on the left. On the right, in this order: Home · Publications · Projects · News · People · Search · Contact, then the theme toggle. Search is a magnifier icon with the word "Search" and opens the search overlay; no keyboard-shortcut hint appears anywhere. Contact is styled as the accent button (the slot EleutherAI uses for Donate).

**Mobile (< 1024 px):** logo, search icon, theme toggle and a menu button stay in the bar; the menu opens a full-height sheet with Home, Publications, Projects, News, People, and Contact as a full-width button at the bottom.

**Header behaviour:** sticky, 64 px tall, `--header-bg` with `backdrop-filter: blur(8px)` and a 1 px `--border` bottom rule; current page shown in `--accent` with a 2 px underline; `aria-current="page"` on it.

## Design system

Three brand colors drive everything: logo orange `#D18958` rgb(209, 137, 88), logo cream `#FEE7C9` rgb(254, 231, 201), and Gyan navy `#1B4462` rgb(27, 68, 98). Dark theme is the default, matching the EleutherAI skeleton; a toggle switches to a warm light theme. All colors are CSS variables on `:root[data-theme]`; components never use raw hex.

### Color roles

Orange is the action color (CTA, links, active nav, stat accents). Navy is the "Gyan" color: secondary surfaces, kind labels, tags, table headers, the Focus Areas band. Cream is the warm text and highlight color on dark, and the tinted surface on light.

| Token | Dark (default) | Light | Use |
| --- | --- | --- | --- |
| `--bg` | `#0B1620` | `#FFF8EE` | Page background (dark = navy-tinted near-black, our version of EleutherAI's `#07090d`) |
| `--surface` | `#132433` | `#FFFFFF` | Cards, publication header and count cards, search overlay |
| `--surface-2` | `#1B4462` | `#FEE7C9` | Highlight band, table header, PI card |
| `--border` | `#22384A` | `#EAD9C2` | 1 px rules, card borders, stat underlines |
| `--text` | `#C9D3DC` | `#0B1620` | Body text |
| `--text-strong` | `#FEE7C9` | `#1B4462` | Headings, names, stat numbers |
| `--text-muted` | `#8A9BAA` | `#5B6B78` | Dates, captions, roles |
| `--accent` | `#D18958` | `#9A5226` | Links, active nav, kind label "AWARD" |
| `--accent-fill` | `#D18958` | `#D18958` | Primary button background |
| `--on-accent` | `#0B1620` | `#0B1620` | Text on primary button |
| `--gyan` | `#8FB3CF` | `#1B4462` | Kind labels (NEWS, PAPER, MEDIA), tag text, icon hover |
| `--tag-bg` | `#1B4462` | `#FEE7C9` | Research-interest pills |

Measured WCAG contrast (need 4.5:1 for body text): orange on dark bg 6.5, cream on dark bg 15.2, body text on dark bg 12.0, muted on dark bg 6.4, navy-light on dark bg 8.3, cream on navy 8.5, navy on light bg 9.7, dark-orange `#9A5226` on light bg 5.5, muted on light bg 5.2, dark text on orange button 6.5. Raw logo orange on cream is only 2.35:1, so it is never used for text on the light theme; that is why `--accent` darkens to `#9A5226` there.

### Typography

| Role | Font | Size (desktop / mobile) | Weight |
| --- | --- | --- | --- |
| Display (hero h1) | Inter Tight | 72 / 40 px, line-height 1.05, tracking -0.02em | 700 |
| Section h2 ("Focus Areas") | Inter Tight | 56 / 34 px | 700 |
| h3 (topic, card title) | Inter Tight | 24 / 20 px | 600 |
| Lede (hero paragraph) | Inter | 22 / 18 px, line-height 1.5 | 400 |
| Body | Inter | 17 / 16 px, line-height 1.65 | 400 |
| Kind label ("NEWS") | Inter | 13 px, uppercase, tracking 0.08em | 700 |
| Venue/tier badge | JetBrains Mono | 12 px | 600 |
| Devanagari (प्रज्ञा) | Noto Sans Devanagari | inherits | inherits |

Self-host all fonts (`@fontsource`), `font-display: swap`, subset Latin + Devanagari only.

### Layout and spacing

- Container max-width 1200 px, side padding 24 px mobile / 40 px desktop.
- 4 px spacing base; section padding 96 px top and bottom on desktop, 64 px on mobile; sections separated by a 1 px `--border` rule (as EleutherAI does).
- Radius: buttons 6 px, cards and panels 10 px, tags 999 px, photos 50%.
- Breakpoints: 640, 768, 1024, 1280 px.
- Motion: 150 ms ease-out for hover; card lift `translateY(-4px)` + shadow; everything disabled under `prefers-reduced-motion`.

### Components

| Component | Spec |
| --- | --- |
| `Button` | Primary: `--accent-fill` bg, `--on-accent` text, 16 px/600, padding 14×28. Secondary: transparent, 1 px `--border`, `--text-strong` text (EleutherAI's "Explore our research") |
| `Stat` | Number 56 px/700 `--text-strong`, label 16 px `--text-muted`, 2 px `--border` underline across the column |
| `NewsItem` | Precog style: month + year in `--accent` 600 weight on the left, text with inline links on the right; 1 px divider |
| `KindLabel` | NEWS, PAPER, MEDIA, AWARD, TALK, VIDEO, and on publication cards CONFERENCE, JOURNAL, WORKSHOP, PREPRINT, BOOK |
| `StatusBadge` | Published, Accepted, Submitted, Preprint; outline pill; text only from data, never inferred in the UI |
| `Tag` | Pill, `--tag-bg`, 13 px, max-width 150 px, single line, ellipsis, full text in `title` attribute (Yale's truncated tags) |
| `PersonCard` | See People page |
| `IconLink` | 20 px icon, 40 px hit area, `aria-label` = "\<Name> on Google Scholar" etc. |
| `ProjectCard` | Image (16:10) + title + 2-line summary + status chip |
| `PublicationCard` | See Publications page; a compact variant is used on Home |
| `CiteDialog` | `<dialog>` with the fetched BibTeX in a `<pre>`, a Copy button, and its source link |
| `ImagePlaceholder` | See Image placeholders |
| `SearchOverlay` | Opened by the nav Search button; Pagefind UI styled only with tokens; its script loads on first open |
| `ThemeToggle` | Sun/moon icon button; calls `toggleTheme()` from the theme provider; `aria-pressed` reflects the theme |

## Theme provider and theme switching

One theme provider owns every visual value and every page reads from it. Changing a color, font, radius or the theme-switch speed means editing one line in one file.

### Provider structure

1. **`src/styles/tokens.css`** is the single source. It holds the brand primitives (`--brand-orange: #D18958`, `--brand-cream: #FEE7C9`, `--brand-navy: #1B4462` and their derived shades) and, under `:root[data-theme="dark"]` and `:root[data-theme="light"]`, the semantic tokens from the Color roles table plus `--header-bg`. Non-color tokens sit in `:root`: font families, type scale, spacing scale, radii, shadows, z-index layers, and motion (`--theme-transition: 400ms`, `--ease-standard: cubic-bezier(.2, 0, 0, 1)`, `--hover-transition: 150ms`). Each theme also sets `color-scheme` so scrollbars and form controls match.
2. **Tailwind 4 `@theme`** maps utilities to these variables only (`--color-surface: var(--surface)`, `--radius-card: var(--radius-card)`) and resets Tailwind's built-in palette (`--color-*: initial`), so a hard-coded class cannot compile.
3. **`src/lib/theme.ts`** is the runtime API: `getTheme()`, `setTheme('light' | 'dark' | 'system')`, `toggleTheme()`, `subscribe(callback)`. It stores the choice in `localStorage` under `pragya-theme`, follows `prefers-color-scheme` when set to `system`, and is the only code that writes `data-theme`.
4. **A 10-line inline script in `<head>`** sets `data-theme` before first paint, so a reload never flashes the wrong theme.
5. **Script-side colors** (SVG placeholders, any canvas) read `getComputedStyle(document.documentElement).getPropertyValue('--accent')`; they never contain a color literal.

**Enforced by npm run lint:** Stylelint `color-no-hex` and `declaration-strict-value` for color, background, border, fill, stroke, shadow, font-family, font-size, radius and transition properties in every file except `tokens.css`; an ESLint rule rejects hex, `rgb()` and `hsl()` literals in `.astro` and `.ts` files; a grep check rejects Tailwind arbitrary values such as `bg-[#fff]` or `p-[13px]`.

### Smooth theme switching

The whole page changes theme in one animation with one duration, `--theme-transition`.

1. `toggleTheme()` checks `document.startViewTransition` and `prefers-reduced-motion`.
2. Supported and motion allowed: it calls `document.startViewTransition(() => applyTheme(next))`. The browser snapshots the current page, applies the new theme underneath, and crossfades the old snapshot into the new page. Every container, text and icon changes at the same moment because the animation runs on the two snapshots, not on each element.
3. CSS sets the snapshot animation from the provider: `::view-transition-old(root), ::view-transition-new(root) { animation-duration: var(--theme-transition); animation-timing-function: var(--ease-standard); }`. While `:root:active-view-transition` matches, element-level transitions are set to `none`, so no element animates on its own clock.
4. Not supported (older browsers): `theme.ts` adds a `theme-switching` class to `<html>` for exactly `--theme-transition`. That class gives every element `transition: background-color, color, border-color, fill, stroke, box-shadow` with the same `var(--theme-transition)` and `var(--ease-standard)`, then is removed.
5. Reduced motion requested: the theme switches instantly.

Same-document view transitions are supported in Chrome and Edge 111+, Safari 18+ and Firefox 144+ ([Chrome for Developers](https://developer.chrome.com/blog/view-transitions-in-2025), [caniuse](https://caniuse.com/mdn-api_document_startviewtransition)); the fallback covers everything else.

## Home page

The home page follows Precog's order (lab image and about → news → publications), with EleutherAI-style bands between them so it does not read as a plain list. Text marked draft must be approved by the lab.

1. **Header** (see Routes and navigation).
2. **Intro (Precog layout).** Two columns on desktop, image 5/12 left and text 7/12 right; stacked on mobile with the image first at max 240 px wide.
   - Image: the lab artwork (the Gyan → Pragya pyramid or the logo illustration), placeholder until the HD file arrives.
   - H1: **Pragya Lab**, with a speaker button that plays `/audio/pragya.mp3` and the IPA "/praːgjaː/" beside it.
   - Subtitle (muted): "BITS Pilani, K K Birla Goa Campus, India".
   - About, 3–4 lines (draft): "Pragya works toward Civilizing AI: measurable standards for how detectable, truthful, robust and energy-efficient AI systems are. Through Neural DNA, we study foundation models as evolving semantic organisms that inherit and pass on beliefs, cultural priors and alignment traits."
   - Buttons: primary "Our publications" → `/publications`; secondary "Get in touch" → `/contact`.
3. **Stat strip (EleutherAI style).** Four computed numbers with underlines: Publications, Conference papers, Journal articles, Years of research (first publication year to now). All come from `publications.json`; no citation numbers.
4. **Latest News (Precog layout).** H2 "Latest News". Left 7/12: the 3 newest items as `NewsItem` rows ("Jun 2025" in accent, text with inline links). Right 5/12: a bordered image card showing the image of the newest item that has one (Precog shows the accepted paper's first page), placeholder otherwise. "See more →" link to `/news` under the list. Mobile: image card below the list.
5. **Civilizing AI band (EleutherAI "Focus Areas").** Full-width `--surface-2` band, h2 "Civilizing AI", one sentence, then four cards in a row (2×2 on tablet, 1 column on phone): ADI, HVI, AAVI, CarbonAI, each with code, full name and one line on what it measures. Link "Explore projects →" to `/projects`.
6. **Selected Publications (Precog).** H2 "Selected Publications": up to 6 papers marked `selected` in the overrides file, newest first, shown with the compact `PublicationCard` (title, authors, venue, status, arXiv / PDF / Cite buttons when available). Link "All publications →".
7. **In the press (small EleutherAI-style strip).** One row of the 4 outlet logos (Washington Post, Analytics India Magazine, The Telegraph, Nature), each linking to its article; grayscale until hover.
8. **Footer.** Three columns: lab name + address + one-line mission; page links; icon links (email, LinkedIn, Google Scholar, X @AiPragya, YouTube @PragyaAI). Bottom line: "© 2026 Pragya Lab, BITS Pilani Goa" and "Publications last synced \<date>".

## People page

People is a Yale-style card grid, grouped into five sections in this order: Faculty, Fellows & Mentors, Collaborators, Students, Alumni. Unlike Yale, each group gets a small heading, because Pragya's groups mean different things (a mentor at Meta is not a student).

**Page top:** h1 "People", one-line intro, and a row of anchor chips (Faculty · Mentors · Collaborators · Students · Alumni) that jump to each group.

**Grid:** 5 columns at ≥ 1280 px, 4 at ≥ 1024, 3 at ≥ 768, 2 at ≥ 480, 1 below. Column gap 32 px, row gap 56 px. Cards are top-aligned and centered in their column.

**Card anatomy, top to bottom:**

| Part | Spec |
| --- | --- |
| Photo | Circle, 200 px desktop / 160 px mobile, `object-fit: cover`, `object-position` from data (default `50% 30%` so faces are not cropped) |
| Name | 22 px/700 `--text-strong`, wraps to 2 lines max (Yale's "Leyao (Laura) Wang") |
| Role | 16 px `--text-muted`: "Professor", "Ph.D. Student", "Mentor", "Collaborator" |
| Affiliation (optional) | 14 px muted, 1 line, e.g. "AWS · Stanford AI" for mentors |
| Co-advisor (optional) | 14 px muted: "(Co-advised with …)" |
| Icon row | Fixed order: Google Scholar, ORCID, personal website, GitHub, LinkedIn, X, email. An icon renders only if that person's YAML has the link, so someone without LinkedIn shows no LinkedIn icon and no gap. 20 px icons, 16 px gap |
| Tags | 2–3 research-interest pills, centered, wrapping; truncate with ellipsis at 150 px, full text on hover via `title` and in the drawer |

**PI card:** first card in Faculty, always raised: `--surface` background, 10 px radius, `box-shadow: 0 12px 32px rgb(0 0 0 / .25)` (Yale's Arman Cohan card). Other cards are flat and lift on hover with the same shadow.

**Person drawer:** clicking a card (outside its icon links) opens a right-side drawer (`<dialog>`, 480 px wide; full-screen on mobile) with a 280 px photo, name, role, affiliation, full bio, all tags untruncated, all links, and "Papers with the lab" = publications whose `authors` include this person's `name` or `aliases`. URL updates to `/people/#<slug>` so a person can be linked directly. Esc and the close button dismiss it; focus returns to the card.

**Alumni:** no cards and no photos. A plain list like Yale's: "Name, degree, year → next position", split into "Ph.D." and "Undergraduate and Master's". The section hides until the first alumni entry exists.

**Sorting:** within a group by `order` (manual), then by start year, then by last name.

## Publications page (`/publications`)

The publications page is a searchable library modelled on Dr. Sriparna Saha's: one header card, count cards, a toolbar, and one bordered card per paper. Everything on it comes from `publications.json`; the page shows no citation counts.

**1. Header card** (`--surface`, 1 px border, 10 px radius): eyebrow "PUBLICATIONS" in muted caps; h1 "Publications"; one line: "Papers, journal articles and preprints from Pragya Lab, synced from Prof. Amitava Das's Google Scholar profile." and "Last updated \<sync date>".

**2. Count cards:** one bordered row split into equal cells, one per type that has entries (Conference papers, Journal articles, Workshop papers, Preprints, Books & chapters). Number 40 px/700 in `--accent`, label below. Counts are computed at build.

**3. Toolbar:**

- Search box ("Search title, author, venue, year") filtering as you type, debounced 150 ms.
- Year select ("All years" + every year present, newest first).
- Type tabs as pills: All · Conferences · Journals · Workshops · Preprints · Books (a tab hides if it has no entries); active tab filled `--accent-fill`.
- Status chips: Published · Accepted · Submitted · Preprint (only statuses present).
- Topic chips from the overrides file (Hallucination, Detectability, Alignment, …), shown only once topics are filled in.
- "N entries" under the toolbar. All filters combine, sync to the URL (`/publications?type=journal&year=2024&q=hallucination`), and a "Clear filters" link appears when any is set.

**4. Publication card**, one per paper, newest first (year, then month when known):

| Part | Content |
| --- | --- |
| Left column (desktop) / top line (mobile) | Type label in `--accent` caps (CONFERENCE, JOURNAL, WORKSHOP, PREPRINT, BOOK) and the year |
| Title | 17 px/600, links to the best available full text: PDF, else arXiv, else DOI, else the Google Scholar entry |
| Authors | Full list in order; lab members bold and linked to `/people#slug`; Prof. Das matched by name and aliases |
| Venue line | Venue as stored (e.g. "EMNLP 2023" or "Proceedings of …"), with location if the source gives one |
| Status badge | Published, Accepted at \<venue>, Submitted to \<venue>, or Preprint: exactly as stored, never guessed in the UI |
| Buttons | **arXiv** · **PDF** · **DOI** · **Code** · **Cite**. Each renders only if its field exists |

**5. Cite button:** opens `CiteDialog` showing the BibTeX exactly as downloaded (not re-formatted), a Copy button, and "Source: ACL Anthology" (or DBLP, Crossref, arXiv) linking to the URL it came from. If a paper has no verified BibTeX, **there is no Cite button** — no greyed-out button, no generated fallback. See the next section for how BibTeX is obtained.

**Performance:** the full list renders as static HTML (works without JS, readable and searchable by Pagefind); filters only toggle `hidden`. Cards use `content-visibility: auto` so a 150-entry list stays smooth on phones.

## Publications data pipeline

Publications are synced, never hand-typed: a local script pulls the paper list, matches each paper to authoritative records, and writes `src/data/publications.json` plus a review report. The lead runs it on localhost and reviews the result before anything is pushed. The website only reads that file.

### Seed mode (now, before API keys exist)

`npm run seed:publications` builds the same `publications.json` with no SerpApi key. The paper list comes from the current site's [publications page](https://pragyaai.github.io/publications/) (about 100 entries with title, authors, venue tag, year, and PDF or DOI links where present). The script downloads that page once into `scripts/cache/legacy-publications.html` so reruns work offline.

Steps 2–9 below run unchanged on this list, so the same verification applies: a paper gets a Cite button only if its BibTeX is fetched from ACL Anthology, DBLP or a DOI and passes the title, year and author check. Where the current site already links a DOI or an ACL Anthology PDF, that identifier is used directly and still verified. Semantic Scholar works without a key, only more slowly. Seed entries get ids like `legacy:2023-troubling-emergence-hallucination`.

When the keys arrive, `npm run sync:publications` switches the list source to Google Scholar. It maps each `legacy:` id to its Scholar `citation_id` by the same verified title match, so overrides carry over, and reports any paper that exists in only one of the two lists.

### Why SerpApi, and what it gives

Google Scholar has no official API, and its terms forbid automated scraping, so the pipeline uses a paid third-party service instead of a home-made scraper. Use SerpApi's Google Scholar Author API (`engine=google_scholar_author`, `author_id=HYpfhaEAAAAJ`), which returns up to 100 articles per request; page with `start` (0, 100, 200, …) until the response has no `serpapi_pagination.next`. At the lab's size this is about 2 requests per sync. Check SerpApi's current plans and terms before signing up.

From each article keep only `title`, `authors`, `publication` (the venue string), `year`, `link` and `citation_id`. Discard `cited_by` and every citation number.

Scholar's data is not good enough to cite from: author lists are often shortened with "…", venue strings are free text, and the same paper can appear twice (preprint and published version). That is why Scholar supplies only the **list**; titles, authors, venues and BibTeX shown on the site come from the sources below whenever a verified match exists.

### Sync steps (`scripts/sync-publications.ts`)

1. **Fetch** all Scholar articles via SerpApi → `scripts/cache/scholar.json`.
2. **Normalize titles** for matching: lowercase, strip LaTeX, punctuation and accents, collapse spaces.
3. **Resolve identifiers.** Query the Semantic Scholar Graph API title match (free API key) for each title to get `externalIds` (ACL, DBLP, DOI, ArXiv).
4. **Verify the match.** Accept a candidate only if all three hold: normalized titles are equal (or token-set similarity ≥ 0.97), years differ by at most 1, and "Amitava Das" (or an alias) is in the candidate's authors. Anything else is **unverified**.
5. **Fetch BibTeX, first source that works, in this order:**
   1. ACL Anthology: `https://aclanthology.org/<ACL id>.bib`
   2. DBLP: `https://dblp.org/rec/<DBLP key>.bib`
   3. Publisher DOI via content negotiation: `GET https://doi.org/<DOI>` with `Accept: application/x-bibtex`
   4. arXiv-only papers: the arXiv DOI `10.48550/arXiv.<id>` through the same DOI request (labelled Preprint)
6. **Check the BibTeX.** Parse it with a BibTeX parser; its `title` must pass the step-4 title check and its year the year check. Store the text byte-for-byte as received, with `bibtexSource` (name, URL, fetch date). Never edit, merge or generate BibTeX fields.
7. **Set display fields from the verified record:** full author list, venue, type (from ACL volume type, DBLP record type, or Crossref type), links (arXiv abs page, PDF, DOI). If only arXiv matched, type = Preprint and status = Preprint.
8. **Merge duplicates.** When a preprint and its published version are both on Scholar and resolve to the same Semantic Scholar paper, keep one entry: published metadata and BibTeX, plus the arXiv link.
9. **Apply overrides** from `publications-overrides.yaml` (next subsection).
10. **Write** `src/data/publications.json` and `scripts/out/sync-report.md`: new, changed, removed, unverified, and "possible status" hints (e.g. an arXiv comment saying "Accepted at EMNLP"). The lead reviews the report and the JSON changes locally.

**Unverified papers still appear** with Scholar's title, venue string and year and a link to the Scholar entry, but with no Cite button, no arXiv button and no status badge until a human fixes them in the overrides file.

### Status rule

Status is shown only from evidence. **Published** when the paper is in proceedings or a journal (ACL Anthology, DBLP conference/journal record, Crossref). **Preprint** when only arXiv exists. **Accepted at X** or **Submitted to X** only when a lab member writes it in the overrides file; the pipeline never sets these on its own, it only lists hints in the report.

### Overrides file

`src/content/publications-overrides.yaml`, keyed by Scholar `citation_id`:

- `hide: true` (duplicates, papers not by the lab, unaccepted submissions the lab does not want public)
- `status` and `venue` (for Accepted / Submitted)
- `selected: true` (shows on Home), `topics: [...]`, `code: <url>`
- `match: { acl | dblp | doi | arxiv: <id> }` to fix a wrong or missing match; the pipeline re-verifies it with the same step-4 rule
- No free-typed BibTeX: a BibTeX can only enter through a fetched source URL

### Safety and failure handling

- Runs only when the lead starts it by hand on localhost; never during a site build. A weekly schedule can be added after deployment is set up.
- If SerpApi fails, or returns fewer than 90% of the previous paper count, the script stops with a clear error and leaves the existing JSON untouched.
- Throttle outside calls to about 1 request per second and follow each service's published limits; cache responses in `scripts/cache/` for 30 days.
- A test suite checks known papers against their real BibTeX, e.g. "The Troubling Emergence of Hallucination in Large Language Models" must resolve to ACL Anthology `2023.emnlp-main.155` and its `.bib` file. The sync refuses to write if any known paper resolves differently.

## Other pages

### Projects (`/projects`, `/projects/[slug]`)

Index: h1 "Projects", one-line intro, grid of `ProjectCard`s (3 columns desktop, 2 tablet, 1 phone), active projects first. Project page: hero image, title, status, Markdown overview, team (avatars linking to `/people#slug`), related publications (by `citation_id` list or topic tag, rendered with `PublicationCard`), and links (code, dataset, demo) shown only if present.

Seed projects: Civilizing AI (the four indices), Neural DNA (nDNA), Hallucination (HVI, FACTIFY), AI-text detectability (Counter Turing Test, CT2), Alignment (DPO Kernels, YinYang-Align).

### News (`/news`)

Precog-style list, newest first: month and year in `--accent` on the left, one or two lines of text with inline links on the right, an optional image. Press coverage is a news item of kind `media`. Items with a body link to `/news/[slug]`. 20 per page.

### Contact (`/contact`)

H1 "Contact". Two columns: left, the address and Prof. Amitava Das's email (the contact for now; see Seed content) (as a `mailto:` link) and a "Open in Google Maps" link (no embedded map, to keep the page light); right, icon links to LinkedIn, Google Scholar, X and YouTube. Below, a "Work with us" section for prospective Ph.D. students, BITS students, interns and collaborators, with what to send and to whom. No contact form: a static site has no backend, and a form would attract spam.

### Search

The nav "Search" button opens a full-screen overlay (`<dialog>`) with one input; results are grouped as Publications, People, Projects, News and update as you type. Esc or the close button dismisses it. `/search?q=` shows the same results as a page, for shared links and no-JS visitors. The Pagefind script (about 10–20 KB) loads only on first open.

### 404

h1 "Page not found", links to Home, Publications and People, and the search box.

## Content model

Hand-written content lives in `src/content/` as YAML or Markdown; generated publication data lives in `src/data/`. Both are validated by Zod schemas in `src/content.config.ts`, and a build fails on a missing or malformed field. Components never contain lab text or visual values.

### Folder layout

```text
/
├─ astro.config.mjs
├─ .env.example        SERPAPI_KEY / S2_API_KEY placeholders (no real .env)
├─ .gitignore          plain file only; no git commands are run
├─ docs/DEPLOY.md      later deployment notes, text only (no .github/ folder)
├─ public/
│  ├─ audio/pragya.mp3
│  ├─ video/cross-cultural-llms.mp4
│  └─ favicon.svg, og-default.png (1200×630)
├─ scripts/
│  ├─ seed-publications.ts   (list from the current Pragya site; no keys)
│  ├─ sync-publications.ts   (list from Google Scholar; needs SERPAPI_KEY)
│  ├─ sources/     legacy-site.ts, serpapi.ts, semantic-scholar.ts, acl.ts, dblp.ts, doi.ts, arxiv.ts
│  ├─ match.ts     title/year/author verification
│  ├─ cache/       (git-ignored API responses)
│  └─ out/         sync-report.md
├─ src/
│  ├─ assets/
│  │  ├─ brand/      logo.svg, logo-mark.svg, lab-artwork.svg (placeholders)
│  │  ├─ people/     <slug>.jpg  (drop-in HD photos)
│  │  ├─ projects/   <slug>.jpg
│  │  ├─ news/       <slug>.jpg
│  │  └─ media/      <outlet-slug>.svg
│  ├─ content/
│  │  ├─ people/        <slug>.yaml
│  │  ├─ projects/      <slug>.md
│  │  ├─ news/          <yyyy-mm-dd>-<slug>.md
│  │  ├─ publications-overrides.yaml
│  │  ├─ focus-areas.yaml
│  │  ├─ media.yaml
│  │  ├─ contact.yaml
│  │  └─ site.yaml      (name, about text, address, socials, nav)
│  ├─ data/
│  │  └─ publications.json   (generated by the seed/sync scripts; never hand-edited)
│  ├─ components/   Header, Footer, Button, Stat, NewsItem, PersonCard, PersonDrawer, PublicationCard, CiteDialog, ...
│  ├─ layouts/      BaseLayout.astro
│  ├─ lib/          theme.ts, stats.ts, publications.ts, authors.ts, images.ts
│  ├─ pages/        index, publications, projects/, news/, people, contact, search, 404
│  └─ styles/       tokens.css (theme provider), global.css
└─ CONTENT.md      how lab members add people, news and projects
```

### Schemas

**Person** (`people/<slug>.yaml`). Every link is optional; an empty or missing link renders no icon.

```yaml
name: Amitava Das            # required
aliases: [A. Das]            # for matching author lists
group: faculty               # faculty | mentor | collaborator | student | alumni
role: Professor
affiliation: BITS Pilani, Goa
coAdvisor: null
photo: amitava-das.jpg       # optional; placeholder if missing
photoPosition: 50% 30%
isPI: true
order: 1
tags: [Civilizing AI, Neural DNA, Hallucination]
bio: >-
  Professor at BITS Goa. Former Research Associate Professor, AIISC, USA.
links:
  scholar: https://scholar.google.com/citations?user=HYpfhaEAAAAJ
  orcid:                     # 0000-0000-0000-000X, validated
  website:
  github:
  linkedin:
  x:
  email:
alumni: { degree: null, year: null, next: null }   # only for group: alumni
```

**Publication** (one record in `data/publications.json`, written by the pipeline):

```json
{
  "id": "<scholar citation_id>",
  "title": "The Troubling Emergence of Hallucination in Large Language Models ...",
  "authors": ["Vipula Rawte", "...", "Amitava Das"],
  "year": 2023,
  "type": "conference",
  "status": "published",
  "venue": "EMNLP 2023",
  "links": { "arxiv": "https://arxiv.org/abs/2310.04988", "pdf": "https://aclanthology.org/2023.emnlp-main.155.pdf", "doi": "https://doi.org/10.18653/v1/2023.emnlp-main.155", "code": null, "scholar": "<scholar link>" },
  "verified": true,
  "bibtex": "@inproceedings{rawte-etal-2023-troubling, ...}",
  "bibtexSource": { "name": "ACL Anthology", "url": "https://aclanthology.org/2023.emnlp-main.155.bib", "fetchedAt": "2026-12-07" },
  "selected": true,
  "topics": ["hallucination"],
  "hidden": false
}
```

`type` ∈ conference | journal | workshop | preprint | book | chapter | other. `status` ∈ published | accepted | submitted | preprint | null. `bibtex` and `bibtexSource` are both present or both null; the Cite button keys off `bibtex !== null && verified`.

**News** (`news/*.md`): frontmatter `title`, `date`, `kind` (news | award | talk | paper | media | video), `image` (optional), `link` (optional); Markdown body optional.

**Project** (`projects/*.md`): `title`, `summary`, `status` (active | completed), `image`, `order`, `team` (people slugs), `publications` (citation ids) or `topic`, `links` (code, dataset, demo).

**Focus area** (`focus-areas.yaml`): `code`, `name`, `measures`, `project` (slug).

**Media** (`media.yaml`): `outlet`, `logo`, `title`, `url`, `date`.

**Contact** (`contact.yaml`): `address`, `email`, `mapsUrl`, `socials`, `workWithUs` (Markdown).

### Derived data (`src/lib/`)

- `stats.ts`: counts by type, first year → "years of research". No citation numbers.
- `publications.ts`: merges `publications.json` with overrides, filters `hidden`, sorts, returns `selected` for Home.
- `authors.ts`: maps author strings to people slugs for bolding and links.
- `images.ts`: returns the photo or the placeholder.

## Image placeholders

Every image slot renders a generated SVG placeholder until a real file exists; adding the HD file at the expected path replaces it on the next build with no code or data change.

**How it works:** `images.ts` checks `src/assets/<kind>/<slug>.{jpg,jpeg,png,webp}` via `import.meta.glob`. Found → `astro:assets` `<Image>` (AVIF/WebP, `srcset`, width/height set, lazy below the fold). Not found → `<Placeholder kind slug label>`.

**Placeholder look:**

- People: circle filled `--surface-2`, the person's initials in `--text-strong` at 40% of the diameter, Inter Tight 700. Reads as intentional, not broken.
- Project and news images: 16:10 box, diagonal hatch in `--border` over `--surface`, a centered label like "Image: Neural DNA diagram" in muted text.
- Media logos: outlet name set in text, 32 px tall, until the logo SVG arrives.
- Lab logo: the wordmark "Pragya" in Inter Tight 700, cream on orange tile, until the real logo arrives.
- Every placeholder carries `data-placeholder="true"` so a local check script can list which images are still missing.

**Specs for the HD files the lab will send:**

| Slot | Aspect | Minimum size | Format | Path |
| --- | --- | --- | --- | --- |
| Person photo | 1:1, face in upper middle | 800 × 800 px | JPG or PNG | `src/assets/people/<slug>.jpg` |
| Home intro artwork | 4:5 or 1:1 | 1200 px short side | SVG preferred, else PNG | `src/assets/brand/lab-artwork.svg` |
| Project image | 16:10 | 1600 × 1000 px | JPG, PNG or SVG | `src/assets/projects/<slug>.jpg` |
| News image (e.g. paper first page) | 4:5 or 16:10 | 1200 px long side | JPG or PNG | `src/assets/news/<slug>.jpg` |
| Lab logo | wordmark + square mark | vector | SVG | `src/assets/brand/logo.svg`, `logo-mark.svg` |
| Media outlet logo | free, 32 px tall at render | vector | SVG | `src/assets/media/<outlet-slug>.svg` |
| Social share card | 1200 × 630 | exact | PNG | `public/og-default.png` |

The current site already has a logo, the pyramid graphic and media logos; the coding agent can copy those from the old repo as interim assets if the lab wants them before the HD versions.

## Seed content to migrate

The coding agent seeds every collection from the current site so the new site launches with no empty pages. Text below is taken from pragyaai.github.io (home, people, publications, news) as of 6 Dec 2026.

### People (11)

| Name | Group | Role / affiliation line | Card tags (2–3) |
| --- | --- | --- | --- |
| Amitava Das (PI) | Faculty | Professor, BITS Goa; formerly Research Associate Professor, AIISC, USA | Civilizing AI, Neural DNA, Hallucination |
| Aman Chadha | Fellows & Mentors | GenAI Leadership, AWS · Stanford AI | Generative AI, Hallucination |
| Vasu Sharma | Fellows & Mentors | Applied Research Scientist Lead, FAIR (Meta) | Multimodality, Applied research |
| Vinija Jain | Fellows & Mentors | AI at Meta · Stanford AI | Generative AI, LLMs |
| Jyoti Patel | Collaborators | Financial and risk modelling | GenAI, Statistics, Optimization |
| Aniruddha Roy | Collaborators | Senior NLP Researcher (Ph.D.) | NLP |
| Chhavi Sharma | Collaborators | Generative AI, LinkedIn | Generative AI, Data science |
| Shubham Singh | Collaborators | Quant researcher and AI engineer | Quant research, AI engineering |
| Abhilekh Borah | Students | Research Intern, Adobe; B.Tech CSE, Manipal University Jaipur | AI alignment, Socio-cultural modeling |
| Hasnat Md. Abdullah | Students | Graduate researcher, TAMU NLP; intern, AIISC | Computer vision, NLP |
| Danush Khanna | Students | Research Intern, Adobe; B.Tech CSE, Manipal University Jaipur | (to confirm) |

The longer bios on the current page (prior employers, awards, visa notes) go into each person's `bio` for the drawer, not on the card. Tags for mentors and collaborators are inferred from their bios and must be confirmed. The current page lists no personal links for anyone, so every icon row starts empty.

### Media coverage (4)

| Outlet | Headline | URL |
| --- | --- | --- |
| The Washington Post | Honestly, I love when AI hallucinates (Josh Tyrangiel) | [link](https://www.washingtonpost.com/opinions/2023/12/27/artificial-intelligence-hallucinations/) |
| Analytics India Magazine | This USC Professor from Kolkata is on a Journey to Civilise AI | [link](https://analyticsindiamag.com/ai-features/this-usc-professor-from-kolkata-is-on-a-journey-to-civilise-ai/) |
| The Telegraph (India) | Inside Amitava Das's quest to 'civilise' Artificial Intelligence | [link](https://www.telegraphindia.com/my-kolkata/people/behrampore-boy-and-jadavpur-university-alumni-and-us-professor-amitava-das-is-working-to-civilise-artificial-intelligence/cid/2024579) |
| Nature | AI hallucinations can't be stopped — but these techniques can limit their damage | [link](https://www.nature.com/articles/d41586-025-00068-5) |

### News and highlights

- News, 1 Jun 2025: "3 papers accepted at ACL 2025: 2 Findings, 1 SRW."
- Award: EMNLP 2023 Outstanding Paper Award (the paper it went to must be named by the lab).
- Video: "What If Cross-Cultural LLMs Married?" (copy `assets/video/videoplayback.mp4` from the old repo).
- Audio: copy `assets/audio/pragya.mp3`.

### Contact (for now)

The Contact page and footer use Prof. Amitava Das as the contact until the lab decides otherwise; every value below comes from the current site and lives in `contact.yaml`, so changing it later is a one-file edit.

| Field | Value |
| --- | --- |
| Contact person | Prof. Amitava Das, Professor, BITS Pilani K K Birla Goa Campus |
| Email | amitava.santu@gmail.com (the address in the current site's footer) |
| Address | BITS Pilani, K K Birla Goa Campus, Goa, India (full postal address to be added) |
| Google Scholar | https://scholar.google.com/citations?user=HYpfhaEAAAAJ |
| LinkedIn | https://www.linkedin.com/company/pragya-ai |
| X | https://twitter.com/AiPragya |
| YouTube | https://youtube.com/@PragyaAI |

Show the email as a `mailto:` link with the address written out in the page text; no contact form.

### Focus areas (the four indices)

| Code | Name | Measures | Suggested related work |
| --- | --- | --- | --- |
| ADI | AI Detectability Index | How transparently and eloquently an AI communicates its artificial nature | Counter Turing Test CT2 (EMNLP 2023); CT2 Hindi (EMNLP 2024 Findings) |
| HVI | Hallucination Vulnerability Index | Susceptibility to factual errors and ungrounded responses | Troubling Emergence of Hallucination (EMNLP 2023); FACTIFY3M (EMNLP 2023) |
| AAVI | Adversarial Attack Vulnerability Index | Resilience against prompt injection and other adversarial exploits | to confirm |
| CarbonAI | Carbon Emission Index | Environmental impact of AI training and inference | to confirm |

### Publications

Not migrated by hand: the first pipeline run fills `publications.json` from Google Scholar. Seed `publications-overrides.yaml` with what is already known from the current site:

- `selected: true` for the 8 papers on today's home page: SEPSIS, DPO Kernels, YinYang-Align, Proportional Analogies (COLING 2025), CT2 Hindi (EMNLP 2024 Findings), FACTIFY3M, The Troubling Emergence of Hallucination, CT2 (EMNLP 2023). Home shows the 6 newest of them.
- `hide: true` for PECCAVI until the lab confirms it was accepted (the current site marks it "ICCV 25, submitted").
- Check in the first sync report: SEPSIS (badged "ACL 25" but filed under 2023 today) and "Sorry, Come Again?" Prompting (badged "TrustNLP 25" but filed under 2024). The pipeline's verified venue and year replace the current site's labels.

## Accessibility, performance, SEO and deploy

**Accessibility (WCAG 2.2 AA):**

- All text pairs meet 4.5:1 (measured in the Design system section); focus ring 2 px `--accent` with 2 px offset on every interactive element.
- Skip-to-content link; one `h1` per page; landmarks `header`, `nav`, `main`, `footer`.
- Dropdown, mobile menu, drawer and search are keyboard operable (Esc closes, focus is trapped in dialogs and returned after).
- Icon-only links carry `aria-label`; photos use `alt="Photo of <Name>"`; placeholders use `alt=""` plus visible initials.
- Video has controls and no autoplay; the pronunciation audio plays only on click.
- Devanagari text wrapped in `lang="hi"`.

**Performance budget (any laptop or phone):** Lighthouse ≥ 95 on all four scores on mobile; LCP < 2.0 s on a mid-range phone over 4G; CLS < 0.05; ≤ 40 KB gzipped JS per page (search loads only when opened); ≤ 2 font files per page, subset and preloaded; every image ≤ 200 KB, lazy below the fold, with width and height set; no autoplaying video; long lists use `content-visibility: auto`; layouts are fluid from 320 px to 1920 px with no horizontal scroll.

**SEO and sharing:** per-page `<title>` and meta description from frontmatter; Open Graph + Twitter card (1200×630 default image); `sitemap.xml` via `@astrojs/sitemap`; `robots.txt`; JSON-LD `ResearchOrganization` on Home, `Person` in each drawer target, `ScholarlyArticle` for each publication; canonical URLs; redirects for any old URL that changes.

**Local review, then deploy by the lead:** the agent stops at a working local build. The lead runs `npm run check`, `npm run lint`, `npm run test`, `npm run build`, `npm run preview` and `npm run audit` on localhost, then creates the git repository, pushes and sets up hosting by hand. The agent writes `docs/DEPLOY.md` (text only) describing the likely later setup: GitHub Pages for `pragyaai/pragyaai.github.io` with the official Astro action, and an optional weekly workflow that runs `npm run sync:publications` with the keys stored as repository secrets. It creates none of these files or settings itself.

A lab member adds a person, project or news item by adding one file; `CONTENT.md` explains how.

## Build order and acceptance criteria

Build in seven phases; each ends with a deployable site and a check against its criteria.

1. **Foundation:** Astro + Tailwind scaffold, theme provider (`tokens.css`, `theme.ts`, head script, view-transition CSS), lint rules for tokens, fonts, `BaseLayout`, Header (7 nav items, mobile sheet), Footer, ThemeToggle, `Placeholder`, `images.ts`, the npm scripts from the Working rules table.
2. **Content layer:** Zod schemas, seed people / news / projects / contact / focus areas / media, `stats.ts`, `authors.ts`.
3. **Publication pipeline:** `sync-publications.ts` with all sources, matching rules, overrides, report, test suite, seed run from the current site, reviewed by the lead on localhost.
4. **Publications page:** header card, count cards, toolbar with URL sync, `PublicationCard`, `CiteDialog`.
5. **Home page:** all sections in Precog order with the EleutherAI bands.
6. **People page:** grid, `PersonCard`, raised PI card, conditional icon row, drawer with deep links, alumni list.
7. **Projects, News, Contact, Search, 404**, then SEO, accessibility and Lighthouse fixes, `CONTENT.md`.

**Done when:**

- [ ] Nav shows exactly Home, Publications, Projects, News, People, Search, Contact (+ theme toggle), and no keyboard-shortcut hint appears anywhere.
- [ ] Lint fails on any hex, `rgb()`, `hsl()`, raw pixel font size or Tailwind arbitrary value outside `tokens.css`; changing `--theme-transition` in one place changes the theme-switch speed everywhere.
- [ ] In Chrome, Firefox and Safari, toggling the theme crossfades the whole page in one animation of `--theme-transition`; no element finishes early or late; a reload never flashes the other theme; with reduced motion the switch is instant.
- [ ] Home order is intro (image + name + about) → stats → Latest News → Civilizing AI band → Selected Publications → press strip → footer, at 1440 px and 360 px.
- [ ] A person with no `linkedin` shows no LinkedIn icon and no empty gap; ORCID, Scholar, website, GitHub, X and email follow the same rule.
- [ ] Every Cite button's BibTeX is byte-identical to the file at its `bibtexSource.url`, which a test re-downloads for a sample of 10 papers on each run.
- [ ] Papers that failed verification render without Cite, arXiv or status, and are listed in the sync report.
- [ ] No citation count appears anywhere on the site or in `publications.json`.
- [ ] Publications filters (search, year, type, status, topic) combine, update the URL, and "N entries" is correct; the list is readable with JS off.
- [ ] Search overlay finds a paper by a title word and a person by name.
- [ ] `/publications`, `/news`, `/people`, `/projects`, `/contact` all resolve, with and without a trailing slash.
- [ ] Dropping `src/assets/people/amitava-das.jpg` replaces the initials placeholder with no other change.
- [ ] Lighthouse mobile ≥ 95 on all four scores for Home, People, Publications; pa11y reports zero errors.
- [ ] The project folder contains no `.git` directory and no `.github/` folder created by the agent; no git command, push or deploy was run; `.env.example` holds only placeholders and no real `.env` exists.

## Open questions

None of these block Phase 1; the agent uses the default shown until the lab answers.

| Question | Default until answered |
| --- | --- |
| Who owns the SerpApi key and the Semantic Scholar key? | Placeholders in `.env.example`; publications come from seed mode (the current site's list) |
| When and where to deploy, and the git repository setup | Done later by the lab lead; the agent does neither |
| Default theme: dark (EleutherAI look) or light? | Dark, with toggle; `system` respected once the visitor chooses |
| About text and intro artwork for the home page | The draft text; the current site's pyramid graphic as interim artwork |
| Which paper won the EMNLP 2023 Outstanding Paper Award? | Award shown as a news item without a paper link |
| A lab contact email instead of Prof. Das's | Prof. Amitava Das's contact from the current site (see Seed content) |
| Project list and descriptions | The five seed projects, described with text from the current site |
| Personal links (Scholar, ORCID, website, GitHub, LinkedIn, X) and research tags for each person | Only links on the current site (none today); tags from the Seed table |
| Any alumni to list? | Alumni section hidden |
| Is PECCAVI accepted? | Hidden |
| Custom domain, or keep pragyaai.github.io? | pragyaai.github.io |

## Sources

- [EleutherAI home page](https://eleuther.ai/) (visual style)
- [Precog, IIIT Hyderabad](https://precog.iiit.ac.in/) (navigation and home order)
- [Yale NLP team page](https://nlp.cs.yale.edu/team/) (people cards)
- [Pragya home](https://pragyaai.github.io/), [People](https://pragyaai.github.io/people/), [Publications](https://pragyaai.github.io/publications/), [News](https://pragyaai.github.io/news/) (lab content)
- [Prof. Amitava Das on Google Scholar](https://scholar.google.com/citations?user=HYpfhaEAAAAJ&hl=en) (publication list)
- [SerpApi Google Scholar Author API](https://serpapi.com/google-scholar-author-api) and [its pagination guide](https://serpapi.com/blog/serpapi-pagination/); [100 articles per request](https://medium.com/serpapi/maximum-amount-of-results-per-page-across-serpapis-supported-google-engine-part-2-488669942a3e)
- [Crossref content negotiation](https://crossref.org/documentation/retrieve-metadata/content-negotiation/) (BibTeX via `Accept: application/x-bibtex`) and [DOI content negotiation for Crossref, DataCite, mEDRA](https://citation.crosscite.org/docs)
- [ACL Anthology record for The Troubling Emergence of Hallucination](https://aclanthology.org/2023.emnlp-main.155) and [its .bib](https://aclanthology.org/2023.emnlp-main.155.bib)
- [What's new in view transitions, 2025](https://developer.chrome.com/blog/view-transitions-in-2025) and [caniuse: startViewTransition](https://caniuse.com/mdn-api_document_startviewtransition)
