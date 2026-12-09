import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import syncMeta from '../data/sync-meta.json';
import {
  applyOverrides,
  visiblePublications,
  type PublicationOverride,
  type PublicationRecord,
} from './publications';
import { pubAnchor } from './publications';
import type { Area } from './research';

/** Single place where pages read lab content. Everything is validated by src/content.config.ts. */

export async function getSite() {
  const entry = await getEntry('site', 'site');
  if (!entry) throw new Error('src/content/site.yaml is missing');
  return entry.data;
}

export async function getContact() {
  const entry = await getEntry('contact', 'contact');
  if (!entry) throw new Error('src/content/contact.yaml is missing');
  return entry.data;
}

/* ---------- People ---------- */
export type Person = CollectionEntry<'people'>['data'] & { slug: string };

function lastName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return parts[parts.length - 1] ?? name;
}

export async function getPeople(): Promise<Person[]> {
  const entries = await getCollection('people');
  return entries
    .map((e) => ({ ...e.data, slug: e.id }))
    .sort(
      (a, b) =>
        a.order - b.order ||
        (a.startYear ?? 9999) - (b.startYear ?? 9999) ||
        lastName(a.name).localeCompare(lastName(b.name)),
    );
}

export const GROUPS = [
  { key: 'faculty', label: 'Faculty', chip: 'Faculty' },
  { key: 'mentor', label: 'Fellows & Mentors', chip: 'Mentors' },
  { key: 'collaborator', label: 'Collaborators', chip: 'Collaborators' },
  { key: 'student', label: 'Students', chip: 'Students' },
  { key: 'alumni', label: 'Alumni', chip: 'Alumni' },
] as const;

/* ---------- News ---------- */
export type NewsItem = Omit<CollectionEntry<'news'>['data'], 'date'> & {
  slug: string;
  date: Date;
  hasBody: boolean;
  entry: CollectionEntry<'news'>;
};

/** "2025-06-01-acl-2025-papers" -> "acl-2025-papers" */
export function newsSlug(id: string): string {
  return id.replace(/^\d{4}-\d{2}-\d{2}-/, '');
}

export async function getNews(): Promise<NewsItem[]> {
  const entries = await getCollection('news');
  return entries
    .map((entry) => ({
      ...entry.data,
      slug: newsSlug(entry.id),
      hasBody: Boolean(entry.body && entry.body.trim()),
      entry,
    }))
    .sort((a, b) => b.date.getTime() - a.date.getTime());
}

/* ---------- Projects ---------- */
export async function getProjects() {
  const entries = await getCollection('projects');
  return entries
    .map((entry) => ({ ...entry.data, slug: entry.id, entry }))
    .sort(
      (a, b) =>
        Number(a.status === 'completed') - Number(b.status === 'completed') ||
        a.order - b.order,
    );
}

export async function getResearch(): Promise<Area[]> {
  const entries = await getCollection('research');
  return entries.map((e) => ({ id: e.id, name: e.data.name, topics: e.data.topics }));
}

export async function getFocusAreas() {
  const entries = await getCollection('focusAreas');
  return entries.map((e) => e.data);
}

export async function getMedia() {
  const entries = await getCollection('media');
  return entries.map((e) => ({ ...e.data, slug: e.id }));
}

/* ---------- Publications ---------- */
export type PublicationView = PublicationRecord & { anchor: string };

/** All visible publications, overrides applied, newest first, with unique anchors. */
export async function getPublications(): Promise<PublicationView[]> {
  const [pubEntries, overrideEntries] = await Promise.all([
    getCollection('publications'),
    getCollection('publicationsOverrides'),
  ]);
  const overrides: Record<string, PublicationOverride> = {};
  for (const e of overrideEntries) overrides[e.id] = e.data as PublicationOverride;

  const merged = applyOverrides(
    pubEntries.map((e) => ({ ...e.data, id: e.id }) as PublicationRecord),
    overrides,
  );
  const seen = new Map<string, number>();
  return visiblePublications(merged).map((pub) => {
    const base = pubAnchor(pub);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { ...pub, anchor: n === 1 ? base : `${base}-${n}` };
  });
}

export function getSyncMeta() {
  return syncMeta as { syncedAt: string | null; source: string; count: number };
}

/** "6 Dec 2026" */
export function formatDate(iso: string | null): string {
  if (!iso) return 'not yet synced';
  return new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** "Jun 2025" */
export function monthYear(date: Date): string {
  return date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
