import { describe, expect, it } from 'vitest';
import { hasAuthor, normalizeTitle, titlesMatch, verifyCandidate, yearsMatch } from '../scripts/match';
import { bibMatchesPaper, parseBib } from '../scripts/lib/bibtex';

const TITLE =
  'The Troubling Emergence of Hallucination in Large Language Models - An Extensive Definition, Quantification, and Prescriptive Remediations';
const ALIASES = ['Amitava Das', 'A. Das'];

describe('title, year and author verification', () => {
  it('ignores case, punctuation, accents and LaTeX', () => {
    expect(normalizeTitle('The \\textit{Déjà} Vu: {LLM}s!')).toBe('the deja vu llms');
    expect(titlesMatch(TITLE, TITLE.toLowerCase().replace(' - ', ': '))).toBe(true);
  });

  it('rejects a longer published title', () => {
    expect(titlesMatch('Counter Turing Test for Hindi', 'Counter Turing Test for Hindi - Ranking LLMs')).toBe(false);
  });

  it('allows one year of difference and no more', () => {
    expect(yearsMatch(2023, 2024)).toBe(true);
    expect(yearsMatch(2021, 2019)).toBe(false);
    expect(yearsMatch(2021, null)).toBe(false);
  });

  it('finds Prof. Das in either name order or as an alias', () => {
    expect(hasAuthor(['Das, Amitava'], ALIASES)).toBe(true);
    expect(hasAuthor(['A. Das'], ALIASES)).toBe(true);
    expect(hasAuthor(['Dipankar Das'], ALIASES)).toBe(false);
  });

  it('needs all three checks and explains failures', () => {
    const good = { title: TITLE, year: 2023, authors: ['Amitava Das'] };
    expect(verifyCandidate({ title: TITLE, year: 2023 }, good, ALIASES).ok).toBe(true);
    const bad = verifyCandidate({ title: TITLE, year: 2023 }, { ...good, year: 2020, authors: ['X'] }, ALIASES);
    expect(bad.ok).toBe(false);
    expect(bad.reasons).toHaveLength(2);
  });

  it('checks the BibTeX title and year as well', () => {
    const bib = parseBib(`@inproceedings{k, title = "${TITLE}", author = "Das, Amitava", year = "2023"}`)!;
    expect(bibMatchesPaper(bib, { title: TITLE, year: 2023 })).toBeNull();
    expect(bibMatchesPaper(bib, { title: 'Another paper', year: 2023 })).toMatch(/title/);
    expect(bibMatchesPaper(bib, { title: TITLE, year: 2019 })).toMatch(/year/);
  });
});
