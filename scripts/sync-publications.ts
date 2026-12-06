import { loadEnv } from './lib/env';
import { runPipeline } from './pipeline';
import { fetchScholarList } from './sources/serpapi';

/**
 * `npm run sync:publications`
 * Full sync from Prof. Das's Google Scholar profile through SerpApi.
 * Needs SERPAPI_KEY in a local .env (S2_API_KEY is optional but faster).
 * Run by hand on localhost, never during a site build.
 */
loadEnv();
try {
  const list = await fetchScholarList();
  console.log(`Fetched ${list.length} papers from Google Scholar.`);
  await runPipeline({ list, mode: 'sync', sourceLabel: 'google-scholar' });
} catch (error) {
  console.error(`\nSync stopped: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
