/**
 * Publication helpers. Pure functions (no Astro imports) so the unit tests can
 * run them directly. The data comes from src/data/publications.json, written by
 * the seed/sync scripts and never edited by hand.
 */
export type PubType = 'conference' | 'journal' | 'workshop' | 'preprint' | 'book' | 'chapter' | 'other';
export type PubStatus = 'published' | 'accepted' | 'submitted' | 'preprint';

export interface PublicationRecord {
  id: string;
  title: string;
  authors: string[];
  year: number;
  month?: number | null;
  type: PubType;
  status: PubStatus | null;
  venue: string | null;
  location?: string | null;
  links: {
    arxiv: string | null;
    pdf: string | null;
    doi: string | null;
    code: string | null;
    scholar: string | null;
    /** page that presents the work (project page, blog post, demo) */
    project?: string | null;
  };
  verified: boolean;
  /** venue rank as the lab lists it: A*, A, B or C */
  rank?: string | null;
  /** extra label such as "Oral" or "Poster" */
  note?: string | null;
  abstract?: string | null;
  bibtex: string | null;
  bibtexSource: { name: string; url: string; fetchedAt: string } | null;
  selected: boolean;
  topics: string[];
  hidden: boolean;
}

/** One entry of src/content/publications-overrides.yaml. */
export interface PublicationOverride {
  hide?: boolean;
  status?: PubStatus;
  venue?: string;
  selected?: boolean;
  topics?: string[];
  code?: string;
  project?: string;
  rank?: string;
}

/** Layers the lab's overrides on top of the generated record. */
export function applyOverrides(
  pubs: PublicationRecord[],
  overrides: Record<string, PublicationOverride>,
): PublicationRecord[] {
  return pubs.map((pub) => {
    const o = overrides[pub.id];
    if (!o) return pub;
    return {
      ...pub,
      hidden: o.hide ?? pub.hidden,
      status: o.status ?? pub.status,
      venue: o.venue ?? pub.venue,
      selected: o.selected ?? pub.selected,
      topics: o.topics ?? pub.topics,
      rank: o.rank ?? pub.rank ?? null,
      links: {
        ...pub.links,
        code: o.code ?? pub.links.code,
        project: o.project ?? pub.links.project ?? null,
      },
    };
  });
}

/** Newest first: by year, then by month when known, then by title for a stable order. */
export function sortPublications(pubs: PublicationRecord[]): PublicationRecord[] {
  return [...pubs].sort(
    (a, b) =>
      b.year - a.year || (b.month ?? 0) - (a.month ?? 0) || a.title.localeCompare(b.title),
  );
}

export function visiblePublications(pubs: PublicationRecord[]): PublicationRecord[] {
  return sortPublications(pubs.filter((p) => !p.hidden));
}

/** The papers marked `selected`, newest first, limited for the Home page. */
export function selectedPublications(pubs: PublicationRecord[], limit = 6): PublicationRecord[] {
  return visiblePublications(pubs)
    .filter((p) => p.selected)
    .slice(0, limit);
}

/** A Cite button exists only when authoritative BibTeX was fetched and matched. */
export function canCite(pub: PublicationRecord): boolean {
  return pub.bibtex !== null && pub.bibtexSource !== null && pub.verified;
}

/** Best available full text: PDF, else arXiv, else DOI, else the Scholar entry. */
export function bestLink(pub: PublicationRecord): string | null {
  const { pdf, arxiv, doi, scholar } = pub.links;
  return pdf ?? arxiv ?? doi ?? scholar ?? null;
}

/**
 * Short text for the box on the left of an entry: venue and two-digit year,
 * e.g. "EMNLP 23", "Findings of EACL 24", "arXiv 24".
 */
export function venueBadge(pub: PublicationRecord): string {
  const yy = String(pub.year).slice(-2);
  const venue = (pub.venue ?? '').replace(/^(in\s+)?proceedings of\s+/i, '').trim();
  if (!venue) return String(pub.year);
  // A long name (a workshop title, a journal) would not fit the box: show its kind instead.
  // The full name stays on the venue line of the entry.
  if (venue.length > 26) return pub.type === 'other' ? String(pub.year) : `${typeLabel(pub.type)} ${yy}`;
  if (/\b\d{4}\b/.test(venue)) return venue.replace(/\b\d{2}(\d{2})\b/, '$1');
  return `${venue} ${yy}`;
}

export interface LinkBlock {
  key: 'pdf' | 'arxiv' | 'doi' | 'project' | 'code';
  label: string;
  href: string;
}

/**
 * The link buttons of an entry, in fixed order. A button exists only when its
 * address does, so a paper shows more buttons as the lab adds material.
 */
export function linkBlocks(pub: PublicationRecord): LinkBlock[] {
  const l = pub.links;
  const all: Array<[LinkBlock['key'], string, string | null | undefined]> = [
    ['pdf', 'PDF', l.pdf],
    ['arxiv', 'arXiv', l.arxiv],
    ['doi', 'DOI', l.doi],
    ['project', 'Project', l.project],
    ['code', 'Code', l.code],
  ];
  return all.flatMap(([key, label, href]) => (href ? [{ key, label, href }] : []));
}

const TYPE_LABEL: Record<PubType, string> = {
  conference: 'Conference',
  journal: 'Journal',
  workshop: 'Workshop',
  preprint: 'Preprint',
  book: 'Book',
  chapter: 'Book chapter',
  other: 'Other',
};

export function typeLabel(type: PubType): string {
  return TYPE_LABEL[type];
}

/** Text of the status badge, exactly as stored (never guessed). */
export function statusLabel(pub: PublicationRecord): string | null {
  switch (pub.status) {
    case 'published':
      return 'Published';
    case 'preprint':
      return 'Preprint';
    case 'accepted':
      return pub.venue ? `Accepted at ${pub.venue}` : 'Accepted';
    case 'submitted':
      return pub.venue ? `Submitted to ${pub.venue}` : 'Submitted';
    default:
      return null;
  }
}

export function distinctTopics(pubs: PublicationRecord[]): string[] {
  return [...new Set(pubs.flatMap((p) => p.topics))].sort((a, b) => a.localeCompare(b));
}

/** Short URL-safe anchor for a publication card, e.g. "pub-2023-the-troubling-emergence". */
export function pubAnchor(pub: PublicationRecord): string {
  const words = pub.title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .split('-')
    .slice(0, 6)
    .join('-');
  return `pub-${pub.year}-${words}`;
}
