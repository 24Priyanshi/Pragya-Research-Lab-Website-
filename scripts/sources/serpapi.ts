import { getKey } from '../lib/env';
import { httpGet } from '../lib/http';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ListEntry } from '../types';

/**
 * Google Scholar list through SerpApi's Google Scholar Author API.
 * Only title, authors, publication, year, link and citation_id are kept;
 * `cited_by` and every citation number are discarded on the spot.
 */
export const SCHOLAR_AUTHOR_ID = 'HYpfhaEAAAAJ';

interface SerpArticle {
  title: string;
  link?: string;
  citation_id: string;
  authors?: string;
  publication?: string;
  year?: string;
}

interface SerpResponse {
  articles?: SerpArticle[];
  error?: string;
  serpapi_pagination?: { next?: string };
}

export async function fetchScholarList(): Promise<ListEntry[]> {
  const key = getKey('SERPAPI_KEY');
  if (!key) {
    throw new Error(
      'SERPAPI_KEY is missing. Create a local .env (copy .env.example) with a real key, ' +
        'or run `npm run seed:publications` to build the list from the current Pragya site without keys.',
    );
  }

  const raw: SerpArticle[] = [];
  for (let start = 0; ; start += 100) {
    const url =
      `https://serpapi.com/search.json?engine=google_scholar_author&author_id=${SCHOLAR_AUTHOR_ID}` +
      `&hl=en&num=100&start=${start}&sort=pubdate&api_key=${encodeURIComponent(key)}`;
    // The key is part of the URL, so this call is not cached on disk.
    const res = await httpGet(url, { cache: false });
    if (res.status !== 200) throw new Error(`SerpApi answered HTTP ${res.status}`);
    const json = JSON.parse(res.body) as SerpResponse;
    if (json.error) throw new Error(`SerpApi error: ${json.error}`);
    raw.push(...(json.articles ?? []));
    if (!json.serpapi_pagination?.next || (json.articles ?? []).length === 0) break;
  }

  const entries = raw.map<ListEntry>((a) => ({
    id: a.citation_id,
    title: a.title,
    authors: (a.authors ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    venue: a.publication?.trim() || null,
    year: Number(a.year) || 0,
    scholarLink: a.link ?? null,
    hints: {},
    source: 'google-scholar',
  }));

  // Keep a copy of what Scholar returned (no citation numbers) for later offline review.
  const dir = resolve(process.cwd(), 'scripts/cache');
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'scholar.json'), JSON.stringify(entries, null, 2));
  return entries;
}
