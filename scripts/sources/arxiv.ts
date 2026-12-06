import { httpGet } from '../lib/http';
import type { BibSource } from '../types';
import { doiBibSource } from './doi';

export const normalizeArxivId = (id: string) =>
  id
    .replace(/^https?:\/\/arxiv\.org\/(abs|pdf)\//i, '')
    .replace(/\.pdf$/i, '')
    .replace(/v\d+$/i, '')
    .trim();

/** arXiv-only papers: BibTeX through the arXiv DOI, labelled as a preprint. */
export function arxivBibSource(id: string): BibSource {
  const source = doiBibSource(`10.48550/arXiv.${normalizeArxivId(id)}`);
  return { ...source, name: 'arXiv (DataCite DOI)' };
}

export const arxivAbs = (id: string) => `https://arxiv.org/abs/${normalizeArxivId(id)}`;
export const arxivPdf = (id: string) => `https://arxiv.org/pdf/${normalizeArxivId(id)}`;

/** The authors' free-text comment on the arXiv record, e.g. "Accepted at EMNLP 2023". Used only for hints. */
export async function arxivComment(id: string): Promise<string | null> {
  try {
    const res = await httpGet(
      `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(normalizeArxivId(id))}`,
    );
    if (res.status !== 200) return null;
    const m = res.body.match(/<arxiv:comment[^>]*>([\s\S]*?)<\/arxiv:comment>/);
    return m ? m[1].replace(/\s+/g, ' ').trim() : null;
  } catch {
    return null;
  }
}
