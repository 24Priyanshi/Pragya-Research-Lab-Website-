/** Person link helpers: fixed icon order, and a link renders only if the person has it. */
export interface PersonLinks {
  scholar?: string | null;
  orcid?: string | null;
  website?: string | null;
  github?: string | null;
  linkedin?: string | null;
  x?: string | null;
  email?: string | null;
}

export interface LinkItem {
  key: string;
  icon: string;
  /** "Google Scholar" */
  site: string;
  href: string;
}

const ORDER: Array<{ key: keyof PersonLinks; icon: string; site: string }> = [
  { key: 'scholar', icon: 'simple-icons:googlescholar', site: 'Google Scholar' },
  { key: 'orcid', icon: 'simple-icons:orcid', site: 'ORCID' },
  { key: 'website', icon: 'lucide:globe', site: 'personal website' },
  { key: 'github', icon: 'simple-icons:github', site: 'GitHub' },
  { key: 'linkedin', icon: 'simple-icons:linkedin', site: 'LinkedIn' },
  { key: 'x', icon: 'simple-icons:x', site: 'X' },
  { key: 'email', icon: 'lucide:mail', site: 'email' },
];

export function personLinks(links: PersonLinks): LinkItem[] {
  const out: LinkItem[] = [];
  for (const def of ORDER) {
    const raw = links[def.key];
    if (!raw || !String(raw).trim()) continue;
    const value = String(raw).trim();
    const href =
      def.key === 'orcid'
        ? `https://orcid.org/${value}`
        : def.key === 'email'
          ? `mailto:${value}`
          : value;
    out.push({ key: def.key, icon: def.icon, site: def.site, href });
  }
  return out;
}

/** aria-label such as "Amitava Das on Google Scholar" (email: "Email Amitava Das"). */
export function linkLabel(name: string, item: LinkItem): string {
  return item.key === 'email' ? `Email ${name}` : item.key === 'website' ? `${name}'s website` : `${name} on ${item.site}`;
}

export function initialsOf(name: string): string {
  return name
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}
