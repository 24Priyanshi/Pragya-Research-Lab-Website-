import type { ImageMetadata } from 'astro';

/**
 * Image lookup. Every image slot asks `findImage(kind, slug)`; if the HD file
 * has been dropped at src/assets/<kind>/<slug>.<ext> it is returned, otherwise
 * null and the caller renders <Placeholder>. No code or data change is needed
 * to swap a placeholder for a real file.
 */
export type ImageKind = 'people' | 'news' | 'media' | 'brand' | 'campus';

type Module = { default: ImageMetadata };

const registry: Record<ImageKind, Record<string, Module>> = {
  people: import.meta.glob<Module>('/src/assets/people/*.{jpg,jpeg,png,webp}', { eager: true }),
  news: import.meta.glob<Module>('/src/assets/news/*.{jpg,jpeg,png,webp}', { eager: true }),
  media: import.meta.glob<Module>('/src/assets/media/*.{svg,png,webp,jpg}', { eager: true }),
  brand: import.meta.glob<Module>('/src/assets/brand/*.{svg,png,webp,jpg}', { eager: true }),
  campus: import.meta.glob<Module>('/src/assets/campus/*.{jpg,jpeg,png,webp}', { eager: true }),
};

/**
 * @param kind  asset folder
 * @param slug  file name without extension (or with it, when `file` is given)
 * @param file  optional explicit file name from content data, e.g. "amitava-das.jpg"
 */
export function findImage(kind: ImageKind, slug: string, file?: string | null): ImageMetadata | null {
  const wanted = (file ?? slug).toLowerCase();
  const hasExtension = /\.[a-z0-9]+$/.test(wanted);
  for (const [path, mod] of Object.entries(registry[kind])) {
    const name = path.split('/').pop()!.toLowerCase();
    const matches = hasExtension ? name === wanted : name.replace(/\.[a-z0-9]+$/, '') === wanted;
    if (matches) return mod.default;
  }
  return null;
}

/** Paths of every placeholder slot that has no real file yet (used by the check script). */
export function listAssetFiles(kind: ImageKind): string[] {
  return Object.keys(registry[kind]);
}

/** Home-page carousel: every photo in src/assets/campus, in file-name order. */
export function campusImages(): Array<{ file: string; image: ImageMetadata }> {
  return Object.entries(registry.campus)
    .map(([path, mod]) => ({ file: path.split('/').pop()!, image: mod.default }))
    .sort((a, b) => a.file.localeCompare(b.file));
}
