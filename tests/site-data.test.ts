import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildAuthorIndex, matchAuthor } from '../src/lib/authors';
import { personLinks } from '../src/lib/people';
import { applyOverrides, canCite, linkBlocks, selectedPublications, venueBadge, type PublicationRecord } from '../src/lib/publications';
import { areasOfTopics, topicIndex, topicsOf, type Area } from '../src/lib/research';
import { checkKnownPapers, mapLegacyIds } from '../scripts/pipeline';

const raw = readFileSync('src/data/publications.json', 'utf8');
const pubs = JSON.parse(raw) as PublicationRecord[];

describe('generated publication data', () => {
  it('resolves the known paper to its ACL Anthology record', () => {
    const known = pubs.find((p) => p.title.startsWith('The Troubling Emergence'));
    expect(known?.bibtexSource?.url).toBe('https://aclanthology.org/2023.emnlp-main.155.bib');
    expect(checkKnownPapers(pubs)).toEqual([]);
  });

  it('refuses a known paper that resolves differently', () => {
    const wrong = pubs.map((p) =>
      p.title.startsWith('The Troubling Emergence') ? { ...p, bibtexSource: null, bibtex: null } : p,
    );
    expect(checkKnownPapers(wrong)).toHaveLength(1);
  });

  it('holds no citation counts', () => {
    expect(raw).not.toMatch(/"(cited_by|citations?|citationCount|num_citations)"/i);
  });

  it('pairs bibtex with its source, and unverified papers claim nothing', () => {
    for (const p of pubs) {
      expect(p.bibtex === null).toBe(p.bibtexSource === null);
      if (!p.verified) {
        expect(canCite(p)).toBe(false);
        expect(p.status).toBeNull();
        expect(p.links.arxiv).toBeNull();
      }
    }
  });
});

describe('derived data', () => {
  const base = pubs[0];
  const make = (over: Partial<PublicationRecord>): PublicationRecord => ({ ...base, selected: false, hidden: false, ...over });

  it('applies overrides and lists the newest selected papers', () => {
    const list = [make({ id: 'a', year: 2020 }), make({ id: 'b', year: 2024 }), make({ id: 'c', year: 2025 })];
    const merged = applyOverrides(list, { a: { selected: true }, b: { selected: true }, c: { selected: true, hide: true } });
    expect(selectedPublications(merged).map((p) => p.id)).toEqual(['b', 'a']);
  });

  it('writes the venue box as venue and two-digit year', () => {
    expect(venueBadge(make({ venue: 'EMNLP 2023', year: 2023 }))).toBe('EMNLP 23');
    expect(venueBadge(make({ venue: 'Findings of EACL 2024', year: 2024 }))).toBe('Findings of EACL 24');
    expect(venueBadge(make({ venue: 'Neurocomputing', year: 2024 }))).toBe('Neurocomputing 24');
    expect(venueBadge(make({ venue: 'In Proceedings of ACL 2025', year: 2025 }))).toBe('ACL 25');
    expect(venueBadge(make({ venue: null, year: 2019 }))).toBe('2019');
    expect(venueBadge(make({ venue: 'the 6th Workshop on Computational Approaches to Linguistic Code-Switching', type: 'workshop', year: 2023 }))).toBe('Workshop 23');
  });

  it('shows a link button only when its address exists', () => {
    const none = make({ links: { arxiv: null, pdf: null, doi: null, code: null, scholar: 'https://example.org/s' } });
    expect(linkBlocks(none)).toEqual([]);
    const some = make({ links: { arxiv: 'https://arxiv.org/abs/1', pdf: 'https://example.org/p.pdf', doi: null, code: null, project: 'https://example.org/work', scholar: null } });
    expect(linkBlocks(some).map((b) => b.key)).toEqual(['pdf', 'arxiv', 'project']);
  });

  it('puts a paper in the area of its first topic', () => {
    const areas: Area[] = [
      { id: 'nlp', name: 'NLP', topics: [{ id: 'hallucination', name: 'Hallucination' }] },
      { id: 'alignment', name: 'Alignment', topics: [] },
    ];
    const index = topicIndex(areas);
    expect(topicsOf(areas[1]).map((t) => t.id)).toEqual(['alignment']);
    expect(areasOfTopics(['alignment', 'hallucination'], index).map((a) => a.id)).toEqual(['alignment', 'nlp']);
    expect(areasOfTopics(['unknown'], index)).toEqual([]);
  });

  it('carries seed ids over to Scholar ids by title and year', () => {
    const old = [make({ id: 'legacy:x', title: 'A Study of Things', year: 2022 })];
    const entry = { id: 'abc', title: 'A study of things', authors: [], venue: null, year: 2023, scholarLink: null, hints: {}, source: 'google-scholar' as const };
    const result = mapLegacyIds(old, [entry, { ...entry, id: 'def', title: 'Unrelated' }]);
    expect(result.pairs).toEqual([{ from: 'legacy:x', to: 'abc' }]);
    expect(result.onlyScholar).toHaveLength(1);
  });

  it('matches lab members by name or alias only', () => {
    const index = buildAuthorIndex([{ slug: 'amitava-das', name: 'Amitava Das', aliases: ['A. Das'] }]);
    expect(matchAuthor('A Das', index)).toBe('amitava-das');
    expect(matchAuthor('Dipankar Das', index)).toBeNull();
  });

  it('renders only the links a person has, in the fixed order', () => {
    const links = personLinks({ email: 'x@example.org', linkedin: '', scholar: 'https://example.org/s' });
    expect(links.map((l) => l.key)).toEqual(['scholar', 'email']);
  });
});
