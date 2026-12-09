import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { applyOverrides, type PublicationOverride } from '../src/lib/publications';
import { bibMatchesPaper, parseBib, type ParsedBib } from './lib/bibtex';
import { httpGet } from './lib/http';
import { normalizeTitle, titlesMatch, verifyCandidate, yearsMatch } from './match';
import { aclBibSource, aclIsMainVenue, aclPdf, aclVenueLabel } from './sources/acl';
import { arxivAbs, arxivBibSource, arxivComment, arxivPdf, normalizeArxivId } from './sources/arxiv';
import { dblpBibSource, isDblpPreprint } from './sources/dblp';
import { doiBibSource, doiUrl, normalizeDoi } from './sources/doi';
import { s2ById, s2TitleMatch, type S2Paper } from './sources/semantic-scholar';
import type { BibSource, ListEntry, PubType, PublicationRecord } from './types';

/**
 * Steps 2-10 of the design doc's sync, shared by `seed:publications` (list
 * from the current site) and `sync:publications` (list from Google Scholar).
 */
const ROOT = process.cwd();
export const PATHS = {
  json: resolve(ROOT, 'src/data/publications.json'),
  meta: resolve(ROOT, 'src/data/sync-meta.json'),
  overrides: resolve(ROOT, 'src/content/publications-overrides.yaml'),
  people: resolve(ROOT, 'src/content/people/amitava-das.yaml'),
  report: resolve(ROOT, 'scripts/out/sync-report.md'),
  known: resolve(ROOT, 'scripts/known-papers.json'),
};

export interface OverrideEntry extends PublicationOverride {
  match?: { acl?: string; dblp?: string; doi?: string; arxiv?: string };
}

export function loadOverrides(): Record<string, OverrideEntry> {
  if (!existsSync(PATHS.overrides)) return {};
  return (parseYaml(readFileSync(PATHS.overrides, 'utf8')) ?? {}) as Record<string, OverrideEntry>;
}

/** Prof. Das's name and aliases, read from his people file so there is one source of truth. */
export function loadAliases(): string[] {
  const person = parseYaml(readFileSync(PATHS.people, 'utf8')) as { name: string; aliases?: string[] };
  return [person.name, ...(person.aliases ?? [])];
}

export function loadPrevious(): PublicationRecord[] {
  if (!existsSync(PATHS.json)) return [];
  return JSON.parse(readFileSync(PATHS.json, 'utf8')) as PublicationRecord[];
}

/* ---------- identifiers and candidates ---------- */
interface Ids {
  ACL?: string;
  DBLP?: string;
  DOI?: string;
  ArXiv?: string;
}

interface Cand {
  paperId?: string;
  title: string;
  year: number | null;
  authors: string[];
  ids: Ids;
  /** the candidate came from a fetched BibTeX rather than from Semantic Scholar */
  fromBib?: BibSource['name'];
}

function fromS2(p: S2Paper): Cand {
  return {
    paperId: p.paperId,
    title: p.title,
    year: p.year,
    authors: p.authors.map((a) => a.name),
    ids: {
      ACL: p.externalIds?.ACL,
      DBLP: p.externalIds?.DBLP,
      DOI: p.externalIds?.DOI,
      ArXiv: p.externalIds?.ArXiv,
    },
  };
}

interface Fetched {
  source: BibSource;
  text: string;
  fetchedAt: string;
  parsed: ParsedBib;
}

async function fetchBib(source: BibSource): Promise<Fetched | null> {
  const res = await httpGet(source.url, { headers: source.headers });
  if (res.status !== 200 || !res.body.trim().startsWith('@')) return null;
  const parsed = parseBib(res.body);
  if (!parsed) return null;
  return { source, text: res.body, fetchedAt: res.fetchedAt, parsed };
}

function candFromBib(f: Fetched, ids: Ids): Cand {
  return {
    title: f.parsed.title,
    year: f.parsed.year,
    authors: f.parsed.authors,
    ids: { ...ids, DOI: ids.DOI ?? f.parsed.doi ?? undefined },
    fromBib: f.source.name,
  };
}

/* ---------- one paper ---------- */
export interface Resolution {
  entry: ListEntry;
  record: PublicationRecord;
  paperId?: string;
  reasons: string[];
  hints: string[];
}

