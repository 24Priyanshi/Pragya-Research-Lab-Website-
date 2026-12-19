import { defineCollection, z } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { parse as parseYaml } from 'yaml';
import { SCENES } from './lib/research-bg';

/** A link that may be left empty in YAML (`github:` with nothing after it). */
const optionalUrl = z.string().url().nullish();

/* ---------- People ---------- */
const people = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/people' }),
  schema: z
    .object({
      name: z.string().min(1),
      aliases: z.array(z.string()).default([]),
      group: z.enum(['faculty', 'mentor', 'collaborator', 'phd', 'predoc', 'intern', 'undergraduate', 'alumni']),
      role: z.string().min(1),
      affiliation: z.string().nullish(),
      coAdvisor: z.string().nullish(),
      photo: z.string().nullish(),
      photoPosition: z.string().default('50% 30%'),
      isPI: z.boolean().default(false),
      order: z.number().default(100),
      startYear: z.number().int().nullish(),
      tags: z.array(z.string()).default([]),
      bio: z.string().default(''),
      links: z
        .object({
          scholar: optionalUrl,
          orcid: z
            .string()
            .regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, 'ORCID must look like 0000-0000-0000-000X')
            .nullish(),
          website: optionalUrl,
          github: optionalUrl,
          linkedin: optionalUrl,
          x: optionalUrl,
          email: z.string().email().nullish(),
        })
        .default({}),
      alumni: z
        .object({
          degree: z.string().nullish(),
          year: z.number().int().nullish(),
          next: z.string().nullish(),
        })
        .nullish(),
    })
    .strict(),
});

/* ---------- News ---------- */
const news = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/news' }),
  schema: z
    .object({
      title: z.string().min(1),
      date: z.coerce.date(),
      kind: z.enum(['news', 'award', 'talk', 'paper', 'media', 'video']),
      image: z.string().nullish(),
      imageAlt: z.string().nullish(),
      link: z.string().url().nullish(),
    })
    .strict(),
});

/* ---------- Single-file collections ---------- */
/** Wraps one YAML document as a one-entry collection so it gets a schema like everything else. */
function singleYaml(path: string, id: string) {
  return file(path, {
    parser: (text) => [{ id, ...(parseYaml(text) as Record<string, unknown>) }],
  });
}

const site = defineCollection({
  loader: singleYaml('src/content/site.yaml', 'site'),
  schema: z.object({
    name: z.string(),
    shortName: z.string(),
    devanagari: z.string(),
    institution: z.string(),
    url: z.string().url(),
    description: z.string(),
    mission: z.string(),
    about: z.string(),
    ipa: z.string(),
    audio: z.string(),
    carousel: z.object({
      label: z.string(),
      credit: z.string(),
      pause: z.string(),
      play: z.string(),
      previous: z.string(),
      next: z.string(),
      alts: z.record(z.string(), z.string()).default({}),
    }),
    intro: z.object({
      welcome: z.string(),
      team: z.string(),
      buttons: z.object({ primary: z.string(), secondary: z.string() }),
    }),
    nav: z.array(z.object({ label: z.string(), href: z.string() })),
  }),
});

const contact = defineCollection({
  loader: singleYaml('src/content/contact.yaml', 'contact'),
  schema: z.object({
    contactName: z.string(),
    contactRole: z.string(),
    email: z.string().email(),
    address: z.array(z.string()).min(1),
    mapsUrl: z.string().url(),
    socials: z.object({
      scholar: z.string().url(),
      linkedin: z.string().url(),
      x: z.string().url(),
      youtube: z.string().url(),
    }),
    handles: z.object({ x: z.string(), youtube: z.string() }),
    workWithUs: z.string(),
  }),
});

const research = defineCollection({
  loader: file('src/content/research.yaml', {
    parser: (text) => parseYaml(text) as Array<Record<string, unknown>>,
  }),
  schema: z.object({
    name: z.string(),
    background: z.enum(SCENES).optional(),
    // `href`: a topic with its own page (a project) links there instead of to its publications
    topics: z.array(z.object({ id: z.string(), name: z.string(), href: z.string().optional() })).default([]),
  }),
});

/* ---------- Publications ---------- */
const publicationsOverrides = defineCollection({
  loader: file('src/content/publications-overrides.yaml', {
    parser: (text) => {
      const data = (parseYaml(text) ?? {}) as Record<string, Record<string, unknown> | null>;
      return Object.entries(data).map(([id, value]) => ({ id, ...(value ?? {}) }));
    },
  }),
  schema: z
    .object({
      id: z.string().optional(),
      note: z.string().optional(),
      hide: z.boolean().optional(),
      status: z.enum(['published', 'accepted', 'submitted', 'preprint']).optional(),
      venue: z.string().optional(),
      selected: z.boolean().optional(),
      topics: z.array(z.string()).optional(),
      code: z.string().url().optional(),
      project: z.string().url().optional(),
      rank: z.enum(['A*', 'A', 'B', 'C']).optional(),
      match: z
        .object({
          acl: z.string().optional(),
          dblp: z.string().optional(),
          doi: z.string().optional(),
          arxiv: z.string().optional(),
        })
        .optional(),
    })
    .strict(),
});

const publications = defineCollection({
  loader: file('src/data/publications.json'),
  schema: z
    .object({
      title: z.string(),
      authors: z.array(z.string()),
      year: z.number().int(),
      month: z.number().int().min(1).max(12).nullish(),
      type: z.enum(['conference', 'journal', 'workshop', 'preprint', 'book', 'chapter', 'other']),
      status: z.enum(['published', 'accepted', 'submitted', 'preprint']).nullable(),
      venue: z.string().nullable(),
      location: z.string().nullish(),
      links: z.object({
        arxiv: z.string().url().nullable(),
        pdf: z.string().url().nullable(),
        doi: z.string().url().nullable(),
        code: z.string().url().nullable(),
        scholar: z.string().url().nullable(),
        project: z.string().url().nullish(),
      }),
      verified: z.boolean(),
      rank: z.enum(['A*', 'A', 'B', 'C']).nullish(),
      note: z.string().nullish(),
      abstract: z.string().nullish(),
      bibtex: z.string().nullable(),
      bibtexSource: z
        .object({ name: z.string(), url: z.string().url(), fetchedAt: z.string() })
        .nullable(),
      selected: z.boolean().default(false),
      topics: z.array(z.string()).default([]),
      hidden: z.boolean().default(false),
    })
    .refine((p) => (p.bibtex === null) === (p.bibtexSource === null), {
      message: 'bibtex and bibtexSource must both be present or both be null',
    }),
});

export const collections = {
  people,
  news,
  site,
  contact,
  research,
  publicationsOverrides,
  publications,
};
