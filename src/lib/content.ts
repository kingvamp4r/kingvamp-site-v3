import { getCollection, type CollectionEntry } from 'astro:content';
import { CATEGORY_LABELS, LEGACY_HASH_STATIC_MAP } from '../data/site';

export type NoteEntry = CollectionEntry<'notes'>;
export type ProjectEntry = CollectionEntry<'projects'>;

export function shouldIncludeFixtures(): boolean {
  return import.meta.env.DEV || import.meta.env.PUBLIC_INCLUDE_FIXTURES === '1';
}

function isEntryPublic<T extends { data: { visibility: string; fixture: boolean } }>(entry: T): boolean {
  if (entry.data.visibility !== 'public') return false;
  if (entry.data.fixture && !shouldIncludeFixtures()) return false;
  return true;
}

function sortArchiveEntries<T extends { data: { publishedAt: string; archiveId: string } }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    const dateDiff = b.data.publishedAt.localeCompare(a.data.publishedAt);
    if (dateDiff !== 0) return dateDiff;
    return a.data.archiveId.localeCompare(b.data.archiveId);
  });
}

export async function getPublicNotes(): Promise<NoteEntry[]> {
  const all = await getCollection('notes');
  return sortArchiveEntries(all.filter(isEntryPublic));
}

export async function getPublicProjects(): Promise<ProjectEntry[]> {
  const all = await getCollection('projects');
  return sortArchiveEntries(all.filter(isEntryPublic));
}

export interface UnifiedArchiveItem {
  archiveId: string;
  collection: 'notes' | 'projects';
  collectionLabel: string;
  title: string;
  summary: string;
  publishedAt: string;
  updatedAt?: string;
  category: string;
  categoryLabel: string;
  featured: boolean;
  href: string;
}

export async function getRecentArchiveItems(limit = 6): Promise<UnifiedArchiveItem[]> {
  const [notes, projects] = await Promise.all([getPublicNotes(), getPublicProjects()]);
  const combined: UnifiedArchiveItem[] = [
    ...notes.map((n) => ({
      archiveId: n.data.archiveId,
      collection: 'notes' as const,
      collectionLabel: '手稿',
      title: n.data.title,
      summary: n.data.summary,
      publishedAt: n.data.publishedAt,
      updatedAt: n.data.updatedAt,
      category: n.data.category,
      categoryLabel: getCategoryLabel(n.data.category),
      featured: n.data.featured,
      href: `/notes/${n.data.slug}/`,
    })),
    ...projects.map((p) => ({
      archiveId: p.data.archiveId,
      collection: 'projects' as const,
      collectionLabel: '作品',
      title: p.data.title,
      summary: p.data.summary,
      publishedAt: p.data.publishedAt,
      updatedAt: p.data.updatedAt,
      category: p.data.category,
      categoryLabel: getCategoryLabel(p.data.category),
      featured: p.data.featured,
      href: `/projects/${p.data.slug}/`,
    })),
  ];

  return combined
    .sort((a, b) => {
      const dateDiff = b.publishedAt.localeCompare(a.publishedAt);
      if (dateDiff !== 0) return dateDiff;
      return a.archiveId.localeCompare(b.archiveId);
    })
    .slice(0, limit);
}

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function buildLegacyHashMap(notes: NoteEntry[]): Record<string, string> {
  const map: Record<string, string> = { ...LEGACY_HASH_STATIC_MAP };
  const ordered = sortArchiveEntries(notes);

  function registerMapping(key: string, target: string, sourceLabel: string) {
    const normalized = key.length > 1 ? key.replace(/\/+$/, '') : '/';
    if (Object.prototype.hasOwnProperty.call(map, normalized) && map[normalized] !== target) {
      throw new Error(
        `Legacy hash route collision: "${normalized}" (${sourceLabel} -> ${target}) conflicts with existing target "${map[normalized]}"`
      );
    }
    map[normalized] = target;
  }

  for (const note of ordered) {
    const target = `/notes/${note.data.slug}/`;
    registerMapping(`/notes/${note.data.slug}`, target, `${note.data.archiveId} slug`);
    registerMapping(`/notes/${note.data.archiveId}`, target, `${note.data.archiveId} archiveId`);
    for (const alias of note.data.aliases) {
      registerMapping(`/notes/${alias}`, target, `${note.data.archiveId} alias "${alias}"`);
    }
  }
  return map;
}

export function buildRelatedMap(
  notes: NoteEntry[],
  projects: ProjectEntry[]
): Map<string, { archiveId: string; title: string; href: string; kind: string }> {
  const map = new Map<string, { archiveId: string; title: string; href: string; kind: string }>();
  for (const n of notes) {
    map.set(n.data.archiveId, {
      archiveId: n.data.archiveId,
      title: n.data.title,
      href: `/notes/${n.data.slug}/`,
      kind: '手稿',
    });
  }
  for (const p of projects) {
    map.set(p.data.archiveId, {
      archiveId: p.data.archiveId,
      title: p.data.title,
      href: `/projects/${p.data.slug}/`,
      kind: '作品',
    });
  }
  return map;
}
