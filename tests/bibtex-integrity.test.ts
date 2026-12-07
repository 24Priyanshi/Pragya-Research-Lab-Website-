import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PublicationRecord } from '../src/lib/publications';

/**
 * Every Cite button's BibTeX must be byte-identical to the file at its source
 * URL. A random sample of 10 is re-downloaded on each run (never cached).
 * Only a network problem skips a sample, and it says so loudly.
 */
const pubs = JSON.parse(readFileSync('src/data/publications.json', 'utf8')) as PublicationRecord[];
const sample = pubs
  .filter((p) => p.bibtex && p.bibtexSource)
  .map((p) => ({ p, r: Math.random() }))
  .sort((a, b) => a.r - b.r)
  .slice(0, 10)
  .map((x) => x.p);

describe('BibTeX is byte-identical to its source', () => {
  it.each(sample.map((p) => [p.bibtexSource!.url, p] as const))('%s', async (url, pub) => {
    const isDoi = url.startsWith('https://doi.org/');
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          'User-Agent': 'PragyaLabPublicationSync/1.0',
          ...(isDoi ? { Accept: 'application/x-bibtex' } : {}),
        },
        signal: AbortSignal.timeout(25_000),
      });
    } catch (error) {
      console.warn(`SKIPPED (network): ${url} ${String(error)}`);
      return;
    }
    if (response.status === 429 || response.status >= 500) {
      console.warn(`SKIPPED (service busy, HTTP ${response.status}): ${url}`);
      return;
    }
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(pub.bibtex);
  }, 30_000);
});
