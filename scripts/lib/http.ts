import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * HTTP with the rules from the design doc: about one outside request per
 * second, responses cached in scripts/cache/ for 30 days, polite retries.
 * Cache hits cost nothing and are not throttled.
 */
export const CACHE_DIR = resolve(process.cwd(), 'scripts/cache');
const USER_AGENT = 'PragyaLabPublicationSync/1.0 (static site build tool)';
const MIN_INTERVAL_MS = 1000;
const TTL_DAYS = 30;

export interface HttpOptions {
  headers?: Record<string, string>;
  /** default true */
  cache?: boolean;
  retries?: number;
}

export interface HttpResult {
  status: number;
  body: string;
  fromCache: boolean;
  fetchedAt: string;
  finalUrl: string;
}

let lastRequestAt = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function cachePath(url: string, headers: Record<string, string>): string {
  const accept = headers.Accept ?? headers.accept ?? '';
  const hash = createHash('sha1').update(`${url}\n${accept}`).digest('hex');
  return resolve(CACHE_DIR, `${hash}.json`);
}

export async function httpGet(url: string, options: HttpOptions = {}): Promise<HttpResult> {
  const headers = { 'User-Agent': USER_AGENT, ...(options.headers ?? {}) };
  const useCache = options.cache !== false;
  const file = cachePath(url, headers);

  if (useCache && existsSync(file)) {
    const hit = JSON.parse(readFileSync(file, 'utf8')) as HttpResult & { storedAt: string };
    const ageDays = (Date.now() - Date.parse(hit.storedAt)) / 86_400_000;
    if (ageDays < TTL_DAYS) return { ...hit, fromCache: true };
  }

  const retries = options.retries ?? 5;
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const wait = lastRequestAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    try {
      const res = await fetch(url, { headers, redirect: 'follow' });
      if (res.status === 429 || res.status >= 500) {
        const retryAfter = Number(res.headers.get('retry-after'));
        await sleep((Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 2 ** attempt * 1.5) * 1000);
        lastError = new Error(`HTTP ${res.status} for ${url}`);
        continue;
      }
      const body = await res.text();
      const result: HttpResult = {
        status: res.status,
        body,
        fromCache: false,
        fetchedAt: new Date().toISOString().slice(0, 10),
        finalUrl: res.url,
      };
      if (useCache) {
        mkdirSync(CACHE_DIR, { recursive: true });
        writeFileSync(file, JSON.stringify({ ...result, storedAt: new Date().toISOString() }));
      }
      return result;
    } catch (error) {
      lastError = error;
      await sleep(2 ** attempt * 1000);
    }
  }
  throw new Error(`Request failed after ${retries + 1} attempts: ${url} (${String(lastError)})`);
}