function scholarSearchUrl(title: string): string {
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(`"${title}"`)}`;
}

function arxivIdOf(ids: Ids): string | null {
  return ids.ArXiv ? normalizeArxivId(ids.ArXiv) : null;
}

function isArxivDoi(doi: string | undefined | null): boolean {
  return Boolean(doi && /^10\.48550\/arxiv\./i.test(normalizeDoi(doi)));
}

function classify(source: BibSource, f: Fetched, ids: Ids): { type: PubType; published: boolean } {
  const t = f.parsed.type.toLowerCase();
  const container = `${f.parsed.booktitle ?? ''} ${f.parsed.journal ?? ''}`;
  const looksWorkshop = /workshop|student research|\bsrw\b/i.test(container);

  if (source.name === 'arXiv (DataCite DOI)') return { type: 'preprint', published: false };
  if (source.name === 'ACL Anthology') {
    if (t === 'book' || t === 'proceedings') return { type: 'book', published: true };
    const workshop = looksWorkshop || (ids.ACL ? !aclIsMainVenue(ids.ACL) : false);
    return { type: workshop ? 'workshop' : 'conference', published: true };
  }
  if (source.name === 'DBLP') {
    const key = ids.DBLP ?? '';
    if (isDblpPreprint(key)) return { type: 'preprint', published: false };
    if (t === 'inproceedings') return { type: looksWorkshop ? 'workshop' : 'conference', published: true };
    if (t === 'article') return { type: 'journal', published: true };
    if (t === 'book') return { type: 'book', published: true };
    if (t === 'incollection' || t === 'inbook') return { type: 'chapter', published: true };
    return { type: 'other', published: true };
  }
  // Crossref / publisher DOI
  if (isArxivDoi(f.parsed.doi ?? ids.DOI)) return { type: 'preprint', published: false };
  if (t === 'article') return { type: 'journal', published: true };
  if (t === 'inproceedings' || t === 'conference') return { type: looksWorkshop ? 'workshop' : 'conference', published: true };
  if (t === 'book') return { type: 'book', published: true };
  if (t === 'incollection' || t === 'inbook') return { type: 'chapter', published: true };
  return { type: 'other', published: true };
}

function venueFrom(source: BibSource, f: Fetched, ids: Ids, year: number): string | null {
  if (source.name === 'ACL Anthology' && ids.ACL) {
    return aclVenueLabel(ids.ACL) ?? f.parsed.booktitle ?? f.parsed.journal;
  }
  if (source.name === 'arXiv (DataCite DOI)') return 'arXiv';
  if (f.parsed.journal) return f.parsed.journal === 'CoRR' ? 'arXiv' : f.parsed.journal;
  if (f.parsed.booktitle) {
    const bt = f.parsed.booktitle;
    return /\d{4}/.test(bt) ? bt : `${bt} ${year}`;
  }
  return null;
}

function unverifiedRecord(entry: ListEntry): PublicationRecord {
  return {
    id: entry.id,
    title: entry.title,
    authors: entry.authors,
    year: entry.year,
    month: null,
    type: 'other',
    status: null,
    venue: entry.venue,
    location: null,
    links: {
      arxiv: null,
      pdf: entry.hints.pdf ?? null,
      doi: entry.hints.doi ? doiUrl(entry.hints.doi) : null,
      code: null,
      scholar: entry.scholarLink ?? scholarSearchUrl(entry.title),
    },
    verified: false,
    rank: entry.rank ?? null,
    note: entry.note ?? null,
    abstract: entry.abstract ?? null,
    bibtex: null,
    bibtexSource: null,
    selected: false,
    topics: [],
    hidden: false,
  };
}

export async function resolveEntry(
  entry: ListEntry,
  aliases: string[],
  override: OverrideEntry | undefined,
): Promise<Resolution> {
  const reasons: string[] = [];
  const subject = { title: entry.title, year: entry.year };

  /* Step 3: candidate records, in order of trust. An explicit `match` override replaces the title search. */
  const explicit: Ids = {
    ACL: override?.match?.acl ?? entry.hints.acl,
    DOI: override?.match?.doi ?? entry.hints.doi,
    ArXiv: override?.match?.arxiv ?? entry.hints.arxiv,
    DBLP: override?.match?.dblp,
  };
  const forced = Boolean(override?.match && Object.values(override.match).some(Boolean));

  const attempts: Array<{ label: string; get: () => Promise<Cand | null> }> = [];
  const byBib = (source: BibSource, ids: Ids) => async () => {
    const f = await fetchBib(source);
    return f ? candFromBib(f, ids) : null;
  };
  if (explicit.ACL) {
    attempts.push({ label: `ACL ${explicit.ACL}`, get: async () => { const p = await s2ById(`ACL:${explicit.ACL}`); return p ? fromS2(p) : byBib(aclBibSource(explicit.ACL!), { ACL: explicit.ACL })(); } });
  }
  if (explicit.DOI) {
    attempts.push({ label: `DOI ${explicit.DOI}`, get: async () => { const p = await s2ById(`DOI:${normalizeDoi(explicit.DOI!)}`); return p ? fromS2(p) : byBib(doiBibSource(explicit.DOI!), { DOI: normalizeDoi(explicit.DOI!) })(); } });
  }
  if (explicit.ArXiv) {
    attempts.push({ label: `arXiv ${explicit.ArXiv}`, get: async () => { const p = await s2ById(`ARXIV:${normalizeArxivId(explicit.ArXiv!)}`); return p ? fromS2(p) : null; } });
  }
  if (explicit.DBLP) {
    attempts.push({ label: `DBLP ${explicit.DBLP}`, get: byBib(dblpBibSource(explicit.DBLP), { DBLP: explicit.DBLP }) });
  }
  if (!forced) {
    attempts.push({ label: 'Semantic Scholar title match', get: async () => { const p = await s2TitleMatch(entry.title); return p ? fromS2(p) : null; } });
  }

  let verified: Cand | null = null;
  for (const attempt of attempts) {
    let cand: Cand | null = null;
    try {
      cand = await attempt.get();
    } catch (error) {
      reasons.push(`${attempt.label}: lookup failed (${String(error).slice(0, 120)})`);
      continue;
    }
    if (!cand) {
      reasons.push(`${attempt.label}: no record found`);
      continue;
    }
    // Step 4. Authors of a record built from a hand-fetched BibTeX are checked on the BibTeX itself.
    const verdict = verifyCandidate(subject, { title: cand.title, year: cand.year, authors: cand.authors }, aliases);
    if (verdict.ok) {
      verified = cand;
      break;
    }
    reasons.push(`${attempt.label}: ${verdict.reasons.join('; ')}`);
  }

  if (!verified) {
    return { entry, record: unverifiedRecord(entry), reasons, hints: [] };
  }

  /* Identifiers: what the verified record knows, plus what the list itself linked. */
  const ids: Ids = {
    ACL: verified.ids.ACL ?? explicit.ACL,
    DBLP: verified.ids.DBLP ?? explicit.DBLP,
    DOI: verified.ids.DOI ?? (explicit.DOI ? normalizeDoi(explicit.DOI) : undefined),
    ArXiv: verified.ids.ArXiv ?? explicit.ArXiv,
  };

  /* Step 5-6: BibTeX from the first source that works and passes the checks. */
  const sources: BibSource[] = [];
  if (ids.ACL) sources.push(aclBibSource(ids.ACL));
  if (ids.DBLP) sources.push(dblpBibSource(ids.DBLP));
  if (ids.DOI && !isArxivDoi(ids.DOI)) sources.push(doiBibSource(ids.DOI));
  if (ids.ArXiv) sources.push(arxivBibSource(ids.ArXiv));

  let bib: Fetched | null = null;
  for (const source of sources) {
    try {
      const f = await fetchBib(source);
      if (!f) {
        reasons.push(`${source.name}: no BibTeX at ${source.url}`);
        continue;
      }
      const problem = bibMatchesPaper(f.parsed, subject);
      if (problem) {
        reasons.push(`${source.name}: ${problem}`);
        continue;
      }
      bib = f;
      break;
    } catch (error) {
      reasons.push(`${source.name}: fetch failed (${String(error).slice(0, 120)})`);
    }
  }

  /* Step 7: display fields from the verified record. */
  const year = bib?.parsed.year ?? verified.year ?? entry.year;
  const cls = bib ? classify(bib.source, bib, ids) : null;
  const onlyArxiv = !bib && ids.ArXiv && !ids.ACL && !ids.DBLP && (!ids.DOI || isArxivDoi(ids.DOI));
  const doi = bib?.parsed.doi ?? ids.DOI;
  const arxivId = arxivIdOf(ids);

  let pdf: string | null = null;
  if (ids.ACL) pdf = aclPdf(ids.ACL);
  else if (entry.hints.pdf) pdf = entry.hints.pdf;
  else if (arxivId) pdf = arxivPdf(arxivId);

  const authors =
    bib && bib.parsed.authors.length >= verified.authors.length ? bib.parsed.authors : verified.authors.length ? verified.authors : entry.authors;

  const record: PublicationRecord = {
    id: entry.id,
    title: verified.fromBib ? (bib?.parsed.title ?? verified.title) : verified.title,
    authors,
    year,
    month: bib?.parsed.month ?? null,
    type: cls?.type ?? (onlyArxiv ? 'preprint' : 'other'),
    status: cls ? (cls.published ? 'published' : 'preprint') : onlyArxiv ? 'preprint' : null,
    venue: bib ? venueFrom(bib.source, bib, ids, year) : onlyArxiv ? 'arXiv' : entry.venue,
    location: bib?.source.name === 'ACL Anthology' ? bib.parsed.address : null,
    links: {
      arxiv: arxivId ? arxivAbs(arxivId) : null,
      pdf,
      doi: doi && !isArxivDoi(doi) ? doiUrl(doi) : null,
      code: null,
      scholar: entry.scholarLink ?? scholarSearchUrl(entry.title),
    },
    verified: true,
    rank: entry.rank ?? null,
    note: entry.note ?? null,
    abstract: entry.abstract ?? null,
    bibtex: bib ? bib.text : null,
    bibtexSource: bib ? { name: bib.source.name, url: bib.source.url, fetchedAt: bib.fetchedAt } : null,
    selected: false,
    topics: [],
    hidden: false,
  };

  /* Hints for the report: an arXiv comment that suggests acceptance. Never used to set a status. */
  const hints: string[] = [];
  if (arxivId) {
    const comment = await arxivComment(arxivId);
    if (comment && /accept|to appear|camera.?ready|findings|oral|main conference|published/i.test(comment)) {
      hints.push(`arXiv ${arxivId} comment: "${comment}"`);
    }
  }

  return { entry, record, paperId: verified.paperId, reasons, hints };
}

/* ---------- step 8: duplicates ---------- */
export function mergeDuplicates(results: Resolution[]): { kept: Resolution[]; merged: string[] } {
  const byPaper = new Map<string, Resolution[]>();
  const kept: Resolution[] = [];
  for (const r of results) {
    if (!r.paperId) {
      kept.push(r);
      continue;
    }
    byPaper.set(r.paperId, [...(byPaper.get(r.paperId) ?? []), r]);
  }
  const merged: string[] = [];
  for (const group of byPaper.values()) {
    if (group.length === 1) {
      kept.push(group[0]);
      continue;
    }
    // Keep the published version; add the arXiv link from the others.
    const published = group.find((g) => g.record.status === 'published') ?? group[0];
    for (const other of group) {
      if (other === published) continue;
      if (!published.record.links.arxiv && other.record.links.arxiv) published.record.links.arxiv = other.record.links.arxiv;
      merged.push(`"${other.entry.title}" (${other.entry.id}) merged into "${published.entry.title}" (${published.entry.id})`);
    }
    kept.push(published);
  }
  return { kept, merged };
}

/* ---------- guards and report ---------- */
export function checkKnownPapers(records: PublicationRecord[]): string[] {
  const known = JSON.parse(readFileSync(PATHS.known, 'utf8')) as Array<{ title: string; acl: string }>;
  const problems: string[] = [];
  for (const k of known) {
    const rec = records.find((r) => titlesMatch(r.title, k.title));
    if (!rec) continue;
    const expected = `https://aclanthology.org/${k.acl}.bib`;
    if (rec.bibtexSource?.url !== expected) {
      problems.push(`"${k.title}" resolved to ${rec.bibtexSource?.url ?? 'no BibTeX'}, expected ${expected}`);
    }
  }
  return problems;
}

