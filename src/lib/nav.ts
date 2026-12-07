import { GROUPS, getContact, getFocusAreas, getMedia, getNews, getPeople, getProjects, getPublications } from './content';
import { distinctTopics } from './publications';
import { countCards } from './stats';

/** Dropdown contents for the header, built from the content files so they never go stale. */
export interface MenuLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface MenuColumn {
  title: string;
  links: MenuLink[];
}

const TYPE_NAMES: Record<string, string> = {
  conference: 'Conferences',
  journal: 'Journals',
  workshop: 'Workshops',
  preprint: 'Preprints',
  book: 'Books',
};

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

let cache: Promise<Record<string, MenuColumn[]>> | null = null;

async function build(): Promise<Record<string, MenuColumn[]>> {
  const [pubs, projects, focus, news, media, people, contact] = await Promise.all([
    getPublications(),
    getProjects(),
    getFocusAreas(),
    getNews(),
    getMedia(),
    getPeople(),
    getContact(),
  ]);
  const years = [...new Set(pubs.map((p) => p.year))].sort((a, b) => b - a).slice(0, 5);

  const menu: Record<string, MenuColumn[]> = {
    '/': [
      {
        title: 'The lab',
        links: [
          { label: 'About Pragya', href: '/#about' },
          { label: 'Civilizing AI', href: '/#civilizing-ai' },
        ],
      },
      {
        title: 'Highlights',
        links: [
          { label: 'Latest news', href: '/#news' },
          { label: 'Selected publications', href: '/#selected' },
          { label: 'In the press', href: '/#press' },
        ],
      },
    ],
    '/publications': [
      {
        title: 'By type',
        links: countCards(pubs).map((c) => ({
          label: TYPE_NAMES[c.key] ?? c.label,
          href: `/publications?type=${c.key}`,
        })),
      },
      {
        title: 'By topic',
        links: distinctTopics(pubs).map((t) => ({
          label: capitalise(t),
          href: `/publications?topic=${encodeURIComponent(t)}`,
        })),
      },
      {
        title: 'By year',
        links: years.map((y) => ({ label: String(y), href: `/publications?year=${y}` })),
      },
    ],
    '/projects': [
      {
        title: 'Research projects',
        links: projects.map((p) => ({ label: p.title, href: `/projects/${p.slug}` })),
      },
      {
        title: 'Civilizing AI indices',
        links: focus.map((f) => ({ label: `${f.code}: ${f.name}`, href: `/projects/${f.project}` })),
      },
    ],
    '/news': [
      {
        title: 'Latest',
        links: news.slice(0, 3).map((n) => ({
          label: n.title,
          href: n.hasBody ? `/news/${n.slug}` : `/news#${n.slug}`,
        })),
      },
      {
        title: 'In the press',
        links: media.map((m) => ({ label: m.outlet, href: m.url, external: true })),
      },
    ],
    '/people': GROUPS.map((group) => ({
      title: group.chip,
      links: people
        .filter((p) => p.group === group.key && group.key !== 'alumni')
        .map((p) => ({ label: p.name, href: `/people/${p.slug}` })),
    })),
    '/contact': [
      {
        title: 'Reach us',
        links: [
          { label: 'Contact details', href: '/contact' },
          { label: 'Work with us', href: '/contact#work' },
          { label: 'Email', href: `mailto:${contact.email}` },
          { label: 'Open in Google Maps', href: contact.mapsUrl, external: true },
        ],
      },
      {
        title: 'Follow',
        links: [
          { label: 'LinkedIn', href: contact.socials.linkedin, external: true },
          { label: 'Google Scholar', href: contact.socials.scholar, external: true },
          { label: 'X', href: contact.socials.x, external: true },
          { label: 'YouTube', href: contact.socials.youtube, external: true },
        ],
      },
    ],
  };

  for (const key of Object.keys(menu)) menu[key] = menu[key].filter((c) => c.links.length > 0);
  return menu;
}

export function buildMenu() {
  // Cached for a production build only, so edits show up straight away in `npm run dev`.
  if (import.meta.env.DEV) return build();
  cache ??= build();
  return cache;
}
