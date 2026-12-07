/**
 * Client-side search over the Pagefind index that `npm run build` writes to
 * dist/pagefind/. The Pagefind script loads only when a search is first used,
 * so pages that never open search never download it.
 */
import { stripBase } from './paths';

interface SubResult {
  title: string;
  url: string;
  excerpt: string;
}

interface PagefindDoc {
  url: string;
  excerpt: string;
  meta: { title?: string };
  sub_results?: SubResult[];
}

interface PagefindApi {
  search(query: string): Promise<{ results: Array<{ data(): Promise<PagefindDoc> }> }>;
}

let apiPromise: Promise<PagefindApi | null> | null = null;

function loadPagefind(): Promise<PagefindApi | null> {
  if (!apiPromise) {
    const url = new URL(`${import.meta.env.BASE_URL}pagefind/pagefind.js`, window.location.href).href;
    apiPromise = import(/* @vite-ignore */ url)
      .then((mod) => mod as PagefindApi)
      .catch(() => null);
  }
  return apiPromise;
}

const GROUPS: Array<{ label: string; prefix: string }> = [
  { label: 'Publications', prefix: '/publications' },
  { label: 'People', prefix: '/people' },
  { label: 'Projects', prefix: '/projects' },
  { label: 'News', prefix: '/news' },
];

interface Hit {
  title: string;
  url: string;
  excerpt: string;
}

function groupOf(url: string): string | null {
  const path = stripBase(new URL(url, window.location.origin).pathname);
  return GROUPS.find((g) => path === g.prefix || path.startsWith(`${g.prefix}/`))?.label ?? null;
}

/** Strips every tag except <mark>, which Pagefind uses to highlight the match. */
function safeExcerpt(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  template.content.querySelectorAll('*').forEach((el) => {
    if (el.tagName !== 'MARK') el.replaceWith(...Array.from(el.childNodes));
  });
  return template.innerHTML;
}

export interface SearchUI {
  input: HTMLInputElement;
  results: HTMLElement;
  status: HTMLElement;
}

export function bindSearch(ui: SearchUI): { run(query: string): Promise<void> } {
  let token = 0;

  async function run(raw: string): Promise<void> {
    const query = raw.trim();
    const mine = ++token;
    ui.results.replaceChildren();

    if (query.length < 2) {
      ui.status.textContent = query ? 'Keep typing…' : 'Search papers, people, projects and news.';
      return;
    }

    ui.status.textContent = 'Searching…';
    const pagefind = await loadPagefind();
    if (mine !== token) return;

    if (!pagefind) {
      ui.status.textContent =
        'Search index not found. Run npm run build once, then try again.';
      return;
    }

    const found = await pagefind.search(query);
    const docs = await Promise.all(found.results.slice(0, 12).map((r) => r.data()));
    if (mine !== token) return;

    const hits = new Map<string, Hit[]>();
    for (const doc of docs) {
      const group = groupOf(doc.url);
      if (!group) continue;
      const list = hits.get(group) ?? [];
      if (doc.sub_results && doc.sub_results.length > 0) {
        for (const sub of doc.sub_results.slice(0, 8)) {
          list.push({ title: sub.title, url: sub.url, excerpt: sub.excerpt });
        }
      } else {
        list.push({ title: doc.meta.title ?? doc.url, url: doc.url, excerpt: doc.excerpt });
      }
      hits.set(group, list);
    }

    const total = [...hits.values()].reduce((n, list) => n + list.length, 0);
    ui.status.textContent = total
      ? `${total} result${total === 1 ? '' : 's'}`
      : `No results for “${query}”.`;

    for (const group of GROUPS) {
      const list = hits.get(group.label);
      if (!list || list.length === 0) continue;
      const section = document.createElement('section');
      section.className = 'search-group';
      const heading = document.createElement('h2');
      heading.className = 'eyebrow';
      heading.textContent = group.label;
      const ul = document.createElement('ul');
      for (const hit of list) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = hit.url;
        a.textContent = hit.title;
        const p = document.createElement('p');
        p.innerHTML = safeExcerpt(hit.excerpt);
        li.append(a, p);
        ul.append(li);
      }
      section.append(heading, ul);
      ui.results.append(section);
    }
  }

  let timer: number | undefined;
  ui.input.addEventListener('input', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => run(ui.input.value), 150);
  });

  return { run };
}