export interface RunOptions {
  list: ListEntry[];
  mode: 'seed' | 'sync';
  sourceLabel: 'legacy-site' | 'google-scholar';
}

/**
 * First full sync after seed mode: pair each `legacy:` id with its Scholar
 * citation_id (same title and year rule) so the lab's overrides carry over.
 */
export function mapLegacyIds(previous: PublicationRecord[], list: ListEntry[]) {
  const legacy = previous.filter((p) => p.id.startsWith('legacy:'));
  const pairs: Array<{ from: string; to: string }> = [];
  const taken = new Set<string>();
  for (const old of legacy) {
    const found = list.find((e) => !taken.has(e.id) && titlesMatch(old.title, e.title) && yearsMatch(old.year, e.year));
    if (!found) continue;
    taken.add(found.id);
    pairs.push({ from: old.id, to: found.id });
  }
  const paired = new Set(pairs.map((p) => p.from));
  return {
    pairs,
    onlyOld: legacy.filter((p) => !paired.has(p.id)).map((p) => `${p.title} (\`${p.id}\`)`),
    onlyScholar: legacy.length ? list.filter((e) => !taken.has(e.id)).map((e) => `${e.title} (\`${e.id}\`)`) : [],
  };
}

export async function runPipeline(options: RunOptions): Promise<void> {
  const aliases = loadAliases();
  const overrides = loadOverrides();
  const previous = loadPrevious();
  const mapping = options.mode === 'sync' ? mapLegacyIds(previous, options.list) : null;
  for (const { from, to } of mapping?.pairs ?? []) {
    if (overrides[from] && !overrides[to]) overrides[to] = overrides[from];
  }
  const today = new Date().toISOString().slice(0, 10);
  const { list } = options;

  /* Safety: a much shorter list than last time is treated as a failed fetch. */
  if (previous.length > 0 && list.length < previous.length * 0.9) {
    throw new Error(
      `The new list has ${list.length} papers but the current file has ${previous.length} (below the 90% safety limit). ` +
        'publications.json was left untouched.',
    );
  }

  console.log(`Resolving ${list.length} papers (about one outside request per second; cached for 30 days)...`);
  const results: Resolution[] = [];
  for (const [i, entry] of list.entries()) {
    const res = await resolveEntry(entry, aliases, overrides[entry.id]);
    results.push(res);
    const tag = res.record.verified ? (res.record.bibtex ? 'cite ' : 'match') : 'UNVERIFIED';
    console.log(`[${String(i + 1).padStart(2)}/${list.length}] ${tag.padEnd(10)} ${entry.title.slice(0, 80)}`);
  }

  const { kept, merged } = mergeDuplicates(results);

  /* Step 9: overrides, then write. */
  let records = applyOverrides(
    kept.map((r) => r.record),
    overrides,
  );
  records = records.sort((a, b) => b.year - a.year || (b.month ?? 0) - (a.month ?? 0) || a.title.localeCompare(b.title));

  const known = checkKnownPapers(records);
  if (known.length > 0) {
    throw new Error(`Known-paper check failed; nothing was written:\n  ${known.join('\n  ')}`);
  }

  /* Step 10: write JSON, meta and report. */
  mkdirSync(resolve(ROOT, 'scripts/out'), { recursive: true });
  writeFileSync(PATHS.json, JSON.stringify(records, null, 2) + '\n');
  writeFileSync(
    PATHS.meta,
    JSON.stringify({ syncedAt: today, source: options.sourceLabel, count: records.length }, null, 2) + '\n',
  );
  let report = buildReport({ options, today, previous, records, results: kept, merged, overrides });
  if (mapping && (mapping.pairs.length || mapping.onlyOld.length)) {
    const current = loadOverrides();
    const bullets = (items: string[]) => (items.length ? items.map((i) => `- ${i}`) : ['None.']);
    const renames = mapping.pairs.filter((m) => current[m.from]).map((m) => `\`${m.from}\` -> \`${m.to}\``);
    report += [
      '',
      '## Move from seed ids to Scholar ids',
      '',
      'Rename these keys in `src/content/publications-overrides.yaml`, otherwise later edits there will not apply:',
      '',
      ...bullets(renames),
      '',
      '### Only in the old list',
      '',
      ...bullets(mapping.onlyOld),
      '',
      '### Only on Google Scholar',
      '',
      ...bullets(mapping.onlyScholar),
      '',
    ].join('\n');
  }
  writeFileSync(PATHS.report, report);

  const cite = records.filter((r) => r.bibtex).length;
  const unverified = records.filter((r) => !r.verified).length;
  console.log(
    `\nWrote ${records.length} papers to src/data/publications.json: ${cite} with Cite, ${unverified} unverified.` +
      `\nReview scripts/out/sync-report.md before using the result.`,
  );
}

