/** Helpers for a site that may be published in a sub-folder (see astro.config.mjs). */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** "/repo/people/x" -> "/people/x" */
export function stripBase(path: string): string {
  return base && path.startsWith(base) ? path.slice(base.length) || '/' : path;
}

/** "/people/x" -> "/repo/people/x", for links built in browser scripts. */
export function withBase(path: string): string {
  return `${base}${path}`;
}
