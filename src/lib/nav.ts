import { getNews, getPublications, getResearch } from './content';
import { topicsOf } from './research';

/**
 * Dropdown contents for the header, built from the content files so they never go stale.
 * A nav item without an entry here (People, Contact) is a plain link.
 */
export interface MenuLink {
  label: string;
  href: string;
  external?: boolean;
}

export interface MenuColumn {
  title: string;
  links: MenuLink[];
}

let cache: Promise<Record<string, MenuColumn[]>> | null = null;

async function build(): Promise<Record<string, MenuColumn[]>> {
  const [pubs, research, news] = await Promise.all([getPublications(), getResearch(), getNews()]);
  const years = [...new Set(pubs.map((p) => p.year))].sort((a, b) => b - a).slice(0, 5);
  const nlp = research.find((a) => a.id === 'nlp');
  const multimodal = research.find((a) => a.id === 'multimodality');
  const others = research.filter((a) => a !== nlp && a !== multimodal);

  const menu: Record<string, MenuColumn[]> = {
    '/': [
      {
        title: 'On this page',
        links: [
          { label: 'About', href: '/#about' },
          { label: 'Research', href: '/#research' },
          { label: 'Latest news', href: '/#news' },
          { label: 'Selected publications', href: '/#selected' },
        ],
      },
    ],
    '/publications': [
      {
        title: 'By research area',
        links: research.map((a) => ({ label: a.name, href: `/publications?area=${a.id}` })),
      },
      {
        title: 'By year',
        links: years.map((y) => ({ label: String(y), href: `/publications?year=${y}` })),
      },
    ],
    '/research': [
      ...(nlp
        ? [{ title: nlp.name, links: topicsOf(nlp).map((t) => ({ label: t.name, href: `/publications?topic=${t.id}` })) }]
        : []),
      ...(multimodal
        ? [{ title: multimodal.name, links: topicsOf(multimodal).map((t) => ({ label: t.name, href: `/publications?topic=${t.id}` })) }]
        : []),
      {
        title: 'More areas',
        links: others.map((a) => ({ label: a.name, href: `/research#${a.id}` })),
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
