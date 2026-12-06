import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Reads KEY=value lines from a local `.env` (created by the lab lead; never
 * by the agent, never committed) into process.env. Values already present in
 * the environment win. Placeholders from .env.example count as "not set".
 */
const PLACEHOLDERS = new Set(['your-serpapi-key-here', 'your-semantic-scholar-key-here']);

export function loadEnv(file = resolve(process.cwd(), '.env')): void {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const [, key, raw] = m;
    const value = raw.replace(/^['"]|['"]$/g, '');
    if (process.env[key] === undefined && value) process.env[key] = value;
  }
}

/** Returns the key, or undefined when it is missing or still the example placeholder. */
export function getKey(name: 'SERPAPI_KEY' | 'S2_API_KEY'): string | undefined {
  const value = process.env[name];
  if (!value || PLACEHOLDERS.has(value)) return undefined;
  return value;
}
