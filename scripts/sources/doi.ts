import type { BibSource } from '../types';

export const normalizeDoi = (doi: string) =>
  doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, '').trim();

export const doiBibSource = (doi: string): BibSource => ({
  name: 'Crossref / publisher DOI',
  url: `https://doi.org/${normalizeDoi(doi)}`,
  headers: { Accept: 'application/x-bibtex' },
});

export const doiUrl = (doi: string) => `https://doi.org/${normalizeDoi(doi)}`;
