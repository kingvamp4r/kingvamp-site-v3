import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const isoDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must follow YYYY-MM-DD ISO 8601 format')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(val);
  }, 'Date must be a valid calendar date');

const safeUrlString = z.string().refine((val) => {
  if (val.startsWith('/')) return !val.startsWith('//');
  try {
    const u = new URL(val);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}, 'URL must be a relative path starting with / or an http(s) URL');

const baseFields = {
  archiveId: z.string().regex(/^[NP]-\d{4,}$/, 'archiveId must match N-0001 or P-0001 format'),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase kebab-case'),
  aliases: z.array(z.string().min(1)).default([]),
  title: z.string().min(1),
  summary: z.string().min(1),
  lang: z.enum(['zh-CN', 'en']).default('zh-CN'),
  publishedAt: isoDateString,
  updatedAt: isoDateString.optional(),
  category: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'category must be a stable lowercase key'),
  tags: z.array(z.string().min(1)).default([]),
  visibility: z.enum(['public', 'draft']).default('draft'),
  featured: z.boolean().default(false),
  featuredOrder: z.number().int().positive().optional(),
  fixture: z.boolean().default(false),
  relatedIds: z.array(z.string().min(1)).default([]),
  cover: z
    .object({
      src: z.string().min(1).optional(),
      alt: z.string().min(1),
      aspect: z.enum(['landscape', 'portrait']).default('landscape'),
      fixturePlate: z.enum(['landscape-grid', 'portrait-arch']).optional(),
    })
    .optional(),
};

function validateDates<T extends { publishedAt: string; updatedAt?: string }>(data: T): boolean {
  if (!data.updatedAt) return true;
  return data.updatedAt >= data.publishedAt;
}

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z
    .object({
      ...baseFields,
      archiveId: z.string().regex(/^N-\d{4,}$/, 'Notes archiveId must use prefix N-'),
      series: z.string().optional(),
      order: z.number().int().positive().optional(),
      formula: z.string().optional(),
      pdfUrl: safeUrlString.optional(),
    })
    .refine(validateDates, { message: 'updatedAt cannot be earlier than publishedAt' }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z
    .object({
      ...baseFields,
      archiveId: z.string().regex(/^P-\d{4,}$/, 'Projects archiveId must use prefix P-'),
      status: z.enum(['active', 'experimental', 'maintenance', 'archived']).default('active'),
      stack: z.array(z.string().min(1)).default([]),
      repoUrl: safeUrlString.optional(),
      demoUrl: safeUrlString.optional(),
    })
    .refine(validateDates, { message: 'updatedAt cannot be earlier than publishedAt' }),
});

export const collections = { notes, projects };
