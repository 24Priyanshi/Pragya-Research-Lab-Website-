import { loadEnv } from './lib/env';
import { runPipeline } from './pipeline';
import { fetchLegacyList } from './sources/legacy-site';

/**
 * `npm run seed:publications`
 * Builds src/data/publications.json from the lab's current site: no API keys
 * needed. Every verification rule is the same as in the full sync.
 */
loadEnv();
try {
  const list = await fetchLegacyList();
  console.log(`Read ${list.length} papers from the current Pragya site.`);
  await runPipeline({ list, mode: 'seed', sourceLabel: 'legacy-site' });
} catch (error) {
  console.error(`\nSeed failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
