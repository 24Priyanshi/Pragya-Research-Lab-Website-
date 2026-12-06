/**
 * Title / year / author verification (design doc, sync step 4).
 * A candidate record is accepted only when all three checks pass.
 */

/** Lower-case, strip LaTeX, punctuation and accents, collapse spaces. */
export function normalizeTitle(title: string): string {
  return title
    .replace(/&amp;/g, '&')
    .replace(/\\[a-zA-Z]+\s*\{([^}]*)\}/g, '$1') // \textit{x} -> x
    .replace(/\$[^$]*\$/g, ' ') // inline math
    .replace(/[{}\\]/g, '')
    .replace(/(\.\.\.|…)\s*$/, '') // Scholar truncation
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Jaccard similarity of the two titles' word sets, 0..1. */
export function tokenSetSimilarity(a: string, b: string): number {
  const A = new Set(normalizeTitle(a).split(' ').filter(Boolean));
  const B = new Set(normalizeTitle(b).split(' ').filter(Boolean));
  if (A.size === 0 || B.size === 0) return 0;
  let shared = 0;
  for (const token of A) if (B.has(token)) shared++;
  return shared / (A.size + B.size - shared);
}

export function titlesMatch(a: string, b: string): boolean {
  const na = normalizeTitle(a);
  const nb = normalizeTitle(b);
  if (!na || !nb) return false;
  return na === nb || tokenSetSimilarity(a, b) >= 0.97;
}

export function yearsMatch(a: number | null | undefined, b: number | null | undefined): boolean {
  if (a == null || b == null || Number.isNaN(a) || Number.isNaN(b)) return false;
  return Math.abs(a - b) <= 1;
}

export function normalizePerson(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "Das, Amitava" -> "Amitava Das" */
export function flipName(name: string): string {
  const m = name.match(/^([^,]+),\s*(.+)$/);
  return m ? `${m[2]} ${m[1]}` : name;
}

export function hasAuthor(authors: string[], aliases: string[]): boolean {
  const wanted = new Set(aliases.map(normalizePerson));
  return authors.some((a) => wanted.has(normalizePerson(flipName(a))));
}

export interface Subject {
  title: string;
  year: number | null;
}

export interface Candidate {
  title: string;
  year: number | null;
  authors: string[];
}

export interface Verdict {
  ok: boolean;
  reasons: string[];
}

/** All three checks of step 4. `reasons` explains each failure for the sync report. */
export function verifyCandidate(subject: Subject, candidate: Candidate, aliases: string[]): Verdict {
  const reasons: string[] = [];
  if (!titlesMatch(subject.title, candidate.title)) {
    reasons.push(`title differs: "${candidate.title}"`);
  }
  if (!yearsMatch(subject.year, candidate.year)) {
    reasons.push(`year differs: list ${subject.year ?? '?'} vs record ${candidate.year ?? '?'}`);
  }
  if (!hasAuthor(candidate.authors, aliases)) {
    reasons.push('Amitava Das is not among the record\'s authors');
  }
  return { ok: reasons.length === 0, reasons };
}
