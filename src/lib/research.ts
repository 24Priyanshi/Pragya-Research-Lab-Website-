/** Research areas and topics (src/content/research.yaml). Pure helpers, no Astro imports. */
export interface Topic {
  id: string;
  name: string;
  /** a topic with its own page (a project) links there instead of to its publications */
  href?: string;
}

/** Where a topic's link on the Research page and in menus goes. */
export function topicHref(topic: Topic): string {
  return topic.href ?? `/publications?topic=${topic.id}`;
}

export interface Area {
  id: string;
  name: string;
  topics: Topic[];
  /** animation behind the area's section on the Research page */
  background?: string;
}

/** An area with no topics of its own is itself the only topic. */
export function topicsOf(area: Area): Topic[] {
  return area.topics.length > 0 ? area.topics : [{ id: area.id, name: area.name }];
}

export function topicIndex(areas: Area[]): Map<string, { topic: Topic; area: Area }> {
  const index = new Map<string, { topic: Topic; area: Area }>();
  for (const area of areas) {
    for (const topic of topicsOf(area)) index.set(topic.id, { topic, area });
    index.set(area.id, { topic: { id: area.id, name: area.name }, area });
  }
  return index;
}

/** Areas a paper belongs to, in the order of its topics. */
export function areasOfTopics(topics: string[], index: Map<string, { area: Area }>): Area[] {
  const out: Area[] = [];
  for (const id of topics) {
    const area = index.get(id)?.area;
    if (area && !out.includes(area)) out.push(area);
  }
  return out;
}
