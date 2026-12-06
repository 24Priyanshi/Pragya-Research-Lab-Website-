import type { BibSource } from '../types';

export const dblpBibSource = (key: string): BibSource => ({
  name: 'DBLP',
  url: `https://dblp.org/rec/${key}.bib`,
});

/** DBLP files arXiv-only papers under journals/corr/. */
export const isDblpPreprint = (key: string) => key.startsWith('journals/corr/');
