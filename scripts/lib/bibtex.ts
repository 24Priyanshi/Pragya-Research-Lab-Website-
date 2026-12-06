import { parse } from '@retorquere/bibtex-parser';
import { titlesMatch, yearsMatch } from '../match';

export interface ParsedBib {
  type: string;
  key: string;
  title: string;
  year: number | null;
  month: number | null;
  authors: string[];
  booktitle: string | null;
  journal: string | null;
  address: string | null;
  doi: string | null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function monthNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number(raw);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  const i = MONTHS.indexOf(raw.slice(0, 3).toLowerCase());
  return i >= 0 ? i + 1 : null;
}

function creatorName(c: { firstName?: string; lastName?: string; name?: string; prefix?: string; suffix?: string }): string {
  if (c.name) return c.name;
  const name = [c.firstName, c.prefix, c.lastName, c.suffix].filter(Boolean).join(' ');
  return name.replace(/\s+\d{4}$/, '').trim(); // DBLP disambiguation numbers: "Wei Wang 0001"
}

/** Parses exactly one entry. Returns null when the text is not usable BibTeX. */
export function parseBib(text: string): ParsedBib | null {
  try {
    const lib = parse(text, { sentenceCase: false } as never);
    const entry = lib.entries[0];
    if (!entry) return null;
    const f = entry.fields as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
    const authors = (Array.isArray(f.author) ? f.author : []).map((c) => creatorName(c as never));
    const year = Number(str(f.year));
    return {
      type: entry.type,
      key: entry.key,
      title: str(f.title) ?? '',
      year: Number.isFinite(year) && year > 0 ? year : null,
      month: monthNumber(str(f.month) ?? undefined),
      authors,
      booktitle: str(f.booktitle),
      journal: str(f.journal),
      address: str(f.address),
      doi: str(f.doi),
    };
  } catch {
    return null;
  }
}

/** Step 6: the BibTeX's own title and year must pass the same checks as the match. */
export function bibMatchesPaper(bib: ParsedBib, paper: { title: string; year: number }): string | null {
  if (!bib.title || !titlesMatch(paper.title, bib.title)) return `BibTeX title differs: "${bib.title}"`;
  if (!yearsMatch(paper.year, bib.year)) return `BibTeX year differs: list ${paper.year} vs BibTeX ${bib.year ?? '?'}`;
  return null;
}
