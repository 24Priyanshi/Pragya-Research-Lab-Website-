import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as cheerio from 'cheerio';
import type { ListEntry } from '../types';
import { aclIdFromUrl } from './acl';
import { normalizeArxivId } from './arxiv';

/**
 * The paper list from the lab's current site. The page is downloaded once into
 * scripts/cache/legacy-publications.html so reruns work offline.
 */
const URL_LEGACY = 'https://pragyaai.github.io/publications/';
const CACHE_FILE = resolve(process.cwd(), 'scripts/cache/legacy-publications.html');

export async function loadLegacyHtml(): Promise<string> {
  if (existsSync(CACHE_FILE)) return readFileSync(CACHE_FILE, 'utf8');
  const res = await fetch(URL_LEGACY, { headers: { 'User-Agent': 'PragyaLabPublicationSync/1.0' } });
  if (!res.ok) throw new Error(`Could not download ${URL_LEGACY} (HTTP ${res.status})`);
  const html = await res.text();
  mkdirSync(resolve(process.cwd(), 'scripts/cache'), { recursive: true });
  writeFileSync(CACHE_FILE, html);
  return html;
}

const STOP = new Set(
  'the a an of in on for to and with is are as via from by at or i can your you we our its it that this these those be how why what who'.split(' '),
);

/** legacy:<year>-<three significant title words>, made unique with -2, -3 ... */
function makeId(title: string, year: number, taken: Set<string>): string {
  const words = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .slice(0, 3);
  const base = `legacy:${year}-${words.join('-')}`;
  let id = base;
  for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
  taken.add(id);
  return id;
}

/** "Oral, A*" -> rank "A*", note "Oral". Anything that is not A*, A, B or C is the note. */
function parseTier(text: string): { rank: string | null; note: string | null } {
  const parts = text.split(',').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const rank = parts.find((x) => /^(A\*|A|B|C)$/.test(x)) ?? null;
  const note = parts.filter((x) => x !== rank && !/^[A-C][0-9]?$/.test(x)).join(', ');
  return { rank, note: note || null };
}

function cleanVenue(periodical: string, badge: string, year: number): string | null {
  let venue = periodical.replace(/\s+/g, ' ').trim();
  venue = venue.replace(new RegExp(`,?\\s*${year}\\s*$`), '').replace(/^In\s+/i, '').trim();
  venue = venue.replace(/\s*\(submitted\)\s*$/i, '').trim();
  if (venue && !/^\d{4}$/.test(venue)) return venue;
  const label = badge.replace(/\s+/g, ' ').trim();
  if (!label) return null;
  return /^arxiv/i.test(label) ? 'arXiv' : label;
}

/** Authors in order; the "N more authors" toggle hides the rest in an inline script string. */
function parseAuthors($: cheerio.CheerioAPI, el: cheerio.Cheerio<any>): string[] {
  const holder = el.clone();
  const more = holder.find('.more-authors');
  let extra: string[] = [];
  if (more.length) {
    const onclick = more.attr('onclick') ?? '';
    const m = onclick.match(/\?\s*'([^']*)'\s*:/);
    if (m) extra = m[1].split(/,\s*/).map((s) => s.trim()).filter(Boolean);
    more.remove();
  }
  const head = holder
    .text()
    .replace(/\s+/g, ' ')
    .replace(/,?\s*and\s*$/i, '')
    .trim();
  const names = head
    .split(/,\s*|\s+and\s+/)
    .map((s) => s.replace(/^and\s+/i, '').trim())
    .filter(Boolean);
  return [...names, ...extra];
}

export function parseLegacy(html: string): ListEntry[] {
  const $ = cheerio.load(html);
  const taken = new Set<string>();
  const out: ListEntry[] = [];

  $('div.publications')
    .children()
    .each((_, node) => {
      if (node.type !== 'tag' || node.tagName !== 'h2') return;
      const year = Number($(node).text().trim());
      const list = $(node).next('ol');
      list.find('> li').each((__, li) => {
        const item = $(li);
        const title = item.find('.title').first().text().replace(/\s+/g, ' ').trim();
        if (!title) return;
        const badge = item.find('abbr').first().text();
        const periodical = item.find('.periodical').first().text();
        const hints: ListEntry['hints'] = {};
        item.find('.links a[href]').each((___, a) => {
          const href = ($(a).attr('href') ?? '').trim();
          const label = $(a).text().trim().toLowerCase();
          if (/doi\.org\//i.test(href)) hints.doi = href;
          else if (/aclanthology\.org\//i.test(href)) {
            const id = aclIdFromUrl(href);
            if (id) hints.acl = id;
            hints.pdf = href;
          } else if (/arxiv\.org\//i.test(href)) {
            hints.arxiv = normalizeArxivId(href);
            hints.pdf = href;
          } else if (label === 'pdf') hints.pdf = href;
        });
        const tier = parseTier(item.find('.periodical').eq(1).text());
        const abstract = item.find('.abstract p').first().text().replace(/\s+/g, ' ').trim();
        out.push({
          id: makeId(title, year, taken),
          rank: tier.rank,
          note: tier.note,
          abstract: abstract || null,
          title,
          authors: parseAuthors($, item.find('.author').first()),
          venue: cleanVenue(periodical, badge, year),
          year,
          scholarLink: null,
          hints,
          source: 'legacy-site',
        });
      });
    });
  return out;
}

export async function fetchLegacyList(): Promise<ListEntry[]> {
  return parseLegacy(await loadLegacyHtml());
}
