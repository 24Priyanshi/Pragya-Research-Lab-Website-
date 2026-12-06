import type { PublicationRecord } from './publications';

/**
 * Derived numbers for the Home stat strip and the Publications count cards.
 * Everything is computed from the publication list. There are deliberately no
 * citation numbers anywhere in this file.
 */
export interface HomeStats {
  publications: number;
  conferencePapers: number;
  journalArticles: number;
  yearsOfResearch: number;
  firstYear: number | null;
}

export function homeStats(pubs: PublicationRecord[], now = new Date()): HomeStats {
  const years = pubs.map((p) => p.year).filter((y) => Number.isFinite(y));
  const firstYear = years.length ? Math.min(...years) : null;
  return {
    publications: pubs.length,
    conferencePapers: pubs.filter((p) => p.type === 'conference').length,
    journalArticles: pubs.filter((p) => p.type === 'journal').length,
    yearsOfResearch: firstYear === null ? 0 : Math.max(1, now.getFullYear() - firstYear),
    firstYear,
  };
}

export interface CountCard {
  key: string;
  label: string;
  count: number;
}

const CARD_DEFS: Array<{ key: string; label: string; types: PublicationRecord['type'][] }> = [
  { key: 'conference', label: 'Conference papers', types: ['conference'] },
  { key: 'journal', label: 'Journal articles', types: ['journal'] },
  { key: 'workshop', label: 'Workshop papers', types: ['workshop'] },
  { key: 'preprint', label: 'Preprints', types: ['preprint'] },
  { key: 'book', label: 'Books & chapters', types: ['book', 'chapter'] },
];

/** One card per type that has entries. */
export function countCards(pubs: PublicationRecord[]): CountCard[] {
  return CARD_DEFS.map((def) => ({
    key: def.key,
    label: def.label,
    count: pubs.filter((p) => def.types.includes(p.type)).length,
  })).filter((card) => card.count > 0);
}

/** Tab keys used by the publications filter, from a publication type. */
export function tabKey(type: PublicationRecord['type']): string {
  if (type === 'chapter') return 'book';
  if (type === 'other') return 'other';
  return type;
}
