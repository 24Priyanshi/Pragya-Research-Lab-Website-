import { getKey } from '../lib/env';
import { httpGet } from '../lib/http';

export interface S2Paper {
  paperId: string;
  title: string;
  year: number | null;
  authors: Array<{ name: string }>;
  externalIds: { DOI?: string; ACL?: string; DBLP?: string; ArXiv?: string } | null;
  venue?: string | null;
  publicationTypes?: string[] | null;
  journal?: { name?: string } | null;
}

const BASE = 'https://api.semanticscholar.org/graph/v1';
const FIELDS = 'title,year,authors,externalIds,venue,publicationTypes,journal';

function headers(): Record<string, string> {
  const key = getKey('S2_API_KEY');
  return key ? { 'x-api-key': key } : {};
}

/** Best title match, or null when Semantic Scholar finds none. */
export async function s2TitleMatch(title: string): Promise<S2Paper | null> {
  const query = encodeURIComponent(title.replace(/\s+/g, ' ').slice(0, 300));
  const res = await httpGet(`${BASE}/paper/search/match?query=${query}&fields=${FIELDS}`, {
    headers: headers(),
  });
  if (res.status !== 200) return null;
  const json = JSON.parse(res.body) as { data?: S2Paper[] };
  return json.data?.[0] ?? null;
}

/** Lookup by an identifier such as "DOI:10.18653/v1/...", "ACL:2023.emnlp-main.155", "ARXIV:2310.04988". */
export async function s2ById(id: string): Promise<S2Paper | null> {
  const res = await httpGet(`${BASE}/paper/${encodeURIComponent(id).replace(/%3A/g, ':').replace(/%2F/g, '/')}?fields=${FIELDS}`, {
    headers: headers(),
  });
  if (res.status !== 200) return null;
  return JSON.parse(res.body) as S2Paper;
}
