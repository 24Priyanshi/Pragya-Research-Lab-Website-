/**
 * Author matching: maps the author strings stored with a paper to lab members,
 * so the publication list can bold and link them and a person's drawer can
 * list "Papers with the lab".
 */
export interface PersonRef {
  slug: string;
  name: string;
  aliases: string[];
}

/** Lower-case, strip accents and punctuation, collapse spaces: "A. Das" -> "a das". */
export function normalizeName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildAuthorIndex(people: PersonRef[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const person of people) {
    for (const label of [person.name, ...person.aliases]) {
      index.set(normalizeName(label), person.slug);
    }
  }
  return index;
}

/** Returns the person slug for an author string, or null if it is not a lab member. */
export function matchAuthor(author: string, index: Map<string, string>): string | null {
  return index.get(normalizeName(author)) ?? null;
}

export interface AuthorPart {
  name: string;
  slug: string | null;
}

export function splitAuthors(authors: string[], index: Map<string, string>): AuthorPart[] {
  return authors.map((name) => ({ name, slug: matchAuthor(name, index) }));
}

/** True when the paper lists this person among its authors. */
export function paperHasPerson(authors: string[], person: PersonRef): boolean {
  const index = buildAuthorIndex([person]);
  return authors.some((a) => matchAuthor(a, index) === person.slug);
}
