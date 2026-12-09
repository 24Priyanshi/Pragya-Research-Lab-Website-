export type { PublicationRecord, PubType, PubStatus } from '../src/lib/publications';

/** One paper from the list source (legacy site or Google Scholar). */
export interface ListEntry {
  /** `legacy:2023-troubling-emergence-hallucination` or a Scholar citation_id */
  id: string;
  title: string;
  /** may be shortened; display authors come from the verified record */
  authors: string[];
  venue: string | null;
  year: number;
  /** link to the Scholar entry when known */
  scholarLink: string | null;
  /** venue rank as the lab lists it: A*, A, B or C */
  rank?: string | null;
  /** extra label from the list, e.g. "Oral" or "Poster" */
  note?: string | null;
  abstract?: string | null;
  /** identifiers the list source itself exposes (legacy DOI / PDF links) */
  hints: { doi?: string; acl?: string; arxiv?: string; pdf?: string };
  source: 'legacy-site' | 'google-scholar';
}

export interface BibSource {
  name: 'ACL Anthology' | 'DBLP' | 'Crossref / publisher DOI' | 'arXiv (DataCite DOI)';
  url: string;
  headers?: Record<string, string>;
}