function buildReport(ctx: {
  options: RunOptions;
  today: string;
  previous: PublicationRecord[];
  records: PublicationRecord[];
  results: Resolution[];
  merged: string[];
  overrides: Record<string, OverrideEntry>;
}): string {
  const { previous, records, results, merged, overrides } = ctx;
  const prevById = new Map(previous.map((p) => [p.id, p]));
  const curById = new Map(records.map((p) => [p.id, p]));
  const strip = (r: PublicationRecord) =>
    JSON.stringify({ ...r, bibtexSource: r.bibtexSource ? { ...r.bibtexSource, fetchedAt: '' } : null });

  const added = records.filter((r) => !prevById.has(r.id));
  const removed = previous.filter((p) => !curById.has(p.id));
  const changed = records.filter((r) => prevById.has(r.id) && strip(prevById.get(r.id)!) !== strip(r));
  const unverified = results.filter((r) => !r.record.verified);
  const noBib = results.filter((r) => r.record.verified && !r.record.bibtex);
  const hints = results.filter((r) => r.hints.length > 0);
  const hidden = records.filter((r) => r.hidden);
  const line = (r: PublicationRecord) => `- ${r.year} · ${r.title} (\`${r.id}\`)`;

  const out: string[] = [];
  out.push(`# Publication sync report`);
  out.push('');
  out.push(`Run: ${ctx.today} · list source: **${ctx.options.sourceLabel}** · ${records.length} papers`);
  out.push('');
  out.push(`| | |\n| --- | --- |`);
  out.push(`| With a verified Cite button | ${records.filter((r) => r.bibtex).length} |`);
  out.push(`| Verified match, no BibTeX found | ${noBib.length} |`);
  out.push(`| Unverified (shown without Cite, arXiv or status) | ${unverified.length} |`);
  out.push(`| Hidden by overrides | ${hidden.length} |`);
  out.push(`| New / changed / removed since last run | ${added.length} / ${changed.length} / ${removed.length} |`);
  out.push('');

  out.push('## Unverified papers');
  out.push('');
  out.push('Fix with an entry in `src/content/publications-overrides.yaml`, e.g. `match: { acl: 2023.emnlp-main.155 }`. A match is re-checked with the same rule (title, year within 1, Prof. Das among the authors).');
  out.push('');
  if (unverified.length === 0) out.push('None.');
  for (const r of unverified) {
    out.push(`### ${r.entry.title}`);
    out.push(`\`${r.entry.id}\` · listed as ${r.entry.year}${r.entry.venue ? ` · ${r.entry.venue}` : ''}`);
    for (const reason of r.reasons) out.push(`- ${reason}`);
    out.push('');
  }

  out.push('## Verified, but no BibTeX could be fetched');
  out.push('');
  if (noBib.length === 0) out.push('None.');
  for (const r of noBib) {
    out.push(`- ${r.record.year} · ${r.record.title} (\`${r.entry.id}\`)`);
    for (const reason of r.reasons) out.push(`  - ${reason}`);
  }
  out.push('');

  out.push('## Possible status (hints only, nothing was set)');
  out.push('');
  out.push('Status "Accepted at ..." or "Submitted to ..." is written by a lab member in the overrides file. These arXiv comments may help:');
  out.push('');
  if (hints.length === 0) out.push('None.');
  for (const r of hints) for (const h of r.hints) out.push(`- ${r.entry.title}: ${h}`);
  out.push('');

  out.push('## To check by hand');
  out.push('');
  out.push('- SEPSIS (badged "ACL 25" but filed under 2023 on the current site) and "Sorry, Come Again?" Prompting (badged "TrustNLP 25" but filed under 2024): the verified venue and year below replace the old labels.');
  for (const key of ['sepsis', 'sorry come again']) {
    const r = records.find((x) => normalizeTitle(x.title).includes(key));
    if (r) out.push(`  - ${r.title}: ${r.year}, ${r.venue ?? 'no venue'}, verified: ${r.verified}`);
  }
  const pecc = records.find((x) => normalizeTitle(x.title).includes('peccavi'));
  if (pecc) out.push(`- PECCAVI: hidden = ${pecc.hidden} (the current site marks it "ICCV 25, submitted"; confirm before showing).`);
  out.push('');

  out.push('## Merged duplicates');
  out.push('');
  if (merged.length === 0) out.push('None.');
  for (const m of merged) out.push(`- ${m}`);
  out.push('');

  out.push('## New');
  out.push('');
  if (added.length === 0) out.push('None.');
  for (const r of added) out.push(line(r));
  out.push('');
  out.push('## Changed');
  out.push('');
  if (changed.length === 0) out.push('None.');
  for (const r of changed) out.push(line(r));
  out.push('');
  out.push('## Removed');
  out.push('');
  if (removed.length === 0) out.push('None.');
  for (const r of removed) out.push(line(r));
  out.push('');

  const orphan = Object.keys(overrides).filter((id) => !curById.has(id));
  if (orphan.length) {
    out.push('## Overrides that match no paper');
    out.push('');
    for (const id of orphan) out.push(`- \`${id}\``);
    out.push('');
  }
  return out.join('\n');
}
