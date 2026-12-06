import type { BibSource } from '../types';

export const aclBibSource = (id: string): BibSource => ({
  name: 'ACL Anthology',
  url: `https://aclanthology.org/${id}.bib`,
});

export const aclPdf = (id: string) => `https://aclanthology.org/${id}.pdf`;

/** "2023.emnlp-main.155" -> { year: 2023, venue: "emnlp", volume: "main" }. Old-style ids (P11-1001) return null. */
export function parseAclId(id: string): { year: number; venue: string; volume: string } | null {
  const m = id.match(/^(\d{4})\.([a-z0-9]+)-([a-z0-9]+)\./i);
  if (!m) return null;
  return { year: Number(m[1]), venue: m[2].toLowerCase(), volume: m[3].toLowerCase() };
}

const MAIN_VENUES = new Set(['acl', 'emnlp', 'naacl', 'eacl', 'coling', 'lrec', 'aacl', 'ijcnlp', 'conll']);
const SHORT_NAME: Record<string, string> = {
  acl: 'ACL',
  emnlp: 'EMNLP',
  naacl: 'NAACL',
  eacl: 'EACL',
  coling: 'COLING',
  lrec: 'LREC',
  aacl: 'AACL',
  ijcnlp: 'IJCNLP',
  conll: 'CoNLL',
};

/** Short venue label built mechanically from the Anthology id, e.g. "EMNLP 2023" or "Findings of ACL 2025". */
export function aclVenueLabel(id: string): string | null {
  const p = parseAclId(id);
  if (!p) return null;
  if (p.venue === 'findings') {
    const target = SHORT_NAME[p.volume];
    return target ? `Findings of ${target} ${p.year}` : null;
  }
  const name = SHORT_NAME[p.venue];
  if (!name) return null;
  return p.volume === 'main' || p.volume === 'long' || p.volume === 'short'
    ? `${name} ${p.year}`
    : null;
}

export function aclIsMainVenue(id: string): boolean {
  const p = parseAclId(id);
  return p ? MAIN_VENUES.has(p.venue) || p.venue === 'findings' : false;
}

export function aclIdFromUrl(url: string): string | null {
  const m = url.match(/aclanthology\.org\/([A-Za-z0-9.\-]+?)(?:\.pdf|\.bib)?\/?$/);
  return m ? m[1] : null;
}
